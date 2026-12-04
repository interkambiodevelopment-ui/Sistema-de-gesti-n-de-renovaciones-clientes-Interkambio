import { useEffect, useState, type ReactNode } from 'react'
import { NIVELES } from '../../lib/catalogos'
import { useConsulta } from '../../lib/datos'
import { formatoFecha, formatoFechaHora, hoyLima, sumarDias } from '../../lib/fechas'
import { mensajeError, supabase } from '../../lib/supabase'
import type { Ajustes, NivelAviso, Revision, RolDestinatario } from '../../lib/types'
import { useConfirmar } from '../Confirmar'
import { AreaTexto, Boton, Entrada, MensajeError, Cargando } from '../ui'

/** Próxima revisión automática: hoy a las 8:00 si aún no pasó (hora de Lima), si no mañana. */
function proximaRevision(): string {
  const horaLima = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Lima', hour: 'numeric', hour12: false }).format(new Date()))
  const hoy = hoyLima()
  return horaLima < 8 ? `hoy ${formatoFecha(hoy)} a las 8:00` : `mañana ${formatoFecha(sumarDias(hoy, 1))} a las 8:00`
}

function Seccion({ numero, titulo, children }: { numero: number; titulo: string; children: ReactNode }) {
  return (
    <section className="border-t border-slate-200 pt-5 dark:border-slate-700">
      <h3 className="mb-3 flex items-center gap-2 font-semibold">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-200">{numero}</span>
        {titulo}
      </h3>
      {children}
    </section>
  )
}

