import type {
  InstallmentPlan,
  RecurringPayment,
  Transaction,
} from '../db/schema'
import { monthSummary } from './monthSummary'

const rec = (over: Partial<RecurringPayment>): RecurringPayment => ({
  id: 'r',
  user_id: 'u',
  created_at: '',
  updated_at: '',
  deleted_at: null,
  name: 'x',
  kind: 'expense',
  amount_cents: 100000,
  account_id: 'a1',
  category_id: null,
  frequency: 'monthly',
  day_of_month: 10,
  second_day_of_month: null,
  interval_days: null,
  start_date: '2026-01-10',
  end_date: null,
  next_due_date: '2026-11-10',
  auto_create: false,
  active: true,
  ...over,
})

const tx = (over: Partial<Transaction>): Transaction => ({
  id: 't',
  user_id: 'u',
  created_at: '',
  updated_at: '',
  deleted_at: null,
  kind: 'expense',
  amount_cents: 1000,
  date: '2026-11-03',
  account_id: 'a1',
  category_id: null,
  note: null,
  recurring_id: null,
  installment_plan_id: null,
  legacy_id: null,
  ...over,
})

const plan: InstallmentPlan = {
  id: 'p1',
  user_id: 'u',
  created_at: '',
  updated_at: '',
  deleted_at: null,
  concept: 'x',
  account_id: 'a1',
  purchase_date: '2026-09-11',
  total_cents: 1000000,
  months: 10,
  monthly_cents: 200000,
  paid_months: 0,
  active: true,
  category_id: null,
  lent: false,
  lent_to: null,
}

