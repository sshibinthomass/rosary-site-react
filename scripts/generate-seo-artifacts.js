import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as dotenv from 'dotenv';
import { initializeApp as initializeClientApp, deleteApp as deleteClientApp } from 'firebase/app';
import { collection, getDocs, getFirestore } from 'firebase/firestore';
import { initializeApp as initializeAdminApp, cert, deleteApp as deleteAdminApp } from 'firebase-admin/app';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';

import {
  buildLlmsFullTxt,
  buildLlmsTxt,
  buildMerchantFeedTsv,
  buildRobotsTxt,
  buildSitemapXml,
  buildStaticCategoryHtml,
  buildStaticContentHubHtml,
  buildStaticGuidesIndexHtml,
  buildStaticNoindexAppPageHtml,
  buildStaticNotFoundHtml,
  buildStaticPolicyHtml,
  buildStaticPublicPageHtml,
  buildStaticProductHtml,
  enrichSeoIndexWithRelatedProducts,
  hasMerchantFeedProductRows,
  mergeFirebaseStorefrontData,
  mergeMerchantFeedStorefrontData,
  NOINDEX_APP_PAGE_KEYS,
  parseMerchantFeedTsv,
  PUBLIC_STATIC_PAGE_KEYS,
  stripFirebaseOwnedFieldsForSeoIndex,
} from './seo/artifacts.mjs';
import {
  findDuplicateProductSeoIdentities,
  getProductPath,
  isSeoIndexable,
} from '../src/utils/productSeo.js';
import { SITE_NAME, SITE_POLICY } from '../src/utils/sitePolicy.js';
import { CATEGORIES } from '../src/config/constants.js';
import { CONTENT_HUBS, GUIDE_IMAGE_ASSETS } from '../src/utils/contentHubs.js';

const HOME_TITLE = 'Rosary Plant House | Succulents & Plants Online India';
const HOME_DESCRIPTION = 'Buy bare-root succulents, cacti & indoor plants from ₹25, grown at our Coonoor nursery in The Nilgiris with safe live plant delivery across India.';

function escapeHtmlAttr(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function truncateAtWord(text, maxLength) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;
  const sliced = clean.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(' ');
  const trimmed = (lastSpace > Math.floor(maxLength * 0.55) ? sliced.slice(0, lastSpace) : sliced)
    .replace(/[:;,.\-–—|&\s]+$/, '');
  return trimmed;
}

export function addIdentifierExistsColumn(feedTsv = '') {
  const lines = String(feedTsv).split(/\r?\n/);
  if (lines.length === 0 || !lines[0].trim()) return feedTsv;
  const headers = lines[0].split('\t');
  if (headers.includes('identifier_exists')) return feedTsv;

  const updatedLines = lines.map((line, index) => {
    if (!line.trim()) return line;
    if (index === 0) return `${line}\tidentifier_exists`;
    return `${line}\tfalse`;
  });
  return updatedLines.join('\n');
}

export function cleanSitemapXml(xml = '') {
  return String(xml)
    .replace(/\s*<url>\s*<loc>[^<]*\/insta-reviews<\/loc>[\s\S]*?<\/url>/gi, '')
    .replace(/\r?\n\s*<changefreq>[^<]*<\/changefreq>/gi, '')
    .replace(/\r?\n\s*<priority>[^<]*<\/priority>/gi, '');
}

export function cleanLlmsTxt(text = '') {
  return String(text).replace(/llms-full\.txt\./g, 'llms-full.txt');
}

export function tightenGuideTitle(rawTitle = '') {
  const clean = String(rawTitle || '').replace(/\s+/g, ' ').trim();
  if (!clean) return SITE_NAME;
  const withBrand = `${clean} | ${SITE_NAME}`;
  if (withBrand.length <= 60) return withBrand;
  if (clean.length <= 60) return clean;
  return truncateAtWord(clean, 60);
}

export function tightenMetaDescription(rawDesc = '', maxLength = 155) {
  const clean = String(rawDesc || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLength) return clean;
  const trimmed = truncateAtWord(clean, maxLength - 1);
  return trimmed.endsWith('.') ? trimmed : `${trimmed}.`;
}

