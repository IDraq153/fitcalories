import { useEffect, useRef, useState } from 'react'
import { Camera, ChevronLeft, CloudOff, Image as ImageIcon, PenLine, RotateCcw } from 'lucide-react'
import { dayKey, mealTypeFor } from '../lib/date'
import { prepareImage } from '../lib/image'
import { AppError, isRetryable } from '../lib/errors'
import { repeatMeal } from '../lib/repeat'
import { DEFAULT_REFERENCES, isCoin, shortMm } from '../lib/reference'
import type { Meal, ReferenceObject, TipoComida } from '../lib/types'
import { analyzer, auth, meals, offline, references as store } from '../services'
import { analyzeMeal, type AnalysisInput } from '../services/analyze'
import { MealEditor, TipoPicker } from './MealEditor'
import { PhotoTips } from './PhotoTips'
import { RecentMeals } from './RecentMeals'
import { RefIcon } from './RefIcon'

type Step =
  | { name: 'referencia' }
  | { name: 'foto' }
  | { name: 'analizando'; preview: string }
  | { name: 'pendiente'; clientId: string; preview: string; tipo: TipoComida; offline: boolean; limit: boolean }
  | { name: 'error'; error: AppError; file: Blob; preview: string }
  | { name: 'resultado'; meal: Meal; notice: string | null; repeat?: boolean; manual?: boolean }

const manualMeal = (now = new Date()): Meal => ({
  client_id: crypto.randomUUID(),
  fecha: now.toISOString(),
  tipo: mealTypeFor(now),
  miniatura: '',
  confianza: 'alta',
  referencia_id: null,
  referencia_detectada: false,
  items: [],
  kcal: 0,
  proteina_g: 0,
  carbohidratos_g: 0,
  grasa_g: 0,
})

