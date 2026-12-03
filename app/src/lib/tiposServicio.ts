import type { DetalleServicio, TipoServicio } from './types'

interface CampoTexto {
  etiqueta: string
  ejemplo: string
  ayuda?: string
}

export interface ConfigTipo {
  /** Qué se controla y qué dispara los avisos, en una frase. */
  descripcion: string
  nombre: CampoTexto
  proveedor: CampoTexto
  cantidad?: CampoTexto
  detalle: (CampoTexto & { clave: keyof DetalleServicio; multilinea?: boolean })[]
  /** Cómo se llaman las fechas y el costo en este tipo de servicio. */
  inicio: string
  vencimiento: string
  periodo: string
  costo: string
  periodoPorDefecto: number
}

const SERVICIO = { inicio: 'Inicio de vigencia', vencimiento: 'Vencimiento', periodo: 'Se renueva cada', costo: 'Costo de renovación' }

/** Etiquetas, ejemplos y campos propios de cada tipo de servicio (sección 2). */
export const TIPOS_SERVICIO: Record<TipoServicio, ConfigTipo> = {
  dominio: {
    descripcion: 'Registro de un dominio. Se avisa antes de que venza para renovarlo con el registrador.',
    nombre: { etiqueta: 'Dominio', ejemplo: 'miempresa.com.pe' },
    proveedor: { etiqueta: 'Registrador', ejemplo: 'Punto.pe, GoDaddy, Namecheap…' },
    detalle: [],
    ...SERVICIO,
    periodoPorDefecto: 12,
  },
  hosting: {
    descripcion: 'Plan de alojamiento web o de correo. Se avisa antes de que venza el plan.',
    nombre: { etiqueta: 'Plan de hosting', ejemplo: 'Hosting Business 20 GB' },
    proveedor: { etiqueta: 'Proveedor', ejemplo: 'Hostinger, cPanel propio…' },
    detalle: [{ clave: 'servidor', etiqueta: 'Servidor', ejemplo: 'srv03.interkambio.pe' }],
    ...SERVICIO,
    periodoPorDefecto: 12,
  },
  antivirus: {
    descripcion: 'Licencias de antivirus. Se avisa antes de que caduquen las licencias.',
    nombre: { etiqueta: 'Producto', ejemplo: 'ESET Protect Entry' },
    proveedor: { etiqueta: 'Fabricante', ejemplo: 'ESET, Kaspersky, Bitdefender…' },
    cantidad: { etiqueta: 'Cantidad de licencias', ejemplo: '25' },
    detalle: [
      { clave: 'clave', etiqueta: 'Clave de licencia', ejemplo: 'XXXX-XXXX-XXXX-XXXX', ayuda: 'Solo la ven los usuarios del sistema (Administradores y Operadores). Aparece oculta hasta pulsar «Mostrar».' },
      { clave: 'contrato', etiqueta: 'N.º de contrato', ejemplo: 'Opcional' },
    ],
    ...SERVICIO,
    periodoPorDefecto: 12,
  },
  mantenimiento: {
    descripcion: 'Contrato de mantenimiento de equipos. Se avisa antes de que termine el contrato.',
    nombre: { etiqueta: 'Contrato', ejemplo: 'Mantenimiento preventivo de PCs' },
    proveedor: { etiqueta: 'Proveedor', ejemplo: 'Interkambio' },
    cantidad: { etiqueta: 'Equipos cubiertos', ejemplo: '40' },
    detalle: [
      { clave: 'sla', etiqueta: 'SLA', ejemplo: 'Atención en 4 horas hábiles' },
      { clave: 'equipos', etiqueta: 'Detalle de equipos', ejemplo: '30 PCs, 8 laptops, 2 impresoras', multilinea: true },
    ],
    inicio: 'Inicio del contrato',
    vencimiento: 'Fin del contrato',
    periodo: 'Duración del contrato',
    costo: 'Costo de renovación',
    periodoPorDefecto: 12,
  },
  infraestructura: {
    descripcion: 'Servicios de nube, redes o servidores. Se avisa antes de que termine la vigencia.',
    nombre: { etiqueta: 'Servicio', ejemplo: 'Servidor virtual en la nube' },
    proveedor: { etiqueta: 'Proveedor', ejemplo: 'AWS, Azure, Interkambio…' },
    detalle: [{ clave: 'alcance', etiqueta: 'Alcance', ejemplo: '2 VMs, backup diario', multilinea: true }],
    ...SERVICIO,
    periodoPorDefecto: 12,
  },
  soporte_ti: {
    descripcion: 'Plan de soporte técnico presencial o remoto. Se avisa antes de que termine el plan.',
    nombre: { etiqueta: 'Plan de soporte', ejemplo: 'Soporte mensual 10 horas' },
    proveedor: { etiqueta: 'Proveedor', ejemplo: 'Interkambio' },
    cantidad: { etiqueta: 'Equipos o usuarios cubiertos', ejemplo: '15' },
    detalle: [
      { clave: 'modalidad', etiqueta: 'Modalidad', ejemplo: 'Presencial, remoto o ambos' },
      { clave: 'sla', etiqueta: 'Horas incluidas / SLA', ejemplo: '10 horas al mes, respuesta en 2 horas' },
      { clave: 'contrato', etiqueta: 'N.º de contrato', ejemplo: 'Opcional' },
    ],
    inicio: 'Inicio del plan',
    vencimiento: 'Fin del plan',
    periodo: 'Duración del plan',
    costo: 'Costo de renovación',
    periodoPorDefecto: 12,
  },
  consultoria: {
    descripcion: 'Contrato de consultoría informática. Se avisa antes de que termine el contrato.',
    nombre: { etiqueta: 'Consultoría', ejemplo: 'Plan de transformación digital' },
    proveedor: { etiqueta: 'Consultor o empresa', ejemplo: 'Interkambio' },
    detalle: [
      { clave: 'alcance', etiqueta: 'Alcance', ejemplo: 'Diagnóstico, hoja de ruta y acompañamiento mensual', multilinea: true },
      { clave: 'contrato', etiqueta: 'N.º de contrato', ejemplo: 'Opcional' },
    ],
    inicio: 'Inicio del contrato',
    vencimiento: 'Fin del contrato',
    periodo: 'Duración del contrato',
    costo: 'Costo de renovación',
    periodoPorDefecto: 6,
  },
  firewall: {
    descripcion: 'Firewall configurado para el cliente. Se avisa antes de que venza la licencia o el soporte del equipo.',
    nombre: { etiqueta: 'Equipo o servicio', ejemplo: 'FortiGate 60F – sede principal' },
    proveedor: { etiqueta: 'Marca', ejemplo: 'Fortinet, Sophos, pfSense…' },
    cantidad: { etiqueta: 'Equipos', ejemplo: '1' },
    detalle: [
      { clave: 'contrato', etiqueta: 'Licencia o N.º de contrato', ejemplo: 'FC-10-0060F-950-02-12' },
      { clave: 'alcance', etiqueta: 'Configuración realizada', ejemplo: 'VLANs, filtrado web, VPN para 5 usuarios', multilinea: true },
    ],
    inicio: 'Inicio de la licencia',
    vencimiento: 'Vencimiento de la licencia',
    periodo: 'La licencia dura',
    costo: 'Costo de renovación de la licencia',
    periodoPorDefecto: 12,
  },
  cableado: {
    descripcion: 'Proyecto de cableado ya instalado. Se avisa antes de que termine la garantía, para ofrecer mantenimiento o ampliación.',
    nombre: { etiqueta: 'Nombre del proyecto', ejemplo: 'Cableado del pabellón B' },
    proveedor: { etiqueta: 'Instalado por', ejemplo: 'Interkambio' },
    cantidad: { etiqueta: 'Puntos de red', ejemplo: '48' },
    detalle: [{ clave: 'alcance', etiqueta: 'Qué incluye', ejemplo: 'Cat 6, 2 gabinetes, certificación de puntos', multilinea: true }],
    inicio: 'Fecha de entrega',
    vencimiento: 'Fin de la garantía',
    periodo: 'La garantía dura',
    costo: 'Costo de mantenimiento o extensión',
    periodoPorDefecto: 12,
  },
  auditoria_seguridad: {
    descripcion: 'Auditoría de ciberseguridad. Se avisa antes de la fecha de la próxima auditoría.',
    nombre: { etiqueta: 'Auditoría', ejemplo: 'Auditoría anual de seguridad' },
    proveedor: { etiqueta: 'Auditor o empresa', ejemplo: 'Interkambio' },
    detalle: [
      { clave: 'alcance', etiqueta: 'Alcance', ejemplo: 'Red interna, servidores y correo', multilinea: true },
      { clave: 'contrato', etiqueta: 'N.º de contrato', ejemplo: 'Opcional' },
    ],
    inicio: 'Fecha de la última auditoría',
    vencimiento: 'Próxima auditoría',
    periodo: 'Se repite cada',
    costo: 'Costo de la auditoría',
    periodoPorDefecto: 12,
  },
  vpn: {
    descripcion: 'VPN implementada para el cliente. Se avisa antes de que venza la licencia o el servicio.',
    nombre: { etiqueta: 'Servicio VPN', ejemplo: 'VPN para teletrabajo' },
    proveedor: { etiqueta: 'Proveedor o tecnología', ejemplo: 'WireGuard, FortiClient, OpenVPN…' },
    cantidad: { etiqueta: 'Usuarios o sedes', ejemplo: '10' },
    detalle: [
      { clave: 'servidor', etiqueta: 'Servidor o equipo', ejemplo: 'Firewall de la sede principal' },
      { clave: 'alcance', etiqueta: 'Alcance', ejemplo: '10 usuarios remotos y 1 sede conectada', multilinea: true },
    ],
    inicio: 'Inicio del servicio',
    vencimiento: 'Vencimiento',
    periodo: 'Se renueva cada',
    costo: 'Costo de renovación',
    periodoPorDefecto: 12,
  },
}

export const textoPeriodo = (m: number) => (m % 12 === 0 ? `${m / 12} año${m === 12 ? '' : 's'}` : `${m} mes${m === 1 ? '' : 'es'}`)
