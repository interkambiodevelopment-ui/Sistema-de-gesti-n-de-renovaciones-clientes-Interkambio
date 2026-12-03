import { useState, type FormEvent } from 'react'
import { etiquetaTipo, MONEDAS } from '../lib/catalogos'
import { duracionDe, sumarDuracion, textoDuracion } from '../lib/duracion'
import { enlaceCorreo, enlaceWhatsapp, numeroWhatsapp } from '../lib/enlaces'
import { formatoFecha } from '../lib/fechas'
import { aplicarPlantilla } from '../lib/plantillas'
import { mensajeError, supabase } from '../lib/supabase'
import type { Moneda, PlantillaMensaje, ServicioVista } from '../lib/types'
import { AreaTexto, Boton, Campo, Entrada, MensajeError, Selector } from './ui'

/** Renovar en un clic: propone el nuevo vencimiento sumando el periodo (sección 9). */
export function RenovarForm({ servicio, onListo, onCancelar }: { servicio: ServicioVista; onListo: () => void; onCancelar: () => void }) {
  const [vencimiento, setVencimiento] = useState(sumarDuracion(servicio.fecha_vencimiento, duracionDe(servicio)))
  const [monto, setMonto] = useState(servicio.costo != null ? String(servicio.costo) : '')
  const [moneda, setMoneda] = useState<Moneda>(servicio.moneda)
  const [nota, setNota] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setGuardando(true)
    const { error: err } = await supabase.rpc('registrar_renovacion', {
      p_servicio_id: servicio.id,
      p_vencimiento_nuevo: vencimiento,
      p_monto: monto === '' ? null : Number(monto),
      p_moneda: moneda,
      p_nota: nota,
    })
    setGuardando(false)
    if (err) return setError(mensajeError(err))
    onListo()
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <p className="text-sm text-slate-600 dark:text-slate-400">
        <strong className="text-slate-900 dark:text-slate-100">{servicio.nombre}</strong> · {servicio.cliente}
        <br />
        Vencimiento actual: {formatoFecha(servicio.fecha_vencimiento)} · Duración: {textoDuracion(duracionDe(servicio))}
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        <Campo etiqueta="Nuevo vencimiento" className="sm:col-span-3">
          <Entrada type="date" value={vencimiento} min={servicio.fecha_vencimiento} onChange={(e) => setVencimiento(e.target.value)} required />
        </Campo>
        <Campo etiqueta="Monto cobrado" className="sm:col-span-2">
          <Entrada type="number" min={0} step="0.01" value={monto} onChange={(e) => setMonto(e.target.value)} />
        </Campo>
        <Campo etiqueta="Moneda">
          <Selector value={moneda} onChange={(e) => setMoneda(e.target.value as Moneda)}>
            {MONEDAS.map((m) => (
              <option key={m.valor} value={m.valor}>
                {m.valor}
              </option>
            ))}
          </Selector>
        </Campo>
        <Campo etiqueta="Nota" className="sm:col-span-3">
          <AreaTexto rows={2} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: pagó por transferencia, factura F001-123" />
        </Campo>
      </div>
      <MensajeError mensaje={error} />
      <div className="flex justify-end gap-2">
        <Boton variante="secundario" onClick={onCancelar}>
          Cancelar
        </Boton>
        <Boton type="submit" disabled={guardando}>
          {guardando ? 'Registrando…' : 'Registrar renovación'}
        </Boton>
      </div>
    </form>
  )
}

const MOTIVOS_RAPIDOS = [
  'El cliente solicitó la cancelación',
  'El cliente cambió de proveedor',
  'El cliente ya no necesita el servicio',
  'Falta de pago',
  'Cierre o cese de operaciones del cliente',
  'Motivo externo (proveedor o fabricante)',
]

