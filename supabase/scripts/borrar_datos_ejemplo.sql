-- =====================================================================
-- Borra los datos de ejemplo de supabase/seed.sql (5 clientes con correos
-- @example.com y sus 12 servicios). No toca usuarios, umbrales, plantillas
-- ni ajustes.
--
-- Uso: Supabase → SQL Editor → pegar este archivo.
--   1. Selecciona solo el PASO 1 y pulsa Run: revisa qué se borrará.
--   2. Si está bien, selecciona el PASO 2 y pulsa Run.
--
-- Al borrar un cliente se borran en cascada sus servicios, renovaciones,
-- avisos registrados y avisos simulados. La auditoría guarda una fila por
-- cada registro eliminado.
-- =====================================================================

-- ---------------------------------------------------------------------
-- PASO 1: vista previa (no borra nada)
-- ---------------------------------------------------------------------
select c.razon_social,
       c.correo,
       count(s.id)                                         as servicios,
       string_agg(s.nombre, ', ' order by s.fecha_vencimiento) as nombres
from public.clientes c
left join public.servicios s on s.cliente_id = c.id
where c.id in ('11111111-1111-4111-8111-111111111111',
               '22222222-2222-4222-8222-222222222222',
               '33333333-3333-4333-8333-333333333333',
               '44444444-4444-4444-8444-444444444444',
               '55555555-5555-4555-8555-555555555555')
  and c.correo like '%@example.com'
group by c.id, c.razon_social, c.correo
order by c.razon_social;

-- ---------------------------------------------------------------------
-- PASO 2: borrado
-- ---------------------------------------------------------------------
begin;

delete from public.clientes
where id in ('11111111-1111-4111-8111-111111111111',
             '22222222-2222-4222-8222-222222222222',
             '33333333-3333-4333-8333-333333333333',
             '44444444-4444-4444-8444-444444444444',
             '55555555-5555-4555-8555-555555555555')
  and correo like '%@example.com';

-- Historial del modo prueba: las revisiones guardan cuántos avisos
-- simularon, y ahora apuntarían a servicios que ya no existen. Se limpia
-- para que el historial empiece de cero con los datos reales.
delete from public.alertas_simuladas;
delete from public.revisiones where modo = 'prueba';

commit;

-- Comprobación: debe mostrar 0 y 0.
select (select count(*) from public.clientes  where correo like '%@example.com') as clientes_ejemplo,
       (select count(*) from public.servicios s
          join public.clientes c on c.id = s.cliente_id
         where c.correo like '%@example.com')                                  as servicios_ejemplo;
