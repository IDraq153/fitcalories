import { describe, expect, it } from 'vitest'
import { FOODS } from '../data/foods'
import { clampGrams, itemFromFood, searchFoods, totals, withGrams } from './nutrition'

const arroz = FOODS.find((f) => f.nombre === 'Arroz blanco' && f.estado === 'cocido')!
const lomo = FOODS.find((f) => f.nombre.startsWith('Lomo saltado'))!

describe('tabla de alimentos', () => {
  it('tiene ids correlativos y números válidos', () => {
    FOODS.forEach((f, i) => {
      expect(f.id).toBe(i + 1)
      for (const n of [f.porcion_g, f.kcal_100g, f.kcal_porcion, f.proteina_g, f.carbohidratos_g, f.grasa_g]) {
        expect(Number.isFinite(n)).toBe(true)
      }
    })
    expect(FOODS.filter((f) => f.tipo === 'plato')).toHaveLength(127)
  })
})

describe('cálculo', () => {
  it('escala un alimento por 100 g', () => {
    expect(itemFromFood(arroz, 180)).toMatchObject({ kcal: 207, proteina_g: 4.3, carbohidratos_g: 45.4, grasa_g: 0.2 })
  })
  it('escala un plato por su porción', () => {
    expect(itemFromFood(lomo, 225)).toMatchObject({ kcal: 400, proteina_g: 19, carbohidratos_g: 42.5, grasa_g: 15 })
  })
  it('usa la tabla al cambiar gramos, aunque el ítem traiga otras cifras', () => {
    expect(withGrams({ ...itemFromFood(arroz, 100), kcal: 999 }, 200).kcal).toBe(230)
  })
  it('escala en proporción lo que no está en la tabla', () => {
    const salsa = { nombre: 'Salsa', alimento_id: null, gramos: 40, kcal: 20, proteina_g: 1, carbohidratos_g: 4, grasa_g: 0.4, confianza: 'baja' as const }
    expect(withGrams(salsa, 100)).toMatchObject({ kcal: 50, proteina_g: 2.5, carbohidratos_g: 10, grasa_g: 1 })
    expect(withGrams({ ...salsa, gramos: 0 }, 10).kcal).toBe(0)
  })
  it('suma totales sin errores de coma flotante', () => {
    const a = { kcal: 10, proteina_g: 0.1, carbohidratos_g: 0.2, grasa_g: 0 }
    expect(totals([a, a, a])).toEqual({ kcal: 30, proteina_g: 0.3, carbohidratos_g: 0.6, grasa_g: 0 })
  })
  it('cuenta la cocción en carnes crudas y la respeta al cambiar gramos', () => {
    const bonito = FOODS.find((f) => f.nombre === 'Bonito')!
    const item = itemFromFood(bonito, 100)
    expect(item).toMatchObject({ nombre: 'Bonito (cocido)', kcal: 179 })
    expect(withGrams(item, 200).kcal).toBe(358)
  })
  it('limita los gramos', () => {
    expect([clampGrams(NaN), clampGrams(-5), clampGrams(9e9), clampGrams(12.6)]).toEqual([1, 1, 5000, 13])
  })
  it('busca sin tildes', () => {
    expect(searchFoods('aji gallina').map((f) => f.nombre)).toContain('Ají de gallina con arroz y papa')
  })
  it('encuentra las bebidas y cada una es un vaso de 250', () => {
    expect(searchFoods('maracuya stevia').map((f) => f.nombre)).toContain('Refresco de maracuyá (con stevia)')
    expect(searchFoods('quaker')).toHaveLength(6)
    const ponche = searchFoods('ponche habas poco')[0]!
    expect(itemFromFood(ponche, ponche.porcion_g)).toMatchObject({ gramos: 250, kcal: ponche.kcal_porcion })
  })
})
