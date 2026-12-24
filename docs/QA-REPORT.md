# QA Report — Explore World Template v1.0.0

Automated verification of the packaged template as a buyer receives it: opened straight from disk over `file://` (no web server, no internet access) and served over HTTP like a static host, including a GitHub Pages-style project sub-path.

| | |
| --- | --- |
| **Result** | **131 / 131 checks passed** (0 failed) |
| **Run timestamp** | 2026-12-24T18:25:24.275Z |
| **Duration** | 238.2 seconds |
| **Machine report** | [`../screenshots/qa-report.json`](../screenshots/qa-report.json) (`generatedAt`, `durationSeconds`, `total`, `passed`, `failed`, `results[]`) |
| **Command** | `node scripts/qa-file.mjs` (or `npm run test:file`) |
| **Test file** | `scripts/qa-file.mjs` + zero-dependency CDP harness `scripts/qa-harness.mjs` |

### Environment

- Windows, Node.js `v26.13.1`
- Google Chrome `159.0.8154.113`, launched headless (`--headless=new --disable-gpu`) with a throw-away profile per pass
- Page opened via `file:///…/Explore World/index.html`
- Viewports: desktop `1296×886`, reduced-motion `1296×886`, mobile `390×844` @ DPR 2, tablet `768×1024`
- No Playwright / Puppeteer / extra npm packages; the suite talks to Chrome over the DevTools Protocol using Node's built-in `WebSocket` and `fetch`

---

## 1. What was tested

The suite is split into seven passes. It never contacts a real third-party service: form endpoint behaviour is tested on a **temporary copy** of the project with a custom `js/config.js`, using CDP request interception to mock an HTTPS endpoint at `https://forms.example.test/*`. The static-hosting pass serves the real project folder from a throw-away local Node HTTP server on `127.0.0.1`.

### 1.1 Static packaging — 13 / 13 passed

- Required deliverable files exist (`index.html`, `favicon.ico`, `js/config.js`, `css/*`, `assets/app.bundle.js`, `vendor/fonts/fonts.css`, `server.mjs`, `package.json`, all docs, QA/build scripts, OG card).
- `index.html` has no remote URLs; loads `js/config.js` before `assets/app.bundle.js`; includes `<noscript>`, viewport meta, Open Graph + Twitter meta.
- Every local file referenced by `index.html` exists.
- Every image/favicon path in `js/config.js` exists (19 referenced assets; 20 files in `assets/images/`).
- Portfolio, services and stories contain all required fields.
- All 22 `@font-face` files referenced by `vendor/fonts/fonts.css` exist locally.
- `css/site.css` and `css/tokens.css` contain no remote URLs or `@import`s.
- `assets/app.bundle.js` is built (3.46 MB) and free of legacy CDN references.
- Shipped config has no live form endpoints and no obvious secret patterns (`sk_live_`, `sk_test_`, AWS key IDs, private-key blocks).
- Legacy build/reference artifacts are absent from the deliverable.

### 1.2 Desktop pass, default config (`file://`, 1296×886) — 66 / 66 passed

**Boot, branding, metadata**
- `document.title`, meta description, Open Graph/Twitter tags, `theme-color` and favicon come from `js/config.js`.
- `<html lang>` and the `dark` class follow config; `--primary` CSS variable applied from `theme.primary`.
- All seven sections render (`home`, `destinations`, `experiences`, `about`, `inspiration`, `contact`, `newsletter`); header and footer landmarks render.
- Single `<h1>` matches the hero title composed from `hero.titleLead`, `hero.titleAccent`, `hero.titleTail`.
- Header brand + accent word render; nav items match `config.nav`.
- The three local stylesheets plus the runtime inline stylesheet are applied; Cormorant Garamond, Manrope and JetBrains Mono all load.

**3D hero and motion**
- Three.js globe canvas mounts with WebGL and halo (`three.js r187`, 1108×1108 backing canvas); procedural starfield canvas mounts (1296×886).
- Starfield twinkles under normal motion (3414 pixels changed in 0.7 s); globe and rim render and animate (frame crop reviewed).
- Every scroll-reveal element becomes visible after scrolling through the page.
- Every rendered image loads locally (21 images across the DOM, no broken image).

