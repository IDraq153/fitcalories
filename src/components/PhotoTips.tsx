import { Sun } from 'lucide-react'

const tip = (label: string, art: React.ReactNode) => (
  <li>
    <svg viewBox="0 0 64 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {art}
    </svg>
    <span>{label}</span>
  </li>
)

export function PhotoTips() {
  return (
    <ul className="tips">
      {tip(
        'Plato completo',
        <>
          <path d="M10 14V6h8M46 6h8v8M54 34v8h-8M18 42h-8v-8" />
          <circle cx="32" cy="24" r="13" />
        </>,
      )}
      {tip(
        'Desde arriba o a 45°',
        <>
          <ellipse cx="32" cy="40" rx="20" ry="5" />
          <rect x="26" y="4" width="12" height="8" rx="2" />
          <path d="M32 16v16M28 28l4 4 4-4" />
          <rect x="49" y="12" width="12" height="8" rx="2" transform="rotate(45 55 16)" />
          <path d="M49 22l-9 10" strokeDasharray="3 4" />
        </>,
      )}
      <li>
        <Sun size={36} strokeWidth={1.5} aria-hidden />
        <span>Buena luz</span>
      </li>
      {tip(
        'Objeto al nivel del plato',
        <>
          <path d="M4 36h56" />
          <path d="M10 26c2 7 8 10 14 10s12-3 14-10z" />
          <rect x="44" y="31" width="14" height="5" rx="1" />
        </>,
      )}
    </ul>
  )
}
