import { useMemo, useState } from 'react'
import { etiquetaTipo, NIVELES } from '../../lib/catalogos'
import { consultas, useConsulta } from '../../lib/datos'
import { mensajeError, supabase } from '../../lib/supabase'
import type { ConfiguracionAlerta, TipoServicio } from '../../lib/types'
import { mismosUmbrales, PLANTILLAS_UMBRALES, textoUmbrales, umbralGeneral, validarUmbrales } from '../../lib/umbrales'
import { Boton, Cargando, Entrada, MensajeError } from '../ui'

const NIVELES_UMBRAL = ['por_avisar', 'proximo', 'urgente', 'critico'] as const

/** Cuatro casillas de días, una por nivel. */
function CasillasUmbral({ valores, onChange, prefijo }: { valores: string[]; onChange: (v: string[]) => void; prefijo: string }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {NIVELES_UMBRAL.map((n, i) => (
        <label key={n} className="block">
          <span className={`mb-1 inline-block rounded-full border px-2 py-0.5 text-xs font-semibold ${NIVELES[n].badge}`}>{NIVELES[n].etiqueta}</span>
          <span className="flex items-center gap-2">
            <Entrada
              type="number"
              min={1}
              max={365}
              value={valores[i] ?? ''}
              aria-label={`${prefijo}: ${NIVELES[n].etiqueta}, días antes`}
              onChange={(e) => {
                const v = [...valores]
                v[i] = e.target.value
                onChange(v)
              }}
            />
            <span className="text-xs whitespace-nowrap text-slate-500">días</span>
          </span>
        </label>
      ))}
    </div>
  )
}

function Chips({ valores }: { valores: number[] }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      {NIVELES_UMBRAL.map((n, i) => (
        <span key={n} title={NIVELES[n].etiqueta} className={`rounded-full border px-2 py-0.5 text-xs font-semibold tabular-nums ${NIVELES[n].badge}`}>
          {valores[i]}
        </span>
      ))}
    </span>
  )
}

