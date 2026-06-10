const request = require('supertest');
// Set a different port for testing to avoid collisions
process.env.PORT = 3001;
const { app, server, db } = require('../index');

describe('API Museo Integration Tests', () => {
  let authToken = '';

  afterAll((done) => {
    // Close the server and DB pool connection when tests finish
    server.close(() => {
      db.end(() => {
        done();
      });
    });
  });

  describe('Authentication endpoints', () => {
    test('POST /api/login - Fail with invalid credentials', async () => {
      const res = await request(app)
        .post('/api/login')
        .send({ usuario: 'non_existent_admin', password: 'wrongpassword' });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    test('POST /api/login - Success with correct credentials', async () => {
      const res = await request(app)
        .post('/api/login')
        .send({ usuario: 'admin', password: 'admin123' });

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('token');
      expect(res.body).toHaveProperty('nombre');
      authToken = res.body.token;
    });
  });

  describe('RFID Verification endpoints', () => {
    test('GET /api/verificar/:uid - Habilitado (or register dynamically)', async () => {
      // Let's first look up or register a dummy user to ensure the card works
      const testUid = 'ABCD9988';

      // Clear any existing test user with this UID
      await new Promise((resolve) => {
        db.query('DELETE FROM usuarios WHERE uid_tarjeta = ?', [testUid], () => resolve());
      });

      // Insert an enabled test user
      await new Promise((resolve) => {
        db.query(
          'INSERT INTO usuarios (nombre, uid_tarjeta, estado_habilitado) VALUES (?, ?, ?)',
          ['Test User', testUid, 1],
          () => resolve(),
        );
      });

      const res = await request(app).get(`/api/verificar/${testUid}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('acceso', true);
      expect(res.body).toHaveProperty('nombre', 'Test User');

      // Clean up after the test
      await new Promise((resolve) => {
        db.query('DELETE FROM usuarios WHERE uid_tarjeta = ?', [testUid], () => resolve());
      });
    });

    test('GET /api/verificar/:uid - Inhabilitado', async () => {
      const testUid = 'ABCD9999';

      // Insert a disabled test user
      await new Promise((resolve) => {
        db.query(
          'INSERT INTO usuarios (nombre, uid_tarjeta, estado_habilitado) VALUES (?, ?, ?)',
          ['Test User Disabled', testUid, 0],
          () => resolve(),
        );
      });

      const res = await request(app).get(`/api/verificar/${testUid}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('acceso', false);

      // Clean up after the test
      await new Promise((resolve) => {
        db.query('DELETE FROM usuarios WHERE uid_tarjeta = ?', [testUid], () => resolve());
      });
    });

    test('GET /api/verificar/:uid - Desconocido', async () => {
      const res = await request(app).get('/api/verificar/NON_EXISTENT_UID');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('acceso', false);
      expect(res.body.nombre).toBe('Desconocido');
    });
  });

  describe('Interactions endpoints', () => {
    test('POST /api/interacciones - Success logging interaction', async () => {
      const res = await request(app)
        .post('/api/interacciones')
        .send({
          sensor: 'ULTRASONIDO',
          pieza_id: 1,
          evento: 'Presencia detectada',
        });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('success', true);
      expect(res.body).toHaveProperty('id');
    });

    test('POST /api/interacciones - Fail validation on missing parameters', async () => {
      const res = await request(app)
        .post('/api/interacciones')
        .send({
          sensor: '',
          evento: '',
        });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error', 'Validation error');
    });
  });

  describe('Protected endpoints checks', () => {
    test('GET /api/usuarios - Fail without authorization token', async () => {
      const res = await request(app).get('/api/usuarios');
      expect(res.status).toBe(401);
    });

    test('GET /api/usuarios - Success with token', async () => {
      const res = await request(app)
        .get('/api/usuarios')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    test('GET /api/metricas/tendencia-visitas - Success with date query parameters', async () => {
      const res = await request(app)
        .get('/api/metricas/tendencia-visitas?fechaInicio=2026-05-01&fechaFin=2026-06-02')
        .set('Authorization', `Bearer ${authToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });
});