**Layout & basics**
- No horizontal overflow at desktop width (`scrollWidth − innerWidth = 0`).
- Accessibility sanity check: zero nameless buttons, zero unlabelled form fields, zero images without `alt`, zero duplicate IDs, zero empty links.
- Default page makes no remote requests (36 local requests) and no failed requests.
- Console clean except one benign `THREE.Clock` deprecation notice (allowed explicitly); zero uncaught exceptions.

**Navigation, scroll-spy and CTAs**
- Hero primary CTA → Destinations; hero secondary CTA → Experiences; hero scroll cue → Destinations; header “Plan a Trip” → Destinations.
- Header nav scrolls to Destinations, Experiences, About Us, Contact; scroll-spy highlights each active item; header brand/Home returns to top.
- Footer navigation links scroll back to sections.

**Destinations, filters and modals**
- Filter chips and counts derive from `portfolio` regions (`All destinations 6 | Europe 2 | Asia 2 | Middle East 1 | Indian Ocean 1`).
- Six cards render by default; count line matches `destinations.countLabel`.
- Europe → Swiss Alps, Santorini; Asia → Bali, Japan; Middle East → Dubai; Indian Ocean → Maldives; `aria-pressed` updates; “All destinations” restores all six.
- “Explore” opens a destination modal with country, coords, description, best time, ideal stay, highlights, note and CTA; closes with its Close button and with Escape; CTA closes the modal and scrolls to Contact.

**Trip search**
- Empty destination → “Choose a destination”; missing date → “Pick a travel date”; past date → “Date must be in the future”.
- Traveler stepper updates guest count; valid search opens the trip-idea modal with destination, date, travellers, note and CTA; modal closes.

**Experiences, About, Journal**
- All five experiences render; the first is open by default; clicking another switches the accordion and shows its tagline, description, places and image; CTA scrolls to Destinations.
- About renders every configured point, quote, quote label, image and `imageAlt`.
- Journal lists every configured story; first is the large feature; opening a story shows category, read time, excerpt and all body paragraphs; Close button and Escape both close; second story opens.

**Contact & newsletter (default, unconfigured)**
- Contact labels, privacy note and submit label come from config; four contact channels show email, phone, studio address and hours; interest suggestions come from `services.items`.
- Empty submit shows inline errors and sends nothing; malformed email and short message are caught.
- With `endpoint: ""` the contact form shows its honest “not connected yet” message (`role=alert`), keeps the visitor's input, and editing clears the stale status.
- Newsletter: empty submit asks for an email; invalid email rejected; unconfigured endpoint shows honest “not connected yet” and keeps the email; editing clears the stale status.
- Footer renders config navigation, social links (Instagram, Facebook, YouTube, Pinterest), contact links, copyright with current year/brand and tagline.

### 1.3 Configured endpoints + rebrand — 25 / 25 passed

Runs on a temporary copy with a heavily customised `js/config.js` (“Atlas & Elm”, `en-GB`, custom palette `oklch(78% 0.1 195)`, four new portfolio items Kyoto / Dolomites / Marrakech / Lofoten, new section copy, custom contact labels and messages, empty `navCta.label` (header pill hidden), endpoints pointing at mocked `https://forms.example.test/contact` and `/newsletter`). The temporary copy is deleted afterwards; the shipped `js/config.js` is untouched.

