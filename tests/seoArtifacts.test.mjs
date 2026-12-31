import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import { mergeEnrichmentRows } from '../scripts/seo/enrichment.mjs';
import {
  PUBLIC_STATIC_PAGE_KEYS,
  buildMerchantFeedTsv,
  buildLlmsFullTxt,
  buildLlmsTxt,
  buildRobotsTxt,
  buildStaticContentHubHtml,
  buildStaticCategoryHtml,
  buildStaticGuidesIndexHtml,
  buildStaticNotFoundHtml,
  buildStaticPolicyHtml,
  buildStaticPublicPageHtml,
  buildSitemapXml,
  buildStaticProductHtml,
  enrichSeoIndexWithRelatedProducts,
  hasMerchantFeedProductRows,
  mergeFirebaseStorefrontData,
  mergeMerchantFeedStorefrontData,
  parseMerchantFeedTsv,
  stripFirebaseOwnedFieldsForSeoIndex,
} from '../scripts/seo/artifacts.mjs';
import {
  addIdentifierExistsColumn,
  cleanLlmsTxt,
  cleanSitemapXml,
  enrichGuideHtml,
  enrichStaticPublicHtml,
  ensureImageDimensions,
  tightenGuideTitle,
  tightenMetaDescription,
} from '../scripts/generate-seo-artifacts.js';
import { CONTENT_HUBS, getContentHubBySlug } from '../src/utils/contentHubs.js';
import {
  DEFAULT_SAFETY_PRECAUTION,
  buildProductFaqs,
  buildProductStructuredData,
  getProductSku,
} from '../src/utils/productSeo.js';

const storefrontProduct = {
  id: '1',
  commonName: 'Red tip',
    available: true,
    seoStatus: 'published',
    identityVerified: true,
    updatedAt: '2026-07-04T22:11:49.000Z',
    salesPrice: 69,
  title: 'Sempervivum Tectorum',
  imageUrl: 'https://example.com/1.jpg',
  size: '(1.5"-2")',
  transit: 'Low',
  watering: 'Low',
  sunlight: 'Moderate',
  originalPrice: 99,
  category: 'Succulent',
  mother: false,
  hanging: false,
  combo: false,
  indoor: false,
  isRestocked: false,
  placeAvailable: 'Top',
  qtyAvailable: 'Available',
  demand: 'VeryHigh',
  description: 'Existing description stays exactly as-is.',
};

const appShellHtml = '<!doctype html><html lang="en"><head><title>Rosary Plant House</title><meta name="description" content="Generic" /><meta property="og:image" content="/og-image.jpg" /></head><body><div id="root"></div><script type="module" src="/assets/app.js"></script></body></html>';

test('SEO index enrichment adds public related products without mutating existing SEO fields', () => {
  const seoIndexProducts = [
    {
      ...storefrontProduct,
      seo: { slug: 'sempervivum-tectorum', metaTitle: 'Keep this title' },
      careGuide: { siteCategory: 'Succulent', subcategory: 'Rosette succulent' },
    },
    {
      ...storefrontProduct,
      id: '2',
      title: 'Second Rosette',
      commonName: 'Second Rosette',
      size: '',
      seo: { slug: 'second-rosette' },
      careGuide: { siteCategory: 'Succulent', subcategory: 'Rosette succulent' },
    },
  ];
  const publicProducts = [
    ...seoIndexProducts,
    {
      ...storefrontProduct,
      id: '3',
      title: 'Unavailable Rosette',
      available: false,
      seo: { slug: 'unavailable-rosette' },
      careGuide: { siteCategory: 'Succulent', subcategory: 'Rosette succulent' },
    },
  ];

  const enriched = enrichSeoIndexWithRelatedProducts(seoIndexProducts, publicProducts);

  assert.equal(enriched[0].seo.metaTitle, 'Keep this title');
  assert.deepEqual(enriched[0].seo.relatedProducts, [
    { label: 'Bergeranthus (Yellow-Flowering Mesemb)', path: '/plant/2-second-rosette/' },
  ]);
  assert.equal(seoIndexProducts[0].seo.relatedProducts, undefined);
});

test('Excel enrichment never overwrites protected storefront fields', () => {
  const [merged] = mergeEnrichmentRows([storefrontProduct], [{
    'Product ID': '1',
    'Plant name': 'Sempervivum tectorum',
    'SEO product name': 'Sempervivum tectorum Plant',
    'Scientific name': 'Sempervivum tectorum',
    'Short description': 'Generated short description.',
    'Long description': 'Generated long description.',
    'Quick answer': 'Generated quick answer.',
    'URL slug': 'sempervivum-tectorum-1',
    'Meta title': 'Sempervivum tectorum Care Guide',
    'Meta description': 'Generated meta description.',
    'H1': 'Sempervivum tectorum plant care',
    'Primary keyword': 'Sempervivum tectorum care',
    'Buying keyword': 'buy Sempervivum tectorum plant',
    'Product schema name': 'Sempervivum tectorum',
    'Product schema description': 'Generated schema description.',
    'Merchant Center title': 'Sempervivum tectorum Plant',
    'Merchant Center description': 'Generated merchant description.',
    'FAQ 1 question': 'Can Sempervivum grow indoors?',
    'FAQ 1 answer': 'Only in a very bright window.',
  }]);

  for (const [key, value] of Object.entries(storefrontProduct)) {
    assert.deepEqual(merged[key], value, `${key} changed`);
  }
  assert.equal(merged.seo.slug, 'sempervivum-tectorum-1');
  assert.equal(merged.careGuide.longDescription, 'Generated long description.');
  assert.deepEqual(merged.faqs, [{
    question: 'Can Sempervivum grow indoors?',
    answer: 'Only in a very bright window.',
  }]);
});

test('Excel enrichment replaces prompt-leaked long descriptions with safe care copy', () => {
  const leakedDescription = [
    'Haworthia cooperi variegated has been merged into this full Plant Details sheet from the readable image text label.',
    'The row keeps the same skill-column format as the original Plant Details sheet, but the product-facing fields are optimized around the label-derived plant name.',
    'Care guidance is matched to the recognized plant group: succulent.',
    'Use the source flag column to separate image-recognized rows from rows where the label text was used for human-review correction.',
  ].join('\n\n');

  const [merged] = mergeEnrichmentRows([storefrontProduct], [{
    'Product ID': '1',
    'Plant name': 'Haworthia cooperi variegated',
    'Plant type': 'Succulent',
    'Sunlight': 'Bright filtered light.',
    'Watering': 'Water only after the mix dries well.',
    'Soil': 'Fast-draining succulent mix with grit.',
    'Best placement': 'Bright windowsill or covered balcony.',
    'Monsoon care': 'Protect from long wet spells.',
    'Long description': leakedDescription,
  }]);

  assert.doesNotMatch(merged.careGuide.longDescription, /full Plant Details sheet/);
  assert.doesNotMatch(merged.careGuide.longDescription, /source flag column/);
  assert.match(merged.careGuide.longDescription, /Haworthia cooperi variegated/);
  assert.match(merged.careGuide.longDescription, /Bright filtered light/);
  assert.match(merged.careGuide.longDescription, /Fast-draining succulent mix with grit/);
});

test('Excel enrichment strips workflow wording from public descriptions and uncertainty copy', () => {
  const [merged] = mergeEnrichmentRows([storefrontProduct], [{
    'Product ID': '1',
    'Plant name': 'Echeveria Akma Lia',
    'Plant type': 'Succulent',
    'Sunlight': 'Bright filtered light.',
    'Watering': 'Water only after the mix dries well.',
    'Soil': 'Fast-draining succulent mix with grit.',
    'Short description': 'Echeveria Akma Lia is listed from the plant name visible in the image label. It is best sold with final taxonomy checked before species-level publishing.',
    'Long description': 'Grow this plant in bright light. If exact species  naming , broad succulent care remains the safer guidance.',
    'Product schema description': 'Echeveria Akma Lia is listed from the plant name visible in the image label.',
    'Merchant Center description': 'Echeveria Akma Lia needs final taxonomy checked before species-level publishing.',
    'Scientific name': 'Echeveria Akma Lia - label-derived name, taxonomy',
  }]);

  const publicText = [
    merged.careGuide.plantName,
    merged.careGuide.scientificName,
    merged.careGuide.shortDescription,
    merged.careGuide.longDescription,
    merged.schema.description,
    merged.merchant.description,
  ].join('\n');

  assert.doesNotMatch(publicText, /visible in the image label|taxonomy checked|label-derived name|exact species\s+naming|Akma Lia/i);
  assert.match(merged.careGuide.plantName, /Echeveria Akmalia/);
  assert.match(merged.careGuide.shortDescription, /succulent/i);
  assert.match(merged.careGuide.longDescription, /bright light, fast drainage/i);
  assert.match(merged.merchant.description, /bare-root/i);
  assert.match(merged.merchant.description, /Nilgiris|Coonoor/i);
  assert.doesNotMatch(merged.merchant.description, /decorative potted/i);
});

