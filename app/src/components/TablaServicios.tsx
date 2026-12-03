import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CancelarForm } from './AccionesServicio'
import { etiquetaGestion, etiquetaTipo, NIVELES } from '../lib/catalogos'
import { formatoFecha } from '../lib/fechas'
import { formatoMonto } from '../lib/formato'
import type { ServicioVista } from '../lib/types'
import { Boton, EstadoVencimiento, Modal, Vacio } from './ui'

interface Props {
  servicios: ServicioVista[]
  onRenovar: (s: ServicioVista) => void
  /** Se llama después de cancelar un servicio, para recargar la lista. */
  onCambio: () => void
  ocultarCliente?: boolean
}

export function TablaServicios({ servicios, onRenovar, onCambio, ocultarCliente }: Props) {
  const [cancelando, setCancelando] = useState<ServicioVista | null>(null)
  if (servicios.length === 0) return <Vacio>No hay servicios que coincidan.</Vacio>

  const acciones = (s: ServicioVista) =>
    s.estado === 'activo' && (
      <span className="inline-flex gap-1.5">
        <Boton variante="secundario" className="px-2.5 py-1 text-xs" onClick={() => onRenovar(s)}>
          Renovar
        </Boton>
        <Boton
          variante="fantasma"
          className="px-2.5 py-1 text-xs text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
          onClick={() => setCancelando(s)}
          title="Cancelar el servicio (por pedido del cliente u otro motivo)"
        >
          Cancelar
        </Boton>
      </span>
    )

  return (
    <>
      {/* Tabla (laptop) */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500 dark:border-slate-700">
            <tr>
              <th className="py-2 pl-4 pr-3 font-medium">Estado</th>
              <th className="px-3 py-2 font-medium">Servicio</th>
              {!ocultarCliente && <th className="px-3 py-2 font-medium">Cliente</th>}
              <th className="px-3 py-2 font-medium">Vence</th>
              <th className="px-3 py-2 text-right font-medium">Costo</th>
              <th className="px-3 py-2 font-medium">Responsable</th>
              <th className="px-3 py-2 font-medium">Gestión</th>
              <th className="py-2 pl-3 pr-4" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {servicios.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <td className="relative py-2.5 pl-4 pr-3">
                  <span className={`absolute inset-y-1 left-0 w-1 rounded-r ${NIVELES[s.nivel].punto}`} aria-hidden="true" />
                  <EstadoVencimiento nivel={s.nivel} dias={s.dias_restantes} />
                </td>
                <td className="px-3 py-2.5">
                  <Link to={`/servicios/${s.id}`} className="font-medium text-slate-900 hover:text-blue-700 hover:underline dark:text-slate-100 dark:hover:text-blue-300">
                    {s.nombre}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {etiquetaTipo(s.tipo)}
                    {s.proveedor ? ` · ${s.proveedor}` : ''}
                  </p>
                </td>
                {!ocultarCliente && (
                  <td className="px-3 py-2.5">
                    <Link to={`/clientes/${s.cliente_id}`} className="hover:underline">
                      {s.cliente}
                    </Link>
                  </td>
                )}
                <td className="px-3 py-2.5 tabular-nums">{formatoFecha(s.fecha_vencimiento)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatoMonto(s.costo, s.moneda)}</td>
                <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">{s.responsable ?? <span className="text-slate-400">Sin asignar</span>}</td>
                <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">{etiquetaGestion(s.gestion)}</td>
                <td className="whitespace-nowrap py-2.5 pl-3 pr-4 text-right">{acciones(s)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Tarjetas (celular) */}
      <ul className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
        {servicios.map((s) => (
          <li key={s.id} className="relative flex items-start gap-3 py-3 pl-4 pr-3">
            <span className={`absolute inset-y-2 left-0 w-1 rounded-r ${NIVELES[s.nivel].punto}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <Link to={`/servicios/${s.id}`} className="block truncate font-medium">
                {s.nombre}
              </Link>
              <p className="truncate text-xs text-slate-500">
                {etiquetaTipo(s.tipo)}
                {!ocultarCliente && ` · ${s.cliente}`}
              </p>
              <p className="mt-1 text-xs tabular-nums text-slate-600 dark:text-slate-400">
                Vence {formatoFecha(s.fecha_vencimiento)} · {formatoMonto(s.costo, s.moneda)}
              </p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <EstadoVencimiento nivel={s.nivel} dias={s.dias_restantes} />
              {acciones(s)}
            </div>
          </li>
        ))}
      </ul>

      <Modal titulo="Cancelar servicio" abierto={!!cancelando} onCerrar={() => setCancelando(null)}>
        {cancelando && (
          <CancelarForm
            servicio={cancelando}
            onCancelar={() => setCancelando(null)}
            onListo={() => {
              setCancelando(null)
              onCambio()
            }}
          />
        )}
      </Modal>
    </>
  )
}
