-- Crédito prestado: compras a meses hechas con tu tarjeta para otra persona.
-- No cuentan en el resumen del mes; sus cargos siguen cayendo en la tarjeta.
alter table public.installment_plans add column lent boolean not null default false;
alter table public.installment_plans add column lent_to text;
