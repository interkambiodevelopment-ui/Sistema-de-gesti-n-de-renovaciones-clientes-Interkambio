import { umbralDeNivel } from './catalogos'
import { mensajeError, supabase } from './supabase'
import type { ServicioVista } from './types'

/**
 * Registra que se avisó al cliente manualmente (mensaje copiado y enviado).
 * Si ya existía el aviso para ese vencimiento y umbral, no lo duplica.
 * Devuelve un mensaje de error o null.
 */
export async function registrarAvisoManual(s: ServicioVista): Promise<string | null> {
  const umbral = umbralDeNivel(s.nivel, s.dias_restantes, s.umbrales)
  if (umbral === null) return null
  const { error } = await supabase.from('alertas_enviadas').insert({
    servicio_id: s.id,
    vencimiento: s.fecha_vencimiento,
    umbral,
    canal: 'manual',
    destinatario: s.cliente_correo || s.cliente_contacto || s.cliente,
  })
  if (error && error.code !== '23505') return mensajeError(error)
  if (s.gestion === 'sin_contactar') {
    const { error: err } = await supabase.from('servicios').update({ gestion: 'contactado' }).eq('id', s.id)
    if (err) return mensajeError(err)
  }
  return null
}
