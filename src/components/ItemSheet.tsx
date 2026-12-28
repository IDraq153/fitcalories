import { useState } from 'react'
import { ArrowLeftRight, Trash2 } from 'lucide-react'
import { clampGrams, itemFromFood, itemFromVersion, withGrams } from '../lib/nutrition'
import type { MealItem } from '../lib/types'
import { FoodSearch } from './FoodSearch'
import { Sheet } from './Sheet'

interface Props {
  /** null = agregar un alimento nuevo. */
  item: MealItem | null
  onDone: (item: MealItem) => void
  onRemove?: () => void
  onClose: () => void
}

export function ItemSheet({ item, onDone, onRemove, onClose }: Props) {
  // `base` no cambia al mover los gramos, para escalar sin acumular redondeos.
  const [base, setBase] = useState(item)
  const [text, setText] = useState(item ? String(item.gramos) : '')
  const [searching, setSearching] = useState(!item)
  const grams = clampGrams(Number(text.replace(',', '.')))
  const current = base && withGrams(base, grams)

  if (searching || !current) {
    return (
      <Sheet title={base ? 'Cambiar alimento' : 'Agregar alimento'} onClose={base ? () => setSearching(false) : onClose}>
        <FoodSearch
          onPick={(food) => {
            const g = base ? grams : food.base === 'porcion' ? food.porcion_g : 100
            setBase(itemFromFood(food, g))
            setText(String(g))
            setSearching(false)
          }}
          onVersion={(version) => {
            setBase(itemFromVersion(version))
            setText(String(version.gramos))
            setSearching(false)
          }}
        />
      </Sheet>
    )
  }

  const step = (d: number) => setText(String(clampGrams(grams + d)))
  return (
    <Sheet title={current.nombre} onClose={onClose}>
      <p className="sheet-kcal">
        <b>{current.kcal}</b> kcal
      </p>
      <div className="stepper">
        <button onClick={() => step(-50)}>−50</button>
        <button onClick={() => step(-10)}>−10</button>
        <label>
          <input
            inputMode="numeric"
            aria-label="Gramos"
            value={text}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setText(e.target.value.replace(/[^\d.,]/g, ''))}
            onBlur={() => setText(String(grams))}
          />
          <span>g</span>
        </label>
        <button onClick={() => step(10)}>+10</button>
        <button onClick={() => step(50)}>+50</button>
      </div>
      <div className="row">
        <button className="btn" onClick={() => setSearching(true)}>
          <ArrowLeftRight size={18} aria-hidden /> Cambiar
        </button>
        {onRemove && (
          <button className="btn danger" onClick={onRemove}>
            <Trash2 size={18} aria-hidden /> Quitar
          </button>
        )}
      </div>
      <button className="btn primary" onClick={() => onDone(current)}>
        Listo
      </button>
    </Sheet>
  )
}