/** `refresh` cambia al cambiar de pestaña, para releer las medidas editadas. */
export function CaptureFlow({ onSaved, onPending, refresh }: { onSaved: (day: string) => void; onPending: () => void; refresh: string }) {
  const [step, setStep] = useState<Step>({ name: 'referencia' })
  const [objects, setObjects] = useState<ReferenceObject[]>(DEFAULT_REFERENCES)
  const [refId, setRefId] = useState(() => store.getLast())
  const running = useRef<AbortController | null>(null)
  /** Foto ya preparada del análisis en curso, para poder dejarla para después. */
  const current = useRef<AnalysisInput | null>(null)
  const object = objects.find((o) => o.id === refId) ?? objects[0]

  useEffect(() => {
    // Si falla, quedan los valores por defecto y se vuelve a leer al analizar.
    store.list().then(setObjects, () => {})
  }, [refresh])
  useEffect(() => () => running.current?.abort(), [])
  // Con llaves: en Chrome reciente scrollTo devuelve una promesa y React la tomaría como limpieza.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [step.name])

  async function keepForLater(input: AnalysisInput, preview: string, limit?: AppError) {
    const { client_id, ...photo } = input
    await offline!.addPhoto(client_id, photo, limit)
    setStep({ name: 'pendiente', clientId: client_id, preview, tipo: input.tipo, offline: !navigator.onLine, limit: !!limit })
  }

  async function analyze(file: Blob) {
    running.current?.abort()
    current.current = null
    const controller = new AbortController()
    running.current = controller
    const preview = URL.createObjectURL(file)
    setStep({ name: 'analizando', preview })
    try {
      const image = await prepareImage(file)
      const now = new Date()
      const input: AnalysisInput = {
        client_id: crypto.randomUUID(),
        fecha: now.toISOString(),
        tipo: mealTypeFor(now),
        miniatura: image.miniatura,
        imagen_base64: image.base64,
        mime: image.mime,
        referencia: object,
      }
      if (controller.signal.aborted) return
      current.current = input
      if (offline && !navigator.onLine) return await keepForLater(input, preview)
      try {
        // Recién leídos: en modo conectado traen el id de Supabase y las medidas editadas.
        input.referencia = (await store.list()).find((o) => o.id === object.id) ?? object
        const { meal, notice } = await analyzeMeal(analyzer, auth, input, controller.signal)
        if (controller.signal.aborted) return
        setStep({ name: 'resultado', meal, notice })
        URL.revokeObjectURL(preview)
      } catch (e) {
        if (controller.signal.aborted) return
        if (!offline || !isRetryable(e)) throw e
        await keepForLater(input, preview)
      }
    } catch (e) {
      if (controller.signal.aborted) return
      const error = e instanceof AppError ? e : new AppError('modelo_error', e instanceof Error ? e.message : undefined)
      setStep({ name: 'error', error, file, preview })
    }
  }

  const analyzeLater = () => {
    running.current?.abort()
    const input = current.current
    if (input && 'preview' in step) {
      keepForLater(input, step.preview, step.name === 'error' && step.error.code === 'limite_diario' ? step.error : undefined).catch(() =>
        setStep({ name: 'error', error: new AppError('servidor', 'No se pudo guardar la foto en el teléfono.'), file: new Blob(), preview: step.preview }),
      )
    }
  }

  const restart = () => {
    running.current?.abort()
    if ('preview' in step) URL.revokeObjectURL(step.preview)
    setStep({ name: 'referencia' })
  }

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) analyze(file)
  }

  if (step.name === 'referencia') {
    return (
      <section>
        <h1>Pon un objeto junto al plato</h1>
        <p className="sub">Sirve de escala para calcular los gramos.</p>
        <div className="ref-grid" role="radiogroup" aria-label="Objeto de referencia">
          {objects.map((o) => (
            <button
              key={o.id}
              role="radio"
              aria-checked={o.id === refId}
              onClick={() => {
                setRefId(o.id)
                store.setLast(o.id)
              }}
            >
              <RefIcon id={o.id} />
              <span>{o.nombre}</span>
              <small>{isCoin(o.id) ? `${shortMm(o.largo_mm)} mm` : `${shortMm(o.largo_mm)} × ${shortMm(o.ancho_mm)} mm`}</small>
            </button>
          ))}
        </div>
        <button className="btn primary big" onClick={() => setStep({ name: 'foto' })}>
          Continuar
        </button>
        <button className="btn ghost" onClick={() => setStep({ name: 'resultado', meal: manualMeal(), notice: null, manual: true })}>
          <PenLine size={18} aria-hidden /> Agregar sin foto
        </button>
        {/* Se vuelve a montar al regresar a la pestaña, para releer las comidas. */}
        {refresh === 'registrar' && <RecentMeals onRepeat={(meal) => setStep({ name: 'resultado', meal: repeatMeal(meal), notice: null, repeat: true })} />}
      </section>
    )
  }

  if (step.name === 'foto') {
    return (
      <section>
        <button className="btn back" onClick={restart}>
          <ChevronLeft size={20} aria-hidden /> <RefIcon id={object.id} size={22} /> {object.nombre}
        </button>
        <PhotoTips />
        <label className="btn primary big file">
          <Camera size={22} aria-hidden /> Tomar foto
          <input type="file" accept="image/*" capture="environment" onChange={pick} data-testid="input-camara" />
        </label>
        <label className="btn big file">
          <ImageIcon size={22} aria-hidden /> Galería
          <input type="file" accept="image/*" onChange={pick} data-testid="input-galeria" />
        </label>
      </section>
    )
  }

  if (step.name === 'analizando' || step.name === 'error') {
    return (
      <section className="center">
        <img className="preview" src={step.preview} alt="" />
        {step.name === 'analizando' ? (
          <>
            <div className="loader" role="status">
              <i />
              <i />
              <i />
              <span>Analizando…</span>
            </div>
            {offline && (
              <button className="btn" onClick={analyzeLater}>
                Analizar después
              </button>
            )}
            <button className="btn ghost" onClick={restart}>
              Cancelar
            </button>
          </>
        ) : (
          <>
            <p className="warn" role="alert">
              {step.error.message}
            </p>
            {(step.error.code === 'no_autorizado' || step.error.code === 'sin_permiso') && (
              <button className="btn big" onClick={() => auth.expire()}>
                Iniciar sesión otra vez
              </button>
            )}
            {step.error.code === 'imagen_muy_grande' || step.error.code === 'solicitud_invalida' ? (
              <button
                className="btn primary big"
                onClick={() => {
                  URL.revokeObjectURL(step.preview)
                  setStep({ name: 'foto' })
                }}
              >
                <Camera size={20} aria-hidden /> Usar otra foto
              </button>
            ) : (
              step.error.code !== 'limite_diario' && (
                <button
                  className="btn primary big"
                  onClick={() => {
                    URL.revokeObjectURL(step.preview)
                    analyze(step.file)
                  }}
                >
                  <RotateCcw size={20} aria-hidden /> Reintentar
                </button>
              )
            )}
            {offline && step.error.code === 'limite_diario' && (
              <button className="btn primary big" onClick={analyzeLater}>
                Analizar después
              </button>
            )}
            <button className="btn ghost" onClick={restart}>
              Cancelar
            </button>
          </>
        )}
      </section>
    )
  }

  if (step.name === 'pendiente') {
    return (
      <section className="center">
        <img className="preview" src={step.preview} alt="" />
        <p className="warn" role="status">
          <CloudOff size={20} aria-hidden />
          {step.offline ? 'Sin conexión. ' : ''}La foto quedó guardada en este teléfono. Se analizará {step.limit ? 'a partir de mañana, al abrir la app,' : 'con conexión'} y la revisarás antes de que
          cuente.
        </p>
        <TipoPicker
          value={step.tipo}
          onChange={(tipo) => {
            setStep({ ...step, tipo })
            offline?.setTipo(step.clientId, tipo)
          }}
        />
        <button
          className="btn primary big"
          onClick={() => {
            restart()
            onPending()
          }}
        >
          Ver pendientes
        </button>
        <button className="btn ghost" onClick={restart}>
          Registrar otra
        </button>
      </section>
    )
  }

  return (
    <MealEditor
      key={step.meal.client_id}
      initial={step.meal}
      notice={step.notice}
      repeat={step.repeat}
      manual={step.manual}
      saveLabel="Guardar comida"
      cancelLabel="Descartar"
      onCancel={restart}
      onSave={async (meal) => {
        await meals.save(meal)
        setStep({ name: 'referencia' })
        onSaved(dayKey(meal.fecha))
      }}
    />
  )
}
