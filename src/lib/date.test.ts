import { describe, expect, it } from 'vitest'
import { addDays, dayKey, groupByDay, mealTypeFor, weekOf } from './date'
import type { Meal } from './types'

const meal = (d: Date) => ({ client_id: d.toISOString(), fecha: d.toISOString() }) as Meal

describe('fechas', () => {
  it('agrupa por el día local, no por el día UTC', () => {
    const late = meal(new Date(2026, 11, 24, 23, 30))
    const early = meal(new Date(2026, 11, 25, 0, 15))
    const morning = meal(new Date(2026, 11, 24, 8, 0))
    const groups = groupByDay([late, early, morning])
    expect(groups.get('2026-12-24')).toEqual([morning, late])
    expect(groups.get('2026-12-25')).toEqual([early])
    expect(dayKey(late.fecha)).toBe('2026-12-24')
  })
  it('suma días cruzando meses y años', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })
  it('arma la semana de lunes a domingo', () => {
    const w = weekOf('2026-12-27') // domingo
    expect([w[0], w[6], w.length]).toEqual(['2026-12-21', '2026-12-27', 7])
    expect(weekOf('2026-12-21')[0]).toBe('2026-12-21')
  })
  it('propone el tipo de comida por la hora', () => {
    expect([8, 13, 17, 20, 2].map((h) => mealTypeFor(new Date(2026, 0, 1, h)))).toEqual(['desayuno', 'almuerzo', 'snack', 'cena', 'snack'])
  })
})
