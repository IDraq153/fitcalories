import { useCallback, useEffect, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { AppError, isRetryable, messageOf } from '../lib/errors'
import { isCoin, MAX_MM, MIN_MM, validMm } from '../lib/reference'
import type { ReferenceObject } from '../lib/types'
import { references as store } from '../services'
import { RefIcon } from './RefIcon'

type Row = { id: ReferenceObject['id']; nombre: string; largo_mm: string; ancho_mm: string }

const toRow = (o: ReferenceObject): Row => ({ ...o, largo_mm: String(o.largo_mm), ancho_mm: String(o.ancho_mm) })
const toNumber = (s: string) => Number(s.replace(',', '.'))
const toObject = (r: Row): ReferenceObject => ({ id: r.id, nombre: r.nombre, largo_mm: toNumber(r.largo_mm), ancho_mm: toNumber(r.ancho_mm) })

const FIELDS = ['largo_mm', 'ancho_mm'] as const
type Field = 'nombre' | (typeof FIELDS)[number]
const outOfRange = (value: string) => !validMm(toNumber(value))

export function References() {
  const [rows, setRows] = useState<Row[]>([])
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [rejected, setRejected] = useState(false)
  /** Última medida válida de cada campo: es la que se conserva si lo escrito no sirve. */
  const good = useRef(new Map<string, string>())
  const keep = (list: Row[]) => list.forEach((r) => FIELDS.forEach((f) => !outOfRange(r[f]) && good.current.set(r.id + f, r[f])))

  const load = (list: ReferenceObject[]) => {
    const next = list.map(toRow)
    keep(next)
    setRows(next)
  }

  const reload = useCallback(
    () =>
      store.list().then(
        load,
        (e) => setError(messageOf(e, 'No se pudieron leer los objetos.')),
      ),
    [],
  )
  useEffect(() => {
    reload()
  }, [reload])

  const save = (next: Row[]) => {
    const bad = next.some((r) => FIELDS.some((f) => outOfRange(r[f])))
    // Lo que está fuera de rango no se guarda: viaja la última medida válida.
    const safe = next.map((r) => {
      const row = { ...r }
      FIELDS.forEach((f) => outOfRange(row[f]) && (row[f] = good.current.get(r.id + f) ?? row[f]))
      return toObject(row)
    })
    return store.save(safe).then(
      () => {
        setError('')
        setStatus(bad ? '' : 'Guardado')
      },
      (e) => {
        // Sin red el cambio ya quedó en el teléfono y se sube después: hay que decirlo.
        const queued = e instanceof AppError && isRetryable(e)
        setStatus('')
        setError(messageOf(e, 'No se pudo guardar.') + (queued ? ' El cambio quedó en este teléfono y se subirá después.' : ''))
      },
    )
  }

  const edit = (id: Row['id'], field: Field, value: string) => {
    // La moneda es redonda: el diámetro vale para las dos medidas.
    const change = field === 'largo_mm' && isCoin(id) ? { largo_mm: value, ancho_mm: value } : { [field]: value }
    const next = rows.map((r) => (r.id === id ? { ...r, ...change } : r))
    setRows(next)
    setStatus('')
    setRejected(field !== 'nombre' && value !== '' && outOfRange(value))
    save(next)
  }

  const measure = (r: Row, field: (typeof FIELDS)[number]) => (
    <input
      inputMode="decimal"
      value={r[field]}
      aria-invalid={outOfRange(r[field])}
      onChange={(e) => edit(r.id, field, e.target.value)}
      onBlur={() => keep([r])}
    />
  )

  return (
    <section>
      <h1>Objetos de referencia</h1>
      <p className="sub">Mide los tuyos con una regla (en milímetros).</p>
      {/* Arriba, para que se vea mientras se edita. */}
      {(rejected || rows.some((r) => FIELDS.some((f) => r[f] !== '' && outOfRange(r[f])))) && (
        <p className="warn" role="alert">
          Cada medida debe estar entre {MIN_MM} y {MAX_MM} mm. Un valor fuera de ese rango no se guarda.
        </p>
      )}
      {error && (
        <>
          <p className="warn" role="alert">
            {error}
          </p>
          <button
            className="btn"
            onClick={() => {
              setError('')
              if (rows.length) save(rows)
              else reload()
            }}
          >
            Reintentar
          </button>
        </>
      )}
      {rows.map((r) => (
        <fieldset key={r.id} className="ref-row" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && reload()}>
          <legend className="sr">{r.nombre}</legend>
          <RefIcon id={r.id} size={32} />
          <label className="wide">
            <span>Nombre</span>
            <input value={r.nombre} maxLength={60} onChange={(e) => edit(r.id, 'nombre', e.target.value)} />
          </label>
          <label className={isCoin(r.id) ? 'wide' : undefined}>
            <span>{isCoin(r.id) ? 'Diámetro mm' : 'Largo mm'}</span>
            {measure(r, 'largo_mm')}
          </label>
          {!isCoin(r.id) && (
            <label>
              <span>Ancho mm</span>
              {measure(r, 'ancho_mm')}
            </label>
          )}
        </fieldset>
      ))}
      <p className="status" role="status">
        {status}
      </p>
      <button
        className="btn"
        disabled={!rows.length}
        onClick={async () => {
          try {
            load(await store.reset())
            setRejected(false)
            setError('')
            setStatus('Valores restablecidos')
          } catch (e) {
            setError(messageOf(e, 'No se pudo restablecer.'))
          }
        }}
      >
        <RotateCcw size={18} aria-hidden /> Restablecer medidas
      </button>
    </section>
  )
}
