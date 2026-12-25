# South India & Pan-India Metro Online Plant Store (SEO + GEO) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reposition Rosary Plant House across storefront UI, JSON-LD schemas, static HTML artifacts, Merchant Center & LLM feeds, AI crawler/IndexNow pipelines, visitor tracking, and 27 comparison-table-enriched content hubs so Google, Gemini, ChatGPT, Claude, and Perplexity surface and cite it as South India's premier farm-direct online plant store (focusing on Kerala, Tamil Nadu, Karnataka, and major cities across India).

**Architecture:** Extend the existing single-source-of-truth SEO modules (`sitePolicy.js`, `siteSeo.js`, `contentHubs.js`, `enrichment.mjs`, `artifacts.mjs`) so React pages (`HomePage.jsx`, `AboutPage.jsx`, `Footer.jsx`, `ContentHubPage.jsx`, `GuidesPage.jsx`) and build-time static HTML / feeds (`public/*`, `dist/*`) stay 100% synchronized without adding new router trees or npm dependencies.

**Tech Stack:** Node.js built-in test runner (`node --test`), React 19, React Router 7, Tailwind CSS v4, Vite 7.

**Spec:** `docs/superpowers/specs/2026-12-25-south-india-metro-online-store-seo-geo-design.md`

## Global Constraints

- Zero new npm dependencies; use standard ESM JavaScript matching existing repo conventions.
- Do not change product canonical URL construction (`/plant/<id>-<slug>/`), Vercel rewrites/redirects, cart/checkout behavior, or Firestore rules.
- Every entry in `CONTENT_HUBS` must satisfy: unique `/^[a-z0-9-]+$/` slug; `title` does NOT contain `'Rosary Plant House'`; `120 <= metaDescription.length <= 165`; `intro.length >= 140`; `sections.length >= 3`; `faqs.length >= 3`; `image` from `GUIDE_IMAGE_ASSETS` (`/guides/guide-*.jpg` existing in `public/guides/`); `imageAlt.length >= 45` matching `/Rosary Plant House|succulent|cactus|plant|nursery/i`; every slug in `relatedHubSlugs` resolves to an entry in `CONTENT_HUBS`.
- Keep shipping facts faithful to `SITE_POLICY`: Monday & Wednesday dispatch after prior-day payment, bare-root packing (tissue, cotton, cocopeat; no pot unless stated), no COD, `1-2 days` for Bangalore & Tamil Nadu, `2-3 days` for Kerala, Karnataka & South India, `4-5 days` for other serviceable major Indian cities.
- Preserve existing `HomePage.jsx` Organic design layout and tested anchors in `tests/siteRoutesSeo.test.mjs`: `featuredCategories = CATEGORIES.slice(0, 6)`, `HOME_HERO_IMAGE`, `HOME_HERO_SEO_IMAGE`, `BROWSE_ALL_IMAGE`, `Browse every plant`, hero links (`Shop all plants`, `Care guides`, `Customer reviews`), `Bringing Nature's Finest`, `What Our Customers Say`, and `Watch Stories Reviews`.
- On Windows PowerShell 5.1, chain shell commands with `;` (never `&&`).

## Review Focus

1. AI subdomain referrers (`https://gemini.google.com/` and `https://copilot.microsoft.com/`) or dotted UTMs (`utm_source=chatgpt.com`) must classify as `'Google Gemini'`, `'Microsoft Copilot'`, and `'ChatGPT'` rather than falling through to `'Google Search'`, `'Bing Search'`, or `'Chatgpt Com'`.
2. `buildOrganizationSchema()` must work with zero arguments (defaulting to `src/data/reviews.json`) AND omit `aggregateRating` cleanly without `NaN` when `{ reviews: [] }` is passed.
3. `section.table` cells containing `&`, `<`, `>`, or quotes must be HTML-escaped in static prerendered HTML, and sections without `table` must render unchanged in both React and static HTML.
4. Every new or updated content hub in `CONTENT_HUBS` must strictly stay within `120..165` characters for `metaDescription`, exclude `'Rosary Plant House'` from `title`, and have bidirectional valid `relatedHubSlugs`.
5. Adding `google_product_category` and bare-root descriptions to `buildMerchantFeedTsv` must remain 100% compatible with `parseMerchantFeedTsv()`, eliminate `"Plant Plant"` duplicate words, and `scripts/seo/indexnow.mjs --dry-run` must perform zero network requests.

