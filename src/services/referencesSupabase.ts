import type { SupabaseClient } from '@supabase/supabase-js'
import { AppError } from '../lib/errors'
import { DEFAULT_REFERENCES, isCoin, validMm } from '../lib/reference'
import type { ReferenceObject, ReferenciaId } from '../lib/types'
import { createLocalReferences } from './referencesLocal'
import type { Run } from './supabaseQuery'
import type { ReferenceStore } from './types'

interface Row {
  id: string
  codigo: ReferenciaId
  nombre: string
  largo_mm: number
  ancho_mm: number
}

export function createSupabaseReferences(
  client: SupabaseClient,
  run: Run,
  userId: () => string,
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
  delayMs = 500,
): ReferenceStore {
  const local = createLocalReferences(storage)
  let owner = ''
  /** Último estado confirmado por el servidor. */
  let saved: ReferenceObject[] = []
  /** Cambios aún sin confirmar; mientras existan, son lo que se muestra. Se guardan en el teléfono. */
  let wanted: ReferenceObject[] | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let waiting: { resolve: () => void; reject: (e: unknown) => void }[] = []
  let writing: Promise<void> = Promise.resolve()

  // Copia en el teléfono para poder analizar y guardar si la lectura falla.
  const cacheKey = () => `lc-objetos-${userId()}`
  const pendingKey = () => `lc-objetos-pendientes-${userId()}`
  const stored = (key: string): ReferenceObject[] => {
    try {
      const list: unknown = JSON.parse(storage.getItem(key) ?? '[]')
      return Array.isArray(list) ? (list as ReferenceObject[]) : []
    } catch {
      return []
    }
  }
  const remember = (list: ReferenceObject[]) => {
    saved = list
    storage.setItem(cacheKey(), JSON.stringify(list))
  }
  const checkOwner = () => {
    if (owner === userId()) return
    owner = userId()
    saved = stored(cacheKey())
    const unsent = stored(pendingKey())
    wanted = unsent.length ? unsent : null
  }

  async function load(): Promise<ReferenceObject[]> {
    checkOwner()
    if (wanted) return wanted
    let rows: Row[]
    try {
      rows = await run<Row[]>(() => client.from('objetos_referencia').select('id,codigo,nombre,largo_mm,ancho_mm'))
    } catch (e) {
      const copy = stored(cacheKey())
      if (e instanceof AppError && e.code === 'sin_conexion' && copy.length) return (saved = copy)
      throw e
    }
    const list = DEFAULT_REFERENCES.flatMap((d) => {
      const r = rows.find((x) => x.codigo === d.id)
      return r ? [{ id: d.id, uuid: r.id, nombre: r.nombre, largo_mm: Number(r.largo_mm), ancho_mm: Number(r.ancho_mm) }] : []
    })
    if (!list.length) throw new AppError('servidor', 'No están tus objetos de referencia. Revisa que se haya ejecutado 01_esquema.sql en Supabase.')
    remember(list)
    return list
  }

  async function write() {
    const target = wanted
    const user = owner
    if (!target || !user) return
    for (const o of target) {
      // Con otra cuenta no se escribe nada; lo pendiente queda para cuando vuelva.
      if (userId() !== user) return
      const before = saved.find((s) => s.id === o.id)
      if (!before?.uuid || (before.nombre === o.nombre && before.largo_mm === o.largo_mm && before.ancho_mm === o.ancho_mm)) continue
      await run(() =>
        client.from('objetos_referencia').update({ nombre: o.nombre, largo_mm: o.largo_mm, ancho_mm: o.ancho_mm }).eq('id', before.uuid!),
      )
      if (userId() !== user) return
      remember(saved.map((s) => (s.id === o.id ? o : s)))
    }
    if (wanted !== target) return
    wanted = null
    storage.removeItem(pendingKey())
  }

  function flush() {
    clearTimeout(timer)
    const callers = waiting
    waiting = []
    // En serie, para que una escritura vieja no pise a una nueva.
    writing = writing
      .catch(() => {})
      .then(write)
      .then(
        () => callers.forEach((c) => c.resolve()),
        (e) => callers.forEach((c) => c.reject(e)),
      )
  }

  const save = async (objects: ReferenceObject[]) => {
    checkOwner()
    if (!saved.length) await load()
    const base = wanted ?? saved
    // Un campo vacío o inválido conserva el valor anterior.
    wanted = base.map((prev) => {
      const o = objects.find((x) => x.id === prev.id)
      if (!o) return prev
      const largo = validMm(o.largo_mm) ? o.largo_mm : prev.largo_mm
      const ancho = isCoin(prev.id) ? largo : validMm(o.ancho_mm) ? o.ancho_mm : prev.ancho_mm
      return { ...prev, nombre: o.nombre.trim() || prev.nombre, largo_mm: largo, ancho_mm: ancho }
    })
    // Antes de esperar al envío: cerrar la app no debe perder el cambio.
    storage.setItem(pendingKey(), JSON.stringify(wanted))
    return new Promise<void>((resolve, reject) => {
      waiting.push({ resolve, reject })
      clearTimeout(timer)
      timer = setTimeout(flush, delayMs)
    })
  }

  return {
    list: load,
    save,
    /** Sube lo que quedó pendiente. Nunca lanza: si falla, se conserva. */
    async sync() {
      checkOwner()
      if (!wanted) return
      await new Promise<void>((resolve) => {
        waiting.push({ resolve, reject: () => resolve() })
        flush()
      })
    },
    async reset() {
      await save(DEFAULT_REFERENCES)
      return load()
    },
    getLast: local.getLast,
    setLast: local.setLast,
  }
}
