import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import {
  DEFAULT_SAFETY_PRECAUTION,
  SUPPORTED_SAFETY_FIELDS,
  buildFaqStructuredData,
  buildProductCareSections,
  buildProductFaqs,
  buildProductStructuredData,
  extractProductIdFromParam,
  findDuplicateProductSeoIdentities,
  formatProductTaxonomyLine,
  getProductCanonicalUrl,
  getProductDisplayName,
  getProductLongDescription,
  getProductMetaDescription,
  getProductMetaTitle,
  getProductPath,
  getProductPublicCategory,
  getProductSafetyInfo,
  getProductSku,
  getProductTaxonomy,
  getProductVariantSummary,
  isCactusOrLeaflessPlant,
  mergeProductWithLocalEnrichment,
  slugify,
} from '../src/utils/productSeo.js';

test('product SEO paths keep the existing id-first route style', () => {
  const product = {
    id: '1',
    title: 'Sempervivum Tectorum',
    seo: { slug: 'sempervivum-tectorum-1' },
  };

  assert.equal(getProductPath(product), '/plant/1-sempervivum-tectorum/');
  assert.equal(extractProductIdFromParam('1-sempervivum-tectorum'), '1');
  assert.equal(extractProductIdFromParam('sempervivum-tectorum-1'), '1');
  assert.equal(extractProductIdFromParam('L12-rare-succulent'), 'L12');
});

test('public product category falls back to SEO care metadata when storefront category is generic', () => {
  assert.equal(getProductPublicCategory({
    category: 'Plants',
    careGuide: {
      siteCategory: 'Succulent',
      plantType: 'Foliage plant',
    },
  }), 'Succulent');

  assert.equal(getProductPublicCategory({
    category: 'Cactus',
    careGuide: {
      siteCategory: 'Succulent',
    },
  }), 'Cactus');

  assert.equal(getProductPublicCategory({
    careGuide: {
      plantType: 'Cactus',
    },
  }), 'Cactus');

  assert.equal(getProductPublicCategory({
    category: 'Plants',
  }), 'Plants');
});

test('local enrichment merges additively while Firestore storefront fields win', () => {
  const firestoreProduct = {
    id: '1',
    commonName: 'Red tip live',
    title: 'Sempervivum Tectorum live',
    salesPrice: 75,
    available: true,
    description: 'Keep this live description.',
  };
  const localProduct = {
    id: '1',
    commonName: 'Red tip local',
    title: 'Sempervivum tectorum local',
    salesPrice: 69,
    description: 'Generated description should not overwrite live.',
    seo: { slug: 'sempervivum-tectorum-1', metaTitle: 'Sempervivum tectorum Care Guide' },
    careGuide: { quickAnswer: 'Bright light and careful watering.' },
  };

  const merged = mergeProductWithLocalEnrichment(firestoreProduct, localProduct);

  assert.equal(merged.commonName, 'Red tip live');
  assert.equal(merged.title, 'Sempervivum Tectorum live');
  assert.equal(merged.salesPrice, 75);
  assert.equal(merged.description, 'Keep this live description.');
  assert.equal(merged.seo.metaTitle, 'Sempervivum tectorum Care Guide');
  assert.equal(merged.careGuide.quickAnswer, 'Bright light and careful watering.');
});

test('product detail descriptions use enriched data instead of Firebase description', () => {
  const firestoreProduct = {
    id: '2',
    title: 'Bergeranthus live title',
    salesPrice: 49,
    description: 'Old Firebase description should not be shown on the plant page.',
    careGuide: {
      longDescription: 'Old Firebase care guide should not win.',
      quickAnswer: 'Old Firebase quick answer should not win.',
    },
    faqs: [{ question: 'Old question?', answer: 'Old answer.' }],
  };
  const localProduct = {
    id: '2',
    title: 'Bergeranthus local title',
    salesPrice: 49,
    description: 'Protected local legacy description should not be shown either.',
    seo: {
      metaDescription: 'New enriched SEO description.',
    },
    careGuide: {
      longDescription: 'New enriched long description for the individual plant page.',
      quickAnswer: 'New enriched quick answer.',
    },
    faqs: [{ question: 'New question?', answer: 'New answer.' }],
  };

  const merged = mergeProductWithLocalEnrichment(firestoreProduct, localProduct);

  assert.equal(merged.title, 'Bergeranthus live title');
  assert.equal(merged.salesPrice, 49);
  assert.equal(merged.description, 'Old Firebase description should not be shown on the plant page.');
  assert.equal(merged.careGuide.quickAnswer, 'New enriched quick answer.');
  assert.deepEqual(merged.faqs, [{ question: 'New question?', answer: 'New answer.' }]);
  assert.equal(getProductLongDescription(merged), 'New enriched long description for the individual plant page.');
  assert.match(getProductMetaDescription(merged), /Buy Bergeranthus \(Yellow-Flowering Mesemb\) at ₹49, bare-root from Coonoor, ships across India/);
  assert.ok(getProductMetaDescription(merged).length <= 155);
});

test('saleable product meta titles lead with buying intent', () => {
  assert.equal(getProductMetaTitle({
    id: '1',
    title: 'Sempervivum tectorum',
    available: true,
    salesPrice: 59,
    seo: {
      metaTitle: 'Sempervivum tectorum Care Guide and Plant Details',
    },
    merchant: {
      title: 'Sempervivum tectorum Plant',
    },
  }), 'Buy Sempervivum tectorum Online');
});

test('product SEO identity uses storefront common name and offered size', () => {
  const large = {
    id: '53',
    commonName: 'Haworthia attenuata Wide Stripe',
    size: 'Large Cluster',
    title: 'Zebra Haworthia',
    available: true,
    salesPrice: 79,
    merchant: { title: 'Zebra Haworthia' },
    schema: { name: 'Zebra Haworthia' },
    seo: { slug: 'zebra-haworthia-53', metaDescription: 'Shared care description.' },
  };
  const small = { ...large, id: '67', size: 'Small Rosette' };

  assert.equal(getProductDisplayName(large), 'Haworthia attenuata Wide Stripe – Large Cluster');
  assert.notEqual(getProductDisplayName(large), getProductDisplayName(small));
  assert.equal(getProductMetaTitle(large), 'Buy Haworthia attenuata Wide Stripe – Large Cluster Online');
  assert.match(getProductMetaDescription(large), /Haworthia attenuata Wide Stripe – Large Cluster/);
  assert.equal(
    getProductVariantSummary(large),
    'Variety: Haworthia attenuata Wide Stripe. Offered size: Large Cluster.'
  );
});

