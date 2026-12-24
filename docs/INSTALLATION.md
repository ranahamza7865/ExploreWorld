# Installation Guide

This guide covers opening the template, previewing it locally, making your first edits, and fixing common issues. No coding tools are required for the basic workflow.

---

## 1. What you need

- A modern browser: **Chrome, Edge, Firefox** or **Safari 16+** (desktop or mobile).
- A text editor for editing `js/config.js` — anything from Notepad / TextEdit to VS Code will do.
- **Not required:** Node.js, a web server, a database, or an internet connection. The site runs by double-clicking `index.html`.

---

## 2. Get the files onto your computer

1. Download the template ZIP from the marketplace.
2. **Extract / unzip it** into a normal folder (for example `Documents\explore-world` or `~/Sites/explore-world`).
3. Do not try to open `index.html` from inside the ZIP preview — most browsers cannot load the styles, fonts and scripts from a compressed archive.

Keep the folder structure intact:

```
explore-world/
├── index.html
├── favicon.ico
├── js/config.js
├── css/…
├── assets/…
├── vendor/…
├── docs/…
├── screenshots/…
└── …documentation files
```

The template only needs `index.html`, `favicon.ico`, `js/`, `css/`, `assets/` and `vendor/` to run. Everything else (`docs/`, `screenshots/`, `scripts/`, `server.mjs`, `package.json`) is documentation or optional developer tooling and can be left out of your upload.

---

## 3. Open the site (the normal way)

**Windows / macOS / Linux**

1. Open the extracted `explore-world` folder.
2. Double-click **`index.html`** (or right-click → *Open with* → Chrome / Edge / Firefox / Safari).
3. The site loads directly from your hard drive — the address bar will show `file:///…/explore-world/index.html`.

Everything works in this mode: the 3D globe, fonts, images, navigation, modals, filters, form validation and the "not connected" form messages.

> **Why does it work without a server?** The application is bundled as a classic script (`assets/app.bundle.js`) instead of ES modules, all assets and fonts are local, and the globe textures are embedded in the bundle. Browsers block ES modules and texture loading on `file://`, which is why the template ships this prebuilt bundle.

### Optional: preview with a local web server

A local server is useful if you want to test how the site behaves over `http://` before deploying, or if you prefer editing with live reload tools.

Using the included zero-dependency server (needs [Node.js](https://nodejs.org) 18+):

```bash
cd path/to/explore-world
node server.mjs            # http://localhost:3000
node server.mjs --port 8080
# or: npm start
```

Or use any other static server you already have, for example:

```bash
npx serve .               # any port, serves the folder
python -m http.server 8080  # Python 3
```

Then open `http://localhost:3000` (or whichever port is shown). Stop the server with `Ctrl + C`.

---

## 4. Make your first edits

1. Open **`js/config.js`** in your text editor.
2. Change a value — for example `brand.name` from `"Explore World"` to your brand name.
3. Save the file.
4. Switch back to the browser and **refresh** (`F5` / `Cmd + R`).

Changes appear immediately; there is no build step. If the page goes blank after an edit, you probably introduced a JavaScript syntax error (a missing quote or comma) — undo the last change or compare against a backup.

The full field-by-field reference, image guidance and recipes are in **[../CUSTOMIZATION.md](../CUSTOMIZATION.md)**.

**Don't forget before launch:**

- Contact details (`contact.email`, `contact.phone`, `contact.address`, `contact.hours`) and social URLs are realistic **placeholders** — replace them.
- Both forms are unconfigured by default and show an honest "not connected yet" message. Follow **[CONTACT_FORM.md](CONTACT_FORM.md)** to connect them.

---

## 5. Optional: rebuild or run QA (developers)

Only needed if you edit the application sources in `assets/` or want to run the automated test suite. Node.js **22+** is recommended (the QA suite uses built-in `fetch` and `WebSocket`), together with Chrome or Edge.

```bash
# from the template folder
npm install
npm run build        # rebuilds assets/app.bundle.js after editing dev sources
npm run test:file    # automated QA in headless Chrome/Edge (file://, local HTTP sub-path, forms, responsive)
npm run check        # syntax-check server.mjs and the QA suite
```

- `npm install` only installs `esbuild` (a small build tool). The published site has **no runtime npm dependencies**.
- `npm run test:file` opens Chrome/Edge in headless mode using a temporary browser profile, writes screenshots and `qa-report.json` into `screenshots/`, and quits. It never contacts live form services.
- If the browser is not found automatically, set the `CHROME` environment variable to the Chrome/Edge executable:

  ```powershell
  # Windows PowerShell
  $env:CHROME = "C:\Program Files\Google\Chrome\Application\chrome.exe"; npm run test:file
  ```
  ```bash
  # macOS / Linux
  CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npm run test:file
  ```

- Use the `QA_PORT` environment variable if port `9335` (and 9336–9339) is already in use.
- Regenerating the embedded Earth textures with `node scripts/build-globe-textures.mjs` needs an internet connection; the generated `assets/globe-textures.js` is already included, so this is optional.

---

## 6. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Blank page or plain text instead of the site | The page was opened from inside a ZIP, files were moved, or JavaScript is disabled | Extract the folder first, keep `index.html`, `js/`, `css/`, `assets/` and `vendor/` together, and enable JavaScript. Open the browser console (`F12` → Console) to see the error. |
| Page loads but has no styling | `css/site.css` or `css/tokens.css` is missing or was renamed | Restore the `css/` folder and keep the `<link>` tags in `index.html` unchanged. |
| Fonts look like default serif/sans | `vendor/fonts/` was not copied or `vendor/fonts/fonts.css` is missing | Restore the whole `vendor/` folder (including `fonts/s/…`). |
| 3D globe missing (backdrop and text still show) | WebGL unavailable or disabled in the browser, or the canvas is blocked by an old GPU driver | Update the browser/graphics driver, enable hardware acceleration, or simply accept the graceful fallback. |
| An image doesn't appear after rebranding | Path typo or wrong extension in `js/config.js` | Use a `./assets/images/...` path, match the exact file name/extension, and avoid spaces or unusual characters in file names. |
| Form says "not connected yet" | `endpoint` is still `""` in `js/config.js` | Set `contact.endpoint` / `newsletter.endpoint` — see [CONTACT_FORM.md](CONTACT_FORM.md). |
| Form fails only on the live site, works locally | The endpoint's CORS policy doesn't allow your domain, or the URL is wrong | Check the browser Network tab; allow your deployed origin on the endpoint/provider. Some providers need the form to be tested from a real domain rather than `file://`. |
| Edits to `js/config.js` don't show | Browser cached the old file or the file wasn't saved | Hard-refresh (`Ctrl + Shift + R` / `Cmd + Shift + R`) and confirm the file was saved in the template folder you opened. |
| Social share preview shows the old title/image | Link crawlers read the static meta tags in `index.html` and cached old previews | Update the static `<title>`/meta in `index.html`; use an absolute `https://…` URL for `seo.ogImage`; re-scrape via your platform's debugger. |
| `npm run test:file` says browser target did not start | Chrome/Edge not found, or port is busy | Set `CHROME` to your browser executable and/or `QA_PORT` to a free port. |
| QA suite reports missing docs/screenshots | Those checks verify the complete packaged template | Make sure you run it in the full template folder, not on a stripped deployment copy. |

---

## 7. Next steps

- [Customize the template](../CUSTOMIZATION.md)
- [Connect the contact and newsletter forms](CONTACT_FORM.md)
- [Deploy the site](DEPLOYMENT.md)
- [Review licenses and credits](LICENSING.md)
