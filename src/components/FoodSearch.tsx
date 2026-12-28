import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { messageOf } from '../lib/errors'
import { foodName, plain, searchFoods } from '../lib/nutrition'
import type { Food, Version } from '../lib/types'
import { versions } from '../services'

export function FoodSearch({ onPick, onVersion }: { onPick: (food: Food) => void; onVersion: (version: Version) => void }) {
  const [query, setQuery] = useState('')
  const [mine, setMine] = useState<Version[]>([])
  const [confirm, setConfirm] = useState<string | null>(null)
  const [error, setError] = useState('')
  const results = searchFoods(query)
  const words = plain(query).split(/\s+/).filter(Boolean)
  const shown = mine.filter((v) => words.every((w) => plain(v.nombre).includes(w)))

  useEffect(() => {
    versions.list().then(setMine, () => {})
  }, [])

  const remove = async (id: string) => {
    if (confirm !== id) return setConfirm(id)
    try {
      await versions.remove(id)
      setMine((list) => list.filter((v) => v.id !== id))
      setError('')
    } catch (e) {
      setError(messageOf(e, 'No se pudo borrar.'))
    }
  }
  return (
    <div className="search">
      <input type="search" placeholder="Buscar alimento o plato" aria-label="Buscar alimento o plato" value={query} onChange={(e) => setQuery(e.target.value)} />
      {error && (
        <p className="warn" role="alert">
          {error}
        </p>
      )}
      <ul>
        {shown.map((v) => (
          <li key={v.id} className="mine">
            <button onClick={() => onVersion(v)}>
              <span>{v.nombre}</span>
              <small>
                Mi versión · {v.kcal} kcal · {v.gramos} g
              </small>
            </button>
            <button className="remove" aria-label={`Borrar ${v.nombre}`} onClick={() => remove(v.id)}>
              {confirm === v.id ? 'Borrar' : <Trash2 size={18} aria-hidden />}
            </button>
          </li>
        ))}
        {results.map((f) => (
          <li key={f.id}>
            <button onClick={() => onPick(f)}>
              <span>{foodName(f)}</span>
              <small>{f.base === 'porcion' ? `${f.kcal_porcion} kcal · ${f.porcion_g} g` : `${f.kcal_100g} kcal · 100 g`}</small>
            </button>
          </li>
        ))}
        {results.length + shown.length === 0 && <li className="empty">Sin resultados</li>}
      </ul>
    </div>
  )
}
