import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { useTema, type Tema } from '../lib/tema'

const ICONOS: Record<string, string> = {
  panel: 'M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z',
  servicios: 'M4 6h16M4 12h16M4 18h10',
  clientes: 'M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1m13-11a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm5 11v-1a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  reportes: 'M4 20V10m6 10V4m6 16v-7m4 7H2',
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

const TEMAS: { valor: Tema; etiqueta: string; icono: string }[] = [
  { valor: 'claro', etiqueta: 'Tema claro', icono: '☀️' },
  { valor: 'oscuro', etiqueta: 'Tema oscuro', icono: '🌙' },
  { valor: 'sistema', etiqueta: 'Automático (según el equipo)', icono: '💻' },
]

function SelectorTema({ tema, cambiar }: { tema: Tema; cambiar: (t: Tema) => void }) {
  return (
    <div className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800" role="radiogroup" aria-label="Tema de la pantalla">
      {TEMAS.map((t) => (
        <button
          key={t.valor}
          type="button"
          role="radio"
          aria-checked={tema === t.valor}
          aria-label={t.etiqueta}
          title={t.etiqueta}
          onClick={() => cambiar(t.valor)}
          className={`rounded-md px-2 py-1 text-xs transition-colors ${tema === t.valor ? 'bg-white shadow-sm dark:bg-slate-600' : 'opacity-60 hover:opacity-100'}`}
        >
          {t.icono}
        </button>
      ))}
    </div>
  )
}

function Marca() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-sm font-bold text-white shadow-sm">IK</span>
      <span className="leading-tight">
        <span className="block text-sm font-bold text-slate-900 dark:text-white">Interkambio</span>
        <span className="block text-xs text-slate-500 dark:text-slate-400">Renovaciones</span>
      </span>
    </div>
  )
}

export function Layout() {
  const [tema, setTema] = useTema()
  const { perfil, esAdmin, salir } = useAuth()

  const enlaces = [
    { a: '/', nombre: 'panel', etiqueta: 'Panel' },
    { a: '/servicios', nombre: 'servicios', etiqueta: 'Servicios' },
    { a: '/clientes', nombre: 'clientes', etiqueta: 'Clientes' },
    { a: '/alertas', nombre: 'alertas', etiqueta: 'Alertas' },
    { a: '/reportes', nombre: 'reportes', etiqueta: 'Reportes' },
    ...(esAdmin ? [{ a: '/configuracion', nombre: 'configuracion', etiqueta: 'Configuración' }] : []),
  ]

  const claseLateral = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-blue-600 text-white shadow-sm dark:bg-blue-500'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
    }`

  const claseInferior = ({ isActive }: { isActive: boolean }) =>
    `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}`

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Navegación lateral (laptop) */}
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-slate-200 bg-white px-3 py-5 md:flex dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-7 px-2">
          <Marca />
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {enlaces.map((e) => (
            <NavLink key={e.a} to={e.a} end={e.a === '/'} className={claseLateral}>
              <Icono nombre={e.nombre} />
              {e.etiqueta}
            </NavLink>
          ))}
        </nav>
        <div className="space-y-3 border-t border-slate-200 px-2 pt-4 text-sm dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold uppercase text-blue-700 dark:bg-blue-950 dark:text-blue-300">
              {(perfil?.nombre || perfil?.correo || '?').slice(0, 1)}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-medium">{perfil?.nombre || perfil?.correo}</span>
              <span className="block text-xs capitalize text-slate-500 dark:text-slate-400">{perfil?.rol}</span>
            </span>
          </div>
          <div className="flex items-center justify-between">
            <SelectorTema tema={tema} cambiar={setTema} />
            <button type="button" onClick={salir} className="text-xs font-medium text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400">
              Cerrar sesión
            </button>
          </div>
        </div>
      </aside>

      {/* Barra superior (celular) */}
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-2.5 backdrop-blur md:hidden dark:border-slate-800 dark:bg-slate-900/90">
        <Marca />
        <div className="flex items-center gap-3">
          <SelectorTema tema={tema} cambiar={setTema} />
          <button type="button" onClick={salir} className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Salir
          </button>
        </div>
      </header>

      <main className="px-4 pb-24 pt-5 md:ml-60 md:px-10 md:pb-10 md:pt-8">
        <Outlet />
      </main>

      {/* Menú inferior (celular) */}
      <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden dark:border-slate-800 dark:bg-slate-900">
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
