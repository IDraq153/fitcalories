import { DEFAULT_REFERENCES, validMm } from '../lib/reference'
import type { ReferenceObject, ReferenciaId } from '../lib/types'
import type { ReferenceStore } from './types'

const KEY = 'lc-referencias'
const LAST = 'lc-ultima-referencia'

export function createLocalReferences(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>): ReferenceStore {
  const read = (): ReferenceObject[] => {
    let saved: Partial<ReferenceObject>[] = []
    try {
      const parsed: unknown = JSON.parse(storage.getItem(KEY) ?? '[]')
      if (Array.isArray(parsed)) saved = parsed
    } catch {
      // Datos dañados: se vuelve a los valores por defecto.
    }
    return DEFAULT_REFERENCES.map((d) => {
      const s = saved.find((x) => x?.id === d.id)
      return {
        id: d.id,
        nombre: s?.nombre?.trim() || d.nombre,
        largo_mm: validMm(s?.largo_mm) ? s.largo_mm : d.largo_mm,
        ancho_mm: validMm(s?.ancho_mm) ? s.ancho_mm : d.ancho_mm,
      }
    })
  }
  return {
    list: async () => read(),
    save: async (objects) => storage.setItem(KEY, JSON.stringify(objects)),
    async reset() {
      storage.removeItem(KEY)
      return read()
    },
    getLast: () => DEFAULT_REFERENCES.find((r) => r.id === storage.getItem(LAST))?.id ?? 'tarjeta_dni',
    setLast: (id: ReferenciaId) => storage.setItem(LAST, id),
  }
}
