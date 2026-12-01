-- =====================================================================
-- Sistema de Gestión de Renovaciones – Interkambio
-- Esquema inicial: tablas, reglas de nivel, auditoría y permisos (RLS)
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------
create type public.rol_usuario     as enum ('administrador', 'operador');
create type public.tipo_servicio   as enum ('dominio', 'hosting', 'antivirus', 'mantenimiento', 'infraestructura');
create type public.estado_servicio as enum ('activo', 'cancelado');
create type public.estado_gestion  as enum ('sin_contactar', 'contactado', 'cotizado', 'renovado', 'no_renovo');
create type public.moneda          as enum ('PEN', 'USD');

-- ---------------------------------------------------------------------
-- Fecha de hoy en hora de Lima (RNF-06)
-- ---------------------------------------------------------------------
create or replace function public.hoy_lima()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/Lima')::date
$$;

-- ---------------------------------------------------------------------
-- Perfiles (un usuario por persona, RNF-01)
-- ---------------------------------------------------------------------
create table public.perfiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  nombre     text not null default '',
  correo     text not null,
  rol        public.rol_usuario not null default 'operador',
  activo     boolean not null default true,
  creado_en  timestamptz not null default now()
);

create or replace function public.es_usuario_activo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and activo
  )
$$;

create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = (select auth.uid()) and activo and rol = 'administrador'
  )
$$;

-- Al crear un usuario en Auth se crea su perfil. El primer usuario del
-- sistema queda como administrador; los siguientes, como operadores.
create or replace function public.crear_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, nombre, correo, rol)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'nombre', ''), split_part(new.email, '@', 1)),
    new.email,
    case when exists (select 1 from public.perfiles)
         then 'operador' else 'administrador' end::public.rol_usuario
  );
  return new;
end;
$$;

create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_perfil();

-- Siempre debe quedar al menos un administrador activo.
create or replace function public.proteger_ultimo_admin()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.rol = 'administrador' and old.activo
     and (new.rol <> 'administrador' or not new.activo)
     and not exists (
       select 1 from public.perfiles
       where id <> old.id and rol = 'administrador' and activo
     ) then
    raise exception 'Debe quedar al menos un administrador activo';
  end if;
  return new;
end;
$$;

create trigger perfiles_proteger_ultimo_admin
  before update on public.perfiles
  for each row execute function public.proteger_ultimo_admin();

-- ---------------------------------------------------------------------
-- Marcas de quién creó y modificó (RNF-04)
-- ---------------------------------------------------------------------
create or replace function public.marcar_cambios()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.creado_en  := now();
    new.creado_por := coalesce((select auth.uid()), new.creado_por);
  else
    new.creado_en  := old.creado_en;
    new.creado_por := old.creado_por;
  end if;
  new.actualizado_en  := now();
  new.actualizado_por := coalesce((select auth.uid()), new.actualizado_por);
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Clientes
-- ---------------------------------------------------------------------
create table public.clientes (
  id              uuid primary key default gen_random_uuid(),
  razon_social    text not null check (length(trim(razon_social)) > 0),
  ruc             text,
  contacto        text,
  correo          text,
  telefono        text,
  notas           text,
  creado_en       timestamptz not null default now(),
  creado_por      uuid references public.perfiles (id) on delete set null,
  actualizado_en  timestamptz not null default now(),
  actualizado_por uuid references public.perfiles (id) on delete set null
);

create unique index clientes_ruc_unico on public.clientes (ruc) where ruc is not null and ruc <> '';
create index clientes_razon_social_idx on public.clientes (lower(razon_social));

create trigger clientes_marcar_cambios
  before insert or update on public.clientes
  for each row execute function public.marcar_cambios();

