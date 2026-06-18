import { useState } from 'react';
import { Lock, User, AlertCircle, Loader2, Mail, CreditCard, Layers } from 'lucide-react';
import { API_BASE } from '../api';

function Login({ onLogin }) {
  const [modo, setModo] = useState('login_participante'); // login_admin, login_participante, registro_participante
  const [formData, setFormData] = useState({
    usuario: '',
    password: '',
    nombre: '',
    email: '',
    cedula: ''
  });
  const [error, setError] = useState('');
  const [exito, setExito] = useState('');
  const [cargando, setCargando] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const manejarSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setExito('');
    setCargando(true);

    try {
      let endpoint = '';
      let bodyData = {};

      if (modo === 'login_admin') {
        endpoint = '/api/login';
        bodyData = { usuario: formData.usuario, password: formData.password };
      } else if (modo === 'login_participante') {
        endpoint = '/api/login-participante';
        bodyData = { email: formData.email, password: formData.password };
      } else if (modo === 'registro_participante') {
        endpoint = '/api/registro-participante';
        bodyData = {
          nombre: formData.nombre,
          email: formData.email,
          password: formData.password,
          cedula: formData.cedula
        };
      }

      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyData),
      });

      const data = await res.json();

      if (res.ok) {
        if (modo === 'registro_participante') {
          setExito('Registro exitoso. Ahora puedes iniciar sesión.');
          setModo('login_participante');
        } else {
          const nombre = data.admin?.nombre ?? data.nombre ?? 'Usuario';
          const rol = data.rol ?? 'Administrador';
          localStorage.setItem('token_museo', data.token);
          localStorage.setItem('admin_nombre', nombre);
          localStorage.setItem('admin_rol', rol);
          onLogin(data.token, nombre, rol);
        }
      } else {
        setError(data.error || 'Ocurrió un error');
      }
    } catch {
      setError('No se pudo establecer conexión con el servidor');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#1a1a2e] flex items-center justify-center p-4 relative overflow-hidden font-sans">
      <div className="absolute top-[-15%] left-[-8%] w-[40%] h-[40%] bg-[#2d6a4f]/15 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute bottom-[-15%] right-[-8%] w-[40%] h-[40%] bg-[#e76f51]/12 rounded-full blur-[130px] pointer-events-none" />
      
      <div className="w-full max-w-md relative z-10 animate-fadeIn">
        <div className="bg-white/[0.04] backdrop-blur-2xl border border-white/[0.08] rounded-[28px] overflow-hidden shadow-2xl shadow-black/20">
          
          <div className="p-8 pb-5 text-center border-b border-white/[0.06]">
            <h1 className="text-xl font-extrabold text-white tracking-tight leading-tight">
              Plataforma de Eventos
            </h1>
            <p className="text-white/30 text-[11px] mt-1.5 font-bold tracking-widest uppercase">
              Universidad del Cauca
            </p>
          </div>

          <div className="flex border-b border-white/[0.06]">
            <button
              className={`flex-1 py-3 text-xs font-bold tracking-wider uppercase transition-colors ${modo.includes('participante') ? 'bg-[#f4a261]/20 text-[#f4a261]' : 'text-white/50 hover:bg-white/5'}`}
              onClick={() => setModo('login_participante')}
            >
              Participantes
            </button>
            <button
              className={`flex-1 py-3 text-xs font-bold tracking-wider uppercase transition-colors ${modo === 'login_admin' ? 'bg-[#2d6a4f]/20 text-[#2d6a4f]' : 'text-white/50 hover:bg-white/5'}`}
              onClick={() => setModo('login_admin')}
            >
              Administrador
            </button>
          </div>

          <form onSubmit={manejarSubmit} className="p-8 space-y-5">
            {error && (
              <div className="bg-red-500/10 border border-red-500/20 px-4 py-3 rounded-xl flex items-center gap-3 text-red-300 text-xs animate-fadeIn">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}
            
            {exito && (
              <div className="bg-emerald-500/10 border border-emerald-500/20 px-4 py-3 rounded-xl flex items-center gap-3 text-emerald-300 text-xs animate-fadeIn">
                <span>{exito}</span>
              </div>
            )}

            {modo === 'login_admin' && (
              <>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-white/30 uppercase tracking-widest flex items-center gap-2 px-1">
                    <User className="w-3.5 h-3.5 text-[#2d6a4f]" /> Usuario
                  </label>
                  <input name="usuario" type="text" required disabled={cargando} className="w-full px-4 py-3.5 bg-white/[0.04] border border-white/[0.08] rounded-xl text-white/90 text-sm focus:ring-[#2d6a4f]/50 transition-all" onChange={handleChange} />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-white/30 uppercase tracking-widest flex items-center gap-2 px-1">
                    <Lock className="w-3.5 h-3.5 text-[#2d6a4f]" /> Contraseña
                  </label>
                  <input name="password" type="password" required disabled={cargando} className="w-full px-4 py-3.5 bg-white/[0.04] border border-white/[0.08] rounded-xl text-white/90 text-sm focus:ring-[#2d6a4f]/50 transition-all" onChange={handleChange} />
                </div>
              </>
            )}

            {modo === 'login_participante' && (
              <>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-white/30 uppercase tracking-widest flex items-center gap-2 px-1">
                    <Mail className="w-3.5 h-3.5 text-[#f4a261]" /> Correo Electrónico
                  </label>
                  <input name="email" type="email" required disabled={cargando} className="w-full px-4 py-3.5 bg-white/[0.04] border border-white/[0.08] rounded-xl text-white/90 text-sm focus:ring-[#f4a261]/50 transition-all" onChange={handleChange} />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-white/30 uppercase tracking-widest flex items-center gap-2 px-1">
                    <Lock className="w-3.5 h-3.5 text-[#f4a261]" /> Contraseña
                  </label>
                  <input name="password" type="password" required disabled={cargando} className="w-full px-4 py-3.5 bg-white/[0.04] border border-white/[0.08] rounded-xl text-white/90 text-sm focus:ring-[#f4a261]/50 transition-all" onChange={handleChange} />
                </div>
              </>
            )}

            {modo === 'registro_participante' && (
              <>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-white/30 uppercase tracking-widest flex items-center gap-2 px-1">
                    <User className="w-3.5 h-3.5 text-[#f4a261]" /> Nombre Completo
                  </label>
                  <input name="nombre" type="text" required disabled={cargando} className="w-full px-4 py-3.5 bg-white/[0.04] border border-white/[0.08] rounded-xl text-white/90 text-sm focus:ring-[#f4a261]/50 transition-all" onChange={handleChange} />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-white/30 uppercase tracking-widest flex items-center gap-2 px-1">
                    <CreditCard className="w-3.5 h-3.5 text-[#f4a261]" /> Cédula
                  </label>
                  <input name="cedula" type="text" required disabled={cargando} className="w-full px-4 py-3.5 bg-white/[0.04] border border-white/[0.08] rounded-xl text-white/90 text-sm focus:ring-[#f4a261]/50 transition-all" onChange={handleChange} />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-white/30 uppercase tracking-widest flex items-center gap-2 px-1">
                    <Mail className="w-3.5 h-3.5 text-[#f4a261]" /> Correo Electrónico
                  </label>
                  <input name="email" type="email" required disabled={cargando} className="w-full px-4 py-3.5 bg-white/[0.04] border border-white/[0.08] rounded-xl text-white/90 text-sm focus:ring-[#f4a261]/50 transition-all" onChange={handleChange} />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-white/30 uppercase tracking-widest flex items-center gap-2 px-1">
                    <Lock className="w-3.5 h-3.5 text-[#f4a261]" /> Contraseña
                  </label>
                  <input name="password" type="password" required disabled={cargando} className="w-full px-4 py-3.5 bg-white/[0.04] border border-white/[0.08] rounded-xl text-white/90 text-sm focus:ring-[#f4a261]/50 transition-all" onChange={handleChange} />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={cargando}
              className={`w-full py-4 font-bold rounded-xl shadow-lg transition-all duration-300 disabled:opacity-70 flex items-center justify-center gap-2 
                ${modo === 'login_admin' ? 'bg-gradient-to-r from-[#1b4332] to-[#2d6a4f] text-white shadow-[#2d6a4f]/20' : 'bg-gradient-to-r from-[#e76f51] to-[#f4a261] text-white shadow-[#e76f51]/20'}`}
            >
              {cargando ? <><Loader2 className="w-5 h-5 animate-spin" /> Procesando...</> : (modo === 'registro_participante' ? 'Registrarse' : 'Iniciar Sesión')}
            </button>
            
            {modo.includes('participante') && (
              <div className="text-center mt-4">
                <button
                  type="button"
                  onClick={() => setModo(modo === 'login_participante' ? 'registro_participante' : 'login_participante')}
                  className="text-xs font-bold text-white/50 hover:text-white transition-colors"
                >
                  {modo === 'login_participante' ? '¿No tienes cuenta? Regístrate aquí' : '¿Ya tienes cuenta? Inicia Sesión'}
                </button>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}

export default Login;
