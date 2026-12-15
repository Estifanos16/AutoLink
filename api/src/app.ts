import Fastify from 'fastify';
import type { FastifyInstance } from 'fastify';
import { env } from './config/index.js';
import { swaggerPlugin } from './plugins/swagger.js';
import { healthRoutes } from './routes/health.js';

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL,
    },
  });

  await app.register(swaggerPlugin);
  await app.register(healthRoutes, { prefix: '/api/v1' });

  return app;
}
