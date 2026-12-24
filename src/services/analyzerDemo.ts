import { FOODS } from '../data/foods'
import { foodName, macrosFor } from '../lib/nutrition'
import type { AnalyzeResponse, Confianza, MealItem } from '../lib/types'
import type { Analyzer } from './types'

export type DemoCase = 'ok' | 'sin_referencia' | 'error'

export interface DemoOptions {
  delayMs?: number
  random?: () => number
  /** Fuerza un caso (para pruebas). undefined = al azar. */
  forced?: () => DemoCase | undefined
}

const item = (name: string, estado: string, gramos: number, confianza: Confianza): MealItem => {
  const food = FOODS.find((f) => f.nombre === name && f.estado === estado)
  if (!food) throw new Error(`No existe en la tabla: ${name}`)
  return { nombre: foodName(food), alimento_id: food.id, gramos, confianza, ...macrosFor(food, gramos) }
}

const samples = (): MealItem[][] => [
  [
    item('Arroz blanco', 'cocido', 180, 'alta'),
    item('Pechuga de pollo sin piel', 'cocida', 130, 'alta'),
    item('Palta', 'cruda', 50, 'media'),
    { nombre: 'Salsa criolla', alimento_id: null, gramos: 40, kcal: 20, proteina_g: 0.5, carbohidratos_g: 4, grasa_g: 0.3, confianza: 'baja' },
  ],
  [item('Lomo saltado con arroz y papas fritas', '1 plato', 430, 'media'), item('Chicha morada', '1 vaso (250 ml)', 250, 'media')],
  [item('Pan francés', 'listo', 70, 'alta'), item('Huevo de gallina', 'frito', 100, 'alta'), item('Plátano de seda', 'crudo', 110, 'media')],
  [item('Ají de gallina con arroz y papa', '1 plato', 420, 'media')],
]

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer)
      reject(new DOMException('Cancelado', 'AbortError'))
    }
    const timer = setTimeout(resolve, ms)
    if (signal?.aborted) abort()
    signal?.addEventListener('abort', abort, { once: true })
  })

export function createDemoAnalyzer({ delayMs = 1200, random = Math.random, forced }: DemoOptions = {}): Analyzer {
  return {
    async analyze(_request, signal) {
      await wait(delayMs, signal)
      const which = forced?.() ?? (random() < 0.2 ? 'sin_referencia' : 'ok')
      if (which === 'error') {
        return { ok: false, error: 'modelo_error', alimentos: [], referencia_detectada: false, confianza: 'baja', aviso: 'No se pudo analizar la foto (error de prueba).' }
      }
      const all = samples()
      const found = which === 'ok'
      const alimentos = all[Math.min(all.length - 1, Math.floor(random() * all.length))]
      const response: AnalyzeResponse = {
        ok: true,
        error: null,
        alimentos: found ? alimentos : alimentos.map((a) => ({ ...a, confianza: 'baja' })),
        referencia_detectada: found,
        confianza: found ? 'media' : 'baja',
        aviso: 'Datos de ejemplo: en modo de prueba no se analiza tu foto.',
      }
      return response
    },
  }
}
