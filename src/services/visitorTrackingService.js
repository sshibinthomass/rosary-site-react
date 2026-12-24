import { ADMIN_EMAILS } from '../config/constants.js';
import {
  VISITOR_SESSION_IDLE_TIMEOUT_MS,
  appendVisitorEventsToSession,
  classifyTrafficSource,
  classifyVisitorDevice,
  createVisitorCode,
  isBotUserAgent,
  isTrackableVisitorPath,
  normalizeTrackedPage,
  resolveVisitorLocation,
} from '../utils/visitorTrackingModel.js';
import {
  CHECKOUT_DIAGNOSTIC_APP_NAME,
  getCheckoutDiagnosticWriterIdToken,
} from './checkoutDiagnosticWriterAuth.js';

const SESSION_STORAGE_KEY = 'rosary_visitor_session_v1';
const LOCAL_DEV_SESSIONS_KEY = 'rosary_local_dev_visitor_sessions_v1';
const VISITOR_PRIMARY_USER_TOKEN_HEADER = 'x-visitor-user-token';
const DUPLICATE_VIEW_WINDOW_MS = 2_000;
const MAX_BATCH_SIZE = 25;

function readJsonStorage(storage, key) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJsonStorage(storage, key, value) {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Never disrupt storefront browsing when storage is unavailable or full.
  }
}

function isLocalhostRuntime() {
  if (typeof window === 'undefined') return false;
  const host = window.location?.hostname || '';
  return host === 'localhost' || host === '127.0.0.1';
}

function saveLocalDevSessionMirror(session) {
  if (!isLocalhostRuntime()) return;
  try {
    const existing = readJsonStorage(window.localStorage, LOCAL_DEV_SESSIONS_KEY);
    const list = Array.isArray(existing) ? existing : [];
    const filtered = list.filter((item) => (item?.sessionId || item?.id) !== session.sessionId);
    const next = [{ id: session.sessionId, ...session }, ...filtered].slice(0, 40);
    writeJsonStorage(window.localStorage, LOCAL_DEV_SESSIONS_KEY, next);
  } catch {
    // ignore local mirror errors
  }
}

function readLocalDevSessionMirror() {
  if (!isLocalhostRuntime()) return [];
  try {
    const existing = readJsonStorage(window.localStorage, LOCAL_DEV_SESSIONS_KEY);
    return Array.isArray(existing) ? existing : [];
  } catch {
    return [];
  }
}

function toIsoString(value) {
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  if (value?.toDate instanceof Function) return value.toDate().toISOString();
  return value;
}

function serializeSessionForFirestore(session) {
  return {
    ...session,
    startedAt: new Date(session.startedAt),
    updatedAt: new Date(session.updatedAt),
    expiresAt: new Date(session.expiresAt),
    events: (session.events || []).map((ev) => ({
      ...ev,
      occurredAt: new Date(ev.occurredAt),
    })),
  };
}

async function resolveCurrentPrimaryUser() {
  try {
    const { auth } = await import('../config/firebaseAuth.js');
    const user = auth?.currentUser;
    if (!user) return null;
    const token = await user.getIdToken();
    const email = String(user.email || '').slice(0, 160);
    return {
      userId: String(user.uid || '').slice(0, 128),
      userEmail: email,
      userName: String(user.displayName || '').slice(0, 120),
      isAdmin: ADMIN_EMAILS.includes(email),
      idToken: token,
    };
  } catch {
    return null;
  }
}

async function sendProductionApiBatch(payload) {
  try {
    const writerToken = await getCheckoutDiagnosticWriterIdToken();
    const primaryUser = await resolveCurrentPrimaryUser();
    const headers = {
      'content-type': 'application/json',
      authorization: `Bearer ${writerToken}`,
    };
    if (primaryUser?.idToken) {
      headers[VISITOR_PRIMARY_USER_TOKEN_HEADER] = primaryUser.idToken;
    }

    const response = await fetch('/api/visitor-tracking', {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      keepalive: true,
    });

    const contentType = String(response.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('application/json')) {
      return { ok: false, unavailable: true };
    }
    const body = await response.json().catch(() => ({}));
    if (response.ok) {
      return { ok: true, ...body };
    }
    if (response.status === 404 || body?.error?.code === 'server-configuration-error') {
      return { ok: false, unavailable: true };
    }
    return { ok: false, status: response.status };
  } catch {
    return { ok: false, unavailable: true };
  }
}

