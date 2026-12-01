import { useState, type FormEvent } from 'react'
import { MONEDAS, TIPOS, GESTIONES } from '../lib/catalogos'
import { hoyLima, sumarMeses } from '../lib/fechas'
import { mensajeError, supabase } from '../lib/supabase'
import type { Cliente, DetalleServicio, EstadoGestion, Moneda, Perfil, Servicio, TipoServicio } from '../lib/types'
import { AreaTexto, Boton, Campo, Entrada, MensajeError, Selector } from './ui'

/** Etiquetas y campos propios de cada tipo de servicio (sección 2). */
const POR_TIPO: Record<
  TipoServicio,
  { nombre: string; proveedor: string; cantidad?: string; detalle: { clave: keyof DetalleServicio; etiqueta: string; multilinea?: boolean; ayuda?: string }[] }
> = {
  dominio: { nombre: 'Dominio', proveedor: 'Registrador', detalle: [] },
  hosting: { nombre: 'Plan de hosting', proveedor: 'Proveedor', detalle: [{ clave: 'servidor', etiqueta: 'Servidor' }] },
  antivirus: {
    nombre: 'Producto',
    proveedor: 'Fabricante',
    cantidad: 'Cantidad de licencias',
    detalle: [
      { clave: 'clave', etiqueta: 'Clave de licencia', ayuda: 'Solo visible para usuarios con sesión iniciada.' },
      { clave: 'contrato', etiqueta: 'N.º de contrato' },
    ],
  },
  mantenimiento: {
    nombre: 'Tipo de contrato',
    proveedor: 'Proveedor',
    cantidad: 'Equipos cubiertos',
    detalle: [
      { clave: 'sla', etiqueta: 'SLA' },
      { clave: 'equipos', etiqueta: 'Detalle de equipos', multilinea: true },
    ],
  },
  infraestructura: {
    nombre: 'Servicio (nube, redes, servidores)',
    proveedor: 'Proveedor',
    detalle: [{ clave: 'alcance', etiqueta: 'Alcance', multilinea: true }],
  },
}

interface Props {
  servicio?: Servicio | null
  clienteIdInicial?: string
  clientes: Cliente[]
  perfiles: Perfil[]
  onGuardado: () => void
  onCancelar: () => void
}

