# Manual de uso

Sistema de Gestión de Renovaciones – Interkambio. Actualizado al 4 de diciembre de 2026.

Dirección: https://renovaciones.agentedepaz.com

## 1. Entrar al sistema

- Entra con tu correo y contraseña. Cada persona tiene su propio usuario; no se comparten cuentas.
- Si olvidaste la contraseña, escribe tu correo, pulsa **Olvidé mi contraseña** y sigue el enlace que llega a tu correo.
- Los usuarios nuevos reciben una invitación por correo para crear su contraseña.
- Abajo a la izquierda (en el celular, arriba) puedes elegir el tema: ☀️ claro, 🌙 oscuro o 💻 automático.

Hay dos roles:

| Puede… | Operador | Administrador |
|---|---|---|
| Ver todo, crear y editar clientes y servicios | Sí | Sí |
| Renovar, cancelar, cambiar el estado de gestión | Sí | Sí |
| Exportar a CSV | Sí | Sí |
| Eliminar registros | No | Sí |
| Configuración (umbrales, plantillas, usuarios, avisos, importación) | No | Sí |

## 2. Los colores

Cada servicio muestra un color según los días que faltan para su vencimiento:

| Días que faltan | Nivel | Qué hacer |
|---|---|---|
| Más de 60 | 🟢 Vigente | Nada |
| 31 a 60 | 🔵 Por avisar | Preparar cotización |
| 16 a 30 | 🟡 Próximo | Enviar propuesta de renovación |
| 8 a 15 | 🟠 Urgente | Dar seguimiento al cliente |
| 1 a 7 | 🔴 Crítico | Cerrar la renovación |
| 0 o menos | ⚫ Vencido | Escalar o marcar como no renovado |

Los días de cada nivel se pueden cambiar por tipo de servicio (por ejemplo, avisar a 90 días para dominios) en Configuración → Umbrales.

Aparte del color, cada servicio tiene un **estado de gestión**: sin contactar, contactado, cotizado, renovado o no renovó. Se cambia desde la ficha del servicio.

## 3. Panel

La pantalla de inicio muestra:

- Cuántos servicios están vencidos y cuántos vencen en 7, 15, 30 y 60 días. Cada cifra incluye las menores (los de 30 días incluyen los de 7 y 15). Al pulsarla se abre la lista.
- El monto por renovar en los próximos 30 días, en soles y en dólares por separado.
- Las alertas activas, con acceso directo para renovar.
- Un gráfico de vencimientos por mes.

## 4. Servicios

- **Buscar y filtrar:** por texto, cliente, tipo, nivel o estado, responsable, estado de gestión y rango de fechas. Los más urgentes aparecen primero.
- **Nuevo servicio:** elige el cliente y el tipo; el formulario explica qué se controla en ese tipo y pide sus datos propios (registrador, servidor, licencias, SLA, alcance…), con un ejemplo en cada campo. La duración se elige con un clic (7 o 15 días; 1, 3 o 6 meses; 1, 2 o 3 años) o con **Otro**, en días o meses, y la fecha de vencimiento se calcula sola. Completa el costo con su moneda y el responsable (quien recibe los avisos). Abajo se ve cuándo llegará el primer aviso.
- **Exportar CSV:** descarga la lista filtrada; abre bien en Excel.

En la ficha de un servicio:

- **Renovar:** propone el nuevo vencimiento sumando el periodo. Puedes cambiar la fecha, el monto y agregar una nota. El servicio vuelve a Vigente y queda una fila en el historial.
- **Mensaje al cliente:** muestra el mensaje ya redactado para el nivel actual (sale de las plantillas). Desde ahí puedes:
  - **✉️ Abrir en correo:** abre tu programa de correo con destinatario, asunto y texto listos.
  - **💬 Enviar por WhatsApp:** abre WhatsApp con el número del cliente y el mensaje. A los celulares de 9 dígitos se les agrega el código 51.
  - **📋 Copiar mensaje:** para pegarlo donde quieras.
  - **Marcar como avisado:** pulsa esto después de enviarlo para que quede registrado.
- **Cancelar servicio:** cuando el cliente lo pide o pasa algo externo. También está como **Cancelar** al lado de Renovar en las listas (Servicios, Panel, ficha del cliente). Pide el motivo: puedes elegir uno rápido (el cliente lo solicitó, cambió de proveedor, falta de pago, motivo externo…) y agregar detalles. Un servicio cancelado deja de generar alertas, su gestión pasa a «No renovó» y se puede reactivar desde su ficha.
- **Eliminar:** solo Administrador. Es preferible cancelar, para conservar el historial.
- Abajo se ven el historial de renovaciones y los avisos registrados.

## 5. Clientes

Lista de clientes con búsqueda. Al abrir uno se ven sus datos de contacto y todos sus servicios. Los datos de contacto (correo y celular) son los que usan los avisos y los botones de correo y WhatsApp: mantenlos actualizados.

Al crear o editar un cliente, el formulario revisa los datos mientras escribes:
- **Documento:** eliges RUC o DNI y escribes el número. Comprueba que tenga 11 u 8 dígitos e indica si el RUC es de empresa o persona natural. Si el dígito verificador no coincide, avisa para que lo revises.
- **Correo:** confirma que recibirá los avisos por correo, o pide revisar el formato.
- **Celular:** indica si se le podrá escribir por WhatsApp. Si es de otro país, agrega el código (+57…).
- **Duplicados:** si ya existe un cliente con el mismo RUC o el mismo nombre, lo muestra con un enlace. Con el mismo RUC no deja guardar.
- Si no tiene correo ni celular, avisa que no se le podrán enviar avisos.

