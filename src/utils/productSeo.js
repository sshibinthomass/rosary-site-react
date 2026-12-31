import {
  SITE_NAME,
  SITE_POLICY,
  SITE_URL,
} from './sitePolicy.js';
import { isAvailableForPublicSale, isSeoIndexable } from './seoPolicy.js';
import { getStorefrontIdentityOverride } from './productPresentation.js';
import { CATEGORIES } from '../config/constants.js';

export const DEFAULT_SEO_IMAGE_PATH = '/og-image.jpg';
export const HERO_SEO_IMAGE_PATH = '/hero-bg.jpg';
export const PLACEHOLDER_PLANT_IMAGE_PATH = '/placeholder-plant.jpg';

export {
  getProductRobots,
  getSeoReviewSeed,
  getSeoStatus,
  isAvailableForPublicSale,
  isIdentityVerified,
  isSeoIndexable,
} from './seoPolicy.js';

export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const CATEGORY_BY_SLUG = new Map(CATEGORIES.map((category) => [slugify(category), category]));
const CATEGORY_ALIASES = new Map([
  ['cacti', 'Cactus'],
  ['jade-plant', 'Jade'],
  ['foliage-plant', 'Indoor'],
  ['indoor-plant', 'Indoor'],
  ['trailing-vine', 'Hanging'],
]);

function matchKnownCategory(value) {
  const slug = slugify(value);
  if (!slug) return '';
  return CATEGORY_BY_SLUG.get(slug) || CATEGORY_ALIASES.get(slug) || '';
}

export function getProductPublicCategory(product = {}) {
  const override = getStorefrontIdentityOverride(product);
  const candidates = [
    override?.category,
    product.category,
    product.careGuide?.siteCategory,
    product.careGuide?.plantType,
  ];

  for (const candidate of candidates) {
    const category = matchKnownCategory(candidate);
    if (category) return category;
  }

  return product.category || 'Plants';
}

function stripProductIdFromSlug(slug, productId) {
  const cleanSlug = slugify(slug);
  const id = String(productId || '').trim().toLowerCase();
  if (!cleanSlug || !id) return cleanSlug;

  return cleanSlug
    .replace(new RegExp(`^${id}-`, 'i'), '')
    .replace(new RegExp(`-${id}$`, 'i'), '')
    .replace(/^-+|-+$/g, '');
}

export function getProductSeoSlug(product = {}) {
  const override = getStorefrontIdentityOverride(product);
  const rawSlug =
    product.seo?.slug ||
    product.seoSlug ||
    override?.title ||
    override?.commonName ||
    product.title ||
    product.name ||
    product.commonName ||
    product.id;

  return stripProductIdFromSlug(rawSlug, product.id);
}

/**
 * Build the canonical uppercase SKU (`RPH-<id>-<FULL-SLUG>`) for both Product
 * JSON-LD and the Google Merchant Center feed.
 *
 * Uses `schema.name` first because it is stable against Firestore display-title
 * edits (commonName/title/name), populated for all 313 catalogue entries,
 * matches `careGuide.plantName` 100%, stays within Google Merchant Center's
 * 50-char id limit (max 46), and reflects corrected botanical identities where
 * older `seo.slug` values are stale (e.g. plants 74, 152, 186, 199). Falls back
 * to `careGuide.scientificName`, then `seo.slug` / `seoSlug` — never display
 * title — and finally `RPH-<id>`. Ignores legacy `schema.sku` / `merchant.sku`
 * values because those contain truncated 24–26 char strings and dangling hyphens.
 */
export function getProductSku(product = {}) {
  const id = String(product?.id ?? '').trim();
  if (!id) return '';

  const rawSource =
    product.schema?.name ||
    product.careGuide?.scientificName ||
    product.seo?.slug ||
    product.seoSlug ||
    '';

  const nameSlug = stripProductIdFromSlug(rawSource, id);
  const skuSlug = nameSlug && nameSlug.toLowerCase() !== id.toLowerCase() ? nameSlug : '';
  return (skuSlug ? `RPH-${id}-${skuSlug}` : `RPH-${id}`).toUpperCase();
}

export function getProductPath(product = {}) {
  const id = String(product.id || '').trim();
  if (!id) return '/';

  const slug = getProductSeoSlug(product);
  return slug ? `/plant/${id}-${slug}/` : `/plant/${id}/`;
}

