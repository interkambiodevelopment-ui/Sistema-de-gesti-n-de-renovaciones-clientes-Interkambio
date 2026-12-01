import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { RenovarForm } from '../components/AccionesServicio'
import { TablaServicios } from '../components/TablaServicios'
import { Cargando, Encabezado, MensajeError, Modal, Tarjeta } from '../components/ui'
import { NIVELES, NIVELES_CON_ALERTA } from '../lib/catalogos'
import { consultas, useConsulta } from '../lib/datos'
import { etiquetaMes, hoyLima } from '../lib/fechas'
import { calcularIndicadores, ordenarPorUrgencia, vencimientosPorMes } from '../lib/filtros'
import { formatoMonto } from '../lib/formato'
import type { ServicioVista } from '../lib/types'

function Indicador({ titulo, valor, detalle, a }: { titulo: string; valor: string | number; detalle?: string; a?: string }) {
  const contenido = (
    <>
      <p className="text-xs font-medium text-neutral-500">{titulo}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">{valor}</p>
      {detalle && <p className="mt-0.5 text-xs text-neutral-500">{detalle}</p>}
    </>
  )
  return a ? (
    <Link to={a} className="block rounded-lg border border-neutral-200 bg-white p-4 hover:border-blue-400 dark:border-neutral-700 dark:bg-neutral-900 dark:hover:border-blue-600">
      {contenido}
    </Link>
  ) : (
    <Tarjeta className="p-4">{contenido}</Tarjeta>
  )
}

