import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { Boton, Modal } from './ui'

/** Confirmación dentro del sistema, en lugar del confirm() del navegador. */
export interface OpcionesConfirmar {
  titulo: string
  mensaje: ReactNode
  /** Texto del botón que confirma. Por defecto «Aceptar». */
  aceptar?: string
  /** Botón rojo para acciones que no se pueden deshacer. */
  peligro?: boolean
}

type Confirmar = (opciones: OpcionesConfirmar) => Promise<boolean>

const Contexto = createContext<Confirmar | null>(null)

export function ProveedorConfirmar({ children }: { children: ReactNode }) {
  const [opciones, setOpciones] = useState<OpcionesConfirmar | null>(null)
  const resolver = useRef<((ok: boolean) => void) | null>(null)

  const confirmar = useCallback<Confirmar>((o) => {
    resolver.current?.(false)
    setOpciones(o)
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve
    })
  }, [])

  const responder = (ok: boolean) => {
    resolver.current?.(ok)
    resolver.current = null
    setOpciones(null)
  }

  return (
    <Contexto.Provider value={confirmar}>
      {children}
      <Modal titulo={opciones?.titulo ?? ''} abierto={opciones !== null} onCerrar={() => responder(false)} ancho="max-w-md">
        <div className="space-y-5">
          <div className="text-sm text-slate-700 dark:text-slate-300">{opciones?.mensaje}</div>
          <div className="flex justify-end gap-2">
            <Boton variante="secundario" onClick={() => responder(false)}>
              Cancelar
            </Boton>
            <Boton variante={opciones?.peligro ? 'peligro' : 'primario'} onClick={() => responder(true)} autoFocus>
              {opciones?.aceptar ?? 'Aceptar'}
            </Boton>
          </div>
        </div>
      </Modal>
    </Contexto.Provider>
  )
}

export function useConfirmar(): Confirmar {
  const c = useContext(Contexto)
  if (!c) throw new Error('useConfirmar debe usarse dentro de ProveedorConfirmar')
  return c
}
