import { NextRequest, NextResponse } from 'next/server';
import { apiBaseUrl, SESSION_MAX_AGE, TOKEN_COOKIE } from '@/lib/auth';

export async function POST(request: NextRequest) {
  let payload: { identifier?: string; password?: string };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: 'Invalid request body' }, { status: 400 });
  }

  const { identifier, password } = payload;
  if (!identifier || !password) {
    return NextResponse.json(
      { message: 'Identifier and password are required' },
      { status: 400 },
    );
  }

  let res: Response;
  try {
    res = await fetch(`${apiBaseUrl()}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json(
      { message: 'Authentication service unavailable' },
      { status: 502 },
    );
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    return NextResponse.json(
      { message: body.message ?? 'Login failed' },
      { status: res.status },
    );
  }

  const data = (await res.json()) as {
    user: { role: string };
    token: string;
  };

  if (data.user?.role !== 'ADMIN') {
    return NextResponse.json(
      { message: 'This account does not have admin access' },
      { status: 403 },
    );
  }

  const response = NextResponse.json({ user: data.user });
  response.cookies.set(TOKEN_COOKIE, data.token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
  return response;
}
