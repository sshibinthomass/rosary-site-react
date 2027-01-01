// Only a genuinely blocked popup may fall back to a full-page redirect.
// A popup the user closed/cancelled must never redirect (it would wipe
// in-progress checkout state); AuthContext also guards those codes.
const REDIRECT_FALLBACK_AUTH_CODES = new Set([
  'auth/popup-blocked',
]);

// JS engines throw uncoded TypeErrors when popup APIs (window.open / window.screen)
// are missing or shadowed in webviews, previews, or restricted browser environments.
const POPUP_UNAVAILABLE_ERROR_PATTERNS = [
  /window\.open is not a function/i,
  /\bwindow\.open\b.*\b(?:not a function|undefined|null)\b/i,
  /\b(?:undefined|null) is not a function\b.*\bwindow\.open\b/i,
  /cannot read propert(?:y|ies) of (?:undefined|null) \(reading ['"]open['"]\)/i,
  /cannot read property ['"]open['"] of (?:undefined|null)/i,
  /cannot read propert(?:y|ies) of (?:undefined|null) \(reading ['"]avail(?:Height|Width)['"]\)/i,
  /cannot read property ['"]avail(?:Height|Width)['"] of (?:undefined|null)/i,
  /\bwindow\.screen\b.*\b(?:undefined|null)\b/i,
];

export function canUsePopupSignIn(win = typeof window !== 'undefined' ? window : undefined) {
  try {
    return Boolean(win) && typeof win.open === 'function';
  } catch {
    return false;
  }
}

export function getWebGoogleSignInMethod(win = typeof window !== 'undefined' ? window : undefined) {
  return canUsePopupSignIn(win) ? 'popup' : 'redirect';
}

export function shouldFallbackToRedirect(error) {
  if (!error) return false;

  const code = typeof error.code === 'string' ? error.code.trim() : '';
  if (code) {
    return REDIRECT_FALLBACK_AUTH_CODES.has(code);
  }

  const message = typeof error === 'string' ? error : String(error.message || '');
  return POPUP_UNAVAILABLE_ERROR_PATTERNS.some((pattern) => pattern.test(message));
}