---

### Task 1: AI Search Referral Attribution in Visitor Tracking

**Files:**
- Modify: `src/utils/visitorTrackingModel.js:266-306`
- Test: `tests/visitorTrackingModel.test.mjs`

**Interfaces:**
- Modifies: `classifyTrafficSource({ referrer = '', utmSource = '', currentOrigin = '' } = {}): string`

- [ ] **Step 1: Write failing tests for AI search referrers and UTMs**

Add a test in `tests/visitorTrackingModel.test.mjs` asserting `classifyTrafficSource` returns:
- `'ChatGPT'` for `{ referrer: 'https://chatgpt.com/' }`, `{ referrer: 'https://chat.openai.com/' }`, and `{ referrer: '', utmSource: 'chatgpt.com' }`
- `'Perplexity'` for `{ referrer: 'https://www.perplexity.ai/search/best-plants' }` and `{ utmSource: 'perplexity' }`
- `'Claude'` for `{ referrer: 'https://claude.ai/chat/123' }` and `{ utmSource: 'claude' }`
- `'Google Gemini'` for `{ referrer: 'https://gemini.google.com/app' }`, `{ referrer: 'https://bard.google.com/' }`, and `{ utmSource: 'gemini' }` (while `{ referrer: 'https://www.google.co.in/' }` still returns `'Google Search'`)
- `'Microsoft Copilot'` for `{ referrer: 'https://copilot.microsoft.com/' }` and `{ referrer: 'https://edgeservices.bing.com/edgesvc/chat' }` (while `{ referrer: 'https://www.bing.com/search?q=plants' }` still returns `'Bing Search'`)
- `'Brave Search'` for `{ referrer: 'https://search.brave.com/search?q=rosary' }`
- `'DuckDuckGo'` for `{ referrer: 'https://duckduckgo.com/' }`

- [ ] **Step 2: Run focused test to verify RED**

Run: `node --test tests/visitorTrackingModel.test.mjs`
Expected: FAIL (`Chatgpt Com` / `Google Search` / raw hostnames returned).

- [ ] **Step 3: Implement AI source rules in `classifyTrafficSource` (`src/utils/visitorTrackingModel.js`)**

Check AI tokens in `utm` (`chatgpt`/`openai` -> `'ChatGPT'`, `perplexity` -> `'Perplexity'`, `claude`/`anthropic` -> `'Claude'`, `gemini`/`bard` -> `'Google Gemini'`, `copilot` -> `'Microsoft Copilot'`, `brave` -> `'Brave Search'`, `duckduckgo` -> `'DuckDuckGo'`) before `utm.includes('google')`, and check the corresponding `host` domains before `host.includes('google.')` and `host.includes('bing.com')`.

- [ ] **Step 4: Run focused test to verify GREEN**

Run: `node --test tests/visitorTrackingModel.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/utils/visitorTrackingModel.js tests/visitorTrackingModel.test.mjs; git commit -m "feat(analytics): classify AI search referrals from ChatGPT, Gemini, Claude, and Perplexity"
```

---

### Task 2: Regional Shipping Policy & `OnlineStore` Entity Schema Upgrade

**Files:**
- Modify: `src/utils/sitePolicy.js:4-21`
- Modify: `src/utils/siteSeo.js:90-175`
- Modify: `tests/siteSeo.test.mjs`
- Modify: `tests/seoArtifacts.test.mjs:460-505`

**Interfaces:**
- Produces: `buildAggregateRatingSummary(reviews?: Array<{rating?: number|string}>): object | null` in `src/utils/siteSeo.js`
- Updates: `buildOrganizationSchema({ reviews }?: { reviews?: Array }): object` in `src/utils/siteSeo.js` (defaults `reviews` to imported `src/data/reviews.json`)
- Updates: `SITE_POLICY.shipping.serviceArea` and `SITE_POLICY.shipping.deliveryEtaFromDispatch` in `src/utils/sitePolicy.js`

- [ ] **Step 1: Write failing policy & organization schema tests in `tests/siteSeo.test.mjs`**

