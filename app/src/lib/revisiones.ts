/**
 * Asigna cada aviso simulado a la revisión que lo generó.
 * La revisión se registra al terminar, así que su aviso es anterior a ella y
 * posterior a la revisión previa: le corresponde la primera revisión cuya hora
 * es igual o posterior a la del aviso. Los que no encajan (revisión en curso o
 * que no llegó a registrarse) quedan con la clave null.
 */
export function agruparPorRevision<A extends { simulado_en: string }, R extends { id: string; ejecutada_en: string }>(
  avisos: A[],
  revisiones: R[],
): Map<string | null, A[]> {
  const orden = [...revisiones].sort((a, b) => Date.parse(a.ejecutada_en) - Date.parse(b.ejecutada_en))
  const grupos = new Map<string | null, A[]>()
  for (const a of avisos) {
    const t = Date.parse(a.simulado_en)
    const r = orden.find((x) => Date.parse(x.ejecutada_en) >= t)
    const clave = r?.id ?? null
    grupos.set(clave, [...(grupos.get(clave) ?? []), a])
  }
  return grupos
}