**Rebranding from config**
- Title, language, meta description, `og:title` and accent word update (`Atlas & Elm | Private Journeys`).
- Hero copy, badge, description and buttons follow config: single custom primary CTA “View journeys”, secondary removed, scroll cue “Scroll to explore”.
- Empty `navCta.label` hides the header pill.
- Palette override reaches the `--primary` variable and the coloured accent word.
- All six section headings update across Destinations, Experiences, About, Journal, Contact, Newsletter; eyebrow updates.
- Portfolio, region chips (`Every place 4 | Asia 1 | Europe 2 | Africa 1`) and count template (`04 OF 4 PLACES`) come from config; search button shows accessible name “Find a destination” and label “Find trips”.
- Services, About points/quote, stories, newsletter copy/button/placeholder, copyright and tagline override cleanly; footer social URLs come from config.
- Destination modal uses custom note/CTA and custom card data; its CTA navigates to Contact.
- Contact labels, privacy note, submit/sending labels, interest placeholder, options and channels override from config.

**Contact submission to the mocked endpoint**
- Loading state: button disabled, custom label “Sending request…”, form `aria-busy="true"`.
- Success: configured message in `role="status"`, fields cleared, button restored.
- Request: CORS preflight `OPTIONS` followed by a JSON `POST` with `Content-Type: application/json` and `Accept: application/json`.
- Payload: `form: "contact"`, `name`, `email`, empty optional `interest`, `message`, `page` (the `file://…/index.html` URL), ISO `submittedAt` timestamp and merged `extraFields` (`team: "private-travel"`).
- 500 with `{"error":"Mailbox is temporarily unavailable."}` → shows server message, keeps input, restores button.
- 200 with `{"success":false,"message":"Please confirm your email address."}` → treated as failure, shows server message, keeps input.
- 503 with empty body → falls back to `contact.errorMessage`.
- Network failure → falls back to `contact.errorMessage`, keeps input.
- No response within `timeoutMs` → “The request timed out. Please try again.” and input kept.

**Newsletter submission to the mocked endpoint**
- Loading state: disabled button, “Subscribing…”.
- Success: configured message in `role="status"`, email cleared, button restored to “Join the list”.
- Payload: `form: "newsletter"`, `email`, `page`, and merged `extraFields` (`list: "journal"`, `source: "site"`).
- 200 `{success:false}` shows returned message and keeps email; network failure falls back to `newsletter.errorMessage`.

**Isolation**
- The entire endpoint pass only ever requested the mocked `https://forms.example.test/*` URLs (18 intercepted requests); no app console errors or exceptions.

### 1.4 Reduced motion (`prefers-reduced-motion: reduce`, 1296×886) — 6 / 6 passed

- Media query honoured; `getComputedStyle(document.documentElement).scrollBehavior === "auto"`; **0 running animations** reported by `document.getAnimations()`.
- Globe and starfield stay still over 1.3 s (starfield pixels unchanged in repeated crop checks).
- All scroll reveals show content (no hidden elements), the contact card is visible (opacity 1), still zero animations.
- All rendered images load.
- Clicking a nav link jumps instantly to the section (target section in view ~450 ms after the click, no smooth-scroll animation).
- Console clean, no exceptions.

### 1.5 Mobile pass (`390×844`, DPR 2) — 8 / 8 passed

- No horizontal overflow; desktop nav collapses to a “Open menu” button; hero `<h1>` fits inside the viewport.
- Mobile menu opens with every nav item (numbered 01–05), CTA and Close button.
- Menu link closes the menu and scrolls to Destinations; menu CTA closes the menu and scrolls to its configured target.
- Destination filters work with tap-sized chips; content reveals after scrolling; all images load; no horizontal overflow on the full page.
- No remote requests, failed requests, console errors or exceptions.

### 1.6 Tablet pass (`768×1024`) — 5 / 5 passed

- No horizontal overflow, single navigation pattern (menu button, no desktop nav), destination cards in the 2-column layout.
- Navigation reaches Destinations; all content reveals, all images load, layout stays inside the viewport.
- Console clean, no exceptions.

### 1.7 Static hosting pass, HTTP (GitHub Pages-style `/ExploreWorld/` sub-path and domain root) — 8 / 8 passed

Runs the unmodified project in headless Chrome against a temporary local static server, once under `/ExploreWorld/` (like `https://<user>.github.io/<repo>/`) and once at `/`. This pass exists because the `file://` and HTTP code paths differ inside the app router.

