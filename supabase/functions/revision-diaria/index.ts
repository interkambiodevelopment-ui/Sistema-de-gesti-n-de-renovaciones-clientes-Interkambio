// Edge Function: revisión diaria de vencimientos (RNF-03, RF-11, RF-13).
//
// - La dispara pg_cron todos los días a las 8:00 (hora de Lima), o un
//   Administrador desde Configuración ("Ejecutar revisión ahora").
// - Busca los avisos pendientes (public.alertas_pendientes), los registra para
//   no repetirlos y, en modo "correo", los envía con Resend.
// - En modo "prueba" solo registra lo que se habría enviado.
// - Envía a los administradores un resumen diario de lo que vence pronto.
//
// Es idempotente: ejecutarla varias veces en el mismo día no duplica avisos.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const responder = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

type Nivel = 'por_avisar' | 'proximo' | 'urgente' | 'critico' | 'vencido'

const NIVEL: Record<Nivel, { etiqueta: string; accion: string }> = {
  por_avisar: { etiqueta: 'Por avisar', accion: 'Preparar cotización' },
  proximo: { etiqueta: 'Próximo', accion: 'Enviar propuesta de renovación' },
  urgente: { etiqueta: 'Urgente', accion: 'Dar seguimiento al cliente' },
  critico: { etiqueta: 'Crítico', accion: 'Cerrar la renovación' },
  vencido: { etiqueta: 'Vencido', accion: 'Escalar o marcar como no renovado' },
}
const TIPO: Record<string, string> = {
  dominio: 'dominio',
  hosting: 'hosting',
  antivirus: 'antivirus',
  mantenimiento: 'mantenimiento',
  infraestructura: 'infraestructura',
  soporte_ti: 'soporte TI',
  consultoria: 'consultoría informática',
  firewall: 'configuración de firewall',
  cableado: 'cableado de red',
  auditoria_seguridad: 'auditoría de ciberseguridad',
  vpn: 'VPN',
}

interface Pendiente {
  servicio_id: string
  vencimiento: string
  umbral: number
  nivel: Nivel
  dias: number
  destinatario: string
  rol: 'responsable' | 'cliente' | 'administrador'
  nombre_destinatario: string | null
}
interface Servicio {
  id: string
  cliente: string
  cliente_contacto: string | null
  tipo: string
  nombre: string
  fecha_vencimiento: string
  costo: number | null
  moneda: 'PEN' | 'USD'
  responsable: string | null
  dias_restantes: number
  nivel: string
}

