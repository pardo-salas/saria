# Crédito prestado — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** marcar compras a meses como crédito prestado para que no cuenten en el resumen del mes, y que los ingresos de la categoría “Reembolso” no cuenten como ingreso extra.

**Architecture:** dos columnas nuevas en `installment_plans` (`lent`, `lent_to`); `monthSummary` las filtra; el formulario y la lista las muestran. Los cargos y la línea de la tarjeta no cambian.

**Tech Stack:** React + Dexie + Supabase, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-24-credito-prestado-design.md`

## Global Constraints
- Textos en español de México. Rama `credito-prestado`.
- Filas locales viejas no traen `lent`: leer siempre como `plan.lent === true` (undefined = no prestada).
- Pruebas desde `C:\` mayúscula (`Set-Location 'C:\Users\brian\OneDrive\Documentos\proyectos\saria'; npx vitest run`).

## Review Focus
- Compra prestada en pausa o terminada: no aparece en el resumen, igual que hoy.
- Fila local sin `lent` (antes de sincronizar): se trata como no prestada.
- Desmarcar “prestado” borra `lent_to` (no se guarda un nombre huérfano).
- “Reembolso” con acento o mayúsculas distintas (“reembolso”, “REEMBOLSO”) también se excluye.
- Archivo del Excel sin `lent`: se importa como no prestada; con `lent` no booleano: error.

---

### Task 1: Datos y dominio

**Files:** `supabase/migrations/0003_installment_lent.sql`, `src/db/schema.ts`, `src/domain/monthSummary.ts`, `src/domain/installments.ts`, `src/domain/seedCategories.ts`, `src/domain/excelFile.ts`, pruebas en `src/domain/monthSummary.test.ts`, `src/domain/installments.test.ts`, `src/domain/excelFile.test.ts`.

**Produces:** `InstallmentPlan.lent: boolean`, `InstallmentPlan.lent_to: string | null`; `monthlyCommitmentSplit(plans, txs, month, accounts?) => { ownCents: number; lentCents: number }`.

- [ ] Migración: `alter table public.installment_plans add column lent boolean not null default false, add column lent_to text;`
- [ ] `schema.ts`: campos en la interfaz y en `COLUMNS.installment_plans`; arreglar fixtures que fallen en typecheck.
- [ ] Pruebas `monthSummary`: plan prestado activo con cargo en el mes → no está en `commitmentItems` y `commitmentsCents` lo excluye; ingreso en categoría “Reembolso” → no suma a `extraIncomeCents` ni a `extraIncomeByCategory`.
- [ ] Implementar: saltar `p.lent === true` en el ciclo de compromisos; excluir ids de categorías con `normalizeText(name) === 'reembolso'`, junto con las de salario.
- [ ] Prueba e implementación de `monthlyCommitmentSplit` en `installments.ts` (misma regla que `monthlyCommitmentCents`, separado por `lent === true`).
- [ ] `seedCategories`: `i('Reembolso', 'pago')` (las de ingreso pasan a 9; ajustar el comentario o las pruebas).
- [ ] `excelFile`: `lent` opcional booleano (default false), `lent_to` opcional string o null (default null); prueba de default y de valor inválido.
- [ ] Correr las pruebas y commit.

### Task 2: Interfaz

**Files:** `src/features/installments/InstallmentSheet.tsx`, `src/screens/ComprasAMeses.tsx`, `src/features/installments/InstallmentDetail.tsx`, `src/features/summary/MonthSummarySheet.tsx`.

- [ ] Formulario: casilla “Crédito prestado” con ayuda “No cuenta como gasto tuyo”; si está marcada, `TextField` “¿A quién?” (opcional, máx. 40). Guarda `lent` y `lent_to` (trim; vacío o desmarcado → null).
- [ ] Lista: en la segunda línea de la fila, “ · Prestado” o “ · Prestado a Nombre”; bajo “Compromiso mensual”, si `lentCents > 0`, texto pequeño “Tuyo $X · Prestado $Y”.
- [ ] Detalle: mostrar “Prestado a Nombre” si aplica.
- [ ] Nota del resumen (`MonthSummarySheet`, junto al texto de Salario): mencionar que las compras prestadas y los ingresos de la categoría Reembolso no cuentan.
- [ ] typecheck, lint, pruebas, build; commit.
