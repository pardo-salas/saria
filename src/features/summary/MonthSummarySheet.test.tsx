import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { MonthSummary } from '@/domain/monthSummary'
import { MonthSummarySheet } from './MonthSummarySheet'

const summary: MonthSummary = {
  extraIncomeCents: 64700,
  extraIncomeByCategory: [
    { categoryId: 'c2', name: 'Transferencia', color: null, cents: 64700 },
  ],
  fixedCents: 180000,
  commitmentsCents: 0,
  availableCents: 884700,
  spentOutsideCents: 3000,
  leftCents: 881700,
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
    expect(screen.getByText('Renta')).not.toBeVisible()

    await user.click(screen.getByRole('button', { name: /Ingresos extra/ }))
    expect(screen.getByText('Transferencia')).toBeVisible()
    expect(screen.getByText('+$647.00')).toBeInTheDocument()

    await user.click(fijos)
    expect(fijos).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('pagado')).toBeInTheDocument()
    expect(screen.getByText('1 de 2')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Compras a meses/ }))
    expect(screen.getByText('Renta')).not.toBeVisible()
    expect(screen.getByText('Nada este mes')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Gastado/ }))
    expect(screen.getByText('Comida')).toBeInTheDocument()
  })

  it('al cerrar y reabrir la hoja, todas las secciones vuelven cerradas', async () => {
    const user = userEvent.setup()
    const props = {
      onClose: () => {},
      salaryCents: 1_000_000,
      summary,
    }
    const { rerender } = render(<MonthSummarySheet open {...props} />)
    await user.click(screen.getByRole('button', { name: /Gastos fijos/ }))
    rerender(<MonthSummarySheet open={false} {...props} />)
    rerender(<MonthSummarySheet open {...props} />)
    expect(
      screen.getByRole('button', { name: /Gastos fijos/ }),
    ).toHaveAttribute('aria-expanded', 'false')
  })

  it('cada botón controla una lista que existe aunque esté cerrada', () => {
    render(
      <MonthSummarySheet
        open
        onClose={() => {}}
        salaryCents={1_000_000}
        summary={summary}
      />,
    )
    const fijos = screen.getByRole('button', { name: /Gastos fijos/ })
    const id = fijos.getAttribute('aria-controls')!
    expect(document.getElementById(id)).not.toBeNull()
    expect(document.getElementById(id)).not.toBeVisible()
  })
})
