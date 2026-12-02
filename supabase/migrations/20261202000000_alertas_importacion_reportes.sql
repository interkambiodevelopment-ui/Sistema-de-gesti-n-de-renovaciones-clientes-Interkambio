-- =====================================================================
-- Fase 3 (alertas automáticas en modo prueba), Fase 4 (importación y
-- reportes). Solo agrega objetos; no elimina nada.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Ajustes de envío
--   modo_envio = 'prueba': la revisión diaria registra lo que enviaría,
--                          sin mandar correos.
--   modo_envio = 'correo': envía por correo (requiere RESEND_API_KEY).
--   avisar_clientes: si los avisos de 30 y 7 días y vencido van también al
--                    cliente (pregunta abierta del documento; por defecto no).
-- ---------------------------------------------------------------------
alter table public.ajustes
  add column modo_envio      text    not null default 'prueba' check (modo_envio in ('prueba', 'correo')),
  add column avisar_clientes boolean not null default false;

-- ---------------------------------------------------------------------
-- Avisos simulados (modo prueba). Tabla aparte para que, al pasar a modo
-- correo, los avisos reales sí salgan aunque ya se hayan simulado.
-- ---------------------------------------------------------------------
create table public.alertas_simuladas (
  id           uuid primary key default gen_random_uuid(),
  servicio_id  uuid not null references public.servicios (id) on delete cascade,
  vencimiento  date not null,
  umbral       integer not null,
  destinatario text not null,
  rol          text not null check (rol in ('responsable', 'cliente', 'administrador')),
  asunto       text not null,
  simulado_en  timestamptz not null default now(),
  unique (servicio_id, vencimiento, umbral, destinatario)
);

create index alertas_simuladas_fecha_idx on public.alertas_simuladas (simulado_en desc);

-- ---------------------------------------------------------------------
-- Registro de cada revisión diaria
-- ---------------------------------------------------------------------
create table public.revisiones (
  id              uuid primary key default gen_random_uuid(),
  fecha           date not null default public.hoy_lima(),
  ejecutada_en    timestamptz not null default now(),
  modo            text not null check (modo in ('prueba', 'correo')),
  origen          text not null check (origen in ('cron', 'manual')),
  disparada_por   uuid references public.perfiles (id) on delete set null,
  avisos          integer not null default 0,
  resumen_enviado boolean not null default false,
  errores         jsonb not null default '[]'::jsonb
);

create index revisiones_fecha_idx on public.revisiones (ejecutada_en desc);

-- ---------------------------------------------------------------------
-- Fecha de cancelación (para reportes de servicios perdidos)
-- ---------------------------------------------------------------------
alter table public.servicios add column cancelado_en timestamptz;

create or replace function public.marcar_cancelacion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.estado = 'cancelado' and (tg_op = 'INSERT' or old.estado <> 'cancelado') then
    new.cancelado_en := now();
  elsif new.estado = 'activo' then
    new.cancelado_en := null;
  end if;
  return new;
end;
$$;

create trigger servicios_marcar_cancelacion
  before insert or update of estado on public.servicios
  for each row execute function public.marcar_cancelacion();

update public.servicios set cancelado_en = actualizado_en where estado = 'cancelado' and cancelado_en is null;

-- ---------------------------------------------------------------------
-- Avisos pendientes de hoy (sección 7 del documento)
--   Cada servicio activo tiene un umbral actual según sus días restantes;
--   se avisa una sola vez por servicio, vencimiento, umbral y destinatario.
--   Por avisar (60): responsable
--   Próximo   (30): responsable + cliente
--   Urgente   (15): responsable + administradores
--   Crítico    (7): responsable + cliente + administradores
--   Vencido (0/-1): todos
-- ---------------------------------------------------------------------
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
    union all
    select n.id, n.fecha_vencimiento, n.umbral, n.nivel, n.dias,
           c.correo, 'cliente', coalesce(nullif(c.contacto, ''), c.razon_social), 2
    from niveles n
    join public.clientes c on c.id = n.cliente_id
    cross join public.ajustes a
    where n.nivel in ('proximo', 'critico', 'vencido')
      and a.avisar_clientes
      and coalesce(c.correo, '') <> ''
    union all
    select n.id, n.fecha_vencimiento, n.umbral, n.nivel, n.dias,
           p.correo, 'administrador', p.nombre, 1
    from niveles n
    cross join public.perfiles p
    where n.nivel in ('urgente', 'critico', 'vencido')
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

-- Solo la tarea diaria (service role) la usa.
revoke execute on function public.alertas_pendientes(boolean, date) from public, anon, authenticated;
grant  execute on function public.alertas_pendientes(boolean, date) to service_role;

-- ---------------------------------------------------------------------
-- Importación masiva (RF-17): todo o nada, solo Administrador.
-- p_clientes: [{ id?, razon_social, ruc, contacto, correo, telefono, notas,
--               servicios: [{ tipo, nombre, proveedor, fecha_inicio,
--                             fecha_vencimiento, periodo_meses, costo, moneda,
--                             cantidad, detalle, responsable_id }] }]
-- ---------------------------------------------------------------------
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
        (cliente_id, tipo, nombre, proveedor, fecha_inicio, fecha_vencimiento, periodo_meses,
         costo, moneda, cantidad, detalle, responsable_id)
      values
        (v_id,
         (s ->> 'tipo')::public.tipo_servicio,
         s ->> 'nombre',
         nullif(s ->> 'proveedor', ''),
         nullif(s ->> 'fecha_inicio', '')::date,
         (s ->> 'fecha_vencimiento')::date,
         coalesce(nullif(s ->> 'periodo_meses', '')::integer, 12),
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

-- ---------------------------------------------------------------------
-- Permisos
-- ---------------------------------------------------------------------
alter table public.alertas_simuladas enable row level security;
alter table public.revisiones        enable row level security;

create policy simuladas_ver  on public.alertas_simuladas for select to authenticated using ((select public.es_usuario_activo()));
create policy revisiones_ver on public.revisiones        for select to authenticated using ((select public.es_usuario_activo()));

revoke all on public.alertas_simuladas, public.revisiones from anon;
