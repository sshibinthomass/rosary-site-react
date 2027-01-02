import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  CONTENT_HUBS,
  GUIDE_IMAGE_ASSETS,
  GUIDE_TOPICS,
  buildContentHubSchemaItems,
  estimateContentHubReadMinutes,
  getContentHubBySlug,
  getContentHubImage,
  getContentHubImageAlt,
  getContentHubPath,
  getContentHubProducts,
  getContentHubTopicLabel,
  getRelatedProductLinks,
  getProductRelatedSeoLinks,
  scoreProductForContentHub,
} from '../src/utils/contentHubs.js';

const rootDir = path.resolve('.');

test('content hubs cover priority SEO and AI-answer themes', () => {
  const slugs = CONTENT_HUBS.map((hub) => hub.slug);

  assert.ok(CONTENT_HUBS.length >= 35, 'high-intent static content hubs should exist');
  assert.equal(new Set(slugs).size, slugs.length, 'content hub slugs should be unique');
  assert.ok(slugs.includes('succulents-in-india'));
  assert.ok(slugs.includes('low-water-balcony-plants'));
  assert.ok(slugs.includes('monsoon-succulent-care'));
  assert.ok(slugs.includes('buy-succulents-online-india'));
  assert.ok(slugs.includes('plant-delivery-bangalore'));
  assert.ok(slugs.includes('plant-delivery-chennai'));
  assert.ok(slugs.includes('low-maintenance-balcony-plants'));
  assert.ok(slugs.includes('cactus-plants-online-india'));
  assert.ok(slugs.includes('ceramic-pot-succulents'));
  assert.ok(slugs.includes('hanging-plants-balcony'));
  assert.ok(slugs.includes('coonoor-plant-nursery'));
  assert.ok(slugs.includes('lakshmi-kamal-care-india'));
  assert.ok(slugs.includes('coonoor-ooty-plant-nursery'));
  assert.ok(slugs.includes('best-online-plant-store-south-india'));
  assert.ok(slugs.includes('online-plant-store-kerala'));
  assert.ok(slugs.includes('online-plant-store-tamil-nadu'));
  assert.ok(slugs.includes('online-plant-store-karnataka'));
  assert.ok(slugs.includes('plant-delivery-hyderabad'));
  assert.ok(slugs.includes('plant-delivery-mumbai'));
  assert.ok(slugs.includes('plant-delivery-pune'));
  assert.ok(slugs.includes('plant-delivery-delhi-ncr'));
  assert.ok(slugs.includes('plant-delivery-kolkata'));
  assert.ok(slugs.includes('vishnu-kamal-kuberakshi-succulents-india'));
  assert.ok(slugs.includes('succulent-return-gifts-india'));
  assert.ok(slugs.includes('succulent-watering-guide-india'));
  assert.ok(slugs.includes('succulent-soil-mix-india'));
  assert.ok(slugs.includes('succulent-propagation-guide'));
  assert.ok(slugs.includes('succulent-sunlight-leggy-growth'));
  assert.ok(slugs.includes('jade-plant-care-india'));
  assert.ok(slugs.includes('snake-plant-care-india'));
  assert.ok(slugs.includes('echeveria-care-india'));
  assert.ok(slugs.includes('haworthia-care-india'));
});

test('each content hub has crawlable answer sections, FAQs, and canonical path data', () => {
  for (const hub of CONTENT_HUBS) {
    assert.match(hub.slug, /^[a-z0-9-]+$/);
    assert.ok(hub.title.includes('Rosary Plant House') === false, `${hub.slug} title should not duplicate the site name`);
    assert.ok(hub.metaDescription.length >= 120, `${hub.slug} description is too thin`);
    assert.ok(hub.metaDescription.length <= 165, `${hub.slug} description is too long`);
    assert.ok(hub.intro.length >= 140, `${hub.slug} intro is too thin`);
    assert.ok(Array.isArray(hub.sections) && hub.sections.length >= 3, `${hub.slug} needs useful sections`);
    assert.ok(Array.isArray(hub.faqs) && hub.faqs.length >= 3, `${hub.slug} needs FAQs for AEO`);
    assert.match(hub.datePublished, /^\d{4}-\d{2}-\d{2}$/, `${hub.slug} should include ISO datePublished`);
    assert.match(hub.dateModified, /^\d{4}-\d{2}-\d{2}$/, `${hub.slug} should include ISO dateModified`);
    assert.equal(getContentHubPath(hub), `/guides/${hub.slug}`);
  }
});