-- ---------------------------------------------------------------------
-- Servicios
-- ---------------------------------------------------------------------
create table public.servicios (
  id                 uuid primary key default gen_random_uuid(),
  cliente_id         uuid not null references public.clientes (id) on delete cascade,
  tipo               public.tipo_servicio not null,
  nombre             text not null check (length(trim(nombre)) > 0),
  proveedor          text,
  fecha_inicio       date,
  fecha_vencimiento  date not null,
  periodo_meses      integer not null default 12 check (periodo_meses between 1 and 120),
  costo              numeric(12, 2) check (costo >= 0),
  moneda             public.moneda not null default 'PEN',
  cantidad           integer check (cantidad >= 0),
  detalle            jsonb not null default '{}'::jsonb,
  responsable_id     uuid references public.perfiles (id) on delete set null,
  estado             public.estado_servicio not null default 'activo',
  gestion            public.estado_gestion not null default 'sin_contactar',
  motivo_cancelacion text,
  creado_en          timestamptz not null default now(),
  creado_por         uuid references public.perfiles (id) on delete set null,
  actualizado_en     timestamptz not null default now(),
  actualizado_por    uuid references public.perfiles (id) on delete set null,
  constraint servicios_cancelacion_con_motivo
    check (estado = 'activo' or length(trim(coalesce(motivo_cancelacion, ''))) > 0),
  constraint servicios_fechas_validas
    check (fecha_inicio is null or fecha_inicio <= fecha_vencimiento)
);

create index servicios_cliente_idx     on public.servicios (cliente_id);
create index servicios_vencimiento_idx on public.servicios (fecha_vencimiento);
create index servicios_responsable_idx on public.servicios (responsable_id);

create trigger servicios_marcar_cambios
  before insert or update on public.servicios
  for each row execute function public.marcar_cambios();

-- ---------------------------------------------------------------------
-- Renovaciones (historial)
-- ---------------------------------------------------------------------
create table public.renovaciones (
  id                   uuid primary key default gen_random_uuid(),
  servicio_id          uuid not null references public.servicios (id) on delete cascade,
  fecha                date not null default public.hoy_lima(),
  vencimiento_anterior date not null,
  vencimiento_nuevo    date not null,
  monto                numeric(12, 2) check (monto >= 0),
  moneda               public.moneda not null,
  nota                 text,
  registrado_por       uuid references public.perfiles (id) on delete set null default auth.uid(),
  registrado_en        timestamptz not null default now(),
  constraint renovaciones_fecha_posterior check (vencimiento_nuevo > vencimiento_anterior)
);

create index renovaciones_servicio_idx on public.renovaciones (servicio_id, registrado_en desc);

-- ---------------------------------------------------------------------
-- Alertas enviadas (evita repetir avisos, RF-13)
-- Se guarda el vencimiento al que corresponde cada aviso: al renovar
-- cambia el vencimiento y los umbrales se reinician solos.
-- ---------------------------------------------------------------------
create table public.alertas_enviadas (
  id           uuid primary key default gen_random_uuid(),
  servicio_id  uuid not null references public.servicios (id) on delete cascade,
  vencimiento  date not null,
  umbral       integer not null,          -- 60, 30, 15, 7, 0 o -1 (vencido)
  canal        text not null check (canal in ('correo', 'whatsapp', 'pantalla', 'manual')),
  destinatario text not null,
  enviado_por  uuid references public.perfiles (id) on delete set null default auth.uid(),
  enviado_en   timestamptz not null default now(),
  unique (servicio_id, vencimiento, umbral, canal, destinatario)
);

create index alertas_enviadas_servicio_idx on public.alertas_enviadas (servicio_id, enviado_en desc);

-- ---------------------------------------------------------------------
-- Configuración de alertas (RNF-09): umbrales por tipo, plantillas y ajustes
-- ---------------------------------------------------------------------
create table public.configuracion_alertas (
  tipo           public.tipo_servicio primary key,
  umbrales       integer[] not null default '{60,30,15,7}',
  actualizado_en timestamptz not null default now(),
  constraint configuracion_umbrales_validos check (
    cardinality(umbrales) = 4
    and umbrales[1] > umbrales[2]
    and umbrales[2] > umbrales[3]
    and umbrales[3] > umbrales[4]
    and umbrales[4] > 0
  )
);

