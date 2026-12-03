import type { EstadoGestion, Moneda, Nivel, TipoServicio } from './types'

export const TIPOS: { valor: TipoServicio; etiqueta: string }[] = [
  { valor: 'dominio', etiqueta: 'Dominio' },
  { valor: 'hosting', etiqueta: 'Hosting' },
  { valor: 'antivirus', etiqueta: 'Antivirus' },
  { valor: 'mantenimiento', etiqueta: 'Mantenimiento' },
  { valor: 'infraestructura', etiqueta: 'Infraestructura' },
  { valor: 'soporte_ti', etiqueta: 'Soporte TI (presencial / remoto)' },
  { valor: 'consultoria', etiqueta: 'Consultoría informática' },
  { valor: 'firewall', etiqueta: 'Configuración de firewall' },
  { valor: 'cableado', etiqueta: 'Cableado de red' },
  { valor: 'auditoria_seguridad', etiqueta: 'Auditoría de ciberseguridad' },
  { valor: 'vpn', etiqueta: 'Implementación de VPN' },
]

export const etiquetaTipo = (t: TipoServicio) => TIPOS.find((x) => x.valor === t)?.etiqueta ?? t

export const GESTIONES: { valor: EstadoGestion; etiqueta: string }[] = [
  { valor: 'sin_contactar', etiqueta: 'Sin contactar' },
  { valor: 'contactado', etiqueta: 'Contactado' },
  { valor: 'cotizado', etiqueta: 'Cotizado' },
  { valor: 'renovado', etiqueta: 'Renovado' },
  { valor: 'no_renovo', etiqueta: 'No renovó' },
]

export const etiquetaGestion = (g: EstadoGestion) => GESTIONES.find((x) => x.valor === g)?.etiqueta ?? g

export const MONEDAS: { valor: Moneda; etiqueta: string }[] = [
  { valor: 'PEN', etiqueta: 'Soles (S/)' },
  { valor: 'USD', etiqueta: 'Dólares (US$)' },
]

interface InfoNivel {
  etiqueta: string
  color: string
  /** Clases del badge: fondo, texto y borde. */
  badge: string
  /** Clase del punto/barra lateral. */
  punto: string
  accion: string
  orden: number
}

/** Niveles de alerta de la sección 7 del documento. */
export const NIVELES: Record<Nivel, InfoNivel> = {
  vencido: {
    etiqueta: 'Vencido',
    color: 'Negro',
    badge: 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100',
    punto: 'bg-slate-900 dark:bg-slate-100',
    accion: 'Escalar o marcar como no renovado',
    orden: 0,
  },
  critico: {
    etiqueta: 'Crítico',
    color: 'Rojo',
    badge: 'bg-red-100 text-red-800 border-red-300 dark:bg-red-950 dark:text-red-200 dark:border-red-800',
    punto: 'bg-red-600',
    accion: 'Cerrar la renovación',
    orden: 1,
  },
  urgente: {
    etiqueta: 'Urgente',
    color: 'Naranja',
    badge: 'bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-950 dark:text-orange-200 dark:border-orange-800',
    punto: 'bg-orange-500',
    accion: 'Dar seguimiento al cliente',
    orden: 2,
  },
  proximo: {
    etiqueta: 'Próximo',
    color: 'Amarillo',
    badge: 'bg-yellow-100 text-yellow-900 border-yellow-300 dark:bg-yellow-950 dark:text-yellow-200 dark:border-yellow-800',
    punto: 'bg-yellow-400',
    accion: 'Enviar propuesta de renovación',
    orden: 3,
  },
  por_avisar: {
    etiqueta: 'Por avisar',
    color: 'Azul',
    badge: 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950 dark:text-blue-200 dark:border-blue-800',
    punto: 'bg-blue-600',
    accion: 'Preparar cotización',
    orden: 4,
  },
  vigente: {
    etiqueta: 'Vigente',
    color: 'Verde',
    badge: 'bg-green-100 text-green-800 border-green-300 dark:bg-green-950 dark:text-green-200 dark:border-green-800',
    punto: 'bg-green-600',
    accion: 'Ninguna',
    orden: 5,
  },
  cancelado: {
    etiqueta: 'Cancelado',
    color: 'Gris',
    badge: 'bg-slate-100 text-slate-500 border-slate-300 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
    punto: 'bg-slate-400',
    accion: 'Ninguna',
    orden: 6,
  },
}

export const NIVELES_CON_ALERTA: Nivel[] = ['vencido', 'critico', 'urgente', 'proximo', 'por_avisar']

/** Umbral del nivel (para el registro de avisos): 60/30/15/7, 0 hoy, -1 vencido. */
export function umbralDeNivel(nivel: Nivel, dias: number, umbrales: number[]): number | null {
  switch (nivel) {
    case 'por_avisar':
      return umbrales[0]
    case 'proximo':
      return umbrales[1]
    case 'urgente':
      return umbrales[2]
    case 'critico':
      return umbrales[3]
    case 'vencido':
      return dias === 0 ? 0 : -1
    default:
      return null
  }
}

/** Texto de días restantes: "en 5 días", "vence hoy", "hace 3 días". */
export function textoDias(dias: number, nivel?: Nivel): string {
  if (nivel === 'cancelado') return '—'
  if (dias === 0) return 'Vence hoy'
  if (dias === 1) return '1 día'
  if (dias > 0) return `${dias} días`
  if (dias === -1) return '1 día de atraso'
  return `${-dias} días de atraso`
}
