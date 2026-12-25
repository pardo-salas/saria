import { useState } from 'react'
import { formatMonth, formatShortDate, shiftMonth } from '@/domain/dates'
import { monthGrid } from '@/domain/period'

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

export interface CalendarProps {
  /** Mes que se muestra al abrir ('YYYY-MM'). */
  initialMonth: string
  today: string
  from: string | null
  /** Igual a `from` para un solo día; null si aún falta el final. */
  to: string | null
  onPick(date: string): void
}

/** Calendario de un mes; resalta los extremos y los días intermedios. */
export function Calendar({
  initialMonth,
  today,
  from,
  to,
  onPick,
}: CalendarProps) {
  const [month, setMonth] = useState(initialMonth)
  const navBtn =
    'flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-3xl leading-none text-texto hover:bg-superficie-2'

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label="Mes anterior del calendario"
          onClick={() => setMonth(shiftMonth(month, -1))}
          className={navBtn}
        >
          ‹
        </button>
        <p aria-live="polite" className="font-semibold">
          {formatMonth(month)}
        </p>
        <button
          type="button"
          aria-label="Mes siguiente del calendario"
          onClick={() => setMonth(shiftMonth(month, 1))}
          className={navBtn}
        >
          ›
        </button>
      </div>
      <div
        aria-hidden="true"
        className="mt-1 grid grid-cols-7 text-center text-sm text-texto-suave"
      >
        {WEEKDAYS.map((d, i) => (
          <span key={i} className="py-1">
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {monthGrid(month).map((date, i) => {
          if (date === null) return <span key={`hueco-${i}`} />
          const isEnd = date === from || date === to
          const between =
            from !== null && to !== null && date > from && date < to
          // La banda del periodo pasa por detrás de los extremos redondos.
          const band =
            from === null || to === null || from === to
              ? ''
              : between
                ? 'bg-superficie-2'
                : date === from
                  ? 'bg-linear-to-r from-transparent from-50% to-superficie-2 to-50%'
                  : date === to
                    ? 'bg-linear-to-l from-transparent from-50% to-superficie-2 to-50%'
                    : ''
          return (
            <div key={date} className={`flex justify-center ${band}`}>
              <button
                type="button"
                aria-label={formatShortDate(date)}
                aria-pressed={isEnd || between}
                aria-current={date === today ? 'date' : undefined}
                onClick={() => onPick(date)}
                className={[
                  'flex size-11 cursor-pointer items-center justify-center rounded-full cifras',
                  isEnd
                    ? 'bg-cobalto font-semibold text-sobre-cobalto'
                    : 'text-texto hover:bg-superficie-2',
                  date === today && !isEnd
                    ? 'font-semibold ring-1 ring-texto-suave ring-inset'
                    : '',
                ].join(' ')}
              >
                {Number(date.slice(8))}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
