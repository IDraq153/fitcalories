import { describe, expect, it } from 'vitest'
import { FOODS } from '../data/foods'
import {
  CARDIO, DEPORTES, OBJETIVOS, esperado, estado, gastoBase, kcalEntreno, limpiarPerfil, metasBase, metasDelDia, minimoKcal, sugerencias, tmb,
  type Entreno, type Perfil,
} from './plan'

const perfil = (x: Partial<Perfil> = {}): Perfil => ({
  sexo: 'hombre', edad: 25, talla_cm: 175, peso_kg: 70, actividad: 'sentado', dias_entreno: 4, objetivo: 'mantener', manual: null, pesos: [], ...x,
})
const entreno = (kcal: number): Entreno => ({ id: 'e', fecha: '2026-12-24T12:00:00Z', tipo: 'fuerza', actividad: '', grupos: [], minutos: 60, intensidad: 'media', kcal })
const cero = { kcal: 0, proteina_g: 0, carbohidratos_g: 0, grasa_g: 0 }

describe('metas', () => {
  it('Mifflin-St Jeor', () => {
    expect(tmb(perfil())).toBe(1673.75)
    expect(tmb(perfil({ sexo: 'mujer' }))).toBe(1507.75)
    expect(gastoBase(perfil())).toBeCloseTo(2008.5)
  })

  it('ajusta según el objetivo', () => {
    const kcal = Object.fromEntries(OBJETIVOS.map((o) => [o.id, metasBase(perfil({ objetivo: o.id, actividad: 'activo' })).kcal]))
    expect(kcal).toEqual({ mantener: 2510, definir: 2010, volumen: 2760, recomposicion: 2390 })
    // El déficit nunca pasa de 500 kcal.
    const grande = perfil({ peso_kg: 130, talla_cm: 190, actividad: 'muy_activo', objetivo: 'definir' })
    expect(gastoBase(grande) - metasBase(grande).kcal).toBeLessThanOrEqual(505)
  })

  it('proteína 1,6–2,2 g/kg, grasa al menos 0,8 g/kg y el resto en carbohidratos', () => {
    for (const o of OBJETIVOS) {
      for (const sexo of ['mujer', 'hombre'] as const) {
        const p = perfil({ sexo, objetivo: o.id })
        const m = metasBase(p)
        expect(m.proteina_g / p.peso_kg).toBeGreaterThanOrEqual(1.59)
        expect(m.proteina_g / p.peso_kg).toBeLessThanOrEqual(2.2)
        expect(m.grasa_g / p.peso_kg).toBeGreaterThanOrEqual(0.79)
        expect(Math.abs(m.proteina_g * 4 + m.carbohidratos_g * 4 + m.grasa_g * 9 - m.kcal)).toBeLessThanOrEqual(4)
      }
    }
    // Con sobrepeso se usa un peso de referencia.
    expect(metasBase(perfil({ peso_kg: 140, objetivo: 'definir' })).proteina_g).toBe(Math.round(2 * 27 * 1.75 ** 2))
  })

  it('pisos: nunca bajo la TMB ni 1200 / 1500', () => {
    for (const sexo of ['mujer', 'hombre'] as const)
      for (const peso_kg of [30, 45, 70, 120, 300])
        for (const talla_cm of [120, 160, 230])
          for (const edad of [12, 17, 18, 40, 100])
            for (const o of OBJETIVOS) {
              const p = perfil({ sexo, peso_kg, talla_cm, edad, objetivo: o.id })
              const m = metasBase(p)
              expect(m.kcal).toBeGreaterThanOrEqual(Math.max(tmb(p), sexo === 'hombre' ? 1500 : 1200))
              expect(m.carbohidratos_g).toBeGreaterThanOrEqual(0)
            }
    const m = metasBase(perfil({ manual: { kcal: 800, proteina_g: 100, carbohidratos_g: 50, grasa_g: 20 } }))
    expect(m.kcal).toBe(minimoKcal(perfil()))
    expect(m.avisos[0]).toContain('mínimo seguro')
  })

  it('sin déficit para menores de 18 ni con bajo peso, tampoco a mano', () => {
    for (const x of [{ edad: 17 }, { peso_kg: 50 }]) {
      for (const objetivo of ['definir', 'recomposicion'] as const) {
        const p = perfil({ ...x, objetivo })
        const m = metasBase(p)
        expect(m.kcal).toBeGreaterThanOrEqual(gastoBase(p))
        expect(m.avisos[0]).toContain('mantenimiento')
      }
      expect(metasBase(perfil({ ...x, manual: { kcal: 1500, proteina_g: 1, carbohidratos_g: 1, grasa_g: 1 } })).kcal).toBeGreaterThanOrEqual(gastoBase(perfil(x)))
    }
    expect(metasBase(perfil({ edad: 18, objetivo: 'definir' })).avisos).toEqual([])
  })

  it('respeta las metas a mano', () => {
    const manual = { kcal: 2300, proteina_g: 150, carbohidratos_g: 250, grasa_g: 70 }
    expect(metasBase(perfil({ manual }))).toEqual({ ...manual, avisos: [] })
  })

  it('el entreno suma energía, sobre todo carbohidratos, sin tocar la proteína', () => {
    const base = metasBase(perfil())
    const dia = metasDelDia(perfil(), [entreno(300), entreno(100)])
    expect(dia.extra).toBe(400)
    expect(dia.kcal).toBe(base.kcal + 400)
    expect(dia.proteina_g).toBe(base.proteina_g)
    expect(dia.carbohidratos_g - base.carbohidratos_g).toBe(80)
    expect(dia.grasa_g - base.grasa_g).toBe(9)
    expect(metasDelDia(perfil(), []).extra).toBe(0)
  })

  it('limpia datos absurdos o incompletos', () => {
    expect(limpiarPerfil(null)).toBeNull()
    expect(limpiarPerfil({ edad: 20 })).toBeNull()
    expect(limpiarPerfil({ edad: '500', talla_cm: '17', peso_kg: '70,5', dias_entreno: 30, objetivo: 'x' })).toMatchObject({
      edad: 100, talla_cm: 120, peso_kg: 70.5, dias_entreno: 7, objetivo: 'mantener', actividad: 'sentado', sexo: 'mujer',
    })
  })
})

