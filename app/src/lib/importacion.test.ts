import { describe, expect, it } from 'vitest'
import { interpretarTabla, leerCsv, leerFecha, leerMoneda, leerNumero, leerTipo, plantillaCsv, validarImportacion } from './importacion'
import { actividadPorMes, anualizado, proyeccion, recurrentePor, resumenPeriodo, type ServicioReporte } from './reportes'

describe('lectura de valores', () => {
  it('fechas en varios formatos', () => {
    expect(leerFecha('15/03/2027')).toBe('2027-03-15')
    expect(leerFecha('5-3-27')).toBe('2027-03-05')
    expect(leerFecha('2027-03-15')).toBe('2027-03-15')
    expect(leerFecha(new Date(Date.UTC(2027, 2, 15)))).toBe('2027-03-15')
    expect(leerFecha(46461)).toBe('2027-03-15') // número de serie de Excel
    expect(leerFecha('31/02/2027')).toBeNull()
    expect(leerFecha('mañana')).toBeNull()
  })

  it('números con símbolos y separadores', () => {
    expect(leerNumero('S/ 1,234.50')).toBe(1234.5)
    expect(leerNumero('1.234,50')).toBe(1234.5)
    expect(leerNumero('12,5')).toBe(12.5)
    expect(leerNumero('1,200')).toBe(1200)
    expect(leerNumero('US$ 89')).toBe(89)
    expect(leerNumero('abc')).toBeNull()
  })

  it('tipo y moneda sin importar mayúsculas ni tildes', () => {
    expect(leerTipo('Dominio')).toBe('dominio')
    expect(leerTipo('INFRAESTRUCTURA')).toBe('infraestructura')
    expect(leerTipo('Soporte TI presencial / remoto')).toBe('soporte_ti')
    expect(leerTipo('Consultoría informática')).toBe('consultoria')
    expect(leerTipo('Configuración firewall')).toBe('firewall')
    expect(leerTipo('Cableado de red')).toBe('cableado')
    expect(leerTipo('Auditoría de ciberseguridad')).toBe('auditoria_seguridad')
    expect(leerTipo('Implementación de VPN')).toBe('vpn')
    expect(leerTipo('Hospedaje')).toBe('hosting')
    expect(leerTipo('impresoras')).toBeNull()
    expect(leerMoneda('Soles')).toBe('PEN')
    expect(leerMoneda('dólares')).toBe('USD')
    expect(leerMoneda('')).toBe('PEN')
    expect(leerMoneda('EUR')).toBeNull()
  })
})

describe('CSV', () => {
  it('detecta punto y coma (Excel en español) y respeta comillas', () => {
    expect(leerCsv('a;b;c\r\n"x;1";"di ""hola""";3\n')).toEqual([
      ['a', 'b', 'c'],
      ['x;1', 'di "hola"', '3'],
    ])
  })

  it('la plantilla se puede volver a leer con todas las columnas', () => {
    const t = interpretarTabla(leerCsv(plantillaCsv()))
    expect(t.faltantes).toEqual([])
    expect(t.columnasIgnoradas).toEqual([])
    expect(t.filas).toHaveLength(2)
  })
})

