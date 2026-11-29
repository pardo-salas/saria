# Desglose en "Tu mes"

**Por qué:** la hoja "Tu mes" solo muestra tres totales (Gastos fijos, Compras a
meses, Gastado). Brian necesita saber de qué está hecho cada uno y, sobre todo,
en qué se le va el dinero, por categoría.

**Meta:** que cada uno de esos tres totales se pueda desplegar en la misma hoja
para ver su detalle. Los montos del detalle siempre suman el total de la fila.

**No es meta:** cambiar los cálculos del mes, navegar a otros meses, ver la
lista gasto por gasto ni tocar Gráficas.

## Enfoques

- **A. Filas desplegables dentro de "Tu mes"** (elegido). El detalle queda junto
  al número que explica, sin pantallas nuevas.
- B. Una pantalla aparte "Desglose del mes". Da más espacio, pero es un paso más
  y otra pantalla que mantener.
- Descartado: mandar a Gráficas, porque sus categorías incluyen los pagos fijos y
  las mensualidades, y no cuadrarían con "Gastado".

## Diseño

- Las filas Gastos fijos, Compras a meses y Gastado llevan un indicador ▾ y se
  pueden tocar. Solo hay una abierta a la vez, y tocarla otra vez la cierra.
  Sueldo, Disponible y Te queda no cambian.
- **Gastos fijos:** muestra cada pago habitual activo de tipo gasto con su monto
  del mes (monto × veces que cae en el mes) y un estado: "pagado", "pendiente" o
  "1 de 2" cuando cae más de una vez. Cuenta como pagado cada movimiento vivo del
  mes ligado a ese pago (`recurring_id`). Se ordena por monto, de mayor a menor.
- **Compras a meses:** muestra cada plan que entra al total del mes con su
  mensualidad y "mes n de N", donde n es el número de cargo que cae en el mes. Se
  ordena por monto, de mayor a menor.
- **Gastado:** agrupa por categoría los mismos movimientos que suman "Gastado".
  Cada fila lleva el nombre, el monto y una barra proporcional a la categoría más
  grande, en el color de la categoría. Va de mayor a menor. Los gastos sin
  categoría salen como "Sin categoría".
- Si una sección no tiene nada, se ve "Nada este mes".
- **Lógica:** `monthSummary` devuelve además las listas de detalle (`fixedItems`,
  `commitmentItems`, `spentByCategory`), calculadas con los mismos filtros que los
  totales. Así el detalle no puede desviarse del total, y una prueba lo comprueba.
- **Estilo:** el de Laguna, igual que la hoja actual.

## A criterio del implementador

Animación del despliegue, tamaño de la barra y texto accesible del botón.
