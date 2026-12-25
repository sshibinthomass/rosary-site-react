import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  assertValidIndexNowKey,
  buildIndexNowPayload,
  extractSitemapUrls,
  submitIndexNow,
} from '../scripts/seo/indexnow.mjs';

test('extractSitemapUrls extracts and deduplicates <loc> URLs cleanly', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://rosaryplanthouse.com/</loc></url>
  <url><loc> https://rosaryplanthouse.com/shop </loc></url>
  <url><loc>https://rosaryplanthouse.com/shop</loc></url>
  <url><loc>https://rosaryplanthouse.com/category/Succulent?a=1&amp;b=2</loc></url>
</urlset>`;

  assert.deepEqual(extractSitemapUrls(xml), [
    'https://rosaryplanthouse.com/',
    'https://rosaryplanthouse.com/shop',
    'https://rosaryplanthouse.com/category/Succulent?a=1&b=2',
  ]);
});

test('buildIndexNowPayload produces the expected IndexNow JSON payload', () => {
  const key = 'abc123indexnowkey';
  const urlList = [
    'https://rosaryplanthouse.com/',
    'https://rosaryplanthouse.com/guides/best-online-plant-store-south-india',
  ];

  assert.deepEqual(
    buildIndexNowPayload({
      host: 'rosaryplanthouse.com',
      key,
      keyLocation: `https://rosaryplanthouse.com/${key}.txt`,
      urlList,
    }),
    {
      host: 'rosaryplanthouse.com',
      key,
      keyLocation: 'https://rosaryplanthouse.com/abc123indexnowkey.txt',
      urlList,
    }
  );
});

test('submitIndexNow dryRun performs zero network requests and live mode POSTs JSON to IndexNow', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'rph-indexnow-'));
  const sitemapPath = path.join(tmpDir, 'sitemap.xml');
  await fs.writeFile(
    sitemapPath,
    `<urlset>
      <url><loc>https://rosaryplanthouse.com/</loc></url>
      <url><loc>https://rosaryplanthouse.com/shop</loc></url>
      <url><loc>https://rosaryplanthouse.com/shop</loc></url>
    </urlset>`,
    'utf8'
  );

  try {
    let called = 0;
    const dryFetch = async () => {
      called += 1;
      throw new Error('fetch should not be called in dryRun mode');
    };

    const dryResult = await submitIndexNow({
      sitemapPath,
      host: 'rosaryplanthouse.com',
      baseUrl: 'https://rosaryplanthouse.com',
      dryRun: true,
      fetchImpl: dryFetch,
    });
    assert.equal(called, 0);
    assert.equal(dryResult.dryRun, true);
    assert.equal(dryResult.urlCount, 2);

    const calls = [];
    const mockFetch = async (url, options) => {
      calls.push({ url, options });
      return { ok: true, status: 200, text: async () => '' };
    };

    const liveResult = await submitIndexNow({
      sitemapPath,
      key: 'test-key-99',
      host: 'rosaryplanthouse.com',
      baseUrl: 'https://rosaryplanthouse.com',
      dryRun: false,
      fetchImpl: mockFetch,
    });

    assert.equal(liveResult.dryRun, false);
    assert.equal(liveResult.urlCount, 2);
    assert.equal(liveResult.status, 200);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://api.indexnow.org/indexnow');
    assert.equal(calls[0].options.method, 'POST');
    assert.match(calls[0].options.headers['Content-Type'], /^application\/json/i);

    const sentPayload = JSON.parse(calls[0].options.body);
    assert.deepEqual(sentPayload, {
      host: 'rosaryplanthouse.com',
      key: 'test-key-99',
      keyLocation: 'https://rosaryplanthouse.com/test-key-99.txt',
      urlList: [
        'https://rosaryplanthouse.com/',
        'https://rosaryplanthouse.com/shop',
      ],
    });
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('IndexNow key validation rejects malformed keys before file write or HTTP call', async () => {
  const invalidKeys = ['../evil', 'short', 'has space key', 'bad/key', 'bad.key', 'a'.repeat(129)];

  for (const key of invalidKeys) {
    assert.throws(() => assertValidIndexNowKey(key), /Invalid INDEXNOW_KEY/);
    assert.throws(
      () => buildIndexNowPayload({ host: 'rosaryplanthouse.com', key, urlList: ['https://rosaryplanthouse.com/'] }),
      /Invalid INDEXNOW_KEY/
    );
  }

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'rph-indexnow-invalid-'));
  const sitemapPath = path.join(tmpDir, 'sitemap.xml');
  await fs.writeFile(sitemapPath, '<urlset><url><loc>https://rosaryplanthouse.com/</loc></url></urlset>', 'utf8');

  try {
    let called = 0;
    await assert.rejects(
      submitIndexNow({
        sitemapPath,
        key: '../evil',
        host: 'rosaryplanthouse.com',
        baseUrl: 'https://rosaryplanthouse.com',
        dryRun: false,
        fetchImpl: async () => {
          called += 1;
          return { ok: true, status: 200, text: async () => '' };
        },
      }),
      /Invalid INDEXNOW_KEY/
    );
    assert.equal(called, 0);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
