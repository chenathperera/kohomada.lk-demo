/** Refuse to use another application database in production. Never include the URI in errors. */
export function validateProductionMongoUri(uri) {
  let parsed;
  try { parsed = new URL(uri); } catch { throw new Error('A valid production Atlas URI is required.'); }
  if (parsed.protocol !== 'mongodb+srv:' || !parsed.hostname.endsWith('.mongodb.net') ||
      parsed.username !== 'kohomada_user' || !parsed.password || parsed.pathname !== '/kohomada' ||
      parsed.hash || [...parsed.searchParams.keys()].some(key =>
        !['retryWrites', 'w', 'authSource', 'appName'].includes(key)) ||
      (parsed.searchParams.has('authSource') && parsed.searchParams.get('authSource') !== 'admin')) {
    throw new Error('Production must use Atlas, kohomada_user, and the explicit kohomada database.');
  }
  return uri;
}

/** Driver errors can contain credentials or documents. Log only allowlisted diagnostics. */
export function safeDatabaseError(error) {
  const code = error && typeof error === 'object' ? error.code : undefined;
  if (code === 18) return 'Atlas authentication failed (code 18). Check the database password.';
  if (code === 13) return 'Atlas denied access (code 13). Expected readWrite on kohomada.';
  if (['ENOTFOUND', 'ESERVFAIL', 'ETIMEOUT', 'ECONNREFUSED', 'ECONNRESET'].includes(code)) {
    return `Atlas network or DNS failure (${code}).`;
  }
  if (error?.name === 'MongoServerSelectionError' || error?.name === 'MongooseServerSelectionError') {
    return 'Atlas server selection failed. Check cluster health, DNS, TLS, and network access.';
  }
  return 'Database operation failed. Check configuration and Atlas cluster health; details suppressed to protect credentials.';
}
