# Changelog

All notable changes to the Explore World template are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses semantic versioning for the template package.

## [1.0.0] — 2026-12-23

First packaged commercial release. The site was already working; this release hardens it into a reusable, documented, license-clean template without redesigning the layout, typography, animations, responsive behaviour or 3D hero.

### Added

- **Central configuration** (`js/config.js`, exposed as `window.EXPLORE_WORLD_CONFIG`) covering site language, brand name/accent word/optional logo image, SEO + Open Graph metadata, the full colour theme, navigation and header CTA, hero copy/CTAs/scroll cue, destinations section chrome, portfolio/destination cards, experiences accordion, about section, journal stories, newsletter panel, contact section and form copy, social links and footer text.
- **Runtime configuration bridge** in the application source: sections, navigation, cards, forms, footer, modals, filters, meta tags and theme variables read from config with graceful fallbacks to the default "Explore World" content.
- **Real contact form** with inline validation (name, email, message length), optional interest field suggested from configured services, privacy note, loading/disabled state, success state (clears the form), error state (keeps input), timeout handling, configurable endpoint/method/timeout/extra fields and honest "not connected" messaging when no endpoint is configured.
- **Real newsletter form** with email validation, loading/success/error/not-connected states, configurable endpoint, timeout, extra fields and copy.
- **Configurable endpoint helper** (`__ewPost`): JSON POST/GET, `Accept: application/json`, `Content-Type: application/json`, minimum 1000 ms timeout, AbortController timeout handling, tolerant response parsing (`error` / `message` / `errors[]` / `errors{}`), treats HTTP errors and `{success:false}` / `{ok:false}` as failures, and never reports a false success.
- **Original local image assets**: replaced the hero backdrop, contour/map textures and social share card with locally bundled files (Unsplash hero photo; original generated textures based on public-domain Natural Earth data; original generated 1200 × 630 OG card).
- **Documentation**: `README.md`, `CUSTOMIZATION.md`, `LICENSE.md`, `CHANGELOG.md`, `docs/INSTALLATION.md`, `docs/CONTACT_FORM.md`, `docs/DEPLOYMENT.md`, `docs/LICENSING.md`, `docs/QA-REPORT.md`.
- **Screenshots**: desktop, tablet, mobile, reduced-motion, modal, form-state and rebrand proof screenshots in `screenshots/`.
- **Automated QA suite** (`scripts/qa-file.mjs` + `scripts/qa-harness.mjs`, run with `npm run test:file`): self-contained Chrome DevTools Protocol runner with no extra npm dependencies. Covers static packaging, default-config desktop pass, a temporary-copy rebrand + intercepted mock endpoint pass, reduced motion, mobile and tablet passes, and writes `screenshots/qa-report.json`.
- **Optional local preview server** (`server.mjs`, `npm start`) with PATH-traversal protection, MIME types and SPA fallback.
- **Optional globe texture generator** (`scripts/build-globe-textures.mjs`) documenting and rebuilding `assets/globe-textures.js`.
- Reduced-motion support for JavaScript-driven scrolling: navigation/CTA scrolls jump instantly when `prefers-reduced-motion: reduce` is active, and the top scroll-progress bar follows the scroll position directly instead of animating with a spring.

### Changed

- **Packaging cleanup**: moved build/reference leftovers out of the deliverable (`_hercules/`, `.hallmark/`, `reference.html`, `README-CLIENT.txt`, root `tokens.css`, unused `assets/index-B-h2Xyzz.css`, `assets/images/_download-report.json`, and legacy one-off scripts). Kept the dev sources in `assets/` (documented as rebuild-only) and the QA/globe scripts in `scripts/`.
- `index.html` is a minimal shell (root mount point, `<noscript>` fallback, viewport meta, Open Graph/Twitter meta, favicon, local fonts/stylesheets, `js/config.js` then `assets/app.bundle.js`).
- `assets/app.bundle.js` is rebuilt as a classic IIFE bundle (works from `file://`; no module/CORS issues) from the patched sources.
- Form status messages wrap safely on narrow screens (`overflow-wrap: anywhere`); hero background image URLs generated from config are quoted/escaped safely.
- Header CTA can be hidden by setting `navCta.label` to an empty string.
- `package.json` renamed/redescribed for the template with `dev`, `start`, `build`, `test:file` and `check` scripts.
- Documentation and stylesheet comments cleaned of internal reference-artifact wording.
- Contact/newsletter labels, privacy note, submit labels and interest suggestions are fully config-driven.

### Fixed

- **Static / HTTP hosting (including GitHub Pages project sites):** the app previously forced the virtual route to `/` only for `file://`, so serving it over HTTP at a sub-path such as `https://<user>.github.io/<repo>/` showed the built-in "404 — Page Not Found" screen, and loading the route over HTTP threw `TypeError: Failed to construct 'URL': Invalid URL` from Vite's chunk-preload helper in the single-file bundle. The page now always resolves to the single index route and skips the redundant chunk preload, so `file://`, a domain root and any sub-path all work. Covered by a new static-hosting pass in the QA suite.
- Missing/unreliable remote image references: hero backdrop, textures and social card are now local files; every image path in `js/config.js` resolves inside the package.
- Newsletter and contact forms previously simulated success without sending anything; both now submit to configured endpoints and show honest error/not-connected states.
- Newsletter feedback element now uses `.ew-form-status` styling and correct `data-state` / `role` attributes for status and error messages.
- Destination modal note and CTA are configurable (`destinations.modalNote`, `destinations.modalCta`); the CTA closes the modal before scrolling to Contact.
- Destination search: accessible labels come from config; empty-destination, missing-date, past-date and traveler-count validation verified.
- Hero scroll cue now has a configurable target and screen-reader label (`hero.scrollTarget`, `hero.scrollAriaLabel`).
- Hero copy is brighter and easier to read against the globe's glow: a wider soft scrim tinted from `--background` sits above the glow and below the copy, and the badge, heading, accent word, paragraph, secondary CTA and scroll cue use brighter colours, slightly heavier weights and layered shadows. The globe, halo, starfield and layout are unchanged.
- Story modal, destination modal and trip modal all close with Escape and their Close buttons; story cards open the full article with category, read time, excerpt and body paragraphs.
- Reduced-motion users no longer get smooth-scrolling for navigation clicks or a spring-animated progress bar.
- No API keys, personal data or private credentials are present in the shipped files; sample contact details and generic social URLs are clearly flagged as placeholders.

### Verified

See [docs/QA-REPORT.md](docs/QA-REPORT.md) for the full automated QA results, environment, viewports and remaining limitations.

### Known limitations in 1.0.0

- Live delivery through a real third-party form provider was **not** tested by the automated suite (it intercepts requests and mocks responses). You must send a live test after configuring your endpoint.
- Link-preview crawlers that do not execute JavaScript see the static meta tags in `index.html` (default "Explore World" values) unless you edit them to match your config; social image URLs should be absolute on a live domain.
- Contact/newsletter built-in validation messages and trip-search validation messages are in English and are part of the bundled app (not all are exposed in `js/config.js`).
- Changing the font families or adding new page sections requires editing the bundled application sources and rebuilding with Node.js/esbuild.
- The bundle includes unused Convex client code from the original scaffold (never called at runtime) and three benign `import.meta` build warnings from esbuild.
- `node_modules/` (esbuild, development only) is not shipped with the template; `npm install` installs it only if you want to rebuild the bundle or use the dev scripts. It is not required for viewing or deploying the site.
