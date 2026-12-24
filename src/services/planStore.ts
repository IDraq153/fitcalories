// Perfil y entrenos: se guardan primero en el teléfono (por cuenta) y, en modo conectado,
// se suben cuando se puede. Gana el último cambio.
import { AppError, isRetryable } from '../lib/errors'
import { limpiarPerfil, type Entreno, type Perfil } from '../lib/plan'

export interface PlanRemote {
  pull(userId: string, since: Date): Promise<{ perfil: Perfil | null; entrenos: Entreno[] }>
  savePerfil(userId: string, perfil: Perfil): Promise<void>
  saveEntreno(userId: string, entreno: Entreno): Promise<void>
  removeEntreno(userId: string, id: string): Promise<void>
}

/** Las tablas del plan aún no existen en la base de datos. */
export class SinTablas extends AppError {
  constructor() {
    super('servidor', 'Falta activar Plan en la base de datos (ejecutar supabase/04_plan.sql). Lo que guardes queda en este teléfono y se subirá después.')
  }
}

interface Data {
  perfil: Perfil | null
  entrenos: Entreno[]
  /** Cambios sin subir: rev distingue un cambio más nuevo mientras se sube el anterior. */
  pendiente: { perfil?: string; entrenos: Record<string, { op: 'save' | 'delete'; rev: string }> }
  /** Ya se leyó del servidor alguna vez. */
  leido?: boolean
}

export interface PlanSnapshot {
  perfil: Perfil | null
  /** De más antiguo a más nuevo. */
  entrenos: Entreno[]
  sinSubir: boolean
  /** Primera lectura del servidor en curso. */
  cargando: boolean
  aviso: string
}

/** Días de entrenos que se traen y conservan. */
const DIAS = 90

const vacio = (): Data => ({ perfil: null, entrenos: [], pendiente: { entrenos: {} } })

export function createPlanStore(deps: {
  storage: Pick<Storage, 'getItem' | 'setItem'>
  userId: () => string
  remote?: PlanRemote
}) {
  const { storage, userId, remote } = deps
  const listeners = new Set<() => void>()
  let aviso = ''
  let syncing = false
  let cache: { key: string; snapshot: PlanSnapshot } | undefined

  const keyOf = (user: string) => `lc-plan-${user}`
  const raw = (user: string) => storage.getItem(keyOf(user)) ?? ''
  const parse = (text: string): Data => {
    try {
      const d = JSON.parse(text) as Data
      return { perfil: limpiarPerfil(d.perfil), entrenos: Array.isArray(d.entrenos) ? d.entrenos : [], pendiente: { ...d.pendiente, entrenos: d.pendiente?.entrenos ?? {} }, leido: d.leido }
    } catch {
      return vacio()
    }
  }
  const changed = () => {
    cache = undefined
    listeners.forEach((l) => l())
  }
  /** Lee, cambia y guarda la copia de esa cuenta. */
  const update = (user: string, change: (d: Data) => void) => {
    const data = parse(raw(user))
    change(data)
    storage.setItem(keyOf(user), JSON.stringify(data))
    changed()
  }

  function snapshot(): PlanSnapshot {
    const user = userId()
    const key = `${user}|${syncing}|${aviso}|${raw(user)}`
    if (cache?.key !== key) {
      const d = parse(raw(user))
      cache = {
        key,
        snapshot: {
          perfil: d.perfil,
          entrenos: [...d.entrenos].sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha)),
          sinSubir: !!remote && (!!d.pendiente.perfil || Object.keys(d.pendiente.entrenos).length > 0),
          cargando: !!remote && syncing && !d.leido && !d.perfil,
          aviso,
        },
      }
    }
    return cache.snapshot
  }

  async function push(user: string) {
    const data = parse(raw(user))
    const jobs: { run: () => Promise<void>; done: (d: Data) => void }[] = []
    const rev = data.pendiente.perfil
    if (rev && data.perfil) {
      jobs.push({
        run: () => remote!.savePerfil(user, data.perfil!),
        done: (d) => d.pendiente.perfil === rev && delete d.pendiente.perfil,
      })
    }
    for (const [id, p] of Object.entries(data.pendiente.entrenos)) {
      const entreno = data.entrenos.find((e) => e.id === id)
      jobs.push({
        run: () => (p.op === 'delete' || !entreno ? remote!.removeEntreno(user, id) : remote!.saveEntreno(user, entreno)),
        done: (d) => d.pendiente.entrenos[id]?.rev === p.rev && delete d.pendiente.entrenos[id],
      })
    }
    let rejected: unknown
    for (const job of jobs) {
      if (userId() !== user) return
      try {
        await job.run()
        update(user, job.done)
      } catch (e) {
        if (e instanceof SinTablas || isRetryable(e) || (e instanceof AppError && e.code === 'no_autorizado')) throw e
        // Un cambio rechazado no detiene a los demás y se conserva.
        rejected = e
      }
    }
    if (rejected) throw rejected
  }

  async function pull(user: string) {
    const since = new Date()
    since.setDate(since.getDate() - DIAS)
    const found = await remote!.pull(user, since)
    if (userId() !== user) return
    update(user, (d) => {
      const pending = d.pendiente.entrenos
      if (!d.pendiente.perfil && found.perfil) d.perfil = limpiarPerfil(found.perfil)
      d.entrenos = [...found.entrenos.filter((e) => !pending[e.id]), ...d.entrenos.filter((e) => pending[e.id]?.op === 'save')]
      d.leido = true
    })
  }

  let running: Promise<void> | undefined
  let again = false
  /** Sube lo pendiente y relee. Nunca lanza. */
  function sync(): Promise<void> {
    if (!remote) return Promise.resolve()
    if (running) {
      again = true
      return running
    }
    syncing = true
    changed()
    running = (async () => {
      do {
        again = false
        const user = userId()
        if (!user) break
        try {
          await push(user)
          await pull(user)
          aviso = ''
        } catch (e) {
          aviso = e instanceof AppError && !isRetryable(e) && e.code !== 'no_autorizado' ? e.message : ''
        }
      } while (again)
      running = undefined
      syncing = false
      changed()
    })()
    return running
  }

  const rev = () => crypto.randomUUID()

  return {
    snapshot,
    sync,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    savePerfil(perfil: Perfil) {
      update(userId(), (d) => {
        d.perfil = perfil
        d.pendiente.perfil = rev()
      })
      void sync()
    },
    saveEntreno(entreno: Entreno) {
      const limit = Date.now() - DIAS * 86_400_000
      update(userId(), (d) => {
        d.entrenos = [...d.entrenos.filter((e) => e.id !== entreno.id && (Date.parse(e.fecha) > limit || d.pendiente.entrenos[e.id])), entreno]
        d.pendiente.entrenos[entreno.id] = { op: 'save', rev: rev() }
      })
      void sync()
    },
    removeEntreno(id: string) {
      update(userId(), (d) => {
        d.entrenos = d.entrenos.filter((e) => e.id !== id)
        if (remote) d.pendiente.entrenos[id] = { op: 'delete', rev: rev() }
      })
      void sync()
    },
  }
}

export type PlanStore = ReturnType<typeof createPlanStore>
