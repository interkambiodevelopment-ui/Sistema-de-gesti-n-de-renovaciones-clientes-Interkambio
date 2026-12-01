import type { EstadoGestion, Moneda, Nivel, ServicioVista, TipoServicio } from './types'

export interface Filtros {
  texto: string
  cliente: string
  tipo: TipoServicio | ''
  /** 'activo' | 'cancelado' | un nivel de alerta | '' */
  estado: string
  responsable: string
  gestion: EstadoGestion | ''
  desde: string
  hasta: string
  /** Vencen en los próximos N días (incluye vencidos si es 'vencidos'). */
  dias: string
}

export const FILTROS_VACIOS: Filtros = {
  texto: '',
  cliente: '',
  tipo: '',
  estado: '',
  responsable: '',
  gestion: '',
  desde: '',
  hasta: '',
  dias: '',
}

const NIVELES_VALIDOS: Nivel[] = ['vigente', 'por_avisar', 'proximo', 'urgente', 'critico', 'vencido', 'cancelado']

/** Búsqueda y filtros por cliente, tipo, estado, responsable y rango de fechas (RF-07). */
export function filtrarServicios(servicios: ServicioVista[], f: Filtros): ServicioVista[] {
  const texto = f.texto.trim().toLowerCase()
  return servicios.filter((s) => {
    if (texto) {
      const enTexto = [s.nombre, s.cliente, s.proveedor ?? '', s.responsable ?? ''].some((v) => v.toLowerCase().includes(texto))
      if (!enTexto) return false
    }
    if (f.cliente && s.cliente_id !== f.cliente) return false
    if (f.tipo && s.tipo !== f.tipo) return false
    if (f.estado) {
      if (f.estado === 'activo' || f.estado === 'cancelado') {
        if (s.estado !== f.estado) return false
      } else if (NIVELES_VALIDOS.includes(f.estado as Nivel) && s.nivel !== f.estado) {
        return false
      }
    }
    if (f.responsable === 'sin_asignar' ? s.responsable_id !== null : f.responsable && s.responsable_id !== f.responsable) return false
    if (f.gestion && s.gestion !== f.gestion) return false
    if (f.desde && s.fecha_vencimiento < f.desde) return false
    if (f.hasta && s.fecha_vencimiento > f.hasta) return false
    if (f.dias) {
      if (s.estado !== 'activo') return false
      if (f.dias === 'vencidos') {
        if (s.dias_restantes > 0) return false
      } else {
        const n = Number(f.dias)
        if (s.dias_restantes < 1 || s.dias_restantes > n) return false
      }
    }
    return true
  })
}

/** Ordena por urgencia: vencidos primero, luego por días restantes; cancelados al final. */
export function ordenarPorUrgencia(servicios: ServicioVista[]): ServicioVista[] {
  return [...servicios].sort((a, b) => {
    if (a.estado !== b.estado) return a.estado === 'activo' ? -1 : 1
    return a.dias_restantes - b.dias_restantes
  })
}

export interface Indicadores {
  /** Servicios activos que vencen en 1..N días (acumulado). */
  vencenEn: Record<7 | 15 | 30 | 60, number>
  /** Activos con 0 días o menos. */
  vencidos: number
  /** Monto por renovar: activos con 30 días o menos (incluye vencidos), por moneda. */
  montoPorRenovar: Record<Moneda, number>
  activos: number
}

export function calcularIndicadores(servicios: ServicioVista[]): Indicadores {
  const activos = servicios.filter((s) => s.estado === 'activo')
  const vencenEn = { 7: 0, 15: 0, 30: 0, 60: 0 } as Record<7 | 15 | 30 | 60, number>
  const montoPorRenovar: Record<Moneda, number> = { PEN: 0, USD: 0 }
  let vencidos = 0
  for (const s of activos) {
    const d = s.dias_restantes
    if (d <= 0) vencidos++
    for (const n of [7, 15, 30, 60] as const) if (d >= 1 && d <= n) vencenEn[n]++
    if (d <= 30 && s.costo) montoPorRenovar[s.moneda] += Number(s.costo)
  }
  return { vencenEn, vencidos, montoPorRenovar, activos: activos.length }
}

/** Cantidad de servicios activos que vencen en cada uno de los próximos `meses` meses. */
export function vencimientosPorMes(servicios: ServicioVista[], hoy: string, meses = 12): { mes: string; cantidad: number }[] {
  const [a, m] = hoy.split('-').map(Number)
  const claves = Array.from({ length: meses }, (_, i) => {
    const t = a * 12 + (m - 1) + i
    return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
  })
  const conteo = new Map(claves.map((k) => [k, 0]))
  for (const s of servicios) {
    if (s.estado !== 'activo') continue
    const k = s.fecha_vencimiento.slice(0, 7)
    if (conteo.has(k)) conteo.set(k, conteo.get(k)! + 1)
  }
  return claves.map((mes) => ({ mes, cantidad: conteo.get(mes)! }))
}
