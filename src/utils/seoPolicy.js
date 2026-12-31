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
 * Source of truth: plant-verification.csv (313 total plants):
 * - identity_verdict=incorrect:       67 (Step-2 ungated plants removed; see git history)
 * - identity_verdict=uncertain:       33 (17 in_stock,  4 out_of_stock, 12 not_on_live_website)
 * - identity_verdict=likely_correct:  88 (not gated; keeps stored flag behavior)
 * - identity_verdict=correct:         92 (not gated; keeps stored flag behavior)
 *
 * Total gated: 88 IDs (Step 3 ungated 22 after verified fixes).
 *
 * Impact: affected plants return false from isIdentityVerified() and therefore
 * false from isSeoIndexable(), regardless of the stored identityVerified flag
 * in products.json / Firestore. They serve `noindex,follow` and are excluded
 * from sitemap.xml, google-merchant-feed.tsv, llms.txt, llms-full.txt, static
 * category/shop/home links, and static product HTML generation until fixed.
 *
 * How to remove an ID after re-verification:
 * 1. Fix the plant's identity/images/content and verify its verdict is updated
 *    to `correct` or `likely_correct` in plant-verification.csv.
 * 2. Delete that ID string from INCORRECT_IDENTITY_PRODUCT_IDS or
 *    UNCERTAIN_IDENTITY_PRODUCT_IDS below.
 * 3. Update the counts in this comment and in tests/seoPolicy.test.mjs, then
 *    run the SEO tests and rebuild artifacts.
 */
const INCORRECT_IDENTITY_PRODUCT_IDS = Object.freeze([
  '9', '23', '32', '41', '46', '58', '59', '66', '68', '78',
  '83', '104', '116', '121', '132', '136', '141', '146', '148', '155',
  '161', '164', '167', '168', '170', '172', '177', '184', '187', '198',
  '206', '212', '232', '239', '242', '244', '251', '257', '262', '263',
  '264', '269', '271', '274', '287', '289', '290', '291', '293', '294',
  '296', '304', '307', '308', '309',
]);

const UNCERTAIN_IDENTITY_PRODUCT_IDS = Object.freeze([
  '3', '4', '14', '22', '27', '30', '33', '39', '40', '44',
  '51', '77', '88', '92', '105', '129', '130', '133', '144', '160',
  '162', '169', '195', '210', '213', '216', '221', '231', '235', '236',
  '249', '259', '313',
]);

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
