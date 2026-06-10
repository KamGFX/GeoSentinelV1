/**
 * Administrator Login Component
 *
 * Provides username and password credentials validation.
 * Upon success, stores session token and details in localStorage and updates auth state.
 */

import { useState } from 'react';
import { Lock, User, AlertCircle, Loader2 } from 'lucide-react';
import { API_BASE } from '../api';

/**
 * Login page component
 * @param {Object} props - Component props
 * @param {Function} props.onLogin - Callback invoked on successful authentication
 * @returns {React.ReactElement} Login page view
 */
function Login({ onLogin }) {
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  const manejarLogin = async (e) => {
    e.preventDefault();
    setError('');
    setCargando(true);

    try {
      const res = await fetch(`${API_BASE}/api/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario, password }),
      });

      const data = await res.json();

      if (res.ok) {
        const nombre = data.admin?.nombre ?? data.nombre ?? 'Administrador';
        localStorage.setItem('token_museo', data.token);
        localStorage.setItem('admin_nombre', nombre);
        onLogin(data.token, nombre);
      } else {
        setError(data.error || 'Credenciales incorrectas');
      }
    } catch {
      setError('No se pudo establecer conexión con el servidor');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#1a1a2e] flex items-center justify-center p-4 relative overflow-hidden font-sans">
      {/* Decorative gradient orbs — museum palette colors */}
      <div className="absolute top-[-15%] left-[-8%] w-[40%] h-[40%] bg-[#2d6a4f]/15 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute bottom-[-15%] right-[-8%] w-[40%] h-[40%] bg-[#e76f51]/12 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute top-[40%] left-[50%] w-[30%] h-[30%] bg-[#f4a261]/8 rounded-full blur-[100px] pointer-events-none" />

      <div className="w-full max-w-md relative z-10 animate-fadeIn">
        {/* Main login card container with glassmorphism */}
        <div className="bg-white/[0.04] backdrop-blur-2xl border border-white/[0.08] rounded-[28px] overflow-hidden shadow-2xl shadow-black/20">
          
          {/* Top Banner with Logo and Museum Branding */}
          <div className="p-8 pb-5 text-center border-b border-white/[0.06]">
            {/* Full-size museum logo */}
            <div className="inline-block mb-5">
              <img 
                src="/logo.png" 
                alt="Museo de Historia Natural" 
                className="w-24 h-24 object-contain drop-shadow-2xl mx-auto"
                onError={(e) => {
                  e.target.style.display = 'none';
                }}
              />
            </div>
            <h1 className="text-xl font-extrabold text-white tracking-tight leading-tight">
              Museo de Historia Natural
            </h1>
            <p className="text-white/30 text-[11px] mt-1.5 font-bold tracking-widest uppercase">
              Universidad del Cauca
            </p>
            <p className="text-white/20 text-[9px] mt-3 font-bold tracking-[0.15em] uppercase">
              Panel de Control e Inteligencia
            </p>
          </div>

          <form onSubmit={manejarLogin} className="p-8 space-y-5">
            {error && (
              <div className="bg-red-500/10 border border-red-500/20 px-4 py-3 rounded-xl flex items-center gap-3 text-red-300 text-xs animate-fadeIn">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Input field: User */}
            <div className="space-y-2">
              <label htmlFor="usuario" className="text-[10px] font-black text-white/30 uppercase tracking-widest flex items-center gap-2 px-1">
                <User className="w-3.5 h-3.5 text-[#f4a261]" />
                <span>Usuario</span>
              </label>
              <input
                id="usuario"
                type="text"
                required
                disabled={cargando}
                className="w-full px-4 py-3.5 bg-white/[0.04] border border-white/[0.08] rounded-xl text-white/90 text-sm placeholder-white/20
                           focus:outline-none focus:ring-2 focus:ring-[#e76f51]/50 focus:border-transparent transition-all disabled:opacity-50"
                placeholder="Nombre de usuario"
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
              />
            </div>

            {/* Input field: Password */}
            <div className="space-y-2">
              <label htmlFor="pass" className="text-[10px] font-black text-white/30 uppercase tracking-widest flex items-center gap-2 px-1">
                <Lock className="w-3.5 h-3.5 text-[#f4a261]" />
                <span>Contraseña</span>
              </label>
              <input
                id="pass"
                type="password"
                required
                disabled={cargando}
                className="w-full px-4 py-3.5 bg-white/[0.04] border border-white/[0.08] rounded-xl text-white/90 text-sm placeholder-white/20
                           focus:outline-none focus:ring-2 focus:ring-[#e76f51]/50 focus:border-transparent transition-all disabled:opacity-50"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {/* Submit button — museum orange-amber gradient */}
            <button
              type="submit"
              disabled={cargando}
              className="w-full py-4 bg-gradient-to-r from-[#e76f51] to-[#f4a261] text-white font-bold rounded-xl shadow-lg shadow-[#e76f51]/15 
                         hover:shadow-[#e76f51]/30 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300
                         disabled:opacity-70 disabled:cursor-not-allowed disabled:transform-none flex items-center justify-center gap-2 cursor-pointer"
            >
              {cargando ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Verificando...
                </>
              ) : (
                'Iniciar Sesión'
              )}
            </button>
          </form>

          {/* Footer banner */}
          <div className="p-4 bg-white/[0.02] border-t border-white/[0.04] text-center text-[9px] text-white/15 font-bold tracking-[0.15em] uppercase">
            Acceso Restringido • Solo Personal Autorizado
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;
