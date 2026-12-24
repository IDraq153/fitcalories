import { dayKey } from '../lib/date'
import { AppError, isRetryable } from '../lib/errors'
import type { Meal, TipoComida } from '../lib/types'
import { analyzeMeal } from './analyze'
import type { OfflineStore, Pending, PendingPhoto } from './offlineStore'
import type { Analyzer, AuthService, MealRepository, ReferenceStore } from './types'

export interface OfflineDeps {
  store: OfflineStore
  remote: MealRepository
  analyzer: Analyzer
  auth: Pick<AuthService, 'getToken' | 'refresh'>
  references: Pick<ReferenceStore, 'list'>
  /** Cuenta actual; vacío si nadie ha entrado. */
  userId: () => string
  online?: () => boolean
  /** Cuánto espera la pantalla a que suba un cambio antes de dejarlo en cola. */
  waitMs?: number
}

type Range = { from: Date; to: Date }
const inRange = (m: Meal, range?: Range) => !range || (Date.parse(m.fecha) >= range.from.getTime() && Date.parse(m.fecha) < range.to.getTime())

/** Solo se vuelve a intentar solo lo que no tiene error, o el límite diario cuando ya es otro día. */
const due = (p: Pending) => !p.error || (p.error.code === 'limite_diario' && p.error.day !== dayKey(new Date()))

/** Una ejecución a la vez; si piden otra mientras corre, se repite al terminar. */
function single(name: string, run: () => Promise<void>) {
  let running: Promise<void> | undefined
  let again = false
  return () => {
    if (running) {
      again = true
      return running
    }
    const loop = async () => {
      do {
        again = false
        await run()
      } while (again)
    }
    // El candado evita que dos ventanas de la app envíen lo mismo a la vez.
    const locks = globalThis.navigator?.locks
    running = (locks ? (locks.request(name, loop) as Promise<void>) : loop()).finally(() => (running = undefined))
    return running
  }
}