test('product SEO identity does not append a size already present in the common name', () => {
  assert.equal(getProductDisplayName({
    commonName: 'Zebra Haworthia Large Cluster',
    size: 'Large Cluster',
  }), 'Zebra Haworthia Large Cluster');
});

test('variant summary keeps a fallback merchant name separate from its size', () => {
  const product = {
    merchant: { title: 'Zebra Haworthia' },
    size: 'Large Cluster',
  };

  assert.equal(getProductDisplayName(product), 'Zebra Haworthia – Large Cluster');
  assert.equal(
    getProductVariantSummary(product),
    'Variety: Zebra Haworthia. Offered size: Large Cluster.'
  );
});

test('product SEO identity retains safe fallbacks and canonical paths', () => {
  const product = { id: '53', title: 'Zebra Haworthia', seo: { slug: 'zebra-haworthia-53' } };

  assert.equal(getProductDisplayName(product), 'Zebra Haworthia');
  assert.equal(getProductVariantSummary(product), 'Variety: Zebra Haworthia.');
  assert.equal(
    getProductCanonicalUrl(product),
    'https://rosaryplanthouse.com/plant/53-zebra-haworthia/'
  );
});

test('duplicate SEO identity detection reports colliding indexable products', () => {
  const duplicates = findDuplicateProductSeoIdentities([
    {
      id: '53', commonName: 'Zebra Haworthia', size: 'Large', seoStatus: 'published',
      identityVerified: true, available: true, salesPrice: 79,
    },
    {
      id: '276', commonName: 'Zebra Haworthia', size: 'Large', seoStatus: 'published',
      identityVerified: true, available: true, salesPrice: 69,
    },
    {
      id: '275', commonName: 'Zebra Haworthia', size: 'Small', seoStatus: 'published',
      identityVerified: true, available: true, salesPrice: 59,
    },
  ]);

  assert.deepEqual(duplicates, [{
    identity: 'Zebra Haworthia – Large',
    productIds: ['53', '276'],
  }]);
});

test('product care sections organize enriched care and troubleshooting fields', () => {
  const product = {
    careGuide: {
      growthHabit: 'Low clumping mound',
      matureSize: '8-15 cm tall and wider with age.',
      shortDescription: 'Compact mesemb succulent.',
      sunlight: 'Bright light with gentle direct sun.',
      bestPlacement: 'Sunny covered balcony.',
      directSunTolerance: 'Morning sun is ideal.',
      indoorSuitability: 'Only in a very bright window.',
      balconySuitability: 'Excellent in bright covered balconies.',
      watering: 'Water only after the mix dries.',
      summerWatering: 'Every 5-8 days.',
      monsoonWatering: 'Keep much drier.',
      winterWatering: 'Every 10-14 days.',
      soil: 'Gritty cactus mix.',
      potDrainage: 'Drainage hole essential.',
      temperature: '12-32 C.',
      humidity: 'Low humidity with airflow.',
      fertilizer: 'Light cactus feed.',
      pruning: 'Remove spent flowers.',
      repotting: 'Repot every 1-2 years.',
      propagation: 'Division or seed.',
      summerCare: 'Protect roots from overheating.',
      monsoonCare: 'Avoid continuous rain.',
      winterCare: 'Keep bright and dry.',
      southIndiaNote: 'Use extra airflow.',
      northIndiaNote: 'Bright winter sun is helpful.',
    },
    troubleshooting: {
      yellowLeaves: {
        reason: 'Overwatering or low light.',
        solution: 'Dry the mix and improve light.',
      },
      rootRot: {
        reason: 'Roots stayed wet too long.',
        solution: 'Trim damaged roots and repot.',
      },
      recoveryTips: 'Trim dead growth and resume care slowly.',
    },
  };

  const sections = buildProductCareSections(product);
  const sectionById = new Map(sections.map((section) => [section.id, section]));

  assert.deepEqual(
    sectionById.get('plant-profile').items.map((item) => item.label),
    ['Growth habit', 'Mature size', 'Short description']
  );
  assert.deepEqual(
    sectionById.get('placement-light').items.map((item) => item.label),
    ['Sunlight', 'Best placement', 'Direct sun tolerance', 'Indoor suitability', 'Balcony suitability']
  );
  assert.deepEqual(
    sectionById.get('watering-seasons').items.map((item) => item.label),
    ['Watering', 'Summer watering', 'Monsoon watering', 'Winter watering']
  );
  assert.deepEqual(
    sectionById.get('soil-climate').items.map((item) => item.label),
    ['Soil', 'Pot/drainage', 'Temperature', 'Humidity']
  );
  assert.equal(sectionById.get('common-problems').problems[0].label, 'Yellow leaves');
  assert.equal(sectionById.get('common-problems').problems[0].reason, 'Overwatering or low light.');
  assert.equal(sectionById.get('recovery-tips').items[0].value, 'Trim dead growth and resume care slowly.');
});