/** Configuración → Umbrales: un juego general para todos y excepciones por tipo. */
export function Umbrales() {
  const { datos, error, cargando, recargar } = useConsulta(consultas.configuracion)
  const configs = useMemo(() => datos ?? [], [datos])
  const general = useMemo(() => umbralGeneral(configs), [configs])

  const [borrador, setBorrador] = useState<string[] | null>(null)
  const [reemplazarPersonalizados, setReemplazarPersonalizados] = useState(false)
  const [editando, setEditando] = useState<{ tipo: TipoServicio; valores: string[] } | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  const valoresGenerales = borrador ?? general.map(String)
  const personalizados = configs.filter((c) => !mismosUmbrales(c.umbrales, general))

  async function actualizar(tipos: TipoServicio[], umbrales: number[], mensaje: string) {
    setErr(null)
    setOk(null)
    if (!tipos.length) return setOk('No había tipos que cambiar.')
    setGuardando(true)
    const { error: e } = await supabase
      .from('configuracion_alertas')
      .update({ umbrales, actualizado_en: new Date().toISOString() })
      .in('tipo', tipos)
    setGuardando(false)
    if (e) return setErr(mensajeError(e))
    setOk(mensaje)
    setBorrador(null)
    setEditando(null)
    setReemplazarPersonalizados(false)
    recargar()
  }

  function aplicarGeneral() {
    const problema = validarUmbrales(valoresGenerales)
    if (problema) return setErr(problema)
    const nuevos = valoresGenerales.map(Number)
    const destino = configs.filter((c) => reemplazarPersonalizados || mismosUmbrales(c.umbrales, general)).map((c) => c.tipo)
    actualizar(destino, nuevos, `Listo: ${destino.length} tipo${destino.length === 1 ? '' : 's'} avisan ${textoUmbrales(nuevos)}.`)
  }

  function guardarExcepcion() {
    if (!editando) return
    const problema = validarUmbrales(editando.valores)
    if (problema) return setErr(problema)
    actualizar([editando.tipo], editando.valores.map(Number), `${etiquetaTipo(editando.tipo)}: tiempos guardados.`)
  }

  if (cargando && !datos) return <Cargando />

  const cambioGeneral = !mismosUmbrales(valoresGenerales.map(Number), general)

  return (
    <div className="max-w-4xl space-y-6">
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Cuántos días antes del vencimiento pasa cada servicio a cada nivel (y se envía su aviso). El nivel <strong>Vencido</strong> siempre empieza el día del vencimiento.
      </p>
      <MensajeError mensaje={error ?? err} />
      {ok && <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800 dark:bg-green-950 dark:text-green-200">{ok}</p>}

      {/* 1. Tiempos generales */}
      <section className="space-y-4 rounded-xl border border-blue-200 bg-blue-50/50 p-4 dark:border-blue-900 dark:bg-blue-950/30">
        <div>
          <h3 className="font-semibold">Tiempos para todos los servicios</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Hoy: se avisa <strong>{textoUmbrales(general)}</strong> del vencimiento. Elige una plantilla o escribe los días.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {PLANTILLAS_UMBRALES.map((p) => {
            const activa = mismosUmbrales(valoresGenerales.map(Number), p.valores)
            return (
              <button
                key={p.nombre}
                type="button"
                onClick={() => setBorrador(p.valores.map(String))}
                className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                  activa
                    ? 'border-blue-500 bg-white shadow-sm ring-2 ring-blue-500/20 dark:bg-slate-900'
                    : 'border-slate-200 bg-white hover:border-blue-300 dark:border-slate-700 dark:bg-slate-900'
                }`}
              >
                <span className="block font-medium">
                  {p.nombre} <span className="font-normal tabular-nums text-slate-500">· {p.valores.join(' / ')}</span>
                </span>
                <span className="block text-xs text-slate-500">{p.descripcion}</span>
              </button>
            )
          })}
        </div>

        <CasillasUmbral valores={valoresGenerales} onChange={setBorrador} prefijo="Todos los servicios" />

        <div className="flex flex-wrap items-center gap-3">
          <Boton onClick={aplicarGeneral} disabled={guardando || (!cambioGeneral && !reemplazarPersonalizados)}>
            Aplicar a todos los tipos
          </Boton>
          {cambioGeneral && (
            <Boton variante="fantasma" onClick={() => setBorrador(null)}>
              Deshacer
            </Boton>
          )}
          {personalizados.length > 0 && (
            <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
              <input type="checkbox" checked={reemplazarPersonalizados} onChange={(e) => setReemplazarPersonalizados(e.target.checked)} />
              También reemplazar {personalizados.length === 1 ? 'el tipo personalizado' : `los ${personalizados.length} tipos personalizados`}
            </label>
          )}
        </div>
      </section>

      {/* 2. Excepciones */}
      <section>
        <h3 className="font-semibold">Excepciones por tipo de servicio</h3>
        <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
          Solo si algún tipo necesita otros tiempos (por ejemplo, avisar antes de los dominios). Los demás usan los tiempos generales.
        </p>
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {configs.map((c: ConfiguracionAlerta) => {
            const usaGeneral = mismosUmbrales(c.umbrales, general)
            const abierto = editando?.tipo === c.tipo
            return (
              <li key={c.tipo} className="px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{etiquetaTipo(c.tipo)}</span>
                    {usaGeneral ? (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-400">Usa los generales</span>
                    ) : (
                      <span className="rounded bg-violet-100 px-1.5 py-0.5 text-xs text-violet-800 dark:bg-violet-950 dark:text-violet-300">Personalizado</span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <Chips valores={c.umbrales} />
                    {!abierto && (
                      <Boton variante="fantasma" className="text-xs" onClick={() => setEditando({ tipo: c.tipo, valores: c.umbrales.map(String) })}>
                        {usaGeneral ? 'Personalizar' : 'Editar'}
                      </Boton>
                    )}
                  </div>
                </div>
                {abierto && editando && (
                  <div className="mt-3 space-y-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50">
                    <CasillasUmbral valores={editando.valores} onChange={(v) => setEditando({ ...editando, valores: v })} prefijo={etiquetaTipo(c.tipo)} />
                    <div className="flex flex-wrap gap-2">
                      <Boton className="text-xs" onClick={guardarExcepcion} disabled={guardando}>
                        Guardar
                      </Boton>
                      <Boton variante="secundario" className="text-xs" onClick={() => setEditando(null)}>
                        Cancelar
                      </Boton>
                      {!usaGeneral && (
                        <Boton
                          variante="fantasma"
                          className="text-xs"
                          onClick={() => actualizar([c.tipo], general, `${etiquetaTipo(c.tipo)} vuelve a usar los tiempos generales.`)}
                        >
                          Volver a los generales
                        </Boton>
                      )}
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
