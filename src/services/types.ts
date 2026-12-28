import type { AnalyzeRequest, AnalyzeResponse, Meal, ReferenceObject, ReferenciaId, Version } from '../lib/types'

export interface Analyzer {
  analyze(request: AnalyzeRequest, signal?: AbortSignal): Promise<AnalyzeResponse>
}

export interface MealRepository {
  /** Comidas con from <= fecha < to. Sin rango, todas. */
  list(range?: { from: Date; to: Date }): Promise<Meal[]>
  /** Inserta o reemplaza por client_id (seguro de reintentar). */
  save(meal: Meal): Promise<void>
  remove(clientId: string): Promise<void>
}

export interface VersionStore {
  /** La más nueva primero. Sin red devuelve la copia del teléfono. */
  list(): Promise<Version[]>
  save(version: Version): Promise<void>
  remove(id: string): Promise<void>
}

export interface ReferenceStore {
  list(): Promise<ReferenceObject[]>
  save(objects: ReferenceObject[]): Promise<void>
  reset(): Promise<ReferenceObject[]>
  /** Solo en modo conectado: sube los cambios hechos sin conexión. */
  sync?(): Promise<void>
  getLast(): ReferenciaId
  setLast(id: ReferenciaId): void
}

export interface User {
  id: string
  email: string
}

export type SessionState =
  | { status: 'loading' }
  | { status: 'signed_out' }
  /** expired: hay que volver a entrar, pero la pantalla se conserva detrás. */
  | { status: 'signed_in'; user: User; expired: boolean }

export interface AuthService {
  subscribe(listener: (state: SessionState) => void): () => void
  /** Token que viaja en la petición de análisis. */
  getToken(): Promise<string>
  /** Renueva la sesión. false = ya no se puede y queda marcada como vencida. */
  refresh(): Promise<boolean>
  /** Pide volver a iniciar sesión sin perder lo que hay en pantalla. */
  expire(): void
  signIn(email: string, password: string): Promise<void>
  signUp(email: string, password: string): Promise<'signed_in' | 'confirm_email'>
  signOut(): Promise<void>
}
