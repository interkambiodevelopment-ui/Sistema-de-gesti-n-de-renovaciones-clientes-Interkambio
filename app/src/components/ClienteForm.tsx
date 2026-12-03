import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { consultas, useConsulta } from '../lib/datos'
import { correoValido, nombreComparable, revisarDocumentoComo, tipoDocumentoDe, type TipoDocumento } from '../lib/documentos'
import { numeroWhatsapp } from '../lib/enlaces'
import { mensajeError, supabase } from '../lib/supabase'
import type { Cliente } from '../lib/types'
import { AreaTexto, Boton, Campo, Entrada, MensajeError, Selector } from './ui'

function Seccion({ titulo, descripcion, children }: { titulo: string; descripcion?: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-3 border-t border-slate-200 pt-4 first:border-t-0 first:pt-0 dark:border-slate-700">
      <legend className="sr-only">{titulo}</legend>
      <div>
        <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">{titulo}</p>
        {descripcion && <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">{descripcion}</p>}
      </div>
      {children}
    </fieldset>
  )
}

/** Mensaje bajo un campo: verde si está bien, ámbar si hay que revisarlo. */
function Indicacion({ tono, children }: { tono: 'ok' | 'aviso' | 'neutro'; children: ReactNode }) {
  const color = tono === 'ok' ? 'text-green-700 dark:text-green-400' : tono === 'aviso' ? 'text-amber-700 dark:text-amber-400' : 'text-slate-500'
  return <span className={`mt-1 block text-xs ${color}`}>{children}</span>
}

export function ClienteForm({ cliente, onGuardado, onCancelar }: { cliente?: Cliente | null; onGuardado: (id: string) => void; onCancelar: () => void }) {
  const existentes = useConsulta(consultas.clientes)
  const [f, setF] = useState({
    razon_social: cliente?.razon_social ?? '',
    ruc: cliente?.ruc ?? '',
    contacto: cliente?.contacto ?? '',
    correo: cliente?.correo ?? '',
    telefono: cliente?.telefono ?? '',
    notas: cliente?.notas ?? '',
  })
  const [tipoDoc, setTipoDoc] = useState<TipoDocumento>(tipoDocumentoDe(cliente?.ruc))
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const cambiar = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  const documento = revisarDocumentoComo(tipoDoc, f.ruc)
  const correo = f.correo.trim()
  const whatsapp = numeroWhatsapp(f.telefono)

  /** Clientes que podrían ser el mismo (mismo RUC o mismo nombre). */
  const duplicado = useMemo(() => {
    const otros = (existentes.datos ?? []).filter((c) => c.id !== cliente?.id)
    const ruc = f.ruc.replace(/[\s.-]/g, '')
    if (ruc.length >= 8) {
      const porRuc = otros.find((c) => c.ruc?.replace(/[\s.-]/g, '') === ruc)
      if (porRuc) return { cliente: porRuc, motivo: 'el mismo RUC o documento' }
    }
    const nombre = nombreComparable(f.razon_social)
    if (nombre.length >= 4) {
      const porNombre = otros.find((c) => nombreComparable(c.razon_social) === nombre)
      if (porNombre) return { cliente: porNombre, motivo: 'un nombre igual' }
    }
    return null
  }, [existentes.datos, f.ruc, f.razon_social, cliente?.id])

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!f.razon_social.trim()) return setError('Escribe la razón social o el nombre del cliente.')
    if (documento.estado === 'invalido' && documento.grave) return setError(`${tipoDoc === 'ruc' ? 'RUC' : 'DNI'}: ${documento.motivo}`)
    if (correo && !correoValido(correo)) return setError('El correo no tiene un formato válido (ejemplo: nombre@empresa.pe).')
    if (duplicado?.motivo === 'el mismo RUC o documento') return setError(`Ya existe un cliente con ese RUC o documento: ${duplicado.cliente.razon_social}.`)

    const limpio = (v: string) => v.trim() || null
    const fila = {
      razon_social: f.razon_social.trim(),
      ruc: limpio(f.ruc.replace(/[\s.-]/g, '')),
      contacto: limpio(f.contacto),
      correo: limpio(correo.toLowerCase()),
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
    <form onSubmit={guardar} className="space-y-5">
      <Seccion titulo="Empresa o persona">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Razón social o nombre *" className="sm:col-span-2">
            <Entrada value={f.razon_social} onChange={cambiar('razon_social')} placeholder="Ej.: Comercial Andina S.A.C." required autoFocus={!cliente} />
            {duplicado && (
              <Indicacion tono="aviso">
                ⚠️ Ya hay un cliente con {duplicado.motivo}:{' '}
                <Link to={`/clientes/${duplicado.cliente.id}`} className="font-medium underline" onClick={onCancelar}>
                  {duplicado.cliente.razon_social}
                </Link>
                . Revisa que no lo estés registrando dos veces.
              </Indicacion>
            )}
          </Campo>
          <Campo etiqueta="Documento">
            <div className="flex gap-2">
              <span className="w-24 shrink-0">
                <Selector value={tipoDoc} onChange={(e) => setTipoDoc(e.target.value as TipoDocumento)} aria-label="Tipo de documento">
                  <option value="ruc">RUC</option>
                  <option value="dni">DNI</option>
                </Selector>
              </span>
              <span className="min-w-0 flex-1">
                <Entrada
                  value={f.ruc}
                  onChange={cambiar('ruc')}
                  inputMode="numeric"
                  maxLength={tipoDoc === 'ruc' ? 11 : 8}
                  placeholder={tipoDoc === 'ruc' ? 'Ej.: 20123456789' : 'Ej.: 45678912'}
                  aria-label={tipoDoc === 'ruc' ? 'Número de RUC' : 'Número de DNI'}
                />
              </span>
            </div>
            {documento.estado === 'ruc' && <Indicacion tono="ok">✓ RUC válido ({documento.tipo})</Indicacion>}
            {documento.estado === 'dni' && <Indicacion tono="ok">✓ DNI válido</Indicacion>}
            {documento.estado === 'invalido' && <Indicacion tono="aviso">{documento.motivo}</Indicacion>}
          </Campo>
        </div>
      </Seccion>

      <Seccion titulo="Contacto para los avisos">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Persona de contacto" className="sm:col-span-2">
            <Entrada value={f.contacto} onChange={cambiar('contacto')} placeholder="Ej.: Rosa Huamán" />
          </Campo>
          <Campo etiqueta="Correo">
            <Entrada type="email" value={f.correo} onChange={cambiar('correo')} placeholder="Ej.: administracion@empresa.pe" autoComplete="off" />
            {correo && !correoValido(correo) ? (
              <Indicacion tono="aviso">Revisa el formato (ejemplo: nombre@empresa.pe).</Indicacion>
            ) : correo ? (
              <Indicacion tono="ok">✓ Recibirá los avisos por correo.</Indicacion>
            ) : null}
          </Campo>
          <Campo etiqueta="Celular o teléfono">
            <Entrada type="tel" value={f.telefono} onChange={cambiar('telefono')} placeholder="Ej.: 987 654 321" autoComplete="off" />
            {f.telefono.trim() &&
              (whatsapp ? (
                <Indicacion tono="ok">✓ Se le podrá escribir por WhatsApp (+{whatsapp}).</Indicacion>
              ) : (
                <Indicacion tono="aviso">No parece un celular: el botón de WhatsApp no estará disponible. Si es de otro país, agrega el código (+57…).</Indicacion>
              ))}
          </Campo>
        </div>
        {!correo && !f.telefono.trim() && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
            Sin correo ni celular no se le podrán enviar avisos. Puedes guardarlo así y completarlo después.
          </p>
        )}
      </Seccion>

      <Seccion titulo="Notas">
        <Campo etiqueta="Notas internas">
          <AreaTexto rows={2} value={f.notas} onChange={cambiar('notas')} placeholder="Ej.: Pagan por transferencia a fin de mes. Carpeta en Drive: Clientes/Comercial Andina" />
          <Indicacion tono="neutro">Solo las ve el equipo de Interkambio; no se envían al cliente.</Indicacion>
        </Campo>
      </Seccion>

      <MensajeError mensaje={error} />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
        <span className="text-xs text-slate-500">* Obligatorio</span>
        <div className="flex gap-2">
          <Boton variante="secundario" onClick={onCancelar}>
            Cancelar
          </Boton>
          <Boton type="submit" disabled={guardando}>
            {guardando ? 'Guardando…' : cliente ? 'Guardar cambios' : 'Crear cliente'}
          </Boton>
        </div>
      </div>
    </form>
  )
}