- **Sub-path `/ExploreWorld/`:** the app boots into the real page (7 sections, header, `pathname` preserved) instead of the router's "404 — Page Not Found" screen.
- Title matches `config.seo.title`, the hero heading and configurable badge render, and both the WebGL globe canvas and procedural starfield mount.
- Header navigation reaches the Destinations section.
- All 20 HTTP requests for the sub-path page stay inside `/ExploreWorld/` — no request leaks to the origin root, no remote requests, no 4xx/5xx responses, no failed loads, and the server logs zero 404s.
- Direct link `/ExploreWorld/index.html` boots the same page with the globe and starfield.
- **Domain root `/`:** the app boots with all 7 sections, header, globe and starfield; no 4xx/5xx, failed, remote or missing requests.
- Console has no errors and there are no uncaught exceptions on any of the three URLs (only the allow-listed `THREE.Clock` deprecation notice).

---

## 2. Bugs found during packaging and fixed before this run

| Area | Problem found | Fix |
| --- | --- | --- |
| Hero backdrop, textures, OG card | Referenced remote/legacy images that would break offline or on `file://` | Bundled local `hero-backdrop.jpg` (Unsplash), original generated `texture-contour.jpg` / `texture-map.jpg` / `og-cover.jpg` |
| 3D globe | External texture URLs fail on `file://` / taint WebGL | Earth textures embedded as data URLs in `assets/globe-textures.js`; reproducible via `scripts/build-globe-textures.mjs` |
| Contact & newsletter forms | Previously simulated success without sending anything | Real JSON submission to configured endpoint; honest “not connected” message; input kept on every failure; success only on 2xx without `{success:false}`/`{ok:false}` |
| Newsletter feedback | Wrong styling/attributes on status element | Correct `.ew-form-status`, `data-state` and `role="status"`/`"alert"` |
| Reduced motion | Smooth scrolling and spring-animated progress bar still ran; progress bar counted as a running animation | Scroll helper and navigation scrolls jump instantly; progress bar is static under reduced motion; verified 0 animations |
| Destination modal | Note/CTA fixed text | Configurable `destinations.modalNote` / `modalCta`; CTA closes modal before scrolling |
| Hero scroll cue | Hard-coded target/label | Configurable `hero.scrollTarget` / `scrollAriaLabel` |
| Hero copy contrast | Bright globe rim/glow competed with the badge, heading, paragraph and scroll cue | Wider soft scrim (tinted from `--background`) above the glow and below the copy; brighter text, heavier weights and layered shadows on badge, heading, accent word, paragraph, secondary CTA and scroll cue. Globe, halo and starfield untouched (see `desktop-hero.jpg`, `mobile-hero.jpg`, `tablet-hero.jpg`, `reduced-motion-hero.jpg`) |
| Search validation | Missing-date and accessibility labels hard-coded | Accessible labels from config; validation messages verified |
| Bundle loading | ES-module bundle would not run from `file://` | Rebuilt as classic IIFE bundle (`assets/app.bundle.js`) by `npm run build` |
| Static / HTTP hosting (GitHub Pages) | Over HTTP at a sub-path (`/ExploreWorld/`) the router rendered its built-in 404 page; loading the `/` route over HTTP threw `TypeError: Failed to construct 'URL': Invalid URL` from Vite's chunk-preload helper (no `import.meta.url` in a classic IIFE bundle); a root-relative modulepreload could also 404 | Router history now always resolves to the single index route (same behaviour as `file://`), and the redundant Vite chunk-preload helper returns the inlined route chunk directly. Verified by the static hosting pass above |
| Packaging hygiene | Legacy reference/build files in deliverable | Moved out of the package; deliverable verified clean by static checks |

Additional test-harness fixes made the automated checks themselves reliable (visible-only broken-image detection, case-insensitive comparisons for CSS-uppercased `innerText`, lower-cased captured request header names, wider timing margins for the mocked contact-success/timeout race, and a bounded wait for short entrance fades to settle before the reduced-motion zero-animation assertions). These did not change shipped behaviour.

