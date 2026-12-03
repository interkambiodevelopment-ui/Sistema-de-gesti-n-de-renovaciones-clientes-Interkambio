import { useState, type FormEvent, type ReactNode } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { GESTIONES, MONEDAS, NIVELES, TIPOS } from '../lib/catalogos'
import { consultas, useConsulta } from '../lib/datos'
import { columnasDuracion, DURACIONES_COMUNES, duracionDe, mismaDuracion, sumarDuracion, textoDuracion, validarDuracion, type Duracion, type Unidad } from '../lib/duracion'
import { diferenciaDias, formatoFecha, hoyLima, sumarDias } from '../lib/fechas'
import { mensajeError, supabase } from '../lib/supabase'
import { TIPOS_SERVICIO } from '../lib/tiposServicio'
import type { Cliente, DetalleServicio, EstadoGestion, Moneda, Perfil, Servicio, TipoServicio } from '../lib/types'
import { AreaTexto, Boton, Campo, Entrada, MensajeError, Selector } from './ui'

interface Props {
  servicio?: Servicio | null
  clienteIdInicial?: string
  clientes: Cliente[]
  perfiles: Perfil[]
  onGuardado: () => void
  onCancelar: () => void
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-3 border-t border-slate-200 pt-4 first:border-t-0 first:pt-0 dark:border-slate-700">
      <legend className="sr-only">{titulo}</legend>
      <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{titulo}</p>
      {children}
    </fieldset>
  )
}

const UMBRALES_ESTANDAR = [60, 30, 15, 7]
const NIVELES_UMBRAL = ['por_avisar', 'proximo', 'urgente', 'critico'] as const

/** Qué pasará con los avisos según el vencimiento elegido. */
function textoPrimerAviso(hoy: string, vencimiento: string, umbrales: number[]): string {
  const dias = diferenciaDias(hoy, vencimiento)
  if (dias <= 0) return 'Ya está vencido: aparecerá como Vencido y se avisará en la próxima revisión diaria.'
  if (dias > umbrales[0]) return `Primer aviso el ${formatoFecha(sumarDias(vencimiento, -umbrales[0]))} (${umbrales[0]} días antes); luego a los ${umbrales.slice(1).join(', ')} días y al vencer.`
  const i = umbrales.reduce((acc, u, idx) => (dias <= u ? idx : acc), 0)
  return `Faltan ${dias} días: entra directamente en nivel ${NIVELES[NIVELES_UMBRAL[i]].etiqueta} y se avisará en la próxima revisión diaria.`
}

