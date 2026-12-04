import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { RenovarForm } from '../components/AccionesServicio'
import { ClienteForm } from '../components/ClienteForm'
import { useConfirmar } from '../components/Confirmar'
import { ServicioForm } from '../components/ServicioForm'
import { TablaServicios } from '../components/TablaServicios'
import { Boton, Cargando, MensajeError, Modal, Tarjeta, Vacio } from '../components/ui'
import { consultas, useConsulta } from '../lib/datos'
import { exportarServicios } from '../lib/exportar'
import { ordenarPorUrgencia } from '../lib/filtros'
import { mensajeError, supabase } from '../lib/supabase'
import type { Cliente, ServicioVista } from '../lib/types'

export function ClienteDetalle() {
  const { id = '' } = useParams()
  const navegar = useNavigate()
  const { esAdmin } = useAuth()

  const cliente = useConsulta(() => supabase.from('clientes').select('*').eq('id', id).maybeSingle<Cliente>(), [id])
  const servicios = useConsulta(
    () => supabase.from('v_servicios').select('*').eq('cliente_id', id).returns<ServicioVista[]>(),
    [id],
  )
  const clientes = useConsulta(consultas.clientes)
  const perfiles = useConsulta(consultas.perfiles)

  const [modal, setModal] = useState<'editar' | 'servicio' | null>(null)
  const [renovando, setRenovando] = useState<ServicioVista | null>(null)
  const [error, setError] = useState<string | null>(null)
  const confirmar = useConfirmar()

  const lista = useMemo(() => ordenarPorUrgencia(servicios.datos ?? []), [servicios.datos])

  if (cliente.cargando && !cliente.datos) return <Cargando />
  const c = cliente.datos
  if (!c) return <Vacio>{cliente.error ?? 'Cliente no encontrado.'}</Vacio>

  async function eliminar() {
    const n = lista.length
    const aviso = n ? `Se eliminarán también sus ${n} servicios y todo su historial.` : ''
    const seguro = await confirmar({
      titulo: 'Eliminar cliente',
      mensaje: (
        <>
          <p>
            ¿Eliminar definitivamente a <strong>{c!.razon_social}</strong>? {aviso}
          </p>
          <p className="mt-2">Esta acción no se puede deshacer.</p>
        </>
      ),
      aceptar: 'Eliminar',
      peligro: true,
    })
    if (!seguro) return
    const { error: err } = await supabase.from('clientes').delete().eq('id', c!.id)
    if (err) setError(mensajeError(err))
    else navegar('/clientes')
  }

  return (
    <div className="space-y-4">
      <nav className="text-sm text-slate-500">
        <Link to="/clientes" className="hover:underline">
          Clientes
        </Link>
      </nav>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{c.razon_social}</h1>
          {c.ruc && <p className="text-sm text-slate-500">RUC {c.ruc}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Boton onClick={() => setModal('servicio')}>+ Servicio</Boton>
          <Boton variante="secundario" onClick={() => setModal('editar')}>
            Editar
          </Boton>
          {esAdmin && (
            <Boton variante="peligro" onClick={eliminar}>
              Eliminar
            </Boton>
          )}
        </div>
      </div>
      <MensajeError mensaje={error} />

      <Tarjeta className="grid grid-cols-1 gap-4 p-4 text-sm sm:grid-cols-4">
        <div>
          <p className="text-xs text-slate-500">Contacto</p>
          <p>{c.contacto || '—'}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Correo</p>
          <p>{c.correo ? <a href={`mailto:${c.correo}`} className="text-blue-700 hover:underline dark:text-blue-300">{c.correo}</a> : '—'}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Teléfono</p>
          <p>{c.telefono || '—'}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Notas</p>
          <p className="whitespace-pre-line">{c.notas || '—'}</p>
        </div>
      </Tarjeta>

      <Tarjeta>
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-700">
          <h2 className="font-semibold">Servicios ({lista.length})</h2>
          <Boton variante="fantasma" className="text-xs" disabled={!lista.length} onClick={() => exportarServicios(lista, `servicios_${c.razon_social.replace(/[^\w]+/g, '_')}`)}>
            Exportar CSV
          </Boton>
        </div>
        <TablaServicios servicios={lista} onRenovar={setRenovando} onCambio={servicios.recargar} ocultarCliente />
      </Tarjeta>

      <Modal titulo="Editar cliente" abierto={modal === 'editar'} onCerrar={() => setModal(null)}>
        <ClienteForm
          cliente={c}
          onCancelar={() => setModal(null)}
          onGuardado={() => {
            setModal(null)
            cliente.recargar()
            servicios.recargar()
          }}
        />
      </Modal>
      <Modal titulo="Nuevo servicio" abierto={modal === 'servicio'} onCerrar={() => setModal(null)} ancho="max-w-3xl">
        <ServicioForm
          clienteIdInicial={c.id}
          clientes={clientes.datos ?? [c]}
          perfiles={perfiles.datos ?? []}
          onCancelar={() => setModal(null)}
          onGuardado={() => {
            setModal(null)
            servicios.recargar()
          }}
        />
      </Modal>
      <Modal titulo="Registrar renovación" abierto={!!renovando} onCerrar={() => setRenovando(null)}>
        {renovando && (
          <RenovarForm
            servicio={renovando}
            onCancelar={() => setRenovando(null)}
            onListo={() => {
              setRenovando(null)
              servicios.recargar()
            }}
          />
        )}
      </Modal>
    </div>
  )
}
