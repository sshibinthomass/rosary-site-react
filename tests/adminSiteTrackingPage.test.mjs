import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { buildVercelConfig } from '../scripts/vercel-config.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('admin home includes a Site Tracking card linking to /admin/site-tracking', () => {
  const source = read('src/pages/AdminHome.jsx');

  assert.match(source, /id:\s*'site-tracking'/);
  assert.match(source, /title:\s*'Site Tracking'/);
  assert.match(source, /path:\s*'\/admin\/site-tracking'/);
});

test('App mounts VisitorTracker and protects lazy /admin/site-tracking routes for admins', () => {
  const appSource = read('src/App.jsx');

  assert.match(appSource, /import VisitorTracker from ['"]\.\/components\/VisitorTracker['"]/);
  assert.match(appSource, /<VisitorTracker\s*\/>/);
  assert.match(appSource, /const AdminSiteTrackingPage = lazyWithRetry\(\(\) => import\(['"]\.\/pages\/AdminSiteTrackingPage['"]\)\)/);

  for (const route of ['/admin/site-tracking', '/admin/site-tracking.html']) {
    const escaped = route.replaceAll('/', '\\/').replace('.', '\\.');
    assert.match(
      appSource,
      new RegExp(`path=["']${escaped}["'][\\s\\S]{0,180}<ProtectedRoute requireAdmin>[\\s\\S]{0,120}<AdminSiteTrackingPage \\/>`),
    );
  }
});

test('Vercel config redirects /admin/site-tracking.html to /admin/site-tracking', () => {
  const config = buildVercelConfig([]);
  const redirect = config.redirects.find((entry) => entry.source === '/admin/site-tracking.html');

  assert.deepEqual(redirect, {
    source: '/admin/site-tracking.html',
    destination: '/admin/site-tracking',
    permanent: true,
  });
});

test('AdminSiteTrackingPage renders KPI summary cards, page traffic, hourly traffic, locations, and expandable visitor traces', () => {
  const source = read('src/pages/AdminSiteTrackingPage.jsx');

  assert.match(source, /getVisitorTrackingSnapshot/);
  assert.match(source, /summarizeVisitorTracking/);
  assert.match(source, /filterVisitorSessions/);

  for (const label of [
    'Site Tracking',
    'Unique visitors',
    'Total page views',
    'Top visited page',
    'Top location',
    'Page Traffic & Locations',
    'Visitor Traces',
    'When people visit',
    'Where visitors are from',
    'Traffic sources',
    'Hide admin visits',
  ]) {
    assert.match(source, new RegExp(label, 'i'));
  }
});