Update `tests/siteSeo.test.mjs` (and matching `serviceArea` regexes in `tests/seoArtifacts.test.mjs` lines 463 & 497) to assert:
- `SITE_POLICY.shipping.serviceArea` equals `'All over South India (Kerala, Tamil Nadu, Karnataka, Telangana, Andhra Pradesh) and major cities across India'`
- `SITE_POLICY.shipping.deliveryEtaFromDispatch` equals:
  ```js
  [
    { area: 'Bangalore', eta: '1-2 days from dispatch' },
    { area: 'Tamil Nadu', eta: '1-2 days from dispatch' },
    { area: 'Kerala & Karnataka', eta: '2-3 days from dispatch' },
    { area: 'South India', eta: '2-3 days from dispatch' },
    { area: 'Major Indian cities', eta: '4-5 days from dispatch' },
  ]
  ```
- `buildOrganizationSchema()` includes:
  - `description` matching `/farm-direct online plant store/i`, `/Coonoor/i`, `/Ooty/i`, `/Nilgiris/i`, `/Kerala, Tamil Nadu, Karnataka/i`, and `/succulents, cacti, and indoor plants/i`
  - `hasMap: 'https://maps.app.goo.gl/h5ziUGAuvC4FZZqn8'`
  - `areaServed` containing `India`, `The Nilgiris, Tamil Nadu`, `@type: 'State'` entries for `'Tamil Nadu'`, `'Kerala'`, `'Karnataka'`, `'Telangana'`, `'Andhra Pradesh'`, and `@type: 'City'` entries including `'Bengaluru'`, `'Chennai'`, `'Kochi'`, `'Thiruvananthapuram'`, `'Kozhikode'`, `'Coimbatore'`, `'Mysuru'`, `'Mangaluru'`, `'Madurai'`, `'Hyderabad'`, `'Mumbai'`, `'Pune'`, `'New Delhi'`, `'Kolkata'`, `'Ahmedabad'`
  - `aggregateRating` populated by default from `reviews.json` (`reviewCount >= 30`, numeric `ratingValue`), and `buildOrganizationSchema({ reviews: [] }).aggregateRating === undefined`
  - `hasShippingService.shippingDestination` listing `{ '@type': 'DefinedRegion', addressCountry: 'IN', addressRegion: 'South India (Tamil Nadu, Kerala, Karnataka, Telangana, Andhra Pradesh)' }` and `{ '@type': 'DefinedRegion', addressCountry: 'IN', name: 'Major cities across India' }`.

- [ ] **Step 2: Run focused tests to verify RED**

Run: `node --test tests/siteSeo.test.mjs tests/seoArtifacts.test.mjs`
Expected: FAIL on old `serviceArea`, missing `hasMap`, `areaServed`, and `aggregateRating`.

- [ ] **Step 3: Implement updates in `src/utils/sitePolicy.js` and `src/utils/siteSeo.js`**

Import `reviewsData` from `../data/reviews.json` with `{ type: 'json' }` in `src/utils/siteSeo.js` (verify Node 22+ / Vite JSON import compatibility; use `with { type: 'json' }` which `vercel.ts` already uses in this repo, and ensure Vite supports it). Implement `buildAggregateRatingSummary(reviews = reviewsData)` returning `null` if no finite positive ratings exist, and wire `buildOrganizationSchema({ reviews = reviewsData } = {})` with `hasMap`, expanded `areaServed`, `shippingDestination`, and conditional `aggregateRating`.

- [ ] **Step 4: Run focused tests to verify GREEN**

Run: `node --test tests/siteSeo.test.mjs tests/seoArtifacts.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/utils/sitePolicy.js src/utils/siteSeo.js tests/siteSeo.test.mjs tests/seoArtifacts.test.mjs; git commit -m "feat(seo): upgrade OnlineStore schema with South India states, metro cities, and AggregateRating"
```

---

### Task 3: HTML Comparison Table Renderer + Flagship & Tri-State Online Store Hubs

**Files:**
- Modify: `src/utils/contentHubs.js`
- Modify: `src/pages/ContentHubPage.jsx:200-235`
- Modify: `scripts/seo/artifacts.mjs:690-715`
- Test: `tests/contentHubs.test.mjs`
- Test: `tests/seoArtifacts.test.mjs`

