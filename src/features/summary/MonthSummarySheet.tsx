import { useState, type ReactNode } from 'react'
import type { MonthSummary } from '@/domain/monthSummary'
import { formatCents } from '@/domain/money'
import { Sheet } from '@/ui/Sheet'

type Section = 'extra' | 'fixed' | 'commitments' | 'spent'

function Amount({
  cents,
  minus,
  plus,
}: {
  cents: number
  minus?: boolean
  plus?: boolean
}) {
  return (
    <span className={`text-right cifras ${cents < 0 ? 'text-gasto' : ''}`}>
      {minus ? '−' : plus ? '+' : ''}
      {formatCents(cents)}
    </span>
  )
}

function Row({
  label,
  cents,
  strong,
  minus,
}: {
  label: string
  cents: number
  strong?: boolean
  minus?: boolean
}) {
  return (
    <div
      className={`flex min-h-11 items-baseline justify-between gap-4 py-2 ${strong ? 'font-semibold' : ''}`}
    >
      <span className={strong ? '' : 'text-texto-suave'}>{label}</span>
      <Amount cents={cents} minus={minus} />
    </div>
  )
}

/** Fila que se despliega para mostrar de qué está hecho su total. */
function ExpandableRow({
  id,
  label,
  cents,
  plus,
  open,
  onToggle,
  children,
}: {
  id: Section
  plus?: boolean
  label: string
  cents: number
  open: boolean
  onToggle(): void
  children: ReactNode
}) {
  const detailId = `tu-mes-${id}`
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={detailId}
        onClick={onToggle}
        className="flex min-h-11 w-full cursor-pointer items-baseline justify-between gap-4 py-2 text-left"
      >
        <span className="flex items-baseline gap-1.5 text-texto-suave">
          {label}
          <span
            aria-hidden
            className={`inline-block text-xs transition-transform duration-150 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
          >
            ▾
          </span>
        </span>
        <Amount cents={cents} minus={!plus} plus={plus} />
      </button>
      {/* Siempre en el DOM para que `aria-controls` apunte a algo real. */}
      <ul id={detailId} hidden={!open} className="mb-2 space-y-2 pl-3 text-sm">
        {children}
      </ul>
    </div>
  )
}

function DetailItem({
  label,
  note,
  cents,
  children,
}: {
  label: string
  note?: string
  cents: number
  children?: ReactNode
}) {
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {label}
          {note && <span className="ml-2 text-texto-suave">{note}</span>}
        </span>
        <span className="shrink-0 cifras">{formatCents(cents)}</span>
      </div>
      {children}
    </li>
  )
}

function Empty() {
  return <li className="text-texto-suave">Nada este mes</li>
}

function fixedNote(paid: number, occurrences: number): string {
  if (paid >= occurrences) return 'pagado'
  if (paid === 0) return 'pendiente'
  return `${paid} de ${occurrences}`
}

/** Desglose de cómo se calcula "Te queda" en el mes. */
export function MonthSummarySheet({
  open,
  onClose,
  salaryCents,
  summary,
}: {
  open: boolean
  onClose(): void
  salaryCents: number
  summary: MonthSummary
}) {
  const [section, setSection] = useState<Section | null>(null)
  // La hoja sigue montada en Inicio: al cerrarla se pliega todo, para que
  // vuelva a abrir limpia (ajuste de estado durante el render, sin efecto).
  if (!open && section !== null) setSection(null)
  const toggle = (s: Section) => () =>
    setSection((cur) => (cur === s ? null : s))
  const maxSpent = summary.spentByCategory[0]?.cents ?? 0

  return (
    <Sheet open={open} onClose={onClose} title="Tu mes">
      <div className="divide-y divide-superficie-2">
        <Row label="Sueldo" cents={salaryCents} />
        <ExpandableRow
          id="extra"
          label="Ingresos extra"
          cents={summary.extraIncomeCents}
          plus
          open={section === 'extra'}
          onToggle={toggle('extra')}
        >
          {summary.extraIncomeByCategory.length === 0 ? (
            <Empty />
          ) : (
            summary.extraIncomeByCategory.map((c) => (
              <DetailItem
                key={c.categoryId ?? 'none'}
                label={c.name}
                cents={c.cents}
              />
            ))
          )}
        </ExpandableRow>
        <ExpandableRow
          id="fixed"
          label="Gastos fijos"
          cents={summary.fixedCents}
          open={section === 'fixed'}
          onToggle={toggle('fixed')}
        >
          {summary.fixedItems.length === 0 ? (
            <Empty />
          ) : (
            summary.fixedItems.map((i) => (
              <DetailItem
                key={i.id}
                label={i.name}
                note={fixedNote(i.paid, i.occurrences)}
                cents={i.cents}
              />
            ))
          )}
        </ExpandableRow>
        <ExpandableRow
          id="commitments"
          label="Compras a meses"
          cents={summary.commitmentsCents}
          open={section === 'commitments'}
          onToggle={toggle('commitments')}
        >
          {summary.commitmentItems.length === 0 ? (
            <Empty />
          ) : (
            summary.commitmentItems.map((i) => (
              <DetailItem
                key={i.id}
                label={i.concept}
                note={`mes ${i.chargeNumber} de ${i.months}`}
                cents={i.cents}
              />
            ))
          )}
        </ExpandableRow>
        <Row label="Disponible" cents={summary.availableCents} strong />
        <ExpandableRow
          id="spent"
          label="Gastado (fuera de pagos fijos)"
          cents={summary.spentOutsideCents}
          open={section === 'spent'}
          onToggle={toggle('spent')}
        >
          {summary.spentByCategory.length === 0 ? (
            <Empty />
          ) : (
            summary.spentByCategory.map((c) => (
              <DetailItem
                key={c.categoryId ?? 'none'}
                label={c.name}
                cents={c.cents}
              >
                <div
                  aria-hidden
                  className="mt-1 h-1.5 rounded-full bg-superficie-2"
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${maxSpent > 0 ? (c.cents / maxSpent) * 100 : 0}%`,
                      background: c.color ?? 'var(--texto-suave)',
                    }}
                  />
                </div>
              </DetailItem>
            ))
          )}
        </ExpandableRow>
        <Row label="Te queda" cents={summary.leftCents} strong />
      </div>
      <p className="mt-3 text-sm text-texto-suave">
        Los gastos fijos y las compras a meses se descuentan completos del
        sueldo, aunque aún no se paguen. Los ingresos de la categoría Salario no
        se suman aparte; ya cuentan en el sueldo. Las compras a meses marcadas
        como crédito prestado y los ingresos de la categoría Reembolso no
        cuentan.
      </p>
    </Sheet>
  )
}
