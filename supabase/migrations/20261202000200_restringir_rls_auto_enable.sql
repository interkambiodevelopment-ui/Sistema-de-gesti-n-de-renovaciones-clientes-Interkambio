-- rls_auto_enable() la crea Supabase (activa RLS en tablas nuevas mediante el
-- event trigger ensure_rls). No debe poder llamarse desde la API.
-- Si el proyecto no tiene esa función, este archivo puede omitirse.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
