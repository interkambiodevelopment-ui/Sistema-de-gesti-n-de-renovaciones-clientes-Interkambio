# Guía técnica

Sistema de Gestión de Renovaciones – Interkambio. Actualizada al 2 de diciembre de 2026.

## 1. Arquitectura

| Capa | Tecnología | Dónde |
|---|---|---|
| Interfaz | React 19 + Vite + Tailwind 4 + TypeScript | `app/` (pendiente de publicar en Vercel o Netlify) |
| Base de datos | Supabase (PostgreSQL) con RLS | Proyecto `interkambio-renovaciones` (`bvvnswsurttouypmztva`, us-east-1), organización “Proyectos” de la cuenta de Interkambio |
| Usuarios | Supabase Auth (correo y contraseña; registro público desactivado) | — |
| Tarea diaria | pg_cron: `revision-diaria-8am-lima`, `0 13 * * *` (8:00 Lima) | `supabase/cron/` |
| Lógica de alertas | Edge Function `revision-diaria` (Deno) | `supabase/functions/revision-diaria/` |
| Alta de usuarios | Edge Function `crear-usuario` (invitación + rol) | `supabase/functions/crear-usuario/` |
| Correo | Resend (pendiente de dominio) | Secreto `RESEND_API_KEY` |
| Exportación e importación | CSV generado en el navegador; lectura de `.xlsx` con `read-excel-file` | `app/src/lib/` |

```
Navegador (React) ──supabase-js──► PostgreSQL (RLS, vistas, funciones)
                                        ▲
pg_cron 8:00 ──pg_net──► Edge Function revision-diaria ──► Resend (correo)
```

## 2. Estructura del repositorio

```
app/
  src/lib/          Lógica pura y probada: fechas (hora de Lima), niveles, filtros,
                    indicadores, CSV, plantillas, importación, reportes, enlaces
  src/pages/        Panel, Servicios, ServicioDetalle, Clientes, ClienteDetalle,
                    Alertas, Reportes, Configuracion, Login, NuevaClave
  src/components/   Layout, ui, formularios, config/ (EnvioAvisos, Importacion)
supabase/
  migrations/       Esquema completo, en orden (ver §3)
  functions/        Edge Functions
  cron/             Programación de la revisión diaria (plantilla)
  seed.sql          Datos de ejemplo con fechas relativas a hoy
  tests/            Prueba de permisos por rol (se revierte sola)
docs/               Esta documentación y la especificación original
```

## 3. Base de datos

### Migraciones (aplicar en orden)

| Archivo | Contenido |
|---|---|
| `20261201000000_esquema_inicial.sql` | Tipos, tablas, vista `v_servicios`, niveles, RLS, auditoría, `registrar_renovacion` |
| `20261201000100_rechazar_eliminacion_operador.sql` | Trigger `solo_admin_elimina`: el Operador recibe error 42501 al eliminar |
| `20261201000200_restringir_funciones.sql` | Quita permisos de ejecución a funciones internas |
| `20261202000000_alertas_importacion_reportes.sql` | `modo_envio`, `alertas_simuladas`, `revisiones`, `cancelado_en`, `alertas_pendientes()`, `importar_datos()` |
| `20261202000100_destinatarios_configurables.sql` | `ajustes.destinatarios` y `avisa_a()` |
| `20261202000200_restringir_rls_auto_enable.sql` | Cierra la función `rls_auto_enable` de Supabase a la API |
| `20261203000000_nuevos_tipos_servicio.sql` | Nuevos tipos: `soporte_ti`, `consultoria`, `firewall`, `cableado`, `auditoria_seguridad`, `vpn` |
| `20261203000200_periodo_en_dias.sql` | `servicios.periodo_dias` (duración en días; si tiene valor reemplaza a `periodo_meses`), vista e importación actualizadas |
| `20261203000100_umbrales_nuevos_tipos.sql` | Umbrales por defecto para los nuevos tipos (va aparte: un valor de enum nuevo no se puede usar en la misma transacción) |

