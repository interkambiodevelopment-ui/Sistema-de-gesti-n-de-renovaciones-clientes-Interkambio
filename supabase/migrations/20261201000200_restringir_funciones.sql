-- Las funciones SECURITY DEFINER no deben poder llamarse por la API sin necesidad
-- (aviso del Security Advisor de Supabase).
-- Funciones de trigger: nadie las llama directamente.
revoke execute on function public.crear_perfil()        from public, anon, authenticated;
revoke execute on function public.registrar_auditoria() from public, anon, authenticated;

-- Funciones de permisos: las usan las políticas RLS y la Edge Function
-- crear-usuario (con la sesión del usuario); los anónimos no las necesitan.
revoke execute on function public.es_admin()          from public, anon;
revoke execute on function public.es_usuario_activo() from public, anon;
grant  execute on function public.es_admin()          to authenticated;
grant  execute on function public.es_usuario_activo() to authenticated;
