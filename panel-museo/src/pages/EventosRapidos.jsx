/**
 * Fast Event Viewer Component
 *
 * Renders a list of the 10 most recent visitor interactions in real-time.
 * Refreshes data automatically every 3 seconds for active monitoring.
 */

import { useState, useEffect } from 'react';
import { Clock, RefreshCw, Radio, Zap, Eye, Trash2, Database } from 'lucide-react';
import { apiFetch, nombrePieza } from '../api';
import DevClearModal from '../components/DevClearModal';

function sensorClass(sensor) {
  if (sensor === 'PIR') return 'bg-[#2d6a4f]/10 text-[#2d6a4f] border-[#2d6a4f]/20';
  if (sensor === 'ULTRASONIDO') return 'bg-[#f4a261]/10 text-[#e76f51] border-[#f4a261]/20';
  return 'bg-[#faf8f5] text-stone-600 border-[#e8e2d9]';
}

export default function EventosRapidos() {
  const [eventos, setEventos] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [showClearModal, setShowClearModal] = useState(false);

  const obtenerDatos = async () => {
    setCargando(true);
    try {
      const res = await apiFetch('/api/metricas/ultimos-eventos');
      if (res.ok) setEventos(await res.json());
    } catch (error) {
      console.error('Error cargando eventos:', error);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    obtenerDatos();
    const intervalo = setInterval(obtenerDatos, 3000);
    return () => clearInterval(intervalo);
  }, []);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Page Header */}
      <div className="page-header flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-[#e76f51]/10 text-[#e76f51] rounded-2xl border border-[#e76f51]/10 relative">
            <Radio className="w-7 h-7" />
            <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-[#e76f51] rounded-full animate-ping" />
          </div>
          <div>
            <h2 className="text-2xl font-extrabold text-stone-800 tracking-tight">Telemetría en Tiempo Real</h2>
            <p className="text-sm text-stone-500 font-medium">Monitoreo activo de sensores y presencia en sala</p>
          </div>
        </div>
        
        {/* Refresh Indicator Status */}
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-black text-stone-400 uppercase tracking-widest flex items-center gap-1.5 bg-[#faf8f5] border border-[#e8e2d9] px-3 py-1.5 rounded-lg">
            <span className="w-1.5 h-1.5 bg-[#2d6a4f] rounded-full animate-ping" />
            <span>Frecuencia: 3s</span>
          </span>
          <button 
            onClick={obtenerDatos} 
            className="p-2.5 hover:bg-stone-100 rounded-lg transition-all border border-[#e8e2d9] bg-white cursor-pointer shadow-sm"
          >
            <RefreshCw className={`w-4 h-4 text-stone-500 ${cargando ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setShowClearModal(true)}
            title="[DEV] Herramientas de prueba y simulación de datos"
            className="flex items-center gap-2 bg-[#2d6a4f]/10 hover:bg-[#2d6a4f]/25 text-[#2d6a4f] border border-[#2d6a4f]/30 px-3 py-2.5 rounded-lg font-bold transition-all cursor-pointer shadow-sm text-xs"
          >
            <Database className="w-3.5 h-3.5" />
            <span>Herramientas [DEV]</span>
          </button>
        </div>
      </div>

      <DevClearModal
        isOpen={showClearModal}
        onClose={() => setShowClearModal(false)}
        onDone={obtenerDatos}
      />

      {/* Main Events Board */}
      <div className="card-museo overflow-hidden">
        <div className="p-5 border-b border-[#e8e2d9] flex items-center gap-2">
          <Zap className="w-4 h-4 text-[#e76f51]" />
          <h3 className="text-xs font-black uppercase text-stone-400 tracking-wider">
            Últimas 10 Detecciones Registradas
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="museo-table">
            <thead>
              <tr>
                <th>ID Registro</th>
                <th>Dispositivo Sensor</th>
                <th>Elemento Geológico</th>
                <th>Acción Registrada</th>
                <th>Timestamp Exacto</th>
              </tr>
            </thead>
            <tbody>
              {eventos.map((e) => (
                <tr key={e.id}>
                  <td className="text-xs font-bold text-stone-400">#{e.id}</td>
                  <td>
                    <span className={`text-[9px] font-black px-2.5 py-1 rounded-full border ${sensorClass(e.sensor)}`}>
                      {e.sensor}
                    </span>
                  </td>
                  <td className="font-bold text-stone-800">
                    {e.pieza_id ? (
                      <span className="flex items-center gap-2">
                        <Eye className="w-3.5 h-3.5 text-[#2d6a4f]/40" />
                        <span>{nombrePieza(e.pieza_id)}</span>
                      </span>
                    ) : (
                      <span className="text-stone-400 italic">Presencia general</span>
                    )}
                  </td>
                  <td className="text-xs font-semibold text-stone-500">
                    {e.evento}
                  </td>
                  <td className="text-xs font-mono font-bold text-stone-500">
                    {e.fecha_hora}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
