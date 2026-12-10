import type { Category, Transaction, Transfer } from '../db/schema'

/** Categorías activas del tipo dado, las más usadas primero (§6.1). */
export function categoriesByUsage(
  categories: Category[],
  txs: Transaction[],
  kind: Category['kind'],
): Category[] {
  const counts = new Map<string, number>()
  for (const t of txs) {
    if (t.category_id !== null) {
      counts.set(t.category_id, (counts.get(t.category_id) ?? 0) + 1)
    }
  }
  return categories
    .filter((c) => !c.archived && c.kind === kind)
    .sort(
      (a, b) =>
        (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) ||
        a.position - b.position ||
        a.name.localeCompare(b.name, 'es'),
    )
}

export function isAccountInUse(
  id: string,
  txs: Transaction[],
  transfers: Transfer[],
): boolean {
  return (
    txs.some((t) => t.account_id === id) ||
    transfers.some((t) => t.from_account_id === id || t.to_account_id === id)
  )
}

export function isCategoryInUse(id: string, txs: Transaction[]): boolean {
  return txs.some((t) => t.category_id === id)
}

/** Siguiente posición libre: máximo + 1, o 0 si no hay filas. */
export function nextPosition(rows: { position: number }[]): number {
  return rows.length === 0 ? 0 : Math.max(...rows.map((r) => r.position)) + 1
}
