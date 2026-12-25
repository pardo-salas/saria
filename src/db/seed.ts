import { colorAt } from '../domain/catalog'
import { normalizeText } from '../domain/search'
import { SEED_CATEGORIES, seedCategoryId } from '../domain/seedCategories'
import type { SariaDB } from './dexie'
import type { Repo } from './repo'

/**
 * Crea las categorías iniciales si el usuario no tiene ninguna (viva o
 * borrada). Devuelve `true` si sembró. Los IDs son deterministas, así que
 * una siembra concurrente en otro dispositivo solo repite el mismo upsert.
 */
export async function ensureCategoriesSeeded(
  db: SariaDB,
  repo: Repo,
  userId: string,
): Promise<boolean> {
  // Los IDs se calculan antes: crypto.subtle no debe correr dentro de la transacción.
  const ids = await Promise.all(
    SEED_CATEGORIES.map((c) => seedCategoryId(userId, c.kind, c.name)),
  )
  const positions: Record<string, number> = { income: 0, expense: 0 }
  const rows = SEED_CATEGORIES.map((c, index) => ({
    id: ids[index]!,
    name: c.name,
    kind: c.kind,
    icon: c.icon,
    color: colorAt(index),
    monthly_limit_cents: c.monthly_limit_cents,
    archived: false,
    position: positions[c.kind]!++,
  }))

  // La verificación va dentro de la transacción para que dos llamadas
  // concurrentes no siembren dos veces.
  return db.transaction('rw', db.categories, db.outbox, async () => {
    const existing = await db.categories
      .filter((c) => c.user_id === userId)
      .count()
    if (existing > 0) return false
    for (const row of rows) await repo.put('categories', row)
    return true
  })
}

/**
 * Agrega la categoría de ingreso Reembolso (no cuenta como ingreso extra) a
 * una cuenta sembrada antes de que existiera. Si ya hay una con ese nombre,
 * viva o borrada, no hace nada: borrarla es definitivo. Devuelve `true` si la creó.
 */
export async function ensureReembolsoCategory(
  db: SariaDB,
  repo: Repo,
  userId: string,
): Promise<boolean> {
  const id = await seedCategoryId(userId, 'income', 'Reembolso')
  const seedIndex = SEED_CATEGORIES.findIndex((c) => c.name === 'Reembolso')
  return db.transaction('rw', db.categories, db.outbox, async () => {
    const mine = await db.categories
      .filter((c) => c.user_id === userId)
      .toArray()
    if (mine.length === 0) return false
    if (
      mine.some(
        (c) =>
          c.id === id ||
          (c.kind === 'income' && normalizeText(c.name) === 'reembolso'),
      )
    )
      return false
    const income = mine.filter((c) => c.kind === 'income')
    await repo.put('categories', {
      id,
      name: 'Reembolso',
      kind: 'income',
      icon: 'pago',
      color: colorAt(seedIndex),
      monthly_limit_cents: null,
      archived: false,
      position: Math.max(-1, ...income.map((c) => c.position)) + 1,
    })
    return true
  })
}
