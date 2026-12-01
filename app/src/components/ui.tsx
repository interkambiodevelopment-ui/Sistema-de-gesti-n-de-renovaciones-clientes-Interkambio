import { useEffect, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { NIVELES, textoDias } from '../lib/catalogos'
import type { Nivel } from '../lib/types'

type Variante = 'primario' | 'secundario' | 'peligro' | 'fantasma'

const VARIANTES: Record<Variante, string> = {
  primario: 'bg-blue-700 text-white hover:bg-blue-800 disabled:bg-blue-300 dark:disabled:bg-blue-900',
  secundario:
    'bg-white text-neutral-800 border border-neutral-300 hover:bg-neutral-50 dark:bg-neutral-800 dark:text-neutral-100 dark:border-neutral-600 dark:hover:bg-neutral-700',
  peligro: 'bg-red-700 text-white hover:bg-red-800 disabled:bg-red-300',
  fantasma: 'text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-800',
}

export function Boton({
  variante = 'primario',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed ${VARIANTES[variante]} ${className}`}
      {...props}
    />
  )
}

const CAMPO =
  'w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600 dark:border-neutral-600 dark:bg-neutral-900 dark:text-neutral-100'

export function Campo({ etiqueta, children, ayuda, className = '' }: { etiqueta: string; children: ReactNode; ayuda?: string; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-sm font-medium text-neutral-700 dark:text-neutral-300">{etiqueta}</span>
      {children}
      {ayuda && <span className="mt-1 block text-xs text-neutral-500">{ayuda}</span>}
    </label>
  )
}

export function Entrada(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${CAMPO} ${props.className ?? ''}`} />
}

export function Selector(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${CAMPO} ${props.className ?? ''}`} />
}

export function AreaTexto(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${CAMPO} ${props.className ?? ''}`} />
}

export function BadgeNivel({ nivel }: { nivel: Nivel }) {
  const info = NIVELES[nivel]
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${info.badge}`}>
      {info.etiqueta}
    </span>
  )
}

/** Color del nivel + días restantes, para leer el estado de un vistazo. */
export function EstadoVencimiento({ nivel, dias }: { nivel: Nivel; dias: number }) {
  return (
    <div className="flex flex-col items-start gap-0.5">
      <BadgeNivel nivel={nivel} />
      <span className={`text-xs tabular-nums ${dias <= 0 && nivel !== 'cancelado' ? 'font-semibold text-red-700 dark:text-red-400' : 'text-neutral-600 dark:text-neutral-400'}`}>
        {textoDias(dias, nivel)}
      </span>
    </div>
  )
}

export function Modal({ titulo, abierto, onCerrar, children, ancho = 'max-w-lg' }: { titulo: string; abierto: boolean; onCerrar: () => void; children: ReactNode; ancho?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (abierto && !d.open) d.showModal()
    if (!abierto && d.open) d.close()
  }, [abierto])
  return (
    <dialog
      ref={ref}
      onClose={onCerrar}
      onCancel={onCerrar}
      className={`m-auto w-[calc(100%-1.5rem)] ${ancho} rounded-lg bg-white p-0 text-neutral-900 shadow-xl backdrop:bg-black/40 dark:bg-neutral-900 dark:text-neutral-100`}
    >
      {abierto && (
        <div className="flex max-h-[90vh] flex-col">
          <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-3 dark:border-neutral-700">
            <h2 className="text-base font-semibold">{titulo}</h2>
            <button type="button" onClick={onCerrar} className="rounded p-1 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800" aria-label="Cerrar">
              ✕
            </button>
          </div>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
        </div>
      )}
    </dialog>
  )
}

export function MensajeError({ mensaje }: { mensaje: string | null }) {
  if (!mensaje) return null
  return (
    <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200">
      {mensaje}
    </p>
  )
}

export function Tarjeta({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-lg border border-neutral-200 bg-white dark:border-neutral-700 dark:bg-neutral-900 ${className}`}>{children}</div>
}

export function Encabezado({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-xl font-semibold text-neutral-900 dark:text-neutral-100">{titulo}</h1>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  )
}

export function Cargando() {
  return <p className="py-8 text-center text-sm text-neutral-500">Cargando…</p>
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-sm text-neutral-500">{children}</p>
}
