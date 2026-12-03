export type Rol = 'administrador' | 'operador'
export type TipoServicio =
  | 'dominio'
  | 'hosting'
  | 'antivirus'
  | 'mantenimiento'
  | 'infraestructura'
  | 'soporte_ti'
  | 'consultoria'
  | 'firewall'
  | 'cableado'
  | 'auditoria_seguridad'
  | 'vpn'
export type EstadoServicio = 'activo' | 'cancelado'
export type EstadoGestion = 'sin_contactar' | 'contactado' | 'cotizado' | 'renovado' | 'no_renovo'
export type Moneda = 'PEN' | 'USD'
export type Nivel = 'vigente' | 'por_avisar' | 'proximo' | 'urgente' | 'critico' | 'vencido' | 'cancelado'

export interface Perfil {
  id: string
  nombre: string
  correo: string
  rol: Rol
  activo: boolean
  creado_en: string
}

export interface Cliente {
  id: string
  razon_social: string
  ruc: string | null
  contacto: string | null
  correo: string | null
  telefono: string | null
  notas: string | null
  creado_en: string
  actualizado_en: string
}

/** Campos propios de cada tipo de servicio, guardados en `servicios.detalle`. */
export interface DetalleServicio {
  servidor?: string
  plan?: string
  clave?: string
  contrato?: string
  sla?: string
  equipos?: string
  alcance?: string
  /** Soporte TI: presencial, remoto o ambos. */
  modalidad?: string
}

export interface Servicio {
  id: string
  cliente_id: string
  tipo: TipoServicio
  nombre: string
  proveedor: string | null
  fecha_inicio: string | null
  fecha_vencimiento: string
  periodo_meses: number
  /** Si tiene valor, la duración es en días y periodo_meses se ignora. */
  periodo_dias?: number | null
  costo: number | null
  moneda: Moneda
  cantidad: number | null
  detalle: DetalleServicio
  responsable_id: string | null
  estado: EstadoServicio
  gestion: EstadoGestion
  motivo_cancelacion: string | null
  cancelado_en?: string | null
}

/** Fila de la vista `v_servicios` (días y nivel calculados en hora de Lima). */
export interface ServicioVista extends Servicio {
  cliente: string
  cliente_contacto: string | null
  cliente_correo: string | null
  cliente_telefono: string | null
  responsable: string | null
  dias_restantes: number
  umbrales: number[]
  nivel: Nivel
  creado_en: string
  actualizado_en: string
}

export interface Renovacion {
  id: string
  servicio_id: string
  fecha: string
  vencimiento_anterior: string
  vencimiento_nuevo: string
  monto: number | null
  moneda: Moneda
  nota: string | null
  registrado_por: string | null
  registrado_en: string
}

export interface AlertaEnviada {
  id: string
  servicio_id: string
  vencimiento: string
  umbral: number
  canal: 'correo' | 'whatsapp' | 'pantalla' | 'manual'
  destinatario: string
  enviado_por: string | null
  enviado_en: string
}

export interface ConfiguracionAlerta {
  tipo: TipoServicio
  umbrales: number[]
}

export interface PlantillaMensaje {
  nivel: Exclude<Nivel, 'vigente' | 'cancelado'>
  asunto: string
  cuerpo: string
}

export interface Ajustes {
  id: 1
  copia_correos: string[]
  remitente: string | null
  resumen_admin_dias: number
  modo_envio: 'prueba' | 'correo'
  /** Sin uso desde que existe `destinatarios`. */
  avisar_clientes: boolean
  /** A quién se avisa en cada nivel. */
  destinatarios: Partial<Record<NivelAviso, RolDestinatario[]>>
}

export type NivelAviso = 'por_avisar' | 'proximo' | 'urgente' | 'critico' | 'vencido'
export type RolDestinatario = 'responsable' | 'administrador' | 'cliente'

export interface AlertaSimulada {
  id: string
  servicio_id: string
  vencimiento: string
  umbral: number
  destinatario: string
  rol: 'responsable' | 'cliente' | 'administrador'
  asunto: string
  simulado_en: string
}

export interface Revision {
  id: string
  fecha: string
  ejecutada_en: string
  modo: 'prueba' | 'correo'
  origen: 'cron' | 'manual'
  disparada_por: string | null
  avisos: number
  resumen_enviado: boolean
  errores: string[]
}

export interface RegistroAuditoria {
  id: number
  tabla: string
  registro_id: string | null
  accion: 'INSERT' | 'UPDATE' | 'DELETE'
  usuario_id: string | null
  datos_anteriores: Record<string, unknown> | null
  datos_nuevos: Record<string, unknown> | null
  fecha: string
}
