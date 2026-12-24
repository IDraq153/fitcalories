// Cálculos de la pestaña Plan: metas diarias, gasto del entreno, estado y sugerencias.
// Todo se calcula en el teléfono. Fuentes y decisiones en docs/plan.md.
import { FOODS } from '../data/foods'
import { macrosFor } from './nutrition'
import type { Food, Macros } from './types'

export type Sexo = 'mujer' | 'hombre'
export type Actividad = 'sentado' | 'ligero' | 'activo' | 'muy_activo'
export type Objetivo = 'definir' | 'mantener' | 'volumen' | 'recomposicion'
export type TipoEntreno = 'fuerza' | 'cardio' | 'deporte'
export type Intensidad = 'suave' | 'media' | 'fuerte'

export interface Perfil {
  sexo: Sexo
  edad: number
  talla_cm: number
  peso_kg: number
  actividad: Actividad
  dias_entreno: number
  objetivo: Objetivo
  /** Metas puestas a mano; null = calculadas. */
  manual: Macros | null
  /** Historial de peso, un valor por día (AAAA-MM-DD). */
  pesos: { fecha: string; kg: number }[]
}

export interface Entreno {
  id: string
  /** ISO 8601. */
  fecha: string
  tipo: TipoEntreno
  /** Cardio o deporte elegido; vacío en fuerza. */
  actividad: string
  /** Grupos musculares (solo fuerza). */
  grupos: string[]
  minutos: number
  intensidad: Intensidad
  kcal: number
}

export const LIMITES = { edad: [12, 100], talla_cm: [120, 230], peso_kg: [30, 300], minutos: [1, 600] } as const
export const limitar = (n: number, [min, max]: readonly [number, number]) => (Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min)

export const ACTIVIDADES: { id: Actividad; label: string; hint: string; factor: number }[] = [
  { id: 'sentado', label: 'Sentado', hint: 'Estudio u oficina', factor: 1.2 },
  { id: 'ligero', label: 'Ligero', hint: 'Camino algo', factor: 1.35 },
  { id: 'activo', label: 'Activo', hint: 'De pie casi todo el día', factor: 1.5 },
  { id: 'muy_activo', label: 'Muy activo', hint: 'Trabajo físico', factor: 1.65 },
]

/** ajuste: fracción sobre el gasto sin entreno. proteina: g por kg. */
export const OBJETIVOS: { id: Objetivo; label: string; hint: string; ajuste: number; proteina: number }[] = [
  { id: 'definir', label: 'Definir', hint: 'Bajar grasa y marcar músculo', ajuste: -0.2, proteina: 2 },
  { id: 'mantener', label: 'Mantener', hint: 'Quedarte en tu peso', ajuste: 0, proteina: 1.6 },
  { id: 'volumen', label: 'Volumen', hint: 'Ganar músculo y subir de peso', ajuste: 0.1, proteina: 1.8 },
  { id: 'recomposicion', label: 'Recomposición', hint: 'Menos grasa y más músculo, lento', ajuste: -0.05, proteina: 2 },
]

const DEFICIT_MAX = 500
const GRASA_MIN_KG = 0.8
const GRASA_PARTE = 0.25
const IMC_REF = 27

const numero = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() ? Number(v.replace(',', '.')) : NaN)

