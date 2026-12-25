export const VISITOR_SESSION_RETENTION_MS = 30 * 24 * 60 * 60 * 1_000;
export const VISITOR_SESSION_IDLE_TIMEOUT_MS = 30 * 60 * 1_000;
export const MAX_VISITOR_SESSION_EVENTS = 50;
export const IST_OFFSET_MINUTES = 330;

const BOT_UA_PATTERN = /bot|crawl|spider|slurp|mediapartners|adsbot|bingpreview|facebookexternalhit|whatsapp|headlesschrome|lighthouse|pagespeed|gtmetrix|pingdom|uptimerobot|curl|wget|python-requests|axios|node-fetch/i;

const STATIC_ASSET_PATTERN = /\.(?:js|mjs|cjs|css|map|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|eot|xml|txt|json|webmanifest|tsv|pdf)$/i;

const INDIA_REGIONS = Object.freeze({
  AN: 'Andaman and Nicobar Islands',
  AP: 'Andhra Pradesh',
  AR: 'Arunachal Pradesh',
  AS: 'Assam',
  BR: 'Bihar',
  CH: 'Chandigarh',
  CG: 'Chhattisgarh',
  CT: 'Chhattisgarh',
  DD: 'Dadra and Nagar Haveli and Daman and Diu',
  DH: 'Dadra and Nagar Haveli and Daman and Diu',
  DL: 'Delhi',
  DN: 'Dadra and Nagar Haveli and Daman and Diu',
  GA: 'Goa',
  GJ: 'Gujarat',
  HP: 'Himachal Pradesh',
  HR: 'Haryana',
  JH: 'Jharkhand',
  JK: 'Jammu and Kashmir',
  KA: 'Karnataka',
  KL: 'Kerala',
  LA: 'Ladakh',
  LD: 'Lakshadweep',
  MH: 'Maharashtra',
  ML: 'Meghalaya',
  MN: 'Manipur',
  MP: 'Madhya Pradesh',
  MZ: 'Mizoram',
  NL: 'Nagaland',
  OD: 'Odisha',
  OR: 'Odisha',
  PB: 'Punjab',
  PY: 'Puducherry',
  RJ: 'Rajasthan',
  SK: 'Sikkim',
  TG: 'Telangana',
  TN: 'Tamil Nadu',
  TR: 'Tripura',
  TS: 'Telangana',
  UK: 'Uttarakhand',
  UP: 'Uttar Pradesh',
  UT: 'Uttarakhand',
  WB: 'West Bengal',
});

const KNOWN_ROUTE_LABELS = Object.freeze({
  '/': 'Home',
  '/shop': 'Shop',
  '/cart': 'Cart',
  '/wishlist': 'Wishlist',
  '/account': 'Account',
  '/orders': 'My Orders',
  '/faq': 'FAQ',
  '/policies': 'Policies',
  '/contact': 'Contact',
  '/about': 'About Us',
  '/reviews': 'Customer Reviews',
  '/insta-reviews': 'Instagram Reviews',
  '/guides': 'Care Guides',
});

const TIMEZONE_COUNTRY_HINTS = Object.freeze({
  'Asia/Kolkata': { countryCode: 'IN', country: 'India' },
  'Asia/Calcutta': { countryCode: 'IN', country: 'India' },
  'Asia/Dubai': { countryCode: 'AE', country: 'United Arab Emirates' },
  'Asia/Singapore': { countryCode: 'SG', country: 'Singapore' },
  'Europe/London': { countryCode: 'GB', country: 'United Kingdom' },
  'Europe/Berlin': { countryCode: 'DE', country: 'Germany' },
  'America/New_York': { countryCode: 'US', country: 'United States' },
  'America/Chicago': { countryCode: 'US', country: 'United States' },
  'America/Denver': { countryCode: 'US', country: 'United States' },
  'America/Los_Angeles': { countryCode: 'US', country: 'United States' },
  'Australia/Sydney': { countryCode: 'AU', country: 'Australia' },
});

