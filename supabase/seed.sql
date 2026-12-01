-- =====================================================================
-- Datos de ejemplo (no reales). Las fechas son relativas al día de hoy en
-- Lima para que siempre existan servicios en cada nivel de alerta.
-- =====================================================================

insert into public.clientes (id, razon_social, ruc, contacto, correo, telefono, notas) values
  ('11111111-1111-4111-8111-111111111111', 'Comercial Andina S.A.C.',      '20512345671', 'María Quispe',   'mquispe@example.com',   '987654321', 'Cliente desde 2019'),
  ('22222222-2222-4222-8222-222222222222', 'Clínica San Martín E.I.R.L.',  '20498765432', 'Luis Torres',    'ltorres@example.com',   '912345678', null),
  ('33333333-3333-4333-8333-333333333333', 'Transportes del Sur S.A.',     '20601234567', 'Ana Rojas',      'arojas@example.com',    '956789123', 'Prefiere contacto por WhatsApp'),
  ('44444444-4444-4444-8444-444444444444', 'Estudio Jurídico Paredes',     '10412345678', 'Carlos Paredes', 'cparedes@example.com',  '945612378', null),
  ('55555555-5555-4555-8555-555555555555', 'Colegio Los Pinos',            '20587654321', 'Rosa Huamán',    'rhuaman@example.com',   '934567812', 'Renovaciones aprobadas por dirección');

insert into public.servicios
  (cliente_id, tipo, nombre, proveedor, fecha_inicio, fecha_vencimiento, periodo_meses, costo, moneda, cantidad, detalle, gestion)
values
  -- Comercial Andina
  ('11111111-1111-4111-8111-111111111111', 'dominio',  'comercialandina.pe',     'Punto.pe',    public.hoy_lima() - 320, public.hoy_lima() + 45,  12, 120.00, 'PEN', null, '{}', 'sin_contactar'),
  ('11111111-1111-4111-8111-111111111111', 'hosting',  'Plan Empresarial 20 GB', 'Hostinger',   public.hoy_lima() - 360, public.hoy_lima() + 5,   12,  89.00, 'USD', null, '{"servidor":"srv-lim-02"}', 'contactado'),
  ('11111111-1111-4111-8111-111111111111', 'antivirus','ESET Endpoint Security', 'ESET',        public.hoy_lima() - 200, public.hoy_lima() + 165, 12, 850.00, 'PEN', 25,   '{"clave":"EAV-XXXX-XXXX-1234"}', 'sin_contactar'),
  -- Clínica San Martín
  ('22222222-2222-4222-8222-222222222222', 'mantenimiento', 'Mantenimiento preventivo PCs', 'Interkambio', public.hoy_lima() - 345, public.hoy_lima() + 20, 12, 4800.00, 'PEN', 40, '{"sla":"Respuesta en 4 horas hábiles"}', 'cotizado'),
  ('22222222-2222-4222-8222-222222222222', 'dominio',       'clinicasanmartin.com',          'GoDaddy',     public.hoy_lima() - 380, public.hoy_lima() - 3,  12,   22.00, 'USD', null, '{}', 'contactado'),
  -- Transportes del Sur
  ('33333333-3333-4333-8333-333333333333', 'infraestructura', 'Servidor virtual en la nube', 'AWS',       public.hoy_lima() - 300, public.hoy_lima() + 12, 12, 1450.00, 'USD', null, '{"alcance":"2 VMs, backup diario"}', 'sin_contactar'),
  ('33333333-3333-4333-8333-333333333333', 'antivirus',       'Kaspersky Small Office',      'Kaspersky', public.hoy_lima() - 360, public.hoy_lima() + 0,  12,  690.00, 'PEN', 10,   '{}', 'sin_contactar'),
  -- Estudio Jurídico Paredes
  ('44444444-4444-4444-8444-444444444444', 'hosting',  'Plan Básico 5 GB', 'Hostinger', public.hoy_lima() - 150, public.hoy_lima() + 215, 12,  45.00, 'USD', null, '{"servidor":"srv-lim-01"}', 'sin_contactar'),
  ('44444444-4444-4444-8444-444444444444', 'dominio',  'paredesabogados.pe', 'Punto.pe', public.hoy_lima() - 340, public.hoy_lima() + 28, 12, 120.00, 'PEN', null, '{}', 'sin_contactar'),
  -- Colegio Los Pinos
  ('55555555-5555-4555-8555-555555555555', 'infraestructura', 'Red WiFi y switches', 'Interkambio', public.hoy_lima() - 400, public.hoy_lima() + 58, 12, 3200.00, 'PEN', null, '{"alcance":"3 pabellones, 12 APs"}', 'sin_contactar'),
  ('55555555-5555-4555-8555-555555555555', 'mantenimiento',   'Soporte técnico mensual', 'Interkambio', public.hoy_lima() - 20, public.hoy_lima() + 70, 3, 1500.00, 'PEN', 60, '{"sla":"Visita semanal"}', 'sin_contactar'),
  ('55555555-5555-4555-8555-555555555555', 'antivirus',       'Bitdefender GravityZone', 'Bitdefender', public.hoy_lima() - 380, public.hoy_lima() - 15, 12, 1100.00, 'PEN', 80, '{}', 'no_renovo');
