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
    <div className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-blue-50 via-slate-50 to-sky-100 px-4 dark:from-slate-950 dark:via-slate-950 dark:to-blue-950">
      <form onSubmit={ingresar} className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200/80 bg-white p-8 shadow-xl shadow-blue-900/5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 font-bold text-white shadow-sm">IK</span>
          <p className="text-xl font-bold text-slate-900 dark:text-white">Interkambio</p>
          <h1 className="text-sm text-slate-600 dark:text-slate-400">Sistema de gestión de renovaciones</h1>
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
