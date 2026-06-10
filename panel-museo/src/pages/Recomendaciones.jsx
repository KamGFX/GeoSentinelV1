/**
 * Recomendaciones Page (Sprint 3 - HU-15, HU-16, HU-17)
 *
 * AI-powered museum management recommendations.
 * Allows administrators to select a date range, generate BI indicators,
 * and receive actionable recommendations from Google Gemini.
 * Renders support charts using Recharts and provides high-quality print styling.
 *
 * @module pages/Recomendaciones
 */

import { useState, useEffect } from 'react';
import { apiFetch, nombrePieza } from '../api';
import {
  Sparkles,
  Calendar,
  Loader2,
  CheckCircle2,
  Circle,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  Users,
  Eye,
  Clock,
  Printer,
  FileText,
  BarChart3
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area
} from 'recharts';

// Color palette for graphs (matching museum design system)
const COLORS = ['#2d6a4f', '#e76f51', '#f4a261', '#52796f', '#1b4332', '#1a1a2e'];
const PIE_COLORS = ['#2d6a4f', '#e76f51'];

/**
 * Renders an indicator card with icon, value and label.
 */
// eslint-disable-next-line no-unused-vars
function IndicadorCard({ icon: Icon, value, label, color }) {
  const colorMap = {
    green: 'bg-museo-green/10 text-museo-green border-museo-green/20',
    orange: 'bg-museo-orange/10 text-museo-orange border-museo-orange/20',
    amber: 'bg-museo-amber/10 text-museo-amber border-museo-amber/20',
    sage: 'bg-museo-sage/10 text-museo-sage border-museo-sage/20',
  };

  return (
    <div className={`rounded-2xl border p-5 ${colorMap[color] || colorMap.green}`}>
      <div className="flex items-center gap-3 mb-2">
        <Icon className="w-5 h-5" />
        <span className="text-2xl font-black">{value}</span>
      </div>
      <p className="text-xs font-bold opacity-75">{label}</p>
    </div>
  );
}

