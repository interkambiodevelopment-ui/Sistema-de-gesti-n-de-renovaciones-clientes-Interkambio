import { duracionDe, renovacionesPorAno } from './duracion'
/** Cálculos de los reportes para gerencia (funciones puras). */
import { hoyLima, sumarMeses } from './fechas'
import type { Moneda, TipoServicio } from './types'

export interface ServicioReporte {
  id: string
  cliente_id: string
  cliente: string
  tipo: TipoServicio
  costo: number | null
  moneda: Moneda
  periodo_meses: number
  periodo_dias?: number | null
  estado: 'activo' | 'cancelado'
  fecha_vencimiento: string
  cancelado_en: string | null
}

export interface RenovacionReporte {
  servicio_id: string
  fecha: string
  monto: number | null
  moneda: Moneda
}

export type Montos = Record<Moneda, number>
const ceros = (): Montos => ({ PEN: 0, USD: 0 })

/** Fecha (AAAA-MM-DD, Lima) en que se canceló un servicio. */
const fechaCancelacion = (s: ServicioReporte) => (s.cancelado_en ? hoyLima(new Date(s.cancelado_en)) : null)
const enRango = (f: string, desde: string, hasta: string) => f >= desde && f <= hasta

export interface ResumenPeriodo {
  renovaciones: number
  montoRenovado: Montos
  cancelados: number
  montoPerdido: Montos
  /** renovaciones / (renovaciones + cancelados); null si no hubo ninguno. */
  tasaRenovacion: number | null
}

export function resumenPeriodo(renovaciones: RenovacionReporte[], servicios: ServicioReporte[], desde: string, hasta: string): ResumenPeriodo {
  const r = renovaciones.filter((x) => enRango(x.fecha, desde, hasta))
  const montoRenovado = ceros()
  for (const x of r) if (x.monto) montoRenovado[x.moneda] += Number(x.monto)

  const c = servicios.filter((s) => {
    const f = fechaCancelacion(s)
    return s.estado === 'cancelado' && f !== null && enRango(f, desde, hasta)
  })
  const montoPerdido = ceros()
  for (const s of c) if (s.costo) montoPerdido[s.moneda] += Number(s.costo)

  const total = r.length + c.length
  return { renovaciones: r.length, montoRenovado, cancelados: c.length, montoPerdido, tasaRenovacion: total ? r.length / total : null }
}

/** Meses ('AAAA-MM') entre dos fechas, ambos incluidos. */
export function mesesEntre(desde: string, hasta: string): string[] {
  const out: string[] = []
  let m = desde.slice(0, 7) + '-01'
  const fin = hasta.slice(0, 7)
  while (m.slice(0, 7) <= fin && out.length < 120) {
    out.push(m.slice(0, 7))
    m = sumarMeses(m, 1)
  }
  return out
}

export function actividadPorMes(renovaciones: RenovacionReporte[], servicios: ServicioReporte[], desde: string, hasta: string) {
  const meses = mesesEntre(desde, hasta)
  const datos = new Map(meses.map((m) => [m, { mes: m, renovaciones: 0, cancelados: 0 }]))
  for (const r of renovaciones) if (enRango(r.fecha, desde, hasta)) datos.get(r.fecha.slice(0, 7))!.renovaciones++
  for (const s of servicios) {
    const f = fechaCancelacion(s)
    if (s.estado === 'cancelado' && f && enRango(f, desde, hasta)) datos.get(f.slice(0, 7))!.cancelados++
  }
  return meses.map((m) => datos.get(m)!)
}

/**
 * Costo equivalente a 12 meses: un servicio de S/ 300 cada 3 meses = S/ 1,200 al año.
 * Los servicios por días (mantenimientos, soportes puntuales) son trabajos que no
 * se repiten de forma fija: cuentan una sola vez, con su costo tal cual.
 */
export function anualizado(s: Pick<ServicioReporte, 'costo' | 'periodo_meses' | 'periodo_dias'>): number {
  if (!s.costo) return 0
  const duracion = duracionDe({ periodo_meses: s.periodo_meses || 12, periodo_dias: s.periodo_dias })
  return duracion.unidad === 'dias' ? Number(s.costo) : Number(s.costo) * renovacionesPorAno(duracion)
}

export interface FilaAgrupada {
  clave: string
  etiqueta: string
  activos: number
  anual: Montos
}

/** Ingreso recurrente anual de los servicios activos, agrupado. */
export function recurrentePor(servicios: ServicioReporte[], por: 'tipo' | 'cliente'): FilaAgrupada[] {
  const m = new Map<string, FilaAgrupada>()
  for (const s of servicios) {
    if (s.estado !== 'activo') continue
    const clave = por === 'tipo' ? s.tipo : s.cliente_id
    const fila = m.get(clave) ?? { clave, etiqueta: por === 'tipo' ? s.tipo : s.cliente, activos: 0, anual: ceros() }
    fila.activos++
    fila.anual[s.moneda] += anualizado(s)
    m.set(clave, fila)
  }
  return [...m.values()].sort((a, b) => b.anual.PEN + b.anual.USD - (a.anual.PEN + a.anual.USD))
}

/** Montos por renovar en los próximos meses (servicios activos por vencimiento). */
export function proyeccion(servicios: ServicioReporte[], hoy: string, meses = 3) {
  const lista = mesesEntre(hoy, sumarMeses(hoy, meses - 1))
  const datos = new Map(lista.map((m) => [m, { mes: m, servicios: 0, monto: ceros() }]))
  for (const s of servicios) {
    if (s.estado !== 'activo' || s.fecha_vencimiento < hoy) continue
    const d = datos.get(s.fecha_vencimiento.slice(0, 7))
    if (!d) continue
    d.servicios++
    if (s.costo) d.monto[s.moneda] += Number(s.costo)
  }
  return lista.map((m) => datos.get(m)!)
}
