function compactText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

const SMALL_TITLE_WORDS = new Set([
  'a',
  'an',
  'and',
  'at',
  'by',
  'for',
  'in',
  'of',
  'on',
  'or',
  'the',
  'to',
  'with',
  'x',
]);

const CATALOG_TYPO_REPLACEMENTS = [
  [/\bpepromia\b/gi, 'Peperomia'],
  [/\bdraft\b/gi, 'Dwarf'],
  [/\bverigated\b/gi, 'Variegated'],
  [/\bportulakarea\b/gi, 'Portulacaria'],
  [/\bportulaka\b/gi, 'Portulaca'],
  [/\bdoller\b/gi, 'Dollar'],
  [/\bchlorophytm\b/gi, 'Chlorophytum'],
  [/\bopentia\b/gi, 'Opuntia'],
  [/\bopuntua\b/gi, 'Opuntia'],
  [/\bspyder\b/gi, 'Spider'],
];

const EXACT_NAME_NORMALIZATIONS = new Map([
  ['aloe vera normal', 'Aloe Vera'],
]);

/**
 * Curated storefront identity overrides for catalog items where Firestore
 * titles/categories conflict with the verified species or static SEO/JSON-LD
 * identity (54 Step-2 verified overrides + 7 curated overrides).
 *
 * Category override decisions (strictly applied ONLY where Firestore category
 * is plainly wrong vs verified repo siteCategory AND maps cleanly to a valid
 * primary storefront category in CATEGORIES from src/config/constants.js):
 * - Overridden (14):
 *   - 74 (Succulent -> Peperomia), 132 (Creeper -> Peperomia),
 *     161 (Others -> Succulent), 206 (Aloe -> Succulent),
 *     285 (Cactus -> Succulent), 297 (Echeveria -> Cactus),
 *     304 (Echeveria -> Crassula), 312 (Echeveria -> Haworthia)
 *   - 116 (Aloe -> Succulent), 271 (Aloe -> Succulent): repo siteCategory
 *     'Succulents' mapped to singular storefront category 'Succulent'.
 *   - 78 (Aloe -> Succulent), 145 (Aloe -> Succulent),
 *     296 (Echeveria -> Succulent): verified Gasteria (78, 145) and Euphorbia
 *     (296) are not in CATEGORIES, so mapped to the accurate broad storefront
 *     category 'Succulent' instead of leaving plainly wrong Aloe / Echeveria.
 *   - 134 (Sedum -> Creeper): verified Baby Tears Pilea (Pilea depressa,
 *     creeping/trailing foliage plant, repo siteCategory 'Hanging & Trailing
 *     Plants') is not a Sedum. 'Hanging' is boolean-flag filtered
 *     (product.hanging) in src/services/productService.js rather than matched
 *     on product.category, so overriding to 'Hanging' would break filter
 *     semantics; 'Creeper' is a valid product.category in CATEGORIES filtered
 *     by product.category === 'Creeper' and paired with 'Hanging' in
 *     src/utils/shopSearch.js (Firestore category/hanging flag cleanup still
 *     recommended later).
 * - Intentionally NOT overridden (left for Firestore/flag semantics):
 *   - 59, 90: repo 'Succulents' matches existing Firestore 'Succulent'.
 *   - 58, 84, 244, 251 ('Indoor Plants' vs Firestore 'Others') and
 *     111 ('Hanging & Trailing Plants' vs Firestore 'Succulent'): in
 *     src/services/productService.js, 'Indoor' and 'Hanging' are filtered via
 *     boolean flags (product.indoor / product.hanging), not product.category,
 *     and their existing Firestore categories ('Others' / 'Succulent') are not
 *     plainly wrong.
 *   - 217 (repo 'Crassula' vs Firestore 'Succulent') and 243, 246 (repo
 *     'Echeveria' vs Firestore 'Succulent'): Firestore 'Succulent' is broader
 *     rather than plainly wrong for Crassula / Graptoveria hybrids.
 */
