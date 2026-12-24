import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const rootDir = path.resolve(path.dirname(__filename), '..', '..');

dotenv.config({ path: path.join(rootDir, '.env.local'), quiet: true });
dotenv.config({ path: path.join(rootDir, '.env'), quiet: true });

const GSC_SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const WEBMASTERS_BASE = 'https://www.googleapis.com/webmasters/v3';
const INSPECT_URL = 'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect';

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function loadServiceAccount() {
  const inlineJson =
    process.env.GSC_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (inlineJson) {
    return JSON.parse(inlineJson);
  }

  const keyPath =
    process.env.GSC_SERVICE_ACCOUNT_PATH || process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  if (keyPath) {
    const resolved = path.isAbsolute(keyPath) ? keyPath : path.resolve(rootDir, keyPath);
    const raw = await fs.readFile(resolved, 'utf8');
    return JSON.parse(raw);
  }

  throw new Error(
    'Missing credentials. Set GSC_SERVICE_ACCOUNT_PATH (or GSC_SERVICE_ACCOUNT_JSON) in .env.local.'
  );
}

async function getAccessToken(serviceAccount) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: serviceAccount.client_email,
      scope: GSC_SCOPE,
      aud: TOKEN_URL,
      iat: now,
      exp: now + 3600,
    })
  );

  const signingInput = `${header}.${payload}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signingInput);
  const signature = base64UrlEncode(signer.sign(serviceAccount.private_key));

  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion: `${signingInput}.${signature}`,
  });

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(`OAuth token error (${res.status}): ${JSON.stringify(data)}`);
  }
  return data.access_token;
}

async function gscFetch(url, token, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) {
    throw new Error(`GSC API error (${res.status}): ${data?.error?.message || text}`);
  }
  return data;
}

function parseArgs(argv) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i += 1;
      }
    } else {
      positional.push(arg);
    }
  }
  return { command: positional[0] || 'help', target: positional[1], flags };
}

function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

function resolveDateRange(flags) {
  if (flags.start && flags.end) {
    return { startDate: flags.start, endDate: flags.end };
  }
  const days = Number(flags.days || 28);
  const end = new Date();
  end.setUTCDate(end.getUTCDate() - 1);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (Number.isFinite(days) && days > 0 ? days - 1 : 27));
  return { startDate: formatDate(start), endDate: formatDate(end) };
}

async function resolveSiteUrl(flags, token) {
  if (flags.site) return flags.site;
  if (process.env.GSC_SITE_URL) return process.env.GSC_SITE_URL;

  const { siteEntry = [] } = await gscFetch(`${WEBMASTERS_BASE}/sites`, token);
  if (siteEntry.length === 0) {
    throw new Error(
      'No Search Console properties found for this service account. Add its email in Search Console > Settings > Users and permissions.'
    );
  }
  return siteEntry[0].siteUrl;
}

async function runSites(token, flags) {
  const data = await gscFetch(`${WEBMASTERS_BASE}/sites`, token);
  if (flags.json) {
    console.log(JSON.stringify(data, null, 2));
    return;
  }
  const entries = data.siteEntry || [];
  if (entries.length === 0) {
    console.log('No verified properties accessible to this service account.');
    return;
  }
  console.table(entries.map((e) => ({ siteUrl: e.siteUrl, permissionLevel: e.permissionLevel })));
}

async function runQuery(token, flags) {
  const siteUrl = await resolveSiteUrl(flags, token);
  const { startDate, endDate } = resolveDateRange(flags);
  const dimensions = String(flags.dimensions || 'page')
    .split(',')
    .map((d) => d.trim())
    .filter(Boolean);

  const dimensionFilterGroups = [];
  const filters = [];
  if (flags.page) {
    filters.push({ dimension: 'page', operator: 'contains', expression: String(flags.page) });
  }
  if (flags.query) {
    filters.push({ dimension: 'query', operator: 'contains', expression: String(flags.query) });
  }
  if (filters.length > 0) {
    dimensionFilterGroups.push({ groupType: 'and', filters });
  }

  const body = {
    startDate,
    endDate,
    dimensions,
    type: String(flags.type || 'web'),
    rowLimit: Number(flags.limit || 25),
    ...(dimensionFilterGroups.length > 0 ? { dimensionFilterGroups } : {}),
  };

  const encodedSite = encodeURIComponent(siteUrl);
  const data = await gscFetch(
    `${WEBMASTERS_BASE}/sites/${encodedSite}/searchAnalytics/query`,
    token,
    { method: 'POST', body: JSON.stringify(body) }
  );

  if (flags.json) {
    console.log(JSON.stringify({ siteUrl, startDate, endDate, ...data }, null, 2));
    return;
  }

  const rows = data.rows || [];
  console.log(`Site: ${siteUrl} | Range: ${startDate} to ${endDate} | Rows: ${rows.length}`);
  if (rows.length === 0) return;

  console.table(
    rows.map((row) => {
      const entry = {};
      dimensions.forEach((dim, idx) => {
        entry[dim] = row.keys?.[idx] ?? '';
      });
      entry.clicks = row.clicks;
      entry.impressions = row.impressions;
      entry.ctr = `${(row.ctr * 100).toFixed(2)}%`;
      entry.position = Number(row.position.toFixed(1));
      return entry;
    })
  );
}

async function runSitemaps(token, flags) {
  const siteUrl = await resolveSiteUrl(flags, token);
  const data = await gscFetch(
    `${WEBMASTERS_BASE}/sites/${encodeURIComponent(siteUrl)}/sitemaps`,
    token
  );
  if (flags.json) {
    console.log(JSON.stringify(data, null, 2));
    return;
  }
  const sitemaps = data.sitemap || [];
  if (sitemaps.length === 0) {
    console.log(`No sitemaps found for ${siteUrl}.`);
    return;
  }
  console.table(
    sitemaps.map((s) => ({
      path: s.path,
      lastSubmitted: s.lastSubmitted,
      lastDownloaded: s.lastDownloaded,
      warnings: s.warnings ?? 0,
      errors: s.errors ?? 0,
    }))
  );
}

async function runInspect(token, target, flags) {
  if (!target) {
    throw new Error('Usage: npm run gsc -- inspect <full-url>');
  }
  const siteUrl = await resolveSiteUrl(flags, token);
  const data = await gscFetch(INSPECT_URL, token, {
    method: 'POST',
    body: JSON.stringify({
      inspectionUrl: target,
      siteUrl,
      languageCode: String(flags.lang || 'en-US'),
    }),
  });

  if (flags.json) {
    console.log(JSON.stringify(data, null, 2));
    return;
  }

  const idx = data.inspectionResult?.indexStatusResult || {};
  console.log(
    JSON.stringify(
      {
        inspectionUrl: target,
        siteUrl,
        verdict: idx.verdict,
        coverageState: idx.coverageState,
        indexingState: idx.indexingState,
        lastCrawlTime: idx.lastCrawlTime,
        pageFetchState: idx.pageFetchState,
        googleCanonical: idx.googleCanonical,
        userCanonical: idx.userCanonical,
        robotsTxtState: idx.robotsTxtState,
      },
      null,
      2
    )
  );
}

function printHelp() {
  console.log(`Google Search Console CLI

Usage:
  npm run gsc -- sites [--json]
  npm run gsc -- query [--days 28] [--dimensions page,query] [--limit 25] [--type web] [--page /guides] [--query succulent] [--json]
  npm run gsc -- sitemaps [--json]
  npm run gsc -- inspect <https://rosaryplanthouse.com/...> [--json]

Environment (.env.local):
  GSC_SERVICE_ACCOUNT_PATH=C:/path/to/gsc-service-account.json
  GSC_SITE_URL=sc-domain:rosaryplanthouse.com   (optional; auto-detects first site if omitted)
`);
}

async function main() {
  const { command, target, flags } = parseArgs(process.argv.slice(2));
  if (command === 'help' || command === '--help' || command === '-h') {
    printHelp();
    return;
  }

  const serviceAccount = await loadServiceAccount();
  const token = await getAccessToken(serviceAccount);

  switch (command) {
    case 'sites':
      await runSites(token, flags);
      break;
    case 'query':
      await runQuery(token, flags);
      break;
    case 'sitemaps':
      await runSitemaps(token, flags);
      break;
    case 'inspect':
      await runInspect(token, target, flags);
      break;
    default:
      printHelp();
      process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
