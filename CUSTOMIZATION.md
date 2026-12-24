# Customization Guide

Everything a non-developer needs to rebrand and re-populate the template lives in one file: **`js/config.js`**. It is plain JavaScript that sets a single object on `window.EXPLORE_WORLD_CONFIG`; the site reads it at runtime, so you only need to **edit, save and refresh** — no build step.

- Always keep image and file paths **relative** to `index.html` (start with `./`), e.g. `"./assets/images/my-photo.jpg"`. Absolute paths like `/assets/...` break when the site is opened by double-clicking `index.html`.
- Keep valid JavaScript syntax: wrap text in matching quotes, separate items with commas, and keep the trailing `};` at the end of the file.
- Tip: keep a backup copy of a working `config.js` before making large edits.

> Looking for form endpoints? See **[docs/CONTACT_FORM.md](docs/CONTACT_FORM.md)** for the provider guide and payload contract.

---

## 1. Quick recipes

### Change the brand name and accent word

```js
brand: {
  name: "Atlas & Elm",
  accentWord: "Elm",        // this portion of the name gets the primary colour
  // ...
}
```

The wordmark splits `brand.name` at `accentWord`. If `accentWord` is not found, the last word is accented. Set `accentWord: ""` for a single-colour wordmark.

### Use your own logo image

```js
brand: {
  // ...
  logoImage: "./assets/images/my-logo.svg"
}
```

When `logoImage` is set, the icon + wordmark is replaced by your image in the header, mobile menu and footer. Use a transparent SVG or PNG with a wide aspect ratio (it renders at a fixed height and up to 200 px wide).

### Change colours

```js
theme: {
  primary: "oklch(72% 0.11 195)",   // buttons, accents, highlights, icons
  ring: "oklch(72% 0.11 195)",      // focus rings (match primary)
  background: "oklch(16% 0.02 250)", // page background
  themeColor: "#0f172a"              // mobile browser bar / static meta
}
```

Any valid CSS colour works (`#hex`, `rgb()`, `hsl()`, `oklch()`). After changing a colour, reload and check the primary button, accent word, active nav pill and focus outline. A few decorative gradients in the hero and panels use warm gold tones baked into the stylesheet; everything driven by `theme.primary` updates automatically.

### Hide a hero button or the header CTA

```js
navCta: { label: "", target: "destinations" },            // label "" hides the pill button
hero: { /* ... */ secondaryCta: null },                    // null hides the secondary button
```

`hero.primaryCta`, `hero.secondaryCta` and `navCta` are `{ label, target }` objects where `target` is a section id (see below).

### Add or replace destinations

Edit `portfolio` (the destination cards). The filter chips and counts are generated from the `region` values, and `countLabel` receives the new total automatically.

```js
{
  id: "kyoto",                          // unique, lowercase, no spaces
  name: "Kyoto",
  country: "Japan",
  region: "Asia",                       // chips are built from unique regions in this order
  coords: "35.01°N 135.77°E",           // optional
  image: "./assets/images/destination-japan.jpg",
  description: "Temple gardens, tea houses and lantern-lit lanes.",
  highlights: ["Private tea ceremony", "Arashiyama at dawn"],   // optional
  bestTime: "March – May, October – November",                  // optional
  idealStay: "6 – 8 days"                                       // optional
}
```

- Required: `id`, `name`, `country`, `region`, `image`, `description`.
- Removing a destination also removes its modal and updates the chip counts.
- The trip search form's destination dropdown is built from this same list.
- `destinations.countLabel` supports `{count}` (zero-padded for single digits, e.g. `04`) and `{total}`.

### Add or replace experiences (accordion)

Edit `services.items`:

```js
{
  id: "wellness",
  title: "Wellness Retreats",
  tagline: "Rest, restored",             // shown above the title on the open item
  description: "Doctor-led programmes, thermal spas and slow mornings.",
  image: "./assets/images/service-beaches.jpg",
  places: "Bali · Bhutan · Switzerland" // small caption at the bottom of the image
}
```