insert into public.configuracion_alertas (tipo) values
  ('dominio'), ('hosting'), ('antivirus'), ('mantenimiento'), ('infraestructura');

create table public.plantillas_mensaje (
  nivel          text primary key check (nivel in ('por_avisar', 'proximo', 'urgente', 'critico', 'vencido')),
  asunto         text not null,
  cuerpo         text not null,
  actualizado_en timestamptz not null default now()
);

insert into public.plantillas_mensaje (nivel, asunto, cuerpo) values
  ('por_avisar',
   'Renovación próxima: {servicio}',
   E'Estimado(a) {contacto}:\n\nLe recordamos que su servicio de {tipo} "{servicio}" vence el {vencimiento} (en {dias} días).\n\nEn los próximos días le enviaremos la cotización de renovación.\n\nSaludos cordiales,\nInterkambio'),
  ('proximo',
   'Propuesta de renovación: {servicio}',
   E'Estimado(a) {contacto}:\n\nSu servicio de {tipo} "{servicio}" vence el {vencimiento}, en {dias} días. El monto de renovación es {monto}.\n\n¿Desea que procedamos con la renovación?\n\nSaludos cordiales,\nInterkambio'),
  ('urgente',
   'Seguimiento de renovación: {servicio}',
   E'Estimado(a) {contacto}:\n\nQuedan {dias} días para el vencimiento de su servicio de {tipo} "{servicio}" ({vencimiento}). Para evitar interrupciones, le pedimos confirmar la renovación.\n\nSaludos cordiales,\nInterkambio'),
  ('critico',
   'Su servicio vence en {dias} días: {servicio}',
   E'Estimado(a) {contacto}:\n\nSu servicio de {tipo} "{servicio}" vence el {vencimiento}. Si no se renueva a tiempo, el servicio podría suspenderse.\n\nMonto de renovación: {monto}.\n\nQuedamos atentos a su confirmación.\nInterkambio'),
  ('vencido',
   'Servicio vencido: {servicio}',
   E'Estimado(a) {contacto}:\n\nSu servicio de {tipo} "{servicio}" venció el {vencimiento}. Comuníquese con nosotros para reactivarlo lo antes posible.\n\nSaludos cordiales,\nInterkambio');

create table public.ajustes (
  id                 integer primary key default 1 check (id = 1),
  copia_correos      text[] not null default '{}',
  remitente          text,
  resumen_admin_dias integer not null default 15 check (resumen_admin_dias between 1 and 90),
  actualizado_en     timestamptz not null default now()
);

insert into public.ajustes (id) values (1);

-- ---------------------------------------------------------------------
-- Nivel de alerta según días restantes (sección 7)
--   > u1      vigente      (verde)
--   <= u1     por_avisar   (azul)
--   <= u2     proximo      (amarillo)
--   <= u3     urgente      (naranja)
--   <= u4     critico      (rojo)
--   <= 0      vencido      (negro)
-- ---------------------------------------------------------------------
create or replace function public.nivel_alerta(p_dias integer, p_umbrales integer[])
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_dias is null            then null
    when p_dias <= 0               then 'vencido'
    when p_dias <= p_umbrales[4]   then 'critico'
    when p_dias <= p_umbrales[3]   then 'urgente'
    when p_dias <= p_umbrales[2]   then 'proximo'
    when p_dias <= p_umbrales[1]   then 'por_avisar'
    else 'vigente'
  end
$$;

-- Vista principal: días restantes y nivel calculados en hora de Lima (RF-05).
create view public.v_servicios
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
  end                                           as nivel
from public.servicios s
join public.clientes c on c.id = s.cliente_id
left join public.perfiles p on p.id = s.responsable_id
left join public.configuracion_alertas ca on ca.tipo = s.tipo;

