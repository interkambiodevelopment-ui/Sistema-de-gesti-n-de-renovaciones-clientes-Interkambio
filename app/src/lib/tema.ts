import { useEffect, useState } from 'react'

/** Tema de la interfaz. Por defecto claro; "sistema" sigue la configuración del equipo. */
export type Tema = 'claro' | 'oscuro' | 'sistema'

const CLAVE = 'tema'
const consulta = () => window.matchMedia('(prefers-color-scheme: dark)')

export function temaGuardado(): Tema {
  const t = localStorage.getItem(CLAVE)
  return t === 'oscuro' || t === 'sistema' ? t : 'claro'
}

export function aplicarTema(t: Tema) {
  const oscuro = t === 'oscuro' || (t === 'sistema' && consulta().matches)
  document.documentElement.classList.toggle('dark', oscuro)
  document.documentElement.style.colorScheme = oscuro ? 'dark' : 'light'
}

export function useTema() {
  const [tema, setTema] = useState<Tema>(temaGuardado)

  useEffect(() => {
    localStorage.setItem(CLAVE, tema)
    aplicarTema(tema)
    if (tema !== 'sistema') return
    const mq = consulta()
    const alCambiar = () => aplicarTema('sistema')
    mq.addEventListener('change', alCambiar)
    return () => mq.removeEventListener('change', alCambiar)
  }, [tema])

  return [tema, setTema] as const
}
