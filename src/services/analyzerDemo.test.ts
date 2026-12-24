import { describe, expect, it } from 'vitest'
import { fit } from '../lib/image'
import { DEFAULT_REFERENCES } from '../lib/reference'
import { createDemoAnalyzer, type DemoCase } from './analyzerDemo'

const request = { token: 'demo', imagen_base64: '', mime: 'image/jpeg', referencia: DEFAULT_REFERENCES[0] }
const run = (forced: DemoCase, r = 0) => createDemoAnalyzer({ delayMs: 0, random: () => r, forced: () => forced }).analyze(request)

describe('analizador de prueba', () => {
  it('devuelve alimentos con la referencia detectada', async () => {
    for (const r of [0, 0.3, 0.6, 0.99]) {
      const res = await run('ok', r)
      expect(res).toMatchObject({ ok: true, referencia_detectada: true, confianza: 'media' })
      expect(res.alimentos.length).toBeGreaterThan(0)
      expect(res.aviso).toContain('ejemplo')
    }
  })
  it('baja la confianza si no encuentra la referencia', async () => {
    const res = await run('sin_referencia')
    expect(res).toMatchObject({ ok: true, referencia_detectada: false, confianza: 'baja' })
    expect(res.alimentos.every((a) => a.confianza === 'baja')).toBe(true)
  })
  it('puede fallar', async () => {
    expect(await run('error')).toMatchObject({ ok: false, alimentos: [] })
  })
  it('se puede cancelar', async () => {
    const controller = new AbortController()
    const pending = createDemoAnalyzer({ delayMs: 1000 }).analyze(request, controller.signal)
    controller.abort()
    await expect(pending).rejects.toThrow('Cancelado')
  })
})

describe('tamaño de la foto', () => {
  it('limita el lado mayor sin agrandar', () => {
    expect(fit(4032, 3024, 1280)).toEqual({ width: 1280, height: 960 })
    expect(fit(600, 800, 1280)).toEqual({ width: 600, height: 800 })
  })
})
