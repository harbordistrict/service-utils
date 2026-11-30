import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createServer } from '../src/server.js';

let app: FastifyInstance;

beforeAll(async () => {
  app = await createServer({
    name: 'test-service',
    jwtSecret: 'test-secret',
    frontendUrl: 'http://localhost:5173',
  });
  await app.ready();
});

afterAll(() => app.close());

describe('createServer', () => {
  it('serves a health check with the service name', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok', service: 'test-service' });
  });

  it('allows credentialed CORS from the frontend origin only', async () => {
    const allowed = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { origin: 'http://localhost:5173' },
    });
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');

    const other = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { origin: 'https://evil.example' },
    });
    expect(other.headers['access-control-allow-origin']).not.toBe('https://evil.example');
  });

  it('signs tokens that verify against the same secret', () => {
    const token = app.jwt.sign({ sub: 'user-1' });
    expect(app.jwt.verify<{ sub: string }>(token).sub).toBe('user-1');
  });
});
