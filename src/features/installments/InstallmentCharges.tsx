import { useEffect, useState } from 'react'
import { useFinance, useToday } from '@/db/queries'
import { repo } from '@/db/repo'
import type { InstallmentPlan, Transaction } from '@/db/schema'
import { formatShortDate } from '@/domain/dates'
import {
  chargeTransactionId,
  type PlanCharge,
  planCharges,
} from '@/domain/installments'
import { formatCents } from '@/domain/money'
import { ConfirmStep } from '@/features/forms/pickers'
import { TransactionSheet } from '@/features/forms/TransactionSheet'
import { Sheet } from '@/ui/Sheet'
import { useToast } from '@/ui/Toast'

const STATUS_LABEL: Record<PlanCharge['status'], string> = {
  before: 'Antes de Saria',
  recorded: 'Registrado',
  missing: 'Falta',
  upcoming: 'Próximo',
}

const small =
  'min-h-11 shrink-0 cursor-pointer rounded-boton px-3 text-sm font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50'

/** Cargos de una compra a meses: qué movimiento tiene cada uno y corrección a mano. */
export function InstallmentCharges({
  open,
  onClose,
  plan,
}: {
  open: boolean
  onClose(): void
  plan: InstallmentPlan
}) {
  const finance = useFinance()
  const today = useToday()
  const toast = useToast()
  const [ids, setIds] = useState<ReadonlyMap<number, string> | null>(null)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [confirming, setConfirming] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    const ns = Array.from({ length: plan.months }, (_, i) => i + 1)
    void Promise.all(ns.map((n) => chargeTransactionId(plan.id, n))).then(
      (list) => {
        if (alive) setIds(new Map(ns.map((n, i) => [n, list[i]!])))
      },
    )
    return () => {
      alive = false
    }
  }, [plan.id, plan.months])

  const account = plan.account_id
    ? finance?.lookups.accounts.get(plan.account_id)
    : undefined
  const result =
    finance && ids
      ? planCharges(
          plan,
          finance.transactions,
          today,
          account?.statement_day ?? null,
          ids,
        )
      : null

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true)
    try {
      await action()
      toast.show({ message: done })
      setConfirming(null)
    } catch {
      toast.show({ message: 'No se pudo guardar. Intenta de nuevo.' })
    } finally {
      setBusy(false)
    }
  }

  function add(c: PlanCharge) {
    const id = ids?.get(c.n)
    if (!id || plan.account_id === null) return
    void run(
      () =>
        repo.put(
          'transactions',
          {
            id,
            kind: 'expense',
            amount_cents: plan.monthly_cents,
            date: c.expectedDate,
            account_id: plan.account_id!,
            category_id: plan.category_id,
            note: null,
            recurring_id: null,
            installment_plan_id: plan.id,
            legacy_id: null,
          },
          { revive: true },
        ),
      `Cargo ${c.n} agregado`,
    )
  }

  function remove(tx: Transaction) {
    void run(() => repo.softDelete('transactions', tx.id), 'Movimiento quitado')
  }

  function txLine(tx: Transaction, warn?: string) {
    return (
      <button
        type="button"
        onClick={() => setEditing(tx)}
        className="min-w-0 flex-1 cursor-pointer rounded-boton text-left"
      >
        <span className="block cifras">
          {formatCents(tx.amount_cents)} · {formatShortDate(tx.date)}
        </span>
        {warn && <span className="block text-sm text-gasto">{warn}</span>}
      </button>
    )
  }

  function removeButton(tx: Transaction) {
    return (
      <button
        type="button"
        disabled={busy}
        onClick={() => setConfirming(tx.id)}
        className={`${small} text-texto-suave hover:bg-superficie-2`}
      >
        Quitar
      </button>
    )
  }

  function confirm(tx: Transaction) {
    return (
      <ConfirmStep
        message={`¿Quitar el movimiento de ${formatCents(tx.amount_cents)} del ${formatShortDate(tx.date)}?`}
        confirmLabel="Sí, quitar"
        busy={busy}
        onConfirm={() => remove(tx)}
        onCancel={() => setConfirming(null)}
      />
    )
  }

  return (
    <>
      <Sheet
        open={open && editing === null}
        onClose={onClose}
        title={`Cargos · ${plan.concept}`}
      >
        {!result ? (
          <p className="text-texto-suave">Cargando…</p>
        ) : (
          <>
            <p className="mb-2 text-sm text-texto-suave">
              Toca un cargo registrado para editarlo. Agrega los que falten o
              quita los que sobren.
            </p>
            <ol className="divide-y divide-superficie-2">
              {result.charges.map((c) => (
                <li key={c.n} className="py-2">
                  {c.tx && confirming === c.tx.id ? (
                    confirm(c.tx)
                  ) : (
                    <div className="flex min-h-11 items-center gap-3">
                      <span className="w-7 shrink-0 text-right font-semibold cifras">
                        {c.n}
                      </span>
                      <span className="w-20 shrink-0 text-sm text-texto-suave cifras">
                        {formatShortDate(c.expectedDate)}
                      </span>
                      {c.tx ? (
                        <>
                          {txLine(
                            c.tx,
                            c.otherMonth ? 'Está en otro mes' : undefined,
                          )}
                          {removeButton(c.tx)}
                        </>
                      ) : (
                        <>
                          <span
                            className={`min-w-0 flex-1 ${c.status === 'missing' ? 'font-semibold text-gasto' : 'text-texto-suave'}`}
                          >
                            {STATUS_LABEL[c.status]}
                          </span>
                          {c.status === 'missing' && (
                            <button
                              type="button"
                              disabled={busy || plan.account_id === null}
                              onClick={() => add(c)}
                              className={`${small} bg-cobalto text-sobre-cobalto`}
                            >
                              Agregar
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ol>
            {plan.account_id === null && (
              <p className="mt-2 text-sm text-texto-suave">
                Esta compra no tiene tarjeta: asígnale una para poder agregar
                cargos.
              </p>
            )}
            {result.extra.length > 0 && (
              <section aria-labelledby="cargos-de-mas" className="mt-6">
                <h3 id="cargos-de-mas" className="font-semibold">
                  Ligados de más
                </h3>
                <p className="text-sm text-texto-suave">
                  Movimientos ligados a esta compra que no corresponden a ningún
                  cargo: cuentan como pagados.
                </p>
                <ul className="divide-y divide-superficie-2">
                  {result.extra.map((tx) => (
                    <li key={tx.id} className="py-2">
                      {confirming === tx.id ? (
                        confirm(tx)
                      ) : (
                        <div className="flex min-h-11 items-center gap-3">
                          {txLine(tx)}
                          {removeButton(tx)}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </Sheet>
      <TransactionSheet
        key={editing?.id ?? 'ninguno'}
        open={editing !== null}
        onClose={() => setEditing(null)}
        transaction={editing ?? undefined}
      />
    </>
  )
}
