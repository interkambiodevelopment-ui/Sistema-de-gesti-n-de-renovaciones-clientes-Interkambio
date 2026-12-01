import type { Moneda } from './types'

const SIMBOLO: Record<Moneda, string> = { PEN: 'S/', USD: 'US$' }

/** S/ 1,234.50 · US$ 89.00 */
export function formatoMonto(monto: number | null | undefined, moneda: Moneda): string {
  if (monto === null || monto === undefined) return '—'
  const n = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(monto))
  return `${SIMBOLO[moneda]} ${n}`
}