/** Cancelar un servicio indicando el motivo (RF-09). Deja de generar alertas. */
export function CancelarForm({ servicio, onListo, onCancelar }: { servicio: ServicioVista; onListo: () => void; onCancelar: () => void }) {
  const [motivo, setMotivo] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!motivo.trim()) return setError('Indica el motivo de la cancelación.')
    setGuardando(true)
    const { error: err } = await supabase
      .from('servicios')
      .update({ estado: 'cancelado', motivo_cancelacion: motivo.trim(), gestion: 'no_renovo' })
      .eq('id', servicio.id)
    setGuardando(false)
    if (err) return setError(mensajeError(err))
    onListo()
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <p className="text-sm text-slate-600 dark:text-slate-400">
        El servicio <strong className="text-slate-900 dark:text-slate-100">{servicio.nombre}</strong> ({etiquetaTipo(servicio.tipo)}) de {servicio.cliente} dejará de generar alertas
        y su gestión pasará a «No renovó». El historial se conserva y se puede reactivar desde la ficha del servicio.
      </p>
      <div>
        <p className="mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">Motivo</p>
        <div className="mb-2 flex flex-wrap gap-1.5">
          {MOTIVOS_RAPIDOS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMotivo(m)}
              className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
                motivo === m
                  ? 'border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200'
                  : 'border-slate-300 text-slate-600 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        <AreaTexto
          rows={3}
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          required
          aria-label="Motivo"
          placeholder="Elige un motivo o escríbelo. Puedes agregar detalles, por ejemplo: «Pidió cancelar por correo el 03/12»."
        />
      </div>
      <MensajeError mensaje={error} />
      <div className="flex justify-end gap-2">
        <Boton variante="secundario" onClick={onCancelar}>
          Volver
        </Boton>
        <Boton type="submit" variante="peligro" disabled={guardando}>
          {guardando ? 'Cancelando…' : 'Cancelar servicio'}
        </Boton>
      </div>
    </form>
  )
}

/** Mensaje sugerido al cliente con botón Copiar (RF-12). */
export function MensajeSugerido({
  servicio,
  plantilla,
  onAvisado,
}: {
  servicio: ServicioVista
  plantilla: PlantillaMensaje | undefined
  onAvisado?: () => void
}) {
  const [copiado, setCopiado] = useState(false)
  if (!plantilla) return <p className="text-sm text-slate-500">No hay plantilla para este nivel.</p>
  const asunto = aplicarPlantilla(plantilla.asunto, servicio)
  const cuerpo = aplicarPlantilla(plantilla.cuerpo, servicio)

  const correo = servicio.cliente_correo?.trim() || null
  const whatsapp = numeroWhatsapp(servicio.cliente_telefono)

  async function copiar() {
    await navigator.clipboard.writeText(`${asunto}\n\n${cuerpo}`)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }

  const claseEnlace =
    'inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium text-white shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600'

  return (
    <div className="space-y-3">
      <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm dark:border-slate-700 dark:bg-slate-800">
        <p className="mb-2 font-semibold">{asunto}</p>
        <p className="whitespace-pre-line text-slate-700 dark:text-slate-300">{cuerpo}</p>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        {correo ? (
          <a href={enlaceCorreo(correo, asunto, cuerpo)} className={`${claseEnlace} bg-blue-600 hover:bg-blue-700`}>
            ✉️ Abrir en correo
          </a>
        ) : (
          <span className="rounded-lg border border-dashed border-slate-300 px-3 py-2 text-center text-xs text-slate-500 dark:border-slate-600">Sin correo registrado</span>
        )}
        {whatsapp ? (
          <a href={enlaceWhatsapp(whatsapp, `${asunto}\n\n${cuerpo}`)} target="_blank" rel="noopener noreferrer" className={`${claseEnlace} bg-green-600 hover:bg-green-700`}>
            💬 Enviar por WhatsApp
          </a>
        ) : (
          <span className="rounded-lg border border-dashed border-slate-300 px-3 py-2 text-center text-xs text-slate-500 dark:border-slate-600">
            {servicio.cliente_telefono ? 'El teléfono no es un celular válido' : 'Sin celular registrado'}
          </span>
        )}
        <Boton variante="secundario" onClick={copiar}>
          {copiado ? '¡Copiado!' : '📋 Copiar mensaje'}
        </Boton>
      </div>

      {onAvisado && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
          <p className="text-xs text-slate-500">Después de enviarlo, márcalo para que quede en el historial.</p>
          <Boton onClick={onAvisado}>Marcar como avisado</Boton>
        </div>
      )}
    </div>
  )
}
