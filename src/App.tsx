import { useEffect, useState, useSyncExternalStore } from 'react'
import { Camera, ChartColumn, LogOut, Ruler, Target } from 'lucide-react'
import { CaptureFlow } from './components/CaptureFlow'
import { History } from './components/History'
import { Login } from './components/Login'
import { Plan, type PlanView } from './components/Plan'
import { References } from './components/References'
import { usePending } from './components/usePending'
import { dayKey } from './lib/date'
import { messageOf } from './lib/errors'
import { auth, isDemo, offline, plan, references } from './services'
import type { SessionState } from './services/types'

type Tab = 'registrar' | 'historial' | 'plan' | 'objetos'

const TABS = [
  { id: 'registrar', label: 'Registrar', icon: Camera },
  { id: 'historial', label: 'Historial', icon: ChartColumn },
  { id: 'plan', label: 'Plan', icon: Target },
  { id: 'objetos', label: 'Objetos', icon: Ruler },
] as const

export default function App() {
  const [session, setSession] = useState<SessionState>({ status: 'loading' })
  useEffect(() => auth.subscribe(setSession), [])
  // Sin Background Sync en iOS: se reintenta al abrir, al entrar, al volver la red y al volver a la app.
  useEffect(() => {
    const queue = offline
    if (!queue) return
    const run = () => {
      if (document.visibilityState !== 'visible') return
      references.sync?.()
      plan.sync()
      queue.sync()
    }
    const unsubscribe = auth.subscribe((s) => s.status === 'signed_in' && !s.expired && run())
    window.addEventListener('online', run)
    document.addEventListener('visibilitychange', run)
    return () => {
      unsubscribe()
      window.removeEventListener('online', run)
      document.removeEventListener('visibilitychange', run)
    }
  }, [])

  if (session.status === 'loading') return null
  if (session.status === 'signed_out') {
    return (
      <>
        <header className="top">
          <span className="brand">FitCalories</span>
        </header>
        <main>
          <Login />
        </main>
      </>
    )
  }
  return (
    <>
      {/* Con la sesión vencida solo se oculta, para no perder la foto ni el resultado. */}
      <div hidden={session.expired}>
        {/* key: otra cuenta empieza con la pantalla limpia. */}
        <Shell key={session.user.id} />
      </div>
      {session.expired && (
        <>
          <header className="top">
            <span className="brand">FitCalories</span>
          </header>
          <main>
            <Login expiredEmail={session.user.email} />
          </main>
        </>
      )}
    </>
  )
}

function SignOut() {
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  const waiting = usePending().length
  return (
    <button
      className="signout"
      onBlur={() => setConfirm(false)}
      onClick={async () => {
        setError('')
        if (!confirm) return setConfirm(true)
        try {
          await auth.signOut()
        } catch (e) {
          setConfirm(false)
          setError(messageOf(e, 'No se pudo salir'))
        }
      }}
    >
      <LogOut size={16} aria-hidden /> {error || (confirm ? (waiting ? `${waiting} sin subir. ¿Salir?` : 'Toca otra vez para salir') : 'Salir')}
    </button>
  )
}

const subscribeOnline = (notify: () => void) => {
  window.addEventListener('online', notify)
  window.addEventListener('offline', notify)
  return () => {
    window.removeEventListener('online', notify)
    window.removeEventListener('offline', notify)
  }
}

function Shell() {
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine)
  const waiting = usePending().length
  const [tab, setTab] = useState<Tab>('registrar')
  const [day, setDay] = useState(() => dayKey(new Date()))

  const [planView, setPlanView] = useState<PlanView>('hoy')

  const go = (next: Tab) => {
    if (next === 'historial' && tab !== 'historial') setDay(dayKey(new Date()))
    setTab(next)
    window.scrollTo(0, 0)
  }

  return (
    <>
      <header className="top">
        <span className="brand">FitCalories</span>
        {!isDemo && !online && <span className="badge">Sin conexión</span>}
        {isDemo ? <span className="badge">Modo de prueba</span> : <SignOut />}
      </header>
      <main>
        {/* Registrar queda montado para no perder un análisis al cambiar de pestaña. */}
        <div hidden={tab !== 'registrar'}>
          <CaptureFlow
            refresh={tab}
            onPending={() => go('historial')}
            onSaved={(key) => {
              setDay(key)
              setTab('historial')
              window.scrollTo(0, 0)
            }}
          />
        </div>
        {tab === 'historial' && <History day={day} onDay={setDay} />}
        {tab === 'plan' && <Plan view={planView} onView={setPlanView} />}
        {tab === 'objetos' && <References />}
      </main>
      <nav className="tabs">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}>
            <Icon size={22} aria-hidden />
            {label}
            {id === 'historial' && waiting > 0 && (
              <span className="count" aria-label={`${waiting} pendientes`}>
                {waiting}
              </span>
            )}
          </button>
        ))}
      </nav>
    </>
  )
}
