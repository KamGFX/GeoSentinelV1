/**
 * RFID Access Log Component
 *
 * Renders the real-time history of RFID opening and closing events.
 * Fetches data periodically every 30 seconds to keep logs fresh.
 */

import { useState, useEffect } from 'react';
import { History, ShieldAlert, Clock, RefreshCw, Lock, Unlock, Trash2, Database } from 'lucide-react';
import { apiFetch } from '../api';
import DevClearModal from '../components/DevClearModal';

/**
 * Access log page component
 * @returns {React.ReactElement} Historial page view
 */
function Historial() {
  const [eventos, setEventos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [showClearModal, setShowClearModal] = useState(false);

  const obtenerHistorial = async () => {
    setCargando(true);
    try {
      const res = await apiFetch('/api/historial');
      if (res.ok) setEventos(await res.json());
    } catch (error) {
      console.error('Error cargando historial:', error);
    } finally {
      setCargando(false);
    }
  };

  const calcularDuracion = (apertura, cierre) => {
    if (!cierre) return 'En curso...';
    const inicio = new Date(apertura.replace(' ', 'T'));
    const fin = new Date(cierre.replace(' ', 'T'));
    const diffMs = fin - inicio;
    const diffMins = Math.floor(diffMs / 60000);
    const diffSegs = Math.floor((diffMs % 60000) / 1000);
    return `${diffMins}m ${diffSegs}s`;
  };

  const formatearFecha = (valor) => {
    if (!valor) return null;
    return new Date(valor.replace(' ', 'T')).toLocaleString('es-CO', { hour12: true });
  };

  useEffect(() => {
    obtenerHistorial();
    const intervalo = setInterval(obtenerHistorial, 30000);
    return () => clearInterval(intervalo);
  }, []);

  // Compute metrics
  const totalEventos = eventos.length;
  const enUsoCount = eventos.filter(e => e.acceso_concedido && !e.fecha_hora_cierre).length;
  const denegadosCount = eventos.filter(e => !e.acceso_concedido).length;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Page Header */}
      <div className="page-header flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-[#2d6a4f]/10 text-[#2d6a4f] rounded-2xl border border-[#2d6a4f]/10">
            <History className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-2xl font-extrabold text-stone-800 tracking-tight">Bitácora de Accesos RFID</h2>
            <p className="text-sm text-stone-500">Historial en tiempo real de apertura y cierre de vitrinas</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={obtenerHistorial}
            className="flex items-center gap-2 bg-white hover:bg-stone-50 text-stone-700 px-5 py-3 rounded-xl border border-[#e8e2d9] font-bold transition-all transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer shadow-sm"
          >
            <RefreshCw className={`w-4 h-4 ${cargando ? 'animate-spin' : ''}`} />
            <span>Actualizar</span>
          </button>
          {/* DEV ONLY: wipe all records */}
          <button
            onClick={() => setShowClearModal(true)}
            title="[DEV] Herramientas de prueba y simulación de datos"
            className="flex items-center gap-2 bg-[#2d6a4f]/10 hover:bg-[#2d6a4f]/25 text-[#2d6a4f] border border-[#2d6a4f]/30 px-4 py-3 rounded-xl font-bold transition-all transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer shadow-sm text-sm"
          >
            <Database className="w-4 h-4" />
            <span>Herramientas [DEV]</span>
          </button>
        </div>
      </div>

      <DevClearModal
        isOpen={showClearModal}
        onClose={() => setShowClearModal(false)}
        onDone={obtenerHistorial}
        tabla="accesos"
      />

      {/* KPIs Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="kpi-card accent-green animate-slideUp stagger-1">
          <span className="text-[10px] font-black uppercase text-stone-400 tracking-wider">Total Eventos Registrados</span>
          <p className="text-3xl font-extrabold text-stone-800 mt-1.5">{totalEventos}</p>
        </div>
        <div className="kpi-card accent-amber animate-slideUp stagger-2">
          <span className="text-[10px] font-black uppercase text-stone-400 tracking-wider">Vitrinas en Uso</span>
          <div className="flex items-center gap-2 mt-1.5">
            {enUsoCount > 0 && <span className="w-2 h-2 bg-[#f4a261] rounded-full animate-pulse" />}
            <p className="text-3xl font-extrabold text-stone-800">{enUsoCount}</p>
          </div>
        </div>
        <div className="kpi-card accent-orange animate-slideUp stagger-3">
          <span className="text-[10px] font-black uppercase text-stone-400 tracking-wider">Intentos Denegados</span>
          <div className="flex items-center gap-2 mt-1.5">
            {denegadosCount > 0 && <span className="w-2 h-2 bg-[#e76f51] rounded-full animate-pulse" />}
            <p className="text-3xl font-extrabold text-stone-800">{denegadosCount}</p>
          </div>
        </div>
      </div>

      {/* Table Container */}
      <div className="card-museo overflow-hidden">
        <div className="overflow-x-auto">
          <table className="museo-table">
            <thead>
              <tr>
                <th>Estado</th>
                <th>Usuario Encargado</th>
                <th>Fecha Apertura</th>
                <th>Fecha Cierre</th>
                <th>Duración</th>
              </tr>
            </thead>
            <tbody>
              {eventos.length > 0 ? (
                eventos.map((e) => (
                  <tr key={e.id}>
                    <td>
                      {!e.acceso_concedido ? (
                        <span className="badge badge-danger">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Denegado</span>
                        </span>
                      ) : !e.fecha_hora_cierre ? (
                        <span className="badge badge-warning">
                          <Unlock className="w-3.5 h-3.5 animate-pulse" />
                          <span>En uso</span>
                        </span>
                      ) : (
                        <span className="badge badge-success">
                          <Lock className="w-3.5 h-3.5" />
                          <span>Finalizado</span>
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="font-bold text-stone-800">
                        {e.nombre_usuario || <span className="text-stone-400 italic">Desconocido</span>}
                      </div>
                      <div className="text-xs font-mono text-stone-400 mt-0.5">{e.uid_tarjeta}</div>
                    </td>
                    <td className="text-xs font-semibold">
                      <div className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-stone-300" />
                        <span>{formatearFecha(e.fecha)}</span>
                      </div>
                    </td>
                    <td className="text-xs font-semibold">
                      {e.fecha_hora_cierre ? (
                        <div className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-stone-300" />
                          <span>{formatearFecha(e.fecha_hora_cierre)}</span>
                        </div>
                      ) : (
                        <span className="text-stone-300 italic">Abierta</span>
                      )}
                    </td>
                    <td>
                      {e.acceso_concedido ? (
                        <span className={`inline-block text-xs px-2.5 py-1 rounded-lg font-bold ${
                          !e.fecha_hora_cierre
                            ? 'bg-[#f4a261]/10 text-[#e76f51] border border-[#f4a261]/20'
                            : 'bg-[#faf8f5] text-stone-500 border border-[#e8e2d9]'
                        }`}>
                          {calcularDuracion(e.fecha, e.fecha_hora_cierre)}
                        </span>
                      ) : (
                        <span className="text-stone-300">—</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="px-8 py-12 text-center text-stone-400 font-medium">
                    {cargando ? 'Consultando bitácora...' : 'No se encontraron registros de acceso en la base de datos.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default Historial;
