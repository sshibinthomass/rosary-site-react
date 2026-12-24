---
name: google-search-console
description: >-
  Use this skill when the user asks to read, query, inspect, or analyze Google Search Console
  traffic, clicks, impressions, search queries, sitemaps, URL indexing, Generative AI / AI Overviews
  visibility, or to refresh docs/seo/README.md for Rosary Plant House (rosaryplanthouse.com).
---

# Google Search Console Workflow (`rosaryplanthouse.com`)

Query live Google Search Console data for `sc-domain:rosaryplanthouse.com` and refresh the full visitor traffic report in [`docs/seo/README.md`](../../../docs/seo/README.md).

## 1. Prerequisites Check

Verify credentials are configured in `.env.local` (never commit `.env.local` or `*service-account*.json`):

- **Recommended (OAuth2):** `GSC_OAUTH_CLIENT_ID`, `GSC_OAUTH_CLIENT_SECRET`, and `GSC_OAUTH_REFRESH_TOKEN`
- **Alternative (Service Account):** `GSC_SERVICE_ACCOUNT_PATH=./gsc-service-account.json`
- **Property:** `GSC_SITE_URL=sc-domain:rosaryplanthouse.com`

Run a quick connectivity check first:

```bash
npm run gsc -- sites
```

If `GSC_OAUTH_REFRESH_TOKEN` is missing or expired on a new machine (while `GSC_OAUTH_CLIENT_ID` and `GSC_OAUTH_CLIENT_SECRET` are present in `.env.local`), run:

```bash
npm run gsc -- auth
```

Open the printed `AUTH_URL` in the owner's browser (`sshibinthomass@gmail.com` or `rosaryplanthouse@gmail.com`) to save a fresh `GSC_OAUTH_REFRESH_TOKEN` into `.env.local`.

---

## 2. Ad-Hoc Queries & URL Inspection

Use [`scripts/seo/gsc.mjs`](../../../scripts/seo/gsc.mjs) via `npm run gsc`:

```bash
# Top pages or search queries (default: last 28 days, web search)
npm run gsc -- query --days 28 --dimensions page --limit 25
npm run gsc -- query --days 28 --dimensions query --limit 25

# Filter by page or query substring, or combine dimensions
npm run gsc -- query --days 90 --dimensions query,page --page /guides --limit 50
npm run gsc -- query --days 90 --dimensions query --query succulent --limit 50

# Other dimensions & search types (web, image, video, news, discover)
npm run gsc -- query --days 90 --dimensions searchAppearance
npm run gsc -- query --days 90 --dimensions country --limit 25
npm run gsc -- query --days 90 --dimensions device
npm run gsc -- query --days 90 --dimensions query --type image --limit 25

# Sitemaps health & URL indexing inspection
npm run gsc -- sitemaps
npm run gsc -- inspect https://rosaryplanthouse.com/guides/cactus-care-india
```

Pass `--json` to any subcommand when parsing output programmatically.

---

## 3. Refreshing the Full Visitor Report (`docs/seo/README.md`)

When asked to refresh [`docs/seo/README.md`](../../../docs/seo/README.md):

1. **Collect the full 16-month API dataset** using the bundled helper script:
   ```bash
   node .agents/skills/google-search-console/scripts/collect-full-report.mjs
   ```
   This queries the full ~500-day Search Console history across `date` (with monthly rollups), `page`, `query`, `query,page`, `searchAppearance`, `country`, `device`, `image` search, `video`, `discover`, and `sitemaps`, printing a single JSON summary to stdout.

2. **(Optional) Capture Generative AI / AI Overviews Beta metrics:**
   Google's **Performance > Generative AI features (Beta)** report is currently UI-only (not yet in the Search Console REST API). If a signed-in browser session is available (via `playwright-cli` or `/browser`), read the 3-month numbers at:
   `https://search.google.com/search-console/performance/search-analytics/ai?resource_id=sc-domain%3Arosaryplanthouse.com&num_of_months=3`
   If no browser session is available, keep the previous Generative AI section in `docs/seo/README.md` with its recorded date noted.

3. **Update [`docs/seo/README.md`](../../../docs/seo/README.md):**
   - Update the `Full Data Window` and `Generated` date header.
   - Refresh Executive Summary totals, Month-by-Month table, Clicked Search Queries (Brand, Local Nilgiris/Ooty, Online Plant Shopping + Image Search), Landing Pages (Core Storefront, `/guides/*`, `/plant/*`, Legacy `.html`), Rich Results (`searchAppearance`), Devices, Countries, and High-Opportunity Zero-Click Queries.

4. **Verify before finishing:**
   - Run `git status --short` and `git diff docs/seo/README.md` to confirm no credentials or `.env.local` values appear anywhere in tracked files.
