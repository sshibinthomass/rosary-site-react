# South India & Pan-India Metro Online Plant Store (SEO + GEO) Design

## Intent & Why

Rosary Plant House has strong technical SEO foundations (static HTML prerendering for 313 verified varieties, JSON-LD schemas, `llms.txt`, and 1,069 Google AI Overview impressions in 90 days), yet 55% of organic clicks are navigational brand searches and 60% of sitemap URLs have zero impressions. Across Google, Gemini, ChatGPT, Claude, and Perplexity, the site currently describes itself as *"a small nursery in Coonoor"* rather than **South India's premier farm-direct online plant store**.

Because Coonoor (The Nilgiris, 1,850m elevation) sits directly at the **Tamil Nadu – Kerala – Karnataka tri-junction**, Rosary Plant House delivers bench-grown, zero-resale plants in **1–2 days to Tamil Nadu and Bengaluru**, **2–3 days across Kerala, Karnataka, and wider South India**, and **4–5 days to major cities across India** using **dry bare-root tissue and cotton packing** that prevents the wet-soil fungal rot and 2×–4× middleman markups common on national mega-stores (*Ugaoo, Nurserylive*).

This project repositions Rosary Plant House across visible storefront copy, structured schemas, product feeds, AI crawler indexes, analytics attribution, and regional/commercial content hubs so Google, Gemini, ChatGPT, Claude, and Perplexity consistently surface and cite Rosary Plant House for shoppers across **Kerala, Tamil Nadu, Karnataka, South India, and all major Indian cities**.

---

## Goals, Non-Goals & Anti-Goals

### Goals
1. **Commercial Online Store Positioning (Option A):** Reframe visible copy and metadata on `HomePage.jsx`, `AboutPage.jsx`, `Footer.jsx`, `sitePolicy.js`, `siteSeo.js`, and static prerendered pages around South India's farm-direct online plant store (Nilgiris bench-grown, ₹49+ grower-direct pricing, express Tri-State delivery to Kerala, Tamil Nadu, and Karnataka, and bare-root safe delivery to major Indian cities) while preserving the Organic UI design system and existing navigation/checkout flows.
2. **Full Crawl & AI Engine Discovery:**
   - Expose all care, state, metro, and buying guides in static `/` HTML and surface regional store/city links on `HomePage.jsx` and `Footer.jsx`.
   - Explicitly allow `Claude-SearchBot`, `Claude-User`, `Perplexity-User`, `Applebot-Extended`, and `Meta-ExternalAgent` alongside existing crawlers in `robots.txt`.
   - Upgrade `llms.txt` with the new positioning + regional delivery matrix, and generate `/llms-full.txt` listing all indexable public varieties with botanical/common names, INR pricing, care attributes, and canonical URLs.
   - Provide an `IndexNow` submission CLI (`npm run seo:indexnow` with `--dry-run` support and optional key file generation) to push sitemap URLs to Bing, ChatGPT Search, and Perplexity.
