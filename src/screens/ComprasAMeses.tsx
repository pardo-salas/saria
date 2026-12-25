import { useState } from 'react'
import { Link } from 'react-router'
import { useFinance, useLiveRows, useToday } from '@/db/queries'
import type { Account, InstallmentPlan } from '@/db/schema'
import { formatShortDate, monthKey } from '@/domain/dates'
import {
  type CardInstallmentsGroup,
  groupInstallmentsByCard,
  monthlyCommitmentSplit,
  planCutDay,
  planProgress,
} from '@/domain/installments'
import { formatCents, sumCents } from '@/domain/money'
import { InstallmentDetail } from '@/features/installments/InstallmentDetail'
import { InstallmentSheet } from '@/features/installments/InstallmentSheet'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { TabScreen } from './TabScreen'

function Total({
  label,
  cents,
  note,
}: {
  label: string
  cents: number
  note?: string
}) {
  return (
    <div className="rounded-tarjeta bg-superficie p-4">
      <p className="text-etiqueta text-texto-suave">{label}</p>
      <p className="mt-1 text-lg font-semibold [overflow-wrap:anywhere] cifras">
        {formatCents(cents)}
      </p>
      {note && <p className="mt-0.5 text-sm text-texto-suave cifras">{note}</p>}
    </div>
  )
}

