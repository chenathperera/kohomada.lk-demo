import 'server-only';
import { NextResponse } from 'next/server';
import type { ZodType } from 'zod';
import { safeDatabaseError } from './mongodb-config.mjs';

const MAX_BODY_BYTES = 10_000;

export const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export const fail = (status: number, code: string, message: string, fields?: string[]) =>
  json({ error: { code, message, ...(fields ? { fields } : {}) } }, status);

/** CSRF protection: browsers always send Origin on cross-site POST and PATCH requests. */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

type Parsed<T> = { data: T; response?: never } | { data?: never; response: NextResponse };

/** Checks origin, content type, size and shape. Returns either clean data or the error to send. */
export async function readJson<T>(request: Request, schema: ZodType<T>): Promise<Parsed<T>> {
  if (!isSameOrigin(request)) return { response: fail(403, 'bad_origin', 'This request was blocked.') };
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return { response: fail(415, 'bad_content_type', 'Send the request as JSON.') };
  }
  if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES) {
    return { response: fail(413, 'too_large', 'The request is too large.') };
  }
  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return { response: fail(413, 'too_large', 'The request is too large.') };

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return { response: fail(400, 'bad_json', 'The request is not valid JSON.') };
  }
  const result = schema.safeParse(body);
  if (!result.success) {
    const fields = [...new Set(result.error.issues.map(issue => String(issue.path[0] ?? 'form')))];
    return { response: fail(400, 'invalid', 'Some details are missing or not valid.', fields) };
  }
  return { data: result.data };
}

/** Keep driver errors, connection strings, and submitted data out of server logs. */
export function serverError(where: string, error: unknown) {
  console.error(`[${where}]`, safeDatabaseError(error));
  return fail(503, 'unavailable', 'The service is not available right now. Please try again shortly.');
}
