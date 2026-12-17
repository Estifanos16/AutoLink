import type { FastifyInstance } from 'fastify';
import { AssistanceStatus, Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { requireRole } from '../plugins/auth.js';
import { errorJsonSchema } from '../schemas/vehicles.js';
import { statsJsonSchema } from '../schemas/stats.js';

export async function adminStatsRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireRole(Role.ADMIN));

  app.get('/stats', {
    schema: {
      tags: ['Admin - Dashboard'],
      summary: 'Dashboard summary statistics (admin)',
      description:
        'Returns aggregate counts for the admin dashboard: drivers, assistance requests by status, and catalog/guide totals.',
      security: [{ bearerAuth: [] }],
      response: {
        200: statsJsonSchema,
        401: errorJsonSchema,
        403: errorJsonSchema,
      },
    },
    handler: async () => {
      const [drivers, admins, statusGroups, brandsTotal, brandsActive, modelsTotal, modelsActive, guidesTotal, guidesPublished] =
        await Promise.all([
          prisma.user.count({ where: { role: Role.DRIVER } }),
          prisma.user.count({ where: { role: Role.ADMIN } }),
          prisma.assistanceRequest.groupBy({
            by: ['status'],
            _count: { _all: true },
          }),
          prisma.vehicleBrand.count(),
          prisma.vehicleBrand.count({ where: { isActive: true } }),
          prisma.vehicleModel.count(),
          prisma.vehicleModel.count({ where: { isActive: true } }),
          prisma.guide.count(),
          prisma.guide.count({ where: { isPublished: true } }),
        ]);

      const requestsByStatus = Object.fromEntries(
        Object.values(AssistanceStatus).map((s) => [s, 0]),
      ) as Record<AssistanceStatus, number>;
      for (const group of statusGroups) {
        requestsByStatus[group.status] = group._count._all;
      }

      return {
        drivers,
        admins,
        requestsByStatus,
        brands: { total: brandsTotal, active: brandsActive },
        models: { total: modelsTotal, active: modelsActive },
        guides: {
          total: guidesTotal,
          published: guidesPublished,
          drafts: guidesTotal - guidesPublished,
        },
      };
    },
  });
}
