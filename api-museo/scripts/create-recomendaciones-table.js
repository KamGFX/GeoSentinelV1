'use strict';

require('dotenv').config();
const mysql = require('mysql2');

const db = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'admin',
  database: process.env.DB_NAME || 'vitrinas_db',
});

const sql = `
  CREATE TABLE IF NOT EXISTS recomendaciones (
    id INT AUTO_INCREMENT PRIMARY KEY,
    fecha_generacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    fecha_inicio_analisis DATE NOT NULL,
    fecha_fin_analisis DATE NOT NULL,
    texto_recomendacion TEXT NOT NULL,
    indicadores_json JSON NULL,
    aplicada TINYINT(1) DEFAULT 0
  )
`;

db.query(sql, (err) => {
  if (err) {
    console.error('[ERROR] No se pudo crear la tabla recomendaciones:', err.message);
    process.exit(1);
  }
  console.log('[OK] Tabla recomendaciones creada/verificada correctamente.');
  db.end();
});
