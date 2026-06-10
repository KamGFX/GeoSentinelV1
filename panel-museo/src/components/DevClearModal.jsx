/**
 * DevToolsPanel — Reusable DEV testing panel
 *
 * A password-protected modal with two actions per data type:
 *  - Clear: deletes the specific table records
 *  - Generate: seeds fresh synthetic data into the specific table
 *
 * @param {Object}   props
 * @param {boolean}  props.isOpen         — Controls modal visibility
 * @param {Function} props.onClose        — Callback to close the modal
 * @param {Function} props.onDone         — Callback after any successful action (to refresh parent)
 * @param {'interacciones'|'accesos'} props.tabla — Which table this panel manages
 */

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Trash2, Sparkles, AlertTriangle, X, Loader2, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../api';

const TABLA_META = {
  interacciones: {
    label: 'Interacciones de Sensores',
    tabla: 'log_interacciones',
    clearEndpoint: '/api/dev/limpiar-interacciones',
    genEndpoint:   '/api/dev/generar-interacciones',
    clearMsg: (n) => `${n} interacciones eliminadas.`,
    genMsg:   (d) => `${d.generados.toLocaleString()} interacciones generadas para los últimos ${d.dias} días.`,
  },
  accesos: {
    label: 'Accesos RFID',
    tabla: 'historial_accesos',
    clearEndpoint: '/api/dev/limpiar-accesos',
    genEndpoint:   '/api/dev/generar-accesos',
    clearMsg: (n) => `${n} registros de acceso eliminados.`,
    genMsg:   (d) => `${d.generados.toLocaleString()} accesos RFID generados.`,
  },
};

export default function DevClearModal({ isOpen, onClose, onDone, tabla = 'interacciones' }) {
  const meta = TABLA_META[tabla] ?? TABLA_META.interacciones;

  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState('');
  const [result, setResult]       = useState(null); // { msg, action }

  if (!isOpen) return null;

  const handleClose = () => {
    setError(''); setResult(null);
    onClose();
  };

  const callEndpoint = async (endpoint, actionLabel) => {
    setLoading(true); setError(''); setResult(null);

    try {
      const res = await apiFetch(endpoint, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || `Error ${res.status}`); return; }

      const msg = actionLabel === 'clear'
        ? meta.clearMsg(data.eliminados ?? 0)
        : meta.genMsg(data);

      setResult({ msg, action: actionLabel });
      if (onDone) onDone();
    } catch (err) {
      console.error('[DEV_TOOLS_PANEL] Connection or request error:', err);
      setError('No se pudo conectar con el servidor.');
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fadeIn"
      onClick={(e) => e.target === e.currentTarget && handleClose()}
    >
      <div className="bg-white rounded-3xl shadow-2xl border border-museo-warm-border w-full max-w-md mx-4 overflow-hidden">

        {/* Header */}
        <div className="bg-stone-50 border-b border-stone-100 px-6 py-5 flex items-center justify-between">
          <div>
            <h3 className="font-black text-stone-800 text-base">Herramientas de Prueba [DEV]</h3>
            <p className="text-xs text-stone-400 font-medium mt-0.5">{meta.label} — <code className="bg-stone-100 px-1 rounded font-mono">{meta.tabla}</code></p>
          </div>
          <button onClick={handleClose} className="p-1.5 rounded-xl hover:bg-stone-100 transition-colors cursor-pointer">
            <X className="w-4 h-4 text-stone-400" />
          </button>
        </div>

        <div className="p-6 space-y-5 flex flex-col justify-between min-h-[340px]">
          {/* Warning */}
          <div className="flex items-start gap-3 bg-amber-50/60 border border-amber-100 rounded-2xl p-4">
            <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-amber-700 leading-relaxed">
              Estas acciones modifican directamente la tabla <code className="bg-amber-100 px-1 rounded font-mono">{meta.tabla}</code>.
              Solo para uso en desarrollo y pruebas.
            </p>
          </div>

          {/* Centered content block with stabilized height */}
          <div className="flex-1 flex flex-col justify-center min-h-[180px]">
            {result ? (
              <div className="flex flex-col items-center gap-4 py-2 text-center">
                <div className={`p-3 rounded-full ${result.action === 'clear' ? 'bg-red-50' : 'bg-museo-green/10'}`}>
                  <CheckCircle2 className={`w-8 h-8 ${result.action === 'clear' ? 'text-red-500' : 'text-museo-green'}`} />
                </div>
                <div>
                  <h4 className="font-extrabold text-museo-forest">
                    {result.action === 'clear' ? '¡Registros eliminados!' : '¡Datos generados!'}
                  </h4>
                  <p className="text-sm text-museo-sage mt-1">{result.msg}</p>
                </div>
                <button onClick={handleClose} className="btn-primary text-sm px-8 mt-2">Cerrar</button>
              </div>
            ) : (
              /* Actions form */
              <div className="space-y-4">
                {error && (
                  <p className="text-xs text-red-600 font-bold bg-red-50 border border-red-200 rounded-xl px-4 py-2.5 animate-fadeIn">
                    {error}
                  </p>
                )}

                {/* Action buttons */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  {/* Generate */}
                  <button
                    onClick={() => callEndpoint(meta.genEndpoint, 'gen')}
                    disabled={loading}
                    className="flex flex-col items-center gap-2 px-4 py-4 bg-museo-green/10 hover:bg-museo-green/20 disabled:opacity-50 disabled:cursor-not-allowed text-museo-green border border-museo-green/20 font-bold rounded-2xl transition-all text-sm cursor-pointer"
                  >
                    {loading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Sparkles className="w-5 h-5" />
                    )}
                    <span className="text-xs font-black leading-tight text-center">Generar<br />Datos</span>
                  </button>

                  {/* Clear */}
                  <button
                    onClick={() => callEndpoint(meta.clearEndpoint, 'clear')}
                    disabled={loading}
                    className="flex flex-col items-center gap-2 px-4 py-4 bg-red-50 hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed text-red-600 border border-red-200 font-bold rounded-2xl transition-all text-sm cursor-pointer"
                  >
                    {loading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Trash2 className="w-5 h-5" />
                    )}
                    <span className="text-xs font-black leading-tight text-center">Limpiar<br />Tabla</span>
                  </button>
                </div>

                {/* Cancel */}
                <button
                  onClick={handleClose}
                  className="w-full px-4 py-3 bg-museo-cream hover:bg-museo-warm-border/60 text-museo-sage font-bold rounded-xl border border-museo-warm-border transition-all text-sm cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
