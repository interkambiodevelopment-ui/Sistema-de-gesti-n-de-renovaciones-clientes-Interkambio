import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthProvider'
import { ProveedorConfirmar } from './components/Confirmar'
import { Layout } from './components/Layout'
import { Cargando } from './components/ui'
import { supabaseConfigurado } from './lib/supabase'
import { Alertas } from './pages/Alertas'
import { ClienteDetalle } from './pages/ClienteDetalle'
import { Clientes } from './pages/Clientes'
import { Login } from './pages/Login'
import { NuevaClave } from './pages/NuevaClave'
import { Panel } from './pages/Panel'
import { ServicioDetalle } from './pages/ServicioDetalle'
import { Servicios } from './pages/Servicios'

// Pantallas que no se usan en cada visita: se cargan al abrirlas
const Configuracion = lazy(() => import('./pages/Configuracion').then((m) => ({ default: m.Configuracion })))
const Reportes = lazy(() => import('./pages/Reportes').then((m) => ({ default: m.Reportes })))

function Rutas() {
  const { cargando, sesion, perfil, definirClave, salir } = useAuth()

  if (cargando) return <Cargando />
  if (!sesion) return <Login />
  if (definirClave) return <NuevaClave />
  if (!perfil || !perfil.activo) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-slate-700 dark:text-slate-300">Tu usuario no está activo. Pide a un administrador que lo active.</p>
        <button type="button" onClick={salir} className="text-sm font-medium text-blue-700 hover:underline">
          Cerrar sesión
        </button>
      </div>
    )
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Panel />} />
        <Route path="servicios" element={<Servicios />} />
        <Route path="servicios/:id" element={<ServicioDetalle />} />
        <Route path="clientes" element={<Clientes />} />
        <Route path="clientes/:id" element={<ClienteDetalle />} />
        <Route path="alertas" element={<Alertas />} />
        <Route path="reportes" element={<Suspense fallback={<Cargando />}><Reportes /></Suspense>} />
        <Route path="configuracion" element={<Suspense fallback={<Cargando />}><Configuracion /></Suspense>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  if (!supabaseConfigurado) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-sm text-slate-700">
        <h1 className="mb-2 text-lg font-semibold">Falta configurar Supabase</h1>
        <p>
          Copia <code>app/.env.example</code> a <code>app/.env.local</code> y completa <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>. Luego reinicia <code>npm run dev</code>.
        </p>
      </div>
    )
  }
  return (
    <AuthProvider>
      <ProveedorConfirmar>
        <BrowserRouter>
          <Rutas />
        </BrowserRouter>
      </ProveedorConfirmar>
    </AuthProvider>
  )
}
