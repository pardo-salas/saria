import { afterEach, describe, expect, it } from 'vitest'
import { colorAt } from '../domain/catalog'
import { SEED_CATEGORIES } from '../domain/seedCategories'
import { createDb, type SariaDB } from './dexie'
import { createRepo } from './repo'
import { ensureCategoriesSeeded, ensureReembolsoCategory } from './seed'

const opened: SariaDB[] = []

async function open(): Promise<SariaDB> {
  const db = createDb('test-' + crypto.randomUUID())
  opened.push(db)
  await db.open()
  return db
}

afterEach(async () => {
  while (opened.length) await opened.pop()!.delete()
})

const USER = 'user-1'

describe('ensureCategoriesSeeded', () => {
  it('crea 29 categorías y 29 entradas en outbox', async () => {
    const db = await open()
    const repo = createRepo(db, () => USER)
    expect(await ensureCategoriesSeeded(db, repo, USER)).toBe(true)
    expect(await db.categories.count()).toBe(29)
    expect(await db.outbox.count()).toBe(29)
  })

  it('guarda posición, color y límite esperados', async () => {
    const db = await open()
    await ensureCategoriesSeeded(
      db,
      createRepo(db, () => USER),
      USER,
    )
    const rows = await db.categories.toArray()
    const byName = (kind: string, name: string) =>
      rows.find((r) => r.kind === kind && r.name === name)!
    expect(byName('income', 'Interés').position).toBe(0)
    expect(byName('expense', 'Transporte').position).toBe(0)
    expect(byName('income', 'Utilidades').position).toBe(7)
    const globalIndex = SEED_CATEGORIES.findIndex(
      (c) => c.kind === 'income' && c.name === 'Interés',
    )
    expect(byName('income', 'Interés').color).toBe(colorAt(globalIndex))
    expect(byName('expense', 'Seguro').monthly_limit_cents).toBe(28800)
  })

  it('dos llamadas concurrentes siembran una sola vez', async () => {
    const db = await open()
    const repo = createRepo(db, () => USER)
    const results = await Promise.all([
      ensureCategoriesSeeded(db, repo, USER),
      ensureCategoriesSeeded(db, repo, USER),
    ])
    expect(results.filter(Boolean)).toHaveLength(1)
    expect(await db.categories.count()).toBe(29)
    expect(await db.outbox.count()).toBe(29)
  })

  it('la segunda llamada devuelve false sin escribir', async () => {
    const db = await open()
    const repo = createRepo(db, () => USER)
    await ensureCategoriesSeeded(db, repo, USER)
    expect(await ensureCategoriesSeeded(db, repo, USER)).toBe(false)
    expect(await db.categories.count()).toBe(29)
    expect(await db.outbox.count()).toBe(29)
  })

  it('con una categoría borrada previa devuelve false', async () => {
    const db = await open()
    const repo = createRepo(db, () => USER)
    const row = await repo.put('categories', {
      name: 'X',
      kind: 'expense',
      icon: 'otros',
      color: '#000000',
      monthly_limit_cents: null,
      archived: false,
      position: 0,
    })
    await repo.softDelete('categories', row.id)
    expect(await ensureCategoriesSeeded(db, repo, USER)).toBe(false)
    expect(await db.categories.count()).toBe(1)
  })

  it('dos bases distintas producen los mismos id', async () => {
    const a = await open()
    const b = await open()
    await ensureCategoriesSeeded(
      a,
      createRepo(a, () => USER),
      USER,
    )
    await ensureCategoriesSeeded(
      b,
      createRepo(b, () => USER),
      USER,
    )
    const ids = async (d: SariaDB) =>
      (await d.categories.toArray()).map((c) => c.id).sort()
    expect(await ids(a)).toEqual(await ids(b))
  })
})

describe('ensureReembolsoCategory', () => {
  it('la agrega una sola vez a una cuenta que ya tiene categorías', async () => {
    const db = await open()
    const repo = createRepo(db, () => USER)
    await repo.put('categories', {
      name: 'Salario',
      kind: 'income',
      icon: 'nomina',
      color: colorAt(0),
      monthly_limit_cents: null,
      archived: false,
      position: 4,
    })
    expect(await ensureReembolsoCategory(db, repo, USER)).toBe(true)
    const r = (await db.categories.toArray()).find(
      (c) => c.name === 'Reembolso',
    )
    expect(r).toMatchObject({ kind: 'income', icon: 'pago', position: 5 })
    expect(await ensureReembolsoCategory(db, repo, USER)).toBe(false)
  })

  it('no la recrea si ya existe (aunque esté borrada) ni en una cuenta vacía', async () => {
    const db = await open()
    const repo = createRepo(db, () => USER)
    expect(await ensureReembolsoCategory(db, repo, USER)).toBe(false)
    const { id } = await repo.put('categories', {
      name: 'reembolso',
      kind: 'income',
      icon: null,
      color: null,
      monthly_limit_cents: null,
      archived: false,
      position: 0,
    })
    await repo.softDelete('categories', id)
    expect(await ensureReembolsoCategory(db, repo, USER)).toBe(false)
    expect(await db.categories.count()).toBe(1)
  })
})
