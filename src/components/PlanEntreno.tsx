import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { dayKey, dayLabel, fromDayKey, timeLabel, weekOf } from '../lib/date'
import { CARDIO, DEPORTES, GRUPOS, LIMITES, kcalEntreno, limitar, nombreEntreno, type Intensidad, type TipoEntreno } from '../lib/plan'
import { plan } from '../services'
import { usePlan } from './usePlan'
import { WeekChart } from './WeekChart'

const TIPOS: { id: TipoEntreno; label: string }[] = [
  { id: 'fuerza', label: 'Fuerza' },
  { id: 'cardio', label: 'Cardio' },
  { id: 'deporte', label: 'Deporte' },
]
const INTENSIDADES: { id: Intensidad; label: string }[] = [
  { id: 'suave', label: 'Suave' },
  { id: 'media', label: 'Media' },
  { id: 'fuerte', label: 'Fuerte' },
]

export function PlanEntreno() {
  const { perfil, entrenos } = usePlan()
  const today = dayKey(new Date())
  const [day, setDay] = useState(today)
  const [tipo, setTipo] = useState<TipoEntreno>('fuerza')
  const [actividad, setActividad] = useState('')
  const [grupos, setGrupos] = useState<string[]>([])
  const [minutos, setMinutos] = useState('45')
  const [intensidad, setIntensidad] = useState<Intensidad>('media')
  const [borrar, setBorrar] = useState('')
  const [hecho, setHecho] = useState('')

  const lista = tipo === 'cardio' ? CARDIO : DEPORTES
  const elegida = tipo === 'fuerza' ? '' : actividad in lista ? actividad : Object.keys(lista)[0]
  const min = Math.round(Number(minutos) || 0)
  const peso = perfil?.peso_kg ?? 70
  const kcal = min > 0 ? kcalEntreno(tipo, elegida, intensidad, min, peso) : 0
  const week = weekOf(day)
  const ofDay = (key: string) => entrenos.filter((e) => dayKey(e.fecha) === key)
  const list = ofDay(day)
  const dias = week.filter((k) => ofDay(k).length).length
  const meta = perfil?.dias_entreno ?? 0
  const sumar = (d: number) => setMinutos(String(limitar(min + d, LIMITES.minutos)))

  const guardar = () => {
    const fecha = new Date()
    if (day !== today) {
      const d = fromDayKey(day)
      fecha.setFullYear(d.getFullYear(), d.getMonth(), d.getDate())
    }
    const m = limitar(min, LIMITES.minutos)
    plan.saveEntreno({
      id: crypto.randomUUID(),
      fecha: fecha.toISOString(),
      tipo,
      actividad: elegida,
      grupos: tipo === 'fuerza' ? GRUPOS.filter((g) => grupos.includes(g)) : [],
      minutos: m,
      intensidad,
      kcal: kcalEntreno(tipo, elegida, intensidad, m, peso),
    })
    setGrupos([])
    setHecho('Entreno guardado')
  }

  return (
    <>
      <div className="segmented three">
        {TIPOS.map((t) => (
          <button key={t.id} aria-pressed={tipo === t.id} onClick={() => setTipo(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="chips">
        {tipo === 'fuerza'
          ? GRUPOS.map((g) => (
              <button key={g} aria-pressed={grupos.includes(g)} onClick={() => setGrupos((x) => (x.includes(g) ? x.filter((y) => y !== g) : [...x, g]))}>
                {g}
              </button>
            ))
          : Object.keys(lista).map((a) => (
              <button key={a} aria-pressed={elegida === a} onClick={() => setActividad(a)}>
                {a}
              </button>
            ))}
      </div>
      <div className="count-row">
        <button aria-label="Menos minutos" onClick={() => sumar(-15)}>
          −15
        </button>
        <input aria-label="Minutos" inputMode="numeric" value={minutos} onChange={(e) => setMinutos(e.target.value.replace(/\D/g, '').slice(0, 3))} onFocus={(e) => e.target.select()} />
        <button aria-label="Más minutos" onClick={() => sumar(15)}>
          +15
        </button>
      </div>
      <div className="segmented three" role="group" aria-label="Intensidad">
        {INTENSIDADES.map((i) => (
          <button key={i.id} aria-pressed={intensidad === i.id} onClick={() => setIntensidad(i.id)}>
            {i.label}
          </button>
        ))}
      </div>
      <button className="btn primary big" disabled={min < 1} onClick={guardar}>
        Guardar · ≈ {kcal} kcal
      </button>
      <p className="note center" role="status">
        {hecho || (day !== today ? `Se anotará en: ${dayLabel(day, today)}` : perfil ? '' : 'Calculado con 70 kg: llena Mis datos.')}
      </p>

      <h2>
        Semana <span>{meta > 0 ? `${dias} de ${meta} días` : `${dias} días`}</span>
      </h2>
      {meta > 0 && (
        <div className="dots" aria-hidden>
          {Array.from({ length: meta }, (_, i) => (
            <i key={i} className={i < dias ? 'on' : ''} />
          ))}
        </div>
      )}
      <WeekChart
        days={week.map((key) => ({ key, kcal: ofDay(key).reduce((s, e) => s + e.kcal, 0) }))}
        selected={day}
        today={today}
        onSelect={(k) => {
          setDay(k)
          setHecho('')
        }}
      />
      <h2>{dayLabel(day, today)}</h2>
      {!list.length && <p className="note">Sin entrenos este día.</p>}
      <ul className="list">
        {list.map((e) => (
          <li key={e.id} className="workout">
            <span className="name">
              <span>{nombreEntreno(e)}</span>
              <small>
                {timeLabel(e.fecha)} · {e.minutos} min · {e.intensidad}
              </small>
            </span>
            <b>{e.kcal}</b>
            <button
              className={borrar === e.id ? 'confirm' : ''}
              aria-label={borrar === e.id ? 'Confirmar eliminar' : `Eliminar ${nombreEntreno(e)}`}
              onBlur={() => setBorrar('')}
              onClick={() => {
                if (borrar !== e.id) return setBorrar(e.id)
                plan.removeEntreno(e.id)
                setBorrar('')
                setHecho('')
              }}
            >
              {borrar === e.id ? 'Eliminar' : <Trash2 size={18} aria-hidden />}
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