async function writeProductionFallbackSession(sessionSnapshot) {
  const primaryUser = await resolveCurrentPrimaryUser();
  const enriched = {
    ...sessionSnapshot,
    dailySynced: false,
    isAdminVisit: Boolean(sessionSnapshot.isAdminVisit || primaryUser?.isAdmin),
    ...(primaryUser?.userId ? { userId: primaryUser.userId } : {}),
    ...(primaryUser?.userEmail ? { userEmail: primaryUser.userEmail } : {}),
    ...(primaryUser?.userName ? { userName: primaryUser.userName } : {}),
  };

  saveLocalDevSessionMirror(enriched);

  try {
    await getCheckoutDiagnosticWriterIdToken();
    const [{ getApps }, { getAuth }, { doc, getFirestore, setDoc }] = await Promise.all([
      import('firebase/app'),
      import('firebase/auth'),
      import('firebase/firestore'),
    ]);
    const writerApp = getApps().find(({ name }) => name === CHECKOUT_DIAGNOSTIC_APP_NAME);
    const writerUid = writerApp ? getAuth(writerApp)?.currentUser?.uid : '';
    if (writerApp && writerUid) {
      const writerDb = getFirestore(writerApp);
      const docData = serializeSessionForFirestore({ ...enriched, writerUid });
      await setDoc(doc(writerDb, 'visitorSessions', enriched.sessionId), docData);
      return;
    }
  } catch {
    // Fall through to admin db write if signed in as admin before rules deploy.
  }

  if (primaryUser?.isAdmin && primaryUser.userId) {
    try {
      const [{ db }, { doc, setDoc }] = await Promise.all([
        import('../config/firebase.js'),
        import('firebase/firestore'),
      ]);
      const docData = serializeSessionForFirestore({
        ...enriched,
        writerUid: primaryUser.userId,
      });
      await setDoc(doc(db, 'visitorSessions', enriched.sessionId), docData);
    } catch {
      // Local dev mirror already saved if on localhost; never throw to storefront.
    }
  }
}

function makeSessionId(randomUUID) {
  const raw = String(randomUUID()).replace(/[^A-Za-z0-9_-]/g, '');
  return `sess_${raw}`.slice(0, 64);
}