const fecha = (f: string) => f.split('-').reverse().join('/')
const monto = (m: number | null, mon: 'PEN' | 'USD') =>
  m == null ? '—' : `${mon === 'PEN' ? 'S/' : 'US$'} ${Number(m).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const textoDias = (d: number) => (d > 0 ? `en ${d} día${d === 1 ? '' : 's'}` : d === 0 ? 'hoy' : `hace ${-d} día${d === -1 ? '' : 's'}`)

function aplicarPlantilla(texto: string, s: Servicio): string {
  const v: Record<string, string> = {
    '{cliente}': s.cliente,
    '{contacto}': s.cliente_contacto || s.cliente,
    '{servicio}': s.nombre,
    '{tipo}': TIPO[s.tipo] ?? s.tipo,
    '{vencimiento}': fecha(s.fecha_vencimiento),
    '{dias}': String(Math.max(s.dias_restantes, 0)),
    '{monto}': monto(s.costo, s.moneda),
  }
  return texto.replace(/\{(cliente|contacto|servicio|tipo|vencimiento|dias|monto)\}/g, (m) => v[m] ?? m)
}

/** Aviso interno (responsable / administrador). */
function mensajeInterno(p: Pendiente, s: Servicio, appUrl: string | undefined) {
  const n = NIVEL[p.nivel]
  const cuando = p.dias > 0 ? `vence en ${p.dias} día${p.dias === 1 ? '' : 's'}` : p.dias === 0 ? 'vence hoy' : `venció hace ${-p.dias} día${p.dias === -1 ? '' : 's'}`
  const asunto = `[${n.etiqueta}] ${s.nombre} – ${s.cliente} ${cuando}`
  const cuerpo = [
    `Servicio: ${s.nombre} (${TIPO[s.tipo] ?? s.tipo})`,
    `Cliente: ${s.cliente}`,
    `Vencimiento: ${fecha(s.fecha_vencimiento)} (${textoDias(p.dias)})`,
    `Costo de renovación: ${monto(s.costo, s.moneda)}`,
    `Responsable: ${s.responsable ?? 'sin asignar'}`,
    '',
    `Acción esperada: ${n.accion}.`,
    appUrl ? `\nVer en el sistema: ${appUrl}/servicios/${s.id}` : '',
  ].join('\n')
  return { asunto, cuerpo }
}

async function enviarCorreo(apiKey: string, de: string, para: string, cc: string[], asunto: string, cuerpo: string) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: de, to: [para], cc: cc.length ? cc : undefined, subject: asunto, text: cuerpo }),
  })
  if (!r.ok) throw new Error(`Resend ${r.status}: ${await r.text()}`)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return responder({ error: 'Método no permitido' }, 405)

  const url = Deno.env.get('SUPABASE_URL')!
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!
  const servicio = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const resendKey = Deno.env.get('RESEND_API_KEY')
  // Tolera errores comunes al escribir el secreto: "/" o "/**" al final, espacios.
  const appUrl = Deno.env.get('APP_URL')?.trim().replace(/\/\*+$/, '').replace(/\/+$/, '') || undefined

  // ¿Quién la dispara? Un usuario con sesión debe ser administrador.
  // Sin sesión de usuario (pg_cron) se permite: la revisión es idempotente.
  let disparadaPor: string | null = null
  const auth = req.headers.get('Authorization') ?? ''
  const comoUsuario = createClient(url, anon, { global: { headers: { Authorization: auth } } })
  const { data: usuario } = await comoUsuario.auth.getUser()
  if (usuario?.user) {
    const { data: esAdmin } = await comoUsuario.rpc('es_admin')
    if (esAdmin !== true) return responder({ error: 'Solo un administrador puede ejecutar la revisión.' }, 403)
    disparadaPor = usuario.user.id
  }

  // Consulta de estado (solo administradores): ¿está todo listo para enviar correos?
  const cuerpoPeticion = await req.json().catch(() => ({}))
  if (disparadaPor && cuerpoPeticion?.accion === 'estado') {
    return responder({ resend_configurado: Boolean(resendKey), app_url_configurada: Boolean(appUrl) })
  }

  const db = createClient(url, servicio, { auth: { persistSession: false } })
  const errores: string[] = []

  const { data: ajustes, error: errAjustes } = await db.from('ajustes').select('*').eq('id', 1).single()
  if (errAjustes) return responder({ error: errAjustes.message }, 500)

  // Sin clave de Resend no se puede enviar: se trabaja en modo prueba.
  const modo: 'prueba' | 'correo' = ajustes.modo_envio === 'correo' && resendKey ? 'correo' : 'prueba'
  if (ajustes.modo_envio === 'correo' && !resendKey) errores.push('Modo correo activo pero falta RESEND_API_KEY: se ejecutó en modo prueba.')
  const simulado = modo === 'prueba'
  const remitente = ajustes.remitente || 'Renovaciones Interkambio <onboarding@resend.dev>'
  const copia: string[] = ajustes.copia_correos ?? []

  // 1. Avisos pendientes
  const { data: pendientes, error: errPend } = await db.rpc('alertas_pendientes', { p_simulado: simulado })
  if (errPend) return responder({ error: errPend.message }, 500)
  const lista = (pendientes ?? []) as Pendiente[]

  const ids = [...new Set(lista.map((p) => p.servicio_id))]
  const servicios = new Map<string, Servicio>()
  if (ids.length) {
    const { data } = await db.from('v_servicios').select('*').in('id', ids)
    for (const s of (data ?? []) as Servicio[]) servicios.set(s.id, s)
  }
  const { data: plantillas } = await db.from('plantillas_mensaje').select('*')
  const plantilla = new Map((plantillas ?? []).map((p: { nivel: string; asunto: string; cuerpo: string }) => [p.nivel, p]))

  let avisos = 0
  for (const p of lista) {
    const s = servicios.get(p.servicio_id)
    if (!s) continue
    let asunto: string
    let cuerpo: string
    if (p.rol === 'cliente') {
      const pl = plantilla.get(p.nivel)
      if (!pl) continue
      asunto = aplicarPlantilla(pl.asunto, s)
      cuerpo = aplicarPlantilla(pl.cuerpo, s)
    } else {
      ;({ asunto, cuerpo } = mensajeInterno(p, s, appUrl))
    }

    if (simulado) {
      const { data, error } = await db
        .from('alertas_simuladas')
        .upsert(
          { servicio_id: p.servicio_id, vencimiento: p.vencimiento, umbral: p.umbral, destinatario: p.destinatario, rol: p.rol, asunto },
          { onConflict: 'servicio_id,vencimiento,umbral,destinatario', ignoreDuplicates: true },
        )
        .select('id')
      if (error) errores.push(`${s.nombre}: ${error.message}`)
      else if (data?.length) avisos++
      continue
    }

    // Modo correo: primero se reserva el registro (evita envíos dobles si hay
    // dos ejecuciones a la vez); si el envío falla, se libera para reintentar.
    const { data: reservado, error: errReserva } = await db
      .from('alertas_enviadas')
      .upsert(
        { servicio_id: p.servicio_id, vencimiento: p.vencimiento, umbral: p.umbral, canal: 'correo', destinatario: p.destinatario, enviado_por: null },
        { onConflict: 'servicio_id,vencimiento,umbral,canal,destinatario', ignoreDuplicates: true },
      )
      .select('id')
    if (errReserva) {
      errores.push(`${s.nombre}: ${errReserva.message}`)
      continue
    }
    if (!reservado?.length) continue
    try {
      await enviarCorreo(resendKey!, remitente, p.destinatario, copia, asunto, cuerpo)
      avisos++
    } catch (e) {
      await db.from('alertas_enviadas').delete().eq('id', reservado[0].id)
      errores.push(`${s.nombre} → ${p.destinatario}: ${(e as Error).message}`)
    }
  }

  // 2. Resumen diario para administradores (una vez por día)
  const { data: hoy } = await db.rpc('hoy_lima')
  const { data: yaResumen } = await db.from('revisiones').select('id').eq('fecha', hoy).eq('resumen_enviado', true).eq('modo', modo).limit(1)
  let resumenEnviado = false
  if (!yaResumen?.length) {
    const dias = ajustes.resumen_admin_dias ?? 15
    const { data: proximos } = await db
      .from('v_servicios')
      .select('*')
      .eq('estado', 'activo')
      .lte('dias_restantes', dias)
      .order('dias_restantes')
    const filas = (proximos ?? []) as Servicio[]
    const { data: admins } = await db.from('perfiles').select('correo').eq('rol', 'administrador').eq('activo', true)
    if (filas.length && admins?.length) {
      const asunto = `Resumen diario: ${filas.length} servicio${filas.length === 1 ? '' : 's'} vence${filas.length === 1 ? '' : 'n'} en ${dias} días o ya vencieron`
      const cuerpo = [
        `Servicios activos que vencen en los próximos ${dias} días o ya vencieron (${fecha(hoy)}):`,
        '',
        ...filas.map((s) => `• ${fecha(s.fecha_vencimiento)} (${textoDias(s.dias_restantes)}) — ${s.nombre} · ${s.cliente} · ${monto(s.costo, s.moneda)} · ${s.responsable ?? 'sin responsable'}`),
        appUrl ? `\nVer en el sistema: ${appUrl}/alertas` : '',
      ].join('\n')
      if (simulado) {
        resumenEnviado = true
      } else {
        for (const a of admins) {
          try {
            await enviarCorreo(resendKey!, remitente, a.correo, [], asunto, cuerpo)
            resumenEnviado = true
          } catch (e) {
            errores.push(`Resumen → ${a.correo}: ${(e as Error).message}`)
          }
        }
      }
    }
  }

  // 3. Registro de la revisión
  await db.from('revisiones').insert({
    modo,
    origen: disparadaPor ? 'manual' : 'cron',
    disparada_por: disparadaPor,
    avisos,
    resumen_enviado: resumenEnviado,
    errores,
  })

  return responder({ modo, avisos, resumen_enviado: resumenEnviado, errores })
})
