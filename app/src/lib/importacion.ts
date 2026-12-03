/**
 * Importación masiva de clientes y servicios desde Excel o CSV (RF-17).
 * Funciones puras: leer la tabla, normalizar valores y validar contra los
 * datos existentes. La pantalla solo muestra el resultado y lo envía.
 */
import { columnasDuracion, leerDuracion, validarDuracion } from './duracion'
import { generarCsv } from './csv'
import type { Cliente, DetalleServicio, Moneda, Perfil, Servicio, TipoServicio } from './types'

export type Celda = string | number | boolean | Date | null | undefined

type Campo =
  | 'razon_social'
  | 'ruc'
  | 'contacto'
  | 'correo'
  | 'telefono'
  | 'notas'
  | 'tipo'
  | 'nombre'
  | 'proveedor'
  | 'fecha_inicio'
  | 'fecha_vencimiento'
  | 'periodo_meses'
  | 'costo'
  | 'moneda'
  | 'cantidad'
  | 'responsable_correo'
  | 'servidor'
  | 'clave'
  | 'contrato'
  | 'sla'
  | 'equipos'
  | 'alcance'
  | 'modalidad'

/** Columnas de la plantilla: título visible y otros nombres aceptados. */
export const COLUMNAS: { campo: Campo; titulo: string; alias: string[]; obligatoria?: boolean }[] = [
  { campo: 'razon_social', titulo: 'Razón social', alias: ['cliente', 'razon social', 'nombre del cliente', 'empresa'], obligatoria: true },
  { campo: 'ruc', titulo: 'RUC', alias: ['ruc o dni', 'documento', 'dni'] },
  { campo: 'contacto', titulo: 'Contacto', alias: ['persona de contacto'] },
  { campo: 'correo', titulo: 'Correo', alias: ['email', 'correo del cliente', 'e-mail'] },
  { campo: 'telefono', titulo: 'Teléfono', alias: ['celular', 'telefono del cliente'] },
  { campo: 'notas', titulo: 'Notas del cliente', alias: ['notas', 'observaciones'] },
  { campo: 'tipo', titulo: 'Tipo de servicio', alias: ['tipo'] },
  { campo: 'nombre', titulo: 'Servicio', alias: ['nombre del servicio', 'dominio', 'producto', 'plan', 'contrato o plan'] },
  { campo: 'proveedor', titulo: 'Proveedor', alias: ['registrador', 'fabricante'] },
  { campo: 'fecha_inicio', titulo: 'Inicio de vigencia', alias: ['fecha de inicio', 'inicio'] },
  { campo: 'fecha_vencimiento', titulo: 'Vencimiento', alias: ['fecha de vencimiento', 'vence', 'fin de vigencia'] },
  { campo: 'periodo_meses', titulo: 'Periodo', alias: ['periodo meses', 'meses', 'duracion', 'se renueva cada'] },
  { campo: 'costo', titulo: 'Costo', alias: ['monto', 'precio', 'costo de renovacion'] },
  { campo: 'moneda', titulo: 'Moneda', alias: [] },
  { campo: 'cantidad', titulo: 'Cantidad', alias: ['licencias', 'equipos cubiertos', 'cantidad de licencias'] },
  { campo: 'responsable_correo', titulo: 'Correo del responsable', alias: ['responsable'] },
  { campo: 'servidor', titulo: 'Servidor', alias: [] },
  { campo: 'clave', titulo: 'Clave de licencia', alias: ['clave', 'licencia'] },
  { campo: 'contrato', titulo: 'N.º de contrato', alias: ['contrato', 'numero de contrato', 'nro de contrato'] },
  { campo: 'sla', titulo: 'SLA', alias: [] },
  { campo: 'equipos', titulo: 'Equipos', alias: ['detalle de equipos'] },
  { campo: 'alcance', titulo: 'Alcance', alias: [] },
  { campo: 'modalidad', titulo: 'Modalidad', alias: ['presencial o remoto'] },
]

/** Campos de detalle que corresponden a cada tipo (igual que el formulario). */
const DETALLE_POR_TIPO: Record<TipoServicio, (keyof DetalleServicio)[]> = {
  dominio: [],
  hosting: ['servidor'],
  antivirus: ['clave', 'contrato'],
  mantenimiento: ['sla', 'equipos'],
  infraestructura: ['alcance'],
  soporte_ti: ['modalidad', 'sla', 'contrato'],
  consultoria: ['alcance', 'contrato'],
  firewall: ['contrato', 'alcance'],
  cableado: ['alcance'],
  auditoria_seguridad: ['alcance', 'contrato'],
  vpn: ['servidor', 'alcance'],
}
const CAMPOS_DETALLE = ['servidor', 'clave', 'contrato', 'sla', 'equipos', 'alcance', 'modalidad'] as const satisfies readonly (keyof DetalleServicio & Campo)[]

