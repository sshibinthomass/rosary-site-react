import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import {
  resolveFirebaseAuthDomain,
  shouldUseSameOriginAuthDomain,
} from '../src/utils/authDomain.js';
import { buildVercelConfig } from '../scripts/vercel-config.mjs';

const FALLBACK_AUTH_DOMAIN = 'rosary-plant-house.firebaseapp.com';

const withHostname = (hostname) => ({ location: { hostname } });

function matchesVercelHeaderSource(source, pathname) {
  return new RegExp(`^${source}$`).test(pathname);
}

test('uses current hostname as authDomain for production, www, and Vercel preview domains', () => {
  const sameOriginHosts = [
    'rosaryplanthouse.com',
    'www.rosaryplanthouse.com',
    'ROSARYPLANTHOUSE.COM',
    'rosary-plant-house-git-fix-signin-team.vercel.app',
    'preview-123.vercel.app',
  ];

  for (const hostname of sameOriginHosts) {
    assert.equal(shouldUseSameOriginAuthDomain(hostname), true, hostname);
    assert.equal(
      resolveFirebaseAuthDomain(FALLBACK_AUTH_DOMAIN, withHostname(hostname)),
      hostname.toLowerCase(),
      hostname,
    );
  }
});

test('falls back to configured authDomain for local, unknown, invalid, or missing window hosts', () => {
  const fallbackHosts = [
    'localhost',
    '127.0.0.1',
    'example.com',
    '.vercel.app',
    'evilvercel.app',
    'rosary.vercel.app.evil.com',
    'rosaryplanthouse.com.evil.com',
    '',
    '   ',
    null,
    undefined,
  ];

  for (const hostname of fallbackHosts) {
    assert.equal(shouldUseSameOriginAuthDomain(hostname), false, String(hostname));
    assert.equal(
      resolveFirebaseAuthDomain(FALLBACK_AUTH_DOMAIN, withHostname(hostname)),
      FALLBACK_AUTH_DOMAIN,
      String(hostname),
    );
  }

  assert.equal(resolveFirebaseAuthDomain(FALLBACK_AUTH_DOMAIN, undefined), FALLBACK_AUTH_DOMAIN);
  assert.equal(resolveFirebaseAuthDomain(FALLBACK_AUTH_DOMAIN, null), FALLBACK_AUTH_DOMAIN);
  assert.equal(resolveFirebaseAuthDomain(FALLBACK_AUTH_DOMAIN, {}), FALLBACK_AUTH_DOMAIN);
  assert.equal(resolveFirebaseAuthDomain(FALLBACK_AUTH_DOMAIN), FALLBACK_AUTH_DOMAIN);

  const throwingWindow = {};
  Object.defineProperty(throwingWindow, 'location', {
    get() {
      throw new Error('location blocked');
    },
  });
  assert.equal(resolveFirebaseAuthDomain(FALLBACK_AUTH_DOMAIN, throwingWindow), FALLBACK_AUTH_DOMAIN);
});

test('Vercel config proxies /__/auth and /__/firebase before private-route SPA rewrites', () => {
  const config = buildVercelConfig([]);
  const authRewriteIndex = config.rewrites.findIndex((entry) => entry.source === '/__/auth/:path*');
  const firebaseRewriteIndex = config.rewrites.findIndex((entry) => entry.source === '/__/firebase/:path*');
  const firstSpaRewriteIndex = config.rewrites.findIndex((entry) => entry.destination === '/index.html');

  assert.ok(authRewriteIndex >= 0, '/__/auth/:path* rewrite must exist');
  assert.ok(firebaseRewriteIndex >= 0, '/__/firebase/:path* rewrite must exist');
  assert.ok(firstSpaRewriteIndex > authRewriteIndex, '/__/auth rewrite must precede SPA rewrites');
  assert.ok(firstSpaRewriteIndex > firebaseRewriteIndex, '/__/firebase rewrite must precede SPA rewrites');

  assert.deepEqual(config.rewrites[authRewriteIndex], {
    source: '/__/auth/:path*',
    destination: 'https://rosary-plant-house.firebaseapp.com/__/auth/:path*',
  });
  assert.deepEqual(config.rewrites[firebaseRewriteIndex], {
    source: '/__/firebase/:path*',
    destination: 'https://rosary-plant-house.firebaseapp.com/__/firebase/:path*',
  });
});

