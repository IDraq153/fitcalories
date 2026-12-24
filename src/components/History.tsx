import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Repeat, RotateCcw, UtensilsCrossed } from 'lucide-react'
import { addDays, dayKey, dayLabel, fromDayKey, groupByDay, timeLabel, weekOf } from '../lib/date'
import { isRetryable, messageOf } from '../lib/errors'
import { totals } from '../lib/nutrition'
import { metasDelDia } from '../lib/plan'
import { repeatMeal } from '../lib/repeat'
import type { Meal } from '../lib/types'
import { offline, meals as repo } from '../services'
import type { Pending } from '../services/offlineStore'
import { MacroBar } from './MacroBar'
import { PendingList } from './PendingList'
import { usePending } from './usePending'
import { usePlan } from './usePlan'
import { MealEditor, TIPOS } from './MealEditor'
import { WeekChart } from './WeekChart'

export function History({ day, onDay }: { day: string; onDay: (day: string) => void }) {
  const [list, setList] = useState<Meal[] | null>(null)
  const [editing, setEditing] = useState<Meal | null>(null)
  const [error, setError] = useState('')
  const [repeating, setRepeating] = useState<Meal | null>(null)
  /** Se muestra la copia del teléfono porque no se pudo leer del servidor. */
  const [stale, setStale] = useState(false)
  const [reviewing, setReviewing] = useState<Pending | null>(null)
  const pending = usePending()
  const { perfil, entrenos } = usePlan()
  const today = dayKey(new Date())
  const week = weekOf(day)
  const [first] = week

  const request = useRef(0)

  const load = useCallback(async () => {
    // Si se cambia de semana antes de que responda, solo vale la última consulta.
    const id = ++request.current
    const range = { from: fromDayKey(first), to: fromDayKey(addDays(first, 7)) }
    // Primero la copia del teléfono: sin buena señal no hay que esperar para ver algo.
    const copy = await offline?.cached(range).catch(() => undefined)
    if (id !== request.current) return
    if (copy?.length) setList(copy)
    try {
      const found = await repo.list(range)
      if (id !== request.current) return
      setList(found)
      setStale(false)
      setError('')
    } catch (e) {
      if (id !== request.current) return
      const useCopy = !!copy && isRetryable(e)
      // No mostrar las comidas de otra semana como si fueran de esta.
      setList(useCopy ? copy : null)
      setStale(useCopy)
      setError(useCopy ? '' : messageOf(e, 'No se pudo leer el historial.'))
    }
  }, [first])
  useEffect(() => {
    load()
    const unsubscribe = offline?.subscribe(load)
    window.addEventListener('online', load)
    return () => {
      unsubscribe?.()
      window.removeEventListener('online', load)
    }
  }, [load])

  const close = async () => {
    // load() no lanza: si falla la relectura, el cambio ya quedó guardado.
    await load()
    setEditing(null)
    setReviewing(null)
    setRepeating(null)
    window.scrollTo(0, 0)
  }

  if (repeating) {
    return (
      <MealEditor
        key={repeating.client_id}
        initial={repeating}
        repeat
        saveLabel="Guardar comida"
        cancelLabel="Volver"
        onCancel={() => setRepeating(null)}
        onSave={async (meal) => {
          await repo.save(meal)
          onDay(dayKey(meal.fecha))
          await close()
        }}
      />
    )
  }

  if (editing) {
    return (
      <MealEditor
        initial={editing}
        saveLabel="Guardar cambios"
        cancelLabel="Volver"
        onCancel={() => setEditing(null)}
        onSave={async (meal) => {
          await repo.save(meal)
          await close()
        }}
        onDelete={async () => {
          await repo.remove(editing.client_id)
          await close()
        }}
      />
    )
  }

  if (reviewing?.meal) {
    return (
      <MealEditor
        key={reviewing.clientId}
        initial={reviewing.meal}
        notice={reviewing.notice}
        saveLabel="Guardar comida"
        cancelLabel="Volver"
        deleteLabel="Descartar"
        onCancel={() => setReviewing(null)}
        onSave={async (meal) => {
          await repo.save(meal)
          onDay(dayKey(meal.fecha))
          await close()
        }}
        onDelete={async () => {
          await offline!.discard(reviewing.clientId)
          await close()
        }}
      />
    )
  }

  const uncounted = pending.filter((p) => p.kind === 'photo' && p.photo && dayKey(p.photo.fecha) === day).length
  const unsent = new Set(pending.filter((p) => p.kind === 'save').map((p) => p.clientId))
  const byDay = groupByDay(list ?? [])
  const dayMeals = byDay.get(day) ?? []
  const sum = totals(dayMeals)
  // Solo hoy: las metas de días pasados no se guardan.
  const quedan = perfil && list && day === today ? metasDelDia(perfil, entrenos.filter((e) => dayKey(e.fecha) === today)).kcal - sum.kcal : null

  return (
    <section>
      <div className="daynav">
        <button className="icon" aria-label="Día anterior" onClick={() => onDay(addDays(day, -1))}>
          <ChevronLeft />
        </button>
        <h1>{dayLabel(day, today)}</h1>
        <button className="icon" aria-label="Día siguiente" disabled={day >= today} onClick={() => onDay(addDays(day, 1))}>
          <ChevronRight />
        </button>
      </div>
      <p className="total center">
        <b data-testid="day-kcal">{sum.kcal}</b> kcal
      </p>
      {quedan !== null && <p className="note center">{quedan >= 0 ? `Te quedan ${quedan} kcal` : `${-quedan} kcal sobre tu meta`}</p>}
      <MacroBar value={sum} />
      {uncounted > 0 && <p className="note center">{uncounted === 1 ? '1 foto pendiente sin contar' : `${uncounted} fotos pendientes sin contar`}</p>}
      <PendingList
        items={pending}
        onReview={(p) => {
          setReviewing(p)
          window.scrollTo(0, 0)
        }}
      />
      {stale && (
        <p className="note" role="status">
          Sin conexión: se muestra lo guardado en este teléfono y puede faltar algo.
        </p>
      )}

      <h2>Semana</h2>
      <WeekChart days={week.map((key) => ({ key, kcal: totals(byDay.get(key) ?? []).kcal }))} selected={day} today={today} onSelect={onDay} />

      {error && (
        <>
          <p className="warn" role="alert">
            {error}
          </p>
          <button className="btn" onClick={load}>
            <RotateCcw size={18} aria-hidden /> Reintentar
          </button>
        </>
      )}
      {list && dayMeals.length === 0 && (
        <p className="empty">
          <UtensilsCrossed size={28} aria-hidden />
          {stale ? 'Sin comidas guardadas en el teléfono para este día' : 'Sin comidas este día'}
        </p>
      )}
      {TIPOS.map(({ id, label }) => {
        const group = dayMeals.filter((m) => m.tipo === id)
        if (!group.length) return null
        return (
          <div key={id}>
            <h2>
              {label} <span>{totals(group).kcal} kcal</span>
            </h2>
            <ul className="list">
              {group.map((m) => (
                <li key={m.client_id} className="split">
                  <button
                    className="meal"
                    onClick={() => {
                      setEditing(m)
                      window.scrollTo(0, 0)
                    }}
                  >
                    {m.miniatura ? <img src={m.miniatura} alt="" /> : <span className="noimg" />}
                    <span className="name">
                      <span>{m.items.map((i) => i.nombre).join(', ')}</span>
                      <small>
                        {timeLabel(m.fecha)}
                        {unsent.has(m.client_id) && <em className="tag">Por subir</em>}
                      </small>
                    </span>
                    <b>{m.kcal}</b>
                  </button>
                  <button
                    className="side"
                    aria-label={`Repetir ${m.items.map((i) => i.nombre).join(', ')}`}
                    onClick={() => {
                      setRepeating(repeatMeal(m))
                      window.scrollTo(0, 0)
                    }}
                  >
                    <Repeat size={18} aria-hidden />
                    Repetir
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </section>
  )
}
