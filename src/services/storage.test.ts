import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { DEFAULT_REFERENCES } from '../lib/reference'
import type { Meal } from '../lib/types'
import { createIdbMeals } from './mealsIdb'
import { createLocalReferences } from './referencesLocal'

const meal = (id: string, fecha: string, kcal = 100): Meal => ({
  client_id: id, fecha, tipo: 'almuerzo', miniatura: 'data:image/jpeg;base64,AA', kcal,
  proteina_g: 1, carbohidratos_g: 2, grasa_g: 3, confianza: 'media', referencia_id: 'tarjeta_dni', referencia_detectada: true, items: [],
})

const memory = () => {
  const data = new Map<string, string>()
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  }
}

describe('comidas en IndexedDB', () => {
  it('guarda, reemplaza por client_id, filtra por rango y elimina', async () => {
    const repo = createIdbMeals('prueba')
    await repo.save(meal('b', '2026-12-24T18:00:00.000Z'))
    await repo.save(meal('a', '2026-12-20T12:00:00.000Z'))
    await repo.save(meal('b', '2026-12-24T18:00:00.000Z', 500))
    expect((await repo.list()).map((m) => [m.client_id, m.kcal])).toEqual([['a', 100], ['b', 500]])
    const range = { from: new Date('2026-12-21T00:00:00Z'), to: new Date('2026-12-28T00:00:00Z') }
    expect((await repo.list(range)).map((m) => m.client_id)).toEqual(['b'])
    await repo.remove('b')
    expect(await createIdbMeals('prueba').list()).toHaveLength(1)
  })
})

describe('objetos de referencia', () => {
  it('guarda cambios, ignora medidas inválidas y restablece', async () => {
    const store = createLocalReferences(memory())
    expect(await store.list()).toEqual(DEFAULT_REFERENCES)
    await store.save(DEFAULT_REFERENCES.map((r) => (r.id === 'tenedor' ? { ...r, largo_mm: 205, ancho_mm: 0 } : r)))
    expect((await store.list())[0]).toMatchObject({ largo_mm: 205, ancho_mm: 25 })
    expect(await store.reset()).toEqual(DEFAULT_REFERENCES)
  })
  it('recuerda el último usado y tolera datos dañados', async () => {
    const storage = memory()
    storage.setItem('lc-referencias', '{no-json')
    const store = createLocalReferences(storage)
    expect(await store.list()).toEqual(DEFAULT_REFERENCES)
    expect(store.getLast()).toBe('tarjeta_dni')
    store.setLast('moneda_1_sol')
    expect(createLocalReferences(storage).getLast()).toBe('moneda_1_sol')
  })
})
