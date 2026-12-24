import type { ErrorCode } from '../lib/errors'
import type { Meal, ReferenceObject, TipoComida } from '../lib/types'

export interface PendingPhoto {
  fecha: string
  tipo: TipoComida
  miniatura: string
  imagen_base64: string
  mime: string
  referencia: ReferenceObject
}

/** Algo que todavía no está en el servidor. Hay como mucho una entrada por cuenta y comida. */
export interface Pending {
  userId: string
  clientId: string
  /** Cambia con cada reemplazo: evita que un envío viejo borre un cambio más nuevo. */
  rev: string
  createdAt: number
  /** photo: falta analizar o revisar. save / delete: cambio ya confirmado que falta subir. */
  kind: 'photo' | 'save' | 'delete'
  photo?: PendingPhoto
  /** photo: resultado por revisar. save: lo que se subirá. delete: lo que se eliminará. */
  meal?: Meal
  notice?: string | null
  /** Error que no se arregla solo. `day`: día en que se alcanzó el límite. */
  error?: { code: ErrorCode; message: string; day?: string }
}

type Swap = (current: Pending | undefined) => Pending | null | undefined

export interface OfflineStore {
  pending(userId: string): Promise<Pending[]>
  /** Lee y escribe en una sola transacción. undefined = no tocar; null = borrar. Devuelve lo anterior. */
  swap(userId: string, clientId: string, next: Swap): Promise<Pending | undefined>
  cached(userId: string): Promise<Meal[]>
  /** Reemplaza las copias que cumplan `drop` por `meals`. */
  cache(userId: string, meals: Meal[], drop: (meal: Meal) => boolean): Promise<void>
}

export function createOfflineStore(name = 'larper-calories-offline'): OfflineStore {
  let opening: Promise<IDBDatabase> | undefined
  const open = () =>
    (opening ??= new Promise((resolve, reject) => {
      const req = indexedDB.open(name, 1)
      req.onupgradeneeded = () => {
        req.result.createObjectStore('outbox', { keyPath: ['userId', 'clientId'] })
        req.result.createObjectStore('cache', { keyPath: ['userId', 'meal.client_id'] })
      }
      req.onsuccess = () => {
        // iOS puede cerrar la conexión al suspender la app: se reabre en la siguiente operación.
        req.result.onclose = () => (opening = undefined)
        resolve(req.result)
      }
      req.onerror = () => {
        opening = undefined
        reject(req.error)
      }
    }))

  async function transaction<T>(store: 'outbox' | 'cache', mode: IDBTransactionMode, run: (s: IDBObjectStore, set: (value: T) => void) => void): Promise<T> {
    const tx = (await open()).transaction(store, mode)
    let result!: T
    const finished = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onabort = tx.onerror = () => reject(tx.error)
    })
    run(tx.objectStore(store), (value) => (result = value))
    await finished
    return result
  }

  // Todas las claves de una cuenta: [userId] <= clave < [userId, []].
  const ofUser = (userId: string) => IDBKeyRange.bound([userId], [userId, []])

  const all = <T>(store: 'outbox' | 'cache', userId: string) =>
    transaction<T[]>(store, 'readonly', (s, set) => {
      const req = s.getAll(ofUser(userId))
      req.onsuccess = () => set(req.result as T[])
    })

  return {
    pending: async (userId) => (await all<Pending>('outbox', userId)).sort((a, b) => a.createdAt - b.createdAt),
    swap: (userId, clientId, next) =>
      transaction<Pending | undefined>('outbox', 'readwrite', (s, set) => {
        const req = s.get([userId, clientId])
        req.onsuccess = () => {
          const current = req.result as Pending | undefined
          set(current)
          const value = next(current)
          if (value === null) s.delete([userId, clientId])
          else if (value) s.put(value)
        }
      }),
    cached: async (userId) => (await all<{ meal: Meal }>('cache', userId)).map((r) => r.meal),
    cache: (userId, meals, drop) =>
      transaction<void>('cache', 'readwrite', (s) => {
        const req = s.getAll(ofUser(userId))
        req.onsuccess = () => {
          for (const { meal } of req.result as { meal: Meal }[]) if (drop(meal)) s.delete([userId, meal.client_id])
          for (const meal of meals) s.put({ userId, meal })
        }
      }),
  }
}