export function getProductCanonicalUrl(product = {}, baseUrl = SITE_URL) {
  return `${baseUrl.replace(/\/$/, '')}${getProductPath(product)}`;
}

export function extractProductIdFromParam(param) {
  if (!param) return '';

  const value = decodeURIComponent(String(param)).trim();
  const leadingId = value.match(/^([a-z]?\d+)(?:-|$)/i);
  if (leadingId) return leadingId[1];

  const trailingId = value.match(/(?:^|-)([a-z]?\d+)$/i);
  if (trailingId) return trailingId[1];

  return value.split('-')[0];
}

export function isProductInStock(product = {}) {
  return product.available !== false && (product.qtyAvailable !== 'NA' || product.inStock);
}

export function normalizePublicImagePath(value) {
  if (!value) return '';
  const imagePath = String(value).trim();
  if (/^https?:\/\//i.test(imagePath)) return imagePath;
  if (imagePath.startsWith('public/')) return `/${imagePath.slice('public/'.length)}`;
  return imagePath;
}

export function getAbsoluteImageUrl(value, baseUrl = SITE_URL) {
  const imagePath = normalizePublicImagePath(value);
  if (!imagePath) return '';
  if (/^https?:\/\//i.test(imagePath)) return imagePath;
  return `${baseUrl.replace(/\/$/, '')}/${imagePath.replace(/^\//, '')}`;
}

export function getPrimaryProductImage(product = {}) {
  let imagePath = '';
  if (Array.isArray(product.imageUrls) && product.imageUrls.length > 0) {
    imagePath = product.imageUrls[0];
  } else if (product.imageUrl) {
    imagePath = product.imageUrl;
  } else if (product.id) {
    imagePath = `/sale_plants/${product.id}.jpg`;
  } else {
    imagePath = PLACEHOLDER_PLANT_IMAGE_PATH;
  }

  return normalizePublicImagePath(imagePath);
}

function compactText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function normalizeIdentityPart(value) {
  return compactText(value).replace(/^[\s–—,:;-]+|[\s–—,:;-]+$/g, '');
}

function includesIdentityPart(value, part) {
  return value.toLocaleLowerCase('en-IN').includes(part.toLocaleLowerCase('en-IN'));
}

function getProductVarietyName(product = {}) {
  const override = getStorefrontIdentityOverride(product);
  if (override) {
    return normalizeIdentityPart(override.commonName || override.title);
  }

  return normalizeIdentityPart(
    product.commonName ||
    product.title ||
    product.name ||
    product.merchant?.title ||
    product.careGuide?.seoProductName ||
    product.schema?.name ||
    product.seo?.h1 ||
    product.careGuide?.plantName ||
    'Plant'
  );
}

export function getProductDisplayName(product = {}) {
  const variety = getProductVarietyName(product);
  const size = normalizeIdentityPart(product.size);

  return size && !includesIdentityPart(variety, size) ? `${variety} – ${size}` : variety;
}

export function getProductVariantSummary(product = {}) {
  const variety = getProductVarietyName(product);
  const size = normalizeIdentityPart(product.size);

  return size ? `Variety: ${variety}. Offered size: ${size}.` : `Variety: ${variety}.`;
}

function cleanTaxonomyValue(value) {
  const clean = compactText(value);
  if (!clean || /^(?:n\/a|na|none|null|undefined|unknown|-|—)$/i.test(clean)) {
    return '';
  }
  return clean;
}

function cleanCommonNames(value) {
  const rawList = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(/[,;]/)
      : [];
  const seen = new Set();
  const cleaned = [];

  for (const item of rawList) {
    const clean = cleanTaxonomyValue(item);
    if (!clean) continue;
    const key = clean.toLocaleLowerCase('en-IN');
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(clean);
  }

  return cleaned;
}

/**
 * Extract cleaned botanical taxonomy fields from a product's careGuide (with
 * top-level fallbacks). Placeholder and blank values are normalized to empty
 * strings so callers never render empty labels.
 */
export function getProductTaxonomy(product = {}) {
  const safeProduct = product && typeof product === 'object' ? product : {};
  const careGuide = safeProduct.careGuide || {};

  return {
    scientificName: cleanTaxonomyValue(careGuide.scientificName ?? safeProduct.scientificName),
    family: cleanTaxonomyValue(careGuide.family ?? safeProduct.family),
    genus: cleanTaxonomyValue(careGuide.genus ?? safeProduct.genus),
    commonNames: cleanCommonNames(careGuide.commonNames ?? safeProduct.commonNames),
  };
}

/**
 * Format an explicit, crawler- and shopper-readable taxonomy line (e.g.
 * "Scientific name: X · Family: Y · Genus: Z"), omitting any missing fields so
 * no empty labels appear. Using explicit labels also keeps the line clear when
 * a plant's display title matches its scientific name.
 */
export function formatProductTaxonomyLine(product = {}, { includeId = false } = {}) {
  const { scientificName, family, genus } = getProductTaxonomy(product);
  const id = compactText(product?.id);

  return [
    scientificName ? `Scientific name: ${scientificName}` : '',
    family ? `Family: ${family}` : '',
    genus ? `Genus: ${genus}` : '',
    includeId && id ? `#${id}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

export function findDuplicateProductSeoIdentities(products = []) {
  const groups = new Map();

  for (const product of products.filter(isSeoIndexable)) {
    const identity = getProductDisplayName(product);
    const key = identity.toLocaleLowerCase('en-IN');
    const group = groups.get(key) || { identity, productIds: [] };
    group.productIds.push(String(product.id));
    groups.set(key, group);
  }

  return [...groups.values()].filter((group) => group.productIds.length > 1);
}

export function getProductPrice(product = {}) {
  const price = Number(product.salesPrice ?? product.price);
  return Number.isFinite(price) && price > 0 ? price : null;
}

function getDefaultPriceValidUntil(now = new Date()) {
  return `${now.getUTCFullYear() + 1}-12-31`;
}

function buildMerchantReturnPolicySchema() {
  return {
    '@type': 'MerchantReturnPolicy',
    '@id': `${SITE_POLICY.url}#transit-damage-policy`,
    name: 'Transit damage replacement and refund policy',
    applicableCountry: 'IN',
    returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
    merchantReturnDays: 2,
    returnFees: 'https://schema.org/FreeReturn',
    description: [
      SITE_POLICY.damageSupport.replacement,
      SITE_POLICY.damageSupport.proof,
      SITE_POLICY.damageSupport.refund,
      SITE_POLICY.damageSupport.exclusions,
    ].join(' '),
  };
}

function buildOfferShippingDetailsSchema() {
  return {
    '@type': 'OfferShippingDetails',
    shippingRate: {
      '@type': 'MonetaryAmount',
      value: 100,
      currency: 'INR',
    },
    shippingDestination: {
      '@type': 'DefinedRegion',
      addressCountry: 'IN',
    },
    deliveryTime: {
      '@type': 'ShippingDeliveryTime',
      handlingTime: {
        '@type': 'QuantitativeValue',
        minValue: 1,
        maxValue: 3,
        unitCode: 'DAY',
      },
      transitTime: {
        '@type': 'QuantitativeValue',
        minValue: 1,
        maxValue: 5,
        unitCode: 'DAY',
      },
    },
  };
}

export function getProductMetaTitle(product = {}) {
  if (isAvailableForPublicSale(product) && getProductPrice(product) !== null) {
    return `Buy ${getProductDisplayName(product)} Online`;
  }

  return product.seo?.metaTitle || product.seo?.h1 || getProductDisplayName(product);
}

function truncateSeoText(text, maxLength = 155) {
  const clean = compactText(text);
  if (clean.length <= maxLength) return clean;
  const sliced = clean.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const trimmed = (lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).replace(/[,;:\-–—\s]+$/, '');
  return trimmed.endsWith('.') ? trimmed : `${trimmed}.`;
}

function buildConciseCareHook(product = {}) {
  const light = compactText(product.careGuide?.sunlight || product.sunlight);
  const water = compactText(product.careGuide?.watering || product.watering);
  const category = getProductPublicCategory(product);

  const lightPhrase = light
    ? (/^(low|moderate|high)$/i.test(light) ? `${light.toLowerCase()} light` : light.replace(/\.$/, ''))
    : '';
  const waterPhrase = water
    ? (/^(low|moderate|high)$/i.test(water) ? `${water.toLowerCase()} watering` : water.replace(/\.$/, ''))
    : '';

  if (lightPhrase && waterPhrase && (lightPhrase.length + waterPhrase.length) < 60) {
    return `${lightPhrase.charAt(0).toUpperCase()}${lightPhrase.slice(1)}, ${waterPhrase}.`;
  }
  if (lightPhrase && lightPhrase.length < 55) {
    return `Needs ${lightPhrase.charAt(0).toLowerCase()}${lightPhrase.slice(1)}.`;
  }
  if (waterPhrase && waterPhrase.length < 55) {
    return `${waterPhrase.charAt(0).toUpperCase()}${waterPhrase.slice(1)}.`;
  }
  if (category && category !== 'Plants') {
    return `Hardy ${category.toLowerCase()} with care guide included.`;
  }
  return 'Easy care guide included.';
}

export function getProductMetaDescription(product = {}) {
  const identity = getProductDisplayName(product);
  const price = getProductPrice(product);
  const careHook = buildConciseCareHook(product);

  if (isAvailableForPublicSale(product) && price !== null) {
    const base = `Buy ${identity} at ₹${price.toLocaleString('en-IN')}, bare-root from Coonoor, ships across India.`;
    const combined = `${base} ${careHook}`;
    return combined.length <= 155 ? combined : truncateSeoText(base, 155);
  }

  const unpricedBase = `Buy ${identity} bare-root from Coonoor nursery, ships across India.`;
  const combined = `${unpricedBase} ${careHook}`;
  return combined.length <= 155 ? combined : truncateSeoText(unpricedBase, 155);
}

export function getProductLongDescription(product = {}) {
  return product.careGuide?.longDescription || product.careGuide?.shortDescription || product.schema?.description || '';
}

function careItem(careGuide, label, key) {
  const value = careGuide?.[key];
  if (value === null || value === undefined || value === '') return null;
  return { label, key, value };
}

function buildCareItems(careGuide, definitions) {
  return definitions
    .map(([label, key]) => careItem(careGuide, label, key))
    .filter(Boolean);
}

// Taxonomy (scientificName, family, genus) is rendered in the explicit labeled
// line under H1/H2 via formatProductTaxonomyLine(), so plant-profile stays
// focused on physical habit/size/summary without duplicating taxonomy awkwardly.
const CARE_SECTION_DEFINITIONS = [
  {
    id: 'plant-profile',
    title: 'Plant profile',
    items: [
      ['Growth habit', 'growthHabit'],
      ['Mature size', 'matureSize'],
      ['Short description', 'shortDescription'],
    ],
  },
  {
    id: 'placement-light',
    title: 'Placement and light',
    items: [
      ['Sunlight', 'sunlight'],
      ['Best placement', 'bestPlacement'],
      ['Direct sun tolerance', 'directSunTolerance'],
      ['Indoor suitability', 'indoorSuitability'],
      ['Balcony suitability', 'balconySuitability'],
    ],
  },
  {
    id: 'watering-seasons',
    title: 'Watering by season',
    items: [
      ['Watering', 'watering'],
      ['Summer watering', 'summerWatering'],
      ['Monsoon watering', 'monsoonWatering'],
      ['Winter watering', 'winterWatering'],
    ],
  },
  {
    id: 'soil-climate',
    title: 'Soil, drainage and climate',
    items: [
      ['Soil', 'soil'],
      ['Pot/drainage', 'potDrainage'],
      ['Temperature', 'temperature'],
      ['Humidity', 'humidity'],
    ],
  },
  {
    id: 'maintenance-propagation',
    title: 'Maintenance and propagation',
    items: [
      ['Fertilizer', 'fertilizer'],
      ['Pruning', 'pruning'],
      ['Repotting', 'repotting'],
      ['Propagation', 'propagation'],
    ],
  },
  {
    id: 'seasonal-care',
    title: 'Seasonal care',
    items: [
      ['Summer care', 'summerCare'],
      ['Monsoon care', 'monsoonCare'],
      ['Winter care', 'winterCare'],
    ],
  },
  {
    id: 'india-notes',
    title: 'India growing notes',
    items: [
      ['South India note', 'southIndiaNote'],
      ['North India note', 'northIndiaNote'],
    ],
  },
];

const TROUBLESHOOTING_DEFINITIONS = [
  ['Yellow leaves', 'yellowLeaves'],
  ['Leaf drop', 'leafDrop'],
  ['Soft stem', 'softStem'],
  ['Wrinkled leaves', 'wrinkledLeaves'],
  ['Leggy growth', 'leggyGrowth'],
  ['Sunburn', 'sunburn'],
  ['Pests', 'pests'],
  ['Root rot', 'rootRot'],
];

const LEAF_TROUBLESHOOTING_KEYS = new Set(['yellowLeaves', 'leafDrop', 'wrinkledLeaves']);

const CACTUS_OR_LEAFLESS_TAXONOMY_RE = /\b(?:cactus|cacti|stapeliad|leafless)\b/i;
const LEAFLESS_HABIT_RE = /\b(?:ribbed stem|radiating stem|columnar clumping stems|low clumping stems|pad-forming|globose cactus|columnar cactus)\b/i;

/**
 * Returns true when a product's catalogue metadata indicates a cactus or
 * leafless stem succulent so leaf-specific troubleshooting labels are omitted.
 */
export function isCactusOrLeaflessPlant(product = {}) {
  const careGuide = product?.careGuide || {};
  const taxonomyFields = [
    product?.category,
    careGuide.plantType,
    careGuide.siteCategory,
    careGuide.subcategory,
  ];
  if (taxonomyFields.some((value) => CACTUS_OR_LEAFLESS_TAXONOMY_RE.test(String(value || '')))) {
    return true;
  }

  const habitFields = [careGuide.subcategory, careGuide.growthHabit];
  return habitFields.some((value) => LEAFLESS_HABIT_RE.test(String(value || '')));
}

function buildTroubleshootingProblems(troubleshooting = {}, product = {}) {
  const omitLeafProblems = isCactusOrLeaflessPlant(product);
  return TROUBLESHOOTING_DEFINITIONS.map(([label, key]) => {
    if (omitLeafProblems && LEAF_TROUBLESHOOTING_KEYS.has(key)) return null;
    const entry = troubleshooting[key];
    if (!entry?.reason && !entry?.solution) return null;
    return {
      label,
      key,
      reason: entry.reason || '',
      solution: entry.solution || '',
    };
  }).filter(Boolean);
}

export const DEFAULT_SAFETY_PRECAUTION =
  'Toxicity varies by plant and is not confirmed for this variety — keep out of reach of pets and children and check with us before placing it where they can chew or ingest it.';

/**
 * Supported per-plant safety fields. Checked in order per item:
 * - `careGuide.toxicity` (falls back to `product.toxicity`)
 * - `careGuide.petSafety`
 * - `product.petSafe` (boolean formatted as Yes/No, or string)
 * - `careGuide.safetyNotes`
 *
 * When any supported field contains a non-empty value,
 * `buildProductCareSections()` renders a "Pet & child safety" section with
 * that exact data. Otherwise it renders `DEFAULT_SAFETY_PRECAUTION`.
 */
export const SUPPORTED_SAFETY_FIELDS = Object.freeze([
  'careGuide.toxicity',
  'product.toxicity',
  'careGuide.petSafety',
  'product.petSafe',
  'careGuide.safetyNotes',
]);

function cleanSafetyValue(value) {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value !== 'string') return '';
  const clean = compactText(value);
  if (!clean || /^(?:n\/a|na|null|undefined|-|—)$/i.test(clean)) return '';
  return clean;
}

/**
 * Extract per-plant pet and child safety items from supported fields without
 * inventing toxicity claims. Falls back to `DEFAULT_SAFETY_PRECAUTION` when no
 * per-plant data is present.
 */
export function getProductSafetyInfo(product = {}) {
  const safeProduct = product && typeof product === 'object' ? product : {};
  const careGuide = safeProduct.careGuide || {};
  const items = [];

  const toxicity = cleanSafetyValue(careGuide.toxicity) || cleanSafetyValue(safeProduct.toxicity);
  if (toxicity) {
    items.push({ label: 'Toxicity', key: 'toxicity', value: toxicity });
  }

  const petSafety = cleanSafetyValue(careGuide.petSafety);
  if (petSafety) {
    items.push({ label: 'Pet safety', key: 'petSafety', value: petSafety });
  }

  const petSafe = cleanSafetyValue(safeProduct.petSafe);
  if (petSafe) {
    items.push({ label: 'Pet safe', key: 'petSafe', value: petSafe });
  }

  const safetyNotes = cleanSafetyValue(careGuide.safetyNotes);
  if (safetyNotes) {
    items.push({ label: 'Safety notes', key: 'safetyNotes', value: safetyNotes });
  }

  if (items.length > 0) {
    return { hasSpecificData: true, items };
  }

  return {
    hasSpecificData: false,
    items: [
      {
        label: 'Pet & child safety',
        key: 'safetyPrecaution',
        value: DEFAULT_SAFETY_PRECAUTION,
      },
    ],
  };
}

export function buildProductCareSections(product = {}) {
  const safeProduct = product && typeof product === 'object' ? product : {};
  const careGuide = safeProduct.careGuide || {};
  const troubleshooting = safeProduct.troubleshooting || {};
  const careSections = CARE_SECTION_DEFINITIONS.map((section) => ({
    id: section.id,
    title: section.title,
    items: buildCareItems(careGuide, section.items),
  })).filter((section) => section.items.length > 0);

  const safetyInfo = getProductSafetyInfo(safeProduct);
  careSections.push({
    id: 'pet-child-safety',
    title: 'Pet & child safety',
    items: safetyInfo.items,
  });

  const problems = buildTroubleshootingProblems(troubleshooting, safeProduct);
  if (problems.length > 0) {
    careSections.push({
      id: 'common-problems',
      title: 'Common problems',
      problems,
    });
  }

  if (troubleshooting.recoveryTips) {
    careSections.push({
      id: 'recovery-tips',
      title: 'Recovery tips',
      items: [{ label: 'Recovery tips', key: 'recoveryTips', value: troubleshooting.recoveryTips }],
    });
  }

  return careSections;
}

export function mergeProductWithLocalEnrichment(product, localProduct) {
  if (!product) return localProduct || null;
  if (!localProduct) return product;

  const merged = {
    ...localProduct,
    ...product,
  };

  for (const key of ['seo', 'careGuide', 'schema', 'merchant', 'troubleshooting', 'identity']) {
    if (localProduct[key] || product[key]) {
      merged[key] = {
        ...(product[key] || {}),
        ...(localProduct[key] || {}),
      };
    }
  }

  if (Array.isArray(localProduct.faqs)) {
    merged.faqs = localProduct.faqs;
  } else if (Array.isArray(product.faqs)) {
    merged.faqs = product.faqs;
  }

  return merged;
}

export function buildProductStructuredData(product = {}, { baseUrl = SITE_URL } = {}) {
  const url = product.seo?.canonicalUrl || getProductCanonicalUrl(product, baseUrl);
  const image = getAbsoluteImageUrl(getPrimaryProductImage(product), baseUrl);
  const price = getProductPrice(product);
  const name = getProductDisplayName(product);
  const description = product.schema?.description || getProductMetaDescription(product);

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    description,
    image: [image],
    sku: getProductSku(product),
    brand: {
      '@type': 'Brand',
      name: product.schema?.brand || SITE_NAME,
    },
    category: getProductPublicCategory(product),
    url,
  };

  const size = normalizeIdentityPart(product.size);
  if (size) structuredData.size = size;

  if (price !== null) {
    structuredData.offers = {
      '@type': 'Offer',
      url,
      priceCurrency: 'INR',
      price,
      priceValidUntil: getDefaultPriceValidUntil(),
      availability: isProductInStock(product)
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: {
        '@id': `${baseUrl.replace(/\/$/, '')}/#organization`,
        '@type': 'Organization',
        name: SITE_NAME,
      },
      shippingDetails: buildOfferShippingDetailsSchema(),
      hasMerchantReturnPolicy: buildMerchantReturnPolicySchema(),
    };
  }

  return structuredData;
}

