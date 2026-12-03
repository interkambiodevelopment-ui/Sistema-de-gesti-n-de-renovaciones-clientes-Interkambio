-- Nuevos tipos de servicio. ADD VALUE no puede usarse en la misma transacción
-- que lo inserta, por eso los umbrales van en la migración siguiente.
alter type public.tipo_servicio add value if not exists 'soporte_ti';
alter type public.tipo_servicio add value if not exists 'consultoria';
alter type public.tipo_servicio add value if not exists 'firewall';
alter type public.tipo_servicio add value if not exists 'cableado';
alter type public.tipo_servicio add value if not exists 'auditoria_seguridad';
alter type public.tipo_servicio add value if not exists 'vpn';
