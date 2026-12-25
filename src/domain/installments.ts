// Compras a meses: avance, fechas de cargo y compromiso mensual (fórmulas del Excel).

import type { Account, InstallmentPlan, Transaction } from '../db/schema'
import { clamped } from './recurring'
import { SARIA_NAMESPACE } from './seedCategories'
import { uuidV5 } from './uuid'

/** `date` + `n` meses, con el día acotado al fin de mes (31 ene + 1 = 28 feb). */
export function addMonths(date: string, n: number): string {
  const total =
    Number(date.slice(0, 4)) * 12 + (Number(date.slice(5, 7)) - 1) + n
  return clamped(
    Math.floor(total / 12),
    (total % 12) + 1,
    Number(date.slice(8, 10)),
  )
}

/** Día de corte de la tarjeta del plan, o `null` si la cuenta no tiene. */
export function planCutDay(
  plan: InstallmentPlan,
  accounts?: ReadonlyMap<string, Account>,
): number | null {
  if (plan.account_id === null || !accounts) return null
  return accounts.get(plan.account_id)?.statement_day ?? null
}

/**
 * Fecha del cargo n-ésimo (n = 1…meses). Con día de corte, el cargo 1 cae en
 * el primer corte desde la compra (una compra del mismo día del corte entra en
 * ese corte) y los siguientes en los cortes de cada mes. Sin día de corte,
 * cae en la fecha de compra + n meses.
 */
export function chargeDate(
  plan: Pick<InstallmentPlan, 'purchase_date'>,
  n: number,
  cutDay: number | null = null,
): string {
  if (cutDay === null) return addMonths(plan.purchase_date, n)
  const y = Number(plan.purchase_date.slice(0, 4))
  const m = Number(plan.purchase_date.slice(5, 7))
  const offset = plan.purchase_date <= clamped(y, m, cutDay) ? 0 : 1
  const total = y * 12 + (m - 1) + offset + n - 1
  return clamped(Math.floor(total / 12), (total % 12) + 1, cutDay)
}

/** ID del movimiento del cargo n: igual en cualquier dispositivo. */
export function chargeTransactionId(
  planId: string,
  n: number,
): Promise<string> {
  return uuidV5(`${planId}:${n}`, SARIA_NAMESPACE)
}

export interface PlanProgress {
  paid: number
  remaining: number
  costPerMonthCents: number
  accumulatedCents: number
  remainingCents: number
  endDate: string
  nextChargeDate: string | null
}

/** Pagados = meses de antes de Saria + movimientos vivos ligados al plan. */
export function paidCount(plan: InstallmentPlan, txs: Transaction[]): number {
  return (
    plan.paid_months +
    txs.filter(
      (t) => t.deleted_at === null && t.installment_plan_id === plan.id,
    ).length
  )
}

export function planProgress(
  plan: InstallmentPlan,
  txs: Transaction[],
  cutDay: number | null = null,
): PlanProgress {
  const paid = paidCount(plan, txs)
  const remaining = Math.max(0, plan.months - paid)
  const costPerMonthCents = Math.round(plan.total_cents / plan.months)
  // El último mes absorbe el redondeo.
  const accumulatedCents =
    remaining === 0 ? plan.total_cents : paid * costPerMonthCents
  return {
    paid,
    remaining,
    costPerMonthCents,
    accumulatedCents,
    remainingCents: plan.total_cents - accumulatedCents,
    endDate: chargeDate(plan, plan.months, cutDay),
    nextChargeDate: remaining === 0 ? null : chargeDate(plan, paid + 1, cutDay),
  }
}

export type ChargeStatus = 'before' | 'recorded' | 'missing' | 'upcoming'

export interface PlanCharge {
  n: number
  expectedDate: string
  status: ChargeStatus
  /** Movimiento asignado al cargo (solo en `recorded`). */
  tx: Transaction | null
  /** El movimiento asignado cae en otro mes que el esperado. */
  otherMonth: boolean
}

/**
 * Cargos 1…meses de una compra con el movimiento que corresponde a cada uno.
 * Los movimientos vivos ligados se asignan primero por su id determinista
 * (`chargeIds`) y luego, en orden de fecha, al cargo libre de su mismo mes;
 * los que sobran salen en `extra`. Los cargos n ≤ `paid_months` son de antes
 * de Saria y no reciben movimiento.
 */
export function planCharges(
  plan: InstallmentPlan,
  txs: Transaction[],
  today: string,
  cutDay: number | null,
  chargeIds: ReadonlyMap<number, string>,
): { charges: PlanCharge[]; extra: Transaction[] } {
  const linked = txs
    .filter((t) => t.deleted_at === null && t.installment_plan_id === plan.id)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
  const byN = new Map<number, Transaction>()
  const used = new Set<string>()
  for (let n = plan.paid_months + 1; n <= plan.months; n++) {
    const t = linked.find((x) => x.id === chargeIds.get(n))
    if (t) {
      byN.set(n, t)
      used.add(t.id)
    }
  }
  const dates = new Map<number, string>()
  for (let n = 1; n <= plan.months; n++)
    dates.set(n, chargeDate(plan, n, cutDay))
  const extra: Transaction[] = []
  for (const t of linked) {
    if (used.has(t.id)) continue
    let free: number | null = null
    for (let n = plan.paid_months + 1; n <= plan.months; n++) {
      if (!byN.has(n) && dates.get(n)!.slice(0, 7) === t.date.slice(0, 7)) {
        free = n
        break
      }
    }
    if (free === null) extra.push(t)
    else byN.set(free, t)
  }
  const charges: PlanCharge[] = []
  for (let n = 1; n <= plan.months; n++) {
    const expectedDate = dates.get(n)!
    const tx = byN.get(n) ?? null
    const status: ChargeStatus =
      n <= plan.paid_months
        ? 'before'
        : tx
          ? 'recorded'
          : expectedDate <= today
            ? 'missing'
            : 'upcoming'
    charges.push({
      n,
      expectedDate,
      status,
      tx,
      otherMonth:
        tx !== null && tx.date.slice(0, 7) !== expectedDate.slice(0, 7),
    })
  }
  return { charges, extra }
}

