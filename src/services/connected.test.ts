import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppError, analyzeError } from '../lib/errors'
import { DEFAULT_REFERENCES, shortMm } from '../lib/reference'
import type { Meal } from '../lib/types'
import { createAppsScriptAnalyzer, withoutReferenceNotice } from './analyzerAppsScript'
import { toMeal, toRpcArgs, type MealRow } from './mealsSupabase'
import { createSupabaseReferences } from './referencesSupabase'
import { createRunner, type QueryResult } from './supabaseQuery'

const memory = () => {
  const data = new Map<string, string>()
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  }
}

const coin = { ...DEFAULT_REFERENCES[3], uuid: 'u-moneda', ancho_mm: 1 }
const request = { token: 't', imagen_base64: 'AAAA', mime: 'image/jpeg', referencia: coin }
const reply = (body: unknown, status = 200) => vi.fn(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }))
const analyze = () => createAppsScriptAnalyzer('https://script.test/exec').analyze(request)

describe('analizador de Apps Script', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('envía text/plain con el id de Supabase y el diámetro en ambas medidas', async () => {
    const fetch = reply({ ok: true, error: null, alimentos: [], referencia_detectada: true, confianza: 'alta', aviso: '' })
    vi.stubGlobal('fetch', fetch)
    await analyze()
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://script.test/exec')
    expect(init.headers).toEqual({ 'Content-Type': 'text/plain;charset=utf-8' })
    expect(JSON.parse(init.body as string)).toEqual({
      token: 't', imagen_base64: 'AAAA', mime: 'image/jpeg',
      referencia: { id: 'u-moneda', nombre: 'Moneda de 1 sol', largo_mm: 25.5, ancho_mm: 25.5 },
    })
  })

  it('distingue sin conexión y respuestas que no son del script', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))))
    await expect(analyze()).rejects.toMatchObject({ code: 'sin_conexion' })
    for (const fetch of [reply('<html>Inicia sesión</html>'), reply({}, 500), reply({ hola: 1 })]) {
      vi.stubGlobal('fetch', fetch)
      await expect(analyze()).rejects.toMatchObject({ code: 'respuesta_invalida' })
    }
  })

  it('no repite el aviso de referencia no detectada', () => {
    const server = 'No se vio el objeto de referencia (Tarjeta (tipo DNI)): las porciones son aproximadas.'
    expect(withoutReferenceNotice(server)).toBe('')
    expect(withoutReferenceNotice(`${server} No veo el objeto de referencia. La foto está oscura.`)).toBe('La foto está oscura.')
  })

  it('da un mensaje en español para cada código', () => {
    for (const code of ['no_autorizado', 'solicitud_invalida', 'imagen_muy_grande', 'limite_diario', 'config_faltante', 'modelo_error']) {
      const error = analyzeError(code, '')
      expect(error.code).toBe(code)
      expect(error.message.length).toBeGreaterThan(20)
    }
    expect(analyzeError('config_faltante', 'Falta: CLAVE_API.').message).toContain('CLAVE_API')
    expect(analyzeError('algo_nuevo', null).code).toBe('modelo_error')
  })
})

const meal: Meal = {
  client_id: 'c1', fecha: '2026-12-24T18:00:00.000Z', tipo: 'cena', miniatura: '', kcal: 100, proteina_g: 1, carbohidratos_g: 2, grasa_g: 3,
  confianza: 'media', referencia_id: 'moneda_1_sol', referencia_detectada: true,
  items: [{ nombre: 'Arroz', alimento_id: 2, gramos: 100, kcal: 100, proteina_g: 1, carbohidratos_g: 2, grasa_g: 3, confianza: 'alta' }],
}

describe('comidas en Supabase', () => {
  it('arma los argumentos de guardar_comida', () => {
    const args = toRpcArgs(meal, 'u-moneda')
    expect(args.p_comida).toMatchObject({ client_id: 'c1', referencia_id: 'u-moneda', miniatura: null, referencia_detectada: true })
    expect(args.p_comida).not.toHaveProperty('items')
    expect(args.p_alimentos).toEqual(meal.items)
    expect(toRpcArgs({ ...meal, miniatura: 'x'.repeat(200_001) }, null).p_comida.miniatura).toBeNull()
  })

  it('convierte una fila: ordena, traduce el código y completa nulos', () => {
    const item = meal.items[0]
    const row: MealRow = {
      client_id: 'c1', fecha: meal.fecha, tipo: 'cena', miniatura: null, kcal: 100, proteina_g: 1, carbohidratos_g: 2, grasa_g: 3,
      confianza: null, referencia_detectada: false, objetos_referencia: null,
      comida_alimentos: [{ ...item, nombre: 'B', orden: 1 }, { ...item, nombre: 'A', confianza: null, orden: 0 }],
    }
    const result = toMeal(row)
    expect(result).toMatchObject({ miniatura: '', confianza: 'media', referencia_id: null })
    expect(result.items.map((i) => i.nombre)).toEqual(['A', 'B'])
    expect(result.items[0]).not.toHaveProperty('orden')
  })
})