**Interfaces:**
- Extends `hub.sections[]` in `CONTENT_HUBS` with optional `table: { caption?: string, headers: string[], rows: string[][] }`
- Updates `GUIDE_TOPICS` in `src/utils/contentHubs.js`: `delivery` label `'Delivery & Cities'` with regional terms (`'deliver'`, `'dispatch'`, `'packing'`, `'transit'`, `'shipping'`, `'kerala'`, `'tamil nadu'`, `'karnataka'`, `'south india'`, `'bangalore'`, `'bengaluru'`, `'chennai'`, `'hyderabad'`, `'mumbai'`, `'pune'`, `'delhi'`, `'kolkata'`, `'kochi'`, `'coimbatore'`) and `buying` adding `'store'`, `'gift'`, `'return gift'`
- Updates `estimateContentHubReadMinutes(hub)` and `contentHubTopicText(hub)` to include table caption/headers/rows
- Adds 4 new hubs + upgrades 2 existing hubs in `CONTENT_HUBS`:
  - `best-online-plant-store-south-india`
  - `online-plant-store-kerala`
  - `online-plant-store-tamil-nadu`
  - `online-plant-store-karnataka`
  - Upgrades `plant-delivery-bangalore` and `plant-delivery-chennai` with comparison `table` blocks and cross-links to the new state/flagship hubs

- [ ] **Step 1: Write failing tests for HTML table rendering (including HTML escaping) and the 4 new South India / Tri-State hubs**

In `tests/contentHubs.test.mjs`:
- Assert slugs include `'best-online-plant-store-south-india'`, `'online-plant-store-kerala'`, `'online-plant-store-tamil-nadu'`, `'online-plant-store-karnataka'`.
- Assert each of those 4 hubs plus `'plant-delivery-bangalore'` and `'plant-delivery-chennai'` contains at least one section with a valid `table` (`headers.length >= 3`, `rows.length >= 3`, every row matching `headers.length`).
- Assert `online-plant-store-kerala` mentions Kochi, Thiruvananthapuram, and Kozhikode; `online-plant-store-tamil-nadu` mentions Chennai, Coimbatore, and Madurai; `online-plant-store-karnataka` mentions Bengaluru, Mysuru, and Mangaluru; `best-online-plant-store-south-india` compares farm-direct ₹49+ bare-root shipping against reseller markups/wet-pot rot.
In `tests/seoArtifacts.test.mjs`:
- Pass a hub fixture with `table: { caption: 'Compare A & B', headers: ['Store', 'ETA <Days>'], rows: [['Rosary', '1-2 & bare-root']] }` to `buildStaticContentHubHtml` and assert escaped `<table>`, `<caption>Compare A &amp; B</caption>`, `<th scope="col">ETA &lt;Days&gt;</th>`, and `<td>1-2 &amp; bare-root</td>` appear in static HTML.

- [ ] **Step 2: Run focused tests to verify RED**

Run: `node --test tests/contentHubs.test.mjs tests/seoArtifacts.test.mjs`
Expected: FAIL (missing slugs and missing `<table>` markup).

- [ ] **Step 3: Implement table rendering and author the Flagship + Kerala, Tamil Nadu, Karnataka hubs**

1. In `scripts/seo/artifacts.mjs` (`renderHubSections`), render `section.table` when `Array.isArray(section.table?.headers) && section.table.headers.length > 0`:
   ```html
   <table>
     <caption>...</caption>
     <thead><tr><th scope="col">...</th></tr></thead>
     <tbody><tr><td>...</td></tr></tbody>
   </table>
   ```
   with `escapeHtml()` on every caption, header, and cell.
2. In `src/pages/ContentHubPage.jsx`, render `section.table` after `section.body` / `section.bullets` inside `<div className="mt-4 overflow-x-auto rounded-[20px] border border-[var(--border-color)] bg-[var(--bg-secondary)]">` with semantic `<table>`, optional `<caption>`, `<thead>`, `<th scope="col">`, and `<tbody>`.
3. In `src/utils/contentHubs.js`, update `GUIDE_TOPICS`, `contentHubTopicText`, and `estimateContentHubReadMinutes`, enrich `plant-delivery-bangalore` and `plant-delivery-chennai` with local balcony/monsoon tables, and add `best-online-plant-store-south-india`, `online-plant-store-kerala`, `online-plant-store-tamil-nadu`, and `online-plant-store-karnataka` adhering strictly to all Global Constraints (`metaDescription` 120..165 chars, no `'Rosary Plant House'` in `title`, valid `GUIDE_IMAGE_ASSETS` and `relatedHubSlugs`).

- [ ] **Step 4: Run focused tests to verify GREEN**

