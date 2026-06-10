/**
 * Monitoreo General de Vitrinas (MultiVitrinas) Page
 *
 * Renders a showcase overview grid demonstrating scalability for the museum's exhibition rooms.
 * Highlights the active geology showcase and queries real-time database metrics to display
 * the specimen with the highest visitor trend.
 */

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutGrid,
  Activity,
  Wifi,
  WifiOff,
  Tv,
  ArrowRight,
  Info
} from 'lucide-react';
import { apiFetch, nombrePieza } from '../api';

export default function MultiVitrinas() {
  const [piezaMasPopular, setPiezaMasPopular] = useState('Amatista');

  useEffect(() => {
    const fetchPopular = async () => {
      try {
        // Query comparative metrics for the last 30 days
        const fin = new Date().toISOString().slice(0, 10);
        const inicio = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
        
        const res = await apiFetch('/api/metricas/comparativa-piedras', {
          method: 'POST',
          body: JSON.stringify({ fechaInicio: inicio, fechaFin: fin }),
        });

        if (res.ok) {
          const data = await res.json();
          if (data && data.length > 0) {
            // Retrieve item with the highest interaction count
            const top = data.reduce((prev, current) => 
              (prev.total_interacciones > current.total_interacciones) ? prev : current
            );
            setPiezaMasPopular(nombrePieza(top.pieza_id));
          }
        }
      } catch (err) {
        console.error('Error fetching popular piece from database:', err);
      }
    };
    fetchPopular();
  }, []);

  const vitrinas = [
    {
      id: 1,
      nombre: 'Vitrina 1: Exhibición de Cuarzos, Amatistas & Calcitas',
      sala: 'Sala de Mineralogía - Geología',
      estado: 'activo',
      piezaPrincipal: `${piezaMasPopular} (Mayor Tendencia)`,
      sensorAsociado: 'Ultrasonido',
      descripcion: 'Monitoreo en tiempo real con activación de video por proximidad y telemetría activa.',
      link: '/vitrina'
    },
    {
      id: 2,
      nombre: 'Vitrina 2: Rocas Ígneas & Volcánicas',
      sala: 'Sala de Petrología - Geología',
      estado: 'inactivo',
      piezaPrincipal: 'Muestra de Basalto y Obsidiana',
      sensorAsociado: 'Ninguno',
      descripcion: 'Espacio reservado para sensores de proximidad e iluminación inteligente en exhibición de cristalografía.',
      link: null
    },
    {
      id: 3,
      nombre: 'Vitrina 3: Metamorfismo & Esquistos',
      sala: 'Sala de Petrología - Geología',
      estado: 'inactivo',
      piezaPrincipal: 'Muestra de Gneis y Esquistos',
      sensorAsociado: 'Ninguno',
      descripcion: 'Futura expansión para control de pantalla de visualización interactiva de procesos de enfriamiento magmático.',
      link: null
    },
    {
      id: 4,
      nombre: 'Vitrina 4: Fósiles de Vertebrados',
      sala: 'Sala de Paleontología - Geología',
      estado: 'inactivo',
      piezaPrincipal: 'Mandíbula de Mastodonte',
      sensorAsociado: 'Ninguno',
      descripcion: 'Monitoreo planificado para simulación interactiva de ondas sísmicas mediante sensores capacitivos.',
      link: null
    }
  ];

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Page Header */}
      <div className="page-header flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-museo-green/10 text-museo-green rounded-2xl border border-museo-green/20">
            <LayoutGrid className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-2xl font-black text-museo-forest tracking-tight">Monitoreo General de Vitrinas</h2>
            <p className="text-sm text-museo-sage">Vista general de salas, telemetría y pantallas interactivas del museo</p>
          </div>
        </div>
        <div className="bg-white/80 border border-museo-warm-border rounded-xl px-4 py-2 flex items-center gap-2 text-xs font-bold text-museo-sage">
          <Activity className="w-4 h-4 text-museo-green animate-pulse" />
          <span>Vitrinas Activas: 1 / 4</span>
        </div>
      </div>

      {/* Info Warning Card */}
      <div className="bg-museo-amber/10 border border-museo-amber/20 rounded-2xl p-5 flex gap-4 text-sm text-museo-forest">
        <Info className="w-5 h-5 text-museo-orange flex-shrink-0 mt-0.5" />
        <div>
          <h4 className="font-extrabold mb-1">Información de Escalabilidad del Sistema</h4>
          <p className="text-xs text-museo-sage leading-relaxed">
            Esta pantalla demuestra la capacidad del software para administrar y monitorear múltiples exhibiciones interactivas en simultáneo. Actualmente, la <strong>Vitrina 1</strong> es la única operativa y conectada a la red de sensores físicos. Las demás representan futuras expansiones en la Sala de Geología.
          </p>
        </div>
      </div>

      {/* Grid of Vitrinas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {vitrinas.map((v) => {
          const esActivo = v.estado === 'activo';

          return (
            <div
              key={v.id}
              className={`card-museo p-6 flex flex-col justify-between transition-all duration-300 relative overflow-hidden ${
                esActivo 
                  ? 'border-museo-green/45 shadow-lg shadow-museo-green/5 ring-1 ring-museo-green/25'
                  : 'border-museo-warm-border opacity-70 bg-stone-50/50 border-dashed'
              }`}
              style={{
                animation: esActivo ? 'glow-pulse 3.5s infinite' : 'none'
              }}
            >
              {/* Highlight glowing background orbs for active one */}
              {esActivo && (
                <div className="absolute -top-10 -right-10 w-24 h-24 bg-museo-green/10 rounded-full blur-xl pointer-events-none" />
              )}

              <div>
                {/* Header of the Showcase Card */}
                <div className="flex justify-between items-start gap-4 mb-4">
                  <div>
                    <span className="text-[10px] font-black uppercase text-museo-sage/80 tracking-wider">
                      {v.sala}
                    </span>
                    <h3 className="text-lg font-black text-museo-forest mt-0.5">
                      {v.nombre}
                    </h3>
                  </div>

                  {esActivo ? (
                    <span className="badge badge-success flex items-center gap-1">
                      <Wifi className="w-3.5 h-3.5" />
                      <span>ACTIVO</span>
                    </span>
                  ) : (
                    <span className="badge badge-warning bg-stone-100 border-stone-200 text-stone-400 flex items-center gap-1">
                      <WifiOff className="w-3.5 h-3.5" />
                      <span>DESCONECTADO</span>
                    </span>
                  )}
                </div>

                {/* Description */}
                <p className="text-xs text-stone-500 leading-relaxed mb-6">
                  {v.descripcion}
                </p>

                {/* Metrics detail panel */}
                <div className="grid grid-cols-2 gap-4 bg-museo-cream/60 rounded-xl p-4 border border-museo-warm-border/50 text-xs mb-6">
                  <div>
                    <span className="text-[9px] font-black uppercase text-museo-sage/75 tracking-wider block">
                      Pieza Principal
                    </span>
                    <span className="font-bold text-museo-forest">
                      {v.piezaPrincipal}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] font-black uppercase text-museo-sage/75 tracking-wider block">
                      Sensores Activos
                    </span>
                    <span className={`font-bold ${esActivo ? 'text-museo-orange' : 'text-stone-400'}`}>
                      {v.sensorAsociado}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Button */}
              <div>
                {esActivo && v.link ? (
                  <Link
                    to={v.link}
                    className="btn-primary w-full justify-center text-xs py-3"
                  >
                    <Tv className="w-4 h-4" />
                    <span>Ir a Consola de Vitrina</span>
                    <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </Link>
                ) : (
                  <button
                    disabled
                    className="w-full bg-stone-200/50 text-stone-400 text-xs py-3 font-bold rounded-xl border border-stone-200/30 flex items-center justify-center gap-1.5 cursor-not-allowed"
                  >
                    <span>Sin conexión local</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