test('SEO artifacts use canonical plant URLs and omit private app pages from sitemap', () => {
  const product = {
    ...storefrontProduct,
    seo: {
      slug: 'sempervivum-tectorum-1',
      metaTitle: 'Sempervivum tectorum Care Guide',
      metaDescription: 'Generated meta description.',
      h1: 'Sempervivum tectorum plant care',
      relatedPlants: ['echeveria', 'haworthia', 'jade-plant'],
      relatedCareGuides: ['succulent-care-guide', 'monsoon-succulent-care'],
      relatedProblemGuides: ['succulent-root-rot'],
    },
    schema: {
      name: 'Sempervivum tectorum',
      description: 'Generated schema description.',
    },
    merchant: {
      title: 'Sempervivum tectorum Plant',
      description: 'Generated merchant description.',
    },
    careGuide: {
      quickAnswer: 'Generated quick answer.',
      longDescription: 'Generated long description.',
      growthHabit: 'Rosette forming',
      matureSize: '10 cm wide.',
      shortDescription: 'Generated short description.',
      sunlight: 'Bright light.',
      bestPlacement: 'Covered balcony.',
      directSunTolerance: 'Morning sun.',
      indoorSuitability: 'Bright window only.',
      balconySuitability: 'Yes.',
      watering: 'Let the mix dry.',
      summerWatering: 'Every 5-7 days.',
      monsoonWatering: 'Keep drier.',
      winterWatering: 'Every 10-14 days.',
      soil: 'Gritty succulent mix.',
      potDrainage: 'Use a drainage hole.',
      temperature: '14-32 C.',
      humidity: 'Low to moderate.',
      fertilizer: 'Light monthly feed.',
      pruning: 'Remove dry leaves.',
      repotting: 'Every 1-2 years.',
      propagation: 'Offsets or leaves.',
      summerCare: 'Protect from sudden harsh heat.',
      monsoonCare: 'Protect from long rain.',
      winterCare: 'Keep bright.',
      southIndiaNote: 'Use airflow.',
      northIndiaNote: 'Use bright winter light.',
    },
    troubleshooting: {
      yellowLeaves: {
        reason: 'Overwatering or low light.',
        solution: 'Dry the mix and improve light.',
      },
      rootRot: {
        reason: 'Wet roots.',
        solution: 'Repot into airy mix.',
      },
      recoveryTips: 'Trim dead growth and restart care slowly.',
    },
  };

  const sitemap = buildSitemapXml([product], { baseUrl: 'https://rosaryplanthouse.com' });
  assert.match(sitemap, /https:\/\/rosaryplanthouse\.com\/plant\/1-sempervivum-tectorum\//);
  assert.match(sitemap, /<lastmod>2026-07-04<\/lastmod>/);
  assert.match(sitemap, /https:\/\/rosaryplanthouse\.com\/policies/);
  assert.doesNotMatch(sitemap, /\/cart/);

  const feed = buildMerchantFeedTsv([product], { baseUrl: 'https://rosaryplanthouse.com' });
  assert.match(feed, /^id\ttitle\tdescription\tlink\timage_link\tavailability\tprice\tbrand\tcondition\tproduct_type\tshipping_label\treturn_policy_label\tgoogle_product_category$/m);
  assert.match(feed, /RPH-1-SEMPERVIVUM-TECTORUM\tRed tip – \(1\.5"-2"\)\tGenerated merchant description\.\thttps:\/\/rosaryplanthouse\.com\/plant\/1-sempervivum-tectorum\//);
  assert.match(feed, /in_stock\t69\.00 INR/);
  assert.match(feed, /\tHome & Garden > Plants > Live Plants$/m);

  const feedWithoutMerchantDesc = buildMerchantFeedTsv(
    [{ ...product, merchant: { title: product.merchant.title } }],
    { baseUrl: 'https://rosaryplanthouse.com' }
  );
  assert.match(feedWithoutMerchantDesc, /RPH-1-SEMPERVIVUM-TECTORUM\tRed tip – \(1\.5"-2"\)\tBuy Red tip – \(1\.5"-2"\) at ₹69, bare-root from Coonoor, ships across India\./);

  const html = buildStaticProductHtml({
    indexHtml: '<!doctype html><html lang="en"><head><title>Rosary Plant House</title><meta name="description" content="Generic" /></head><body><div id="root"></div><script type="module" src="/assets/app.js"></script></body></html>',
    product,
    baseUrl: 'https://rosaryplanthouse.com',
  });
  assert.match(html, /<title>Buy Red tip – \(1\.5&quot;-2&quot;\) Online \| Rosary Plant House<\/title>/);
  assert.match(html, /<h1>Red tip – \(1\.5&quot;-2&quot;\)<\/h1>/);
  assert.match(html, /class="seo-product-variant-summary">Variety: Red tip\. Offered size: \(1\.5&quot;-2&quot;\)\.<\/p>/);
  assert.match(html, /alt="Red tip – \(1\.5&quot;-2&quot;\) from Rosary Plant House"/);
  assert.match(html, /<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1" \/>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/rosaryplanthouse\.com\/plant\/1-sempervivum-tectorum\/" \/>/);
  assert.match(html, /<script type="application\/ld\+json">/);
  assert.match(html, /"offers":\{"@type":"Offer"/);
  assert.match(html, /"price":69/);
  assert.match(html, /"name":"Red tip – \(1\.5\\"-2\\"\)"/);
  assert.match(html, /"size":"\(1\.5\\"-2\\"\)"/);
  assert.match(html, /"seller":\{"@id":"https:\/\/rosaryplanthouse\.com\/#organization"/);
  assert.match(html, /"hasMerchantReturnPolicy":\{"@type":"MerchantReturnPolicy"/);
  assert.match(html, /"shippingDetails":\{"@type":"OfferShippingDetails"/);
  assert.match(html, /<main class="seo-product-page"/);
  assert.match(html, /<h2>Placement and light<\/h2>/);
  assert.match(html, /<dt>Best placement<\/dt>\s*<dd>Covered balcony\.<\/dd>/);
  assert.match(html, /<h2>Common problems<\/h2>/);
  assert.match(html, /<h3>Yellow leaves<\/h3>/);
  assert.match(html, /<strong>Reason:<\/strong> Overwatering or low light\./);
  assert.match(html, /<h2>Recovery tips<\/h2>/);
  assert.match(html, /<section class="seo-product-related-links">/);
  assert.match(html, /<h2>Related plant pages and guides<\/h2>/);
  assert.match(html, /<h3>Related plants<\/h3>/);
  assert.match(html, /<h3>Related care guides<\/h3>/);
  assert.match(html, /<h3>Related problem guides<\/h3>/);
  assert.match(html, /<a href="\/category\/Echeveria">Echeveria plants<\/a>/);
  assert.match(html, /<a href="\/guides\/succulents-in-india">Succulents in India: Complete Care, Soil &amp; Buying Guide<\/a>/);
  assert.match(html, /<a href="\/guides\/root-rot-succulent-care">Succulent Root Rot Fix: Save Overwatered Plants in India<\/a>/);
});

test('SEO artifacts omit unverified products from sitemap and merchant feed', () => {
  const approvedProduct = {
    ...storefrontProduct,
    id: '1',
    seoStatus: 'published',
    identityVerified: true,
    seo: { slug: 'approved-plant-1' },
  };
  const reviewProduct = {
    ...storefrontProduct,
    id: '2',
    seoStatus: 'needs_review',
    identityVerified: false,
    seo: { slug: 'review-plant-2' },
  };

  const sitemap = buildSitemapXml([approvedProduct, reviewProduct], { baseUrl: 'https://rosaryplanthouse.com' });
  assert.match(sitemap, /\/plant\/1-approved-plant\//);
  assert.doesNotMatch(sitemap, /\/plant\/2-review-plant\//);

  const feed = buildMerchantFeedTsv([approvedProduct, reviewProduct], { baseUrl: 'https://rosaryplanthouse.com' });
  assert.match(feed, /RPH-1/);
  assert.doesNotMatch(feed, /RPH-2/);
});

test('sitemap can use a source content lastmod when products do not have row timestamps', () => {
  const product = {
    ...storefrontProduct,
    updatedAt: undefined,
    seo: { slug: 'sempervivum-tectorum-1' },
  };

  const sitemap = buildSitemapXml([product], {
    baseUrl: 'https://rosaryplanthouse.com',
    lastmod: '2026-07-05T08:00:00.000Z',
  });

  assert.match(sitemap, /<loc>https:\/\/rosaryplanthouse\.com\/plant\/1-sempervivum-tectorum\/<\/loc>\s*<lastmod>2026-07-05<\/lastmod>/);
});

test('merchant feed row detection distinguishes empty feeds from product feeds', () => {
  assert.equal(hasMerchantFeedProductRows('id\ttitle\n'), false);
  assert.equal(hasMerchantFeedProductRows('id\ttitle\n\n'), false);
  assert.equal(hasMerchantFeedProductRows('id\ttitle\nRPH-1\tSempervivum\n'), true);
});

test('existing Merchant feed rows can supply storefront price data for static product schema', () => {
  const feed = [
    'id\ttitle\tdescription\tlink\timage_link\tavailability\tprice\tbrand\tcondition',
    'RPH-1-SEMPERVIVUM\tSempervivum tectorum Plant\tGenerated merchant description.\thttps://rosaryplanthouse.com/plant/1-sempervivum-tectorum/\thttps://rosaryplanthouse.com/sale_plants/1.jpg\tin_stock\t59.00 INR\tRosary Plant House\tnew',
  ].join('\n');
  const [feedProduct] = parseMerchantFeedTsv(feed);
  const [merged] = mergeMerchantFeedStorefrontData([{
    id: '1',
    seoStatus: 'published',
    identityVerified: true,
    seo: {
      slug: 'sempervivum-tectorum-1',
      metaTitle: 'Sempervivum tectorum Care Guide',
      metaDescription: 'Generated meta description.',
    },
    schema: {
      name: 'Sempervivum tectorum',
      description: 'Generated schema description.',
    },
    careGuide: {
      longDescription: 'Generated long description.',
    },
  }], [feedProduct]);

  assert.equal(merged.salesPrice, 59);
  assert.equal(merged.available, true);
  assert.equal(merged.imageUrl, 'https://rosaryplanthouse.com/sale_plants/1.jpg');
  assert.equal(merged.schema.sku, 'RPH-1-SEMPERVIVUM');
  assert.equal(merged.merchant.title, 'Sempervivum tectorum Plant');

  const html = buildStaticProductHtml({
    indexHtml: appShellHtml,
    product: merged,
    baseUrl: 'https://rosaryplanthouse.com',
  });
  assert.match(html, /"offers":\{"@type":"Offer"/);
  assert.match(html, /"price":59/);
  assert.match(html, /<strong>Price:<\/strong> Rs\. 59 in stock/);
});

test('SEO artifacts support local SEO-only products without Firebase storefront fields', () => {
  const product = {
    id: '1',
    title: 'Sempervivum tectorum',
    seo: {
      slug: 'sempervivum-tectorum-1',
      metaTitle: 'Sempervivum tectorum Care Guide',
      metaDescription: 'Generated meta description.',
      h1: 'Sempervivum tectorum plant care',
      relatedPlants: ['echeveria', 'haworthia', 'jade-plant'],
      relatedCareGuides: ['succulent-care-guide', 'monsoon-succulent-care'],
      relatedProblemGuides: ['succulent-root-rot'],
    },
    schema: {
      name: 'Sempervivum tectorum',
      description: 'Generated schema description.',
      brand: 'Rosary Plant House',
      sku: 'RPH-1',
    },
    merchant: {
      title: 'Sempervivum tectorum Plant',
      description: 'Generated merchant description.',
    },
    careGuide: {
      longDescription: 'Generated long description.',
    },
  };

  const feed = buildMerchantFeedTsv([product], { baseUrl: 'https://rosaryplanthouse.com' });
  assert.doesNotMatch(feed, /RPH-1/);

  const html = buildStaticProductHtml({
    indexHtml: '<!doctype html><html lang="en"><head><title>Rosary Plant House</title></head><body><div id="root"></div></body></html>',
    product,
    baseUrl: 'https://rosaryplanthouse.com',
  });
  assert.match(html, /<meta property="og:image" content="https:\/\/rosaryplanthouse\.com\/sale_plants\/1\.jpg" \/>/);
  assert.doesNotMatch(html, /<strong>Price:<\/strong>/);
  assert.doesNotMatch(html, /Rs\. 0/);
});

test('static policies page includes crawlable policy content and merchant schema', () => {
  const html = buildStaticPolicyHtml({
    indexHtml: appShellHtml,
    baseUrl: 'https://rosaryplanthouse.com',
  });

  assert.match(html, /<title>Shipping, Returns and Plant Delivery Policies \| Rosary Plant House<\/title>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/rosaryplanthouse\.com\/policies" \/>/);
  assert.match(html, /<meta property="og:image" content="https:\/\/rosaryplanthouse\.com\/og-image\.jpg" \/>/);
  assert.match(html, /<main class="seo-policy-page"/);
  assert.match(html, /Replacement is arranged with your next order/);
  assert.match(html, /Bangalore<\/dt>\s*<dd>1-2 days from dispatch<\/dd>/);
  assert.match(html, /ShippingService/);
  assert.match(html, /MerchantReturnPolicy/);
});

test('static public pages replace the SPA shell with route-specific crawlable HTML', () => {
  const pages = [
    ['home', /<title>Best Online Plant Store in South India \| Succulents, Cacti &amp; Indoor Plants from ₹49 \| Rosary Plant House<\/title>/, /<img src="\/home\/hero-natural-nursery-1200\.webp" alt="Rosary Plant House natural nursery collection" width="1200" height="600" \/>[\s\S]*<a href="\/shop"><img src="\/home\/browse-every-plant-natural-900\.webp" alt="Browse all plants at Rosary Plant House" width="900" height="507" \/>Shop all plants<\/a>/],
    ['shop', /<title>Shop Succulents, Cacti and Indoor Plants \| Rosary Plant House<\/title>/, /<main class="seo-shop-page"/],
    ['faq', /<title>Help &amp; FAQ \| Rosary Plant House<\/title>/, /All over South India \(Kerala, Tamil Nadu, Karnataka, Telangana, Andhra Pradesh\) and major cities across India/],
    ['contact', /<title>Contact Rosary Plant House \| Rosary Plant House<\/title>/, /WhatsApp support: Every day, 9 AM to 9 PM/],
    ['about', /<title>About Rosary Plant House \| Rosary Plant House<\/title>/, /nursery in Coonoor, The Nilgiris/],
    ['reviews', /<title>Customer Reviews \| Rosary Plant House<\/title>/, /healthy plants and careful packing/],
    ['insta-reviews', /<title>Customer Stories \| Rosary Plant House<\/title>/, /Instagram story reviews/],
  ];

  for (const [page, titlePattern, bodyPattern] of pages) {
    const html = buildStaticPublicPageHtml({
      indexHtml: appShellHtml,
      page,
      baseUrl: 'https://rosaryplanthouse.com',
      reviews: [{ author: 'Aindrila', rating: 5, text: 'All are healthy plants and careful packing.' }],
    });

    assert.match(html, titlePattern);
    assert.match(html, bodyPattern);
    assert.match(html, /<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1" \/>/);
    assert.doesNotMatch(html, /<title>Rosary Plant House<\/title>/);

    if (page === 'home') {
      assert.equal(CONTENT_HUBS.length, 27);
      for (const hub of CONTENT_HUBS) {
        assert.match(html, new RegExp(`href="/guides/${hub.slug}"`));
      }
      for (const slug of [
        'best-online-plant-store-south-india',
        'online-plant-store-kerala',
        'plant-delivery-chennai',
        'plant-delivery-delhi-ncr',
      ]) {
        assert.match(html, new RegExp(`href="/guides/${slug}"`));
      }
    }
  }
});

test('static shop page links all public indexable products beyond 30 with visible INR prices', () => {
  const products = Array.from({ length: 65 }, (_, index) => ({
    id: String(1001 + index),
    title: `Catalogue Plant ${index + 1}`,
    category: 'Succulent',
    salesPrice: 49 + index,
    available: true,
    seoStatus: 'published',
    identityVerified: true,
    seo: { slug: `catalogue-plant-${index + 1}` },
  }));
  const unverifiedProduct = {
    id: '999',
    title: 'Draft Plant',
    category: 'Succulent',
    salesPrice: 99,
    available: true,
    seoStatus: 'needs_review',
    identityVerified: false,
    seo: { slug: 'draft-plant' },
  };

  const html = buildStaticPublicPageHtml({
    indexHtml: appShellHtml,
    page: 'shop',
    products: [...products, unverifiedProduct],
    baseUrl: 'https://rosaryplanthouse.com',
  });

  assert.match(html, /<li><a href="\/plant\/1001-catalogue-plant-1\/">Catalogue Plant 1<\/a> — ₹49<\/li>/);
  assert.match(html, /<li><a href="\/plant\/1065-catalogue-plant-65\/">Catalogue Plant 65<\/a> — ₹113<\/li>/);
  assert.match(html, /"position":65,"name":"Catalogue Plant 65","url":"https:\/\/rosaryplanthouse\.com\/plant\/1065-catalogue-plant-65\/"/);
  assert.doesNotMatch(html, /\/plant\/999-draft-plant\//);
});

test('static reviews page emits valid OnlineStore review schema instead of offer-less Product schema', () => {
  const html = buildStaticPublicPageHtml({
    indexHtml: appShellHtml,
    page: 'reviews',
    baseUrl: 'https://rosaryplanthouse.com',
    reviews: [
      { author: 'Aindrila', rating: 5, text: 'Healthy plants and careful packing.' },
      { author: 'Karthik', rating: 4, text: 'Reached Bangalore safely.' },
    ],
  });

  const schemaMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(schemaMatch, 'reviews page should include JSON-LD schema');
  const [reviewSchema] = JSON.parse(schemaMatch[1]);

  assert.equal(reviewSchema['@type'], 'OnlineStore');
  assert.equal(reviewSchema['@id'], 'https://rosaryplanthouse.com/#organization');
  assert.equal(reviewSchema.url, 'https://rosaryplanthouse.com');
  assert.equal(reviewSchema.telephone, '+91 7904050237');
  assert.equal(reviewSchema.address.addressLocality, 'Coonoor');
  assert.equal(reviewSchema.address.addressRegion, 'Tamil Nadu');
  assert.equal(reviewSchema.aggregateRating.ratingValue, 4.5);
  assert.equal(reviewSchema.aggregateRating.reviewCount, 2);
  assert.equal(reviewSchema.aggregateRating.bestRating, 5);
  assert.equal(reviewSchema.aggregateRating.worstRating, 1);
  assert.equal(reviewSchema.review.length, 2);
  assert.doesNotMatch(schemaMatch[1], /"@type":"Product"/);
});

test('static public and policy pages emit at most one aggregateRating, only on the reviews page', () => {
  const countAggregateRatings = (node) => {
    if (!node || typeof node !== 'object') return 0;
    if (Array.isArray(node)) return node.reduce((sum, item) => sum + countAggregateRatings(item), 0);
    return Object.entries(node).reduce(
      (sum, [key, value]) => sum + (key === 'aggregateRating' ? 1 : 0) + countAggregateRatings(value),
      0
    );
  };

  const sampleReviews = [
    { author: 'Aindrila', rating: 5, text: 'Healthy plants and careful packing.' },
    { author: 'Karthik', rating: 4, text: 'Reached Bangalore safely.' },
  ];

  for (const page of PUBLIC_STATIC_PAGE_KEYS) {
    const html = buildStaticPublicPageHtml({
      indexHtml: appShellHtml,
      page,
      baseUrl: 'https://rosaryplanthouse.com',
      reviews: sampleReviews,
    });
    const schemaMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    const parsed = schemaMatch ? JSON.parse(schemaMatch[1]) : [];
    const expected = page === 'reviews' ? 1 : 0;
    assert.equal(countAggregateRatings(parsed), expected, `${page} should contain ${expected} aggregateRating`);
  }

  const policyHtml = buildStaticPolicyHtml({
    indexHtml: appShellHtml,
    baseUrl: 'https://rosaryplanthouse.com',
  });
  const policySchemaMatch = policyHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  const policyParsed = policySchemaMatch ? JSON.parse(policySchemaMatch[1]) : [];
  assert.equal(countAggregateRatings(policyParsed), 0, 'policies should contain 0 aggregateRating');
});

test('robots.txt allows major search and AI answer crawlers', () => {
  const robotsTxt = buildRobotsTxt({ baseUrl: 'https://rosaryplanthouse.com' });

  for (const agent of [
    '*',
    'OAI-SearchBot',
    'GPTBot',
    'ChatGPT-User',
    'Google-Extended',
    'PerplexityBot',
    'Perplexity-User',
    'ClaudeBot',
    'Claude-SearchBot',
    'Claude-User',
    'Applebot-Extended',
    'Meta-ExternalAgent',
  ]) {
    const escapedAgent = agent.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assert.match(robotsTxt, new RegExp(`User-agent: ${escapedAgent}\\r?\\nAllow: /`));
  }
  assert.match(robotsTxt, /Sitemap: https:\/\/rosaryplanthouse\.com\/sitemap\.xml/);
});

test('static FAQ content reuses the verified policy facts', () => {
  const html = buildStaticPublicPageHtml({
    indexHtml: appShellHtml,
    page: 'faq',
    baseUrl: 'https://rosaryplanthouse.com',
  });

  assert.match(html, /All over South India \(Kerala, Tamil Nadu, Karnataka, Telangana, Andhra Pradesh\) and major cities across India/);
  assert.match(html, /Cash on delivery is not available/);
  assert.match(html, /Video is preferred; photos are also accepted/);
  assert.match(html, /refund can be processed if the customer needs it/);
  assert.doesNotMatch(html, /COD yet|all major part of the Country|customer's next order/);
});

test('static category pages expose category-specific titles, CTR price hooks, links, and ItemList schema', () => {
  const product = {
    ...storefrontProduct,
    seo: { slug: 'sempervivum-tectorum-1', metaTitle: 'Sempervivum tectorum Care Guide' },
    schema: { name: 'Sempervivum tectorum', description: 'Generated schema description.' },
    merchant: { title: 'Sempervivum tectorum Plant', description: 'Generated merchant description.' },
  };
  const secondProduct = {
    ...storefrontProduct,
    id: '2',
    commonName: 'Compact Rosette',
    salesPrice: 49,
    seo: { slug: 'compact-rosette' },
  };

  const html = buildStaticCategoryHtml({
    indexHtml: appShellHtml,
    category: 'Succulent',
    products: [product, secondProduct],
    baseUrl: 'https://rosaryplanthouse.com',
  });

  assert.match(html, /<title>Buy Succulent Plants Online \(From ₹49\) \| Rosary Plant House<\/title>/);
  assert.match(html, /<meta name="description" content="Shop 2 Succulent plant varieties online from ₹49\. Grown at Rosary Plant House in Coonoor, The Nilgiris with care guides &amp; safe India delivery\." \/>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/rosaryplanthouse\.com\/category\/Succulent" \/>/);
  assert.match(html, /<h1>Buy Succulent plants online<\/h1>/);
  assert.match(html, /https:\/\/rosaryplanthouse\.com\/plant\/1-sempervivum-tectorum\//);
  assert.match(html, /<li><a href="\/plant\/2-compact-rosette\/">Bergeranthus \(Yellow-Flowering Mesemb\) – \(1\.5&quot;-2&quot;\)<\/a> — ₹49<\/li>/);
  assert.match(html, /"@type":"ItemList"/);
});

test('static category pages expose public products beyond position fifty', () => {
  const products = Array.from({ length: 51 }, (_, index) => ({
    id: String(1001 + index),
    title: `Succulent ${index + 1}`,
    category: 'Succulent',
    available: true,
    seoStatus: 'published',
    identityVerified: true,
    seo: { slug: `succulent-${index + 1}` },
  }));

  const html = buildStaticCategoryHtml({
    indexHtml: appShellHtml,
    category: 'Succulent',
    products,
    baseUrl: 'https://rosaryplanthouse.com',
  });

  assert.match(html, /<a href="\/plant\/1051-succulent-51\/">Succulent 51<\/a>/);
  assert.match(html, /"position":51,"name":"Succulent 51","url":"https:\/\/rosaryplanthouse\.com\/plant\/1051-succulent-51\/"/);
});

test('static product pages expose direct related product links', () => {
  const product = {
    ...storefrontProduct,
    seo: {
      slug: 'sempervivum-tectorum',
      relatedProducts: [
        { label: 'Second Rosette', path: '/plant/2-second-rosette/' },
      ],
    },
  };

  const html = buildStaticProductHtml({
    indexHtml: appShellHtml,
    product,
    baseUrl: 'https://rosaryplanthouse.com',
  });

  assert.match(html, /<h3>Related products<\/h3>/);
  assert.match(html, /<a href="\/plant\/2-bergeranthus-yellow-flowering-mesemb\/">Bergeranthus \(Yellow-Flowering Mesemb\)<\/a>/);
});

test('top static category pages include crawlable guidance, FAQs, valid guide links, and product links', () => {
  const validGuidePaths = new Set(['/guides', ...CONTENT_HUBS.map((hub) => `/guides/${hub.slug}`)]);
  const cases = [
    {
      category: 'Succulent',
      expectedCopy: /beginner-friendly succulents/,
      expectedCare: /fast-draining soil/,
      expectedGuide: /\/guides\/succulents-in-india/,
    },
    {
      category: 'Cactus',
      expectedCopy: /bright balconies and sunny windows/,
      expectedCare: /gritty cactus mix/,
      expectedGuide: /\/guides\/cactus-care-india/,
    },
    {
      category: 'Echeveria',
      expectedCopy: /rosette succulents/,
      expectedCare: /protect them from long rain spells/,
      expectedGuide: /\/guides\/buy-succulents-online-india/,
    },
    {
      category: 'Haworthia',
      expectedCopy: /bright filtered light/,
      expectedCare: /avoid harsh afternoon sun/,
      expectedGuide: /\/guides\/indoor-succulent-care/,
    },
    {
      category: 'Jade',
      expectedCopy: /Crassula ovata/,
      expectedCare: /dries completely/,
      expectedGuide: /\/guides\/low-water-balcony-plants/,
    },
    {
      category: 'Indoor',
      expectedCopy: /apartment windowsills/,
      expectedCare: /natural window light/,
      expectedGuide: /\/guides\/indoor-succulent-care/,
    },
    {
      category: 'Hanging',
      expectedCopy: /Hanging and trailing plants/,
      expectedCare: /lightweight draining pots/,
      expectedGuide: /\/guides\/hanging-plants-balcony/,
    },
    {
      category: 'Aloe',
      expectedCopy: /Ornamental Aloe plants/,
      expectedCare: /center of the rosette/,
      expectedGuide: /\/guides\/low-water-balcony-plants/,
    },
    {
      category: 'Crassula',
      expectedCopy: /Crassula succulents/,
      expectedCare: /mineral-rich gritty succulent mix/,
      expectedGuide: /\/guides\/succulents-in-india/,
    },
    {
      category: 'Sedum',
      expectedCopy: /Sedum succulents/,
      expectedCare: /bright balcony light/,
      expectedGuide: /\/guides\/hanging-plants-balcony/,
    },
  ];

  for (const { category, expectedCopy, expectedCare, expectedGuide } of cases) {
    const product = {
      ...storefrontProduct,
      category,
      title: `${category} Test Plant`,
      commonName: `${category} Test Plant`,
      seo: { slug: `${category.toLowerCase()}-test-plant-1` },
      careGuide: {
        siteCategory: category,
        plantType: category,
      },
    };

    const html = buildStaticCategoryHtml({
      indexHtml: appShellHtml,
      category,
      products: [product],
      baseUrl: 'https://rosaryplanthouse.com',
    });

    assert.match(html, /<section class="seo-category-intro">/);
    assert.match(html, expectedCopy);
    assert.match(html, expectedCare);
    assert.match(html, new RegExp(`Frequently asked questions about ${category} plants`));
    assert.match(html, expectedGuide);
    assert.match(html, new RegExp(`/plant/1-${category.toLowerCase()}-test-plant/`));
    assert.match(html, /"@type":"FAQPage"/);
    assert.match(html, /"@type":"BreadcrumbList"/);

    const guideHrefs = [...html.matchAll(/<section class="seo-category-guides">[\s\S]*?<\/section>/g)]
      .flatMap((section) => [...section[0].matchAll(/href="([^"]+)"/g)].map((match) => match[1]));
    assert.ok(guideHrefs.length >= 2, `${category} should expose guide links`);
    for (const href of guideHrefs) {
      assert.ok(validGuidePaths.has(href), `${category} links to unknown guide path ${href}`);
    }
  }
});

test('static boolean-flag category pages link products tagged indoor or hanging even when primary category differs', () => {
  const hangingSucculent = {
    ...storefrontProduct,
    id: '42',
    commonName: 'String of Pearls',
    category: 'Succulent',
    hanging: true,
    salesPrice: 89,
    seo: { slug: 'string-of-pearls' },
  };

  const html = buildStaticCategoryHtml({
    indexHtml: appShellHtml,
    category: 'Hanging',
    products: [hangingSucculent],
    baseUrl: 'https://rosaryplanthouse.com',
  });

  assert.match(html, /<li><a href="\/plant\/42-string-of-pearls\/">String of Pearls – \(1\.5&quot;-2&quot;\)<\/a> — ₹89<\/li>/);
  assert.match(html, /"url":"https:\/\/rosaryplanthouse\.com\/plant\/42-string-of-pearls\/"/);
});

test('static category pages use SEO care category when storefront category is generic', () => {
  const product = {
    ...storefrontProduct,
    category: 'Plants',
    seo: { slug: 'sempervivum-tectorum-1', metaTitle: 'Sempervivum tectorum Care Guide' },
    schema: { name: 'Sempervivum tectorum', description: 'Generated schema description.' },
    merchant: { title: 'Sempervivum tectorum Plant', description: 'Generated merchant description.' },
    careGuide: {
      siteCategory: 'Succulent',
      plantType: 'Succulent',
    },
  };

  const html = buildStaticCategoryHtml({
    indexHtml: appShellHtml,
    category: 'Succulent',
    products: [product],
    baseUrl: 'https://rosaryplanthouse.com',
  });

  assert.match(html, /<a href="\/plant\/1-sempervivum-tectorum\/">Red tip – \(1\.5&quot;-2&quot;\)<\/a>/);
  assert.match(html, /"name":"Red tip – \(1\.5\\"-2\\"\)"/);
  assert.match(html, /"url":"https:\/\/rosaryplanthouse\.com\/plant\/1-sempervivum-tectorum\/"/);
});

test('static content hub pages expose article answers, FAQs, product links, and schema', () => {
  const hub = getContentHubBySlug('succulents-in-india');
  const product = {
    ...storefrontProduct,
    seo: { slug: 'sempervivum-tectorum-1', metaTitle: 'Sempervivum tectorum Care Guide' },
    schema: { name: 'Sempervivum tectorum', description: 'Generated schema description.' },
    merchant: { title: 'Sempervivum tectorum Plant', description: 'Generated merchant description.' },
  };

  const html = buildStaticContentHubHtml({
    indexHtml: appShellHtml,
    hub,
    products: [product],
    baseUrl: 'https://rosaryplanthouse.com',
  });

  assert.match(html, /<title>Succulents in India: Complete Care, Soil &amp; Buying Guide \| Rosary Plant House<\/title>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/rosaryplanthouse\.com\/guides\/succulents-in-india" \/>/);
  assert.match(html, /<main class="seo-content-hub-page"/);
  assert.match(html, /Succulents in India/);
  assert.match(html, /<img src="\/guides\/guide-succulent-group-nursery\.jpg" alt="Succulent nursery collection for Rosary Plant House care guides" \/>/);
  assert.match(html, /\/plant\/1-sempervivum-tectorum\//);
  assert.match(html, /"@type":"Article"/);
  assert.match(html, /"image":"https:\/\/rosaryplanthouse\.com\/guides\/guide-succulent-group-nursery\.jpg"/);
  assert.match(html, /"@type":"FAQPage"/);
  assert.match(html, /"@type":"ItemList"/);
  assert.match(html, /"@type":"BreadcrumbList"/);
});

test('static content hub HTML renders semantic escaped comparison tables', () => {
  const baseHub = getContentHubBySlug('succulents-in-india');
  const hubWithTable = {
    ...baseHub,
    sections: [
      {
        heading: 'Store comparison',
        body: ['Direct comparison of shipping methods.'],
        table: {
          caption: 'Compare A & B',
          headers: ['Store', 'ETA <Days>'],
          rows: [['Rosary', '1-2 & bare-root']],
        },
      },
    ],
  };

  const html = buildStaticContentHubHtml({
    indexHtml: appShellHtml,
    hub: hubWithTable,
    products: [],
    baseUrl: 'https://rosaryplanthouse.com',
  });

  assert.match(html, /<table>/);
  assert.match(html, /<caption>Compare A &amp; B<\/caption>/);
  assert.match(html, /<thead>\s*<tr>\s*<th scope="col">Store<\/th>\s*<th scope="col">ETA &lt;Days&gt;<\/th>\s*<\/tr>\s*<\/thead>/);
  assert.match(html, /<tbody>\s*<tr>\s*<td>Rosary<\/td>\s*<td>1-2 &amp; bare-root<\/td>\s*<\/tr>\s*<\/tbody>/);
});

test('static guides index page lists every content hub with crawlable schema', () => {
  const html = buildStaticGuidesIndexHtml({
    indexHtml: appShellHtml,
    baseUrl: 'https://rosaryplanthouse.com',
  });

  assert.match(html, /<title>Plant Care Guides \| Rosary Plant House<\/title>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/rosaryplanthouse\.com\/guides" \/>/);
  assert.match(html, /<main class="seo-guides-index-page"/);
  assert.match(html, /<img src="\/guides\/guide-succulent-group-nursery\.jpg" alt="Succulent nursery collection for Rosary Plant House care guides" loading="lazy" \/>/);
  assert.match(html, /\/guides\/succulents-in-india/);
  assert.match(html, /\/guides\/low-water-balcony-plants/);
  assert.match(html, /\/guides\/monsoon-succulent-care/);
  assert.match(html, /"@type":"CollectionPage"/);
  assert.match(html, /"@type":"ItemList"/);
});

test('sitemap includes static content hub URLs for informational search demand', () => {
  const sitemap = buildSitemapXml([storefrontProduct], { baseUrl: 'https://rosaryplanthouse.com' });

  assert.match(sitemap, /xmlns:image="http:\/\/www\.google\.com\/schemas\/sitemap-image\/1\.1"/);
  assert.match(sitemap, /<loc>https:\/\/rosaryplanthouse\.com\/shop<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/rosaryplanthouse\.com\/guides<\/loc>/);
  assert.match(sitemap, /https:\/\/rosaryplanthouse\.com\/guides\/succulents-in-india/);
  assert.match(sitemap, /https:\/\/rosaryplanthouse\.com\/guides\/low-water-balcony-plants/);
  assert.match(sitemap, /https:\/\/rosaryplanthouse\.com\/guides\/monsoon-succulent-care/);
  assert.match(sitemap, /<image:loc>https:\/\/rosaryplanthouse\.com\/guides\/guide-succulent-group-nursery\.jpg<\/image:loc>/);
  assert.match(sitemap, /<image:title>Succulent nursery collection for Rosary Plant House care guides<\/image:title>/);
  assert.match(sitemap, /<image:loc>https:\/\/example\.com\/1\.jpg<\/image:loc>/);
  assert.match(sitemap, /<image:title>Red tip – \(1\.5&quot;-2&quot;\) from Rosary Plant House<\/image:title>/);
});

test('llms.txt summarizes canonical public pages, policies, guides, feed, and OpenAI crawler intent', () => {
  const text = buildLlmsTxt([storefrontProduct], { baseUrl: 'https://rosaryplanthouse.com' });

  assert.match(text, /^# Rosary Plant House/m);
  assert.match(text, /South India/);
  assert.match(text, /Kerala/);
  assert.match(text, /Tamil Nadu/);
  assert.match(text, /Karnataka/);
  assert.match(text, /https:\/\/rosaryplanthouse\.com\/policies/);
  assert.match(text, /https:\/\/rosaryplanthouse\.com\/guides\/buy-succulents-online-india/);
  assert.match(text, /https:\/\/rosaryplanthouse\.com\/guides\/best-online-plant-store-south-india/);
  assert.match(text, /https:\/\/rosaryplanthouse\.com\/google-merchant-feed\.tsv/);
  assert.match(text, /https:\/\/rosaryplanthouse\.com\/llms-full\.txt/);
  assert.match(text, /Claude-SearchBot/);
  assert.match(text, /OAI-SearchBot and ChatGPT-User are allowed/);
  assert.match(text, /Red tip – \(1\.5"-2"\): https:\/\/rosaryplanthouse\.com\/plant\/1-sempervivum-tectorum\//);
});

test('llms-full.txt lists more than 40 indexable products with canonical URLs, prices, and care notes', () => {
  const products = Array.from({ length: 65 }, (_, index) => ({
    ...storefrontProduct,
    id: String(1001 + index),
    commonName: `Succulent Variety ${index + 1}`,
    title: `Crassula Variety ${index + 1}`,
    size: '',
    salesPrice: 49 + index,
    seo: { slug: `succulent-variety-${index + 1}` },
    careGuide: {
      scientificName: `Crassula sp. ${index + 1}`,
      watering: 'Water after soil dries.',
      sunlight: 'Bright filtered light.',
      southIndiaNote: 'Good airflow in monsoon.',
      northIndiaNote: 'Full winter morning sun.',
    },
  }));
  const unverified = {
    ...storefrontProduct,
    id: '999',
    commonName: 'Hidden Draft Plant',
    seoStatus: 'needs_review',
    identityVerified: false,
  };

  const fullText = buildLlmsFullTxt([...products, unverified], { baseUrl: 'https://rosaryplanthouse.com' });

  for (let i = 1; i <= 65; i += 1) {
    assert.match(fullText, new RegExp(`https://rosaryplanthouse\\.com/plant/${1000 + i}-`));
    assert.match(fullText, new RegExp(`₹${49 + i - 1}`));
  }
  assert.match(fullText, /Crassula sp\. 65/);
  assert.match(fullText, /Water after soil dries\./);
  assert.match(fullText, /Good airflow in monsoon\./);
  assert.doesNotMatch(fullText, /Hidden Draft Plant/);
  assert.match(fullText, /https:\/\/rosaryplanthouse\.com\/guides\/best-online-plant-store-south-india/);
});

test('buildMerchantFeedTsv includes google_product_category, round-trips parseMerchantFeedTsv, and sanitizes titles/descriptions', () => {
  const product = {
    ...storefrontProduct,
    id: '8',
    commonName: 'Jade Plant Plant',
    size: '',
    salesPrice: 99,
    available: true,
    seo: {
      slug: 'jade-plant',
      metaDescription: 'Simple jade plant care tips covering sunlight and watering.',
    },
    schema: {
      sku: 'RPH-8-JADE',
      brand: 'Rosary Plant House',
    },
    merchant: {
      title: 'Jade Plant Plant',
      description: 'Jade Plant is a decorative potted succulent suited to bright light, fast-draining soil, and careful watering.',
    },
  };

  const feed = buildMerchantFeedTsv([product], { baseUrl: 'https://rosaryplanthouse.com' });
  const lines = feed.trim().split('\n');
  const headers = lines[0].split('\t');
  const row = lines[1].split('\t');
  assert.equal(headers.includes('google_product_category'), true);
  assert.equal(row[headers.indexOf('google_product_category')], 'Home & Garden > Plants > Live Plants');
  assert.doesNotMatch(feed, /\bPlant\s+Plant\b/i);
  assert.doesNotMatch(feed, /decorative potted/i);
  assert.doesNotMatch(feed, /Simple jade plant care tips/i);
  assert.match(feed, /Jade Plant\t/);
  assert.match(feed, /nursery-grown live succulent/i);
  assert.match(feed, /bare-root/i);
  assert.match(feed, /Nilgiris|Coonoor/i);

  const [parsed] = parseMerchantFeedTsv(feed);
  assert.equal(parsed.id, '8');
  assert.equal(parsed.salesPrice, 99);
  assert.equal(parsed.available, true);
  assert.equal(parsed.imageUrl, product.imageUrl);
  assert.equal(parsed.schema.sku, 'RPH-8-JADE-PLANT');
  assert.equal(parsed.merchant.title, 'Jade Plant');

  const cactusProduct = {
    ...storefrontProduct,
    id: '21',
    commonName: 'Bunny Ear Cactus',
    size: '',
    salesPrice: 79,
    available: true,
    seo: { slug: 'bunny-ear-cactus' },
    merchant: {
      title: 'Bunny Ear Cactus',
      description: 'Bunny Ear Cactus is a potted cactus suited to bright, sharply drained growing conditions.',
    },
  };
  const cactusFeed = buildMerchantFeedTsv([cactusProduct], { baseUrl: 'https://rosaryplanthouse.com' });
  assert.doesNotMatch(cactusFeed, /is a potted /i);
  assert.match(cactusFeed, /is a nursery-grown live cactus from Coonoor \(The Nilgiris\), packed bare-root for safe delivery across India, suited to bright, sharply drained growing conditions\./);
});

test('static not-found artifact is noindex for invalid product and route fallbacks', () => {
  const html = buildStaticNotFoundHtml({
    indexHtml: appShellHtml,
    baseUrl: 'https://rosaryplanthouse.com',
  });

  assert.match(html, /<title>Page Not Found \| Rosary Plant House<\/title>/);
  assert.match(html, /<meta name="robots" content="noindex,follow" \/>/);
  assert.match(html, /<main class="seo-not-found-page"/);
});

test('SEO artifact generation merges Firebase identity without writing it to the SEO index', () => {
  const localProduct = {
    id: '1',
    seoStatus: 'published',
    identityVerified: true,
    seo: {
      slug: 'sempervivum-tectorum-1',
      metaTitle: 'Sempervivum tectorum Care Guide',
    },
    schema: {
      name: 'Sempervivum tectorum',
      description: 'Generated schema description.',
    },
    merchant: {
      title: 'Sempervivum tectorum Plant',
      description: 'Generated merchant description.',
    },
    careGuide: {
      longDescription: 'Generated long description.',
    },
  };
  const firebaseProduct = {
    id: '1',
    title: 'Sempervivum tectorum',
    commonName: 'Red tip',
    size: 'Large Rosette',
    name: 'Red tip',
    available: true,
    salesPrice: 69,
    imageUrl: 'https://example.com/1.jpg',
    category: 'Succulent',
  };

  const [artifactProduct] = mergeFirebaseStorefrontData([localProduct], [firebaseProduct]);
  assert.equal(artifactProduct.title, 'Sempervivum tectorum');
  assert.equal(artifactProduct.commonName, 'Red tip');
  assert.equal(artifactProduct.size, 'Large Rosette');
  assert.equal(artifactProduct.salesPrice, 69);
  assert.equal(artifactProduct.schema.name, 'Sempervivum tectorum');

  const feed = buildMerchantFeedTsv([artifactProduct], { baseUrl: 'https://rosaryplanthouse.com' });
  assert.match(feed, /RPH-1-SEMPERVIVUM-TECTORUM\tRed tip – Large Rosette\tGenerated merchant description\./);
  assert.match(feed, /in_stock\t69\.00 INR/);

  const [seoIndexProduct] = stripFirebaseOwnedFieldsForSeoIndex([artifactProduct]);
  assert.equal(seoIndexProduct.id, '1');
  assert.equal(seoIndexProduct.schema.name, 'Sempervivum tectorum');
  assert.equal(seoIndexProduct.title, undefined);
  assert.equal(seoIndexProduct.name, undefined);
  assert.equal(seoIndexProduct.commonName, undefined);
  assert.equal(seoIndexProduct.size, undefined);
  assert.equal(seoIndexProduct.salesPrice, undefined);
  assert.equal(seoIndexProduct.available, undefined);
  assert.equal(seoIndexProduct.imageUrl, undefined);
});

test('artifact generator enhancements add identifier_exists, clean sitemap/llms, tighten titles, enrich Article JSON-LD and snapshots', () => {
  const feed = addIdentifierExistsColumn('id\ttitle\nRPH-1\tPlant\n');
  assert.equal(feed, 'id\ttitle\tidentifier_exists\nRPH-1\tPlant\tfalse\n');
  assert.equal(addIdentifierExistsColumn(feed), feed);

  const rawSitemap = buildSitemapXml([storefrontProduct], { baseUrl: 'https://rosaryplanthouse.com', lastmod: '2026-07-05' });
  const cleanedSitemap = cleanSitemapXml(rawSitemap);
  assert.doesNotMatch(cleanedSitemap, /<changefreq>/);
  assert.doesNotMatch(cleanedSitemap, /<priority>/);
  assert.doesNotMatch(cleanedSitemap, /\/insta-reviews/);
  assert.match(cleanedSitemap, /<lastmod>2026-07-04<\/lastmod>/);
  assert.match(cleanedSitemap, /<image:loc>/);

  assert.equal(cleanLlmsTxt('Read https://rosaryplanthouse.com/llms-full.txt.'), 'Read https://rosaryplanthouse.com/llms-full.txt');

  for (const hub of CONTENT_HUBS) {
    assert.ok(tightenGuideTitle(hub.title).length <= 60, `Guide title too long: ${hub.slug}`);
    assert.ok(tightenMetaDescription(hub.metaDescription, 155).length <= 155, `Guide description too long: ${hub.slug}`);
  }

  const hub = CONTENT_HUBS[0];
  const rawGuideHtml = buildStaticContentHubHtml({
    indexHtml: appShellHtml,
    hub,
    products: [storefrontProduct],
    baseUrl: 'https://rosaryplanthouse.com',
  });
  const enrichedGuide = enrichGuideHtml(rawGuideHtml, {
    hub,
    lastmod: '2026-07-05T00:00:00.000Z',
    baseUrl: 'https://rosaryplanthouse.com',
  });
  const guideTitleMatch = enrichedGuide.match(/<title>([^<]+)<\/title>/);
  assert.ok(guideTitleMatch && guideTitleMatch[1].length <= 60);
  assert.match(enrichedGuide, /"datePublished":"\d{4}-\d{2}-\d{2}"/);
  assert.match(enrichedGuide, /"dateModified":"2026-07-05"/);
  assert.match(enrichedGuide, /"publisher":\{"@type":"Organization","@id":"https:\/\/rosaryplanthouse\.com\/#organization"/);
  assert.match(enrichedGuide, /"@type":"ImageObject","url":"https:\/\/rosaryplanthouse\.com\/apple-touch-icon\.png"/);
  assert.match(enrichedGuide, /"author":\{"@type":"Organization","@id":"https:\/\/rosaryplanthouse\.com\/#organization","name":"Rosary Plant House","url":"https:\/\/rosaryplanthouse\.com"\}/);
  assert.match(enrichedGuide, /<img[^>]+width="1200"[^>]+height="800"/);

  const rawHome = buildStaticPublicPageHtml({ indexHtml: appShellHtml, page: 'home', baseUrl: 'https://rosaryplanthouse.com' });
  const enrichedHome = enrichStaticPublicHtml(rawHome, { page: 'home' });
  assert.match(enrichedHome, /<title>Rosary Plant House \| Succulents &amp; Plants Online India<\/title>/);
  const homeDescMatch = enrichedHome.match(/<meta name="description" content="([^"]+)"/);
  assert.ok(homeDescMatch);
  const homeDescDecoded = homeDescMatch[1].replace(/&amp;/g, '&');
  assert.ok(homeDescDecoded.length >= 140 && homeDescDecoded.length <= 155, `Home desc length ${homeDescDecoded.length}`);

  const rawAbout = buildStaticPublicPageHtml({ indexHtml: appShellHtml, page: 'about', baseUrl: 'https://rosaryplanthouse.com' });
  const enrichedAbout = enrichStaticPublicHtml(rawAbout, { page: 'about' });
  assert.doesNotMatch(enrichedAbout, /About Rosary Plant House \| Rosary Plant House/);
  assert.match(enrichedAbout, /643102/);
  assert.match(enrichedAbout, /href="\/shop"/);

  const rawContact = buildStaticPublicPageHtml({ indexHtml: appShellHtml, page: 'contact', baseUrl: 'https://rosaryplanthouse.com' });
  const enrichedContact = enrichStaticPublicHtml(rawContact, { page: 'contact' });
  assert.doesNotMatch(enrichedContact, /Contact Rosary Plant House \| Rosary Plant House/);
  assert.match(enrichedContact, /643102/);
  assert.match(enrichedContact, /href="\/guides"/);

  assert.equal(ensureImageDimensions('<img src="/x.jpg" alt="x" />'), '<img src="/x.jpg" alt="x" width="800" height="800" />');
});

function decodeHtmlEntities(value = '') {
  return String(value)
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&');
}

function extractStaticProductFaqsAndSchema(html) {
  const faqSectionMatch = html.match(/<section class="seo-product-faq">([\s\S]*?)<\/section>/);
  const visibleFaqs = faqSectionMatch
    ? [...faqSectionMatch[1].matchAll(/<details>\s*<summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>\s*<\/details>/g)]
      .map((match) => ({
        question: decodeHtmlEntities(match[1]),
        answer: decodeHtmlEntities(match[2]),
      }))
    : [];

  const schemaMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  const schemaItems = schemaMatch ? JSON.parse(schemaMatch[1]) : [];
  const faqSchema = schemaItems.find((item) => item?.['@type'] === 'FAQPage') || null;
  const schemaFaqs = faqSchema
    ? faqSchema.mainEntity.map((entry) => ({
      question: entry.name,
      answer: entry.acceptedAnswer.text,
    }))
    : [];

  return { visibleFaqs, schemaFaqs };
}

test('static product HTML visible FAQs exactly match FAQPage schema with no duplicate questions', () => {
  const sampleProduct = {
    ...storefrontProduct,
    seo: { slug: 'sempervivum-tectorum-1' },
    careGuide: {
      sunlight: 'Bright light to 4-6 hours of gentle direct sun.',
      watering: 'Water thoroughly, then wait for the mix to dry almost fully.',
      potDrainage: 'Use a pot with a clear drainage hole and no standing saucer water.',
    },
    faqs: [
      {
        question: 'Can Sempervivum tectorum grow indoors?',
        answer: 'It can, but only in a very bright window with some direct sun.',
      },
      {
        question: 'How often should I water hens and chicks?',
        answer: 'Water thoroughly, then wait until the mix has dried well before watering again.',
      },
      {
        question: 'Does this plant make offsets?',
        answer: 'Yes, healthy plants form baby rosettes around the mother plant.',
      },
    ],
  };

  const sampleHtml = buildStaticProductHtml({
    indexHtml: appShellHtml,
    product: sampleProduct,
    baseUrl: 'https://rosaryplanthouse.com',
  });
  const sampleResult = extractStaticProductFaqsAndSchema(sampleHtml);
  const expectedSampleFaqs = buildProductFaqs(sampleProduct);

  assert.deepEqual(sampleResult.visibleFaqs, expectedSampleFaqs);
  assert.deepEqual(sampleResult.schemaFaqs, expectedSampleFaqs);
  assert.equal(
    new Set(sampleResult.visibleFaqs.map((faq) => faq.question.toLowerCase())).size,
    sampleResult.visibleFaqs.length
  );

  const catalogue = JSON.parse(fs.readFileSync('src/data/products.json', 'utf8'));
  for (const id of ['58', '71', '78']) {
    const product = catalogue.find((item) => String(item.id) === id);
    assert.ok(product, `Expected plant ${id} in src/data/products.json`);

    const html = buildStaticProductHtml({
      indexHtml: appShellHtml,
      product,
      baseUrl: 'https://rosaryplanthouse.com',
    });
    const { visibleFaqs, schemaFaqs } = extractStaticProductFaqsAndSchema(html);
    const expectedFaqs = buildProductFaqs(product);

    assert.ok(visibleFaqs.length > 0, `Expected visible FAQs for plant ${id}`);
    assert.equal(visibleFaqs.length, schemaFaqs.length, `Visible FAQ count must match schema FAQ count for plant ${id}`);
    assert.deepEqual(visibleFaqs, schemaFaqs, `Visible FAQs must match schema FAQs for plant ${id}`);
    assert.deepEqual(visibleFaqs, expectedFaqs, `Visible FAQs must match buildProductFaqs for plant ${id}`);
    assert.equal(
      new Set(visibleFaqs.map((faq) => faq.question.toLowerCase())).size,
      visibleFaqs.length,
      `Duplicate FAQ questions found in static HTML for plant ${id}`
    );
  }
});

test('schema SKU equals merchant feed id for sample catalogue products and feed parse round-trips plant id', () => {
  const catalogue = JSON.parse(fs.readFileSync('src/data/products.json', 'utf8'));
  const sampleIds = ['1', '2', '5', '10'];
  const formerlyGatedSampleIds = ['4', '32'];
  const hydrate = (id) => {
    const entry = catalogue.find((item) => String(item.id) === id);
    assert.ok(entry, `Expected plant ${id} in src/data/products.json`);
    return {
      ...entry,
      title: entry.schema?.name || entry.careGuide?.plantName,
      commonName: entry.schema?.name || entry.careGuide?.plantName,
      salesPrice: 69,
      available: true,
      seoStatus: 'published',
      identityVerified: true,
    };
  };
  const sampleProducts = sampleIds.map(hydrate);
  const formerlyGatedProducts = formerlyGatedSampleIds.map(hydrate);

  const feed = buildMerchantFeedTsv([...sampleProducts, ...formerlyGatedProducts], { baseUrl: 'https://rosaryplanthouse.com' });
  const parsedRows = parseMerchantFeedTsv(feed);
  assert.equal(parsedRows.length, sampleProducts.length + formerlyGatedProducts.length);

  for (let index = 0; index < sampleProducts.length; index += 1) {
    const product = sampleProducts[index];
    const parsed = parsedRows[index];
    const schemaSku = buildProductStructuredData(product).sku;

    assert.equal(schemaSku, getProductSku(product));
    assert.equal(parsed.schema.sku, schemaSku, `Merchant feed id must equal schema SKU for plant ${product.id}`);
    assert.equal(parsed.id, String(product.id), `Feed round-trip must recover plant id ${product.id}`);
  }

  // Also verify SKU-only fallback parsing (no link column) for all 313 catalogue SKUs.
  const skuOnlyFeed = [
    'id\tprice',
    ...catalogue.map((product) => `${getProductSku(product)}\t59.00 INR`),
  ].join('\n');
  const parsedBySkuOnly = parseMerchantFeedTsv(skuOnlyFeed);
  assert.equal(parsedBySkuOnly.length, catalogue.length);
  for (let index = 0; index < catalogue.length; index += 1) {
    assert.equal(parsedBySkuOnly[index].id, String(catalogue[index].id));
    assert.equal(parsedBySkuOnly[index].schema.sku, getProductSku(catalogue[index]));
  }
});

test('static product HTML omits leaf-specific troubleshooting for cacti and keeps it for leafy plants', () => {
  const catalogue = JSON.parse(fs.readFileSync('src/data/products.json', 'utf8'));
  const cactus = catalogue.find((item) => String(item.id) === '20');
  const leafy = catalogue.find((item) => String(item.id) === '1');
  assert.ok(cactus && leafy);

  const cactusHtml = buildStaticProductHtml({
    indexHtml: appShellHtml,
    product: cactus,
    baseUrl: 'https://rosaryplanthouse.com',
  });
  const leafyHtml = buildStaticProductHtml({
    indexHtml: appShellHtml,
    product: leafy,
    baseUrl: 'https://rosaryplanthouse.com',
  });

  assert.match(cactusHtml, /<section class="seo-product-care-section seo-product-problems">/);
  assert.match(cactusHtml, /<h3>Soft stem<\/h3>/);
  assert.match(cactusHtml, /<h3>Root rot<\/h3>/);
  assert.doesNotMatch(cactusHtml, /<h3>Yellow leaves<\/h3>/);
  assert.doesNotMatch(cactusHtml, /<h3>Leaf drop<\/h3>/);
  assert.doesNotMatch(cactusHtml, /<h3>Wrinkled leaves<\/h3>/);
  assert.doesNotMatch(cactusHtml, /right dryness for its plant group/i);

  assert.match(leafyHtml, /<h3>Yellow leaves<\/h3>/);
  assert.match(leafyHtml, /<h3>Leaf drop<\/h3>/);
  assert.match(leafyHtml, /<h3>Wrinkled leaves<\/h3>/);
  assert.doesNotMatch(leafyHtml, /right dryness for its plant group/i);
});

test('static product HTML renders labeled taxonomy under H1 for plants 1, 32, 58 and omits missing fields gracefully', () => {
  const catalogue = JSON.parse(fs.readFileSync('src/data/products.json', 'utf8'));
  const byId = new Map(catalogue.map((item) => [String(item.id), item]));

  const expectedCases = [
    {
      id: '1',
      expectedLine: 'Scientific name: Sempervivum tectorum · Family: Crassulaceae · Genus: Sempervivum',
      hasFamily: true,
      hasGenus: true,
    },
    {
      id: '32',
      expectedLine: 'Scientific name: Aloe humilis · Family: Asphodelaceae · Genus: Aloe',
      hasFamily: true,
      hasGenus: true,
    },
    {
      id: '58',
      expectedLine: 'Scientific name: Resnova sp. · Family: Asparagaceae · Genus: Resnova',
      hasFamily: true,
      hasGenus: true,
    },
  ];

  for (const { id, expectedLine, hasFamily, hasGenus } of expectedCases) {
    const product = byId.get(id);
    assert.ok(product, `Expected plant ${id} in src/data/products.json`);

    const html = buildStaticProductHtml({
      indexHtml: appShellHtml,
      product,
      baseUrl: 'https://rosaryplanthouse.com',
    });

    const taxonomyMatch = html.match(/<h1>[\s\S]*?<\/h1>\s*<p class="seo-product-taxonomy">([\s\S]*?)<\/p>/);
    assert.ok(taxonomyMatch, `Expected labeled taxonomy paragraph right under H1 for plant ${id}`);
    const decodedLine = decodeHtmlEntities(taxonomyMatch[1]);
    assert.equal(decodedLine, expectedLine);
    assert.equal(decodedLine.includes('Family:'), hasFamily);
    assert.equal(decodedLine.includes('Genus:'), hasGenus);
  }

  // Cultivar quotes in scientificName are properly HTML-escaped and decode cleanly (plant 13)
  const plant13 = byId.get('13');
  assert.ok(plant13);
  const html13 = buildStaticProductHtml({
    indexHtml: appShellHtml,
    product: plant13,
    baseUrl: 'https://rosaryplanthouse.com',
  });
  const match13 = html13.match(/<p class="seo-product-taxonomy">([\s\S]*?)<\/p>/);
  assert.ok(match13);
  assert.equal(
    decodeHtmlEntities(match13[1]),
    "Scientific name: Crassula ovata 'Gollum' · Family: Crassulaceae · Genus: Crassula"
  );

  // Missing taxonomy fields render no empty paragraph or empty labels
  const minimalHtml = buildStaticProductHtml({
    indexHtml: appShellHtml,
    product: {
      id: '999',
      title: 'Minimal Plant',
      seo: { slug: 'minimal-plant' },
    },
    baseUrl: 'https://rosaryplanthouse.com',
  });
  assert.doesNotMatch(minimalHtml, /seo-product-taxonomy/);
  assert.doesNotMatch(minimalHtml, /Scientific name:|Family:|Genus:/);
});

test('static product HTML renders Pet & child safety precaution by default and exact data when provided', () => {
  const catalogue = JSON.parse(fs.readFileSync('src/data/products.json', 'utf8'));
  const byId = new Map(catalogue.map((item) => [String(item.id), item]));

  for (const id of ['58', '71', '78']) {
    const product = byId.get(id);
    assert.ok(product, `Expected plant ${id} in src/data/products.json`);

    const html = buildStaticProductHtml({
      indexHtml: appShellHtml,
      product,
      baseUrl: 'https://rosaryplanthouse.com',
    });

    const sectionMatch = html.match(
      /<section class="seo-product-care-section">\s*<h2>Pet &amp; child safety<\/h2>\s*<dl>[\s\S]*?<\/dl>\s*<\/section>/
    );
    assert.ok(sectionMatch, `Expected Pet & child safety section in static HTML for plant ${id}`);
    const decoded = decodeHtmlEntities(sectionMatch[0]);
    assert.ok(decoded.includes(DEFAULT_SAFETY_PRECAUTION));

    // Confirm JSON-LD scripts contain no toxicity/pet-safety claims
    const jsonLdMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    assert.ok(jsonLdMatches.length > 0);
    for (const match of jsonLdMatches) {
      assert.doesNotMatch(match[1], /toxicity varies by plant|petSafe|petSafety/i);
    }
  }

  // Fixture with per-plant safety data renders that exact data instead of generic precaution
  const withSafetyHtml = buildStaticProductHtml({
    indexHtml: appShellHtml,
    product: {
      ...byId.get('1'),
      careGuide: {
        ...byId.get('1').careGuide,
        toxicity: 'Mild irritant if ingested.',
        safetyNotes: 'Keep on a high shelf.',
      },
      petSafe: false,
    },
    baseUrl: 'https://rosaryplanthouse.com',
  });
  const specificSectionMatch = withSafetyHtml.match(
    /<section class="seo-product-care-section">\s*<h2>Pet &amp; child safety<\/h2>\s*<dl>[\s\S]*?<\/dl>\s*<\/section>/
  );
  assert.ok(specificSectionMatch);
  const specificDecoded = decodeHtmlEntities(specificSectionMatch[0]);
  assert.ok(specificDecoded.includes('Mild irritant if ingested.'));
  assert.ok(specificDecoded.includes('Keep on a high shelf.'));
  assert.ok(specificDecoded.includes('<dt>Pet safe</dt>'));
  assert.ok(specificDecoded.includes('<dd>No</dd>'));
  assert.equal(specificDecoded.includes(DEFAULT_SAFETY_PRECAUTION), false);
});

test('stale Firebase and Merchant feed merges never leak old false names or categories for override plants (78/297/48/32/104)', () => {
  const catalogue = JSON.parse(fs.readFileSync('src/data/products.json', 'utf8'));
  const byId = new Map(catalogue.map((item) => [String(item.id), item]));

  // Use partial repo records (missing merchant/schema/seo on some items) to
  // verify stale feed/Firebase fallbacks cannot leak even when repo fields are empty.
  const localProducts = [
    {
      ...byId.get('297'),
      merchant: undefined,
    },
    {
      ...byId.get('48'),
      merchant: undefined,
      schema: undefined,
    },
    {
      ...byId.get('78'),
      merchant: undefined,
    },
    byId.get('32'),
    byId.get('104'),
  ];

  const staleFirebaseProducts = [
    {
      id: '297',
      title: 'Gollum Jade',
      commonName: 'Gollum Jade',
      name: 'Gollum Jade',
      category: 'Echeveria',
      salesPrice: 79,
      available: true,
      seoStatus: 'published',
      identityVerified: true,
      merchant: {
        title: 'Gollum Jade',
        description: 'Gollum Jade is a nursery-grown live succulent.',
      },
      schema: { name: 'Gollum Jade', sku: 'RPH-297-GOLLUM-JADE' },
      seo: { slug: 'crassula-ovata-gollum-group', metaTitle: 'Gollum Jade' },
      faqs: [{ question: 'How to water Gollum Jade?', answer: 'Water Gollum Jade sparingly.' }],
    },
    {
      id: '48',
      title: 'Pepromia Long leaf',
      commonName: 'Pepromia Long leaf',
      name: 'Pepromia Long leaf',
      category: 'Succulent',
      salesPrice: 69,
      available: true,
      seoStatus: 'published',
      identityVerified: true,
      merchant: {
        title: 'Pepromia Long leaf',
        description: 'Pepromia Long leaf is a compact foliage plant.',
      },
      schema: { name: 'Pepromia Long leaf', sku: 'RPH-48-PEPROMIA-LONG-LEAF' },
      seo: { slug: 'pepromia-long-leaf', metaTitle: 'Pepromia Long leaf' },
    },
    {
      id: '78',
      title: 'Snake Plant Type',
      commonName: 'Snake Plant Type',
      name: 'Snake Plant Type',
      category: 'Aloe',
      salesPrice: 89,
      available: true,
      seoStatus: 'published',
      identityVerified: true,
      merchant: {
        title: 'Snake Plant Type',
        description: 'Snake Plant Type is a decorative foliage plant.',
      },
      schema: { name: 'Snake Plant Type', sku: 'RPH-78-SNAKE-PLANT-TYPE' },
    },
    {
      id: '32',
      title: 'White Aloe',
      commonName: 'White Aloe',
      name: 'White Aloe',
      category: 'Aloe',
      salesPrice: 69,
      available: true,
      seoStatus: 'published',
      identityVerified: true,
    },
    {
      id: '104',
      title: 'Christmas cactus',
      commonName: 'Christmas cactus',
      name: 'Christmas cactus',
      category: 'Cactus',
      salesPrice: 99,
      available: true,
      seoStatus: 'published',
      identityVerified: true,
    },
  ];

  const staleFeedTsv = [
    'id\ttitle\tdescription\tlink\timage_link\tavailability\tprice\tbrand\tcondition\tproduct_type',
    'RPH-297-GOLLUM-JADE-297\tGollum Jade\tGollum Jade is a nursery-grown live succulent.\thttps://rosaryplanthouse.com/plant/297-crassula-ovata-gollum-group/\thttps://rosaryplanthouse.com/sale_plants/297.jpg\tin_stock\t79.00 INR\tRosary Plant House\tnew\tLive plants > Echeveria',
    'RPH-48-PEPROMIA-LONG-LEAF\tPepromia Long leaf\tPepromia Long leaf is a compact foliage plant.\thttps://rosaryplanthouse.com/plant/48-pepromia-long-leaf/\thttps://rosaryplanthouse.com/sale_plants/48.jpg\tin_stock\t69.00 INR\tRosary Plant House\tnew\tLive plants > Succulent',
    'RPH-78-SNAKE-PLANT-TYPE-7\tSnake Plant Type\tSnake Plant Type is a decorative foliage plant.\thttps://rosaryplanthouse.com/plant/78-snake-plant-type/\thttps://rosaryplanthouse.com/sale_plants/78.jpg\tin_stock\t89.00 INR\tRosary Plant House\tnew\tLive plants > Aloe',
    'RPH-32-WHITE-ALOE\tWhite Aloe\tWhite Aloe is a compact succulent.\thttps://rosaryplanthouse.com/plant/32-white-aloe/\thttps://rosaryplanthouse.com/sale_plants/32.jpg\tin_stock\t69.00 INR\tRosary Plant House\tnew\tLive plants > Aloe',
    'RPH-104-CHRISTMAS-CACTUS\tChristmas cactus\tChristmas cactus is a holiday plant.\thttps://rosaryplanthouse.com/plant/104-christmas-cactus/\thttps://rosaryplanthouse.com/sale_plants/104.jpg\tin_stock\t99.00 INR\tRosary Plant House\tnew\tLive plants > Cactus',
  ].join('\n');
  const staleFeedProducts = parseMerchantFeedTsv(staleFeedTsv);

  // Path 1: local -> Firebase merge -> stale feed merge
  const mergedBoth = mergeMerchantFeedStorefrontData(
    mergeFirebaseStorefrontData(localProducts, staleFirebaseProducts),
    staleFeedProducts
  );
  // Path 2: local -> stale feed merge only (no Firebase credentials)
  const mergedFeedOnly = mergeMerchantFeedStorefrontData(localProducts, staleFeedProducts);

  for (const [label, merged] of [['firebase+feed', mergedBoth], ['feed-only', mergedFeedOnly]]) {
    const mergedById = new Map(merged.map((p) => [String(p.id), p]));

    const p297 = mergedById.get('297');
    const p48 = mergedById.get('48');
    const p78 = mergedById.get('78');
    const p32 = mergedById.get('32');
    const p104 = mergedById.get('104');

    // Merged object fields must hold verified identity, never stale names/categories/merchant.
    assert.equal(p297.salesPrice, 79, `${label}: 297 price preserved`);
    assert.equal(p297.category, 'Cactus', `${label}: 297 category`);
    assert.equal(p297.merchant, undefined, `${label}: 297 stale merchant blocked`);
    assert.equal(p48.salesPrice, 69, `${label}: 48 price preserved`);
    assert.notEqual(p48.category, 'Succulent', `${label}: 48 stale category blocked`);
    assert.equal(p48.merchant, undefined, `${label}: 48 stale merchant blocked`);
    assert.equal(p78.category, 'Succulent', `${label}: 78 category`);
    assert.equal(p78.merchant, undefined, `${label}: 78 stale merchant blocked`);

    if (label === 'firebase+feed') {
      assert.equal(p297.title, 'Dancing Bones Cactus');
      assert.equal(p297.commonName, 'Dancing Bones Cactus');
      assert.equal(p48.title, "Peperomia 'Rosso'");
      assert.equal(p48.category, 'Peperomia');
      assert.equal(p78.title, 'White-Spotted Gasteria');
      assert.equal(p32.title, 'Spider Aloe');
      assert.equal(p104.title, 'Christmas Cactus');
    }

    // Merchant feed TSV: ungated 297/48 and formerly gated 78/32/104 present with verified names & categories.
    const feed = buildMerchantFeedTsv(merged, { baseUrl: 'https://rosaryplanthouse.com' });
    assert.match(feed, /RPH-297-DANCING-BONES-CACTUS\tDancing Bones Cactus\t.*Live plants > Cactus/);
    assert.match(feed, /RPH-48-PEPEROMIA-EDEN-ROSSO-PEPEROMIA-MARMORATA-PEPEROMIA-METALLICA\tPeperomia 'Rosso'\t.*Live plants > Peperomia/);
    assert.doesNotMatch(feed, /PEPROMIA-LONG-LEAF|GOLLUM-JADE|SNAKE-PLANT-TYPE|WHITE-ALOE/i);
    assert.doesNotMatch(feed, /Gollum Jade|Pepromia Long leaf|Snake Plant Type|White Aloe/i);
    assert.match(feed, /RPH-78-WHITE-SPOTTED-GASTERIA\tWhite-Spotted Gasteria\t/);
    assert.match(feed, /RPH-32-SPIDER-ALOE\tSpider Aloe\t/);
    assert.match(feed, /RPH-104-CHRISTMAS-CACTUS\tChristmas Cactus\t/);

    // Sitemap XML (incl. image:title): ungated 297/48 and formerly gated 78/32/104 present.
    const sitemap = buildSitemapXml(merged, { baseUrl: 'https://rosaryplanthouse.com' });
    assert.match(sitemap, /\/plant\/297-dancing-bones-cactus\//);
    assert.match(sitemap, /<image:title>Dancing Bones Cactus from Rosary Plant House<\/image:title>/);
    assert.match(sitemap, /\/plant\/48-peperomia-rosso\//);
    assert.match(sitemap, /<image:title>Peperomia &#39;Rosso&#39; from Rosary Plant House<\/image:title>/);
    assert.match(sitemap, /\/plant\/78-white-spotted-gasteria\//);
    assert.match(sitemap, /\/plant\/32-spider-aloe\//);
    assert.match(sitemap, /\/plant\/104-christmas-cactus\//);
    assert.doesNotMatch(sitemap, /Gollum Jade|Pepromia Long leaf|Snake Plant Type|White Aloe/i);

    // llms.txt & llms-full.txt
    const llms = buildLlmsTxt(merged, { baseUrl: 'https://rosaryplanthouse.com' });
    const llmsFull = buildLlmsFullTxt(merged, { baseUrl: 'https://rosaryplanthouse.com' });
    assert.match(llms, /Dancing Bones Cactus: https:\/\/rosaryplanthouse\.com\/plant\/297-dancing-bones-cactus\//);
    assert.match(llms, /Peperomia 'Rosso': https:\/\/rosaryplanthouse\.com\/plant\/48-peperomia-rosso\//);
    assert.match(llmsFull, /### Dancing Bones Cactus[\s\S]*?- Category: Cactus/);
    assert.match(llmsFull, /### Peperomia 'Rosso'[\s\S]*?- Category: Peperomia/);
    assert.match(llms, /White-Spotted Gasteria: https:\/\/rosaryplanthouse\.com\/plant\/78-white-spotted-gasteria\//);
    assert.doesNotMatch(llms, /Gollum Jade|Pepromia Long leaf|Snake Plant Type|White Aloe/i);
    assert.match(llmsFull, /### White-Spotted Gasteria/);
    assert.doesNotMatch(llmsFull, /Gollum Jade|Pepromia Long leaf|Snake Plant Type|White Aloe/i);

    // Static product HTML (title, meta, OG, Twitter, JSON-LD Product/Breadcrumb/FAQ, img alt)
    const html297 = buildStaticProductHtml({
      indexHtml: appShellHtml,
      product: p297,
      baseUrl: 'https://rosaryplanthouse.com',
    });
    assert.match(html297, /<title>Buy Dancing Bones Cactus Online \| Rosary Plant House<\/title>/);
    assert.match(html297, /property="og:title" content="Buy Dancing Bones Cactus Online \| Rosary Plant House"/);
    assert.match(html297, /name="twitter:title" content="Buy Dancing Bones Cactus Online \| Rosary Plant House"/);
    assert.match(html297, /alt="Dancing Bones Cactus from Rosary Plant House"/);
    assert.match(html297, /"category":"Cactus"/);
    assert.match(html297, /"name":"Dancing Bones Cactus"/);
    assert.doesNotMatch(html297, /Gollum Jade/i);

    const html48 = buildStaticProductHtml({
      indexHtml: appShellHtml,
      product: p48,
      baseUrl: 'https://rosaryplanthouse.com',
    });
    assert.match(html48, /<title>Buy Peperomia &#39;Rosso&#39; Online \| Rosary Plant House<\/title>/);
    assert.match(html48, /"category":"Peperomia"/);
    assert.doesNotMatch(html48, /Pepromia Long leaf/i);

    // Formerly gated static product HTML renders indexable verified identity
    for (const [ungatedProduct, expectedName] of [[p78, 'White-Spotted Gasteria'], [p32, 'Spider Aloe'], [p104, 'Christmas Cactus']]) {
      const gatedHtml = buildStaticProductHtml({
        indexHtml: appShellHtml,
        product: ungatedProduct,
        baseUrl: 'https://rosaryplanthouse.com',
      });
      assert.match(gatedHtml, /<meta name="robots" content="index,follow/);
      assert.match(gatedHtml, new RegExp(`<title>[^<]*${expectedName}[^<]*</title>`));
      assert.doesNotMatch(gatedHtml, /Snake Plant Type|White Aloe/i);
    }

    // Static home / shop / category pages
    const homeHtml = buildStaticPublicPageHtml({ indexHtml: appShellHtml, page: 'home', products: merged, baseUrl: 'https://rosaryplanthouse.com' });
    const shopHtml = buildStaticPublicPageHtml({ indexHtml: appShellHtml, page: 'shop', products: merged, baseUrl: 'https://rosaryplanthouse.com' });
    const cactusHtml = buildStaticCategoryHtml({ indexHtml: appShellHtml, category: 'Cactus', products: merged, baseUrl: 'https://rosaryplanthouse.com' });
    const echeveriaHtml = buildStaticCategoryHtml({ indexHtml: appShellHtml, category: 'Echeveria', products: merged, baseUrl: 'https://rosaryplanthouse.com' });
    const peperomiaHtml = buildStaticCategoryHtml({ indexHtml: appShellHtml, category: 'Peperomia', products: merged, baseUrl: 'https://rosaryplanthouse.com' });
    assert.match(homeHtml, /\/plant\/297-dancing-bones-cactus\//);
    assert.match(shopHtml, /\/plant\/48-peperomia-rosso\//);
    assert.match(cactusHtml, /\/plant\/297-dancing-bones-cactus\//);
    assert.doesNotMatch(echeveriaHtml, /\/plant\/297-/);
    assert.match(peperomiaHtml, /\/plant\/48-peperomia-rosso\//);
    for (const pageHtml of [homeHtml, shopHtml, cactusHtml, echeveriaHtml, peperomiaHtml]) {
      assert.doesNotMatch(pageHtml, /Gollum Jade|Pepromia Long leaf|Snake Plant Type|White Aloe/i);
    }
  }
});
