import { FOODS } from '../data/foods'
import type { Food, Ingredient, Macros, MealItem, Version } from './types'

export const MAX_GRAMOS = 5000

const byId = new Map(FOODS.map((f) => [f.id, f]))
export const foodById = (id: number | null): Food | undefined => (id == null ? undefined : byId.get(id))

// Misma regla que apps-script/Code.gs: estas filas son del alimento crudo; cocido pesa ×1,3 menos agua.
const CARNES = new Set([
  'Pollo, pulpa', 'Res, pulpa', 'Cerdo sin hueso', 'Hígado de res', 'Bonito', 'Jurel', 'Caballa',
  'Perico', 'Pota', 'Carne molida de res (80/20)', 'Muslo de pollo con piel', 'Salmón', 'Langostino o camarón',
  'Conchas de abanico',
])
const isRawMeat = (f: Food) => f.estado.startsWith('crud') && CARNES.has(f.nombre)
const FACTOR_COCCION = 1.3

export const foodName = (f: Food) =>
  f.tipo === 'alimento' && f.estado && !['listo', 'lista', 'listas'].includes(f.estado) ? `${f.nombre}, ${f.estado}` : f.nombre

const r1 = (n: number) => Math.round(n * 10) / 10

export const clampGrams = (g: number) => (Number.isFinite(g) ? Math.min(MAX_GRAMOS, Math.max(1, Math.round(g))) : 1)

/** Kcal y macros de `gramos` de un alimento de la tabla (por 100 g, o por porción si es plato). */
export function macrosFor(food: Food, gramos: number): Macros {
  const porcion = food.base === 'porcion'
  const k = porcion ? gramos / food.porcion_g : gramos / 100
  return {
    kcal: Math.round((porcion ? food.kcal_porcion : food.kcal_100g) * k),
    proteina_g: r1(food.proteina_g * k),
    carbohidratos_g: r1(food.carbohidratos_g * k),
    grasa_g: r1(food.grasa_g * k),
  }
}

/** Lo que un ingrediente aporta ahora. Kcal enteras y macros a un decimal, para que apagar y prender no acumule error. */
export function ingredientNow(i: Ingredient): Macros & { gramos: number } {
  const gramos = i.activo === false ? 0 : (i.usado ?? i.gramos)
  const k = i.gramos > 0 ? gramos / i.gramos : 0
  return {
    gramos: Math.round(gramos),
    kcal: Math.round(i.kcal * k),
    proteina_g: r1(i.proteina_g * k),
    carbohidratos_g: r1(i.carbohidratos_g * k),
    grasa_g: r1(i.grasa_g * k),
  }
}

export const isEdited = (item: MealItem) =>
  !!item.ingredientes?.some((i) => i.activo === false || (i.usado !== undefined && i.usado !== i.gramos))

/** Cambia un ingrediente y suma o resta la diferencia al alimento. */
export function setIngredient(item: MealItem, index: number, patch: Pick<Ingredient, 'activo' | 'usado'>): MealItem {
  const old = item.ingredientes?.[index]
  if (!old) return item
  const next = { ...old, ...patch }
  const a = ingredientNow(old)
  const b = ingredientNow(next)
  const add = (total: number, antes: number, ahora: number) => Math.max(0, r1(total - antes + ahora))
  return {
    ...item,
    ingredientes: item.ingredientes!.map((i, n) => (n === index ? next : i)),
    gramos: clampGrams(item.gramos - a.gramos + b.gramos),
    kcal: add(item.kcal, a.kcal, b.kcal),
    proteina_g: add(item.proteina_g, a.proteina_g, b.proteina_g),
    carbohidratos_g: add(item.carbohidratos_g, a.carbohidratos_g, b.carbohidratos_g),
    grasa_g: add(item.grasa_g, a.grasa_g, b.grasa_g),
  }
}

const scaleIngredients = (item: MealItem, k: number): Pick<MealItem, 'ingredientes'> =>
  item.ingredientes?.length
    ? {
        ingredientes: item.ingredientes.map((i) => ({
          ...i,
          gramos: r1(i.gramos * k),
          ...(i.usado !== undefined && { usado: r1(i.usado * k) }),
          kcal: r1(i.kcal * k),
          proteina_g: r1(i.proteina_g * k),
          carbohidratos_g: r1(i.carbohidratos_g * k),
          grasa_g: r1(i.grasa_g * k),
        })),
      }
    : {}

