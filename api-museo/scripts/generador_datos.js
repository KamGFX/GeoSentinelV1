/**
 * Museo System - Optimized Synthetic Data Seeder
 *
 * Mejoras sobre la versión anterior:
 * - 60 días de historia (vs 30) para tendencias más claras
 * - ~3000 interacciones ULTRASONIDO (vs 1000) para señal estadística robusta
 * - Tendencia temporal intencionada: Cuarzo cae, Calcita sube en las últimas 2 semanas
 * - Distribución horaria bimodal correcta (10-12 y 14-16, NO horas nocturnas)
 * - Mayor tráfico en fines de semana (comportamiento realista de museo)
 * - DELETE selectivo: solo borra sintéticos, no eventos reales del hardware
 * - Logs de resumen con distribución real para verificar la siembra
 *
 * Usage: npm run seed
 * Ubicación: api-museo/scripts/generador_datos.js
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });
const mysql = require('mysql2/promise');

const dbConfig = {
  host:     process.env.DB_HOST     || '127.0.0.1',
  port:     Number(process.env.DB_PORT) || 3306,
  user:     process.env.DB_USER     || 'root',
  password: process.env.DB_PASSWORD || 'admin',
  database: process.env.DB_NAME     || 'vitrinas_db',
};

// ══════════════════════════════════════════════════════════════
// PARÁMETROS GLOBALES — ajustar aquí si se necesita más volumen
// ══════════════════════════════════════════════════════════════

const DIAS_HISTORIA        = 60;    // días hacia atrás desde hoy
const INTERACCIONES_BASE   = 12000; // interacciones ULTRASONIDO totales
const ACCESOS_RFID         = 300;   // registros en historial_accesos

// Días de la semana: 0=dom, 6=sab
// Multiplicador de tráfico: fin de semana tiene ~2x más visitas
const MULTIPLICADOR_FDS    = 2.2;

// ── Distribución horaria bimodal ─────────────────────────────
// Representa el comportamiento real de un museo:
// pico mañana (10-12), valle almuerzo (12-14), pico tarde (14-16)
// Fuera del horario de apertura (antes 9, después 18) = 0
const PESO_HORA = {
  9: 0.05,
  10: 0.14,
  11: 0.16,
  12: 0.09,
  13: 0.06,
  14: 0.13,
  15: 0.15,
  16: 0.12,
  17: 0.07,
  18: 0.03,
};

// ── Popularidad base de cada pieza ───────────────────────────
// Coincide con las tasas de conversión del seeder original
// pero ahora con tendencia temporal aplicada encima
const POPULARIDAD_BASE = {
  1: 0.60,  // Cuarzo: más popular (60%)
  2: 0.30,  // Amatista: media (30%)
  3: 0.10,  // Calcita: menos popular pero alta retención (10%)
};

// ── Tasas de conversión (aproximacion → video) ───────────────
// Usadas para generar el evento correcto por pieza
const TASA_CONVERSION = {
  1: 0.75,  // Cuarzo: 75% de aproximaciones activan video
  2: 0.15,  // Amatista: 15% (problema de engagement)
  3: 0.90,  // Calcita: 90% (hidden gem, alta retención)
};

// ══════════════════════════════════════════════════════════════
// LÓGICA DE TENDENCIA TEMPORAL
// Las últimas 2 semanas (días 46-60) tienen modificadores:
// - Cuarzo (1) cae 55% → señal clara para Gemini de recomendar reubicación
// - Calcita (3) sube 40% → tendencia positiva a destacar
// - Amatista (2) estable con leve caída (-10%)
// ══════════════════════════════════════════════════════════════

/**
 * Devuelve el multiplicador de popularidad de una pieza según
 * en qué punto del período histórico cae el día.
 * @param {number} piezaId
 * @param {number} diaIndex - 0 = día más antiguo, DIAS_HISTORIA-1 = hoy
 */