export function createOffline({ store, remote, analyzer, auth, references, userId, online = () => globalThis.navigator?.onLine !== false, waitMs = 8000 }: OfflineDeps) {
  const listeners = new Set<() => void>()
  const changed = () => listeners.forEach((l) => l())
  const active = new Set<string>()

  /** Escribe solo si la entrada sigue siendo la misma que se leyó. */
  const settle = async (entry: Pending, next: (current: Pending) => Pending | null) => {
    await store.swap(entry.userId, entry.clientId, (c) => (c?.rev === entry.rev ? next(c) : undefined))
    changed()
  }

  const failure = (e: unknown) =>
    e instanceof AppError ? { code: e.code, message: e.message } : { code: 'servidor' as const, message: 'No se pudo completar. Reintenta.' }

  async function upload() {
    const user = userId()
    if (!user || !online()) return
    for (const entry of await store.pending(user)) {
      if (entry.kind === 'photo' || !due(entry)) continue
      if (userId() !== user) return
      try {
        if (entry.kind === 'save') await remote.save(entry.meal!)
        else await remote.remove(entry.clientId)
        await store.cache(user, entry.kind === 'save' ? [entry.meal!] : [], (m) => m.client_id === entry.clientId)
        await settle(entry, () => null)
      } catch (e) {
        if (failure(e).code === 'no_autorizado') return
        if (isRetryable(e)) {
          if (failure(e).code === 'sin_conexion') return
          continue
        }
        await settle(entry, (c) => ({ ...c, error: failure(e) }))
      }
    }
  }

  async function analyze() {
    const user = userId()
    if (!user || !online()) return
    for (const entry of await store.pending(user)) {
      if (entry.kind !== 'photo' || entry.meal || !due(entry) || !entry.photo) continue
      if (userId() !== user) return
      active.add(entry.clientId)
      changed()
      try {
        const photo = entry.photo
        // Medidas de cuando se tomó la foto, con el id de la base de datos de ahora.
        const uuid = (await references.list()).find((o) => o.id === photo.referencia.id)?.uuid
        const { meal, notice } = await analyzeMeal(analyzer, auth, { ...photo, client_id: entry.clientId, referencia: { ...photo.referencia, uuid } })
        if (userId() !== user) return
        await settle(entry, (c) => ({ ...c, meal: { ...meal, tipo: c.photo!.tipo }, notice, error: undefined }))
      } catch (e) {
        const error = failure(e)
        if (error.code === 'no_autorizado') return
        if (isRetryable(e)) {
          if (error.code === 'sin_conexion') return
          continue
        }
        await settle(entry, (c) => ({ ...c, error: { ...error, day: dayKey(new Date()) } }))
        // Estos afectan a todas las fotos: no se sigue pidiendo.
        if (error.code === 'limite_diario' || error.code === 'config_faltante') return
      } finally {
        active.delete(entry.clientId)
        changed()
      }
    }
  }

  const uploads = single('lc-subir', upload)
  const analyses = single('lc-analizar', analyze)
  /** Envía y analiza lo pendiente. Nunca lanza. */
  const sync = () => Promise.all([uploads(), analyses()]).then(changed, changed)

  const entryFor = (clientId: string, data: Pick<Pending, 'kind' | 'meal' | 'photo' | 'error'>): Pending => ({
    userId: userId(),
    clientId,
    rev: crypto.randomUUID(),
    createdAt: Date.now(),
    ...data,
  })

  /** Guarda el cambio en el teléfono y trata de subirlo. Solo lanza si el servidor lo rechaza. */
  async function change(entry: Pending) {
    const previous = await store.swap(entry.userId, entry.clientId, () => entry)
    changed()
    // Sin red no se espera a un envío que ya estaba en camino.
    if (online()) {
      let timer: ReturnType<typeof setTimeout> | undefined
      await Promise.race([uploads().catch(() => {}), new Promise((r) => (timer = setTimeout(r, waitMs)))])
      clearTimeout(timer)
    }
    const now = (await store.pending(entry.userId)).find((p) => p.clientId === entry.clientId)
    if (now?.rev !== entry.rev || !now.error) return
    // Rechazado: se deja como estaba y la pantalla muestra el error sin perder lo escrito.
    await settle(entry, () => previous ?? null)
    throw new AppError(now.error.code, now.error.message)
  }

  const pending = () => (userId() ? store.pending(userId()) : Promise.resolve([]))

  /** Aplica encima de una lista del servidor (o de la copia) lo que falta subir. */
  async function overlay(list: Meal[], range?: Range) {
    const byId = new Map(list.map((m) => [m.client_id, m]))
    for (const p of await pending()) {
      if (p.kind === 'delete') byId.delete(p.clientId)
      else if (p.kind === 'save') byId.set(p.clientId, p.meal!)
    }
    return [...byId.values()].filter((m) => inRange(m, range)).sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha))
  }

  const cached = async (range?: Range) => overlay(userId() ? await store.cached(userId()) : [], range)

  const meals: MealRepository = {
    async list(range) {
      const user = userId()
      const found = await remote.list(range)
      // Sin copia solo se pierde la vista sin conexión: no debe romper la lectura.
      await store.cache(user, found, (m) => inRange(m, range)).catch(() => {})
      return overlay(found, range)
    },
    save: (meal) => change(entryFor(meal.client_id, { kind: 'save', meal })),
    async remove(clientId) {
      const meal = (await cached()).find((m) => m.client_id === clientId)
      await change(entryFor(clientId, { kind: 'delete', meal }))
    },
  }

  return {
    meals,
    cached,
    pending,
    sync,
    /** true mientras esa foto se está analizando. */
    isActive: (clientId: string) => active.has(clientId),
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    /** `limit`: ya se sabe que hoy no hay cupo; no se vuelve a pedir hasta otro día. */
    async addPhoto(clientId: string, photo: PendingPhoto, limit?: AppError) {
      const error = limit && { ...failure(limit), day: dayKey(new Date()) }
      await store.swap(userId(), clientId, () => entryFor(clientId, { kind: 'photo', photo, error }))
      changed()
    },
    async setTipo(clientId: string, tipo: TipoComida) {
      // Mismo rev: no invalida un análisis en curso.
      await store.swap(userId(), clientId, (c) => (c?.photo ? { ...c, photo: { ...c.photo, tipo }, meal: c.meal && { ...c.meal, tipo } } : undefined))
      changed()
    },
    async retry(clientId: string) {
      await store.swap(userId(), clientId, (c) => (c ? { ...c, error: undefined } : undefined))
      changed()
      await sync()
    },
    async discard(clientId: string) {
      await store.swap(userId(), clientId, () => null)
      changed()
    },
  }
}

export type Offline = ReturnType<typeof createOffline>
