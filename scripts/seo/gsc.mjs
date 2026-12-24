import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const rootDir = path.resolve(path.dirname(__filename), '..', '..');

dotenv.config({ path: path.join(rootDir, '.env.local'), quiet: true });
dotenv.config({ path: path.join(rootDir, '.env'), quiet: true });

const GSC_SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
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

function getOAuthClientConfig() {
  const clientId = process.env.GSC_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GSC_OAUTH_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error(
      'Missing OAuth client credentials. Set GSC_OAUTH_CLIENT_ID and GSC_OAUTH_CLIENT_SECRET in .env.local.'
    );
  }
  return { clientId, clientSecret };
}

async function getOAuthAccessToken() {
  const { clientId, clientSecret } = getOAuthClientConfig();
  const refreshToken = process.env.GSC_OAUTH_REFRESH_TOKEN;
  if (!refreshToken) {
    throw new Error('Missing GSC_OAUTH_REFRESH_TOKEN. Run `npm run gsc -- auth` first.');
  }
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`OAuth refresh error (${res.status}): ${JSON.stringify(data)}`);
  }
  return data.access_token;
}

async function resolveAccessToken() {
  if (process.env.GSC_OAUTH_REFRESH_TOKEN) {
    return getOAuthAccessToken();
  }
  const serviceAccount = await loadServiceAccount();
  return getAccessToken(serviceAccount);
}

async function upsertEnvVar(filePath, key, value) {
  let content = '';
  try {
    content = await fs.readFile(filePath, 'utf8');
  } catch {
    content = '';
  }
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^${key}=.*$`, 'm');
  const next = pattern.test(content)
    ? content.replace(pattern, line)
    : `${content.replace(/\s*$/, '')}\n${line}\n`;
  await fs.writeFile(filePath, next, 'utf8');
}

async function runAuth() {
  const { clientId, clientSecret } = getOAuthClientConfig();
  const server = http.createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const redirectUri = `http://127.0.0.1:${port}/oauth2callback`;

  const authUrl = new URL(AUTH_URL);
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', GSC_SCOPE);
  authUrl.searchParams.set('access_type', 'offline');
  authUrl.searchParams.set('prompt', 'consent');

  console.log(`AUTH_URL=${authUrl.toString()}`);

  const code = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      server.close();
      reject(new Error('OAuth login timed out after 180s.'));
    }, 180000);

    server.on('request', (req, res) => {
      const url = new URL(req.url || '/', `http://127.0.0.1:${port}`);
      if (url.pathname !== '/oauth2callback') {
        res.writeHead(404).end();
        return;
      }
      const err = url.searchParams.get('error');
      const authCode = url.searchParams.get('code');
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(
        err
          ? `<h3>Authorization failed: ${err}</h3><p>You can close this tab.</p>`
          : '<h3>Search Console authorized!</h3><p>You can close this tab.</p>'
      );
      clearTimeout(timer);
      server.close();
      if (err || !authCode) {
        reject(new Error(`OAuth error: ${err || 'missing code'}`));
      } else {
        resolve(authCode);
      }
    });
  });

  const tokenRes = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.refresh_token) {
    throw new Error(`Token exchange failed (${tokenRes.status}): ${JSON.stringify(tokenData)}`);
  }

  await upsertEnvVar(path.join(rootDir, '.env.local'), 'GSC_OAUTH_REFRESH_TOKEN', tokenData.refresh_token);
  console.log('Saved GSC_OAUTH_REFRESH_TOKEN to .env.local');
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
  npm run gsc -- auth
  npm run gsc -- sites [--json]
  npm run gsc -- query [--days 28] [--dimensions page,query] [--limit 25] [--type web] [--page /guides] [--query succulent] [--json]
  npm run gsc -- sitemaps [--json]
  npm run gsc -- inspect <https://rosaryplanthouse.com/...> [--json]

Environment (.env.local):
  # Option A: OAuth2 (recommended)
  GSC_OAUTH_CLIENT_ID=...
  GSC_OAUTH_CLIENT_SECRET=...
  GSC_OAUTH_REFRESH_TOKEN=...   (populated by \`npm run gsc -- auth\`)
  # Option B: Service Account
  GSC_SERVICE_ACCOUNT_PATH=./gsc-service-account.json
  GSC_SITE_URL=sc-domain:rosaryplanthouse.com   (optional; auto-detects first site if omitted)
`);
}

async function main() {
  const { command, target, flags } = parseArgs(process.argv.slice(2));
  if (command === 'help' || command === '--help' || command === '-h') {
    printHelp();
    return;
  }

  if (command === 'auth') {
    await runAuth();
    return;
  }

  const token = await resolveAccessToken();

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
