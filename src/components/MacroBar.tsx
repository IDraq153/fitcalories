import type { Macros } from '../lib/types'

const PARTS = [
  { key: 'proteina_g', label: 'Proteína', kcal: 4, cls: 'p' },
  { key: 'carbohidratos_g', label: 'Carbos', kcal: 4, cls: 'c' },
  { key: 'grasa_g', label: 'Grasa', kcal: 9, cls: 'g' },
] as const

/** Reparto de energía entre los macros (4/4/9 kcal por gramo), con los gramos en la leyenda. */
export function MacroBar({ value }: { value: Macros }) {
  const total = PARTS.reduce((s, p) => s + value[p.key] * p.kcal, 0)
  return (
    <div className="macros">
      <div className="macro-bar" aria-hidden>
        {PARTS.map((p) => value[p.key] > 0 && <span key={p.key} className={p.cls} style={{ flexGrow: (value[p.key] * p.kcal) / total }} />)}
      </div>
      <ul>
        {PARTS.map((p) => (
          <li key={p.key}>
            <span>
              <i className={p.cls} aria-hidden />
              {p.label}
            </span>
            <b>{Math.round(value[p.key])} g</b>
          </li>
        ))}
      </ul>
    </div>
  )
}
