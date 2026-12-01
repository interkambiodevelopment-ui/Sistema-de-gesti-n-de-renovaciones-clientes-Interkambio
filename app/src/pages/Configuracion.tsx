import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { AreaTexto, Boton, Campo, Cargando, Encabezado, Entrada, MensajeError, Selector, Tarjeta, Vacio } from '../components/ui'
import { etiquetaTipo, NIVELES } from '../lib/catalogos'
import { consultas, useConsulta } from '../lib/datos'
import { formatoFechaHora } from '../lib/fechas'
import { VARIABLES_PLANTILLA } from '../lib/plantillas'
import { mensajeError, supabase } from '../lib/supabase'
import type { Ajustes, ConfiguracionAlerta, Perfil, PlantillaMensaje, RegistroAuditoria, Rol } from '../lib/types'

type Pestana = 'umbrales' | 'plantillas' | 'usuarios' | 'ajustes' | 'auditoria' | 'importacion'

const PESTANAS: { id: Pestana; etiqueta: string }[] = [
  { id: 'umbrales', etiqueta: 'Umbrales' },
  { id: 'plantillas', etiqueta: 'Plantillas' },
  { id: 'usuarios', etiqueta: 'Usuarios y roles' },
  { id: 'ajustes', etiqueta: 'Destinatarios' },
  { id: 'auditoria', etiqueta: 'Auditoría' },
  { id: 'importacion', etiqueta: 'Importación' },
]

function Guardado({ visible }: { visible: boolean }) {
  return visible ? <span className="text-sm text-green-700 dark:text-green-400">Guardado ✓</span> : null
}

