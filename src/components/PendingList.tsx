import { useState } from 'react'
import { ChevronRight, RotateCcw, Send, Trash2 } from 'lucide-react'
import { dayKey, dayLabel, timeLabel } from '../lib/date'
import { offline } from '../services'
import type { Pending } from '../services/offlineStore'

/** Con estos, volver a enviar la misma foto no sirve. */
const HOPELESS = new Set(['imagen_muy_grande', 'solicitud_invalida'])

const when = (iso: string) => `${dayLabel(dayKey(iso))} · ${timeLabel(iso)}`

function describe(p: Pending): { title: string; detail: string } {
  const names = p.meal?.items.map((i) => i.nombre).join(', ')
  const fecha = p.photo?.fecha ?? p.meal?.fecha
  const date = fecha ? when(fecha) : ''
  if (p.kind === 'photo' && p.meal) return { title: 'Por revisar', detail: `${date} · ${p.meal.kcal} kcal sin contar` }
  if (p.kind === 'photo') {
    const state = p.error ? p.error.message : offline?.isActive(p.clientId) ? 'Analizando…' : 'Se analizará con conexión'
    return { title: p.error ? 'No se pudo analizar' : 'Por analizar', detail: `${date} · ${state}` }
  }
  const title = p.kind === 'delete' ? 'Eliminación por subir' : 'Cambios por subir'
  return { title: p.error ? 'No se pudo subir' : title, detail: [date, p.error?.message ?? names].filter(Boolean).join(' · ') }
}

export function PendingList({ items, onReview }: { items: Pending[]; onReview: (p: Pending) => void }) {
  const [sending, setSending] = useState(false)
  const [confirm, setConfirm] = useState('')
  if (!offline || !items.length) return null
  const queue = offline

  const send = async () => {
    setSending(true)
    await queue.sync()
    setSending(false)
  }

  return (
    <div className="pending" data-testid="pendientes">
      <h2>
        Pendientes <span>{items.length}</span>
      </h2>
      <ul className="list">
        {items.map((p) => {
          const { title, detail } = describe(p)
          const thumb = p.photo?.miniatura ?? p.meal?.miniatura
          const body = (
            <>
              {thumb ? <img src={thumb} alt="" /> : <span className="noimg" />}
              <span className="name">
                <span>{title}</span>
                <small>{detail}</small>
              </span>
            </>
          )
          return (
            <li key={p.clientId}>
              {p.kind === 'photo' && p.meal ? (
                <button className="meal entry" onClick={() => onReview(p)}>
                  {body}
                  <ChevronRight size={18} aria-hidden />
                </button>
              ) : (
                <div className="meal entry">
                  {body}
                  {(p.kind === 'photo' || p.error) && (
                    <span className="actions">
                      {p.error && !HOPELESS.has(p.error.code) && (
                        <button aria-label="Reintentar" onClick={() => queue.retry(p.clientId)}>
                          <RotateCcw size={18} aria-hidden />
                        </button>
                      )}
                      <button
                        aria-label="Descartar"
                        className={confirm === p.clientId ? 'confirm' : undefined}
                        onBlur={() => setConfirm('')}
                        onClick={() => (confirm === p.clientId ? queue.discard(p.clientId) : setConfirm(p.clientId))}
                      >
                        {confirm === p.clientId ? '¿Borrar?' : <Trash2 size={18} aria-hidden />}
                      </button>
                    </span>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {items.some((p) => !(p.kind === 'photo' && p.meal) && !p.error) && (
        <button className="btn send" disabled={sending || !navigator.onLine} onClick={send}>
          <Send size={18} aria-hidden /> {!navigator.onLine ? 'Se envía al volver la conexión' : sending ? 'Enviando…' : 'Enviar ahora'}
        </button>
      )}
    </div>
  )
}
