import Fastify from 'fastify';
import fastifyCors from '@fastify/cors';
import fastifyCookie from '@fastify/cookie';
import fastifyJwt from '@fastify/jwt';

export interface CreateServerOptions {
  name: string;
  jwtSecret: string;
  frontendUrl: string;
}

export async function createServer(opts: CreateServerOptions) {
  const fastify = Fastify({
    logger: {
      level: process.env.LOG_LEVEL ?? 'info',
      transport:
        process.env.NODE_ENV === 'development'
          ? { target: 'pino-pretty', options: { colorize: true } }
          : undefined,
    },
  });

  await fastify.register(fastifyCors, {
    origin: opts.frontendUrl,
    credentials: true,
  });

  await fastify.register(fastifyCookie);

  await fastify.register(fastifyJwt, {
    secret: opts.jwtSecret,
    cookie: { cookieName: 'token', signed: false },
  });

  fastify.get('/health', async (_request, reply) => {
    reply.send({ status: 'ok', service: opts.name });
  });

  return fastify;
}
