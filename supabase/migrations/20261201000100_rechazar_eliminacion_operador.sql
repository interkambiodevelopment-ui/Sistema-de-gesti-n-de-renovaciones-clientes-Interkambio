-- Con RLS, un DELETE no permitido simplemente afecta 0 filas. El criterio de
-- aceptación de la Fase 2 pide que el Operador reciba un rechazo explícito,
-- así que se agrega un trigger que lanza un error de permiso (42501).
-- Las llamadas sin usuario (service role, tareas internas) no se ven afectadas.
create or replace function public.solo_admin_elimina()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and not public.es_admin() then
    raise exception 'Solo un administrador puede eliminar registros'
      using errcode = '42501';
  end if;
  return old;
end;
$$;

create trigger clientes_solo_admin_elimina         before delete on public.clientes         for each row execute function public.solo_admin_elimina();
create trigger servicios_solo_admin_elimina        before delete on public.servicios        for each row execute function public.solo_admin_elimina();
create trigger renovaciones_solo_admin_elimina     before delete on public.renovaciones     for each row execute function public.solo_admin_elimina();
create trigger alertas_enviadas_solo_admin_elimina before delete on public.alertas_enviadas for each row execute function public.solo_admin_elimina();

-- RLS filtra las filas antes de los triggers: si la política de DELETE exigiera
-- administrador, el trigger nunca se ejecutaría y el Operador vería "0 filas".
-- Por eso la política deja pasar a usuarios activos y el trigger exige el rol.
drop policy clientes_eliminar     on public.clientes;
drop policy servicios_eliminar    on public.servicios;
drop policy renovaciones_eliminar on public.renovaciones;
drop policy alertas_eliminar      on public.alertas_enviadas;

create policy clientes_eliminar     on public.clientes         for delete to authenticated using ((select public.es_usuario_activo()));
create policy servicios_eliminar    on public.servicios        for delete to authenticated using ((select public.es_usuario_activo()));
create policy renovaciones_eliminar on public.renovaciones     for delete to authenticated using ((select public.es_usuario_activo()));
create policy alertas_eliminar      on public.alertas_enviadas for delete to authenticated using ((select public.es_usuario_activo()));
