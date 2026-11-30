# Desglose en "Tu mes": plan de implementación

> **Para agentes:** usar superpowers:executing-plans (ejecución ligera, ver memoria de Saria). Pasos con casillas `- [ ]`.

**Meta:** que en la hoja "Tu mes", Gastos fijos, Compras a meses y Gastado se desplieguen para mostrar su detalle.

**Arquitectura:** `monthSummary` devuelve además las tres listas de detalle, calculadas con los mismos filtros que los totales. `MonthSummarySheet` las muestra en filas desplegables, con una sola abierta a la vez. Para Gastado se reutiliza `spendingByCategory` de `src/domain/charts.ts`, pasándole los movimientos ya filtrados.

**Stack:** React + TS + Vite, Tailwind (tokens de Laguna), Vitest.

**Spec:** `docs/superpowers/specs/2026-11-29-desglose-tu-mes-design.md`

## Restricciones globales

- Textos en español de México: "pagado", "pendiente", "1 de 2", "mes n de N", "Sin categoría", "Nada este mes".
- Los montos son centavos enteros y se muestran con `formatCents`.
- El detalle de cada sección suma exactamente su total.

## Foco de revisión

- Pago fijo que cae dos veces en el mes (quincenal) con un solo movimiento ligado: debe decir "1 de 2".
- Movimiento borrado (`deleted_at`) ligado a un pago fijo: no cuenta como pagado.
- Gasto con una categoría borrada o inexistente: va a "Sin categoría" (lo resuelve `spendingByCategory`).
- Plan en pausa sin movimiento en el mes: no aparece, igual que en el total.
- Mes sin datos en una sección: "Nada este mes", sin barra vacía rota.

---

### Tarea 1: Detalle en `monthSummary`

**Archivos:**
- Modificar: `src/domain/monthSummary.ts`
- Modificar: `src/domain/installments.ts` (sacar el cálculo por plan de `monthlyCommitmentCents`)
- Prueba: `src/domain/monthSummary.test.ts`

**Interfaces que produce:**
```ts
export interface FixedItem { id: string; name: string; cents: number; occurrences: number; paid: number }
export interface CommitmentItem { id: string; concept: string; cents: number; chargeNumber: number; months: number }
// MonthSummary gana:
fixedItems: FixedItem[]           // de mayor a menor por cents
commitmentItems: CommitmentItem[] // de mayor a menor por cents
spentByCategory: CategorySpending[] // de '@/domain/charts'
// monthSummary input gana: categories: Category[]
// installments.ts: export function commitmentChargeInMonth(plan, txs, month): number | null
//   número de cargo (1..months) que compromete el mes, o null; monthlyCommitmentCents lo usa.
```

- [ ] **Paso 1: Pruebas que fallan** en `monthSummary.test.ts` (las llamadas existentes ganan `categories: []`):
  - `fixedItems`: un pago mensual de 100000 con un movimiento ligado este mes da `{cents: 100000, occurrences: 1, paid: 1}`. Sin movimiento da `paid: 0`.
  - Un quincenal (`frequency: 'semimonthly'`, días 1 y 15) con un solo movimiento ligado da `occurrences: 2, paid: 1, cents: 2 × amount`. Un movimiento ligado pero borrado no cuenta.
  - `commitmentItems`: el `plan` del fixture en 2026-11 da `chargeNumber` del cargo de noviembre y `months: 10`, con `cents: 200000`.
  - `spentByCategory`: dos gastos fuera de pagos fijos en la categoría c1 y uno sin categoría salen agrupados y de mayor a menor. Un gasto con `recurring_id` no entra.
  - Invariantes: la suma de `fixedItems.cents` es igual a `fixedCents`, la de `commitmentItems.cents` a `commitmentsCents` y la de `spentByCategory.cents` a `spentOutsideCents`.
- [ ] **Paso 2:** `npx vitest run src/domain/monthSummary.test.ts`, que debe FALLAR.
- [ ] **Paso 3: Implementar.** Construir `fixedItems` primero y calcular `fixedCents` como su suma. `paid` = movimientos vivos del mes con ese `recurring_id`, con tope en `occurrences`. Los pagos con 0 veces en el mes no salen. Mover a `commitmentChargeInMonth` el bucle actual de `monthlyCommitmentCents`, que devuelve `n` en lugar de sumar. Para Gastado, filtrar los movimientos una sola vez, usar ese arreglo para el total y pasarlo a `spendingByCategory(filtrados, categories, month)`.
- [ ] **Paso 4:** `npx vitest run src/domain`, que debe PASAR (incluye `installments.test.ts`).
- [ ] **Paso 5:** commit `feat(resumen): detalle de fijos, mensualidades y gasto por categoría`.

### Tarea 2: Filas desplegables en la hoja

**Archivos:**
- Modificar: `src/features/summary/MonthSummarySheet.tsx`
- Modificar: `src/screens/Inicio.tsx` (pasar `categories: finance.categories` a `monthSummary`)

**Interfaces que consume:** `MonthSummary` de la Tarea 1.

- [ ] **Paso 1:** estado `open: 'fixed' | 'commitments' | 'spent' | null`. Las tres filas son `<button>` con `aria-expanded` y un ▾ que gira al abrir. Tocar la fila abierta la cierra.
- [ ] **Paso 2:** detalle con sangría y texto pequeño, debajo de su fila:
  - Fijos: nombre, monto y estado. Si `occurrences > 1` y `0 < paid < occurrences`, sale "`paid` de `occurrences`". Si no, "pagado" (cuando `paid === occurrences`) o "pendiente".
  - Compras: concepto, monto y "mes `chargeNumber` de `months`".
  - Gastado: nombre, monto y una barra con `width = cents / max × 100%` en `color ?? 'var(--texto-suave)'`.
  - Si la lista está vacía, "Nada este mes".
- [ ] **Paso 3: Verificación final:** `npm run typecheck`, `npm run lint`, `npm test` y `npm run build` en verde. Después revisar la hoja en la app (skill run) con datos reales o de prueba.
- [ ] **Paso 4:** commit `feat(resumen): desglose desplegable en Tu mes`.
