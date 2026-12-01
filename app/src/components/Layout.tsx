import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'

const ICONOS: Record<string, string> = {
  panel: 'M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z',
  servicios: 'M4 6h16M4 12h16M4 18h10',
  clientes: 'M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1m13-11a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm5 11v-1a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  alertas: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9Zm-4.27 13a2 2 0 0 1-3.46 0',
  configuracion: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.3 7.3 0 0 0-2-1.2L14.5 3h-4l-.4 2.6a7.3 7.3 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.3 7.3 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7.3 7.3 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z',
}

function Icono({ nombre }: { nombre: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONOS[nombre]} />
    </svg>
  )
}

export function Layout() {
  const { perfil, esAdmin, salir } = useAuth()

  const enlaces = [
    { a: '/', nombre: 'panel', etiqueta: 'Panel' },
    { a: '/servicios', nombre: 'servicios', etiqueta: 'Servicios' },
    { a: '/clientes', nombre: 'clientes', etiqueta: 'Clientes' },
    { a: '/alertas', nombre: 'alertas', etiqueta: 'Alertas' },
    ...(esAdmin ? [{ a: '/configuracion', nombre: 'configuracion', etiqueta: 'Configuración' }] : []),
  ]

  const claseLateral = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium ${
      isActive ? 'bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200' : 'text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800'
    }`

  const claseInferior = ({ isActive }: { isActive: boolean }) =>
    `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${isActive ? 'text-blue-700 dark:text-blue-300' : 'text-neutral-600 dark:text-neutral-400'}`

  return (
    <div className="min-h-dvh bg-neutral-50 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      {/* Navegación lateral (laptop) */}
      <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col border-r border-neutral-200 bg-white px-3 py-4 md:flex dark:border-neutral-800 dark:bg-neutral-900">
        <div className="mb-6 px-3">
          <p className="text-base font-bold text-blue-800 dark:text-blue-300">Interkambio</p>
          <p className="text-xs text-neutral-500">Gestión de renovaciones</p>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {enlaces.map((e) => (
            <NavLink key={e.a} to={e.a} end={e.a === '/'} className={claseLateral}>
              <Icono nombre={e.nombre} />
              {e.etiqueta}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-neutral-200 px-3 pt-3 text-sm dark:border-neutral-800">
          <p className="truncate font-medium">{perfil?.nombre || perfil?.correo}</p>
          <p className="text-xs capitalize text-neutral-500">{perfil?.rol}</p>
          <button type="button" onClick={salir} className="mt-2 text-xs font-medium text-blue-700 hover:underline dark:text-blue-300">
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Barra superior (celular) */}
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-neutral-200 bg-white px-4 py-3 md:hidden dark:border-neutral-800 dark:bg-neutral-900">
        <p className="font-bold text-blue-800 dark:text-blue-300">Interkambio</p>
        <button type="button" onClick={salir} className="text-xs font-medium text-blue-700 dark:text-blue-300">
          Salir
        </button>
      </header>

      <main className="px-4 pb-24 pt-4 md:ml-56 md:px-8 md:pb-8 md:pt-6">
        <Outlet />
      </main>

      {/* Menú inferior (celular) */}
      <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden dark:border-neutral-800 dark:bg-neutral-900">
        {enlaces.map((e) => (
          <NavLink key={e.a} to={e.a} end={e.a === '/'} className={claseInferior}>
            <Icono nombre={e.nombre} />
            {e.etiqueta === 'Configuración' ? 'Ajustes' : e.etiqueta}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