function modificadorTendencia(piezaId, diaIndex) {
  const enDecaimiento = diaIndex >= DIAS_HISTORIA - 14;

  if (enDecaimiento) {
    if (piezaId === 1) return 0.45;   // Cuarzo cae fuerte
    if (piezaId === 2) return 0.90;   // Amatista leve caída
    if (piezaId === 3) return 1.40;   // Calcita sube
  }

  // En el período anterior al decaimiento, Cuarzo tenía leve crecimiento
  // para que el contraste con la caída sea más pronunciado
  if (piezaId === 1 && diaIndex >= DIAS_HISTORIA - 30) return 1.10;
  return 1.0;
}

// ══════════════════════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════════════════════

/** Entero aleatorio en [min, max] */
function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/** Muestreo por pesos: { valor: peso, ... } → valor elegido */
function muestrearPorPeso(pesos) {
  const total = Object.values(pesos).reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (const [clave, peso] of Object.entries(pesos)) {
    r -= peso;
    if (r <= 0) return Number(clave);
  }
  return Number(Object.keys(pesos)[0]);
}

/** Elegir pieza según popularidad base + modificador de tendencia para ese día */
function elegirPieza(diaIndex) {
  const pesosAjustados = {};
  for (const [pieza, base] of Object.entries(POPULARIDAD_BASE)) {
    pesosAjustados[pieza] = base * modificadorTendencia(Number(pieza), diaIndex);
  }
  return muestrearPorPeso(pesosAjustados);
}

/** Formatear Date a 'YYYY-MM-DD HH:mm:ss' para MySQL */
function toMySQL(date) {
  return date.toISOString().replace('T', ' ').slice(0, 19);
}

/** ¿Es fin de semana? */
function esFDS(date) {
  return date.getDay() === 0 || date.getDay() === 6;
}

// ══════════════════════════════════════════════════════════════
// GENERADORES DE REGISTROS
// ══════════════════════════════════════════════════════════════

/**
 * Genera todos los registros de log_interacciones con patrones
 * temporales, horarios y tendencias correctas.
 */
function generarInteracciones() {
  const registros = [];
  const hoy = new Date();
  hoy.setHours(23, 59, 59, 0);

  // Calcular cuántas interacciones por día según si es FDS o no
  // El total debe sumar ~INTERACCIONES_BASE
  const diasSemana  = Array.from({ length: DIAS_HISTORIA }, (_, i) => {
    const d = new Date(hoy);
    d.setDate(hoy.getDate() - (DIAS_HISTORIA - 1 - i));
    return esFDS(d) ? MULTIPLICADOR_FDS : 1.0;
  });
  const sumaPesos = diasSemana.reduce((a, b) => a + b, 0);

  for (let diaIndex = 0; diaIndex < DIAS_HISTORIA; diaIndex++) {
    const fecha = new Date(hoy);
    fecha.setDate(hoy.getDate() - (DIAS_HISTORIA - 1 - diaIndex));
    fecha.setHours(0, 0, 0, 0);

    // Cantidad de interacciones para este día (proporcional al peso del día)
    const cantDia = Math.round((diasSemana[diaIndex] / sumaPesos) * INTERACCIONES_BASE);

    for (let i = 0; i < cantDia; i++) {
      // 20% son presencia general (PIR), 80% interacción con pieza
      if (Math.random() < 0.20) {
        const hora = muestrearPorPeso(PESO_HORA);
        const fechaEvento = new Date(fecha);
        fechaEvento.setHours(hora, randInt(0, 59), randInt(0, 59));
        registros.push(['PIR', null, 'Presencia en sala', toMySQL(fechaEvento)]);
        continue;
      }

      const piezaId = elegirPieza(diaIndex);
      const hora    = muestrearPorPeso(PESO_HORA);
      const fechaEvento = new Date(fecha);
      fechaEvento.setHours(hora, randInt(0, 59), randInt(0, 59));

      // Determinar si hay activación de video según tasa de conversión
      const evento = Math.random() < TASA_CONVERSION[piezaId]
        ? 'Activacion video por permanencia'
        : 'Aproximacion';

      registros.push(['ULTRASONIDO', piezaId, evento, toMySQL(fechaEvento)]);
    }
  }

  // Ordenar cronológicamente
  registros.sort((a, b) => new Date(a[3]) - new Date(b[3]));
  return registros;
}