export function ServicioForm({ servicio, clienteIdInicial, clientes, perfiles, onGuardado, onCancelar }: Props) {
  const hoy = hoyLima()
  const [tipo, setTipo] = useState<TipoServicio>(servicio?.tipo ?? 'dominio')
  const [clienteId, setClienteId] = useState(servicio?.cliente_id ?? clienteIdInicial ?? '')
  const [nombre, setNombre] = useState(servicio?.nombre ?? '')
  const [proveedor, setProveedor] = useState(servicio?.proveedor ?? '')
  const [fechaInicio, setFechaInicio] = useState(servicio?.fecha_inicio ?? hoy)
  const [periodo, setPeriodo] = useState(String(servicio?.periodo_meses ?? 12))
  const [vencimiento, setVencimiento] = useState(servicio?.fecha_vencimiento ?? sumarMeses(hoy, 12))
  const [costo, setCosto] = useState(servicio?.costo != null ? String(servicio.costo) : '')
  const [moneda, setMoneda] = useState<Moneda>(servicio?.moneda ?? 'PEN')
  const [cantidad, setCantidad] = useState(servicio?.cantidad != null ? String(servicio.cantidad) : '')
  const [detalle, setDetalle] = useState<DetalleServicio>(servicio?.detalle ?? {})
  const [responsableId, setResponsableId] = useState(servicio?.responsable_id ?? '')
  const [gestion, setGestion] = useState<EstadoGestion>(servicio?.gestion ?? 'sin_contactar')
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  const cfg = POR_TIPO[tipo]

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!clienteId) return setError('Selecciona un cliente.')
    if (!vencimiento) return setError('Indica la fecha de vencimiento.')

    // Solo se guardan los campos de detalle que corresponden al tipo elegido
    const detalleLimpio: DetalleServicio = {}
    for (const d of cfg.detalle) {
      const v = detalle[d.clave]?.trim()
      if (v) detalleLimpio[d.clave] = v
    }

    const fila = {
      cliente_id: clienteId,
      tipo,
      nombre: nombre.trim(),
      proveedor: proveedor.trim() || null,
      fecha_inicio: fechaInicio || null,
      fecha_vencimiento: vencimiento,
      periodo_meses: Number(periodo) || 12,
      costo: costo === '' ? null : Number(costo),
      moneda,
      cantidad: cfg.cantidad && cantidad !== '' ? Number(cantidad) : null,
      detalle: detalleLimpio,
      responsable_id: responsableId || null,
      gestion,
    }

    setGuardando(true)
    const { error: err } = servicio
      ? await supabase.from('servicios').update(fila).eq('id', servicio.id)
      : await supabase.from('servicios').insert(fila)
    setGuardando(false)
    if (err) return setError(mensajeError(err))
    onGuardado()
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Cliente">
          <Selector value={clienteId} onChange={(e) => setClienteId(e.target.value)} required>
            <option value="">Selecciona…</option>
            {clientes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.razon_social}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta="Tipo de servicio">
          <Selector value={tipo} onChange={(e) => setTipo(e.target.value as TipoServicio)}>
            {TIPOS.map((t) => (
              <option key={t.valor} value={t.valor}>
                {t.etiqueta}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta={cfg.nombre}>
          <Entrada value={nombre} onChange={(e) => setNombre(e.target.value)} required />
        </Campo>
        <Campo etiqueta={cfg.proveedor}>
          <Entrada value={proveedor} onChange={(e) => setProveedor(e.target.value)} />
        </Campo>
        {cfg.cantidad && (
          <Campo etiqueta={cfg.cantidad}>
            <Entrada type="number" min={0} step={1} value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
          </Campo>
        )}
        {cfg.detalle.map((d) => (
          <Campo key={d.clave} etiqueta={d.etiqueta} ayuda={d.ayuda} className={d.multilinea ? 'sm:col-span-2' : ''}>
            {d.multilinea ? (
              <AreaTexto rows={2} value={detalle[d.clave] ?? ''} onChange={(e) => setDetalle({ ...detalle, [d.clave]: e.target.value })} />
            ) : (
              <Entrada value={detalle[d.clave] ?? ''} onChange={(e) => setDetalle({ ...detalle, [d.clave]: e.target.value })} autoComplete="off" />
            )}
          </Campo>
        ))}
      </div>

      <fieldset className="grid gap-4 border-t border-neutral-200 pt-4 sm:grid-cols-3 dark:border-neutral-700">
        <Campo etiqueta="Inicio de vigencia">
          <Entrada type="date" value={fechaInicio ?? ''} onChange={(e) => setFechaInicio(e.target.value)} />
        </Campo>
        <Campo etiqueta="Periodo (meses)">
          <Entrada
            type="number"
            min={1}
            max={120}
            value={periodo}
            onChange={(e) => {
              setPeriodo(e.target.value)
              if (!servicio && fechaInicio && Number(e.target.value) > 0) setVencimiento(sumarMeses(fechaInicio, Number(e.target.value)))
            }}
            required
          />
        </Campo>
        <Campo etiqueta="Vencimiento">
          <Entrada type="date" value={vencimiento} onChange={(e) => setVencimiento(e.target.value)} required />
        </Campo>
        <Campo etiqueta="Costo de renovación">
          <Entrada type="number" min={0} step="0.01" value={costo} onChange={(e) => setCosto(e.target.value)} />
        </Campo>
        <Campo etiqueta="Moneda">
          <Selector value={moneda} onChange={(e) => setMoneda(e.target.value as Moneda)}>
            {MONEDAS.map((m) => (
              <option key={m.valor} value={m.valor}>
                {m.etiqueta}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta="Responsable" ayuda="Recibe las alertas de este servicio.">
          <Selector value={responsableId} onChange={(e) => setResponsableId(e.target.value)}>
            <option value="">Sin asignar</option>
            {perfiles
              .filter((p) => p.activo || p.id === responsableId)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre || p.correo}
                </option>
              ))}
          </Selector>
        </Campo>
        {servicio && (
          <Campo etiqueta="Estado de gestión">
            <Selector value={gestion} onChange={(e) => setGestion(e.target.value as EstadoGestion)}>
              {GESTIONES.map((g) => (
                <option key={g.valor} value={g.valor}>
                  {g.etiqueta}
                </option>
              ))}
            </Selector>
          </Campo>
        )}
      </fieldset>

      <MensajeError mensaje={error} />
      <div className="flex justify-end gap-2">
        <Boton variante="secundario" onClick={onCancelar}>
          Cancelar
        </Boton>
        <Boton type="submit" disabled={guardando}>
          {guardando ? 'Guardando…' : servicio ? 'Guardar cambios' : 'Registrar servicio'}
        </Boton>
      </div>
    </form>
  )
}
