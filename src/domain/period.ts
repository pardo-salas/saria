import {
  addDays,
  formatDayLabel,
  formatMonth,
  formatShortDate,
  monthKey,
  shiftMonth,
} from './dates'
import type { FeedFilters } from './search'

/** Lapso de fechas que se ve en Movimientos. */
export type Period =
  | { mode: 'day'; date: string }
  | { mode: 'month'; month: string }
  | { mode: 'year'; year: string }
  | { mode: 'range'; from: string; to: string }
  | { mode: 'all' }

/** Traduce el lapso a los campos de fecha de `filterFeed`. */
export function periodFilter(p: Period): Pick<FeedFilters, 'month' | 'range'> {
  switch (p.mode) {
    case 'day':
      return { month: null, range: { from: p.date, to: p.date } }
    case 'month':
      return { month: p.month, range: null }
    case 'year':
      return {
        month: null,
        range: { from: `${p.year}-01-01`, to: `${p.year}-12-31` },
      }
    case 'range':
      return { month: null, range: { from: p.from, to: p.to } }
    case 'all':
      return { month: null, range: null }
  }
}

/** Avanza o retrocede un día, mes o año; los demás lapsos no se mueven. */
export function shiftPeriod(p: Period, delta: number): Period {
  switch (p.mode) {
    case 'day':
      return { ...p, date: addDays(p.date, delta) }
    case 'month':
      return { ...p, month: shiftMonth(p.month, delta) }
    case 'year':
      return { ...p, year: String(Number(p.year) + delta).padStart(4, '0') }
    default:
      return p
  }
}

/** Hoy si cae dentro del lapso; si no, su primer día. */
export function periodAnchor(p: Period, today: string): string {
  switch (p.mode) {
    case 'day':
      return p.date
    case 'month':
      return monthKey(today) === p.month ? today : `${p.month}-01`
    case 'year':
      return today.startsWith(`${p.year}-`) ? today : `${p.year}-01-01`
    case 'range':
      return today >= p.from && today <= p.to ? today : p.from
    case 'all':
      return today
  }
}

/** Cambia de unidad sin perder el lugar en el tiempo. */
export function changeMode(
  p: Period,
  mode: 'day' | 'month' | 'year' | 'all',
  today: string,
): Period {
  if (p.mode === mode) return p
  const anchor = periodAnchor(p, today)
  switch (mode) {
    case 'day':
      return { mode, date: anchor }
    case 'month':
      return { mode, month: monthKey(anchor) }
    case 'year':
      return { mode, year: anchor.slice(0, 4) }
    case 'all':
      return { mode }
  }
}

export function periodLabel(p: Period, today: string): string {
  switch (p.mode) {
    case 'day':
      return formatDayLabel(p.date, today)
    case 'month':
      return formatMonth(p.month)
    case 'year':
      return p.year
    case 'range':
      return `${formatShortDate(p.from)} – ${formatShortDate(p.to)}`
    case 'all':
      return 'Todo el historial'
  }
}

/** Días del mes en semanas que empiezan en lunes; null = hueco inicial. */
export function monthGrid(month: string): (string | null)[] {
  const [y, m] = month.split('-').map(Number)
  const lead = (new Date(Date.UTC(y, m - 1, 1, 12)).getUTCDay() + 6) % 7
  const days = new Date(Date.UTC(y, m, 0, 12)).getUTCDate()
  return [
    ...Array.from({ length: lead }, () => null),
    ...Array.from(
      { length: days },
      (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`,
    ),
  ]
}
