import type { SupabaseClient } from '@supabase/supabase-js'
import { limpiarPerfil, type Entreno } from '../lib/plan'
import { SinTablas, type PlanRemote } from './planStore'
import type { QueryResult, Run } from './supabaseQuery'

/** PostgREST o Postgres avisando que la tabla no existe. */
const SIN_TABLA = /^(PGRST205|42P01)$/

export function createPlanSupabase(client: SupabaseClient, run: Run): PlanRemote {
  const call = async <T>(query: () => PromiseLike<QueryResult>) => {
    let missing = false
    try {
      return await run<T>(async () => {
        const result = await query()
        missing = SIN_TABLA.test(result.error?.code ?? '')
        return result
      })
    } catch (e) {
      throw missing ? new SinTablas() : e
    }
  }
  return {
    // user_id explícito: si cambia la cuenta a medio envío, la base lo rechaza en vez de mezclar.
    async pull(userId, since) {
      const perfiles = await call<{ datos: unknown }[]>(() => client.from('planes').select('datos').eq('user_id', userId))
      const entrenos = await call<Entreno[]>(() =>
        client.from('entrenos').select('id,fecha,tipo,actividad,grupos,minutos,intensidad,kcal').eq('user_id', userId).gte('fecha', since.toISOString()).order('fecha'),
      )
      return { perfil: limpiarPerfil(perfiles[0]?.datos), entrenos: entrenos.map((e) => ({ ...e, kcal: Number(e.kcal) })) }
    },
    async savePerfil(userId, perfil) {
      await call(() => client.from('planes').upsert({ user_id: userId, datos: perfil }, { onConflict: 'user_id' }))
    },
    async saveEntreno(userId, entreno) {
      await call(() => client.from('entrenos').upsert({ user_id: userId, ...entreno }, { onConflict: 'user_id,id' }))
    },
    async removeEntreno(userId, id) {
      await call(() => client.from('entrenos').delete().eq('user_id', userId).eq('id', id))
    },
  }
}
