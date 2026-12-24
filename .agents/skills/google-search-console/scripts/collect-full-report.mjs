import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const rootDir = path.resolve(path.dirname(__filename), '..', '..', '..', '..');
const gscScript = path.join(rootDir, 'scripts', 'seo', 'gsc.mjs');

function runGsc(args) {
  const out = execFileSync(process.execPath, [gscScript, ...args, '--json'], {
    cwd: rootDir,
    encoding: 'utf8',
    maxBuffer: 20 * 1024 * 1024,
  });
  return JSON.parse(out);
}

const sitemaps = runGsc(['sitemaps']);
const dates = runGsc(['query', '--days', '500', '--dimensions', 'date', '--limit', '1000']);
const pages = runGsc(['query', '--days', '500', '--dimensions', 'page', '--limit', '1000']);
const queries = runGsc(['query', '--days', '500', '--dimensions', 'query', '--limit', '2000']);
const queryPages = runGsc(['query', '--days', '500', '--dimensions', 'query,page', '--limit', '3000']);
const appearances = runGsc(['query', '--days', '500', '--dimensions', 'searchAppearance', '--limit', '50']);
const countries = runGsc(['query', '--days', '500', '--dimensions', 'country', '--limit', '500']);
const devices = runGsc(['query', '--days', '500', '--dimensions', 'device', '--limit', '50']);
const imageDates = runGsc(['query', '--days', '500', '--dimensions', 'date', '--type', 'image', '--limit', '1000']);
const imageQueries = runGsc(['query', '--days', '500', '--dimensions', 'query', '--type', 'image', '--limit', '200']);
const imagePages = runGsc(['query', '--days', '500', '--dimensions', 'page', '--type', 'image', '--limit', '200']);
const videoDates = runGsc(['query', '--days', '500', '--dimensions', 'date', '--type', 'video', '--limit', '500']);
const discoverDates = runGsc(['query', '--days', '500', '--dimensions', 'date', '--type', 'discover', '--limit', '500']);

const sortedDates = (dates.rows || []).sort((a, b) => a.keys[0].localeCompare(b.keys[0]));
const totalClicks = sortedDates.reduce((sum, r) => sum + r.clicks, 0);
const totalImpressions = sortedDates.reduce((sum, r) => sum + r.impressions, 0);

const byMonth = {};
for (const row of sortedDates) {
  const month = row.keys[0].slice(0, 7);
  byMonth[month] = byMonth[month] || { clicks: 0, impressions: 0, activeDays: 0 };
  byMonth[month].clicks += row.clicks;
  byMonth[month].impressions += row.impressions;
  byMonth[month].activeDays += 1;
}

const sumRows = (rows = []) =>
  rows.reduce(
    (acc, r) => ({ clicks: acc.clicks + r.clicks, impressions: acc.impressions + r.impressions }),
    { clicks: 0, impressions: 0 }
  );

const summary = {
  generatedAt: new Date().toISOString().slice(0, 10),
  siteUrl: dates.siteUrl,
  window: {
    requestedStart: dates.startDate,
    requestedEnd: dates.endDate,
    firstActiveDate: sortedDates[0]?.keys[0] || null,
    lastActiveDate: sortedDates[sortedDates.length - 1]?.keys[0] || null,
    activeDays: sortedDates.length,
  },
  totals: {
    web: {
      clicks: totalClicks,
      impressions: totalImpressions,
      ctr: `${((totalClicks / (totalImpressions || 1)) * 100).toFixed(2)}%`,
    },
    image: sumRows(imageDates.rows),
    video: sumRows(videoDates.rows),
    discover: sumRows(discoverDates.rows),
  },
  sitemaps: sitemaps.sitemap || [],
  byMonth,
  searchAppearances: appearances.rows || [],
  devices: devices.rows || [],
  countriesCount: (countries.rows || []).length,
  topCountries: (countries.rows || []).filter((c) => c.clicks > 0 || c.impressions >= 20),
  pagesCount: (pages.rows || []).length,
  clickedPages: (pages.rows || []).filter((p) => p.clicks > 0),
  topZeroClickPages: (pages.rows || [])
    .filter((p) => p.clicks === 0)
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, 20),
  queriesCount: (queries.rows || []).length,
  clickedQueries: (queries.rows || []).filter((q) => q.clicks > 0),
  topZeroClickQueries: (queries.rows || [])
    .filter((q) => q.clicks === 0)
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, 25),
  clickedQueryPages: (queryPages.rows || []).filter((qp) => qp.clicks > 0),
  clickedImageQueries: (imageQueries.rows || []).filter((q) => q.clicks > 0),
  topImagePages: (imagePages.rows || []).slice(0, 15),
};

console.log(JSON.stringify(summary, null, 2));
