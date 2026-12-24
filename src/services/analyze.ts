import { analyzeError, AppError } from '../lib/errors'
import { foodById, totals } from '../lib/nutrition'
import type { Meal, ReferenceObject, TipoComida } from '../lib/types'
import type { Analyzer, AuthService } from './types'

export interface AnalysisInput {
  client_id: string
  fecha: string
  tipo: TipoComida
  miniatura: string
  imagen_base64: string
  mime: string
  referencia: ReferenceObject
}

/** Analiza una foto y arma la comida (sin guardar). La usan la pantalla de registro y la cola. */
export async function analyzeMeal(
  analyzer: Analyzer,
  auth: Pick<AuthService, 'getToken' | 'refresh'>,
  input: AnalysisInput,
  signal?: AbortSignal,
): Promise<{ meal: Meal; notice: string | null }> {
  const { imagen_base64, mime, referencia, client_id, fecha, tipo, miniatura } = input
  const send = async () => analyzer.analyze({ token: await auth.getToken(), imagen_base64, mime, referencia }, signal)
  let response = await send()
  // El token pudo vencer justo ahora: se renueva y se intenta una vez más.
  if (response.error === 'no_autorizado' && (await auth.refresh())) {
    response = await send()
    // Otra negativa con la sesión nueva no se arregla entrando otra vez: se muestra el motivo.
    if (response.error === 'no_autorizado') throw new AppError('sin_permiso', response.aviso || undefined)
  }
  // En el contrato, `error` es un código y `aviso` es el texto para la persona.
  if (!response.ok) throw analyzeError(response.error, response.aviso)
  // Las cifras ya vienen calculadas con la tabla; solo se descarta un id que aquí no exista.
  const items = response.alimentos.map((a) => (foodById(a.alimento_id) ? a : { ...a, alimento_id: null }))
  return {
    notice: response.aviso,
    meal: {
      client_id,
      fecha,
      tipo,
      miniatura,
      confianza: response.confianza,
      referencia_id: referencia.id,
      referencia_detectada: response.referencia_detectada,
      items,
      ...totals(items),
    },
  }
}
