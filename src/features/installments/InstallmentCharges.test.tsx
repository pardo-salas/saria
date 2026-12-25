import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/db/dexie'
import type { InstallmentPlan } from '@/db/schema'
import { chargeTransactionId } from '@/domain/installments'
import { acct, Providers, tx } from '@/features/forms/testUtils'
import { InstallmentCharges } from './InstallmentCharges'

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
})

const litera: InstallmentPlan = {
  id: 'p1',
  user_id: 'u1',
  created_at: '2025-01-01T00:00:00.000Z',
  updated_at: '2025-01-01T00:00:00.000Z',
  deleted_at: null,
  concept: 'Litera',
  account_id: 'a1',
  purchase_date: '2025-01-10',
  total_cents: 99999,
  months: 3,
  monthly_cents: 33333,
  paid_months: 1,
  active: true,
  category_id: null,
  lent: false,
  lent_to: null,
}

describe('InstallmentCharges', () => {
  it('agrega un cargo que falta, aunque se haya borrado antes', async () => {
    const id2 = await chargeTransactionId('p1', 2)
    await db.accounts.put(acct({ id: 'a1', user_id: 'u1' }))
    await db.installment_plans.put(litera)
    await db.transactions.put(
      tx({
        id: id2,
        installment_plan_id: 'p1',
        date: '2025-03-10',
        deleted_at: '2025-03-11T00:00:00.000Z',
      }),
    )
    render(
      <Providers>
        <InstallmentCharges open onClose={() => {}} plan={litera} />
      </Providers>,
    )
    expect(await screen.findByText('Antes de Saria')).toBeInTheDocument()
    expect(screen.getAllByText('Falta')).toHaveLength(2)

    await userEvent.click(
      screen.getAllByRole('button', { name: 'Agregar' })[0]!,
    )
    await waitFor(async () => {
      const row = await db.transactions.get(id2)
      expect(row).toMatchObject({
        deleted_at: null,
        amount_cents: 33333,
        date: '2025-03-10',
        installment_plan_id: 'p1',
      })
    })
    expect(await screen.findAllByText('Falta')).toHaveLength(1)
  })
})
