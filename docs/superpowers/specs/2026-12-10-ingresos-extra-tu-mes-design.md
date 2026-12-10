# Ingresos extra en "Tu mes" — diseño corto

**Intención:** que los ingresos registrados (intereses, gente que paga, bonos, cashback) suban lo que queda del mes, sin contar dos veces la nómina, que ya está en el sueldo fijo de Ajustes.

**Metas**
- "Ingresos extra" = ingresos vivos del mes (`kind === 'income'`, `deleted_at === null`) cuya categoría no se llama "Salario" (sin distinguir mayúsculas/acentos). Los ingresos sin categoría también cuentan. Incluye intereses.
- Disponible = Sueldo + Ingresos extra − Gastos fijos − Compras a meses. Te queda = Disponible − Gastado. El nivel de agua usa ese Disponible.
- En la hoja, fila desplegable "Ingresos extra" (con signo +) justo después de Sueldo, con desglose por categoría de mayor a menor, igual que "Gastado".
- Nota al pie: "Los ingresos de la categoría Salario no se suman aparte; ya cuentan en el sueldo."

**No metas:** cambiar cómo se define el sueldo; marcar ingresos individuales como excluidos; tocar transferencias entre cuentas (son otra tabla).

**Enfoques considerados**
- *Sumar todo menos Salario* (elegido): no duplica la nómina y no requiere configuración.
- *Sumar todos los ingresos y quitar el sueldo fijo*: el mes empezaría vacío hasta que llegue la quincena; rompe la idea de "lo que te queda".
- *Excluir por bandera en cada movimiento*: más control, pero exige migración y trabajo manual.

**Decisiones del implementador:** el desglose reutiliza `spendingByCategory` si acepta ingresos, o una función hermana; detección de Salario por nombre normalizado.
