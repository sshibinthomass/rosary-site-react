import assert from 'node:assert/strict';
import test from 'node:test';

import {
  canUsePopupSignIn,
  getWebGoogleSignInMethod,
  shouldFallbackToRedirect,
} from '../src/utils/webGoogleAuth.js';

test('uses popup sign-in when window.open is a function', () => {
  const win = { open: () => ({}) };
  assert.equal(canUsePopupSignIn(win), true);
  assert.equal(getWebGoogleSignInMethod(win), 'popup');
});

test('uses redirect sign-in directly when window.open is missing or not a function', () => {
  const unavailableWindows = [
    undefined,
    null,
    {},
    { open: undefined },
    { open: null },
    { open: false },
    { open: 'blocked' },
    { open: {} },
  ];

  for (const win of unavailableWindows) {
    assert.equal(canUsePopupSignIn(win), false);
    assert.equal(getWebGoogleSignInMethod(win), 'redirect');
  }

  const throwingWindow = {};
  Object.defineProperty(throwingWindow, 'open', {
    get() {
      throw new Error('Blocked by sandbox');
    },
  });
  assert.equal(canUsePopupSignIn(throwingWindow), false);
  assert.equal(getWebGoogleSignInMethod(throwingWindow), 'redirect');
});

test('falls back to redirect only for blocked popup, never for user-closed/cancelled popup', () => {
  assert.equal(shouldFallbackToRedirect({ code: 'auth/popup-blocked', message: 'Popup blocked' }), true);
  assert.equal(shouldFallbackToRedirect({ code: 'auth/popup-closed-by-user', message: 'Popup closed' }), false);
  assert.equal(shouldFallbackToRedirect({ code: 'auth/cancelled-popup-request', message: 'Cancelled popup' }), false);
});

test('falls back to redirect for window.open and popup-unavailable TypeErrors', () => {
  const popupUnavailableErrors = [
    new TypeError('window.open is not a function'),
    new TypeError("window.open is not a function. (In 'window.open(url, target)', 'window.open' is undefined)"),
    new TypeError("undefined is not a function (evaluating 'window.open()')"),
    new TypeError("Cannot read properties of undefined (reading 'open')"),
    new TypeError("Cannot read property 'open' of null"),
    new TypeError("Cannot read properties of undefined (reading 'availHeight')"),
    new TypeError("Cannot read property 'availWidth' of undefined"),
    { name: 'TypeError', message: 'window.open is not a function' },
  ];

  for (const error of popupUnavailableErrors) {
    assert.equal(shouldFallbackToRedirect(error), true, `Expected fallback for: ${error.message}`);
  }
});

test('does NOT fall back to redirect for genuine auth or unrelated runtime errors', () => {
  const nonFallbackErrors = [
    { code: 'auth/network-request-failed', message: 'A network error has occurred.' },
    { code: 'auth/unauthorized-domain', message: 'This domain is not authorized for OAuth operations.' },
    { code: 'auth/internal-error', message: 'An internal error has occurred.' },
    { code: 'auth/user-disabled', message: 'The user account has been disabled.' },
    { code: 'auth/too-many-requests', message: 'Too many requests.' },
    new Error('Failed to fetch'),
    new TypeError("Cannot read properties of null (reading 'email')"),
    {},
    null,
    undefined,
  ];

  for (const error of nonFallbackErrors) {
    assert.equal(shouldFallbackToRedirect(error), false, `Did not expect fallback for: ${error?.code || error?.message || error}`);
  }
});
