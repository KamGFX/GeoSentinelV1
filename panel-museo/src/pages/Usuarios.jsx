/**
 * Personal Management Component
 *
 * Provides full CRUD capabilities for staff users:
 * - List registered staff
 * - Create new staff members with RFID card UIDs
 * - Toggle enabled/disabled status
 * - Delete staff members
 */

import { useState, useEffect } from 'react';
import { ShieldCheck, Power, PowerOff, UserPlus, Pencil, X, Trash2, Mail, CreditCard, User, Layers } from 'lucide-react';
import { apiFetch } from '../api';

/**
 * Generates a color for avatar based on name hash
 */
function avatarColor(name) {
  const colors = [
    'bg-[#2d6a4f] text-white',
    'bg-[#e76f51] text-white',
    'bg-[#f4a261] text-[#1a1a2e]',
    'bg-[#52796f] text-white',
    'bg-[#264653] text-white',
    'bg-[#e9c46a] text-[#1a1a2e]',
  ];
  const hash = (name || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  return colors[hash % colors.length];
}

/**
 * Personal / Users page component
 * @returns {React.ReactElement} Personal page view
 */
function Usuarios() {
  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [modalAbierto, setModalAbierto] = useState(false);

  const estadoInicialForm = {
    id: null,
    nombre: '',
    cedula: '',
    email: '',
    rol: 'operador',
    uid_tarjeta: '',
  };

  const [form, setForm] = useState(estadoInicialForm);
  const [errorLista, setErrorLista] = useState('');

  useEffect(() => {
    obtenerUsuarios();
  }, []);

  const obtenerUsuarios = async () => {
    setCargando(true);
    setErrorLista('');
    try {
      const res = await apiFetch('/api/usuarios');
      const data = await res.json();
      if (res.ok) {
        setUsuarios(Array.isArray(data) ? data : []);
      } else {
        setUsuarios([]);
        setErrorLista(data.error || 'No se pudo cargar el personal desde el servidor');
      }
    } catch (error) {
      console.error('Error al obtener usuarios:', error);
      setErrorLista('No se pudo conectar con la API. ¿Está corriendo npm start en api-museo?');
    } finally {
      setCargando(false);
    }
  };

  const abrirModal = (usuario = null) => {
    if (usuario) {
      setForm({
        id: usuario.id,
        nombre: usuario.nombre || '',
        cedula: usuario.cedula || '',
        email: usuario.email || '',
        rol: usuario.rol || 'operador',
        uid_tarjeta: usuario.uid_tarjeta || '',
      });
    } else {
      setForm(estadoInicialForm);
    }
    setModalAbierto(true);
  };

  const guardarUsuario = async (e) => {
    e.preventDefault();
    const metodo = form.id ? 'PUT' : 'POST';
    const url = form.id ? `/api/usuarios/${form.id}` : '/api/usuarios';
    const payload = {
      ...form,
      uid_tarjeta: form.uid_tarjeta.replace(/[^a-fA-F0-9]/gi, '').toUpperCase(),
    };

    try {
      const res = await apiFetch(url, {
        method: metodo,
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        obtenerUsuarios();
        setModalAbierto(false);
      } else {
        const err = await res.json();
        alert(err.error || 'Error al procesar la solicitud');
      }
    } catch (error) {
      console.error('Error en la petición:', error);
    }
  };

  const cambiarEstado = async (id, estadoActual) => {
    const nuevoEstado = estadoActual === 1 ? 0 : 1;
    try {
      const res = await apiFetch(`/api/usuarios/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ estado_habilitado: nuevoEstado }),
      });
      if (res.ok) obtenerUsuarios();
    } catch (error) {
      console.error('Error al cambiar estado:', error);
    }
  };

  const eliminarUsuario = async (id, nombre) => {
    if (window.confirm(`¿Estás seguro de que deseas eliminar a ${nombre}?`)) {
      try {
        const res = await apiFetch(`/api/usuarios/${id}`, {
          method: 'DELETE',
        });
        if (res.ok) {
          obtenerUsuarios();
        } else {
          const err = await res.json();
          alert(err.error || 'Error al eliminar el usuario');
        }
      } catch (error) {
        console.error('Error al eliminar usuario:', error);
      }
    }
  };

  // Quick statistics
  const totalPersonal = usuarios.length;
  const totalHabilitados = usuarios.filter(u => u.estado_habilitado === 1).length;
  const totalAdmins = usuarios.filter(u => u.rol === 'admin').length;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Page Header */}
      <div className="page-header flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-[#2d6a4f]/10 text-[#2d6a4f] rounded-2xl border border-[#2d6a4f]/10">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-2xl font-extrabold text-stone-800 tracking-tight">Gestión de Personal</h2>
            <p className="text-sm text-stone-500">Control de accesos RFID y perfiles autorizados</p>
          </div>
        </div>
        <button
          onClick={() => abrirModal()}
          className="btn-primary"
        >
          <UserPlus className="w-4 h-4" />
          <span>Registrar Encargado</span>
        </button>
      </div>

      {/* Mini KPIs Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="kpi-card accent-green animate-slideUp stagger-1">
          <span className="text-[10px] font-black uppercase text-stone-400 tracking-wider">Total Encargados</span>
          <p className="text-3xl font-extrabold text-stone-800 mt-1.5">{totalPersonal}</p>
        </div>
        <div className="kpi-card accent-amber animate-slideUp stagger-2">
          <span className="text-[10px] font-black uppercase text-stone-400 tracking-wider">Accesos Activos</span>
          <div className="flex items-center gap-2 mt-1.5">
            <span className="w-2 h-2 bg-[#2d6a4f] rounded-full animate-pulse" />
            <p className="text-3xl font-extrabold text-stone-800">{totalHabilitados}</p>
          </div>
        </div>
        <div className="kpi-card accent-orange animate-slideUp stagger-3">
          <span className="text-[10px] font-black uppercase text-stone-400 tracking-wider">Administradores</span>
          <p className="text-3xl font-extrabold text-stone-800 mt-1.5">{totalAdmins}</p>
        </div>
      </div>

      {errorLista && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-800 text-sm flex items-center justify-between">
          <span>{errorLista}</span>
          <button type="button" onClick={obtenerUsuarios} className="underline font-bold text-red-950 cursor-pointer">
            Reintentar
          </button>
        </div>
      )}

      {/* Data Table Container */}
      <div className="card-museo overflow-hidden">
        <div className="overflow-x-auto">
          <table className="museo-table">
            <thead>
              <tr>
                <th>Encargado / Identificación</th>
                <th>Contacto / Rol</th>
                <th>UID Hardware</th>
                <th className="text-center">Estado Acceso</th>
                <th className="text-center">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {usuarios.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-black ${avatarColor(u.nombre)}`}>
                        {(u.nombre || '?').charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-bold text-stone-800 text-sm">{u.nombre}</div>
                        <div className="text-xs text-stone-400 font-mono mt-0.5">CC: {u.cedula || '—'}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="text-stone-500 text-xs">{u.email || '—'}</div>
                    <span className={`badge mt-1 ${
                      u.rol === 'admin' ? 'badge-purple' : 'badge-info'
                    }`}>
                      {u.rol}
                    </span>
                  </td>
                  <td>
                    <span className="bg-[#faf8f5] text-stone-600 px-3 py-1 rounded-lg font-mono text-xs border border-[#e8e2d9]">
                      {u.uid_tarjeta}
                    </span>
                  </td>
                  <td className="text-center">
                    <span className={`badge ${u.estado_habilitado ? 'badge-success' : 'badge-danger'}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${u.estado_habilitado ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
                      {u.estado_habilitado ? 'Habilitado' : 'Inhabilitado'}
                    </span>
                  </td>
                  <td>
                    <div className="flex justify-center gap-1.5">
                      <button
                        onClick={() => abrirModal(u)}
                        title="Editar datos"
                        className="p-2 text-stone-400 hover:text-[#2d6a4f] hover:bg-[#2d6a4f]/5 rounded-lg transition-all cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => cambiarEstado(u.id, u.estado_habilitado)}
                        title={u.estado_habilitado ? 'Desactivar acceso' : 'Activar acceso'}
                        className={`p-2 rounded-lg transition-all cursor-pointer ${
                          u.estado_habilitado
                            ? 'text-red-400 hover:text-red-600 hover:bg-red-50'
                            : 'text-emerald-500 hover:text-emerald-700 hover:bg-emerald-50'
                        }`}
                      >
                        {u.estado_habilitado ? <PowerOff className="w-4 h-4" /> : <Power className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => eliminarUsuario(u.id, u.nombre)}
                        title="Eliminar encargado"
                        className="p-2 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {cargando && <div className="p-12 text-center text-stone-400 font-medium">Sincronizando base de datos...</div>}
        {!cargando && usuarios.length === 0 && !errorLista && (
          <div className="p-12 text-center text-stone-400 font-medium">No hay encargados registrados en el sistema.</div>
        )}
      </div>

      {/* Form Modal */}
      {modalAbierto && (
        <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-[#e8e2d9] animate-fadeIn">
            <div className="bg-gradient-to-r from-[#1b4332] to-[#2d6a4f] p-5 flex justify-between items-center text-white">
              <h3 className="text-base font-extrabold tracking-tight">
                {form.id ? 'Editar Encargado' : 'Registrar Encargado'}
              </h3>
              <button onClick={() => setModalAbierto(false)} className="hover:rotate-90 transition-transform cursor-pointer p-1 rounded-lg hover:bg-white/10">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={guardarUsuario} className="p-6 space-y-4">
              <div>
                <label className="block text-[10px] font-black text-stone-500 uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#2d6a4f]" />
                  Nombre Completo
                </label>
                <input
                  type="text"
                  required
                  className="input-museo"
                  value={form.nombre}
                  onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-black text-stone-500 uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-[#2d6a4f]" />
                    Cédula
                  </label>
                  <input
                    type="text"
                    required
                    className="input-museo"
                    value={form.cedula}
                    onChange={(e) => setForm({ ...form, cedula: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-stone-500 uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#2d6a4f]" />
                    Rol
                  </label>
                  <select
                    className="input-museo"
                    value={form.rol}
                    onChange={(e) => setForm({ ...form, rol: e.target.value })}
                  >
                    <option value="operador">Operador</option>
                    <option value="admin">Administrador</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-stone-500 uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#2d6a4f]" />
                  Correo Electrónico
                </label>
                <input
                  type="email"
                  className="input-museo"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-stone-500 uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-[#2d6a4f]" />
                  UID Tarjeta / Llavero
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: F21D2502"
                  className="input-museo font-mono text-[#2d6a4f] uppercase"
                  value={form.uid_tarjeta}
                  onChange={(e) => setForm({ ...form, uid_tarjeta: e.target.value })}
                />
              </div>

              <button
                type="submit"
                className="btn-primary w-full justify-center py-3.5 mt-2"
              >
                {form.id ? 'Guardar Cambios' : 'Confirmar Registro'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Usuarios;