export function createVisitorSessionTracker(options = {}) {
  const sessionStorage = options.sessionStorage
    ?? (typeof window !== 'undefined' ? window.sessionStorage : null);
  const now = options.now || (() => new Date());
  const randomUUID = options.randomUUID
    || (() => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `${Date.now()}_${Math.random().toString(36).slice(2)}`));
  const getUserAgent = () => options.userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const isWebdriver = () => Boolean(options.webdriver ?? (typeof navigator !== 'undefined' && navigator.webdriver));
  const getReferrer = () => options.referrer ?? (typeof document !== 'undefined' ? document.referrer : '');
  const getOrigin = () => options.currentOrigin ?? (typeof window !== 'undefined' ? window.location.origin : '');
  const getTimezone = () => options.timezone ?? (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch {
      return '';
    }
  })();
  const getScreenWidth = () => options.screenWidth ?? (typeof window !== 'undefined' ? window.innerWidth : 0);
  const sendApiBatch = options.sendApiBatch || sendProductionApiBatch;
  const writeFallbackSession = options.writeFallbackSession || writeProductionFallbackSession;

  let flushPromise = Promise.resolve();
  let apiKnownUnavailable = false;

  function loadOrCreateState(currentDate, search = '') {
    const nowMs = currentDate.getTime();
    const existing = readJsonStorage(sessionStorage, SESSION_STORAGE_KEY);
    const params = new URLSearchParams(String(search || ''));
    const utmSource = (params.get('utm_source') || '').trim().slice(0, 80);

    if (
      existing
      && typeof existing.sessionId === 'string'
      && Number.isFinite(existing.lastActivityMs)
      && nowMs - existing.lastActivityMs <= VISITOR_SESSION_IDLE_TIMEOUT_MS
    ) {
      if (utmSource && !existing.utmSource) existing.utmSource = utmSource;
      return existing;
    }

    const startedAt = currentDate.toISOString();
    return {
      sessionId: makeSessionId(randomUUID),
      visitorCode: createVisitorCode(),
      startedAt,
      lastActivityMs: nowMs,
      lastTrackedPath: '',
      lastTrackedMs: 0,
      referrer: String(getReferrer() || '').slice(0, 300),
      utmSource,
      pendingEvents: [],
      fallbackSession: null,
    };
  }

  function saveState(state) {
    writeJsonStorage(sessionStorage, SESSION_STORAGE_KEY, state);
  }

  function trackPageView({ path = '/', search = '', title = '' } = {}) {
    if (isWebdriver() || isBotUserAgent(getUserAgent())) return false;
    if (!isTrackableVisitorPath(path)) return false;

    const currentDate = now();
    const nowMs = currentDate.getTime();
    const normalized = normalizeTrackedPage(path, title);
    const state = loadOrCreateState(currentDate, search);

    if (
      state.lastTrackedPath === normalized.path
      && nowMs - (state.lastTrackedMs || 0) < DUPLICATE_VIEW_WINDOW_MS
    ) {
      return false;
    }

    const event = {
      eventId: String(randomUUID()).slice(0, 128),
      path: normalized.path,
      label: normalized.label,
      title: String(title || '').slice(0, 200),
      occurredAt: currentDate.toISOString(),
    };

    state.lastActivityMs = nowMs;
    state.lastTrackedPath = normalized.path;
    state.lastTrackedMs = nowMs;
    state.pendingEvents = [...(state.pendingEvents || []), event].slice(-50);
    saveState(state);
    return true;
  }

  function flush() {
    flushPromise = flushPromise.then(async () => {
      const state = readJsonStorage(sessionStorage, SESSION_STORAGE_KEY);
      if (!state || !Array.isArray(state.pendingEvents) || state.pendingEvents.length === 0) {
        return { flushed: 0 };
      }

      const batch = state.pendingEvents.slice(0, MAX_BATCH_SIZE);
      const batchIds = new Set(batch.map((ev) => ev.eventId));
      const timezone = getTimezone();
      const screenWidth = getScreenWidth();

      if (!apiKnownUnavailable) {
        const apiResult = await sendApiBatch({
          sessionId: state.sessionId,
          visitorCode: state.visitorCode,
          startedAt: state.startedAt,
          referrer: state.referrer || '',
          utmSource: state.utmSource || '',
          timezone,
          screenWidth,
          events: batch,
        });

        if (apiResult?.ok) {
          const latest = readJsonStorage(sessionStorage, SESSION_STORAGE_KEY) || state;
          latest.pendingEvents = (latest.pendingEvents || []).filter((ev) => !batchIds.has(ev.eventId));
          saveState(latest);
          return { flushed: batch.length, transport: 'api' };
        }

        if (apiResult?.unavailable) {
          apiKnownUnavailable = true;
        } else {
          return { flushed: 0, transport: 'api-error' };
        }
      }

      const location = resolveVisitorLocation({ headers: {}, timezone });
      const device = classifyVisitorDevice(getUserAgent(), screenWidth);
      const source = classifyTrafficSource({
        referrer: state.referrer,
        utmSource: state.utmSource,
        currentOrigin: getOrigin(),
      });

      const { session } = appendVisitorEventsToSession(state.fallbackSession, {
        sessionId: state.sessionId,
        visitorCode: state.visitorCode,
        writerUid: state.fallbackSession?.writerUid || 'pending',
        startedAt: state.startedAt,
        location,
        source,
        referrer: state.referrer,
        device,
        dailySynced: false,
        events: batch,
      });

      await writeFallbackSession(session);

      const latest = readJsonStorage(sessionStorage, SESSION_STORAGE_KEY) || state;
      latest.fallbackSession = session;
      latest.pendingEvents = (latest.pendingEvents || []).filter((ev) => !batchIds.has(ev.eventId));
      saveState(latest);
      return { flushed: batch.length, transport: 'fallback' };
    }).catch(() => ({ flushed: 0 }));

    return flushPromise;
  }

  return {
    trackPageView,
    flush,
  };
}

