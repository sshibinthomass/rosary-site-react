import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildLegacyProductRedirects,
  buildVercelConfig,
} from '../scripts/vercel-config.mjs';

const publishedProduct = {
  id: '1',
  available: true,
  identityVerified: true,
  seoStatus: 'published',
  title: 'Sempervivum tectorum',
  seo: { slug: 'sempervivum-tectorum-1' },
};

test('legacy product URLs permanently redirect to shared canonical paths', () => {
  assert.deepEqual(buildLegacyProductRedirects([publishedProduct]), [{
    source: '/plant/1',
    destination: '/plant/1-sempervivum-tectorum/',
    permanent: true,
  }]);
});

test('legacy redirects exclude products that are intentionally not indexable', () => {
  const draft = { ...publishedProduct, id: '2', seoStatus: 'draft' };
  assert.deepEqual(buildLegacyProductRedirects([draft]), []);
});

test('legacy redirect generation rejects invalid and duplicate catalog IDs', () => {
  assert.throws(() => buildLegacyProductRedirects(null), /array/i);
  assert.throws(
    () => buildLegacyProductRedirects([{ ...publishedProduct, id: '' }]),
    /product id/i
  );
  assert.throws(
    () => buildLegacyProductRedirects([publishedProduct, { ...publishedProduct }]),
    /duplicate legacy product route/i
  );
});

test('Vercel config redirects legacy pages and preserves private route exclusions', () => {
  const config = buildVercelConfig([publishedProduct]);
  const redirects = new Map(config.redirects.map((entry) => [entry.source, entry]));
  const noindexSources = new Set(
    config.headers
      .filter((entry) => entry.headers.some((header) => (
        header.key === 'X-Robots-Tag' && header.value === 'noindex, nofollow'
      )))
      .map((entry) => entry.source)
  );

  for (const [source, destination] of [
    ['/index.html', '/'],
    ['/shop.html', '/shop'],
    ['/faq.html', '/faq'],
    ['/cart.html', '/cart'],
    ['/admin/orders.html', '/admin/orders'],
    ['/1_lowRisk.html', '/shop'],
    ['/3_highRisk.html', '/shop'],
    ['/5_allPlants.html', '/shop'],
    ['/21_bigPlants.html', '/shop'],
    ['/23_restocked.html', '/shop'],
    ['/categories.html', '/shop'],
    ['/plant-care.html', '/guides'],
    ['/care.html', '/guides'],
    ['/care', '/guides'],
    ['/6_succulent.html', '/category/Succulent'],
    ['/10_crassula.html', '/category/Crassula'],
    ['/11_pepromia.html', '/category/Peperomia'],
    ['/12_aloe.html', '/category/Aloe'],
    ['/13_sedum.html', '/category/Sedum'],
    ['/14_haworthia.html', '/category/Haworthia'],
    ['/15_creeper.html', '/category/Creeper'],
    ['/16_sansevieria.html', '/category/Sansevieria'],
    ['/17_otherPlants.html', '/category/Others'],
    ['/18_indoorPlants.html', '/category/Indoor'],
    ['/19_hanging.html', '/category/Hanging'],
  ]) {
    assert.deepEqual(redirects.get(source), { source, destination, permanent: true });
  }

  assert.deepEqual(redirects.get('/plant/1'), {
    source: '/plant/1',
    destination: '/plant/1-sempervivum-tectorum/',
    permanent: true,
  });

  for (const source of ['/cart', '/wishlist', '/account', '/orders', '/order/(.*)', '/admin', '/admin/(.*)']) {
    assert.ok(noindexSources.has(source), `${source} should remain noindex`);
  }
});

test('Vercel config rewrites only supported SPA routes and has no soft-404 catch-all', () => {
  const config = buildVercelConfig([publishedProduct]);
  const rewrites = new Map(config.rewrites.map((entry) => [entry.source, entry.destination]));

  for (const source of [
    '/cart', '/wishlist', '/account', '/orders', '/order/(.*)',
    '/admin', '/admin/(.*)',
  ]) {
    assert.equal(rewrites.get(source), '/index.html');
  }

  assert.equal(rewrites.has('/care'), false);
  assert.equal(rewrites.has('/care/(.*)'), false);

  assert.equal(rewrites.has('/(.*)'), false);
  assert.equal(config.rewrites.some((entry) => entry.destination === '/404.html'), false);
});

test('Vercel config enforces Mumbai region, security headers, safe asset caching, and canonical redirects', () => {
  const config = buildVercelConfig([publishedProduct]);
  assert.deepEqual(config.regions, ['bom1']);

  const globalHeadersEntry = config.headers.find((entry) => entry.headers.some(
    (header) => header.key === 'X-Frame-Options' && header.value === 'DENY'
  ));
  assert.ok(globalHeadersEntry, 'global security headers should be configured with X-Frame-Options DENY');
  const globalHeaders = new Map(globalHeadersEntry.headers.map((h) => [h.key, h.value]));
  assert.equal(globalHeaders.get('X-Frame-Options'), 'DENY');
  assert.equal(globalHeaders.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(globalHeaders.get('Referrer-Policy'), 'strict-origin-when-cross-origin');
  assert.equal(globalHeaders.get('Permissions-Policy'), 'camera=(), microphone=(), geolocation=()');
  assert.equal(globalHeaders.get('Strict-Transport-Security'), 'max-age=63072000; includeSubDomains; preload');
  assert.match(globalHeaders.get('Content-Security-Policy-Report-Only'), /default-src 'self'/);
  assert.match(globalHeaders.get('Content-Security-Policy-Report-Only'), /fonts\.googleapis\.com/);
  assert.match(globalHeaders.get('Content-Security-Policy-Report-Only'), /api\.open-meteo\.com/);
  assert.equal(globalHeaders.has('Content-Security-Policy'), false);

  assert.equal(config.headers.some((entry) => entry.source === '/assets/(.*)'), false);
  assert.ok(config.headers.some((entry) => entry.source === '/assets/(.*)\\.(js|css|webp|jpg|jpeg|png|svg|woff2)'));

  const redirects = new Map(config.redirects.map((entry) => [entry.source, entry]));
  assert.deepEqual(redirects.get('/category/cactus'), { source: '/category/cactus', destination: '/category/Cactus', permanent: true });
  assert.deepEqual(redirects.get('/category/Limited'), { source: '/category/Limited', destination: '/shop?category=Limited', permanent: true });
  assert.deepEqual(redirects.get('/category/limited'), { source: '/category/limited', destination: '/shop?category=Limited', permanent: true });
  assert.deepEqual(redirects.get('/shop/'), { source: '/shop/', destination: '/shop', permanent: true });
  assert.deepEqual(redirects.get('/guides/'), { source: '/guides/', destination: '/guides', permanent: true });
  assert.deepEqual(redirects.get('/category/:cat/'), { source: '/category/:cat/', destination: '/category/:cat', permanent: true });
  assert.deepEqual(redirects.get('/guides/:slug/'), { source: '/guides/:slug/', destination: '/guides/:slug', permanent: true });
  assert.deepEqual(redirects.get('/plant/:slug([^/]+-[^/]+)'), { source: '/plant/:slug([^/]+-[^/]+)', destination: '/plant/:slug/', permanent: true });
});
