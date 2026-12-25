import { useState } from 'react'
import { useLocation } from 'react-router'
import { useFinance, useToday } from '@/db/queries'
import { formatDayLabel, monthKey } from '@/domain/dates'
import { groupByDay, type FeedEntry } from '@/domain/feed'
import { formatCents } from '@/domain/money'
import {
  changeMode,
  periodFilter,
  periodLabel,
  shiftPeriod,
  type Period,
} from '@/domain/period'
import {
  EMPTY_FILTERS,
  feedTotals,
  filterFeed,
  normalizeText,
  PAGE_SIZE,
  type EntryKind,
  type FeedFilters,
} from '@/domain/search'
import { DateSheet } from '@/features/movimientos/DateSheet'
import { FiltersSheet } from '@/features/movimientos/FiltersSheet'
import { TransactionSheet } from '@/features/forms/TransactionSheet'
import { TransferSheet } from '@/features/forms/TransferSheet'
import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { EmptyState } from '@/ui/EmptyState'
import { FeedRow } from '@/ui/FeedRow'
import { List } from '@/ui/List'
import { Segmented } from '@/ui/Segmented'
import { TabScreen } from './TabScreen'

const KINDS: { value: EntryKind | 'all'; label: string; name?: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'income', label: 'Ingresos' },
  { value: 'expense', label: 'Gastos' },
  { value: 'transfer', label: 'Transf.', name: 'Transferencias' },
]

const MODES: { value: Period['mode']; label: string }[] = [
  { value: 'day', label: 'Día' },
  { value: 'month', label: 'Mes' },
  { value: 'year', label: 'Año' },
  { value: 'range', label: 'Periodo' },
  { value: 'all', label: 'Todo' },
]

const SHIFT_LABEL = {
  day: { prev: 'Día anterior', next: 'Día siguiente' },
  month: { prev: 'Mes anterior', next: 'Mes siguiente' },
  year: { prev: 'Año anterior', next: 'Año siguiente' },
}

const EMPTY_TITLE: Record<Period['mode'], string> = {
  day: 'No hay movimientos este día',
  month: 'Aún no hay movimientos este mes',
  year: 'No hay movimientos este año',
  range: 'No hay movimientos en este periodo',
  all: 'Aún no hay movimientos',
}

