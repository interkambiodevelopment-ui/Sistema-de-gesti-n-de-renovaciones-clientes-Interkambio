import { etiquetaTipo } from './catalogos'
import { formatoFecha } from './fechas'
import { formatoMonto } from './formato'
import type { ServicioVista } from './types'

export const VARIABLES_PLANTILLA = [
  { clave: '{cliente}', descripcion: 'Razón social del cliente' },
  { clave: '{contacto}', descripcion: 'Persona de contacto' },
  { clave: '{servicio}', descripcion: 'Nombre del servicio' },
  { clave: '{tipo}', descripcion: 'Tipo de servicio' },
  { clave: '{vencimiento}', descripcion: 'Fecha de vencimiento (dd/mm/aaaa)' },
  { clave: '{dias}', descripcion: 'Días restantes' },
  { clave: '{monto}', descripcion: 'Costo de renovación con moneda' },
] as const

/** Reemplaza las variables {cliente}, {servicio}, etc. con los datos del servicio. */
export function aplicarPlantilla(texto: string, s: ServicioVista): string {
  const valores: Record<string, string> = {
    '{cliente}': s.cliente,
    '{contacto}': s.cliente_contacto || s.cliente,
    '{servicio}': s.nombre,
    '{tipo}': etiquetaTipo(s.tipo).toLowerCase(),
    '{vencimiento}': formatoFecha(s.fecha_vencimiento),
    '{dias}': String(Math.max(s.dias_restantes, 0)),
    '{monto}': formatoMonto(s.costo, s.moneda),
  }
  return texto.replace(/\{(cliente|contacto|servicio|tipo|vencimiento|dias|monto)\}/g, (m) => valores[m] ?? m)
}