function Paso({ listo, titulo, children }: { listo: boolean | null; titulo: string; children?: ReactNode }) {
  const icono = listo === null ? '…' : listo ? '✓' : '✗'
  const color =
    listo === null
      ? 'bg-slate-100 text-slate-500 dark:bg-slate-800'
      : listo
        ? 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300'
        : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
  return (
    <li className="flex gap-3">
      <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${color}`} aria-label={listo ? 'Listo' : 'Pendiente'}>
        {icono}
      </span>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-medium">{titulo}</p>
        {children && <div className="mt-1 text-slate-600 dark:text-slate-400">{children}</div>}
      </div>
    </li>
  )
}

const MOMENTOS: { nivel: NivelAviso; cuando: string }[] = [
  { nivel: 'por_avisar', cuando: '60 días antes' },
  { nivel: 'proximo', cuando: '30 días antes' },
  { nivel: 'urgente', cuando: '15 días antes' },
  { nivel: 'critico', cuando: '7 días antes' },
  { nivel: 'vencido', cuando: 'El día que vence y al día siguiente' },
]
const ROLES: { rol: RolDestinatario; titulo: string }[] = [
  { rol: 'responsable', titulo: 'Responsable del servicio' },
  { rol: 'administrador', titulo: 'Administradores' },
  { rol: 'cliente', titulo: 'Cliente' },
]
type Destinatarios = Ajustes['destinatarios']

/** Configuración del envío automático de avisos y su historial. */
export function EnvioAvisos() {
  const ajustes = useConsulta(() => supabase.from('ajustes').select('*').eq('id', 1).maybeSingle<Ajustes>())
  const revisiones = useConsulta(() => supabase.from('revisiones').select('*').order('ejecutada_en', { ascending: false }).limit(10).returns<Revision[]>())

  const [resendListo, setResendListo] = useState<boolean | null>(null)
  const [destinatarios, setDestinatarios] = useState<Destinatarios>({})
  const [copia, setCopia] = useState('')
  const [remitente, setRemitente] = useState('')
  const [dias, setDias] = useState('15')
  const [err, setErr] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [ejecutando, setEjecutando] = useState(false)
  const confirmar = useConfirmar()

  const d = ajustes.datos
  useEffect(() => {
    if (!d) return
    setDestinatarios(d.destinatarios ?? {})
    setCopia(d.copia_correos.join(', '))
    setRemitente(d.remitente ?? '')
    setDias(String(d.resumen_admin_dias))
  }, [d])

  useEffect(() => {
    supabase.functions.invoke('revision-diaria', { body: { accion: 'estado' } }).then(({ data }) => setResendListo(data ? Boolean(data.resend_configurado) : false))
  }, [])

  async function guardar(cambios: Partial<Ajustes>, mensaje = 'Cambios guardados.') {
    setErr(null)
    setOk(null)
    const { error } = await supabase
      .from('ajustes')
      .update({ ...cambios, actualizado_en: new Date().toISOString() })
      .eq('id', 1)
    if (error) return setErr(mensajeError(error))
    setOk(mensaje)
    ajustes.recargar()
  }

  function guardarDatos() {
    const correos = copia
      .split(/[,;\s]+/)
      .map((c) => c.trim())
      .filter(Boolean)
    const invalido = correos.find((c) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c))
    if (invalido) return setErr(`Este correo no es válido: ${invalido}`)
    const n = Number(dias)
    if (!(n >= 1 && n <= 90)) return setErr('Los días del resumen deben estar entre 1 y 90.')
    guardar({ destinatarios, copia_correos: correos, remitente: remitente.trim() || null, resumen_admin_dias: n })
  }

  function alternar(nivel: NivelAviso, rol: RolDestinatario) {
    setDestinatarios((prev) => {
      const actual = prev[nivel] ?? []
      return { ...prev, [nivel]: actual.includes(rol) ? actual.filter((r) => r !== rol) : [...actual, rol] }
    })
  }

  async function ejecutar() {
    setErr(null)
    setOk(null)
    setEjecutando(true)
    const { data, error } = await supabase.functions.invoke('revision-diaria', { body: { origen: 'manual' } })
    setEjecutando(false)
    if (error || data?.error) return setErr(data?.error ?? 'No se pudo ejecutar la revisión.')
    const verbo = data.modo === 'prueba' ? 'simulado' : 'enviado'
    setOk(
      data.avisos === 0
        ? 'Revisión terminada: no había avisos nuevos (los de hoy ya se habían registrado).'
        : `Revisión terminada: ${data.avisos} aviso${data.avisos === 1 ? '' : 's'} ${verbo}${data.avisos === 1 ? '' : 's'}.`,
    )
    revisiones.recargar()
  }

  if (ajustes.cargando && !d) return <Cargando />
  if (!d) return <MensajeError mensaje={ajustes.error ?? 'No se pudo cargar la configuración.'} />

  const enviando = d.modo_envio === 'correo'
  const remitenteGuardado = Boolean(d.remitente)
  const puedeActivar = resendListo === true && remitenteGuardado

  return (
    <div className="max-w-3xl space-y-5">
      {/* Estado actual, en una frase */}
      <div
        className={`rounded-lg border p-4 ${
          enviando ? 'border-green-300 bg-green-50 dark:border-green-800 dark:bg-green-950' : 'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950'
        }`}
      >
        <p className="font-semibold">{enviando ? '✉️  Los avisos se envían por correo.' : '🧪  Modo de prueba: no se envía ningún correo.'}</p>
        <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
          {enviando
            ? 'Cada mañana el sistema revisa los vencimientos y manda los avisos a las personas indicadas abajo.'
            : 'Cada mañana el sistema revisa los vencimientos y anota qué avisos habría enviado. Puedes verlos en la pantalla Alertas, al final. Sirve para comprobar que todo funciona antes de mandar correos de verdad.'}
        </p>
        <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">Próxima revisión automática: {proximaRevision()} (hora de Lima).</p>
      </div>

      <MensajeError mensaje={err} />
      {ok && <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800 dark:bg-green-950 dark:text-green-200">{ok}</p>}

      <Seccion numero={1} titulo="¿A quién se avisa?">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-500">
              <tr>
                <th className="py-1.5 pr-3 font-medium">Cuándo</th>
                {ROLES.map((r) => (
                  <th key={r.rol} className="px-2 py-1.5 text-center font-medium">
                    {r.titulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {MOMENTOS.map((m) => (
                <tr key={m.nivel}>
                  <td className="py-2 pr-3">
                    <span className={`mr-2 rounded-full border px-2 py-0.5 text-xs font-semibold ${NIVELES[m.nivel].badge}`}>{NIVELES[m.nivel].etiqueta}</span>
                    <span className="text-slate-600 dark:text-slate-400">{m.cuando}</span>
                  </td>
                  {ROLES.map((r) => (
                    <td key={r.rol} className="px-2 py-2 text-center">
                      <input
                        type="checkbox"
                        className="h-4 w-4 cursor-pointer"
                        checked={(destinatarios[m.nivel] ?? []).includes(r.rol)}
                        onChange={() => alternar(m.nivel, r.rol)}
                        aria-label={`${NIVELES[m.nivel].etiqueta}: avisar a ${r.titulo}`}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Marca a quién le llega un correo en cada momento y pulsa <strong>Guardar cambios</strong>. Al cliente le llegan los textos de la pestaña Plantillas, en el
          correo registrado en su ficha. Cada aviso se manda una sola vez; si se registra la renovación, el servicio vuelve a empezar desde cero.
        </p>

        <div className="mt-4 space-y-3">
          <label className="block text-sm">
            <span className="font-medium">Resumen diario para los administradores</span>
            <span className="mt-1 flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-400">
              Cada mañana, una lista de lo que vence en los próximos
              <Entrada type="number" min={1} max={90} value={dias} onChange={(e) => setDias(e.target.value)} className="w-20" aria-label="Días del resumen" />
              días.
            </span>
          </label>
          <label className="block text-sm">
            <span className="font-medium">Enviar copia de cada aviso a (opcional)</span>
            <span className="block text-xs text-slate-500">Por ejemplo, el correo general de la empresa. Separa varios correos con comas.</span>
            <AreaTexto rows={1} value={copia} onChange={(e) => setCopia(e.target.value)} placeholder="ventas@interkambio.pe" className="mt-1" />
          </label>
        </div>
      </Seccion>

      <Seccion numero={2} titulo="Activar el envío de correos">
        <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
          Para que los correos salgan con el nombre de Interkambio y no lleguen a spam, hay que completar estos pasos. Los dos primeros los hace una sola vez la persona
          que administra el dominio de la empresa.
        </p>
        <ol className="space-y-4">
          <Paso listo={null} titulo="Verificar el dominio de la empresa en Resend (servicio de envío de correos)">
            Crear una cuenta en resend.com, agregar el dominio (por ejemplo interkambio.pe) y copiar los registros que indica en la configuración DNS del dominio. Esto no
            se puede comprobar desde aquí.
          </Paso>
          <Paso listo={resendListo} titulo="Guardar la clave de Resend en Supabase">
            {resendListo
              ? 'Configurada.'
              : 'En Resend, crear una clave (API Key). En Supabase: Edge Functions → Secrets → agregar uno llamado RESEND_API_KEY con esa clave.'}
          </Paso>
          <Paso listo={remitenteGuardado} titulo="Indicar desde qué correo salen los avisos">
            <Entrada
              value={remitente}
              onChange={(e) => setRemitente(e.target.value)}
              placeholder="Renovaciones Interkambio <avisos@interkambio.pe>"
              className="mt-1"
              aria-label="Remitente"
            />
            <span className="mt-1 block text-xs text-slate-500">Debe ser un correo del dominio verificado en el paso 1.</span>
          </Paso>
          <Paso listo={enviando} titulo="Activar">
            {enviando ? (
              <span className="flex flex-wrap items-center gap-2">
                El envío está activo.
                <Boton variante="secundario" className="text-xs" onClick={() => guardar({ modo_envio: 'prueba' }, 'Volviste al modo de prueba: no se enviarán correos.')}>
                  Volver a modo prueba
                </Boton>
              </span>
            ) : (
              <span className="flex flex-wrap items-center gap-2">
                <Boton
                  className="text-xs"
                  disabled={!puedeActivar}
                  onClick={async () => {
                    const seguro = await confirmar({
                      titulo: 'Empezar a enviar correos',
                      mensaje: (
                        <>
                          <p>Desde ahora los avisos se enviarán por correo real a los destinatarios marcados en «¿A quién se avisa?».</p>
                          <p className="mt-2">En la próxima revisión saldrán los avisos pendientes de todos los servicios activos.</p>
                        </>
                      ),
                      aceptar: 'Empezar a enviar',
                    })
                    if (seguro) guardar({ modo_envio: 'correo' }, 'Envío de correos activado.')
                  }}
                >
                  Empezar a enviar correos
                </Boton>
                {!puedeActivar && <span className="text-xs text-slate-500">Completa y guarda los pasos anteriores.</span>}
              </span>
            )}
          </Paso>
        </ol>
      </Seccion>

      <div className="flex items-center gap-3 border-t border-slate-200 pt-4 dark:border-slate-700">
        <Boton onClick={guardarDatos}>Guardar cambios</Boton>
        <span className="text-xs text-slate-500">Guarda a quién se avisa, el resumen, las copias y el remitente.</span>
      </div>

      <Seccion numero={3} titulo="Historial de revisiones">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-slate-600 dark:text-slate-400">Cada fila es una revisión. Puedes ejecutar una ahora para probar; no repite avisos ya registrados.</p>
          <Boton variante="secundario" onClick={ejecutar} disabled={ejecutando}>
            {ejecutando ? 'Revisando…' : 'Revisar ahora'}
          </Boton>
        </div>
        {revisiones.datos?.length ? (
          <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
            {revisiones.datos.map((r) => (
              <li key={r.id} className="py-2">
                <p>
                  <span className="tabular-nums">{formatoFechaHora(r.ejecutada_en)}</span>
                  <span className="text-slate-500"> · {r.origen === 'cron' ? 'automática' : 'manual'}</span>
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {r.avisos === 0 ? 'Sin avisos nuevos' : `${r.avisos} aviso${r.avisos === 1 ? '' : 's'} ${r.modo === 'prueba' ? 'simulado' : 'enviado'}${r.avisos === 1 ? '' : 's'}`}
                  {r.resumen_enviado ? ` · resumen diario ${r.modo === 'prueba' ? 'simulado' : 'enviado'}` : ''}
                  {r.modo === 'prueba' && <span className="ml-1 rounded bg-amber-100 px-1 text-amber-800 dark:bg-amber-950 dark:text-amber-300">prueba</span>}
                </p>
                {r.errores?.length > 0 && <p className="text-xs text-red-700 dark:text-red-400">Problemas: {r.errores.join(' · ')}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">Todavía no se ha hecho ninguna revisión.</p>
        )}
      </Seccion>
    </div>
  )
}