export const STOREFRONT_IDENTITY_OVERRIDES = {
  '6': {
    title: 'Lakshmi Kamal',
    commonName: 'Lakshmi Kamal',
  },
  '32': {
    title: 'Spider Aloe Type',
    commonName: 'Spider Aloe Type',
  },
  '48': {
    title: "Peperomia 'Rosso'",
    commonName: "Peperomia 'Rosso'",
  },
  '58': {
    title: 'Resnova Spotted Bulb Plant',
    commonName: 'Resnova Spotted Bulb Plant',
  },
  '59': {
    title: 'Oval-leaf Ice Plant Type',
    commonName: 'Oval-leaf Ice Plant Type',
  },
  '60': {
    title: 'Emerald Ripple Peperomia',
    commonName: 'Emerald Ripple Peperomia',
  },
  '66': {
    title: 'Window Haworthia (Bayeri Type)',
    commonName: 'Window Haworthia (Bayeri Type)',
  },
  '68': {
    title: 'Haworthia Dot (Zebra Type)',
    commonName: 'Haworthia Dot (Zebra Type)',
  },
  '74': {
    title: 'Happy Bean Peperomia',
    commonName: 'Happy Bean Peperomia',
    category: 'Peperomia',
  },
  '78': {
    title: 'White-spotted Gasteria Type',
    commonName: 'White-spotted Gasteria Type',
    category: 'Succulent',
  },
  '84': {
    title: 'Silver Squill',
    commonName: 'Silver Squill',
  },
  '90': {
    title: "Molokini Portulaca ('Ihi)",
    commonName: "Molokini Portulaca ('Ihi)",
  },
  '104': {
    title: 'Holiday Cactus',
    commonName: 'Holiday Cactus',
  },
  // Provisional override per verification report ('Walking Iris' is unverified).
  '105': {
    title: 'Variegated Iris',
    commonName: 'Variegated Iris',
  },
  '111': {
    title: 'String of Tears',
    commonName: 'String of Tears',
  },
  '116': {
    title: 'Tuberculate Gasteraloe Type',
    commonName: 'Tuberculate Gasteraloe Type',
    category: 'Succulent',
  },
  '121': {
    title: 'Baby Rubber Plant (Green)',
    commonName: 'Baby Rubber Plant (Green)',
  },
  '127': {
    title: 'Aeonium Silver',
    commonName: 'Aeonium Silver',
  },
  '132': {
    title: 'Variegated Cupid Peperomia',
    commonName: 'Variegated Cupid Peperomia',
    category: 'Peperomia',
  },
  '134': {
    title: 'Baby Tears Pilea',
    commonName: 'Baby Tears Pilea',
    category: 'Creeper',
  },
  '145': {
    title: 'Dwarf Gasteria',
    commonName: 'Dwarf Gasteria',
    category: 'Succulent',
  },
  '148': {
    title: 'Common Ivy (Green)',
    commonName: 'Common Ivy (Green)',
  },
  '151': {
    title: 'Emerald Ripple Peperomia (Green)',
    commonName: 'Emerald Ripple Peperomia (Green)',
  },
  '152': {
    title: 'Lilyturf',
    commonName: 'Lilyturf',
  },
  '155': {
    title: 'Yellow-Flowering Echinopsis Cactus',
    commonName: 'Yellow-Flowering Echinopsis Cactus',
  },
  '161': {
    title: 'Portulaca (Purslane, Yellow)',
    commonName: 'Portulaca (Purslane, Yellow)',
    category: 'Succulent',
  },
  '164': {
    title: 'Lenophyllum Succulent Cluster',
    commonName: 'Lenophyllum Succulent Cluster',
  },
  '166': {
    title: "Echeveria 'Melaco'",
    commonName: "Echeveria 'Melaco'",
  },
  '168': {
    title: "Marnier's Kalanchoe",
    commonName: "Marnier's Kalanchoe",
  },
  '178': {
    title: 'Monstrose Tree Cactus (Big)',
    commonName: 'Monstrose Tree Cactus (Big)',
  },
  '182': {
    title: 'Jelly Bean Plant (Big)',
    commonName: 'Jelly Bean Plant (Big)',
  },
  '186': {
    title: 'Tiger Tooth Aloe',
    commonName: 'Tiger Tooth Aloe',
  },
  '197': {
    title: 'Tricolor Sedum',
    commonName: 'Tricolor Sedum',
  },
  '199': {
    title: 'Aloe Vera',
    commonName: 'Aloe Vera',
  },
  '200': {
    title: 'Variegated Wax Ivy (Green Border)',
    commonName: 'Variegated Wax Ivy (Green Border)',
  },
  '206': {
    title: "Gasteria 'Little Warty' (Spotted Gasteria)",
    commonName: "Gasteria 'Little Warty' (Spotted Gasteria)",
    category: 'Succulent',
  },
  '207': {
    title: 'Red-Edge Peperomia (Peperomia Black)',
    commonName: 'Red-Edge Peperomia (Peperomia Black)',
  },
  '212': {
    title: 'Echinopsis Cactus',
    commonName: 'Echinopsis Cactus',
  },
  '217': {
    title: 'Red Pagoda (Small Jain Temple)',
    commonName: 'Red Pagoda (Small Jain Temple)',
  },
  '220': {
    title: 'Peperomia caperata (Variegated)',
    commonName: 'Variegated Peperomia Caperata',
  },
  '225': {
    title: "Murdannia loriformis 'Bright Star'",
    commonName: "Murdannia loriformis 'Bright Star'",
  },
  '226': {
    title: 'Rhoeo Plant (Tradescantia spathacea)',
    commonName: 'Rhoeo Plant (Tradescantia spathacea)',
  },
  '232': {
    title: 'White-Veined Kleinia Succulent',
    commonName: 'White-Veined Kleinia Succulent',
  },
  '242': {
    title: 'Blue Echeveria Rosette',
    commonName: 'Blue Echeveria Rosette',
  },
  '243': {
    title: "Graptoveria 'Bashful'",
    commonName: "Graptoveria 'Bashful'",
  },
  '244': {
    title: 'Variegated White Moa',
    commonName: 'Variegated White Moa',
  },
  '246': {
    title: "Graptoveria 'Lovely Rose'",
    commonName: "Graptoveria 'Lovely Rose'",
  },
  '251': {
    title: "Tradescantia 'Nanouk'",
    commonName: "Tradescantia 'Nanouk'",
  },
  '262': {
    title: 'Long Normal Haworthia',
    commonName: 'Long Normal Haworthia',
  },
  '263': {
    title: 'Haworthia Resendeana (Big)',
    commonName: 'Haworthia Resendeana (Big)',
  },
  '264': {
    title: 'Dot Haworthia (Big)',
    commonName: 'Dot Haworthia (Big)',
  },
  '269': {
    title: 'Retuse Haworthia (Big)',
    commonName: 'Retuse Haworthia (Big)',
  },
  '271': {
    title: 'Glaucous Rosette Plant (Big)',
    commonName: 'Glaucous Rosette Plant (Big)',
    category: 'Succulent',
  },
  '274': {
    title: 'Brown Aloe (Big)',
    commonName: 'Brown Aloe (Big)',
  },
  '285': {
    title: 'Pickle Plant',
    commonName: 'Pickle Plant',
    category: 'Succulent',
  },
  '287': {
    title: 'Peacock Echeveria',
    commonName: 'Peacock Echeveria',
  },
  '291': {
    title: 'Clustering Pincushion Cactus',
    commonName: 'Clustering Pincushion Cactus',
  },
  '296': {
    title: 'Pincushion Euphorbia',
    commonName: 'Pincushion Euphorbia',
    category: 'Succulent',
  },
  '297': {
    title: 'Dancing Bones Cactus',
    commonName: 'Dancing Bones Cactus',
    category: 'Cactus',
  },
  '304': {
    title: 'Stacked Crassula (Red Pagoda Type)',
    commonName: 'Stacked Crassula (Red Pagoda Type)',
    category: 'Crassula',
  },
  '312': {
    title: 'Tessellated Haworthia',
    commonName: 'Tessellated Haworthia',
    category: 'Haworthia',
  },
};

