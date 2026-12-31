import { NextRequest, NextResponse } from 'next/server';
import { apiBaseUrl, getToken } from '../../../../lib/auth';
import { isValidProxyPath } from '../../../../lib/proxy-path';
import { isBodylessStatus } from '../../../../lib/http';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

async function proxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const method = request.method.toUpperCase();

  // CSRF mitigation: state-changing requests must originate from this app.
  // The session cookie is SameSite=Lax, and we additionally require the Origin
  // (or Referer) header to match this deployment's host.
  if (!SAFE_METHODS.has(method)) {
    const origin = request.headers.get('origin');
    const host = request.headers.get('host');
    if (!origin || !host) {
      return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
    }
    try {
      if (new URL(origin).host !== host) {
        return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
    }
  }

  const { path } = await context.params;
  if (!isValidProxyPath(path)) {
    return NextResponse.json(
      { message: 'Invalid proxy path' },
      { status: 400 },
    );
  }
  const search = request.nextUrl.search;
  const target = `${apiBaseUrl()}/api/v1/${path.join('/')}${search}`;

  const token = await getToken();
  const headers: Record<string, string> = {};
  const contentType = request.headers.get('content-type');
  if (contentType) headers['content-type'] = contentType;
  if (token) headers.authorization = `Bearer ${token}`;

  const hasBody = !SAFE_METHODS.has(method) && method !== 'DELETE';
  const body = hasBody ? await request.arrayBuffer() : undefined;

  let res: Response;
  try {
    res = await fetch(target, { method, headers, body, cache: 'no-store' });
  } catch {
    return NextResponse.json(
      { message: 'Upstream service unavailable' },
      { status: 502 },
    );
  }

  const responseHeaders = {
    'content-type': res.headers.get('content-type') ?? 'application/json',
  };

  // 204, 205 and 304 responses must not carry a body.
  if (isBodylessStatus(res.status)) {
    return new NextResponse(null, { status: res.status, headers: responseHeaders });
  }

  const text = await res.text();
  return new NextResponse(text, { status: res.status, headers: responseHeaders });
}

export {
  proxy as GET,
  proxy as POST,
  proxy as PUT,
  proxy as PATCH,
  proxy as DELETE,
};