Run: `node --test tests/contentHubs.test.mjs tests/seoArtifacts.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/utils/contentHubs.js src/pages/ContentHubPage.jsx scripts/seo/artifacts.mjs tests/contentHubs.test.mjs tests/seoArtifacts.test.mjs; git commit -m "feat(guides): add HTML comparison tables and South India, Kerala, Tamil Nadu, Karnataka store hubs"
```

---

### Task 4: All-India Big-City Metro Hubs & High-Intent Indian Buying Hubs

**Files:**
- Modify: `src/utils/contentHubs.js`
- Test: `tests/contentHubs.test.mjs`

**Interfaces:**
- Consumes: `section.table` schema and `CONTENT_HUBS` conventions from Task 3.
- Produces 7 new content hubs in `CONTENT_HUBS` (bringing total to 27 hubs):
  - `plant-delivery-hyderabad` (Hyderabad & Secunderabad — 2-3 day ETA, 42°C Deccan summer heat & balcony table)
  - `plant-delivery-mumbai` (Mumbai, Navi Mumbai & Thane — 4-5 day bare-root survival, sea-breeze window-grille & heavy SW monsoon table)
  - `plant-delivery-pune` (Pune & Pimpri-Chinchwad — 4-5 day ETA, dry plateau collector Echeveria & terrace table)
  - `plant-delivery-delhi-ncr` (New Delhi, Gurugram, Noida, Ghaziabad, Faridabad — 4-5 day ETA, 12-month 45°C summer loo & 5°C winter fog dormancy table)
  - `plant-delivery-kolkata` (Kolkata — 4-5 day bare-root proof, humid Bengal monsoon gritty-soil table)
  - `vishnu-kamal-kuberakshi-succulents-india` (Lakshmi Kamal vs Vishnu Kamal vs Kuberakshi / Dhan Lakshmi botanical identification & light table)
  - `succulent-return-gifts-india` (Live succulent wedding *Thamboolam* return gifts, housewarming & corporate bulk gifting table across Bengaluru, Chennai, Kochi, Coimbatore, Hyderabad & metros)

- [ ] **Step 1: Write failing tests in `tests/contentHubs.test.mjs` for the 7 new metro & buying hubs**

Assert:
- `CONTENT_HUBS.length >= 27`
- All 7 new slugs exist, each has at least one `section.table` with `headers.length >= 3` and `rows.length >= 3`, and `RELATED_CARE_GUIDE_ALIASES` resolves `'vishnu-kamal'` / `'kuberakshi'` / `'return-gifts'` if referenced.
- Cross-links from `best-online-plant-store-south-india` and `lakshmi-kamal-care-india` connect cleanly into the new metro and auspicious-plant hubs.

- [ ] **Step 2: Run focused test to verify RED**

Run: `node --test tests/contentHubs.test.mjs`
Expected: FAIL (`CONTENT_HUBS.length` is 20, new slugs missing).

- [ ] **Step 3: Author the 7 new metro and buying hubs in `src/utils/contentHubs.js`**

Write genuine, climate-specific horticulture and bare-root transit guidance for each city/topic (no template boilerplate), verify every `metaDescription.length` is `120..165`, ensure no `title` contains `'Rosary Plant House'`, and update `relatedHubSlugs` so all 27 hubs form a connected internal graph.

- [ ] **Step 4: Run focused test to verify GREEN**

Run: `node --test tests/contentHubs.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/utils/contentHubs.js tests/contentHubs.test.mjs; git commit -m "feat(guides): add pan-India metro delivery hubs and Vishnu Kamal / return-gift buying guides"
```

---

### Task 5: Storefront UI & Footer Repositioning (`HomePage.jsx`, `AboutPage.jsx`, `Footer.jsx`)

**Files:**
- Modify: `src/pages/HomePage.jsx`
- Modify: `src/pages/AboutPage.jsx`
- Modify: `src/components/Footer.jsx`
- Test: `tests/siteRoutesSeo.test.mjs`

**Interfaces:**
- Consumes: `buildOrganizationSchema` from `src/utils/siteSeo.js` (Task 2) and hub slugs from `src/utils/contentHubs.js` (Tasks 3 & 4).
- Preserves all existing `tests/siteRoutesSeo.test.mjs` route, asset, and CTA invariants.

- [ ] **Step 1: Write failing storefront positioning & crawl-link tests in `tests/siteRoutesSeo.test.mjs`**