let defaultTracker;
export function getDefaultVisitorTracker() {
  defaultTracker ||= createVisitorSessionTracker();
  return defaultTracker;
}

function normalizeStoredSession(docId, data) {
  return {
    id: docId,
    sessionId: String(data.sessionId || docId),
    visitorCode: String(data.visitorCode || 'VIS-GUEST'),
    startedAt: toIsoString(data.startedAt),
    updatedAt: toIsoString(data.updatedAt),
    expiresAt: toIsoString(data.expiresAt),
    pageCount: Number(data.pageCount) || (Array.isArray(data.events) ? data.events.length : 0),
    durationSeconds: Number(data.durationSeconds) || 0,
    entryPath: String(data.entryPath || '/'),
    entryLabel: String(data.entryLabel || 'Home'),
    lastPath: String(data.lastPath || '/'),
    lastLabel: String(data.lastLabel || 'Home'),
    source: String(data.source || 'Direct'),
    referrer: String(data.referrer || ''),
    device: data.device || { deviceType: 'Desktop', browser: 'Browser', os: 'Other' },
    location: data.location || { country: 'Unknown', region: '', city: '', label: 'Unknown location' },
    dailySynced: Boolean(data.dailySynced),
    isAdminVisit: Boolean(data.isAdminVisit),
    ...(data.userId ? { userId: String(data.userId) } : {}),
    ...(data.userEmail ? { userEmail: String(data.userEmail) } : {}),
    ...(data.userName ? { userName: String(data.userName) } : {}),
    events: Array.isArray(data.events)
      ? data.events.map((ev) => ({
        eventId: String(ev.eventId || ''),
        path: String(ev.path || '/'),
        label: String(ev.label || ev.path || '/'),
        occurredAt: toIsoString(ev.occurredAt),
      }))
      : [],
  };
}

export async function getVisitorTrackingSnapshot({ days = 30, sessionLimit = 200 } = {}) {
  const [{ db }, { collection, getDocs, limit, orderBy, query }] = await Promise.all([
    import('../config/firebase.js'),
    import('firebase/firestore'),
  ]);

  const dailyLimit = days > 0 ? Math.min(Math.max(days + 2, 14), 366) : 366;

  const [dailyResult, sessionsResult] = await Promise.allSettled([
    getDocs(query(
      collection(db, 'visitorDailyTraffic'),
      orderBy('date', 'desc'),
      limit(dailyLimit),
    )),
    getDocs(query(
      collection(db, 'visitorSessions'),
      orderBy('updatedAt', 'desc'),
      limit(sessionLimit),
    )),
  ]);

  const dailyDocs = dailyResult.status === 'fulfilled'
    ? dailyResult.value.docs.map((snap) => ({ id: snap.id, ...snap.data() }))
    : [];

  const remoteSessions = sessionsResult.status === 'fulfilled'
    ? sessionsResult.value.docs.map((snap) => normalizeStoredSession(snap.id, snap.data()))
    : [];

  const localMirror = readLocalDevSessionMirror().map((item) => normalizeStoredSession(item.sessionId || item.id, item));
  const seenSessionIds = new Set(remoteSessions.map((item) => item.sessionId));
  const mergedSessions = [
    ...remoteSessions,
    ...localMirror.filter((item) => !seenSessionIds.has(item.sessionId)),
  ].sort((a, b) => Date.parse(b.updatedAt || b.startedAt || 0) - Date.parse(a.updatedAt || a.startedAt || 0));

  if (dailyResult.status === 'rejected' && sessionsResult.status === 'rejected' && mergedSessions.length === 0) {
    throw dailyResult.reason || sessionsResult.reason;
  }

  return {
    dailyDocs,
    sessions: mergedSessions,
  };
}
