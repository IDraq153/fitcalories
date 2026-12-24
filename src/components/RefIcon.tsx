import type { ReferenciaId } from '../lib/types'

export function RefIcon({ id, size = 44 }: { id: ReferenciaId; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {id === 'tenedor' && <path d="M17 5v11c0 4 3 6 7 6s7-2 7-6V5M24 5v12M24 22v21" />}
      {id === 'cuchara' && (
        <>
          <ellipse cx="24" cy="14" rx="8" ry="10" />
          <path d="M24 24v19" />
        </>
      )}
      {id === 'tarjeta_dni' && (
        <>
          <rect x="4" y="11" width="40" height="26" rx="3" />
          <rect x="10" y="18" width="10" height="12" rx="1" />
          <path d="M26 20h11M26 27h8" />
        </>
      )}
      {id === 'moneda_1_sol' && (
        <>
          <circle cx="24" cy="24" r="16" />
          <text x="24" y="30" textAnchor="middle" fontSize="17" fontWeight="700" fill="currentColor" stroke="none">
            1
          </text>
        </>
      )}
    </svg>
  )
}
