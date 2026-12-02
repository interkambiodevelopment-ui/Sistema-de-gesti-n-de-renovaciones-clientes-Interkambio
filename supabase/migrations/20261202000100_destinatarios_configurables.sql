-- =====================================================================
-- Destinatarios configurables por nivel de alerta.
--   ajustes.destinatarios = { "<nivel>": ["responsable" | "administrador" | "cliente", ...] }
--   Reemplaza el reparto fijo y la casilla avisar_clientes (la columna queda
--   sin uso). Solo agrega o reemplaza objetos; no elimina nada.
-- =====================================================================

alter table public.ajustes
  add column destinatarios jsonb not null default '{
    "por_avisar": ["responsable"],
    "proximo":    ["responsable", "cliente"],
    "urgente":    ["responsable", "administrador"],
    "critico":    ["responsable", "administrador", "cliente"],
    "vencido":    ["responsable", "administrador", "cliente"]
  }'::jsonb
  check (jsonb_typeof(destinatarios) = 'object');

-- Conserva el comportamiento actual: si no se avisaba a clientes, se quitan.
update public.ajustes
set destinatarios = (
  select jsonb_object_agg(k, coalesce((select jsonb_agg(r) from jsonb_array_elements_text(v) r where r <> 'cliente'), '[]'::jsonb))
  from jsonb_each(destinatarios) as e(k, v)
)
where not avisar_clientes;

-- ¿El nivel n debe avisar al rol r?
create or replace function public.avisa_a(p_nivel text, p_rol text)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce((select a.destinatarios -> p_nivel ? p_rol from public.ajustes a where a.id = 1), false)
$$;

revoke execute on function public.avisa_a(text, text) from public, anon, authenticated;
grant  execute on function public.avisa_a(text, text) to service_role;

create or replace function public.alertas_pendientes(p_simulado boolean, p_hoy date default public.hoy_lima())
returns table (
  servicio_id         uuid,
  vencimiento         date,
  umbral              integer,
  nivel               text,
  dias                integer,
  destinatario        text,
  rol                 text,
  nombre_destinatario text
)
language sql
stable
security invoker
set search_path = ''
as $$
  with base as (
    select s.id, s.fecha_vencimiento, s.responsable_id, s.cliente_id,
           (s.fecha_vencimiento - p_hoy) as dias,
           coalesce(ca.umbrales, '{60,30,15,7}') as u
    from public.servicios s
    left join public.configuracion_alertas ca on ca.tipo = s.tipo
    where s.estado = 'activo'
  ),
  niveles as (
    select b.*,
           public.nivel_alerta(b.dias, b.u) as nivel,
           case
             when b.dias < 0      then -1
             when b.dias = 0      then 0
             when b.dias <= b.u[4] then b.u[4]
             when b.dias <= b.u[3] then b.u[3]
             when b.dias <= b.u[2] then b.u[2]
             when b.dias <= b.u[1] then b.u[1]
           end as umbral
    from base b
  ),
  destinos as (
    select n.id, n.fecha_vencimiento, n.umbral, n.nivel, n.dias,
           p.correo as destinatario, 'responsable' as rol, p.nombre as nombre, 0 as prioridad
    from niveles n
    join public.perfiles p on p.id = n.responsable_id and p.activo
    where n.umbral is not null
      and public.avisa_a(n.nivel, 'responsable')
    union all
    select n.id, n.fecha_vencimiento, n.umbral, n.nivel, n.dias,
           c.correo, 'cliente', coalesce(nullif(c.contacto, ''), c.razon_social), 2
    from niveles n
    join public.clientes c on c.id = n.cliente_id
    where n.umbral is not null
      and public.avisa_a(n.nivel, 'cliente')
      and coalesce(c.correo, '') <> ''
    union all
    select n.id, n.fecha_vencimiento, n.umbral, n.nivel, n.dias,
           p.correo, 'administrador', p.nombre, 1
    from niveles n
    cross join public.perfiles p
    where n.umbral is not null
      and public.avisa_a(n.nivel, 'administrador')
      and p.rol = 'administrador' and p.activo
  )
  select distinct on (d.id, lower(d.destinatario))
         d.id, d.fecha_vencimiento, d.umbral, d.nivel, d.dias, d.destinatario, d.rol, d.nombre
  from destinos d
  where (p_simulado or not exists (
          select 1 from public.alertas_enviadas e
          where e.servicio_id = d.id and e.vencimiento = d.fecha_vencimiento
            and e.umbral = d.umbral and e.canal = 'correo'
            and lower(e.destinatario) = lower(d.destinatario)))
    and (not p_simulado or not exists (
          select 1 from public.alertas_simuladas e
          where e.servicio_id = d.id and e.vencimiento = d.fecha_vencimiento
            and e.umbral = d.umbral
            and lower(e.destinatario) = lower(d.destinatario)))
  order by d.id, lower(d.destinatario), d.prioridad
$$;

revoke execute on function public.alertas_pendientes(boolean, date) from public, anon, authenticated;
grant  execute on function public.alertas_pendientes(boolean, date) to service_role;
