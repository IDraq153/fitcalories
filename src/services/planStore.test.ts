import { describe, expect, it } from 'vitest'
import { AppError } from '../lib/errors'
import type { Entreno, Perfil } from '../lib/plan'
import { createPlanStore, SinTablas, type PlanRemote } from './planStore'

const perfil: Perfil = { sexo: 'mujer', edad: 22, talla_cm: 160, peso_kg: 58, actividad: 'ligero', dias_entreno: 3, objetivo: 'definir', manual: null, pesos: [] }
const entreno = (id: string): Entreno => ({ id, fecha: new Date().toISOString(), tipo: 'cardio', actividad: 'Correr', grupos: [], minutos: 30, intensidad: 'media', kcal: 250 })

function world() {
  const map = new Map<string, string>()
  const storage = { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v) }
  const server = new Map<string, { perfil: Perfil | null; entrenos: Map<string, Entreno> }>()
  const of = (u: string) => server.get(u) ?? server.set(u, { perfil: null, entrenos: new Map() }).get(u)!
  const state = { user: 'ana', fail: null as Error | null }
  const check = () => {
    if (state.fail) throw state.fail
  }
  const remote: PlanRemote = {
    async pull(u) {
      check()
      return { perfil: of(u).perfil, entrenos: [...of(u).entrenos.values()] }
    },
    async savePerfil(u, p) {
      check()
      of(u).perfil = p
    },
    async saveEntreno(u, e) {
      check()
      of(u).entrenos.set(e.id, e)
    },
    async removeEntreno(u, id) {
      check()
      of(u).entrenos.delete(id)
    },
  }
  const create = () => createPlanStore({ storage, userId: () => state.user, remote })
  return { create, state, of, storage }
}

describe('plan guardado', () => {
  it('en modo de prueba queda en el teléfono', () => {
    const { storage } = world()
    const s = createPlanStore({ storage, userId: () => 'demo' })
    s.savePerfil(perfil)
    s.saveEntreno(entreno('1'))
    s.saveEntreno(entreno('2'))
    s.removeEntreno('1')
    const again = createPlanStore({ storage, userId: () => 'demo' }).snapshot()
    expect(again.perfil).toEqual(perfil)
    expect(again.entrenos.map((e) => e.id)).toEqual(['2'])
    expect(again.sinSubir).toBe(false)
  })

  it('lo guardado sin conexión se sube después, también el borrado', async () => {
    const w = world()
    const s = w.create()
    s.saveEntreno(entreno('viejo'))
    await s.sync()
    w.state.fail = new AppError('sin_conexion')
    s.savePerfil(perfil)
    s.saveEntreno(entreno('1'))
    s.removeEntreno('viejo')
    await s.sync()
    expect(s.snapshot()).toMatchObject({ sinSubir: true, aviso: '', perfil })
    // Al reabrir la app sigue ahí.
    const reopened = w.create()
    w.state.fail = null
    await reopened.sync()
    expect(w.of('ana').perfil).toEqual(perfil)
    expect([...w.of('ana').entrenos.keys()]).toEqual(['1'])
    expect(reopened.snapshot()).toMatchObject({ sinSubir: false })
  })

  it('cada cuenta con lo suyo', async () => {
    const w = world()
    const s = w.create()
    w.state.fail = new AppError('sin_conexion')
    s.savePerfil(perfil)
    await s.sync()
    w.state.user = 'beto'
    w.state.fail = null
    await s.sync()
    expect(s.snapshot().perfil).toBeNull()
    expect(w.of('beto').perfil).toBeNull()
    expect(w.of('ana').perfil).toBeNull()
    w.state.user = 'ana'
    await s.sync()
    expect(w.of('ana').perfil).toEqual(perfil)
  })

  it('sin tablas: avisa, conserva y sube cuando existan', async () => {
    const w = world()
    w.state.fail = new SinTablas()
    const s = w.create()
    s.savePerfil(perfil)
    s.saveEntreno(entreno('1'))
    await s.sync()
    expect(s.snapshot().aviso).toContain('04_plan.sql')
    expect(s.snapshot().perfil).toEqual(perfil)
    expect(s.snapshot().entrenos).toHaveLength(1)
    w.state.fail = null
    await s.sync()
    expect(s.snapshot()).toMatchObject({ aviso: '', sinSubir: false })
    expect(w.of('ana').entrenos.size).toBe(1)
  })

  it('trae lo del servidor en un teléfono nuevo sin pisar lo pendiente', async () => {
    const w = world()
    w.of('ana').perfil = { ...perfil, peso_kg: 80 }
    w.of('ana').entrenos.set('s', entreno('s'))
    const s = w.create()
    await s.sync()
    expect(s.snapshot().perfil?.peso_kg).toBe(80)
    w.state.fail = new AppError('sin_conexion')
    s.savePerfil({ ...perfil, peso_kg: 75 })
    s.saveEntreno(entreno('local'))
    await s.sync()
    w.state.fail = null
    await s.sync()
    expect(w.of('ana').perfil?.peso_kg).toBe(75)
    expect(s.snapshot().entrenos.map((e) => e.id).sort()).toEqual(['local', 's'])
  })
})
