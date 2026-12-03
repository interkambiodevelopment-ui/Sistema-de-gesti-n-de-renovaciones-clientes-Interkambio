-- Umbrales por defecto (60/30/15/7) para los nuevos tipos de servicio.
insert into public.configuracion_alertas (tipo) values
  ('soporte_ti'), ('consultoria'), ('firewall'), ('cableado'), ('auditoria_seguridad'), ('vpn')
on conflict (tipo) do nothing;
