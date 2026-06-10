/**
 * Business Intelligence Analytics & Dashboard Page
 *
 * Renders Recharts graphs (BarChart for pieces comparison, LineChart for visits trend over time)
 * and allows filtering interaction data within a user-selected date range.
 */

import { useState, useEffect, useCallback } from 'react';
import { BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { Calendar, BarChart3, TrendingUp, FileText, Filter, Eye, Trash2, Database } from 'lucide-react';
import { apiFetch, nombrePieza } from '../api';
import DevClearModal from '../components/DevClearModal';

function rangoPorDefecto() {
  const fin = new Date();
  const inicio = new Date();
  inicio.setDate(inicio.getDate() - 30);
  const fmt = (d) => d.toISOString().slice(0, 10);
  return { inicio: fmt(inicio), fin: fmt(fin) };
}

export default function Estadisticas() {
  const defecto = rangoPorDefecto();
  const [fechas, setFechas] = useState({ inicio: defecto.inicio, fin: defecto.fin });
  const [datosBarras, setDatosBarras] = useState([]);
  const [datosLineas, setDatosLineas] = useState([]);
  const [historial, setHistorial] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [showClearModal, setShowClearModal] = useState(false);

  const procesarYConsultarMétricas = useCallback(async () => {
    setCargando(true);
    try {
      const resHistorial = await apiFetch('/api/metricas/historial-fechas', {
        method: 'POST',
        body: JSON.stringify({ fechaInicio: fechas.inicio, fechaFin: fechas.fin }),
      });
      if (resHistorial.ok) setHistorial(await resHistorial.json());

      const resBarras = await apiFetch('/api/metricas/comparativa-piedras', {
        method: 'POST',
        body: JSON.stringify({ fechaInicio: fechas.inicio, fechaFin: fechas.fin }),
      });
      if (resBarras.ok) {
        const rawBarras = await resBarras.json();
        setDatosBarras(
          rawBarras.map((item) => ({
            name: nombrePieza(item.pieza_id),
            cantidad: item.total_interacciones,
          }))
        );
      }

      const params = new URLSearchParams({ fechaInicio: fechas.inicio, fechaFin: fechas.fin });
      const resLineas = await apiFetch(`/api/metricas/tendencia-visitas?${params}`);
      if (resLineas.ok) {
        const rawLineas = await resLineas.json();
        setDatosLineas(rawLineas.map((item) => ({ dia: item.fecha, visitas: item.visitas })));
      }
    } catch (error) {
      console.error('Error consultando datos de métricas:', error);
    } finally {
      setCargando(false);
    }
  }, [fechas.inicio, fechas.fin]);

  useEffect(() => {
    let ignore = false;
    const cargar = async () => {
      if (!ignore) {
        await procesarYConsultarMétricas();
      }
    };
    cargar();
    return () => {
      ignore = false;
    };
  }, [procesarYConsultarMétricas]);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Filter and Header Card */}
      <div className="page-header flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-museo-green/10 text-museo-green rounded-2xl border border-museo-green/20">
            <BarChart3 className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-museo-forest tracking-tight">Módulos de Analítica</h1>
            <p className="text-sm text-museo-sage">Métricas analíticas detalladas y logs históricos</p>
          </div>
        </div>

        {/* Date Filter Form */}
        <div className="flex flex-wrap items-center gap-3 bg-[#faf8f5] p-3 rounded-xl border border-[#e8e2d9] w-full xl:w-auto">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#2d6a4f]" />
            <input
              type="date"
              value={fechas.inicio}
              onChange={(e) => setFechas({ ...fechas, inicio: e.target.value })}
              className="text-xs font-bold bg-transparent outline-none text-stone-700"
            />
            <span className="text-stone-300">/</span>
            <input
              type="date"
              value={fechas.fin}
              onChange={(e) => setFechas({ ...fechas, fin: e.target.value })}
              className="text-xs font-bold bg-transparent outline-none text-stone-700"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={procesarYConsultarMétricas}
              className="btn-primary py-2 px-5 text-xs"
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Filtrar</span>
            </button>
            <button
              onClick={() => setShowClearModal(true)}
              title="[DEV] Herramientas de prueba y simulación de datos"
              className="flex items-center gap-2 bg-[#2d6a4f]/10 hover:bg-[#2d6a4f]/25 text-[#2d6a4f] border border-[#2d6a4f]/30 px-3 py-2 rounded-lg font-bold transition-all cursor-pointer text-xs"
            >
              <Database className="w-3.5 h-3.5" />
              <span>Herramientas [DEV]</span>
            </button>
          </div>
        </div>
      </div>

      <DevClearModal
        isOpen={showClearModal}
        onClose={() => setShowClearModal(false)}
        onDone={procesarYConsultarMétricas}
      />

      {/* Analytics Charts Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Piece Interactions BarChart */}
        <div className="card-museo p-6">
          <div className="flex items-center gap-2 mb-6">
            <BarChart3 className="text-[#2d6a4f] w-5 h-5" />
            <h3 className="text-sm font-black uppercase text-stone-400 tracking-wider">Interacciones por Muestra</h3>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={datosBarras}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e8e2d9" />
                <XAxis dataKey="name" tick={{ fill: '#94908a', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#94908a', fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: '#faf8f5' }} contentStyle={{ borderRadius: '12px', border: '1px solid #e8e2d9', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }} />
                <Bar dataKey="cantidad" radius={[6, 6, 0, 0]} barSize={35}>
                  {datosBarras.map((entry, index) => {
                    const colors = ['#2d6a4f', '#e76f51', '#f4a261'];
                    return <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Daily Visitors Trend */}
        <div className="card-museo p-6">
          <div className="flex items-center gap-2 mb-6">
            <TrendingUp className="text-[#e76f51] w-5 h-5" />
            <h3 className="text-sm font-black uppercase text-stone-400 tracking-wider">Afluencia Diaria (aproximaciones)</h3>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={datosLineas}>
                <defs>
                  <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#e76f51" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#e76f51" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e8e2d9" />
                <XAxis dataKey="dia" tick={{ fill: '#94908a', fontSize: 9 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#94908a', fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #e8e2d9', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }} />
                <Area type="monotone" dataKey="visitas" stroke="#e76f51" fillOpacity={1} fill="url(#areaGrad)" strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Raw Event Logs Table */}
      <div className="card-museo overflow-hidden">
        <div className="p-5 border-b border-[#e8e2d9] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="text-[#2d6a4f] w-5 h-5" />
            <h3 className="text-xs font-black uppercase text-stone-400 tracking-wider">Registro de Interacciones Completo</h3>
          </div>
          {cargando && <span className="text-xs text-stone-400 font-medium">Actualizando tabla...</span>}
        </div>
        <div className="max-h-96 overflow-y-auto">
          <table className="museo-table">
            <thead className="sticky top-0 z-10">
              <tr>
                <th>Sensor</th>
                <th>Muestra</th>
                <th>Evento</th>
                <th>Fecha Hora</th>
              </tr>
            </thead>
            <tbody>
              {historial.length > 0 ? (
                historial.map((h) => (
                  <tr key={h.id}>
                    <td>
                      <span className="font-mono text-[9px] bg-[#faf8f5] px-2 py-0.5 rounded-full border border-[#e8e2d9] text-stone-600">
                        {h.sensor}
                      </span>
                    </td>
                    <td className="font-bold text-stone-800">
                      {h.pieza_id ? (
                        <span className="flex items-center gap-2">
                          <Eye className="w-3.5 h-3.5 text-[#2d6a4f]/40" />
                          {nombrePieza(h.pieza_id)}
                        </span>
                      ) : (
                        <span className="text-stone-400 italic">Presencia general</span>
                      )}
                    </td>
                    <td className="text-xs font-semibold text-stone-500">{h.evento}</td>
                    <td className="text-xs font-mono font-bold text-stone-500">{h.fecha_hora}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="4" className="px-8 py-12 text-center text-stone-400 font-medium">
                    No se encontraron registros de eventos para este rango de fechas.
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