3. **Truthful Bare-Root Merchant Feed & Rich `OnlineStore` Schema:**
   - Upgrade `buildOrganizationSchema()` (and `HomePage.jsx`'s schema) to `OnlineStore` with `hasMap`, `AggregateRating` computed from `src/data/reviews.json`, and explicit `areaServed` coverage for India, The Nilgiris, **Tamil Nadu, Kerala, Karnataka, Telangana, Andhra Pradesh**, and 15+ major Indian cities.
   - Replace misleading `"decorative potted"` fallback descriptions in `scripts/seo/enrichment.mjs`, `src/data/products.json`, and `public/google-merchant-feed.tsv` with truthful **Nilgiris nursery-grown, bare-root shipped** descriptions, deduplicate repeated `"Plant Plant"` merchant titles, and add `google_product_category` (`Home & Garden > Plants > Live Plants`).
4. **Native HTML Comparison Tables + Tri-State & Metro Content Hubs:**
   - Extend `CONTENT_HUBS` section rendering in `ContentHubPage.jsx` and `buildStaticContentHubHtml()` (`scripts/seo/artifacts.mjs`) to support semantic HTML `<table>` comparisons (`caption`, `headers`, `rows`), plus a `Delivery & States` topic filter chip on `/guides`.
   - Upgrade `plant-delivery-bangalore` and `plant-delivery-chennai` with structured tables and publish **11 new high-depth guides**:
     - **Flagship & Tri-State Store Hubs (4):** `best-online-plant-store-south-india`, `online-plant-store-kerala`, `online-plant-store-tamil-nadu`, `online-plant-store-karnataka`
     - **Pan-India Big-City Metro Hubs (5):** `plant-delivery-hyderabad`, `plant-delivery-mumbai`, `plant-delivery-pune`, `plant-delivery-delhi-ncr`, `plant-delivery-kolkata`
     - **High-Intent Indian Buying Hubs (2):** `vishnu-kamal-kuberakshi-succulents-india`, `succulent-return-gifts-india`
5. **AI Search Traffic Attribution:** Classify referrals and UTMs from `ChatGPT`, `Google Gemini`, `Claude`, `Perplexity`, `Microsoft Copilot`, `Brave Search`, and `DuckDuckGo` in `src/utils/visitorTrackingModel.js` (checking `gemini.google.com` before generic `google.` matching).

### Non-Goals
- No changes to cart, checkout, Firebase Firestore rules, admin order workflows, or product canonical URL formats (`/plant/<id>-<slug>/`).
- No new npm dependencies.
- No automated live HTTP calls during `npm test` or `npm run build` (`IndexNow` network submission runs only when explicitly invoked via `npm run seo:indexnow` without `--dry-run`).

### Anti-Goals (Failure Modes to Prevent)
- **Thin city doorway pages:** Every state and metro hub must contain climate-specific horticulture guidance (temperature, monsoon pattern, balcony/verandah micro-environment), structured HTML comparison tables, realistic courier ETAs, and filtered live product matches—never find-and-replace city name templates.
- **Invented shipping promises or fake reviews:** Keep ETAs faithful to verified nursery operations (`1-2 days` for Bangalore & Tamil Nadu; `2-3 days` for Kerala, Karnataka & South India; `4-5 days` for other serviceable major Indian cities; Monday & Wednesday dispatch; no COD). Compute `AggregateRating` strictly from real entries in `src/data/reviews.json`.
- **Breaking existing storefront UX or route tests:** Preserve the Organic design tokens, hero actions (`Shop all plants`, `Care guides`, `Customer reviews`), `Browse every plant` tile, review marquee hooks, and separate `/shop` vs `/` routing tested in `tests/siteRoutesSeo.test.mjs`.

---

## Approaches Considered

### Approach 1 (Selected): Extend the Unified `/guides/*` Content Hub & Static Prerender Pipeline
Keep all state, metro, and commercial buying hubs inside `CONTENT_HUBS` (`src/utils/contentHubs.js`), rendered identically by `ContentHubPage.jsx` (client hydration) and `buildStaticContentHubHtml()` (`scripts/seo/artifacts.mjs` static HTML), while upgrading visible copy/links on `HomePage.jsx`, `AboutPage.jsx`, and `Footer.jsx`, enriching `siteSeo.js` / `enrichment.mjs` / `artifacts.mjs`, adding `scripts/seo/indexnow.mjs`, and updating `visitorTrackingModel.js`.
- **Pros:** Zero duplicate routing or `vercel.ts` rewrite complexity; automatic inclusion in `sitemap.xml`, `llms.txt`, `Article` + `FAQPage` + `ItemList` + `BreadcrumbList` JSON-LD, and live bench product matching.
- **Cons:** Regional pages live under `/guides/<slug>` rather than root `/<city>` paths (negligible SEO/GEO difference compared to internal link depth and table structure).

### Approach 2 (Rejected): Separate `/delivery/:regionSlug` Router & Prerender Tree
Introduce a parallel `/delivery/*` route, React page component, `dist/delivery/*` generator, and Vercel rules.
- **Why rejected:** Duplicates `ContentHubPage`, `GuidesPage`, `artifacts.mjs`, and route tests without adding search or AI citation value.

---

## Detailed Design & Interfaces

### 1. Policy, `OnlineStore` Schema & Storefront Repositioning
- **`src/utils/sitePolicy.js`:**
  - `SITE_POLICY.shipping.serviceArea`: `'All over South India (Kerala, Tamil Nadu, Karnataka, Telangana, Andhra Pradesh) and major cities across India'`
  - `SITE_POLICY.shipping.deliveryEtaFromDispatch`:
    1. `{ area: 'Tamil Nadu', eta: '1-2 days from dispatch' }`
    2. `{ area: 'Bengaluru & Mysuru (Karnataka)', eta: '1-2 days from dispatch' }`
    3. `{ area: 'Kerala & Rest of Karnataka', eta: '2-3 days from dispatch' }`
    4. `{ area: 'South India (Hyderabad, Vizag & region)', eta: '2-3 days from dispatch' }`
    5. `{ area: 'Major Indian cities (Mumbai, Pune, Delhi NCR, Kolkata, Ahmedabad)', eta: '4-5 days from dispatch' }`
- **`src/utils/siteSeo.js`:**
  - `buildAggregateRatingSummary(reviews = [])`: computes `{ '@type': 'AggregateRating', ratingValue, reviewCount, bestRating: '5', worstRating: '1' }` from rated items (returns `null` when `reviews` is empty). Importing `src/data/reviews.json` as the default fallback (or accepting `reviews` parameter) keeps `buildOrganizationSchema()` backward-compatible with zero-arg callers.
  - `buildOrganizationSchema({ reviews } = {})`:
    - Retains `@type: 'OnlineStore'`, `additionalType: 'https://schema.org/GardenStore'`, `@id: 'https://rosaryplanthouse.com/#organization'`.
    - `description`: `'Rosary Plant House is South India’s farm-direct online plant store and Coonoor & Ooty (The Nilgiris) grower nursery, shipping 300+ succulents, cacti, and indoor plants across Kerala, Tamil Nadu, Karnataka, and major cities in India.'`
    - `hasMap`: `'https://maps.app.goo.gl/h5ziUGAuvC4FZZqn8'`
    - `areaServed`: `Country` (`India`), `AdministrativeArea` (`The Nilgiris, Tamil Nadu`), `State` entries (`Tamil Nadu`, `Kerala`, `Karnataka`, `Telangana`, `Andhra Pradesh`), and `City` entries (`Bengaluru`, `Chennai`, `Kochi`, `Thiruvananthapuram`, `Kozhikode`, `Coimbatore`, `Mysuru`, `Mangaluru`, `Madurai`, `Hyderabad`, `Mumbai`, `Pune`, `New Delhi`, `Kolkata`, `Ahmedabad`).
    - Attaches `aggregateRating` when reviews are present.
    - Updates `hasShippingService.shippingDestination` to list `South India (Tamil Nadu, Kerala, Karnataka, Telangana, Andhra Pradesh)` and `Major cities across India`.
- **`src/pages/HomePage.jsx`:**
  - `<SEO>` title: `'Best Online Plant Store in South India | Succulents, Cacti & Indoor Plants from ₹49'`; description highlights farm-direct Nilgiris bench growing, ₹49+ pricing, 1–3 day delivery across Tamil Nadu, Karnataka & Kerala, and bare-root shipping to major Indian cities.
  - Replaces inline `LocalBusiness` in `homeSchema` with `buildOrganizationSchema({ reviews: reviewsData })` inside `@graph` alongside the `WebPage` node.
  - Updates hero badge (`Farm-direct online store · Grown in Coonoor`), eyebrow (`Nilgiris Bench · South India & All-India Delivery`), `<h1>` (`Farm-direct succulents & indoor plants, shipped from our Nilgiris bench`), intro card copy, and `STAT_STRIP` (`₹49` / `1–3 Days` TN, Kerala & Karnataka · Metros 4–5 / `9–9` Grower WhatsApp, daily), keeping required hero links (`Shop all plants`, `Care guides`, `Customer reviews`), `sr-only` hook (`Bringing Nature's Finest...`), `Browse every plant` tile, and review hooks (`What Our Customers Say`, `Watch Stories Reviews`) intact.
  - Adds a compact **"Delivery across South India & major cities"** section on `HomePage.jsx` with crawlable `<Link>` pills to `/guides/best-online-plant-store-south-india`, `/guides/online-plant-store-kerala`, `/guides/online-plant-store-tamil-nadu`, `/guides/online-plant-store-karnataka`, `/guides/plant-delivery-bangalore`, `/guides/plant-delivery-chennai`, `/guides/plant-delivery-hyderabad`, `/guides/plant-delivery-mumbai`, `/guides/plant-delivery-pune`, `/guides/plant-delivery-delhi-ncr`, and `/guides/plant-delivery-kolkata`.
- **`src/pages/AboutPage.jsx`:**
  - Updates `<SEO>`, `PhotoBanner` `h1` (`Grown in the Nilgiris, delivered across South India & major cities`), and narrative paragraphs to emphasize Coonoor's position at the Tamil Nadu–Kerala–Karnataka border, 100% bench-propagated plants (no wholesale resales), and bare-root safe delivery across India.
- **`src/components/Footer.jsx`:**
  - Preserves existing bottom-bar `footerLinks` and 4-column layout, adding a dedicated **"South India & Cities"** (or expanding `Ordering` / `Delivery` links) block exposing crawlable `<NavLink>` entries to the flagship South India pillar, Kerala, Tamil Nadu, Karnataka, Bengaluru, Chennai, Hyderabad, Mumbai, and Delhi NCR guides.

### 2. HTML Comparison Tables & 27 Content Hubs (`src/utils/contentHubs.js`, `src/pages/ContentHubPage.jsx`, `scripts/seo/artifacts.mjs`)
- **Section Table Data Shape:**
  - Each `hub.sections[]` entry may optionally include `table: { caption?: string, headers: string[], rows: string[][] }`.
  - `ContentHubPage.jsx` renders `section.table` inside an accessible horizontally scrollable card (`overflow-x-auto rounded-[20px] border border-[var(--border-color)] bg-[var(--bg-secondary)]`) with `<table>`, optional `<caption>`, `<thead>`, `<th scope="col">`, and `<tbody>`.
  - `renderHubSections(hub)` in `scripts/seo/artifacts.mjs` emits matching escaped static `<table>` HTML (`<caption>`, `<thead>`, `<tbody>`) so non-JS AI crawlers extract structured comparisons directly.
  - `estimateContentHubReadMinutes(hub)` includes table captions, headers, and cells in its word count.
  - `GUIDE_TOPICS` updates/adds regional matching terms (`kerala`, `tamil nadu`, `karnataka`, `south india`, `bangalore`, `chennai`, `hyderabad`, `mumbai`, `pune`, `delhi`, `kolkata`, `kochi`, `coimbatore`) under the `delivery` topic (`label: 'Delivery & Cities'`) and `gift` / `return gift` under `buying`.
- **Content Quality Constraints (enforced on all 27 hubs):**
  - Unique `[a-z0-9-]+` slug; `title` omits `'Rosary Plant House'`; `metaDescription` length `120..165` chars; `intro` length `>= 140` chars; `>= 3` sections; `>= 3` FAQs; valid `GUIDE_IMAGE_ASSETS` path with `>= 45`-char descriptive `imageAlt`; every `relatedHubSlugs` entry resolves to an existing hub; at least 1 structured comparison `table` on every regional store, metro delivery, and comparison/buying hub.
- **Hub Roster Additions & Upgrades:**
  - Upgrade `plant-delivery-bangalore` and `plant-delivery-chennai` with micro-climate/neighborhood tables and cross-links to `online-plant-store-karnataka` / `online-plant-store-tamil-nadu` / `best-online-plant-store-south-india`.
  - Add 11 new hubs:
    1. `best-online-plant-store-south-india`
    2. `online-plant-store-kerala` (Kochi, Thiruvananthapuram, Kozhikode, Thrissur, Kottayam, Palakkad, Malappuram, Kannur, Kollam)
    3. `online-plant-store-tamil-nadu` (Chennai, Coimbatore, Madurai, Trichy, Salem, Tiruppur, Erode, Vellore, Tirunelveli)
    4. `online-plant-store-karnataka` (Bengaluru, Mysuru, Mangaluru, Udupi, Hubballi-Dharwad, Belagavi)
    5. `plant-delivery-hyderabad` (Hyderabad & Secunderabad — Deccan heat & balcony picks)
    6. `plant-delivery-mumbai` (Mumbai, Navi Mumbai & Thane — sea-breeze flats, window grilles & monsoon care)
    7. `plant-delivery-pune` (Pune — dry plateau collector Echeveria & terrace succulent hub)
    8. `plant-delivery-delhi-ncr` (Delhi, Gurugram, Noida — 12-month 45°C summer / 5°C winter dormancy calendar table)
    9. `plant-delivery-kolkata` (Kolkata — humid monsoon gritty mix & verified 3–4 day bare-root transit care)
    10. `vishnu-kamal-kuberakshi-succulents-india` (Lakshmi Kamal vs Vishnu Kamal vs Kuberakshi / Dhan Lakshmi botanical table)
    11. `succulent-return-gifts-india` (Wedding *Thamboolam* return gifts, housewarming & corporate bulk gifting across South India & metros)

### 3. Static Discovery, AI Crawlers, `llms-full.txt`, Merchant Feed & IndexNow
- **`buildRobotsTxt` (`scripts/seo/artifacts.mjs`):** Allow `*`, `OAI-SearchBot`, `GPTBot`, `ChatGPT-User`, `Google-Extended`, `PerplexityBot`, `Perplexity-User`, `ClaudeBot`, `Claude-SearchBot`, `Claude-User`, `Applebot-Extended`, `Meta-ExternalAgent`.
- **`buildLlmsTxt` & `buildLlmsFullTxt` (`scripts/seo/artifacts.mjs` + `scripts/generate-seo-artifacts.js`):**
  - `buildLlmsTxt`: updates brand summary to the South India (KL, TN, KA) & pan-India metro farm-direct online store pitch, lists `SITE_POLICY` state/metro ETAs, links `/llms-full.txt`, lists all categories, all 27 care & regional hubs, and 40 featured products.
  - `buildLlmsFullTxt`: outputs a complete Markdown reference of all public indexable products (`id`, display name, botanical name, category, INR price when present, watering, sunlight, South/North India notes, canonical URL) plus all 27 guide summaries, written to both `public/llms-full.txt` and `dist/llms-full.txt`.
- **Static Public Pages (`getPublicPageConfig` in `scripts/seo/artifacts.mjs`):**
  - `home`: updates `<title>` to `Best Online Plant Store in South India | Succulents, Cacti & Indoor Plants from ₹49 | Rosary Plant House`, updates `<h1>` and intro while preserving required hero and browse-all `<img>` markup, renders **all** `CONTENT_HUBS` (`renderContentHubLinks(CONTENT_HUBS, CONTENT_HUBS.length)`) and **all** categories so zero guides are orphaned beyond hop 1, and emits `buildOrganizationSchema({ reviews })` with `AggregateRating`.
  - `about`, `shop`, `contact`, `policies`: inherit the upgraded `buildOrganizationSchema({ reviews })`.
- **Merchant Feed & Bare-Root Descriptions (`scripts/seo/enrichment.mjs`, `scripts/seo/artifacts.mjs`, `src/data/products.json`):**
  - Update `buildSafeMerchantDescription` in `scripts/seo/enrichment.mjs` from `"is a decorative potted ${label}"` to `"is a nursery-grown live ${label} from Coonoor (The Nilgiris), packed bare-root for safe delivery across India"` (tailored per cactus/succulent/foliage/container group).
  - Clean the existing 141 `"is a decorative potted ..."` `merchant.description` strings in `src/data/products.json` using the same truthful bare-root wording.
  - In `buildMerchantFeedTsv` (`scripts/seo/artifacts.mjs`), normalize accidental `"Plant Plant"` suffixes in display/merchant titles, replace any residual `"decorative potted"` description text, and append `google_product_category` (`Home & Garden > Plants > Live Plants`) as an additional TSV column while keeping the first 12 columns in identical order. Re-run `generate-seo-artifacts.js --public-only` so `public/google-merchant-feed.tsv`, `public/sitemap.xml`, `public/robots.txt`, `public/llms.txt`, and `public/llms-full.txt` are fresh and consistent.
- **IndexNow Submission CLI (`scripts/seo/indexnow.mjs` + `package.json`):**
  - Export pure helpers `extractSitemapUrls(xml)` and `buildIndexNowPayload({ host, key, keyLocation, urlList })` plus a CLI entrypoint `npm run seo:indexnow` supporting `--dry-run` (prints payload summary without network I/O) and live `POST https://api.indexnow.org/indexnow` when `INDEXNOW_KEY` is configured in `.env.local` (writing `public/<key>.txt` / `dist/<key>.txt` when `--write-key` is passed).

### 4. AI Referral Classification (`src/utils/visitorTrackingModel.js`)
- Update `classifyTrafficSource({ referrer, utmSource, currentOrigin })`:
  - Check AI UTMs and hostnames before generic search host rules:
    - `chatgpt` / `openai` / `chatgpt.com` / `chat.openai.com` → `'ChatGPT'`
    - `perplexity` / `perplexity.ai` → `'Perplexity'`
    - `claude` / `anthropic` / `claude.ai` → `'Claude'`
    - `gemini` / `bard` / `gemini.google.com` / `bard.google.com` → `'Google Gemini'` (must precede `host.includes('google.')`)
    - `copilot` / `copilot.microsoft.com` / `edgeservices.bing.com` → `'Microsoft Copilot'` (must precede `host.includes('bing.com')`)
    - `brave` / `search.brave.com` → `'Brave Search'`
    - `duckduckgo` / `duckduckgo.com` → `'DuckDuckGo'`

---

## Verification

- Update and expand unit tests across `tests/siteSeo.test.mjs`, `tests/contentHubs.test.mjs`, `tests/seoArtifacts.test.mjs`, `tests/siteRoutesSeo.test.mjs`, `tests/visitorTrackingModel.test.mjs`, and a new `tests/indexNow.test.mjs`.
- Run `npm test`, `npm run lint`, and `npm run build` (which runs `prebuild` artifact generation + `seo:image-audit` + `vite build` + `--dist` static HTML generation) and verify 0 errors and valid static HTML/JSON-LD output in `dist/`.