function replaceMetaAndTitle(html, { title, description }) {
  let updated = html;
  if (title) {
    const escapedTitle = escapeHtmlAttr(title);
    updated = updated
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapedTitle}</title>`)
      .replace(/(<meta\s+property="og:title"\s+content=")[^"]*(")/i, `$1${escapedTitle}$2`)
      .replace(/(<meta\s+name="twitter:title"\s+content=")[^"]*(")/i, `$1${escapedTitle}$2`);
  }
  if (description) {
    const escapedDesc = escapeHtmlAttr(description);
    updated = updated
      .replace(/(<meta\s+name="description"\s+content=")[^"]*(")/i, `$1${escapedDesc}$2`)
      .replace(/(<meta\s+property="og:description"\s+content=")[^"]*(")/i, `$1${escapedDesc}$2`)
      .replace(/(<meta\s+name="twitter:description"\s+content=")[^"]*(")/i, `$1${escapedDesc}$2`);
  }
  return updated;
}

export function ensureImageDimensions(html, { width = 800, height = 800 } = {}) {
  return String(html).replace(/<img\b([^>]*?)(\s*\/?)>/gi, (match, attrs, closing) => {
    if (/\bwidth\s*=/i.test(attrs) && /\bheight\s*=/i.test(attrs)) return match;
    const addWidth = /\bwidth\s*=/i.test(attrs) ? '' : ` width="${width}"`;
    const addHeight = /\bheight\s*=/i.test(attrs) ? '' : ` height="${height}"`;
    return `<img${attrs}${addWidth}${addHeight}${closing}>`;
  });
}

export function enrichGuideHtml(html, { hub, lastmod = '', baseUrl = BASE_URL } = {}) {
  const publicBase = baseUrl.replace(/\/$/, '');
  const title = tightenGuideTitle(hub?.title || '');
  const description = tightenMetaDescription(hub?.metaDescription || '', 155);
  const dateModified = (lastmod ? String(lastmod).slice(0, 10) : new Date().toISOString().slice(0, 10));
  const datePublished = hub?.datePublished || '2025-01-15';

  let updated = replaceMetaAndTitle(html, { title, description });
  updated = ensureImageDimensions(updated, { width: 1200, height: 800 });

  updated = updated.replace(
    /(<script\s+type="application\/ld\+json">)([\s\S]*?)(<\/script>)/i,
    (match, open, jsonText, close) => {
      try {
        const parsed = JSON.parse(jsonText);
        const items = Array.isArray(parsed) ? parsed : [parsed];
        for (const item of items) {
          if (item && item['@type'] === 'Article') {
            item.datePublished = item.datePublished || datePublished;
            item.dateModified = dateModified;
            item.publisher = {
              '@type': 'Organization',
              '@id': `${publicBase}/#organization`,
              name: SITE_NAME,
              logo: {
                '@type': 'ImageObject',
                url: `${publicBase}/apple-touch-icon.png`,
              },
            };
            item.author = {
              '@type': 'Organization',
              '@id': `${publicBase}/#organization`,
              name: SITE_NAME,
              url: publicBase,
            };
          }
        }
        return `${open}${JSON.stringify(Array.isArray(parsed) ? items : items[0])}${close}`;
      } catch {
        return match;
      }
    }
  );

  return updated;
}