/**
 * Número de cargo (1…meses) que compromete `month` (YYYY-MM), o `null`.
 * Un plan inactivo (terminado o en pausa, como una hipoteca por nómina)
 * solo compromete el mes si ya tiene ahí un movimiento ligado.
 */
export function commitmentChargeInMonth(
  plan: InstallmentPlan,
  txs: Transaction[],
  month: string,
  cutDay: number | null = null,
): number | null {
  if (plan.deleted_at !== null) return null
  for (let n = 1; n <= plan.months; n++) {
    const d = chargeDate(plan, n, cutDay).slice(0, 7)
    if (d > month) return null
    if (d !== month) continue
    const hasLinked = txs.some(
      (t) =>
        t.deleted_at === null &&
        t.installment_plan_id === plan.id &&
        t.date.slice(0, 7) === month,
    )
    return plan.active || hasLinked ? n : null
  }
  return null
}

/** Compromiso del mes separado en lo tuyo y lo prestado (`lent`). */
export function monthlyCommitmentSplit(
  plans: InstallmentPlan[],
  txs: Transaction[],
  month: string,
  accounts?: ReadonlyMap<string, Account>,
): { ownCents: number; lentCents: number } {
  const out = { ownCents: 0, lentCents: 0 }
  for (const p of plans) {
    if (
      commitmentChargeInMonth(p, txs, month, planCutDay(p, accounts)) === null
    )
      continue
    if (p.lent === true) out.lentCents += p.monthly_cents
    else out.ownCents += p.monthly_cents
  }
  return out
}

/** Σ `monthly_cents` de los planes vivos (activos o ya terminados) con un cargo en `month` (YYYY-MM). */
export function monthlyCommitmentCents(
  plans: InstallmentPlan[],
  txs: Transaction[],
  month: string,
  accounts?: ReadonlyMap<string, Account>,
): number {
  let total = 0
  for (const p of plans) {
    if (
      commitmentChargeInMonth(p, txs, month, planCutDay(p, accounts)) !== null
    )
      total += p.monthly_cents
  }
  return total
}

/**
 * Por cuenta: lo que falta cobrar de sus compras a meses activas. Los planes
 * en pausa (como una hipoteca por nómina) no ocupan la línea.
 */
export function pendingInstallmentsByAccount(
  plans: InstallmentPlan[],
  txs: Transaction[],
): Map<string, number> {
  const out = new Map<string, number>()
  for (const p of plans) {
    if (p.deleted_at !== null || !p.active || p.account_id === null) continue
    const { remainingCents } = planProgress(p, txs)
    if (remainingCents > 0)
      out.set(p.account_id, (out.get(p.account_id) ?? 0) + remainingCents)
  }
  return out
}

export interface CardInstallmentsGroup<R> {
  /** Cuenta de las compras; `null` = compras sin tarjeta. */
  accountId: string | null
  rows: R[]
  /** Pagado de las compras sin terminar. */
  paidCents: number
  /** Lo que falta por pagar de esas compras. */
  remainingCents: number
  /** Lo que ocupan de la línea: lo que falta de las compras activas (las pausadas no ocupan). */
  occupiedCents: number
}

/**
 * Agrupa las compras por tarjeta, en el orden de la primera aparición de cada
 * una en `rows`; las compras sin tarjeta van al final. Las terminadas no
 * cuentan en el avance para no inflar lo pagado.
 */
export function groupInstallmentsByCard<
  R extends {
    plan: InstallmentPlan
    accumulatedCents: number
    remainingCents: number
  },
>(rows: R[]): CardInstallmentsGroup<R>[] {
  const groups = new Map<string | null, CardInstallmentsGroup<R>>()
  for (const r of rows) {
    const id = r.plan.account_id
    let g = groups.get(id)
    if (!g) {
      g = {
        accountId: id,
        rows: [],
        paidCents: 0,
        remainingCents: 0,
        occupiedCents: 0,
      }
      groups.set(id, g)
    }
    g.rows.push(r)
    if (r.remainingCents > 0) {
      g.paidCents += r.accumulatedCents
      g.remainingCents += r.remainingCents
      if (r.plan.active) g.occupiedCents += r.remainingCents
    }
  }
  const out = [...groups.values()]
  return [
    ...out.filter((g) => g.accountId !== null),
    ...out.filter((g) => g.accountId === null),
  ]
}
