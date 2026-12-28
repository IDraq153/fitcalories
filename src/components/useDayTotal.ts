import { useEffect, useState } from 'react'
import { addDays, dayKey, fromDayKey } from '../lib/date'
import { meals, offline } from '../services'

/** Kcal ya registradas ese día, sin contar la comida que se está editando. null = aún no se sabe. */
export function useDayTotal(fecha: string, clientId: string): number | null {
  const [kcal, setKcal] = useState<number | null>(null)
  useEffect(() => {
    let alive = true
    const day = dayKey(fecha)
    const range = { from: fromDayKey(day), to: fromDayKey(addDays(day, 1)) }
    const show = (list: { client_id: string; kcal: number }[]) =>
      alive && setKcal(Math.round(list.reduce((s, m) => (m.client_id === clientId ? s : s + m.kcal), 0)))
    const load = async () => {
      const copy = await offline?.cached(range).catch(() => undefined)
      if (copy?.length) show(copy)
      await meals.list(range).then(show, () => {})
    }
    load()
    return () => {
      alive = false
    }
  }, [fecha, clientId])
  return kcal
}
