import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ClienteForm } from '../components/ClienteForm'
import { BadgeNivel, Boton, Cargando, Encabezado, Entrada, MensajeError, Modal, Tarjeta, Vacio } from '../components/ui'
import { NIVELES } from '../lib/catalogos'
import { descargarCsv } from '../lib/csv'
import { consultas, useConsulta } from '../lib/datos'
import { hoyLima } from '../lib/fechas'
import type { Nivel } from '../lib/types'

export function Clientes() {
  const navegar = useNavigate()
  const clientes = useConsulta(consultas.clientes)
  const servicios = useConsulta(consultas.servicios)
  const [texto, setTexto] = useState('')
  const [nuevo, setNuevo] = useState(false)

  /** Por cliente: cantidad de servicios activos y el nivel más urgente. */
  const resumen = useMemo(() => {
    const m = new Map<string, { activos: number; peor: Nivel | null }>()
    for (const s of servicios.datos ?? []) {
      if (s.estado !== 'activo') continue
      const r = m.get(s.cliente_id) ?? { activos: 0, peor: null }
      r.activos++
      if (!r.peor || NIVELES[s.nivel].orden < NIVELES[r.peor].orden) r.peor = s.nivel
      m.set(s.cliente_id, r)
    }
    return m
  }, [servicios.datos])

  const filtrados = useMemo(() => {
    const t = texto.trim().toLowerCase()
    return (clientes.datos ?? []).filter((c) => !t || [c.razon_social, c.ruc ?? '', c.contacto ?? '', c.correo ?? ''].some((v) => v.toLowerCase().includes(t)))
  }, [clientes.datos, texto])

  if (clientes.cargando && !clientes.datos) return <Cargando />

  return (
    <div>
      <Encabezado titulo="Clientes">
        <Boton
          variante="secundario"
          disabled={!filtrados.length}
          onClick={() =>
            descargarCsv(`clientes_${hoyLima()}.csv`, filtrados, [
              { titulo: 'Razón social', valor: (c) => c.razon_social },
              { titulo: 'RUC', valor: (c) => c.ruc },
              { titulo: 'Contacto', valor: (c) => c.contacto },
              { titulo: 'Correo', valor: (c) => c.correo },
              { titulo: 'Teléfono', valor: (c) => c.telefono },
              { titulo: 'Servicios activos', valor: (c) => resumen.get(c.id)?.activos ?? 0 },
              { titulo: 'Notas', valor: (c) => c.notas },
            ])
          }
        >
          Exportar CSV
        </Boton>
        <Boton onClick={() => setNuevo(true)}>+ Nuevo cliente</Boton>
      </Encabezado>
      <MensajeError mensaje={clientes.error} />

      <Entrada type="search" className="mb-4 max-w-md" placeholder="Buscar por razón social, RUC, contacto…" value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Buscar clientes" />

      <Tarjeta>
        {filtrados.length === 0 ? (
          <Vacio>No hay clientes que coincidan.</Vacio>
        ) : (
          <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {filtrados.map((c) => {
              const r = resumen.get(c.id)
              return (
                <li key={c.id}>
                  <Link to={`/clientes/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{c.razon_social}</p>
                      <p className="truncate text-xs text-neutral-500">
                        {[c.ruc && `RUC ${c.ruc}`, c.contacto, c.correo].filter(Boolean).join(' · ') || 'Sin datos de contacto'}
                      </p>
                    </div>
                    <span className="whitespace-nowrap text-xs text-neutral-500">
                      {r?.activos ?? 0} {r?.activos === 1 ? 'servicio' : 'servicios'}
                    </span>
                    {r?.peor && r.peor !== 'vigente' && <BadgeNivel nivel={r.peor} />}
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </Tarjeta>

      <Modal titulo="Nuevo cliente" abierto={nuevo} onCerrar={() => setNuevo(false)}>
        <ClienteForm onCancelar={() => setNuevo(false)} onGuardado={(id) => navegar(`/clientes/${id}`)} />
      </Modal>
    </div>
  )
}