/** Perfil limpio y dentro de rango, o null si faltan datos. */
export function limpiarPerfil(raw: unknown): Perfil | null {
  const p = raw as Partial<Perfil> | null | undefined
  if (!p || typeof p !== 'object') return null
  const [edad, talla, peso] = [numero(p.edad), numero(p.talla_cm), numero(p.peso_kg)]
  if (![edad, talla, peso].every((n) => Number.isFinite(n) && n > 0)) return null
  const m = p.manual
  return {
    sexo: p.sexo === 'hombre' ? 'hombre' : 'mujer',
    edad: Math.round(limitar(edad, LIMITES.edad)),
    talla_cm: Math.round(limitar(talla, LIMITES.talla_cm)),
    peso_kg: Math.round(limitar(peso, LIMITES.peso_kg) * 10) / 10,
    actividad: ACTIVIDADES.find((a) => a.id === p.actividad)?.id ?? 'sentado',
    dias_entreno: Math.round(limitar(numero(p.dias_entreno), [0, 7])),
    objetivo: OBJETIVOS.find((o) => o.id === p.objetivo)?.id ?? 'mantener',
    manual:
      m && typeof m === 'object'
        ? {
            kcal: Math.round(limitar(numero(m.kcal), [0, 8000])),
            proteina_g: Math.round(limitar(numero(m.proteina_g), [0, 500])),
            carbohidratos_g: Math.round(limitar(numero(m.carbohidratos_g), [0, 1200])),
            grasa_g: Math.round(limitar(numero(m.grasa_g), [0, 400])),
          }
        : null,
    pesos: Array.isArray(p.pesos) ? p.pesos.filter((x) => x && typeof x.fecha === 'string' && x.kg > 0).slice(-60) : [],
  }
}

/** Mifflin-St Jeor. */
export const tmb = (p: Perfil) => 10 * p.peso_kg + 6.25 * p.talla_cm - 5 * p.edad + (p.sexo === 'hombre' ? 5 : -161)

/** Gasto diario SIN el entreno: el entreno se suma aparte cuando se registra. */
export const gastoBase = (p: Perfil) => tmb(p) * ACTIVIDADES.find((a) => a.id === p.actividad)!.factor

export const imc = (p: Perfil) => p.peso_kg / (p.talla_cm / 100) ** 2

/** Sin déficit para menores de 18 ni con bajo peso. */
export const sinDeficit = (p: Perfil) => p.edad < 18 || imc(p) < 18.5

/** Lo mínimo que la app recomienda comer. */
export function minimoKcal(p: Perfil): number {
  return Math.ceil(Math.max(tmb(p), p.sexo === 'hombre' ? 1500 : 1200, sinDeficit(p) ? gastoBase(p) : 0) / 10) * 10
}

export interface Metas extends Macros {
  /** Explicaciones cuando se cambió lo pedido por seguridad. */
  avisos: string[]
}

/** Meta de un día sin entreno. */
export function metasBase(p: Perfil): Metas {
  const avisos: string[] = []
  const protegido = sinDeficit(p)
  const elegido = OBJETIVOS.find((o) => o.id === p.objetivo)!
  const objetivo = protegido && elegido.ajuste < 0 ? OBJETIVOS[1] : elegido
  if (objetivo !== elegido) avisos.push(`${p.edad < 18 ? 'Con menos de 18 años' : 'Con bajo peso'} no se recomienda bajar calorías: tu meta es de mantenimiento.`)
  const minimo = minimoKcal(p)
  if (p.manual) {
    if (p.manual.kcal < minimo) avisos.push(`Subimos tus calorías a ${minimo}, el mínimo seguro para ti.`)
    return { ...p.manual, kcal: Math.max(minimo, p.manual.kcal), avisos }
  }
  const gasto = gastoBase(p)
  const kcal = Math.max(minimo, Math.round((gasto + Math.max(-DEFICIT_MAX, gasto * objetivo.ajuste)) / 10) * 10)
  // Con sobrepeso, proteína y grasa se calculan sobre un peso de referencia.
  const peso = Math.min(p.peso_kg, IMC_REF * (p.talla_cm / 100) ** 2)
  let proteina = Math.round(objetivo.proteina * peso)
  let grasa = Math.round(Math.max(GRASA_MIN_KG * peso, (GRASA_PARTE * kcal) / 9))
  if (proteina * 4 + grasa * 9 > kcal) {
    proteina = Math.round(1.6 * peso)
    grasa = Math.round(GRASA_MIN_KG * peso)
  }
  return { kcal, proteina_g: proteina, carbohidratos_g: Math.max(0, Math.round((kcal - proteina * 4 - grasa * 9) / 4)), grasa_g: grasa, avisos }
}

