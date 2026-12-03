import { useState } from 'react'
import { useConsulta } from '../../lib/datos'
import { hoyLima } from '../../lib/fechas'
import { interpretarTabla, leerCsv, plantillaCsv, validarImportacion, type Celda, type ResultadoValidacion, type Tabla } from '../../lib/importacion'
import { mensajeError, supabase } from '../../lib/supabase'
import type { Cliente, Perfil, Servicio } from '../../lib/types'
import { Boton, MensajeError } from '../ui'

const ESTADO = {
  nuevo: { etiqueta: 'Nuevo', clase: 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200' },
  existente: { etiqueta: 'Cliente existente', clase: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200' },
  omitida: { etiqueta: 'Se omite', clase: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400' },
  error: { etiqueta: 'Error', clase: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200' },
} as const

function descargarPlantilla() {
  const blob = new Blob([plantillaCsv()], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'plantilla_importacion_renovaciones.csv'
  a.click()
  URL.revokeObjectURL(url)
}

async function leerArchivo(archivo: File): Promise<Celda[][]> {
  if (/\.xlsx$/i.test(archivo.name)) {
    // Se carga solo al subir un Excel, para no agrandar el resto de la app
    const { readSheet } = await import('read-excel-file/browser')
    return (await readSheet(archivo)) as Celda[][]
  }
  if (/\.(csv|txt)$/i.test(archivo.name)) return leerCsv(await archivo.text())
  throw new Error('Formato no soportado. Usa un archivo .xlsx o .csv (si es .xls, guárdalo como .xlsx desde Excel).')
}

/** Importación masiva desde Excel o CSV (RF-17, solo Administrador). */
export function Importacion() {
  const clientes = useConsulta(() => supabase.from('clientes').select('id, razon_social, ruc').returns<Pick<Cliente, 'id' | 'razon_social' | 'ruc'>[]>())
  const servicios = useConsulta(() => supabase.from('servicios').select('cliente_id, tipo, nombre').returns<Pick<Servicio, 'cliente_id' | 'tipo' | 'nombre'>[]>())
  const perfiles = useConsulta(() => supabase.from('perfiles').select('id, correo, activo').returns<Pick<Perfil, 'id' | 'correo' | 'activo'>[]>())

  const [archivo, setArchivo] = useState<string | null>(null)
  const [tabla, setTabla] = useState<Tabla | null>(null)
  const [validacion, setValidacion] = useState<ResultadoValidacion | null>(null)
  const [soloProblemas, setSoloProblemas] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [importando, setImportando] = useState(false)
  const [listo, setListo] = useState<string | null>(null)

  const contextoListo = !!(clientes.datos && servicios.datos && perfiles.datos)

  async function seleccionar(f: File | undefined) {
    setError(null)
    setListo(null)
    setTabla(null)
    setValidacion(null)
    if (!f) return
    setArchivo(f.name)
    try {
      const t = interpretarTabla(await leerArchivo(f))
      setTabla(t)
      if (t.faltantes.length) return setError(`Faltan columnas obligatorias: ${t.faltantes.join(', ')}. Usa la plantilla.`)
      if (!t.filas.length) return setError('El archivo no tiene filas con datos.')
      setValidacion(validarImportacion(t.filas, { clientes: clientes.datos ?? [], servicios: servicios.datos ?? [], perfiles: perfiles.datos ?? [] }))
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function importar() {
    if (!validacion) return
    setError(null)
    setImportando(true)
    const { data, error: err } = await supabase.rpc('importar_datos', { p_clientes: validacion.clientes })
    setImportando(false)
    if (err) return setError(mensajeError(err))
    setListo(`Se importaron ${data.clientes} cliente(s) nuevo(s) y ${data.servicios} servicio(s).`)
    setValidacion(null)
    setTabla(null)
    clientes.recargar()
    servicios.recargar()
  }

  const r = validacion?.resumen
  const filas = (validacion?.filas ?? []).filter((f) => !soloProblemas || f.estado === 'error' || f.estado === 'omitida' || f.avisos.length)
  const hayAlgo = !!r && (r.clientesNuevos > 0 || r.servicios > 0)

  return (
    <div className="space-y-4">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-300">
        <li>
          Descarga la plantilla y llénala en Excel: <strong>una fila por servicio</strong>. Repite los datos del cliente en cada fila de sus servicios; si un cliente no
          tiene servicios, deja vacías las columnas del servicio.
        </li>
        <li>Guarda como .xlsx o .csv y súbela aquí. Nada se guarda hasta que confirmes.</li>
        <li>Revisa la vista previa: las filas con error no se importan; los servicios que ya existen se omiten.</li>
      </ol>

      <div className="flex flex-wrap items-center gap-2">
        <Boton variante="secundario" onClick={descargarPlantilla}>
          Descargar plantilla
        </Boton>
        <label
          className={`inline-flex cursor-pointer items-center rounded-md bg-blue-700 px-3 py-2 text-sm font-medium text-white hover:bg-blue-800 ${contextoListo ? '' : 'pointer-events-none opacity-50'}`}
        >
          Subir archivo…
          <input
            type="file"
            accept=".xlsx,.csv,.txt"
            className="sr-only"
            onChange={(e) => {
              seleccionar(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </label>
        {archivo && <span className="text-sm text-slate-500">{archivo}</span>}
      </div>

      <details className="text-xs text-slate-600 dark:text-slate-400">
        <summary className="cursor-pointer">Formatos aceptados</summary>
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          <li>Tipo: dominio, hosting, antivirus, mantenimiento, infraestructura, soporte TI, consultoría informática, configuración de firewall, cableado de red, auditoría de ciberseguridad o implementación de VPN (sin importar mayúsculas o tildes).</li>
          <li>Fechas: dd/mm/aaaa, aaaa-mm-dd o celdas de fecha de Excel.</li>
          <li>Moneda: PEN/soles o USD/dólares (vacío = PEN). Costos como 1,234.50 o S/ 120.</li>
          <li>Responsable: el correo de un usuario del sistema. Periodo vacío = 12 meses.</li>
          <li>Los clientes se reconocen por RUC, o por razón social si no tienen RUC.</li>
        </ul>
      </details>

      <MensajeError mensaje={error ?? clientes.error ?? servicios.error} />
      {listo && <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800 dark:bg-green-950 dark:text-green-200">{listo}</p>}

      {tabla && tabla.columnasIgnoradas.length > 0 && (
        <p className="text-xs text-amber-700 dark:text-amber-400">Columnas no reconocidas (se ignoran): {tabla.columnasIgnoradas.join(', ')}</p>
      )}

      {r && (
        <>
          <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
            {[
              ['Clientes nuevos', r.clientesNuevos],
              ['Clientes existentes', r.clientesExistentes],
              ['Servicios a importar', r.servicios],
              ['Filas omitidas', r.omitidas],
              ['Filas con error', r.errores],
            ].map(([t, n]) => (
              <div key={t} className="rounded-md border border-slate-200 p-2 dark:border-slate-700">
                <p className="text-xs text-slate-500">{t}</p>
                <p className={`text-lg font-semibold tabular-nums ${t === 'Filas con error' && Number(n) > 0 ? 'text-red-700 dark:text-red-400' : ''}`}>{n}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={soloProblemas} onChange={(e) => setSoloProblemas(e.target.checked)} />
              Ver solo filas con errores o avisos
            </label>
            <div className="flex items-center gap-2">
              {r.errores > 0 && <span className="text-xs text-slate-500">Puedes corregir el archivo y volver a subirlo.</span>}
              <Boton onClick={importar} disabled={!hayAlgo || importando}>
                {importando ? 'Importando…' : `Importar ${r.servicios} servicio(s)`}
              </Boton>
            </div>
          </div>

          <div className="max-h-[28rem] overflow-auto rounded-md border border-slate-200 dark:border-slate-700">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800">
                <tr>
                  <th className="px-3 py-2 font-medium">Fila</th>
                  <th className="px-3 py-2 font-medium">Estado</th>
                  <th className="px-3 py-2 font-medium">Cliente</th>
                  <th className="px-3 py-2 font-medium">Servicio</th>
                  <th className="px-3 py-2 font-medium">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filas.map((f) => (
                  <tr key={f.numero} className="align-top">
                    <td className="px-3 py-2 tabular-nums text-slate-500">{f.numero}</td>
                    <td className="px-3 py-2">
                      <span className={`whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-medium ${ESTADO[f.estado].clase}`}>{ESTADO[f.estado].etiqueta}</span>
                    </td>
                    <td className="px-3 py-2">{f.cliente || '—'}</td>
                    <td className="px-3 py-2">{f.servicio || <span className="text-slate-400">solo cliente</span>}</td>
                    <td className="px-3 py-2 text-xs">
                      {f.errores.map((e) => (
                        <p key={e} className="text-red-700 dark:text-red-400">
                          {e}
                        </p>
                      ))}
                      {f.avisos.map((a) => (
                        <p key={a} className="text-slate-500">
                          {a}
                        </p>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500">Vista previa generada el {hoyLima().split('-').reverse().join('/')}. La importación se guarda completa o no se guarda nada.</p>
        </>
      )}
    </div>
  )
}
