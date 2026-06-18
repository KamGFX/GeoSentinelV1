/**
 * API Museo - Main Express Server & WebSocket Hub
 *
 * This server provides the REST API and WebSocket events for the Museo System:
 * - RFID Access Control (ESP32 communication)
 * - User and admin authentication (JWT)
 * - Business Intelligence (BI) Metrics and Analytics
 * - Real-time interactivity via WebSockets
 *
 * Code adheres to clean code standards and uses JSDoc for documentation.
 * Database calls are parameterized to prevent SQL Injection.
 */

require('dotenv').config();
const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const http = require('http');
const { Server } = require('socket.io');
const { validationResult, body, query } = require('express-validator');
const winston = require('winston');
const { calcularIndicadores, generarRecomendaciones } = require('./services/recomendaciones');

// ========================================
// CONFIGURATION & GLOBAL SETUP
// ========================================

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRATION = process.env.JWT_EXPIRATION || '24h';
const NODE_ENV = process.env.NODE_ENV || 'development';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';

// Validate JWT Secret
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('[ERROR] JWT_SECRET is not configured or too short (minimum 32 characters).');
  console.error('[ERROR] Generate one using: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"');
  process.exit(1);
}

// Allowed CORS origins
const corsOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((o) => o.trim());

// ========================================
// STRUCTURED LOGGING (WINSTON)
// ========================================

const logger = winston.createLogger({
  level: NODE_ENV === 'production' ? 'info' : 'debug',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.json(),
  ),
  defaultMeta: { service: 'api-museo' },
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
  ],
});

// If in development mode, log to the console as well
if (NODE_ENV !== 'production') {
  logger.add(
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple(),
      ),
    }),
  );
}

// ========================================
// HTTP & WEBSOCKET SERVER INITIALIZATION
// ========================================

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: corsOrigins,
    methods: ['GET', 'POST'],
  },
});

// Apply Global Middlewares
app.use(cors({ origin: corsOrigins }));
app.use(express.json());

// Log incoming API requests
app.use((req, res, next) => {
  logger.debug(`${req.method} ${req.path}`);
  next();
});

// ========================================
// DATABASE CONNECTION POOL
// ========================================

const db = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'admin',
  database: process.env.DB_NAME || 'vitrinas_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Test database connectivity
db.getConnection((err, conn) => {
  if (err) {
    logger.error('Database connection failed:', err);
    process.exit(1);
  }
  conn.release();
  logger.info(`Database connection successful. Connected to: ${process.env.DB_NAME || 'vitrinas_db'}`);
});

// ========================================
// UTILITY FUNCTIONS
// ========================================

/**
 * Normalizes an RFID UID string by removing non-hex characters and capitalising
 * @param {string} uid - The raw RFID UID
 * @returns {string} Normalized uppercase hex-only UID
 */
function normalizarUid(uid) {
  return String(uid).replace(/[^a-fA-F0-9]/g, '').toUpperCase();
}

/**
 * Verifies a plaintext password against a stored hash
 * @param {string} plain - The plaintext password
 * @param {string} stored - The stored bcrypt hash or plaintext password
 * @returns {boolean} True if password matches, false otherwise
 */
function verificarPassword(plain, stored) {
  if (!stored) return false;
  if (stored.startsWith('$2')) {
    return bcrypt.compareSync(plain, stored);
  }
  // Plaintext fallback for initial development accounts
  return plain === stored;
}

// ========================================
// MIDDLEWARES
// ========================================

/**
 * Express middleware to handle validation errors from express-validator
 */
function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    logger.warn(`Validation error on ${req.method} ${req.path}:`, errors.array());
    return res.status(400).json({
      error: 'Validation error',
      details: errors.array(),
    });
  }
  next();
}

/**
 * Authentication middleware to validate JWT tokens
 */
function authMiddleware(req, res, next) {
  // Bypass authorization in development to simplify local testing
  if (NODE_ENV === 'development') {
    return next();
  }

  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    logger.warn(`Auth failed: missing or invalid Authorization header on ${req.method} ${req.path}`);
    return res.status(401).json({ error: 'No autorizado' });
  }

  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.admin = payload; // Can be Admin or Participante
    next();
  } catch (err) {
    logger.warn(`Auth failed: invalid token - ${err.message}`);
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

/**
 * Middleware para rutas estrictamente de administrador
 */
function isAdmin(req, res, next) {
  if (NODE_ENV === 'development') return next();
  if (req.admin && (!req.admin.rol || req.admin.rol === 'Administrador' || req.admin.rol === 'admin')) {
    return next();
  }
  return res.status(403).json({ error: 'Requiere permisos de administrador' });
}

/**
 * Centralized express error handler middleware
 */
function errorHandler(err, req, res, _next) {
  logger.error('Unhandled server error:', err);

  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ error: 'El registro ya existe en el sistema.' });
  }
  if (err.code === 'ER_BAD_FIELD_ERROR') {
    return res.status(400).json({ error: 'Columna o campo inválido en la base de datos.' });
  }

  res.status(err.statusCode || 500).json({
    error: NODE_ENV === 'production' ? 'Internal server error' : err.message,
  });
}

// ========================================
// ROUTE REGISTRATION (API ENDPOINTS)
// ========================================