**Agregar otro tipo de servicio:** nueva migración con `alter type public.tipo_servicio add value '…'` y otra con su fila en `configuracion_alertas`; luego el tipo en `app/src/lib/types.ts`, su etiqueta en `catalogos.ts`, sus textos, ejemplos y campos en `app/src/lib/tiposServicio.ts` (`TIPOS_SERVICIO`), en `importacion.ts` (`DETALLE_POR_TIPO` y `TIPOS_ALIAS`) y su nombre en `TIPO` de la función `revision-diaria`.

Todas están aplicadas en el proyecto actual. No volver a ejecutarlas allí.

### Tablas

| Tabla | Para qué |
|---|---|
| `perfiles` | Usuario, nombre, correo, rol (`administrador`/`operador`), activo. El primer usuario queda como administrador (trigger `crear_perfil`). |
| `clientes` | Razón social, RUC, contacto, correo, teléfono, notas |
| `servicios` | Tipo, nombre, proveedor, fechas, periodo, costo y moneda, cantidad, `detalle` (jsonb con los campos propios de cada tipo), responsable, estado, gestión, motivo y fecha de cancelación |
| `renovaciones` | Historial: vencimiento anterior y nuevo, monto, nota, autor |
| `alertas_enviadas` | Avisos reales (correo o manual). Único por servicio + vencimiento + umbral + canal + destinatario |
| `alertas_simuladas` | Avisos del modo prueba (tabla aparte para que al activar el correo sí salgan) |
| `revisiones` | Una fila por ejecución de la revisión diaria: modo, origen, avisos, resumen, errores |
| `configuracion_alertas` | Umbrales por tipo de servicio (`{60,30,15,7}` por defecto) |
| `plantillas_mensaje` | Asunto y cuerpo por nivel |
| `ajustes` | Fila única: modo de envío, destinatarios por nivel, copias, remitente, días del resumen |
| `auditoria` | Quién hizo qué y cuándo (trigger genérico en las tablas principales) |

### Funciones y vistas clave

- `hoy_lima()`: fecha actual en America/Lima. Toda la lógica de días la usa (RNF-06).
- `nivel_alerta(dias, umbrales)`: devuelve vigente, por_avisar, proximo, urgente, critico o vencido.
- `v_servicios` (security invoker): servicio + cliente + responsable + `dias_restantes` + `nivel`. La interfaz lee de aquí.
- `registrar_renovacion(...)`: registra la renovación y actualiza el servicio en una transacción.
- `alertas_pendientes(p_simulado, p_hoy)`: avisos que tocan hoy y aún no se registraron. Solo `service_role`.
- `importar_datos(p_clientes jsonb)`: importación todo o nada. Solo administradores.
- `es_admin()`, `es_usuario_activo()`: usadas por las políticas RLS.

### Permisos

- RLS activo en todas las tablas. Usuarios inactivos o sin sesión no ven nada.
- Operador: lee y escribe clientes, servicios y renovaciones; no elimina (lo rechaza `solo_admin_elimina`, porque RLS filtra filas antes de los triggers y un simple “0 filas” no sería un rechazo visible).
- Configuración (umbrales, plantillas, ajustes, perfiles): solo administradores. `proteger_ultimo_admin` impide quedarse sin administradores.
- `supabase/tests/prueba_permisos.sql` verifica todo lo anterior y se revierte al final.

## 4. Alertas automáticas

### Niveles y umbrales

| Días restantes | Nivel | Umbral registrado |
|---|---|---|
| ≤ u1 (60) | por_avisar | 60 |
| ≤ u2 (30) | proximo | 30 |
| ≤ u3 (15) | urgente | 15 |
| ≤ u4 (7) | critico | 7 |
| 0 | vencido | 0 |
| < 0 | vencido | -1 |

### Revisión diaria (`revision-diaria`)