let regionDisplayNames;
function countryNameFromCode(code) {
  const normalized = String(code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(normalized)) return '';
  try {
    regionDisplayNames ||= new Intl.DisplayNames(['en'], { type: 'region' });
    return regionDisplayNames.of(normalized) || normalized;
  } catch {
    return normalized === 'IN' ? 'India' : normalized;
  }
}

function titleCaseSlug(slug) {
  return String(slug || '')
    .split(/[-_]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function cleanPageTitle(rawTitle) {
  const trimmed = String(rawTitle || '').trim();
  if (!trimmed) return '';
  return trimmed
    .replace(/\s*[|\-–—]\s*Rosary Plant House.*$/i, '')
    .trim()
    .slice(0, 140);
}

function decodeHeaderText(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    return decodeURIComponent(raw).replace(/\s+/g, ' ').trim();
  } catch {
    return raw.replace(/\s+/g, ' ').trim();
  }
}

function readHeader(headers, name) {
  if (!headers) return '';
  if (typeof headers.get === 'function') return headers.get(name) || '';
  const lower = name.toLowerCase();
  const key = Object.keys(headers).find((candidate) => candidate.toLowerCase() === lower);
  const val = key ? headers[key] : '';
  return Array.isArray(val) ? String(val[0] || '') : String(val || '');
}

export function isBotUserAgent(userAgent = '') {
  const ua = String(userAgent || '').trim();
  if (!ua) return false;
  return BOT_UA_PATTERN.test(ua);
}

export function isTrackableVisitorPath(rawPath = '') {
  const value = String(rawPath || '').trim();
  if (!value) return false;
  const pathname = value.split('?')[0].split('#')[0] || '/';
  if (!pathname.startsWith('/')) return false;
  if (/^\/(?:admin|api)(?:\/|\.html|$)/i.test(pathname)) return false;
  if (/^\/(?:assets|sale_plants)\//i.test(pathname)) return false;
  if (STATIC_ASSET_PATTERN.test(pathname)) return false;
  return true;
}

export function normalizeTrackedPage(rawPath = '/', rawTitle = '') {
  let pathname = String(rawPath || '/').split('?')[0].split('#')[0].trim() || '/';
  if (!pathname.startsWith('/')) pathname = `/${pathname}`;
  if (pathname === '/index.html') pathname = '/';
  else if (pathname.endsWith('.html')) pathname = pathname.slice(0, -5) || '/';
  if (pathname.length > 1 && pathname.endsWith('/')) pathname = pathname.slice(0, -1);
  pathname = pathname.slice(0, 200);

  if (/^\/order\/[^/]+$/i.test(pathname)) {
    return { path: '/order/[id]', label: 'Order Confirmation' };
  }

  const cleanedTitle = cleanPageTitle(rawTitle);
  if (KNOWN_ROUTE_LABELS[pathname]) {
    return {
      path: pathname,
      label: cleanedTitle || KNOWN_ROUTE_LABELS[pathname],
    };
  }

  const plantMatch = /^\/plant\/([^/]+)$/i.exec(pathname);
  if (plantMatch) {
    const segment = decodeHeaderText(plantMatch[1]);
    const idAndSlug = /^(\d+)-(.+)$/.exec(segment);
    const fallbackLabel = idAndSlug
      ? `Plant: ${titleCaseSlug(idAndSlug[2])} (#${idAndSlug[1]})`
      : `Plant: ${titleCaseSlug(segment)}`;
    return {
      path: pathname,
      label: cleanedTitle || fallbackLabel.slice(0, 140),
    };
  }

  const categoryMatch = /^\/category\/([^/]+)$/i.exec(pathname);
  if (categoryMatch) {
    const categoryName = titleCaseSlug(decodeHeaderText(categoryMatch[1]));
    return {
      path: pathname,
      label: cleanedTitle || `Category: ${categoryName}`.slice(0, 140),
    };
  }

  const guideMatch = /^\/guides\/([^/]+)$/i.exec(pathname);
  if (guideMatch) {
    const guideName = titleCaseSlug(decodeHeaderText(guideMatch[1]));
    return {
      path: pathname,
      label: cleanedTitle || `Guide: ${guideName}`.slice(0, 140),
    };
  }

  return {
    path: pathname,
    label: cleanedTitle || titleCaseSlug(pathname.replace(/^\//, '')) || 'Page',
  };
}

export function resolveVisitorLocation({ headers = {}, timezone = '' } = {}) {
  const countryCode = decodeHeaderText(readHeader(headers, 'x-vercel-ip-country')).toUpperCase().slice(0, 2);
  const rawRegion = decodeHeaderText(readHeader(headers, 'x-vercel-ip-country-region')).slice(0, 64);
  const city = decodeHeaderText(readHeader(headers, 'x-vercel-ip-city')).slice(0, 80);
  const resolvedTimezone = (
    decodeHeaderText(readHeader(headers, 'x-vercel-ip-timezone'))
    || String(timezone || '').trim()
  ).slice(0, 64);

  if (countryCode) {
    const country = countryNameFromCode(countryCode) || countryCode;
    const regionUpper = rawRegion.toUpperCase();
    const region = (countryCode === 'IN' && INDIA_REGIONS[regionUpper])
      ? INDIA_REGIONS[regionUpper]
      : rawRegion;
    const parts = [city, region, country].filter(Boolean);
    return {
      countryCode,
      country,
      regionCode: regionUpper.slice(0, 16),
      region: region || '',
      city: city || '',
      timezone: resolvedTimezone,
      source: 'ip-geo',
      label: parts.join(', ') || country,
    };
  }

  const hint = TIMEZONE_COUNTRY_HINTS[resolvedTimezone];
  if (hint) {
    return {
      countryCode: hint.countryCode,
      country: hint.country,
      regionCode: '',
      region: '',
      city: '',
      timezone: resolvedTimezone,
      source: 'timezone',
      label: `${hint.country} (${resolvedTimezone})`,
    };
  }

  if (resolvedTimezone) {
    return {
      countryCode: '',
      country: 'Unknown',
      regionCode: '',
      region: '',
      city: '',
      timezone: resolvedTimezone,
      source: 'timezone',
      label: resolvedTimezone,
    };
  }

  return {
    countryCode: '',
    country: 'Unknown',
    regionCode: '',
    region: '',
    city: '',
    timezone: '',
    source: 'unknown',
    label: 'Unknown location',
  };
}

function matchesHostDomain(host, domain) {
  return host === domain || host.endsWith(`.${domain}`);
}

export function classifyTrafficSource({ referrer = '', utmSource = '', currentOrigin = '' } = {}) {
  const utm = String(utmSource || '').trim().toLowerCase();
  if (utm) {
    if (utm.includes('insta') || utm === 'ig') return 'Instagram';
    if (utm.includes('whatsapp') || utm === 'wa') return 'WhatsApp';
    if (utm.includes('chatgpt') || utm.includes('openai')) return 'ChatGPT';
    if (utm.includes('perplexity')) return 'Perplexity';
    if (utm.includes('claude') || utm.includes('anthropic')) return 'Claude';
    if (utm.includes('gemini') || utm.includes('bard')) return 'Google Gemini';
    if (utm.includes('copilot')) return 'Microsoft Copilot';
    if (utm.includes('brave')) return 'Brave Search';
    if (utm.includes('duckduckgo')) return 'DuckDuckGo';
    if (utm.includes('google')) return 'Google Search';
    if (utm.includes('facebook') || utm === 'fb') return 'Facebook';
    if (utm.includes('youtube') || utm === 'yt') return 'YouTube';
    return titleCaseSlug(utm).slice(0, 50) || 'Campaign';
  }

  const ref = String(referrer || '').trim();
  if (!ref) return 'Direct';

  let url;
  try {
    url = new URL(ref);
  } catch {
    return 'Direct';
  }

  if (currentOrigin) {
    try {
      if (url.origin === new URL(currentOrigin).origin) return 'Direct';
    } catch {
      // ignore invalid origin
    }
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  if (!host || host === 'rosaryplanthouse.com' || host === 'localhost' || host === '127.0.0.1') {
    return 'Direct';
  }
  if (host.includes('instagram.com')) return 'Instagram';
  if (host.includes('whatsapp.com') || host === 'wa.me') return 'WhatsApp';
  if (matchesHostDomain(host, 'chatgpt.com') || matchesHostDomain(host, 'openai.com')) return 'ChatGPT';
  if (matchesHostDomain(host, 'perplexity.ai')) return 'Perplexity';
  if (matchesHostDomain(host, 'claude.ai') || matchesHostDomain(host, 'anthropic.com')) return 'Claude';
  if (matchesHostDomain(host, 'gemini.google.com') || matchesHostDomain(host, 'bard.google.com')) {
    return 'Google Gemini';
  }
  if (matchesHostDomain(host, 'copilot.microsoft.com') || matchesHostDomain(host, 'edgeservices.bing.com')) {
    return 'Microsoft Copilot';
  }
  if (matchesHostDomain(host, 'search.brave.com')) return 'Brave Search';
  if (matchesHostDomain(host, 'duckduckgo.com')) return 'DuckDuckGo';
  if (host.includes('google.')) return 'Google Search';
  if (host.includes('bing.com')) return 'Bing Search';
  if (host.includes('facebook.com') || host === 'fb.com' || host === 'm.facebook.com' || host === 'l.facebook.com') {
    return 'Facebook';
  }
  if (host.includes('youtube.com') || host === 'youtu.be') return 'YouTube';
  return host.slice(0, 64);
}

export function classifyVisitorDevice(userAgent = '', screenWidth = 0) {
  const ua = String(userAgent || '');
  const width = Number(screenWidth) || 0;

  let os = 'Other';
  if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/windows/i.test(ua)) os = 'Windows';
  else if (/mac os x|macintosh/i.test(ua)) os = 'macOS';
  else if (/linux/i.test(ua)) os = 'Linux';

  let browser = 'Browser';
  if (/instagram/i.test(ua)) browser = 'Instagram App';
  else if (/whatsapp/i.test(ua)) browser = 'WhatsApp';
  else if (/edg\//i.test(ua)) browser = 'Edge';
  else if (/opr\/|opera/i.test(ua)) browser = 'Opera';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/crios|chrome\//i.test(ua) && !/edg\//i.test(ua)) browser = 'Chrome';
  else if (/safari\//i.test(ua) && !/chrome\//i.test(ua)) browser = 'Safari';

  let deviceType = 'Desktop';
  if (/ipad|tablet/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) {
    deviceType = 'Tablet';
  } else if (/mobi|iphone|ipod|android/i.test(ua) || (width > 0 && width < 768)) {
    deviceType = 'Mobile';
  }

  return { deviceType, browser, os };
}

export function createVisitorCode(random = Math.random) {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let suffix = '';
  for (let index = 0; index < 6; index += 1) {
    suffix += alphabet[Math.floor(random() * alphabet.length) % alphabet.length];
  }
  return `VIS-${suffix}`;
}

export function toDateKey(isoOrDate, offsetMinutes = IST_OFFSET_MINUTES) {
  const ms = typeof isoOrDate === 'number'
    ? isoOrDate
    : Date.parse(isoOrDate instanceof Date ? isoOrDate.toISOString() : String(isoOrDate));
  const shifted = new Date((Number.isFinite(ms) ? ms : Date.now()) + offsetMinutes * 60_000);
  return shifted.toISOString().slice(0, 10);
}

export function toLocalHour(isoOrDate, offsetMinutes = IST_OFFSET_MINUTES) {
  const ms = typeof isoOrDate === 'number'
    ? isoOrDate
    : Date.parse(isoOrDate instanceof Date ? isoOrDate.toISOString() : String(isoOrDate));
  const shifted = new Date((Number.isFinite(ms) ? ms : Date.now()) + offsetMinutes * 60_000);
  return shifted.getUTCHours();
}

function safeMapKey(rawValue, fallback = 'unknown') {
  const cleaned = String(rawValue || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 96);
  return cleaned || fallback;
}

export function appendVisitorEventsToSession(existing, input) {
  const incoming = Array.isArray(input.events) ? input.events : [];
  const existingEvents = Array.isArray(existing?.events) ? existing.events : [];
  const seenIds = new Set(existingEvents.map((item) => item.eventId));

  const addedEvents = [];
  for (const rawEvent of incoming) {
    if (!rawEvent?.eventId || seenIds.has(rawEvent.eventId)) continue;
    if (!isTrackableVisitorPath(rawEvent.path)) continue;
    const normalizedPage = normalizeTrackedPage(rawEvent.path, rawEvent.label || rawEvent.title || '');
    seenIds.add(rawEvent.eventId);
    addedEvents.push({
      eventId: String(rawEvent.eventId).slice(0, 128),
      path: normalizedPage.path,
      label: normalizedPage.label,
      occurredAt: String(rawEvent.occurredAt),
    });
  }

  const isNewSession = !existing;
  const startedAt = existing?.startedAt || input.startedAt || addedEvents[0]?.occurredAt || new Date().toISOString();
  const expiresAt = existing?.expiresAt
    || new Date(Date.parse(startedAt) + VISITOR_SESSION_RETENTION_MS).toISOString();

  const combinedEvents = [...existingEvents, ...addedEvents]
    .sort((left, right) => Date.parse(left.occurredAt) - Date.parse(right.occurredAt));
  const cappedEvents = combinedEvents.slice(0, MAX_VISITOR_SESSION_EVENTS);

  const firstEvent = cappedEvents[0];
  const latestEvent = addedEvents.length > 0
    ? addedEvents[addedEvents.length - 1]
    : (cappedEvents[cappedEvents.length - 1] || null);
  const updatedAt = latestEvent?.occurredAt || existing?.updatedAt || startedAt;
  const durationSeconds = Math.max(
    0,
    Math.round((Date.parse(updatedAt) - Date.parse(startedAt)) / 1_000) || 0,
  );

  const preferIncomingLocation = input.location?.source === 'ip-geo' || !existing?.location;
  const location = preferIncomingLocation ? input.location : existing.location;

  const session = {
    sessionId: String(existing?.sessionId || input.sessionId).slice(0, 128),
    visitorCode: String(existing?.visitorCode || input.visitorCode || 'VIS-GUEST').slice(0, 16),
    writerUid: String(existing?.writerUid || input.writerUid || '').slice(0, 128),
    startedAt,
    updatedAt,
    expiresAt,
    pageCount: (Number(existing?.pageCount) || 0) + addedEvents.length,
    durationSeconds,
    entryPath: existing?.entryPath || firstEvent?.path || '/',
    entryLabel: existing?.entryLabel || firstEvent?.label || 'Home',
    lastPath: latestEvent?.path || existing?.lastPath || '/',
    lastLabel: latestEvent?.label || existing?.lastLabel || 'Home',
    source: existing?.source && existing.source !== 'Direct'
      ? existing.source
      : (input.source || existing?.source || 'Direct'),
    referrer: String(existing?.referrer || input.referrer || '').slice(0, 300),
    device: existing?.device || input.device || { deviceType: 'Desktop', browser: 'Browser', os: 'Other' },
    location: location || {
      countryCode: '',
      country: 'Unknown',
      regionCode: '',
      region: '',
      city: '',
      timezone: '',
      source: 'unknown',
      label: 'Unknown location',
    },
    dailySynced: Boolean(existing?.dailySynced ?? input.dailySynced ?? false),
    isAdminVisit: Boolean(existing?.isAdminVisit || input.isAdminVisit),
    ...(existing?.userId || input.userId ? { userId: String(existing?.userId || input.userId).slice(0, 128) } : {}),
    ...(existing?.userEmail || input.userEmail ? { userEmail: String(existing?.userEmail || input.userEmail).slice(0, 160) } : {}),
    ...(existing?.userName || input.userName ? { userName: String(existing?.userName || input.userName).slice(0, 120) } : {}),
    events: cappedEvents,
  };

  return {
    session,
    addedEvents,
    isNewSession,
  };
}

export function applyEventsToDailyTraffic(existing, {
  dateKey,
  isNewSession = false,
  location = {},
  source = 'Direct',
  deviceType = 'Desktop',
  events = [],
  timezoneOffsetMinutes = IST_OFFSET_MINUTES,
} = {}) {
  const base = existing ? structuredClone(existing) : {
    date: dateKey,
    totalViews: 0,
    uniqueVisitors: 0,
    pages: {},
    locations: {},
    sources: {},
    devices: {},
    hours: {},
  };

  if (!events.length && !isNewSession) return base;

  base.date = dateKey;
  base.totalViews = (Number(base.totalViews) || 0) + events.length;
  if (isNewSession) {
    base.uniqueVisitors = (Number(base.uniqueVisitors) || 0) + 1;
  }

  const uniquePagesInBatch = new Set();
  for (const event of events) {
    const pageKey = safeMapKey(event.path, 'home');
    const currentPage = base.pages[pageKey] || {
      path: event.path,
      label: event.label || event.path,
      views: 0,
      visitors: 0,
    };
    currentPage.views += 1;
    if (event.label) currentPage.label = event.label;
    if (isNewSession && !uniquePagesInBatch.has(pageKey)) {
      currentPage.visitors = (Number(currentPage.visitors) || 0) + 1;
    }
    uniquePagesInBatch.add(pageKey);
    base.pages[pageKey] = currentPage;

    const hour = String(toLocalHour(event.occurredAt, timezoneOffsetMinutes)).padStart(2, '0');
    base.hours[hour] = (Number(base.hours[hour]) || 0) + 1;
  }

  const locationLabel = location?.label || [location?.city, location?.region, location?.country].filter(Boolean).join(', ') || 'Unknown location';
  const locKey = safeMapKey(locationLabel, 'unknown_location');
  const currentLoc = base.locations[locKey] || {
    label: locationLabel,
    country: location?.country || 'Unknown',
    region: location?.region || '',
    city: location?.city || '',
    views: 0,
    visitors: 0,
  };
  currentLoc.views += events.length;
  if (isNewSession) currentLoc.visitors += 1;
  base.locations[locKey] = currentLoc;

  const srcLabel = source || 'Direct';
  const srcKey = safeMapKey(srcLabel, 'direct');
  const currentSrc = base.sources[srcKey] || {
    label: srcLabel,
    views: 0,
    visitors: 0,
  };
  currentSrc.views += events.length;
  if (isNewSession) currentSrc.visitors += 1;
  base.sources[srcKey] = currentSrc;

  const devLabel = deviceType || 'Desktop';
  const devKey = safeMapKey(devLabel, 'desktop');
  const currentDev = base.devices[devKey] || {
    label: devLabel,
    views: 0,
    visitors: 0,
  };
  currentDev.views += events.length;
  if (isNewSession) currentDev.visitors += 1;
  base.devices[devKey] = currentDev;

  base.updatedAt = events[events.length - 1]?.occurredAt || new Date().toISOString();
  return base;
}

function formatHourLabel(hour) {
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12} ${suffix}`;
}

export function summarizeVisitorTracking({
  dailyDocs = [],
  sessions = [],
  days = 7,
  excludeAdmin = true,
  now = new Date(),
  timezoneOffsetMinutes = IST_OFFSET_MINUTES,
} = {}) {
  const todayKey = toDateKey(now, timezoneOffsetMinutes);
  let minDateKey = null;
  if (Number.isFinite(days) && days > 0) {
    const startMs = now.getTime() - (days - 1) * 24 * 60 * 60 * 1_000;
    minDateKey = toDateKey(startMs, timezoneOffsetMinutes);
  }

  const inRange = (dateKey) => !minDateKey || (dateKey >= minDateKey && dateKey <= todayKey);

  // Merge dailyDocs with any unsynced sessions (e.g. localhost fallback or admin visits when excludeAdmin=false)
  const mergedDailyByDate = new Map();
  for (const doc of dailyDocs) {
    if (!doc?.date || !inRange(doc.date)) continue;
    mergedDailyByDate.set(doc.date, structuredClone(doc));
  }

  for (const session of sessions) {
    if (session?.dailySynced) continue;
    if (excludeAdmin && session?.isAdminVisit) continue;
    const sessionEvents = Array.isArray(session?.events) && session.events.length
      ? session.events
      : [{
        eventId: `${session.id || session.sessionId}:entry`,
        path: session.entryPath || '/',
        label: session.entryLabel || 'Home',
        occurredAt: session.startedAt || session.updatedAt || now.toISOString(),
      }];
    const dateKey = toDateKey(session.startedAt || sessionEvents[0].occurredAt, timezoneOffsetMinutes);
    if (!inRange(dateKey)) continue;

    const currentDaily = mergedDailyByDate.get(dateKey) || null;
    mergedDailyByDate.set(
      dateKey,
      applyEventsToDailyTraffic(currentDaily, {
        dateKey,
        isNewSession: true,
        location: session.location,
        source: session.source || 'Direct',
        deviceType: session.device?.deviceType || 'Desktop',
        events: sessionEvents,
        timezoneOffsetMinutes,
      }),
    );
  }

  let uniqueVisitors = 0;
  let totalPageViews = 0;
  const pageMap = new Map();
  const locationMap = new Map();
  const sourceMap = new Map();
  const deviceMap = new Map();
  const hourlyCounts = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: formatHourLabel(hour),
    views: 0,
  }));
  const dailySeries = [];

  const sortedDates = Array.from(mergedDailyByDate.keys()).sort();
  for (const dateKey of sortedDates) {
    const doc = mergedDailyByDate.get(dateKey);
    const dayVisitors = Number(doc.uniqueVisitors) || 0;
    const dayViews = Number(doc.totalViews) || 0;
    uniqueVisitors += dayVisitors;
    totalPageViews += dayViews;
    dailySeries.push({
      date: dateKey,
      visitors: dayVisitors,
      views: dayViews,
    });

    for (const page of Object.values(doc.pages || {})) {
      const key = page.path || page.label;
      const prev = pageMap.get(key) || { path: page.path || '/', label: page.label || page.path || '/', views: 0, visitors: 0 };
      prev.views += Number(page.views) || 0;
      prev.visitors += Number(page.visitors) || 0;
      if (page.label) prev.label = page.label;
      pageMap.set(key, prev);
    }

    for (const loc of Object.values(doc.locations || {})) {
      const key = loc.label || [loc.city, loc.region, loc.country].filter(Boolean).join(', ') || 'Unknown location';
      const prev = locationMap.get(key) || {
        label: key,
        country: loc.country || 'Unknown',
        region: loc.region || '',
        city: loc.city || '',
        views: 0,
        visitors: 0,
      };
      prev.views += Number(loc.views) || 0;
      prev.visitors += Number(loc.visitors) || 0;
      locationMap.set(key, prev);
    }

    for (const src of Object.values(doc.sources || {})) {
      const key = src.label || 'Direct';
      const prev = sourceMap.get(key) || { label: key, views: 0, visitors: 0 };
      prev.views += Number(src.views) || 0;
      prev.visitors += Number(src.visitors) || 0;
      sourceMap.set(key, prev);
    }

    for (const dev of Object.values(doc.devices || {})) {
      const key = dev.label || 'Desktop';
      const prev = deviceMap.get(key) || { label: key, views: 0, visitors: 0 };
      prev.views += Number(dev.views) || 0;
      prev.visitors += Number(dev.visitors) || 0;
      deviceMap.set(key, prev);
    }

    for (const [hourKey, count] of Object.entries(doc.hours || {})) {
      const hourIndex = Number(hourKey);
      if (Number.isInteger(hourIndex) && hourIndex >= 0 && hourIndex < 24) {
        hourlyCounts[hourIndex].views += Number(count) || 0;
      }
    }
  }

  const withShare = (items, total, sortField = 'views') => items
    .sort((a, b) => (b[sortField] - a[sortField]) || (b.views - a.views) || String(a.label).localeCompare(String(b.label)))
    .map((item) => ({
      ...item,
      sharePercent: total > 0 ? Math.round((item[sortField] / total) * 1000) / 10 : 0,
    }));

  const pages = withShare(Array.from(pageMap.values()), totalPageViews, 'views');
  const locations = withShare(Array.from(locationMap.values()), Math.max(uniqueVisitors, 1), 'visitors');
  const sources = withShare(Array.from(sourceMap.values()), Math.max(uniqueVisitors, 1), 'visitors');
  const devices = withShare(Array.from(deviceMap.values()), Math.max(uniqueVisitors, 1), 'visitors');
  const peakHour = [...hourlyCounts].sort((a, b) => b.views - a.views)[0] || null;

  return {
    totals: {
      uniqueVisitors,
      totalPageViews,
      avgPagesPerVisitor: uniqueVisitors > 0 ? Math.round((totalPageViews / uniqueVisitors) * 10) / 10 : 0,
      topPage: pages[0] || null,
      topLocation: locations[0] || null,
      peakHour: peakHour && peakHour.views > 0 ? peakHour : null,
    },
    dailySeries: dailySeries.reverse(),
    hours: hourlyCounts,
    pages,
    locations,
    sources,
    devices,
  };
}

export function filterVisitorSessions(sessions = [], {
  query = '',
  deviceType = 'all',
  source = 'all',
  days = 0,
  excludeAdmin = true,
  now = new Date(),
  timezoneOffsetMinutes = IST_OFFSET_MINUTES,
} = {}) {
  const normalizedQuery = String(query || '').trim().toLowerCase();
  const todayKey = toDateKey(now, timezoneOffsetMinutes);
  const minDateKey = (Number.isFinite(days) && days > 0)
    ? toDateKey(now.getTime() - (days - 1) * 24 * 60 * 60 * 1_000, timezoneOffsetMinutes)
    : null;

  return sessions.filter((session) => {
    if (!session) return false;
    if (excludeAdmin && session.isAdminVisit) return false;

    if (minDateKey) {
      const sessionDate = toDateKey(session.updatedAt || session.startedAt || now, timezoneOffsetMinutes);
      if (sessionDate < minDateKey || sessionDate > todayKey) return false;
    }

    if (deviceType && deviceType !== 'all') {
      if ((session.device?.deviceType || '').toLowerCase() !== deviceType.toLowerCase()) return false;
    }

    if (source && source !== 'all') {
      if ((session.source || '').toLowerCase() !== source.toLowerCase()) return false;
    }

    if (!normalizedQuery) return true;

    const haystacks = [
      session.visitorCode,
      session.location?.label,
      session.location?.city,
      session.location?.region,
      session.location?.country,
      session.source,
      session.referrer,
      session.device?.deviceType,
      session.device?.browser,
      session.device?.os,
      session.entryPath,
      session.entryLabel,
      session.lastPath,
      session.lastLabel,
      session.userName,
      session.userEmail,
      ...(Array.isArray(session.events)
        ? session.events.flatMap((ev) => [ev.path, ev.label])
        : []),
    ];

    return haystacks.some((value) => String(value || '').toLowerCase().includes(normalizedQuery));
  });
}
