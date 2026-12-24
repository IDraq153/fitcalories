/** Códigos del Apps Script más los que detecta la propia app. */
export type ErrorCode =
  | 'no_autorizado'
  /** El servidor sigue negando el acceso con la sesión recién renovada. */
  | 'sin_permiso'
  | 'solicitud_invalida'
  | 'imagen_muy_grande'
  | 'limite_diario'
  | 'config_faltante'
  | 'modelo_error'
  | 'sin_conexion'
  | 'tiempo_agotado'
  | 'respuesta_invalida'
  | 'servidor'

const MESSAGES: Record<ErrorCode, string> = {
  no_autorizado: 'Tu sesión venció. Inicia sesión otra vez.',
  sin_permiso: 'Esta cuenta no tiene permiso para analizar fotos.',
  solicitud_invalida: 'El servidor no aceptó la foto. Prueba con otra.',
  imagen_muy_grande: 'La foto es demasiado grande. Prueba con otra.',
  limite_diario: 'Llegaste al límite de fotos por hoy. Mañana podrás analizar más.',
  config_faltante: 'Falta configurar el servidor. Revisa las propiedades del script.',
  modelo_error: 'No se pudo analizar la foto. Reintenta en un momento.',
  sin_conexion: 'No hay conexión con el servidor. Revisa tu internet y reintenta.',
  tiempo_agotado: 'El servidor tardó demasiado en responder. Reintenta.',
  respuesta_invalida: 'El servidor de análisis respondió algo inesperado. Revisa que el Apps Script esté publicado con acceso para cualquier usuario.',
  servidor: 'La base de datos rechazó la operación. Inténtalo otra vez.',
}

export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    message: string = MESSAGES[code],
    /** Fallo pasajero del servidor: vale la pena reintentar más tarde. */
    public temporary = false,
  ) {
    super(message)
    this.name = 'AppError'
  }
}

/** true si el mismo envío puede funcionar más tarde sin cambiar nada. */
export const isRetryable = (e: unknown) => e instanceof AppError && (e.temporary || e.code === 'sin_conexion' || e.code === 'tiempo_agotado')

export const isTemporaryStatus = (status: number) => status >= 500 || status === 408 || status === 429

/** Mensaje en español para un código del servidor; `aviso` añade el detalle cuando lo hay. */
export function analyzeError(code: string | null, aviso?: string | null): AppError {
  const known = code && code in MESSAGES ? (code as ErrorCode) : 'modelo_error'
  if (!aviso) return new AppError(known)
  // En config_faltante el aviso dice qué falta; en el resto ya es un mensaje completo.
  return new AppError(known, known === 'config_faltante' ? `${MESSAGES[known]} ${aviso}` : aviso)
}

export const messageOf = (e: unknown, fallback: string) => (e instanceof AppError ? e.message : fallback)
