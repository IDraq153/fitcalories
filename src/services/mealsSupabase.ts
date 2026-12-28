import type { SupabaseClient } from '@supabase/supabase-js'
import type { Confianza, Meal, MealItem, ReferenciaId, TipoComida } from '../lib/types'
import type { Run } from './supabaseQuery'
import type { MealRepository, ReferenceStore } from './types'

export const MAX_MINIATURA = 200_000

const COLUMNS =
  'client_id,fecha,tipo,miniatura,kcal,proteina_g,carbohidratos_g,grasa_g,confianza,referencia_detectada,' +
  'objetos_referencia(codigo),' +
  'comida_alimentos(alimento_id,nombre,gramos,kcal,proteina_g,carbohidratos_g,grasa_g,confianza,orden,ingredientes)'

export interface MealRow {
  client_id: string
  fecha: string
  tipo: TipoComida
  miniatura: string | null
  kcal: number
  proteina_g: number
  carbohidratos_g: number
  grasa_g: number
  confianza: Confianza | null
  referencia_detectada: boolean
  objetos_referencia: { codigo: ReferenciaId } | null
  comida_alimentos: (Omit<MealItem, 'confianza'> & { confianza: Confianza | null; orden: number })[]
}

export function toMeal(row: MealRow): Meal {
  const { miniatura, confianza, objetos_referencia, comida_alimentos, ...rest } = row
  return {
    ...rest,
    miniatura: miniatura ?? '',
    confianza: confianza ?? 'media',
    referencia_id: objetos_referencia?.codigo ?? null,
    items: [...comida_alimentos]
      .sort((a, b) => a.orden - b.orden)
      .map(({ orden: _, confianza: c, ingredientes, ...item }) => ({
        ...item,
        confianza: c ?? 'media',
        ...(ingredientes?.length && { ingredientes }),
      })),
  }
}

/** Argumentos de la función guardar_comida (ver supabase/01_esquema.sql). */
export function toRpcArgs(meal: Meal, referenciaUuid: string | null) {
  const { items, miniatura, referencia_id: _, ...comida } = meal
  return {
    p_comida: {
      ...comida,
      miniatura: miniatura && miniatura.length <= MAX_MINIATURA ? miniatura : null,
      referencia_id: referenciaUuid,
    },
    p_alimentos: items.map(({ alimento_id, nombre, gramos, kcal, proteina_g, carbohidratos_g, grasa_g, confianza, ingredientes }) => ({
      alimento_id, nombre, gramos, kcal, proteina_g, carbohidratos_g, grasa_g, confianza, ingredientes,
    })),
  }
}

export function createSupabaseMeals(client: SupabaseClient, run: Run, references: Pick<ReferenceStore, 'list'>): MealRepository {
  return {
    async list(range) {
      const rows = await run<unknown>(() => {
        let query = client.from('comidas').select(COLUMNS).order('fecha')
        if (range) query = query.gte('fecha', range.from.toISOString()).lt('fecha', range.to.toISOString())
        return query
      })
      return (rows as MealRow[]).map(toMeal)
    },
    async save(meal) {
      // La app maneja códigos; la base de datos, el id de la fila de cada usuario.
      const uuid = meal.referencia_id ? ((await references.list()).find((o) => o.id === meal.referencia_id)?.uuid ?? null) : null
      await run(() => client.rpc('guardar_comida', toRpcArgs(meal, uuid)))
    },
    async remove(clientId) {
      await run(() => client.from('comidas').delete().eq('client_id', clientId))
    },
  }
}
