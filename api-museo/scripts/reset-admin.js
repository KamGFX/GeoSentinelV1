/**
 * Crea o restablece el usuario administrador del panel.
 * Se adapta al esquema real de administradores.
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

const usuarioLogin = (process.argv[2] || 'admin').trim();
const passwordLogin = process.argv[3] || 'admin123';

function resolverColumnas(columnas) {
  const set = new Set(columnas.map((c) => c.toLowerCase()));
  const pick = (...opciones) => opciones.find((o) => set.has(o.toLowerCase()));
  return {
    user: pick('usuario', 'username', 'user', 'login'),
    pass: pick('password', 'contrasena', 'clave', 'pass'),
    name: pick('nombre', 'nombre_completo', 'name'),
  };
}

function esAutoIncrement(col) {
  return col.EXTRA && col.EXTRA.includes('auto_increment');
}

function esObligatoriaSinDefault(col) {
  if (esAutoIncrement(col)) return false;
  if (col.IS_NULLABLE === 'YES') return false;
  if (col.COLUMN_DEFAULT !== null) return false;
  return true;
}

async function obtenerColumnas(conn, database) {
  const [rows] = await conn.execute(
    `SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE, COLUMN_DEFAULT, EXTRA
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'administradores'
     ORDER BY ORDINAL_POSITION`,
    [database],
  );
  return rows;
}

function construirInsert(metaColumnas, map, usuario, hash) {
  const fields = [];
  const placeholders = [];
  const values = [];
  const usados = new Set();

  const agregar = (nombre, placeholder, valor) => {
    if (usados.has(nombre)) return;
    usados.add(nombre);
    fields.push(nombre);
    placeholders.push(placeholder);
    if (placeholder === '?') values.push(valor);
  };

  for (const col of metaColumnas) {
    if (esAutoIncrement(col)) continue;
    const n = col.COLUMN_NAME;
    const k = n.toLowerCase();

    if (n === map.user) agregar(n, '?', usuario);
    else if (n === map.pass) agregar(n, '?', hash);
    else if (k.includes('nombre') || k === 'name') agregar(n, '?', 'Administrador');
    else if (k.includes('creado') || k.includes('fecha') || k.includes('created')) {
      agregar(n, 'NOW()', null);
    }
  }

  for (const col of metaColumnas) {
    if (esAutoIncrement(col) || usados.has(col.COLUMN_NAME)) continue;
    if (!esObligatoriaSinDefault(col)) continue;

    const k = col.COLUMN_NAME.toLowerCase();
    if (k.includes('creado') || k.includes('fecha') || k.includes('created')) {
      agregar(col.COLUMN_NAME, 'NOW()', null);
    } else if (col.DATA_TYPE === 'tinyint' || col.DATA_TYPE === 'int') {
      agregar(col.COLUMN_NAME, '?', 1);
    } else {
      agregar(col.COLUMN_NAME, '?', 'Administrador');
    }
  }

  return { fields, placeholders, values };
}

async function main() {
  const database = process.env.DB_NAME || 'vitrinas_db';
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'admin',
    database,
  });

  console.log('Conectado a', database);

  let metaColumnas = await obtenerColumnas(conn, database);
  if (metaColumnas.length === 0) {
    await conn.execute(`
      CREATE TABLE administradores (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nombre VARCHAR(120) NOT NULL,
        usuario VARCHAR(60) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
    metaColumnas = await obtenerColumnas(conn, database);
  }

  const nombres = metaColumnas.map((c) => c.COLUMN_NAME);
  console.log('Columnas en administradores:', nombres.join(', '));

  const map = resolverColumnas(nombres);
  if (!map.user || !map.pass) {
    throw new Error(`Columnas usuario/password no encontradas. Actuales: ${nombres.join(', ')}`);
  }

  const hash = bcrypt.hashSync(passwordLogin, 10);
  const [existentes] = await conn.execute(
    `SELECT id FROM administradores WHERE \`${map.user}\` = ?`,
    [usuarioLogin],
  );

  if (existentes.length === 0) {
    const { fields, placeholders, values } = construirInsert(metaColumnas, map, usuarioLogin, hash);
    const sql = `INSERT INTO administradores (\`${fields.join('`, `')}\`) VALUES (${placeholders.join(', ')})`;
    await conn.execute(sql, values);
    console.log(`Usuario "${usuarioLogin}" creado.`);
  } else {
    const sets = [`\`${map.pass}\` = ?`];
    const values = [hash];

    for (const col of metaColumnas) {
      const k = col.COLUMN_NAME.toLowerCase();
      if (col.COLUMN_NAME === map.pass || col.COLUMN_NAME === map.user) continue;
      if (k.includes('nombre') || k === 'name') {
        sets.push(`\`${col.COLUMN_NAME}\` = ?`);
        values.push('Administrador');
      }
    }

    values.push(usuarioLogin);
    await conn.execute(
      `UPDATE administradores SET ${sets.join(', ')} WHERE \`${map.user}\` = ?`,
      values,
    );
    console.log(`Contrasena de "${usuarioLogin}" actualizada.`);
  }

  const [todos] = await conn.execute('SELECT * FROM administradores ORDER BY id');
  console.log('\nRegistros en administradores:');
  console.table(todos);

  console.log('\nInicia sesion en el panel con:');
  console.log(`  Usuario: ${usuarioLogin}`);
  console.log(`  Contrasena: ${passwordLogin}`);

  await conn.end();
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
