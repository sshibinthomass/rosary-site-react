import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { getVisitorTrackingSnapshot } from '../services/visitorTrackingService';
import {
  filterVisitorSessions,
  summarizeVisitorTracking,
} from '../utils/visitorTrackingModel';

const TIMEFRAMES = Object.freeze([
  { days: 1, label: 'Today' },
  { days: 7, label: 'Last 7 days' },
  { days: 30, label: 'Last 30 days' },
  { days: 0, label: 'All recorded' },
]);

const TABS = Object.freeze([
  {
    id: 'traffic',
    label: 'Page Traffic & Locations',
    description: 'See which pages people visit, when traffic peaks, where visitors are from, and how they found the site.',
  },
  {
    id: 'traces',
    label: 'Visitor Traces',
    description: 'Inspect individual visitor journeys step-by-step with city/state/country, device, referrer, and timestamps.',
  },
]);

function formatDateTime(value) {
  if (!value) return 'Not recorded';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not recorded';
  return date.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function formatTimeOnly(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  if (total === 0) return '< 5s';
  if (total < 60) return `${total}s`;
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  if (mins < 60) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hours}h ${remMins}m`;
}

function ShareBar({ percent }) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-20 rounded-full bg-[var(--bg-tertiary)] overflow-hidden">
        <div
          className="h-full rounded-full bg-[var(--color-forest)]"
          style={{ width: `${clamped}%` }}
        />
      </div>
      <span className="text-xs tabular-nums text-[var(--text-secondary)]">{clamped}%</span>
    </div>
  );
}

function Pill({ children, tone = 'neutral' }) {
  const tones = {
    forest: 'bg-green-100 text-green-800 dark:bg-green-950/40 dark:text-green-300',
    amber: 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
    blue: 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300',
    neutral: 'bg-[var(--bg-tertiary)] text-[var(--text-secondary)]',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${tones[tone] || tones.neutral}`}>
      {children}
    </span>
  );
}

