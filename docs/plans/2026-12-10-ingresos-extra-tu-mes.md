# Ingresos extra en "Tu mes" — plan

> Ejecución ligera (nativa): una rama, pruebas solo del flujo clave, una revisión final.

**Meta:** sumar a "Tu mes" los ingresos del mes que no son de la categoría Salario.

**Spec:** docs/superpowers/specs/2026-12-10-ingresos-extra-tu-mes-design.md

## Restricciones
- Salario se detecta por nombre de categoría normalizado (minúsculas, sin acentos) igual a `salario`.
- Disponible = sueldo + extra − fijos − compras a meses; Te queda = Disponible − Gastado.
- Textos en español de México.

## Foco de revisión
- Ingreso borrado (`deleted_at`) o de otro mes → no cuenta.
- Ingreso sin categoría o con categoría inexistente → cuenta, como "Sin categoría".
- Categoría "SALARIO"/"Salário" → se excluye igual.
- Sin ingresos extra → la fila muestra $0.00 y "Nada este mes".

---

### Tarea 1: dominio

**Archivos:** `src/domain/charts.ts`, `src/domain/monthSummary.ts`, `src/domain/monthSummary.test.ts`

**Produce:**
- `categoryTotals(txs: Transaction[], categories: Category[], month: string, kind: 'income' | 'expense'): CategorySpending[]` en charts.ts; `spendingByCategory` pasa a llamarla con `'expense'`.
- `MonthSummary` gana `extraIncomeCents: number` y `extraIncomeByCategory: CategorySpending[]`; `availableCents` los incluye.

- [ ] Prueba `ingresos extra: todo menos Salario, suben lo disponible`: sueldo 2,000,000; ingresos vivos del mes: Interés 5,000, sin categoría 1,000, "SALARIO" 900,000; uno borrado 7,000; uno de octubre 3,000; esperar `extraIncomeCents === 6000`, `availableCents === 2_006_000 − fijos − compras`, desglose `[Interés 5000, Sin categoría 1000]`.
- [ ] Verla fallar, implementar, verla pasar.

### Tarea 2: hoja "Tu mes"

**Archivos:** `src/features/summary/MonthSummarySheet.tsx`

- [ ] `ExpandableRow` acepta signo (`plus`) para mostrar `+`; `Section` suma `'extra'`.
- [ ] Fila "Ingresos extra" tras "Sueldo", desglose por categoría (mismo `DetailItem`, sin barra) o `<Empty />`.
- [ ] Nota al pie añade: "Los ingresos de la categoría Salario no se suman aparte; ya cuentan en el sueldo."

### Verificación final
typecheck, lint, test, build; commit; revisión final; fusionar a main.