/** Barras de una sola serie: vencimientos por mes, con tooltip por barra. */
function GraficoMeses({ datos }: { datos: { mes: string; cantidad: number }[] }) {
  const max = Math.max(1, ...datos.map((d) => d.cantidad))
  const [activo, setActivo] = useState<number | null>(null)
  return (
    <div>
      <div className="relative flex h-40 items-end gap-[2px] border-b border-neutral-300 dark:border-neutral-600" role="img" aria-label={datos.map((d) => `${etiquetaMes(d.mes)}: ${d.cantidad}`).join(', ')}>
        {datos.map((d, i) => (
          <div
            key={d.mes}
            className="relative flex h-full flex-1 items-end justify-center"
            onMouseEnter={() => setActivo(i)}
            onMouseLeave={() => setActivo(null)}
          >
            <div
              className={`w-full max-w-8 rounded-t-[4px] ${activo === i ? 'bg-blue-800 dark:bg-blue-300' : 'bg-blue-600 dark:bg-blue-400'}`}
              style={{ height: d.cantidad ? `${(d.cantidad / max) * 100}%` : '0' }}
            />
            {activo === i && (
              <div className="pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-md border border-neutral-200 bg-white px-2 py-1 text-xs shadow-md dark:border-neutral-700 dark:bg-neutral-800">
                <span className="font-medium">{etiquetaMes(d.mes)}</span>: {d.cantidad} {d.cantidad === 1 ? 'servicio' : 'servicios'}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-[2px]">
        {datos.map((d, i) => (
          <span key={d.mes} className="flex-1 text-center text-[10px] text-neutral-500">
            {i % 2 === 0 || datos.length <= 6 ? etiquetaMes(d.mes).split(' ')[0] : ''}
          </span>
        ))}
      </div>
    </div>
  )
}

export function Panel() {
  const { datos, error, cargando, recargar } = useConsulta(consultas.servicios)
  const [renovando, setRenovando] = useState<ServicioVista | null>(null)
  const servicios = useMemo(() => datos ?? [], [datos])
  const ind = useMemo(() => calcularIndicadores(servicios), [servicios])
  const porMes = useMemo(() => vencimientosPorMes(servicios, hoyLima()), [servicios])
  const conAlerta = useMemo(() => ordenarPorUrgencia(servicios.filter((s) => NIVELES_CON_ALERTA.includes(s.nivel))), [servicios])
  const porNivel = useMemo(() => {
    const c = Object.fromEntries(NIVELES_CON_ALERTA.map((n) => [n, 0])) as Record<string, number>
    for (const s of conAlerta) c[s.nivel]++
    return c
  }, [conAlerta])

  if (cargando && !datos) return <Cargando />

  const montos = [
    ind.montoPorRenovar.PEN ? formatoMonto(ind.montoPorRenovar.PEN, 'PEN') : null,
    ind.montoPorRenovar.USD ? formatoMonto(ind.montoPorRenovar.USD, 'USD') : null,
  ].filter(Boolean)

  return (
    <div className="space-y-6">
      <Encabezado titulo="Panel" />
      <MensajeError mensaje={error} />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Indicador titulo="Vencidos" valor={ind.vencidos} detalle="Hoy o antes" a="/servicios?dias=vencidos" />
        <Indicador titulo="Vencen en 7 días" valor={ind.vencenEn[7]} a="/servicios?dias=7" />
        <Indicador titulo="Vencen en 15 días" valor={ind.vencenEn[15]} a="/servicios?dias=15" />
        <Indicador titulo="Vencen en 30 días" valor={ind.vencenEn[30]} a="/servicios?dias=30" />
        <Indicador titulo="Vencen en 60 días" valor={ind.vencenEn[60]} a="/servicios?dias=60" />
        <Tarjeta className="col-span-2 p-4 lg:col-span-1">
          <p className="text-xs font-medium text-neutral-500">Monto por renovar (30 días)</p>
          {montos.length ? (
            montos.map((m) => (
              <p key={m} className="mt-1 text-lg font-semibold tabular-nums leading-tight">
                {m}
              </p>
            ))
          ) : (
            <p className="mt-1 text-2xl font-semibold">—</p>
          )}
        </Tarjeta>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <Tarjeta className="lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 px-4 py-3 dark:border-neutral-700">
            <h2 className="font-semibold">Alertas activas</h2>
            <div className="flex flex-wrap gap-1.5">
              {NIVELES_CON_ALERTA.map((n) => (
                <Link key={n} to={`/alertas?nivel=${n}`} className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${NIVELES[n].badge}`}>
                  {NIVELES[n].etiqueta}: {porNivel[n]}
                </Link>
              ))}
            </div>
          </div>
          <TablaServicios servicios={conAlerta.slice(0, 10)} onRenovar={setRenovando} />
          {conAlerta.length > 10 && (
            <Link to="/alertas" className="block border-t border-neutral-200 px-4 py-2 text-center text-sm text-blue-700 hover:underline dark:border-neutral-700 dark:text-blue-300">
              Ver las {conAlerta.length} alertas
            </Link>
          )}
        </Tarjeta>

        <Tarjeta className="p-4">
          <h2 className="font-semibold">Vencimientos por mes</h2>
          <p className="mb-4 text-xs text-neutral-500">Servicios activos, próximos 12 meses</p>
          <GraficoMeses datos={porMes} />
          <table className="mt-4 w-full text-xs">
            <caption className="sr-only">Vencimientos por mes</caption>
            <tbody>
              {porMes
                .filter((d) => d.cantidad > 0)
                .slice(0, 6)
                .map((d) => (
                  <tr key={d.mes} className="border-t border-neutral-100 dark:border-neutral-800">
                    <td className="py-1 capitalize text-neutral-600 dark:text-neutral-400">{etiquetaMes(d.mes)}</td>
                    <td className="py-1 text-right tabular-nums">{d.cantidad}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </Tarjeta>
      </div>

      <Modal titulo="Registrar renovación" abierto={!!renovando} onCerrar={() => setRenovando(null)}>
        {renovando && (
          <RenovarForm
            servicio={renovando}
            onCancelar={() => setRenovando(null)}
            onListo={() => {
              setRenovando(null)
              recargar()
            }}
          />
        )}
      </Modal>
    </div>
  )
}
