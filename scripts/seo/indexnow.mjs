import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as dotenv from 'dotenv';

const DEFAULT_HOST = 'rosaryplanthouse.com';
const DEFAULT_BASE_URL = `https://${DEFAULT_HOST}`;
const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
const INDEXNOW_KEY_PATTERN = /^[a-zA-Z0-9-]{8,128}$/;

export function assertValidIndexNowKey(key) {
  const normalized = String(key ?? '');
  if (!INDEXNOW_KEY_PATTERN.test(normalized)) {
    throw new Error('Invalid INDEXNOW_KEY: must be 8-128 characters containing only letters, digits, and hyphens.');
  }
  return normalized;
}

function unescapeXml(value) {
  return String(value ?? '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export function extractSitemapUrls(xml = '') {
  const seen = new Set();
  const urls = [];
  const matches = String(xml).matchAll(/<loc>([\s\S]*?)<\/loc>/gi);

  for (const match of matches) {
    const url = unescapeXml(match[1]).trim();
    if (!url || seen.has(url)) continue;
    seen.add(url);
    urls.push(url);
  }

  return urls;
}

export function buildIndexNowPayload({
  host = DEFAULT_HOST,
  key,
  keyLocation,
  urlList = [],
}) {
  const validKey = assertValidIndexNowKey(key);
  return {
    host,
    key: validKey,
    keyLocation: keyLocation || `https://${host}/${validKey}.txt`,
    urlList,
  };
}

export async function submitIndexNow({
  sitemapPath,
  key = '',
  host = DEFAULT_HOST,
  baseUrl = DEFAULT_BASE_URL,
  dryRun = false,
  fetchImpl = globalThis.fetch,
}) {
  const resolvedSitemap = sitemapPath || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'sitemap.xml');
  const xml = await fs.readFile(resolvedSitemap, 'utf8');
  const urlList = extractSitemapUrls(xml);
  const publicBase = baseUrl.replace(/\/$/, '');

  if (dryRun) {
    return {
      dryRun: true,
      endpoint: INDEXNOW_ENDPOINT,
      host,
      keyConfigured: Boolean(key),
      urlCount: urlList.length,
      urlList,
    };
  }

  if (!key) {
    throw new Error('INDEXNOW_KEY is required for live IndexNow submission. Pass --dry-run to preview without network calls.');
  }

  const keyLocation = `${publicBase}/${key}.txt`;
  const payload = buildIndexNowPayload({ host, key, keyLocation, urlList });
  const response = await fetchImpl(INDEXNOW_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`IndexNow submission failed (${response.status}): ${errorText || 'unknown error'}`);
  }

  return {
    dryRun: false,
    endpoint: INDEXNOW_ENDPOINT,
    status: response.status,
    host,
    keyLocation,
    urlCount: urlList.length,
  };
}

async function main() {
  const __filename = fileURLToPath(import.meta.url);
  const rootDir = path.resolve(path.dirname(__filename), '..', '..');
  dotenv.config({ path: path.join(rootDir, '.env.local'), quiet: true });

  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const writeKey = args.includes('--write-key');
  const sitemapArg = args.find((arg) => arg.startsWith('--sitemap='));
  const sitemapPath = sitemapArg
    ? path.resolve(sitemapArg.slice('--sitemap='.length))
    : path.join(rootDir, 'public', 'sitemap.xml');

  const key = (process.env.INDEXNOW_KEY || '').trim();
  const baseUrl = (process.env.SITE_URL || DEFAULT_BASE_URL).replace(/\/$/, '');
  const host = new URL(baseUrl).hostname;

  if (writeKey) {
    if (!key) {
      throw new Error('INDEXNOW_KEY is required for --write-key.');
    }
    const validKey = assertValidIndexNowKey(key);
    const keyFilePath = path.join(rootDir, 'public', `${validKey}.txt`);
    await fs.writeFile(keyFilePath, validKey, 'utf8');
    console.log(`Wrote IndexNow key verification file: ${path.relative(rootDir, keyFilePath)}`);
    if (!dryRun && !args.includes('--submit')) {
      return;
    }
  }

  const result = await submitIndexNow({
    sitemapPath,
    key,
    host,
    baseUrl,
    dryRun,
  });

  if (result.dryRun) {
    console.log(`IndexNow dry-run: ${result.urlCount} unique URLs from ${path.relative(rootDir, sitemapPath)} (host: ${result.host}, endpoint: ${result.endpoint}, key configured: ${result.keyConfigured ? 'yes' : 'no'}). No network requests made.`);
  } else {
    console.log(`IndexNow submitted ${result.urlCount} URLs for ${result.host} (status ${result.status}, keyLocation: ${result.keyLocation}).`);
  }
}

const isEntryPoint = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntryPoint) {
  main().catch((error) => {
    console.error(error.message || error);
    process.exit(1);
  });
}