-- ---------------------------------------------------------------------
-- Registrar una renovación (RF-08) en una sola transacción.
-- Corre con los permisos del usuario (RLS aplica).
-- ---------------------------------------------------------------------
create or replace function public.registrar_renovacion(
  p_servicio_id       uuid,
  p_vencimiento_nuevo date,
  p_monto             numeric,
  p_moneda            public.moneda,
  p_nota              text default null
)
returns public.renovaciones
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_servicio   public.servicios;
  v_renovacion public.renovaciones;
begin
  select * into v_servicio
  from public.servicios
  where id = p_servicio_id
  for update;

  if not found then
    raise exception 'Servicio no encontrado';
  end if;
  if v_servicio.estado = 'cancelado' then
    raise exception 'No se puede renovar un servicio cancelado';
  end if;
  if p_vencimiento_nuevo <= v_servicio.fecha_vencimiento then
    raise exception 'El nuevo vencimiento debe ser posterior al actual (%)', to_char(v_servicio.fecha_vencimiento, 'DD/MM/YYYY');
  end if;

  insert into public.renovaciones
    (servicio_id, vencimiento_anterior, vencimiento_nuevo, monto, moneda, nota, registrado_por)
  values
    (v_servicio.id, v_servicio.fecha_vencimiento, p_vencimiento_nuevo, p_monto, p_moneda,
     nullif(trim(p_nota), ''), (select auth.uid()))
  returning * into v_renovacion;

  update public.servicios
  set fecha_vencimiento = p_vencimiento_nuevo,
      costo             = coalesce(p_monto, costo),
      moneda            = p_moneda,
      gestion           = 'renovado'
  where id = v_servicio.id;

  return v_renovacion;
end;
$$;

revoke execute on function public.registrar_renovacion(uuid, date, numeric, public.moneda, text) from public, anon;
grant  execute on function public.registrar_renovacion(uuid, date, numeric, public.moneda, text) to authenticated;

-- ---------------------------------------------------------------------
-- Auditoría: quién modificó qué y cuándo (RF-16, RNF-04)
-- ---------------------------------------------------------------------
create table public.auditoria (
  id               bigint generated always as identity primary key,
  tabla            text not null,
  registro_id      text,
  accion           text not null check (accion in ('INSERT', 'UPDATE', 'DELETE')),
  usuario_id       uuid references public.perfiles (id) on delete set null,
  datos_anteriores jsonb,
  datos_nuevos     jsonb,
  fecha            timestamptz not null default now()
);

create index auditoria_registro_idx on public.auditoria (tabla, registro_id, fecha desc);
create index auditoria_fecha_idx    on public.auditoria (fecha desc);

create or replace function public.registrar_auditoria()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_anterior jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_nuevo    jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_id       text;
begin
  if tg_op = 'UPDATE' and v_anterior = v_nuevo then
    return new;
  end if;

  v_id := coalesce(v_nuevo ->> 'id', v_anterior ->> 'id', v_nuevo ->> 'tipo', v_anterior ->> 'tipo',
                   v_nuevo ->> 'nivel', v_anterior ->> 'nivel');

  insert into public.auditoria (tabla, registro_id, accion, usuario_id, datos_anteriores, datos_nuevos)
  values (tg_table_name, v_id, tg_op,
          (select auth.uid()),
          v_anterior, v_nuevo);

  return coalesce(new, old);
end;
$$;

create trigger clientes_auditoria              after insert or update or delete on public.clientes              for each row execute function public.registrar_auditoria();
create trigger servicios_auditoria             after insert or update or delete on public.servicios             for each row execute function public.registrar_auditoria();
create trigger renovaciones_auditoria          after insert or update or delete on public.renovaciones          for each row execute function public.registrar_auditoria();
create trigger perfiles_auditoria              after update or delete           on public.perfiles              for each row execute function public.registrar_auditoria();
create trigger configuracion_alertas_auditoria after update                     on public.configuracion_alertas for each row execute function public.registrar_auditoria();
create trigger plantillas_mensaje_auditoria    after update                     on public.plantillas_mensaje    for each row execute function public.registrar_auditoria();