/**
 * Genera registros de historial_accesos con distribución realista.
 * ~64% accesos concedidos, ~36% denegados (espeja los datos del informe).
 */
function generarAccesosRFID(usuarioIds) {
  const accesos = [];
  const hoy = new Date();

  for (let i = 0; i < ACCESOS_RFID; i++) {
    const usuarioValido  = Math.random() < 0.90;
    const userId         = usuarioValido
      ? usuarioIds[randInt(0, usuarioIds.length - 1)]
      : null;

    // Si usuario válido: 95% concedido. Si desconocido: siempre denegado
    const concedido  = usuarioValido ? (Math.random() < 0.95 ? 1 : 0) : 0;
    const operacion  = concedido ? (Math.random() < 0.5 ? 'abrir' : 'cerrar') : null;

    const diasAtras  = randInt(0, DIAS_HISTORIA);
    const fechaBase  = new Date(hoy);
    fechaBase.setDate(hoy.getDate() - diasAtras);
    fechaBase.setHours(
      muestrearPorPeso(PESO_HORA),
      randInt(0, 59),
      randInt(0, 59),
    );
    const apertura = toMySQL(fechaBase);

    let cierre = null;
    if (operacion === 'abrir' && Math.random() < 0.80) {
      const fechaCierre = new Date(fechaBase);
      fechaCierre.setMinutes(fechaBase.getMinutes() + randInt(2, 20));
      cierre = toMySQL(fechaCierre);
    }

    accesos.push([userId, concedido, operacion, apertura, cierre]);
  }

  return accesos;
}

// ══════════════════════════════════════════════════════════════
// EJECUCIÓN PRINCIPAL
// ══════════════════════════════════════════════════════════════

