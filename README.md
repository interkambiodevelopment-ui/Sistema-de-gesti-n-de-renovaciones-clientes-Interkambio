# Sistema de Gestión de Renovaciones – Interkambio

Sistema web para controlar vencimientos y renovaciones de dominios, hosting, antivirus,
mantenimiento, infraestructura, soporte TI, consultoría informática, firewall, cableado de red,
auditoría de ciberseguridad y VPN.

Documentación en [docs/](docs/): [manual de uso](docs/manual-de-uso.md),
[guía técnica](docs/guia-tecnica.md), [bitácora diaria](docs/bitacora/) y la especificación original (PDF).

## Estructura

```
app/                      Interfaz: React + Vite + Tailwind
  src/lib/                Lógica: fechas en hora de Lima, filtros, indicadores, CSV, plantillas
  src/pages/              Panel, Servicios, Clientes, Alertas, Configuración
supabase/
  migrations/             Esquema, reglas de nivel, auditoría y permisos (RLS)
  seed.sql                Datos de ejemplo (fechas relativas a hoy)
  tests/                  Prueba de permisos por rol (se revierte sola)
  cron/                   Programación de la revisión diaria (pg_cron, 8:00 Lima)
  functions/crear-usuario   Edge Function para invitar usuarios con su rol
  functions/revision-diaria Edge Function de alertas automáticas y resumen diario
```

## Puesta en marcha

1. **Supabase**: crea un proyecto y aplica, en orden, todos los archivos de
   `supabase/migrations/` (SQL Editor o `supabase db push`).
   Opcional: ejecuta `supabase/seed.sql` para cargar datos de ejemplo y
   `supabase/tests/prueba_permisos.sql` para verificar los permisos por rol.
2. **Primer usuario**: en *Authentication → Users → Add user* crea tu usuario con contraseña.
   El primer usuario del sistema queda como **Administrador**; los siguientes, como Operador.
   Desactiva el registro público en *Authentication → Sign In / Providers*.
3. **Funciones**: `supabase functions deploy crear-usuario` y `supabase functions deploy revision-diaria`.
   Luego ejecuta `supabase/cron/programar_revision_diaria.sql` (con tu project ref y anon key).
4. **Correo (cuando haya dominio)**: verifica el dominio en Resend (SPF y DKIM), agrega el secreto
   `RESEND_API_KEY` (y opcionalmente `APP_URL`) en *Edge Functions → Secrets*, y en la app sigue los
   pasos de Configuración → Envío de avisos (remitente del dominio → **Empezar a enviar correos**).
5. **Interfaz**:
   ```bash
   cd app
   cp .env.example .env.local   # completa URL y publishable key del proyecto
   npm install
   npm run dev
   ```

## Pruebas

```bash
cd app
npm test
```

> En Windows, si vitest falla con `Cannot read properties of undefined (reading 'config')`,
> abre la terminal en `C:\...` (unidad en mayúscula): vitest duplica módulos cuando la ruta
> empieza con `c:\`.

## Reglas principales

| Días restantes | Nivel      | Color    |
|----------------|------------|----------|
| > 60           | Vigente    | Verde    |
| 31 – 60        | Por avisar | Azul     |
| 16 – 30        | Próximo    | Amarillo |
| 8 – 15         | Urgente    | Naranja  |
| 1 – 7          | Crítico    | Rojo     |
| 0 o menos      | Vencido    | Negro    |

- Los umbrales (60/30/15/7) se editan por tipo de servicio en Configuración.
- Los días se calculan por día calendario en hora de Lima (`public.hoy_lima()`).
- Renovar propone el nuevo vencimiento sumando el periodo; el servicio vuelve a Vigente y queda en el historial.
- Un servicio cancelado (con motivo) deja de generar alertas.
- A quién se avisa en cada nivel (responsable, administradores, cliente) se elige en Configuración → Envío de avisos.
- El Operador no puede eliminar ni configurar: lo impide la base de datos (RLS), no solo la interfaz.

## Estado por fase

- **Fase 1 – Prototipo**: completa.
- **Fase 2 – Producción base**: login, dos roles, RLS y auditoría completos. Pendiente: publicar en Vercel/Netlify y respaldo diario.
- **Fase 3 – Alertas automáticas**: revisión diaria a las 8:00 (Lima) funcionando en **modo prueba** (registra lo que enviaría, sin duplicados) y resumen diario al administrador. Pendiente: dominio de envío + clave de Resend para pasar a modo correo; WhatsApp opcional.
- **Fase 4 – Importación y reportes**: importación desde Excel/CSV con plantilla, validación y vista previa (Configuración → Importación) y pantalla de Reportes. Pendiente: llenar la plantilla con los clientes reales (están en carpetas de Drive).