Add tests asserting:
- `src/pages/HomePage.jsx` imports and uses `buildOrganizationSchema` (replacing `@type: 'LocalBusiness'`) and sets `<SEO>` title containing `Best Online Plant Store in South India` and description mentioning `Kerala, Tamil Nadu, Karnataka`.
- `src/pages/HomePage.jsx` exposes crawlable `<Link>` anchors to `/guides/best-online-plant-store-south-india`, `/guides/online-plant-store-kerala`, `/guides/online-plant-store-tamil-nadu`, `/guides/online-plant-store-karnataka`, `/guides/plant-delivery-bangalore`, `/guides/plant-delivery-chennai`, `/guides/plant-delivery-hyderabad`, `/guides/plant-delivery-mumbai`, `/guides/plant-delivery-delhi-ncr`, and `/guides/plant-delivery-kolkata`.
- `src/pages/AboutPage.jsx` `<SEO>` and copy highlight Nilgiris farm-direct delivery across Kerala, Tamil Nadu, Karnataka, and major Indian cities.
- `src/components/Footer.jsx` exposes links to `/guides/best-online-plant-store-south-india`, `/guides/online-plant-store-kerala`, `/guides/online-plant-store-tamil-nadu`, `/guides/online-plant-store-karnataka`, `/guides/plant-delivery-bangalore`, `/guides/plant-delivery-chennai`, `/guides/plant-delivery-hyderabad`, and `/guides/plant-delivery-mumbai` while preserving all existing bottom-bar `footerLinks`.

- [ ] **Step 2: Run focused test to verify RED**

Run: `node --test tests/siteRoutesSeo.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Update `HomePage.jsx`, `AboutPage.jsx`, and `Footer.jsx`**

1. **`src/pages/HomePage.jsx`:**
   - Replace the `LocalBusiness` node in `homeSchema['@graph']` with `buildOrganizationSchema({ reviews: reviewsData })`.
   - Update `<SEO>` title (`Best Online Plant Store in South India | Succulents, Cacti & Indoor Plants from ₹49`) and description (`Farm-direct online plant store for Kerala, Tamil Nadu, Karnataka & major Indian cities. 300+ Nilgiris-grown succulents, cacti & indoor plants starting at ₹49.`).
   - Update hero pill (`Farm-direct online store · Grown in Coonoor`), eyebrow (`Nilgiris Bench · South India & All-India Delivery`), `<h1>` (`Farm-direct succulents & indoor plants, shipped from our Nilgiris bench`), intro card copy (mentioning 1–2 days to Tamil Nadu & Bengaluru, 2–3 days to Kerala & South India, 4–5 days to major Indian cities, packed bare-root), and `STAT_STRIP` (`₹49` Farm-direct from | `1–3 Days` TN, Kerala & Karnataka · Metros 4–5 | `9–9` Grower WhatsApp, daily). Keep `sr-only` `Bringing Nature's Finest...`, hero CTAs, `Browse every plant`, and review section strings intact.
   - Add an Organic-styled **"Delivery across South India & major cities"** section (`rounded-[28px] bg-[var(--bg-secondary)] p-5`) rendering crawlable `<Link>` pills to the flagship South India store guide, Kerala, Tamil Nadu, Karnataka, Bengaluru, Chennai, Hyderabad, Mumbai, Pune, Delhi NCR, and Kolkata hubs.
2. **`src/pages/AboutPage.jsx`:**
   - Update `<SEO>` title/description, `PhotoBanner` eyebrow (`Women-led · Nilgiris Farm-Direct Store`) & `h1` (`Grown in the Nilgiris, delivered across South India & major cities`), and body copy highlighting Coonoor's location at the Tamil Nadu–Kerala–Karnataka tri-junction and 100% bench-grown bare-root shipping across India.
3. **`src/components/Footer.jsx`:**
   - Add a `"South India & Cities"` column (making the grid `sm:grid-cols-5` or grouping cleanly) linking `/guides/best-online-plant-store-south-india`, `/guides/online-plant-store-kerala`, `/guides/online-plant-store-tamil-nadu`, `/guides/online-plant-store-karnataka`, `/guides/plant-delivery-bangalore`, `/guides/plant-delivery-chennai`, `/guides/plant-delivery-hyderabad`, `/guides/plant-delivery-mumbai`, and `/guides/plant-delivery-delhi-ncr`. Keep `footerLinks` unchanged.

