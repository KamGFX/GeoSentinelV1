/**
 * Main Application Component
 *
 * Configures the router, layout structural wrapper, sidebar navigation,
 * authorization state checks (Login vs Dashboard), and logout triggers.
 */

import { useState } from 'react';
import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import {
  Users,
  History,
  LogOut,
  MonitorPlay,
  Clock,
  BarChart3,
  ShieldAlert,
  Sparkles,
  LayoutGrid
} from 'lucide-react';

// Import Page Components
import Usuarios from './pages/Usuarios';
import Historial from './pages/Historial';
import Login from './pages/Login';
import SalaInteractiva from './pages/SalaInteractiva'; 
import EventosRapidos from './pages/EventosRapidos';
import Estadisticas from './pages/Estadisticas';
import ReportesAsistencia from './pages/ReportesAsistencia';
import Recomendaciones from './pages/Recomendaciones';
import SalasConferencia from './pages/SalasConferencia';
import EventosCatalogo from './pages/EventosCatalogo';
import EventosAdmin from './pages/EventosAdmin';

/**
 * Sidebar navigation item data
 */
const navSections = [
  {
    label: 'Gestión de Eventos',
    items: [
      { to: '/catalogo-eventos', icon: LayoutGrid, text: 'Catálogo de Eventos', roles: ['Administrador', 'Participante'] },
      { to: '/admin-eventos', icon: Sparkles, text: 'Administrar Eventos', roles: ['Administrador'] },
      { to: '/', icon: Users, text: 'Participantes', roles: ['Administrador'] },
      { to: '/historial', icon: History, text: 'Control de Asistencia', roles: ['Administrador'] },
    ],
  },
  {
    label: 'Salas de Conferencias',
    items: [
      { to: '/salas-general', icon: LayoutGrid, text: 'Monitoreo de Salas', roles: ['Administrador'] },
      { to: '/sala-interactiva', icon: MonitorPlay, text: 'Sala en Vivo', roles: ['Administrador'] },
    ],
  },
  {
    label: 'Métricas e Inteligencia',
    items: [
      { to: '/eventos-rapidos', icon: Clock, text: 'Últimos Registros', roles: ['Administrador'] },
      { to: '/estadisticas', icon: BarChart3, text: 'Métricas e Historial', roles: ['Administrador'] },
      { to: '/reportes-asistencia', icon: ShieldAlert, text: 'Reporte de Asistencia', roles: ['Administrador'] },
      { to: '/recomendaciones', icon: Sparkles, text: 'Recomendaciones IA', roles: ['Administrador'] },
    ],
  },
];

/**
 * Root component that manages the authentication state and structures the navigation layout.
 * @returns {React.ReactElement} The rendered React component tree
 */
