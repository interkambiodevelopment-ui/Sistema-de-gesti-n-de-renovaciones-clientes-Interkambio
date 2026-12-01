import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const clave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

// Tipo de enlace de correo (invitación o recuperación). Se lee antes de crear el
// cliente porque supabase-js limpia el hash de la URL al procesar la sesión.
export const tipoEnlaceCorreo = new URLSearchParams(window.location.hash.slice(1)).get('type')

export const supabaseConfigurado = Boolean(url && clave)

export const supabase = createClient(url ?? 'http://localhost', clave ?? 'sin-configurar', {
  auth: { persistSession: true, autoRefreshToken: true },
})

/** Traduce los errores más comunes de Supabase/PostgreSQL a español. */
export function mensajeError(error: unknown): string {
  const e = error as { message?: string; code?: string } | null
  if (!e) return 'Error desconocido'
  const msg = e.message ?? String(error)
  if (e.code === '42501' || /row-level security/i.test(msg)) return 'No tienes permiso para realizar esta acción.'
  if (e.code === '23505') return 'Ya existe un registro con esos datos (por ejemplo, el mismo RUC).'
  if (e.code === '23503') return 'El registro está relacionado con otros datos y no se puede completar la acción.'
  if (/servicios_cancelacion_con_motivo/.test(msg)) return 'Para cancelar un servicio debes indicar el motivo.'
  if (/servicios_fechas_validas/.test(msg)) return 'La fecha de inicio no puede ser posterior al vencimiento.'
  if (/configuracion_umbrales_validos/.test(msg)) return 'Los umbrales deben ser 4 números mayores que 0, de mayor a menor.'
  if (/Invalid login credentials/i.test(msg)) return 'Correo o contraseña incorrectos.'
  if (/Email not confirmed/i.test(msg)) return 'Debes confirmar tu correo antes de ingresar.'
  return msg
}
