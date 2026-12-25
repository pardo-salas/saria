# Cargos de una compra a meses Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hoja "Cargos" desde el detalle de una compra a meses para ver cada cargo y agregar/quitar movimientos.

**Architecture:** Función pura `planCharges` en `src/domain/installments.ts` que asigna movimientos a cargos; hoja `InstallmentCharges.tsx` que la usa, escribe con `repo.put` (revive) / `repo.softDelete` y abre `TransactionSheet` para editar.

**Tech Stack:** React + TS, Dexie, Vitest + Testing Library.

**Spec:** docs/superpowers/specs/2026-12-24-cargos-de-meses-design.md

## Global Constraints

- Textos en español de México; montos en centavos enteros.
- Toda escritura pasa por `repo` (outbox de sincronización).
- Ejecución ligera: pruebas solo de los flujos clave.

## Review Focus

- Un movimiento ligado borrado (deleted_at) no cuenta como registrado.
- Dos movimientos ligados en el mismo mes: uno al cargo, el otro "de más".
- Cargo con id determinista en otro mes → registrado con aviso "otro mes".
- Agregar un cargo cuyo id ya existe borrado lo revive (no queda oculto).
- Compra sin cuenta: Agregar se deshabilita (no hay cuenta donde cargarlo).

---

### Task 1: `planCharges` (dominio)

**Files:** Modify `src/domain/installments.ts`; Test `src/domain/installments.test.ts`

**Interfaces — Produces:**
```ts
export type ChargeStatus = 'before' | 'recorded' | 'missing' | 'upcoming'
export interface PlanCharge { n: number; expectedDate: string; status: ChargeStatus; tx: Transaction | null; otherMonth: boolean }
export function planCharges(plan, txs: Transaction[], today: string, cutDay: number | null, chargeIds: ReadonlyMap<number, string>): { charges: PlanCharge[]; extra: Transaction[] }
```
Asignación: vivos ligados al plan; 1) por id determinista (chargeIds) a n > paid_months; 2) restantes, en orden de fecha, al primer cargo libre n > paid_months con mismo mes esperado; 3) sobrantes → `extra`. n ≤ paid_months → 'before'.

- [ ] Pruebas: hueco de este mes con un ligado en otro mes que no es determinista → ese ligado sale como extra y el mes como 'missing'; id determinista en otro mes → 'recorded' + otherMonth; ligado borrado ignorado; futuro → 'upcoming'.
- [ ] Implementar y correr `npx vitest run src/domain/installments.test.ts`.

### Task 2: Hoja de cargos + botón en el detalle

**Files:** Create `src/features/installments/InstallmentCharges.tsx` + `.test.tsx`; Modify `InstallmentDetail.tsx`.

- Calcula `chargeIds` con `chargeTransactionId` en un efecto.
- Agregar: `repo.put('transactions', {id, kind:'expense', amount_cents: plan.monthly_cents, date: expectedDate, account_id, category_id, note:null, recurring_id:null, installment_plan_id: plan.id, legacy_id:null}, {revive:true})`; deshabilitado sin cuenta.
- Quitar: `ConfirmStep` → `repo.softDelete`.
- Tocar registrado/extra abre `TransactionSheet` con `transaction`.
- [ ] Prueba: plan con un cargo faltante muestra "Falta" y al pulsar Agregar aparece el movimiento en Dexie.
- [ ] typecheck, lint, vitest, build; commit.