/** Encabezado de una tarjeta: línea ocupada por sus compras y avance de pago. */
function CardHeader({
  id,
  account,
  group,
}: {
  id: string
  account: Account | undefined
  group: CardInstallmentsGroup<unknown>
}) {
  const limit = account?.credit_limit_cents ?? null
  const total = group.paidCents + group.remainingCents
  // El porcentaje no es dinero: la división flotante es válida.
  const paidPercent =
    total > 0 ? Math.round((group.paidCents * 100) / total) : 100
  const linePercent =
    limit !== null && limit > 0
      ? Math.round((group.occupiedCents * 100) / limit)
      : null
  const name = account?.name ?? 'Sin tarjeta'
  return (
    <div className="rounded-tarjeta bg-superficie p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={id} className="min-w-0 truncate font-semibold">
          {name}
        </h2>
        <p className="shrink-0 font-semibold cifras">
          {group.remainingCents > 0
            ? `Queda ${formatCents(group.remainingCents)}`
            : 'Todo pagado'}
        </p>
      </div>
      {account && (
        <p className="mt-0.5 text-sm text-texto-suave cifras">
          {linePercent !== null ? (
            <>
              Ocupa{' '}
              <span
                className={`font-semibold ${linePercent >= 80 ? 'text-gasto' : 'text-texto'}`}
              >
                {formatCents(group.occupiedCents)} · {linePercent}%
              </span>{' '}
              de tu línea de {formatCents(limit ?? 0)}
            </>
          ) : account.type === 'credit' ? (
            'Agrega la línea de crédito en la cuenta para ver cuánto ocupa'
          ) : (
            `Ocupa ${formatCents(group.occupiedCents)}`
          )}
        </p>
      )}
      {total > 0 && (
        <>
          <div
            role="progressbar"
            aria-label={`Pagado de ${name}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={paidPercent}
            className="mt-3 h-2.5 overflow-hidden rounded-full bg-superficie-2"
          >
            <div
              style={{ width: `${paidPercent}%` }}
              className="h-full rounded-full bg-agua"
            />
          </div>
          <p className="mt-1 text-sm text-texto-suave cifras">
            Pagado {formatCents(group.paidCents)} de {formatCents(total)} ·{' '}
            {paidPercent}%
          </p>
        </>
      )}
    </div>
  )
}

export function ComprasAMeses() {
  const plans = useLiveRows('installment_plans')
  const finance = useFinance()
  const today = useToday()
  const [viewing, setViewing] = useState<InstallmentPlan | null>(null)
  const [editing, setEditing] = useState<InstallmentPlan | null>(null)
  const [creating, setCreating] = useState(false)

  const txs = finance?.transactions ?? []
  const accounts = finance?.lookups.accounts
  const rows = (plans ?? []).map((p) => ({
    plan: p,
    ...planProgress(p, txs, planCutDay(p, accounts)),
  }))
  rows.sort(
    (a, b) =>
      Number(b.plan.active) - Number(a.plan.active) ||
      (a.nextChargeDate ?? '9999').localeCompare(b.nextChargeDate ?? '9999') ||
      a.plan.concept.localeCompare(b.plan.concept),
  )
  const commitment = monthlyCommitmentSplit(
    plans ?? [],
    txs,
    monthKey(today),
    accounts,
  )
  const pending = sumCents(rows.map((r) => r.remainingCents))
  const groups = groupInstallmentsByCard(rows)
  // Si se edita desde el detalle, se muestra la versión viva de la compra.
  const live = (p: InstallmentPlan | null) =>
    p ? ((plans ?? []).find((x) => x.id === p.id) ?? p) : null
  const viewingPlan = live(viewing)

  return (
    <TabScreen title="Compras a meses">
      <Link
        to="/mas"
        className="mb-2 -ml-2 inline-flex min-h-11 items-center px-2 text-sm font-medium text-agua"
      >
        ‹ Más
      </Link>
      {plans && rows.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-3">
          <Total
            label="Compromiso mensual"
            cents={commitment.ownCents + commitment.lentCents}
            note={
              commitment.lentCents > 0
                ? `Tuyo ${formatCents(commitment.ownCents)} · Prestado ${formatCents(commitment.lentCents)}`
                : undefined
            }
          />
          <Total label="Total por pagar" cents={pending} />
        </div>
      )}
      <Button
        variant="primaria"
        className="mb-4 w-full"
        onClick={() => setCreating(true)}
      >
        Nueva compra a meses
      </Button>
      {plans && rows.length === 0 ? (
        <EmptyState
          title="Aún no tienes compras a meses"
          text="Agrega una compra para ver cuánto pagas cada mes y cuánto te falta."
        />
      ) : (
        <div className="flex flex-col gap-6">
          {groups.map((g) => (
            <section
              key={g.accountId ?? 'sin-tarjeta'}
              aria-labelledby={`meses-${g.accountId ?? 'sin-tarjeta'}`}
            >
              <CardHeader
                id={`meses-${g.accountId ?? 'sin-tarjeta'}`}
                account={g.accountId ? accounts?.get(g.accountId) : undefined}
                group={g}
              />
              <ul className="mt-1 flex flex-col">
                {g.rows.map((r) => (
                  <li key={r.plan.id}>
                    <button
                      type="button"
                      onClick={() => setViewing(r.plan)}
                      className={`flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-boton py-2 text-left transition-colors duration-150 hover:bg-superficie-2/60 active:bg-superficie-2 ${r.plan.active ? '' : 'opacity-60'}`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-base leading-snug font-medium">
                          {r.plan.concept}
                        </span>
                        <span className="block truncate text-sm leading-snug text-texto-suave">
                          <span className="cifras">
                            {r.paid} / {r.plan.months}
                          </span>{' '}
                          · Termina {formatShortDate(r.endDate)}
                          {r.plan.lent === true &&
                            (r.plan.lent_to
                              ? ` · Prestado a ${r.plan.lent_to}`
                              : ' · Prestado')}
                          {!r.plan.active &&
                            (r.paid >= r.plan.months
                              ? ' · Terminada'
                              : ' · Pausada')}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-base font-semibold cifras">
                          {formatCents(r.plan.monthly_cents)}
                        </span>
                        <span className="block text-sm text-texto-suave cifras">
                          Queda {formatCents(r.remainingCents)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      <InstallmentSheet open={creating} onClose={() => setCreating(false)} />
      {viewingPlan && (
        <InstallmentDetail
          open={editing === null}
          onClose={() => setViewing(null)}
          plan={viewingPlan}
          onEdit={() => setEditing(viewingPlan)}
        />
      )}
      <InstallmentSheet
        key={editing?.id ?? 'ninguno'}
        open={editing !== null}
        onClose={() => {
          setEditing(null)
          setViewing(null)
        }}
        plan={editing ?? undefined}
      />
    </TabScreen>
  )
}