export function enrichStaticPublicHtml(html, { page } = {}) {
  let updated = html;

  if (page === 'home') {
    updated = replaceMetaAndTitle(updated, {
      title: HOME_TITLE,
      description: HOME_DESCRIPTION,
    });
  } else if (page === 'about') {
    updated = replaceMetaAndTitle(updated, {
      title: 'About Rosary Plant House | Coonoor Plant Nursery',
      description: 'Women-led farm-direct plant nursery in Coonoor, The Nilgiris growing bare-root succulents, cacti & indoor plants for safe delivery across India.',
    });
    const enrichedAboutBody = `<main class="seo-about-page">
  <nav aria-label="Primary"><a href="/">Home</a> · <a href="/shop">Shop Plants</a> · <a href="/guides">Care Guides</a> · <a href="/reviews">Reviews</a> · <a href="/policies">Policies</a> · <a href="/contact">Contact</a></nav>
  <h1>About Rosary Plant House</h1>
  <p>Rosary Plant House is a women-led, farm-direct nursery in Coonoor, The Nilgiris, Tamil Nadu, specializing in hardy succulents, cacti, indoor plants, and balcony plants shipped bare-root across South India and major Indian cities.</p>
  <section>
    <h2>Our Nursery Story</h2>
    <p>Grown in the cool Nilgiris climate and packed bare-root with tissue, cotton, and cocopeat (no pot included unless the listing says so), our plants travel safely across Kerala, Tamil Nadu, Karnataka, Telangana, Andhra Pradesh, and major metros with practical care guidance for Indian weather.</p>
    <p>${SITE_POLICY.shipping.deliveryCharge} ${SITE_POLICY.shipping.freePlantOffer} Payment is via ${SITE_POLICY.payment.methods.join(', ')}. ${SITE_POLICY.payment.cod}</p>
  </section>
  <section>
    <h2>Nursery Address &amp; Contact (NAP)</h2>
    <p><strong>Rosary Plant House</strong> — ${SITE_POLICY.support.address}.</p>
    <p><strong>Nursery hours:</strong> ${SITE_POLICY.support.nurseryHours}.</p>
    <p><strong>Phone / WhatsApp support:</strong> <a href="${SITE_POLICY.support.whatsAppUrl}">${SITE_POLICY.support.phone}</a> (${SITE_POLICY.support.whatsAppHours}) · Email: <a href="mailto:${SITE_POLICY.support.email}">${SITE_POLICY.support.email}</a>.</p>
  </section>
</main>`;
    updated = updated.replace(/<main class="seo-about-page">[\s\S]*?<\/main>/i, enrichedAboutBody);
  } else if (page === 'contact') {
    updated = replaceMetaAndTitle(updated, {
      title: 'Contact Rosary Plant House | Coonoor Nursery',
      description: 'Contact Rosary Plant House in Coonoor, The Nilgiris on WhatsApp (+91 79040 50237) or Google Maps. Nursery 9 AM–6 PM; WhatsApp support 9 AM–9 PM daily.',
    });
    const enrichedContactBody = `<main class="seo-contact-page">
  <nav aria-label="Primary"><a href="/">Home</a> · <a href="/shop">Shop Plants</a> · <a href="/about">About</a> · <a href="/guides">Care Guides</a> · <a href="/faq">FAQ</a> · <a href="/policies">Policies</a></nav>
  <h1>Contact Rosary Plant House</h1>
  <p>Reach our Coonoor nursery team for plant recommendations, order confirmation, delivery charges, and live plant care support. ${SITE_POLICY.shipping.deliveryCharge} ${SITE_POLICY.shipping.freePlantOffer}</p>
  <section>
    <h2>Nursery Details (NAP)</h2>
    <p><strong>Name:</strong> Rosary Plant House</p>
    <p><strong>Address:</strong> ${SITE_POLICY.support.address}</p>
    <p><strong>Nursery hours (in-person visits):</strong> ${SITE_POLICY.support.nurseryHours}</p>
    <p><strong>Phone / WhatsApp support:</strong> <a href="${SITE_POLICY.support.whatsAppUrl}">${SITE_POLICY.support.phone}</a> (${SITE_POLICY.support.whatsAppHours})</p>
    <p><strong>Payment:</strong> ${SITE_POLICY.payment.methods.join(', ')}. ${SITE_POLICY.payment.cod}</p>
    <p><strong>Email:</strong> <a href="mailto:${SITE_POLICY.support.email}">${SITE_POLICY.support.email}</a></p>
    <p><strong>Directions:</strong> <a href="https://maps.app.goo.gl/h5ziUGAuvC4FZZqn8">View Coonoor nursery on Google Maps</a></p>
  </section>
</main>`;
    updated = updated.replace(/<main class="seo-contact-page">[\s\S]*?<\/main>/i, enrichedContactBody);
  }

  return ensureImageDimensions(updated, { width: 800, height: 800 });
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const publicDir = path.join(rootDir, 'public');
const distDir = path.join(rootDir, 'dist');
const productsPath = path.join(rootDir, 'src', 'data', 'products.json');
const reviewsPath = path.join(rootDir, 'src', 'data', 'reviews.json');
const BASE_URL = process.env.SITE_URL || 'https://rosaryplanthouse.com';
const sitemapSourcePaths = [
  productsPath,
  reviewsPath,
  path.join(rootDir, 'src', 'utils', 'contentHubs.js'),
  path.join(rootDir, 'src', 'utils', 'productSeo.js'),
  path.join(rootDir, 'src', 'utils', 'sitePolicy.js'),
  path.join(rootDir, 'scripts', 'seo', 'artifacts.mjs'),
];

dotenv.config({ path: path.join(rootDir, '.env.local'), quiet: true });

async function readProducts() {
  const raw = await fs.readFile(productsPath, 'utf8');
  return JSON.parse(raw);
}

async function readReviews() {
  const raw = await fs.readFile(reviewsPath, 'utf8');
  return JSON.parse(raw);
}

async function getSitemapLastmod() {
  const stats = await Promise.all(
    sitemapSourcePaths.map(async (filePath) => {
      try {
        return await fs.stat(filePath);
      } catch {
        return null;
      }
    })
  );

  const newestTime = stats.reduce((newest, stat) => (
    stat && stat.mtimeMs > newest ? stat.mtimeMs : newest
  ), 0);

  return newestTime > 0 ? new Date(newestTime).toISOString() : '';
}

async function writeMerchantFeed(filePath, products) {
  const feed = addIdentifierExistsColumn(buildMerchantFeedTsv(products, { baseUrl: BASE_URL }));
  if (hasMerchantFeedProductRows(feed)) {
    await fs.writeFile(filePath, feed, 'utf8');
    return;
  }

  try {
    const existingFeed = await fs.readFile(filePath, 'utf8');
    const normalizedFeed = addIdentifierExistsColumn(existingFeed.replace(
      /(https?:\/\/[^\s\t/]+)\/public\/sale_plants\//g,
      '$1/sale_plants/'
    ));
    if (normalizedFeed !== existingFeed) {
      await fs.writeFile(filePath, normalizedFeed, 'utf8');
    }
    console.warn(`Preserving ${path.relative(rootDir, filePath)} because no priced products were available for Merchant feed generation.`);
  } catch {
    await fs.writeFile(filePath, feed, 'utf8');
  }
}

async function readExistingMerchantFeedProducts() {
  const feedPath = path.join(publicDir, 'google-merchant-feed.tsv');
  try {
    const existingFeed = await fs.readFile(feedPath, 'utf8');
    return parseMerchantFeedTsv(existingFeed);
  } catch {
    return [];
  }
}

function parseServiceAccountJson(rawJson, sourceName) {
  try {
    return JSON.parse(rawJson);
  } catch (error) {
    console.warn(`Ignoring ${sourceName} because it is not valid Firebase service account JSON: ${error.message}`);
    return null;
  }
}

function readServiceAccount() {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (rawJson) {
    const serviceAccount = parseServiceAccountJson(rawJson, 'FIREBASE_SERVICE_ACCOUNT_JSON');
    if (serviceAccount) return serviceAccount;
  }

  const rawBase64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 || process.env.FIREBASE_SERVICE_ACCOUNT_JSON_BASE64;
  if (rawBase64) {
    const decodedJson = Buffer.from(rawBase64, 'base64').toString('utf8');
    const serviceAccount = parseServiceAccountJson(decodedJson, 'FIREBASE_SERVICE_ACCOUNT_BASE64');
    if (serviceAccount) return serviceAccount;
  }

  const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH || process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (serviceAccountPath && fsSync.existsSync(serviceAccountPath)) {
    const serviceAccount = parseServiceAccountJson(fsSync.readFileSync(serviceAccountPath, 'utf8'), serviceAccountPath);
    if (serviceAccount) return serviceAccount;
  }

  return null;
}

function getFirebaseConfig() {
  return {
    apiKey: process.env.VITE_FIREBASE_API_KEY,
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.VITE_FIREBASE_APP_ID,
  };
}

async function readFirebaseProductsWithAdmin() {
  const serviceAccount = readServiceAccount();
  if (!serviceAccount) return null;

  let app;

  try {
    app = initializeAdminApp({
      credential: cert(serviceAccount),
    }, `seo-artifacts-admin-${Date.now()}`);
    const snapshot = await getAdminFirestore(app).collection('products').get();
    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));
  } catch (error) {
    console.warn(`Skipping Firebase Admin storefront merge because Admin read failed: ${error.message}`);
    return null;
  } finally {
    if (app) await deleteAdminApp(app);
  }
}