---

## 3. Screenshots

All screenshots in [`../screenshots/`](../screenshots/) were captured by this run (plus the machine report `qa-report.json`):

| File | Shows |
| --- | --- |
| `desktop-hero.jpg` | 3D globe hero, starfield, default copy and CTAs |
| `desktop-destinations.jpg`, `desktop-destinations-filter.jpg` | Destination grid and active region filter |
| `desktop-destination-modal.jpg` | Destination detail modal |
| `desktop-trip-modal.jpg` | Trip search result modal |
| `desktop-experiences.jpg` | Experiences accordion |
| `desktop-about.jpg` | About section |
| `desktop-inspiration.jpg`, `desktop-story-modal.jpg` | Journal cards and open article modal |
| `desktop-contact.jpg`, `desktop-contact-unconfigured.jpg` | Contact section with default config and honest “not connected” state |
| `desktop-newsletter.jpg`, `desktop-footer.jpg` | Newsletter panel and footer |
| `template-rebrand-hero.jpg` | Rebranded copy, palette and single CTA from the temporary custom config |
| `contact-loading.jpg`, `contact-success.jpg`, `contact-error.jpg`, `newsletter-success.jpg` | Form states against the mocked endpoint |
| `reduced-motion-hero.jpg` | Hero under `prefers-reduced-motion: reduce` — globe rendered as a still frame, starfield static |
| `mobile-hero.jpg`, `mobile-menu.jpg`, `mobile-destinations.jpg`, `mobile-experiences.jpg`, `mobile-contact.jpg`, `mobile-newsletter.jpg`, `mobile-footer.jpg` | Mobile pass at 390×844 |
| `tablet-hero.jpg`, `tablet-destinations.jpg` | Tablet pass at 768×1024 |
| `github-pages-subpath.jpg` | The site served over HTTP from a GitHub Pages-style `/ExploreWorld/` sub-path |

---

## 4. Not covered / limitations

- **Live third-party form delivery was not tested.** The suite intercepts and mocks the configured endpoint. After you connect Formspree/Getform/Basin/Web3Forms or your own function, send a real submission from your deployed site and confirm receipt (see [CONTACT_FORM.md](CONTACT_FORM.md#5-test-it-for-real)).
- **Real-device browsers were not tested.** QA ran in headless Google Chrome 159 on Windows. Firefox and Safari are supported by the code (classic script, standard CSS, local fonts, WebM-free assets) but were not part of the automated run.
- **Static hosting was simulated locally, not on GitHub Pages itself.** The HTTP pass uses a local Node static server with the same folder layout and `/ExploreWorld/` prefix; GitHub Pages' own deployment pipeline, custom domains, HTTPS and CDN caching were not exercised. The live site's headers/HTTP behaviour follow the host.
- **The no-WebGL fallback was not exercised.** Headless Chrome rendered the globe via software WebGL in every pass. On a browser or device where WebGL is unavailable, the hero still shows its backdrop image, copy and CTAs, but that specific fallback path is not covered by the automated run.
- **GPU performance and real mobile devices were not benchmarked.** The 3D globe, starfield and scroll effects were verified for correctness and layout at the tested viewports, not for frame-rate on low-end hardware.
- **One benign console notice** appears in normal motion: `THREE.Clock` deprecation warning from the bundled three.js. It is harmless and explicitly allow-listed.
- **Form validation messages and trip-search validation text are built in** (English) and are not all exposed in `js/config.js`.
- **Static meta tags in `index.html`** hold the default “Explore World” values for non-JavaScript crawlers; update them alongside `js/config.js` when rebranding.
- **The bundle contains unused Convex client code** from the original scaffold. It is never called at runtime and produces no network requests; it is not removable through `js/config.js`.
- `assets/` includes the development source chunks alongside the built `app.bundle.js`; they are only needed if you rebuild with `npm run build`.
- The bundled sample contact details and social links are placeholders (documented in [LICENSING.md](LICENSING.md#6-sample-content--placeholders)); replace them before publishing.
