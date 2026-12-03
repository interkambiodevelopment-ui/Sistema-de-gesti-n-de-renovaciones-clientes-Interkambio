/** Juegos de umbrales listos para usar: días antes del vencimiento para Por avisar, Próximo, Urgente y Crítico. */
export const PLANTILLAS_UMBRALES: { nombre: string; descripcion: string; valores: number[] }[] = [
  { nombre: 'Estándar', descripcion: 'El de la especificación', valores: [60, 30, 15, 7] },
  { nombre: 'Anticipado', descripcion: 'Para dominios o contratos grandes', valores: [90, 60, 30, 15] },
  { nombre: 'Corto', descripcion: 'Servicios que se renuevan rápido', valores: [30, 15, 7, 3] },
]

export const mismosUmbrales = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i])

/**
 * Umbrales "generales": el juego que usan más tipos de servicio.
 * Con empate gana el que aparece primero. Sin datos, el estándar.
 */
export function umbralGeneral(configs: { umbrales: number[] }[]): number[] {
  const cuenta = new Map<string, { valores: number[]; n: number }>()
  for (const c of configs) {
    const clave = c.umbrales.join(',')
    const actual = cuenta.get(clave)
    if (actual) actual.n++
    else cuenta.set(clave, { valores: c.umbrales, n: 1 })
  }
  let mejor: { valores: number[]; n: number } | null = null
  for (const v of cuenta.values()) if (!mejor || v.n > mejor.n) mejor = v
  return mejor?.valores ?? PLANTILLAS_UMBRALES[0].valores
}

/** Devuelve un mensaje de error o null si los 4 valores son válidos. */
export function validarUmbrales(valores: (string | number)[]): string | null {
  const n = valores.map((v) => Number(v))
  if (n.length !== 4 || n.some((v) => !Number.isInteger(v) || v < 1 || v > 365)) return 'Cada valor debe ser un número entero de días entre 1 y 365.'
  for (let i = 1; i < 4; i++) if (n[i] >= n[i - 1]) return 'Los días deben ir de mayor a menor (por ejemplo 60, 30, 15, 7).'
  return null
}

/** "60, 30, 15 y 7 días antes" */
export function textoUmbrales(valores: number[]): string {
  return `${valores.slice(0, -1).join(', ')} y ${valores[valores.length - 1]} días antes`
}
