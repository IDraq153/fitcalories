import { describe, expect, it } from 'vitest'
import { isEdited, scaleItem, setIngredient, withGrams } from './nutrition'
import type { MealItem } from './types'

const ponche: MealItem = {
  nombre: 'Ponche de habas con leche', alimento_id: null, gramos: 250, confianza: 'alta',
  kcal: 225, proteina_g: 8.8, carbohidratos_g: 35, grasa_g: 5.5,
  ingredientes: [
    { nombre: 'Leche', gramos: 100, kcal: 63, proteina_g: 3.2, carbohidratos_g: 4.8, grasa_g: 3.4 },
    { nombre: 'Harina de habas', gramos: 30, kcal: 102, proteina_g: 5.6, carbohidratos_g: 17.2, grasa_g: 2.1 },
    { nombre: 'Azúcar', gramos: 15, kcal: 60, proteina_g: 0, carbohidratos_g: 13, grasa_g: 0 },
  ],
}

describe('ingredientes', () => {
  it('apagar resta y prender devuelve lo mismo', () => {
    const sin = setIngredient(ponche, 0, { activo: false })
    expect(sin).toMatchObject({ kcal: 162, proteina_g: 5.6, carbohidratos_g: 30.2, grasa_g: 2.1, gramos: 150 })
    expect(isEdited(sin)).toBe(true)
    const otra = setIngredient(sin, 0, { activo: true })
    expect(otra).toMatchObject({ kcal: 225, proteina_g: 8.8, carbohidratos_g: 35, grasa_g: 5.5, gramos: 250 })
    expect(isEdited(otra)).toBe(false)
  })

  it('cambiar gramos es proporcional y no acumula', () => {
    let item = setIngredient(ponche, 2, { usado: 1 })
    item = setIngredient(item, 2, { usado: 0 })
    item = setIngredient(item, 2, { usado: 30 })
    expect(item.kcal).toBe(285)
    expect(item.carbohidratos_g).toBe(48)
  })

  it('la cantidad y los gramos escalan también los ingredientes, sin perder lo apagado', () => {
    const sin = setIngredient(ponche, 0, { activo: false })
    const doble = scaleItem(sin, 2)
    expect(doble.kcal).toBe(324)
    expect(doble.ingredientes![1].kcal).toBe(204)
    expect(withGrams({ ...sin, alimento_id: 1 }, 300).kcal).toBe(324)
  })
})