async function poblarBaseDeDatos() {
  let connection;
  try {
    console.log('🔗 Conectando a la base de datos MySQL...');
    connection = await mysql.createConnection(dbConfig);
    console.log('✅ Conexión establecida.\n');

    // ── 1. Usuarios de prueba ──────────────────────────────────
    console.log('👤 Creando usuarios de prueba...');
    const usuarios = [
      { nombre: 'Ana Pérez',    rol: 'admin',    uid: 'F21D2502', cedula: '10203040', email: 'ana.perez@museo.org' },
      { nombre: 'Luis Gómez',   rol: 'personal', uid: 'A1B2C3D4', cedula: '11223344', email: 'luis.gomez@museo.org' },
      { nombre: 'María Ruiz',   rol: 'personal', uid: 'E5F6A7B8', cedula: '55667788', email: 'maria.ruiz@museo.org' },
      { nombre: 'Jorge Silva',  rol: 'admin',    uid: 'C9D0E1F2', cedula: '99887766', email: 'jorge.silva@museo.org' },
      { nombre: 'Karina Ortiz', rol: 'personal', uid: '33445566', cedula: '44556677', email: 'karina.ortiz@museo.org' },
    ];

    const usuarioIds = [];
    for (const u of usuarios) {
      await connection.execute(
        `INSERT INTO usuarios (nombre, rol, uid_tarjeta, cedula, email, estado_habilitado)
         VALUES (?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE nombre=VALUES(nombre), rol=VALUES(rol),
           cedula=VALUES(cedula), email=VALUES(email)`,
        [u.nombre, u.rol, u.uid, u.cedula, u.email],
      );
      const [rows] = await connection.execute(
        'SELECT id FROM usuarios WHERE uid_tarjeta = ?', [u.uid],
      );
      if (rows.length > 0) usuarioIds.push(rows[0].id);
    }
    console.log(`✅ Usuarios OK (IDs: ${usuarioIds.join(', ')})\n`);

    // ── 2. Accesos RFID ───────────────────────────────────────
    console.log('🔑 Generando historial de accesos RFID...');
    await connection.execute('DELETE FROM historial_accesos');

    const accesos = generarAccesosRFID(usuarioIds);
    await connection.query(
      'INSERT INTO historial_accesos (usuario_id, acceso_concedido, operacion, fecha_hora_apertura, fecha_hora_cierre) VALUES ?',
      [accesos],
    );
    const concedidos = accesos.filter(a => a[1] === 1).length;
    console.log(`✅ ${accesos.length} accesos insertados (${concedidos} concedidos, ${accesos.length - concedidos} denegados)\n`);

    // ── 3. Interacciones BI ───────────────────────────────────
    console.log('📊 Generando interacciones de sensores...');
    console.log(`   Período: ${DIAS_HISTORIA} días | Meta: ~${INTERACCIONES_BASE} interacciones ULTRASONIDO`);

    // DELETE selectivo: solo borra los sintéticos, no eventos reales del ESP32
    await connection.execute(
      `DELETE FROM log_interacciones
       WHERE (sensor = 'ULTRASONIDO' AND evento IN ('Activacion video por permanencia', 'Aproximacion'))
          OR (sensor = 'PIR' AND evento = 'Presencia en sala')`,
    );

    const interacciones = generarInteracciones();

    // Insertar en lotes de 200
    const LOTE = 200;
    let insertados = 0;
    for (let i = 0; i < interacciones.length; i += LOTE) {
      const lote = interacciones.slice(i, i + LOTE);
      await connection.query(
        'INSERT INTO log_interacciones (sensor, pieza_id, evento, fecha_hora) VALUES ?',
        [lote],
      );
      insertados += lote.length;
      process.stdout.write(`\r   Insertando... ${insertados}/${interacciones.length}`);
    }

    // ── Resumen de distribución ───────────────────────────────
    console.log('\n');
    const [resumen] = await connection.execute(`
      SELECT
        pieza_id,
        COUNT(*) AS total,
        SUM(evento = 'Activacion video por permanencia') AS videos,
        ROUND(SUM(evento = 'Activacion video por permanencia') * 100.0 / COUNT(*), 1) AS conversion_pct,
        ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER (), 1) AS share_pct
      FROM log_interacciones
      WHERE sensor = 'ULTRASONIDO'
      GROUP BY pieza_id
      ORDER BY pieza_id
    `);

    const nombres = { 1: 'Cuarzo  ', 2: 'Amatista', 3: 'Calcita ' };
    console.log('📈 Distribución generada:');
    console.log('   Pieza      | Total | Share | Videos | Conversión');
    console.log('   -----------|-------|-------|--------|----------');
    resumen.forEach(r => {
      const n = nombres[r.pieza_id] || `Pieza ${r.pieza_id}`;
      console.log(`   ${n} | ${String(r.total).padStart(5)} | ${String(r.share_pct).padStart(5)}% | ${String(r.videos).padStart(6)} | ${r.conversion_pct}%`);
    });

    // Verificar distribución horaria
    const [horas] = await connection.execute(`
      SELECT HOUR(fecha_hora) AS hora, COUNT(*) AS cnt
      FROM log_interacciones
      WHERE sensor = 'ULTRASONIDO'
      GROUP BY hora ORDER BY hora
    `);
    const horaMax = horas.reduce((a, b) => b.cnt > a.cnt ? b : a, { hora: 0, cnt: 0 });
    console.log(`\n⏰ Hora pico global: ${horaMax.hora}:00 (${horaMax.cnt} activaciones)`);
    console.log('   (debe estar entre 10:00 y 16:00 — si no, revisar PESO_HORA)\n');

    console.log('🎉 Siembra completada exitosamente.');
    console.log('   Rango de datos: últimos', DIAS_HISTORIA, 'días');
    console.log('   Usa este rango en el panel para ver recomendaciones con sentido.\n');

  } catch (error) {
    console.error('❌ Error durante la siembra:', error);
    process.exit(1);
  } finally {
    if (connection) await connection.end();
  }
}

poblarBaseDeDatos();
