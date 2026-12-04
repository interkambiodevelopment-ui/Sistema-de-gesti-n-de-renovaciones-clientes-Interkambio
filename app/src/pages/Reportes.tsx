import { useMemo, useState, type ReactNode } from 'react'
import { Boton, Cargando, Encabezado, Entrada, MensajeError, Selector, Tarjeta, Vacio } from '../components/ui'
import { etiquetaTipo } from '../lib/catalogos'
import { descargarCsv } from '../lib/csv'
import { useConsulta } from '../lib/datos'
import { etiquetaMes, formatoFecha, hoyLima, sumarMeses } from '../lib/fechas'
import { formatoMonto } from '../lib/formato'
import { actividadPorMes, proyeccion, recurrentePor, resumenPeriodo, type Montos, type RenovacionReporte, type ServicioReporte } from '../lib/reportes'
import { supabase } from '../lib/supabase'
import type { TipoServicio } from '../lib/types'

type Periodo = 'mes' | '3m' | '12m' | 'anio' | 'personalizado'

function rango(p: Periodo, hoy: string, desde: string, hasta: string): [string, string] {
  const inicioMes = hoy.slice(0, 8) + '01'
  switch (p) {
    case 'mes':
      return [inicioMes, hoy]
    case '3m':
      return [sumarMeses(inicioMes, -2), hoy]
    case '12m':
      return [sumarMeses(inicioMes, -11), hoy]
    case 'anio':
      return [hoy.slice(0, 4) + '-01-01', hoy]
    default:
      return [desde || inicioMes, hasta || hoy]
  }
}

/** "S/ 1,200.00 · US$ 89.00" (omite la moneda en cero). */
function MontosTexto({ m }: { m: Montos }) {
  const partes = (['PEN', 'USD'] as const).filter((k) => m[k]).map((k) => formatoMonto(m[k], k))
  return <>{partes.length ? partes.join(' · ') : '—'}</>
}

function Indicador({ titulo, children, detalle }: { titulo: string; children: ReactNode; detalle?: string }) {
  return (
    <Tarjeta className="p-4">
      <p className="text-xs font-medium text-slate-500">{titulo}</p>
      <div className="mt-1 text-xl font-semibold tabular-nums">{children}</div>
      {detalle && <p className="mt-0.5 text-xs text-slate-500">{detalle}</p>}
    </Tarjeta>
  )
}