test('Vercel config excludes /__/auth and /__/firebase from DENY framing headers and allows SAMEORIGIN', () => {
  const config = buildVercelConfig([]);
  const matchingHeadersFor = (pathname) => {
    const merged = new Map();
    for (const entry of config.headers) {
      if (matchesVercelHeaderSource(entry.source, pathname)) {
        for (const header of entry.headers) {
          merged.set(header.key, header.value);
        }
      }
    }
    return merged;
  };

  for (const authPath of ['/__/auth/iframe', '/__/auth/handler', '/__/firebase/init.json']) {
    const denyRuleMatches = config.headers.some((entry) => (
      matchesVercelHeaderSource(entry.source, authPath)
      && entry.headers.some((h) => h.key === 'X-Frame-Options' && h.value === 'DENY')
    ));
    assert.equal(denyRuleMatches, false, `${authPath} must not match X-Frame-Options DENY rule`);

    const headers = matchingHeadersFor(authPath);
    assert.equal(headers.get('X-Frame-Options'), 'SAMEORIGIN', authPath);
    assert.equal(headers.get('X-Content-Type-Options'), 'nosniff', authPath);
    assert.equal(headers.get('Referrer-Policy'), 'strict-origin-when-cross-origin', authPath);
    assert.equal(headers.get('Permissions-Policy'), 'camera=(), microphone=(), geolocation=()', authPath);
    assert.equal(headers.get('Strict-Transport-Security'), 'max-age=63072000; includeSubDomains; preload', authPath);
    assert.equal(headers.has('Content-Security-Policy'), false, `${authPath} must keep CSP report-only`);

    const cspReportOnly = headers.get('Content-Security-Policy-Report-Only') || '';
    assert.doesNotMatch(cspReportOnly, /frame-ancestors\s+'none'/, authPath);
    assert.match(cspReportOnly, /frame-ancestors\s+'self'/, authPath);
    assert.match(cspReportOnly, /frame-src[^;]*https:\/\/accounts\.google\.com/, authPath);
    assert.match(cspReportOnly, /frame-src[^;]*https:\/\/rosary-plant-house\.firebaseapp\.com/, authPath);
  }

  // Exact /__/auth and /__/firebase must also not receive DENY
  for (const exactPath of ['/__/auth', '/__/firebase']) {
    const denyRuleMatches = config.headers.some((entry) => (
      matchesVercelHeaderSource(entry.source, exactPath)
      && entry.headers.some((h) => h.key === 'X-Frame-Options' && h.value === 'DENY')
    ));
    assert.equal(denyRuleMatches, false, `${exactPath} must not match X-Frame-Options DENY rule`);
  }

  // App pages, API routes, and similar prefixes still get DENY and frame-ancestors 'none'
  for (const appPath of ['/', '/shop', '/account', '/api/checkout-attempts', '/plant/1-foo/', '/__other', '/__/authx']) {
    const headers = matchingHeadersFor(appPath);
    assert.equal(headers.get('X-Frame-Options'), 'DENY', appPath);
    assert.match(headers.get('Content-Security-Policy-Report-Only') || '', /frame-ancestors\s+'none'/, appPath);
    assert.equal(headers.has('Content-Security-Policy'), false, appPath);
  }
});

test('Workbox navigateFallbackDenylist excludes /__/ Firebase handler paths', () => {
  const viteConfig = fs.readFileSync(new URL('../vite.config.js', import.meta.url), 'utf8');
  assert.match(viteConfig, /\/\^\\\/__\\\//);
});
