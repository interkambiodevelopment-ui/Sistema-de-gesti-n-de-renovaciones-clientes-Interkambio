import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { RenovarForm } from '../components/AccionesServicio'
import { ServicioForm } from '../components/ServicioForm'
import { TablaServicios } from '../components/TablaServicios'
import { Boton, Cargando, Encabezado, Entrada, MensajeError, Modal, Selector, Tarjeta } from '../components/ui'
import { GESTIONES, NIVELES, TIPOS } from '../lib/catalogos'
import { consultas, useConsulta } from '../lib/datos'
import { exportarServicios } from '../lib/exportar'
import { FILTROS_VACIOS, filtrarServicios, ordenarPorUrgencia, type Filtros } from '../lib/filtros'
import type { ServicioVista } from '../lib/types'

const ETIQUETA_DIAS: Record<string, string> = {
  vencidos: 'Vencidos',
  '7': 'Vencen en 7 días',
  '15': 'Vencen en 15 días',
  '30': 'Vencen en 30 días',
  '60': 'Vencen en 60 días',
}

export function Servicios() {
  const [params, setParams] = useSearchParams()
  const filtros: Filtros = useMemo(() => {
    const f = { ...FILTROS_VACIOS }
    for (const k of Object.keys(f) as (keyof Filtros)[]) (f as Record<string, string>)[k] = params.get(k) ?? ''
    return f
  }, [params])

  const setFiltro = (k: keyof Filtros, v: string) => {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v)
    else p.delete(k)
    setParams(p, { replace: true })
  }

  const servicios = useConsulta(consultas.servicios)
  const clientes = useConsulta(consultas.clientes)
  const perfiles = useConsulta(consultas.perfiles)

  const [nuevo, setNuevo] = useState(false)
  const [renovando, setRenovando] = useState<ServicioVista | null>(null)

  const filtrados = useMemo(() => ordenarPorUrgencia(filtrarServicios(servicios.datos ?? [], filtros)), [servicios.datos, filtros])
  const hayFiltros = Object.values(filtros).some(Boolean)

  if (servicios.cargando && !servicios.datos) return <Cargando />

  return (
    <div>
      <Encabezado titulo="Servicios">
        <Boton variante="secundario" onClick={() => exportarServicios(filtrados)} disabled={!filtrados.length}>
          Exportar CSV
        </Boton>
        <Boton onClick={() => setNuevo(true)}>+ Nuevo servicio</Boton>
      </Encabezado>
      <MensajeError mensaje={servicios.error} />

      <Tarjeta className="mb-4 p-3">
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-8">
          <Entrada className="col-span-2" type="search" placeholder="Buscar servicio, cliente, proveedor…" value={filtros.texto} onChange={(e) => setFiltro('texto', e.target.value)} aria-label="Buscar" />
          <Selector value={filtros.cliente} onChange={(e) => setFiltro('cliente', e.target.value)} aria-label="Cliente">
            <option value="">Todos los clientes</option>
            {(clientes.datos ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.razon_social}
              </option>
            ))}
          </Selector>
          <Selector value={filtros.tipo} onChange={(e) => setFiltro('tipo', e.target.value)} aria-label="Tipo">
            <option value="">Todos los tipos</option>
            {TIPOS.map((t) => (
              <option key={t.valor} value={t.valor}>
                {t.etiqueta}
              </option>
            ))}
          </Selector>
          <Selector value={filtros.estado} onChange={(e) => setFiltro('estado', e.target.value)} aria-label="Estado">
            <option value="">Todos los estados</option>
            <option value="activo">Activos</option>
            <option value="cancelado">Cancelados</option>
            <optgroup label="Nivel de alerta">
              {(['vencido', 'critico', 'urgente', 'proximo', 'por_avisar', 'vigente'] as const).map((n) => (
                <option key={n} value={n}>
                  {NIVELES[n].etiqueta}
                </option>
              ))}
            </optgroup>
          </Selector>
          <Selector value={filtros.responsable} onChange={(e) => setFiltro('responsable', e.target.value)} aria-label="Responsable">
            <option value="">Todos los responsables</option>
            <option value="sin_asignar">Sin asignar</option>
            {(perfiles.datos ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre || p.correo}
              </option>
            ))}
          </Selector>
          <Selector value={filtros.gestion} onChange={(e) => setFiltro('gestion', e.target.value)} aria-label="Gestión">
            <option value="">Toda gestión</option>
            {GESTIONES.map((g) => (
              <option key={g.valor} value={g.valor}>
                {g.etiqueta}
              </option>
            ))}
          </Selector>
          <label className="flex items-center gap-1 text-xs text-slate-500">
            Desde
            <Entrada type="date" value={filtros.desde} onChange={(e) => setFiltro('desde', e.target.value)} />
          </label>
          <label className="flex items-center gap-1 text-xs text-slate-500">
            Hasta
            <Entrada type="date" value={filtros.hasta} onChange={(e) => setFiltro('hasta', e.target.value)} />
          </label>
        </div>
        {hayFiltros && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            {filtros.dias && <span className="rounded-full bg-blue-50 px-2 py-0.5 text-blue-800 dark:bg-blue-950 dark:text-blue-200">{ETIQUETA_DIAS[filtros.dias] ?? filtros.dias}</span>}
            <span>
              {filtrados.length} de {servicios.datos?.length ?? 0} servicios
            </span>
            <button type="button" className="font-medium text-blue-700 hover:underline dark:text-blue-300" onClick={() => setParams(new URLSearchParams(), { replace: true })}>
              Limpiar filtros
            </button>
          </div>
        )}
      </Tarjeta>

      <Tarjeta>
        <TablaServicios servicios={filtrados} onRenovar={setRenovando} onCambio={servicios.recargar} />
      </Tarjeta>

      <Modal titulo="Nuevo servicio" abierto={nuevo} onCerrar={() => setNuevo(false)} ancho="max-w-3xl">
        <ServicioForm
          clientes={clientes.datos ?? []}
          perfiles={perfiles.datos ?? []}
          clienteIdInicial={filtros.cliente}
          onCancelar={() => setNuevo(false)}
          onGuardado={() => {
            setNuevo(false)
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