export const kcalEntrenos = (entrenos: readonly Entreno[]) => Math.min(2500, Math.round(entrenos.reduce((s, e) => s + e.kcal, 0)))

/** Meta del día: la base más lo gastado entrenando, sobre todo en carbohidratos. */
export function metasDelDia(p: Perfil, entrenos: readonly Entreno[]): Metas & { extra: number } {
  const base = metasBase(p)
  const extra = kcalEntrenos(entrenos)
  return {
    ...base,
    extra,
    kcal: base.kcal + extra,
    carbohidratos_g: base.carbohidratos_g + Math.round((extra * 0.8) / 4),
    grasa_g: base.grasa_g + Math.round((extra * 0.2) / 9),
  }
}

// ---------- Entreno ----------

export const GRUPOS = ['Pecho', 'Espalda', 'Piernas', 'Glúteos', 'Hombros', 'Brazos', 'Abdomen', 'Todo el cuerpo']

/** MET por intensidad [suave, media, fuerte], del Compendium of Physical Activities 2024. */
type Met = [number, number, number]
const MET_FUERZA: Met = [3.5, 5, 6]
export const CARDIO: Record<string, Met> = {
  Caminar: [3, 3.8, 4.8],
  Correr: [7.5, 9.3, 11],
  Bicicleta: [4, 6.8, 8],
  Elíptica: [4, 5, 9],
  Nadar: [6, 8, 10.5],
  'Saltar soga': [8, 9, 11],
  HIIT: [7, 8, 11],
}
export const DEPORTES: Record<string, Met> = {
  Fútbol: [7, 8, 9.5],
  Futsal: [6, 7.8, 9],
  Vóley: [3, 4, 6],
  Básquet: [6, 7.5, 8],
  Tenis: [4.5, 6.8, 8],
  Box: [5.8, 7.8, 12.3],
  Baile: [3.5, 5.5, 7.8],
}

/** Kcal extra (MET − 1): el gasto en reposo ya está contado en el día. */
export function kcalEntreno(tipo: TipoEntreno, actividad: string, intensidad: Intensidad, minutos: number, pesoKg: number): number {
  const met = tipo === 'fuerza' ? MET_FUERZA : ((tipo === 'cardio' ? CARDIO : DEPORTES)[actividad] ?? [4, 6, 8])
  const i = intensidad === 'suave' ? 0 : intensidad === 'media' ? 1 : 2
  return Math.round(((met[i] - 1) * limitar(pesoKg, LIMITES.peso_kg) * limitar(minutos, LIMITES.minutos)) / 60)
}

export const nombreEntreno = (e: Entreno) => (e.tipo === 'fuerza' ? (e.grupos.length ? e.grupos.join(', ') : 'Fuerza') : e.actividad)

// ---------- Estado del día ----------

export type Estado = 'por_empezar' | 'bien' | 'cumplido' | 'falta' | 'pasaste'
export type Clave = keyof Macros

export const ESTADO_TEXTO: Record<Estado, string> = {
  por_empezar: 'Por empezar',
  bien: 'Vas bien',
  cumplido: 'Cumplido',
  falta: 'Te falta',
  pasaste: 'Te pasaste',
}

/** Parte de la meta que se esperaría haber comido a esa hora. */
const RITMO: [number, number][] = [[0, 0], [7, 0], [10, 0.25], [14, 0.55], [17, 0.65], [21, 0.95], [24, 1]]
export function esperado(hora: number): number {
  const h = limitar(hora, [0, 24])
  const i = Math.max(1, RITMO.findIndex(([x]) => x >= h))
  const [x0, y0] = RITMO[i - 1]
  const [x1, y1] = RITMO[i]
  return y0 + ((h - x0) / (x1 - x0)) * (y1 - y0)
}

