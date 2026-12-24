import { useEffect, useState, useSyncExternalStore } from 'react'
import { dayKey, fromDayKey, addDays } from '../lib/date'
import { totals } from '../lib/nutrition'
import type { Macros } from '../lib/types'
import { meals, offline, plan } from '../services'

export const usePlan = () => useSyncExternalStore(plan.subscribe, plan.snapshot)

/** Lo comido en un día, con lo que aún falta subir. null mientras se lee. */
export function useEaten(day = dayKey(new Date())): Macros | null {
  const [eaten, setEaten] = useState<Macros | null>(null)
  useEffect(() => {
    let alive = true
    let request = 0
    const range = { from: fromDayKey(day), to: fromDayKey(addDays(day, 1)) }
    const load = async () => {
      const id = ++request
      const valid = () => alive && id === request
      const copy = await offline?.cached(range).catch(() => undefined)
      if (valid() && copy?.length) setEaten(totals(copy))
      try {
        const found = await meals.list(range)
        if (valid()) setEaten(totals(found))
      } catch {
        if (valid()) setEaten(totals(copy ?? []))
      }
    }
    load()
    const unsubscribe = offline?.subscribe(load)
    window.addEventListener('online', load)
    return () => {
      alive = false
      unsubscribe?.()
      window.removeEventListener('online', load)
    }
  }, [day])
  return eaten
}
