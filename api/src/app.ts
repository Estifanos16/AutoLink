import Fastify from 'fastify';
import type { FastifyError, FastifyInstance } from 'fastify';
import fastifyJwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import { ZodError } from 'zod';
import { env } from './config/index.js';
import { zodErrorHandler } from './plugins/auth.js';
import { swaggerPlugin } from './plugins/swagger.js';
import { healthRoutes } from './routes/health.js';
import { authRoutes } from './routes/auth.js';
import { vehicleRoutes } from './routes/vehicles.js';
import { adminVehicleRoutes } from './routes/admin-vehicles.js';
import { guideRoutes } from './routes/guides.js';
import { adminGuideRoutes } from './routes/admin-guides.js';
import { assistanceRoutes } from './routes/assistance.js';
import { adminAssistanceRoutes } from './routes/admin-assistance.js';
import { adminStatsRoutes } from './routes/admin-stats.js';
import { adminUsersRoutes } from './routes/admin-users.js';
import { knowledgeRoutes } from './routes/knowledge.js';
import { adminVehicleDataRoutes } from './routes/admin-vehicle-data.js';
import { adminKnowledgeRoutes } from './routes/admin-knowledge.js';
import { adminImportRoutes } from './routes/admin-imports.js';

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL,
    },
  });

  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (error instanceof ZodError) {
      return zodErrorHandler(error, reply);
    }
    const statusCode = error.statusCode ?? 500;
    return reply.code(statusCode).send({
      statusCode,
      error: error.name === 'Error' ? 'Internal Server Error' : error.name,
      message: statusCode >= 500 ? 'Internal Server Error' : error.message,
    });
  });

  await swaggerPlugin(app);
  await app.register(fastifyJwt, {
    secret: env.JWT_SECRET,
    sign: {
      expiresIn: env.JWT_EXPIRES_IN,
    },
  });
  await app.register(rateLimit, { global: false });
  await app.register(healthRoutes, { prefix: '/api/v1' });
  await app.register(authRoutes, { prefix: '/api/v1/auth' });
  await app.register(vehicleRoutes, { prefix: '/api/v1/vehicles' });
  await app.register(adminVehicleRoutes, { prefix: '/api/v1/admin' });
  await app.register(guideRoutes, { prefix: '/api/v1/guides' });
  await app.register(adminGuideRoutes, { prefix: '/api/v1/admin/guides' });
  await app.register(assistanceRoutes, { prefix: '/api/v1/assistance-requests' });
  await app.register(adminAssistanceRoutes, {
    prefix: '/api/v1/admin/assistance-requests',
  });
  await app.register(adminStatsRoutes, { prefix: '/api/v1/admin' });
  await app.register(adminUsersRoutes, { prefix: '/api/v1/admin' });
  await app.register(knowledgeRoutes, { prefix: '/api/v1' });
  await app.register(adminVehicleDataRoutes, { prefix: '/api/v1/admin' });
  await app.register(adminKnowledgeRoutes, { prefix: '/api/v1/admin/knowledge' });
  await app.register(adminImportRoutes, { prefix: '/api/v1/admin/imports' });

  return app;
}
