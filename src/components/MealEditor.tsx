import { useEffect, useState } from 'react'
import { ChevronRight, Plus, Trash2, TriangleAlert } from 'lucide-react'
import { messageOf } from '../lib/errors'
import { totals } from '../lib/nutrition'
import type { Meal, TipoComida } from '../lib/types'
import { auth } from '../services'
import { Confidence } from './Confidence'
import { ItemSheet } from './ItemSheet'
import { MacroBar } from './MacroBar'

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
  saveLabel: string
  onSave: (meal: Meal) => Promise<void>
  onCancel: () => void
  cancelLabel: string
  onDelete?: () => Promise<void>
  deleteLabel?: string
}

export function MealEditor({ initial, notice, saveLabel, onSave, onCancel, cancelLabel, onDelete, deleteLabel = 'Eliminar' }: Props) {
  const [items, setItems] = useState(() => initial.items.map((item, key) => ({ key, item })))
  const [tipo, setTipo] = useState(initial.tipo)
  const [open, setOpen] = useState<number | 'new' | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState('')
  const sum = totals(items.map((i) => i.item))
  const selected = items.find((i) => i.key === open)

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
          <Confidence value={initial.confianza} />
        </div>
      </div>

      {!initial.referencia_detectada && (
        <p className="warn" role="alert">
          <TriangleAlert size={20} aria-hidden />
          No se detectó el objeto de referencia: las porciones pueden estar mal. Revisa los gramos.
        </p>
      )}
      {notice && <p className="note">{notice}</p>}

      <MacroBar value={sum} />

      <ul className="list">
        {items.map(({ key, item }) => (
          <li key={key}>
            <button onClick={() => setOpen(key)}>
              <span className="name">
                <span>{item.nombre}</span>
                <small>
                  {item.gramos} g <Confidence value={item.confianza} compact />
                </small>
              </span>
              <b>{item.kcal}</b>
              <ChevronRight size={18} aria-hidden />
            </button>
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

      {open !== null && (
        <ItemSheet
          key={open}
          item={selected?.item ?? null}
          onClose={() => setOpen(null)}
          onDone={(item) => {
            setItems((list) =>
              selected
                ? list.map((i) => (i.key === selected.key ? { key: i.key, item } : i))
                : [...list, { key: Math.max(-1, ...list.map((i) => i.key)) + 1, item }],
            )
            setOpen(null)
          }}
          onRemove={
            selected &&
            (() => {
              setItems((list) => list.filter((i) => i.key !== selected.key))
              setOpen(null)
            })
          }
        />
      )}
    </div>
  )
}