test('product structured data includes merchant offer details and canonical URL', () => {
  const schema = buildProductStructuredData({
    id: '1',
    title: 'Sempervivum tectorum',
    commonName: 'Red tip',
    size: 'Large Rosette',
    imageUrl: 'https://example.com/1.jpg',
    salesPrice: 69,
    available: true,
    seo: {
      canonicalUrl: 'https://rosaryplanthouse.com/plant/1-sempervivum-tectorum/',
      metaDescription: 'Care guide for Sempervivum tectorum.',
    },
    schema: {
      name: 'Sempervivum tectorum',
      description: 'A hardy rosette succulent.',
    },
  });

  assert.equal(schema['@type'], 'Product');
  assert.equal(schema.url, 'https://rosaryplanthouse.com/plant/1-sempervivum-tectorum/');
  assert.equal(schema.offers.priceCurrency, 'INR');
  assert.equal(schema.offers.price, 69);
  assert.match(schema.offers.priceValidUntil, /^\d{4}-12-31$/);
  assert.equal(schema.offers.availability, 'https://schema.org/InStock');
  assert.equal(schema.offers.itemCondition, 'https://schema.org/NewCondition');
  assert.equal(schema.offers.seller['@id'], 'https://rosaryplanthouse.com/#organization');
  assert.deepEqual(schema.offers.shippingDetails, {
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
  });
  assert.equal(schema.offers.hasMerchantReturnPolicy['@type'], 'MerchantReturnPolicy');
  assert.equal(schema.offers.hasMerchantReturnPolicy['@id'], 'https://rosaryplanthouse.com/policies#transit-damage-policy');
  assert.equal(schema.offers.hasMerchantReturnPolicy.applicableCountry, 'IN');
  assert.equal(
    schema.offers.hasMerchantReturnPolicy.returnPolicyCategory,
    'https://schema.org/MerchantReturnFiniteReturnWindow'
  );
  assert.equal(schema.offers.hasMerchantReturnPolicy.merchantReturnDays, 2);
  assert.equal(schema.offers.hasMerchantReturnPolicy.returnFees, 'https://schema.org/FreeReturn');
  assert.equal('returnMethod' in schema.offers.hasMerchantReturnPolicy, false);
  assert.equal(schema.brand.name, 'Rosary Plant House');
  assert.equal(schema.name, 'Red tip – Large Rosette');
  assert.equal(schema.size, 'Large Rosette');
});

test('product structured data omits offers when unpriced and fallback meta description includes buyer signals', () => {
  const unpricedProduct = {
    id: '9',
    commonName: 'Echeveria Lola',
    size: 'Medium Rosette',
    available: true,
  };
  const unpricedSchema = buildProductStructuredData(unpricedProduct);
  assert.equal('offers' in unpricedSchema, false);
  assert.match(getProductMetaDescription(unpricedProduct), /Ruby Necklace \(String of Necklaces\) – Medium Rosette/);
  assert.match(getProductMetaDescription(unpricedProduct), /Coonoor nursery/i);
  assert.match(getProductMetaDescription(unpricedProduct), /India/i);

  const pricedFallbackDesc = getProductMetaDescription({
    ...unpricedProduct,
    salesPrice: 99,
  });
  assert.match(pricedFallbackDesc, /₹99/);
  assert.match(pricedFallbackDesc, /bare-root from Coonoor/i);
  assert.match(pricedFallbackDesc, /ships across India/i);
  assert.ok(pricedFallbackDesc.length <= 155);
});

test('product FAQs replace repetitive boilerplate with plant-specific care and buying facts', () => {
  const product = {
    id: '1',
    commonName: 'Sempervivum tectorum',
    size: '2 inch',
    category: 'Succulent',
    salesPrice: 69,
    available: true,
    careGuide: {
      sunlight: '4-6 hours of gentle direct sun.',
      watering: 'Water thoroughly after the mix dries.',
      potDrainage: 'Use a pot with a drainage hole.',
    },
    faqs: [
      { question: 'Can it grow indoors?', answer: 'It can, but only in a very bright window with some direct sun.' },
      { question: 'Does it make offsets?', answer: 'Yes, healthy Sempervivum forms baby rosettes around the mother plant.' },
    ],
  };

  const faqs = buildProductFaqs(product);
  assert.ok(faqs.some((f) => /4-6 hours of gentle direct sun/i.test(f.answer)));
  assert.ok(faqs.some((f) => /₹69/.test(f.answer) && /Succulent/.test(f.answer)));
  assert.ok(faqs.some((f) => /2 inch/.test(f.answer)));
  assert.ok(faqs.every((f) => !/^It can, but only in a very bright window/i.test(f.answer)));

  const faqSchema = buildFaqStructuredData(product);
  assert.equal(faqSchema['@type'], 'FAQPage');
  assert.ok(faqSchema.mainEntity.length >= 4);
  assert.deepEqual(
    faqSchema.mainEntity.map((entry) => ({
      question: entry.name,
      answer: entry.acceptedAnswer.text,
    })),
    faqs
  );
});

test('product FAQs deduplicate overlapping topics and match FAQPage schema exactly', () => {
  const sampleProduct = {
    id: '58',
    commonName: 'Scilla siberica',
    size: '2 inch',
    category: 'Succulent',
    salesPrice: 89,
    available: true,
    careGuide: {
      sunlight: 'Bright light with gentle direct sun or very bright filtered light.',
      watering: 'Water deeply, then let the mix dry well before the next watering.',
      potDrainage: 'Use a pot with a good drainage hole and avoid trapped saucer water.',
    },
    faqs: [
      {
        question: 'Can Spotted Gasteria Type grow indoors?',
        answer: 'Yes, if Spotted Gasteria Type gets bright light and the potting mix dries properly between waterings.',
      },
      {
        question: 'How often should I water Spotted Gasteria Type?',
        answer: 'Water thoroughly, then wait until the mix has dried well before watering again.',
      },
      {
        question: 'Does Spotted Gasteria Type need direct sun?',
        answer: 'Morning sun is usually fine; acclimate before harsh afternoon exposure.',
      },
      {
        question: 'Can Spotted Gasteria Type grow indoors?',
        answer: 'Duplicate exact question should be removed.',
      },
      {
        question: 'How do I propagate Spotted Gasteria Type?',
        answer: 'Offsets, stem cuttings, or leaves can often be used depending on the plant\'s growth habit.',
      },
    ],
  };

  const faqs = buildProductFaqs(sampleProduct);
  const faqSchema = buildFaqStructuredData(sampleProduct);

  assert.equal(faqSchema['@type'], 'FAQPage');
  assert.deepEqual(
    faqSchema.mainEntity.map((entry) => ({
      question: entry.name,
      answer: entry.acceptedAnswer.text,
    })),
    faqs
  );

  const normalizedQuestions = faqs.map((faq) => faq.question.trim().toLowerCase());
  assert.equal(new Set(normalizedQuestions).size, normalizedQuestions.length, 'FAQ questions must be unique');
  assert.equal(
    faqs.filter((faq) => /how often.*water/i.test(faq.question)).length,
    1,
    'watering topic should not be duplicated'
  );
  assert.equal(
    faqs.filter((faq) => /sunlight|direct sun|full sun/i.test(faq.question)).length,
    1,
    'sunlight topic should not be duplicated'
  );
  assert.ok(faqs.some((faq) => /grow indoors/i.test(faq.question)));
  assert.ok(faqs.some((faq) => /propagate/i.test(faq.question)));
});