/** minúsculas, sin tildes ni signos: "N.º de contrato" → "n de contrato" */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const MAPA_COLUMNAS = new Map<string, Campo>()
for (const c of COLUMNAS) {
  for (const n of [c.titulo, c.campo, ...c.alias]) MAPA_COLUMNAS.set(normalizar(n), c.campo)
}

// ---------------------------------------------------------------------------
// Lectura
// ---------------------------------------------------------------------------

/** CSV con detección de separador (coma, punto y coma o tabulación) y comillas. */
export function leerCsv(texto: string): string[][] {
  const limpio = texto.replace(/^﻿/, '')
  const primera = limpio.split(/\r?\n/, 1)[0] ?? ''
  const separador = [';', '\t', ','].reduce((mejor, s) => (primera.split(s).length > primera.split(mejor).length ? s : mejor), ',')

  const filas: string[][] = []
  let fila: string[] = []
  let celda = ''
  let comillas = false
  for (let i = 0; i < limpio.length; i++) {
    const ch = limpio[i]
    if (comillas) {
      if (ch === '"') {
        if (limpio[i + 1] === '"') {
          celda += '"'
          i++
        } else comillas = false
      } else celda += ch
    } else if (ch === '"') comillas = true
    else if (ch === separador) {
      fila.push(celda)
      celda = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && limpio[i + 1] === '\n') i++
      fila.push(celda)
      filas.push(fila)
      fila = []
      celda = ''
    } else celda += ch
  }
  if (celda !== '' || fila.length) {
    fila.push(celda)
    filas.push(fila)
  }
  return filas
}

export interface FilaCruda {
  /** Número de fila en el archivo (1 = cabecera). */
  numero: number
  valores: Partial<Record<Campo, Celda>>
}

export interface Tabla {
  filas: FilaCruda[]
  columnasReconocidas: string[]
  columnasIgnoradas: string[]
  faltantes: string[]
}

const vacia = (c: Celda) => c === null || c === undefined || (typeof c === 'string' && c.trim() === '')

/** Convierte la tabla (cabecera + filas) a filas con campos del sistema. */
export function interpretarTabla(datos: Celda[][]): Tabla {
  const inicio = datos.findIndex((f) => f.some((c) => !vacia(c)))
  if (inicio < 0) return { filas: [], columnasReconocidas: [], columnasIgnoradas: [], faltantes: COLUMNAS.filter((c) => c.obligatoria).map((c) => c.titulo) }

  const cabecera = datos[inicio].map((c) => String(c ?? '').trim())
  const indice: (Campo | null)[] = cabecera.map((t) => MAPA_COLUMNAS.get(normalizar(t)) ?? null)
  const reconocidas = new Set(indice.filter(Boolean) as Campo[])

  const filas: FilaCruda[] = []
  for (let i = inicio + 1; i < datos.length; i++) {
    const f = datos[i]
    if (!f || f.every(vacia)) continue
    const valores: FilaCruda['valores'] = {}
    indice.forEach((campo, j) => {
      if (campo && !vacia(f[j])) valores[campo] = f[j]
    })
    filas.push({ numero: i + 1, valores })
  }

  return {
    filas,
    columnasReconocidas: COLUMNAS.filter((c) => reconocidas.has(c.campo)).map((c) => c.titulo),
    columnasIgnoradas: cabecera.filter((t, j) => t && !indice[j]),
    faltantes: COLUMNAS.filter((c) => c.obligatoria && !reconocidas.has(c.campo)).map((c) => c.titulo),
  }
}

// ---------------------------------------------------------------------------
// Normalización de valores
// ---------------------------------------------------------------------------

const texto = (c: Celda) => (vacia(c) ? '' : c instanceof Date ? '' : String(c).trim())

