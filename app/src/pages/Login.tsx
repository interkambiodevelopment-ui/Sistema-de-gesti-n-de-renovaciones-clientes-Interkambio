import { useState, type FormEvent } from 'react'
import { Boton, Campo, Entrada, MensajeError } from '../components/ui'
import { mensajeError, supabase } from '../lib/supabase'

export function Login() {
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function ingresar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setEnviando(true)
    const { error: err } = await supabase.auth.signInWithPassword({ email: correo.trim(), password: clave })
    setEnviando(false)
    if (err) setError(mensajeError(err))
  }

  async function recuperar() {
    setError(null)
    if (!correo.trim()) return setError('Escribe tu correo para enviarte el enlace.')
    const { error: err } = await supabase.auth.resetPasswordForEmail(correo.trim(), { redirectTo: window.location.origin })
    if (err) setError(mensajeError(err))
    else setAviso('Te enviamos un correo para restablecer tu contraseña.')
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-neutral-50 px-4 dark:bg-neutral-950">
      <form onSubmit={ingresar} className="w-full max-w-sm space-y-4 rounded-lg border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
        <div>
          <p className="text-lg font-bold text-blue-800 dark:text-blue-300">Interkambio</p>
          <h1 className="text-sm text-neutral-600 dark:text-neutral-400">Sistema de gestión de renovaciones</h1>
        </div>
        <Campo etiqueta="Correo">
          <Entrada type="email" autoComplete="username" value={correo} onChange={(e) => setCorreo(e.target.value)} required />
        </Campo>
        <Campo etiqueta="Contraseña">
          <Entrada type="password" autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} required />
        </Campo>
        <MensajeError mensaje={error} />
        {aviso && <p className="text-sm text-green-700 dark:text-green-400">{aviso}</p>}
        <Boton type="submit" className="w-full" disabled={enviando}>
          {enviando ? 'Ingresando…' : 'Ingresar'}
        </Boton>
        <button type="button" onClick={recuperar} className="block w-full text-center text-xs text-blue-700 hover:underline dark:text-blue-300">
          Olvidé mi contraseña
        </button>
      </form>
    </div>
  )
}
