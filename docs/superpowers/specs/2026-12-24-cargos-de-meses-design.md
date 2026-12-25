# Cargos de una compra a meses — diseño corto

**Intención.** Brian quiere ver, por compra a meses, qué cargos tienen movimiento y corregir a mano las discrepancias (un cargo que falta, uno que sobra). Caso real: falta el cargo de $333.33 de este mes, pero el contador de pagados se ve correcto.

**Por qué pasa.** `paidCount` = `paid_months` + movimientos ligados, sin mirar fechas; un movimiento en otro mes o `paid_months` con uno de más esconden el hueco. Además `runInstallments` no recrea un cargo cuyo id determinista ya existe borrado, y con día de corte el cargo nace en el corte.

**Diseño (aprobado).**
- En el detalle de la compra, botón **Ver cargos** que abre una hoja con los cargos 1…N: número, fecha esperada (`chargeDate` con el corte) y estado:
  - *Antes de Saria* (n ≤ `paid_months`).
  - *Registrado* (✓ monto y fecha), con aviso "otro mes" si su mes no es el esperado.
  - *Falta* (fecha esperada ≤ hoy, sin movimiento) → botón **Agregar**.
  - *Próximo* (fecha futura, sin movimiento).
- Al final, **Ligados de más**: movimientos vivos ligados que no se asignaron a ningún cargo.
- **Agregar** escribe el movimiento con el id determinista del cargo n (revive uno borrado), monto `monthly_cents`, fecha esperada, cuenta y categoría del plan.
- **Quitar** (registrado o de más) confirma y borra el movimiento como en Movimientos.
- Tocar un registrado abre el formulario del movimiento para editarlo.
- Las cifras se recalculan solas (consultas en vivo).

**Asignación de movimientos a cargos.** Primero por id determinista (`chargeTransactionId`); los ligados restantes se asignan por mes esperado a cargos libres; lo que sobre es "de más".

**No-objetivos.** No cambia el generador automático ni el cálculo de pagados.

**Enfoques considerados.** (1) Hoja dedicada de cargos desde el detalle — elegido; (2) filtrar Movimientos por compra — no muestra los huecos; (3) editar `paid_months` a mano — ya existe y no explica la discrepancia.
