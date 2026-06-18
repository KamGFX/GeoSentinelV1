import { useState, useEffect } from 'react';
import { Calendar, Clock, MapPin, Users, Ticket, CheckCircle2, XCircle } from 'lucide-react';
import { apiFetch } from '../api';

function EventosCatalogo() {
  const [eventos, setEventos] = useState([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    cargarDatos();
  }, []);

  const cargarDatos = async () => {
    setCargando(true);
    try {
      const resEventos = await apiFetch('/api/eventos');
      if (resEventos.ok) setEventos(await resEventos.json());
    } catch (error) {
      console.error('Error cargando datos', error);
    } finally {
      setCargando(false);
    }
  };

  const inscribirse = async (eventoId) => {
    try {
      const res = await apiFetch('/api/inscripciones', {
        method: 'POST',
        body: JSON.stringify({ evento_id: eventoId })
      });
      if (res.ok) {
        alert('¡Inscripción exitosa!');
      } else {
        const data = await res.json();
        alert(data.error || 'No se pudo completar la inscripción');
      }
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="page-header flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-[#e76f51]/10 text-[#e76f51] rounded-2xl border border-[#e76f51]/10">
            <Calendar className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-2xl font-extrabold text-stone-800 tracking-tight">Catálogo de Eventos</h2>
            <p className="text-sm text-stone-500">Descubre y asiste a conferencias y exhibiciones</p>
          </div>
        </div>
      </div>

      {cargando ? (
        <div className="text-center p-10 text-stone-400">Cargando eventos disponibles...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {eventos.map(evento => (
            <div key={evento.id} className="card-museo overflow-hidden hover:-translate-y-1 transition-transform duration-300 flex flex-col">
              <div className="bg-[#2d6a4f] p-4 text-white relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl -mr-10 -mt-10" />
                <h3 className="font-extrabold text-lg relative z-10">{evento.titulo}</h3>
                <p className="text-emerald-100/80 text-xs mt-1 relative z-10 truncate">{evento.descripcion}</p>
              </div>
              <div className="p-5 space-y-3 flex-1 flex flex-col">
                <div className="flex items-center gap-2 text-sm text-stone-600">
                  <Calendar className="w-4 h-4 text-stone-400" />
                  <span className="font-medium">{new Date(evento.fecha).toLocaleDateString()}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-stone-600">
                  <Clock className="w-4 h-4 text-stone-400" />
                  <span className="font-medium">{evento.hora_inicio} - {evento.hora_fin}</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-stone-600">
                  <MapPin className="w-4 h-4 text-stone-400" />
                  <span className="font-medium">{evento.lugar}</span>
                </div>
                <div className="mt-auto pt-3 border-t border-stone-100">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-600 bg-amber-50 px-2.5 py-1 rounded-lg">
                      <Users className="w-3.5 h-3.5" />
                      Cupos: {evento.cupos_maximos}
                    </div>
                    <button 
                      onClick={() => inscribirse(evento.id)}
                      className="flex items-center gap-1.5 bg-[#f4a261] hover:bg-[#e76f51] text-white px-4 py-1.5 rounded-lg font-bold text-xs transition-colors shadow-md"
                    >
                      <Ticket className="w-3.5 h-3.5" />
                      Inscribirme
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
          {eventos.length === 0 && (
            <div className="col-span-full p-12 text-center text-stone-400 bg-white rounded-2xl border border-dashed border-stone-300">
              No hay eventos programados por el momento.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default EventosCatalogo;
