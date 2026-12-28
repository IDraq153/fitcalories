import { useEffect, useState } from 'react'
import { BookmarkPlus, Check, Scale } from 'lucide-react'
import { messageOf } from '../lib/errors'
import { ingredientNow } from '../lib/nutrition'
import type { Ingredient, MealItem } from '../lib/types'
import { versions } from '../services'
import { Sheet } from './Sheet'

interface Props {
  /** El alimento tal como se muestra (con su cantidad ×). */
  item: MealItem
  /** Total de la comida y, si ya se leyó, del día: cambian al momento. */
  mealKcal: number
  dayKcal: number | null
  onChange: (index: number, patch: Pick<Ingredient, 'activo' | 'usado'>) => void
  onSaved: (nombre: string) => void
  onGrams: () => void
  onClose: () => void
}

const defaultName = (item: MealItem) => {
  const off = (item.ingredientes ?? []).filter((i) => i.activo === false).map((i) => i.nombre.toLowerCase())
  return `${item.nombre}${off.length ? ` sin ${off.join(' ni ')}` : ' (mi versión)'}`.slice(0, 80)
}

export function IngredientSheet({ item, mealKcal, dayKcal, onChange, onSaved, onGrams, onClose }: Props) {
  const list = item.ingredientes ?? []
  const [name, setName] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')

  const save = async () => {
    const nombre = (name ?? '').trim()
    if (!nombre) return
    setBusy(true)
    setStatus('')
    try {
      const { gramos, kcal, proteina_g, carbohidratos_g, grasa_g } = item
      await versions.save({ id: crypto.randomUUID(), nombre, base_nombre: item.nombre, gramos, kcal, proteina_g, carbohidratos_g, grasa_g, ingredientes: list })
      setName(null)
      setStatus('Guardada en Mis versiones')
      onSaved(nombre)
    } catch (e) {
      setStatus(messageOf(e, 'No se pudo guardar tu versión.'))
    }
    setBusy(false)
  }

  return (
    <Sheet title={item.nombre} onClose={onClose}>
      <p className="sheet-kcal">
        <b data-testid="item-kcal">{item.kcal}</b> kcal · {item.gramos} g
        <small>
          Comida: {mealKcal} kcal{dayKcal !== null && ` · Día: ${dayKcal} kcal`}
        </small>
      </p>
      {list.length === 0 ? (
        <p className="empty">Este alimento no tiene ingredientes para quitar.</p>
      ) : (
        <ul className="ingredients">
          {list.map((i, n) => (
            <IngredientRow key={n} value={i} onChange={(patch) => onChange(n, patch)} />
          ))}
        </ul>
      )}
      <button className="btn" onClick={onGrams}>
        <Scale size={18} aria-hidden /> Cambiar porción o alimento
      </button>
      {list.length > 0 &&
        (name === null ? (
          <button className="btn ghost" onClick={() => setName(defaultName(item))}>
            <BookmarkPlus size={18} aria-hidden /> Guardar como mi versión
          </button>
        ) : (
          <form
            className="version-name"
            onSubmit={(e) => {
              e.preventDefault()
              save()
            }}
          >
            <input aria-label="Nombre de tu versión" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            <button className="btn" disabled={busy || !name.trim()}>
              <Check size={18} aria-hidden /> Guardar
            </button>
          </form>
        ))}
      <p className="status" role="status">
        {status}
      </p>
      <button className="btn primary" onClick={onClose}>
        Listo
      </button>
    </Sheet>
  )
}

function IngredientRow({ value, onChange }: { value: Ingredient; onChange: (patch: Pick<Ingredient, 'activo' | 'usado'>) => void }) {
  const on = value.activo !== false
  const grams = Math.round(value.usado ?? value.gramos)
  const [text, setText] = useState(String(grams))
  // La cantidad × cambia los gramos desde fuera.
  useEffect(() => setText((t) => (Number(t) === grams ? t : String(grams))), [grams])
  return (
    <li className={on ? undefined : 'off'}>
      <span className="name">
        <span>{value.nombre}</span>
        <small>{ingredientNow(value).kcal} kcal</small>
      </span>
      <label>
        <input
          inputMode="numeric"
          aria-label={`Gramos de ${value.nombre}`}
          value={text}
          disabled={!on}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const t = e.target.value.replace(/\D/g, '').slice(0, 4)
            setText(t)
            if (t) onChange({ usado: Number(t) })
          }}
          onBlur={() => setText(String(grams))}
        />
        g
      </label>
      <button className="switch" role="switch" aria-checked={on} aria-label={value.nombre} onClick={() => onChange({ activo: !on })}>
        <i />
      </button>
    </li>
  )
}
