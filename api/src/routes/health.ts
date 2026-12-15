import type { FastifyInstance } from 'fastify';
import { env } from '../config/index.js';

export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get('/health', {
    schema: {
      tags: ['System'],
      summary: 'Health check',
      response: {
        200: {
          type: 'object',
          properties: {
            status: { type: 'string' },
            app: { type: 'string' },
            environment: { type: 'string' },
            timestamp: { type: 'string' },
          },
        },
      },
    },
    handler: async () => ({
      status: 'ok',
      app: 'autolink-api',
      environment: env.NODE_ENV,
      timestamp: new Date().toISOString(),
    }),
  });
}
