import { useState, type FormEvent } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { Boton, Campo, Entrada, MensajeError } from '../components/ui'
import { mensajeError, supabase } from '../lib/supabase'

export function NuevaClave() {
  const { claveDefinida, perfil } = useAuth()
  const [clave, setClave] = useState('')
  const [repetir, setRepetir] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (clave.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.')
    if (clave !== repetir) return setError('Las contraseñas no coinciden.')
    setGuardando(true)
    const { error: err } = await supabase.auth.updateUser({ password: clave })
    setGuardando(false)
    if (err) return setError(mensajeError(err))
    claveDefinida()
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-blue-50 via-slate-50 to-sky-100 px-4 dark:from-slate-950 dark:via-slate-950 dark:to-blue-950">
      <form onSubmit={guardar} className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200/80 bg-white p-8 shadow-xl shadow-blue-900/5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <p className="text-lg font-bold text-blue-800 dark:text-blue-300">Define tu contraseña</p>
          {perfil && <p className="text-sm text-slate-600 dark:text-slate-400">{perfil.correo}</p>}
        </div>
        <Campo etiqueta="Nueva contraseña" ayuda="Mínimo 8 caracteres.">
          <Entrada type="password" autoComplete="new-password" value={clave} onChange={(e) => setClave(e.target.value)} required />
        </Campo>
        <Campo etiqueta="Repite la contraseña">
          <Entrada type="password" autoComplete="new-password" value={repetir} onChange={(e) => setRepetir(e.target.value)} required />
        </Campo>
        <MensajeError mensaje={error} />
        <Boton type="submit" className="w-full" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar y continuar'}
        </Boton>
      </form>
    </div>
  )
}