1. La dispara pg_cron (sin usuario) o un administrador con **Revisar ahora**. Un usuario no administrador recibe 403. Con `{"accion":"estado"}` un administrador consulta si existe `RESEND_API_KEY`.
2. Modo efectivo: `correo` solo si `ajustes.modo_envio = 'correo'` y existe `RESEND_API_KEY`; si no, `prueba`.
3. `alertas_pendientes()` calcula, por servicio activo, el umbral actual y los destinatarios según `ajustes.destinatarios` (`avisa_a(nivel, rol)`), excluyendo los ya registrados.
4. Mensaje: al cliente, la plantilla de su nivel; al equipo, un aviso interno con datos del servicio y la acción esperada.
5. Modo prueba: inserta en `alertas_simuladas`. Modo correo: reserva la fila en `alertas_enviadas`, envía con Resend (con copia a `copia_correos`) y, si falla, libera la reserva para reintentar al día siguiente.
6. Resumen diario a administradores activos, una vez por día y modo, con lo que vence en `resumen_admin_dias` días o ya venció.
7. Registra la ejecución en `revisiones`.

Es idempotente: ejecutarla varias veces el mismo día no duplica avisos.

## 5. Puesta en marcha desde cero

1. Crear un proyecto Supabase y aplicar las migraciones en orden (SQL Editor o `supabase db push`). Opcional: `seed.sql` y `tests/prueba_permisos.sql`.
2. *Authentication → Users → Add user*: el primer usuario queda como Administrador. Desactivar el registro público en *Sign In / Providers*.
3. Desplegar funciones: `supabase functions deploy crear-usuario` y `supabase functions deploy revision-diaria`.
4. Ejecutar `supabase/cron/programar_revision_diaria.sql` reemplazando `<PROJECT_REF>` y `<ANON_KEY>`. pg_net debe estar en el esquema `extensions`.
5. Interfaz:
   ```bash
   cd app
   cp .env.example .env.local   # VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY
   npm install
   npm run dev
   ```

## 6. Tareas de operación

### Activar el envío de correos
1. Verificar el dominio en Resend (registros SPF y DKIM en el DNS).
2. Supabase → *Edge Functions → Secrets*: `RESEND_API_KEY` y, cuando la app esté publicada, `APP_URL` (para los enlaces en los correos).
3. En la app: Configuración → Envío de avisos → remitente del dominio → **Empezar a enviar correos**.

Al pasar a modo correo, los avisos ya simulados sí se envían (se controlan con `alertas_enviadas`, no con `alertas_simuladas`).

### Publicar la interfaz
1. Vercel o Netlify con raíz `app/`, comando `npm run build`, carpeta `dist`, y las dos variables `VITE_…`.
2. Configurar la redirección de rutas a `index.html` (aplicación de una sola página).
3. Supabase → *Authentication → URL Configuration*: Site URL y Redirect URLs con el dominio publicado (invitaciones y recuperación de contraseña).
4. Agregar el secreto `APP_URL`.

### Cargar los clientes reales
Configuración → Importación con la plantilla. Después, eliminar los datos de ejemplo de `seed.sql` (como administrador, desde la interfaz o con SQL).

### Revisar la tarea diaria
```sql
select * from cron.job_run_details order by start_time desc limit 10;  -- ejecuciones de pg_cron
select * from public.revisiones order by ejecutada_en desc limit 10;    -- resultado de cada revisión
```
Los logs de la función están en Supabase → *Edge Functions → revision-diaria → Logs*.

## 7. Desarrollo

```bash
cd app
npm test          # vitest: lógica de fechas, niveles, filtros, importación, enlaces, revisiones
npx tsc -b        # tipos
npm run build
```

En Windows, si vitest falla con `Cannot read properties of undefined (reading 'config')`, abrir la terminal en `C:\…` con la unidad en mayúscula.

## 8. Avisos de seguridad conocidos

El asesor de seguridad de Supabase muestra advertencias que se aceptan:

- `es_admin` y `es_usuario_activo` ejecutables por usuarios con sesión: necesarias para RLS; solo responden sobre el propio usuario.
- Protección de contraseñas filtradas: requiere plan Pro.