/** Cuánto se puede pasar antes de avisar. La proteína de más casi no preocupa. */
const TOPE: Record<Clave, number> = { kcal: 1.08, proteina_g: 1.5, carbohidratos_g: 1.15, grasa_g: 1.15 }

export function estado(clave: Clave, comido: number, meta: number, hora: number): Estado {
  if (meta <= 0) return comido > 0 ? 'pasaste' : 'cumplido'
  const r = comido / meta
  if (r > TOPE[clave]) return 'pasaste'
  if (r >= 0.9) return 'cumplido'
  const ritmo = esperado(hora)
  if (comido <= 0 && ritmo < 0.3) return 'por_empezar'
  return r >= ritmo - 0.2 ? 'bien' : 'falta'
}

// ---------- Sugerencias ----------

interface Opcion {
  nombre: string
  estado: string
  label: string
  /** Gramos de una unidad casera y cómo se llama. */
  unidad?: [number, string, string]
  /** Porción habitual máxima de una vez. */
  max: number
}

const PROTEINA: Opcion[] = [
  { nombre: 'Pechuga de pollo sin piel', estado: 'cocida', label: 'pechuga de pollo', max: 200 },
  { nombre: 'Atún en lata en agua', estado: 'escurrido', label: 'atún en agua', unidad: [120, 'lata de atún en agua', 'latas de atún en agua'], max: 240 },
  { nombre: 'Huevo de gallina', estado: 'sancochado', label: 'huevo sancochado', unidad: [50, 'huevo sancochado', 'huevos sancochados'], max: 200 },
  { nombre: 'Lentejas', estado: 'cocidas', label: 'lentejas cocidas', max: 200 },
  { nombre: 'Yogur natural entero', estado: 'listo', label: 'yogur natural', unidad: [200, 'vaso de yogur natural', 'vasos de yogur natural'], max: 400 },
  { nombre: 'Queso fresco', estado: 'listo', label: 'queso fresco', max: 100 },
]
const CARBOS: Opcion[] = [
  { nombre: 'Arroz blanco', estado: 'cocido', label: 'arroz cocido', max: 250 },
  { nombre: 'Camote', estado: 'sancochado', label: 'camote sancochado', max: 300 },
  { nombre: 'Plátano de seda', estado: 'crudo', label: 'plátano de seda', unidad: [100, 'plátano de seda', 'plátanos de seda'], max: 200 },
  { nombre: 'Papa blanca', estado: 'sancochada', label: 'papa sancochada', max: 300 },
  { nombre: 'Avena en hojuelas', estado: 'cruda', label: 'avena', max: 80 },
  { nombre: 'Pan francés', estado: 'listo', label: 'pan francés', unidad: [30, 'pan francés', 'panes franceses'], max: 90 },
  { nombre: 'Quinua', estado: 'cocida', label: 'quinua cocida', max: 250 },
]
const GRASAS: Opcion[] = [
  { nombre: 'Palta', estado: 'cruda', label: 'palta', max: 150 },
  { nombre: 'Maní', estado: 'crudo', label: 'maní', max: 40 },
  { nombre: 'Nueces', estado: 'crudas', label: 'nueces', max: 30 },
]

const comida = (o: Opcion): Food => FOODS.find((f) => f.nombre === o.nombre && f.estado === o.estado)!

export interface Porcion extends Macros {
  texto: string
  gramos: number
}

