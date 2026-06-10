/**
 * Recomendaciones Service (Sprint 3 - HU-15, HU-16, HU-17)
 *
 * Provides Business Intelligence analysis and AI-powered recommendations
 * using Google Gemini. Calculates visitor traffic indicators, trends,
 * peak hours, and generates actionable museum management suggestions.
 *
 * @module services/recomendaciones
 */

const { GoogleGenerativeAI } = require('@google/generative-ai');

/**
 * Promisified wrapper around db.query for async/await usage.
 * The main app uses mysql2 pool with callbacks; this adapter
 * allows clean async patterns within this service.
 *
 * @param {import('mysql2').Pool} db - MySQL2 connection pool
 * @param {string} sql - SQL query string
 * @param {Array} params - Query parameters
 * @returns {Promise<Array>} Query results
 */
function queryAsync(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.query(sql, params, (err, results) => {
      if (err) return reject(err);
      resolve(results);
    });
  });
}

/**
 * Calculates comprehensive BI indicators from the museum database.
 * Queries visitor traffic, access patterns, interaction ratios,
 * daily trends, and peak activity hours within a date range.
 *
 * @param {import('mysql2').Pool} db - MySQL2 connection pool
 * @param {string} fechaInicio - Start date (ISO 8601 format)
 * @param {string} fechaFin - End date (ISO 8601 format)
 * @returns {Promise<Object>} Computed BI indicators object
 */
async function calcularIndicadores(db, fechaInicio, fechaFin) {
  const inicio = `${fechaInicio} 00:00:00`;
  const fin = `${fechaFin} 23:59:59`;

  // Query 1: Access statistics (granted vs denied, unique users)
  const accesosStats = await queryAsync(db, `
    SELECT
      COUNT(*) AS total_accesos,
      SUM(CASE WHEN acceso_concedido = 1 THEN 1 ELSE 0 END) AS accesos_concedidos,
      SUM(CASE WHEN acceso_concedido = 0 THEN 1 ELSE 0 END) AS accesos_denegados,
      COUNT(DISTINCT usuario_id) AS usuarios_unicos
    FROM historial_accesos
    WHERE fecha_hora_apertura BETWEEN ? AND ?
  `, [inicio, fin]);

  // Query 2: Interaction statistics (total events, unique pieces, video activations)
  const interaccionesStats = await queryAsync(db, `
    SELECT
      COUNT(*) AS total_interacciones,
      COUNT(DISTINCT pieza_id) AS piezas_activas,
      SUM(CASE WHEN evento = 'Activacion video por permanencia' THEN 1 ELSE 0 END) AS activaciones_video,
      SUM(CASE WHEN sensor = 'ULTRASONIDO' THEN 1 ELSE 0 END) AS detecciones_proximidad
    FROM log_interacciones
    WHERE fecha_hora BETWEEN ? AND ?
  `, [inicio, fin]);

  // Query 3: Daily trend (visits per day)
  const tendenciaDiaria = await queryAsync(db, `
    SELECT
      DATE_FORMAT(fecha_hora, '%Y-%m-%d') AS fecha,
      COUNT(*) AS visitas
    FROM log_interacciones
    WHERE sensor = 'ULTRASONIDO' AND fecha_hora BETWEEN ? AND ?
    GROUP BY DATE_FORMAT(fecha_hora, '%Y-%m-%d')
    ORDER BY fecha ASC
  `, [inicio, fin]);

  // Query 4: Peak hours (most active hours of the day)
  const horasPico = await queryAsync(db, `
    SELECT
      HOUR(fecha_hora) AS hora,
      COUNT(*) AS total
    FROM log_interacciones
    WHERE fecha_hora BETWEEN ? AND ?
    GROUP BY HOUR(fecha_hora)
    ORDER BY total DESC
    LIMIT 5
  `, [inicio, fin]);

  // Query 5: Interactions per piece (popularity ranking)
  const porPieza = await queryAsync(db, `
    SELECT
      pieza_id,
      COUNT(*) AS total_interacciones,
      SUM(CASE WHEN evento = 'Activacion video por permanencia' THEN 1 ELSE 0 END) AS activaciones_video
    FROM log_interacciones
    WHERE pieza_id IS NOT NULL AND fecha_hora BETWEEN ? AND ?
    GROUP BY pieza_id
    ORDER BY total_interacciones DESC
  `, [inicio, fin]);

  // Compute derived ratios
  const accesos = accesosStats[0] || {};
  const interacciones = interaccionesStats[0] || {};
  const totalAccesos = Number(accesos.total_accesos) || 0;
  const totalInteracciones = Number(interacciones.total_interacciones) || 0;

  return {
    periodo: { inicio: fechaInicio, fin: fechaFin },
    accesos: {
      total: totalAccesos,
      concedidos: Number(accesos.accesos_concedidos) || 0,
      denegados: Number(accesos.accesos_denegados) || 0,
      usuarios_unicos: Number(accesos.usuarios_unicos) || 0,
      tasa_denegacion: totalAccesos > 0
        ? ((Number(accesos.accesos_denegados) || 0) / totalAccesos * 100).toFixed(1)
        : '0.0',
    },
    interacciones: {
      total: totalInteracciones,
      piezas_activas: Number(interacciones.piezas_activas) || 0,
      activaciones_video: Number(interacciones.activaciones_video) || 0,
      detecciones_proximidad: Number(interacciones.detecciones_proximidad) || 0,
      tasa_engagement: totalInteracciones > 0
        ? ((Number(interacciones.activaciones_video) || 0) / totalInteracciones * 100).toFixed(1)
        : '0.0',
    },
    tendencia_diaria: tendenciaDiaria,
    horas_pico: horasPico,
    por_pieza: porPieza,
    promedio_visitas_diarias: tendenciaDiaria.length > 0
      ? (tendenciaDiaria.reduce((sum, d) => sum + Number(d.visitas), 0) / tendenciaDiaria.length).toFixed(1)
      : '0.0',
  };
}

