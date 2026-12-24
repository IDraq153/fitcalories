import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import { AppError } from '../lib/errors'
import { DEFAULT_REFERENCES } from '../lib/reference'
import type { AnalyzeResponse, Meal } from '../lib/types'
import { createOffline } from './offline'
import { createOfflineStore, type PendingPhoto } from './offlineStore'

const meal = (id: string, kcal = 100, fecha = '2026-12-24T18:00:00.000Z'): Meal => ({
  client_id: id, fecha, tipo: 'cena', miniatura: '', kcal, proteina_g: 1, carbohidratos_g: 2, grasa_g: 3,
  confianza: 'media', referencia_id: 'tarjeta_dni', referencia_detectada: true, items: [],
})
const photo: PendingPhoto = { fecha: '2026-12-24T13:00:00.000Z', tipo: 'almuerzo', miniatura: 'data:,', imagen_base64: 'AAAA', mime: 'image/jpeg', referencia: DEFAULT_REFERENCES[2] }
const good: AnalyzeResponse = {
  ok: true, error: null, referencia_detectada: true, confianza: 'alta', aviso: null,
  alimentos: [{ nombre: 'Arroz', alimento_id: null, gramos: 100, kcal: 130, proteina_g: 2, carbohidratos_g: 28, grasa_g: 0, confianza: 'alta' }],
}

let n = 0
function world(name = `cola-${++n}`) {
  const server = new Map<string, Meal>()
  const state = { online: true, user: 'ana', fail: undefined as AppError | undefined, response: good as AnalyzeResponse | AppError }
  const check = () => {
    if (state.fail) throw state.fail
    if (!state.online) throw new AppError('sin_conexion')
  }
  const remote = {
    list: vi.fn(async () => (check(), [...server.values()])),
    save: vi.fn(async (m: Meal) => (check(), void server.set(m.client_id, m))),
    remove: vi.fn(async (id: string) => (check(), void server.delete(id))),
  }
  const analyze = vi.fn(async () => {
    if (state.response instanceof AppError) throw state.response
    return state.response
  })
  const make = () =>
    createOffline({
      store: createOfflineStore(name),
      remote,
      analyzer: { analyze },
      auth: { getToken: async () => 't', refresh: async () => true },
      references: { list: async () => DEFAULT_REFERENCES },
      userId: () => state.user,
      online: () => state.online,
    })
  return { server, state, remote, analyze, make, queue: make() }
}

describe('foto sin conexión', () => {
  it('sobrevive al cierre, se analiza al volver y no cuenta hasta revisarla', async () => {
    const w = world()
    w.state.online = false
    await w.queue.addPhoto('p1', photo)
    await w.queue.sync()
    expect(w.analyze).not.toHaveBeenCalled()

    const reopened = w.make()
    w.state.online = true
    await Promise.all([reopened.sync(), reopened.sync(), reopened.sync()])
    expect(w.analyze).toHaveBeenCalledOnce()
    const [p] = await reopened.pending()
    expect(p.meal).toMatchObject({ client_id: 'p1', tipo: 'almuerzo', fecha: photo.fecha, kcal: 130 })
    expect(w.remote.save).not.toHaveBeenCalled()
    expect(await reopened.meals.list()).toEqual([])

    await reopened.meals.save({ ...p.meal!, kcal: 150 })
    expect([...w.server.values()].map((m) => m.kcal)).toEqual([150])
    expect(await reopened.pending()).toEqual([])
  })

  it.each(['limite_diario', 'solicitud_invalida', 'imagen_muy_grande', 'modelo_error'] as const)('%s no se repite solo', async (code) => {
    const w = world()
    w.state.response = new AppError(code)
    await w.queue.addPhoto('p1', photo)
    await w.queue.sync()
    await w.queue.sync()
    expect(w.analyze).toHaveBeenCalledOnce()
    expect((await w.queue.pending())[0].error?.code).toBe(code)
    w.state.response = good
    await w.queue.retry('p1')
    expect((await w.queue.pending())[0].meal?.kcal).toBe(130)
  })

  it('el límite diario se reintenta solo al día siguiente', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 24, 12) })
    const w = world()
    w.state.response = new AppError('limite_diario')
    await w.queue.addPhoto('p1', photo)
    await w.queue.addPhoto('p2', photo)
    await w.queue.sync()
    expect(w.analyze).toHaveBeenCalledOnce()
    vi.setSystemTime(new Date(2026, 11, 25, 9))
    w.state.response = good
    await w.queue.sync()
    expect((await w.queue.pending()).every((p) => p.meal)).toBe(true)
    vi.useRealTimers()
  })

  it('red caída o sesión vencida conservan la foto sin marcar error', async () => {
    const w = world()
    await w.queue.addPhoto('p1', photo)
    for (const error of [new AppError('sin_conexion'), new AppError('tiempo_agotado'), new AppError('no_autorizado')]) {
      w.state.response = error
      await w.queue.sync()
      const [p] = await w.queue.pending()
      expect([p.photo?.imagen_base64, p.error, p.meal]).toEqual(['AAAA', undefined, undefined])
    }
  })

  it('una cuenta sin permiso deja un error visible, sin bucle, y se puede reintentar', async () => {
    const w = world()
    const aviso = 'Esta cuenta no tiene permiso para usar la app.'
    w.state.response = { ok: false, error: 'no_autorizado', aviso } as AnalyzeResponse
    await w.queue.addPhoto('p1', photo)
    await w.queue.sync()
    await w.queue.sync()
    expect(w.analyze).toHaveBeenCalledTimes(2)
    expect((await w.queue.pending())[0].error).toMatchObject({ code: 'sin_permiso', message: aviso })
    w.state.response = good
    await w.queue.retry('p1')
    expect((await w.queue.pending())[0].meal?.kcal).toBe(130)
  })

  it('guardada por límite diario no se pide hasta otro día', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 24, 12) })
    const w = world()
    await w.queue.addPhoto('p1', photo, new AppError('limite_diario'))
    await w.queue.sync()
    expect(w.analyze).not.toHaveBeenCalled()
    expect((await w.queue.pending())[0].error?.code).toBe('limite_diario')
    vi.setSystemTime(new Date(2026, 11, 25, 9))
    await w.queue.sync()
    expect((await w.queue.pending())[0].meal?.kcal).toBe(130)
    vi.useRealTimers()
  })

  it('descartar durante el análisis no la revive', async () => {
    const w = world()
    await w.queue.addPhoto('p1', photo)
    w.analyze.mockImplementationOnce(async () => {
      await w.queue.discard('p1')
      return good
    })
    await w.queue.sync()
    expect(await w.queue.pending()).toEqual([])
  })
})

