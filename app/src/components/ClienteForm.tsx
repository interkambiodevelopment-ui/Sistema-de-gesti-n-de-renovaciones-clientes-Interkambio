import { useState, type FormEvent } from 'react'
import { mensajeError, supabase } from '../lib/supabase'
import type { Cliente } from '../lib/types'
import { AreaTexto, Boton, Campo, Entrada, MensajeError } from './ui'

export function ClienteForm({ cliente, onGuardado, onCancelar }: { cliente?: Cliente | null; onGuardado: (id: string) => void; onCancelar: () => void }) {
  const [f, setF] = useState({
    razon_social: cliente?.razon_social ?? '',
    ruc: cliente?.ruc ?? '',
    contacto: cliente?.contacto ?? '',
    correo: cliente?.correo ?? '',
    telefono: cliente?.telefono ?? '',
    notas: cliente?.notas ?? '',
  })
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const cambiar = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const limpio = (v: string) => v.trim() || null
    const fila = {
      razon_social: f.razon_social.trim(),
      ruc: limpio(f.ruc),
      contacto: limpio(f.contacto),
      correo: limpio(f.correo),
      telefono: limpio(f.telefono),
      notas: limpio(f.notas),
    }
    setGuardando(true)
    const res = cliente
      ? await supabase.from('clientes').update(fila).eq('id', cliente.id).select('id').single()
      : await supabase.from('clientes').insert(fila).select('id').single()
    setGuardando(false)
    if (res.error) return setError(mensajeError(res.error))
    onGuardado(res.data.id)
  }

  return (
    <form onSubmit={guardar} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Razón social" className="sm:col-span-2">
          <Entrada value={f.razon_social} onChange={cambiar('razon_social')} required />
        </Campo>
        <Campo etiqueta="RUC o documento">
          <Entrada value={f.ruc} onChange={cambiar('ruc')} inputMode="numeric" maxLength={11} />
        </Campo>
        <Campo etiqueta="Contacto">
          <Entrada value={f.contacto} onChange={cambiar('contacto')} />
        </Campo>
        <Campo etiqueta="Correo">
          <Entrada type="email" value={f.correo} onChange={cambiar('correo')} />
        </Campo>
        <Campo etiqueta="Teléfono">
          <Entrada type="tel" value={f.telefono} onChange={cambiar('telefono')} />
        </Campo>
        <Campo etiqueta="Notas" className="sm:col-span-2">
          <AreaTexto rows={2} value={f.notas} onChange={cambiar('notas')} />
        </Campo>
      </div>
      <MensajeError mensaje={error} />
      <div className="flex justify-end gap-2">
        <Boton variante="secundario" onClick={onCancelar}>
          Cancelar
        </Boton>
        <Boton type="submit" disabled={guardando}>
          {guardando ? 'Guardando…' : cliente ? 'Guardar cambios' : 'Crear cliente'}
        </Boton>
      </div>
    </form>
  )
}
