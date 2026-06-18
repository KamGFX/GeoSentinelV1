/**
 * Interactive Display Screen Component
 *
 * Simulates or runs the actual video player screen in the museum exhibition room.
 * Connects to the server via WebSockets and plays display videos in real-time
 * when triggered by the ESP32 hardware sensors or the simulator.
 */

import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { MonitorPlay, Play, Pause, Radio, RefreshCw } from 'lucide-react';
import { API_BASE } from '../api';

const socket = io(API_BASE);

const videosPresentacion = {
  1: '/presentacion_ia.mp4',
  2: '/taller_react.mp4',
  3: '/charla_iot.mp4',
};

const nombresPresentacion = {
  1: 'Inteligencia Artificial Aplicada',
  2: 'Taller de React y Node.js',
  3: 'Conferencia IoT',
};

export default function SalaInteractiva() {
  const [sistemaActivo, setSistemaActivo] = useState(false);
  const [videoActual, setVideoActual] = useState(null);
  const [piezaActualId, setPiezaActualId] = useState(null);
  const [socketConnected, setSocketConnected] = useState(socket.connected);
  const videoRef = useRef(null);

  useEffect(() => {
    // Track connection status
    const onConnect = () => setSocketConnected(true);
    const onDisconnect = () => setSocketConnected(false);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);

    const onReproducir = (data) => {
      if (sistemaActivo && videosPresentacion[data.pieza_id]) {
        setVideoActual(videosPresentacion[data.pieza_id]);
        setPiezaActualId(data.pieza_id);
      }
    };

    socket.on('reproducir_video', onReproducir);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('reproducir_video', onReproducir);
    };
  }, [sistemaActivo]);

  const manejarFinDeVideo = () => {
    if (piezaActualId) {
      socket.emit('video_terminado', { pieza_id: parseInt(piezaActualId, 10) });
    }
    setVideoActual(null);
    setPiezaActualId(null);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fadeIn text-center">
      {/* Page Header */}
      <div className="page-header flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-4 text-left">
          <div className="p-3 bg-[#2d6a4f]/10 text-[#2d6a4f] rounded-2xl border border-[#2d6a4f]/10">
            <MonitorPlay className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-2xl font-extrabold text-stone-800 tracking-tight">Pantalla de Sala</h2>
            <p className="text-sm text-stone-500">Kiosko interactivo para reproducción de contenido en conferencias</p>
          </div>
        </div>

        {/* WebSocket Status Indicator */}
        <div className="flex items-center gap-2 px-4 py-2 bg-[#faf8f5] border border-[#e8e2d9] rounded-xl">
          <Radio className={`w-4 h-4 ${socketConnected ? 'text-[#2d6a4f] animate-pulse' : 'text-red-500'}`} />
          <span className="text-xs font-bold text-stone-600">
            {socketConnected ? 'Servidor Conectado' : 'Servidor Desconectado'}
          </span>
        </div>
      </div>

      {!sistemaActivo ? (
        /* Dormant display screen style */
        <div className="card-museo p-16 max-w-2xl mx-auto">
          <div className="inline-flex p-4 bg-[#2d6a4f]/10 text-[#2d6a4f] rounded-2xl mb-6">
            <MonitorPlay className="w-12 h-12" />
          </div>
          <h2 className="text-xl font-extrabold text-stone-800 mb-2">Pantalla de Sala Dormida</h2>
          <p className="text-stone-500 max-w-sm mx-auto mb-8 text-sm leading-relaxed">
            Para habilitar el enlace WebSocket con la sala principal e iniciar la reproducción de contenido para los asistentes, inicie el modo en vivo.
          </p>
          <button
            onClick={() => setSistemaActivo(true)}
            className="btn-primary px-8 py-4"
          >
            <Play className="w-5 h-5 fill-white" />
            <span>Iniciar Modo Exhibición</span>
          </button>
        </div>
      ) : (
        /* Immersive screen layout */
        <div className="space-y-6">
          <div className="bg-[#1a1a2e] rounded-2xl border-2 border-[#2d6a4f]/20 p-6 shadow-2xl relative overflow-hidden min-h-[450px] flex flex-col items-center justify-center" style={{ animationName: 'glow-pulse', animationDuration: '3s', animationIterationCount: 'infinite' }}>
            {/* Glossy overlay effect on monitor screen */}
            <div className="absolute inset-0 bg-gradient-to-tr from-white/0 via-white/[0.02] to-white/0 pointer-events-none" />

            {videoActual ? (
              <div className="w-full h-full relative z-10 animate-fadeIn">
                {/* Active presentation HUD banner */}
                <div className="absolute top-4 left-4 z-20 flex items-center gap-2 bg-[#1a1a2e]/80 backdrop-blur-md px-4 py-2 border border-[#e76f51]/20 rounded-xl text-white text-xs font-bold shadow-md">
                  <span className="w-2 h-2 bg-[#e76f51] rounded-full animate-ping" />
                  <span>Transmisión en Vivo: {nombresPresentacion[piezaActualId]}</span>
                </div>

                <video
                  ref={videoRef}
                  src={videoActual}
                  autoPlay
                  className="w-full rounded-xl shadow-2xl border border-white/5"
                  onEnded={manejarFinDeVideo}
                />
              </div>
            ) : (
              <div className="py-20 text-stone-500 flex flex-col items-center gap-4 relative z-10">
                <div className="p-4 bg-[#2d6a4f]/20 border border-[#2d6a4f]/20 rounded-full text-[#f4a261] animate-pulse">
                  <RefreshCw className="w-8 h-8 animate-spin" style={{ animationDuration: '4s' }} />
                </div>
                <h3 className="text-white font-extrabold uppercase text-xs tracking-widest">
                  Sala en Vivo
                </h3>
                <p className="text-xs text-stone-500 max-w-xs leading-relaxed">
                  Esperando aproximación de asistentes o inicio de transmisión.
                </p>
              </div>
            )}
          </div>

          <button
            onClick={() => setSistemaActivo(false)}
            className="text-xs font-bold text-stone-500 hover:text-[#e76f51] transition-colors uppercase tracking-widest inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Pause className="w-3.5 h-3.5" />
            <span>Pausar Modo Exhibición</span>
          </button>
        </div>
      )}
    </div>
  );
}