export function buildBreadcrumbStructuredData(product = {}, { baseUrl = SITE_URL } = {}) {
  const category = getProductPublicCategory(product);
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: `${baseUrl.replace(/\/$/, '')}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: category,
        item: `${baseUrl.replace(/\/$/, '')}/category/${encodeURIComponent(category)}`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: getProductDisplayName(product),
        item: getProductCanonicalUrl(product, baseUrl),
      },
    ],
  };
}

const BOILERPLATE_FAQ_PATTERNS = [
  /^it can, but only in a very bright window/i,
  /^stretching usually means the plant is not getting enough light/i,
  /^only after the soil has dried almost completely/i,
  /^occasional rain is fine, but soggy soil/i,
  /^repot when offsets fill the pot/i,
  /^water when the mix reaches the right dryness for its plant group/i,
  /^that usually means the plant wants brighter light/i,
  /^propagation depends on the (?:plant|form)\b/i,
  /^only if the indoor spot is bright enough for the plant(?:'|’)s flowering needs/i,
];

function isBoilerplateFaqAnswer(answer = '') {
  const clean = compactText(answer);
  return BOILERPLATE_FAQ_PATTERNS.some((pattern) => pattern.test(clean));
}

function getFaqTopic(question = '') {
  const clean = compactText(question).toLowerCase();
  if (!clean) return '';
  if (/\bhow often\b.*\bwater\b|\bhow much water\b|\bwater(?:ing)?\b.*\bevery day\b/.test(clean)) {
    return 'watering';
  }
  if (/\bhow much sun(?:light)?\b|\b(?:does|can)\b.*\b(?:need|like|take)\b.*\b(?:direct|full|strong)\s+sun\b/.test(clean)) {
    return 'sunlight';
  }
  if (/\bpot size\b|\bdrainage\b|\bneed a big pot\b|\bstay in a small pot\b/.test(clean)) {
    return 'pot-drainage';
  }
  if (/\bprice\b.*\bship|\bhow is it shipped\b/.test(clean)) {
    return 'price-shipping';
  }
  return '';
}

export function buildProductFaqs(product = {}) {
  if (!product || typeof product !== 'object') return [];

  const name = getProductDisplayName(product);
  const category = getProductPublicCategory(product);
  const price = getProductPrice(product);
  const size = normalizeIdentityPart(product.size);
  const sunlight = compactText(product.careGuide?.sunlight || product.sunlight);
  const watering = compactText(product.careGuide?.watering || product.watering);
  const potDrainage = compactText(product.careGuide?.potDrainage || product.careGuide?.soil);

  const specificExisting = Array.isArray(product.faqs)
    ? product.faqs
      .map((faq) => ({
        question: compactText(faq?.question),
        answer: compactText(faq?.answer),
      }))
      .filter((faq) => faq.question && faq.answer && !isBoilerplateFaqAnswer(faq.answer))
    : [];

  const derivedFaqs = [];

  if (sunlight) {
    const lightAnswer = /^(low|moderate|high)$/i.test(sunlight)
      ? `${name} (${category}) prefers ${sunlight.toLowerCase()} sunlight in Indian homes and balconies.`
      : `${name} grows best with: ${sunlight}`;
    derivedFaqs.push({
      question: `How much sunlight does ${name} need?`,
      answer: lightAnswer,
    });
  }

  if (watering) {
    const waterAnswer = /^(low|moderate|high)$/i.test(watering)
      ? `${name} needs ${watering.toLowerCase()} watering—let the gritty potting mix dry between waterings.`
      : `For ${name}: ${watering}`;
    derivedFaqs.push({
      question: `How often should I water ${name}?`,
      answer: waterAnswer,
    });
  }

  if (size || potDrainage) {
    const sizeText = size ? `Supplied at ${size} bare-root size.` : '';
    const potText = potDrainage ? ` ${potDrainage}` : ' Use a well-draining pot with a drainage hole.';
    derivedFaqs.push({
      question: `What pot size and drainage suit ${name}?`,
      answer: compactText(`${sizeText}${potText}`),
    });
  }

  if (price !== null) {
    const stockText = isProductInStock(product) ? 'currently in stock' : 'restocked periodically';
    derivedFaqs.push({
      question: `What is the price of ${name} and how is it shipped?`,
      answer: `${name} (${category}) is priced at ₹${price.toLocaleString('en-IN')} (${stockText}) and ships bare-root from our Coonoor nursery on Mondays and Wednesdays across India.`,
    });
  }

  const combined = [...derivedFaqs, ...specificExisting];
  const seenQuestions = new Set();
  const seenTopics = new Set();
  return combined.filter((faq) => {
    const key = compactText(faq.question).toLowerCase();
    const topic = getFaqTopic(faq.question);
    if (!key || seenQuestions.has(key)) return false;
    if (topic && seenTopics.has(topic)) return false;
    seenQuestions.add(key);
    if (topic) seenTopics.add(topic);
    return true;
  });
}

export function buildFaqStructuredData(product = {}) {
  const faqs = buildProductFaqs(product);
  if (faqs.length === 0) return null;

  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

export const PRODUCT_SEO_SITE = {
  name: SITE_NAME,
  url: SITE_URL,
};
