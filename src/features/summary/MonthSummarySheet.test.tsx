import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { MonthSummary } from '@/domain/monthSummary'
import { MonthSummarySheet } from './MonthSummarySheet'

const summary: MonthSummary = {
  fixedCents: 180000,
  commitmentsCents: 0,
  availableCents: 820000,
  spentOutsideCents: 3000,
  leftCents: 817000,
  fixedItems: [
    { id: 'a', name: 'Renta', cents: 100000, occurrences: 1, paid: 1 },
    { id: 'b', name: 'Ahorro', cents: 80000, occurrences: 2, paid: 1 },
  ],
  commitmentItems: [],
  spentByCategory: [
    { categoryId: 'c1', name: 'Comida', color: '#f00', cents: 3000 },
  ],
}

describe('MonthSummarySheet', () => {
  it('despliega una sección a la vez con su detalle', async () => {
    const user = userEvent.setup()
    render(
      <MonthSummarySheet
        open
        onClose={() => {}}
        salaryCents={1_000_000}
        summary={summary}
      />,
    )
    const fijos = screen.getByRole('button', { name: /Gastos fijos/ })
    expect(screen.queryByText('Renta')).not.toBeInTheDocument()

    await user.click(fijos)
    expect(fijos).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('pagado')).toBeInTheDocument()
    expect(screen.getByText('1 de 2')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Compras a meses/ }))
    expect(screen.queryByText('Renta')).not.toBeInTheDocument()
    expect(screen.getByText('Nada este mes')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Gastado/ }))
    expect(screen.getByText('Comida')).toBeInTheDocument()
  })
})