const aIso = (a: number, m: number, d: number): string | null => {
  if (a < 100) a += 2000
  const t = new Date(Date.UTC(a, m - 1, d))
  if (t.getUTCFullYear() !== a || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null
  return `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/** Acepta fecha de Excel, dd/mm/aaaa, dd-mm-aaaa, aaaa-mm-dd o número de serie de Excel. */
export function leerFecha(c: Celda): string | null {
  if (vacia(c)) return null
  if (c instanceof Date) return isNaN(c.getTime()) ? null : aIso(c.getUTCFullYear(), c.getUTCMonth() + 1, c.getUTCDate())
  if (typeof c === 'number') {
    // número de serie de Excel (días desde 1899-12-30)
    if (c < 20000 || c > 80000) return null
    const t = new Date(Date.UTC(1899, 11, 30) + Math.round(c) * 86_400_000)
    return aIso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate())
  }
  const s = String(c).trim()
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/)
  if (m) return aIso(+m[1], +m[2], +m[3])
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/)
  if (m) return aIso(+m[3], +m[2], +m[1])
  return null
}

/** "S/ 1,234.50", "1.234,50", "US$ 89" → número. */
export function leerNumero(c: Celda): number | null {
  if (vacia(c)) return null
  if (typeof c === 'number') return c
  let s = String(c).replace(/s\/|us\$|\$|usd|pen|soles|d[oó]lares/gi, '').replace(/\s/g, '')
  if (!s) return null
  const coma = s.lastIndexOf(',')
  const punto = s.lastIndexOf('.')
  if (coma >= 0 && punto >= 0) {
    // el último separador es el decimal
    s = coma > punto ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
  } else if (coma >= 0) {
    // "1,234" → miles; "12,5" → decimal
    s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.')
  }
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

const TIPOS_ALIAS: Record<string, TipoServicio> = {
  dominio: 'dominio',
  dominios: 'dominio',
  domain: 'dominio',
  hosting: 'hosting',
  hospedaje: 'hosting',
  alojamiento: 'hosting',
  antivirus: 'antivirus',
  licencia: 'antivirus',
  licencias: 'antivirus',
  mantenimiento: 'mantenimiento',
  soporte: 'mantenimiento',
  infraestructura: 'infraestructura',
  nube: 'infraestructura',
  redes: 'infraestructura',
  servidores: 'infraestructura',
  'soporte ti': 'soporte_ti',
  'soporte ti presencial': 'soporte_ti',
  'soporte ti remoto': 'soporte_ti',
  'soporte ti presencial remoto': 'soporte_ti',
  'soporte tecnico': 'soporte_ti',
  'soporte_ti': 'soporte_ti',
  consultoria: 'consultoria',
  'consultoria informatica': 'consultoria',
  firewall: 'firewall',
  'configuracion firewall': 'firewall',
  'configuracion de firewall': 'firewall',
  cableado: 'cableado',
  'cableado de red': 'cableado',
  'cableado estructurado': 'cableado',
  auditoria: 'auditoria_seguridad',
  'auditoria de ciberseguridad': 'auditoria_seguridad',
  'auditoria ciberseguridad': 'auditoria_seguridad',
  'auditoria de seguridad': 'auditoria_seguridad',
  'auditoria_seguridad': 'auditoria_seguridad',
  vpn: 'vpn',
  'implementacion de vpn': 'vpn',
  'implementacion vpn': 'vpn',
}
export function leerTipo(c: Celda): TipoServicio | null {
  return TIPOS_ALIAS[normalizar(texto(c))] ?? null
}

export function leerMoneda(c: Celda): Moneda | null {
  const s = normalizar(texto(c))
  if (!s) return 'PEN'
  if (['pen', 's', 'soles', 'sol', 's/'].includes(s)) return 'PEN'
  if (['usd', 'us', 'dolares', 'dolar', 'us$', '$'].includes(s)) return 'USD'
  return null
}

const correoValido = (s: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s)

// ---------------------------------------------------------------------------
// Validación
// ---------------------------------------------------------------------------

export interface ServicioImport {
  tipo: TipoServicio
  nombre: string
  proveedor: string | null
  fecha_inicio: string | null
  fecha_vencimiento: string
  periodo_meses: number
  periodo_dias: number | null
  costo: number | null
  moneda: Moneda
  cantidad: number | null
  detalle: DetalleServicio
  responsable_id: string | null
}

export interface ClienteImport {
  /** id si ya existe en el sistema */
  id: string | null
  razon_social: string
  ruc: string | null
  contacto: string | null
  correo: string | null
  telefono: string | null
  notas: string | null
  servicios: ServicioImport[]
}

export type EstadoFila = 'nuevo' | 'existente' | 'omitida' | 'error'

export interface ResultadoFila {
  numero: number
  estado: EstadoFila
  cliente: string
  servicio: string
  errores: string[]
  avisos: string[]
}

export interface ResultadoValidacion {
  filas: ResultadoFila[]
  clientes: ClienteImport[]
  resumen: { clientesNuevos: number; clientesExistentes: number; servicios: number; omitidas: number; errores: number }
}

interface Contexto {
  clientes: Pick<Cliente, 'id' | 'razon_social' | 'ruc'>[]
  servicios: Pick<Servicio, 'cliente_id' | 'tipo' | 'nombre'>[]
  perfiles: Pick<Perfil, 'id' | 'correo' | 'activo'>[]
}

const nulo = (s: string) => s || null
const soloDigitos = (s: string) => s.replace(/\D/g, '')

export function validarImportacion(filas: FilaCruda[], ctx: Contexto): ResultadoValidacion {
  const porRuc = new Map(ctx.clientes.filter((c) => c.ruc).map((c) => [soloDigitos(c.ruc!), c]))
  const porNombre = new Map(ctx.clientes.map((c) => [normalizar(c.razon_social), c]))
  const perfilPorCorreo = new Map(ctx.perfiles.map((p) => [p.correo.toLowerCase(), p]))
  const serviciosExistentes = new Set(ctx.servicios.map((s) => `${s.cliente_id}|${s.tipo}|${normalizar(s.nombre)}`))

  const grupos = new Map<string, ClienteImport>()
  const serviciosEnArchivo = new Set<string>()
  const resultado: ResultadoFila[] = []

  for (const f of filas) {
    const v = f.valores
    const errores: string[] = []
    const avisos: string[] = []

    // --- Cliente ---
    const razon = texto(v.razon_social)
    const rucTexto = soloDigitos(texto(v.ruc))
    const correo = texto(v.correo)
    if (rucTexto && rucTexto.length !== 8 && rucTexto.length !== 11) errores.push('El RUC debe tener 11 dígitos (o 8 si es DNI).')
    if (correo && !correoValido(correo)) errores.push(`Correo del cliente no válido: ${correo}`)

    const existente = (rucTexto && porRuc.get(rucTexto)) || (razon && porNombre.get(normalizar(razon))) || null
    if (!razon && !existente) errores.push('Falta la razón social.')
    const clave = existente ? `id:${existente.id}` : rucTexto ? `ruc:${rucTexto}` : `nom:${normalizar(razon)}`

    // --- Servicio (opcional: una fila puede traer solo el cliente) ---
    const tieneServicio = !vacia(v.tipo) || !vacia(v.nombre) || !vacia(v.fecha_vencimiento)
    let servicio: ServicioImport | null = null
    let omitida = false
    if (tieneServicio) {
      const tipo = leerTipo(v.tipo)
      const nombre = texto(v.nombre)
      const venc = leerFecha(v.fecha_vencimiento)
      const inicio = leerFecha(v.fecha_inicio)
      const moneda = leerMoneda(v.moneda)
      const costo = leerNumero(v.costo)
      const cantidad = leerNumero(v.cantidad)
      const periodo = vacia(v.periodo_meses) ? ({ cantidad: 12, unidad: 'meses' } as const) : leerDuracion(texto(v.periodo_meses))

      if (!tipo) errores.push(vacia(v.tipo) ? 'Falta el tipo de servicio.' : `Tipo de servicio no reconocido: "${texto(v.tipo)}". Usa uno de los tipos de la plantilla (por ejemplo dominio, hosting, antivirus, soporte TI, firewall o VPN).`)
      if (!nombre) errores.push('Falta el nombre del servicio.')
      if (!venc) errores.push(vacia(v.fecha_vencimiento) ? 'Falta la fecha de vencimiento.' : `Fecha de vencimiento no válida: "${texto(v.fecha_vencimiento)}" (usa dd/mm/aaaa).`)
      if (!vacia(v.fecha_inicio) && !inicio) errores.push(`Fecha de inicio no válida: "${texto(v.fecha_inicio)}".`)
      if (inicio && venc && inicio > venc) errores.push('La fecha de inicio es posterior al vencimiento.')
      if (!moneda) errores.push(`Moneda no reconocida: "${texto(v.moneda)}". Usa PEN o USD.`)
      if (!vacia(v.costo) && (costo === null || costo < 0)) errores.push(`Costo no válido: "${texto(v.costo)}".`)
      if (!vacia(v.cantidad) && (cantidad === null || cantidad < 0 || !Number.isInteger(cantidad))) errores.push(`Cantidad no válida: "${texto(v.cantidad)}".`)
      if (!periodo || validarDuracion(periodo)) errores.push(`Periodo no válido: "${texto(v.periodo_meses)}". Escribe por ejemplo 12, "15 días", "6 meses" o "1 año".`)
      if (vacia(v.costo)) avisos.push('Sin costo.')

      let responsableId: string | null = null
      const resp = texto(v.responsable_correo).toLowerCase()
      if (resp) {
        const p = perfilPorCorreo.get(resp)
        if (p?.activo) responsableId = p.id
        else avisos.push(`Responsable "${resp}" no es un usuario activo: queda sin asignar.`)
      }

      if (tipo) {
        const detalle: DetalleServicio = {}
        for (const k of CAMPOS_DETALLE) {
          const val = texto(v[k])
          if (!val) continue
          if (DETALLE_POR_TIPO[tipo].includes(k)) detalle[k] = val
          else avisos.push(`"${COLUMNAS.find((c) => c.campo === k)?.titulo}" no aplica a ${tipo}: se ignora.`)
        }

        const firma = `${tipo}|${normalizar(nombre)}`
        if (existente && serviciosExistentes.has(`${existente.id}|${firma}`)) {
          omitida = true
          avisos.push('Este servicio ya existe para el cliente: se omite.')
        } else if (serviciosEnArchivo.has(`${clave}|${firma}`)) {
          omitida = true
          avisos.push('Servicio repetido en el archivo: se omite.')
        }

        if (!errores.length && !omitida && venc && moneda && periodo) {
          serviciosEnArchivo.add(`${clave}|${firma}`)
          servicio = {
            tipo,
            nombre,
            proveedor: nulo(texto(v.proveedor)),
            fecha_inicio: inicio,
            fecha_vencimiento: venc,
            ...columnasDuracion(periodo),
            costo,
            moneda,
            cantidad,
            detalle,
            responsable_id: responsableId,
          }
        }
      }
    }

    if (errores.length) {
      resultado.push({ numero: f.numero, estado: 'error', cliente: razon || existente?.razon_social || '', servicio: texto(v.nombre), errores, avisos })
      continue
    }

    let grupo = grupos.get(clave)
    if (!grupo) {
      grupo = {
        id: existente?.id ?? null,
        razon_social: existente?.razon_social ?? razon,
        ruc: nulo(rucTexto),
        contacto: nulo(texto(v.contacto)),
        correo: nulo(correo),
        telefono: nulo(texto(v.telefono)),
        notas: nulo(texto(v.notas)),
        servicios: [],
      }
      grupos.set(clave, grupo)
    } else {
      // completar datos vacíos con los de filas siguientes del mismo cliente
      grupo.contacto ??= nulo(texto(v.contacto))
      grupo.correo ??= nulo(correo)
      grupo.telefono ??= nulo(texto(v.telefono))
      grupo.notas ??= nulo(texto(v.notas))
    }
    if (existente) avisos.unshift('Cliente ya registrado en el sistema.')
    if (servicio) grupo.servicios.push(servicio)

    resultado.push({
      numero: f.numero,
      estado: omitida ? 'omitida' : existente ? 'existente' : 'nuevo',
      cliente: grupo.razon_social,
      servicio: texto(v.nombre),
      errores,
      avisos,
    })
  }

  const clientes = [...grupos.values()].filter((c) => !c.id || c.servicios.length)
  return {
    filas: resultado,
    clientes,
    resumen: {
      clientesNuevos: clientes.filter((c) => !c.id).length,
      clientesExistentes: clientes.filter((c) => c.id).length,
      servicios: clientes.reduce((n, c) => n + c.servicios.length, 0),
      omitidas: resultado.filter((r) => r.estado === 'omitida').length,
      errores: resultado.filter((r) => r.estado === 'error').length,
    },
  }
}

/** Plantilla CSV (abre en Excel) con la cabecera y dos filas de ejemplo. */
export function plantillaCsv(): string {
  const ejemplo: Partial<Record<Campo, string>>[] = [
    {
      razon_social: 'Empresa Ejemplo S.A.C.',
      ruc: '20123456789',
      contacto: 'Juan Pérez',
      correo: 'jperez@ejemplo.com',
      telefono: '999888777',
      tipo: 'Dominio',
      nombre: 'empresaejemplo.pe',
      proveedor: 'Punto.pe',
      fecha_inicio: '15/03/2026',
      fecha_vencimiento: '15/03/2027',
      periodo_meses: '12',
      costo: '120.00',
      moneda: 'PEN',
    },
    {
      razon_social: 'Empresa Ejemplo S.A.C.',
      ruc: '20123456789',
      tipo: 'Antivirus',
      nombre: 'ESET Endpoint Security',
      proveedor: 'ESET',
      fecha_vencimiento: '01/08/2027',
      periodo_meses: '12',
      costo: '850.00',
      moneda: 'PEN',
      cantidad: '25',
      contrato: 'CT-2026-001',
    },
  ]
  return generarCsv(
    ejemplo,
    COLUMNAS.map((c) => ({ titulo: c.titulo, valor: (f: Partial<Record<Campo, string>>) => f[c.campo] ?? '' })),
  )
}
