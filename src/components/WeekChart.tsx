import { dayLabel, fromDayKey } from '../lib/date'

interface Props {
  days: { key: string; kcal: number }[]
  selected: string
  today: string
  onSelect: (day: string) => void
}

const LETTERS = ['D', 'L', 'M', 'M', 'J', 'V', 'S']
const H = 120

/** Barras de kcal por día. Cada columna completa es el área táctil. */
export function WeekChart({ days, selected, today, onSelect }: Props) {
  const max = Math.max(1, ...days.map((d) => d.kcal))
  return (
    <div className="week">
      {days.map((d) => (
        <button
          key={d.key}
          data-day={d.key}
          aria-pressed={d.key === selected}
          aria-label={`${dayLabel(d.key, today)}: ${d.kcal} kcal`}
          disabled={d.key > today}
          onClick={() => onSelect(d.key)}
        >
          <span className="plot" style={{ height: H }}>
            <span className="value">{d.kcal > 0 ? d.kcal : ''}</span>
            <span className="bar" style={{ height: d.kcal ? Math.max(4, (d.kcal / max) * (H - 20)) : 0 }} />
          </span>
          <span className="day">{LETTERS[fromDayKey(d.key).getDay()]}</span>
        </button>
      ))}
    </div>
  )
}