test('ProductCareDetails uses buildProductFaqs as single source of truth and sample catalogue plants match schema', () => {
  const careDetailsSource = fs.readFileSync('src/components/ProductCareDetails.jsx', 'utf8');
  assert.match(careDetailsSource, /\bbuildProductFaqs\b/);
  assert.doesNotMatch(careDetailsSource, /function\s+getFaqs\b/);
  assert.doesNotMatch(careDetailsSource, /product\?\.faqs/);

  const catalogue = JSON.parse(fs.readFileSync('src/data/products.json', 'utf8'));
  for (const id of ['1', '32', '58']) {
    const product = catalogue.find((item) => String(item.id) === id);
    assert.ok(product, `Expected plant ${id} in src/data/products.json`);

    const faqs = buildProductFaqs(product);
    const faqSchema = buildFaqStructuredData(product);
    assert.ok(faqs.length > 0, `Expected FAQs for plant ${id}`);
    assert.ok(faqSchema, `Expected FAQPage schema for plant ${id}`);
    assert.deepEqual(
      faqSchema.mainEntity.map((entry) => ({
        question: entry.name,
        answer: entry.acceptedAnswer.text,
      })),
      faqs,
      `Schema mainEntity must equal buildProductFaqs for plant ${id}`
    );

    const normalizedQuestions = faqs.map((faq) => faq.question.trim().toLowerCase());
    assert.equal(
      new Set(normalizedQuestions).size,
      normalizedQuestions.length,
      `Duplicate FAQ questions found for plant ${id}`
    );
  }
});

test('getProductSku produces stable canonical SKUs independent of display title and ignores truncated stored SKUs', () => {
  const base = {
    id: '4',
    commonName: 'Original Display Name',
    title: 'Original Title',
    schema: {
      name: 'Haworthia cooperi variegated',
      sku: 'RPH-4-HAWORTHIA-COOPERI-',
    },
    merchant: {
      sku: 'RPH-4-HAWORTHIA-',
    },
    careGuide: {
      scientificName: 'Haworthia cooperi',
    },
    seo: {
      slug: 'haworthia-cooperi-variegated-4',
    },
  };

  assert.equal(getProductSku(base), 'RPH-4-HAWORTHIA-COOPERI-VARIEGATED');
  assert.equal(
    getProductSku({ ...base, commonName: 'Completely Different Display Title', title: 'Renamed Plant' }),
    'RPH-4-HAWORTHIA-COOPERI-VARIEGATED',
    'SKU must not change when only display title changes'
  );
  assert.equal(
    buildProductStructuredData(base).sku,
    'RPH-4-HAWORTHIA-COOPERI-VARIEGATED',
    'Product JSON-LD schema must emit canonical SKU'
  );

  assert.equal(
    getProductSku({ id: '10', careGuide: { scientificName: 'Huernia zebrina' }, seo: { slug: 'lifesaver-cactus-10' } }),
    'RPH-10-HUERNIA-ZEBRINA'
  );
  assert.equal(
    getProductSku({ id: '10', seo: { slug: 'lifesaver-cactus-10' } }),
    'RPH-10-LIFESAVER-CACTUS'
  );
  assert.equal(
    getProductSku({ id: '99', title: 'Display Only Name' }),
    'RPH-99'
  );
  assert.equal(getProductSku({}), '');
});

test('all 313 catalogue canonical SKUs are unique, complete, uppercase, and free of trailing or double hyphens', () => {
  const catalogue = JSON.parse(fs.readFileSync('src/data/products.json', 'utf8'));
  assert.equal(catalogue.length, 313);

  const skus = new Set();
  for (const product of catalogue) {
    const sku = getProductSku(product);
    const expectedSlug = slugify(product.schema?.name).toUpperCase();

    assert.ok(sku.startsWith(`RPH-${product.id}-`), `SKU missing RPH-<id>- prefix for plant ${product.id}: ${sku}`);
    assert.equal(sku, sku.toUpperCase(), `SKU must be uppercase for plant ${product.id}: ${sku}`);
    assert.doesNotMatch(sku, /-$/, `SKU ends with dangling hyphen for plant ${product.id}: ${sku}`);
    assert.doesNotMatch(sku, /--/, `SKU contains double hyphen for plant ${product.id}: ${sku}`);
    assert.match(sku, /^RPH-[A-Z0-9]+-[A-Z0-9]+(?:-[A-Z0-9]+)*$/, `Invalid SKU characters for plant ${product.id}: ${sku}`);
    assert.ok(sku.length <= 50, `SKU exceeds Google Merchant Center 50-char limit for plant ${product.id}: ${sku} (${sku.length})`);
    assert.equal(sku, `RPH-${product.id}-${expectedSlug}`, `SKU truncated or diverged from schema.name slug for plant ${product.id}: ${sku}`);
    assert.equal(skus.has(sku), false, `Duplicate SKU detected: ${sku}`);
    skus.add(sku);
  }

  assert.equal(skus.size, 313);

  const byId = new Map(catalogue.map((p) => [String(p.id), p]));
  assert.equal(getProductSku(byId.get('1')), 'RPH-1-SEMPERVIVUM-TECTORUM');
  assert.equal(getProductSku(byId.get('4')), 'RPH-4-WINDOW-HAWORTHIA-PALE-GREEN-TYPE');
  assert.equal(getProductSku(byId.get('10')), 'RPH-10-LIFESAVER-CACTUS');
  assert.equal(getProductSku(byId.get('32')), 'RPH-32-SPIDER-ALOE-TYPE');
  assert.equal(getProductSku(byId.get('105')), 'RPH-105-VARIEGATED-IRIS');
});