describe('validación de la importación', () => {
  const ctx = {
    clientes: [{ id: 'c-existente', razon_social: 'Comercial Andina S.A.C.', ruc: '20512345671' }],
    servicios: [{ cliente_id: 'c-existente', tipo: 'dominio' as const, nombre: 'comercialandina.pe' }],
    perfiles: [{ id: 'u1', correo: 'ana@interkambio.pe', activo: true }],
  }
  const cabecera = ['Razón social', 'RUC', 'Tipo de servicio', 'Servicio', 'Vencimiento', 'Costo', 'Moneda', 'Correo del responsable', 'Clave de licencia', 'Servidor']

  it('agrupa por cliente, reconoce existentes, omite duplicados y marca errores', () => {
    const t = interpretarTabla([
      cabecera,
      ['Nueva Empresa SAC', '20111111111', 'Antivirus', 'ESET', '01/08/2027', '850', 'PEN', 'ana@interkambio.pe', 'KEY-1', 'srv-1'],
      ['Nueva Empresa SAC', '20111111111', 'Hosting', 'Plan 5GB', '2027-05-01', 'US$ 45', 'USD', '', '', 'srv-2'],
      ['Comercial Andina', '20512345671', 'Dominio', 'comercialandina.pe', '01/01/2027', '', '', '', '', ''],
      ['Comercial Andina', '20512345671', 'Hosting', 'Plan Pro', '01/02/2027', '100', 'soles', 'nadie@x.pe', '', ''],
      ['Sin Fecha SAC', '123', 'Dominio', 'sinfecha.pe', '', '', '', '', '', ''],
      ['Nueva Empresa SAC', '20111111111', 'Antivirus', 'ESET', '01/08/2027', '850', 'PEN', '', '', ''],
      ['Solo Cliente EIRL', '', '', '', '', '', '', '', '', ''],
    ])
    const r = validarImportacion(t.filas, ctx)

    expect(r.filas.map((f) => f.estado)).toEqual(['nuevo', 'nuevo', 'omitida', 'existente', 'error', 'omitida', 'nuevo'])
    expect(r.resumen).toEqual({ clientesNuevos: 2, clientesExistentes: 1, servicios: 3, omitidas: 2, errores: 1 })

    const nueva = r.clientes.find((c) => c.ruc === '20111111111')!
    expect(nueva.id).toBeNull()
    expect(nueva.servicios).toHaveLength(2)
    // el detalle se filtra según el tipo: antivirus guarda la clave, no el servidor
    expect(nueva.servicios[0]).toMatchObject({ tipo: 'antivirus', costo: 850, responsable_id: 'u1', detalle: { clave: 'KEY-1' } })
    expect(nueva.servicios[1]).toMatchObject({ tipo: 'hosting', moneda: 'USD', costo: 45, detalle: { servidor: 'srv-2' } })

    const andina = r.clientes.find((c) => c.id === 'c-existente')!
    expect(andina.servicios).toEqual([expect.objectContaining({ nombre: 'Plan Pro', moneda: 'PEN', responsable_id: null })])
    expect(r.filas[3].avisos.join(' ')).toMatch(/no es un usuario activo/)

    expect(r.filas[4].errores).toEqual(expect.arrayContaining([expect.stringMatching(/RUC/), expect.stringMatching(/vencimiento/)]))
    expect(r.clientes.some((c) => c.razon_social === 'Solo Cliente EIRL' && c.servicios.length === 0)).toBe(true)
  })

  it('falta la columna obligatoria de razón social', () => {
    expect(interpretarTabla([['RUC', 'Servicio'], ['1', 'x']]).faltantes).toEqual(['Razón social'])
  })
})

describe('reportes', () => {
  const s = (p: Partial<ServicioReporte>): ServicioReporte => ({
    id: crypto.randomUUID(),
    cliente_id: 'c1',
    cliente: 'Cliente 1',
    tipo: 'dominio',
    costo: 100,
    moneda: 'PEN',
    periodo_meses: 12,
    estado: 'activo',
    fecha_vencimiento: '2027-01-15',
    cancelado_en: null,
    ...p,
  })
  const servicios = [
    s({}),
    s({ tipo: 'hosting', costo: 300, periodo_meses: 3, cliente_id: 'c2', cliente: 'Cliente 2', fecha_vencimiento: '2026-12-20' }),
    s({ estado: 'cancelado', costo: 50, moneda: 'USD', cancelado_en: '2026-11-10T15:00:00Z' }),
    s({ estado: 'cancelado', costo: 70, cancelado_en: '2026-06-01T15:00:00Z' }),
  ]
  const renovaciones = [
    { servicio_id: 'x', fecha: '2026-11-05', monto: 120, moneda: 'PEN' as const },
    { servicio_id: 'y', fecha: '2026-10-01', monto: 89, moneda: 'USD' as const },
    { servicio_id: 'z', fecha: '2026-11-20', monto: 200, moneda: 'PEN' as const },
  ]

  it('resumen del periodo con tasa de renovación', () => {
    const r = resumenPeriodo(renovaciones, servicios, '2026-11-01', '2026-11-30')
    expect(r).toEqual({ renovaciones: 2, montoRenovado: { PEN: 320, USD: 0 }, cancelados: 1, montoPerdido: { PEN: 0, USD: 50 }, tasaRenovacion: 2 / 3 })
  })

  it('actividad por mes', () => {
    expect(actividadPorMes(renovaciones, servicios, '2026-10-01', '2026-11-30')).toEqual([
      { mes: '2026-10', renovaciones: 1, cancelados: 0 },
      { mes: '2026-11', renovaciones: 2, cancelados: 1 },
    ])
  })

  it('ingreso recurrente anual y proyección', () => {
    expect(anualizado({ costo: 300, periodo_meses: 3 })).toBe(1200)
    // Servicios por días: trabajo puntual, cuenta una sola vez
    expect(anualizado({ costo: 500, periodo_meses: 1, periodo_dias: 7 })).toBe(500)
    expect(anualizado({ costo: null, periodo_meses: 1, periodo_dias: 7 })).toBe(0)
    const tipo = recurrentePor(servicios, 'tipo')
    expect(tipo.map((f) => [f.clave, f.activos, f.anual.PEN])).toEqual([
      ['hosting', 1, 1200],
      ['dominio', 1, 100],
    ])
    const p = proyeccion(servicios, '2026-12-02', 3)
    expect(p.map((x) => [x.mes, x.servicios, x.monto.PEN])).toEqual([
      ['2026-12', 1, 300],
      ['2027-01', 1, 100],
      ['2027-02', 0, 0],
    ])
  })
})
