import { useEffect, useState } from 'react'
import { ChevronRight, Minus, Plus, SlidersHorizontal, Trash2, TriangleAlert } from 'lucide-react'
import { messageOf } from '../lib/errors'
import { qtyLabel, scaleItem, setIngredient, stepQty, totals } from '../lib/nutrition'
import type { Ingredient, Meal, TipoComida } from '../lib/types'
import { auth } from '../services'
import { Confidence } from './Confidence'
import { IngredientSheet } from './IngredientSheet'
import { ItemSheet } from './ItemSheet'
import { MacroBar } from './MacroBar'
import { useDayTotal } from './useDayTotal'

export const TIPOS: { id: TipoComida; label: string }[] = [
  { id: 'desayuno', label: 'Desayuno' },
  { id: 'almuerzo', label: 'Almuerzo' },
  { id: 'cena', label: 'Cena' },
  { id: 'snack', label: 'Snack' },
]

export function TipoPicker({ value, onChange }: { value: TipoComida; onChange: (tipo: TipoComida) => void }) {
  return (
    <div className="segmented" role="group" aria-label="Tipo de comida">
      {TIPOS.map((t) => (
        <button key={t.id} aria-pressed={value === t.id} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  )
}

interface Props {
  initial: Meal
  notice?: string | null
  /** Armada a mano, sin foto. */
  manual?: boolean
  /** Copia de una comida ya registrada, aún sin guardar. */
  repeat?: boolean
  saveLabel: string
  onSave: (meal: Meal) => Promise<void>
  onCancel: () => void
  cancelLabel: string
  onDelete?: () => Promise<void>
  deleteLabel?: string
}

export function MealEditor({ initial, notice, manual: isManual, repeat, saveLabel, onSave, onCancel, cancelLabel, onDelete, deleteLabel = 'Eliminar' }: Props) {
  // `base` es una unidad; lo que se muestra y se guarda es base × qty.
  const [entries, setEntries] = useState(() => initial.items.map((base, key) => ({ key, base, qty: 1 })))
  const [counting, setCounting] = useState<number | null>(null)
  const [tipo, setTipo] = useState(initial.tipo)
  const [open, setOpen] = useState<number | 'new' | null>(isManual && !initial.items.length ? 'new' : null)
  const [editing, setEditing] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState('')
  const items = entries.map((e) => ({ ...e, item: scaleItem(e.base, e.qty) }))
  const sum = totals(items.map((i) => i.item))
  const selected = items.find((i) => i.key === open)
  const edited = items.find((i) => i.key === editing)
  const before = useDayTotal(initial.fecha, initial.client_id)
  const dayKcal = before === null ? null : before + sum.kcal
  // Sin foto ni objeto: no hay nada que advertir sobre la escala.
  const manual = isManual || (initial.referencia_id === null && !initial.miniatura)

  // Se cambia la base (una unidad); lo que llega de la hoja está en unidades de lo mostrado.
  const changeIngredient = (key: number, index: number, patch: Pick<Ingredient, 'activo' | 'usado'>) =>
    setEntries((list) =>
      list.map((e) => {
        if (e.key !== key) return e
        const usado = patch.usado === undefined ? {} : { usado: patch.usado / e.qty }
        return { ...e, base: setIngredient(e.base, index, { ...patch, ...usado }) }
      }),
    )
  const setQty = (key: number, qty: number) => setEntries((list) => list.map((e) => (e.key === key ? { ...e, qty } : e)))

  // Al volver a entrar, el error de sesión vencida ya no aplica.
  useEffect(() => auth.subscribe((s) => s.status === 'signed_in' && !s.expired && setError('')), [])

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (e) {
      setError(messageOf(e, 'No se pudo guardar. Inténtalo otra vez.'))
      setBusy(false)
    }
  }

  return (
    <div className="editor">
      <div className="hero">
        {initial.miniatura ? <img src={initial.miniatura} alt="Foto de la comida" /> : <div className="noimg" />}
        <div>
          <p className="total">
            <b data-testid="total-kcal">{sum.kcal}</b> kcal
          </p>
          {!manual && <Confidence value={initial.confianza} />}
          {dayKcal !== null && (
            <p className="day-total">
              Total del día: <span data-testid="day-total">{dayKcal}</span> kcal
            </p>
          )}
        </div>
      </div>

      {repeat && <p className="note">Copia de una comida anterior: se guardará como nueva, con la hora de ahora.</p>}
      {!repeat && !manual && !initial.referencia_detectada && (
        <p className="warn" role="alert">
          <TriangleAlert size={20} aria-hidden />
          No se detectó el objeto de referencia: las porciones pueden estar mal. Revisa los gramos.
        </p>
      )}
      {notice && <p className="note">{notice}</p>}

      <MacroBar value={sum} />

      <ul className="list">
        {items.map(({ key, item, qty }) => (
          <li key={key}>
            <div className="split">
              {/* Tocar el plato muestra su detalle; sin ingredientes, directo a los gramos. */}
              <button onClick={() => (item.ingredientes?.length ? setEditing(key) : setOpen(key))}>
                <span className="name">
                  <span>{item.nombre}</span>
                  <small>
                    {item.gramos} g <Confidence value={item.confianza} compact />
                  </small>
                </span>
                <b>{item.kcal}</b>
                <ChevronRight size={18} aria-hidden />
              </button>
              <button className="side" aria-label={`Editar ${item.nombre}`} onClick={() => setEditing(key)}>
                <SlidersHorizontal size={18} aria-hidden />
                Editar
              </button>
              <button
                className={qty === 1 ? 'side times' : 'side times set'}
                aria-label={`Cantidad de ${item.nombre}: ${qtyLabel(qty)}`}
                aria-expanded={counting === key}
                onClick={() => setCounting(counting === key ? null : key)}
              >
                {qtyLabel(qty)}
              </button>
            </div>
            {counting === key && (
              <div className="qty" role="group" aria-label="Cantidad">
                <button aria-label="Menos" disabled={qty <= 0.5} onClick={() => setQty(key, stepQty(qty, -1))}>
                  <Minus size={18} aria-hidden />
                </button>
                {[0.5, 1, 2, 3].map((n) => (
                  <button
                    key={n}
                    aria-pressed={qty === n}
                    onClick={() => {
                      setQty(key, n)
                      setCounting(null)
                    }}
                  >
                    {qtyLabel(n)}
                  </button>
                ))}
                <button aria-label="Más" onClick={() => setQty(key, stepQty(qty, 1))}>
                  <Plus size={18} aria-hidden />
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <button className="btn ghost" onClick={() => setOpen('new')}>
        <Plus size={18} aria-hidden /> Agregar alimento
      </button>

      <TipoPicker value={tipo} onChange={setTipo} />

      {error && (
        <p className="warn" role="alert">
          {error}
        </p>
      )}
      <button
        className="btn primary big"
        disabled={busy || items.length === 0}
        onClick={() => run(() => onSave({ ...initial, ...sum, tipo, items: items.map((i) => i.item) }))}
      >
        {saveLabel}
      </button>
      <div className="row">
        <button className="btn ghost" onClick={onCancel}>
          {cancelLabel}
        </button>
        {onDelete && (
          <button className="btn danger" disabled={busy} onClick={() => (confirmDelete ? run(onDelete) : setConfirmDelete(true))}>
            <Trash2 size={18} aria-hidden /> {confirmDelete ? 'Toca otra vez' : deleteLabel}
          </button>
        )}
      </div>

      {edited && (
        <IngredientSheet
          key={edited.key}
          item={edited.item}
          mealKcal={sum.kcal}
          dayKcal={dayKcal}
          onChange={(index, patch) => changeIngredient(edited.key, index, patch)}
          onSaved={(nombre) => setEntries((list) => list.map((e) => (e.key === edited.key ? { ...e, base: { ...e.base, nombre } } : e)))}
          onGrams={() => {
            setEditing(null)
            setOpen(edited.key)
          }}
          onClose={() => setEditing(null)}
        />
      )}

      {open !== null && (
        <ItemSheet
          key={open}
          item={selected?.item ?? null}
          onClose={() => setOpen(null)}
          onDone={(item) => {
            const old = selected?.item
            // Sin cambios en la hoja se conserva la cantidad; con cambios, lo elegido pasa a ser la unidad.
            if (!old || old.gramos !== item.gramos || old.alimento_id !== item.alimento_id || old.nombre !== item.nombre) {
              setEntries((list) =>
                selected
                  ? list.map((e) => (e.key === selected.key ? { key: e.key, base: item, qty: 1 } : e))
                  : [...list, { key: Math.max(-1, ...list.map((e) => e.key)) + 1, base: item, qty: 1 }],
              )
            }
            setOpen(null)
          }}
          onRemove={
            selected &&
            (() => {
              setEntries((list) => list.filter((e) => e.key !== selected.key))
              setOpen(null)
            })
          }
        />
      )}
    </div>
  )
}
