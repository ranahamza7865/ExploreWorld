# Explore World — Premium Travel Website Template

A polished, single-page website template for travel designers, boutique agencies, tour operators and destination brands. It combines an editorial dark aesthetic, a live 3D Earth globe, scroll-reveal motion and a complete conversion flow (destinations → filters → enquiry form → newsletter).

Everything is driven by one configuration file, ships with all images and fonts locally, and **runs by double-clicking `index.html`** — no server, build step or framework knowledge required.

---

## Highlights

- **Works from `file://` or any static host** - double-click `index.html` in Chrome, Edge, Firefox or Safari, or upload the files to a static host. No Node.js, no localhost, no internet connection needed. Project sites on a sub-path (such as GitHub Pages `https://<user>.github.io/<repo>/`) are supported out of the box.
- **One config file** — `js/config.js` controls brand name and accent word, SEO meta, colour palette, navigation, every section's copy, destinations, experiences, stories, contact details, social links and footer text. Changes appear on reload; no rebuild required.
- **3D hero** — interactive Three.js globe with atmosphere glow, embedded Earth textures, a procedural twinkling starfield and scroll-driven fading. Falls back gracefully if WebGL is unavailable.
- **Complete, honest forms** — contact and newsletter forms validate inline, show loading states, submit JSON to any endpoint you configure, surface server errors, time out cleanly, and say "not connected yet" when no endpoint is set (never a fake success).
- **Fully responsive** — tested at desktop (1296 px), tablet (768 px) and mobile (390 px) widths with a slide-in mobile menu and no horizontal overflow.
- **Accessible foundations** — semantic landmarks, labelled form fields, `aria-expanded` / `aria-pressed` / `role="dialog"` states, focus-visible styles, unique IDs, alt text on every image, and a full `prefers-reduced-motion` mode (static globe/starfield, instant scrolling, no reveal animations).
- **Commercial-friendly assets** — local fonts (SIL OFL), bundled Unsplash photography, original generated textures and social card. See [docs/LICENSING.md](docs/LICENSING.md).

---

## Quick start

1. Unzip the template folder.
2. Double-click **`index.html`**.
3. To make it yours, open **`js/config.js`** in any text editor, change the values, save, and refresh the browser.

That's it. Keep `index.html`, `css/`, `js/`, `assets/` and `vendor/` together in the same folder structure.

> Optional: run `npm start` (or `node server.mjs`) if you prefer a local web server at `http://localhost:3000`. Node.js is only needed for the optional preview server, rebuilds and automated QA — never for viewing or deploying the site.

---

## What's in the box

```
index.html                  Page shell (loads fonts, styles, config and app bundle)
favicon.ico                 Browser tab icon
LICENSE.md                  Commercial template license
CHANGELOG.md                Version history
CUSTOMIZATION.md            Complete configuration reference and how-to guide
js/
  config.js                 ← EDIT THIS: all branding, content, colours and endpoints
assets/
  app.bundle.js             Built site application (works from file://)
  images/                   20 local images (hero, destinations, experiences, stories, about, newsletter, textures, OG card)
  index-BPq5VqJB.js         Dev source entry (only needed to rebuild the bundle)
  routes-C0WNwZZD.js        Dev source components (only needed to rebuild the bundle)
  globe-scene-DuWH7AD_.js   Dev source: Three.js globe scene
  globe-textures.js         Generated: embedded Earth textures
  with-selector-CfS9ZssS.js Dev source helper chunk
css/
  tokens.css                Base tokens and overflow/motion defaults
  site.css                  Compiled site styles and template additions
vendor/
  fonts/fonts.css           Local @font-face declarations
  fonts/s/                  Local WOFF2 files (Cormorant Garamond, Manrope, JetBrains Mono)
docs/
  INSTALLATION.md           Step-by-step install, local preview, editing and troubleshooting
  CONTACT_FORM.md           Connecting the contact and newsletter forms
  DEPLOYMENT.md             Publishing to any static host
  LICENSING.md              Third-party asset and library licenses
  QA-REPORT.md              Results from the automated QA run (file://, HTTP sub-path, mobile, tablet, forms)
screenshots/                Desktop, tablet, mobile, reduced-motion and form-state screenshots
scripts/
  qa-file.mjs               Automated browser QA suite (npm run test:file)
  qa-harness.mjs            Minimal Chrome DevTools Protocol harness used by the QA suite
  build-globe-textures.mjs  Regenerates the embedded Earth textures
server.mjs                  Optional zero-dependency local preview server
package.json                Dev scripts (build, preview, QA)
```

The full editorial customization guide lives at **[CUSTOMIZATION.md](CUSTOMIZATION.md)** in the root. The template has no runtime dependencies and ships without `node_modules/`; run `npm install` once only if you want to rebuild the bundle or use the dev scripts.

---

## Rebrand in five minutes

