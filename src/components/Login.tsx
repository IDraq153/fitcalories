import { useState } from 'react'
import { messageOf } from '../lib/errors'
import { auth } from '../services'
import { usePending } from './usePending'

interface Props {
  /** La sesión venció: se muestra encima de lo que la persona estaba haciendo. */
  expiredEmail?: string
}

export function Login({ expiredEmail }: Props) {
  const [creating, setCreating] = useState(false)
  const [email, setEmail] = useState(expiredEmail ?? '')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const expired = expiredEmail !== undefined
  const waiting = usePending().length
  const [confirmOut, setConfirmOut] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setNote('')
    try {
      if (!creating) await auth.signIn(email.trim(), password)
      else if ((await auth.signUp(email.trim(), password)) === 'confirm_email') {
        setCreating(false)
        setNote('Cuenta creada. Confirma tu correo y luego inicia sesión.')
      }
    } catch (err) {
      setError(messageOf(err, 'No se pudo iniciar sesión. Inténtalo otra vez.'))
    }
    setBusy(false)
  }

  return (
    <form className="login" onSubmit={submit}>
      <h1>{expired ? 'Tu sesión venció' : creating ? 'Crear cuenta' : 'Iniciar sesión'}</h1>
      {expired && <p className="sub">Entra otra vez. Lo que tenías en pantalla sigue ahí.</p>}
      <label>
        <span>Correo</span>
        <input type="email" name="email" autoComplete="username" autoCapitalize="none" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label>
        <span>Contraseña</span>
        <input
          type="password"
          name="password"
          autoComplete={creating ? 'new-password' : 'current-password'}
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {error && (
        <p className="warn" role="alert">
          {error}
        </p>
      )}
      {note && <p className="note" role="status">{note}</p>}
      <button className="btn primary big" disabled={busy}>
        {busy ? 'Un momento…' : creating ? 'Crear cuenta' : 'Entrar'}
      </button>
      {expired ? (
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            if (waiting && !confirmOut) return setConfirmOut(true)
            auth.signOut().catch((err) => setError(messageOf(err, 'No se pudo cerrar la sesión.')))
          }}
        >
          {confirmOut ? `${waiting} sin subir quedan aquí. Toca otra vez` : 'Cerrar sesión'}
        </button>
      ) : (
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            setCreating(!creating)
            setError('')
            setNote('')
          }}
        >
          {creating ? 'Ya tengo cuenta' : 'Crear cuenta nueva'}
        </button>
      )}
    </form>
  )
}