async function readFirebaseProductsWithClient() {
  const firebaseConfig = getFirebaseConfig();
  if (!firebaseConfig.projectId || !firebaseConfig.apiKey || !firebaseConfig.appId) {
    console.warn('Skipping Firebase storefront merge because VITE_FIREBASE_* env vars are missing.');
    return [];
  }

  const app = initializeClientApp(firebaseConfig, `seo-artifacts-client-${Date.now()}`);
  try {
    const snapshot = await getDocs(collection(getFirestore(app), 'products'));
    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));
  } catch (error) {
    console.warn(`Skipping Firebase storefront merge because Firestore read failed: ${error.message}`);
    return [];
  } finally {
    await deleteClientApp(app);
  }
}

async function readFirebaseProducts() {
  const adminProducts = await readFirebaseProductsWithAdmin();
  if (adminProducts) return adminProducts;

  return readFirebaseProductsWithClient();
}

async function writePerProductSeoFiles(targetDir, seoIndexProducts) {
  const perProductDir = path.join(targetDir, 'seo', 'products');
  await fs.mkdir(perProductDir, { recursive: true });
  await Promise.all(
    seoIndexProducts
      .filter((product) => String(product?.id || '').trim())
      .map((product) => {
        const safeId = encodeURIComponent(String(product.id).trim());
        return fs.writeFile(
          path.join(perProductDir, `${safeId}.json`),
          JSON.stringify(product),
          'utf8'
        );
      })
  );
}

