import { describe, expect, it } from 'vitest'
import { textoDias, umbralDeNivel } from './catalogos'
import { generarCsv } from './csv'
import { diferenciaDias, formatoFecha, hoyLima, sumarDias, sumarMeses } from './fechas'
import { calcularIndicadores, FILTROS_VACIOS, filtrarServicios, vencimientosPorMes } from './filtros'
import { aplicarPlantilla } from './plantillas'
import type { ServicioVista } from './types'

function servicio(p: Partial<ServicioVista>): ServicioVista {
  return {
    id: crypto.randomUUID(),
    cliente_id: 'c1',
    cliente: 'Comercial Andina S.A.C.',
    cliente_contacto: 'María Quispe',
    cliente_correo: 'mq@example.com',
    cliente_telefono: null,
    tipo: 'dominio',
    nombre: 'ejemplo.pe',
    proveedor: 'Punto.pe',
    fecha_inicio: null,
    fecha_vencimiento: '2027-01-15',
    periodo_meses: 12,
    costo: 100,
    moneda: 'PEN',
    cantidad: null,
    detalle: {},
    responsable_id: null,
    responsable: null,
    estado: 'activo',
    gestion: 'sin_contactar',
    motivo_cancelacion: null,
    dias_restantes: 45,
    umbrales: [60, 30, 15, 7],
    nivel: 'por_avisar',
    creado_en: '',
    actualizado_en: '',
    ...p,
  }
}

describe('fechas (RNF-06)', () => {
  it('hoy en Lima no se desfasa por la zona horaria', () => {
    // 02:00 UTC del 2 de diciembre = 21:00 del 1 de diciembre en Lima
    expect(hoyLima(new Date('2026-12-02T02:00:00Z'))).toBe('2026-12-01')
    expect(hoyLima(new Date('2026-12-02T05:00:00Z'))).toBe('2026-12-02')
  })

  it('sumar meses respeta el fin de mes', () => {
    expect(sumarMeses('2026-01-31', 1)).toBe('2026-02-28')
    expect(sumarMeses('2028-01-31', 1)).toBe('2028-02-29')
    expect(sumarMeses('2026-12-15', 12)).toBe('2027-12-15')
    expect(sumarMeses('2026-11-30', 3)).toBe('2027-02-28')
  })

  it('días entre fechas y formato día/mes/año', () => {
    expect(diferenciaDias('2026-12-01', '2027-01-15')).toBe(45)
    expect(sumarDias('2026-12-30', 3)).toBe('2027-01-02')
    expect(formatoFecha('2027-01-05')).toBe('05/01/2027')
  })
})

describe('niveles y textos', () => {
  it('días de atraso para vencidos', () => {
    expect(textoDias(-3)).toBe('3 días de atraso')
    expect(textoDias(0)).toBe('Vence hoy')
    expect(textoDias(5)).toBe('5 días')
  })

  it('umbral registrado según nivel', () => {
    const u = [60, 30, 15, 7]
    expect(umbralDeNivel('por_avisar', 45, u)).toBe(60)
    expect(umbralDeNivel('critico', 5, u)).toBe(7)
    expect(umbralDeNivel('vencido', 0, u)).toBe(0)
    expect(umbralDeNivel('vencido', -4, u)).toBe(-1)
    expect(umbralDeNivel('vigente', 90, u)).toBeNull()
  })
})