describe('errores de la base de datos', () => {
  const ok: QueryResult = { data: 1, error: null, status: 200 }
  const expired: QueryResult = { data: null, error: { code: 'PGRST303', message: 'JWT expired' }, status: 401 }

  it('renueva la sesión y reintenta una vez', async () => {
    const auth = { refresh: vi.fn(async () => true), expire: vi.fn() }
    const results = [expired, ok]
    expect(await createRunner(auth)(async () => results.shift()!)).toBe(1)
    expect(auth.refresh).toHaveBeenCalledOnce()
    await expect(createRunner(auth)(async () => expired)).rejects.toMatchObject({ code: 'no_autorizado' })
    expect(auth.expire).toHaveBeenCalled()
  })

  it('distingue falta de conexión de un rechazo', async () => {
    const run = createRunner({ refresh: async () => true, expire: () => {} })
    await expect(run(async () => ({ data: null, error: { message: 'fetch' }, status: 0 }))).rejects.toMatchObject({ code: 'sin_conexion' })
    await expect(run(async () => ({ data: null, error: { code: '23514', message: 'check' }, status: 400 }))).rejects.toMatchObject({ code: 'servidor' })
  })
})

describe('objetos de referencia en Supabase', () => {
  const rows = DEFAULT_REFERENCES.map((r) => ({ id: `u-${r.id}`, codigo: r.id, nombre: r.nombre, largo_mm: r.largo_mm, ancho_mm: r.ancho_mm }))
  const fake = () => {
    const updates: [string, object][] = []
    const client = {
      from: () => ({
        select: () => 'select',
        update: (values: object) => ({ eq: (_: string, id: string) => (updates.push([id, values]), 'update') }),
      }),
    }
    let online = true
    let user = 'yo'
    const run = async <T>(query: () => unknown) => {
      const kind = query()
      if (!online) throw new AppError('sin_conexion')
      return (kind === 'select' ? rows : null) as T
    }
    const storage = memory()
    const make = () => createSupabaseReferences(client as never, run as never, () => user, storage, 0)
    return { make, updates, setOnline: (v: boolean) => (online = v), setUser: (v: string) => (user = v) }
  }

  it('solo actualiza lo cambiado, nunca inserta y conserva valores válidos', async () => {
    const { make, updates } = fake()
    const store = make()
    const list = await store.list()
    expect(list[2]).toMatchObject({ id: 'tarjeta_dni', uuid: 'u-tarjeta_dni', ancho_mm: 53.98 })
    expect(shortMm(list[2].ancho_mm)).toBe(54)
    await Promise.all([
      store.save(list.map((o) => (o.id === 'tenedor' ? { ...o, largo_mm: 2 } : o))),
      store.save(list.map((o) => (o.id === 'tenedor' ? { ...o, largo_mm: 210, ancho_mm: NaN } : o))),
    ])
    expect(updates).toEqual([['u-tenedor', { nombre: 'Tenedor de mesa', largo_mm: 210, ancho_mm: 25 }]])
  })

  it('sin conexión usa la copia y no pierde lo editado', async () => {
    const { make, updates, setOnline } = fake()
    await make().list()
    setOnline(false)
    const store = make()
    const list = await store.list()
    const next = list.map((o) => (o.id === 'cuchara' ? { ...o, largo_mm: 180 } : o))
    await expect(store.save(next)).rejects.toMatchObject({ code: 'sin_conexion' })
    expect((await store.list())[1].largo_mm).toBe(180)
    setOnline(true)
    updates.length = 0
    await store.save(await store.list())
    expect(updates).toEqual([['u-cuchara', { nombre: 'Cuchara de sopa', largo_mm: 180, ancho_mm: 42 }]])
  })

  it('lo editado sin conexión sobrevive al cierre, es de su cuenta y se sube al volver', async () => {
    const { make, updates, setOnline, setUser } = fake()
    await make().list()
    setOnline(false)
    const first = make()
    const list = await first.list()
    await expect(first.save(list.map((o) => (o.id === 'cuchara' ? { ...o, largo_mm: 180 } : o)))).rejects.toMatchObject({ code: 'sin_conexion' })
    await make().sync!()

    setOnline(true)
    updates.length = 0
    setUser('otra')
    await make().sync!()
    expect(updates).toEqual([])

    setUser('yo')
    const reopened = make()
    expect((await reopened.list())[1].largo_mm).toBe(180)
    await reopened.sync!()
    await make().sync!()
    expect(updates).toEqual([['u-cuchara', { nombre: 'Cuchara de sopa', largo_mm: 180, ancho_mm: 42 }]])
  })

  it('solo acepta medidas entre 1 y 1000 mm', async () => {
    const { make, updates } = fake()
    const store = make()
    const list = await store.list()
    for (const largo_mm of [0.5, 1001]) {
      await store.save(list.map((o) => (o.id === 'tenedor' ? { ...o, largo_mm, ancho_mm: largo_mm } : o)))
    }
    expect(updates).toEqual([])
    await store.save(list.map((o) => (o.id === 'tenedor' ? { ...o, largo_mm: 1000, ancho_mm: 1 } : o)))
    expect(updates).toEqual([['u-tenedor', { nombre: 'Tenedor de mesa', largo_mm: 1000, ancho_mm: 1 }]])
  })
})
