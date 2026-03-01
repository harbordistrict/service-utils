export function createInternalClient(baseUrl: string, secret: string) {
  const headers = {
    'X-Internal-Secret': secret,
    'Content-Type': 'application/json',
  };

  return {
    get: async <T = unknown>(path: string): Promise<T> => {
      const res = await fetch(`${baseUrl}${path}`, { headers });
      if (!res.ok) {
        throw new Error(`Internal GET ${path} failed: ${res.status}`);
      }
      return res.json() as Promise<T>;
    },

    post: async <T = unknown>(path: string, body?: unknown): Promise<T> => {
      const res = await fetch(`${baseUrl}${path}`, {
        method: 'POST',
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!res.ok) {
        throw new Error(`Internal POST ${path} failed: ${res.status}`);
      }
      return res.json() as Promise<T>;
    },
  };
}
