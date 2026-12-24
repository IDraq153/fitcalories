import type { Confianza } from '../lib/types'

const LABEL: Record<Confianza, string> = { alta: 'Alta', media: 'Media', baja: 'Baja' }
const LEVEL: Record<Confianza, number> = { baja: 1, media: 2, alta: 3 }

/** Medidor de tres barras; el texto evita depender solo del color. */
export function Confidence({ value, compact }: { value: Confianza; compact?: boolean }) {
  return (
    <span className={`conf conf-${value}`} title={`Confianza ${LABEL[value].toLowerCase()}`}>
      <span className="meter" aria-hidden>
        {[1, 2, 3].map((n) => (
          <i key={n} className={n <= LEVEL[value] ? 'on' : ''} />
        ))}
      </span>
      <span className={compact ? 'sr' : ''}>Confianza {LABEL[value].toLowerCase()}</span>
    </span>
  )
}
