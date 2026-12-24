import { Dumbbell, Target } from 'lucide-react'
import { dayKey, fromDayKey } from '../lib/date'
import { ESTADO_TEXTO, estado, metasDelDia, sugerencias, type Clave } from '../lib/plan'
import { usePending } from './usePending'
import { useEaten, usePlan } from './usePlan'
import type { PlanView } from './Plan'

const MACROS: { clave: Clave; label: string; cls: string }[] = [
  { clave: 'proteina_g', label: 'Proteína', cls: 'p' },
  { clave: 'carbohidratos_g', label: 'Carbos', cls: 'c' },
  { clave: 'grasa_g', label: 'Grasa', cls: 'g' },
]

const R = 70
const LARGO = 2 * Math.PI * R

export function PlanHoy({ onGo }: { onGo: (v: PlanView) => void }) {
  const { perfil, entrenos } = usePlan()
  const now = new Date()
  const today = dayKey(now)
  const eaten = useEaten(today)
  const photos = usePending().filter((p) => p.kind === 'photo' && p.photo && dayKey(p.photo.fecha) === today).length

  if (!perfil) {
    return (
      <div className="empty">
        <Target size={40} aria-hidden />
        <p>Pon tus datos y tu objetivo para ver cuánto te falta cada día.</p>
        <button className="btn primary big" onClick={() => onGo('datos')}>
          Llenar Mis datos
        </button>
      </div>
    )
  }
  if (!eaten) return <p className="empty">Cargando lo de hoy…</p>

  const mine = entrenos.filter((e) => dayKey(e.fecha) === today)
  const meta = metasDelDia(perfil, mine)
  const hora = now.getHours() + now.getMinutes() / 60
  const quedan = meta.kcal - eaten.kcal
  const kcal = estado('kcal', eaten.kcal, meta.kcal, hora)
  const tips = sugerencias(eaten, meta, mine, perfil.peso_kg, hora, Math.floor(fromDayKey(today).getTime() / 86_400_000))

  return (
    <>
      <svg className="ring" viewBox="0 0 168 168" role="img" aria-label={`${eaten.kcal} de ${meta.kcal} kcal`}>
        <circle className="track" cx="84" cy="84" r={R} />
        {eaten.kcal > 0 && (
          <circle
            className={kcal === 'pasaste' ? 'fill over' : 'fill'}
            cx="84"
            cy="84"
            r={R}
            strokeDasharray={`${Math.min(1, eaten.kcal / meta.kcal) * LARGO} ${LARGO}`}
            transform="rotate(-90 84 84)"
          />
        )}
        <text className="big" x="84" y="86" data-testid="plan-quedan">
          {Math.abs(quedan)}
        </text>
        <text x="84" y="108">
          {quedan >= 0 ? 'kcal te quedan' : 'kcal de más'}
        </text>
      </svg>
      <p className="kcal-line">
        <span data-testid="plan-kcal">
          {eaten.kcal} de {meta.kcal} kcal
        </span>
        <span className={`chip ${kcal}`}>{ESTADO_TEXTO[kcal]}</span>
      </p>
      {meta.extra > 0 && (
        <p className="kcal-line">
          <Dumbbell size={16} aria-hidden /> +{meta.extra} kcal por tu entreno
        </p>
      )}
      <ul className="goals">
        {MACROS.map(({ clave, label, cls }) => {
          const e = estado(clave, eaten[clave], meta[clave], hora)
          return (
            <li key={clave} className="goal" data-testid={`meta-${clave}`}>
              <div>
                <span>
                  <b>{label}</b> <small>{Math.round(eaten[clave])} / {meta[clave]} g</small>
                </span>
                <span className={`chip ${e}`}>{ESTADO_TEXTO[e]}</span>
              </div>
              <div className="track-bar" aria-hidden>
                <span className={cls} style={{ width: `${Math.min(100, (eaten[clave] / (meta[clave] || 1)) * 100)}%` }} />
              </div>
            </li>
          )
        })}
      </ul>
      {photos > 0 && <p className="note center">{photos === 1 ? '1 foto pendiente sin contar' : `${photos} fotos pendientes sin contar`}</p>}
      {meta.avisos.map((a) => (
        <p key={a} className="note center">
          {a}
        </p>
      ))}

      <h2>Sugerencias</h2>
      {tips.map((t) => (
        <div key={t.id} className="tip" data-testid={`tip-${t.id}`}>
          <h3>{t.titulo}</h3>
          <p>{t.texto}</p>
          {t.opciones.length > 0 && (
            <ul>
              {t.opciones.map((o) => (
                <li key={o.texto}>
                  <span>{o.texto}</span>
                  <span>
                    {t.id === 'proteina' ? `${Math.round(o.proteina_g)} g P · ` : t.id === 'carbos' ? `${Math.round(o.carbohidratos_g)} g C · ` : `${Math.round(o.grasa_g)} g G · `}
                    {o.kcal} kcal
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
      {!mine.length && (
        <button className="btn ghost" onClick={() => onGo('entreno')}>
          <Dumbbell size={18} aria-hidden /> Registrar entreno
        </button>
      )}
      <p className="note center">Son estimaciones, no un consejo médico.</p>
    </>
  )
}
