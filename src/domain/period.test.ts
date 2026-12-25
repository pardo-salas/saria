import { describe, expect, it } from 'vitest'
import { changeMode, monthGrid, periodFilter, shiftPeriod } from './period'

const today = '2026-12-25'

describe('period', () => {
  it('las flechas cruzan el cambio de año', () => {
    expect(shiftPeriod({ mode: 'day', date: '2026-12-31' }, 1)).toEqual({
      mode: 'day',
      date: '2027-01-01',
    })
    expect(shiftPeriod({ mode: 'month', month: '2026-01' }, -1)).toEqual({
      mode: 'month',
      month: '2025-12',
    })
    expect(shiftPeriod({ mode: 'year', year: '2026' }, -1)).toEqual({
      mode: 'year',
      year: '2025',
    })
  })

  it('el año cubre del 1 de enero al 31 de diciembre', () => {
    expect(periodFilter({ mode: 'year', year: '2026' })).toEqual({
      month: null,
      range: { from: '2026-01-01', to: '2026-12-31' },
    })
  })

  it('al cambiar de unidad va a hoy si se veía; si no, al primer día', () => {
    expect(
      changeMode({ mode: 'month', month: '2026-12' }, 'day', today),
    ).toEqual({ mode: 'day', date: today })
    expect(
      changeMode({ mode: 'month', month: '2026-03' }, 'day', today),
    ).toEqual({ mode: 'day', date: '2026-03-01' })
  })

  it('la rejilla empieza en lunes', () => {
    // 1 dic 2026 es martes; 1 feb 2026 es domingo.
    expect(monthGrid('2026-12').slice(0, 2)).toEqual([null, '2026-12-01'])
    expect(monthGrid('2026-12')).toHaveLength(32)
    expect(monthGrid('2026-02').indexOf('2026-02-01')).toBe(6)
    expect(monthGrid('2028-02').at(-1)).toBe('2028-02-29')
  })
})
