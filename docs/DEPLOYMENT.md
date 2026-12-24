# Deployment Guide

Explore World is a static website: one `index.html`, a CSS folder, a JS config file, one prebuilt application bundle, images and fonts. There is no backend, database, build pipeline or framework runtime to deploy. Any static host — or even a plain web server / FTP folder — can serve it.

---

## 1. Before you deploy

1. **Rebrand and proofread** `js/config.js` (see [../CUSTOMIZATION.md](../CUSTOMIZATION.md)).
2. **Replace placeholder contact details and social URLs.**
3. **Connect both forms** and make sure submissions reach you (see [CONTACT_FORM.md](CONTACT_FORM.md)). Remember that form endpoints must allow the CORS origin of your deployed domain.
4. If link-preview crawlers that don't run JavaScript matter to you, update the static `<title>`, description and Open Graph tags in `index.html` to match your config, and set `seo.ogImage` to an **absolute URL**:
   ```js
   seo: {
     title: "Atlas & Elm | Private Journeys",
     description: "Private, slow-travel itineraries…",
     ogImage: "https://yourdomain.com/assets/images/og-cover.jpg"
   }
   ```
   The runtime updates meta tags from config for browsers, but most social scrapers read the HTML source without executing scripts. Relative image URLs also don't resolve for them.
5. **Decide what to upload.** The site only needs:
   - `index.html`, `favicon.ico`
   - `js/config.js`
   - `css/tokens.css`, `css/site.css`
   - `assets/app.bundle.js`, `assets/images/*`
   - `vendor/fonts/fonts.css`, `vendor/fonts/s/*`
   - (optional, for developers) the dev sources in `assets/` if you rebuild on the server — not needed at runtime

   You can leave out `docs/`, `screenshots/`, `scripts/`, `server.mjs`, `package.json` and the markdown files from the public upload, or keep them — they are plain files and harmless. Leaving them out keeps the deployment smaller; the QA suite's static checks expect the full template folder, so run QA on the complete package before stripping it.

---

## 2. Recommended settings

| Setting | Recommendation |
| --- | --- |
| Output / publish directory | The folder containing `index.html` (root of the site) |
| Build command | None |
| HTTPS | Enable (required for a professional site and for some form providers) |
| Caching for `index.html` and `js/config.js` | `no-cache` (or very short) so edits go live promptly |
| Caching for `assets/app.bundle.js`, `css/`, `assets/images/`, `vendor/fonts/` | Can be cached long-term. The bundle/CSS file names are not content-hashed in this edition, so either use a shorter cache (e.g. 1 day) or add a version query string when you update them: `./assets/app.bundle.js?v=1.0.1`. |
| Compression | Enable Brotli/gzip on the host (default on Netlify, Cloudflare Pages, Vercel; the bundle compresses well) |
| Clean URLs / SPA rewrites | Not required — the site is a single `index.html` with hash-free section anchors handled by JavaScript scrolling |

The bundle (`assets/app.bundle.js`) is about 3.5 MB uncompressed; gzip/brotli typically reduces it to well under 1 MB. All fonts, images and the 3D globe textures are served locally, so there are no third-party runtime dependencies to whitelist.

---

## 3. Deploying to popular hosts

### Netlify (drag & drop)

