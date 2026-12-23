import { NextResponse } from 'next/server';
import type { ZodType } from 'zod';
import { getClientIp, requireAdmin, SessionUser } from '../auth';
import { recordAudit } from '../mongo/repositories';
import { DeployRequestError } from './deployment-engine';
import { PortConflictError } from './port-manager';
import type { NxAuditLog } from './types';

export class ApiError extends Error {
  constructor(
    message: string,
    public status = 400
  ) {
    super(message);
  }
}

export const notFound = (what: string) => new ApiError(`${what} not found`, 404);

export function parse<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  throw new ApiError(`${issue.path.join('.') || 'Input'}: ${issue.message}`);
}

/** Turns an error into a response. Messages are shown, because the engine writes them for people. */
export function errorResponse(err: any): NextResponse {
  if (err instanceof ApiError) return NextResponse.json({ error: err.message }, { status: err.status });
  if (err instanceof DeployRequestError || err instanceof PortConflictError) {
    return NextResponse.json({ error: err.message }, { status: 409 });
  }
  if (/^Mongo/.test(err?.name || '')) {
    console.error('[api] database error:', err);
    return NextResponse.json({ error: 'The database is not available. Try again shortly.' }, { status: 503 });
  }
  console.error(`[api] ${err?.stack || err}`);
  return NextResponse.json({ error: err?.message || 'The request failed' }, { status: 400 });
}

export interface AdminContext {
  req: Request;
  query: URLSearchParams;
  body: any;
  session: SessionUser;
  audit(action: string, detail: string, targetId?: string): Promise<void>;
}

/** Wraps an admin API handler with authentication, body parsing, auditing and error responses. */
export function adminRoute<P = unknown>(
  category: NxAuditLog['category'],
  handler: (ctx: AdminContext, params: P) => Promise<Response | Record<string, any>>
) {
  return async (req: Request, route: { params: P }): Promise<Response> => {
    const auth = await requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;
    try {
      const isJson = req.method !== 'GET' && !req.headers.get('content-type')?.startsWith('multipart/');
      const body = isJson ? (await req.json().catch(() => null)) || {} : {};
      const result = await handler(
        {
          req,
          query: new URL(req.url).searchParams,
          body,
          session,
          audit: (action, detail, targetId) =>
            recordAudit({
              actorId: session.id,
              actorName: session.name,
              actorRole: session.role,
              action,
              category,
              targetId,
              detail,
              ip: getClientIp(req),
            }),
        },
        route?.params
      );
      return result instanceof Response ? result : NextResponse.json({ success: true, ...result });
    } catch (err) {
      return errorResponse(err);
    }
  };
}
