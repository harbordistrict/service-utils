export function required(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required env var: ${key}`);
  return val;
}

export function optional(key: string, fallback: string): string {
  return process.env[key] ?? fallback;
}