describe('monthSummary', () => {
  it('quincenal cuenta 2 veces; inactivos e ingresos no cuentan', () => {
    const r = monthSummary({
      salaryCents: 2_000_000,
      recurring: [
        rec({ id: 'a', frequency: 'monthly', amount_cents: 100000 }),
        rec({
          id: 'b',
          frequency: 'semimonthly',
          day_of_month: 15,
          second_day_of_month: 30,
          amount_cents: 50000,
        }),
        rec({ id: 'c', active: false, amount_cents: 999 }),
        rec({ id: 'd', kind: 'income', amount_cents: 999 }),
        rec({ id: 'e', deleted_at: 'x', amount_cents: 999 }),
      ],
      plans: [plan],
      txs: [],
      month: '2026-11',
      categories: [],
    })
    expect(r.fixedCents).toBe(200000)
    expect(r.commitmentsCents).toBe(200000)
    expect(r.availableCents).toBe(1_600_000)
    expect(r.spentOutsideCents).toBe(0)
    expect(r.leftCents).toBe(1_600_000)
  })

  it('un pago semanal cuenta todas sus ocurrencias del mes', () => {
    const r = monthSummary({
      salaryCents: 1_000_000,
      recurring: [
        rec({
          frequency: 'weekly',
          start_date: '2026-11-02',
          next_due_date: '2026-11-02',
          amount_cents: 1000,
        }),
      ],
      plans: [],
      txs: [],
      month: '2026-11',
      categories: [],
    })
    // 2, 9, 16, 23 y 30 de noviembre.
    expect(r.fixedCents).toBe(5000)
  })

  it('gastado: solo gastos del mes sin recurring_id ni installment_plan_id', () => {
    const r = monthSummary({
      salaryCents: 1_000_000,
      recurring: [],
      plans: [],
      txs: [
        tx({ id: '1', amount_cents: 1000 }),
        tx({ id: '2', amount_cents: 2000, recurring_id: 'r' }),
        tx({ id: '3', amount_cents: 4000, installment_plan_id: 'p1' }),
        tx({ id: '4', amount_cents: 8000, date: '2026-10-30' }),
        tx({ id: '5', amount_cents: 16000, kind: 'income' }),
        tx({ id: '6', amount_cents: 32000, deleted_at: 'x' }),
      ],
      month: '2026-11',
      categories: [],
    })
    expect(r.spentOutsideCents).toBe(1000)
    // El ingreso sin categoría es ingreso extra: suma.
    expect(r.leftCents).toBe(1_000_000 + 16000 - 1000)
  })

  it('detalle de fijos: veces en el mes y cuántas pagadas', () => {
    const r = monthSummary({
      salaryCents: 1_000_000,
      recurring: [
        rec({ id: 'm', name: 'Renta', amount_cents: 100000 }),
        rec({ id: 'n', name: 'Luz', amount_cents: 30000 }),
        rec({
          id: 'q',
          name: 'Ahorro',
          frequency: 'semimonthly',
          day_of_month: 1,
          second_day_of_month: 15,
          amount_cents: 40000,
        }),
      ],
      plans: [],
      txs: [
        tx({ id: '1', recurring_id: 'm', amount_cents: 100000 }),
        tx({ id: '2', recurring_id: 'q', amount_cents: 40000 }),
        tx({ id: '3', recurring_id: 'n', deleted_at: 'x' }),
        tx({ id: '4', recurring_id: 'n', date: '2026-10-10' }),
      ],
      month: '2026-11',
      categories: [],
    })
    expect(r.fixedItems).toEqual([
      { id: 'm', name: 'Renta', cents: 100000, occurrences: 1, paid: 1 },
      { id: 'q', name: 'Ahorro', cents: 80000, occurrences: 2, paid: 1 },
      { id: 'n', name: 'Luz', cents: 30000, occurrences: 1, paid: 0 },
    ])
    expect(r.fixedCents).toBe(210000)
  })

  it('detalle de compras a meses: número de cargo del mes', () => {
    const r = monthSummary({
      salaryCents: 1_000_000,
      recurring: [],
      plans: [plan, { ...plan, id: 'p2', active: false, concept: 'pausa' }],
      txs: [],
      month: '2026-11',
      categories: [],
    })
    expect(r.commitmentItems).toEqual([
      { id: 'p1', concept: 'x', cents: 200000, chargeNumber: 2, months: 10 },
    ])
  })

  it('gastado por categoría con los mismos filtros que el total', () => {
    const cat = {
      id: 'c1',
      user_id: 'u',
      created_at: '',
      updated_at: '',
      deleted_at: null,
      name: 'Comida',
      kind: 'expense' as const,
      icon: null,
      color: '#f00',
      monthly_limit_cents: null,
      archived: false,
      position: 0,
    }
    const r = monthSummary({
      salaryCents: 1_000_000,
      recurring: [],
      plans: [],
      txs: [
        tx({ id: '1', category_id: 'c1', amount_cents: 1000 }),
        tx({ id: '2', category_id: 'c1', amount_cents: 2000 }),
        tx({ id: '3', amount_cents: 500 }),
        tx({ id: '4', category_id: 'c1', recurring_id: 'r', amount_cents: 9 }),
        tx({ id: '5', category_id: 'c1', deleted_at: 'x', amount_cents: 9 }),
      ],
      month: '2026-11',
      categories: [cat],
    })
    expect(r.spentByCategory).toEqual([
      { categoryId: 'c1', name: 'Comida', color: '#f00', cents: 3000 },
      { categoryId: null, name: 'Sin categoría', color: null, cents: 500 },
    ])
    const sum = (xs: { cents: number }[]) => xs.reduce((a, b) => a + b.cents, 0)
    expect(sum(r.spentByCategory)).toBe(r.spentOutsideCents)
    expect(sum(r.fixedItems)).toBe(r.fixedCents)
    expect(sum(r.commitmentItems)).toBe(r.commitmentsCents)
  })

  it('montos iguales se ordenan por nombre', () => {
    const r = monthSummary({
      salaryCents: 1_000_000,
      recurring: [
        rec({ id: 'z', name: 'Zumba', amount_cents: 500 }),
        rec({ id: 'a', name: 'Agua', amount_cents: 500 }),
      ],
      plans: [
        { ...plan, id: 'p2', concept: 'Tele' },
        { ...plan, id: 'p3', concept: 'Bici' },
      ],
      txs: [],
      month: '2026-11',
      categories: [],
    })
    expect(r.fixedItems.map((i) => i.name)).toEqual(['Agua', 'Zumba'])
    expect(r.commitmentItems.map((i) => i.concept)).toEqual(['Bici', 'Tele'])
  })

  it('ingresos extra: todo menos Salario, suben lo disponible', () => {
    const base = {
      user_id: 'u',
      created_at: '',
      updated_at: '',
      deleted_at: null,
      kind: 'income' as const,
      icon: null,
      monthly_limit_cents: null,
      archived: false,
      position: 0,
    }
    const interes = { ...base, id: 'ci', name: 'Interés', color: '#0f0' }
    const salario = { ...base, id: 'cs', name: 'SALÁRIO', color: null }
    const reembolso = { ...base, id: 'cr', name: 'REEMBOLSO', color: null }
    const inc = (over: Partial<Transaction>) => tx({ kind: 'income', ...over })
    const r = monthSummary({
      salaryCents: 2_000_000,
      recurring: [rec({ id: 'a', amount_cents: 100000 })],
      plans: [],
      txs: [
        inc({ id: '1', category_id: 'ci', amount_cents: 5000 }),
        inc({ id: '2', amount_cents: 1000 }),
        inc({ id: '3', category_id: 'cs', amount_cents: 900000 }),
        inc({
          id: '4',
          category_id: 'ci',
          deleted_at: 'x',
          amount_cents: 7000,
        }),
        inc({
          id: '5',
          category_id: 'ci',
          date: '2026-10-30',
          amount_cents: 3000,
        }),
        tx({ id: '6', amount_cents: 2000 }),
        inc({ id: '7', category_id: 'cr', amount_cents: 40000 }),
      ],
      month: '2026-11',
      categories: [interes, salario, reembolso],
    })
    expect(r.extraIncomeCents).toBe(6000)
    expect(r.extraIncomeByCategory).toEqual([
      { categoryId: 'ci', name: 'Interés', color: '#0f0', cents: 5000 },
      { categoryId: null, name: 'Sin categoría', color: null, cents: 1000 },
    ])
    expect(r.availableCents).toBe(2_000_000 + 6000 - 100000)
    expect(r.leftCents).toBe(2_000_000 + 6000 - 100000 - 2000)
  })

  it('las compras prestadas no cuentan en el resumen', () => {
    const prestada = {
      ...plan,
      id: 'p2',
      concept: 'Tele de Ana',
      lent: true,
      lent_to: 'Ana',
    }
    // Una fila local de antes de la migración no trae `lent`.
    const vieja = { ...plan, id: 'p3', concept: 'Vieja' } as Partial<
      typeof plan
    >
    delete vieja.lent
    const r = monthSummary({
      salaryCents: 2_000_000,
      recurring: [],
      plans: [plan, prestada, vieja as typeof plan],
      txs: [
        tx({
          id: '1',
          installment_plan_id: 'p2',
          amount_cents: 200000,
          date: '2026-11-11',
        }),
      ],
      month: '2026-11',
      categories: [],
    })
    expect(r.commitmentItems.map((i) => i.id).sort()).toEqual(['p1', 'p3'])
    expect(r.commitmentsCents).toBe(400000)
    expect(r.spentOutsideCents).toBe(0)
    expect(r.leftCents).toBe(1_600_000)
  })
})
