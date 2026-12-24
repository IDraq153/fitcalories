import { useState } from 'react'
import { foodName, searchFoods } from '../lib/nutrition'
import type { Food } from '../lib/types'

export function FoodSearch({ onPick }: { onPick: (food: Food) => void }) {
  const [query, setQuery] = useState('')
  const results = searchFoods(query)
  return (
    <div className="search">
      <input type="search" placeholder="Buscar alimento o plato" aria-label="Buscar alimento o plato" value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul>
        {results.map((f) => (
          <li key={f.id}>
            <button onClick={() => onPick(f)}>
              <span>{foodName(f)}</span>
              <small>{f.base === 'porcion' ? `${f.kcal_porcion} kcal · ${f.porcion_g} g` : `${f.kcal_100g} kcal · 100 g`}</small>
            </button>
          </li>
        ))}
        {results.length === 0 && <li className="empty">Sin resultados</li>}
      </ul>
    </div>
  )
}
