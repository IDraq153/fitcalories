import type { Meal } from '../lib/types'
import type { MealRepository } from './types'

const STORE = 'meals'

const done = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })

export function createIdbMeals(name = 'larper-calories'): MealRepository {
  let opening: Promise<IDBDatabase> | undefined
  const open = () =>
    (opening ??= new Promise((resolve, reject) => {
      const req = indexedDB.open(name, 1)
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'client_id' })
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

  async function write(run: (store: IDBObjectStore) => void) {
    const tx = (await open()).transaction(STORE, 'readwrite')
    const committed = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onabort = tx.onerror = () => reject(tx.error)
    })
    run(tx.objectStore(STORE))
    await committed
  }

  return {
    async list(range) {
      const all = await done<Meal[]>((await open()).transaction(STORE).objectStore(STORE).getAll())
      return all
        .filter((m) => {
          const t = Date.parse(m.fecha)
          return !range || (t >= range.from.getTime() && t < range.to.getTime())
        })
        .sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha))
    },
    save: (meal) => write((s) => s.put(meal)),
    remove: (id) => write((s) => s.delete(id)),
  }
}