/** La porción de `o` que aporta unos `falta` gramos de ese macro, sin pasar de lo habitual ni de `kcalMax`. */
function porcion(o: Opcion, clave: Clave, falta: number, kcalMax: number): Porcion | null {
  const food = comida(o)
  const por100 = macrosFor(food, 100)
  const gramos = Math.min(o.max, (falta / por100[clave]) * 100, (kcalMax / por100.kcal) * 100)
  const paso = o.unidad?.[0] ?? 10
  const n = Math.min(Math.floor(o.max / paso), Math.round(gramos / paso))
  const g = n * paso
  if (n < 1 || macrosFor(food, g).kcal > kcalMax + 40) return null
  const texto = o.unidad ? `${n} ${o.unidad[n === 1 ? 1 : 2]}` : `${g} g de ${o.label}`
  return { texto, gramos: g, ...macrosFor(food, g) }
}

export interface Sugerencia {
  id: 'proteina' | 'carbos' | 'grasa' | 'exceso' | 'entreno' | 'listo'
  titulo: string
  texto: string
  opciones: Porcion[]
}

/** Dos opciones distintas, rotando cada día para no repetir siempre lo mismo. */
function elegir(lista: Opcion[], clave: Clave, falta: number, kcalMax: number, dia: number): Porcion[] {
  const out: Porcion[] = []
  for (let i = 0; i < lista.length && out.length < 2; i++) {
    const p = porcion(lista[(dia + i) % lista.length], clave, falta, kcalMax)
    // Que de verdad ayude: al menos 40 % de lo que se busca.
    if (p && p[clave] >= falta * 0.4) out.push(p)
  }
  return out
}

/** De 1 a 3 sugerencias concretas para lo que queda del día. */
export function sugerencias(comido: Macros, meta: Macros, entrenos: readonly Entreno[], pesoKg: number, hora: number, dia = 0): Sugerencia[] {
  const out: Sugerencia[] = []
  const quedan = meta.kcal - comido.kcal
  const falta = (k: Clave) => meta[k] - comido[k]
  const pasado = estado('kcal', comido.kcal, meta.kcal, hora) === 'pasaste'

  if (entrenos.length) {
    const prote = Math.round(limitar(0.3 * pesoKg, [20, 40]))
    out.push({
      id: 'entreno',
      titulo: 'Por tu entreno',
      texto: `Antes: carbohidratos 1 a 2 h antes (plátano, avena o pan). Después: unos ${prote} g de proteína con arroz, camote o fruta, y agua.`,
      opciones: [],
    })
  }
  if (pasado) {
    out.push({
      id: 'exceso',
      titulo: 'Ya pasaste tus calorías',
      texto: 'No te saltes comidas para compensar. Si aún tienes hambre, verduras y agua; mañana sigue normal.',
      opciones: [],
    })
    return out
  }

  const agregar = (id: 'proteina' | 'carbos' | 'grasa', titulo: string, lista: Opcion[], clave: Clave, minimo: number, porVez: number) => {
    const g = falta(clave)
    if (out.length >= 3 || g < minimo || quedan < 80) return
    // Si queda poco del día, lo que falta va en una sola porción.
    const opciones = elegir(lista, clave, Math.min(g, porVez), quedan, dia)
    if (opciones.length) out.push({ id, titulo, texto: `Te faltan ${Math.round(g)} g. Por ejemplo:`, opciones })
  }
  agregar('proteina', 'Proteína', PROTEINA, 'proteina_g', 12, Math.max(25, limitar(0.4 * pesoKg, [20, 45])))
  agregar('carbos', 'Carbohidratos', CARBOS, 'carbohidratos_g', 25, 60)
  agregar('grasa', 'Grasas buenas', GRASAS, 'grasa_g', 15, 20)

  if (!out.some((s) => s.opciones.length) && out.length < 3) {
    out.push(
      quedan < 80 || (falta('proteina_g') < 12 && falta('carbohidratos_g') < 25)
        ? { id: 'listo', titulo: 'Día casi completo', texto: 'Ya estás cerca de tu meta. Si tienes hambre, algo ligero.', opciones: [] }
        : { id: 'listo', titulo: 'Para lo que queda', texto: `Te quedan ${Math.round(quedan)} kcal: prioriza proteína y verduras.`, opciones: [] },
    )
  }
  return out
}
