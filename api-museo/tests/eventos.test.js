const request = require('supertest');
const jwt = require('jsonwebtoken');
process.env.PORT = 3003;
const { app, server, db } = require('../index');

describe('Eventos & Inscripciones Tests', () => {
  let adminToken = '';
  let participanteToken = '';
  let eventoPruebaId = null;

  beforeAll((done) => {
    // Generate valid tokens directly for testing bypass
    const secret = process.env.JWT_SECRET || 'dev_secret_key_12345';
    adminToken = jwt.sign({ id: 1, usuario: 'admin', rol: 'Administrador' }, secret, { expiresIn: '1h' });
    participanteToken = jwt.sign({ id: 2, usuario: 'participante_test', rol: 'Participante' }, secret, { expiresIn: '1h' });
    
    // Clear test events
    db.query("DELETE FROM eventos WHERE titulo = 'Evento Stress Test'", () => done());
  });

  afterAll((done) => {
    if (eventoPruebaId) {
      db.query("DELETE FROM eventos WHERE id = ?", [eventoPruebaId], () => {
        server.close(() => { db.end(done); });
      });
    } else {
      server.close(() => { db.end(done); });
    }
  });

  test('a) Registrar un evento como Administrador', async () => {
    const res = await request(app)
      .post('/api/eventos')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        titulo: 'Evento Stress Test',
        descripcion: 'Test QA',
        fecha: new Date(Date.now() + 86400000).toISOString().split('T')[0],
        hora_inicio: '10:00:00',
        hora_fin: '12:00:00',
        lugar: 'Virtual',
        cupos_maximos: 1
      });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    eventoPruebaId = res.body.id;
  });

  test('b) Evitar que un Participante cree un evento (Middleware de roles)', async () => {
    const res = await request(app)
      .post('/api/eventos')
      .set('Authorization', `Bearer ${participanteToken}`)
      .send({
        titulo: 'Hack',
        descripcion: 'Hack',
        fecha: '2030-01-01',
        hora_inicio: '10:00:00',
        hora_fin: '11:00:00',
        lugar: 'Hack',
        cupos_maximos: 10
      });

    expect(res.status).toBe(403);
    expect(res.body.error).toBe('Requiere permisos de administrador');
  });

  test('c.1) Inscribirse a un evento con cupos exitosamente', async () => {
    const res = await request(app)
      .post('/api/inscripciones')
      .set('Authorization', `Bearer ${participanteToken}`)
      .send({ evento_id: eventoPruebaId });

    expect(res.status).toBe(201);
    expect(res.body.message).toBe('Inscripción exitosa');
  });

  test('c.2) Intentar inscribirse a un evento sin cupos (retorna 400)', async () => {
    // Creamos un segundo participante falso para agotar el cupo
    const secret = process.env.JWT_SECRET || 'dev_secret_key_12345';
    const lateParticipanteToken = jwt.sign({ id: 3, usuario: 'tarde', rol: 'Participante' }, secret, { expiresIn: '1h' });

    const res = await request(app)
      .post('/api/inscripciones')
      .set('Authorization', `Bearer ${lateParticipanteToken}`)
      .send({ evento_id: eventoPruebaId });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('No hay cupos disponibles');
  });
});
