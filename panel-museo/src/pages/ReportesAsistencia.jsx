/**
 * Security Reports & Print Component
 *
 * Renders security logs showing granted/denied access attempts.
 * Integrates with react-to-print for downloading PDF reports, and provides date filtering.
 */

import { useState, useEffect, useRef } from 'react';
import { useReactToPrint } from 'react-to-print';
import { ShieldCheck, ShieldAlert, Download, Calendar, X, FileText, AlertTriangle, Trash2, Database } from 'lucide-react';
import { apiFetch } from '../api';
import DevClearModal from '../components/DevClearModal';

export default function ReportesSeguridad() {
  const [reportes, setReportes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [fechaInicio, setFechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  const [showClearModal, setShowClearModal] = useState(false);

  const printRef = useRef(null);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: 'Reporte_de_Seguridad_Museo',
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/reportes/seguridad');
      if (!res.ok) throw new Error('Network response was not ok');
      const data = await res.json();
      setReportes(data);
    } catch (err) {
      console.error('Error cargando seguridad:', err);
      setError('No se pudo cargar el reporte de seguridad.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Filter by date range
  const reportesFiltrados = reportes.filter((r) => {
    const fecha = new Date(r.fecha_hora);
    const desde = fechaInicio ? new Date(fechaInicio) : null;
    const hasta = fechaFin ? new Date(fechaFin + 'T23:59:59') : null;
    if (desde && fecha < desde) return false;
    if (hasta && fecha > hasta) return false;
    return true;
  });

  const limpiarFiltros = () => {
    setFechaInicio('');
    setFechaFin('');
  };

  const hayFiltros = fechaInicio || fechaFin;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px] animate-fadeIn text-museo-sage font-medium">
        <span className="animate-spin mr-2">⚙️</span>
        <span>Cargando reportes de seguridad...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 text-center text-red-700 bg-red-50 border border-red-200 rounded-3xl max-w-md mx-auto animate-fadeIn font-semibold">
        {error}
      </div>
    );
  }

  // Statistics
  const concedidos = reportesFiltrados.filter(r => r.acceso_concedido).length;
  const denegados = reportesFiltrados.filter(r => !r.acceso_concedido).length;

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Page Header */}
      <div className="page-header flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-museo-amber/10 text-museo-orange rounded-2xl border border-museo-amber/20">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-2xl font-black text-museo-forest tracking-tight">Reportes de Seguridad</h2>
            <p className="text-sm text-museo-sage">Historial completo y exportable de accesos y alertas RFID</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrint}
            className="btn-accent"
          >
            <Download className="w-4 h-4" />
            <span>Imprimir Reporte</span>
          </button>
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
        onDone={fetchData}
        tabla="accesos"
      />

      {/* Date Filter & KPIs Bento Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* KPI Panel */}
        <div className="xl:col-span-1 card-museo p-6 flex items-center justify-between gap-4">
          <div>
            <span className="text-[10px] font-black uppercase text-museo-sage/75 tracking-wider">Filtrados</span>
            <p className="text-3xl font-black text-museo-forest mt-1">{reportesFiltrados.length}</p>
          </div>
          <div className="flex items-center gap-4 border-l border-museo-warm-border pl-4">
            <div>
              <span className="text-[9px] font-bold text-museo-green uppercase tracking-wider block">Concedidos</span>
              <p className="text-lg font-black text-museo-green">{concedidos}</p>
            </div>
            <div>
              <span className="text-[9px] font-bold text-museo-orange uppercase tracking-wider block">Denegados</span>
              <p className="text-lg font-black text-museo-orange">{denegados}</p>
            </div>
          </div>
        </div>

        {/* Date Selector */}
        <div className="xl:col-span-2 card-museo p-6 flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 text-museo-sage">
            <Calendar className="w-4 h-4 text-museo-orange" />
            <span className="text-xs font-bold uppercase tracking-wider">Filtro de Fecha</span>
          </div>

          <div className="flex items-center gap-4 flex-1">
            <div className="flex items-center gap-2 flex-1">
              <label className="text-xs text-museo-sage font-bold">Desde</label>
              <input
                type="date"
                value={fechaInicio}
                onChange={(e) => setFechaInicio(e.target.value)}
                className="input-museo py-1.5"
              />
            </div>
            <div className="flex items-center gap-2 flex-1">
              <label className="text-xs text-museo-sage font-bold">Hasta</label>
              <input
                type="date"
                value={fechaFin}
                onChange={(e) => setFechaFin(e.target.value)}
                className="input-museo py-1.5"
              />
            </div>
          </div>

          {hayFiltros && (
            <button
              onClick={limpiarFiltros}
              className="flex items-center gap-1 text-xs text-museo-sage hover:text-museo-orange font-bold transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Limpiar</span>
            </button>
          )}
        </div>
      </div>

      {/* Printable Report Panel */}
      <div className="card-museo overflow-hidden">
        <div className="p-6 border-b border-museo-warm-border flex items-center gap-2">
          <FileText className="w-4 h-4 text-museo-orange" />
          <h3 className="text-xs font-black uppercase text-museo-sage tracking-wider">
            Bitácora de Eventos de Seguridad
          </h3>
        </div>

        <div ref={printRef} className="overflow-x-auto print-section print-card">
          {reportesFiltrados.length === 0 ? (
            <div className="p-12 text-center text-museo-sage font-medium">
              <AlertTriangle className="w-8 h-8 mx-auto text-museo-amber mb-2" />
              <p>No se encontraron registros de seguridad para este período.</p>
              {hayFiltros && (
                <button
                  onClick={limpiarFiltros}
                  className="mt-3 text-xs text-museo-orange underline font-bold hover:text-museo-orange/80 cursor-pointer"
                >
                  Limpiar Filtros
                </button>
              )}
            </div>
          ) : (
            <table className="museo-table">
              <thead>
                <tr>
                  <th className="px-8 py-5">ID Registro</th>
                  <th className="px-8 py-5">Personal</th>
                  <th className="px-8 py-5">Rol</th>
                  <th className="px-8 py-5">Estado Acceso</th>
                  <th className="px-8 py-5">Fecha Hora</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-museo-warm-border/50 text-stone-700 text-sm">
                {reportesFiltrados.map((r) => (
                  <tr key={r.id} className="hover:bg-museo-cream/40 transition-colors">
                    <td className="px-8 py-5 text-xs font-bold text-museo-sage">#SEC-{r.id}</td>
                    <td className="px-8 py-5 font-bold text-museo-forest">{r.nombre || 'Personal Desconocido'}</td>
                    <td className="px-8 py-5 text-xs font-semibold text-museo-sage capitalize">{r.rol || '—'}</td>
                    <td className="px-8 py-5">
                      {r.acceso_concedido ? (
                        <span className="badge badge-success">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Concedido</span>
                        </span>
                      ) : (
                        <span className="badge badge-danger">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Denegado</span>
                        </span>
                      )}
                    </td>
                    <td className="px-8 py-5 text-xs font-mono font-bold text-museo-sage">{r.fecha_hora}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