function Umbrales() {
  const { datos, error, cargando, recargar } = useConsulta(consultas.configuracion)
  const [valores, setValores] = useState<Record<string, string[]>>({})
  const [err, setErr] = useState<string | null>(null)
  const [ok, setOk] = useState(false)

  useEffect(() => {
    if (datos) setValores(Object.fromEntries(datos.map((c) => [c.tipo, c.umbrales.map(String)])))
  }, [datos])

  async function guardar(c: ConfiguracionAlerta) {
    setErr(null)
    setOk(false)
    const umbrales = (valores[c.tipo] ?? []).map(Number)
    const { error: e } = await supabase.from('configuracion_alertas').update({ umbrales, actualizado_en: new Date().toISOString() }).eq('tipo', c.tipo)
    if (e) return setErr(mensajeError(e))
    setOk(true)
    recargar()
  }

  if (cargando && !datos) return <Cargando />
  const niveles = ['por_avisar', 'proximo', 'urgente', 'critico'] as const

  return (
    <div className="space-y-3">
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        Días antes del vencimiento en que cada servicio pasa a cada nivel. Deben ir de mayor a menor. El nivel <strong>Vencido</strong> siempre empieza el día del vencimiento.
      </p>
      <MensajeError mensaje={error ?? err} />
      <Guardado visible={ok} />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-neutral-500">
            <tr>
              <th className="py-2 pr-3 font-medium">Tipo</th>
              {niveles.map((n) => (
                <th key={n} className="px-2 py-2 font-medium">
                  <span className={`rounded-full border px-2 py-0.5 ${NIVELES[n].badge}`}>{NIVELES[n].etiqueta}</span>
                </th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {(datos ?? []).map((c) => (
              <tr key={c.tipo}>
                <td className="py-2 pr-3 font-medium">{etiquetaTipo(c.tipo)}</td>
                {niveles.map((n, i) => (
                  <td key={n} className="px-2 py-2">
                    <Entrada
                      type="number"
                      min={1}
                      className="w-20"
                      aria-label={`${etiquetaTipo(c.tipo)} – ${NIVELES[n].etiqueta}`}
                      value={valores[c.tipo]?.[i] ?? ''}
                      onChange={(e) => {
                        const v = [...(valores[c.tipo] ?? [])]
                        v[i] = e.target.value
                        setValores({ ...valores, [c.tipo]: v })
                      }}
                    />
                  </td>
                ))}
                <td className="py-2 pl-2">
                  <Boton variante="secundario" className="text-xs" onClick={() => guardar(c)}>
                    Guardar
                  </Boton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Plantillas() {
  const { datos, error, cargando, recargar } = useConsulta(consultas.plantillas)
  const [editando, setEditando] = useState<PlantillaMensaje | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [ok, setOk] = useState(false)
  const orden = ['por_avisar', 'proximo', 'urgente', 'critico', 'vencido']

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!editando) return
    setErr(null)
    const { error: er } = await supabase
      .from('plantillas_mensaje')
      .update({ asunto: editando.asunto, cuerpo: editando.cuerpo, actualizado_en: new Date().toISOString() })
      .eq('nivel', editando.nivel)
    if (er) return setErr(mensajeError(er))
    setOk(true)
    setEditando(null)
    recargar()
  }

  if (cargando && !datos) return <Cargando />
  return (
    <div className="space-y-4">
      <div className="rounded-md bg-neutral-50 p-3 text-xs text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400">
        <p className="mb-1 font-medium">Variables disponibles:</p>
        <ul className="grid gap-x-4 sm:grid-cols-2">
          {VARIABLES_PLANTILLA.map((v) => (
            <li key={v.clave}>
              <code className="font-mono text-neutral-900 dark:text-neutral-100">{v.clave}</code> {v.descripcion}
            </li>
          ))}
        </ul>
      </div>
      <MensajeError mensaje={error ?? err} />
      <Guardado visible={ok && !editando} />
      {[...(datos ?? [])]
        .sort((a, b) => orden.indexOf(a.nivel) - orden.indexOf(b.nivel))
        .map((p) =>
          editando?.nivel === p.nivel ? (
            <form key={p.nivel} onSubmit={guardar} className="space-y-3 rounded-md border border-blue-300 p-3 dark:border-blue-800">
              <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${NIVELES[p.nivel].badge}`}>{NIVELES[p.nivel].etiqueta}</span>
              <Campo etiqueta="Asunto">
                <Entrada value={editando.asunto} onChange={(e) => setEditando({ ...editando, asunto: e.target.value })} required />
              </Campo>
              <Campo etiqueta="Mensaje">
                <AreaTexto rows={8} value={editando.cuerpo} onChange={(e) => setEditando({ ...editando, cuerpo: e.target.value })} required />
              </Campo>
              <div className="flex justify-end gap-2">
                <Boton variante="secundario" onClick={() => setEditando(null)}>
                  Cancelar
                </Boton>
                <Boton type="submit">Guardar plantilla</Boton>
              </div>
            </form>
          ) : (
            <div key={p.nivel} className="rounded-md border border-neutral-200 p-3 dark:border-neutral-700">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${NIVELES[p.nivel].badge}`}>{NIVELES[p.nivel].etiqueta}</span>
                <Boton
                  variante="fantasma"
                  className="text-xs"
                  onClick={() => {
                    setOk(false)
                    setEditando(p)
                  }}
                >
                  Editar
                </Boton>
              </div>
              <p className="text-sm font-medium">{p.asunto}</p>
              <p className="mt-1 line-clamp-3 whitespace-pre-line text-sm text-neutral-600 dark:text-neutral-400">{p.cuerpo}</p>
            </div>
          ),
        )}
    </div>
  )
}

function Usuarios() {
  const { perfil: yo } = useAuth()
  const { datos, error, cargando, recargar } = useConsulta(consultas.perfiles)
  const [err, setErr] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [nuevo, setNuevo] = useState({ correo: '', nombre: '', rol: 'operador' as Rol })
  const [creando, setCreando] = useState(false)

  async function actualizar(p: Perfil, cambios: Partial<Perfil>) {
    setErr(null)
    const { error: e } = await supabase.from('perfiles').update(cambios).eq('id', p.id)
    if (e) setErr(mensajeError(e))
    recargar()
  }

  async function crear(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    setAviso(null)
    setCreando(true)
    const { data, error: er } = await supabase.functions.invoke('crear-usuario', {
      body: { correo: nuevo.correo.trim(), nombre: nuevo.nombre.trim(), rol: nuevo.rol, redirigir: window.location.origin },
    })
    setCreando(false)
    if (er || data?.error) {
      return setErr(data?.error ?? 'No se pudo crear el usuario. Verifica que la función "crear-usuario" esté desplegada en Supabase.')
    }
    setAviso(`Se envió una invitación a ${nuevo.correo}. Al aceptarla, la persona define su contraseña.`)
    setNuevo({ correo: '', nombre: '', rol: 'operador' })
    recargar()
  }

  if (cargando && !datos) return <Cargando />
  return (
    <div className="space-y-4">
      <form onSubmit={crear} className="grid gap-3 rounded-md border border-neutral-200 p-3 sm:grid-cols-4 sm:items-end dark:border-neutral-700">
        <Campo etiqueta="Correo">
          <Entrada type="email" value={nuevo.correo} onChange={(e) => setNuevo({ ...nuevo, correo: e.target.value })} required />
        </Campo>
        <Campo etiqueta="Nombre">
          <Entrada value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} required />
        </Campo>
        <Campo etiqueta="Rol">
          <Selector value={nuevo.rol} onChange={(e) => setNuevo({ ...nuevo, rol: e.target.value as Rol })}>
            <option value="operador">Operador</option>
            <option value="administrador">Administrador</option>
          </Selector>
        </Campo>
        <Boton type="submit" disabled={creando}>
          {creando ? 'Invitando…' : 'Invitar usuario'}
        </Boton>
      </form>
      <MensajeError mensaje={error ?? err} />
      {aviso && <p className="text-sm text-green-700 dark:text-green-400">{aviso}</p>}
      <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
        {(datos ?? []).map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className={`font-medium ${p.activo ? '' : 'text-neutral-400 line-through'}`}>
                {p.nombre || p.correo} {p.id === yo?.id && <span className="text-xs font-normal text-neutral-500">(tú)</span>}
              </p>
              <p className="text-xs text-neutral-500">{p.correo}</p>
            </div>
            <Selector className="w-40" value={p.rol} onChange={(e) => actualizar(p, { rol: e.target.value as Rol })} aria-label={`Rol de ${p.nombre}`}>
              <option value="operador">Operador</option>
              <option value="administrador">Administrador</option>
            </Selector>
            <Boton variante="secundario" className="text-xs" onClick={() => actualizar(p, { activo: !p.activo })} disabled={p.id === yo?.id}>
              {p.activo ? 'Desactivar' : 'Activar'}
            </Boton>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Destinatarios() {
  const { datos, error, cargando, recargar } = useConsulta(() => supabase.from('ajustes').select('*').eq('id', 1).maybeSingle<Ajustes>())
  const [copia, setCopia] = useState('')
  const [remitente, setRemitente] = useState('')
  const [dias, setDias] = useState('15')
  const [err, setErr] = useState<string | null>(null)
  const [ok, setOk] = useState(false)

  useEffect(() => {
    if (!datos) return
    setCopia(datos.copia_correos.join(', '))
    setRemitente(datos.remitente ?? '')
    setDias(String(datos.resumen_admin_dias))
  }, [datos])

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    setOk(false)
    const correos = copia
      .split(/[,;\s]+/)
      .map((c) => c.trim())
      .filter(Boolean)
    const invalido = correos.find((c) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c))
    if (invalido) return setErr(`Correo no válido: ${invalido}`)
    const { error: er } = await supabase
      .from('ajustes')
      .update({ copia_correos: correos, remitente: remitente.trim() || null, resumen_admin_dias: Number(dias), actualizado_en: new Date().toISOString() })
      .eq('id', 1)
    if (er) return setErr(mensajeError(er))
    setOk(true)
    recargar()
  }

  if (cargando && !datos) return <Cargando />
  return (
    <form onSubmit={guardar} className="max-w-xl space-y-4">
      <p className="text-sm text-neutral-600 dark:text-neutral-400">Se usan cuando se active el envío automático por correo (Fase 3).</p>
      <Campo etiqueta="Correos en copia" ayuda="Separados por comas. Reciben copia de todos los avisos.">
        <AreaTexto rows={2} value={copia} onChange={(e) => setCopia(e.target.value)} />
      </Campo>
      <Campo etiqueta="Remitente" ayuda="Ej.: Renovaciones Interkambio <avisos@tudominio.pe>. Requiere SPF y DKIM configurados.">
        <Entrada value={remitente} onChange={(e) => setRemitente(e.target.value)} />
      </Campo>
      <Campo etiqueta="Resumen diario del administrador: días hacia adelante">
        <Entrada type="number" min={1} max={90} value={dias} onChange={(e) => setDias(e.target.value)} className="w-28" />
      </Campo>
      <MensajeError mensaje={error ?? err} />
      <div className="flex items-center gap-3">
        <Boton type="submit">Guardar</Boton>
        <Guardado visible={ok} />
      </div>
    </form>
  )
}

const TABLA: Record<string, string> = {
  clientes: 'Cliente',
  servicios: 'Servicio',
  renovaciones: 'Renovación',
  perfiles: 'Usuario',
  configuracion_alertas: 'Umbrales',
  plantillas_mensaje: 'Plantilla',
}
const ACCION: Record<string, string> = { INSERT: 'creó', UPDATE: 'modificó', DELETE: 'eliminó' }

function Auditoria() {
  const perfiles = useConsulta(consultas.perfiles)
  const { datos, error, cargando } = useConsulta(() => supabase.from('auditoria').select('*').order('fecha', { ascending: false }).limit(200).returns<RegistroAuditoria[]>())
  const nombre = (id: string | null) => {
    const p = (perfiles.datos ?? []).find((x) => x.id === id)
    return p ? p.nombre || p.correo : 'Sistema'
  }
  const descripcion = (r: RegistroAuditoria) => {
    const d = (r.datos_nuevos ?? r.datos_anteriores ?? {}) as Record<string, unknown>
    return String(d.razon_social ?? d.nombre ?? d.tipo ?? d.nivel ?? d.correo ?? '')
  }

  if (cargando && !datos) return <Cargando />
  if (!datos?.length) return <Vacio>{error ?? 'Sin registros.'}</Vacio>
  return (
    <ul className="divide-y divide-neutral-100 text-sm dark:divide-neutral-800">
      {datos.map((r) => (
        <li key={r.id} className="flex flex-wrap justify-between gap-2 py-2">
          <span>
            <strong>{nombre(r.usuario_id)}</strong> {ACCION[r.accion]} {(TABLA[r.tabla] ?? r.tabla).toLowerCase()} <span className="text-neutral-600 dark:text-neutral-400">{descripcion(r)}</span>
          </span>
          <span className="text-xs text-neutral-500">{formatoFechaHora(r.fecha)}</span>
        </li>
      ))}
    </ul>
  )
}

export function Configuracion() {
  const { esAdmin } = useAuth()
  const [pestana, setPestana] = useState<Pestana>('umbrales')
  if (!esAdmin) return <Navigate to="/" replace />

  return (
    <div>
      <Encabezado titulo="Configuración" />
      <div className="mb-4 flex gap-1 overflow-x-auto border-b border-neutral-200 dark:border-neutral-700" role="tablist">
        {PESTANAS.map((p) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={pestana === p.id}
            onClick={() => setPestana(p.id)}
            className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${
              pestana === p.id ? 'border-blue-700 text-blue-800 dark:border-blue-300 dark:text-blue-200' : 'border-transparent text-neutral-600 hover:text-neutral-900 dark:text-neutral-400'
            }`}
          >
            {p.etiqueta}
          </button>
        ))}
      </div>
      <Tarjeta className="p-4">
        {pestana === 'umbrales' && <Umbrales />}
        {pestana === 'plantillas' && <Plantillas />}
        {pestana === 'usuarios' && <Usuarios />}
        {pestana === 'ajustes' && <Destinatarios />}
        {pestana === 'auditoria' && <Auditoria />}
        {pestana === 'importacion' && (
          <Vacio>La importación masiva desde Excel (RF-17) está planificada para la Fase 4. Se necesitará el Excel con los servicios actuales.</Vacio>
        )}
      </Tarjeta>
    </div>
  )
}
