'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface ClientApiOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined>;
}

export class UnauthorizedError extends Error {
  constructor() {
    super('Session expired');
  }
}

async function request<T>(
  path: string,
  options: ClientApiOptions,
  onUnauthorized: () => void,
): Promise<T> {
  const { method = 'GET', body, query } = options;

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const qs = params.size > 0 ? `?${params.toString()}` : '';

  const res = await fetch(`/api/proxy/${path}${qs}`, {
    method,
    // Admin data must always be fresh: never serve category lists or record
    // collections from the browser HTTP cache.
    cache: 'no-store',
    headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401) {
    onUnauthorized();
    throw new UnauthorizedError();
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message ?? `Request failed (${res.status})`);
  }
  return data as T;
}

/**
 * Browser-side API helper. All calls go through the same-origin /api/proxy
 * route handler, which attaches the HttpOnly session token server-side.
 * The JWT is never exposed to JavaScript. On 401 the user is redirected to
 * the login page via the Next.js router.
 */
export function useApi() {
  const router = useRouter();

  return useCallback(
    <T = unknown>(path: string, options: ClientApiOptions = {}) =>
      request<T>(path, options, () => router.push('/login')),
    [router],
  );
}
