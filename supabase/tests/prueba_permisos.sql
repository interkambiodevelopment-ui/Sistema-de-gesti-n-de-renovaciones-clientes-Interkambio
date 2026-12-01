-- =====================================================================
-- Prueba de permisos (RLS) por rol. Ejecútala en el SQL Editor de Supabase.
-- Crea dos usuarios de prueba, ejecuta operaciones como cada rol y al final
-- lanza un error a propósito: TODO se revierte y el resultado aparece en el
-- mensaje de error. No deja datos en la base.
-- Requiere los datos de ejemplo (seed.sql) y que aún no existan usuarios
-- (el primero queda como administrador).
-- =====================================================================
do $$
declare
  v_admin uuid := gen_random_uuid();
  v_oper  uuid := gen_random_uuid();
  v_srv   uuid;
  v_n     int;
  r       text := '';
  v_venc  date;
begin
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data)
  values (v_admin, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admin.prueba@example.com', '{"nombre":"Admin Prueba"}');
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data)
  values (v_oper, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'oper.prueba@example.com', '{"nombre":"Operador Prueba"}');

  r := r || 'roles: admin=' || (select rol from public.perfiles where id = v_admin) || ', oper=' || (select rol from public.perfiles where id = v_oper) || E'\n';
  select id, fecha_vencimiento into v_srv, v_venc from public.servicios where nombre = 'comercialandina.pe';

  -- ===== Operador =====
  perform set_config('request.jwt.claims', json_build_object('sub', v_oper, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into v_n from public.v_servicios;
  r := r || 'oper ve servicios: ' || v_n || E'\n';

  insert into public.clientes (razon_social) values ('Cliente creado por operador');
  r := r || 'oper crea cliente: OK' || E'\n';

  perform public.registrar_renovacion(v_srv, (v_venc + interval '12 months')::date, 130, 'PEN', 'prueba');
  select count(*) into v_n from public.renovaciones where servicio_id = v_srv;
  r := r || 'oper renueva: filas historial=' || v_n || ', nivel=' || (select nivel from public.v_servicios where id = v_srv) || ', gestion=' || (select gestion from public.servicios where id = v_srv) || E'\n';

  begin
    delete from public.servicios where id = v_srv;
    get diagnostics v_n = row_count;
    r := r || 'oper elimina servicio: filas=' || v_n || ' (esperado: 0 o rechazo)' || E'\n';
  exception when others then
    r := r || 'oper elimina servicio: rechazado (' || sqlstate || ')' || E'\n';
  end;

  update public.configuracion_alertas set umbrales = '{90,30,15,7}' where tipo = 'dominio';
  get diagnostics v_n = row_count;
  r := r || 'oper edita umbrales: filas=' || v_n || ' (esperado: 0)' || E'\n';

  update public.perfiles set rol = 'administrador' where id = v_oper;
  get diagnostics v_n = row_count;
  r := r || 'oper se sube a admin: filas=' || v_n || ' (esperado: 0)' || E'\n';

  begin
    insert into public.alertas_enviadas (servicio_id, vencimiento, umbral, canal, destinatario) values (v_srv, v_venc, 60, 'correo', 'x');
    r := r || 'oper inserta alerta por correo: PERMITIDO (mal)' || E'\n';
  exception when others then
    r := r || 'oper inserta alerta por correo: rechazado (' || sqlstate || ')' || E'\n';
  end;

  begin
    update public.servicios set estado = 'cancelado' where id = v_srv;
    r := r || 'cancelar sin motivo: PERMITIDO (mal)' || E'\n';
  exception when others then
    r := r || 'cancelar sin motivo: rechazado' || E'\n';
  end;

  reset role;

  -- ===== Administrador =====
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  set local role authenticated;

  update public.configuracion_alertas set umbrales = '{90,30,15,7}' where tipo = 'dominio';
  get diagnostics v_n = row_count;
  r := r || 'admin edita umbrales: filas=' || v_n || ' (esperado: 1)' || E'\n';

  delete from public.renovaciones where servicio_id = v_srv;
  get diagnostics v_n = row_count;
  r := r || 'admin elimina historial: filas=' || v_n || ' (esperado: 1)' || E'\n';

  delete from public.servicios where id = v_srv;
  get diagnostics v_n = row_count;
  r := r || 'admin elimina servicio: filas=' || v_n || ' (esperado: 1)' || E'\n';

  begin
    update public.perfiles set rol = 'operador' where id = v_admin;
    r := r || 'ultimo admin se degrada: PERMITIDO (mal)' || E'\n';
  exception when others then
    r := r || 'ultimo admin se degrada: rechazado' || E'\n';
  end;

  reset role;

  select count(*) into v_n from public.auditoria where usuario_id in (v_admin, v_oper);
  r := r || 'filas de auditoria con autor: ' || v_n || E'\n';

  -- ===== Anónimo =====
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin
    select count(*) into v_n from public.clientes;
    r := r || 'anon lee clientes: ' || v_n || ' (mal)' || E'\n';
  exception when others then
    r := r || 'anon lee clientes: rechazado (' || sqlstate || ')' || E'\n';
  end;
  reset role;

  raise exception E'RESULTADOS (todo revertido):\n%', r;
end $$;
