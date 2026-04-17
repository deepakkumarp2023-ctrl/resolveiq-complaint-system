const request = require('supertest');

jest.mock('../config/db', () => ({
  connectDB: jest.fn().mockResolvedValue({}),
  getPool: jest.fn(),
  sql: {
    NVarChar: 'NVarChar',
    Int: 'Int',
    DateTime2: 'DateTime2',
    Bit: 'Bit'
  }
}));

jest.mock('../models/activityLog', () => ({
  logActivity: jest.fn().mockResolvedValue(undefined)
}));

const { getPool } = require('../config/db');
const app = require('../server');

// Helper to create a mock pool request chain
function makeMockPool(responses) {
  let callCount = 0;
  return {
    request: () => ({
      input: function () { return this; },
      query: jest.fn().mockImplementation(() => {
        const response = responses[callCount] || { recordset: [] };
        callCount++;
        return Promise.resolve(response);
      })
    })
  };
}

describe('Auth Routes', () => {

  describe('POST /api/auth/register', () => {

    it('should return 422 with invalid email', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Test', email: 'not-an-email', password: 'Password1' });
      expect(res.status).toBe(422);
    });

    it('should return 422 with weak password', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Test', email: 'test@test.com', password: '123' });
      expect(res.status).toBe(422);
    });

    it('should return 201 with valid data', async () => {
      // First query = check duplicate (no results = email is free)
      // Second query = insert user (returns new user_id)
      getPool.mockReturnValue(makeMockPool([
        { recordset: [] },
        { recordset: [{ user_id: 99 }] }
      ]));

      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Test User', email: 'new@test.com', password: 'Password1' });

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('user_id');
    });

  });

  describe('POST /api/auth/login', () => {

    it('should return 401 with unknown email', async () => {
      // Query returns no user
      getPool.mockReturnValue(makeMockPool([
        { recordset: [] }
      ]));

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'nobody@test.com', password: 'Password1' });

      expect(res.status).toBe(401);
    });

  });

  describe('GET /health', () => {

    it('should return 200 healthy', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('healthy');
    });

  });

});