test('placeholder FAQ answers are filtered even without derived watering FAQ or topic match', () => {
  const productWithoutWatering = {
    id: 'test-placeholder',
    commonName: 'Mystery Succulent',
    category: 'Succulent',
    faqs: [
      {
        question: 'When should I give it moisture?',
        answer: 'Water when the mix reaches the right dryness for its plant group, and avoid waterlogged soil.',
      },
      {
        question: 'Why does it look tall?',
        answer: 'That usually means the plant wants brighter light.',
      },
      {
        question: 'How do I multiply it?',
        answer: 'Propagation depends on the plant, but cuttings or division are often used.',
      },
      {
        question: 'Can it make more plants?',
        answer: 'Propagation depends on the form, but cuttings or offsets are common methods.',
      },
      {
        question: 'Will it bloom inside?',
        answer: "Only if the indoor spot is bright enough for the plant's flowering needs.",
      },
      {
        question: 'Does it grow offsets?',
        answer: 'Yes, mature rosettes steadily form offsets around the base.',
      },
    ],
  };

  const faqs = buildProductFaqs(productWithoutWatering);
  assert.deepEqual(faqs, [
    {
      question: 'Does it grow offsets?',
      answer: 'Yes, mature rosettes steadily form offsets around the base.',
    },
  ]);

  const faqSchema = buildFaqStructuredData(productWithoutWatering);
  assert.equal(faqSchema.mainEntity.length, 1);
  assert.equal(faqSchema.mainEntity[0].name, 'Does it grow offsets?');
});

test('troubleshooting omits leaf-specific entries for cactus and leafless fixtures and keeps them for leafy plants', () => {
  const fullTroubleshooting = {
    yellowLeaves: { reason: 'Overwatering.', solution: 'Let soil dry.' },
    leafDrop: { reason: 'Stress.', solution: 'Stabilize care.' },
    softStem: { reason: 'Excess moisture.', solution: 'Reduce watering.' },
    wrinkledLeaves: { reason: 'Dehydration.', solution: 'Water deeply.' },
    leggyGrowth: { reason: 'Low light.', solution: 'Move to brighter spot.' },
    sunburn: { reason: 'Harsh sun.', solution: 'Acclimate gradually.' },
    pests: { reason: 'Mealybugs.', solution: 'Isolate and treat.' },
    rootRot: { reason: 'Soggy roots.', solution: 'Repot in gritty mix.' },
    recoveryTips: 'Trim dead growth and resume care slowly.',
  };

  const cactusFixture = {
    id: 'fx-cactus',
    careGuide: { plantType: 'Cactus', siteCategory: 'Cactus', subcategory: 'Pad-forming cactus' },
    troubleshooting: fullTroubleshooting,
  };
  const leaflessFixture = {
    id: 'fx-stapeliad',
    careGuide: { plantType: 'Succulent', siteCategory: 'Succulent', subcategory: 'Stapeliad succulent', growthHabit: 'Low clumping stems' },
    troubleshooting: fullTroubleshooting,
  };
  const leafySucculentFixture = {
    id: 'fx-echeveria',
    careGuide: { plantType: 'Succulent', siteCategory: 'Echeveria', subcategory: 'Rosette succulent', growthHabit: 'Compact rosette' },
    troubleshooting: fullTroubleshooting,
  };
  const categoryOnlyCactusFixture = {
    id: 'fx-cat-cactus',
    category: 'Cactus',
    troubleshooting: fullTroubleshooting,
  };

  assert.equal(isCactusOrLeaflessPlant(cactusFixture), true);
  assert.equal(isCactusOrLeaflessPlant(leaflessFixture), true);
  assert.equal(isCactusOrLeaflessPlant(categoryOnlyCactusFixture), true);
  assert.equal(isCactusOrLeaflessPlant(leafySucculentFixture), false);

  const getProblemKeys = (product) => {
    const sections = buildProductCareSections(product);
    const common = sections.find((s) => s.id === 'common-problems');
    return common ? common.problems.map((p) => p.key) : [];
  };

  assert.deepEqual(getProblemKeys(cactusFixture), ['softStem', 'leggyGrowth', 'sunburn', 'pests', 'rootRot']);
  assert.deepEqual(getProblemKeys(leaflessFixture), ['softStem', 'leggyGrowth', 'sunburn', 'pests', 'rootRot']);
  assert.deepEqual(getProblemKeys(categoryOnlyCactusFixture), ['softStem', 'leggyGrowth', 'sunburn', 'pests', 'rootRot']);
  assert.deepEqual(getProblemKeys(leafySucculentFixture), [
    'yellowLeaves',
    'leafDrop',
    'softStem',
    'wrinkledLeaves',
    'leggyGrowth',
    'sunburn',
    'pests',
    'rootRot',
  ]);
  assert.ok(buildProductCareSections(cactusFixture).some((s) => s.id === 'recovery-tips'));
});

