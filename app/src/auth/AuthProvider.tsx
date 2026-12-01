import type { Session } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase, tipoEnlaceCorreo } from '../lib/supabase'
import type { Perfil } from '../lib/types'

interface EstadoAuth {
  cargando: boolean
  sesion: Session | null
  perfil: Perfil | null
  esAdmin: boolean
  /** true si llegó por invitación o recuperación y debe definir su contraseña. */
  definirClave: boolean
  claveDefinida: () => void
  salir: () => Promise<void>
}

const AuthContext = createContext<EstadoAuth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Session | null>(null)
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [cargando, setCargando] = useState(true)
  const [definirClave, setDefinirClave] = useState(tipoEnlaceCorreo === 'invite' || tipoEnlaceCorreo === 'recovery')

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSesion(data.session)
      if (!data.session) setCargando(false)
    })
    const { data } = supabase.auth.onAuthStateChange((evento, nueva) => {
      if (evento === 'PASSWORD_RECOVERY') setDefinirClave(true)
      setSesion(nueva)
      if (!nueva) {
        setPerfil(null)
        setCargando(false)
      }
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const usuarioId = sesion?.user.id
  useEffect(() => {
    if (!usuarioId) return
    let vigente = true
    setCargando(true)
    supabase
      .from('perfiles')
      .select('*')
      .eq('id', usuarioId)
      .maybeSingle()
      .then(({ data }) => {
        if (!vigente) return
        setPerfil((data as Perfil | null) ?? null)
        setCargando(false)
      })
    return () => {
      vigente = false
    }
  }, [usuarioId])

  const valor: EstadoAuth = {
    cargando,
    sesion,
    perfil,
    esAdmin: perfil?.rol === 'administrador' && perfil.activo,
    definirClave,
    claveDefinida: () => setDefinirClave(false),
    salir: async () => {
      await supabase.auth.signOut()
    },
  }

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): EstadoAuth {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return ctx
}