function App() {
  // Read state from localStorage to persist sessions on page refresh
  const [token, setToken] = useState(localStorage.getItem('token_museo'));
  const [adminNombre, setAdminNombre] = useState(localStorage.getItem('admin_nombre'));
  const [adminRol, setAdminRol] = useState(localStorage.getItem('admin_rol') || 'Administrador');

  /**
   * Updates state and localStorage upon successful login
   */
  const manejarLogin = (nuevoToken, nuevoNombre, nuevoRol = 'Administrador') => {
    setToken(nuevoToken);
    setAdminNombre(nuevoNombre);
    setAdminRol(nuevoRol);
  };

  /**
   * Wipes session variables and returns to login screen
   */
  const cerrarSesion = () => {
    localStorage.removeItem('token_museo');
    localStorage.removeItem('admin_nombre');
    localStorage.removeItem('admin_rol');
    setToken(null);
    setAdminNombre(null);
    setAdminRol('Administrador');
  };

  // If there is no active token, restrict access to the Login screen
  if (!token) {
    return <Login onLogin={manejarLogin} />;
  }

  return (
    <BrowserRouter>
      <div className="flex min-h-screen bg-[#faf8f5] font-sans relative">
        {/* Subtle warm decorative background orbs */}
        <div className="absolute top-0 right-0 w-[45%] h-[35%] bg-[#2d6a4f]/[0.03] rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-0 left-[15%] w-[35%] h-[35%] bg-[#e76f51]/[0.03] rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute top-[50%] right-[10%] w-[25%] h-[25%] bg-[#f4a261]/[0.03] rounded-full blur-[100px] pointer-events-none" />

        {/* Sidebar Navigation Menu */}
        <aside className="w-72 glass-sidebar text-white shadow-2xl flex flex-col z-10 sticky top-0 h-screen overflow-y-auto no-print">
          {/* Brand Header */}
          <div className="p-6 pb-4">
            <div className="flex flex-col items-center text-center gap-3.5 mb-5">
              {/* Museum Logo — prominently displayed */}
              <img
                src="/logo.png"
                alt="Museo de Historia Natural"
                className="w-20 h-20 object-contain drop-shadow-xl"
                onError={(e) => {
                  e.target.style.display = 'none';
                }}
              />
              <div>
                <h1 className="text-sm font-extrabold tracking-tight leading-tight text-white/95">
                  Museo de Historia Natural
                </h1>
                <span className="text-[9px] font-bold tracking-widest text-emerald-300/70 uppercase mt-1 block">
                  Universidad del Cauca
                </span>
              </div>
            </div>
            <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent w-full" />
          </div>

          {/* Navigation Links */}
          <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
            {navSections.map((section) => {
              const visibleItems = section.items.filter(item => !item.roles || item.roles.includes(adminRol));
              if (visibleItems.length === 0) return null;

              return (
                <div key={section.label}>
                  <p className="px-4 pb-1.5 pt-3 text-[9px] font-black tracking-[0.12em] text-emerald-300/50 uppercase">
                    {section.label}
                  </p>
                  {visibleItems.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-300 text-[11px] font-bold uppercase tracking-wider relative group ${isActive
                          ? 'bg-white/15 text-white shadow-lg shadow-black/5'
                          : 'text-white/50 hover:bg-white/5 hover:text-white/80'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {/* Active indicator bar */}
                          {isActive && (
                            <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 bg-[#e76f51] rounded-r-full" />
                          )}
                          <item.icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-[#f4a261]' : ''}`} />
                          <span className="truncate">{item.text}</span>
                        </>
                      )}
                    </NavLink>
                  ))}
                </div>
              );
            })}
          </nav>

          {/* User profile card & Logout */}
          <div className="p-4 mt-auto border-t border-white/5">
            <div className="px-4 py-3 mb-3 bg-white/5 rounded-xl border border-white/5">
              <p className="text-[8px] text-emerald-300/60 uppercase font-black tracking-[0.12em] mb-0.5">
                Sesión Iniciada
              </p>
              <p className="text-xs font-bold text-white/90 truncate">
                {adminNombre || 'Administrador'}
              </p>
            </div>

            <button
              onClick={cerrarSesion}
              className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 text-red-300/70 hover:bg-red-500/10 hover:text-red-300 rounded-xl transition-all duration-300 group cursor-pointer"
            >
              <LogOut className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
              <span className="font-bold text-[11px] uppercase tracking-wider">Cerrar Sesión</span>
            </button>
          </div>
        </aside>

        {/* Main Content Workspace */}
        <main className="flex-1 p-10 overflow-y-auto z-0 relative">
          <div className="max-w-6xl mx-auto">
            <Routes>
              {adminRol === 'Administrador' && (
                <>
                  <Route path="/" element={<Usuarios />} />
                  <Route path="/historial" element={<Historial />} />
                  <Route path="/salas-general" element={<SalasConferencia />} />
                  <Route path="/sala-interactiva" element={<SalaInteractiva />} />
                  <Route path="/eventos-rapidos" element={<EventosRapidos />} />
                  <Route path="/estadisticas" element={<Estadisticas />} />
                  <Route path="/reportes-asistencia" element={<ReportesAsistencia />} />
                  <Route path="/recomendaciones" element={<Recomendaciones />} />
                  <Route path="/admin-eventos" element={<EventosAdmin />} />
                </>
              )}

              <Route path="/catalogo-eventos" element={<EventosCatalogo />} />

              {/* Fallback route to redirect users */}
              <Route path="*" element={<Navigate to={adminRol === 'Administrador' ? '/' : '/catalogo-eventos'} replace />} />
            </Routes>
          </div>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
