import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { CancelarForm, MensajeSugerido, RenovarForm } from '../components/AccionesServicio'
import { useConfirmar } from '../components/Confirmar'
import { ServicioForm } from '../components/ServicioForm'
import { Boton, Cargando, EstadoVencimiento, MensajeError, Modal, Tarjeta, Vacio } from '../components/ui'
import { etiquetaGestion, etiquetaTipo, NIVELES, NIVELES_CON_ALERTA } from '../lib/catalogos'
import { registrarAvisoManual } from '../lib/avisos'
import { consultas, useConsulta } from '../lib/datos'
import { formatoFecha, formatoFechaHora } from '../lib/fechas'
import { formatoMonto } from '../lib/formato'
import { mensajeError, supabase } from '../lib/supabase'
import { TIPOS_SERVICIO } from '../lib/tiposServicio'
import { duracionDe, textoDuracion } from '../lib/duracion'
import type { AlertaEnviada, Perfil, RegistroAuditoria, Renovacion, ServicioVista } from '../lib/types'

const ETIQUETA_DETALLE: Record<string, string> = {
  servidor: 'Servidor',
  plan: 'Plan',
  clave: 'Clave de licencia',
  contrato: 'N.º de contrato',
  sla: 'SLA',
  equipos: 'Equipos',
  alcance: 'Alcance',
  modalidad: 'Modalidad',
}

const CANAL: Record<AlertaEnviada['canal'], string> = { correo: 'Correo', whatsapp: 'WhatsApp', pantalla: 'Pantalla', manual: 'Manual' }

function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{etiqueta}</dt>
      <dd className="mt-0.5 text-sm">{children || '—'}</dd>
    </div>
  )
}

function ClaveOculta({ valor }: { valor: string }) {
  const [visible, setVisible] = useState(false)
  return (
    <span className="inline-flex items-center gap-2">
      <code className="font-mono text-sm">{visible ? valor : '•'.repeat(Math.min(valor.length, 16))}</code>
      <button type="button" className="text-xs text-blue-700 hover:underline dark:text-blue-300" onClick={() => setVisible(!visible)}>
        {visible ? 'Ocultar' : 'Mostrar'}
      </button>
    </span>
  )
}

function resumenCambios(r: RegistroAuditoria): string {
  if (r.accion === 'INSERT') return 'Creó el registro'
  if (r.accion === 'DELETE') return 'Eliminó el registro'
  const antes = r.datos_anteriores ?? {}
  const despues = r.datos_nuevos ?? {}
  const ignorar = new Set(['actualizado_en', 'actualizado_por', 'creado_en', 'creado_por'])
  const campos = Object.keys(despues).filter((k) => !ignorar.has(k) && JSON.stringify(antes[k]) !== JSON.stringify(despues[k]))
  return campos.length ? `Cambió ${campos.join(', ').replace(/_/g, ' ')}` : 'Sin cambios visibles'
}

