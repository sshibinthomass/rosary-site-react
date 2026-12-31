const SAME_ORIGIN_AUTH_HOSTS = new Set([
  'rosaryplanthouse.com',
  'www.rosaryplanthouse.com',
]);

export function shouldUseSameOriginAuthDomain(hostname) {
  if (typeof hostname !== 'string') return false;
  const normalized = hostname.trim().toLowerCase();
  if (!normalized) return false;

  return SAME_ORIGIN_AUTH_HOSTS.has(normalized) || (
    normalized.endsWith('.vercel.app') && normalized.length > '.vercel.app'.length
  );
}

export function resolveFirebaseAuthDomain(
  fallbackAuthDomain,
  win = typeof window !== 'undefined' ? window : undefined,
) {
  try {
    const hostname = win?.location?.hostname;
    if (shouldUseSameOriginAuthDomain(hostname)) {
      return hostname.trim().toLowerCase();
    }
  } catch {
    // Fall back to configured authDomain when window.location is inaccessible.
  }

  return fallbackAuthDomain;
}
