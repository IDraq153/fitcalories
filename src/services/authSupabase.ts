import { isAuthRetryableFetchError, type AuthError, type Session, type SupabaseClient } from '@supabase/supabase-js'
import { AppError } from '../lib/errors'
import type { AuthService, SessionState, User } from './types'

const REMEMBERED = 'lc-usuario'

/** Sin buena señal, supabase-js reintenta la renovación unos 30 s: no se espera tanto. */
const TOKEN_WAIT_MS = 6000
function soon<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>
  const late = new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new AppError('sin_conexion')), TOKEN_WAIT_MS)))
  return Promise.race([work, late]).finally(() => clearTimeout(timer))
}

const AUTH_MESSAGES: Record<string, string> = {
  invalid_credentials: 'Correo o contraseña incorrectos.',
  email_not_confirmed: 'Confirma tu correo antes de entrar.',
  user_already_exists: 'Ese correo ya tiene una cuenta. Inicia sesión.',
  email_exists: 'Ese correo ya tiene una cuenta. Inicia sesión.',
  signup_disabled: 'El registro de cuentas nuevas está cerrado en este proyecto.',
  weak_password: 'La contraseña es muy débil. Usa al menos 6 caracteres.',
  email_address_invalid: 'Ese correo no es válido.',
  validation_failed: 'Revisa el correo y la contraseña.',
  over_request_rate_limit: 'Demasiados intentos. Espera un momento.',
  over_email_send_rate_limit: 'Demasiados intentos. Espera un momento.',
}

function authError(error: AuthError): AppError {
  if (isAuthRetryableFetchError(error)) return new AppError('sin_conexion')
  return new AppError('no_autorizado', AUTH_MESSAGES[error.code ?? ''] ?? `No se pudo completar (${error.code ?? error.status ?? 'error'}).`)
}

export function createSupabaseAuth(client: SupabaseClient, storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {
  let state: SessionState = { status: 'loading' }
  const listeners = new Set<(s: SessionState) => void>()
  const set = (next: SessionState) => {
    state = next
    listeners.forEach((l) => l(next))
  }

  // Quién había entrado: distingue "nunca entró" de "la sesión venció".
  const remembered = (): User | null => {
    try {
      return JSON.parse(storage.getItem(REMEMBERED) ?? 'null') as User | null
    } catch {
      return null
    }
  }

  // Quien ya había entrado ve la app al instante: sin internet, supabase-js tarda en contestar.
  const known = remembered()
  if (known) state = { status: 'signed_in', user: known, expired: false }

  const enter = (session: Session) => {
    const user = { id: session.user.id, email: session.user.email ?? '' }
    storage.setItem(REMEMBERED, JSON.stringify(user))
    set({ status: 'signed_in', user, expired: false })
  }

  client.auth.onAuthStateChange((event, session) => {
    if (session) return enter(session)
    const user = remembered()
    if (!user) return set({ status: 'signed_out' })
    if (event === 'SIGNED_OUT') return set({ status: 'signed_in', user, expired: true })
    // Arranque sin sesión utilizable: si solo falta internet, se entra igual.
    // setTimeout: supabase-js no permite llamar a auth dentro de este aviso.
    setTimeout(async () => {
      const { data, error } = await client.auth.getSession()
      if (data.session) return enter(data.session)
      set({ status: 'signed_in', user, expired: !(error && isAuthRetryableFetchError(error)) })
    })
  })

  const expire = () => {
    if (state.status === 'signed_in') set({ ...state, expired: true })
  }

  const service: AuthService = {
    subscribe(listener) {
      listeners.add(listener)
      listener(state)
      return () => listeners.delete(listener)
    },
    async getToken() {
      const { data, error } = await soon(client.auth.getSession())
      if (data.session) return data.session.access_token
      if (error && isAuthRetryableFetchError(error)) throw new AppError('sin_conexion')
      expire()
      throw new AppError('no_autorizado')
    },
    async refresh() {
      const { data, error } = await soon(client.auth.refreshSession())
      if (data.session) return true
      if (error && isAuthRetryableFetchError(error)) throw new AppError('sin_conexion')
      expire()
      return false
    },
    expire,
    async signIn(email, password) {
      const { data, error } = await client.auth.signInWithPassword({ email, password })
      if (error) throw authError(error)
      enter(data.session)
    },
    async signUp(email, password) {
      const { data, error } = await client.auth.signUp({ email, password })
      if (error) throw authError(error)
      if (!data.session) return 'confirm_email'
      enter(data.session)
      return 'signed_in'
    },
    async signOut() {
      const user = remembered()
      storage.removeItem(REMEMBERED)
      // Solo este dispositivo: no cierra las sesiones de otros.
      const { error } = await client.auth.signOut({ scope: 'local' })
      if (error && (await client.auth.getSession()).data.session) {
        if (user) storage.setItem(REMEMBERED, JSON.stringify(user))
        throw authError(error)
      }
      set({ status: 'signed_out' })
    },
  }

  return Object.assign(service, { userId: () => (state.status === 'signed_in' ? state.user.id : '') })
}
