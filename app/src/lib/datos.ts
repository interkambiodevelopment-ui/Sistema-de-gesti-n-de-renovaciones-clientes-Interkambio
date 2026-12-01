import { useCallback, useEffect, useState } from 'react'
import { mensajeError, supabase } from './supabase'
import type { Cliente, ConfiguracionAlerta, Perfil, PlantillaMensaje, ServicioVista } from './types'

/** Ejecuta una consulta y expone datos, error y una función para recargar. */
export function useConsulta<T>(consulta: () => PromiseLike<{ data: T | null; error: unknown }>, deps: unknown[] = []) {
  const [datos, setDatos] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cargando, setCargando] = useState(true)
  const [version, setVersion] = useState(0)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const ejecutar = useCallback(consulta, deps)

  useEffect(() => {
    let vigente = true
    setCargando(true)
    ejecutar().then(({ data, error: err }) => {
      if (!vigente) return
      setDatos(data)
      setError(err ? mensajeError(err) : null)
      setCargando(false)
    })
    return () => {
      vigente = false
    }
  }, [ejecutar, version])

  const recargar = useCallback(() => setVersion((v) => v + 1), [])
  return { datos, error, cargando, recargar }
}

export const consultas = {
  servicios: () => supabase.from('v_servicios').select('*').order('fecha_vencimiento', { ascending: true }).returns<ServicioVista[]>(),
  clientes: () => supabase.from('clientes').select('*').order('razon_social').returns<Cliente[]>(),
  perfiles: () => supabase.from('perfiles').select('*').order('nombre').returns<Perfil[]>(),
  configuracion: () => supabase.from('configuracion_alertas').select('tipo, umbrales').returns<ConfiguracionAlerta[]>(),
  plantillas: () => supabase.from('plantillas_mensaje').select('nivel, asunto, cuerpo').returns<PlantillaMensaje[]>(),
}