export function Movimientos() {
  const finance = useFinance()
  const today = useToday()
  // Desde Gráficas llegan mes y categoría como filtros iniciales.
  const initial = (useLocation().state ?? null) as {
    categoryId?: string | null
    month?: string
  } | null
  const [filters, setFilters] = useState<FeedFilters>({
    ...EMPTY_FILTERS,
    categoryIds: initial?.categoryId ? [initial.categoryId] : [],
  })
  const [kind, setKind] = useState<EntryKind | 'all'>('all')
  const [period, setPeriod] = useState<Period>({
    mode: 'month',
    month: initial?.month ?? monthKey(today),
  })
  const [picking, setPicking] = useState<'day' | 'range' | null>(null)
  const [pages, setPages] = useState({ key: '', extra: 0 })
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [editing, setEditing] = useState<FeedEntry | null>(null)

  const searching = normalizeText(filters.text) !== ''
  const effective: FeedFilters = {
    ...filters,
    ...periodFilter(period),
    kinds: kind === 'all' ? [] : [kind],
  }
  const key = JSON.stringify(effective)
  const extra = pages.key === key ? pages.extra : 0

  const filtered = finance
    ? filterFeed(finance.feed, effective, finance.lookups)
    : []
  const totals = feedTotals(filtered)
  const visible = filtered.slice(0, PAGE_SIZE + extra)
  const days = groupByDay(visible)

  const patch = (p: Partial<FeedFilters>) => setFilters((f) => ({ ...f, ...p }))
  const clear = () => setFilters((f) => ({ ...EMPTY_FILTERS, text: f.text }))

  const chips: { key: string; label: string; remove(): void }[] = []
  for (const id of filters.accountIds)
    chips.push({
      key: `account-${id}`,
      label: finance?.lookups.accounts.get(id)?.name ?? 'Cuenta',
      remove: () =>
        patch({ accountIds: filters.accountIds.filter((x) => x !== id) }),
    })
  for (const id of filters.categoryIds)
    chips.push({
      key: `category-${id}`,
      label: finance?.lookups.categories.get(id)?.name ?? 'Categoría',
      remove: () =>
        patch({ categoryIds: filters.categoryIds.filter((x) => x !== id) }),
    })
  const navBtn =
    'flex size-11 shrink-0 items-center justify-center rounded-full text-3xl leading-none text-texto hover:bg-superficie-2 disabled:cursor-not-allowed disabled:opacity-40'

  const shiftable =
    period.mode === 'day' || period.mode === 'month' || period.mode === 'year'
      ? SHIFT_LABEL[period.mode]
      : null
  const label = periodLabel(period, today)
  const narrowed = searching || chips.length > 0 || kind !== 'all'

  return (
    <TabScreen title="Movimientos">
      <div className="flex items-center gap-2">
        <input
          type="search"
          aria-label="Buscar movimientos"
          placeholder="Buscar nota, categoría, cuenta o monto"
          value={filters.text}
          onChange={(e) => patch({ text: e.target.value })}
          className="min-h-12 min-w-0 flex-1 rounded-boton bg-superficie-2 px-4 text-base text-texto placeholder:text-texto-suave"
        />
        <Button variant="secundaria" onClick={() => setFiltersOpen(true)}>
          Filtros
        </Button>
      </div>

      <div className="mt-3">
        <Segmented<EntryKind | 'all'>
          label="Tipo de movimiento"
          options={KINDS}
          value={kind}
          onChange={setKind}
        />
      </div>

      <div
        role="group"
        aria-label="Fechas"
        className="mt-2 flex justify-between gap-1"
      >
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            aria-pressed={period.mode === m.value}
            disabled={searching}
            onClick={() =>
              m.value === 'range'
                ? setPicking('range')
                : setPeriod(changeMode(period, m.value, today))
            }
            className="min-h-11 flex-auto cursor-pointer rounded-full bg-superficie-2 px-2.5 text-sm font-medium text-texto disabled:cursor-not-allowed disabled:opacity-40 aria-pressed:bg-cobalto aria-pressed:font-semibold aria-pressed:text-sobre-cobalto"
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="mt-1 flex min-h-11 items-center justify-between gap-2">
        {searching ? (
          <p className="flex-1 text-center text-sm text-texto-suave">
            Buscando en todo el historial
          </p>
        ) : (
          <>
            {shiftable && (
              <button
                type="button"
                aria-label={shiftable.prev}
                onClick={() => setPeriod(shiftPeriod(period, -1))}
                className={navBtn}
              >
                ‹
              </button>
            )}
            {period.mode === 'day' || period.mode === 'range' ? (
              <button
                type="button"
                aria-label={`Cambiar fecha: ${label}`}
                onClick={() =>
                  setPicking(period.mode === 'day' ? 'day' : 'range')
                }
                className="min-h-11 min-w-0 flex-1 cursor-pointer truncate rounded-full text-center font-semibold underline decoration-texto-suave decoration-dotted underline-offset-4 hover:bg-superficie-2"
              >
                {label}
              </button>
            ) : (
              <p
                aria-live="polite"
                className="min-w-0 flex-1 truncate text-center font-semibold"
              >
                {label}
              </p>
            )}
            {shiftable && (
              <button
                type="button"
                aria-label={shiftable.next}
                onClick={() => setPeriod(shiftPeriod(period, 1))}
                className={navBtn}
              >
                ›
              </button>
            )}
          </>
        )}
      </div>

      {chips.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {chips.map((c) => (
            <Chip key={c.key} label={c.label} selected onRemove={c.remove} />
          ))}
        </div>
      )}

      {finance && filtered.length > 0 && kind !== 'transfer' && (
        <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-texto-suave">
          <span>
            Gastos{' '}
            <span className="font-semibold text-gasto cifras">
              {formatCents(totals.expenseCents)}
            </span>
          </span>
          <span>
            Ingresos{' '}
            <span className="font-semibold text-agua cifras">
              {formatCents(totals.incomeCents)}
            </span>
          </span>
          <span>
            Neto{' '}
            <span className="font-semibold text-texto cifras">
              {formatCents(totals.netCents)}
            </span>
          </span>
        </p>
      )}

      {finance &&
        (filtered.length === 0 ? (
          <EmptyState
            title={
              narrowed
                ? 'Nada coincide con tu búsqueda'
                : EMPTY_TITLE[period.mode]
            }
            text={
              narrowed
                ? 'Prueba con otra palabra o quita algún filtro.'
                : 'Aquí verás cada gasto e ingreso que registres, del más reciente al más antiguo.'
            }
          />
        ) : (
          <>
            {days.map((day) => (
              <section key={day.date} className="mt-5">
                <div className="flex items-baseline justify-between">
                  <h2 className="text-sm font-semibold">
                    {formatDayLabel(day.date, today)}
                  </h2>
                  <span className="text-sm text-texto-suave cifras">
                    {formatCents(day.netCents)}
                  </span>
                </div>
                <List>
                  {day.entries.map((entry) => (
                    <FeedRow
                      key={`${entry.type}-${entry.row.id}`}
                      entry={entry}
                      lookups={finance.lookups}
                      onOpen={setEditing}
                    />
                  ))}
                </List>
              </section>
            ))}
            {visible.length < filtered.length && (
              <div className="mt-4 flex justify-center">
                <Button
                  variant="secundaria"
                  onClick={() => setPages({ key, extra: extra + PAGE_SIZE })}
                >
                  Ver más
                </Button>
              </div>
            )}
          </>
        ))}

      {finance && (
        <FiltersSheet
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          filters={filters}
          onChange={setFilters}
          onClear={clear}
          accounts={finance.accounts.filter((a) => !a.archived)}
          categories={finance.categories.filter((c) => !c.archived)}
        />
      )}
      <DateSheet
        picking={picking}
        onClose={() => setPicking(null)}
        period={period}
        today={today}
        onApply={(next) => {
          setPeriod(next)
          setPicking(null)
        }}
      />
      <TransactionSheet
        open={editing?.type === 'transaction'}
        onClose={() => setEditing(null)}
        transaction={editing?.type === 'transaction' ? editing.row : undefined}
      />
      <TransferSheet
        open={editing?.type === 'transfer'}
        onClose={() => setEditing(null)}
        transfer={editing?.type === 'transfer' ? editing.row : undefined}
      />
    </TabScreen>
  )
}
