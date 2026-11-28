import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance, preHandlerAsyncHookHandler } from 'fastify';
import { createServer } from '../src/server.js';
import {
  requireAdmin,
  requireAuth,
  requireInternalSecret,
  requireOrgAdmin,
  requireOrgMember,
} from '../src/auth.js';

let app: FastifyInstance;
let handlerCalls = 0;

const guards: Record<string, preHandlerAsyncHookHandler> = {
  auth: requireAuth,
  admin: requireAdmin,
  'org-member': requireOrgMember,
  'org-admin': requireOrgAdmin,
  internal: requireInternalSecret,
};

beforeAll(async () => {
  app = await createServer({
    name: 'test',
    jwtSecret: 'test-secret',
    frontendUrl: 'http://localhost:5173',
  });
  for (const [name, guard] of Object.entries(guards)) {
    app.get(`/${name}`, { preHandler: guard }, async () => {
      handlerCalls += 1;
      return { ok: true };
    });
  }
  await app.ready();
});

afterAll(() => app.close());

afterEach(() => {
  handlerCalls = 0;
  delete process.env.INTERNAL_SECRET;
});

type Claims = {
  sub?: string;
  orgId?: string | null;
  orgRole?: string | null;
  systemAdmin?: boolean;
};

function cookieFor(claims: Claims = {}) {
  const token = app.jwt.sign({
    sub: 'user-1',
    orgId: null,
    orgRole: null,
    systemAdmin: false,
    ...claims,
  });
  return { cookie: `token=${token}` };
}

function get(path: string, headers: Record<string, string> = {}) {
  return app.inject({ method: 'GET', url: path, headers });
}

describe('requireAuth', () => {
  it('rejects a request with no token', async () => {
    const res = await get('/auth');
    expect(res.statusCode).toBe(401);
    expect(handlerCalls).toBe(0);
  });

  it('rejects a token signed with another secret', async () => {
    const other = await createServer({ name: 'other', jwtSecret: 'other', frontendUrl: '' });
    const token = other.jwt.sign({ sub: 'user-1' });
    await other.close();

    const res = await get('/auth', { cookie: `token=${token}` });
    expect(res.statusCode).toBe(401);
  });

  it('accepts a valid token from the cookie', async () => {
    const res = await get('/auth', cookieFor());
    expect(res.statusCode).toBe(200);
    expect(handlerCalls).toBe(1);
  });

  it('accepts a valid bearer token', async () => {
    const token = app.jwt.sign({ sub: 'user-1' });
    const res = await get('/auth', { authorization: `Bearer ${token}` });
    expect(res.statusCode).toBe(200);
  });
});

describe('requireAdmin', () => {
  it('rejects non-admins', async () => {
    const res = await get('/admin', cookieFor());
    expect(res.statusCode).toBe(403);
    expect(handlerCalls).toBe(0);
  });

  it('allows system admins', async () => {
    const res = await get('/admin', cookieFor({ systemAdmin: true }));
    expect(res.statusCode).toBe(200);
  });

  it('rejects a request with no token', async () => {
    expect((await get('/admin')).statusCode).toBe(401);
  });
});

describe('requireOrgMember', () => {
  it('rejects a personal session', async () => {
    const res = await get('/org-member', cookieFor());
    expect(res.statusCode).toBe(403);
    expect(handlerCalls).toBe(0);
  });

  it('allows any org role', async () => {
    const res = await get('/org-member', cookieFor({ orgId: 'org-1', orgRole: 'viewer' }));
    expect(res.statusCode).toBe(200);
  });
});

describe('requireOrgAdmin', () => {
  it.each(['member', 'viewer'])('rejects %s', async (orgRole) => {
    const res = await get('/org-admin', cookieFor({ orgId: 'org-1', orgRole }));
    expect(res.statusCode).toBe(403);
    expect(handlerCalls).toBe(0);
  });

  it.each(['admin', 'owner'])('allows %s', async (orgRole) => {
    const res = await get('/org-admin', cookieFor({ orgId: 'org-1', orgRole }));
    expect(res.statusCode).toBe(200);
  });

  it('rejects a personal session', async () => {
    const res = await get('/org-admin', cookieFor());
    expect(res.statusCode).toBe(403);
  });
});

describe('requireInternalSecret', () => {
  it('allows the matching secret', async () => {
    process.env.INTERNAL_SECRET = 'shh';
    const res = await get('/internal', { 'x-internal-secret': 'shh' });
    expect(res.statusCode).toBe(200);
  });

  it('rejects a wrong secret', async () => {
    process.env.INTERNAL_SECRET = 'shh';
    const res = await get('/internal', { 'x-internal-secret': 'nope' });
    expect(res.statusCode).toBe(403);
    expect(handlerCalls).toBe(0);
  });

  it('rejects a missing header', async () => {
    process.env.INTERNAL_SECRET = 'shh';
    expect((await get('/internal')).statusCode).toBe(403);
  });

  it('rejects every request when the secret is not configured', async () => {
    expect((await get('/internal')).statusCode).toBe(403);
    expect((await get('/internal', { 'x-internal-secret': '' })).statusCode).toBe(403);
    expect(handlerCalls).toBe(0);
  });
});
