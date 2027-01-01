import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const mainSource = fs.readFileSync(path.join(root, 'src', 'main.jsx'), 'utf8');
const viteSource = fs.readFileSync(path.join(root, 'vite.config.js'), 'utf8');

test('web app checks for service-worker releases without forcing mid-browsing reloads', () => {
  assert.match(mainSource, /checkForServiceWorkerRelease/);
  assert.doesNotMatch(mainSource, /navigator\.serviceWorker\.addEventListener\('controllerchange'/);
  assert.doesNotMatch(mainSource, /window\.location\.reload\(\)/);
});

test('Workbox cleans up outdated caches without forcing skipWaiting or clientsClaim mid-session', () => {
  assert.match(viteSource, /registerType:\s*'prompt'/);
  assert.match(viteSource, /cleanupOutdatedCaches:\s*true/);
  assert.match(viteSource, /skipWaiting:\s*false/);
  assert.match(viteSource, /clientsClaim:\s*false/);
});

test('Workbox excludes admin, seed, and PDF chunks from precache and protects non-SPA routes', () => {
  assert.match(viteSource, /globIgnores:/);
  for (const pattern of ['**/Admin*', '**/pdfGenerator*', '**/products-*', '**/seedService*', '**/index.es*', '**/purify.es*']) {
    assert.ok(viteSource.includes(pattern), `globIgnores should exclude ${pattern}`);
  }
  assert.match(viteSource, /navigateFallbackDenylist:/);
  assert.match(viteSource, /\/\^\\\/api\\\//);
  assert.match(viteSource, /\/\\\.html\$\//);
  assert.match(viteSource, /\/\^\\\/care\(\\\/\|\$\)\//);
  assert.match(viteSource, /\/\^\\\/plant\\\/\\d\+\\\/\?\$\//);
  assert.match(viteSource, /\/\^\\\/category\\\/\[a-z\]\//);
  assert.match(viteSource, /\/\^\\\/\(cart\|wishlist\|account\|orders\|admin\)\(\\\/\|\$\)\//);
});