function TraceTimeline({ events = [] }) {
  const sorted = useMemo(
    () => [...events].sort((a, b) => Date.parse(a.occurredAt || 0) - Date.parse(b.occurredAt || 0)),
    [events],
  );

  if (!sorted.length) {
    return <p className="text-sm text-[var(--text-secondary)]">No page steps recorded for this session.</p>;
  }

  return (
    <ol className="relative ml-3 border-l border-[var(--color-forest)]/30">
      {sorted.map((event, index) => {
        const nextEvent = sorted[index + 1];
        const stepSeconds = nextEvent
          ? Math.max(0, Math.round((Date.parse(nextEvent.occurredAt) - Date.parse(event.occurredAt)) / 1_000))
          : null;

        return (
          <li key={event.eventId || `${event.path}-${index}`} className="relative pb-4 pl-7 last:pb-0">
            <span className="absolute -left-3 top-0 flex h-6 w-6 items-center justify-center rounded-full border border-[var(--color-forest)] bg-[var(--bg-secondary)] text-[10px] font-bold text-[var(--color-forest)]">
              {index + 1}
            </span>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--text-primary)]">{event.label || event.path}</p>
                <Link
                  to={event.path === '/order/[id]' ? '/shop' : event.path}
                  className="text-xs text-[var(--color-forest)] hover:underline break-all"
                >
                  {event.path}
                </Link>
              </div>
              <div className="text-right text-xs text-[var(--text-secondary)]">
                <time>{formatTimeOnly(event.occurredAt)}</time>
                {stepSeconds !== null && (
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    stayed {formatDuration(stepSeconds)}
                  </p>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function HourlyTrafficChart({ hours = [] }) {
  const maxViews = Math.max(1, ...hours.map((item) => item.views || 0));

  return (
    <div className="card p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">When people visit (hourly traffic, IST)</h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Page views grouped by hour of the day so you can spot busiest browsing times.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-12 sm:grid-cols-24 gap-1.5 items-end pt-4">
        {hours.map((slot) => {
          const ratio = slot.views > 0 ? Math.max(10, Math.round((slot.views / maxViews) * 100)) : 4;
          return (
            <div key={slot.hour} className="flex flex-col items-center gap-1" title={`${slot.label}: ${slot.views} views`}>
              <span className="text-[10px] tabular-nums text-[var(--text-secondary)]">
                {slot.views > 0 ? slot.views : ''}
              </span>
              <div className="w-full h-20 flex items-end rounded bg-[var(--bg-secondary)] p-0.5">
                <div
                  className={`w-full rounded-sm transition-all ${
                    slot.views > 0 ? 'bg-[var(--color-forest)]' : 'bg-[var(--border-color)]/40'
                  }`}
                  style={{ height: `${ratio}%` }}
                />
              </div>
              <span className="text-[9px] text-[var(--text-secondary)] leading-none">
                {slot.hour % 3 === 0 ? slot.label.replace(' ', '') : ''}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function AdminSiteTrackingPage() {
  const [days, setDays] = useState(7);
  const [activeTab, setActiveTab] = useState('traffic');
  const [excludeAdmin, setExcludeAdmin] = useState(false);
  const [pageQuery, setPageQuery] = useState('');
  const [traceQuery, setTraceQuery] = useState('');
  const [deviceFilter, setDeviceFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [snapshot, setSnapshot] = useState({ dailyDocs: [], sessions: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSnapshot = useCallback(async (selectedDays) => {
    setLoading(true);
    setError('');
    try {
      const data = await getVisitorTrackingSnapshot({
        days: selectedDays,
        sessionLimit: 200,
      });
      setSnapshot(data);
    } catch (err) {
      setError(err?.message || 'Unable to load visitor tracking right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSnapshot(days);
  }, [days, loadSnapshot]);

  const summary = useMemo(() => summarizeVisitorTracking({
    dailyDocs: snapshot.dailyDocs,
    sessions: snapshot.sessions,
    days,
    excludeAdmin,
  }), [snapshot.dailyDocs, snapshot.sessions, days, excludeAdmin]);

  const filteredPages = useMemo(() => {
    const q = pageQuery.trim().toLowerCase();
    if (!q) return summary.pages;
    return summary.pages.filter((page) => (
      String(page.label || '').toLowerCase().includes(q)
      || String(page.path || '').toLowerCase().includes(q)
    ));
  }, [summary.pages, pageQuery]);

  const availableSources = useMemo(() => {
    const set = new Set();
    for (const item of summary.sources) {
      if (item.label) set.add(item.label);
    }
    for (const sess of snapshot.sessions) {
      if (sess.source) set.add(sess.source);
    }
    return Array.from(set).sort();
  }, [summary.sources, snapshot.sessions]);

  const filteredSessions = useMemo(() => filterVisitorSessions(snapshot.sessions, {
    query: traceQuery,
    deviceType: deviceFilter,
    source: sourceFilter,
    days,
    excludeAdmin,
  }), [snapshot.sessions, traceQuery, deviceFilter, sourceFilter, days, excludeAdmin]);

  const toggleExpanded = (sessionId) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(sessionId)) next.delete(sessionId);
      else next.add(sessionId);
      return next;
    });
  };

  const activeTabMeta = TABS.find((tab) => tab.id === activeTab) || TABS[0];

  return (
    <div className="animate-fade-in pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-semibold text-[var(--color-forest)]">Site Tracking</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Monitor overall visitor traffic, popular pages, where visitors come from, and full browsing traces.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadSnapshot(days)}
            disabled={loading}
            className="btn btn-secondary text-sm"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
          <NavLink to="/admin" className="btn btn-secondary text-sm">
            &larr; Back
          </NavLink>
        </div>
      </div>

      {/* Timeframe & admin filter bar */}
      <div className="card p-4 mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Tracking timeframe">
          {TIMEFRAMES.map((option) => {
            const active = days === option.days;
            return (
              <button
                key={option.days}
                type="button"
                onClick={() => setDays(option.days)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer ${
                  active
                    ? 'bg-[var(--color-forest)] text-white border-[var(--color-forest)]'
                    : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border-color)] hover:text-[var(--text-primary)]'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={excludeAdmin}
            onChange={(event) => setExcludeAdmin(event.target.checked)}
            className="rounded border-[var(--border-color)] accent-[var(--color-forest)]"
          />
          <span>Hide admin visits</span>
        </label>
      </div>

      {error && (
        <div className="card p-4 mb-6 border border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200 text-sm">
          {error}
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="card p-4">
          <p className="text-xs font-medium text-[var(--text-secondary)]">Unique visitors</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {summary.totals.uniqueVisitors}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Avg {summary.totals.avgPagesPerVisitor} pages / visit
          </p>
        </div>

        <div className="card p-4">
          <p className="text-xs font-medium text-[var(--text-secondary)]">Total page views</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {summary.totals.totalPageViews}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {summary.totals.peakHour
              ? `Peak time: ${summary.totals.peakHour.label} (${summary.totals.peakHour.views} views)`
              : 'No hourly peak recorded yet'}
          </p>
        </div>

        <div className="card p-4">
          <p className="text-xs font-medium text-[var(--text-secondary)]">Top visited page</p>
          <p className="mt-1 text-base font-semibold text-[var(--text-primary)] truncate">
            {summary.totals.topPage ? summary.totals.topPage.label : 'No views yet'}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)] truncate">
            {summary.totals.topPage
              ? `${summary.totals.topPage.views} views (${summary.totals.topPage.sharePercent}%)`
              : 'Browse storefront pages to record traffic'}
          </p>
        </div>

        <div className="card p-4">
          <p className="text-xs font-medium text-[var(--text-secondary)]">Top location</p>
          <p className="mt-1 text-base font-semibold text-[var(--text-primary)] truncate">
            {summary.totals.topLocation ? summary.totals.topLocation.label : 'No location yet'}
          </p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {summary.totals.topLocation
              ? `${summary.totals.topLocation.visitors} visitors (${summary.totals.topLocation.sharePercent}%)`
              : 'Auto-detected from network headers'}
          </p>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="card p-4 mb-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">{activeTabMeta.label}</h2>
            <p className="text-xs text-[var(--text-secondary)]">{activeTabMeta.description}</p>
          </div>
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Site tracking sections">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[var(--color-forest)] text-white border-[var(--color-forest)] shadow-sm'
                      : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border-color)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {activeTab === 'traffic' ? (
        <div className="space-y-6">
          <HourlyTrafficChart hours={summary.hours} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Page-wise Traffic */}
            <div className="card p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">Page traffic</h3>
                  <p className="text-xs text-[var(--text-secondary)]">Most viewed storefront pages and plants.</p>
                </div>
                <input
                  type="search"
                  value={pageQuery}
                  onChange={(event) => setPageQuery(event.target.value)}
                  placeholder="Filter pages..."
                  className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] px-2.5 py-1 text-xs text-[var(--text-primary)]"
                />
              </div>

              {filteredPages.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
                  No page views recorded for this selection yet.
                </p>
              ) : (
                <div className="overflow-x-auto max-h-96">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-color)] text-[var(--text-secondary)]">
                      <tr>
                        <th className="py-2 pr-3 font-medium">Page</th>
                        <th className="py-2 px-3 font-medium text-right">Views</th>
                        <th className="py-2 pl-3 font-medium">Traffic share</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-color)]">
                      {filteredPages.map((page) => (
                        <tr key={page.path}>
                          <td className="py-2.5 pr-3">
                            <p className="font-medium text-[var(--text-primary)]">{page.label}</p>
                            <Link
                              to={page.path === '/order/[id]' ? '/shop' : page.path}
                              className="text-[11px] text-[var(--color-forest)] hover:underline break-all"
                            >
                              {page.path}
                            </Link>
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold tabular-nums text-[var(--text-primary)]">
                            {page.views}
                          </td>
                          <td className="py-2.5 pl-3">
                            <ShareBar percent={page.sharePercent} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Locations Breakdown */}
            <div className="card p-4">
              <div className="mb-3">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">Where visitors are from</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  City, state, and country resolved from network IP headers (no GPS permission prompt).
                </p>
              </div>

              {summary.locations.length === 0 ? (
                <p className="py-6 text-center text-xs text-[var(--text-secondary)]">
                  No visitor locations recorded in this period yet.
                </p>
              ) : (
                <div className="overflow-x-auto max-h-96">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-color)] text-[var(--text-secondary)]">
                      <tr>
                        <th className="py-2 pr-3 font-medium">Location</th>
                        <th className="py-2 px-2 font-medium text-right">Visitors</th>
                        <th className="py-2 px-2 font-medium text-right">Views</th>
                        <th className="py-2 pl-3 font-medium">Share</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-color)]">
                      {summary.locations.map((loc) => (
                        <tr key={loc.label}>
                          <td className="py-2.5 pr-3 font-medium text-[var(--text-primary)]">
                            {loc.label}
                          </td>
                          <td className="py-2.5 px-2 text-right font-semibold tabular-nums text-[var(--text-primary)]">
                            {loc.visitors}
                          </td>
                          <td className="py-2.5 px-2 text-right tabular-nums text-[var(--text-secondary)]">
                            {loc.views}
                          </td>
                          <td className="py-2.5 pl-3">
                            <ShareBar percent={loc.sharePercent} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Daily Trend + Sources + Devices */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="card p-4">
              <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-1">Daily traffic</h3>
              <p className="text-xs text-[var(--text-secondary)] mb-3">Day-by-day visitors and page views.</p>
              {summary.dailySeries.length === 0 ? (
                <p className="py-4 text-xs text-[var(--text-secondary)]">No daily history recorded yet.</p>
              ) : (
                <ul className="divide-y divide-[var(--border-color)] text-xs max-h-64 overflow-y-auto">
                  {summary.dailySeries.map((day) => (
                    <li key={day.date} className="flex items-center justify-between py-2">
                      <span className="font-medium text-[var(--text-primary)]">{day.date}</span>
                      <span className="tabular-nums text-[var(--text-secondary)]">
                        <strong className="text-[var(--text-primary)]">{day.visitors}</strong> visitors ·{' '}
                        <strong className="text-[var(--text-primary)]">{day.views}</strong> views
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="card p-4">
              <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-1">Traffic sources</h3>
              <p className="text-xs text-[var(--text-secondary)] mb-3">Where visitors clicked in from.</p>
              {summary.sources.length === 0 ? (
                <p className="py-4 text-xs text-[var(--text-secondary)]">No referrer data yet.</p>
              ) : (
                <ul className="divide-y divide-[var(--border-color)] text-xs">
                  {summary.sources.map((src) => (
                    <li key={src.label} className="flex items-center justify-between gap-2 py-2">
                      <span className="font-medium text-[var(--text-primary)]">{src.label}</span>
                      <div className="flex items-center gap-3">
                        <span className="tabular-nums text-[var(--text-secondary)]">
                          {src.visitors} visitors ({src.views} views)
                        </span>
                        <ShareBar percent={src.sharePercent} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="card p-4">
              <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-1">Devices</h3>
              <p className="text-xs text-[var(--text-secondary)] mb-3">Mobile, tablet, and desktop split.</p>
              {summary.devices.length === 0 ? (
                <p className="py-4 text-xs text-[var(--text-secondary)]">No device data yet.</p>
              ) : (
                <ul className="divide-y divide-[var(--border-color)] text-xs">
                  {summary.devices.map((dev) => (
                    <li key={dev.label} className="flex items-center justify-between gap-2 py-2">
                      <span className="font-medium text-[var(--text-primary)]">{dev.label}</span>
                      <div className="flex items-center gap-3">
                        <span className="tabular-nums text-[var(--text-secondary)]">
                          {dev.visitors} visitors
                        </span>
                        <ShareBar percent={dev.sharePercent} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Tab 2: Full Visitor Traces */
        <div className="space-y-4">
          <div className="card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="search"
              value={traceQuery}
              onChange={(event) => setTraceQuery(event.target.value)}
              placeholder="Search city, state, page, visitor code, or customer..."
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] px-3 py-2 text-xs text-[var(--text-primary)]"
            />
            <select
              value={deviceFilter}
              onChange={(event) => setDeviceFilter(event.target.value)}
              aria-label="Filter traces by device"
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] px-3 py-2 text-xs text-[var(--text-primary)]"
            >
              <option value="all">All devices</option>
              <option value="Mobile">Mobile</option>
              <option value="Desktop">Desktop</option>
              <option value="Tablet">Tablet</option>
            </select>
            <select
              value={sourceFilter}
              onChange={(event) => setSourceFilter(event.target.value)}
              aria-label="Filter traces by traffic source"
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] px-3 py-2 text-xs text-[var(--text-primary)]"
            >
              <option value="all">All traffic sources</option>
              {availableSources.map((src) => (
                <option key={src} value={src}>{src}</option>
              ))}
            </select>
          </div>

          <p className="text-xs text-[var(--text-secondary)]">
            Showing {filteredSessions.length} recent visitor {filteredSessions.length === 1 ? 'trace' : 'traces'} (auto-retained for 30 days to stay inside Firebase&apos;s free storage tier).
          </p>

          {filteredSessions.length === 0 ? (
            <div className="card p-8 text-center text-sm text-[var(--text-secondary)]">
              No visitor traces match the current filters.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredSessions.map((session) => {
                const sessionKey = session.id || session.sessionId;
                const expanded = expandedIds.has(sessionKey);

                return (
                  <div key={sessionKey} className="card p-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[var(--text-primary)]">
                            {session.location?.label || 'Unknown location'}
                          </span>
                          <Pill tone="forest">{session.source || 'Direct'}</Pill>
                          <Pill tone="neutral">
                            {session.device?.deviceType || 'Desktop'} · {session.device?.browser || 'Browser'}
                          </Pill>
                          <Pill tone="blue">{session.visitorCode}</Pill>
                          {session.isAdminVisit && <Pill tone="amber">Admin</Pill>}
                        </div>

                        {(session.userName || session.userEmail) && (
                          <p className="text-xs text-[var(--text-secondary)]">
                            Signed-in account:{' '}
                            <span className="font-medium text-[var(--text-primary)]">
                              {[session.userName, session.userEmail].filter(Boolean).join(' · ')}
                            </span>
                          </p>
                        )}

                        <p className="text-xs text-[var(--text-secondary)] truncate">
                          <span className="font-medium text-[var(--text-primary)]">{session.pageCount}</span>{' '}
                          {session.pageCount === 1 ? 'page' : 'pages'} ({formatDuration(session.durationSeconds)}) ·{' '}
                          <span>{session.entryLabel || session.entryPath}</span>
                          {session.lastPath && session.lastPath !== session.entryPath && (
                            <> &rarr; <span>{session.lastLabel || session.lastPath}</span></>
                          )}
                        </p>
                      </div>

                      <div className="flex items-center justify-between lg:justify-end gap-3">
                        <div className="text-left lg:text-right text-xs text-[var(--text-secondary)]">
                          <p>{formatDateTime(session.updatedAt || session.startedAt)}</p>
                        </div>
                        <button
                          type="button"
                          aria-expanded={expanded}
                          onClick={() => toggleExpanded(sessionKey)}
                          className="btn btn-secondary text-xs cursor-pointer"
                        >
                          {expanded ? 'Hide trace' : 'View full trace'}
                        </button>
                      </div>
                    </div>

                    {expanded && (
                      <div className="mt-4 pt-4 border-t border-[var(--border-color)] grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
                        <section>
                          <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)] mb-3">
                            Step-by-step page trail ({session.events?.length || 0} recorded steps)
                          </h3>
                          <TraceTimeline events={session.events || []} />
                        </section>

                        <section className="rounded-xl bg-[var(--bg-secondary)] p-3.5 text-xs space-y-2 h-fit">
                          <h3 className="font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                            Visitor &amp; location details
                          </h3>
                          <div className="space-y-1 text-[var(--text-secondary)]">
                            <p>
                              <span className="font-medium text-[var(--text-primary)]">Country:</span>{' '}
                              {session.location?.country || 'Unknown'}
                            </p>
                            <p>
                              <span className="font-medium text-[var(--text-primary)]">State / Region:</span>{' '}
                              {session.location?.region || 'Not available'}
                            </p>
                            <p>
                              <span className="font-medium text-[var(--text-primary)]">City:</span>{' '}
                              {session.location?.city || 'Not available'}
                            </p>
                            <p>
                              <span className="font-medium text-[var(--text-primary)]">Timezone:</span>{' '}
                              {session.location?.timezone || 'Not recorded'}
                            </p>
                            <p>
                              <span className="font-medium text-[var(--text-primary)]">Location method:</span>{' '}
                              {session.location?.source === 'ip-geo' ? 'Network IP geolocation' : 'Browser timezone fallback'}
                            </p>
                            <p>
                              <span className="font-medium text-[var(--text-primary)]">Device / OS:</span>{' '}
                              {[session.device?.deviceType, session.device?.os, session.device?.browser].filter(Boolean).join(' · ')}
                            </p>
                            <p>
                              <span className="font-medium text-[var(--text-primary)]">Traffic source:</span>{' '}
                              {session.source || 'Direct'}
                            </p>
                            {session.referrer && (
                              <p className="break-all">
                                <span className="font-medium text-[var(--text-primary)]">Referrer URL:</span>{' '}
                                {session.referrer}
                              </p>
                            )}
                            <p>
                              <span className="font-medium text-[var(--text-primary)]">Session started:</span>{' '}
                              {formatDateTime(session.startedAt)}
                            </p>
                            <p>
                              <span className="font-medium text-[var(--text-primary)]">Last active:</span>{' '}
                              {formatDateTime(session.updatedAt)}
                            </p>
                          </div>
                        </section>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
