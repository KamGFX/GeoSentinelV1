import { useState, useEffect } from 'react';
import { CalendarRange, Plus, Pencil, Trash2, X, Users, CheckCircle } from 'lucide-react';
import { apiFetch } from '../api';

function EventosAdmin() {
  const [eventos, setEventos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [modalAbierto, setModalAbierto] = useState(false);
  
  // Asistentes modal
  const [modalAsistentes, setModalAsistentes] = useState(false);
  const [asistentes, setAsistentes] = useState([]);
  const [eventoSeleccionado, setEventoSeleccionado] = useState(null);

  const estadoInicial = { id: null, titulo: '', descripcion: '', fecha: '', hora_inicio: '', hora_fin: '', lugar: '', cupos_maximos: 0 };
  const [form, setForm] = useState(estadoInicial);

  useEffect(() => {
    obtenerEventos();
  }, []);

  const obtenerEventos = async () => {
    setCargando(true);
    try {
      const res = await apiFetch('/api/eventos');
      if (res.ok) setEventos(await res.json());
    } catch (error) {
      console.error(error);
    } finally {
      setCargando(false);
    }
  };

  const guardarEvento = async (e) => {
    e.preventDefault();
    const url = form.id ? `/api/eventos/${form.id}` : '/api/eventos';
    const metodo = form.id ? 'PUT' : 'POST';
    try {
      const res = await apiFetch(url, {
        method: metodo,
        body: JSON.stringify(form)
      });
      if (res.ok) {
        setModalAbierto(false);
        obtenerEventos();
      }
    } catch (error) {
      console.error(error);
    }
  };

  const eliminarEvento = async (id) => {
    if (window.confirm('¿Seguro de eliminar este evento?')) {
      await apiFetch(`/api/eventos/${id}`, { method: 'DELETE' });
      obtenerEventos();
    }
  };

  const verAsistentes = async (evento) => {
    setEventoSeleccionado(evento);
    setModalAsistentes(true);
    setAsistentes([]);
    try {
      const res = await apiFetch(`/api/eventos/${evento.id}/asistentes`);
      if (res.ok) setAsistentes(await res.json());
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="page-header flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-purple-500/10 text-purple-600 rounded-2xl border border-purple-500/10">
            <CalendarRange className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-2xl font-extrabold text-stone-800 tracking-tight">Administrar Eventos</h2>
            <p className="text-sm text-stone-500">Gestión de conferencias y monitoreo de asistencias</p>
          </div>
        </div>
        <button onClick={() => { setForm(estadoInicial); setModalAbierto(true); }} className="btn-primary">
          <Plus className="w-4 h-4" />
          Nuevo Evento
        </button>
      </div>

      <div className="card-museo overflow-hidden">
        <div className="overflow-x-auto">
          <table className="museo-table">
            <thead>
              <tr>
                <th>Evento</th>
                <th>Fecha / Hora</th>
                <th>Lugar</th>
                <th className="text-center">Cupos</th>
                <th className="text-center">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {eventos.map((e) => (
                <tr key={e.id}>
                  <td>
                    <div className="font-bold text-stone-800 text-sm">{e.titulo}</div>
                    <div className="text-xs text-stone-500 truncate max-w-xs">{e.descripcion}</div>
                  </td>
                  <td>
                    <div className="text-sm">{new Date(e.fecha).toLocaleDateString()}</div>
                    <div className="text-xs font-mono text-stone-500">{e.hora_inicio} - {e.hora_fin}</div>
                  </td>
                  <td><span className="badge badge-info">{e.lugar}</span></td>
                  <td className="text-center font-bold text-stone-600">{e.cupos_maximos}</td>
                  <td>
                    <div className="flex justify-center gap-2">
                      <button onClick={() => verAsistentes(e)} className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg transition-colors" title="Ver Asistentes">
                        <Users className="w-4 h-4" />
                      </button>
                      <button onClick={() => { setForm(e); setModalAbierto(true); }} className="p-2 text-[#2d6a4f] hover:bg-emerald-50 rounded-lg transition-colors">
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button onClick={() => eliminarEvento(e.id)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {eventos.length === 0 && !cargando && <div className="p-10 text-center text-stone-400">No hay eventos registrados.</div>}
        </div>
      </div>

      {/* Modal CRUD Evento */}
      {modalAbierto && (
        <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-[#e8e2d9] animate-fadeIn">
            <div className="bg-gradient-to-r from-purple-700 to-purple-500 p-5 flex justify-between items-center text-white">
              <h3 className="font-extrabold">{form.id ? 'Editar Evento' : 'Nuevo Evento'}</h3>
              <button onClick={() => setModalAbierto(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={guardarEvento} className="p-6 space-y-4">
              <div>
                <label className="text-[10px] font-black text-stone-500 uppercase">Título</label>
                <input required className="input-museo mt-1" value={form.titulo} onChange={e => setForm({...form, titulo: e.target.value})} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-black text-stone-500 uppercase">Fecha</label>
                  <input type="date" required className="input-museo mt-1" value={form.fecha.split('T')[0]} onChange={e => setForm({...form, fecha: e.target.value})} />
                </div>
                <div>
                  <label className="text-[10px] font-black text-stone-500 uppercase">Lugar</label>
                  <input required className="input-museo mt-1" value={form.lugar} onChange={e => setForm({...form, lugar: e.target.value})} />
                </div>
                <div>
                  <label className="text-[10px] font-black text-stone-500 uppercase">Hora Inicio</label>
                  <input type="time" required className="input-museo mt-1" value={form.hora_inicio} onChange={e => setForm({...form, hora_inicio: e.target.value})} />
                </div>
                <div>
                  <label className="text-[10px] font-black text-stone-500 uppercase">Hora Fin</label>
                  <input type="time" required className="input-museo mt-1" value={form.hora_fin} onChange={e => setForm({...form, hora_fin: e.target.value})} />
                </div>
              </div>
              <div>
                <label className="text-[10px] font-black text-stone-500 uppercase">Cupos Máximos</label>
                <input type="number" required min="1" className="input-museo mt-1" value={form.cupos_maximos} onChange={e => setForm({...form, cupos_maximos: e.target.value})} />
              </div>
              <div>
                <label className="text-[10px] font-black text-stone-500 uppercase">Descripción</label>
                <textarea className="input-museo mt-1" value={form.descripcion} onChange={e => setForm({...form, descripcion: e.target.value})}></textarea>
              </div>
              <button type="submit" className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 rounded-xl transition-colors">Guardar Evento</button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Asistentes */}
      {modalAsistentes && (
        <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden border border-[#e8e2d9] animate-fadeIn flex flex-col max-h-[80vh]">
            <div className="bg-gradient-to-r from-blue-700 to-blue-500 p-5 flex justify-between items-center text-white shrink-0">
              <h3 className="font-extrabold truncate">Asistentes: {eventoSeleccionado?.titulo}</h3>
              <button onClick={() => setModalAsistentes(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="p-6 overflow-y-auto">
              {asistentes.length === 0 ? (
                <p className="text-center text-stone-500">Aún no hay inscritos a este evento.</p>
              ) : (
                <ul className="space-y-3">
                  {asistentes.map(a => (
                    <li key={a.id} className="flex items-center justify-between p-3 border border-stone-100 rounded-xl bg-stone-50">
                      <div>
                        <div className="font-bold text-sm text-stone-800">{a.nombre}</div>
                        <div className="text-xs text-stone-500">{a.email || 'Sin correo'}</div>
                      </div>
                      <div>
                        {a.asistio ? (
                          <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 bg-emerald-100 px-3 py-1 rounded-full">
                            <CheckCircle className="w-3.5 h-3.5" /> Presente
                          </span>
                        ) : (
                          <span className="flex items-center gap-1.5 text-xs font-bold text-stone-500 bg-stone-200 px-3 py-1 rounded-full">
                            Ausente
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default EventosAdmin;
