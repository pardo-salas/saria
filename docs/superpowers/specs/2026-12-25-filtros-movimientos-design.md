# Filtros a la mano en Movimientos — diseño corto

**Intención.** Brian quiere filtrar por tipo y por fecha desde la pantalla, sin abrir "Filtros", y elegir un periodo en un solo calendario.

**Diseño (aprobado el 2026-12-25).**
- **Tipo**, siempre visible, uno a la vez: Todos, Ingresos, Gastos, Transferencias.
- **Fecha**, siempre visible: Día, Mes (inicial), Año, Periodo, Todo. Cambiar de tipo conserva la fecha.
- Flechas ‹ › avanzan un día, mes o año. En Día, tocar la fecha abre el calendario.
- **Periodo** abre un calendario: primer toque inicio, segundo final, días intermedios resaltados; las fechas se ordenan solas y pueden ser el mismo día. "Aplicar" requiere ambas; cancelar conserva la fecha anterior.
- "Filtros" se queda con cuentas y categorías.
- Buscar texto ignora la fecha y respeta el tipo.

**Decisiones menores.** La semana empieza en lunes. Al cambiar entre Día, Mes y Año se va a hoy si cae dentro de lo que se veía; si no, a su primer día. Con Transferencias no se muestran los totales de gastos e ingresos, porque siempre serían cero.

**No-objetivos.** No se combinan dos tipos. No cambian los datos guardados.

**Enfoques considerados.** (1) Calendario propio — elegido; (2) dos campos nativos de fecha — no permite elegir ambas en el mismo calendario; (3) librería — peso innecesario.

**Piezas.** `domain/period.ts` (lógica pura), `ui/Calendar.tsx`, `features/movimientos/DateSheet.tsx`, `screens/Movimientos.tsx`. `filterFeed` no cambia.
