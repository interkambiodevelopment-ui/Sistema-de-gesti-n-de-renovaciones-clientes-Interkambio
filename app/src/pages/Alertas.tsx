import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { MensajeSugerido } from '../components/AccionesServicio'
import { BadgeNivel, Cargando, Encabezado, MensajeError, Modal, Tarjeta, Vacio } from '../components/ui'
import { etiquetaGestion, etiquetaTipo, NIVELES, NIVELES_CON_ALERTA, textoDias, umbralDeNivel } from '../lib/catalogos'
import { consultas, useConsulta } from '../lib/datos'
import { formatoFecha, formatoFechaHora } from '../lib/fechas'
import { registrarAvisoManual } from '../lib/avisos'
import { supabase } from '../lib/supabase'
import type { AlertaEnviada, Nivel, ServicioVista } from '../lib/types'

type RegistroAviso = AlertaEnviada & { servicios: { nombre: string; clientes: { razon_social: string } | null } | null }

export function Alertas() {
  const [params, setParams] = useSearchParams()
  const nivelSel = (params.get('nivel') ?? '') as Nivel | ''
  const servicios = useConsulta(consultas.servicios)
  const plantillas = useConsulta(consultas.plantillas)
  const avisos = useConsulta(() =>
    supabase
      .from('alertas_enviadas')
      .select('*, servicios(nombre, clientes(razon_social))')
      .order('enviado_en', { ascending: false })
      .limit(100)
      .returns<RegistroAviso[]>(),
  )
  const [mensaje, setMensaje] = useState<ServicioVista | null>(null)
  const [error, setError] = useState<string | null>(null)

  const conAlerta = useMemo(() => (servicios.datos ?? []).filter((s) => NIVELES_CON_ALERTA.includes(s.nivel)), [servicios.datos])

  /** Avisos ya registrados para el vencimiento y umbral actuales de cada servicio. */
  const avisados = useMemo(() => {
    const set = new Set<string>()
    for (const a of avisos.datos ?? []) set.add(`${a.servicio_id}|${a.vencimiento}|${a.umbral}`)
    return set
  }, [avisos.datos])
  const yaAvisado = (s: ServicioVista) => avisados.has(`${s.id}|${s.fecha_vencimiento}|${umbralDeNivel(s.nivel, s.dias_restantes, s.umbrales)}`)

  async function marcarAvisado(s: ServicioVista) {
    setError(null)
    const err = await registrarAvisoManual(s)
    if (err) return setError(err)
    setMensaje(null)
    avisos.recargar()
    servicios.recargar()
  }

  if (servicios.cargando && !servicios.datos) return <Cargando />

  const niveles = nivelSel ? [nivelSel] : NIVELES_CON_ALERTA

  return (
    <div className="space-y-6">
      <Encabezado titulo="Alertas" />
      <MensajeError mensaje={servicios.error ?? error} />
      <p className="-mt-3 text-sm text-neutral-500">
        Las alertas se calculan cada vez que abres el sistema. El envío automático por correo a las 8:00 (hora de Lima) llega en la Fase 3.
      </p>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setParams({}, { replace: true })}
          className={`rounded-full border px-3 py-1 text-xs font-semibold ${!nivelSel ? 'border-blue-600 bg-blue-600 text-white' : 'border-neutral-300 text-neutral-700 dark:border-neutral-600 dark:text-neutral-300'}`}
        >
          Todas ({conAlerta.length})
        </button>
        {NIVELES_CON_ALERTA.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setParams({ nivel: n }, { replace: true })}
            className={`rounded-full border px-3 py-1 text-xs font-semibold ${NIVELES[n].badge} ${nivelSel === n ? 'ring-2 ring-blue-600 ring-offset-1 dark:ring-offset-neutral-950' : ''}`}
          >
            {NIVELES[n].etiqueta} ({conAlerta.filter((s) => s.nivel === n).length})
          </button>
        ))}
      </div>

      {niveles.map((n) => {
        const grupo = conAlerta.filter((s) => s.nivel === n).sort((a, b) => a.dias_restantes - b.dias_restantes)
        if (!grupo.length && !nivelSel) return null
        return (
          <Tarjeta key={n}>
            <div className="flex flex-wrap items-center gap-2 border-b border-neutral-200 px-4 py-3 dark:border-neutral-700">
              <BadgeNivel nivel={n} />
              <span className="text-sm text-neutral-600 dark:text-neutral-400">Acción esperada: {NIVELES[n].accion}</span>
            </div>
            {grupo.length === 0 ? (
              <Vacio>No hay servicios en este nivel.</Vacio>
            ) : (
              <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {grupo.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <Link to={`/servicios/${s.id}`} className="font-medium hover:underline">
                        {s.nombre}
                      </Link>
                      <p className="text-xs text-neutral-500">
                        {etiquetaTipo(s.tipo)} · {s.cliente} · Responsable: {s.responsable ?? 'sin asignar'}
                      </p>
                    </div>
                    <div className="text-right text-xs">
                      <p className="tabular-nums">Vence {formatoFecha(s.fecha_vencimiento)}</p>
                      <p className={`tabular-nums ${s.dias_restantes <= 0 ? 'font-semibold text-red-700 dark:text-red-400' : 'text-neutral-500'}`}>{textoDias(s.dias_restantes)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-neutral-500">{etiquetaGestion(s.gestion)}</span>
                      {yaAvisado(s) && <span className="rounded bg-green-50 px-1.5 py-0.5 text-xs text-green-800 dark:bg-green-950 dark:text-green-300">✓ Avisado</span>}
                      <button
                        type="button"
                        onClick={() => setMensaje(s)}
                        className="rounded-md border border-neutral-300 px-2.5 py-1 text-xs font-medium hover:bg-neutral-50 dark:border-neutral-600 dark:hover:bg-neutral-800"
                      >
                        Mensaje
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>
        )
      })}
      {conAlerta.length === 0 && <Vacio>No hay alertas activas. Todos los servicios están vigentes.</Vacio>}

      <Tarjeta>
        <h2 className="border-b border-neutral-200 px-4 py-3 font-semibold dark:border-neutral-700">Registro de avisos</h2>
        {avisos.datos?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-neutral-500">
                <tr>
                  <th className="px-4 py-2 font-medium">Fecha</th>
                  <th className="px-4 py-2 font-medium">Servicio</th>
                  <th className="px-4 py-2 font-medium">Umbral</th>
                  <th className="px-4 py-2 font-medium">Canal</th>
                  <th className="px-4 py-2 font-medium">Destinatario</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                {avisos.datos.map((a) => (
                  <tr key={a.id}>
                    <td className="whitespace-nowrap px-4 py-2 text-xs text-neutral-500">{formatoFechaHora(a.enviado_en)}</td>
                    <td className="px-4 py-2">
                      <Link to={`/servicios/${a.servicio_id}`} className="hover:underline">
                        {a.servicios?.nombre}
                      </Link>
                      <span className="block text-xs text-neutral-500">{a.servicios?.clientes?.razon_social}</span>
                    </td>
                    <td className="px-4 py-2">{a.umbral === -1 ? 'Vencido' : a.umbral === 0 ? 'Día del vencimiento' : `${a.umbral} días`}</td>
                    <td className="px-4 py-2 capitalize">{a.canal}</td>
                    <td className="px-4 py-2">{a.destinatario}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Vacio>Todavía no se ha registrado ningún aviso.</Vacio>
        )}
      </Tarjeta>

      <Modal titulo="Mensaje sugerido al cliente" abierto={!!mensaje} onCerrar={() => setMensaje(null)}>
        {mensaje && (
          <MensajeSugerido servicio={mensaje} plantilla={(plantillas.datos ?? []).find((p) => p.nivel === mensaje.nivel)} onAvisado={() => marcarAvisado(mensaje)} />
        )}
      </Modal>
    </div>
  )
}