describe('indicadores del panel', () => {
  const lista = [
    servicio({ dias_restantes: 3, nivel: 'critico', costo: 50, moneda: 'USD' }),
    servicio({ dias_restantes: 10, nivel: 'urgente', costo: 200 }),
    servicio({ dias_restantes: 25, nivel: 'proximo', costo: 300 }),
    servicio({ dias_restantes: 45, nivel: 'por_avisar', costo: 400 }),
    servicio({ dias_restantes: 90, nivel: 'vigente' }),
    servicio({ dias_restantes: -2, nivel: 'vencido', costo: 10 }),
    servicio({ dias_restantes: 0, nivel: 'vencido', costo: null }),
    servicio({ dias_restantes: 5, nivel: 'cancelado', estado: 'cancelado', costo: 999 }),
  ]

  it('cuenta los que vencen en 7, 15, 30 y 60 días (acumulado, sin cancelados)', () => {
    const ind = calcularIndicadores(lista)
    expect(ind.vencenEn).toEqual({ 7: 1, 15: 2, 30: 3, 60: 4 })
    expect(ind.vencidos).toBe(2)
    expect(ind.activos).toBe(7)
  })

  it('monto por renovar separado por moneda', () => {
    const ind = calcularIndicadores(lista)
    expect(ind.montoPorRenovar).toEqual({ PEN: 510, USD: 50 })
  })

  it('vencimientos por mes de los próximos 12 meses', () => {
    const datos = vencimientosPorMes(
      [servicio({ fecha_vencimiento: '2026-12-20' }), servicio({ fecha_vencimiento: '2027-02-01' }), servicio({ fecha_vencimiento: '2027-02-28' }), servicio({ fecha_vencimiento: '2028-01-01' })],
      '2026-12-01',
    )
    expect(datos).toHaveLength(12)
    expect(datos[0]).toEqual({ mes: '2026-12', cantidad: 1 })
    expect(datos[2]).toEqual({ mes: '2027-02', cantidad: 2 })
    expect(datos.reduce((a, d) => a + d.cantidad, 0)).toBe(3)
  })
})

describe('filtros (RF-07)', () => {
  const a = servicio({ cliente_id: 'c1', tipo: 'dominio', fecha_vencimiento: '2027-01-10', responsable_id: 'u1', nivel: 'proximo', dias_restantes: 20 })
  const b = servicio({ cliente_id: 'c2', cliente: 'Clínica', tipo: 'antivirus', nombre: 'ESET', fecha_vencimiento: '2027-03-01', nivel: 'vigente', dias_restantes: 90 })
  const c = servicio({ cliente_id: 'c1', tipo: 'hosting', estado: 'cancelado', nivel: 'cancelado', fecha_vencimiento: '2027-02-01', dias_restantes: 60 })
  const todos = [a, b, c]

  it('por cliente, tipo, estado y responsable', () => {
    expect(filtrarServicios(todos, { ...FILTROS_VACIOS, cliente: 'c1' })).toEqual([a, c])
    expect(filtrarServicios(todos, { ...FILTROS_VACIOS, tipo: 'antivirus' })).toEqual([b])
    expect(filtrarServicios(todos, { ...FILTROS_VACIOS, estado: 'cancelado' })).toEqual([c])
    expect(filtrarServicios(todos, { ...FILTROS_VACIOS, estado: 'proximo' })).toEqual([a])
    expect(filtrarServicios(todos, { ...FILTROS_VACIOS, responsable: 'u1' })).toEqual([a])
    expect(filtrarServicios(todos, { ...FILTROS_VACIOS, responsable: 'sin_asignar' })).toEqual([b, c])
  })

  it('por rango de fechas (inclusive) y texto', () => {
    expect(filtrarServicios(todos, { ...FILTROS_VACIOS, desde: '2027-01-10', hasta: '2027-02-01' })).toEqual([a, c])
    expect(filtrarServicios(todos, { ...FILTROS_VACIOS, texto: 'clín' })).toEqual([b])
  })

  it('vencen en N días excluye cancelados', () => {
    expect(filtrarServicios(todos, { ...FILTROS_VACIOS, dias: '60' })).toEqual([a])
  })
})

describe('CSV (RF-14)', () => {
  it('incluye BOM y escapa comas y comillas', () => {
    const csv = generarCsv([{ n: 'Comercial, "Andina"', m: 1.5 }], [
      { titulo: 'Nombre', valor: (r) => r.n },
      { titulo: 'Monto', valor: (r) => r.m },
    ])
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    expect(csv.slice(1)).toBe('Nombre,Monto\r\n"Comercial, ""Andina""",1.5')
  })
})

describe('plantillas (RF-12)', () => {
  it('reemplaza las variables con los datos del servicio', () => {
    const s = servicio({ dias_restantes: 5, costo: 89, moneda: 'USD', fecha_vencimiento: '2026-12-06' })
    expect(aplicarPlantilla('{contacto}: {tipo} {servicio} vence el {vencimiento} ({dias} días) por {monto}', s)).toBe(
      'María Quispe: dominio ejemplo.pe vence el 06/12/2026 (5 días) por US$ 89.00',
    )
  })
})