The first item is open by default. Any number of items works, though 4–6 keeps the accordion balanced. Item titles also appear as suggestions in the contact form's "I'm interested in" field.

### Add or replace journal stories

Edit `inspiration.stories`. **The first story is the large featured card**; the remaining stories fill the two smaller cards (two stories are shown beside the feature on desktop).

```js
{
  id: "aurora",
  category: "Polar Journeys",
  title: "Chasing the Northern Lights Across Iceland",
  excerpt: "Winter nights, glacier lagoons and the moment the sky turns green above you.",
  body: ["First paragraph…", "Second paragraph…", "Third paragraph…"],
  image: "./assets/images/story-aurora.jpg",
  readTime: "6 min read"
}
```

Clicking a story opens a modal with its category, read time, title, excerpt, paragraphs and image. `inspiration.readMoreLabel` is the button label on the cards.

### Edit contact details, social links and footer

```js
contact: {
  email: "hello@yourdomain.com",
  phone: "+44 20 7946 0958",
  address: "18 Bell Yard, London WC2A 2JR",
  hours: "Replies within one working day",
  // ...
},
social: [
  { label: "Instagram", icon: "instagram", url: "https://www.instagram.com/yourhandle" },
  { label: "Pinterest", icon: "pinterest", url: "https://www.pinterest.com/yourhandle" }
],
footer: {
  navigateLabel: "Navigate",
  contactLabel: "Contact",
  inspirationLabel: "Travel Inspiration",
  copyright: "© {year} {brand}. All rights reserved.",   // {year} → current year, {brand} → brand.name
  tagline: "Crafted for curious travelers."
}
```

Supported social `icon` keys: `instagram`, `facebook`, `youtube`, `pinterest`. Social links open in a new tab with `rel="noopener noreferrer"`, and each link uses its `label` as its accessible name. Add, remove or reorder entries freely.

---

## 2. Complete configuration reference

### `site`

| Key | Type | Purpose |
| --- | --- | --- |
| `language` | string | Sets `<html lang="…">` (e.g. `"en"`, `"en-GB"`, `"de"`). |

### `brand`

| Key | Type | Purpose |
| --- | --- | --- |
| `name` | string | Brand name in the header, mobile menu, footer, `og:title`, copyright `{brand}` and the home button's accessible label. |
| `accentWord` | string | Portion of `name` shown in the primary colour. `""` for single colour. |
| `logoImage` | string | Optional relative path to a logo image. Empty string uses the built-in globe icon + wordmark. |
| `favicon` | string | Favicon path (default `./favicon.ico`). Replace the file or point to a new one. |
| `tagline` | string | Short brand description shown under the logo in the footer (and used as the meta description fallback if `seo.description` is empty). |
| `titleSuffix` | string | Suffix used to compose the fallback browser title (`brand.name + " \| " + brand.titleSuffix`) when `seo.title` is empty. |

### `seo`

| Key | Type | Purpose |
| --- | --- | --- |
| `title` | string | `document.title` and `og:title` / `twitter:title`. |
| `description` | string | Meta description, `og:description`, `twitter:description`. |
| `ogTitle` | string | Optional override for `og:title` / `twitter:title` (defaults to `brand.name`). |
| `ogImage` | string | Social sharing image (1200 × 630). Default is the generated `./assets/images/og-cover.jpg`. Use an absolute URL on your live domain if link previews don't show it. |

