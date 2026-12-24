import { mealTypeFor } from './date'
import type { Meal } from './types'

/** Borrador nuevo con lo mismo que `meal`: fecha de ahora, tipo según la hora y otro client_id. */
export function repeatMeal(meal: Meal, now = new Date(), clientId: string = crypto.randomUUID()): Meal {
  return { ...meal, client_id: clientId, fecha: now.toISOString(), tipo: mealTypeFor(now), items: meal.items.map((i) => ({ ...i })) }
}

/** Las últimas comidas distintas (por sus alimentos), de la más nueva a la más antigua. */
export function recentMeals(meals: readonly Meal[], max = 6): Meal[] {
  const seen = new Set<string>()
  return [...meals]
    .sort((a, b) => Date.parse(b.fecha) - Date.parse(a.fecha))
    .filter((m) => {
      const key = m.items.map((i) => i.nombre).sort().join('|')
      if (!m.items.length || seen.has(key)) return false
      seen.add(key)
      return true
    })
    .slice(0, max)
}
