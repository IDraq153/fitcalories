import { AppError, isTemporaryStatus } from '../lib/errors'
import type { AuthService } from './types'

export interface QueryResult {
  data: unknown
  error: { code?: string; message: string } | null
  status: number
}

export type Run = <T = unknown>(query: () => PromiseLike<QueryResult>) => Promise<T>

/** Ejecuta una consulta y traduce sus errores. Ante sesión vencida renueva y reintenta una vez. */
export function createRunner(auth: Pick<AuthService, 'refresh' | 'expire'>): Run {
  const expired = (r: QueryResult) => r.status === 401 || /^PGRST30[1-3]$/.test(r.error?.code ?? '')
  return async <T,>(query: () => PromiseLike<QueryResult>) => {
    // Sin red, ni se intenta: supabase-js tardaría unos 30 s en rendirse al renovar el token.
    if (globalThis.navigator?.onLine === false) throw new AppError('sin_conexion')
    let result = await query()
    if (result.error && expired(result)) {
      if (!(await auth.refresh())) throw new AppError('no_autorizado')
      result = await query()
      if (result.error && expired(result)) {
        auth.expire()
        throw new AppError('no_autorizado')
      }
    }
    if (!result.error) return result.data as T
    // postgrest-js usa estado 0 cuando la petición no llegó.
    if (!result.status) throw new AppError('sin_conexion')
    throw new AppError('servidor', `La base de datos rechazó la operación (${result.error.code || result.status}). Inténtalo otra vez.`, isTemporaryStatus(result.status))
  }
}