export function getStorefrontIdentityOverride(product) {
  if (!product || typeof product !== 'object') return null;
  const rawId = product.productId !== undefined && product.productId !== null && String(product.productId).trim() !== ''
    ? product.productId
    : product.id;
  const idKey = rawId !== undefined && rawId !== null ? String(rawId).trim() : '';
  return idKey ? (STOREFRONT_IDENTITY_OVERRIDES[idKey] || null) : null;
}

function formatTitleWithSize(title, size) {
  const cleanTitle = compactText(title);
  const cleanSize = compactText(size);
  if (!cleanTitle) return '';
  return cleanSize && !cleanTitle.toLocaleLowerCase('en-IN').includes(cleanSize.toLocaleLowerCase('en-IN'))
    ? `${cleanTitle} – ${cleanSize}`
    : cleanTitle;
}

function extractStoredItemSize(item) {
  if (!item || typeof item !== 'object') return '';
  const explicitSize = compactText(item.size);
  if (explicitSize) return explicitSize;

  const rawName = compactText(item.name);
  if (!rawName) return '';

  // Preserve trailing " – <size>" suffix produced by getStorefrontProductTitle
  const match = rawName.match(/\s+–\s+([^–]+)$/);
  return match ? compactText(match[1]) : '';
}

function titleCaseToken(token, isFirstWord) {
  if (!token) return token;

  // Handle hyphenated words like "thick-leaved" or "green-pink"
  if (token.includes('-')) {
    return token
      .split('-')
      .map((part, idx) => titleCaseToken(part, isFirstWord && idx === 0))
      .join('-');
  }

  const match = token.match(/^([^A-Za-z]*)([A-Za-z]+)([^A-Za-z]*)$/);
  if (!match) return token;

  const [, leading, core, trailing] = match;
  const lower = core.toLowerCase();

  // Keep small connector words lowercase unless first word or after opening paren
  if (!isFirstWord && !leading.includes('(') && SMALL_TITLE_WORDS.has(lower)) {
    return `${leading}${lower}${trailing}`;
  }

  return `${leading}${lower.charAt(0).toUpperCase()}${lower.slice(1)}${trailing}`;
}