export function ServicioForm({ servicio, clienteIdInicial, clientes, perfiles, onGuardado, onCancelar }: Props) {
  const hoy = hoyLima()
  const { perfil } = useAuth()
  const configuracion = useConsulta(consultas.configuracion)

  const tipoInicial = servicio?.tipo ?? 'dominio'
  const [tipo, setTipo] = useState<TipoServicio>(tipoInicial)
  const [clienteId, setClienteId] = useState(servicio?.cliente_id ?? clienteIdInicial ?? '')
  const [nombre, setNombre] = useState(servicio?.nombre ?? '')
  const [proveedor, setProveedor] = useState(servicio?.proveedor ?? '')
  const [fechaInicio, setFechaInicio] = useState(servicio?.fecha_inicio ?? hoy)
  const duracionInicial: Duracion = servicio ? duracionDe(servicio) : { cantidad: TIPOS_SERVICIO[tipoInicial].periodoPorDefecto, unidad: 'meses' }
  const [cantidadDuracion, setCantidadDuracion] = useState(String(duracionInicial.cantidad))
  const [unidad, setUnidad] = useState<Unidad>(duracionInicial.unidad)
  const [vencimiento, setVencimiento] = useState(servicio?.fecha_vencimiento ?? sumarDuracion(hoy, duracionInicial))
  // En un servicio nuevo el vencimiento se calcula solo hasta que el usuario lo cambie a mano.
  const [vencimientoManual, setVencimientoManual] = useState(Boolean(servicio))
  const [costo, setCosto] = useState(servicio?.costo != null ? String(servicio.costo) : '')
  const [moneda, setMoneda] = useState<Moneda>(servicio?.moneda ?? 'PEN')
  const [cantidad, setCantidad] = useState(servicio?.cantidad != null ? String(servicio.cantidad) : '')
  const [detalle, setDetalle] = useState<DetalleServicio>(servicio?.detalle ?? {})
  const [responsableId, setResponsableId] = useState(servicio ? (servicio.responsable_id ?? '') : (perfil?.id ?? ''))
  const [gestion, setGestion] = useState<EstadoGestion>(servicio?.gestion ?? 'sin_contactar')
  const [otroPeriodo, setOtroPeriodo] = useState(!DURACIONES_COMUNES.some((d) => mismaDuracion(d, duracionInicial)))
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  const cfg = TIPOS_SERVICIO[tipo]
  const umbrales = configuracion.datos?.find((c) => c.tipo === tipo)?.umbrales ?? UMBRALES_ESTANDAR

  const duracion: Duracion = { cantidad: Number(cantidadDuracion), unidad }

  function recalcular(inicio: string, d: Duracion) {
    if (!vencimientoManual && inicio && d.cantidad > 0) setVencimiento(sumarDuracion(inicio, d))
  }

  function cambiarDuracion(d: { cantidad: string; unidad: Unidad }) {
    setCantidadDuracion(d.cantidad)
    setUnidad(d.unidad)
    recalcular(fechaInicio, { cantidad: Number(d.cantidad), unidad: d.unidad })
  }

  function cambiarTipo(t: TipoServicio) {
    setTipo(t)
    if (!servicio) {
      setOtroPeriodo(false)
      cambiarDuracion({ cantidad: String(TIPOS_SERVICIO[t].periodoPorDefecto), unidad: 'meses' })
    }
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!clienteId) return setError('Elige el cliente.')
    if (!nombre.trim()) return setError(`Completa «${cfg.nombre.etiqueta}».`)
    if (!vencimiento) return setError(`Indica «${cfg.vencimiento}».`)
    if (fechaInicio && vencimiento <= fechaInicio) return setError(`«${cfg.vencimiento}» debe ser posterior a «${cfg.inicio}».`)
    const errorDuracion = validarDuracion(duracion)
    if (errorDuracion) return setError(errorDuracion)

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
      ...columnasDuracion(duracion),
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

  const simbolo = moneda === 'USD' ? 'US$' : 'S/'

  return (
    <form onSubmit={guardar} className="space-y-5">
      <Seccion titulo="Cliente y tipo de servicio">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Cliente *">
            <Selector value={clienteId} onChange={(e) => setClienteId(e.target.value)} required>
              <option value="">Elige un cliente…</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.razon_social}
                </option>
              ))}
            </Selector>
          </Campo>
          <Campo etiqueta="Tipo de servicio *">
            <Selector value={tipo} onChange={(e) => cambiarTipo(e.target.value as TipoServicio)}>
              {TIPOS.map((t) => (
                <option key={t.valor} value={t.valor}>
                  {t.etiqueta}
                </option>
              ))}
            </Selector>
          </Campo>
        </div>
        <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900 dark:bg-blue-950/50 dark:text-blue-200">{cfg.descripcion}</p>
      </Seccion>

      <Seccion titulo="Datos del servicio">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta={`${cfg.nombre.etiqueta} *`} ayuda={cfg.nombre.ayuda}>
            <Entrada value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder={`Ej.: ${cfg.nombre.ejemplo}`} required />
          </Campo>
          <Campo etiqueta={cfg.proveedor.etiqueta} ayuda={cfg.proveedor.ayuda}>
            <Entrada value={proveedor} onChange={(e) => setProveedor(e.target.value)} placeholder={`Ej.: ${cfg.proveedor.ejemplo}`} />
          </Campo>
          {cfg.cantidad && (
            <Campo etiqueta={cfg.cantidad.etiqueta} ayuda={cfg.cantidad.ayuda}>
              <Entrada type="number" min={0} step={1} value={cantidad} onChange={(e) => setCantidad(e.target.value)} placeholder={`Ej.: ${cfg.cantidad.ejemplo}`} />
            </Campo>
          )}
          {cfg.detalle.map((d) => (
            <Campo key={d.clave} etiqueta={d.etiqueta} ayuda={d.ayuda} className={d.multilinea ? 'sm:col-span-2' : ''}>
              {d.multilinea ? (
                <AreaTexto rows={2} value={detalle[d.clave] ?? ''} onChange={(e) => setDetalle({ ...detalle, [d.clave]: e.target.value })} placeholder={`Ej.: ${d.ejemplo}`} />
              ) : (
                <Entrada
                  value={detalle[d.clave] ?? ''}
                  onChange={(e) => setDetalle({ ...detalle, [d.clave]: e.target.value })}
                  placeholder={d.ejemplo === 'Opcional' ? 'Opcional' : `Ej.: ${d.ejemplo}`}
                  autoComplete="off"
                />
              )}
            </Campo>
          ))}
        </div>
      </Seccion>

      <Seccion titulo="Fechas y renovación">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta={cfg.inicio}>
            <Entrada
              type="date"
              value={fechaInicio ?? ''}
              onChange={(e) => {
                setFechaInicio(e.target.value)
                recalcular(e.target.value, duracion)
              }}
            />
          </Campo>
          <div>
            <span className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">{cfg.periodo} *</span>
            <div className="flex flex-wrap gap-1.5">
              {DURACIONES_COMUNES.map((d) => (
                <button
                  key={`${d.cantidad}${d.unidad}`}
                  type="button"
                  onClick={() => {
                    setOtroPeriodo(false)
                    cambiarDuracion({ cantidad: String(d.cantidad), unidad: d.unidad })
                  }}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    !otroPeriodo && mismaDuracion(duracion, d)
                      ? 'border-blue-500 bg-blue-600 text-white dark:bg-blue-500'
                      : 'border-slate-300 hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800'
                  }`}
                >
                  {textoDuracion(d)}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setOtroPeriodo(true)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  otroPeriodo ? 'border-blue-500 bg-blue-600 text-white dark:bg-blue-500' : 'border-slate-300 hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800'
                }`}
              >
                Otro
              </button>
            </div>
            {otroPeriodo && (
              <span className="mt-2 flex items-center gap-2">
                <Entrada
                  type="number"
                  min={1}
                  max={unidad === 'dias' ? 365 : 120}
                  value={cantidadDuracion}
                  onChange={(e) => cambiarDuracion({ cantidad: e.target.value, unidad })}
                  className="w-24"
                  aria-label="Duración"
                  autoFocus
                />
                <span className="w-28">
                  <Selector value={unidad} onChange={(e) => cambiarDuracion({ cantidad: cantidadDuracion, unidad: e.target.value as Unidad })} aria-label="Unidad">
                    <option value="dias">días</option>
                    <option value="meses">meses</option>
                  </Selector>
                </span>
              </span>
            )}
          </div>
          <Campo
            etiqueta={`${cfg.vencimiento} *`}
            ayuda={vencimientoManual ? 'Fecha escrita a mano.' : `Se calcula sola: ${cfg.inicio.toLowerCase()} + ${textoDuracion(duracion)}. Puedes cambiarla.`}
          >
            <Entrada
              type="date"
              value={vencimiento}
              onChange={(e) => {
                setVencimiento(e.target.value)
                setVencimientoManual(true)
              }}
              required
            />
          </Campo>
          <Campo etiqueta={cfg.costo} ayuda="Lo que se cobrará al renovar. Déjalo vacío si aún no se sabe.">
            <div className="flex gap-2">
              <span className="w-28 shrink-0">
                <Selector value={moneda} onChange={(e) => setMoneda(e.target.value as Moneda)} aria-label="Moneda">
                  {MONEDAS.map((m) => (
                    <option key={m.valor} value={m.valor}>
                      {m.valor === 'USD' ? 'US$' : 'S/'}
                    </option>
                  ))}
                </Selector>
              </span>
              <span className="min-w-0 flex-1">
                <Entrada type="number" min={0} step="0.01" value={costo} onChange={(e) => setCosto(e.target.value)} placeholder={`${simbolo} 0.00`} />
              </span>
            </div>
          </Campo>
        </div>
        {vencimiento && (
          <p className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
            <span aria-hidden="true">🔔</span>
            <span>{textoPrimerAviso(hoy, vencimiento, umbrales)}</span>
          </p>
        )}
      </Seccion>

      <Seccion titulo="Seguimiento">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Responsable" ayuda="Recibe los avisos de este servicio y hace el seguimiento con el cliente.">
            <Selector value={responsableId} onChange={(e) => setResponsableId(e.target.value)}>
              <option value="">Sin asignar (nadie recibe los avisos internos)</option>
              {perfiles
                .filter((p) => p.activo || p.id === responsableId)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre || p.correo}
                    {p.id === perfil?.id ? ' (yo)' : ''}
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
        </div>
      </Seccion>

      <MensajeError mensaje={error} />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
        <span className="text-xs text-slate-500">* Obligatorio</span>
        <div className="flex gap-2">
          <Boton variante="secundario" onClick={onCancelar}>
            Cancelar
          </Boton>
          <Boton type="submit" disabled={guardando}>
            {guardando ? 'Guardando…' : servicio ? 'Guardar cambios' : 'Registrar servicio'}
          </Boton>
        </div>
      </div>
    </form>
  )
}
