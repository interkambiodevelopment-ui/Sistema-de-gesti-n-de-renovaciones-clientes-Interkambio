-- =====================================================================
-- Duración en días (mantenimientos, soporte, etc.).
--   servicios.periodo_dias: si tiene valor, el servicio dura esos días y
--   periodo_meses se ignora. Si es null, la duración es periodo_meses.
-- Solo agrega o reemplaza objetos; no elimina nada.
-- =====================================================================

alter table public.servicios
  add column periodo_dias integer check (periodo_dias between 1 and 365);

comment on column public.servicios.periodo_dias is
  'Duración en días. Si tiene valor, reemplaza a periodo_meses.';

-- La vista agrega periodo_dias al final (create or replace solo permite añadir columnas al final).
create or replace view public.v_servicios
with (security_invoker = true)
as
select
  s.id,
  s.cliente_id,
  c.razon_social                                as cliente,
  c.contacto                                    as cliente_contacto,
  c.correo                                      as cliente_correo,
  c.telefono                                    as cliente_telefono,
  s.tipo,
  s.nombre,
  s.proveedor,
  s.fecha_inicio,
  s.fecha_vencimiento,
  s.periodo_meses,
  s.costo,
  s.moneda,
  s.cantidad,
  s.detalle,
  s.responsable_id,
  p.nombre                                      as responsable,
  s.estado,
  s.gestion,
  s.motivo_cancelacion,
  s.creado_en,
  s.actualizado_en,
  (s.fecha_vencimiento - public.hoy_lima())     as dias_restantes,
  coalesce(ca.umbrales, '{60,30,15,7}')         as umbrales,
  case
    when s.estado = 'cancelado' then 'cancelado'
    else public.nivel_alerta(s.fecha_vencimiento - public.hoy_lima(),
                             coalesce(ca.umbrales, '{60,30,15,7}'))
  end                                           as nivel,
  s.periodo_dias
from public.servicios s
join public.clientes c on c.id = s.cliente_id
left join public.perfiles p on p.id = s.responsable_id
left join public.configuracion_alertas ca on ca.tipo = s.tipo;

-- Importación: acepta periodo_dias.
create or replace function public.importar_datos(p_clientes jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  c     jsonb;
  s     jsonb;
  v_id  uuid;
  n_cli integer := 0;
  n_srv integer := 0;
begin
  if not public.es_admin() then
    raise exception 'Solo un administrador puede importar datos' using errcode = '42501';
  end if;

  for c in select * from jsonb_array_elements(p_clientes) loop
    v_id := nullif(c ->> 'id', '')::uuid;
    if v_id is null then
      insert into public.clientes (razon_social, ruc, contacto, correo, telefono, notas)
      values (c ->> 'razon_social', nullif(c ->> 'ruc', ''), nullif(c ->> 'contacto', ''),
              nullif(c ->> 'correo', ''), nullif(c ->> 'telefono', ''), nullif(c ->> 'notas', ''))
      returning id into v_id;
      n_cli := n_cli + 1;
    end if;

    for s in select * from jsonb_array_elements(coalesce(c -> 'servicios', '[]'::jsonb)) loop
      insert into public.servicios
        (cliente_id, tipo, nombre, proveedor, fecha_inicio, fecha_vencimiento, periodo_meses, periodo_dias,
         costo, moneda, cantidad, detalle, responsable_id)
      values
        (v_id,
         (s ->> 'tipo')::public.tipo_servicio,
         s ->> 'nombre',
         nullif(s ->> 'proveedor', ''),
         nullif(s ->> 'fecha_inicio', '')::date,
         (s ->> 'fecha_vencimiento')::date,
         coalesce(nullif(s ->> 'periodo_meses', '')::integer, 12),
         nullif(s ->> 'periodo_dias', '')::integer,
         nullif(s ->> 'costo', '')::numeric,
         coalesce(nullif(s ->> 'moneda', ''), 'PEN')::public.moneda,
         nullif(s ->> 'cantidad', '')::integer,
         coalesce(s -> 'detalle', '{}'::jsonb),
         nullif(s ->> 'responsable_id', '')::uuid);
      n_srv := n_srv + 1;
    end loop;
  end loop;

  return jsonb_build_object('clientes', n_cli, 'servicios', n_srv);
end;
$$;

revoke execute on function public.importar_datos(jsonb) from public, anon;
grant  execute on function public.importar_datos(jsonb) to authenticated;
