import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  CONTENT_HUBS,
  GUIDE_IMAGE_ASSETS,
  getContentHubBySlug,
  getContentHubImage,
  getContentHubImageAlt,
  getContentHubPath,
  getContentHubProducts,
  getRelatedProductLinks,
  getProductRelatedSeoLinks,
} from '../src/utils/contentHubs.js';

const rootDir = path.resolve('.');

test('content hubs cover priority SEO and AI-answer themes', () => {
  const slugs = CONTENT_HUBS.map((hub) => hub.slug);

  assert.ok(CONTENT_HUBS.length >= 16, 'high-intent static content hubs should exist');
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

    assert.match(imagePath, /^\/guides\/guide-[a-z0-9-]+\.jpg$/, `${hub.slug} image should use a descriptive guide asset path`);
    assert.equal(fs.existsSync(path.join(rootDir, 'public', imagePath.replace(/^\//, ''))), true, `${imagePath} should exist`);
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
    { label: 'Indoor Succulent Care for Indian Apartments', path: '/guides/indoor-succulent-care' },
  ]);
  assert.deepEqual(links.products, [
    { label: 'Second Rosette', path: '/plant/2-second-rosette/' },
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
    id: '10',
    title: 'Subject Rosette',
    seo: { slug: 'subject-rosette' },
    careGuide: { siteCategory: 'Succulent', subcategory: 'Rosette succulent' },
  };
  const candidates = [
    subject,
    {
      ...published,
      id: '4',
      title: 'Category Fallback',
      seo: { slug: 'category-fallback' },
      careGuide: { siteCategory: 'Succulent', subcategory: 'Trailing succulent' },
    },
    {
      ...published,
      id: '3',
      title: 'Matching Variety',
      seo: { slug: 'matching-variety' },
      careGuide: { siteCategory: 'Succulent', subcategory: 'Rosette succulent' },
    },
    {
      ...published,
      id: '2',
      title: 'Unavailable Match',
      available: false,
      seo: { slug: 'unavailable-match' },
      careGuide: { siteCategory: 'Succulent', subcategory: 'Rosette succulent' },
    },
    {
      ...published,
      id: '1',
      title: 'Unverified Match',
      identityVerified: false,
      seo: { slug: 'unverified-match' },
      careGuide: { siteCategory: 'Succulent', subcategory: 'Rosette succulent' },
    },
    {
      ...published,
      id: '5',
      title: 'Different Category',
      category: 'Cactus',
      seo: { slug: 'different-category' },
      careGuide: { siteCategory: 'Cactus', subcategory: 'Columnar cactus' },
    },
  ];

  assert.deepEqual(getRelatedProductLinks(subject, candidates, 2), [
    { label: 'Matching Variety', path: '/plant/3-matching-variety/' },
    { label: 'Category Fallback', path: '/plant/4-category-fallback/' },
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
