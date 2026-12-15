import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Role } from '@prisma/client';
import { ZodError } from 'zod';
import { prisma } from '../lib/prisma.js';

export function sendError(
  reply: FastifyReply,
  statusCode: number,
  error: string,
  message: string,
) {
  return reply.code(statusCode).send({ statusCode, error, message });
}

export function zodErrorHandler(error: ZodError, reply: FastifyReply) {
  return sendError(reply, 400, 'Bad Request', error.issues[0]?.message ?? 'Invalid request');
}

export async function authenticate(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<FastifyReply | void> {
  try {
    await request.jwtVerify();
  } catch {
    return sendError(reply, 401, 'Unauthorized', 'Authentication required');
  }

  const account = await prisma.user.findUnique({
    where: { id: request.user.sub },
    select: { isActive: true, role: true },
  });

  if (!account?.isActive) {
    return sendError(reply, 401, 'Unauthorized', 'Authentication required');
  }

  // Always authorize against the current database role, not the JWT claim,
  // so role changes take effect immediately rather than at token expiry.
  request.user.role = account.role;
}

export function requireRole(role: Role) {
  return async function roleGuard(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply | void> {
    const authResult = await authenticate(request, reply);
    if (authResult !== undefined) return authResult;

    if (request.user.role !== role) {
      return sendError(reply, 403, 'Forbidden', 'Insufficient permissions');
    }
  };
}
