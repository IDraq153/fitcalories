import type { Meal, TipoComida } from './types'

const pad = (n: number) => String(n).padStart(2, '0')

/** Clave de día según la hora local del dispositivo: AAAA-MM-DD. */
export function dayKey(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function fromDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(key: string, days: number): string {
  const d = fromDayKey(key)
  d.setDate(d.getDate() + days)
  return dayKey(d)
}

/** Los 7 días (lunes a domingo) de la semana que contiene `key`. */
export function weekOf(key: string): string[] {
  const monday = addDays(key, -((fromDayKey(key).getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

export function groupByDay(meals: Meal[]): Map<string, Meal[]> {
  const map = new Map<string, Meal[]>()
  for (const m of [...meals].sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha))) {
    const key = dayKey(m.fecha)
    const list = map.get(key)
    if (list) list.push(m)
    else map.set(key, [m])
  }
  return map
}

export function mealTypeFor(date: Date): TipoComida {
  const h = date.getHours()
  if (h >= 5 && h < 11) return 'desayuno'
  if (h >= 11 && h < 16) return 'almuerzo'
  if (h >= 18 && h < 24) return 'cena'
  return 'snack'
}

export function dayLabel(key: string, today = dayKey(new Date())): string {
  if (key === today) return 'Hoy'
  if (key === addDays(today, -1)) return 'Ayer'
  const s = new Intl.DateTimeFormat('es-PE', { weekday: 'short', day: 'numeric', month: 'short' }).format(fromDayKey(key))
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export const timeLabel = (iso: string) =>
  new Intl.DateTimeFormat('es-PE', { hour: 'numeric', minute: '2-digit' }).format(new Date(iso))