| What | Where in `js/config.js` |
| --- | --- |
| Brand name + coloured accent word | `brand.name`, `brand.accentWord` |
| Browser tab title + social meta | `seo.title`, `seo.description`, `seo.ogImage` |
| Colours | `theme.primary`, `theme.ring`, `theme.background`, `theme.themeColor` … |
| Hero badge, headline and buttons | `hero.badge`, `hero.titleLead`, `hero.titleAccent`, `hero.titleTail`, `hero.primaryCta`, `hero.secondaryCta` |
| Destinations cards and filters | `portfolio[]` (regions create the filter chips automatically) |
| Experiences accordion | `services.items[]` |
| Journal stories | `inspiration.stories[]` |
| Contact details and form copy | `contact.email`, `contact.phone`, `contact.address`, `contact.hours`, `contact.*Label` |
| Social links | `social[]` |
| Footer text | `footer.copyright`, `footer.tagline` |

Full field-by-field documentation, image-size guidance and tips for swapping the photography are in **[CUSTOMIZATION.md](CUSTOMIZATION.md)**.

---

## Connect the forms

By default both forms are deliberately unconfigured: submitting shows an honest "not connected yet" message and keeps the visitor's input. To go live, paste a public form endpoint into `js/config.js`:

```js
contact: {
  endpoint: "https://formspree.io/f/your-form-id",
  // ...
},
newsletter: {
  endpoint: "https://formspree.io/f/your-newsletter-form-id",
  // ...
}
```

Works with Formspree, Getform, Basin, Web3Forms and any custom JSON endpoint. The forms support custom fields, request timeouts, loading labels, server-returned error messages and configurable success/error copy. Step-by-step provider setup, the exact JSON payloads and the expected response contract are in **[docs/CONTACT_FORM.md](docs/CONTACT_FORM.md)**.

> **Never put secret API keys in `js/config.js`.** Everything in the browser is public. Use a provider's public form ID or a serverless function that keeps the real secret on the server.

---

## Docs

- [Installation & local preview](docs/INSTALLATION.md)
- [Customization guide](CUSTOMIZATION.md)
- [Contact & newsletter setup](docs/CONTACT_FORM.md)
- [Deployment guide](docs/DEPLOYMENT.md)
- [Licensing & credits](docs/LICENSING.md)
- [QA report](docs/QA-REPORT.md)
- [Changelog](CHANGELOG.md)

---

## Optional developer workflow

Only needed if you want to change the application code, rebuild the bundle or run the test suite. Requires Node.js 18+ (Node.js 22+ for the QA suite) and Chrome or Edge.

```bash
npm install          # installs esbuild (build tool only)
npm run build        # rebuilds assets/app.bundle.js from the dev sources in assets/
npm run test:file    # runs the automated QA suite in headless Chrome/Edge (file:// + local HTTP static hosting)
npm run check        # syntax-checks server.mjs and the QA suite
npm start            # optional local preview at http://localhost:3000
node scripts/build-globe-textures.mjs   # regenerates embedded globe textures (needs internet)
```

If Chrome/Edge is installed in a non-standard location, set `CHROME` to the executable path before running the QA suite. Use `QA_PORT` to change the base debugging port (default `9335`).

The QA suite opens the real page straight from disk, checks static packaging, desktop/tablet/mobile rendering, navigation, filters, modals, search validation, accordion, stories, contact/newsletter validation, accessibility basics, reduced-motion behaviour and screenshots; it also tests a **temporary copy** with a heavily customised `js/config.js` and intercepted mock endpoints (success, server error, `{success:false}`, empty error, network failure, timeout) so no live third-party service is ever contacted. Results are written to `screenshots/qa-report.json` and summarised in [docs/QA-REPORT.md](docs/QA-REPORT.md).

---

## Browser support

- Chrome / Edge (recent versions) — primary target and QA browser
- Firefox (recent versions)
- Safari 16+ (desktop and iOS)
- JavaScript must be enabled (a `<noscript>` message is shown otherwise)
- WebGL is recommended for the 3D globe; without it the hero still renders its backdrop and content

---

## Before you publish

- Replace the sample contact details (`hello@exploreworld.travel`, `+1 (555) 010-2040`, `123 Harbor Way…`) and social URLs (currently generic platform homepages) with your own.
- Replace or keep the bundled Unsplash photography (see [docs/LICENSING.md](docs/LICENSING.md)) and check the [license](LICENSE.md) for your use case.
- Configure your form endpoints and send one real test enquiry/subscription on the live domain.
- If you use link-preview crawlers that don't run JavaScript, update the static `<title>` / meta tags in `index.html` to match your `js/config.js`, and set `seo.ogImage` to an absolute URL on your live domain (see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)).

---

## License

The template code and design are sold under the commercial license in [LICENSE.md](LICENSE.md). Bundled fonts, photography, textures and open-source libraries remain under their own licenses — details in [docs/LICENSING.md](docs/LICENSING.md).
