# Crédito prestado en compras a meses — diseño corto

## Para qué
Brian presta su tarjeta para compras a meses de otras personas. Esas mensualidades
no son gasto suyo: el resumen de Inicio (y la laguna) deben reflejar solo su dinero.
Cuando le devuelven la mensualidad, ese reembolso tampoco debe contar como ingreso extra.

## Qué cambia
- **Compra a meses:** nuevas columnas `lent boolean not null default false` y
  `lent_to text null` (a quién). Migración `0003_installment_lent.sql`, `schema.ts`,
  respaldo de Excel (exporta/importa; un respaldo viejo sin las columnas = no prestada).
- **Formulario:** casilla “Crédito prestado” (“No cuenta como gasto tuyo”) y, si está
  marcada, campo opcional “¿A quién?”.
- **Lista de Compras a meses:** etiqueta “Prestado · Nombre” en la fila; la compra sigue
  en el grupo de su tarjeta y ocupando la línea. “Compromiso mensual” muestra debajo
  “Tuyo $X · Prestado $Y” cuando hay prestadas.
- **Resumen del mes (`monthSummary`):** las compras prestadas no entran en
  `commitmentItems`/`commitmentsCents`. Sus cargos ya no cuentan como “gastado fuera”
  (tienen `installment_plan_id`).
- **Reembolsos:** los ingresos de una categoría llamada “Reembolso” (normalizada, como
  “Salario”) no cuentan como ingreso extra. Se agrega “Reembolso” a las categorías
  iniciales; en una cuenta existente se crea a mano en Categorías.
- **Sin cambios:** los cargos se siguen creando en la tarjeta (el saldo cuadra con el
  banco) y la línea ocupada en Cuentas no cambia.

## Enfoques considerados
- Ligar el ingreso del reembolso a la compra (`installment_plan_id` en el ingreso):
  descartado, porque contaría como mes pagado (`paidCount`) y complica el registro.
- Categoría “Reembolso” excluida por nombre: elegido, porque es simple, sirve para
  cualquier reembolso y sigue el patrón que ya existe con “Salario”.

## Fuera de alcance
- Gráficas: siguen mostrando los cargos de la tarjeta como hoy.
