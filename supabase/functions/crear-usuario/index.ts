// Edge Function: invita a un nuevo usuario y le asigna su rol.
// Solo la puede usar un Administrador activo (se verifica con su sesión).
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const responder = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return responder({ error: 'Método no permitido' }, 405)

  const url = Deno.env.get('SUPABASE_URL')!
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!
  const servicio = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

  // 1. Verificar que quien llama es administrador activo
  const comoUsuario = createClient(url, anon, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data: esAdmin, error: errAdmin } = await comoUsuario.rpc('es_admin')
  if (errAdmin || esAdmin !== true) return responder({ error: 'Solo un administrador puede crear usuarios.' }, 403)

  // 2. Validar datos
  const { correo, nombre, rol, redirigir } = await req.json().catch(() => ({}))
  if (typeof correo !== 'string' || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) return responder({ error: 'Correo no válido.' }, 400)
  if (rol !== 'administrador' && rol !== 'operador') return responder({ error: 'Rol no válido.' }, 400)

  // 3. Invitar (el trigger crea el perfil) y asignar el rol
  const admin = createClient(url, servicio, { auth: { persistSession: false } })
  const { data, error } = await admin.auth.admin.inviteUserByEmail(correo, {
    data: { nombre: typeof nombre === 'string' ? nombre : '' },
    redirectTo: typeof redirigir === 'string' ? redirigir : undefined,
  })
  if (error) {
    const msg = /already been registered|already exists/i.test(error.message) ? 'Ya existe un usuario con ese correo.' : error.message
    return responder({ error: msg }, 400)
  }

  const { error: errRol } = await admin.from('perfiles').update({ rol }).eq('id', data.user.id)
  if (errRol) return responder({ error: `Usuario creado, pero no se pudo asignar el rol: ${errRol.message}` }, 500)

  return responder({ id: data.user.id })
})