async function writePublicArtifacts({ artifactProducts, seoIndexProducts, lastmod }) {
  await fs.mkdir(publicDir, { recursive: true });
  await fs.writeFile(path.join(publicDir, 'sitemap.xml'), cleanSitemapXml(buildSitemapXml(artifactProducts, { baseUrl: BASE_URL, lastmod })), 'utf8');
  await fs.writeFile(path.join(publicDir, 'robots.txt'), buildRobotsTxt({ baseUrl: BASE_URL }), 'utf8');
  await writeMerchantFeed(path.join(publicDir, 'google-merchant-feed.tsv'), artifactProducts);
  await fs.writeFile(path.join(publicDir, 'llms.txt'), cleanLlmsTxt(buildLlmsTxt(artifactProducts, { baseUrl: BASE_URL })), 'utf8');
  await fs.writeFile(path.join(publicDir, 'llms-full.txt'), buildLlmsFullTxt(artifactProducts, { baseUrl: BASE_URL }), 'utf8');
  await fs.writeFile(path.join(publicDir, 'product-seo-index.json'), JSON.stringify(seoIndexProducts), 'utf8');
  await writePerProductSeoFiles(publicDir, seoIndexProducts);
}

async function writeStaticPublicPage({ indexHtml, page, artifactProducts, reviews }) {
  const pageHtml = enrichStaticPublicHtml(
    buildStaticPublicPageHtml({
      indexHtml,
      page,
      baseUrl: BASE_URL,
      products: artifactProducts,
      reviews,
    }),
    { page }
  );

  if (page === 'home') {
    await fs.writeFile(path.join(distDir, 'index.html'), pageHtml, 'utf8');
    return;
  }

  await fs.mkdir(path.join(distDir, page), { recursive: true });
  await fs.writeFile(path.join(distDir, page, 'index.html'), pageHtml, 'utf8');
  await fs.writeFile(path.join(distDir, `${page}.html`), pageHtml, 'utf8');
}