describe('cambios sin conexión', () => {
  it('guardar se encola, se ve en el historial y sube una sola vez', async () => {
    const w = world()
    w.state.online = false
    await w.queue.meals.save(meal('a', 100))
    await w.queue.meals.save(meal('a', 200))
    expect((await w.queue.cached()).map((m) => m.kcal)).toEqual([200])
    w.state.online = true
    const reopened = w.make()
    await Promise.all([reopened.sync(), reopened.sync()])
    expect(w.remote.save).toHaveBeenCalledOnce()
    expect(w.server.get('a')?.kcal).toBe(200)
    expect(await reopened.pending()).toEqual([])
  })

  it('editar y eliminar sin conexión sobre lo ya leído', async () => {
    const w = world()
    w.server.set('a', meal('a'))
    w.server.set('b', meal('b'))
    await w.queue.meals.list()
    w.state.online = false
    await w.queue.meals.save(meal('a', 300))
    await w.queue.meals.remove('b')
    expect((await w.queue.cached()).map((m) => [m.client_id, m.kcal])).toEqual([['a', 300]])
    expect((await w.queue.pending()).map((p) => p.kind)).toEqual(['save', 'delete'])
    w.state.online = true
    await w.queue.sync()
    expect([...w.server.values()].map((m) => [m.client_id, m.kcal])).toEqual([['a', 300]])
    expect((await w.queue.cached()).map((m) => m.kcal)).toEqual([300])
  })

  it('crear y eliminar sin conexión no deja nada en el servidor', async () => {
    const w = world()
    w.state.online = false
    await w.queue.meals.save(meal('a'))
    await w.queue.meals.remove('a')
    w.state.online = true
    await w.queue.sync()
    expect(w.server.size).toBe(0)
    expect(w.remote.save).not.toHaveBeenCalled()
  })

  it('si el servidor rechaza al guardar, avisa y no lo deja en cola', async () => {
    const w = world()
    w.state.fail = new AppError('servidor', 'rechazado')
    await expect(w.queue.meals.save(meal('a'))).rejects.toThrow('rechazado')
    expect(await w.queue.pending()).toEqual([])
  })

  it('un rechazo de algo ya encolado se conserva y no se repite', async () => {
    const w = world()
    w.state.online = false
    await w.queue.meals.save(meal('a'))
    w.state.online = true
    w.state.fail = new AppError('servidor')
    await w.queue.sync()
    await w.queue.sync()
    expect(w.remote.save).toHaveBeenCalledOnce()
    expect((await w.queue.pending())[0].error?.code).toBe('servidor')
  })

  it('un fallo pasajero del servidor queda en cola', async () => {
    const w = world()
    w.state.fail = new AppError('servidor', 'caído', true)
    await w.queue.meals.save(meal('a'))
    expect((await w.queue.pending())[0].error).toBeUndefined()
  })

  it('sin red, guardar no espera a un envío que sigue en camino', async () => {
    const w = world()
    w.remote.save.mockImplementationOnce(() => new Promise<never>(() => {}))
    void w.queue.meals.save(meal('a'))
    await vi.waitFor(() => expect(w.remote.save).toHaveBeenCalled())
    w.state.online = false
    await w.queue.meals.save(meal('b'))
    expect((await w.queue.pending()).map((p) => p.clientId).sort()).toEqual(['a', 'b'])
  })

  it('cada cuenta tiene su cola y su copia', async () => {
    const w = world()
    w.state.online = false
    await w.queue.meals.save(meal('a'))
    w.state.user = 'beto'
    w.state.online = true
    await w.queue.sync()
    expect(w.remote.save).not.toHaveBeenCalled()
    expect(await w.queue.pending()).toEqual([])
    expect(await w.queue.cached()).toEqual([])
    w.state.user = 'ana'
    await w.queue.sync()
    expect(w.server.has('a')).toBe(true)
  })
})