/**
 * Generates AI-powered recommendations based on computed BI indicators.
 * Uses Google Gemini 1.5 Flash to analyze museum data and produce
 * actionable management suggestions in Spanish.
 *
 * @param {Object} indicadores - BI indicators from calcularIndicadores()
 * @param {string} apiKey - Google Gemini API key
 * @returns {Promise<string>} AI-generated recommendations text
 */
async function generarRecomendaciones(indicadores, apiKey) {
  if (!apiKey) {
    return generarRecomendacionesLocales(indicadores);
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    const prompt = `Eres un consultor experto en gestión de museos y analítica de visitantes.
Analiza los siguientes indicadores de un museo y genera recomendaciones prácticas y accionables.

**Periodo de análisis:** ${indicadores.periodo.inicio} al ${indicadores.periodo.fin}

**Indicadores de Acceso:**
- Total de accesos RFID: ${indicadores.accesos.total}
- Accesos concedidos: ${indicadores.accesos.concedidos}
- Accesos denegados: ${indicadores.accesos.denegados}
- Tasa de denegación: ${indicadores.accesos.tasa_denegacion}%
- Usuarios únicos: ${indicadores.accesos.usuarios_unicos}

**Indicadores de Interacción de Visitantes:**
- Total de interacciones con sensores: ${indicadores.interacciones.total}
- Piezas activas: ${indicadores.interacciones.piezas_activas}
- Activaciones de video por permanencia: ${indicadores.interacciones.activaciones_video}
- Detecciones de proximidad: ${indicadores.interacciones.detecciones_proximidad}
- Tasa de engagement (video/total): ${indicadores.interacciones.tasa_engagement}%

**Promedio de visitas diarias:** ${indicadores.promedio_visitas_diarias}

**Horas pico de actividad:**
${indicadores.horas_pico.map((h) => `- ${h.hora}:00 → ${h.total} interacciones`).join('\n')}

**Interacciones por pieza:**
${indicadores.por_pieza.map((p) => `- Pieza ${p.pieza_id}: ${p.total_interacciones} interacciones, ${p.activaciones_video} videos activados`).join('\n')}

Genera exactamente 5 recomendaciones concretas, cada una con:
1. Un título breve
2. Una explicación de 2-3 oraciones
3. Una prioridad: ALTA, MEDIA o BAJA

Responde en español. Usa formato Markdown con encabezados ### para cada recomendación.`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    return response.text();
  } catch (_err) {
    // Gemini unavailable — silently fall back to the local rule-based engine
    return generarRecomendacionesLocales(indicadores);
  }
}

