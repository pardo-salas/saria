import type { Account, Category } from '@/db/schema'
import type { IconName } from '@/domain/catalog'
import type { FeedFilters } from '@/domain/search'
import { AppIcon } from '@/ui/AppIcon'
import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { Sheet } from '@/ui/Sheet'

function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item]
}

function Group({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="mt-5 first:mt-0">
      <p className="text-etiqueta text-texto-suave">{label}</p>
      <div className="mt-1.5 flex flex-wrap gap-2">{children}</div>
    </div>
  )
}

export interface FiltersSheetProps {
  open: boolean
  onClose(): void
  filters: FeedFilters
  onChange(filters: FeedFilters): void
  onClear(): void
  accounts: Account[]
  categories: Category[]
}

export function FiltersSheet({
  open,
  onClose,
  filters,
  onChange,
  onClear,
  accounts,
  categories,
}: FiltersSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title="Filtros">
      <Group label="Cuentas">
        {accounts.map((a) => (
          <Chip
            key={a.id}
            label={a.name}
            icon={
              <AppIcon
                name={a.icon as IconName | null}
                color={a.color}
                size="sm"
              />
            }
            selected={filters.accountIds.includes(a.id)}
            onClick={() =>
              onChange({
                ...filters,
                accountIds: toggle(filters.accountIds, a.id),
              })
            }
          />
        ))}
      </Group>
      <Group label="Categorías">
        {categories.map((c) => (
          <Chip
            key={c.id}
            label={c.name}
            icon={
              <AppIcon
                name={c.icon as IconName | null}
                color={c.color}
                size="sm"
              />
            }
            selected={filters.categoryIds.includes(c.id)}
            onClick={() =>
              onChange({
                ...filters,
                categoryIds: toggle(filters.categoryIds, c.id),
              })
            }
          />
        ))}
      </Group>
      <div className="mt-6 flex gap-2">
        <Button variant="secundaria" className="flex-1" onClick={onClear}>
          Limpiar
        </Button>
        <Button variant="primaria" className="flex-1" onClick={onClose}>
          Listo
        </Button>
      </div>
    </Sheet>
  )
}
