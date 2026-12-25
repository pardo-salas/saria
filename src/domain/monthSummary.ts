// Resumen del mes: sueldo + ingresos extra − gastos fijos − compras a meses − gastado fuera.

import type {
  Account,
  Category,
  InstallmentPlan,
  RecurringPayment,
  Transaction,
} from '../db/schema'
import type { WaterLevel } from './balances'
import {
  categoryTotals,
  spendingByCategory,
  type CategorySpending,
} from './charts'
import { commitmentChargeInMonth, planCutDay } from './installments'
import { sumCents } from './money'
import { nextOccurrence } from './recurring'
import { normalizeText } from './search'

/** Un pago fijo del mes: `cents` = monto × veces que cae en el mes. */
export interface FixedItem {
  id: string
  name: string
  cents: number
  occurrences: number
  /** Movimientos vivos del mes ligados al pago, con tope en `occurrences`. */
  paid: number
}

/** Una compra a meses que compromete el mes con su cargo `chargeNumber` de `months`. */
export interface CommitmentItem {
  id: string
  concept: string
  cents: number
  chargeNumber: number
  months: number
}

export interface MonthSummary {
  /** Ingresos del mes fuera de Salario (ya contado en el sueldo) y Reembolso. */
  extraIncomeCents: number
  fixedCents: number
  commitmentsCents: number
  availableCents: number
  spentOutsideCents: number
  leftCents: number
  /** Detalle de cada total; cada lista suma exactamente su total. */
  fixedItems: FixedItem[]
  commitmentItems: CommitmentItem[]
  spentByCategory: CategorySpending[]
  extraIncomeByCategory: CategorySpending[]
}

/** De mayor a menor; los montos iguales, por nombre, para un orden estable. */
const byCentsDesc =
  <T extends { cents: number }>(name: (x: T) => string) =>
  (a: T, b: T) =>
    b.cents - a.cents || name(a).localeCompare(name(b), 'es')

const NOT_EXTRA_INCOME = new Set(['salario', 'reembolso'])

// Tope por pago (uno diario da ~31 ocurrencias en un mes).
const MAX_OCURRENCIAS = 62

/** Cuántas veces toca el pago dentro de `month` (YYYY-MM), pagado o no. */
function occurrencesInMonth(p: RecurringPayment, month: string): number {
  // `nextOccurrence` busca desde el día siguiente: se parte del último día del mes anterior.
  let cursor: string | null = nextOccurrence(p, lastDayOfPreviousMonth(month))
  let count = 0
  while (
    cursor !== null &&
    cursor.slice(0, 7) === month &&
    count < MAX_OCURRENCIAS
  ) {
    count += 1
    cursor = nextOccurrence(p, cursor)
  }
  return count
}

function lastDayOfPreviousMonth(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y!, m! - 1, 0)).toISOString().slice(0, 10)
}

export function monthSummary(input: {
  salaryCents: number
  recurring: RecurringPayment[]
  plans: InstallmentPlan[]
  txs: Transaction[]
  month: string
  categories: Category[]
  /** Para el día de corte de cada compra a meses. */
  accounts?: ReadonlyMap<string, Account>
}): MonthSummary {
  const { salaryCents, recurring, plans, txs, month, categories, accounts } =
    input
  const monthTxs = txs.filter(
    (t) => t.deleted_at === null && t.date.slice(0, 7) === month,
  )

  const fixedItems: FixedItem[] = []
  for (const p of recurring) {
    if (!p.active || p.deleted_at !== null || p.kind !== 'expense') continue
    const occurrences = occurrencesInMonth(p, month)
    if (occurrences === 0) continue
    const linked = monthTxs.filter((t) => t.recurring_id === p.id).length
    fixedItems.push({
      id: p.id,
      name: p.name,
      cents: p.amount_cents * occurrences,
      occurrences,
      paid: Math.min(linked, occurrences),
    })
  }
  fixedItems.sort(byCentsDesc((i) => i.name))

  const commitmentItems: CommitmentItem[] = []
  for (const p of plans) {
    if (p.lent === true) continue
    const n = commitmentChargeInMonth(p, txs, month, planCutDay(p, accounts))
    if (n === null) continue
    commitmentItems.push({
      id: p.id,
      concept: p.concept,
      cents: p.monthly_cents,
      chargeNumber: n,
      months: p.months,
    })
  }
  commitmentItems.sort(byCentsDesc((i) => i.concept))

  const spentTxs = monthTxs.filter(
    (t) =>
      t.kind === 'expense' &&
      t.recurring_id === null &&
      t.installment_plan_id === null,
  )

  // Salario ya está en el sueldo; Reembolso es dinero de compras prestadas.
  const salaryIds = new Set(
    categories
      .filter((c) => NOT_EXTRA_INCOME.has(normalizeText(c.name)))
      .map((c) => c.id),
  )
  const extraTxs = monthTxs.filter(
    (t) =>
      t.kind === 'income' &&
      (t.category_id === null || !salaryIds.has(t.category_id)),
  )

  const fixedCents = sumCents(fixedItems.map((i) => i.cents))
  const commitmentsCents = sumCents(commitmentItems.map((i) => i.cents))
  const spentOutsideCents = sumCents(spentTxs.map((t) => t.amount_cents))
  const extraIncomeCents = sumCents(extraTxs.map((t) => t.amount_cents))
  const availableCents =
    salaryCents + extraIncomeCents - fixedCents - commitmentsCents
  return {
    extraIncomeCents,
    fixedCents,
    commitmentsCents,
    availableCents,
    spentOutsideCents,
    leftCents: availableCents - spentOutsideCents,
    fixedItems,
    commitmentItems,
    spentByCategory: spendingByCategory(spentTxs, categories, month),
    extraIncomeByCategory: categoryTotals(
      extraTxs,
      categories,
      month,
      'income',
    ),
  }
}

/** Nivel de agua de Inicio: lo que te queda sobre lo disponible del mes. */
export function summaryWaterLevel(
  salaryCents: number | null,
  summary: MonthSummary,
  daysLeft: number,
): WaterLevel {
  if (salaryCents === null || salaryCents <= 0) return { state: 'no-salary' }
  const { availableCents, leftCents } = summary
  // El porcentaje no es dinero: aquí la división flotante es válida.
  const percent =
    availableCents <= 0
      ? 0
      : Math.min(
          100,
          Math.max(0, Math.round((leftCents * 100) / availableCents)),
        )
  return { state: 'ok', remainingCents: leftCents, percent, daysLeft }
}
