# Licensing, Credits & Third-Party Notices

This document lists the third-party assets and open-source components included in the Explore World template. The template **code** is licensed to you under [../LICENSE.md](../LICENSE.md). Everything listed here remains under its own license and is **not** transferred to you as ownership — you get the same rights the original licenses grant, including commercial use inside your end product.

> Licenses and availability of third-party assets can change over time. The notes below reflect the sources used when this package was assembled; keep this file with your records and review the upstream terms before publishing, especially if you intend to reuse the assets outside the template.

---

## 1. Photography — Unsplash License

All photographs listed below were downloaded from the [Unsplash](https://unsplash.com) CDN (`images.unsplash.com`) and are bundled locally in `assets/images/` so the site works offline. They are used under the **[Unsplash License](https://unsplash.com/license)**: free to use for commercial and non-commercial purposes, no permission or attribution required (attribution is appreciated), with the restriction that you cannot sell unmodified copies of the photos or build a competing stock-photo service from them.

| Local file | Unsplash photo ID | Used for |
| --- | --- | --- |
| `hero-backdrop.jpg` | `photo-1483347756197-71ef80e95f73` | Hero night-sky / aurora backdrop behind the 3D globe |
| `destination-swiss-alps.jpg` | `photo-1520631023082-a5fe1cf21c5f` | Swiss Alps destination card |
| `destination-bali.jpg` | `photo-1555400038-63f5ba517a47` | Bali destination card |
| `destination-dubai.jpg` | `flagged/photo-1559717201-fbb671ff56b7` | Dubai destination card |
| `destination-santorini.jpg` | `photo-1669203408570-4140ee21f211` | Santorini destination card |
| `destination-japan.jpg` | `photo-1578271887552-5ac3a72752bc` | Japan destination card |
| `destination-maldives.jpg` | `photo-1514282401047-d79a71a590e8` | Maldives destination card |
| `service-mountains.jpg` | `photo-1533240332313-0db49b459ad6` | Mountain Adventures experience |
| `service-beaches.jpg` | `photo-1506953823976-52e1fdc0149a` | Tropical Beaches experience |
| `service-cruises.jpg` | `photo-1554254648-2d58a1bc3fd5` | Luxury Cruises experience |
| `service-culture.jpg` | `photo-1793116228316-233d48360026` | Cultural Exploration experience |
| `service-desert.jpg` | `flagged/photo-1550489518-40f49ba4bf20` | Desert Safaris experience |
| `story-aurora.jpg` | `photo-1488415032361-b7e238421f1b` | Featured journal story (Iceland aurora) |
| `story-road.jpg` | `photo-1685502659056-65e26934742e` | Journal story (road trip) |
| `story-islands.jpg` | `photo-1592468662684-0376320a0842` | Journal story (Aegean islands) |
| `about-shoreline.jpg` | `photo-1541417904950-b855846fe074` | About section image |
| `newsletter-backdrop.jpg` | `photo-1504858700536-882c978a3464` | Newsletter panel background |

Notes:

- Photo IDs are the identifiers in the `images.unsplash.com/photo-…` URLs; you can view the originals at `https://unsplash.com/photos/<id>` (some `flagged/` photos may require searching the ID). Photographers are credited on Unsplash — the download script used for bundling did not record author names, so no author listing is provided here. Attribution is **not required** by the Unsplash License.
- The images were resized/compressed by Unsplash's CDN parameters (cards at 1200 px, stories at 1600 px, etc.) and stored locally. They are not sold as stock.
- **Replace them with your own photography** for a truly unique brand, and to avoid any risk of another site using the same popular Unsplash images. Keep the replacement sizes similar (see [../CUSTOMIZATION.md](../CUSTOMIZATION.md#3-images-sizes-formats-and-replacing-them)).
- `og-cover.jpg` is **not** an Unsplash photo — it is an original generated social card (see section 2).

---

## 2. Original generated assets

These files were created specifically for this template and are covered by the template license:

| File | How it was made |
| --- | --- |
| `assets/images/texture-contour.jpg`, `assets/images/texture-map.jpg` | Procedurally generated contour/map background textures built from [Natural Earth](https://www.naturalearthdata.com/) `ne_110m_land.geojson` (1:110m land layer). Natural Earth data is in the **public domain** — no attribution required. The generator script used at build time is not part of the template package; the output images are original. |
| `assets/images/og-cover.jpg` (1200 × 630) | Original generated social-sharing card design using the template's typography, palette and starfield motif. |
| `favicon.ico` | Site icon created for the template. |
| `js/config.js`, CSS additions (`css/site.css` template layer, form/status/footer/reduced-motion rules), configuration bridge and documentation | Original code written for this template package. |

---

## 3. Fonts — SIL Open Font License 1.1

The fonts are bundled locally as WOFF2 files in `vendor/fonts/s/` with `@font-face` rules in `vendor/fonts/fonts.css` (subset files for Latin, Latin Extended, Cyrillic, Vietnamese and Greek as provided). They are distributed under the **SIL Open Font License, Version 1.1** ([OFL text](https://openfontlicense.org/open-font-license-official-text/)), which allows free use, bundling and redistribution (including commercially) provided the fonts are not sold by themselves and their copyright/license notices are kept with the files.

| Family | Designer / Owner | Source | License |
| --- | --- | --- | --- |
| **Cormorant Garamond** | Christian Thalmann / Catharsis Fonts | [Google Fonts – Cormorant Garamond](https://fonts.google.com/specimen/Cormorant+Garamond) | SIL OFL 1.1 |
| **Manrope** | Mikhail Sharanda | [Google Fonts – Manrope](https://fonts.google.com/specimen/Manrope) | SIL OFL 1.1 |
| **JetBrains Mono** | JetBrains s.r.o. | [JetBrains Mono](https://www.jetbrains.com/lp/mono/) | SIL OFL 1.1 |

If you replace or redistribute the fonts outside this template, include the OFL license text from the upstream projects (available in the Google Fonts / JetBrains Mono repositories). The fonts are used locally; the page does **not** call Google Fonts or any font CDN at runtime.

---

## 4. Open-source code bundled in `assets/app.bundle.js`

The application bundle includes open-source JavaScript libraries. Their license notices/copyright headers remain the property of their respective authors. All of the following use permissive licenses (MIT or ISC) that allow commercial use and redistribution in bundled form:

| Library | Used for | License |
| --- | --- | --- |
| **React** & **React DOM** (with Scheduler) | UI runtime | MIT |
| **three.js** (r187) | 3D Earth globe rendering | MIT |
| **@react-three/fiber** (and related pmndrs helpers) | React renderer for the Three.js globe scene | MIT |
| **Motion / Framer Motion** | Scroll reveals, parallax and layout animations | MIT |
| **Lucide** (`lucide-react`) | Interface icons | ISC |
| **Sonner** | Toast primitives included in the original UI layer | MIT |
| **Base UI** (`@base-ui-components/react`) | Accessible dialog/sheet primitives | MIT |
| **TanStack Router / Query and Zod** | Routing and validation utilities present in the original app layer | MIT |
| **Convex client** | Present in the bundle as unused code from the original app scaffold — **not called at runtime**, no Convex account or network connection is required | MIT |
| **date-fns** and small utilities | Date formatting/helper code | MIT |

A full transitive dependency list is intentionally not reproduced here; if your legal or compliance process requires verbatim license texts for every bundled package, obtain them from each project's repository (the packages above are all published on npm and GitHub with their `LICENSE` files). You must not remove or alter copyright/license notices in the bundled third-party code.

> **Runtime network note:** none of these libraries make network requests on page load other than loading the local files listed in `index.html`. The only outbound request the template ever makes is to the contact/newsletter endpoint you configure (or to a URL you type into a social/contact link).

---

## 5. 3D globe textures — three.js examples (MIT)

`assets/globe-textures.js` embeds four Earth textures as base64 data URLs so the globe works offline and from `file://` without WebGL cross-origin tainting. They are downloaded from the **three.js r160** repository `examples/textures/planets/`:

- `earth_atmos_2048.jpg` → `earthDay`
- `earth_normal_2048.jpg` → `earthNormal`
- `earth_specular_2048.jpg` → `earthWater`
- `earth_clouds_1024.png` → `earthClouds`

Source: `https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/textures/planets/` (see `scripts/build-globe-textures.mjs`). The three.js repository and its example assets are distributed under the **MIT License** — © three.js authors. The regenerated `assets/globe-textures.js` is a format conversion (base64 embedding) for offline use.

---

## 6. Sample content & placeholders

- All destination descriptions, experience copy, journal stories, quotes, contact details (`hello@exploreworld.travel`, `+1 (555) 010-2040`, `123 Harbor Way, Suite 200, Miami, FL 33101`, "Replies within one business day") and social links (generic platform homepages) are **sample placeholders**. They are not real contact information and must be replaced before publishing.
- Some editorial names (destinations, landmarks, hotel types, railway names) are real-world place names used descriptively; no affiliation or endorsement is implied. Replace them with your own offerings as appropriate.

---

## 7. Attribution you can optionally include

You are not required to credit the template author. If you want to credit third parties in your site's footer or a credits page, a short line such as the following is enough:

> Photography via [Unsplash](https://unsplash.com) · Fonts: Cormorant Garamond, Manrope, JetBrains Mono (SIL OFL) · Built with React and three.js (MIT)

When reusing the bundle or fonts, keep the `docs/LICENSING.md` and `LICENSE.md` files in your source repository together with the project.
