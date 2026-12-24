import { useEffect, useSyncExternalStore } from 'react'
import { plan } from '../services'
import { PlanEntreno } from './PlanEntreno'
import { PlanHoy } from './PlanHoy'
import { PlanDatos } from './PlanDatos'
import { usePlan } from './usePlan'

export type PlanView = 'hoy' | 'entreno' | 'datos'

const VIEWS: { id: PlanView; label: string }[] = [
  { id: 'hoy', label: 'Hoy' },
  { id: 'entreno', label: 'Entreno' },
  { id: 'datos', label: 'Mis datos' },
]

const subscribeOnline = (notify: () => void) => {
  window.addEventListener('online', notify)
  window.addEventListener('offline', notify)
  return () => {
    window.removeEventListener('online', notify)
    window.removeEventListener('offline', notify)
  }
}

export function Plan({ view, onView }: { view: PlanView; onView: (v: PlanView) => void }) {
  const state = usePlan()
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine)
  useEffect(() => void plan.sync(), [])
  const go = (v: PlanView) => {
    onView(v)
    window.scrollTo(0, 0)
  }
  return (
    <section>
      <div className="segmented three">
        {VIEWS.map((v) => (
          <button key={v.id} aria-pressed={view === v.id} onClick={() => go(v.id)}>
            {v.label}
          </button>
        ))}
      </div>
      {state.aviso && (
        <p className="warn" role="alert">
          {state.aviso}
        </p>
      )}
      {state.sinSubir && !online && (
        <p className="note center" role="status">
          Guardado en este teléfono; se subirá al volver la conexión.
        </p>
      )}
      {state.cargando ? (
        <p className="empty">Cargando tu plan…</p>
      ) : view === 'hoy' ? (
        <PlanHoy onGo={go} />
      ) : view === 'entreno' ? (
        <PlanEntreno />
      ) : (
        <PlanDatos onDone={() => go('hoy')} />
      )}
    </section>
  )
}
