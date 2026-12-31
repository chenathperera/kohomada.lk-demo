import 'server-only';
import { NextResponse } from 'next/server';
import type { ZodType } from 'zod';
import { safeDatabaseError } from './mongodb-config.mjs';

const MAX_BODY_BYTES = 10_000;

export const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export const fail = (status: number, code: string, message: string, fields?: string[]) =>
  json({ error: { code, message, ...(fields ? { fields } : {}) } }, status);

/** CSRF protection: browsers always send Origin on cross-site POST, PATCH and DELETE requests. */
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
export async function readJson<T>(request: Request, schema: ZodType<T>, maxBytes = MAX_BODY_BYTES): Promise<Parsed<T>> {
  if (!isSameOrigin(request)) return { response: fail(403, 'bad_origin', 'This request was blocked.') };
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return { response: fail(415, 'bad_content_type', 'Send the request as JSON.') };
  }
  if (Number(request.headers.get('content-length')) > maxBytes) {
    return { response: fail(413, 'too_large', 'The request is too large.') };
  }
  const raw = await request.text();
  if (Buffer.byteLength(raw) > maxBytes) return { response: fail(413, 'too_large', 'The request is too large.') };

  return parseJson(raw, schema);
}

function parseJson<T>(raw: string, schema: ZodType<T>): Parsed<T> {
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

type ParsedForm<T> = { data: T; file: File | null; response?: never } | { data?: never; file?: never; response: NextResponse };

/** The same checks for a form that can carry one file: JSON in "data" and the file under `fileField`. */
export async function readForm<T>(request: Request, schema: ZodType<T>, fileField: string, maxFileBytes: number): Promise<ParsedForm<T>> {
  if (!isSameOrigin(request)) return { response: fail(403, 'bad_origin', 'This request was blocked.') };
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('multipart/form-data')) {
    return { response: fail(415, 'bad_content_type', 'Send the request as form data.') };
  }
  const length = Number(request.headers.get('content-length'));
  if (!length) return { response: fail(411, 'no_length', 'The request must say how large it is.') };
  // Room for the file, the answers and the form's own separators.
  if (length > maxFileBytes + 2 * MAX_BODY_BYTES) return { response: fail(413, 'too_large', 'The request is too large.', [fileField]) };

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return { response: fail(400, 'bad_form', 'The request is not a valid form.') };
  }
  const raw = form.get('data'), file = form.get(fileField);
  if (typeof raw !== 'string' || Buffer.byteLength(raw) > MAX_BODY_BYTES) {
    return { response: fail(400, 'invalid', 'Some details are missing or not valid.') };
  }
  const { data, response } = parseJson(raw, schema);
  if (response) return { response };
  if (file !== null && (typeof file === 'string' || file.size > maxFileBytes)) {
    return { response: fail(400, 'invalid', 'The file is not valid.', [fileField]) };
  }
  // An explicitly supplied empty file must be rejected by image validation, not silently omitted.
  return { data, file };
}

/** Keep driver errors, connection strings, and submitted data out of server logs. */
export function serverError(where: string, error: unknown) {
  console.error(`[${where}]`, safeDatabaseError(error));
  return fail(503, 'unavailable', 'The service is not available right now. Please try again shortly.');
}
