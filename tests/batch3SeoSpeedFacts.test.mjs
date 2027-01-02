import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';

import { CATEGORIES } from '../src/config/constants.js';
import { buildVercelConfig } from '../scripts/vercel-config.mjs';
import {
  buildLlmsFullTxt,
  buildLlmsTxt,
  buildStaticNoindexAppPageHtml,
  NOINDEX_APP_PAGE_KEYS,
} from '../scripts/seo/artifacts.mjs';
import {
  buildOrganizationSchema,
  computeCatalogPriceRange,
  SITE_POLICY,
} from '../src/utils/siteSeo.js';
import { getProductMetaTitle } from '../src/utils/productSeo.js';
import {
  CONTENT_HUBS,
  getContentHubImageSrcSet,
  getContentHubImageWebp,
} from '../src/utils/contentHubs.js';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Vercel redirects never create a case-insensitive 308 loop on any /category/<Name> URL', () => {
  const config = buildVercelConfig([]);

  for (const category of CATEGORIES) {
    const targetPath = `/category/${category}`;
    for (const rule of config.redirects) {
      // Vercel matches redirect sources case-insensitively by default.
      if (rule.source.toLowerCase() === targetPath.toLowerCase()) {
        assert.fail(
          `Redirect rule ${rule.source} -> ${rule.destination} matches ${targetPath} case-insensitively and would cause a 308 loop on Vercel.`
        );
      }
    }
  }
});

test('Vercel headers include safe caching for /home/* and /guides/* without altering /sale_plants/*', () => {
  const config = buildVercelConfig([]);
  const findCacheControl = (source) =>
    config.headers
      .find((entry) => entry.source === source)
      ?.headers.find((h) => h.key === 'Cache-Control')?.value;

  assert.equal(findCacheControl('/sale_plants/(.*)\\.(webp|jpg|jpeg|png)'), 'public, max-age=31536000, immutable');
  assert.match(findCacheControl('/home/(.*)\\.(webp|jpg|jpeg|png)') || '', /max-age=2592000/);
  assert.match(findCacheControl('/guides/(.*)\\.(webp|jpg|jpeg|png)') || '', /max-age=2592000/);
});

test('SITE_POLICY and Organization schema reflect confirmed address, distinct hours, and real computed priceRange', () => {
  assert.equal(SITE_POLICY.support.postalCode, '643101');
  assert.match(SITE_POLICY.support.address, /117, Samayapuram Alwarpet/);
  assert.match(SITE_POLICY.support.address, /643101/);
  assert.match(SITE_POLICY.support.nurseryHours, /9 AM–6 PM/);
  assert.match(SITE_POLICY.support.whatsAppHours, /9 AM to 9 PM/);
  assert.notEqual(SITE_POLICY.support.nurseryHours, SITE_POLICY.support.whatsAppHours);

  const products = [
    { id: '1', salesPrice: 25, available: true, identityVerified: true, seoStatus: 'published', title: 'Test A' },
    { id: '2', salesPrice: 150, available: true, identityVerified: true, seoStatus: 'published', title: 'Test B' },
  ];
  assert.deepEqual(computeCatalogPriceRange(products), { min: 25, max: 150, label: '₹25 - ₹150' });

  const schema = buildOrganizationSchema({ products });
  assert.equal(schema.priceRange, '₹25 - ₹150');
  assert.equal(schema.address.postalCode, '643101');
  assert.equal(schema.address.streetAddress, '117, Samayapuram Alwarpet');
  assert.equal(schema.openingHoursSpecification.opens, '09:00');
  assert.equal(schema.openingHoursSpecification.closes, '18:00');
  assert.equal(schema.contactPoint.hoursAvailable.opens, '09:00');
  assert.equal(schema.contactPoint.hoursAvailable.closes, '21:00');
});

test('llms.txt and llms-full.txt carry confirmed address, distinct hours, delivery range, and free plant offer', () => {
  const llms = buildLlmsTxt([]);
  const llmsFull = buildLlmsFullTxt([]);

  for (const text of [llms, llmsFull]) {
    assert.match(text, /643101/);
    assert.match(text, /117, Samayapuram Alwarpet/);
    assert.match(text, /9 AM–6 PM/);
    assert.match(text, /9 AM to 9 PM/);
    assert.match(text, /₹60–₹200/);
    assert.match(text, /₹1,000/);
  }
});

test('cart, wishlist, and account prerendered HTML are noindex with self-canonical URLs', () => {
  const baseHtml = '<!doctype html><html><head><title>Home</title><link rel="canonical" href="https://rosaryplanthouse.com/" /><meta name="robots" content="index,follow" /></head><body><div id="root"></div></body></html>';

  assert.deepEqual([...NOINDEX_APP_PAGE_KEYS], ['cart', 'wishlist', 'account']);
  for (const page of NOINDEX_APP_PAGE_KEYS) {
    const html = buildStaticNoindexAppPageHtml({
      indexHtml: baseHtml,
      page,
      baseUrl: 'https://rosaryplanthouse.com',
    });
    assert.match(html, /<meta name="robots" content="noindex, nofollow" \/>/);
    assert.match(html, new RegExp(`<link rel="canonical" href="https://rosaryplanthouse\\.com/${page}" />`));
    assert.doesNotMatch(html, /content="index,follow"/);
    assert.doesNotMatch(html, /rel="canonical" href="https:\/\/rosaryplanthouse\.com\/"/);
  }
});

test('getProductMetaTitle caps long titles at 60 characters', () => {
  const title = getProductMetaTitle({
    id: '41',
    available: true,
    identityVerified: true,
    seoStatus: 'published',
    title: 'Blue-Grey Spoon-Leaf Echeveria (Echeveria sp. (spoon-leaf rosette type))',
    salesPrice: 99,
  });
  assert.ok(title.length <= 60, `Expected <= 60 chars, got ${title.length}: ${title}`);
  assert.match(title, /Echeveria/i);
});

test('HomePage and firebase.js do not statically pull Firestore/Storage into the initial entry chunk', async () => {
  const [homeSrc, firebaseSrc] = await Promise.all([
    fs.readFile(path.join(ROOT, 'src/pages/HomePage.jsx'), 'utf8'),
    fs.readFile(path.join(ROOT, 'src/config/firebase.js'), 'utf8'),
  ]);
  assert.doesNotMatch(homeSrc, /^import\s+.*from\s+['"]\.\.\/services\/productService['"]/m);
  assert.match(homeSrc, /import\(['"]\.\.\/services\/productService['"]\)/);
  assert.doesNotMatch(firebaseSrc, /firebase\/storage/);
});

test('Guide WebP helpers produce valid srcSet paths generated at build time from JPGs', async () => {
  const hub = CONTENT_HUBS[0];
  const webp400 = getContentHubImageWebp(hub, 400);
  const srcSet = getContentHubImageSrcSet(hub);
  assert.match(webp400, /^\/guides\/guide-.*-400\.webp$/);
  assert.match(srcSet, /400w/);
  assert.match(srcSet, /800w/);
  assert.match(srcSet, /1200w/);

  // WebP derivatives are generated into dist/ at build time (sharp) from the
  // committed JPG, so the JPG source must exist and the generator must handle it.
  const jpgPath = path.join(ROOT, 'public', webp400.replace(/^\//, '').replace(/-400\.webp$/, '.jpg'));
  const stat = await fs.stat(jpgPath);
  assert.ok(stat.size > 0);
  const generator = await fs.readFile(path.join(ROOT, 'scripts/generate-seo-artifacts.js'), 'utf8');
  assert.match(generator, /await import\('sharp'\)/);
});
