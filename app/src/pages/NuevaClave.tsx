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
    <div className="flex min-h-dvh items-center justify-center bg-neutral-50 px-4 dark:bg-neutral-950">
      <form onSubmit={guardar} className="w-full max-w-sm space-y-4 rounded-lg border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
        <div>
          <p className="text-lg font-bold text-blue-800 dark:text-blue-300">Define tu contraseña</p>
          {perfil && <p className="text-sm text-neutral-600 dark:text-neutral-400">{perfil.correo}</p>}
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