export function ServicioDetalle() {
  const { id = '' } = useParams()
  const navegar = useNavigate()
  const { esAdmin } = useAuth()

  const servicio = useConsulta(() => supabase.from('v_servicios').select('*').eq('id', id).maybeSingle<ServicioVista>(), [id])
  const renovaciones = useConsulta(
    () => supabase.from('renovaciones').select('*').eq('servicio_id', id).order('registrado_en', { ascending: false }).returns<Renovacion[]>(),
    [id],
  )
  const alertas = useConsulta(
    () => supabase.from('alertas_enviadas').select('*').eq('servicio_id', id).order('enviado_en', { ascending: false }).returns<AlertaEnviada[]>(),
    [id],
  )
  const auditoria = useConsulta(
    () =>
      supabase
        .from('auditoria')
        .select('*')
        .eq('tabla', 'servicios')
        .eq('registro_id', id)
        .order('fecha', { ascending: false })
        .limit(50)
        .returns<RegistroAuditoria[]>(),
    [id],
  )
  const perfiles = useConsulta(consultas.perfiles)
  const clientes = useConsulta(consultas.clientes)
  const plantillas = useConsulta(consultas.plantillas)

  const [modal, setModal] = useState<'editar' | 'renovar' | 'cancelar' | 'mensaje' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const confirmar = useConfirmar()

  const nombrePerfil = (pid: string | null) => {
    const p = (perfiles.datos ?? []).find((x: Perfil) => x.id === pid)
    return p ? p.nombre || p.correo : 'Sistema'
  }

  const recargarTodo = () => {
    servicio.recargar()
    renovaciones.recargar()
    alertas.recargar()
    auditoria.recargar()
  }

  if (servicio.cargando && !servicio.datos) return <Cargando />
  const s = servicio.datos
  if (!s) return <Vacio>{servicio.error ?? 'Servicio no encontrado.'}</Vacio>

  const plantilla = (plantillas.datos ?? []).find((p) => p.nivel === s.nivel)
  const tieneAlerta = NIVELES_CON_ALERTA.includes(s.nivel)

  async function reactivar() {
    setError(null)
    const { error: err } = await supabase.from('servicios').update({ estado: 'activo', motivo_cancelacion: null, gestion: 'sin_contactar' }).eq('id', s!.id)
    if (err) setError(mensajeError(err))
    else recargarTodo()
  }

  async function eliminar() {
    const seguro = await confirmar({
      titulo: 'Eliminar servicio',
      mensaje: (
        <>
          <p>
            ¿Eliminar definitivamente <strong>{s!.nombre}</strong> y todo su historial?
          </p>
          <p className="mt-2">Esta acción no se puede deshacer. Si el cliente ya no lo quiere, es mejor cancelarlo para conservar el historial.</p>
        </>
      ),
      aceptar: 'Eliminar',
      peligro: true,
    })
    if (!seguro) return
    const { error: err } = await supabase.from('servicios').delete().eq('id', s!.id)
    if (err) setError(mensajeError(err))
    else navegar('/servicios')
  }

  async function eliminarRenovacion(r: Renovacion) {
    const seguro = await confirmar({
      titulo: 'Eliminar del historial',
      mensaje: '¿Eliminar esta fila del historial? El vencimiento actual del servicio no cambia.',
      aceptar: 'Eliminar',
      peligro: true,
    })
    if (!seguro) return
    const { error: err } = await supabase.from('renovaciones').delete().eq('id', r.id)
    if (err) setError(mensajeError(err))
    else renovaciones.recargar()
  }

  async function marcarAvisado() {
    setError(null)
    const err = await registrarAvisoManual(s!)
    if (err) return setError(err)
    setModal(null)
    recargarTodo()
  }

  const detalle = Object.entries(s.detalle ?? {}).filter(([, v]) => v)

  return (
    <div className="space-y-4">
      <nav className="text-sm text-slate-500">
        <Link to="/servicios" className="hover:underline">
          Servicios
        </Link>{' '}
        /{' '}
        <Link to={`/clientes/${s.cliente_id}`} className="hover:underline">
          {s.cliente}
        </Link>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{s.nombre}</h1>
          <p className="text-sm text-slate-500">
            {etiquetaTipo(s.tipo)} · {s.cliente}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {s.estado === 'activo' ? (
            <>
              <Boton onClick={() => setModal('renovar')}>Renovar</Boton>
              {tieneAlerta && (
                <Boton variante="secundario" onClick={() => setModal('mensaje')}>
                  Mensaje al cliente
                </Boton>
              )}
              <Boton variante="secundario" onClick={() => setModal('editar')}>
                Editar
              </Boton>
              <Boton variante="secundario" onClick={() => setModal('cancelar')}>
                Cancelar servicio
              </Boton>
            </>
          ) : (
            <Boton variante="secundario" onClick={reactivar}>
              Reactivar
            </Boton>
          )}
          {esAdmin && (
            <Boton variante="peligro" onClick={eliminar}>
              Eliminar
            </Boton>
          )}
        </div>
      </div>

      <MensajeError mensaje={error} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Tarjeta className="p-4 lg:col-span-2">
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Dato etiqueta="Estado">
              <EstadoVencimiento nivel={s.nivel} dias={s.dias_restantes} />
            </Dato>
            <Dato etiqueta={TIPOS_SERVICIO[s.tipo].vencimiento}>{formatoFecha(s.fecha_vencimiento)}</Dato>
            <Dato etiqueta={TIPOS_SERVICIO[s.tipo].inicio}>{formatoFecha(s.fecha_inicio)}</Dato>
            <Dato etiqueta={TIPOS_SERVICIO[s.tipo].periodo}>{textoDuracion(duracionDe(s))}</Dato>
            <Dato etiqueta={TIPOS_SERVICIO[s.tipo].costo}>{formatoMonto(s.costo, s.moneda)}</Dato>
            <Dato etiqueta={TIPOS_SERVICIO[s.tipo].proveedor.etiqueta}>{s.proveedor}</Dato>
            {s.cantidad != null && <Dato etiqueta={TIPOS_SERVICIO[s.tipo].cantidad?.etiqueta ?? 'Cantidad'}>{s.cantidad}</Dato>}
            <Dato etiqueta="Responsable">{s.responsable ?? 'Sin asignar'}</Dato>
            <Dato etiqueta="Gestión">{etiquetaGestion(s.gestion)}</Dato>
            {detalle.map(([k, v]) => (
              <Dato key={k} etiqueta={TIPOS_SERVICIO[s.tipo].detalle.find((d) => d.clave === k)?.etiqueta ?? ETIQUETA_DETALLE[k] ?? k}>
                {k === 'clave' ? <ClaveOculta valor={String(v)} /> : <span className="whitespace-pre-line">{String(v)}</span>}
              </Dato>
            ))}
            {s.estado === 'cancelado' && (
              <div className="col-span-full rounded-md bg-slate-100 p-3 text-sm dark:bg-slate-800">
                <strong>Cancelado.</strong> Motivo: {s.motivo_cancelacion}
              </div>
            )}
          </dl>
        </Tarjeta>

        <Tarjeta className="p-4">
          <h2 className="mb-2 font-semibold">Cliente</h2>
          <dl className="space-y-2">
            <Dato etiqueta="Contacto">{s.cliente_contacto}</Dato>
            <Dato etiqueta="Correo">{s.cliente_correo && <a className="text-blue-700 hover:underline dark:text-blue-300" href={`mailto:${s.cliente_correo}`}>{s.cliente_correo}</a>}</Dato>
            <Dato etiqueta="Teléfono">{s.cliente_telefono}</Dato>
          </dl>
          {tieneAlerta && (
            <p className="mt-4 rounded-md border border-slate-200 p-2 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-400">
              Acción esperada: <strong>{NIVELES[s.nivel].accion}</strong>
            </p>
          )}
        </Tarjeta>
      </div>

      <Tarjeta>
        <h2 className="border-b border-slate-200 px-4 py-3 font-semibold dark:border-slate-700">Historial de renovaciones</h2>
        {renovaciones.datos?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-2 font-medium">Fecha</th>
                  <th className="px-4 py-2 font-medium">Vencimiento</th>
                  <th className="px-4 py-2 text-right font-medium">Monto</th>
                  <th className="px-4 py-2 font-medium">Nota</th>
                  <th className="px-4 py-2 font-medium">Registró</th>
                  {esAdmin && <th />}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {renovaciones.datos.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2 tabular-nums">{formatoFecha(r.fecha)}</td>
                    <td className="px-4 py-2 tabular-nums">
                      {formatoFecha(r.vencimiento_anterior)} → <strong>{formatoFecha(r.vencimiento_nuevo)}</strong>
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">{formatoMonto(r.monto, r.moneda)}</td>
                    <td className="px-4 py-2 text-slate-600 dark:text-slate-400">{r.nota}</td>
                    <td className="px-4 py-2">{nombrePerfil(r.registrado_por)}</td>
                    {esAdmin && (
                      <td className="px-4 py-2 text-right">
                        <button type="button" className="text-xs text-red-700 hover:underline dark:text-red-400" onClick={() => eliminarRenovacion(r)}>
                          Eliminar
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Vacio>Aún no hay renovaciones registradas.</Vacio>
        )}
      </Tarjeta>

      <div className="grid gap-4 lg:grid-cols-2">
        <Tarjeta>
          <h2 className="border-b border-slate-200 px-4 py-3 font-semibold dark:border-slate-700">Avisos registrados</h2>
          {alertas.datos?.length ? (
            <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
              {alertas.datos.map((a) => (
                <li key={a.id} className="flex justify-between gap-3 px-4 py-2">
                  <span>
                    {a.umbral === -1 ? 'Vencido' : a.umbral === 0 ? 'Día del vencimiento' : `${a.umbral} días`} · {CANAL[a.canal]} · {a.destinatario}
                  </span>
                  <span className="whitespace-nowrap text-xs text-slate-500">{formatoFechaHora(a.enviado_en)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Vacio>Sin avisos registrados.</Vacio>
          )}
        </Tarjeta>

        <Tarjeta>
          <h2 className="border-b border-slate-200 px-4 py-3 font-semibold dark:border-slate-700">Historial de cambios</h2>
          {auditoria.datos?.length ? (
            <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto text-sm dark:divide-slate-800">
              {auditoria.datos.map((r) => (
                <li key={r.id} className="px-4 py-2">
                  <p>
                    <strong>{nombrePerfil(r.usuario_id)}</strong> · {resumenCambios(r)}
                  </p>
                  <p className="text-xs text-slate-500">{formatoFechaHora(r.fecha)}</p>
                </li>
              ))}
            </ul>
          ) : (
            <Vacio>Sin cambios registrados.</Vacio>
          )}
        </Tarjeta>
      </div>

      <Modal titulo="Editar servicio" abierto={modal === 'editar'} onCerrar={() => setModal(null)} ancho="max-w-3xl">
        <ServicioForm
          servicio={s}
          clientes={clientes.datos ?? []}
          perfiles={perfiles.datos ?? []}
          onCancelar={() => setModal(null)}
          onGuardado={() => {
            setModal(null)
            recargarTodo()
          }}
        />
      </Modal>
      <Modal titulo="Registrar renovación" abierto={modal === 'renovar'} onCerrar={() => setModal(null)}>
        <RenovarForm
          servicio={s}
          onCancelar={() => setModal(null)}
          onListo={() => {
            setModal(null)
            recargarTodo()
          }}
        />
      </Modal>
      <Modal titulo="Cancelar servicio" abierto={modal === 'cancelar'} onCerrar={() => setModal(null)}>
        <CancelarForm
          servicio={s}
          onCancelar={() => setModal(null)}
          onListo={() => {
            setModal(null)
            recargarTodo()
          }}
        />
      </Modal>
      <Modal titulo="Mensaje sugerido al cliente" abierto={modal === 'mensaje'} onCerrar={() => setModal(null)}>
        <MensajeSugerido servicio={s} plantilla={plantilla} onAvisado={marcarAvisado} />
      </Modal>
    </div>
  )
}
