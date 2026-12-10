// Generación de los cargos mensuales de las compras a meses. Los IDs son
// deterministas (plan + número de cargo): repetir la corrida, o hacerla en dos
// dispositivos, no duplica movimientos. Con tarjeta con día de corte, los
// cargos caen en el corte (ver `chargeDate`).

import {
  chargeDate,
  chargeTransactionId,
  paidCount,
} from '../domain/installments'
import { db as appDb, type SariaDB } from './dexie'
import { repo as appRepo, type Repo } from './repo'
import type { SyncedRow } from './schema'

function stripMeta<T extends SyncedRow>(
  row: T,
): Omit<T, keyof SyncedRow> & { id: string } {
  const rest: Partial<T> = { ...row }
  delete rest.user_id
  delete rest.created_at
  delete rest.updated_at
  delete rest.deleted_at
  return rest as Omit<T, keyof SyncedRow> & { id: string }
}

export function createInstallmentOps(db: SariaDB, repo: Repo) {
  /**
   * Crea los cargos con fecha <= hoy y lleva a su fecha correcta los cargos
   * automáticos ya creados (p. ej. los de antes de usar el día de corte, o
   * tras cambiar el corte de la tarjeta); devuelve cuántos movimientos nuevos.
   */
  async function runInstallments(
    userId: string,
    today: string,
  ): Promise<number> {
    const plans = (await db.installment_plans.toArray()).filter(
      (p) =>
        p.user_id === userId && p.deleted_at === null && p.account_id !== null,
    )
    let created = 0
    for (const p of plans) {
      const account = await db.accounts.get(p.account_id!)
      const cutDay = account?.statement_day ?? null
      const date = (n: number) => chargeDate(p, n, cutDay)

      // Los cargos automáticos son los n > paid_months.
      const all: number[] = []
      for (let n = p.paid_months + 1; n <= p.months; n++) all.push(n)
      const numbers = p.active ? all.filter((n) => date(n) <= today) : []
      // crypto.subtle no puede correr dentro de una transacción de Dexie.
      const ids = await Promise.all(
        all.map((n) => chargeTransactionId(p.id, n)),
      )
      const idOf = new Map(all.map((n, i) => [n, ids[i]!]))

      await db.transaction(
        'rw',
        db.transactions,
        db.installment_plans,
        db.outbox,
        async () => {
          // Primero se reubican los cargos automáticos con fecha vieja.
          for (const n of all) {
            const tx = await db.transactions.get(idOf.get(n)!)
            if (!tx || tx.deleted_at !== null || tx.date === date(n)) continue
            await repo.put('transactions', { ...stripMeta(tx), date: date(n) })
          }
          if (!p.active) return

          // Meses que ya tienen un cargo ligado al plan (p. ej. un movimiento
          // re-etiquetado desde un pago habitual): no se cobra otra vez.
          const linkedMonths = new Set(
            (
              await db.transactions
                .filter(
                  (t) =>
                    t.deleted_at === null && t.installment_plan_id === p.id,
                )
                .toArray()
            ).map((t) => t.date.slice(0, 7)),
          )
          for (const n of numbers) {
            const id = idOf.get(n)!
            // Si otro dispositivo ya la creó (o se borró), no se vuelve a escribir.
            if (await db.transactions.get(id)) continue
            if (linkedMonths.has(date(n).slice(0, 7))) continue
            await repo.put('transactions', {
              id,
              kind: 'expense',
              amount_cents: p.monthly_cents,
              date: date(n),
              account_id: p.account_id!,
              category_id: p.category_id,
              note: null,
              recurring_id: null,
              installment_plan_id: p.id,
              legacy_id: null,
            })
            created += 1
          }
          const live = await db.transactions
            .filter((t) => t.installment_plan_id === p.id)
            .toArray()
          if (paidCount(p, live) >= p.months) {
            const fresh = await db.installment_plans.get(p.id)
            if (fresh && fresh.deleted_at === null) {
              await repo.put('installment_plans', {
                ...stripMeta(fresh),
                active: false,
              })
            }
          }
        },
      )
    }
    return created
  }

  return { runInstallments }
}

const ops = createInstallmentOps(appDb, appRepo)
export const runInstallments = ops.runInstallments
