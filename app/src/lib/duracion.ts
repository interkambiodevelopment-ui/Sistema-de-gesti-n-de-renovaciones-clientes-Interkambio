/**
 * Duración de un servicio, en días o en meses.
 * En la base de datos: periodo_dias (si tiene valor) o periodo_meses.
 */
import { sumarDias, sumarMeses } from './fechas'

export type Unidad = 'dias' | 'meses'
export interface Duracion {
  cantidad: number
  unidad: Unidad
}

export const LIMITES: Record<Unidad, number> = { dias: 365, meses: 120 }

/** Duraciones frecuentes para elegir con un clic. */
export const DURACIONES_COMUNES: Duracion[] = [
  { cantidad: 7, unidad: 'dias' },
  { cantidad: 15, unidad: 'dias' },
  { cantidad: 1, unidad: 'meses' },
  { cantidad: 3, unidad: 'meses' },
  { cantidad: 6, unidad: 'meses' },
  { cantidad: 12, unidad: 'meses' },
  { cantidad: 24, unidad: 'meses' },
  { cantidad: 36, unidad: 'meses' },
]

export const duracionDe = (s: { periodo_meses: number; periodo_dias?: number | null }): Duracion =>
  s.periodo_dias ? { cantidad: s.periodo_dias, unidad: 'dias' } : { cantidad: s.periodo_meses, unidad: 'meses' }

export const mismaDuracion = (a: Duracion, b: Duracion) => a.cantidad === b.cantidad && a.unidad === b.unidad

/** "15 días", "1 mes", "6 meses", "1 año", "3 años" */
export function textoDuracion(d: Duracion): string {
  const n = d.cantidad
  if (d.unidad === 'dias') return `${n} día${n === 1 ? '' : 's'}`
  if (n % 12 === 0) return `${n / 12} año${n === 12 ? '' : 's'}`
  return `${n} mes${n === 1 ? '' : 'es'}`
}

export const sumarDuracion = (fecha: string, d: Duracion) => (d.unidad === 'dias' ? sumarDias(fecha, d.cantidad) : sumarMeses(fecha, d.cantidad))

/** Columnas de la base de datos para guardar la duración. */
export const columnasDuracion = (d: Duracion): { periodo_dias: number | null; periodo_meses: number } =>
  d.unidad === 'dias' ? { periodo_dias: d.cantidad, periodo_meses: 1 } : { periodo_dias: null, periodo_meses: d.cantidad }

/** Devuelve un mensaje de error o null. */
export function validarDuracion(d: Duracion): string | null {
  if (!Number.isInteger(d.cantidad) || d.cantidad < 1 || d.cantidad > LIMITES[d.unidad])
    return d.unidad === 'dias' ? 'La duración debe estar entre 1 y 365 días.' : 'La duración debe estar entre 1 y 120 meses.'
  return null
}

/**
 * Lee una duración escrita en una celda: "12" (meses), "15 días", "3 meses",
 * "1 año", "2 años", "1 semana". Devuelve null si no se entiende.
 */
export function leerDuracion(valor: string | number | null | undefined): Duracion | null {
  if (typeof valor === 'number') return Number.isInteger(valor) ? { cantidad: valor, unidad: 'meses' } : null
  const t = String(valor ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
  const m = /^(\d+)\s*([a-z]*)$/.exec(t)
  if (!m) return null
  const n = Number(m[1])
  const u = m[2]
  if (!u || /^mes(es)?$|^m$/.test(u)) return { cantidad: n, unidad: 'meses' }
  if (/^dias?$|^d$/.test(u)) return { cantidad: n, unidad: 'dias' }
  if (/^anos?$|^a$/.test(u)) return { cantidad: n * 12, unidad: 'meses' }
  if (/^semanas?$/.test(u)) return { cantidad: n * 7, unidad: 'dias' }
  return null
}

/** Veces que se renueva en un año (para anualizar ingresos). */
export const renovacionesPorAno = (d: Duracion) => (d.unidad === 'dias' ? 365 / d.cantidad : 12 / d.cantidad)