describe('entreno', () => {
  it('kcal extra = (MET − 1) × kg × horas', () => {
    expect(kcalEntreno('fuerza', '', 'media', 60, 70)).toBe(280)
    expect(kcalEntreno('cardio', 'Correr', 'media', 30, 70)).toBe(291)
    expect(kcalEntreno('deporte', 'Fútbol', 'fuerte', 90, 70)).toBe(893)
    expect(kcalEntreno('cardio', 'Correr', 'media', 99999, 70)).toBe(kcalEntreno('cardio', 'Correr', 'media', 600, 70))
    for (const met of [...Object.values(CARDIO), ...Object.values(DEPORTES)]) expect(met[0] <= met[1] && met[1] <= met[2]).toBe(true)
  })
})

describe('estado según la hora', () => {
  it('lo esperado crece durante el día', () => {
    expect(esperado(5)).toBe(0)
    expect(esperado(14)).toBeCloseTo(0.55)
    expect(esperado(24)).toBe(1)
    let antes = -1
    for (let h = 0; h <= 24; h += 0.5) {
      expect(esperado(h)).toBeGreaterThanOrEqual(antes)
      antes = esperado(h)
    }
  })
  it('clasifica', () => {
    expect(estado('proteina_g', 0, 140, 8)).toBe('por_empezar')
    expect(estado('proteina_g', 40, 140, 10)).toBe('bien')
    expect(estado('proteina_g', 40, 140, 20)).toBe('falta')
    expect(estado('proteina_g', 0, 140, 15)).toBe('falta')
    expect(estado('kcal', 1900, 2000, 21)).toBe('cumplido')
    expect(estado('kcal', 2300, 2000, 12)).toBe('pasaste')
    expect(estado('proteina_g', 180, 140, 21)).toBe('cumplido')
    expect(estado('grasa_g', 90, 70, 21)).toBe('pasaste')
  })
})

describe('sugerencias', () => {
  const meta = { kcal: 2200, proteina_g: 140, carbohidratos_g: 250, grasa_g: 65 }

  it('de 1 a 3, con porciones de la tabla que llenan lo que falta', () => {
    for (let dia = 0; dia < 14; dia++) {
      const s = sugerencias(cero, meta, [], 70, 13, dia)
      expect(s.length).toBeGreaterThanOrEqual(1)
      expect(s.length).toBeLessThanOrEqual(3)
      expect(s.map((x) => x.id)).toEqual(['proteina', 'carbos', 'grasa'])
      for (const x of s) {
        expect(x.opciones.length).toBeGreaterThan(0)
        for (const o of x.opciones) {
          expect(o.texto).toMatch(/^\d/)
          expect(o.gramos).toBeGreaterThan(0)
          expect(o.gramos).toBeLessThanOrEqual(400)
        }
      }
    }
  })

  it('no ofrece más de lo que queda', () => {
    const s = sugerencias({ kcal: 2000, proteina_g: 80, carbohidratos_g: 150, grasa_g: 60 }, meta, [], 70, 20)
    for (const o of s.flatMap((x) => x.opciones)) expect(o.kcal).toBeLessThanOrEqual(240)
  })

  it('si ya se pasó no sugiere comida ni compensar', () => {
    const s = sugerencias({ kcal: 2600, proteina_g: 60, carbohidratos_g: 300, grasa_g: 90 }, meta, [], 70, 20)
    expect(s.map((x) => x.id)).toEqual(['exceso'])
  })

  it('con entreno aconseja antes y después', () => {
    const s = sugerencias(cero, meta, [entreno(300)], 70, 13)
    expect(s[0].id).toBe('entreno')
    expect(s[0].texto).toContain('21 g de proteína')
    expect(s.length).toBe(3)
  })

  it('con la meta cumplida lo dice', () => {
    expect(sugerencias(meta, meta, [], 70, 22).map((x) => x.id)).toEqual(['listo'])
  })

  it('los alimentos sugeridos existen en la tabla', () => {
    for (let dia = 0; dia < 14; dia++) {
      // Recorre todas las opciones: porción() falla si el nombre no existe.
      expect(() => sugerencias(cero, { ...meta, kcal: 4000 }, [], 90, 12, dia)).not.toThrow()
    }
    expect(FOODS.length).toBeGreaterThan(150)
  })
})
