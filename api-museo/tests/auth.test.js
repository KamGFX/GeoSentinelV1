const request = require('supertest');
process.env.PORT = 3002;
const { app, server, db } = require('../index');

describe('Auth & JWT Tests', () => {
  afterAll((done) => {
    server.close(() => {
      db.end(() => {
        done();
      });
    });
  });

  test('POST /api/eventos - Rechaza petición sin token', async () => {
    const res = await request(app).post('/api/eventos').send({});
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('No autorizado');
  });

  test('POST /api/eventos - Rechaza token inválido/manipulado', async () => {
    const res = await request(app)
      .post('/api/eventos')
      .set('Authorization', 'Bearer fake.jwt.token')
      .send({});
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Token inválido');
  });
});
