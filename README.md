# Sistema de Gestión de Renovaciones – Interkambio

Sistema web para controlar vencimientos y renovaciones de dominios, hosting, antivirus,
mantenimiento e infraestructura. Especificación completa en
[docs/](docs/).

## Estructura

```
app/                      Interfaz: React + Vite + Tailwind
  src/lib/                Lógica: fechas en hora de Lima, filtros, indicadores, CSV, plantillas
  src/pages/              Panel, Servicios, Clientes, Alertas, Configuración
supabase/
  migrations/             Esquema, reglas de nivel, auditoría y permisos (RLS)
  seed.sql                Datos de ejemplo (fechas relativas a hoy)
  functions/crear-usuario Edge Function para invitar usuarios con su rol
```

## Puesta en marcha

1. **Supabase**: crea un proyecto y aplica, en orden, todos los archivos de
   `supabase/migrations/` (SQL Editor o `supabase db push`).
   Opcional: ejecuta `supabase/seed.sql` para cargar datos de ejemplo y
   `supabase/tests/prueba_permisos.sql` para verificar los permisos por rol.
2. **Primer usuario**: en *Authentication → Users → Add user* crea tu usuario con contraseña.
   El primer usuario del sistema queda como **Administrador**; los siguientes, como Operador.
   Desactiva el registro público en *Authentication → Sign In / Providers*.
3. **Invitar usuarios desde la app** (opcional): `supabase functions deploy crear-usuario`.
4. **Interfaz**:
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
- El Operador no puede eliminar ni configurar: lo impide la base de datos (RLS), no solo la interfaz.

## Estado por fase

- **Fase 1 – Prototipo**: completa sobre Supabase (registro, semáforo, renovación, alertas en pantalla, filtros, CSV, plantillas).
- **Fase 2 – Producción base**: login, dos roles, RLS, auditoría de cambios. Pendiente: desplegar en Vercel/Netlify.
- **Fase 3 – Alertas automáticas**: pendiente (pg_cron 8:00 Lima + Edge Function + Resend). La tabla `alertas_enviadas` ya evita duplicados por vencimiento y umbral.
- **Fase 4 – Importación desde Excel**: pendiente.