-- ---------------------------------------------------------------------
-- Seguridad a nivel de fila (RNF-01): los permisos se cumplen en la base
--   Operador:      ver, crear y editar; nunca eliminar ni configurar.
--   Administrador: todo lo anterior + eliminar, configurar y gestionar usuarios.
-- ---------------------------------------------------------------------
alter table public.perfiles              enable row level security;
alter table public.clientes              enable row level security;
alter table public.servicios             enable row level security;
alter table public.renovaciones          enable row level security;
alter table public.alertas_enviadas      enable row level security;
alter table public.configuracion_alertas enable row level security;
alter table public.plantillas_mensaje    enable row level security;
alter table public.ajustes               enable row level security;
alter table public.auditoria             enable row level security;

-- perfiles
create policy perfiles_ver on public.perfiles for select to authenticated
  using (id = (select auth.uid()) or (select public.es_usuario_activo()));
create policy perfiles_editar_admin on public.perfiles for update to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));

-- clientes
create policy clientes_ver      on public.clientes for select to authenticated using ((select public.es_usuario_activo()));
create policy clientes_crear    on public.clientes for insert to authenticated with check ((select public.es_usuario_activo()));
create policy clientes_editar   on public.clientes for update to authenticated using ((select public.es_usuario_activo())) with check ((select public.es_usuario_activo()));
create policy clientes_eliminar on public.clientes for delete to authenticated using ((select public.es_admin()));

-- servicios
create policy servicios_ver      on public.servicios for select to authenticated using ((select public.es_usuario_activo()));
create policy servicios_crear    on public.servicios for insert to authenticated with check ((select public.es_usuario_activo()));
create policy servicios_editar   on public.servicios for update to authenticated using ((select public.es_usuario_activo())) with check ((select public.es_usuario_activo()));
create policy servicios_eliminar on public.servicios for delete to authenticated using ((select public.es_admin()));

-- renovaciones: el historial no se edita; solo el administrador elimina
create policy renovaciones_ver      on public.renovaciones for select to authenticated using ((select public.es_usuario_activo()));
create policy renovaciones_crear    on public.renovaciones for insert to authenticated with check ((select public.es_usuario_activo()));
create policy renovaciones_eliminar on public.renovaciones for delete to authenticated using ((select public.es_admin()));

-- alertas_enviadas: los usuarios registran avisos manuales; correo/WhatsApp los escribe la tarea diaria
create policy alertas_ver      on public.alertas_enviadas for select to authenticated using ((select public.es_usuario_activo()));
create policy alertas_crear    on public.alertas_enviadas for insert to authenticated
  with check ((select public.es_usuario_activo()) and canal in ('manual', 'pantalla'));
create policy alertas_eliminar on public.alertas_enviadas for delete to authenticated using ((select public.es_admin()));

-- configuración: todos leen, solo el administrador modifica
create policy config_ver    on public.configuracion_alertas for select to authenticated using ((select public.es_usuario_activo()));
create policy config_editar on public.configuracion_alertas for update to authenticated using ((select public.es_admin())) with check ((select public.es_admin()));

create policy plantillas_ver    on public.plantillas_mensaje for select to authenticated using ((select public.es_usuario_activo()));
create policy plantillas_editar on public.plantillas_mensaje for update to authenticated using ((select public.es_admin())) with check ((select public.es_admin()));

create policy ajustes_ver    on public.ajustes for select to authenticated using ((select public.es_usuario_activo()));
create policy ajustes_editar on public.ajustes for update to authenticated using ((select public.es_admin())) with check ((select public.es_admin()));

-- auditoría: lectura para usuarios activos; solo los triggers escriben
create policy auditoria_ver on public.auditoria for select to authenticated using ((select public.es_usuario_activo()));

-- Sin acceso anónimo a nada
revoke all on all tables in schema public from anon;
