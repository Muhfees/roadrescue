const request = require('supertest');
const app = require('../src/app');

describe('API Gateway Core Health & Route Endpoints', () => {
  test('GET /health returns healthy status', async () => {
    const res = await request(app).get('/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('healthy');
    expect(res.body.service).toBe('roadrescue-backend-gateway');
  });

  test('GET /api/v1 returns API root info', async () => {
    const res = await request(app).get('/api/v1');
    expect(res.statusCode).toBe(200);
    expect(res.body.specification).toContain('OpenAPI 3.0.3');
  });

  test('POST /api/v1/auth/register rejects missing email or password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: '' });
    expect(res.statusCode).toBe(400);
    expect(res.body.code).toBe('BAD_REQUEST');
  });

  test('GET /api/v1/vehicles rejects unauthorized caller without token', async () => {
    const res = await request(app).get('/api/v1/vehicles');
    expect(res.statusCode).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });
});