async function copyGuideImageAssetsToDist() {
  const imagePaths = new Set();
  for (const publicPath of Object.values(GUIDE_IMAGE_ASSETS)) {
    if (!publicPath) continue;
    imagePaths.add(publicPath);
    if (/^\/guides\/guide-[a-z0-9-]+\.jpg$/i.test(publicPath)) {
      imagePaths.add(publicPath.replace(/\.jpg$/i, '.webp'));
      for (const width of [400, 800, 1200]) {
        imagePaths.add(publicPath.replace(/\.jpg$/i, `-${width}.webp`));
      }
    }
  }

  for (const publicPath of imagePaths) {
    const relativePath = String(publicPath || '').replace(/^\//, '');
    if (!relativePath) continue;

    const sourcePath = path.join(publicDir, relativePath);
    const destinationPath = path.join(distDir, relativePath);
    await fs.mkdir(path.dirname(destinationPath), { recursive: true });
    const webpMatch = relativePath.match(/^(guides\/guide-[a-z0-9-]+?)(?:-(400|800|1200))?\.webp$/i);
    if (webpMatch) {
      // Generate WebP variants at build time from the committed JPG so binary
      // derivatives do not need to be committed to the repo.
      const jpgPath = path.join(publicDir, `${webpMatch[1]}.jpg`);
      const { default: sharp } = await import('sharp');
      let pipeline = sharp(jpgPath);
      if (webpMatch[2]) pipeline = pipeline.resize({ width: Number(webpMatch[2]), withoutEnlargement: true });
      await pipeline.webp({ quality: 78 }).toFile(destinationPath);
    } else {
      await fs.copyFile(sourcePath, destinationPath);
    }
  }
}

async function writeDistArtifacts({ artifactProducts, seoIndexProducts, reviews, lastmod }) {
  const indexPath = path.join(distDir, 'index.html');
  const indexHtml = await fs.readFile(indexPath, 'utf8');
  const plantRoot = path.join(distDir, 'plant');
  const categoryRoot = path.join(distDir, 'category');
  const guideRoot = path.join(distDir, 'guides');
  const policyHtml = buildStaticPolicyHtml({ indexHtml, baseUrl: BASE_URL, products: artifactProducts });
  const notFoundHtml = buildStaticNotFoundHtml({ indexHtml, baseUrl: BASE_URL });

  await fs.writeFile(path.join(distDir, 'sitemap.xml'), cleanSitemapXml(buildSitemapXml(artifactProducts, { baseUrl: BASE_URL, lastmod })), 'utf8');
  await fs.writeFile(path.join(distDir, 'robots.txt'), buildRobotsTxt({ baseUrl: BASE_URL }), 'utf8');
  await writeMerchantFeed(path.join(distDir, 'google-merchant-feed.tsv'), artifactProducts);
  await fs.writeFile(path.join(distDir, 'llms.txt'), cleanLlmsTxt(buildLlmsTxt(artifactProducts, { baseUrl: BASE_URL })), 'utf8');
  await fs.writeFile(path.join(distDir, 'llms-full.txt'), buildLlmsFullTxt(artifactProducts, { baseUrl: BASE_URL }), 'utf8');
  await fs.writeFile(path.join(distDir, 'product-seo-index.json'), JSON.stringify(seoIndexProducts), 'utf8');
  await writePerProductSeoFiles(distDir, seoIndexProducts);
  await fs.writeFile(path.join(distDir, '404.html'), notFoundHtml, 'utf8');
  for (const page of PUBLIC_STATIC_PAGE_KEYS) {
    await writeStaticPublicPage({ indexHtml, page, artifactProducts, reviews });
  }
  for (const page of NOINDEX_APP_PAGE_KEYS) {
    const appPageHtml = buildStaticNoindexAppPageHtml({ indexHtml, page, baseUrl: BASE_URL });
    await fs.mkdir(path.join(distDir, page), { recursive: true });
    await fs.writeFile(path.join(distDir, page, 'index.html'), appPageHtml, 'utf8');
    await fs.writeFile(path.join(distDir, `${page}.html`), appPageHtml, 'utf8');
  }
  await fs.mkdir(path.join(distDir, 'policies'), { recursive: true });
  await fs.writeFile(path.join(distDir, 'policies', 'index.html'), policyHtml, 'utf8');
  await fs.writeFile(path.join(distDir, 'policies.html'), policyHtml, 'utf8');

  await fs.rm(plantRoot, { recursive: true, force: true });
  await fs.rm(categoryRoot, { recursive: true, force: true });
  await fs.rm(guideRoot, { recursive: true, force: true });

  const publicProducts = artifactProducts.filter(isSeoIndexable);
  const guidesIndexHtml = ensureImageDimensions(
    buildStaticGuidesIndexHtml({
      indexHtml,
      baseUrl: BASE_URL,
    }),
    { width: 1200, height: 800 }
  );
  await fs.mkdir(guideRoot, { recursive: true });
  await copyGuideImageAssetsToDist();
  await fs.writeFile(path.join(guideRoot, 'index.html'), guidesIndexHtml, 'utf8');
  await fs.writeFile(path.join(distDir, 'guides.html'), guidesIndexHtml, 'utf8');

  for (const hub of CONTENT_HUBS) {
    const pageHtml = enrichGuideHtml(
      buildStaticContentHubHtml({
        indexHtml,
        hub,
        products: artifactProducts,
        baseUrl: BASE_URL,
      }),
      { hub, lastmod, baseUrl: BASE_URL }
    );
    const guideDir = path.join(guideRoot, hub.slug);
    await fs.mkdir(guideDir, { recursive: true });
    await fs.writeFile(path.join(guideDir, 'index.html'), pageHtml, 'utf8');
  }

  for (const category of CATEGORIES) {
    const pageHtml = ensureImageDimensions(
      buildStaticCategoryHtml({
        indexHtml,
        category,
        products: artifactProducts,
        baseUrl: BASE_URL,
      }),
      { width: 800, height: 800 }
    );
    const categoryDir = path.join(categoryRoot, encodeURIComponent(category));
    await fs.mkdir(categoryDir, { recursive: true });
    await fs.writeFile(path.join(categoryDir, 'index.html'), pageHtml, 'utf8');
  }

  for (const product of publicProducts) {
    const pageHtml = ensureImageDimensions(
      buildStaticProductHtml({ indexHtml, product, baseUrl: BASE_URL }),
      { width: 800, height: 800 }
    );
    const canonicalPath = getProductPath(product).replace(/^\//, '');
    const canonicalDir = path.join(distDir, canonicalPath);
    await fs.mkdir(canonicalDir, { recursive: true });
    await fs.writeFile(path.join(canonicalDir, 'index.html'), pageHtml, 'utf8');
  }

  console.log(`Generated ${publicProducts.length} static plant SEO pages, ${CATEGORIES.length} category pages, and ${CONTENT_HUBS.length} guide pages in ${path.relative(rootDir, distDir)}`);
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const localProducts = await readProducts();
  const reviews = await readReviews();
  const lastmod = await getSitemapLastmod();
  const merchantFeedProducts = await readExistingMerchantFeedProducts();
  const firebaseProducts = await readFirebaseProducts();
  const mergedStorefrontProducts = mergeFirebaseStorefrontData(localProducts, firebaseProducts);
  const mergedArtifactProducts = mergeMerchantFeedStorefrontData(mergedStorefrontProducts, merchantFeedProducts);
  const artifactProducts = enrichSeoIndexWithRelatedProducts(mergedArtifactProducts, mergedArtifactProducts);
  const seoIndexProducts = enrichSeoIndexWithRelatedProducts(
    stripFirebaseOwnedFieldsForSeoIndex(localProducts),
    mergedArtifactProducts
  );

  if (firebaseProducts.length > 0) {
    const duplicateIdentities = findDuplicateProductSeoIdentities(artifactProducts);
    if (duplicateIdentities.length > 0) {
      const details = duplicateIdentities
        .map(({ identity, productIds }) => `${identity}: ${productIds.join(', ')}`)
        .join('; ');
      throw new Error(`Duplicate product SEO identities: ${details}`);
    }
    console.log(`Merged Firebase storefront fields for ${firebaseProducts.length} products before SEO artifact generation`);
  }
  if (merchantFeedProducts.length > 0) {
    console.log(`Loaded ${merchantFeedProducts.length} existing Merchant feed rows as storefront fallback data`);
  }

  await writePublicArtifacts({ artifactProducts, seoIndexProducts, lastmod });

  if (!args.has('--public-only')) {
    try {
      await fs.access(path.join(distDir, 'index.html'));
      await writeDistArtifacts({ artifactProducts, seoIndexProducts, reviews, lastmod });
    } catch (error) {
      if (args.has('--dist')) throw error;
      console.warn('Skipping dist SEO pages because dist/index.html is not available yet.');
    }
  }

  console.log(`Generated sitemap, robots.txt, and Merchant Center feed for ${artifactProducts.length} products`);
}

const isDirectExecution = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectExecution) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
