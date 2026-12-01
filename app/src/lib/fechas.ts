/**
 * Fechas de calendario como texto 'AAAA-MM-DD', sin horas, para evitar
 * desfases por zona horaria (RNF-06). "Hoy" siempre es hoy en Lima.
 */

const ZONA_LIMA = 'America/Lima'

/** Fecha de hoy en Lima, como 'AAAA-MM-DD'. */
export function hoyLima(ahora: Date = new Date()): string {
  // en-CA da el formato AAAA-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_LIMA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ahora)
}

function partes(fecha: string): [number, number, number] {
  const [a, m, d] = fecha.split('-').map(Number)
  return [a, m, d]
}

function aTexto(a: number, m: number, d: number): string {
  return `${String(a).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

function diasDelMes(a: number, m: number): number {
  return new Date(Date.UTC(a, m, 0)).getUTCDate()
}

/**
 * Suma meses respetando el fin de mes: 31/01 + 1 mes = 28/02 (o 29/02).
 * Se usa para proponer el nuevo vencimiento al renovar.
 */
export function sumarMeses(fecha: string, meses: number): string {
  const [a, m, d] = partes(fecha)
  const total = a * 12 + (m - 1) + meses
  const na = Math.floor(total / 12)
  const nm = (total % 12) + 1
  return aTexto(na, nm, Math.min(d, diasDelMes(na, nm)))
}

export function sumarDias(fecha: string, dias: number): string {
  const [a, m, d] = partes(fecha)
  const t = new Date(Date.UTC(a, m - 1, d + dias))
  return aTexto(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate())
}

/** Días de calendario entre dos fechas (b - a). */
export function diferenciaDias(a: string, b: string): number {
  const [a1, m1, d1] = partes(a)
  const [a2, m2, d2] = partes(b)
  return Math.round((Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86_400_000)
}

/** 'AAAA-MM-DD' → 'DD/MM/AAAA' */
export function formatoFecha(fecha: string | null | undefined): string {
  if (!fecha) return '—'
  const [a, m, d] = fecha.slice(0, 10).split('-')
  return `${d}/${m}/${a}`
}

/** Fecha y hora en Lima, formato día/mes/año. */
export function formatoFechaHora(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('es-PE', {
    timeZone: ZONA_LIMA,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** 'AAAA-MM' → 'ene 2027' */
export function etiquetaMes(clave: string): string {
  const [a, m] = clave.split('-').map(Number)
  return `${MESES[m - 1]} ${a}`
}