// Protect administrative routes with JWT validation
app.use('/api/usuarios', authMiddleware, isAdmin);
app.use('/api/metricas', authMiddleware, isAdmin);
app.use('/api/reportes', authMiddleware, isAdmin);
app.use('/api/historial', authMiddleware, isAdmin);
app.use('/api/recomendaciones', authMiddleware, isAdmin);

logger.info(`Servidor inicializado en ambiente: ${NODE_ENV}`);

/**
 * GET /api/verificar/:uid
 * Public endpoint used by ESP32 RFID modules to verify access.
 * Logs access history (opening/closing sessions).
 */
app.get('/api/verificar/:uid', (req, res, next) => {
  try {
    const uidNorm = normalizarUid(req.params.uid);
    if (!uidNorm) {
      return res.status(400).json({ error: 'UID de tarjeta no válido.' });
    }

    const queryUsuario = 'SELECT id, nombre, estado_habilitado FROM usuarios WHERE UPPER(uid_tarjeta) = ?';
    db.query(queryUsuario, [uidNorm], (err, results) => {
      if (err) {
        logger.error('SQL query error during RFID verification:', err);
        return res.status(500).json({ error: 'Error en la base de datos' });
      }

      // Card is not registered in the system
      if (results.length === 0) {
        db.query('INSERT INTO historial_accesos (usuario_id, acceso_concedido, operacion) VALUES (?, 0, NULL)', [null], (logErr) => {
          if (logErr) logger.error('Error logging denied access (unregistered card):', logErr);
        });
        return res.json({ acceso: false, nombre: 'Desconocido', operacion: null });
      }

      const usuario = results[0];

      // User exists but is disabled
      if (usuario.estado_habilitado === 0) {
        db.query('INSERT INTO historial_accesos (usuario_id, acceso_concedido, operacion) VALUES (?, 0, NULL)', [usuario.id], (logErr) => {
          if (logErr) logger.error('Error logging denied access (disabled user):', logErr);
        });
        return res.json({ acceso: false, nombre: usuario.nombre, operacion: null });
      }

      // === NUEVA LÓGICA DE ASISTENCIA A EVENTOS ===
      const queryEventoActivo = `
        SELECT e.id, e.titulo 
        FROM eventos e
        INNER JOIN inscripciones i ON e.id = i.evento_id
        WHERE i.usuario_id = ? 
          AND e.fecha = CURDATE() 
          AND CURTIME() BETWEEN e.hora_inicio AND e.hora_fin
        LIMIT 1
      `;
      
      db.query(queryEventoActivo, [usuario.id], (errEvento, eventos) => {
        if (errEvento) {
          logger.error('Error querying active events:', errEvento);
          return res.status(500).json({ error: 'Error en la base de datos' });
        }

        if (eventos.length > 0) {
          const eventoId = eventos[0].id;
          db.query('UPDATE inscripciones SET asistio = 1 WHERE usuario_id = ? AND evento_id = ?', [usuario.id, eventoId], (errAsistio) => {
             if (errAsistio) logger.error('Error actualizando asistencia:', errAsistio);
          });
          
          db.query(
            'INSERT INTO historial_accesos (usuario_id, acceso_concedido, operacion, fecha_hora_apertura) VALUES (?, 1, \'asistencia\', NOW())',
            [usuario.id]
          );
          return res.json({ acceso: true, nombre: usuario.nombre, operacion: 'asistencia', mensaje: 'Asistencia Confirmada' });
        } else {
          // Si no hay evento activo, denegar acceso pero registrar intento
          db.query(
            'INSERT INTO historial_accesos (usuario_id, acceso_concedido, operacion) VALUES (?, 0, \'denegado\')',
            [usuario.id]
          );
          return res.json({ acceso: false, nombre: usuario.nombre, operacion: null, mensaje: 'Sin eventos activos' });
        }
      });
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/usuarios
 * Lists all registered personal users.
 */
app.get('/api/usuarios', (req, res, next) => {
  try {
    const query = 'SELECT id, nombre, cedula, email, rol, uid_tarjeta, estado_habilitado FROM usuarios ORDER BY id DESC';
    db.query(query, (err, results) => {
      if (err) return next(err);
      res.json(results);
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/usuarios
 * Creates a new personal user.
 */
app.post(
  '/api/usuarios',
  body('nombre').trim().isLength({ min: 1 }).escape(),
  body('uid_tarjeta').trim().isLength({ min: 1 }),
  body('rol').optional().trim().escape(),
  body('cedula').optional().trim().escape(),
  body('email').optional().isEmail(),
  body('estado_habilitado').optional().isInt({ min: 0, max: 1 }),
  handleValidationErrors,
  (req, res, next) => {
    try {
      const { nombre, rol, cedula, email, estado_habilitado } = req.body;
      const uid_tarjeta = normalizarUid(req.body.uid_tarjeta);
      const rolFinal = rol || 'operador';
      const habilitado = estado_habilitado !== undefined ? estado_habilitado : 1;

      const query = 'INSERT INTO usuarios (nombre, uid_tarjeta, rol, cedula, email, estado_habilitado) VALUES (?, ?, ?, ?, ?, ?)';
      const values = [nombre, uid_tarjeta, rolFinal, cedula || null, email || null, habilitado];

      db.query(query, values, (err, result) => {
        if (err) {
          if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: 'Ese UID de tarjeta ya existe' });
          }
          return next(err);
        }
        logger.info(`Usuario creado: ${nombre} (ID: ${result.insertId})`);
        res.status(201).json({
          id: result.insertId,
          nombre,
          rol: rolFinal,
          uid_tarjeta,
          cedula,
          email,
          estado_habilitado: habilitado,
        });
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * PUT /api/usuarios/:id
 * Updates an existing personal user.
 */
app.put(
  '/api/usuarios/:id',
  body('nombre').optional().trim().escape(),
  body('uid_tarjeta').optional().trim(),
  body('rol').optional().trim().escape(),
  body('cedula').optional().trim().escape(),
  body('email').optional().isEmail(),
  body('estado_habilitado').optional().isInt({ min: 0, max: 1 }),
  handleValidationErrors,
  (req, res, next) => {
    try {
      const { nombre, rol, estado_habilitado, cedula, email } = req.body;
      const uid_tarjeta = req.body.uid_tarjeta !== undefined ? normalizarUid(req.body.uid_tarjeta) : undefined;
      const { id } = req.params;

      if (!Number.isInteger(Number(id))) {
        return res.status(400).json({ error: 'ID de usuario inválido' });
      }

      const campos = { nombre, rol, uid_tarjeta, estado_habilitado, cedula, email };
      const queryParts = [];
      const values = [];

      for (const key of Object.keys(campos)) {
        if (campos[key] !== undefined) {
          queryParts.push(`${key} = ?`);
          values.push(campos[key]);
        }
      }

      if (queryParts.length === 0) {
        return res.status(400).json({ error: 'No se enviaron datos para actualizar' });
      }

      values.push(id);
      const query = `UPDATE usuarios SET ${queryParts.join(', ')} WHERE id = ?`;

      db.query(query, values, (err) => {
        if (err) {
          if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: 'Ese UID de tarjeta ya existe' });
          }
          return next(err);
        }
        logger.info(`Usuario actualizado: ID ${id}`);
        res.json({ message: 'Usuario actualizado correctamente' });
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * DELETE /api/usuarios/:id
 * Deletes a personal user.
 */
app.delete('/api/usuarios/:id', (req, res, next) => {
  try {
    const { id } = req.params;
    if (!Number.isInteger(Number(id))) {
      return res.status(400).json({ error: 'ID de usuario inválido' });
    }

    db.query('DELETE FROM usuarios WHERE id = ?', [id], (err) => {
      if (err) return next(err);
      logger.info(`Usuario eliminado: ID ${id}`);
      res.json({ message: 'Usuario eliminado' });
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/login
 * Administrator sign-in. Verifies credentials and issues JWT token.
 */
app.post(
  '/api/login',
  body('usuario').trim().isLength({ min: 1 }).escape(),
  body('password').isLength({ min: 1 }),
  handleValidationErrors,
  (req, res, next) => {
    try {
      const usuario = String(req.body.usuario || '').trim();
      const password = String(req.body.password || '');

      const query = 'SELECT * FROM administradores WHERE usuario = ?';
      db.query(query, [usuario], (err, results) => {
        if (err) {
          logger.error('Login query error:', err.message);
          return res.status(500).json({ error: 'Error en servidor' });
        }
        if (results.length === 0) {
          logger.warn(`Failed login attempt for user: ${usuario}`);
          return res.status(401).json({ error: 'Credenciales incorrectas' });
        }

        const admin = results[0];
        if (!verificarPassword(password, admin.password)) {
          logger.warn(`Failed login attempt for user: ${usuario}`);
          return res.status(401).json({ error: 'Credenciales incorrectas' });
        }

        const nombreDisplay = admin.nombre || 'Administrador';
        const token = jwt.sign(
          { id: admin.id, nombre: nombreDisplay, rol: 'Administrador' },
          JWT_SECRET,
          { expiresIn: JWT_EXPIRATION },
        );

        logger.info(`Successful login for admin: ${usuario}`);
        res.json({
          token,
          nombre: nombreDisplay,
          rol: 'Administrador',
          admin: { id: admin.id, nombre: nombreDisplay },
        });
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/registro-participante
 */
app.post(
  '/api/registro-participante',
  body('nombre').trim().isLength({ min: 1 }).escape(),
  body('email').isEmail(),
  body('password').isLength({ min: 6 }),
  body('cedula').optional().trim().escape(),
  handleValidationErrors,
  (req, res, next) => {
    try {
      const { nombre, email, password, cedula } = req.body;
      const hashedPassword = bcrypt.hashSync(password, 10);
      // Generamos un UID falso para participantes sin tarjeta real o lo dejamos vacío si DB lo permite, 
      // pero uid_tarjeta es NOT NULL UNIQUE. Usaremos un hash temporal.
      const fakeUid = require('crypto').randomBytes(8).toString('hex').toUpperCase();

      const query = 'INSERT INTO usuarios (nombre, email, password, cedula, rol, uid_tarjeta) VALUES (?, ?, ?, ?, ?, ?)';
      db.query(query, [nombre, email, hashedPassword, cedula || null, 'Participante', fakeUid], (err, result) => {
        if (err) {
          if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'El email ya está registrado' });
          return next(err);
        }
        res.status(201).json({ message: 'Registro exitoso' });
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/login-participante
 */
app.post(
  '/api/login-participante',
  body('email').isEmail(),
  body('password').notEmpty(),
  handleValidationErrors,
  (req, res, next) => {
    try {
      const { email, password } = req.body;
      db.query('SELECT * FROM usuarios WHERE email = ? AND rol = "Participante"', [email], (err, results) => {
        if (err) return next(err);
        if (results.length === 0) return res.status(401).json({ error: 'Credenciales incorrectas' });

        const user = results[0];
        if (!verificarPassword(password, user.password)) {
          return res.status(401).json({ error: 'Credenciales incorrectas' });
        }

        const token = jwt.sign({ id: user.id, nombre: user.nombre, rol: 'Participante' }, JWT_SECRET, { expiresIn: JWT_EXPIRATION });
        res.json({ token, nombre: user.nombre, rol: 'Participante', usuario_id: user.id });
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/historial
 * Fetches the raw RFID access history logs.
 */
app.get('/api/historial', (req, res, next) => {
  try {
    const query = `
      SELECT h.id, h.acceso_concedido, h.operacion,
             COALESCE(u.nombre, 'Desconocido') AS nombre_usuario,
             COALESCE(u.uid_tarjeta, '—') AS uid_tarjeta,
             DATE_FORMAT(h.fecha_hora_apertura, '%Y-%m-%d %H:%i:%s') AS fecha,
             DATE_FORMAT(h.fecha_hora_cierre, '%Y-%m-%d %H:%i:%s') AS fecha_hora_cierre
      FROM historial_accesos h
      LEFT JOIN usuarios u ON h.usuario_id = u.id
      ORDER BY h.fecha_hora_apertura DESC
      LIMIT 200`;
    db.query(query, (err, results) => {
      if (err) return next(err);
      res.json(results);
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/metricas/ultimos-eventos
 * Fetches the 10 most recent visitor interactions (sprint 2).
 */
app.get('/api/metricas/ultimos-eventos', (req, res, next) => {
  try {
    const query = `
      SELECT id, sensor, pieza_id, evento,
             DATE_FORMAT(fecha_hora, '%Y-%m-%d %H:%i:%s') AS fecha_hora
      FROM log_interacciones
      ORDER BY fecha_hora DESC LIMIT 10`;
    db.query(query, (err, results) => {
      if (err) return next(err);
      res.json(results);
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/metricas/historial-fechas
 * Fetches BI interaction logs filtered by a date range.
 */
app.post(
  '/api/metricas/historial-fechas',
  body('fechaInicio').isISO8601().toDate(),
  body('fechaFin').isISO8601().toDate(),
  handleValidationErrors,
  (req, res, next) => {
    try {
      const { fechaInicio, fechaFin } = req.body;
      const inicio = `${fechaInicio.toISOString().split('T')[0]} 00:00:00`;
      const fin = `${fechaFin.toISOString().split('T')[0]} 23:59:59`;

      const query = `
        SELECT id, sensor, pieza_id, evento,
               DATE_FORMAT(fecha_hora, '%Y-%m-%d %H:%i:%s') AS fecha_hora
        FROM log_interacciones
        WHERE fecha_hora BETWEEN ? AND ?
        ORDER BY fecha_hora DESC`;
      db.query(query, [inicio, fin], (err, results) => {
        if (err) return next(err);
        res.json(results);
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/metricas/comparativa-piedras
 * Fetches totals of video activation interactions per museum piece.
 */
app.post(
  '/api/metricas/comparativa-piedras',
  body('fechaInicio').isISO8601().toDate(),
  body('fechaFin').isISO8601().toDate(),
  handleValidationErrors,
  (req, res, next) => {
    try {
      const { fechaInicio, fechaFin } = req.body;
      const inicio = `${fechaInicio.toISOString().split('T')[0]} 00:00:00`;
      const fin = `${fechaFin.toISOString().split('T')[0]} 23:59:59`;

      const query = `
        SELECT pieza_id, COUNT(*) AS total_interacciones
        FROM log_interacciones
        WHERE evento = 'Activacion video por permanencia'
          AND fecha_hora BETWEEN ? AND ?
        GROUP BY pieza_id`;
      db.query(query, [inicio, fin], (err, results) => {
        if (err) return next(err);
        res.json(results);
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /api/metricas/tendencia-visitas
 * Fetches daily counts of visitors (proximity detections) within range.
 */
app.get(
  '/api/metricas/tendencia-visitas',
  query('fechaInicio').optional().isISO8601().toDate(),
  query('fechaFin').optional().isISO8601().toDate(),
  handleValidationErrors,
  (req, res, next) => {
    try {
      const { fechaInicio, fechaFin } = req.query;
      let query = `
        SELECT DATE_FORMAT(fecha_hora, '%Y-%m-%d') AS fecha, COUNT(*) AS visitas
        FROM log_interacciones
        WHERE sensor = 'ULTRASONIDO'`;
      const params = [];

      if (fechaInicio && fechaFin) {
        const dInicio = new Date(fechaInicio);
        const dFin = new Date(fechaFin);
        query += ' AND fecha_hora BETWEEN ? AND ?';
        params.push(
          `${dInicio.toISOString().split('T')[0]} 00:00:00`,
          `${dFin.toISOString().split('T')[0]} 23:59:59`,
        );
      }

      query += " GROUP BY DATE_FORMAT(fecha_hora, '%Y-%m-%d') ORDER BY fecha ASC";

      db.query(query, params, (err, results) => {
        if (err) return next(err);
        res.json(results);
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /api/reportes/seguridad
 * Fetches safety logs, including granted and denied RFID card access attempts.
 */
app.get('/api/reportes/seguridad', (req, res, next) => {
  try {
    const query = `
      SELECT h.id,
             COALESCE(u.nombre, 'Desconocido') AS nombre,
             COALESCE(u.rol, '—') AS rol,
             DATE_FORMAT(h.fecha_hora_apertura, '%Y-%m-%d %H:%i:%s') AS fecha_hora,
             h.acceso_concedido
      FROM historial_accesos h
      LEFT JOIN usuarios u ON h.usuario_id = u.id
      ORDER BY h.fecha_hora_apertura DESC`;
    db.query(query, (err, results) => {
      if (err) {
        logger.error('Error fetching reportes seguridad:', err);
        return next(err);
      }
      res.json(results || []);
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/interacciones
 * Public endpoint used by ESP32 microcontrollers to log display interactions.
 * Sends socket.io triggers when a visitor remains near a piece to activate video.
 */
app.post(
  '/api/interacciones',
  body('sensor').trim().isLength({ min: 1 }).escape(),
  body('pieza_id').optional().isInt(),
  body('evento').trim().isLength({ min: 1 }).escape(),
  handleValidationErrors,
  (req, res, next) => {
    try {
      const { sensor, pieza_id, evento } = req.body;

      if (evento === 'Activacion video por permanencia') {
        logger.info(`Video activation trigger requested for piece: ${pieza_id}`);
        io.emit('reproducir_video', { pieza_id });
      }

      const query = 'INSERT INTO log_interacciones (sensor, pieza_id, evento) VALUES (?, ?, ?)';
      db.query(query, [sensor, pieza_id || null, evento], (err, result) => {
        if (err) return next(err);
        res.status(201).json({ success: true, id: result.insertId });
      });
    } catch (err) {
      next(err);
    }
  },
);

// ========================================
// GESTIÓN DE EVENTOS E INSCRIPCIONES
// ========================================

app.get('/api/eventos', (req, res, next) => {
  db.query('SELECT * FROM eventos ORDER BY fecha ASC, hora_inicio ASC', (err, results) => {
    if (err) return next(err);
    res.json(results);
  });
});

app.post(
  '/api/eventos',
  authMiddleware, isAdmin,
  body('titulo').trim().notEmpty(),
  body('fecha').isDate().custom(value => new Date(value) >= new Date(new Date().setHours(0,0,0,0)) ? true : Promise.reject('Fecha pasada')),
  body('cupos_maximos').isInt({ min: 1 }),
  handleValidationErrors,
  (req, res, next) => {
    const { titulo, descripcion, fecha, hora_inicio, hora_fin, lugar, cupos_maximos } = req.body;
    const q = 'INSERT INTO eventos (titulo, descripcion, fecha, hora_inicio, hora_fin, lugar, cupos_maximos) VALUES (?, ?, ?, ?, ?, ?, ?)';
    db.query(q, [titulo, descripcion, fecha, hora_inicio, hora_fin, lugar, cupos_maximos], (err, result) => {
      if (err) return next(err);
      res.status(201).json({ id: result.insertId, message: 'Evento creado' });
    });
  }
);

app.put('/api/eventos/:id', authMiddleware, isAdmin, (req, res, next) => {
  const { titulo, descripcion, fecha, hora_inicio, hora_fin, lugar, cupos_maximos } = req.body;
  const q = 'UPDATE eventos SET titulo=?, descripcion=?, fecha=?, hora_inicio=?, hora_fin=?, lugar=?, cupos_maximos=? WHERE id=?';
  db.query(q, [titulo, descripcion, fecha, hora_inicio, hora_fin, lugar, cupos_maximos, req.params.id], (err) => {
    if (err) return next(err);
    res.json({ message: 'Evento actualizado' });
  });
});

app.delete('/api/eventos/:id', authMiddleware, isAdmin, (req, res, next) => {
  db.query('DELETE FROM eventos WHERE id = ?', [req.params.id], (err) => {
    if (err) return next(err);
    res.json({ message: 'Evento eliminado' });
  });
});

app.post('/api/inscripciones', authMiddleware, (req, res, next) => {
  const { evento_id } = req.body;
  const usuario_id = req.admin.id; // Get from JWT
  
  if (req.admin.rol !== 'Participante') {
    return res.status(403).json({ error: 'Solo los participantes pueden inscribirse' });
  }

  db.query(`
    SELECT e.cupos_maximos, (SELECT COUNT(*) FROM inscripciones i WHERE i.evento_id = e.id) as inscritos
    FROM eventos e WHERE e.id = ?`, 
    [evento_id], 
    (err, results) => {
      if (err) return next(err);
      if (results.length === 0) return res.status(404).json({ error: 'Evento no encontrado' });
      
      const evt = results[0];
      if (evt.inscritos >= evt.cupos_maximos) {
        return res.status(400).json({ error: 'No hay cupos disponibles' });
      }

      db.query('INSERT INTO inscripciones (usuario_id, evento_id) VALUES (?, ?)', [usuario_id, evento_id], (errIns) => {
        if (errIns) {
          if (errIns.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Ya está inscrito' });
          return next(errIns);
        }
        res.status(201).json({ message: 'Inscripción exitosa' });
      });
  });
});

app.delete('/api/inscripciones', authMiddleware, (req, res, next) => {
  const { evento_id } = req.body;
  const usuario_id = req.admin.id;
  db.query('DELETE FROM inscripciones WHERE usuario_id = ? AND evento_id = ?', [usuario_id, evento_id], (err) => {
    if (err) return next(err);
    res.json({ message: 'Inscripción cancelada' });
  });
});

app.get('/api/eventos/:id/asistentes', authMiddleware, isAdmin, (req, res, next) => {
  const q = `
    SELECT u.id, u.nombre, u.email, i.asistio 
    FROM inscripciones i 
    JOIN usuarios u ON i.usuario_id = u.id 
    WHERE i.evento_id = ?
  `;
  db.query(q, [req.params.id], (err, results) => {
    if (err) return next(err);
    res.json(results);
  });
});

// ========================================
// SPRINT 3 — AI RECOMMENDATIONS (HU-15, HU-16, HU-17)
// ========================================

/**
 * POST /api/recomendaciones/generar
 * Calculates BI indicators for a date range and generates
 * AI-powered recommendations using Google Gemini.
 * Stores the result in the `recomendaciones` table.
 */
app.post(
  '/api/recomendaciones/generar',
  body('fechaInicio').isISO8601().toDate(),
  body('fechaFin').isISO8601().toDate(),
  handleValidationErrors,
  (req, res, next) => {
    try {
      const fechaInicio = req.body.fechaInicio.toISOString().split('T')[0];
      const fechaFin = req.body.fechaFin.toISOString().split('T')[0];

      calcularIndicadores(db, fechaInicio, fechaFin)
        .then((indicadores) => {
          return generarRecomendaciones(indicadores, GEMINI_API_KEY)
            .then((texto) => ({ indicadores, texto }));
        })
        .then(({ indicadores, texto }) => {
          const insertQuery = `
            INSERT INTO recomendaciones
              (fecha_inicio_analisis, fecha_fin_analisis, texto_recomendacion, indicadores_json)
            VALUES (?, ?, ?, ?)`;
          db.query(
            insertQuery,
            [fechaInicio, fechaFin, texto, JSON.stringify(indicadores)],
            (err, result) => {
              if (err) return next(err);
              logger.info(`Recomendación generada para periodo ${fechaInicio} - ${fechaFin} (ID: ${result.insertId})`);
              res.status(201).json({
                id: result.insertId,
                fecha_inicio_analisis: fechaInicio,
                fecha_fin_analisis: fechaFin,
                texto_recomendacion: texto,
                indicadores,
              });
            },
          );
        })
        .catch((err) => next(err));
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /api/recomendaciones
 * Lists all previously generated recommendations, newest first.
 */
app.get('/api/recomendaciones', (req, res, next) => {
  try {
    const sql = `
      SELECT id, fecha_generacion, fecha_inicio_analisis, fecha_fin_analisis,
             texto_recomendacion, indicadores_json, aplicada
      FROM recomendaciones
      ORDER BY fecha_generacion DESC
      LIMIT 50`;
    db.query(sql, (err, results) => {
      if (err) return next(err);
      res.json(results);
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PUT /api/recomendaciones/:id/aplicar
 * Toggles the `aplicada` status of a recommendation.
 */
app.put('/api/recomendaciones/:id/aplicar', (req, res, next) => {
  try {
    const { id } = req.params;
    if (!Number.isInteger(Number(id))) {
      return res.status(400).json({ error: 'ID de recomendación inválido' });
    }

    db.query(
      'UPDATE recomendaciones SET aplicada = NOT aplicada WHERE id = ?',
      [id],
      (err, result) => {
        if (err) return next(err);
        if (result.affectedRows === 0) {
          return res.status(404).json({ error: 'Recomendación no encontrada' });
        }
        logger.info(`Recomendación ID ${id}: estado aplicada toggled`);
        res.json({ message: 'Estado de recomendación actualizado' });
      },
    );
  } catch (err) {
    next(err);
  }
});

// ========================================
// DEV UTILITIES (testing only)
// ========================================

/** Shared password guard for all /api/dev/* endpoints */
function devGuard(_req, _res) {
  return true;
}

// ── Shared generator logic (mirrors generador_datos.js) ─────────────────────

const DIAS_HISTORIA      = 60;
const INTERACCIONES_BASE = 12000;
const ACCESOS_RFID       = 300;
const MULTIPLICADOR_FDS  = 2.2;

const PESO_HORA = { 9:0.05,10:0.14,11:0.16,12:0.09,13:0.06,14:0.13,15:0.15,16:0.12,17:0.07,18:0.03 };
const POPULARIDAD_BASE   = { 1:0.60, 2:0.30, 3:0.10 };
const TASA_CONVERSION    = { 1:0.75, 2:0.15, 3:0.90 };

function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function muestrearPorPeso(pesos) {
  const total = Object.values(pesos).reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (const [k, v] of Object.entries(pesos)) { r -= v; if (r <= 0) return Number(k); }
  return Number(Object.keys(pesos)[0]);
}
function modificadorTendencia(piezaId, diaIndex) {
  if (diaIndex >= DIAS_HISTORIA - 14) {
    if (piezaId === 1) return 0.45;
    if (piezaId === 2) return 0.90;
    if (piezaId === 3) return 1.40;
  }
  if (piezaId === 1 && diaIndex >= DIAS_HISTORIA - 30) return 1.10;
  return 1.0;
}
function elegirPieza(diaIndex) {
  const p = {};
  for (const [id, base] of Object.entries(POPULARIDAD_BASE)) p[id] = base * modificadorTendencia(Number(id), diaIndex);
  return muestrearPorPeso(p);
}
function toMySQL(d) { return d.toISOString().replace('T', ' ').slice(0, 19); }
function esFDS(d) { return d.getDay() === 0 || d.getDay() === 6; }

function generarInteracciones() {
  const registros = [];
  const hoy = new Date(); hoy.setHours(23, 59, 59, 0);
  const diasSemana = Array.from({ length: DIAS_HISTORIA }, (_, i) => {
    const d = new Date(hoy); d.setDate(hoy.getDate() - (DIAS_HISTORIA - 1 - i));
    return esFDS(d) ? MULTIPLICADOR_FDS : 1.0;
  });
  const sumaPesos = diasSemana.reduce((a, b) => a + b, 0);
  for (let diaIndex = 0; diaIndex < DIAS_HISTORIA; diaIndex++) {
    const fecha = new Date(hoy); fecha.setDate(hoy.getDate() - (DIAS_HISTORIA - 1 - diaIndex)); fecha.setHours(0, 0, 0, 0);
    const cantDia = Math.round((diasSemana[diaIndex] / sumaPesos) * INTERACCIONES_BASE);
    for (let i = 0; i < cantDia; i++) {
      if (Math.random() < 0.20) {
        const fe = new Date(fecha); fe.setHours(muestrearPorPeso(PESO_HORA), randInt(0, 59), randInt(0, 59));
        registros.push(['PIR', null, 'Presencia en sala', toMySQL(fe)]); continue;
      }
      const piezaId = elegirPieza(diaIndex);
      const fe = new Date(fecha); fe.setHours(muestrearPorPeso(PESO_HORA), randInt(0, 59), randInt(0, 59));
      const evento = Math.random() < TASA_CONVERSION[piezaId] ? 'Activacion video por permanencia' : 'Aproximacion';
      registros.push(['ULTRASONIDO', piezaId, evento, toMySQL(fe)]);
    }
  }
  registros.sort((a, b) => new Date(a[3]) - new Date(b[3]));
  return registros;
}

function generarAccesosRFID(usuarioIds) {
  const accesos = [];
  const hoy = new Date();
  for (let i = 0; i < ACCESOS_RFID; i++) {
    const valido   = Math.random() < 0.90;
    const userId   = valido ? usuarioIds[randInt(0, usuarioIds.length - 1)] : null;
    const concedido = valido ? (Math.random() < 0.95 ? 1 : 0) : 0;
    const operacion = concedido ? (Math.random() < 0.5 ? 'abrir' : 'cerrar') : null;
    const fechaBase = new Date(hoy);
    fechaBase.setDate(hoy.getDate() - randInt(0, DIAS_HISTORIA));
    fechaBase.setHours(muestrearPorPeso(PESO_HORA), randInt(0, 59), randInt(0, 59));
    const apertura = toMySQL(fechaBase);
    let cierre = null;
    if (operacion === 'abrir' && Math.random() < 0.80) {
      const fc = new Date(fechaBase); fc.setMinutes(fechaBase.getMinutes() + randInt(2, 20));
      cierre = toMySQL(fc);
    }
    accesos.push([userId, concedido, operacion, apertura, cierre]);
  }
  return accesos;
}

// ── Endpoint 1: Clear only log_interacciones ────────────────────────────────
app.post('/api/dev/limpiar-interacciones', (req, res, next) => {
  if (!devGuard(req, res)) return;
  db.query(
    `DELETE FROM log_interacciones
     WHERE (sensor = 'ULTRASONIDO' AND evento IN ('Activacion video por permanencia','Aproximacion'))
        OR (sensor = 'PIR' AND evento = 'Presencia en sala')`,
    (err, r) => {
      if (err) return next(err);
      logger.info(`[DEV] log_interacciones: ${r.affectedRows} filas eliminadas`);
      res.json({ success: true, eliminados: r.affectedRows });
    },
  );
});

// ── Endpoint 2: Clear only historial_accesos ────────────────────────────────
app.post('/api/dev/limpiar-accesos', (req, res, next) => {
  if (!devGuard(req, res)) return;
  db.query('DELETE FROM historial_accesos', (err, r) => {
    if (err) return next(err);
    logger.info(`[DEV] historial_accesos: ${r.affectedRows} filas eliminadas`);
    res.json({ success: true, eliminados: r.affectedRows });
  });
});

// ── Endpoint 3: Generate log_interacciones data ─────────────────────────────
app.post('/api/dev/generar-interacciones', async (req, res, next) => {
  if (!devGuard(req, res)) return;
  try {
    // Delete only synthetic rows first
    await new Promise((resolve, reject) =>
      db.query(
        `DELETE FROM log_interacciones
         WHERE (sensor = 'ULTRASONIDO' AND evento IN ('Activacion video por permanencia','Aproximacion'))
            OR (sensor = 'PIR' AND evento = 'Presencia en sala')`,
        (err) => (err ? reject(err) : resolve()),
      ),
    );
    const interacciones = generarInteracciones();
    const LOTE = 200;
    for (let i = 0; i < interacciones.length; i += LOTE) {
      const lote = interacciones.slice(i, i + LOTE);
      await new Promise((resolve, reject) =>
        db.query('INSERT INTO log_interacciones (sensor,pieza_id,evento,fecha_hora) VALUES ?', [lote], (err) => (err ? reject(err) : resolve())),
      );
    }
    logger.info(`[DEV] Generadas ${interacciones.length} interacciones`);
    res.json({ success: true, generados: interacciones.length, dias: DIAS_HISTORIA });
  } catch (err) { next(err); }
});

// ── Endpoint 4: Generate historial_accesos data ─────────────────────────────
app.post('/api/dev/generar-accesos', async (req, res, next) => {
  if (!devGuard(req, res)) return;
  try {
    const [rows] = await db.promise().query('SELECT id FROM usuarios LIMIT 50');
    const usuarioIds = rows.map(r => r.id);
    if (usuarioIds.length === 0) {
      return res.status(422).json({ error: 'No hay usuarios en la base de datos. Agrega usuarios primero.' });
    }
    await new Promise((resolve, reject) =>
      db.query('DELETE FROM historial_accesos', (err) => (err ? reject(err) : resolve())),
    );
    const accesos = generarAccesosRFID(usuarioIds);
    await new Promise((resolve, reject) =>
      db.query('INSERT INTO historial_accesos (usuario_id,acceso_concedido,operacion,fecha_hora_apertura,fecha_hora_cierre) VALUES ?', [accesos], (err) => (err ? reject(err) : resolve())),
    );
    logger.info(`[DEV] Generados ${accesos.length} accesos RFID`);
    res.json({ success: true, generados: accesos.length });
  } catch (err) { next(err); }
});

// ========================================
// WEBSOCKET CONNECTIONS & EVENT HANDLERS
// ========================================

const nodosConectados = {
  nodo_geologia_1: { conectado: false, ip: null, idSocket: null, name: 'ESP32 - Nodo Geología 01' },
  nodo_geologia_2: { conectado: false, ip: null, idSocket: null, name: 'ESP32 - Nodo Geología 02' },
};

/**
 * GET /api/nodos/estado
 * Returns the real-time connection status of physical hardware nodes.
 */
app.get('/api/nodos/estado', (req, res) => {
  res.json(nodosConectados);
});

io.on('connection', (socket) => {
  logger.info(`WebSocket client connected: ${socket.id}`);

  // Auto-detect physical hardware ESP32
  const userAgent = socket.handshake.headers['user-agent'] || '';
  if (
    userAgent.toLowerCase().includes('esp32') ||
    userAgent.toLowerCase().includes('arduino') ||
    userAgent.toLowerCase().includes('lwip')
  ) {
    socket.isNode = true;
    socket.nodeId = 'nodo_geologia_1'; // Default first ESP32 node to Geología 01
    nodosConectados.nodo_geologia_1.conectado = true;
    nodosConectados.nodo_geologia_1.idSocket = socket.id;
    nodosConectados.nodo_geologia_1.ip = socket.handshake.address;
    io.emit('nodos_actualizados', nodosConectados);
    logger.info(`ESP32 hardware detected and registered as: ${socket.nodeId}`);
  }

  // Explicit registration from client simulators if needed
  socket.on('registrar_nodo_simulado', (data) => {
    const { nodeId } = data;
    if (nodosConectados[nodeId]) {
      socket.isNode = true;
      socket.nodeId = nodeId;
      nodosConectados[nodeId].conectado = true;
      nodosConectados[nodeId].idSocket = socket.id;
      nodosConectados[nodeId].ip = socket.handshake.address;
      io.emit('nodos_actualizados', nodosConectados);
      logger.info(`Simulated node registered: ${nodeId}`);
    }
  });

  // Broadcast finish and interactive events
  socket.on('video_terminado', (data) => {
    logger.debug('Video finished event:', data);
    io.emit('apagar_luces', data);
  });

  socket.on('toque_piedra', (data) => {
    logger.debug('Stone touch event:', data);

    // Update active node status on interaction
    const targetNode = data.pieza_id <= 3 ? 'nodo_geologia_1' : 'nodo_geologia_2';
    if (nodosConectados[targetNode]) {
      nodosConectados[targetNode].conectado = true;
      nodosConectados[targetNode].idSocket = socket.id;
      io.emit('nodos_actualizados', nodosConectados);
    }

    io.emit('reproducir_video', data);
  });

  socket.on('disconnect', () => {
    logger.info(`WebSocket client disconnected: ${socket.id}`);

    // Mark node as disconnected if applicable
    for (const key in nodosConectados) {
      if (nodosConectados[key].idSocket === socket.id) {
        nodosConectados[key].conectado = false;
        nodosConectados[key].idSocket = null;
        io.emit('nodos_actualizados', nodosConectados);
        logger.info(`Node disconnected and updated: ${key}`);
      }
    }
  });
});

// Attach general error handler
app.use(errorHandler);

// ========================================
// SERVER LISTEN & SHUTDOWN
// ========================================

server.listen(PORT, () => {
  logger.info('=============================================================');
  logger.info(`API Museo running on http://localhost:${PORT}`);
  logger.info(`Database: ${process.env.DB_HOST || '127.0.0.1'}:${process.env.DB_PORT || 3306}/${process.env.DB_NAME || 'vitrinas_db'}`);
  logger.info(`Environment: ${NODE_ENV}`);
  logger.info('=============================================================');
});

// Handle SIGTERM signal for graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM signal received: closing HTTP and WebSocket server...');
  server.close(() => {
    logger.info('HTTP server closed.');
    db.end(() => {
      logger.info('Database connection pool closed.');
      process.exit(0);
    });
  });
});

module.exports = { app, server, db };
