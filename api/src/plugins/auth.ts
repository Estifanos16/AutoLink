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
    select: { isActive: true, role: true, isOwner: true },
  });

  if (!account?.isActive) {
    return sendError(reply, 401, 'Unauthorized', 'Authentication required');
  }

  // Always authorize against the current database role/ownership, not the
  // JWT claim, so changes take effect immediately rather than at token
  // expiry.
  request.user.role = account.role;
  request.user.isOwner = account.isOwner;
}

export function requireRole(role: Role) {
  return async function roleGuard(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply | void> {
    // NOTE: authenticate() returns the reply, which is a thenable that
    // resolves to undefined when awaited — so reply.sent is the only
    // reliable signal that authentication already answered the request.
    await authenticate(request, reply);
    if (reply.sent) return;

    if (request.user.role !== role) {
      return sendError(reply, 403, 'Forbidden', 'Insufficient permissions');
    }
  };
}

/**
 * Guard for owner-only endpoints. The Owner is an ADMIN with isOwner = true;
 * ownership is read from the database on every request so transfers and
 * deactivations take effect without waiting for token expiry.
 */
export async function requireOwner(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<FastifyReply | void> {
  await authenticate(request, reply);
  if (reply.sent) return;

  if (request.user.role !== 'ADMIN' || !request.user.isOwner) {
    return sendError(reply, 403, 'Forbidden', 'Insufficient permissions');
  }
}
