import type { ReferenceObject } from './types'

/** Mismos valores que la semilla de supabase/01_esquema.sql. Tenedor y cuchara son medidas típicas aproximadas: conviene medir las propias y editarlas. */
export const DEFAULT_REFERENCES: ReferenceObject[] = [
  { id: 'tenedor', nombre: 'Tenedor de mesa', largo_mm: 200, ancho_mm: 25 },
  { id: 'cuchara', nombre: 'Cuchara de sopa', largo_mm: 195, ancho_mm: 42 },
  { id: 'tarjeta_dni', nombre: 'Tarjeta tipo DNI', largo_mm: 85.6, ancho_mm: 53.98 },
  { id: 'moneda_1_sol', nombre: 'Moneda de 1 sol', largo_mm: 25.5, ancho_mm: 25.5 },
]

export const isCoin = (id: ReferenceObject['id']) => id === 'moneda_1_sol'

/** Medida para mostrar, con un decimal como máximo. */
export const shortMm = (n: number) => Math.round(n * 10) / 10

export const MIN_MM = 1
/** El Apps Script ignora medidas mayores. */
export const MAX_MM = 1000
export const validMm = (n: unknown): n is number => typeof n === 'number' && n >= MIN_MM && n <= MAX_MM
