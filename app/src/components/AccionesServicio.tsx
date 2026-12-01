import { useState, type FormEvent } from 'react'
import { etiquetaTipo, MONEDAS } from '../lib/catalogos'
import { formatoFecha, sumarMeses } from '../lib/fechas'
import { aplicarPlantilla } from '../lib/plantillas'
import { mensajeError, supabase } from '../lib/supabase'
import type { Moneda, PlantillaMensaje, ServicioVista } from '../lib/types'
import { AreaTexto, Boton, Campo, Entrada, MensajeError, Selector } from './ui'

/** Renovar en un clic: propone el nuevo vencimiento sumando el periodo (sección 9). */
export function RenovarForm({ servicio, onListo, onCancelar }: { servicio: ServicioVista; onListo: () => void; onCancelar: () => void }) {
  const [vencimiento, setVencimiento] = useState(sumarMeses(servicio.fecha_vencimiento, servicio.periodo_meses))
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
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        <strong className="text-neutral-900 dark:text-neutral-100">{servicio.nombre}</strong> · {servicio.cliente}
        <br />
        Vencimiento actual: {formatoFecha(servicio.fecha_vencimiento)} · Periodo: {servicio.periodo_meses} meses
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
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        El servicio <strong className="text-neutral-900 dark:text-neutral-100">{servicio.nombre}</strong> ({etiquetaTipo(servicio.tipo)}) de {servicio.cliente} dejará de generar alertas. El historial se conserva.
      </p>
      <Campo etiqueta="Motivo">
        <AreaTexto rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} required placeholder="Ej.: el cliente migró a otro proveedor" />
      </Campo>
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
  if (!plantilla) return <p className="text-sm text-neutral-500">No hay plantilla para este nivel.</p>
  const asunto = aplicarPlantilla(plantilla.asunto, servicio)
  const cuerpo = aplicarPlantilla(plantilla.cuerpo, servicio)

  async function copiar() {
    await navigator.clipboard.writeText(`${asunto}\n\n${cuerpo}`)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }

  return (
    <div className="space-y-3">
      <div className="rounded-md border border-neutral-200 bg-neutral-50 p-3 text-sm dark:border-neutral-700 dark:bg-neutral-800">
        <p className="mb-2 font-semibold">{asunto}</p>
        <p className="whitespace-pre-line text-neutral-700 dark:text-neutral-300">{cuerpo}</p>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        {onAvisado && (
          <Boton variante="secundario" onClick={onAvisado}>
            Marcar como avisado
          </Boton>
        )}
        <Boton onClick={copiar}>{copiado ? '¡Copiado!' : 'Copiar mensaje'}</Boton>
      </div>
    </div>
  )
}
