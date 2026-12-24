import { useEffect, useState } from 'react'
import { addDays, dayKey, fromDayKey } from '../lib/date'
import { recentMeals } from '../lib/repeat'
import type { Meal } from '../lib/types'
import { meals, offline } from '../services'

const DAYS = 14

/** Atajo de la primera pantalla: tocar una comida reciente abre una copia para registrarla otra vez. */
export function RecentMeals({ onRepeat }: { onRepeat: (meal: Meal) => void }) {
  const [list, setList] = useState<Meal[]>([])

  useEffect(() => {
    let latest = 0
    const load = async () => {
      const id = ++latest
      const today = dayKey(new Date())
      const range = { from: fromDayKey(addDays(today, -DAYS)), to: fromDayKey(addDays(today, 1)) }
      const show = (found: Meal[]) => id === latest && setList(recentMeals(found))
      // Primero la copia del teléfono; si el servidor no responde, se queda esa.
      const copy = await offline?.cached(range).catch(() => undefined)
      if (copy?.length) show(copy)
      await meals.list(range).then(show, () => {})
    }
    load()
    const unsubscribe = offline?.subscribe(load)
    return () => {
      latest = -1
      unsubscribe?.()
    }
  }, [])

  if (!list.length) return null
  return (
    <div className="recent">
      <h2>Repetir una reciente</h2>
      <ul>
        {list.map((m) => {
          const names = m.items.map((i) => i.nombre).join(', ')
          return (
            <li key={m.client_id}>
              <button aria-label={`Repetir ${names}`} onClick={() => onRepeat(m)}>
                {m.miniatura ? <img src={m.miniatura} alt="" /> : <span className="noimg" />}
                <span>
                  <span>{names}</span>
                  <small>{m.kcal} kcal</small>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
