import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createInternalClient } from '../src/internal-client.js';

interface Received {
  method?: string;
  url?: string;
  headers: IncomingHttpHeaders;
  body: string;
}

let server: Server;
let baseUrl: string;
let received: Received | null;
let status = 200;

beforeAll(async () => {
  server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      received = { method: req.method, url: req.url, headers: req.headers, body };
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ data: { echoed: true } }));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${port}`;
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

beforeEach(() => {
  received = null;
  status = 200;
});

describe('createInternalClient', () => {
  const client = () => createInternalClient(baseUrl, 'shh');

  it('sends the secret header on GET and parses the JSON body', async () => {
    const res = await client().get('/internal/things/1');

    expect(res).toEqual({ data: { echoed: true } });
    expect(received?.method).toBe('GET');
    expect(received?.url).toBe('/internal/things/1');
    expect(received?.headers['x-internal-secret']).toBe('shh');
  });

  it('sends a JSON body on POST', async () => {
    await client().post('/internal/things', { amount: '5' });

    expect(received?.method).toBe('POST');
    expect(received?.headers['content-type']).toBe('application/json');
    expect(JSON.parse(received!.body)).toEqual({ amount: '5' });
  });

  it('sends no body on POST without a payload', async () => {
    await client().post('/internal/ping');
    expect(received?.body).toBe('');
  });

  it('throws with the status on a non-2xx response', async () => {
    status = 404;
    await expect(client().get('/internal/missing')).rejects.toThrow(
      'Internal GET /internal/missing failed: 404'
    );

    status = 500;
    await expect(client().post('/internal/broken', {})).rejects.toThrow(
      'Internal POST /internal/broken failed: 500'
    );
  });
});
