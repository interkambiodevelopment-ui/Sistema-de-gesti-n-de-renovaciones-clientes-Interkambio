-- Programa la revisión diaria a las 8:00 (hora de Lima) = 13:00 UTC.
-- Perú no usa horario de verano, así que la hora UTC es fija.
--
-- Reemplaza <PROJECT_REF> y <ANON_KEY> (clave "anon" legacy del proyecto:
-- es pública, la misma que usa el navegador). La función es idempotente,
-- así que poder dispararla con la clave pública no genera avisos duplicados.
-- Ejecutarlo de nuevo con el mismo nombre actualiza la programación.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'revision-diaria-8am-lima',
  '0 13 * * *',
  $$
  select net.http_post(
    url     := 'https://<PROJECT_REF>.supabase.co/functions/v1/revision-diaria',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer <ANON_KEY>'),
    body    := '{"origen":"cron"}'::jsonb
  );
  $$
);

-- Para revisar ejecuciones:  select * from cron.job_run_details order by start_time desc limit 10;
-- Para quitarla:             select cron.unschedule('revision-diaria-8am-lima');
