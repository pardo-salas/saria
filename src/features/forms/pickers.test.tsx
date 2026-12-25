import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { addDays, localDate } from '../../domain/dates'
import { DateField } from './pickers'

function Harness({ initial }: { initial: string }) {
  const [date, setDate] = useState(initial)
  return (
    <>
      <DateField quick value={date} onChange={setDate} />
      <output>{date}</output>
    </>
  )
}

describe('DateField con accesos rápidos', () => {
  const today = localDate(new Date())

  it('elige hoy, ayer y antier con fichas', async () => {
    const user = userEvent.setup()
    render(<Harness initial={today} />)
    expect(screen.getByRole('radio', { name: 'Hoy' })).toBeChecked()
    expect(document.querySelector('input[type="date"]')).toBeNull()

    await user.click(screen.getByRole('radio', { name: 'Ayer' }))
    expect(screen.getByRole('status')).toHaveTextContent(addDays(today, -1))

    await user.click(screen.getByRole('radio', { name: 'Antier' }))
    expect(screen.getByRole('status')).toHaveTextContent(addDays(today, -2))
  })

  it('"Otra fecha" muestra el selector de fecha', async () => {
    const user = userEvent.setup()
    HTMLInputElement.prototype.showPicker = vi.fn()
    render(<Harness initial={today} />)
    await user.click(screen.getByRole('radio', { name: 'Otra fecha' }))
    expect(screen.getByRole('radio', { name: 'Otra fecha' })).toBeChecked()
    const input = screen.getByDisplayValue(today)
    expect(input).toHaveAttribute('type', 'date')
    expect(input).toHaveFocus()
  })

  it('una fecha lejana marca "Otra fecha"', () => {
    render(<Harness initial="2020-01-15" />)
    expect(screen.getByRole('radio', { name: 'Otra fecha' })).toBeChecked()
    expect(screen.getByDisplayValue('2020-01-15')).toHaveAttribute(
      'type',
      'date',
    )
  })
})