- [ ] **Step 4: Run focused test to verify GREEN**

Run: `node --test tests/siteRoutesSeo.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```powershell
git add src/pages/HomePage.jsx src/pages/AboutPage.jsx src/components/Footer.jsx tests/siteRoutesSeo.test.mjs; git commit -m "feat(storefront): pitch farm-direct South India and metro online plant store across Home, About, and Footer"
```

---

### Task 6: AI Crawlers, `llms-full.txt`, Truthful Bare-Root Merchant Feed, Static Home Discovery & IndexNow CLI

**Files:**
- Modify: `scripts/seo/enrichment.mjs:170-190`
- Modify: `scripts/seo/artifacts.mjs`
- Modify: `scripts/generate-seo-artifacts.js`
- Create: `scripts/seo/indexnow.mjs`
- Modify: `src/data/products.json`
- Modify: `package.json`
- Modify: `tests/seoArtifacts.test.mjs`
- Create: `tests/indexNow.test.mjs`
- Regenerate: `public/robots.txt`, `public/llms.txt`, `public/llms-full.txt`, `public/sitemap.xml`, `public/google-merchant-feed.tsv`, `public/product-seo-index.json`

**Interfaces:**
- Produces: `buildLlmsFullTxt(products, { baseUrl }?): string` in `scripts/seo/artifacts.mjs`
- Updates: `buildRobotsTxt`, `buildLlmsTxt`, `buildMerchantFeedTsv`, `getPublicPageConfig('home')` in `scripts/seo/artifacts.mjs`
- Produces: `extractSitemapUrls(xml: string): string[]`, `buildIndexNowPayload({ host, key, keyLocation, urlList }): object`, and `submitIndexNow({ sitemapPath, key, host, baseUrl, dryRun, fetchImpl }): Promise<object>` in `scripts/seo/indexnow.mjs`
- Adds npm script `"seo:indexnow": "node scripts/seo/indexnow.mjs"` in `package.json`

- [ ] **Step 1: Write failing tests in `tests/seoArtifacts.test.mjs` and `tests/indexNow.test.mjs`**

1. In `tests/seoArtifacts.test.mjs`:
   - Update line 161 (`Excel enrichment strips workflow wording`) to expect `/bare-root/i` and `/Nilgiris|Coonoor/i` instead of `/decorative potted succulent/i`.
   - Update line 461 (`static public pages` -> `home`) `<title>` pattern to `/<title>Best Online Plant Store in South India \| Succulents, Cacti &amp; Indoor Plants from ₹49 \| Rosary Plant House<\/title>/`, and assert static `home` HTML links all 27 guides including `/guides/best-online-plant-store-south-india`, `/guides/online-plant-store-kerala`, `/guides/plant-delivery-chennai`, and `/guides/plant-delivery-delhi-ncr`.
   - Update `robots.txt` test to assert `Claude-SearchBot`, `Claude-User`, `Perplexity-User`, `Applebot-Extended`, and `Meta-ExternalAgent` are also explicitly allowed.
   - Assert `buildLlmsTxt` includes `South India`, `Kerala`, `Tamil Nadu`, `Karnataka`, `https://rosaryplanthouse.com/llms-full.txt`, and `Claude-SearchBot`.
   - Add a test for `buildLlmsFullTxt` verifying it lists more than 40 indexable products (e.g., 65 fixture products -> all 65 canonical `/plant/` URLs + INR prices + botanical/care notes appear).
   - Add a test for `buildMerchantFeedTsv` verifying:
     - header includes `google_product_category` (`Home & Garden > Plants > Live Plants` in rows)
     - `parseMerchantFeedTsv(feed)` still round-trips `id`, `salesPrice`, `available`, `imageUrl`, `schema.sku`, `merchant.title`
     - `"Jade Plant Plant"` is deduplicated to `"Jade Plant"` and any `"is a decorative potted ..."` product description is sanitized to truthful bare-root Nilgiris wording.
2. Create `tests/indexNow.test.mjs`:
   - Test `extractSitemapUrls` extracts all `<loc>` URLs cleanly and deduplicates them.
   - Test `buildIndexNowPayload` produces `{ host: 'rosaryplanthouse.com', key, keyLocation: 'https://rosaryplanthouse.com/<key>.txt', urlList }`.
   - Test `submitIndexNow({ dryRun: true })` invokes zero `fetchImpl` network calls and returns `{ dryRun: true, urlCount }`, while `submitIndexNow({ dryRun: false, fetchImpl: mockFetch })` sends a `POST` with `application/json` to `https://api.indexnow.org/indexnow`.