1. Sign in at [app.netlify.com](https://app.netlify.com).
2. Open **Sites → Add new site → Deploy manually**.
3. Drag the whole template folder (the one containing `index.html`) onto the upload area.
4. Netlify gives you a `*.netlify.app` URL immediately. Add your custom domain under **Domain management**; HTTPS is provisioned automatically.
5. For subsequent updates, drag the folder again or connect a Git repository with build command *none* and publish directory `/`.

### Cloudflare Pages

1. In the Cloudflare dashboard go to **Workers & Pages → Create → Pages**.
2. Either upload your folder directly (Direct Upload) or connect a Git repository.
3. Framework preset: **None**; build command: empty; output directory: `/` (or the folder holding `index.html`).
4. Add a custom domain and HTTPS in the Pages project settings.

### Vercel

1. Go to [vercel.com/new](https://vercel.com/new) and import the project from Git, or use the Vercel CLI (`npx vercel --prod`) from the template folder.
2. Framework preset: **Other**. Leave build command empty and output directory as `.`.
3. Every push redeploys automatically; assign your domain under **Settings → Domains**.

### GitHub Pages

1. Create a repository and upload the files, keeping `index.html` at the **repository root** (or in `/docs` if you prefer and select that folder in settings). Do not wrap the files in an extra folder — the repository root must directly contain `index.html`, `assets/`, `css/`, `js/` and `vendor/`.
2. In **Settings → Pages**, under **Build and deployment**, choose **Deploy from a branch**, pick your branch (e.g. `main`) and the `/ (root)` folder, then save. No build command or GitHub Actions workflow is needed.
3. Wait a minute or two for the deployment to finish, then open `https://<user>.github.io/<repo>/` (or your custom domain). If GitHub itself shows a 404, re-check the repository name in the URL and that step 1's folder layout is correct.
4. The template uses only relative paths and routes the single page from any URL, so it works from the project sub-path `/repo/` — including direct links such as `https://<user>.github.io/<repo>/index.html`. The automated QA suite includes an HTTP pass that simulates this sub-path.

### Classic hosting (cPanel, Plesk, FTP, Amazon S3 + CloudFront)

1. Upload the site files to the web root (`public_html`, `www`, or an S3 bucket configured for static website hosting).
2. Keep the folder structure and file names exactly as they are (Linux hosts are case-sensitive).
3. Make sure `.css`, `.js`, `.jpg`, `.png`, `.ico`, `.woff2` are served with sensible MIME types (standard on all common hosts; `server.mjs` in the template has an example map).
4. Enable HTTPS (Let's Encrypt or your host's free certificate).

---

## 4. Domain, HTTPS and form CORS

- Point your domain's `A`/`ALIAS`/`CNAME` records at your host and enable HTTPS. Test with `https://` in the address bar.
- If you use a **custom backend** for the forms, set its CORS `Access-Control-Allow-Origin` to your live origin (e.g. `https://yourdomain.com`, plus `https://www.yourdomain.com` if both are used). Hosted services like Formspree/Getform/Basin/Web3Forms accept your requests from any origin.
- Some providers require the domain to be verified or the form to be tested from a real domain rather than `file://`; always test on your staging or live URL after deploying.

---

## 5. Post-deployment checklist

- [ ] Open the live URL on desktop, tablet and phone. Check the hero globe animates, all fonts load and images appear.
- [ ] Test the mobile menu, navigation, destination filters, destination modal, trip search (including validation), experiences accordion and story modals.
- [ ] Submit the contact form and newsletter form with real addresses and confirm delivery.
- [ ] Temporarily check the browser console and Network tab: no errors, no missing files, no unexpected third-party requests (only your configured form endpoint when submitting).
- [ ] Check social sharing previews (paste the URL into your platform's preview debugger). If the image or title is missing, update the static HTML meta tags and use an absolute `seo.ogImage`.
- [ ] Update `seo.title`, description and static meta in `index.html` so search results and previews show your brand, not the default template copy.
- [ ] Confirm the favicon shows in the browser tab.
- [ ] Verify `robots.txt` / sitemap if you use them (not included by default — add your own if needed).
- [ ] Run the QA suite one final time on the complete package after your last config edit (`npm run test:file`).

---

## 6. Updating a deployed site

1. Edit `js/config.js` (or images / content) locally and refresh the double-click version to confirm the change.
2. Re-upload/redeploy the changed files.
3. Hard-refresh the live site (`Ctrl + Shift + R`) if you still see the old version due to caching.
4. If you changed application sources in `assets/` rather than `config.js`, run `npm run build` first and upload the rebuilt `assets/app.bundle.js`. Adding `?v=2` to the bundle/CSS URLs in `index.html` helps bust long-lived caches after such updates.

---

## 7. What not to change

- Do not rename `index.html`, `js/config.js`, `css/site.css`, `css/tokens.css`, `vendor/fonts/fonts.css` or `assets/app.bundle.js` without also updating their references in `index.html` and the bundle.
- Do not switch `index.html` to ES modules or add `type="module"` — the classic bundle is what makes `file://` work.
- Do not put secret keys in `js/config.js`.