test('each content hub has a crawlable guide image with useful alt text', () => {
  assert.ok(Object.keys(GUIDE_IMAGE_ASSETS).length >= 5, 'guide image asset set should cover the major guide themes');

  const images = CONTENT_HUBS.map(getContentHubImage);
  assert.ok(new Set(images).size >= 5, 'content hubs should not all share the same generic image');

  for (const hub of CONTENT_HUBS) {
    const imagePath = getContentHubImage(hub);
    const imageAlt = getContentHubImageAlt(hub);

    assert.match(imagePath, /^(?:\/guides\/guide-[a-z0-9-]+\.jpg|https:\/\/storage\.googleapis\.com\/rosary-plant-house\.firebasestorage\.app\/guides\/buying-[a-z0-9-]+\.jpg)$/, `${hub.slug} image should use a descriptive guide asset path`);
    if (!/^https?:\/\//i.test(imagePath)) {
      assert.equal(fs.existsSync(path.join(rootDir, 'public', imagePath.replace(/^\//, ''))), true, `${imagePath} should exist`);
    }
    assert.ok(imageAlt.length >= 45, `${hub.slug} image alt text should be descriptive`);
    assert.match(imageAlt, /Rosary Plant House|succulent|cactus|plant|nursery/i);
  }
});

test('content hub product matching returns relevant public products first', () => {
  const hub = getContentHubBySlug('low-water-balcony-plants');
  const products = [
    {
      id: '1',
      title: 'Sempervivum Tectorum',
      category: 'Succulent',
      watering: 'Low',
      sunlight: 'Moderate',
      transit: 'Low',
      available: true,
      seoStatus: 'published',
      identityVerified: true,
    },
    {
      id: '2',
      title: 'Fern',
      category: 'Indoor',
      watering: 'High',
      sunlight: 'Low',
      transit: 'Moderate',
      available: true,
      seoStatus: 'published',
      identityVerified: true,
    },
  ];

  const matches = getContentHubProducts(hub, products);
  assert.equal(matches[0].id, '1');
  assert.equal(matches.some((product) => product.id === '2'), false);
});

test('product related SEO links resolve known plant categories, care guides, and problem guides', () => {
  const links = getProductRelatedSeoLinks({
    seo: {
      relatedPlants: ['echeveria', 'haworthia', 'jade-plant', 'unknown-family'],
      relatedProducts: [
        { label: 'Second Rosette', path: '/plant/2-second-rosette/' },
        { label: 'Second Rosette duplicate', path: '/plant/2-second-rosette/' },
      ],
      relatedCareGuides: ['succulent-care-guide', 'monsoon-succulent-care'],
      relatedProblemGuides: ['succulent-root-rot', 'succulent-sunburn'],
    },
  });

  assert.deepEqual(links.plants, [
    { label: 'Echeveria plants', path: '/category/Echeveria' },
    { label: 'Haworthia plants', path: '/category/Haworthia' },
    { label: 'Jade plants', path: '/category/Jade' },
  ]);
  assert.deepEqual(links.careGuides, [
    { label: 'Succulents in India: Complete Care, Soil & Buying Guide', path: '/guides/succulents-in-india' },
    { label: 'Monsoon Succulent Care in India', path: '/guides/monsoon-succulent-care' },
  ]);
  assert.deepEqual(links.problemGuides, [
    { label: 'Succulent Root Rot Fix: Save Overwatered Plants in India', path: '/guides/root-rot-succulent-care' },
    { label: 'Succulent Sunlight & Leggy Growth Fix for Indian Homes', path: '/guides/succulent-sunlight-leggy-growth' },
  ]);
  assert.deepEqual(links.products, [
    { label: 'Bergeranthus (Yellow-Flowering Mesemb)', path: '/plant/2-bergeranthus-yellow-flowering-mesemb/' },
  ]);
});

test('related product links prefer matching subcategories and exclude non-public products', () => {
  const published = {
    available: true,
    seoStatus: 'published',
    identityVerified: true,
    category: 'Succulent',
  };
  const subject = {
    ...published,
    id: '1010',
    title: 'Subject Rosette',
    seo: { slug: 'subject-rosette' },
    careGuide: { siteCategory: 'Succulent', subcategory: 'Rosette succulent' },
  };
  const candidates = [
    subject,
    {
      ...published,
      id: '1004',
      title: 'Category Fallback',
      seo: { slug: 'category-fallback' },
      careGuide: { siteCategory: 'Succulent', subcategory: 'Trailing succulent' },
    },
    {
      ...published,
      id: '1003',
      title: 'Matching Variety',
      seo: { slug: 'matching-variety' },
      careGuide: { siteCategory: 'Succulent', subcategory: 'Rosette succulent' },
    },
    {
      ...published,
      id: '1002',
      title: 'Unavailable Match',
      available: false,
      seo: { slug: 'unavailable-match' },
      careGuide: { siteCategory: 'Succulent', subcategory: 'Rosette succulent' },
    },
    {
      ...published,
      id: '1001',
      title: 'Unverified Match',
      identityVerified: false,
      seo: { slug: 'unverified-match' },
      careGuide: { siteCategory: 'Succulent', subcategory: 'Rosette succulent' },
    },
    {
      ...published,
      id: '1005',
      title: 'Different Category',
      category: 'Cactus',
      seo: { slug: 'different-category' },
      careGuide: { siteCategory: 'Cactus', subcategory: 'Columnar cactus' },
    },
  ];

  assert.deepEqual(getRelatedProductLinks(subject, candidates, 2), [
    { label: 'Matching Variety', path: '/plant/1003-matching-variety/' },
    { label: 'Category Fallback', path: '/plant/1004-category-fallback/' },
  ]);
});

test('all relatedHubSlugs resolve to valid content hubs and Lakshmi Kamal hub ranks Sempervivum first', () => {
  const validSlugs = new Set(CONTENT_HUBS.map((hub) => hub.slug));
  for (const hub of CONTENT_HUBS) {
    for (const relatedSlug of hub.relatedHubSlugs || []) {
      assert.ok(validSlugs.has(relatedSlug), `${hub.slug} references missing related hub ${relatedSlug}`);
    }
  }

  const lakshmiHub = getContentHubBySlug('lakshmi-kamal-care-india');
  const matches = getContentHubProducts(lakshmiHub, [
    {
      id: '20',
      title: 'Generic Jade',
      category: 'Jade',
      watering: 'Low',
      available: true,
      seoStatus: 'published',
      identityVerified: true,
    },
    {
      id: '6',
      title: 'Lakshmi Kamal Sempervivum',
      category: 'Succulent',
      watering: 'Low',
      available: true,
      seoStatus: 'published',
      identityVerified: true,
    },
  ]);

  assert.equal(matches[0].id, '6');
});

function flattenHubCopy(hub) {
  return [
    hub.title,
    hub.h1,
    hub.metaDescription,
    hub.intro,
    hub.answer,
    ...(hub.sections || []).flatMap((section) => [
      section.heading,
      ...(section.body || []),
      ...(section.bullets || []),
      section.table?.caption || '',
      ...(section.table?.headers || []),
      ...((section.table?.rows || []).flat()),
    ]),
    ...(hub.faqs || []).flatMap((faq) => [faq.question, faq.answer]),
  ].join(' ');
}

test('South India flagship, tri-state, and metro hubs include valid comparison tables and genuine regional guidance', () => {
  const tableHubSlugs = [
    'best-online-plant-store-south-india',
    'online-plant-store-kerala',
    'online-plant-store-tamil-nadu',
    'online-plant-store-karnataka',
    'plant-delivery-bangalore',
    'plant-delivery-chennai',
  ];

  for (const slug of tableHubSlugs) {
    const hub = getContentHubBySlug(slug);
    assert.ok(hub, `${slug} should exist`);

    const tableSections = (hub.sections || []).filter((section) => section.table);
    assert.ok(tableSections.length >= 1, `${slug} should contain at least one section with a comparison table`);

    for (const section of tableSections) {
      const { headers, rows } = section.table;
      assert.ok(Array.isArray(headers) && headers.length >= 3, `${slug} table should have at least 3 headers`);
      assert.ok(Array.isArray(rows) && rows.length >= 3, `${slug} table should have at least 3 rows`);
      for (const row of rows) {
        assert.ok(Array.isArray(row), `${slug} table row must be an array`);
        assert.equal(row.length, headers.length, `${slug} table row length should match headers length`);
      }
    }
  }

  const keralaText = flattenHubCopy(getContentHubBySlug('online-plant-store-kerala'));
  assert.match(keralaText, /Kochi/);
  assert.match(keralaText, /Thiruvananthapuram/);
  assert.match(keralaText, /Kozhikode/);

  const tamilNaduText = flattenHubCopy(getContentHubBySlug('online-plant-store-tamil-nadu'));
  assert.match(tamilNaduText, /Chennai/);
  assert.match(tamilNaduText, /Coimbatore/);
  assert.match(tamilNaduText, /Madurai/);

  const karnatakaText = flattenHubCopy(getContentHubBySlug('online-plant-store-karnataka'));
  assert.match(karnatakaText, /Bengaluru/);
  assert.match(karnatakaText, /Mysuru/);
  assert.match(karnatakaText, /Mangaluru/);

  const flagshipText = flattenHubCopy(getContentHubBySlug('best-online-plant-store-south-india'));
  assert.match(flagshipText, /₹49/);
  assert.match(flagshipText, /bare-root/i);
  assert.match(flagshipText, /reseller|mega-store|markup/i);
  assert.match(flagshipText, /wet-pot|wet soil|rot/i);
});

test('guide topic classification and reading-time estimator include regional terms and table words', () => {
  const deliveryTopic = GUIDE_TOPICS.find((topic) => topic.id === 'delivery');
  assert.equal(deliveryTopic?.label, 'Delivery & Cities');
  assert.ok(deliveryTopic?.terms.includes('kerala'));
  assert.ok(deliveryTopic?.terms.includes('tamil nadu'));
  assert.ok(deliveryTopic?.terms.includes('karnataka'));

  const buyingTopic = GUIDE_TOPICS.find((topic) => topic.id === 'buying');
  assert.ok(buyingTopic?.terms.includes('store'));
  assert.ok(buyingTopic?.terms.includes('return gift'));

  const tableWordBlock = Array.from({ length: 180 }, () => 'bengaluru').join(' ');
  const hubFixture = {
    slug: 'sample-guide',
    title: 'Sample Guide',
    h1: 'Sample guide',
    metaDescription: 'Sample description',
    intro: Array.from({ length: 260 }, () => 'succulent').join(' '),
    answer: Array.from({ length: 260 }, () => 'succulent').join(' '),
    sections: [
      {
        heading: 'Comparison',
        body: [],
        table: {
          caption: 'Kerala Tamil Nadu Karnataka transit comparison',
          headers: ['Region', 'Transit', 'Notes'],
          rows: [
            ['Kerala', '2-3 days', tableWordBlock],
            ['Tamil Nadu', '1-2 days', tableWordBlock],
            ['Karnataka', '2-3 days', tableWordBlock],
          ],
        },
      },
    ],
    faqs: [],
  };

  assert.equal(getContentHubTopicLabel(hubFixture), 'Care guide');
  assert.equal(
    getContentHubTopicLabel({ ...hubFixture, title: 'Kerala Delivery Guide' }),
    'Delivery & Cities'
  );
  assert.ok(estimateContentHubReadMinutes(hubFixture) >= 5, 'table cells should contribute to estimated read minutes');
});

test('pan-India metro delivery hubs and auspicious/gifting buying hubs include tables, genuine guidance, aliases, and cross-links', () => {
  const metroAndBuyingSlugs = [
    'plant-delivery-hyderabad',
    'plant-delivery-mumbai',
    'plant-delivery-pune',
    'plant-delivery-delhi-ncr',
    'plant-delivery-kolkata',
    'vishnu-kamal-kuberakshi-succulents-india',
    'succulent-return-gifts-india',
  ];

  for (const slug of metroAndBuyingSlugs) {
    const hub = getContentHubBySlug(slug);
    assert.ok(hub, `${slug} should exist`);

    const tableSections = (hub.sections || []).filter((section) => section.table);
    assert.ok(tableSections.length >= 1, `${slug} should contain at least one section with a comparison table`);

    for (const section of tableSections) {
      const { headers, rows } = section.table;
      assert.ok(Array.isArray(headers) && headers.length >= 3, `${slug} table should have at least 3 headers`);
      assert.ok(Array.isArray(rows) && rows.length >= 3, `${slug} table should have at least 3 rows`);
      for (const row of rows) {
        assert.ok(Array.isArray(row), `${slug} table row must be an array`);
        assert.equal(row.length, headers.length, `${slug} table row length should match headers length`);
      }
    }
  }

  const hyderabadText = flattenHubCopy(getContentHubBySlug('plant-delivery-hyderabad'));
  assert.match(hyderabadText, /Hyderabad/);
  assert.match(hyderabadText, /Secunderabad/);
  assert.match(hyderabadText, /Gachibowli/);
  assert.match(hyderabadText, /Kondapur/);
  assert.match(hyderabadText, /Jubilee Hills/);
  assert.match(hyderabadText, /42°C|42 C/);
  assert.match(hyderabadText, /2[–-]3 days/);

  const mumbaiText = flattenHubCopy(getContentHubBySlug('plant-delivery-mumbai'));
  assert.match(mumbaiText, /Mumbai/);
  assert.match(mumbaiText, /Navi Mumbai/);
  assert.match(mumbaiText, /Thane/);
  assert.match(mumbaiText, /monsoon/i);
  assert.match(mumbaiText, /4[–-]5 days/);

  const puneText = flattenHubCopy(getContentHubBySlug('plant-delivery-pune'));
  assert.match(puneText, /Pune/);
  assert.match(puneText, /Pimpri-Chinchwad/);
  assert.match(puneText, /Echeveria/);
  assert.match(puneText, /4[–-]5 days/);

  const delhiText = flattenHubCopy(getContentHubBySlug('plant-delivery-delhi-ncr'));
  assert.match(delhiText, /New Delhi/);
  assert.match(delhiText, /Gurugram/);
  assert.match(delhiText, /Noida/);
  assert.match(delhiText, /Ghaziabad/);
  assert.match(delhiText, /Faridabad/);
  assert.match(delhiText, /45°C|45 C/);
  assert.match(delhiText, /5°C|5 C/);
  assert.match(delhiText, /4[–-]5 days/);

  const kolkataText = flattenHubCopy(getContentHubBySlug('plant-delivery-kolkata'));
  assert.match(kolkataText, /Kolkata/);
  assert.match(kolkataText, /gritty/i);
  assert.match(kolkataText, /Sumana Mandal/i);
  assert.match(kolkataText, /12/);
  assert.match(kolkataText, /4[–-]5 days/);

  const auspiciousText = flattenHubCopy(getContentHubBySlug('vishnu-kamal-kuberakshi-succulents-india'));
  assert.match(auspiciousText, /Lakshmi Kamal/);
  assert.match(auspiciousText, /Vishnu Kamal/);
  assert.match(auspiciousText, /Kuberakshi/);
  assert.match(auspiciousText, /Dhan Lakshmi/);
  assert.match(auspiciousText, /Sempervivum/);
  assert.match(auspiciousText, /Crassula|Jade/);

  const giftsText = flattenHubCopy(getContentHubBySlug('succulent-return-gifts-india'));
  assert.match(giftsText, /Thamboolam/);
  assert.match(giftsText, /Gruhapravesham|housewarming/i);
  assert.match(giftsText, /corporate/i);
  assert.match(giftsText, /Bengaluru/);
  assert.match(giftsText, /Chennai/);
  assert.match(giftsText, /Kochi/);
  assert.match(giftsText, /Coimbatore/);
  assert.match(giftsText, /Hyderabad/);

  const aliasLinks = getProductRelatedSeoLinks({
    seo: {
      relatedCareGuides: ['vishnu-kamal', 'kuberakshi', 'return-gifts'],
    },
  });
  assert.deepEqual(
    aliasLinks.careGuides.map((link) => link.path),
    [
      '/guides/vishnu-kamal-kuberakshi-succulents-india',
      '/guides/succulent-return-gifts-india',
    ],
  );

  const southIndiaHub = getContentHubBySlug('best-online-plant-store-south-india');
  assert.ok(southIndiaHub.relatedHubSlugs.includes('plant-delivery-hyderabad'));
  assert.ok(southIndiaHub.relatedHubSlugs.includes('succulent-return-gifts-india'));

  const lakshmiHub = getContentHubBySlug('lakshmi-kamal-care-india');
  assert.ok(lakshmiHub.relatedHubSlugs.includes('vishnu-kamal-kuberakshi-succulents-india'));

  const tamilNaduText = flattenHubCopy(getContentHubBySlug('online-plant-store-tamil-nadu'));
  assert.doesNotMatch(tamilNaduText, /overnight/i);

  assert.equal(
    getContentHubTopicLabel(getContentHubBySlug('vishnu-kamal-kuberakshi-succulents-india')),
    'Buying',
  );
  const returnGiftsAnswer = getContentHubBySlug('succulent-return-gifts-india').answer;
  assert.match(returnGiftsAnswer, /10–21 days ahead/);
});

test('content hubs and related SEO links use verified identity for override plants', () => {
  const repoProducts = JSON.parse(fs.readFileSync(new URL('../src/data/products.json', import.meta.url), 'utf8'));
  const byId = new Map(repoProducts.map((product) => [String(product.id), product]));

  const p78 = {
    ...byId.get('78'),
    title: 'Aloe vera',
    name: 'Aloe vera black',
    commonName: 'Aloe vera black',
    category: 'Aloe',
    available: true,
    seoStatus: 'published',
    identityVerified: true,
    merchant: { ...(byId.get('78').merchant || {}), title: 'Snake Plant Type' },
  };
  const p297 = {
    ...byId.get('297'),
    title: "Crassula ovata 'Gollum' group",
    name: 'Gollum Jade',
    commonName: 'Gollum Jade',
    category: 'Echeveria',
    available: true,
    seoStatus: 'published',
    identityVerified: true,
    merchant: { ...(byId.get('297').merchant || {}), title: 'Gollum Jade Plant' },
  };
  const p48 = {
    ...byId.get('48'),
    title: 'Peperomia caperata',
    name: 'Pepromia Long leaf',
    commonName: 'Pepromia Long leaf',
    category: 'Peperomia',
    available: true,
    seoStatus: 'published',
    identityVerified: true,
    merchant: { ...(byId.get('48').merchant || {}), title: 'Ripple Peperomia' },
  };
  const p1 = {
    ...byId.get('1'),
    title: 'Sempervivum tectorum',
    name: 'Sempervivum Alias',
    commonName: 'Houseleek Common Alias',
    category: 'Succulent',
    available: true,
    seoStatus: 'published',
    identityVerified: true,
  };

  // Override plants exclude raw false title/name/commonName/category in hub scoring
  assert.equal(scoreProductForContentHub({ productFilters: { categories: ['Aloe'] } }, p78), 0);
  assert.equal(scoreProductForContentHub({ productFilters: { keywords: ['aloe vera black'] } }, p78), 0);
  assert.equal(scoreProductForContentHub({ productFilters: { keywords: ['snake plant type'] } }, p78), 0);
  assert.ok(scoreProductForContentHub({ productFilters: { categories: ['Succulent'] } }, p78) > 0);

  assert.equal(scoreProductForContentHub({ productFilters: { categories: ['Echeveria'] } }, p297), 0);
  assert.equal(scoreProductForContentHub({ productFilters: { keywords: ['gollum jade'] } }, p297), 0);
  assert.ok(scoreProductForContentHub(getContentHubBySlug('cactus-care-india'), p297) > 0);

  assert.equal(scoreProductForContentHub({ productFilters: { keywords: ['pepromia long leaf'] } }, p48), 0);
  assert.equal(scoreProductForContentHub({ productFilters: { keywords: ['ripple peperomia'] } }, p48), 0);
  assert.ok(scoreProductForContentHub({ productFilters: { keywords: ["peperomia 'rosso'"] } }, p48) > 0);

  // Non-override plant 1 keeps raw title/commonName matching
  assert.ok(scoreProductForContentHub({ productFilters: { keywords: ['houseleek common alias'] } }, p1) > 0);

  // Schema ItemList for matched hub products uses verified names
  const cactusHub = getContentHubBySlug('cactus-care-india');
  const cactusProducts = getContentHubProducts(cactusHub, [p78, p297, p48, p1]);
  const schemaItems = buildContentHubSchemaItems(cactusHub, { products: cactusProducts });
  const itemList = schemaItems.find((item) => item['@type'] === 'ItemList' && item.name.includes('recommended plants'));
  assert.ok(itemList.itemListElement.some((entry) => entry.name === 'Dancing Bones Cactus'));
  assert.equal(itemList.itemListElement.some((entry) => /gollum jade/i.test(entry.name)), false);

  // getRelatedProductLinks respects override category and verified names (78 ungated 2026-12-31)
  assert.deepEqual(getRelatedProductLinks(p1, [p1, p78, p297], 5), [
    { label: 'White-Spotted Gasteria', path: '/plant/78-white-spotted-gasteria/' },
  ]);
  const cactusSubject = {
    id: '9999',
    category: 'Cactus',
    available: true,
    seoStatus: 'published',
    identityVerified: true,
  };
  assert.deepEqual(getRelatedProductLinks(cactusSubject, [cactusSubject, p297, p48], 5), [
    { label: 'Dancing Bones Cactus', path: '/plant/297-dancing-bones-cactus/' },
  ]);
  const echeveriaSubject = {
    id: '9998',
    category: 'Echeveria',
    available: true,
    seoStatus: 'published',
    identityVerified: true,
  };
  assert.deepEqual(getRelatedProductLinks(echeveriaSubject, [echeveriaSubject, p297], 5), []);

  // getProductRelatedSeoLinks corrects stale labels/paths for override plants and deduplicates
  const links = getProductRelatedSeoLinks({
    seo: {
      relatedProducts: [
        { label: 'Aloe vera black', path: '/plant/78-snake-plant-type/' },
        { label: 'Snake Plant Type', path: '/plant/78-aloe-vera-black/' },
        { label: 'Gollum Jade', path: '/plant/297-crassula-ovata-gollum-group/' },
        { label: 'Ripple Peperomia', path: '/plant/48-ripple-peperomia/' },
        { label: 'Short-Leaved Aloe', path: '/plant/32/' },
        { label: 'Sempervivum tectorum', path: '/plant/1-sempervivum-tectorum/' },
      ],
    },
  });

  assert.deepEqual(links.products, [
    { label: 'White-Spotted Gasteria', path: '/plant/78-white-spotted-gasteria/' },
    { label: 'Dancing Bones Cactus', path: '/plant/297-dancing-bones-cactus/' },
    { label: "Peperomia 'Rosso'", path: '/plant/48-peperomia-rosso/' },
    { label: 'Spider Aloe', path: '/plant/32-spider-aloe/' },
    { label: 'Sempervivum tectorum', path: '/plant/1-sempervivum-tectorum/' },
  ]);
});

test('maxPrice filter excludes missing or over-budget prices and powers under-99 buying guide', () => {
  const under99Hub = getContentHubBySlug('best-succulents-under-99-india');
  assert.ok(under99Hub, 'best-succulents-under-99-india hub should exist');
  assert.equal(under99Hub.productFilters?.maxPrice, 99);

  const base = {
    category: 'Succulent',
    watering: 'Low',
    available: true,
    seoStatus: 'published',
    identityVerified: true,
  };

  assert.ok(scoreProductForContentHub(under99Hub, { ...base, id: '1', price: 79 }) > 0);
  assert.ok(scoreProductForContentHub(under99Hub, { ...base, id: '2', price: '99' }) > 0);
  assert.ok(scoreProductForContentHub(under99Hub, { ...base, id: '3', salesPrice: 59 }) > 0);
  assert.equal(scoreProductForContentHub(under99Hub, { ...base, id: '4', price: 100 }), 0);
  assert.equal(scoreProductForContentHub(under99Hub, { ...base, id: '5', price: '149' }), 0);
  assert.equal(scoreProductForContentHub(under99Hub, { ...base, id: '6' }), 0);
  assert.equal(scoreProductForContentHub(under99Hub, { ...base, id: '7', price: null }), 0);
  assert.equal(scoreProductForContentHub(under99Hub, { ...base, id: '8', price: '' }), 0);
  assert.equal(scoreProductForContentHub(under99Hub, { ...base, id: '9', price: 'invalid' }), 0);

  const matched = getContentHubProducts(under99Hub, [
    { ...base, id: '101', title: 'Jade Plant', price: 59 },
    { ...base, id: '102', title: 'Boundary Echeveria', price: '99' },
    { ...base, id: '103', title: 'Expensive Succulent', price: 150 },
    { ...base, id: '104', title: 'Unpriced Succulent' },
  ]);
  assert.deepEqual(matched.map((p) => p.id), ['101', '102']);
});

test('10 new buying guides have expected slugs, sections, FAQs, images, and 2026-12-31 dates', () => {
  const buyingSlugs = [
    'best-succulents-under-99-india',
    'best-beginner-plants-india',
    'best-balcony-plants-india',
    'best-plant-gifts-india',
    'best-indoor-low-light-plants-india',
    'best-office-desk-plants-india',
    'best-hanging-plants-india',
    'best-colorful-succulents-india',
    'best-cactus-plants-for-home-india',
    'best-wedding-return-gift-plants-india',
  ];

  for (const slug of buyingSlugs) {
    const hub = getContentHubBySlug(slug);
    assert.ok(hub, `${slug} should exist`);
    assert.equal(hub.image, `https://storage.googleapis.com/rosary-plant-house.firebasestorage.app/guides/buying-${slug}.jpg`);
    assert.equal(hub.sections.length, 4, `${slug} should have exactly 4 sections`);
    for (const section of hub.sections) {
      assert.equal(section.body.length, 2, `${slug} section "${section.heading}" should have 2 body paragraphs`);
    }
    assert.equal(hub.faqs.length, 4, `${slug} should have exactly 4 FAQs`);
    assert.equal(hub.datePublished, '2026-12-31');
    assert.equal(hub.dateModified, '2026-12-31');
  }
});