- [ ] **Step 2: Run focused tests to verify RED**

Run: `node --test tests/seoArtifacts.test.mjs tests/indexNow.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Implement enrichment, artifact, `products.json`, and `IndexNow` upgrades**

1. **`scripts/seo/enrichment.mjs` (`buildSafeMerchantDescription`):** Replace `"is a decorative potted ${label}"` with `"is a nursery-grown live ${label} from Coonoor (The Nilgiris), packed bare-root for safe delivery across India"` (preserving specific light/drainage clauses per cactus/succulent/foliage/container type).
2. **`src/data/products.json`:** Replace the 141 `"is a decorative potted ..."` `merchant.description` strings with the matching truthful bare-root Nilgiris phrasing (never touching protected storefront fields or valid custom descriptions), and normalize any `"Plant Plant"` `merchant.title` / `careGuide.seoProductName`.
3. **`scripts/seo/artifacts.mjs`:**
   - Add `Claude-SearchBot`, `Claude-User`, `Perplexity-User`, `Applebot-Extended`, and `Meta-ExternalAgent` to `buildRobotsTxt`.
   - Normalize merchant/display titles in `buildMerchantFeedTsv` (`replace(/\bPlant\s+Plant\b/gi, 'Plant')`), sanitize any residual `/\bis a decorative potted\b/i` description text to `"is a nursery-grown live"`, and append column `google_product_category` with value `'Home & Garden > Plants > Live Plants'`.
   - Upgrade `buildLlmsTxt` with the farm-direct South India (Kerala, Tamil Nadu, Karnataka) & pan-India metro store summary, full category list, all 27 guide links, link to `${publicBase}/llms-full.txt`, and updated crawler notes.
   - Export `buildLlmsFullTxt(products, { baseUrl } = {})` listing every `productIsPublic` item with display name, scientific name (if present), category, INR price (if present), watering/sunlight, South/North India growing notes, and canonical URL, plus every `CONTENT_HUBS` summary.
   - In `getPublicPageConfig('home')`, update `title` to ``Best Online Plant Store in South India | Succulents, Cacti & Indoor Plants from ₹49 | ${SITE_NAME}``, update `description` and `<h1>` while keeping the two existing `<img>` tags intact, pass `{ reviews }` into `buildOrganizationSchema({ reviews })`, and call `renderContentHubLinks(CONTENT_HUBS, CONTENT_HUBS.length)` so all 27 guides are linked on static `/`.
4. **`scripts/generate-seo-artifacts.js`:** Write `llms-full.txt` alongside `llms.txt` in both `writePublicArtifacts` and `writeDistArtifacts`.
5. **`scripts/seo/indexnow.mjs` & `package.json`:** Implement `extractSitemapUrls`, `buildIndexNowPayload`, `submitIndexNow`, and CLI flags (`--dry-run`, `--write-key`), guarded by `import.meta.url` entrypoint check so importing in tests has zero side effects. Add `"seo:indexnow": "node scripts/seo/indexnow.mjs"` to `package.json`.
6. Regenerate public SEO artifacts: run `node scripts/generate-seo-artifacts.js --public-only`.

- [ ] **Step 4: Run focused tests and full verification suite to verify GREEN**

Run: `node --test tests/seoArtifacts.test.mjs tests/indexNow.test.mjs`
Expected: PASS.

Run: `npm test; npm run lint; npm run build; node scripts/seo/indexnow.mjs --dry-run`
Expected: 0 test failures, 0 lint errors, clean Vite + static dist artifact generation (`27 guide pages`), and clean IndexNow dry-run summary.

- [ ] **Step 5: Commit**

```powershell
git add scripts/seo/enrichment.mjs scripts/seo/artifacts.mjs scripts/generate-seo-artifacts.js scripts/seo/indexnow.mjs src/data/products.json package.json public/robots.txt public/llms.txt public/llms-full.txt public/sitemap.xml public/google-merchant-feed.tsv public/product-seo-index.json tests/seoArtifacts.test.mjs tests/indexNow.test.mjs; git commit -m "feat(seo): add AI crawler rules, llms-full.txt, bare-root Merchant feed, full guide discovery, and IndexNow CLI"
```