function titleCasePhrase(value) {
  // Ensure a space before "(" when attached directly to a word, e.g. "portulaka(green)"
  const spaced = value.replace(/([A-Za-z])\(/g, '$1 (');
  return spaced
    .split(/\s+/)
    .map((word, index) => {
      // Preserve apostrophe suffixes like "medusa's" -> "Medusa's"
      const apostropheIdx = word.indexOf("'");
      if (apostropheIdx > 0) {
        const head = word.slice(0, apostropheIdx);
        const tail = word.slice(apostropheIdx);
        return `${titleCaseToken(head, index === 0)}${tail.toLowerCase()}`;
      }
      return titleCaseToken(word, index === 0);
    })
    .join(' ');
}

export function normalizeCatalogName(value) {
  let text = compactText(value);
  if (!text) return '';

  const exactMatch = EXACT_NAME_NORMALIZATIONS.get(text.toLowerCase());
  if (exactMatch) return exactMatch;

  for (const [pattern, replacement] of CATALOG_TYPO_REPLACEMENTS) {
    text = text.replace(pattern, replacement);
  }

  // Title-case any plant name that starts with a lowercase letter while
  // preserving intentional binomial casing on already-capitalized names
  // (e.g. "Sempervivum tectorum", "Haworthia cooperi Large Cluster").
  if (/^[a-z]/.test(text)) {
    text = titleCasePhrase(text);
  } else {
    text = text.replace(/([A-Za-z])\(/g, '$1 (');
  }

  return text;
}

export function normalizeCatalogProduct(product) {
  if (!product || typeof product !== 'object') return product;

  const override = getStorefrontIdentityOverride(product);

  const normalized = { ...product };

  // internalName is ADMIN-ONLY: preserve the raw incoming worker name (trimmed/
  // compacted, original casing). Customer code must never display or search it.
  if (typeof normalized.internalName === 'string' && normalized.internalName.trim()) {
    normalized.internalName = compactText(normalized.internalName);
  } else if (typeof product.name === 'string' && product.name.trim()) {
    normalized.internalName = compactText(product.name);
  }

  if (override) {
    normalized.title = override.title;
    normalized.commonName = override.commonName;
    if ('name' in normalized && normalized.name) {
      normalized.name = override.title;
    }
    if (override.category) {
      normalized.category = override.category;
    }
    return normalized;
  }

  if (typeof normalized.title === 'string' && normalized.title.trim()) {
    normalized.title = normalizeCatalogName(normalized.title);
  }
  if (typeof normalized.commonName === 'string' && normalized.commonName.trim()) {
    normalized.commonName = normalizeCatalogName(normalized.commonName);
  }
  if (typeof normalized.name === 'string' && normalized.name.trim()) {
    normalized.name = normalizeCatalogName(normalized.name);
  }

  return normalized;
}

export function getStorefrontProductTitle(product = {}) {
  const override = getStorefrontIdentityOverride(product);
  const safeProduct = normalizeCatalogProduct(product || {}) || {};
  const title = compactText(safeProduct.title)
    || compactText(safeProduct.commonName)
    || 'Plant';
  const size = compactText(safeProduct.size) || (override ? extractStoredItemSize(product) : '');

  return formatTitleWithSize(title, size) || 'Plant';
}

export function withStorefrontProductTitle(product = {}) {
  const normalized = normalizeCatalogProduct(product || {}) || {};
  // Never leak admin-only internalName into cart/wishlist snapshots.
  delete normalized.internalName;
  return {
    ...normalized,
    name: getStorefrontProductTitle(product),
  };
}

/**
 * Display-only helper for stored cart, wishlist, checkout, or order items.
 * For plants with a verified storefront identity override, returns the verified
 * name (+ stored size suffix if present) without mutating stored records.
 * Non-override items keep their stored name unchanged.
 */
export function getVerifiedStoredItemName(item = {}) {
  if (!item || typeof item !== 'object') return '';

  const override = getStorefrontIdentityOverride(item);
  if (!override) {
    return typeof item.name === 'string' ? item.name : compactText(item.name);
  }

  return formatTitleWithSize(override.title, extractStoredItemSize(item));
}

/**
 * Normalizes a stored cart/wishlist item on read without mutating the source
 * object or rewriting persisted storage. Only display identity fields are
 * updated for override plants; price, quantity, productId, id, and imageUrl
 * are preserved untouched.
 */
export function normalizeStoredCartItem(item) {
  if (!item || typeof item !== 'object') return item;

  const override = getStorefrontIdentityOverride(item);
  if (!override) {
    if (!('internalName' in item)) return item;
    const cleaned = { ...item };
    delete cleaned.internalName;
    return cleaned;
  }

  const verifiedName = formatTitleWithSize(override.title, extractStoredItemSize(item));
  const normalized = {
    ...item,
    name: verifiedName,
  };
  delete normalized.internalName;

  if ('title' in normalized && normalized.title) {
    normalized.title = override.title;
  }
  if ('commonName' in normalized && normalized.commonName) {
    normalized.commonName = override.commonName;
  }
  if (override.category && 'category' in normalized && normalized.category) {
    normalized.category = override.category;
  }

  return normalized;
}

export function normalizeStoredCartItems(items) {
  if (!Array.isArray(items)) return [];
  return items.map((item) => normalizeStoredCartItem(item));
}

/**
 * Display-only resolver for order item names (including historical orders).
 * Stored order documents in Firestore are never modified. For override plants,
 * the verified override name always takes precedence over Firestore
 * product.title and over stored item.name.
 */
export function resolveOrderItemNames(item = {}, product = null) {
  const safeItem = item && typeof item === 'object' ? item : {};
  const override = getStorefrontIdentityOverride(safeItem)
    || getStorefrontIdentityOverride(product);

  if (override) {
    const size = extractStoredItemSize(safeItem);
    return {
      title: formatTitleWithSize(override.title, size),
      commonName: formatTitleWithSize(override.commonName || override.title, size),
    };
  }

  if (product) {
    const title = product.title || safeItem.name || product.commonName || '';
    const commonName = product.commonName || safeItem.name || title || '';
    return { title, commonName };
  }

  const fallback = safeItem.name || '';
  return { title: fallback, commonName: fallback };
}
