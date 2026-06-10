/**
 * Museo System - ESP32 Hardware Simulator
 *
 * This script simulates the ESP32 hardware client sending WebSocket events to
 * the API server. Useful for local development and testing of interactive
 * displays without access to physical ESP32 boards.
 *
 * Usage: node scripts/simulador_esp32.js [piece_id]
 */

const { io } = require('socket.io-client');

// Connect to the API server via WebSockets
const PORT = process.env.PORT || 3000;
const socket = io(`http://localhost:${PORT}`);

const piezaId = Number(process.argv[2]) || 1;

socket.on('connect', () => {
  console.log(`📡 Simulación ESP32 conectada al servidor (ID de Socket: ${socket.id})`);
  console.log(`⚡ Enviando evento 'toque_piedra' para la pieza_id: ${piezaId}...`);

  socket.emit('toque_piedra', { pieza_id: piezaId });

  // Wait short time and disconnect
  setTimeout(() => {
    console.log('🔌 Evento enviado. Desconectando simulador.');
    socket.disconnect();
    process.exit(0);
  }, 1000);
});

socket.on('connect_error', (error) => {
  console.error('❌ Error de conexión al WebSocket del servidor:', error.message);
  console.error('   Asegúrate de que api-museo esté en ejecución (npm start).');
  process.exit(1);
});
