import { Link } from 'react-router-dom'
import { etiquetaGestion, etiquetaTipo, NIVELES } from '../lib/catalogos'
import { formatoFecha } from '../lib/fechas'
import { formatoMonto } from '../lib/formato'
import type { ServicioVista } from '../lib/types'
import { Boton, EstadoVencimiento, Vacio } from './ui'

interface Props {
  servicios: ServicioVista[]
  onRenovar: (s: ServicioVista) => void
  ocultarCliente?: boolean
}

export function TablaServicios({ servicios, onRenovar, ocultarCliente }: Props) {
  if (servicios.length === 0) return <Vacio>No hay servicios que coincidan.</Vacio>

  return (
    <>
      {/* Tabla (laptop) */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-neutral-200 text-xs uppercase tracking-wide text-neutral-500 dark:border-neutral-700">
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
          <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {servicios.map((s) => (
              <tr key={s.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                <td className="relative py-2.5 pl-4 pr-3">
                  <span className={`absolute inset-y-1 left-0 w-1 rounded-r ${NIVELES[s.nivel].punto}`} aria-hidden="true" />
                  <EstadoVencimiento nivel={s.nivel} dias={s.dias_restantes} />
                </td>
                <td className="px-3 py-2.5">
                  <Link to={`/servicios/${s.id}`} className="font-medium text-neutral-900 hover:text-blue-700 hover:underline dark:text-neutral-100 dark:hover:text-blue-300">
                    {s.nombre}
                  </Link>
                  <p className="text-xs text-neutral-500">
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
                <td className="px-3 py-2.5 text-neutral-700 dark:text-neutral-300">{s.responsable ?? <span className="text-neutral-400">Sin asignar</span>}</td>
                <td className="px-3 py-2.5 text-neutral-700 dark:text-neutral-300">{etiquetaGestion(s.gestion)}</td>
                <td className="py-2.5 pl-3 pr-4 text-right">
                  {s.estado === 'activo' && (
                    <Boton variante="secundario" className="px-2.5 py-1 text-xs" onClick={() => onRenovar(s)}>
                      Renovar
                    </Boton>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Tarjetas (celular) */}
      <ul className="divide-y divide-neutral-100 md:hidden dark:divide-neutral-800">
        {servicios.map((s) => (
          <li key={s.id} className="relative flex items-start gap-3 py-3 pl-4 pr-3">
            <span className={`absolute inset-y-2 left-0 w-1 rounded-r ${NIVELES[s.nivel].punto}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <Link to={`/servicios/${s.id}`} className="block truncate font-medium">
                {s.nombre}
              </Link>
              <p className="truncate text-xs text-neutral-500">
                {etiquetaTipo(s.tipo)}
                {!ocultarCliente && ` · ${s.cliente}`}
              </p>
              <p className="mt-1 text-xs tabular-nums text-neutral-600 dark:text-neutral-400">
                Vence {formatoFecha(s.fecha_vencimiento)} · {formatoMonto(s.costo, s.moneda)}
              </p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <EstadoVencimiento nivel={s.nivel} dias={s.dias_restantes} />
              {s.estado === 'activo' && (
                <Boton variante="secundario" className="px-2.5 py-1 text-xs" onClick={() => onRenovar(s)}>
                  Renovar
                </Boton>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
