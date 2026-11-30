import type { FastifyRequest, FastifyReply } from 'fastify';
import { timingSafeEqual } from 'node:crypto';
import type { OrgRole } from '@harbor/shared';

export interface JwtUser {
  sub: string;
  orgId: string | null;
  orgRole: OrgRole | null;
  systemAdmin: boolean;
}

export async function requireAuth(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    await request.jwtVerify();
  } catch {
    reply.status(401).send({ error: 'Unauthorized' });
  }
}

export async function requireAdmin(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    await request.jwtVerify();
    const payload = request.user as JwtUser;
    if (!payload.systemAdmin) {
      reply.status(403).send({ error: 'Admin access required' });
    }
  } catch {
    reply.status(401).send({ error: 'Unauthorized' });
  }
}

export async function requireOrgMember(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    await request.jwtVerify();
    const payload = request.user as JwtUser;
    if (!payload.orgId || !payload.orgRole) {
      reply.status(403).send({ error: 'Organization context required' });
    }
  } catch {
    reply.status(401).send({ error: 'Unauthorized' });
  }
}

export async function requireOrgAdmin(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  try {
    await request.jwtVerify();
    const payload = request.user as JwtUser;
    if (!payload.orgId || !payload.orgRole) {
      reply.status(403).send({ error: 'Organization context required' });
      return;
    }
    if (payload.orgRole !== 'admin' && payload.orgRole !== 'owner') {
      reply.status(403).send({ error: 'Org admin access required' });
    }
  } catch {
    reply.status(401).send({ error: 'Unauthorized' });
  }
}

export async function requireInternalSecret(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const expected = process.env.INTERNAL_SECRET;
  const provided = request.headers['x-internal-secret'];
  if (!expected || typeof provided !== 'string' || !secretsMatch(provided, expected)) {
    reply.status(403).send({ error: 'Forbidden' });
  }
}

function secretsMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}
