import { AppError, isTemporaryStatus } from '../lib/errors'
import { isCoin } from '../lib/reference'
import type { AnalyzeResponse } from '../lib/types'
import type { Analyzer } from './types'

export const MAX_BASE64 = 4_000_000

/** La app ya avisa que no se vio el objeto: se quitan del aviso las frases que lo repiten. */
export function withoutReferenceNotice(aviso: string): string {
  return aviso
    .replace(/No se vio el objeto de referencia \(.*?\): las porciones son aproximadas\./g, '')
    .split(/(?<=[.!?])\s+/)
    .filter((s) => !/objeto de referencia/i.test(s))
    .join(' ')
    .trim()
}

export function createAppsScriptAnalyzer(url: string, { timeoutMs = 90_000 } = {}): Analyzer {
  return {
    async analyze({ token, imagen_base64, mime, referencia }, signal) {
      if (imagen_base64.length > MAX_BASE64) throw new AppError('imagen_muy_grande')
      const { id, uuid, nombre, largo_mm, ancho_mm } = referencia
      const body = JSON.stringify({
        token,
        imagen_base64,
        mime,
        referencia: { id: uuid ?? id, nombre, largo_mm, ancho_mm: isCoin(id) ? largo_mm : ancho_mm },
      })

      const controller = new AbortController()
      let timedOut = false
      const timer = setTimeout(() => {
        timedOut = true
        controller.abort()
      }, timeoutMs)
      const cancel = () => controller.abort()
      signal?.addEventListener('abort', cancel, { once: true })
      if (signal?.aborted) cancel()

      let data: AnalyzeResponse
      try {
        // text/plain evita la petición previa de CORS, que Apps Script no responde.
        const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body, signal: controller.signal })
        if (!res.ok) throw new AppError('respuesta_invalida', undefined, isTemporaryStatus(res.status))
        const text = await res.text()
        try {
          data = JSON.parse(text) as AnalyzeResponse
        } catch {
          throw new AppError('respuesta_invalida')
        }
      } catch (e) {
        if (signal?.aborted || e instanceof AppError) throw e
        throw new AppError(timedOut ? 'tiempo_agotado' : 'sin_conexion')
      } finally {
        clearTimeout(timer)
        signal?.removeEventListener('abort', cancel)
      }

      if (typeof data?.ok !== 'boolean' || (data.ok && !Array.isArray(data.alimentos))) throw new AppError('respuesta_invalida')
      if (data.ok && !data.referencia_detectada) return { ...data, aviso: withoutReferenceNotice(data.aviso ?? '') }
      return data
    },
  }
}