test('all 313 catalogue plants exclude placeholder FAQs and omit leaf troubleshooting on cactus/leafless plants', () => {
  const catalogue = JSON.parse(fs.readFileSync('src/data/products.json', 'utf8'));
  assert.equal(catalogue.length, 313);

  const placeholderChecks = [
    /right dryness for its plant group/i,
    /^that usually means the plant wants brighter light/i,
    /^propagation depends on the (?:plant|form)\b/i,
    /^only if the indoor spot is bright enough for the plant(?:'|’)s flowering needs/i,
    /^it can, but only in a very bright window/i,
    /^stretching usually means the plant is not getting enough light/i,
    /^only after the soil has dried almost completely/i,
    /^occasional rain is fine, but soggy soil/i,
    /^repot when offsets fill the pot/i,
  ];
  const leafKeys = new Set(['yellowLeaves', 'leafDrop', 'wrinkledLeaves']);

  let cactusOrLeaflessCount = 0;
  let leafyCount = 0;

  for (const product of catalogue) {
    const faqs = buildProductFaqs(product);
    const faqSchema = buildFaqStructuredData(product);
    assert.ok(faqs.length >= 4, `Expected useful FAQs retained for plant ${product.id}`);

    for (const faq of faqs) {
      for (const pattern of placeholderChecks) {
        assert.doesNotMatch(faq.answer, pattern, `Placeholder FAQ leaked on plant ${product.id}: ${faq.answer}`);
      }
    }
    for (const entity of faqSchema.mainEntity) {
      for (const pattern of placeholderChecks) {
        assert.doesNotMatch(entity.acceptedAnswer.text, pattern, `Placeholder FAQ schema leaked on plant ${product.id}`);
      }
    }

    const sections = buildProductCareSections(product);
    const common = sections.find((s) => s.id === 'common-problems');
    assert.ok(common && common.problems.length >= 5, `Common problems section must stay useful for plant ${product.id}`);
    assert.ok(sections.some((s) => s.id === 'recovery-tips'), `Recovery tips must stay for plant ${product.id}`);

    if (isCactusOrLeaflessPlant(product)) {
      cactusOrLeaflessCount += 1;
      for (const problem of common.problems) {
        assert.equal(leafKeys.has(problem.key), false, `Leaf problem ${problem.key} leaked on cactus/leafless plant ${product.id}`);
      }
    } else {
      leafyCount += 1;
      const keys = new Set(common.problems.map((p) => p.key));
      for (const leafKey of leafKeys) {
        assert.equal(keys.has(leafKey), true, `Leafy plant ${product.id} missing ${leafKey}`);
      }
    }
  }

  assert.ok(cactusOrLeaflessCount > 0);
  assert.ok(leafyCount > 0);
  assert.equal(cactusOrLeaflessCount + leafyCount, 313);
});

test('getProductTaxonomy and formatProductTaxonomyLine clean fields and handle missing data gracefully', () => {
  const full = {
    id: '1',
    careGuide: {
      scientificName: '  Sempervivum   tectorum  ',
      family: ' Crassulaceae ',
      genus: ' Sempervivum ',
      commonNames: [' Houseleek ', 'Hens and Chicks', 'houseleek', '', 'N/A'],
    },
  };

  assert.deepEqual(getProductTaxonomy(full), {
    scientificName: 'Sempervivum tectorum',
    family: 'Crassulaceae',
    genus: 'Sempervivum',
    commonNames: ['Houseleek', 'Hens and Chicks'],
  });
  assert.equal(
    formatProductTaxonomyLine(full),
    'Scientific name: Sempervivum tectorum · Family: Crassulaceae · Genus: Sempervivum'
  );
  assert.equal(
    formatProductTaxonomyLine(full, { includeId: true }),
    'Scientific name: Sempervivum tectorum · Family: Crassulaceae · Genus: Sempervivum · #1'
  );

  // Missing genus (like plant 58)
  const noGenus = {
    id: '58',
    careGuide: {
      scientificName: 'Scilla siberica',
      family: 'Asphodelaceae',
      genus: '',
      commonNames: 'Spotted gasteria,  Spotted Gasteria ',
    },
  };
  assert.deepEqual(getProductTaxonomy(noGenus), {
    scientificName: 'Scilla siberica',
    family: 'Asphodelaceae',
    genus: '',
    commonNames: ['Spotted gasteria'],
  });
  assert.equal(
    formatProductTaxonomyLine(noGenus),
    'Scientific name: Scilla siberica · Family: Asphodelaceae'
  );
  assert.doesNotMatch(formatProductTaxonomyLine(noGenus), /Genus:/);

  // Missing family and genus, plus placeholder strings
  const placeholders = {
    id: '202',
    careGuide: {
      scientificName: 'Variegated shrub',
      family: 'N/A',
      genus: 'unknown',
    },
  };
  assert.deepEqual(getProductTaxonomy(placeholders), {
    scientificName: 'Variegated shrub',
    family: '',
    genus: '',
    commonNames: [],
  });
  assert.equal(formatProductTaxonomyLine(placeholders), 'Scientific name: Variegated shrub');
  assert.equal(
    formatProductTaxonomyLine(placeholders, { includeId: true }),
    'Scientific name: Variegated shrub · #202'
  );

  // Top-level fallbacks when careGuide is absent
  assert.deepEqual(
    getProductTaxonomy({
      scientificName: 'Aloe brevifolia',
      family: 'Asphodelaceae',
      genus: 'Aloe',
      commonNames: ['Short-leaved aloe'],
    }),
    {
      scientificName: 'Aloe brevifolia',
      family: 'Asphodelaceae',
      genus: 'Aloe',
      commonNames: ['Short-leaved aloe'],
    }
  );

  // Completely missing / null / undefined product produces no empty labels
  for (const empty of [undefined, null, {}, { careGuide: {} }]) {
    assert.deepEqual(getProductTaxonomy(empty), {
      scientificName: '',
      family: '',
      genus: '',
      commonNames: [],
    });
    assert.equal(formatProductTaxonomyLine(empty), '');
    assert.equal(formatProductTaxonomyLine(empty, { includeId: true }), '');
  }

  assert.equal(formatProductTaxonomyLine({ id: 'L12' }), '');
  assert.equal(formatProductTaxonomyLine({ id: 'L12' }, { includeId: true }), '#L12');
});

test('ProductPage and ProductModal use formatProductTaxonomyLine for consistent labeled taxonomy', () => {
  const productPageSource = fs.readFileSync('src/pages/ProductPage.jsx', 'utf8');
  const productModalSource = fs.readFileSync('src/components/ProductModal.jsx', 'utf8');

  for (const [label, source] of [
    ['ProductPage.jsx', productPageSource],
    ['ProductModal.jsx', productModalSource],
  ]) {
    assert.match(source, /\bformatProductTaxonomyLine\b/, `${label} should use formatProductTaxonomyLine`);
    assert.doesNotMatch(
      source,
      /\[careGuide\.scientificName,\s*careGuide\.family/,
      `${label} should not build an unlabeled identityLine`
    );
  }
});

test('pet & child safety renders verified per-plant fields when present and falls back to generic precaution otherwise', () => {
  assert.deepEqual(SUPPORTED_SAFETY_FIELDS, [
    'careGuide.toxicity',
    'product.toxicity',
    'careGuide.petSafety',
    'product.petSafe',
    'careGuide.safetyNotes',
  ]);

  // Fixture with full careGuide safety data + top-level petSafe boolean
  const withCareGuideSafety = {
    id: 'fx-safe-1',
    careGuide: {
      toxicity: 'Mildly irritating if chewed or ingested.',
      petSafety: 'Keep away from cats and dogs.',
      safetyNotes: 'Wash hands after pruning sap-bearing stems.',
    },
    toxicity: 'Fallback toxicity should be overridden by careGuide.toxicity.',
    petSafe: false,
  };
  const specificInfo = getProductSafetyInfo(withCareGuideSafety);
  assert.equal(specificInfo.hasSpecificData, true);
  assert.deepEqual(specificInfo.items, [
    { label: 'Toxicity', key: 'toxicity', value: 'Mildly irritating if chewed or ingested.' },
    { label: 'Pet safety', key: 'petSafety', value: 'Keep away from cats and dogs.' },
    { label: 'Pet safe', key: 'petSafe', value: 'No' },
    { label: 'Safety notes', key: 'safetyNotes', value: 'Wash hands after pruning sap-bearing stems.' },
  ]);

  const specificSections = buildProductCareSections(withCareGuideSafety);
  const specificSafetySection = specificSections.find((s) => s.id === 'pet-child-safety');
  assert.ok(specificSafetySection);
  assert.equal(specificSafetySection.title, 'Pet & child safety');
  assert.deepEqual(specificSafetySection.items, specificInfo.items);

  // Fixture with only top-level toxicity + petSafe true
  const withTopLevelSafety = {
    id: 'fx-safe-2',
    toxicity: 'Non-toxic based on verified supplier data.',
    petSafe: true,
  };
  assert.deepEqual(getProductSafetyInfo(withTopLevelSafety), {
    hasSpecificData: true,
    items: [
      { label: 'Toxicity', key: 'toxicity', value: 'Non-toxic based on verified supplier data.' },
      { label: 'Pet safe', key: 'petSafe', value: 'Yes' },
    ],
  });

  // Placeholder careGuide.toxicity falls back to valid product.toxicity
  const withPlaceholderOverride = {
    id: 'fx-safe-3',
    careGuide: { toxicity: 'N/A' },
    toxicity: 'Verified mild irritant.',
  };
  assert.deepEqual(getProductSafetyInfo(withPlaceholderOverride), {
    hasSpecificData: true,
    items: [{ label: 'Toxicity', key: 'toxicity', value: 'Verified mild irritant.' }],
  });

  // Fixture with no safety data (and placeholder-only / empty fixtures) renders generic precaution
  for (const emptyProduct of [
    undefined,
    null,
    {},
    { id: 'fx-empty', careGuide: { toxicity: '', petSafety: 'n/a', safetyNotes: '  ' } },
    { id: 'fx-unknown', careGuide: { toxicity: 'NA' }, toxicity: '—' },
  ]) {
    const info = getProductSafetyInfo(emptyProduct);
    assert.equal(info.hasSpecificData, false);
    assert.deepEqual(info.items, [
      { label: 'Pet & child safety', key: 'safetyPrecaution', value: DEFAULT_SAFETY_PRECAUTION },
    ]);

    const section = buildProductCareSections(emptyProduct).find((s) => s.id === 'pet-child-safety');
    assert.ok(section);
    assert.equal(section.title, 'Pet & child safety');
    assert.deepEqual(section.items, info.items);
  }

  // Generic precaution makes no specific toxicity claim and does not touch schema/FAQ
  assert.match(DEFAULT_SAFETY_PRECAUTION, /not confirmed for this variety/i);
  assert.match(DEFAULT_SAFETY_PRECAUTION, /keep out of reach of pets and children/i);
  assert.doesNotMatch(DEFAULT_SAFETY_PRECAUTION, /this plant is toxic|is poisonous|is non-toxic|is pet-safe/i);
});

test('catalogue audit: 132 plants render generic safety precaution, 181 render verified safetyNotes, zero safety claims in schema', () => {
  const catalogue = JSON.parse(fs.readFileSync('src/data/products.json', 'utf8'));
  assert.equal(catalogue.length, 313);

  let genericCount = 0;
  let specificCount = 0;

  for (const product of catalogue) {
    const info = getProductSafetyInfo(product);
    if (info.hasSpecificData) {
      specificCount += 1;
    } else {
      genericCount += 1;
      assert.equal(info.items.length, 1);
      assert.equal(info.items[0].key, 'safetyPrecaution');
      assert.equal(info.items[0].value, DEFAULT_SAFETY_PRECAUTION);
    }

    const sections = buildProductCareSections(product);
    const safetySection = sections.find((s) => s.id === 'pet-child-safety');
    assert.ok(safetySection, `Missing pet-child-safety section for plant ${product.id}`);
    assert.equal(safetySection.title, 'Pet & child safety');

    // No toxicity/safety claims injected into FAQs or Product/FAQPage JSON-LD
    const faqs = buildProductFaqs(product);
    const faqSchema = buildFaqStructuredData(product);
    const productSchema = buildProductStructuredData(product);
    for (const faq of faqs) {
      // Step-2 identity fixes add report-backed safety FAQs; schema must still carry no safety claims.
      assert.doesNotMatch(faq.answer, /toxicity varies by plant/i, `Precaution leaked into FAQ on plant ${product.id}`);
    }
    if (faqSchema) {
      assert.doesNotMatch(JSON.stringify(faqSchema), /toxicity varies by plant/i);
    }
    assert.doesNotMatch(JSON.stringify(productSchema), /toxicity|petSafe|petSafety/i);
  }

  assert.equal(genericCount, 132);
  assert.equal(specificCount, 181);
});

test('getProductDisplayName, category, and canonical path apply verified overrides over stale Firestore and merchant fields', () => {
  const cases = [
    {
      product: {
        id: '78',
        title: 'Aloe vera',
        commonName: 'Aloe vera black',
        name: 'Aloe vera black',
        category: 'Aloe',
        size: '(2"-3")',
        merchant: { title: 'Aloe vera black – (2"-3")' },
        seo: { slug: 'white-spotted-gasteria-type-78' },
      },
      expectedDisplay: 'White-spotted Gasteria Type – (2"-3")',
      expectedPath: '/plant/78-white-spotted-gasteria-type/',
      expectedCategory: 'Succulent',
    },
    {
      product: {
        id: '134',
        title: 'Sedum species',
        commonName: 'Sedum Stonecrop',
        name: 'Sedum Stonecrop',
        category: 'Sedum',
        size: '(2"-3")',
        merchant: { title: 'Sedum Stonecrop Plant' },
        seo: { slug: 'pilea-depressa-baby-tears-134' },
      },
      expectedDisplay: 'Baby Tears Pilea – (2"-3")',
      expectedPath: '/plant/134-pilea-depressa-baby-tears/',
      expectedCategory: 'Creeper',
    },
    {
      product: {
        id: '145',
        title: 'Aloe castilloniae Liliputana',
        commonName: 'Aloe castilloniae Liliputana',
        name: 'Aloe castilloniae Liliputana',
        category: 'Aloe',
        size: '(2"-3")',
        merchant: { title: 'Aloe castilloniae Liliputana Plant' },
        seo: { slug: 'gasteria-bicolor-liliputana-145' },
      },
      expectedDisplay: 'Dwarf Gasteria – (2"-3")',
      expectedPath: '/plant/145-gasteria-bicolor-liliputana/',
      expectedCategory: 'Succulent',
    },
    {
      product: {
        id: '296',
        title: 'Patterned Rosette Succulent',
        commonName: 'Patterned Rosette Succulent',
        name: 'Patterned Rosette Succulent',
        category: 'Echeveria',
        size: '(2"-3")',
        merchant: { title: 'Patterned Rosette Succulent' },
        seo: { slug: 'pincushion-euphorbia-296' },
      },
      expectedDisplay: 'Pincushion Euphorbia – (2"-3")',
      expectedPath: '/plant/296-pincushion-euphorbia/',
      expectedCategory: 'Succulent',
    },
    {
      product: {
        id: '297',
        title: "Crassula ovata 'Gollum' group",
        commonName: 'Gollum Jade',
        name: 'Gollum Jade',
        category: 'Echeveria',
        size: '(2"-3")',
        merchant: { title: 'Gollum Jade Plant' },
        seo: { slug: 'dancing-bones-cactus-297' },
      },
      expectedDisplay: 'Dancing Bones Cactus – (2"-3")',
      expectedPath: '/plant/297-dancing-bones-cactus/',
      expectedCategory: 'Cactus',
    },
    {
      product: {
        id: '48',
        title: 'Peperomia caperata',
        commonName: 'Pepromia Long leaf',
        name: 'Pepromia Long leaf',
        category: 'Peperomia',
        size: '(2"-3")',
        merchant: { title: 'Peperomia caperata Plant' },
        seo: { slug: 'peperomia-rosso-48' },
      },
      expectedDisplay: 'Peperomia \'Rosso\' – (2"-3")',
      expectedPath: '/plant/48-peperomia-rosso/',
      expectedCategory: 'Peperomia',
    },
    {
      product: {
        id: '74',
        title: 'Senecio barbertonicus',
        commonName: 'Pepromia long green',
        name: 'Lemon Bean Bush',
        category: 'Succulent',
        size: '(2"-3")',
        merchant: { title: 'Peperomia ferreyrae (Happy Bean) – (2"-3")' },
        seo: { slug: 'peperomia-ferreyrae-happy-bean-74' },
      },
      expectedDisplay: 'Happy Bean Peperomia – (2"-3")',
      expectedPath: '/plant/74-peperomia-ferreyrae-happy-bean/',
      expectedCategory: 'Peperomia',
    },
    {
      product: {
        id: '105',
        title: 'Walking Iris',
        commonName: 'Walking Iris',
        name: 'Walking Iris',
        category: 'Others',
        size: '(2"-3")',
        merchant: { title: 'Walking Iris' },
        seo: { slug: 'variegated-iris-105' },
      },
      expectedDisplay: 'Variegated Iris – (2"-3")',
      expectedPath: '/plant/105-variegated-iris/',
      expectedCategory: 'Others',
    },
  ];

  for (const { product, expectedDisplay, expectedPath, expectedCategory } of cases) {
    assert.equal(getProductDisplayName(product), expectedDisplay, `display mismatch for #${product.id}`);
    assert.equal(getProductPublicCategory(product), expectedCategory, `category mismatch for #${product.id}`);
    assert.equal(getProductPath(product), expectedPath, `canonical path mismatch for #${product.id}`);
    assert.equal(buildProductStructuredData(product).name, expectedDisplay, `JSON-LD name mismatch for #${product.id}`);
  }

  // Fallback path when seo.slug is absent must use verified name without size or stale Firestore title
  assert.equal(
    getProductPath({
      id: '78',
      title: 'Aloe vera',
      commonName: 'Aloe vera black',
      size: '(2"-3")',
    }),
    '/plant/78-white-spotted-gasteria-type/'
  );

  // Plant 1 remains unchanged
  const plant1 = {
    id: '1',
    title: 'Sempervivum tectorum',
    commonName: 'Red tip',
    name: 'Red tip',
    category: 'Succulent',
    size: '(1.5"-2")',
    seo: { slug: 'sempervivum-tectorum-1' },
  };
  assert.equal(getProductDisplayName(plant1), 'Red tip – (1.5"-2")');
  assert.equal(getProductPath(plant1), '/plant/1-sempervivum-tectorum/');

  // ProductCard must pass the product directly to getProductPath so canonical seo.slug is preserved without embedding size
  const productCardSource = fs.readFileSync('src/components/ProductCard.jsx', 'utf8');
  assert.match(productCardSource, /const productPath = getProductPath\(product\);/);
  assert.doesNotMatch(productCardSource, /getProductPath\(\{\s*\.\.\.product,\s*title:\s*seoName\s*\}\)/);
});