/**
 * Cambia los gramos: con la tabla si hay coincidencia; si no, en proporción.
 * En carnes crudas también va en proporción, para respetar si ya se contó la cocción.
 */
export function withGrams(item: MealItem, gramos: number): MealItem {
  const food = foodById(item.alimento_id)
  const k = item.gramos > 0 ? gramos / item.gramos : 0
  // Con ingredientes cambiados, la tabla ya no describe este plato: va en proporción.
  if (food && !isRawMeat(food) && !isEdited(item)) return { ...item, ...scaleIngredients(item, k), gramos, ...macrosFor(food, gramos) }
  return {
    ...item,
    ...scaleIngredients(item, k),
    gramos,
    kcal: Math.round(item.kcal * k),
    proteina_g: r1(item.proteina_g * k),
    carbohidratos_g: r1(item.carbohidratos_g * k),
    grasa_g: r1(item.grasa_g * k),
  }
}

export const MAX_CANTIDAD = 20

/** Siguiente cantidad: ½, 1, 2, 3 … */
export const stepQty = (qty: number, dir: 1 | -1) => (dir > 0 ? Math.min(MAX_CANTIDAD, qty < 1 ? 1 : qty + 1) : qty <= 1 ? 0.5 : qty - 1)

export const qtyLabel = (qty: number) => `×${qty === 0.5 ? '½' : qty}`

/** `qty` veces el ítem de una unidad. Siempre se calcula desde la base, para no acumular redondeos. */
export function scaleItem(base: MealItem, qty: number): MealItem {
  if (qty === 1) return base
  const gramos = clampGrams(base.gramos * qty)
  // Si se llega al tope de gramos, kcal y macros se frenan en la misma proporción.
  const k = base.gramos * qty > MAX_GRAMOS ? MAX_GRAMOS / base.gramos : qty
  return {
    ...base,
    ...scaleIngredients(base, k),
    gramos,
    kcal: Math.round(base.kcal * k),
    proteina_g: r1(base.proteina_g * k),
    carbohidratos_g: r1(base.carbohidratos_g * k),
    grasa_g: r1(base.grasa_g * k),
  }
}

/** Ítem elegido por la persona desde la tabla. En un plato servido, la carne va cocida. */
export function itemFromFood(food: Food, gramos: number): MealItem {
  const meat = isRawMeat(food)
  const macros = macrosFor(food, meat ? gramos * FACTOR_COCCION : gramos)
  return { nombre: meat ? `${food.nombre} (cocido)` : foodName(food), alimento_id: food.id, gramos, confianza: 'alta', ...macros }
}

export function itemFromVersion(v: Version): MealItem {
  const { nombre, gramos, kcal, proteina_g, carbohidratos_g, grasa_g, ingredientes } = v
  return { nombre, alimento_id: null, gramos, kcal, proteina_g, carbohidratos_g, grasa_g, confianza: 'alta', ingredientes }
}

export function totals(items: readonly Macros[]): Macros {
  const t = items.reduce(
    (a, i) => ({
      kcal: a.kcal + i.kcal,
      proteina_g: a.proteina_g + i.proteina_g,
      carbohidratos_g: a.carbohidratos_g + i.carbohidratos_g,
      grasa_g: a.grasa_g + i.grasa_g,
    }),
    { kcal: 0, proteina_g: 0, carbohidratos_g: 0, grasa_g: 0 },
  )
  return { kcal: Math.round(t.kcal), proteina_g: r1(t.proteina_g), carbohidratos_g: r1(t.carbohidratos_g), grasa_g: r1(t.grasa_g) }
}

export const plain = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Búsqueda sin tildes: todas las palabras deben aparecer. */
export function searchFoods(query: string): Food[] {
  const words = plain(query).split(/\s+/).filter(Boolean)
  return FOODS.filter((f) => {
    const text = plain(foodName(f))
    return words.every((w) => text.includes(w))
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
}
