import type { SupabaseClient } from '@supabase/supabase-js'
import type { Version } from '../lib/types'
import type { Run } from './supabaseQuery'
import type { VersionStore } from './types'

type Storage_ = Pick<Storage, 'getItem' | 'setItem'>

function copyOf(storage: Storage_, userId: () => string) {
  const key = () => `lc-versiones-${userId()}`
  return {
    read(): Version[] {
      try {
        const list: unknown = JSON.parse(storage.getItem(key()) ?? '[]')
        return Array.isArray(list) ? (list as Version[]) : []
      } catch {
        return []
      }
    },
    write: (list: Version[]) => storage.setItem(key(), JSON.stringify(list)),
  }
}

export function createLocalVersions(storage: Storage_, userId: () => string): VersionStore {
  const copy = copyOf(storage, userId)
  return {
    list: async () => copy.read(),
    save: async (v) => copy.write([v, ...copy.read().filter((x) => x.id !== v.id)]),
    remove: async (id) => copy.write(copy.read().filter((x) => x.id !== id)),
  }
}

/** En Supabase, con copia en el teléfono para buscarlas sin conexión. Guardar y borrar necesitan red. */
export function createSupabaseVersions(client: SupabaseClient, run: Run, userId: () => string, storage: Storage_): VersionStore {
  const copy = copyOf(storage, userId)
  const local = createLocalVersions(storage, userId)
  return {
    async list() {
      try {
        const rows = await run<Version[]>(() =>
          client
            .from('mis_versiones')
            .select('id,nombre,base_nombre,ingredientes,gramos,kcal,proteina_g,carbohidratos_g,grasa_g')
            .order('creado', { ascending: false }),
        )
        copy.write(rows)
        return rows
      } catch {
        return copy.read()
      }
    },
    async save(v) {
      await run(() => client.from('mis_versiones').insert(v))
      await local.save(v)
    },
    async remove(id) {
      await run(() => client.from('mis_versiones').delete().eq('id', id))
      await local.remove(id)
    },
  }
}
