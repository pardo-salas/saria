import { useState } from 'react'
import { formatShortDate, monthKey } from '@/domain/dates'
import { periodAnchor, type Period } from '@/domain/period'
import { Button } from '@/ui/Button'
import { Calendar } from '@/ui/Calendar'
import { Sheet } from '@/ui/Sheet'

export interface DateSheetProps {
  /** Qué se elige; null = cerrada. */
  picking: 'day' | 'range' | null
  onClose(): void
  period: Period
  today: string
  onApply(period: Period): void
}

/** Elige un día, o el inicio y el final de un periodo en el mismo calendario. */
export function DateSheet({
  picking,
  onClose,
  period,
  today,
  onApply,
}: DateSheetProps) {
  const anchorMonth = monthKey(periodAnchor(period, today))
  return (
    <Sheet
      open={picking !== null}
      onClose={onClose}
      title={picking === 'day' ? 'Elige un día' : 'Elige un periodo'}
    >
      {picking === 'day' ? (
        <Calendar
          initialMonth={anchorMonth}
          today={today}
          from={period.mode === 'day' ? period.date : null}
          to={period.mode === 'day' ? period.date : null}
          onPick={(date) => onApply({ mode: 'day', date })}
        />
      ) : (
        <RangePicker
          initialMonth={
            period.mode === 'range' ? monthKey(period.from) : anchorMonth
          }
          initial={period.mode === 'range' ? period : null}
          today={today}
          onCancel={onClose}
          onApply={onApply}
        />
      )}
    </Sheet>
  )
}

function RangePicker({
  initialMonth,
  initial,
  today,
  onCancel,
  onApply,
}: {
  initialMonth: string
  initial: { from: string; to: string } | null
  today: string
  onCancel(): void
  onApply(period: Period): void
}) {
  const [from, setFrom] = useState(initial?.from ?? null)
  const [to, setTo] = useState(initial?.to ?? null)

  function pick(date: string) {
    if (from === null || to !== null) {
      setFrom(date)
      setTo(null)
    } else if (date < from) {
      setFrom(date)
      setTo(from)
    } else {
      setTo(date)
    }
  }

  return (
    <>
      <p aria-live="polite" className="mb-2 text-texto-suave">
        {from === null
          ? 'Toca la fecha inicial'
          : to === null
            ? `${formatShortDate(from)} – toca la fecha final`
            : `${formatShortDate(from)} – ${formatShortDate(to)}`}
      </p>
      <Calendar
        initialMonth={initialMonth}
        today={today}
        from={from}
        to={to}
        onPick={pick}
      />
      <div className="mt-6 flex gap-2">
        <Button variant="secundaria" className="flex-1" onClick={onCancel}>
          Cancelar
        </Button>
        <Button
          variant="primaria"
          className="flex-1"
          disabled={from === null || to === null}
          onClick={() => {
            if (from !== null && to !== null)
              onApply({ mode: 'range', from, to })
          }}
        >
          Aplicar
        </Button>
      </div>
    </>
  )
}