export default function Recomendaciones() {
  const [fechaInicio, setFechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resultado, setResultado] = useState(null);
  const [historial, setHistorial] = useState([]);
  const [loadingHistorial, setLoadingHistorial] = useState(true);
  const [expandedId, setExpandedId] = useState(null);

  // Set default dates (last 30 days)
  useEffect(() => {
    const hoy = new Date();
    const hace30 = new Date();
    hace30.setDate(hoy.getDate() - 30);
    setFechaFin(hoy.toISOString().split('T')[0]);
    setFechaInicio(hace30.toISOString().split('T')[0]);
    cargarHistorial();
  }, []);

  /**
   * Fetches the list of previously generated recommendations from the API.
   */
  async function cargarHistorial() {
    setLoadingHistorial(true);
    try {
      const res = await apiFetch('/api/recomendaciones');
      if (res.ok) {
        const data = await res.json();
        setHistorial(data);
      }
    } catch {
      // Silent fail
    } finally {
      setLoadingHistorial(false);
    }
  }

  /**
   * Sends a request to generate new AI recommendations for the selected date range.
   */
  async function generarRecomendacion() {
    if (!fechaInicio || !fechaFin) {
      setError('Seleccione ambas fechas para generar recomendaciones.');
      return;
    }
    if (new Date(fechaInicio) > new Date(fechaFin)) {
      setError('La fecha de inicio no puede ser posterior a la fecha de fin.');
      return;
    }

    setLoading(true);
    setError('');
    setResultado(null);

    try {
      const res = await apiFetch('/api/recomendaciones/generar', {
        method: 'POST',
        body: JSON.stringify({ fechaInicio, fechaFin }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Error ${res.status}`);
      }

      const data = await res.json();
      setResultado(data);
      cargarHistorial();
    } catch (err) {
      setError(err.message || 'Error al generar recomendaciones');
    } finally {
      setLoading(false);
    }
  }

  /**
   * Toggles the `aplicada` status of a recommendation.
   */
  async function toggleAplicada(id) {
    try {
      const res = await apiFetch(`/api/recomendaciones/${id}/aplicar`, {
        method: 'PUT',
      });
      if (res.ok) {
        setHistorial((prev) =>
          prev.map((r) => (r.id === id ? { ...r, aplicada: r.aplicada ? 0 : 1 } : r)),
        );
        if (resultado && resultado.id === id) {
          setResultado(prev => ({ ...prev, aplicada: prev.aplicada ? 0 : 1 }));
        }
      }
    } catch {
      // Silent fail
    }
  }

  /**
   * Formats a date string for display.
   */
  function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleDateString('es-CO', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }

  /**
   * Safely parses indicators from JSON string or object
   */
  function parseIndicadores(indicadores) {
    if (!indicadores) return null;
    if (typeof indicadores === 'object') return indicadores;
    try {
      return JSON.parse(indicadores);
    } catch {
      return null;
    }
  }

  /**
   * Loads a recommendation from history to the active results viewer
   */
  function cargarDesdeHistorial(rec) {
    const parsed = {
      ...rec,
      indicadores: parseIndicadores(rec.indicadores_json)
    };
    setResultado(parsed);
    // Scroll to results view
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /**
   * Triggers the browser print dialog
   */
  function imprimirReporte() {
    window.print();
  }

  /**
   * Custom parser that formats Markdown headers and priorities into premium React components.
   */
  function renderMarkdownContent(text) {
    if (!text) return null;

    const cleanBold = (str) => str.replace(/\*\*/g, '').trim();
    const parts = text.split(/###\s+/);
    const intro = parts[0] ? parts[0].trim() : '';
    const items = parts.slice(1);

    return (
      <div className="space-y-6">
        {intro && (
          <div className="bg-museo-cream border-l-4 border-museo-orange rounded-r-xl p-5 text-sm italic text-museo-sage leading-relaxed">
            {cleanBold(intro)}
          </div>
        )}
        <div className="grid gap-6">
          {items.map((item, idx) => {
            const lines = item.split('\n');
            const titleLine = lines[0].trim();
            const bodyLines = lines.slice(1);

            let priority = 'MEDIA';
            let cleanBodyLines = [];

            for (let line of bodyLines) {
              const trimmed = line.trim();
              if (!trimmed) continue;

              const priorityMatch = trimmed.match(/Prioridad:\s*([A-Za-z]+)/i);
              if (priorityMatch) {
                priority = priorityMatch[1].toUpperCase();
              } else {
                cleanBodyLines.push(trimmed);
              }
            }

            const bodyText = cleanBodyLines.join('\n\n');

            const priorityStyles = {
              ALTA: 'badge-danger',
              MEDIA: 'badge-warning',
              BAJA: 'badge-success',
            };

            return (
              <div key={idx} className="card-museo p-6 hover:shadow-md transition-all duration-300 print-card">
                <div className="flex items-start justify-between gap-4 mb-3">
                  <h3 className="text-base font-bold text-museo-forest">
                    {titleLine}
                  </h3>
                  <span className={`badge ${priorityStyles[priority] || 'badge-warning'}`}>
                    Prioridad {priority}
                  </span>
                </div>
                <div className="text-sm text-stone-600 leading-relaxed whitespace-pre-line">
                  {cleanBold(bodyText)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Pre-process indicators for graph consumption
  const parsedBI = resultado ? parseIndicadores(resultado.indicadores || resultado.indicadores_json) : null;

  const accessData = parsedBI?.accesos ? [
    { name: 'Concedidos', value: parsedBI.accesos.concedidos },
    { name: 'Denegados', value: parsedBI.accesos.denegados }
  ] : [];

  const engagementData = parsedBI?.por_pieza ? parsedBI.por_pieza.map(p => ({
    name: nombrePieza(p.pieza_id) || `Pieza ${p.pieza_id}`,
    'Total Interacciones': p.total_interacciones,
    'Activaciones Video': p.activaciones_video,
  })) : [];

  const hourlyData = parsedBI?.horas_pico ? parsedBI.horas_pico.map(h => ({
    hora: `${h.hora}:00`,
    Total: h.total
  })).sort((a, b) => parseInt(a.hora) - parseInt(b.hora)) : [];

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* CSS print-specific overrides are already integrated in index.css */}

      {/* Page Header */}
      <div className="page-header flex items-center justify-between no-print">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-museo-orange/10 text-museo-orange rounded-2xl border border-museo-orange/20">
            <Sparkles className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-museo-forest tracking-tight">
              Recomendaciones IA
            </h1>
            <p className="text-sm text-museo-sage">
              Análisis inteligente del museo con Google Gemini
            </p>
          </div>
        </div>
      </div>

      {/* Date Picker Form */}
      <div className="card-museo p-8 no-print">
        <h2 className="text-lg font-bold text-museo-forest mb-4 flex items-center gap-2">
          <Calendar className="w-5 h-5 text-museo-orange" />
          Generar Nuevo Análisis
        </h2>
        <p className="text-sm text-museo-sage mb-6">
          Seleccione el rango de fechas para analizar los indicadores del museo y generar
          recomendaciones personalizadas basadas en inteligencia artificial.
        </p>

        <div className="flex flex-wrap items-end gap-4">
          <div className="flex-1 min-w-[180px]">
            <label className="block text-xs font-bold text-museo-sage uppercase tracking-wider mb-2">
              Fecha Inicio
            </label>
            <input
              type="date"
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              className="input-museo"
            />
          </div>
          <div className="flex-1 min-w-[180px]">
            <label className="block text-xs font-bold text-museo-sage uppercase tracking-wider mb-2">
              Fecha Fin
            </label>
            <input
              type="date"
              value={fechaFin}
              onChange={(e) => setFechaFin(e.target.value)}
              className="input-museo"
            />
          </div>
          <button
            onClick={generarRecomendacion}
            disabled={loading}
            className="btn-accent py-3.5 px-8"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Analizando...
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                Generar
              </>
            )}
          </button>
        </div>

        {error && (
          <div className="mt-4 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm animate-fadeIn">
            {error}
          </div>
        )}
      </div>

      {/* Generated Report Viewer */}
      {resultado && (
        <div className="card-museo p-8 print-section animate-fadeIn">
          {/* Header info in print */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-museo-warm-border pb-6 mb-6">
            <div>
              <div className="flex items-center gap-2">
                <FileText className="w-6 h-6 text-museo-orange" />
                <h2 className="text-xl font-black text-museo-forest">
                  Informe de Recomendaciones Analíticas
                </h2>
              </div>
              <p className="text-sm text-museo-sage mt-1">
                Periodo de Análisis: <strong className="text-museo-forest">{formatDate(resultado.fecha_inicio_analisis)}</strong> al <strong className="text-museo-forest">{formatDate(resultado.fecha_fin_analisis)}</strong>
              </p>
            </div>
            <div className="flex items-center gap-2 no-print">
              <button
                onClick={imprimirReporte}
                className="px-5 py-2.5 bg-museo-cream hover:bg-museo-warm-border/50 text-museo-sage font-bold 
                           rounded-xl transition-all flex items-center gap-2 text-sm border border-museo-warm-border cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Imprimir Reporte
              </button>
              <button
                onClick={() => toggleAplicada(resultado.id)}
                className={`px-5 py-2.5 font-bold rounded-xl transition-all flex items-center gap-2 text-sm border cursor-pointer ${
                  resultado.aplicada
                    ? 'bg-museo-green/10 border-museo-green/20 text-museo-green hover:bg-museo-green/20'
                    : 'bg-museo-orange/10 border-museo-orange/20 text-museo-orange hover:bg-museo-orange/20'
                }`}
              >
                {resultado.aplicada ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Marcado Aplicado
                  </>
                ) : (
                  <>
                    <Circle className="w-4 h-4" />
                    Marcar Aplicado
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Indicator Cards Grid */}
          {parsedBI && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <IndicadorCard
                IconComponent={Users}
                value={parsedBI.accesos?.total || 0}
                label="Total Accesos RFID"
                color="green"
              />
              <IndicadorCard
                IconComponent={Eye}
                value={parsedBI.interacciones?.total || 0}
                label="Interacciones Sensores"
                color="orange"
              />
              <IndicadorCard
                IconComponent={TrendingUp}
                value={`${parsedBI.interacciones?.tasa_engagement || 0}%`}
                label="Tasa de Engagement"
                color="sage"
              />
              <IndicadorCard
                IconComponent={Clock}
                value={parsedBI.promedio_visitas_diarias || 0}
                label="Promedio Visitas/Día"
                color="amber"
              />
            </div>
          )}

          {/* Main Layout: Recommendations text + Charts panel */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
            {/* Left Side: Recommendations text parsed beautifully */}
            <div className="xl:col-span-2 space-y-6">
              <h3 className="text-sm font-black uppercase text-museo-sage tracking-wider mb-2 flex items-center gap-2 border-b border-museo-warm-border pb-2">
                <Sparkles className="w-4 h-4 text-museo-orange" />
                Propuestas de Mejora
              </h3>
              {renderMarkdownContent(resultado.texto_recomendacion)}
            </div>

            {/* Right Side: Charts backing the metrics */}
            {parsedBI && (
              <div className="space-y-6 xl:col-span-1 print-charts-grid">
                <h3 className="text-sm font-black uppercase text-museo-sage tracking-wider mb-2 flex items-center gap-2 border-b border-museo-warm-border pb-2 no-print">
                  <BarChart3 className="w-4 h-4 text-museo-orange" />
                  Métricas de Soporte
                </h3>

                {/* RFID Access distribution chart */}
                {accessData.length > 0 && (
                  <div className="bg-museo-cream/50 rounded-2xl p-5 border border-museo-warm-border print-card print-chart-container">
                    <h4 className="text-xs font-bold text-museo-forest mb-4 text-center">
                      Distribución de Accesos RFID
                    </h4>
                    <div className="h-48 flex items-center justify-center">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={accessData}
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={70}
                            paddingAngle={3}
                            dataKey="value"
                            label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                          >
                            {accessData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {/* Engagement / interactions by piece */}
                {engagementData.length > 0 && (
                  <div className="bg-museo-cream/50 rounded-2xl p-5 border border-museo-warm-border print-card print-chart-container">
                    <h4 className="text-xs font-bold text-museo-forest mb-4 text-center">
                      Performance por Pieza Interactiva
                    </h4>
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={engagementData} margin={{ bottom: 20 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e8e2d9" />
                          <XAxis dataKey="name" tick={{ fill: '#52796f', fontSize: 10 }} angle={-15} textAnchor="end" interval={0} />
                          <YAxis tick={{ fill: '#52796f', fontSize: 9 }} />
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: '10px' }} />
                          <Bar dataKey="Total Interacciones" fill="#e76f51" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="Activaciones Video" fill="#2d6a4f" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {/* Hourly peaks */}
                {hourlyData.length > 0 && (
                  <div className="bg-museo-cream/50 rounded-2xl p-5 border border-museo-warm-border print-card print-chart-container">
                    <h4 className="text-xs font-bold text-museo-forest mb-4 text-center">
                      Curva de Activaciones por Hora
                    </h4>
                    <div className="h-48">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={hourlyData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e8e2d9" />
                          <XAxis dataKey="hora" tick={{ fill: '#52796f', fontSize: 9 }} />
                          <YAxis tick={{ fill: '#52796f', fontSize: 9 }} />
                          <Tooltip />
                          <Area type="monotone" dataKey="Total" stroke="#e76f51" fillOpacity={0.1} fill="#e76f51" strokeWidth={2.5} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* History panel */}
      <div className="card-museo p-8 no-print">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-museo-forest flex items-center gap-2">
            <RefreshCw className="w-5 h-5 text-museo-sage" />
            Historial de Recomendaciones
          </h2>
          <button
            onClick={cargarHistorial}
            className="text-xs font-bold text-museo-orange hover:text-museo-orange/80 transition-colors
                       flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Actualizar
          </button>
        </div>

        {loadingHistorial ? (
          <div className="flex items-center justify-center py-12 text-museo-sage">
            <Loader2 className="w-6 h-6 animate-spin mr-2" />
            Cargando historial...
          </div>
        ) : historial.length === 0 ? (
          <div className="text-center py-12 text-museo-sage">
            <Sparkles className="w-10 h-10 mx-auto mb-3 opacity-30 text-museo-orange" />
            <p className="text-sm font-medium">No hay recomendaciones generadas aún.</p>
            <p className="text-xs mt-1">Seleccione un rango de fechas y genere su primer análisis.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {historial.map((rec) => (
              <div
                key={rec.id}
                className={`rounded-2xl border transition-all duration-300 ${
                  rec.aplicada
                    ? 'border-museo-green/30 bg-museo-green/5'
                    : 'border-museo-warm-border bg-white hover:border-museo-sage/40'
                }`}
              >
                <div className="flex items-center gap-4 p-4">
                  {/* Toggle applied */}
                  <button
                    onClick={() => toggleAplicada(rec.id)}
                    className="flex-shrink-0 transition-transform hover:scale-110 cursor-pointer"
                    title={rec.aplicada ? 'Marcar como pendiente' : 'Marcar como aplicada'}
                  >
                    {rec.aplicada ? (
                      <CheckCircle2 className="w-6 h-6 text-museo-green" />
                    ) : (
                      <Circle className="w-6 h-6 text-museo-sage/40 hover:text-museo-orange" />
                    )}
                  </button>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-museo-sage">
                        #{rec.id}
                      </span>
                      <span className="text-xs text-museo-warm-border">•</span>
                      <span className="text-xs font-bold text-museo-orange">
                        {formatDate(rec.fecha_inicio_analisis)} → {formatDate(rec.fecha_fin_analisis)}
                      </span>
                      <span className="text-xs text-museo-warm-border">•</span>
                      <span className="text-xs text-museo-sage/80">
                        Generada: {formatDate(rec.fecha_generacion)}
                      </span>
                      {rec.aplicada ? (
                        <span className="text-[10px] font-black uppercase tracking-widest text-museo-green bg-museo-green/10 px-2 py-0.5 rounded-full">
                          Aplicada
                        </span>
                      ) : (
                        <span className="text-[10px] font-black uppercase tracking-widest text-museo-orange bg-museo-orange/10 px-2 py-0.5 rounded-full">
                          Pendiente
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => cargarDesdeHistorial(rec)}
                      className="text-xs font-bold text-museo-orange hover:text-museo-orange/80 transition-colors bg-museo-orange/10 px-3 py-1.5 rounded-lg cursor-pointer"
                    >
                      Cargar en Reporte
                    </button>
                    {/* Expand toggle */}
                    <button
                      onClick={() => setExpandedId(expandedId === rec.id ? null : rec.id)}
                      className="p-2 rounded-xl hover:bg-museo-cream transition-colors cursor-pointer"
                    >
                      {expandedId === rec.id ? (
                        <ChevronUp className="w-5 h-5 text-museo-sage" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-museo-sage" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Expanded content */}
                {expandedId === rec.id && (
                  <div className="px-4 pb-4 pt-0 border-t border-museo-warm-border/50 animate-fadeIn">
                    <div className="mt-4 p-4 bg-white rounded-xl border border-museo-warm-border">
                      {renderMarkdownContent(rec.texto_recomendacion)}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
