/** Validaciones de datos de clientes (Perú). */

export type ResultadoDocumento =
  | { estado: 'vacio' }
  | { estado: 'ruc'; tipo: string }
  | { estado: 'dni' }
  /** grave: el formato es imposible (se impide guardar); si no, solo se avisa. */
  | { estado: 'invalido'; motivo: string; grave: boolean }

const PREFIJOS_RUC: Record<string, string> = {
  '10': 'persona natural',
  '15': 'persona natural no domiciliada',
  '17': 'persona natural no domiciliada',
  '20': 'empresa',
}

/** Dígito verificador del RUC (módulo 11). */
export function rucValido(ruc: string): boolean {
  if (!/^\d{11}$/.test(ruc)) return false
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
  const suma = pesos.reduce((acc, p, i) => acc + p * Number(ruc[i]), 0)
  const resto = 11 - (suma % 11)
  const digito = resto === 10 ? 0 : resto === 11 ? 1 : resto
  return digito === Number(ruc[10])
}

/** Reconoce un RUC (11 dígitos) o un DNI (8 dígitos). */
export function revisarDocumento(valor: string): ResultadoDocumento {
  const d = valor.replace(/[\s.-]/g, '')
  if (!d) return { estado: 'vacio' }
  if (!/^\d+$/.test(d)) return { estado: 'invalido', motivo: 'Solo debe tener números.', grave: true }
  if (d.length === 8) return { estado: 'dni' }
  if (d.length !== 11) return { estado: 'invalido', motivo: `Tiene ${d.length} dígitos: el RUC tiene 11 y el DNI 8.`, grave: true }
  const tipo = PREFIJOS_RUC[d.slice(0, 2)]
  if (!tipo) return { estado: 'invalido', motivo: 'Un RUC suele empezar con 10, 15, 17 o 20: revisa que esté bien escrito.', grave: false }
  if (!rucValido(d)) return { estado: 'invalido', motivo: 'El dígito verificador no coincide: revisa que esté bien escrito.', grave: false }
  return { estado: 'ruc', tipo }
}

export type TipoDocumento = 'ruc' | 'dni'

/** Tipo de un documento ya guardado: 8 dígitos es DNI; lo demás, RUC. */
export const tipoDocumentoDe = (valor: string | null | undefined): TipoDocumento => (valor?.replace(/[\s.-]/g, '').length === 8 ? 'dni' : 'ruc')

/** Revisa el número según el tipo elegido en el formulario. */
export function revisarDocumentoComo(tipo: TipoDocumento, valor: string): ResultadoDocumento {
  const d = valor.replace(/[\s.-]/g, '')
  if (!d) return { estado: 'vacio' }
  if (!/^\d+$/.test(d)) return { estado: 'invalido', motivo: 'Solo debe tener números.', grave: true }
  if (tipo === 'dni') return d.length === 8 ? { estado: 'dni' } : { estado: 'invalido', motivo: `El DNI tiene 8 dígitos (escribiste ${d.length}).`, grave: true }
  if (d.length !== 11) return { estado: 'invalido', motivo: `El RUC tiene 11 dígitos (escribiste ${d.length}).`, grave: true }
  return revisarDocumento(d)
}

export const correoValido = (c: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.trim())

/** Para comparar nombres de clientes: sin tildes, mayúsculas, puntos ni "S.A.C.", "E.I.R.L.", etc. */
export function nombreComparable(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[.,]/g, '')
    .replace(/\b(s ?a ?c|s ?a ?a|s ?a|e ?i ?r ?l|s ?r ?l|s ?c ?r ?l)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}
