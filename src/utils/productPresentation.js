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
 * titles conflict with the verified species or static SEO/JSON-LD identity.
 */
export const STOREFRONT_IDENTITY_OVERRIDES = {
  '6': {
    title: 'Lakshmi Kamal',
    commonName: 'Lakshmi Kamal',
  },
  '74': {
    title: 'Senecio barbertonicus',
    commonName: 'Lemon Bean Bush',
  },
  '105': {
    title: 'Walking Iris',
    commonName: 'Walking Iris',
  },
  '127': {
    title: 'Aeonium Silver',
    commonName: 'Aeonium Silver',
  },
  '152': {
    title: 'Lilyturf',
    commonName: 'Lilyturf',
  },
  '186': {
    title: 'Tiger Tooth Aloe',
    commonName: 'Tiger Tooth Aloe',
  },
  '199': {
    title: 'Aloe Vera',
    commonName: 'Aloe Vera',
  },
  '220': {
    title: 'Peperomia caperata (Variegated)',
    commonName: 'Variegated Peperomia Caperata',
  },
};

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

  const idKey = product.id !== undefined && product.id !== null ? String(product.id).trim() : '';
  const override = idKey ? STOREFRONT_IDENTITY_OVERRIDES[idKey] : null;

  const normalized = { ...product };

  if (override) {
    normalized.title = override.title;
    normalized.commonName = override.commonName;
    if ('name' in normalized && normalized.name) {
      normalized.name = override.title;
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
  const safeProduct = normalizeCatalogProduct(product || {}) || {};
  const title = compactText(safeProduct.title)
    || compactText(safeProduct.commonName)
    || compactText(safeProduct.name)
    || 'Plant';
  const size = compactText(safeProduct.size);

  return size && !title.toLocaleLowerCase('en-IN').includes(size.toLocaleLowerCase('en-IN'))
    ? `${title} – ${size}`
    : title;
}

export function withStorefrontProductTitle(product = {}) {
  const normalized = normalizeCatalogProduct(product || {}) || {};
  return {
    ...normalized,
    name: getStorefrontProductTitle(normalized),
  };
}
