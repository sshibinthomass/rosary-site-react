import { getProductPath, isSeoIndexable } from '../src/utils/productSeo.js';
import legacySlugRedirects from '../src/data/legacySlugRedirects.json' with { type: 'json' };

const PRIVATE_ROUTES = [
  '/cart',
  '/wishlist',
  '/account',
  '/orders',
  '/order/(.*)',
  '/admin',
  '/admin/(.*)',
];

const CONTENT_SECURITY_POLICY_BASE_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com wss://*.firebaseio.com https://*.gstatic.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://api.open-meteo.com https://geocoding-api.open-meteo.com https://va.vercel-scripts.com https://vitals.vercel-insights.com",
  "frame-src 'self' https://accounts.google.com https://rosary-plant-house.firebaseapp.com",
  "base-uri 'self'",
];

const CONTENT_SECURITY_POLICY_REPORT_ONLY = [
  ...CONTENT_SECURITY_POLICY_BASE_DIRECTIVES,
  "frame-ancestors 'none'",
].join('; ');

const FIREBASE_AUTH_CSP_REPORT_ONLY = [
  ...CONTENT_SECURITY_POLICY_BASE_DIRECTIVES,
  "frame-ancestors 'self'",
].join('; ');

const BASE_SECURITY_HEADERS = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
];

const SECURITY_HEADERS = [
  { key: 'X-Frame-Options', value: 'DENY' },
  ...BASE_SECURITY_HEADERS,
  { key: 'Content-Security-Policy-Report-Only', value: CONTENT_SECURITY_POLICY_REPORT_ONLY },
];

const FIREBASE_AUTH_SECURITY_HEADERS = [
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  ...BASE_SECURITY_HEADERS,
  { key: 'Content-Security-Policy-Report-Only', value: FIREBASE_AUTH_CSP_REPORT_ONLY },
];

const TRAILING_SLASH_REDIRECTS = [
  ['/shop/', '/shop'],
  ['/guides/', '/guides'],
  ['/about/', '/about'],
  ['/contact/', '/contact'],
  ['/faq/', '/faq'],
  ['/policies/', '/policies'],
  ['/reviews/', '/reviews'],
  ['/insta-reviews/', '/insta-reviews'],
  ['/category/:cat/', '/category/:cat'],
  ['/guides/:slug/', '/guides/:slug'],
];

// Vercel redirects match paths case-insensitively, so redirecting
// `/category/succulent` -> `/category/Succulent` creates a 308 self-loop on
// `/category/Succulent` itself. Only redirect non-canonical targets that map
// to a different path (like Limited -> /shop?category=Limited).
const CATEGORY_CASE_REDIRECTS = [
  ['/category/Limited', '/shop?category=Limited'],
];

const HTML_REDIRECTS = [
  ['/index.html', '/'],
  ['/shop.html', '/shop'],
  ['/faq.html', '/faq'],
  ['/policies.html', '/policies'],
  ['/contact.html', '/contact'],
  ['/about.html', '/about'],
  ['/reviews.html', '/reviews'],
  ['/insta-reviews.html', '/insta-reviews'],
  ['/guides.html', '/guides'],
  ['/cart.html', '/cart'],
  ['/wishlist.html', '/wishlist'],
  ['/account.html', '/account'],
  ['/orders.html', '/orders'],
  ['/admin.html', '/admin'],
  ['/admin/users.html', '/admin/users'],
  ['/admin/orders.html', '/admin/orders'],
  ['/admin/site-tracking.html', '/admin/site-tracking'],
  ['/admin/orders/new.html', '/admin/orders/new'],
  ['/admin/products.html', '/admin/products'],
  ['/admin/limited.html', '/admin/limited'],
  ['/admin/export.html', '/admin/export'],
  ['/admin/analysis.html', '/admin/analysis'],
  ['/admin/plant-analysis.html', '/admin/plant-analysis'],
  ['/admin/order-analysis.html', '/admin/order-analysis'],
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
];

export function buildLegacyProductRedirects(products) {
  if (!Array.isArray(products)) throw new TypeError('Product catalog must be an array.');

  const seenSources = new Set();
  const redirects = [];

  for (const product of products) {
    const id = String(product?.id || '').trim();
    if (!id) throw new Error('Every catalog entry must have a product ID.');
    if (!isSeoIndexable(product)) continue;

    const source = `/plant/${id}`;
    if (seenSources.has(source)) {
      throw new Error(`Duplicate legacy product route: ${source}`);
    }
    seenSources.add(source);

    const destination = getProductPath(product);
    if (source === destination || `${source}/` === destination) continue;

    redirects.push({ source, destination, permanent: true });
  }

  return redirects;
}

export function buildVercelConfig(products) {
  return {
    $schema: 'https://openapi.vercel.sh/vercel.json',
    git: { deploymentEnabled: { 'gh-pages': false } },
    regions: ['bom1'],
    headers: [
      {
        source: '/((?!__/auth/|__/firebase/|__/auth$|__/firebase$).*)',
        headers: SECURITY_HEADERS,
      },
      {
        source: '/__/auth/(.*)',
        headers: FIREBASE_AUTH_SECURITY_HEADERS,
      },
      {
        source: '/__/firebase/(.*)',
        headers: FIREBASE_AUTH_SECURITY_HEADERS,
      },
      {
        source: '/assets/(.*)\\.(js|css|webp|jpg|jpeg|png|svg|woff2)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/sale_plants/(.*)\\.(webp|jpg|jpeg|png)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/home/(.*)\\.(webp|jpg|jpeg|png)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=86400' }],
      },
      {
        source: '/guides/(.*)\\.(webp|jpg|jpeg|png)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000, stale-while-revalidate=86400' }],
      },
      ...PRIVATE_ROUTES.map((source) => ({
        source,
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      })),
    ],
    redirects: [
      {
        source: '/(.*)',
        has: [{ type: 'host', value: 'www.rosaryplanthouse.com' }],
        destination: 'https://rosaryplanthouse.com/$1',
        permanent: true,
      },
      ...TRAILING_SLASH_REDIRECTS.map(([source, destination]) => ({ source, destination, permanent: true })),
      ...CATEGORY_CASE_REDIRECTS.map(([source, destination]) => ({ source, destination, permanent: true })),
      ...HTML_REDIRECTS.map(([source, destination]) => ({ source, destination, permanent: true })),
      ...buildLegacyProductRedirects(products),
      ...legacySlugRedirects.flatMap(({ from, to }) => [
        { source: from, destination: to, permanent: true },
        { source: from.replace(/\/$/, ''), destination: to, permanent: true },
      ]),
      {
        source: '/plant/:slug([^/]+-[^/]+)',
        destination: '/plant/:slug/',
        permanent: true,
      },
    ],
    rewrites: [
      {
        source: '/__/auth/:path*',
        destination: 'https://rosary-plant-house.firebaseapp.com/__/auth/:path*',
      },
      {
        source: '/__/firebase/:path*',
        destination: 'https://rosary-plant-house.firebaseapp.com/__/firebase/:path*',
      },
      ...PRIVATE_ROUTES.map((source) => ({ source, destination: '/index.html' })),
    ],
  };
}
