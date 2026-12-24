export type Confianza = 'alta' | 'media' | 'baja'
export type TipoComida = 'desayuno' | 'almuerzo' | 'cena' | 'snack'
export type ReferenciaId = 'tenedor' | 'cuchara' | 'tarjeta_dni' | 'moneda_1_sol'

export interface Food {
  id: number
  tipo: 'alimento' | 'plato'
  nombre: string
  estado: string
  porcion_g: number
  kcal_100g: number
  kcal_porcion: number
  /** Por 100 g (alimento) o por porción (plato), según `base`. */
  proteina_g: number
  carbohidratos_g: number
  grasa_g: number
  base: '100g' | 'porcion'
  fuente: string
}

export interface ReferenceObject {
  id: ReferenciaId
  nombre: string
  largo_mm: number
  ancho_mm: number
  /** Id de la fila en Supabase. No existe en modo de prueba. */
  uuid?: string
}

export interface Macros {
  kcal: number
  proteina_g: number
  carbohidratos_g: number
  grasa_g: number
}

export interface MealItem extends Macros {
  nombre: string
  alimento_id: number | null
  gramos: number
  confianza: Confianza
}

export interface Meal extends Macros {
  client_id: string
  /** ISO 8601. Los días se agrupan por la fecha local del dispositivo. */
  fecha: string
  tipo: TipoComida
  /** data URL JPEG pequeña; cadena vacía si no hay foto. */
  miniatura: string
  confianza: Confianza
  /** Código del objeto usado; null si ese objeto ya no existe. */
  referencia_id: ReferenciaId | null
  referencia_detectada: boolean
  items: MealItem[]
}

export interface AnalyzeRequest {
  token: string
  /** JPEG en base64, sin el prefijo data:. */
  imagen_base64: string
  mime: string
  referencia: ReferenceObject
}

export interface AnalyzeResponse {
  ok: boolean
  error: string | null
  alimentos: MealItem[]
  referencia_detectada: boolean
  confianza: Confianza
  aviso: string | null
}
