import { describe, expect, it } from 'vitest'
import { MAX_GRAMOS, qtyLabel, scaleItem, stepQty } from './nutrition'
import { recentMeals, repeatMeal } from './repeat'
import type { Meal, MealItem } from './types'

const pan: MealItem = { nombre: 'Pan francés', alimento_id: null, gramos: 35, kcal: 99, proteina_g: 3.1, carbohidratos_g: 20.3, grasa_g: 0.5, confianza: 'alta' }
const meal = (client_id: string, fecha: string, items: MealItem[] = [pan]): Meal => ({
  client_id,
  fecha,
  tipo: 'cena',
  miniatura: 'data:image/jpeg;base64,x',
  confianza: 'media',
  referencia_id: 'tenedor',
  referencia_detectada: true,
  kcal: 99,
  proteina_g: 3.1,
  carbohidratos_g: 20.3,
  grasa_g: 0.5,
  items,
})

describe('cantidad', () => {
  it('multiplica gramos, kcal y macros desde la base', () => {
    expect(scaleItem(pan, 2)).toMatchObject({ gramos: 70, kcal: 198, proteina_g: 6.2, carbohidratos_g: 40.6, grasa_g: 1 })
    expect(scaleItem(pan, 0.5)).toMatchObject({ gramos: 18, kcal: 50, carbohidratos_g: 10.2 })
    expect(scaleItem(pan, 1)).toBe(pan)
  })
  it('respeta el tope de gramos sin desproporcionar las kcal', () => {
    expect(scaleItem({ ...pan, gramos: 1000, kcal: 100 }, 20)).toMatchObject({ gramos: MAX_GRAMOS, kcal: 500 })
  })
  it('avanza ½, 1, 2 … 20', () => {
    expect([stepQty(1, -1), stepQty(0.5, -1), stepQty(0.5, 1), stepQty(3, 1), stepQty(20, 1), stepQty(3, -1)]).toEqual([0.5, 0.5, 1, 4, 20, 2])
    expect([qtyLabel(0.5), qtyLabel(2)]).toEqual(['×½', '×2'])
  })
})

describe('repetir', () => {
  it('crea una comida nueva con los mismos alimentos, fecha y tipo de ahora', () => {
    const old = meal('a', '2026-12-01T20:00:00.000Z')
    const now = new Date(2026, 11, 24, 8, 30)
    const copy = repeatMeal(old, now)
    expect(copy.client_id).not.toBe('a')
    expect(copy).toMatchObject({ fecha: now.toISOString(), tipo: 'desayuno', miniatura: old.miniatura, items: old.items })
    expect(copy.items[0]).not.toBe(old.items[0])
  })
  it('recientes: sin repetidas, la más nueva primero y con tope', () => {
    const arroz = { ...pan, nombre: 'Arroz' }
    const list = [meal('1', '2026-12-01T10:00:00Z'), meal('2', '2026-12-03T10:00:00Z'), meal('3', '2026-12-02T10:00:00Z', [arroz]), meal('4', '2026-12-04T10:00:00Z', [])]
    expect(recentMeals(list).map((m) => m.client_id)).toEqual(['2', '3'])
    expect(recentMeals(list, 1)).toHaveLength(1)
  })
})