Las **notas internas** solo las ve el equipo; nunca se envían al cliente.

## 6. Alertas

- **Servicios por nivel:** lo que necesita atención, con el botón de mensaje al cliente y la marca de si ya se avisó en el nivel actual.
- **Registro de avisos:** avisos manuales y correos automáticos enviados.
- **Revisión diaria en modo prueba:** mientras no esté activo el envío de correos, aquí se ve a quién le habría llegado cada aviso. Con el selector **Ver avisos de la revisión** eliges una revisión concreta (por defecto la última) o todas.

## 7. Reportes

Elige un periodo y verás:

- Renovaciones registradas, servicios cancelados, tasa de renovación e ingreso recurrente anual. El ingreso anual lleva el costo de cada servicio a 12 meses (S/ 300 cada 3 meses = S/ 1,200); los servicios con duración en días son trabajos puntuales y cuentan una sola vez.
- Renovaciones y cancelaciones por mes.
- Lo que hay por renovar en los próximos 3 meses.
- Ingreso recurrente por tipo de servicio y los clientes con mayor ingreso recurrente (exportables a CSV).

Los montos se muestran siempre separados en soles y dólares.

## 8. Configuración (solo Administrador)

| Pestaña | Para qué |
|---|---|
| **Umbrales** | Días de cada nivel. Arriba, los **tiempos para todos los servicios**: elige una plantilla (Estándar 60/30/15/7, Anticipado 90/60/30/15, Corto 30/15/7/3) o escribe los días y pulsa **Aplicar a todos los tipos**. Abajo, **Personalizar** solo los tipos que necesiten otros tiempos. Los días deben ir de mayor a menor. |
| **Plantillas** | Textos de los mensajes al cliente por nivel. Variables disponibles: `{cliente}`, `{contacto}`, `{servicio}`, `{tipo}`, `{vencimiento}`, `{dias}`, `{monto}`. |
| **Usuarios y roles** | Invitar usuarios, cambiar su rol o desactivarlos. Siempre debe quedar al menos un Administrador. |
| **Envío de avisos** | Ver abajo. |
| **Auditoría** | Quién creó, modificó, renovó o eliminó cada registro y cuándo. |
| **Importación** | Carga masiva de clientes y servicios. Ver abajo. |

### Envío de avisos

1. **Estado actual:** un aviso indica si los correos se envían (verde) o si está en modo prueba (ámbar), y cuándo es la próxima revisión.
2. **¿A quién se avisa?:** marca, para cada momento (60, 30, 15 y 7 días antes, y al vencer), si le llega correo al responsable, a los administradores o al cliente. También el resumen diario para administradores (por defecto, lo que vence en 15 días) y correos que reciben copia de cada aviso.
3. **Activar el envío de correos:** lista de pasos con ✓. Ya está configurado: los avisos salen desde `interkambio@e.agentedepaz.com`. **Volver a modo prueba** deja de enviar correos (útil antes de importar muchos clientes); **Empezar a enviar correos** los reactiva.
4. **Historial de revisiones:** cada revisión diaria y cuántos avisos generó. **Revisar ahora** ejecuta una revisión en el momento; nunca repite avisos ya registrados.

Pulsa **Guardar cambios** después de modificar destinatarios, resumen, copias o remitente.

**Cómo funciona la revisión diaria:** cada mañana a las 8:00 (hora de Lima) revisa los servicios activos; a los que cruzaron un momento de aviso les envía (o, en modo prueba, anota) un aviso a cada destinatario marcado. Cada persona recibe un solo aviso por servicio y momento. Al renovar, el ciclo empieza de nuevo con el nuevo vencimiento.

### Importación

1. Descarga la **plantilla** (CSV) y llénala: una fila por servicio. Los datos del cliente se repiten en cada fila de sus servicios; el sistema los agrupa por razón social o RUC.
2. Sube el archivo (Excel `.xlsx` o CSV).
3. Revisa la **vista previa**: muestra qué clientes y servicios se crearán y los errores por fila (fechas inválidas, tipo desconocido, responsable que no existe…).
4. Si no hay errores, confirma. La carga es todo o nada: si algo falla, no se guarda nada.

Columnas principales: Razón social (obligatoria), RUC, Contacto, Correo, Teléfono, Tipo de servicio, Servicio, Proveedor, Inicio de vigencia, Vencimiento, Periodo, Costo, Moneda, Cantidad, Correo del responsable, y las propias de cada tipo (Servidor, Clave de licencia, N.º de contrato, SLA, Equipos, Alcance, Modalidad). Se aceptan fechas en formato día/mes/año. En **Periodo** se puede escribir un número (meses) o, por ejemplo, «15 días», «6 meses» o «1 año».

Tipos de servicio aceptados (sin importar mayúsculas ni tildes): dominio, hosting, antivirus, mantenimiento, infraestructura, soporte TI, consultoría informática, configuración de firewall, cableado de red, auditoría de ciberseguridad e implementación de VPN.