> **Static fallback:** `index.html` also contains static `<title>` and meta tags with the default "Explore World" values (so crawlers and social scrapers that don't run JavaScript still see something sensible). The runtime overwrites them from `js/config.js` in the browser. For best SEO/social previews, update the static tags in `index.html` to match your config.

### `theme`

CSS colour values applied as CSS variables. Changing these updates buttons, pills, borders, accents and cards.

| Key | Purpose |
| --- | --- |
| `primary`, `primaryForeground`, `ring` | Main accent colour, text/icon colour on it, and focus rings. |
| `background`, `foreground` | Page background and default text. |
| `card`, `cardForeground` | Form cards and panels. |
| `popover`, `popoverForeground` | Mobile menu / floating surfaces. |
| `secondary`, `secondaryForeground` | Secondary buttons and chips. |
| `muted`, `mutedForeground` | Muted backgrounds and secondary text. |
| `accent`, `accentForeground` | Soft accent fills. |
| `border`, `input` | Borders and form field outlines (rgba/oklch with alpha). |
| `destructive` | Validation errors and error states. |
| `radius` | Corner radius token. |
| `themeColor` | Browser UI colour (applied to `<meta name="theme-color">`). Use a solid colour. |

### `nav` and `navCta`

- `nav`: array of `{ label, id }`. `id` must be one of the page's section ids: `home`, `destinations`, `experiences`, `about`, `inspiration`, `contact`, `newsletter`.
- Only sections listed in `nav` appear in the header navigation, mobile menu and scroll-spy. The footer renders the same list and automatically appends the Journal section as `footer.inspirationLabel` (set it to `""` to hide that extra footer link). The desktop header fits roughly 4–7 items above 1024 px; below `lg` it collapses into the slide-in menu automatically.
- `navCta`: `{ label, target }` pill button in the header. `label: ""` hides it in both desktop and mobile headers.

### `hero`

| Key | Purpose |
| --- | --- |
| `badge` | Small pill above the headline. |
| `titleLead`, `titleAccent`, `titleTail` | Headline is composed as `titleLead + " " + titleAccent + " " + titleTail`. `titleAccent` is rendered in italic serif with the primary colour. |
| `description` | Paragraph under the headline. |
| `primaryCta` | `{ label, target }` main button, or `null` to hide. |
| `secondaryCta` | `{ label, target }` outline button, or `null` to hide. |
| `scrollCue` | Label above the animated scroll button. |
| `scrollTarget` | Section id the scroll cue jumps to (default `destinations`). |
| `scrollAriaLabel` | Screen-reader label for the scroll button. |
| `backgroundImage` | Aurora/night-sky backdrop behind the 3D globe. |

### `destinations`

| Key | Purpose |
| --- | --- |
| `eyebrow`, `title`, `titleEmphasis`, `description` | Section heading. The first occurrence of `titleEmphasis` inside `title` is styled in italic primary colour; set it to `""` to disable. |
| `countLabel` | Collection counter; supports `{count}` and `{total}`. |
| `allLabel` | Label for the "all" filter chip. |
| `filterAriaLabel` | Accessible label for the filter chip group. |
| `searchLabel` / `searchAriaLabel` | Label text and accessible name for the trip search submit button. |
| `modalNote` / `modalCta` | Closing note and call-to-action inside destination detail modals and the trip-idea modal. The CTA closes the modal and scrolls to the Contact section. |

### `portfolio`, `services`, `about`, `inspiration`

Covered in the recipes above. Additional details:

- **`about`**: `eyebrow`, `title`, `titleEmphasis`, `description`, `image`, `imageAlt`, `quote`, `quoteLabel`, `points[]` (`{ title, text }`). Point icons cycle automatically; 2–6 points works best.
- **`services`**: `eyebrow`, `title`, `titleEmphasis`, `description`, `marquee` (scrolling strip text above the heading), `ctaLabel` (button that scrolls to Destinations), `items[]`.
- **`inspiration`**: `eyebrow`, `title`, `titleEmphasis`, `description`, `readMoreLabel`, `stories[]`.
- `titleEmphasis` works in every section heading the same way (first case-insensitive match; `""` disables the accent).

### `newsletter`

| Key | Purpose |
| --- | --- |
| `titleLead`, `titleAccent`, `titleTail` | Panel heading; `titleAccent` is coloured and the three parts are joined directly (include trailing spaces in `titleLead` if needed). |
| `description` | Supporting paragraph. |
| `placeholder` | Email input placeholder. |
| `buttonLabel` | Submit button label. During submission the button shows "Subscribing…". |
| `successMessage` | Shown after a successful response. |
| `errorMessage` | Fallback shown when the request fails and the server gives no usable message. |
| `notConfiguredMessage` | Honest message shown when `endpoint` is empty. |
| `endpoint` | Public form endpoint URL. Empty = not connected. |
| `method` | HTTP method, default `"POST"`. Use `"GET"` only if your endpoint expects query parameters. |
| `timeoutMs` | Request timeout in milliseconds (minimum 1000). |
| `extraFields` | Object merged into the JSON payload (e.g. `{ list: "journal", source: "site" }`). |
| `image` | Background photo for the newsletter panel. |

### `contact`

| Key | Purpose |
| --- | --- |
| `eyebrow`, `title`, `titleEmphasis`, `description` | Section heading and intro. |
| `endpoint`, `method`, `timeoutMs`, `extraFields` | Same semantics as `newsletter`. |
| `submitLabel`, `sendingLabel` | Submit button text in idle and loading states. |
| `nameLabel`, `emailLabel`, `interestLabel`, `messageLabel` | Field labels. |
| `interestPlaceholder`, `messagePlaceholder` | Placeholders for the interest and message fields. |
| `privacyNote` | Small reassurance line beside the submit button. |
| `successMessage` | Shown after a successful response; the form is cleared. |
| `errorMessage` | Fallback error when the server gives no usable message; input is kept. |
| `notConfiguredMessage` | Honest message shown when `endpoint` is empty; input is kept. |
| `email`, `phone`, `address`, `hours` | Contact channel cards beside the form (`email` and `phone` become `mailto:` / `tel:` links). |

Built-in validation messages (in English): name required, email required/valid, message required/minimum 10 characters. Validation messages for the trip search ("Choose a destination", "Pick a travel date", "Date must be in the future") are part of the bundled application.

### `social` and `footer`

- `social`: array of `{ label, icon, url }`. `icon` ∈ `instagram | facebook | youtube | pinterest`; `url` opens in a new tab; `label` is the accessible name.
- `footer.navigateLabel`, `footer.contactLabel`, `footer.inspirationLabel`: column headings.
- `footer.copyright`: supports `{year}` and `{brand}`.
- `footer.tagline`: short line beside the copyright.

---

## 3. Images: sizes, formats and replacing them

All images live in `assets/images/` and are referenced from `js/config.js`. They are bundled locally so the template works offline and makes no image requests to third parties.

| File | Used as | Current size | Suggested replacement |
| --- | --- | --- | --- |
| `hero-backdrop.jpg` | Hero backdrop behind the 3D globe | 1600 × 900 | 1920 × 1080+ JPG, dark night/aurora scene with the subject low or at the edges (the globe sits centre-bottom). Keep it fairly dark for text contrast. |
| `destination-*.jpg` (6) | Destination cards and modals | 1200 px wide | 1200 × 900 (4:3) or taller; portrait/landscape both crop with `object-cover`. Keep files under ~400 KB. |
| `service-*.jpg` (5) | Experiences accordion images | 1200 px wide | 1200 × 1600 portrait works best for the active tall panel. |
| `story-*.jpg` (3) | Journal cards and modals | 1600 px wide | 1600 × 1000 landscape. |
| `about-shoreline.jpg` | About section image | 1400 px wide | 1200 × 1500 portrait or 4:5. |
| `newsletter-backdrop.jpg` | Newsletter panel background | 1800 px wide | 1800 × 1000+ landscape, low-contrast/dark works best behind text. |
| `og-cover.jpg` | Social sharing card (`seo.ogImage`) | 1200 × 630 | 1200 × 630 JPG/PNG with your brand name and a short line. |
| `texture-contour.jpg`, `texture-map.jpg` | Subtle background textures | 1920 px wide | Optional; generated originals. Keep or replace with your own. |

**Replacing an image**

1. Put your new file in `assets/images/` (use lowercase names without spaces, e.g. `destination-kyoto.jpg`).
2. Update the matching `image` path in `js/config.js` (or overwrite the existing file with the same name).
3. If you add a file, also update `imageAlt` for `about.image` and write descriptive names for destination/experience names so screen-reader users get useful context (the template generates alt text from the `name` / `title` fields).

**Optimising images:** export at the sizes above, use JPG/WebP for photos (WebP works in all modern browsers; keep the extension accurate), and aim for ≤ 300–400 KB per card image. No image build pipeline is needed.

**Replacing the favicon:** overwrite `favicon.ico` or point `brand.favicon` to a new `.ico` / `.png` / `.svg`. A 32 × 32 or 48 × 48 ICO is ideal.

**Logo:** see "Use your own logo image" above. A transparent PNG or SVG around 400 × 96 px (or any wide ratio) works well.

---

## 4. Typography (optional)

The template bundles three open-source families locally in `vendor/fonts/`:

- **Cormorant Garamond** — display serif headings
- **Manrope** — body UI text
- **JetBrains Mono** — small labels, counters, coordinates

To use different fonts you would edit `vendor/fonts/fonts.css` (the `@font-face` declarations) and the font variables/usages in the compiled styles. That is a developer task; for most rebrands the bundled pairing already works with any palette. Font licenses are in [docs/LICENSING.md](docs/LICENSING.md).

---

## 5. Advanced changes (developer notes)

The site is a prebuilt React application bundled as a classic script so it runs from `file://`:

- `assets/app.bundle.js` — the built bundle loaded by `index.html`. **Do not edit this file by hand.**
- `assets/index-BPq5VqJB.js`, `assets/routes-C0WNwZZD.js`, `assets/globe-scene-DuWH7AD_.js`, `assets/with-selector-CfS9ZssS.js` — unminified-ish dev sources kept so the bundle can be rebuilt.
- `assets/globe-textures.js` — generated embedded Earth textures.

Rebuild after changing dev sources:

```bash
npm install
npm run build
```

The runtime configuration bridge is injected at the top of `assets/routes-C0WNwZZD.js` and the entry (`__ewCfg`, `__ewBrand`, `__ewNav`, `__ewPortfolio`, `__ewPost`, `__ewReducedMotion`, etc.). If you only edit `js/config.js`, you never need to rebuild.

**Adding a new section or navigation target:** the page has seven fixed section ids (`home`, `destinations`, `experiences`, `about`, `inspiration`, `contact`, `newsletter`). `nav`, `navCta.target`, hero CTA `target`s, `hero.scrollTarget` and contact-modal CTAs must reference these ids. Adding a brand-new section requires editing the React source and rebuilding.

**Colour notes:** `theme` values become CSS custom properties on `:root`. Some decorative gradients (e.g. the top scroll progress bar and parts of the hero glow) intentionally blend with fixed warm tones; review the hero, buttons and focus outlines after a large palette change.

---

## 6. Pre-launch checklist

- [ ] Brand name, accent word / logo, favicon and SEO title/description/OG image updated.
- [ ] Static `<title>` / meta tags in `index.html` updated to match (for non-JavaScript crawlers).
- [ ] Contact email, phone, address, hours and social URLs replaced with real ones.
- [ ] Destinations, experiences, stories, about copy and footer copy reviewed for accuracy.
- [ ] Form endpoints configured and **a live test submission received** for both forms.
- [ ] `privacyNote` and any privacy policy links reflect your actual data handling.
- [ ] Images optimised and checked on a phone.
- [ ] `npm run test:file` passes (or manually re-test navigation, modals, filters and both forms).
- [ ] Tested on your live domain over HTTPS.
