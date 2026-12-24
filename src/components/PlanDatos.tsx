import { useState } from 'react'
import { dayKey } from '../lib/date'
import { ACTIVIDADES, LIMITES, OBJETIVOS, limpiarPerfil, metasBase, type Actividad, type Objetivo, type Perfil, type Sexo } from '../lib/plan'
import type { Macros } from '../lib/types'
import { plan } from '../services'
import { MacroBar } from './MacroBar'
import { usePlan } from './usePlan'

const CUERPO = [
  { key: 'edad', label: 'Edad', unit: 'años' },
  { key: 'talla_cm', label: 'Talla (cm)', unit: 'cm' },
  { key: 'peso_kg', label: 'Peso (kg)', unit: 'kg' },
] as const
const MANUAL = [
  { key: 'kcal', label: 'kcal' },
  { key: 'proteina_g', label: 'Prot. g' },
  { key: 'carbohidratos_g', label: 'Carb. g' },
  { key: 'grasa_g', label: 'Grasa g' },
] as const

const decimal = (s: string) => s.replace(',', '.').replace(/[^\d.]/g, '').slice(0, 5)
const fuera = (value: string, [min, max]: readonly [number, number]) => value !== '' && !(Number(value) >= min && Number(value) <= max)

export function PlanDatos({ onDone }: { onDone: () => void }) {
  const { perfil } = usePlan()
  const [sexo, setSexo] = useState<Sexo | ''>(perfil?.sexo ?? '')
  const [cuerpo, setCuerpo] = useState({ edad: String(perfil?.edad ?? ''), talla_cm: String(perfil?.talla_cm ?? ''), peso_kg: String(perfil?.peso_kg ?? '') })
  const [actividad, setActividad] = useState<Actividad | ''>(perfil?.actividad ?? '')
  const [dias, setDias] = useState(perfil?.dias_entreno ?? 3)
  const [objetivo, setObjetivo] = useState<Objetivo | ''>(perfil?.objetivo ?? '')
  const [manual, setManual] = useState<Record<keyof Macros, string> | null>(
    perfil?.manual ? (Object.fromEntries(Object.entries(perfil.manual).map(([k, v]) => [k, String(v)])) as Record<keyof Macros, string>) : null,
  )

  const malos = CUERPO.filter((c) => fuera(cuerpo[c.key], LIMITES[c.key]))
  const draft: Perfil | null =
    sexo && actividad && objetivo
      ? limpiarPerfil({ sexo, ...cuerpo, actividad, dias_entreno: dias, objetivo, manual, pesos: perfil?.pesos ?? [] })
      : null
  const metas = draft && metasBase(draft)

  const guardar = () => {
    if (!draft) return
    const hoy = dayKey(new Date())
    const pesos = [...draft.pesos.filter((p) => p.fecha !== hoy), { fecha: hoy, kg: draft.peso_kg }].slice(-60)
    plan.savePerfil({ ...draft, pesos })
    onDone()
    window.scrollTo(0, 0)
  }

  return (
    <>
      <h2>Sobre ti</h2>
      <div className="segmented two">
        {(['mujer', 'hombre'] as const).map((s) => (
          <button key={s} aria-pressed={sexo === s} onClick={() => setSexo(s)}>
            {s === 'mujer' ? 'Mujer' : 'Hombre'}
          </button>
        ))}
      </div>
      <div className="fields">
        {CUERPO.map((c) => (
          <label key={c.key}>
            {c.label}
            <input
              inputMode={c.key === 'peso_kg' ? 'decimal' : 'numeric'}
              value={cuerpo[c.key]}
              aria-invalid={fuera(cuerpo[c.key], LIMITES[c.key])}
              onChange={(e) => setCuerpo({ ...cuerpo, [c.key]: decimal(e.target.value) })}
            />
          </label>
        ))}
      </div>
      {malos.map((c) => (
        <p key={c.key} className="note">
          {c.label}: se usará un valor entre {LIMITES[c.key][0]} y {LIMITES[c.key][1]} {c.unit}.
        </p>
      ))}
      {perfil && perfil.pesos.length > 1 && <Pesos pesos={perfil.pesos} />}

      <h2>Tu día, sin contar el gym</h2>
      <div className="choices">
        {ACTIVIDADES.map((a) => (
          <button key={a.id} aria-pressed={actividad === a.id} onClick={() => setActividad(a.id)}>
            <b>{a.label}</b>
            <small>{a.hint}</small>
          </button>
        ))}
      </div>

      <h2>Días de entreno por semana</h2>
      <div className="count-row">
        <button aria-label="Un día menos" onClick={() => setDias((d) => Math.max(0, d - 1))}>
          −
        </button>
        <output>{dias}</output>
        <button aria-label="Un día más" onClick={() => setDias((d) => Math.min(7, d + 1))}>
          +
        </button>
      </div>

      <h2>¿Qué quieres lograr?</h2>
      <div className="choices">
        {OBJETIVOS.map((o) => (
          <button key={o.id} aria-pressed={objetivo === o.id} onClick={() => setObjetivo(o.id)}>
            <b>{o.label}</b>
            <small>{o.hint}</small>
          </button>
        ))}
      </div>

      {metas && (
        <>
          <h2>Tu meta en un día sin entreno</h2>
          <div className="card" data-testid="metas">
            <p className="total center">
              <b data-testid="meta-kcal">{metas.kcal}</b> kcal
            </p>
            <MacroBar value={metas} />
            {metas.avisos.map((a) => (
              <p key={a} className="note">
                {a}
              </p>
            ))}
            <p className="note">Los días que registres un entreno se suma lo gastado, sobre todo en carbohidratos.</p>
          </div>
          <button
            className="btn ghost"
            aria-pressed={!!manual}
            onClick={() =>
              setManual(manual ? null : { kcal: String(metas.kcal), proteina_g: String(metas.proteina_g), carbohidratos_g: String(metas.carbohidratos_g), grasa_g: String(metas.grasa_g) })
            }
          >
            {manual ? 'Volver al cálculo automático' : 'Ajustar a mano'}
          </button>
          {manual && (
            <div className="fields four">
              {MANUAL.map((m) => (
                <label key={m.key}>
                  {m.label}
                  <input inputMode="numeric" value={manual[m.key]} onChange={(e) => setManual({ ...manual, [m.key]: e.target.value.replace(/\D/g, '').slice(0, 4) })} />
                </label>
              ))}
            </div>
          )}
        </>
      )}
      <button className="btn primary big" disabled={!draft} onClick={guardar}>
        Guardar mi plan
      </button>
      {!draft && <p className="note center">Completa tus datos, tu día y tu objetivo.</p>}
      <p className="note center">Son estimaciones, no un consejo médico. Si tienes una condición de salud o estás embarazada, consulta a un profesional.</p>
    </>
  )
}

function Pesos({ pesos }: { pesos: Perfil['pesos'] }) {
  const last = pesos.slice(-30)
  const kgs = last.map((p) => p.kg)
  const min = Math.min(...kgs)
  const span = Math.max(...kgs) - min || 1
  const points = kgs.map((kg, i) => `${(i / (kgs.length - 1)) * 100},${40 - ((kg - min) / span) * 36}`).join(' ')
  return (
    <div className="card">
      <p className="note">
        Peso: {kgs[0]} → {kgs[kgs.length - 1]} kg
      </p>
      <svg className="spark" viewBox="0 0 100 44" preserveAspectRatio="none" aria-hidden>
        <polyline points={points} />
      </svg>
    </div>
  )
}