/**
 * Generates rule-based recommendations without AI when Gemini
 * is unavailable or no API key is configured.
 *
 * @param {Object} indicadores - BI indicators from calcularIndicadores()
 * @returns {string} Locally generated recommendations in Markdown format
 */
function generarRecomendacionesLocales(indicadores) {
  const recomendaciones = [];

  // Rule 1: High denial rate
  const tasaDenegacion = parseFloat(indicadores.accesos.tasa_denegacion);
  if (tasaDenegacion > 10) {
    recomendaciones.push(
      '### ⚠️ Alta tasa de accesos denegados\n' +
      '**Prioridad: ALTA**\n\n' +
      `La tasa de denegación es del ${tasaDenegacion}%. ` +
      'Se recomienda revisar las tarjetas RFID del personal y verificar que estén correctamente registradas en el sistema. ' +
      'Considere una campaña de re-registro de tarjetas.',
    );
  }

  // Rule 2: Low engagement
  const tasaEngagement = parseFloat(indicadores.interacciones.tasa_engagement);
  if (tasaEngagement < 20 && indicadores.interacciones.total > 0) {
    recomendaciones.push(
      '### 📊 Bajo engagement de visitantes\n' +
      '**Prioridad: MEDIA**\n\n' +
      `Solo el ${tasaEngagement}% de las detecciones de proximidad resultan en activación de video. ` +
      'Esto sugiere que los visitantes no permanecen suficiente tiempo frente a las piezas. ' +
      'Considere mejorar la señalización o reducir el tiempo de activación del sensor.',
    );
  }

  // Rule 3: Inactive pieces
  if (indicadores.por_pieza.length < 3 && indicadores.interacciones.total > 0) {
    recomendaciones.push(
      '### 🏛️ Piezas con baja actividad\n' +
      '**Prioridad: MEDIA**\n\n' +
      `Solo ${indicadores.por_pieza.length} de 3 piezas están generando interacciones. ` +
      'Revise la ubicación y el funcionamiento de los sensores de las piezas inactivas. ' +
      'Considere reorganizar el recorrido del museo para distribuir mejor el flujo de visitantes.',
    );
  }

  // Rule 4: Peak hour optimization
  if (indicadores.horas_pico.length > 0) {
    const horaPico = indicadores.horas_pico[0];
    recomendaciones.push(
      '### ⏰ Optimización de horarios\n' +
      '**Prioridad: BAJA**\n\n' +
      `La hora de mayor actividad es las ${horaPico.hora}:00 con ${horaPico.total} interacciones. ` +
      'Programe el mantenimiento y calibración de sensores fuera de las horas pico. ' +
      'Considere asignar más personal de seguridad durante estos horarios.',
    );
  }

  // Rule 5: Daily trends
  const promedio = parseFloat(indicadores.promedio_visitas_diarias);
  if (promedio > 0) {
    recomendaciones.push(
      '### 📈 Tendencia de visitas\n' +
      '**Prioridad: BAJA**\n\n' +
      `El promedio de visitas diarias es de ${promedio}. ` +
      'Monitoree esta métrica semanalmente para detectar cambios significativos. ' +
      'Un descenso sostenido podría indicar problemas con la experiencia del visitante.',
    );
  }

  // Default recommendation if no rules triggered
  if (recomendaciones.length === 0) {
    recomendaciones.push(
      '### ✅ Sistema operando con normalidad\n' +
      '**Prioridad: BAJA**\n\n' +
      'Los indicadores del periodo analizado no muestran anomalías significativas. ' +
      'Continue monitoreando las métricas de forma regular y asegúrese de que los sensores ' +
      'estén calibrados correctamente.',
    );
  }

  return recomendaciones.join('\n\n---\n\n');
}

module.exports = { calcularIndicadores, generarRecomendaciones };
