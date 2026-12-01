export interface ColumnaCsv<T> {
  titulo: string
  valor: (fila: T) => string | number | null | undefined
}

function escapar(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return ''
  const s = String(v)
  return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** CSV con BOM UTF-8 para que Excel muestre bien tildes y ñ (RF-14). */
export function generarCsv<T>(filas: T[], columnas: ColumnaCsv<T>[]): string {
  const cabecera = columnas.map((c) => escapar(c.titulo)).join(',')
  const cuerpo = filas.map((f) => columnas.map((c) => escapar(c.valor(f))).join(','))
  return '﻿' + [cabecera, ...cuerpo].join('\r\n')
}

export function descargarCsv<T>(nombreArchivo: string, filas: T[], columnas: ColumnaCsv<T>[]): void {
  const blob = new Blob([generarCsv(filas, columnas)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombreArchivo
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
