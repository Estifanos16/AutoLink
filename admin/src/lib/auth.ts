import { cookies } from 'next/headers';

export const TOKEN_COOKIE = 'autolink_admin_token';
// Matches the API JWT_EXPIRES_IN default (15m).
export const SESSION_MAX_AGE = 15 * 60;

export function apiBaseUrl(): string {
  const url = process.env.API_URL;
  if (!url) throw new Error('API_URL environment variable is not configured');
  return url.replace(/\/+$/, '');
}

export interface SessionUser {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: 'DRIVER' | 'ADMIN';
  isOwner: boolean;
  preferredLanguage?: string | null;
}

export async function getToken(): Promise<string | undefined> {
  const store = await cookies();
  return store.get(TOKEN_COOKIE)?.value;
}

/**
 * Returns the current admin session by validating the stored JWT against the
 * backend /auth/me endpoint (which also re-checks isActive and role freshness).
 */
export async function getSession(): Promise<SessionUser | null> {
  const token = await getToken();
  if (!token) return null;

  try {
    const res = await fetch(`${apiBaseUrl()}/api/v1/auth/me`, {
      headers: { authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const user = (await res.json()) as SessionUser;
    return user.role === 'ADMIN' ? user : null;
  } catch {
    return null;
  }
}
