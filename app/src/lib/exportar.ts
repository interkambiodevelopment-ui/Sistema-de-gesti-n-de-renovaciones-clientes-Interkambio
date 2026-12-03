import { duracionDe, textoDuracion } from './duracion'
import { etiquetaGestion, etiquetaTipo, NIVELES } from './catalogos'
import { descargarCsv } from './csv'
import { formatoFecha, hoyLima } from './fechas'
import type { ServicioVista } from './types'

export function exportarServicios(servicios: ServicioVista[], nombre = 'servicios') {
  descargarCsv(`${nombre}_${hoyLima()}.csv`, servicios, [
    { titulo: 'Cliente', valor: (s) => s.cliente },
    { titulo: 'Tipo', valor: (s) => etiquetaTipo(s.tipo) },
    { titulo: 'Servicio', valor: (s) => s.nombre },
    { titulo: 'Proveedor', valor: (s) => s.proveedor },
    { titulo: 'Inicio', valor: (s) => formatoFecha(s.fecha_inicio) },
    { titulo: 'Vencimiento', valor: (s) => formatoFecha(s.fecha_vencimiento) },
    { titulo: 'Días restantes', valor: (s) => (s.estado === 'activo' ? s.dias_restantes : '') },
    { titulo: 'Nivel', valor: (s) => NIVELES[s.nivel].etiqueta },
    { titulo: 'Periodo', valor: (s) => textoDuracion(duracionDe(s)) },
    { titulo: 'Costo', valor: (s) => (s.costo != null ? Number(s.costo).toFixed(2) : '') },
    { titulo: 'Moneda', valor: (s) => s.moneda },
    { titulo: 'Cantidad', valor: (s) => s.cantidad },
    { titulo: 'Responsable', valor: (s) => s.responsable },
    { titulo: 'Estado', valor: (s) => (s.estado === 'activo' ? 'Activo' : 'Cancelado') },
    { titulo: 'Gestión', valor: (s) => etiquetaGestion(s.gestion) },
    { titulo: 'Motivo de cancelación', valor: (s) => s.motivo_cancelacion },
  ])
}