/** Barras agrupadas: renovaciones y cancelaciones por mes (misma unidad: cantidad). */
function GraficoActividad({ datos }: { datos: { mes: string; renovaciones: number; cancelados: number }[] }) {
  const max = Math.max(1, ...datos.flatMap((d) => [d.renovaciones, d.cancelados]))
  const [activo, setActivo] = useState<number | null>(null)
  return (
    <div>
      <div className="mb-3 flex gap-4 text-xs text-slate-700 dark:text-slate-300">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-blue-600 dark:bg-blue-500" /> Renovaciones
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-amber-600" /> Cancelados
        </span>
      </div>
      <div className="flex h-44 items-end gap-1 border-b border-slate-300 dark:border-slate-600" role="img" aria-label={datos.map((d) => `${etiquetaMes(d.mes)}: ${d.renovaciones} renovaciones, ${d.cancelados} cancelados`).join('; ')}>
        {datos.map((d, i) => (
          <div key={d.mes} className="relative flex h-full flex-1 items-end justify-center gap-[2px]" onMouseEnter={() => setActivo(i)} onMouseLeave={() => setActivo(null)}>
            <div className="w-full max-w-5 rounded-t-[4px] bg-blue-600 dark:bg-blue-500" style={{ height: d.renovaciones ? `${(d.renovaciones / max) * 100}%` : 0 }} />
            <div className="w-full max-w-5 rounded-t-[4px] bg-amber-600" style={{ height: d.cancelados ? `${(d.cancelados / max) * 100}%` : 0 }} />
            {activo === i && (
              <div className="pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2 py-1 text-xs shadow-md dark:border-slate-700 dark:bg-slate-800">
                <p className="font-medium capitalize">{etiquetaMes(d.mes)}</p>
                <p>Renovaciones: {d.renovaciones}</p>
                <p>Cancelados: {d.cancelados}</p>
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1">
        {datos.map((d, i) => (
          <span key={d.mes} className="flex-1 text-center text-[10px] text-slate-500">
            {datos.length <= 6 || i % Math.ceil(datos.length / 6) === 0 ? etiquetaMes(d.mes).split(' ')[0] : ''}
          </span>
        ))}
      </div>
    </div>
  )
}

export function Reportes() {
  const hoy = hoyLima()
  const [periodo, setPeriodo] = useState<Periodo>('12m')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [d, h] = rango(periodo, hoy, desde, hasta)

  const servicios = useConsulta(() =>
    supabase
      .from('servicios')
      .select('id, cliente_id, tipo, costo, moneda, periodo_meses, periodo_dias, estado, fecha_vencimiento, cancelado_en, clientes(razon_social)')
      .returns<(Omit<ServicioReporte, 'cliente'> & { clientes: { razon_social: string } | null })[]>(),
  )
  const renovaciones = useConsulta(() => supabase.from('renovaciones').select('servicio_id, fecha, monto, moneda').returns<RenovacionReporte[]>())

  const lista: ServicioReporte[] = useMemo(() => (servicios.datos ?? []).map((s) => ({ ...s, cliente: s.clientes?.razon_social ?? '—' })), [servicios.datos])
  const renov = useMemo(() => renovaciones.datos ?? [], [renovaciones.datos])

  const resumen = useMemo(() => resumenPeriodo(renov, lista, d, h), [renov, lista, d, h])
  const actividad = useMemo(() => actividadPorMes(renov, lista, d, h), [renov, lista, d, h])
  const porTipo = useMemo(() => recurrentePor(lista, 'tipo'), [lista])
  const porCliente = useMemo(() => recurrentePor(lista, 'cliente'), [lista])
  const proximos = useMemo(() => proyeccion(lista, hoy, 3), [lista, hoy])
  const recurrenteTotal = useMemo(() => porTipo.reduce((t, f) => ({ PEN: t.PEN + f.anual.PEN, USD: t.USD + f.anual.USD }), { PEN: 0, USD: 0 }), [porTipo])
  const vencidosSinRenovar = lista.filter((s) => s.estado === 'activo' && s.fecha_vencimiento < hoy)

  if ((servicios.cargando && !servicios.datos) || (renovaciones.cargando && !renovaciones.datos)) return <Cargando />

  const exportar = (nombre: string, filas: { etiqueta: string; activos: number; anual: Montos }[], titulo: string) =>
    descargarCsv(`${nombre}_${hoy}.csv`, filas, [
      { titulo, valor: (f) => f.etiqueta },
      { titulo: 'Servicios activos', valor: (f) => f.activos },
      { titulo: 'Ingreso anual PEN', valor: (f) => f.anual.PEN.toFixed(2) },
      { titulo: 'Ingreso anual USD', valor: (f) => f.anual.USD.toFixed(2) },
    ])

  return (
    <div className="space-y-6">
      <Encabezado titulo="Reportes">
        <Selector value={periodo} onChange={(e) => setPeriodo(e.target.value as Periodo)} aria-label="Periodo" className="w-48">
          <option value="mes">Este mes</option>
          <option value="3m">Últimos 3 meses</option>
          <option value="12m">Últimos 12 meses</option>
          <option value="anio">Este año</option>
          <option value="personalizado">Personalizado…</option>
        </Selector>
        {periodo === 'personalizado' && (
          <>
            <Entrada type="date" value={desde} max={hasta || hoy} onChange={(e) => setDesde(e.target.value)} aria-label="Desde" className="w-40" />
            <Entrada type="date" value={hasta} min={desde} onChange={(e) => setHasta(e.target.value)} aria-label="Hasta" className="w-40" />
          </>
        )}
      </Encabezado>
      <MensajeError mensaje={servicios.error ?? renovaciones.error} />
      <p className="-mt-4 text-sm text-slate-500">
        Periodo: {formatoFecha(d)} – {formatoFecha(h)}
      </p>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador titulo="Renovaciones registradas" detalle={`${resumen.renovaciones} en el periodo`}>
          <MontosTexto m={resumen.montoRenovado} />
        </Indicador>
        <Indicador titulo="Servicios cancelados" detalle={`${resumen.cancelados} en el periodo · costo que deja de cobrarse`}>
          <MontosTexto m={resumen.montoPerdido} />
        </Indicador>
        <Indicador titulo="Tasa de renovación" detalle="Renovaciones / (renovaciones + cancelados)">
          {resumen.tasaRenovacion === null ? '—' : `${Math.round(resumen.tasaRenovacion * 100)}%`}
        </Indicador>
        <Indicador titulo="Ingreso recurrente anual" detalle="Servicios activos, costo llevado a 12 meses (los de días cuentan una vez)">
          <MontosTexto m={recurrenteTotal} />
        </Indicador>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <Tarjeta className="p-4 lg:col-span-2">
          <h2 className="font-semibold">Renovaciones y cancelaciones por mes</h2>
          <p className="mb-4 text-xs text-slate-500">Cantidad de servicios</p>
          {actividad.some((a) => a.renovaciones || a.cancelados) ? <GraficoActividad datos={actividad} /> : <Vacio>Sin renovaciones ni cancelaciones en el periodo.</Vacio>}
        </Tarjeta>

        <Tarjeta className="p-4">
          <h2 className="font-semibold">Por renovar en los próximos 3 meses</h2>
          <p className="mb-3 text-xs text-slate-500">Servicios activos según su vencimiento</p>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {proximos.map((p) => (
                <tr key={p.mes}>
                  <td className="py-2 capitalize">{etiquetaMes(p.mes)}</td>
                  <td className="py-2 text-right text-xs text-slate-500">{p.servicios} serv.</td>
                  <td className="py-2 pl-3 text-right tabular-nums">
                    <MontosTexto m={p.monto} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {vencidosSinRenovar.length > 0 && (
            <p className="mt-3 rounded-md bg-red-50 p-2 text-xs text-red-800 dark:bg-red-950 dark:text-red-200">
              {vencidosSinRenovar.length} servicio(s) activo(s) ya vencido(s) sin renovar.
            </p>
          )}
        </Tarjeta>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Tarjeta>
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-700">
            <h2 className="font-semibold">Ingreso recurrente por tipo</h2>
            <Boton variante="fantasma" className="text-xs" onClick={() => exportar('recurrente_por_tipo', porTipo.map((f) => ({ ...f, etiqueta: etiquetaTipo(f.clave as TipoServicio) })), 'Tipo')}>
              Exportar CSV
            </Boton>
          </div>
          <TablaRecurrente filas={porTipo.map((f) => ({ ...f, etiqueta: etiquetaTipo(f.clave as TipoServicio) }))} titulo="Tipo" />
        </Tarjeta>
        <Tarjeta>
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-700">
            <h2 className="font-semibold">Clientes con mayor ingreso recurrente</h2>
            <Boton variante="fantasma" className="text-xs" onClick={() => exportar('recurrente_por_cliente', porCliente, 'Cliente')}>
              Exportar CSV
            </Boton>
          </div>
          <TablaRecurrente filas={porCliente.slice(0, 10)} titulo="Cliente" />
        </Tarjeta>
      </div>
      <p className="text-xs text-slate-500">
        Los montos en soles y dólares se muestran por separado; no se convierten entre monedas. Las cancelaciones se cuentan por la fecha en que se marcaron como canceladas.
      </p>
    </div>
  )
}

function TablaRecurrente({ filas, titulo }: { filas: { clave: string; etiqueta: string; activos: number; anual: Montos }[]; titulo: string }) {
  if (!filas.length) return <Vacio>No hay servicios activos.</Vacio>
  return (
    <table className="w-full text-left text-sm">
      <thead className="text-xs uppercase text-slate-500">
        <tr>
          <th className="px-4 py-2 font-medium">{titulo}</th>
          <th className="px-4 py-2 text-right font-medium">Activos</th>
          <th className="px-4 py-2 text-right font-medium">Anual</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
        {filas.map((f) => (
          <tr key={f.clave}>
            <td className="px-4 py-2">{f.etiqueta}</td>
            <td className="px-4 py-2 text-right tabular-nums">{f.activos}</td>
            <td className="px-4 py-2 text-right tabular-nums">
              <MontosTexto m={f.anual} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
