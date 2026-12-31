export const SEO_STATUSES = Object.freeze([
  'draft',
  'needs_review',
  'approved',
  'published',
  'noindex',
  'archived',
]);

export const STRICT_INDEXABLE_STATUSES = new Set(['approved', 'published']);

const INDEX_ROBOTS = 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1';
const NOINDEX_ROBOTS = 'noindex,follow';

/**
 * Plant IDs gated out of SEO indexing pending botanical re-verification.
 *
 * Total gated: 0. On 2026-12-31 SHIBIN decided to keep the best-guess
 * identity for all 88 previously gated plants (nursery-confirmation list);
 * they were renamed/de-hedged to the best guess, marked identityVerified,
 * and removed from the gated lists below.
 *
 * Impact of gating (for future IDs): affected plants return false from
 * isIdentityVerified() and therefore false from isSeoIndexable(), regardless
 * of the stored identityVerified flag. They serve `noindex,follow` and are
 * excluded from sitemap.xml, google-merchant-feed.tsv, llms.txt,
 * llms-full.txt, static category/shop/home links, and static product HTML
 * generation until fixed.
 */
const INCORRECT_IDENTITY_PRODUCT_IDS = Object.freeze([]);

const UNCERTAIN_IDENTITY_PRODUCT_IDS = Object.freeze([]);

export const UNVERIFIED_IDENTITY_PRODUCT_IDS = new Set([
  ...INCORRECT_IDENTITY_PRODUCT_IDS,
  ...UNCERTAIN_IDENTITY_PRODUCT_IDS,
]);

export function getSeoStatus(product = {}) {
  const status = String(product.seoStatus || product.seo?.status || '').trim();
  return SEO_STATUSES.includes(status) ? status : 'needs_review';
}

export function isIdentityVerified(product = {}) {
  const id = String(product?.id ?? '').trim();
  if (id && UNVERIFIED_IDENTITY_PRODUCT_IDS.has(id)) {
    return false;
  }
  return product.identityVerified === true || product.identity?.verified === true;
}

export function isAvailableForPublicSale(product = {}) {
  return Boolean(product?.id) && product.available !== false;
}

export function isSeoIndexable(product = {}) {
  return (
    isAvailableForPublicSale(product) &&
    isIdentityVerified(product) &&
    STRICT_INDEXABLE_STATUSES.has(getSeoStatus(product))
  );
}

export function getProductRobots(product = {}) {
  return isSeoIndexable(product) ? INDEX_ROBOTS : NOINDEX_ROBOTS;
}

export function getSeoReviewSeed() {
  return {
    seoStatus: 'needs_review',
    identityVerified: false,
    seoReviewReason: 'Plant has not been reviewed for SEO publishing.',
  };
}
