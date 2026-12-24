#!/usr/bin/env node
/*
 * Explore World — automated file:// QA suite
 * ---------------------------------------------------------------------------
 * Runs the template in headless Chrome straight from disk (file://), no server
 * needed, and verifies:
 *   - static packaging: local asset paths, fonts, docs, no remote runtime URLs
 *   - desktop rendering, fonts, globe/starfield motion, navigation, filters,
 *     search + modals, accordion, stories, contact + newsletter validation,
 *     footer, accessibility basics, console and network health
 *   - a temporary copy with a customised js/config.js: branding, palette,
 *     content and contact/newsletter submissions against intercepted mock
 *     endpoints (loading, success, server error, timeout, network failure)
 *   - prefers-reduced-motion behaviour
 *   - mobile (390x844) and tablet (768x1024) layouts, menus and overflow
 *   - static HTTP hosting at a GitHub Pages-style sub-path (/ExploreWorld/)
 *     and at the domain root, using a throw-away local static server
 *
 * Requirements: Node.js 22+ (built-in WebSocket + fetch) and Chrome or Edge.
 * Override the browser path with the CHROME environment variable.
 * Usage: npm run test:file
 */
import {
  cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { Page, sleep } from './qa-harness.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = join(ROOT, 'screenshots');
const INDEX_URL = pathToFileURL(join(ROOT, 'index.html')).href;
const BASE_PORT = Number(process.env.QA_PORT || 9335);
const YEAR = new Date().getFullYear();
const results = [];
const startedAt = Date.now();

function check(name, pass, details = '') {
  results.push({ name, pass: !!pass, details: String(details ?? '').slice(0, 400) });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${details ? ` — ${String(details).slice(0, 260)}` : ''}`);
}
function group(title) { console.log(`\n== ${title} ==`); }
function sameJson(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
const low = (value) => String(value ?? '').toLowerCase();
const includesCI = (haystack, needle) => low(haystack).includes(low(needle));

const CONFIG = (() => {
  const sandbox = { window: {} };
  vm.runInNewContext(readFileSync(join(ROOT, 'js/config.js'), 'utf8'), sandbox, { filename: 'js/config.js' });
  return sandbox.window.EXPLORE_WORLD_CONFIG;
})();

const TITLES = {
  contactErrors: ['Please enter your name.', 'Please enter your email address.', 'Please tell us a little about your trip.'],
  shortMessage: 'Please add a little more detail (at least 10 characters).',
  invalidEmail: 'Please enter a valid email address.',
  newsletterEmpty: 'Please enter your email',
  newsletterInvalid: 'Please enter a valid email address',
  searchDestination: 'Choose a destination',
  searchDateRequired: 'Pick a travel date',
  searchDate: 'Date must be in the future',
  timeout: 'The request timed out. Please try again.',
};

/* ---------- helpers shared by several passes ---------- */

const setValue = (page, selector, value, kind = 'input') => page.evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  if (!el) throw new Error('missing field: ' + ${JSON.stringify(selector)});
  const proto = ${JSON.stringify(kind)} === 'select' ? HTMLSelectElement.prototype
    : ${JSON.stringify(kind)} === 'textarea' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(value)});
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  return el.value;
})()`);

const clickButton = (page, containerExpr, matcher, extra = '') => page.evaluate(`(() => {
  const root = ${containerExpr};
  if (!root) return false;
  const buttons = [...root.querySelectorAll('button')];
  const target = buttons.find((b) => ${matcher});
  if (!target) return false;
  target.click();
  return true;
})()`);

const dialogInfo = (page) => page.evaluate(`(() => {
  const dialogs = [...document.querySelectorAll('[role="dialog"]')];
  return {
    count: dialogs.length,
    text: dialogs.map((d) => d.innerText.replace(/\\s+/g, ' ').trim()).join(' || '),
    buttons: dialogs.flatMap((d) => [...d.querySelectorAll('button')].map((b) => (b.innerText || b.getAttribute('aria-label') || '').replace(/\\s+/g, ' ').trim())),
  };
})()`);

const waitNoDialog = (page, label = 'dialog to close') => page.waitFor(`document.querySelectorAll('[role="dialog"]').length === 0`, { timeout: 5000, label });

const scrollToSection = async (page, id, extra = 0) => {
  await page.evaluate(`(() => {
    const el = document.getElementById(${JSON.stringify(id)});
    const y = el.getBoundingClientRect().top + window.scrollY - ${Number(extra)};
    window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
    return true;
  })()`);
};

const sectionInView = (page, id, tolerance = 180) => page.evaluate(`(() => {
  const el = document.getElementById(${JSON.stringify(id)});
  if (!el) return false;
  const top = el.getBoundingClientRect().top;
  return top > -${tolerance} && top < ${tolerance};
})()`);

const waitSectionInView = (page, id, tolerance = 180, timeout = 6000) =>
  page.waitFor(`(() => { const el = document.getElementById(${JSON.stringify(id)}); if (!el) return false; const top = el.getBoundingClientRect().top; return top > -${tolerance} && top < ${tolerance}; })()`, { timeout, label: `${id} in view` });

const scrollThroughPage = async (page, { step = 460, pause = 110, extraPause = 900 } = {}) => {
  const total = await page.evaluate(`document.documentElement.scrollHeight`);
  for (let y = 0; y <= total; y += step) {
    await page.evaluate(`window.scrollTo({ top: ${y}, behavior: 'instant' })`);
    await sleep(pause);
  }
  await page.evaluate(`window.scrollTo({ top: ${total}, behavior: 'instant' })`);
  await sleep(extraPause);
};

/* Lazy-loaded images only start fetching once their section is near the
 * viewport, so stop briefly at each section with images and then finish at the
 * bottom of the page. */
const settleLazyImages = async (page) => {
  for (const id of ['destinations', 'experiences', 'about', 'inspiration', 'contact', 'newsletter']) {
    await scrollToSection(page, id, 80);
    await sleep(750);
  }
  await page.evaluate(`window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })`);
  await sleep(900);
};

/* Only images that are actually rendered count as broken. Several sections
 * render separate desktop and mobile variants of the same image; the unused
 * variant sits inside a display:none container and is intentionally never
 * fetched by the browser's lazy loader. */
const brokenImages = (page) => page.evaluate(`[...document.images].filter((img) => img.getClientRects().length > 0 && (!img.complete || img.naturalWidth === 0)).map((img) => (img.getAttribute('src') || '').split('/').pop())`);

const desktopCrop = { x: 318, y: 266, width: 660, height: 560 };

/* =====================================================================
 * 1. STATIC PACKAGING CHECKS
 * ===================================================================== */
function runStaticChecks() {
  group('Static packaging');
  const required = [
    'index.html', 'favicon.ico', 'js/config.js', 'css/site.css', 'css/tokens.css',
    'assets/app.bundle.js', 'vendor/fonts/fonts.css', 'server.mjs', 'package.json',
    'README.md', 'LICENSE.md', 'CHANGELOG.md', 'CUSTOMIZATION.md',
    'docs/INSTALLATION.md', 'docs/CONTACT_FORM.md', 'docs/DEPLOYMENT.md', 'docs/LICENSING.md',
    'scripts/qa-file.mjs', 'scripts/qa-harness.mjs', 'scripts/build-globe-textures.mjs',
    'assets/images/og-cover.jpg',
  ];
  const missing = required.filter((file) => !existsSync(join(ROOT, file)));
  check('Required deliverable files exist', missing.length === 0, missing.length ? `missing: ${missing.join(', ')}` : `${required.length} files`);

  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  check('index.html has no remote URLs', !/https?:\/\//i.test(html));
  check('index.html loads config before app bundle', html.indexOf('./js/config.js') > 0 && html.indexOf('./js/config.js') < html.indexOf('./assets/app.bundle.js'));
  check('index.html includes noscript fallback and viewport meta', /<noscript>/i.test(html) && /name="viewport"/i.test(html));
  check('index.html includes Open Graph and Twitter meta', /property="og:title"/.test(html) && /property="og:image"/.test(html) && /name="twitter:card"/.test(html));

  const localRefs = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]);
  const missingRefs = localRefs.filter((ref) => !existsSync(join(ROOT, ref.replace(/^\.\//, ''))));
  check('All local files referenced by index.html exist', missingRefs.length === 0, missingRefs.length ? missingRefs.join(', ') : localRefs.join(', '));

  const configPaths = new Set([
    CONFIG.brand.favicon, CONFIG.seo.ogImage, CONFIG.hero.backgroundImage, CONFIG.about.image, CONFIG.newsletter.image,
    ...CONFIG.portfolio.map((item) => item.image),
    ...CONFIG.services.items.map((item) => item.image),
    ...CONFIG.inspiration.stories.map((item) => item.image),
  ]);
  const missingAssets = [...configPaths].filter((ref) => !ref || !existsSync(join(ROOT, String(ref).replace(/^\.\//, ''))));
  check('All image/favicon paths in js/config.js exist', missingAssets.length === 0, missingAssets.length ? missingAssets.join(', ') : `${configPaths.size} assets`);

  const projectImages = [...CONFIG.portfolio.map((i) => i.image), ...CONFIG.services.items.map((i) => i.image), ...CONFIG.inspiration.stories.map((i) => i.image)];
  check('Portfolio, services and stories have the required fields', CONFIG.portfolio.every((i) => i.id && i.name && i.country && i.region && i.image && i.description) && CONFIG.services.items.every((i) => i.id && i.title && i.description && i.image) && CONFIG.inspiration.stories.every((i) => i.id && i.title && Array.isArray(i.body) && i.body.length > 0), `${projectImages.length} images`);

  const fontCss = readFileSync(join(ROOT, 'vendor/fonts/fonts.css'), 'utf8');
  const fontUrls = [...fontCss.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1].replace(/['"]/g, '').trim());
  const missingFonts = fontUrls.filter((ref) => !existsSync(join(ROOT, 'vendor/fonts', ref)));
  check('All @font-face files in vendor/fonts/fonts.css exist locally', missingFonts.length === 0 && fontUrls.length >= 18, `${fontUrls.length} font files`);

  const siteCss = readFileSync(join(ROOT, 'css/site.css'), 'utf8');
  const tokensCss = readFileSync(join(ROOT, 'css/tokens.css'), 'utf8');
  check('Stylesheets contain no remote URLs', !/url\(\s*['"]?https?:/i.test(siteCss) && !/@import\s+['"]https?:/i.test(siteCss) && !/https?:\/\//i.test(tokensCss));

  const bundle = readFileSync(join(ROOT, 'assets/app.bundle.js'), 'utf8');
  check('app.bundle.js is built and free of legacy CDN references', bundle.length > 1_000_000 && !/hercules-cdn\.com|_hercules|images\.unsplash\.com|convex\.cloud/.test(bundle), `${(bundle.length / 1024 / 1024).toFixed(2)} MB`);
  check('Shipped config has no live endpoints or obvious secrets', CONFIG.contact.endpoint === '' && CONFIG.newsletter.endpoint === '' && !/\b(sk_live_|sk_test_|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY)/.test(readFileSync(join(ROOT, 'js/config.js'), 'utf8')));

  const legacy = ['_hercules', '.hallmark', 'reference.html', 'README-CLIENT.txt', 'tokens.css', 'assets/index-B-h2Xyzz.css', 'assets/images/_download-report.json'].filter((file) => existsSync(join(ROOT, file)));
  check('Legacy build/reference artifacts removed from deliverable', legacy.length === 0, legacy.length ? `still present: ${legacy.join(', ')}` : 'clean');
}

/* =====================================================================
 * 2. DESKTOP PASS (default config, 1296x886)
 * ===================================================================== */
async function runDesktopPass() {
  group('Desktop pass — 1296×886, default config, file://');
  mkdirSync(SHOTS, { recursive: true });
  const page = await new Page({ port: BASE_PORT, width: 1296, height: 886 }).open();
  try {
    await page.navigate(INDEX_URL);
    await page.waitFor(`!!document.querySelector('#home canvas[data-engine]')`, { timeout: 12000, label: '3D globe canvas' }).catch(() => {});
    await page.evaluate(`document.fonts.ready.then(() => true)`, true);
    await sleep(1100);

    /* ----- boot, branding, fonts, structure ----- */
    const boot = await page.evaluate(`(() => {
      const meta = (sel) => document.querySelector(sel)?.getAttribute('content') || '';
      return {
        title: document.title,
        lang: document.documentElement.lang,
        dark: document.documentElement.classList.contains('dark'),
        description: meta('meta[name="description"]'),
        ogTitle: meta('meta[property="og:title"]'),
        ogDescription: meta('meta[property="og:description"]'),
        ogImage: meta('meta[property="og:image"]'),
        themeColor: meta('meta[name="theme-color"]'),
        icon: document.querySelector('link[rel="icon"]')?.getAttribute('href'),
        primary: getComputedStyle(document.documentElement).getPropertyValue('--primary').trim(),
      };
    })()`);
    check('Document title comes from config.seo.title', boot.title === CONFIG.seo.title, boot.title);
    check('Meta description / OG tags / theme-color / favicon come from config', boot.description === CONFIG.seo.description && boot.ogTitle === CONFIG.brand.name && boot.ogDescription === CONFIG.seo.description && boot.ogImage === CONFIG.seo.ogImage && boot.themeColor === CONFIG.theme.themeColor && boot.icon === CONFIG.brand.favicon, `${boot.ogTitle} · ${boot.themeColor} · ${boot.icon}`);
    check('html lang and dark class follow config', boot.lang === CONFIG.site.language && boot.dark, `lang=${boot.lang}`);
    check('Primary colour CSS variable applied from config.theme', boot.primary === CONFIG.theme.primary, boot.primary);

    const structure = await page.evaluate(`(() => {
      const sections = [...document.querySelectorAll('section[id]')].map((s) => s.id);
      const header = document.querySelector('#root header');
      const footer = document.querySelector('#site-footer');
      const h1s = [...document.querySelectorAll('h1')].map((h) => h.innerText.replace(/\\s+/g, ' ').trim());
      const navButtons = [...(header?.querySelectorAll('nav button') || [])].map((b) => b.innerText.trim());
      const css = [...document.styleSheets].map((sheet) => ({ href: (sheet.href || 'inline').split('/').pop(), rules: (() => { try { return sheet.cssRules.length; } catch { return -1; } })() }));
      const fonts = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/["']/g, ''));
      return {
        sections, headerText: header?.innerText.replace(/\\s+/g, ' ').trim() || '', footer: !!footer, h1s, navButtons, css,
        fonts: [...new Set(fonts)],
        brandText: header?.querySelector('button')?.innerText.replace(/\\s+/g, ' ').trim() || '',
        accent: [...(header?.querySelectorAll('span') || [])].filter((s) => s.textContent === 'World' && /text-primary/.test(s.className)).length,
      };
    })()`);
    const expectedSections = ['home', 'destinations', 'experiences', 'about', 'inspiration', 'contact', 'newsletter'];
    check('All seven page sections render with ids', expectedSections.every((id) => structure.sections.includes(id)), structure.sections.join(', '));
    check('Header and footer landmarks render', structure.footer && structure.headerText.length > 0);
    check('Single H1 matches hero title in config', structure.h1s.length === 1 && structure.h1s[0] === `${CONFIG.hero.titleLead} ${CONFIG.hero.titleAccent} ${CONFIG.hero.titleTail}`, structure.h1s.join(' | '));
    check('Header brand and accent word render from config', structure.brandText.startsWith(CONFIG.brand.name) && structure.accent >= 1, structure.brandText);
    check('Header navigation items match config.nav', sameJson(structure.navButtons, CONFIG.nav.map((n) => n.label)), structure.navButtons.join(' / '));
    const localSheets = ['fonts.css', 'tokens.css', 'site.css'].map((name) => structure.css.find((s) => s.href === name));
    const inlineSheets = structure.css.filter((s) => s.href === 'inline');
    check('All three local stylesheets and the inline runtime sheet are applied', localSheets.every(Boolean) && inlineSheets.some((s) => s.rules > 20), structure.css.map((s) => `${s.href}${s.rules >= 0 ? `(${s.rules})` : ''}`).join(', '));
    check('Local fonts load (Cormorant Garamond, Manrope, JetBrains Mono)', ['Cormorant Garamond', 'Manrope', 'JetBrains Mono'].every((f) => structure.fonts.includes(f)), structure.fonts.filter((f) => !/Fallback/.test(f)).join(', '));

    /* ----- hero 3D, starfield and motion ----- */
    const hero = await page.evaluate(`(() => {
      const canvas = document.querySelector('#home canvas[data-engine]');
      const star = document.querySelector('#home canvas[data-hero-starfield]');
      const gl = canvas ? (canvas.getContext('webgl2') || canvas.getContext('webgl')) : null;
      const rect = canvas?.getBoundingClientRect();
      let starData = null;
      if (star) { const ctx = star.getContext('2d'); window.__qaStarPrev = ctx.getImageData(0, 0, star.width, star.height).data.slice(); starData = [star.width, star.height]; }
      return {
        engine: canvas?.getAttribute('data-engine') || '', canvas: rect ? [Math.round(rect.width), Math.round(rect.height)] : null,
        gl: !!gl, halo: !!document.querySelector('[data-globe-halo]'), starData,
        heroBg: getComputedStyle(document.querySelector('#home > div[aria-hidden="true"]') || document.body).backgroundImage.slice(0, 20),
      };
    })()`);
    check('3D hero globe canvas mounts with WebGL and halo', hero.gl && hero.canvas && hero.canvas[0] > 200 && hero.canvas[1] > 200 && hero.halo && /r1\d\d/.test(hero.engine), `${hero.engine} · ${hero.canvas?.join('×')}`);
    check('Procedural starfield canvas mounts', Array.isArray(hero.starData) && hero.starData[0] > 100, hero.starData ? hero.starData.join('×') : 'missing');

    await sleep(700);
    const starDiff = await page.evaluate(`(() => {
      const star = document.querySelector('#home canvas[data-hero-starfield]');
      const d = star.getContext('2d').getImageData(0, 0, star.width, star.height).data;
      const prev = window.__qaStarPrev;
      let changed = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (Math.abs(d[i] - prev[i]) + Math.abs(d[i + 1] - prev[i + 1]) + Math.abs(d[i + 2] - prev[i + 2]) > 18) changed++;
      }
      return changed;
    })()`);
    check('Starfield twinkles under normal motion', starDiff > 50, `${starDiff} pixels changed in 0.7s`);

    await page.screenshot('desktop-hero.jpg', { dir: SHOTS });
    const cropA = await page.send('Page.captureScreenshot', { format: 'png', clip: { ...desktopCrop, scale: 1 } });
    await sleep(1300);
    const cropB = await page.send('Page.captureScreenshot', { format: 'png', clip: { ...desktopCrop, scale: 1 } });
    check('Hero globe and rim render and animate under normal motion', cropA.data !== cropB.data && cropA.data.length > 50000, `${Math.round(cropA.data.length / 1024)} KB crop`);

    /* ----- scroll through, lazy images, reveals, overflow ----- */
    await scrollThroughPage(page);
    await settleLazyImages(page);
    const afterScroll = await page.evaluate(`(() => {
      const hidden = [...document.querySelectorAll('#root *')].filter((el) => {
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0
          && rect.bottom > 0 && rect.top < innerHeight
          && Number(style.opacity) < 0.05 && el.getAttribute('aria-hidden') !== 'true' && !/group-hover:/.test(el.className);
      });
      return { hidden: hidden.length, sample: hidden.slice(0, 4).map((el) => el.tagName + '.' + String(el.className).slice(0, 50)) };
    })()`);
    check('All reveal-on-scroll content becomes visible after scrolling', afterScroll.hidden === 0, afterScroll.hidden ? afterScroll.sample.join(' | ') : 'no hidden content');
    const broken = await brokenImages(page);
    const imgCount = await page.evaluate(`document.images.length`);
    check('Every image loads locally with no broken paths', broken.length === 0 && imgCount >= 16, `${imgCount} images${broken.length ? `, broken: ${broken.join(', ')}` : ''}`);
    const overflowDesktop = await page.evaluate(`document.documentElement.scrollWidth - window.innerWidth`);
    check('No horizontal overflow at desktop width', overflowDesktop <= 1, `scrollWidth − innerWidth = ${overflowDesktop}px`);

    /* ----- accessibility basics ----- */
    const a11y = await page.evaluate(`(() => {
      const visible = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
      const namelessButtons = [...document.querySelectorAll('button')].filter((b) => visible(b) && !(b.innerText || '').trim() && !b.getAttribute('aria-label') && !b.getAttribute('title')).length;
      const unlabeled = [...document.querySelectorAll('input, select, textarea')].filter((el) => visible(el) && !(el.labels && el.labels.length) && !el.getAttribute('aria-label')).map((el) => el.id || el.name || el.type);
      const noAlt = [...document.images].filter((img) => !img.hasAttribute('alt')).map((img) => img.src.split('/').pop());
      const ids = [...document.querySelectorAll('[id]')].map((el) => el.id);
      const dupes = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
      const emptyLinks = [...document.querySelectorAll('a')].filter((a) => !a.getAttribute('href') || a.getAttribute('href') === '#').length;
      return { namelessButtons, unlabeled, noAlt, dupes, emptyLinks };
    })()`);
    check('Accessibility basics: named buttons, labelled fields, image alts, unique ids, real links', a11y.namelessButtons === 0 && a11y.unlabeled.length === 0 && a11y.noAlt.length === 0 && a11y.dupes.length === 0 && a11y.emptyLinks === 0, JSON.stringify(a11y));
    const noRemote = page.requestUrls.filter((url) => /^https?:/i.test(url));
    const failed = page.failures.filter((f) => !f.canceled && !/favicon/.test(f.url));
    check('Default page makes no remote requests', noRemote.length === 0, noRemote.slice(0, 3).join(', ') || '100% local');
    check('Default page has no failed local requests', failed.length === 0, failed.slice(0, 3).map((f) => `${f.url.split('/').pop()}: ${f.error}`).join(', '));

    /* ----- hero CTAs and header navigation ----- */
    await page.evaluate(`window.scrollTo({ top: 0, behavior: 'instant' })`);
    await sleep(700);
    await clickButton(page, `document.querySelector('#home')`, `/Start Your Journey/.test(b.innerText)`);
    await waitSectionInView(page, 'experiences').catch(() => {});
    check('Hero secondary CTA scrolls to Experiences', await sectionInView(page, 'experiences'));

    await page.evaluate(`window.scrollTo({ top: 0, behavior: 'instant' })`);
    await sleep(500);
    await clickButton(page, `document.querySelector('#home')`, `/Explore Destinations/.test(b.innerText)`);
    await waitSectionInView(page, 'destinations').catch(() => {});
    check('Hero primary CTA scrolls to Destinations', await sectionInView(page, 'destinations'));

    await page.evaluate(`window.scrollTo({ top: 0, behavior: 'instant' })`);
    await sleep(500);
    await clickButton(page, `document.querySelector('#home')`, `/scroll/i.test(b.getAttribute('aria-label') || '')`);
    await waitSectionInView(page, 'destinations').catch(() => {});
    check('Hero scroll cue scrolls to Destinations', await sectionInView(page, 'destinations'));

    await page.evaluate(`window.scrollTo({ top: 0, behavior: 'instant' })`);
    await sleep(500);
    await clickButton(page, `document.querySelector('header')`, `/^Plan a Trip$/.test(b.innerText.trim())`);
    await waitSectionInView(page, 'destinations').catch(() => {});
    check('Header "Plan a Trip" button scrolls to Destinations', await sectionInView(page, 'destinations'));

    const navResults = [];
    for (const item of CONFIG.nav.filter((n) => n.id !== 'home')) {
      await sleep(350);
      const clicked = await clickButton(page, `document.querySelector('header nav')`, `b.innerText.trim() === ${JSON.stringify(item.label)}`);
      const arrived = await page.waitFor(`(() => { const el = document.getElementById(${JSON.stringify(item.id)}); if (!el) return false; const top = el.getBoundingClientRect().top; return top > -200 && top < 200; })()`, { timeout: 5000 }).then(() => true).catch(() => false);
      await sleep(500);
      const active = await page.evaluate(`(() => { const b = [...document.querySelectorAll('header nav button')].find((x) => x.innerText.trim() === ${JSON.stringify(item.label)}); return !!b && /text-foreground/.test(b.className) && !/text-muted-foreground/.test(b.className); })()`);
      navResults.push({ label: item.label, clicked, arrived, active });
    }
    check('Header navigation scrolls to every section', navResults.every((r) => r.clicked && r.arrived), navResults.map((r) => `${r.label}:${r.arrived ? 'ok' : 'no'}`).join(' '));
    check('Scroll-spy highlights the active nav item', navResults.every((r) => r.active), navResults.map((r) => `${r.label}:${r.active ? 'on' : 'off'}`).join(' '));
    await clickButton(page, `document.querySelector('header nav')`, `b.innerText.trim() === 'Home'`);
    await page.waitFor(`window.scrollY < 30`, { timeout: 4000 }).catch(() => {});
    check('Header "Home" returns to top', (await page.evaluate(`window.scrollY`)) < 30);
    await sleep(500);

    /* ----- destinations: filters, count, empty state ----- */
    await scrollToSection(page, 'destinations');
    await sleep(950);
    await page.screenshot('desktop-destinations.jpg', { dir: SHOTS });

    const chipsInitial = await page.evaluate(`(() => [...document.querySelectorAll('.ew-chip')].map((b) => ({ text: b.innerText.replace(/\\s+/g, ' ').trim(), pressed: b.getAttribute('aria-pressed'), count: b.querySelector('.ew-chip-count')?.innerText.trim() })))()`);
    const expRegions = [];
    for (const item of CONFIG.portfolio) if (!expRegions.includes(item.region)) expRegions.push(item.region);
    const expectedChips = [{ text: `${CONFIG.destinations.allLabel} ${CONFIG.portfolio.length}`, pressed: 'true', count: String(CONFIG.portfolio.length) }, ...expRegions.map((region) => ({ text: `${region} ${CONFIG.portfolio.filter((i) => i.region === region).length}`, pressed: 'false', count: String(CONFIG.portfolio.filter((i) => i.region === region).length) }))];
    check('Destination filter chips and counts derive from portfolio', sameJson(chipsInitial, expectedChips), chipsInitial.map((c) => c.text).join(' | '));

    const expectedCountLine = (n) => CONFIG.destinations.countLabel.replace('{count}', String(n).padStart(2, '0')).replace('{total}', String(CONFIG.portfolio.length));
    const cardsNow = () => page.evaluate(`(() => { const cards = [...document.querySelectorAll('#destinations div.grid > div > div[class*="h-[460px]"]')]; return { count: cards.length, names: cards.map((c) => c.querySelector('h3')?.innerText.trim()), countLine: [...document.querySelectorAll('#destinations div.font-mono')].map((d) => d.innerText.replace(/\\s+/g, ' ').trim()).find((t) => /curated collection/i.test(t)) || '' }; })()`);
    const initialCards = await cardsNow();
    check('Destinations section shows all portfolio cards by default', initialCards.count === CONFIG.portfolio.length && sameJson(initialCards.names, CONFIG.portfolio.map((i) => i.name)) && low(initialCards.countLine) === low(expectedCountLine(CONFIG.portfolio.length)), `${initialCards.count} cards · ${initialCards.countLine}`);

    const filterChecks = [];
    for (const region of expRegions) {
      await clickButton(page, `document.querySelector('#destinations')`, `b.classList.contains('ew-chip') && b.innerText.trim().startsWith(${JSON.stringify(region)})`);
      const wanted = CONFIG.portfolio.filter((i) => i.region === region).map((i) => i.name);
      await page.waitFor(`document.querySelectorAll('#destinations div.grid > div > div[class*="h-[460px]"]').length === ${wanted.length}`, { timeout: 3000 }).catch(() => {});
      await sleep(350);
      const cards = await cardsNow();
      const pressed = await page.evaluate(`(() => [...document.querySelectorAll('.ew-chip')].map((b) => b.getAttribute('aria-pressed')))()`);
      const ok = cards.count === wanted.length && sameJson([...cards.names].sort(), [...wanted].sort()) && low(cards.countLine) === low(expectedCountLine(wanted.length)) && pressed.filter((p) => p === 'true').length === 1;
      filterChecks.push({ region, ok, names: cards.names });
      if (region === expRegions[0]) await page.screenshot('desktop-destinations-filter.jpg', { dir: SHOTS });
    }
    check('Region filters show the right cards, count and aria-pressed state', filterChecks.every((f) => f.ok), filterChecks.map((f) => `${f.region}: ${f.names.join(', ')}`).join(' | '));
    await clickButton(page, `document.querySelector('#destinations')`, `b.classList.contains('ew-chip') && b.innerText.trim().startsWith(${JSON.stringify(CONFIG.destinations.allLabel)})`);
    await page.waitFor(`document.querySelectorAll('#destinations div.grid > div > div[class*="h-[460px]"]').length === ${CONFIG.portfolio.length}`, { timeout: 3000 }).catch(() => {});
    await sleep(400);
    check('"All destinations" chip restores every card', (await cardsNow()).count === CONFIG.portfolio.length);

    /* ----- destination detail modal ----- */
    const openDestination = async (name) => page.evaluate(`(() => {
      const card = [...document.querySelectorAll('#destinations div.grid > div > div[class*="h-[460px]"]')].find((c) => c.querySelector('h3')?.innerText.trim() === ${JSON.stringify(name)});
      if (!card) return false;
      const btn = [...card.querySelectorAll('button')].find((b) => /Explore/i.test(b.innerText));
      if (!btn) return false;
      btn.click();
      return true;
    })()`);
    const firstDest = CONFIG.portfolio[0];
    await openDestination(firstDest.name);
    await page.waitFor(`document.querySelectorAll('[role="dialog"]').length === 1`, { timeout: 4000, label: 'destination modal' }).catch(() => {});
    await sleep(500);
    const destDialog = await dialogInfo(page);
    const expBestTime = firstDest.bestTime || '';
    const expStay = firstDest.idealStay || '';
    check('Destination "Explore" opens a detail modal with full trip info', destDialog.count === 1 && [firstDest.name, firstDest.country, firstDest.coords, firstDest.description, CONFIG.destinations.modalNote, CONFIG.destinations.modalCta, expBestTime, expStay, ...firstDest.highlights].every((part) => includesCI(destDialog.text, part)), destDialog.text.slice(0, 150));
    await page.screenshot('desktop-destination-modal.jpg', { dir: SHOTS });
    await clickButton(page, `document.querySelector('[role="dialog"]')`, `/^Close$/.test((b.innerText || b.getAttribute('aria-label') || '').trim())`);
    await waitNoDialog(page).catch(() => {});
    check('Destination modal closes with the Close button', (await dialogInfo(page)).count === 0);

    const secondDest = CONFIG.portfolio[1];
    await openDestination(secondDest.name);
    await page.waitFor(`document.querySelectorAll('[role="dialog"]').length === 1`, { timeout: 4000 });
    await sleep(350);
    const secondDialog = await dialogInfo(page);
    await page.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }))`);
    await waitNoDialog(page).catch(() => {});
    check('Destination modal opens for other cards and closes with Escape', secondDialog.text.includes(secondDest.name) && (await dialogInfo(page)).count === 0);

    await openDestination(firstDest.name);
    await page.waitFor(`document.querySelectorAll('[role="dialog"]').length === 1`, { timeout: 4000 });
    await sleep(350);
    await clickButton(page, `document.querySelector('[role="dialog"]')`, `b.innerText.includes(${JSON.stringify(CONFIG.destinations.modalCta)})`);
    await waitNoDialog(page).catch(() => {});
    await waitSectionInView(page, 'contact', 220, 6000).catch(() => {});
    await sleep(600);
    check('Destination modal CTA closes the modal and scrolls to Contact', (await dialogInfo(page)).count === 0 && await sectionInView(page, 'contact', 240));

    /* ----- trip search form + trip modal ----- */
    await scrollToSection(page, 'destinations');
    await sleep(700);
    const searchSubmit = () => page.evaluate(`document.querySelector('#destinations form button[type="submit"]').click()`);
    const searchAlert = () => page.evaluate(`document.querySelector('#destinations form p[role="alert"]')?.innerText.trim() || ''`);

    await searchSubmit();
    await sleep(450);
    check('Trip search rejects an empty destination', (await searchAlert()).includes(TITLES.searchDestination), await searchAlert());

    await setValue(page, '#destinations form select', CONFIG.portfolio[4].id, 'select');
    await sleep(200);
    await searchSubmit();
    await sleep(500);
    check('Trip search requires a travel date once a destination is chosen', (await searchAlert()).includes(TITLES.searchDateRequired), await searchAlert());

    await setValue(page, '#destinations form input[type="date"]', '2000-01-01');
    await sleep(200);
    await searchSubmit();
    await sleep(500);
    check('Trip search rejects a past travel date', (await searchAlert()).includes(TITLES.searchDate), await searchAlert());

    const future = new Date();
    future.setDate(future.getDate() + 200);
    const isoDate = `${future.getFullYear()}-${String(future.getMonth() + 1).padStart(2, '0')}-${String(future.getDate()).padStart(2, '0')}`;
    await setValue(page, '#destinations form input[type="date"]', isoDate);
    await sleep(200);
    await clickButton(page, `document.querySelector('#destinations form')`, `b.getAttribute('aria-label') === 'More travelers'`);
    await clickButton(page, `document.querySelector('#destinations form')`, `b.getAttribute('aria-label') === 'More travelers'`);
    await clickButton(page, `document.querySelector('#destinations form')`, `b.getAttribute('aria-label') === 'Fewer travelers'`);
    await sleep(250);
    const travelerText = await page.evaluate(`document.querySelector('#destinations form [aria-label="More travelers"]')?.parentElement?.innerText.replace(/\\s+/g, ' ').trim() || ''`);
    await searchSubmit();
    await page.waitFor(`document.querySelectorAll('[role="dialog"]').length === 1`, { timeout: 4000, label: 'trip modal' }).catch(() => {});
    await sleep(500);
    const tripDialog = await dialogInfo(page);
    check('Traveler stepper updates the guest count', /3 guests/.test(travelerText), travelerText);
    check('Trip search opens a trip-idea modal with destination, date, travelers and config note', tripDialog.count === 1 && tripDialog.text.includes(CONFIG.portfolio[4].name) && /YOUR TRIP IDEA/i.test(tripDialog.text) && /3 travelers/.test(tripDialog.text) && new RegExp(String(future.getFullYear())).test(tripDialog.text) && tripDialog.text.includes(CONFIG.destinations.modalCta), tripDialog.text.slice(0, 190));
    await page.screenshot('desktop-trip-modal.jpg', { dir: SHOTS });
    await clickButton(page, `document.querySelector('[role="dialog"]')`, `/^Close$/.test((b.innerText || b.getAttribute('aria-label') || '').trim())`);
    await waitNoDialog(page).catch(() => {});
    check('Trip modal closes', (await dialogInfo(page)).count === 0);

    /* ----- experiences accordion ----- */
    await scrollToSection(page, 'experiences');
    await sleep(950);
    await page.screenshot('desktop-experiences.jpg', { dir: SHOTS });
    const accState = () => page.evaluate(`[...document.querySelectorAll('#experiences button[aria-expanded]')].map((b) => ({ title: b.innerText.replace(/\\s+/g, ' ').trim(), expanded: b.getAttribute('aria-expanded') === 'true' }))`);
    const accBefore = await accState();
    check('Experiences list renders all service titles with the first item open', accBefore.length === CONFIG.services.items.length && accBefore.every((a, i) => a.title.includes(CONFIG.services.items[i].title) && a.expanded === (i === 0)), accBefore.map((a) => `${a.expanded ? '▾' : '▸'} ${a.title.slice(0, 24)}`).join(' | '));
    const secondService = CONFIG.services.items[1];
    await clickButton(page, `document.querySelector('#experiences')`, `b.getAttribute('aria-expanded') !== null && b.innerText.includes(${JSON.stringify(secondService.title)})`);
    await page.waitFor(`[...document.querySelectorAll('#experiences button[aria-expanded="true"]')].some((b) => b.innerText.includes(${JSON.stringify(secondService.title)}))`, { timeout: 4000 }).catch(() => {});
    await sleep(550);
    const accAfter = await accState();
    const openPanelText = await page.evaluate(`(() => { const btn = [...document.querySelectorAll('#experiences button[aria-expanded="true"]')][0]; return btn ? (btn.innerText || '').replace(/\\s+/g, ' ').trim() : ''; })()`);
    check('Experiences accordion switches open item on click and shows its content', accAfter.filter((a) => a.expanded).length === 1 && accAfter[1].expanded === true && accAfter[0].expanded === false && [secondService.title, secondService.tagline, secondService.description].every((part) => includesCI(openPanelText, part)), openPanelText.slice(0, 130));
    await clickButton(page, `document.querySelector('#experiences')`, `/Find a destination for your mood/i.test(b.innerText)`);
    await waitSectionInView(page, 'destinations', 200, 5000).catch(() => {});
    check('Experiences CTA scrolls to Destinations', await sectionInView(page, 'destinations', 220));

    /* ----- about ----- */
    await scrollToSection(page, 'about');
    await sleep(900);
    const aboutInfo = await page.evaluate(`(() => ({
      text: document.getElementById('about').innerText.replace(/\\s+/g, ' '),
      img: (() => { const img = document.querySelector('#about img'); return img ? { alt: img.alt, ok: img.complete && img.naturalWidth > 0 } : null; })(),
    }))()`);
    check('About section renders every point, the quote and the configured image', CONFIG.about.points.every((p) => includesCI(aboutInfo.text, p.title) && includesCI(aboutInfo.text, p.text)) && includesCI(aboutInfo.text, CONFIG.about.quote) && includesCI(aboutInfo.text, CONFIG.about.quoteLabel) && aboutInfo.img?.ok && aboutInfo.img.alt === CONFIG.about.imageAlt, `${aboutInfo.img?.alt} · quote label “${CONFIG.about.quoteLabel}”`);
    await page.screenshot('desktop-about.jpg', { dir: SHOTS });

    /* ----- inspiration stories ----- */
    await scrollToSection(page, 'inspiration');
    await sleep(950);
    await page.screenshot('desktop-inspiration.jpg', { dir: SHOTS });
    const storyTitles = await page.evaluate(`[...document.querySelectorAll('#inspiration button')].map((b) => b.innerText.replace(/\\s+/g, ' ').trim()).filter(Boolean)`);
    check('Inspiration section lists every story from config', CONFIG.inspiration.stories.every((s) => storyTitles.some((t) => t.includes(s.title))), storyTitles.map((t) => t.slice(0, 24)).join(' | '));
    const openStory = (title) => clickButton(page, `document.querySelector('#inspiration')`, `b.innerText.includes(${JSON.stringify(title)})`);
    const firstStory = CONFIG.inspiration.stories[0];
    await openStory(firstStory.title);
    await page.waitFor(`document.querySelectorAll('[role="dialog"]').length === 1`, { timeout: 4000 }).catch(() => {});
    await sleep(500);
    const storyDialog = await dialogInfo(page);
    check('Story button opens a modal with the full article', storyDialog.count === 1 && [firstStory.category, firstStory.title, firstStory.excerpt, firstStory.readTime, ...firstStory.body].every((part) => includesCI(storyDialog.text, part)), storyDialog.text.slice(0, 150));
    await page.screenshot('desktop-story-modal.jpg', { dir: SHOTS });
    await clickButton(page, `document.querySelector('[role="dialog"]')`, `/^Close$/.test((b.innerText || b.getAttribute('aria-label') || '').trim())`);
    await waitNoDialog(page).catch(() => {});
    check('Story modal closes with the Close button', (await dialogInfo(page)).count === 0);
    const secondStory = CONFIG.inspiration.stories[1];
    await openStory(secondStory.title);
    await page.waitFor(`document.querySelectorAll('[role="dialog"]').length === 1`, { timeout: 4000 });
    await sleep(350);
    const secondStoryText = (await dialogInfo(page)).text;
    await page.evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }))`);
    await waitNoDialog(page).catch(() => {});
    check('Second story opens and Escape closes the modal', secondStoryText.includes(secondStory.title) && (await dialogInfo(page)).count === 0);

    /* ----- contact section + validation + unconfigured state ----- */
    await scrollToSection(page, 'contact');
    await sleep(1000);
    await page.screenshot('desktop-contact.jpg', { dir: SHOTS });
    const contactUi = await page.evaluate(`(() => {
      const section = document.getElementById('contact');
      return {
        labels: [...section.querySelectorAll('label')].map((l) => l.innerText.trim()),
        options: [...section.querySelectorAll('datalist option')].map((o) => o.value),
        channels: [...section.querySelectorAll('.ew-contact-channel')].map((li) => ({ text: li.innerText.replace(/\\s+/g, ' ').trim(), href: li.querySelector('a')?.getAttribute('href') || '' })),
        note: section.querySelector('.ew-form-note')?.innerText.trim() || '',
        submit: section.querySelector('button[type="submit"]')?.innerText.replace(/\\s+/g, ' ').trim() || '',
      };
    })()`);
    check('Contact labels, privacy note and submit label come from config', sameJson(contactUi.labels, [CONFIG.contact.nameLabel, CONFIG.contact.emailLabel, CONFIG.contact.interestLabel, CONFIG.contact.messageLabel]) && contactUi.note === CONFIG.contact.privacyNote && contactUi.submit === CONFIG.contact.submitLabel, contactUi.labels.join(' / '));
    const mail = contactUi.channels.find((c) => c.href.startsWith('mailto:'));
    const tel = contactUi.channels.find((c) => c.href.startsWith('tel:'));
    check('Contact channels show email, phone, studio and hours from config', mail?.href === `mailto:${CONFIG.contact.email}` && tel?.href === `tel:${CONFIG.contact.phone.replace(/[^+0-9]/g, '')}` && contactUi.channels.some((c) => c.text.includes(CONFIG.contact.address)) && contactUi.channels.some((c) => c.text.includes(CONFIG.contact.hours)), `${contactUi.channels.length} channels`);
    check('Interest suggestions come from configured services', sameJson(contactUi.options, CONFIG.services.items.map((s) => s.title)), contactUi.options.join(', '));

    const contactErrors = () => page.evaluate(`[...document.querySelectorAll('#contact form p[role="alert"].ew-field-error')].map((p) => p.innerText.trim())`);
    const submitContact = () => clickButton(page, `document.querySelector('#contact form')`, `b.type === 'submit'`);

    await submitContact();
    await sleep(350);
    check('Empty contact submit shows inline errors for required fields without sending', sameJson(await contactErrors(), TITLES.contactErrors) && page.requestUrls.every((u) => !/forms\.example\.test/.test(u)), (await contactErrors()).join(' | '));

    await setValue(page, '#contact-name', 'Alex Morgan');
    await setValue(page, '#contact-email', 'alex@example');
    await setValue(page, '#contact-message', 'Too short', 'textarea');
    await submitContact();
    await sleep(350);
    check('Contact validation catches malformed email and short message', sameJson(await contactErrors(), [TITLES.invalidEmail, TITLES.shortMessage]), (await contactErrors()).join(' | '));

    await setValue(page, '#contact-email', 'alex@example.com');
    await setValue(page, '#contact-interest', CONFIG.services.items[1].title);
    await setValue(page, '#contact-message', 'We would love a two-week trip to the Greek islands next June, with quiet hotels and a sailing day.', 'textarea');
    await submitContact();
    await page.waitFor(`!!document.querySelector('#contact .ew-form-status')`, { timeout: 4000 }).catch(() => {});
    await sleep(400);
    const unconfigured = await page.evaluate(`(() => { const s = document.querySelector('#contact .ew-form-status'); return { text: s?.innerText.replace(/\\s+/g, ' ').trim() || '', state: s?.getAttribute('data-state') || '', role: s?.getAttribute('role') || '', name: document.querySelector('#contact-name')?.value || '', message: document.querySelector('#contact-message')?.value || '', disabled: document.querySelector('#contact form button[type="submit"]')?.disabled }; })()`);
    check('Contact form with no endpoint shows honest "not connected" error and keeps input', unconfigured.text === CONFIG.contact.notConfiguredMessage && unconfigured.state === 'error' && unconfigured.role === 'alert' && unconfigured.name === 'Alex Morgan' && unconfigured.message.length > 40 && unconfigured.disabled === false, unconfigured.text);
    await page.screenshot('desktop-contact-unconfigured.jpg', { dir: SHOTS });
    await setValue(page, '#contact-name', 'Alex Morgan Jr.');
    await sleep(350);
    check('Editing the contact form clears the stale status message', await page.evaluate(`!document.querySelector('#contact .ew-form-status')`));

    /* ----- newsletter ----- */
    await scrollToSection(page, 'newsletter');
    await sleep(950);
    await page.screenshot('desktop-newsletter.jpg', { dir: SHOTS });
    const submitNewsletter = () => clickButton(page, `document.querySelector('#newsletter form')`, `b.type === 'submit'`);
    await submitNewsletter();
    await sleep(350);
    check('Empty newsletter submit asks for an email', (await page.evaluate(`document.getElementById('newsletter-email-error')?.innerText.trim() || ''`)) === TITLES.newsletterEmpty);
    await setValue(page, '#newsletter-email', 'reader@example');
    await submitNewsletter();
    await sleep(350);
    check('Invalid newsletter email is rejected', (await page.evaluate(`document.getElementById('newsletter-email-error')?.innerText.trim() || ''`)) === TITLES.newsletterInvalid);
    await setValue(page, '#newsletter-email', 'reader@example.com');
    await submitNewsletter();
    await page.waitFor(`!!document.querySelector('#newsletter-status')`, { timeout: 4000 }).catch(() => {});
    await sleep(350);
    const nlUnconfigured = await page.evaluate(`(() => { const s = document.getElementById('newsletter-status'); return { text: s?.innerText.replace(/\\s+/g, ' ').trim() || '', state: s?.getAttribute('data-state') || '', role: s?.getAttribute('role') || '', email: document.getElementById('newsletter-email')?.value || '', feedbackRole: s?.querySelector('span')?.getAttribute('role') || '' }; })()`);
    check('Newsletter with no endpoint shows honest "not connected" error and keeps email', nlUnconfigured.text === CONFIG.newsletter.notConfiguredMessage && nlUnconfigured.state === 'error' && nlUnconfigured.role === 'alert' && nlUnconfigured.email === 'reader@example.com', nlUnconfigured.text);
    await setValue(page, '#newsletter-email', 'reader@example.org');
    await sleep(350);
    check('Editing the newsletter email clears the stale status', await page.evaluate(`!document.getElementById('newsletter-status')`));

    /* ----- footer ----- */
    await page.evaluate(`window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })`);
    await sleep(800);
    await page.screenshot('desktop-footer.jpg', { dir: SHOTS });
    const footerInfo = await page.evaluate(`(() => {
      const footer = document.getElementById('site-footer');
      return {
        present: !!footer,
        text: footer?.innerText.replace(/\\s+/g, ' ').trim() || '',
        buttons: [...(footer?.querySelectorAll('button') || [])].map((b) => b.innerText.trim()),
        social: [...(footer?.querySelectorAll('a[target="_blank"]') || [])].map((a) => ({ label: (a.getAttribute('aria-label') || a.innerText || '').trim(), href: a.getAttribute('href'), rel: a.getAttribute('rel') || '' })),
        email: footer?.querySelector('a[href^="mailto:"]')?.getAttribute('href') || '',
        phone: footer?.querySelector('a[href^="tel:"]')?.getAttribute('href') || '',
      };
    })()`);
    const copyright = CONFIG.footer.copyright.replace(/\{year\}/g, String(YEAR)).replace(/\{brand\}/g, CONFIG.brand.name);
    check('Footer renders config navigation, social links, contact links, copyright and tagline', footerInfo.present && sameJson(footerInfo.buttons, [...CONFIG.nav.map((n) => n.label), CONFIG.footer.inspirationLabel]) && footerInfo.social.length === CONFIG.social.length && footerInfo.social.every((s, i) => s.href === CONFIG.social[i].url && /noopener/.test(s.rel) && s.label === CONFIG.social[i].label) && footerInfo.email === `mailto:${CONFIG.contact.email}` && footerInfo.phone === `tel:${CONFIG.contact.phone.replace(/[^+0-9]/g, '')}` && footerInfo.text.includes(copyright) && footerInfo.text.includes(CONFIG.footer.tagline), footerInfo.social.map((s) => s.label).join(', '));
    await clickButton(page, `document.getElementById('site-footer')`, `b.innerText.trim() === ${JSON.stringify(CONFIG.nav.find((n) => n.id === 'contact').label)}`);
    await waitSectionInView(page, 'contact', 240, 5000).catch(() => {});
    check('Footer navigation links scroll back to sections', await sectionInView(page, 'contact', 240));

    /* ----- console + network summary for the default page ----- */
    const remote = page.requestUrls.filter((url) => /^https?:/i.test(url));
    const failures = page.failures.filter((f) => !f.canceled);
    const allowedLogs = page.allowClockWarningOnly();
    check('Desktop pass produces no remote requests from default config', remote.length === 0, remote.slice(0, 3).join(', ') || `${page.requestUrls.length} local requests`);
    check('Desktop pass has no failed requests', failures.length === 0, failures.slice(0, 3).map((f) => `${String(f.url).split('/').pop()}: ${f.error}`).join(', '));
    check('Desktop pass has no console errors or unexpected warnings and no uncaught exceptions', allowedLogs.length === 0 && page.exceptions.length === 0, [...allowedLogs, ...page.exceptions].slice(0, 2).join(' | ') || 'clean console (one THREE.Clock deprecation notice ignored)');
  } finally {
    await page.close();
  }
}

/* =====================================================================
 * 3. REBRAND + CONFIGURED ENDPOINT PASS (temp copy, intercepted HTTPS)
 * ===================================================================== */
async function runEndpointPass() {
  group('Configured endpoints + rebrand — temporary copy, intercepted mock HTTPS endpoints');
  const tempRoot = mkdtempSync(join(tmpdir(), 'explore-world-qa-'));
  let page = null;
  try {
    for (const item of ['index.html', 'favicon.ico', 'js', 'css', 'assets', 'vendor']) {
      cpSync(join(ROOT, item), join(tempRoot, item), { recursive: true });
    }
    const cfgPath = join(tempRoot, 'js/config.js');
    const override = `
;(function (c) {
  c.site.language = "en-GB";
  c.brand.name = "Atlas & Elm";
  c.brand.accentWord = "Elm";
  c.brand.tagline = "Private, slow-travel itineraries shaped around your calendar and curiosities.";
  c.seo.title = "Atlas & Elm | Private Journeys";
  c.seo.description = "Private, slow-travel itineraries from an independent studio in London.";
  c.theme.primary = "oklch(78% 0.1 195)";
  c.theme.ring = "oklch(78% 0.1 195)";
  c.navCta.label = "";
  c.hero.badge = "Bespoke journeys since 2004";
  c.hero.titleLead = "Journeys made";
  c.hero.titleAccent = "to measure";
  c.hero.titleTail = "";
  c.hero.description = c.brand.tagline;
  c.hero.primaryCta = { label: "View journeys", target: "destinations" };
  c.hero.secondaryCta = null;
  c.hero.scrollCue = "Scroll to explore";
  c.destinations.eyebrow = "The short list";
  c.destinations.title = "Four places on our short list";
  c.destinations.titleEmphasis = "short list";
  c.destinations.description = "A smaller, seasonal collection chosen by our London studio.";
  c.destinations.countLabel = "{count} of {total} places";
  c.destinations.allLabel = "Every place";
  c.destinations.searchLabel = "Find trips";
  c.destinations.searchAriaLabel = "Find a destination";
  c.destinations.modalNote = "Every itinerary begins with a conversation.";
  c.destinations.modalCta = "Enquire about this place";
  c.portfolio = [
    { id: "kyoto", name: "Kyoto", country: "Japan", region: "Asia", coords: "35.01°N 135.77°E", image: "./assets/images/destination-japan.jpg", description: "Temple gardens, tea houses and lantern-lit lanes in the old capital.", highlights: ["Private tea ceremony", "Arashiyama at dawn"], bestTime: "March – May, October – November", idealStay: "6 – 8 days" },
    { id: "dolomites", name: "Dolomites", country: "Italy", region: "Europe", coords: "46.54°N 12.14°E", image: "./assets/images/destination-swiss-alps.jpg", description: "Pale limestone spires, mountain refuges and winding passes.", highlights: ["Tre Cime loop hike", "Refuge dinner at sunset"], bestTime: "June – September", idealStay: "5 – 7 days" },
    { id: "marrakech", name: "Marrakech", country: "Morocco", region: "Africa", coords: "31.63°N 7.99°W", image: "./assets/images/destination-dubai.jpg", description: "Souks, riads and courtyards scented with cedar and mint.", highlights: ["Riad stay in the medina", "Atlas Mountains day trip"], bestTime: "October – April", idealStay: "3 – 5 days" },
    { id: "lofoten", name: "Lofoten", country: "Norway", region: "Europe", coords: "68.21°N 13.61°E", image: "./assets/images/destination-santorini.jpg", description: "Red fishing cabins, jagged peaks and midnight-sun sea kayaking.", highlights: ["Sea kayak excursion", "Aurora watch from the beach"], bestTime: "June – August, September – March", idealStay: "5 – 7 days" }
  ];
  c.services.eyebrow = "Ways to travel";
  c.services.title = "Travel, shaped around you";
  c.services.titleEmphasis = "around you";
  c.services.description = "Start with a mood; we will shape the rest.";
  c.services.ctaLabel = "See places for this mood";
  c.services.items[0].title = "Alpine Trekking";
  c.services.items[0].description = "Guided treks and mountain refuges chosen for the view.";
  c.about.eyebrow = "Our studio";
  c.about.title = "A studio built on listening";
  c.about.titleEmphasis = "listening";
  c.about.description = "Small enough to know your name, experienced enough to open the right doors.";
  c.about.imageAlt = "Turquoise shoreline framed by palms";
  c.about.quote = "“The best journeys begin with a good question.”";
  c.about.points[0].title = "Itineraries built one to one";
  c.inspiration.eyebrow = "Journal";
  c.inspiration.title = "Notes from the road less taken";
  c.inspiration.titleEmphasis = "road";
  c.inspiration.readMoreLabel = "Open journal";
  c.inspiration.stories[0].title = "Winter light over Lapland";
  c.newsletter.titleLead = "Field notes, straight to your ";
  c.newsletter.titleAccent = "inbox";
  c.newsletter.titleTail = "";
  c.newsletter.description = "A short letter each season: new places, practical notes and no noise.";
  c.newsletter.placeholder = "reader@yourdomain.test";
  c.newsletter.buttonLabel = "Join the list";
  c.newsletter.successMessage = "You're on the list. Welcome.";
  c.newsletter.errorMessage = "Sign-up failed. Please try again.";
  c.newsletter.notConfiguredMessage = "Newsletter endpoint missing.";
  c.newsletter.endpoint = "https://forms.example.test/newsletter";
  c.newsletter.timeoutMs = 1200;
  c.newsletter.extraFields = { list: "journal", source: "site" };
  c.contact.eyebrow = "Private enquiry";
  c.contact.title = "Start a private enquiry";
  c.contact.titleEmphasis = "private";
  c.contact.description = "Tell us the shape of the trip and we will reply personally.";
  c.contact.endpoint = "https://forms.example.test/contact";
  c.contact.timeoutMs = 1600;
  c.contact.extraFields = { team: "private-travel" };
  c.contact.submitLabel = "Request callback";
  c.contact.sendingLabel = "Sending request…";
  c.contact.nameLabel = "Full name";
  c.contact.emailLabel = "Email";
  c.contact.interestLabel = "Trip interest";
  c.contact.messageLabel = "Trip brief";
  c.contact.interestPlaceholder = "Choose a mood or say hello";
  c.contact.messagePlaceholder = "Dates, pace, must-haves and anything we should know.";
  c.contact.privacyNote = "Your details stay private and are only used to reply.";
  c.contact.successMessage = "Received — we'll reply within one working day.";
  c.contact.errorMessage = "Something went wrong. Email us instead.";
  c.contact.notConfiguredMessage = "Contact endpoint missing.";
  c.contact.email = "studio@atlasandelm.test";
  c.contact.phone = "+44 20 7946 0958";
  c.contact.address = "18 Bell Yard, London WC2A 2JR";
  c.contact.hours = "Replies within one working day";
  c.social = [
    { label: "Instagram", icon: "instagram", url: "https://www.instagram.com/atlasandelm" },
    { label: "Pinterest", icon: "pinterest", url: "https://www.pinterest.com/atlasandelm" }
  ];
  c.footer.copyright = "© {year} {brand} — all rights reserved.";
  c.footer.tagline = "Independent travel studio, London.";
})(window.EXPLORE_WORLD_CONFIG);
`;
    writeFileSync(cfgPath, readFileSync(cfgPath, 'utf8') + override);
    const tempUrl = pathToFileURL(join(tempRoot, 'index.html')).href;
    const scenario = { mode: 'success', delay: 0 };
    const captured = { requests: [], preflights: 0 };
    const jsonHeaders = (status, body) => ({
      requestId: null, responseCode: status,
      responseHeaders: [
        { name: 'Access-Control-Allow-Origin', value: '*' },
        { name: 'Access-Control-Allow-Headers', value: 'Content-Type, Accept' },
        { name: 'Access-Control-Allow-Methods', value: 'POST, OPTIONS' },
        { name: 'Content-Type', value: 'application/json' },
      ],
      body: Buffer.from(body || '', 'utf8').toString('base64'),
    });
    const sendJson = (pg, requestId, status, body) => pg.send('Fetch.fulfillRequest', { ...jsonHeaders(status, body), requestId }).catch(() => {});

    page = await new Page({
      port: BASE_PORT + 1, width: 1296, height: 886,
      fetchHandler: (params, pg) => {
        const req = params.request;
        if (req.method === 'OPTIONS') {
          captured.preflights++;
          return pg.send('Fetch.fulfillRequest', {
            requestId: params.requestId, responseCode: 204,
            responseHeaders: [
              { name: 'Access-Control-Allow-Origin', value: '*' },
              { name: 'Access-Control-Allow-Headers', value: 'Content-Type, Accept' },
              { name: 'Access-Control-Allow-Methods', value: 'POST, OPTIONS' },
            ],
            body: '',
          }).catch(() => {});
        }
        const headers = Object.fromEntries(Object.entries(req.headers || {}).map(([key, value]) => [key.toLowerCase(), String(value)]));
        captured.requests.push({ url: req.url, method: req.method, headers, body: req.postData ? JSON.parse(req.postData) : null });
        const { mode, delay } = scenario;
        if (mode === 'success') {
          const respond = () => sendJson(pg, params.requestId, 200, '{"ok":true}');
          if (delay) setTimeout(respond, delay); else respond();
        } else if (mode === 'successFalse') {
          sendJson(pg, params.requestId, 200, '{"success":false,"message":"Please confirm your email address."}');
        } else if (mode === 'serverError') {
          sendJson(pg, params.requestId, 500, '{"error":"Mailbox is temporarily unavailable."}');
        } else if (mode === 'serverErrorEmpty') {
          sendJson(pg, params.requestId, 503, '');
        } else if (mode === 'network') {
          pg.send('Fetch.failRequest', { requestId: params.requestId, errorReason: 'ConnectionRefused' }).catch(() => {});
        } else if (mode === 'timeout') {
          /* Answer far later than the configured timeoutMs (1600 ms) so the
           * app's own AbortController timeout always wins the race. */
          setTimeout(() => {
            pg.send('Fetch.failRequest', { requestId: params.requestId, errorReason: 'TimedOut' }).catch(() => {});
          }, 3400);
        }
      },
    }).open();
    await page.navigate(tempUrl);
    await page.waitFor(`!!document.querySelector('#home canvas[data-engine]')`, { timeout: 12000 }).catch(() => {});
    await sleep(1100);

    /* ----- config override: branding, theme, content, hidden CTAs ----- */
    const brand = await page.evaluate(`(() => {
      const header = document.querySelector('#root header');
      const hero = document.querySelector('#home');
      const h2 = (id) => document.getElementById(id)?.querySelector('h2')?.innerText.replace(/\\s+/g, ' ').trim() || '';
      return {
        title: document.title, lang: document.documentElement.lang,
        metaDesc: document.querySelector('meta[name="description"]')?.content || '',
        ogTitle: document.querySelector('meta[property="og:title"]')?.content || '',
        brandBtn: header.querySelector('button')?.innerText.replace(/\\s+/g, ' ').trim() || '',
        accent: [...header.querySelectorAll('span')].filter((s) => s.textContent === 'Elm' && /text-primary/.test(s.className)).length,
        headerText: header.innerText.replace(/\\s+/g, ' ').trim(),
        h1: hero.querySelector('h1')?.innerText.replace(/\\s+/g, ' ').trim() || '',
        badge: hero.querySelector('h1')?.previousElementSibling?.innerText.replace(/\\s+/g, ' ').trim() || '',
        heroDescription: hero.querySelector('h1')?.nextElementSibling?.innerText.trim() || '',
        heroButtons: [...hero.querySelectorAll('button')].map((b) => (b.innerText || b.getAttribute('aria-label') || '').replace(/\\s+/g, ' ').trim()).filter(Boolean),
        primary: getComputedStyle(document.documentElement).getPropertyValue('--primary').trim(),
        accentColor: (() => { const el = [...header.querySelectorAll('span')].find((s) => s.textContent === 'Elm' && /text-primary/.test(s.className)); return el ? getComputedStyle(el).color : ''; })(),
        primaryColor: (() => { const probe = document.createElement('span'); probe.style.color = 'var(--primary)'; document.body.appendChild(probe); const c = getComputedStyle(probe).color; probe.remove(); return c; })(),
        eyebrow: document.querySelector('#destinations span.font-mono.uppercase')?.innerText.replace(/\\s+/g, ' ').trim() || '',
        destTitle: h2('destinations'), expTitle: h2('experiences'), aboutTitle: h2('about'), inspTitle: h2('inspiration'), contactTitle: h2('contact'), newsTitle: h2('newsletter'),
      };
    })()`);
    check('Rebrand: title, language, meta and accent word update from config', brand.title === 'Atlas & Elm | Private Journeys' && brand.lang === 'en-GB' && brand.metaDesc === 'Private, slow-travel itineraries from an independent studio in London.' && brand.ogTitle === 'Atlas & Elm' && brand.brandBtn === 'Atlas & Elm' && brand.accent >= 1, `${brand.title} · ${brand.brandBtn}`);
    check('Rebrand: hero copy and CTAs follow config (secondary removed, primary custom)', brand.h1 === 'Journeys made to measure' && includesCI(brand.badge, 'Bespoke journeys since 2004') && brand.heroDescription === 'Private, slow-travel itineraries shaped around your calendar and curiosities.' && brand.heroButtons.length === 2 && includesCI(brand.heroButtons[0], 'View journeys') && includesCI(brand.heroButtons[1], 'Scroll to explore') && !brand.heroButtons.some((t) => /Start Your Journey|Explore Destinations/i.test(t)), `${brand.badge} · ${brand.heroButtons.join(' / ')}`);
    check('Rebrand: empty navCta.label hides the header pill button', !/Plan a Trip/.test(brand.headerText));
    check('Rebrand: palette override reaches CSS variables and the accent word', brand.primary === 'oklch(78% 0.1 195)' && !!brand.accentColor && brand.accentColor === brand.primaryColor, `--primary=${brand.primary} · accent=${brand.accentColor}`);
    check('Rebrand: section headings update across all sections', brand.destTitle === 'Four places on our short list' && brand.expTitle === 'Travel, shaped around you' && brand.aboutTitle === 'A studio built on listening' && brand.inspTitle === 'Notes from the road less taken' && brand.contactTitle === 'Start a private enquiry' && brand.newsTitle === 'Field notes, straight to your inbox', [brand.destTitle, brand.expTitle, brand.aboutTitle, brand.inspTitle, brand.contactTitle, brand.newsTitle].join(' | '));
    await page.screenshot('template-rebrand-hero.jpg', { dir: SHOTS });

    const customDest = await page.evaluate(`(() => ({
      eyebrow: document.querySelector('#destinations span.font-mono.uppercase')?.innerText.replace(/\\s+/g, ' ').trim() || '',
      chips: [...document.querySelectorAll('.ew-chip')].map((b) => b.innerText.replace(/\\s+/g, ' ').trim()),
      countLine: [...document.querySelectorAll('#destinations div.font-mono')].map((d) => d.innerText.trim()).find((t) => /of 4 places/i.test(t)) || '',
      cards: [...document.querySelectorAll('#destinations div.grid > div > div[class*="h-[460px]"] h3')].map((h) => h.innerText.trim()),
      searchBtn: document.querySelector('#destinations form button[type="submit"]')?.getAttribute('aria-label') || '',
      searchText: document.querySelector('#destinations form button[type="submit"]')?.innerText.replace(/\\s+/g, ' ').trim() || '',
    }))()`);
    check('Rebrand: portfolio, region filters and count template come from custom config', customDest.cards.join(',') === 'Kyoto,Dolomites,Marrakech,Lofoten' && includesCI(customDest.eyebrow, 'The short list') && sameJson(customDest.chips, ['Every place 4', 'Asia 1', 'Europe 2', 'Africa 1']) && low(customDest.countLine) === '04 of 4 places' && customDest.searchBtn === 'Find a destination' && includesCI(customDest.searchText, 'Find trips'), `${customDest.eyebrow} · ${customDest.cards.join(', ')} · ${customDest.chips.join(' | ')} · ${customDest.countLine} · ${customDest.searchBtn} / ${customDest.searchText}`);

    const customSections = await page.evaluate(`(() => ({
      experiences: document.getElementById('experiences').innerText.replace(/\\s+/g, ' '),
      about: document.getElementById('about').innerText.replace(/\\s+/g, ' '),
      inspiration: document.getElementById('inspiration').innerText.replace(/\\s+/g, ' '),
      newsletter: document.getElementById('newsletter').innerText.replace(/\\s+/g, ' '),
      footer: document.getElementById('site-footer').innerText.replace(/\\s+/g, ' '),
      footerSocial: [...document.querySelectorAll('#site-footer a[target="_blank"]')].map((a) => a.getAttribute('href')),
      newsletterButton: document.querySelector('#newsletter button[type="submit"]')?.innerText.replace(/\\s+/g, ' ').trim() || '',
      newsletterPlaceholder: document.getElementById('newsletter-email')?.getAttribute('placeholder') || '',
    }))()`);
    const customCopyright = `© ${YEAR} Atlas & Elm — all rights reserved.`;
    check('Rebrand: services, about, stories, newsletter and footer content override cleanly', ['Alpine Trekking', 'Guided treks and mountain refuges', 'See places for this mood'].every((t) => includesCI(customSections.experiences, t)) && ['Itineraries built one to one', 'The best journeys begin with a good question.'].every((t) => includesCI(customSections.about, t)) && ['Winter light over Lapland', 'Open journal'].every((t) => includesCI(customSections.inspiration, t)) && includesCI(customSections.newsletter, 'A short letter each season') && low(customSections.newsletterButton) === 'join the list' && customSections.newsletterPlaceholder === 'reader@yourdomain.test' && includesCI(customSections.footer, customCopyright) && includesCI(customSections.footer, 'Independent travel studio, London.') && sameJson(customSections.footerSocial, ['https://www.instagram.com/atlasandelm', 'https://www.pinterest.com/atlasandelm']), `${customSections.newsletterButton} · ${customSections.footer.slice(-90)}`);

    /* ----- custom destination modal + CTA ----- */
    await scrollToSection(page, 'destinations');
    await sleep(800);
    await page.evaluate(`(() => {
      const card = [...document.querySelectorAll('#destinations div.grid > div > div[class*="h-[460px]"]')].find((c) => c.querySelector('h3')?.innerText.trim() === 'Kyoto');
      [...card.querySelectorAll('button')].find((b) => /Explore/i.test(b.innerText)).click();
    })()`);
    await page.waitFor(`document.querySelectorAll('[role="dialog"]').length === 1`, { timeout: 4000 }).catch(() => {});
    await sleep(350);
    const customModal = await dialogInfo(page);
    check('Rebrand: destination modal uses custom note/CTA and custom card data', customModal.text.includes('Kyoto') && customModal.text.includes('Private tea ceremony') && customModal.text.includes('Every itinerary begins with a conversation.') && customModal.text.includes('Enquire about this place'), customModal.text.slice(0, 150));
    await clickButton(page, `document.querySelector('[role="dialog"]')`, `/Enquire about this place/.test(b.innerText)`);
    await waitNoDialog(page).catch(() => {});
    await waitSectionInView(page, 'contact', 240, 6000).catch(() => {});
    check('Rebrand: custom modal CTA navigates to Contact', (await dialogInfo(page)).count === 0 && await sectionInView(page, 'contact', 260));

    await scrollToSection(page, 'contact');
    await sleep(900);
    const contactCustom = await page.evaluate(`(() => {
      const section = document.getElementById('contact');
      return {
        labels: [...section.querySelectorAll('label')].map((l) => l.innerText.trim()),
        note: section.querySelector('.ew-form-note')?.innerText.trim() || '',
        submit: section.querySelector('button[type="submit"]')?.innerText.replace(/\\s+/g, ' ').trim() || '',
        options: [...section.querySelectorAll('datalist option')].map((o) => o.value),
        mail: section.querySelector('a[href^="mailto:"]')?.getAttribute('href') || '',
        tel: section.querySelector('a[href^="tel:"]')?.getAttribute('href') || '',
        text: section.innerText.replace(/\\s+/g, ' '),
      };
    })()`);
    check('Rebrand: contact labels, note, options and channels override from config', sameJson(contactCustom.labels, ['Full name', 'Email', 'Trip interest', 'Trip brief']) && contactCustom.note === 'Your details stay private and are only used to reply.' && contactCustom.submit === 'Request callback' && contactCustom.options[0] === 'Alpine Trekking' && contactCustom.mail === 'mailto:studio@atlasandelm.test' && contactCustom.tel === 'tel:+442079460958' && contactCustom.text.includes('London WC2A 2JR'), contactCustom.labels.join(' / '));

    const fillContact = async (name, email, message) => {
      await setValue(page, '#contact-name', name);
      await setValue(page, '#contact-email', email);
      await setValue(page, '#contact-message', message, 'textarea');
      await sleep(120);
    };
    const submitContact = () => clickButton(page, `document.querySelector('#contact form')`, `b.type === 'submit'`);
    const waitContactStatus = (timeout = 6000) => page.waitFor(`!!document.querySelector('#contact .ew-form-status')`, { timeout, label: 'contact status' });
    const readContactStatus = () => page.evaluate(`(() => { const s = document.querySelector('#contact .ew-form-status'); const btn = document.querySelector('#contact form button[type="submit"]'); return { text: s?.innerText.replace(/\\s+/g, ' ').trim() || '', state: s?.getAttribute('data-state') || '', role: s?.getAttribute('role') || '', name: document.querySelector('#contact-name')?.value || '', message: document.querySelector('#contact-message')?.value || '', submitDisabled: btn?.disabled, submitText: btn?.innerText.replace(/\\s+/g, ' ').trim() || '' }; })()`);

    /* ----- contact success (with delayed response to observe loading) -----
     * The mock responds after 450 ms so the loading state (checked ~260 ms
     * after submit) is observable, while leaving a wide margin before
     * contact.timeoutMs (1600 ms) even when the loading screenshot is slow. */
    scenario.mode = 'success'; scenario.delay = 450;
    captured.requests.length = 0; captured.preflights = 0;
    await fillContact('Ada Lovelace', 'ada@example.test', 'We are planning ten days in Kyoto and the Alps next spring and would love a private itinerary.');
    await submitContact();
    await sleep(260);
    const loading = await page.evaluate(`(() => { const form = document.querySelector('#contact form'); const btn = form.querySelector('button[type="submit"]'); return { disabled: btn.disabled, text: btn.innerText.replace(/\\s+/g, ' ').trim(), busy: form.getAttribute('aria-busy') }; })()`);
    check('Contact: submitting shows loading state (disabled button, custom sending label, aria-busy)', loading.disabled === true && loading.text === 'Sending request…' && loading.busy === 'true', JSON.stringify(loading));
    await page.screenshot('contact-loading.jpg', { dir: SHOTS });
    await waitContactStatus().catch(() => {});
    await sleep(350);
    const contactSuccess = await readContactStatus();
    check('Contact: success shows configured message, role=status, resets fields and re-enables button', contactSuccess.state === 'success' && contactSuccess.role === 'status' && contactSuccess.text === "Received — we'll reply within one working day." && contactSuccess.name === '' && contactSuccess.message === '' && contactSuccess.submitDisabled === false && contactSuccess.submitText === 'Request callback', contactSuccess.text);
    await page.screenshot('contact-success.jpg', { dir: SHOTS });
    const firstPost = captured.requests.find((r) => r.method === 'POST' && /\/contact$/.test(r.url));
    check('Contact: request is a JSON POST to the configured endpoint with CORS preflight', captured.preflights >= 1 && !!firstPost && firstPost.headers['content-type'] === 'application/json' && /application\/json/.test(firstPost.headers.accept || ''), `${captured.preflights} preflight(s), ${captured.requests.length} request(s)`);
    const body = firstPost?.body || {};
    check('Contact: payload carries form fields, page URL, ISO timestamp and extraFields', body.form === 'contact' && body.name === 'Ada Lovelace' && body.email === 'ada@example.test' && body.interest === '' && /ten days in Kyoto/.test(body.message || '') && body.page === tempUrl && !Number.isNaN(Date.parse(body.submittedAt || '')) && body.team === 'private-travel', JSON.stringify({ ...body, message: '…', page: '…' }));

    /* ----- contact error scenarios ----- */
    const contactScenarios = [
      { label: '500 server JSON error surfaces the server message', mode: 'serverError', delay: 0, expected: 'Mailbox is temporarily unavailable.' },
      { label: '200 {success:false} is treated as a failure and shows its message', mode: 'successFalse', delay: 0, expected: 'Please confirm your email address.' },
      { label: '503 with empty body falls back to contact.errorMessage', mode: 'serverErrorEmpty', delay: 0, expected: 'Something went wrong. Email us instead.' },
      { label: 'Network failure falls back to contact.errorMessage', mode: 'network', delay: 0, expected: 'Something went wrong. Email us instead.' },
      { label: 'No response within timeoutMs shows the timeout message', mode: 'timeout', delay: 0, expected: TITLES.timeout },
    ];
    let errorShotTaken = false;
    for (const item of contactScenarios) {
      scenario.mode = item.mode; scenario.delay = item.delay;
      await fillContact('Grace Hopper', 'grace@example.test', 'A two-week island-hopping trip in September with a balance of hikes, food and quiet harbours.');
      const started = Date.now();
      await submitContact();
      await waitContactStatus(6000).catch(() => {});
      const elapsed = Date.now() - started;
      await sleep(250);
      const status = await readContactStatus();
      const timingOk = item.mode === 'timeout' ? elapsed >= 1000 : true;
      check(`Contact: ${item.label}`, status.state === 'error' && status.role === 'alert' && status.text === item.expected && status.submitDisabled === false && status.submitText === 'Request callback' && status.name === 'Grace Hopper' && status.message.length > 20 && timingOk, `${status.text} (${elapsed} ms)`);
      if (!errorShotTaken) { await page.screenshot('contact-error.jpg', { dir: SHOTS }); errorShotTaken = true; }
    }

    /* ----- newsletter success / errors ----- */
    await scrollToSection(page, 'newsletter');
    await sleep(900);
    const submitNewsletter = () => clickButton(page, `document.querySelector('#newsletter form')`, `b.type === 'submit'`);
    scenario.mode = 'success'; scenario.delay = 250;
    captured.requests.length = 0;
    await setValue(page, '#newsletter-email', 'reader@atlasandelm.test');
    await sleep(120);
    await submitNewsletter();
    await sleep(90);
    const nlLoading = await page.evaluate(`(() => { const btn = document.querySelector('#newsletter form button[type="submit"]'); return { disabled: btn?.disabled, text: btn?.innerText.replace(/\\s+/g, ' ').trim() || '' }; })()`);
    check('Newsletter: submitting shows loading state', nlLoading.disabled === true && nlLoading.text === 'Subscribing…', JSON.stringify(nlLoading));
    await page.waitFor(`document.querySelector('#newsletter-status')?.getAttribute('data-state') === 'success'`, { timeout: 5000 }).catch(() => {});
    await sleep(300);
    const nlSuccess = await page.evaluate(`(() => { const s = document.getElementById('newsletter-status'); const btn = document.querySelector('#newsletter form button[type="submit"]'); return { text: s?.innerText.replace(/\\s+/g, ' ').trim() || '', state: s?.getAttribute('data-state') || '', role: s?.getAttribute('role') || '', email: document.getElementById('newsletter-email')?.value || '', button: btn?.innerText.replace(/\\s+/g, ' ').trim() || '' }; })()`);
    const nlPost = captured.requests.find((r) => r.method === 'POST' && /\/newsletter$/.test(r.url));
    check('Newsletter: success shows configured message, role=status, clears email, restores button', nlSuccess.text === "You're on the list. Welcome." && nlSuccess.state === 'success' && nlSuccess.role === 'status' && nlSuccess.email === '' && nlSuccess.button === 'Join the list', nlSuccess.text);
    const nlBody = nlPost?.body || {};
    check('Newsletter: payload carries email, page and extraFields', nlBody.form === 'newsletter' && nlBody.email === 'reader@atlasandelm.test' && nlBody.page === tempUrl && nlBody.list === 'journal' && nlBody.source === 'site', JSON.stringify({ ...nlBody, page: '…' }));
    await page.screenshot('newsletter-success.jpg', { dir: SHOTS });

    for (const item of [
      { label: '200 {success:false} shows the returned message and keeps the email', mode: 'successFalse', expected: 'Please confirm your email address.' },
      { label: 'network failure falls back to newsletter.errorMessage', mode: 'network', expected: 'Sign-up failed. Please try again.' },
    ]) {
      scenario.mode = item.mode; scenario.delay = 0;
      await setValue(page, '#newsletter-email', 'second@atlasandelm.test');
      await sleep(150);
      await submitNewsletter();
      await page.waitFor(`!!document.getElementById('newsletter-status')`, { timeout: 4000 }).catch(() => {});
      await sleep(300);
      const status = await page.evaluate(`(() => { const s = document.getElementById('newsletter-status'); return { text: s?.innerText.replace(/\\s+/g, ' ').trim() || '', state: s?.getAttribute('data-state') || '', role: s?.getAttribute('role') || '', email: document.getElementById('newsletter-email')?.value || '' }; })()`);
      check(`Newsletter: ${item.label}`, status.text === item.expected && status.state === 'error' && status.role === 'alert' && status.email === 'second@atlasandelm.test', status.text);
    }

    const remoteHit = page.requestUrls.filter((url) => /^https?:/i.test(url));
    const allowedLogs = page.allowClockWarningOnly();
    check('Endpoint pass only talks to the configured endpoint (mocked) and logs no app errors', remoteHit.every((url) => /^https:\/\/forms\.example\.test\//.test(url)) && allowedLogs.length === 0 && page.exceptions.length === 0, remoteHit.length ? `${remoteHit.length} intercepted endpoint request(s)` : 'no remote requests seen');
  } finally {
    if (page) await page.close();
    await sleep(300);
    try { rmSync(tempRoot, { recursive: true, force: true }); } catch { /* temp cleanup is best-effort */ }
  }
}

/* =====================================================================
 * 4. REDUCED-MOTION PASS
 * ===================================================================== */
async function runReducedMotionPass() {
  group('Reduced motion pass — 1296×886, prefers-reduced-motion: reduce');
  const page = await new Page({ port: BASE_PORT + 2, width: 1296, height: 886, reduced: true }).open();
  try {
    await page.navigate(INDEX_URL);
    await page.waitFor(`!!document.querySelector('#home canvas[data-engine]')`, { timeout: 12000 }).catch(() => {});
    await sleep(1200);
    /* Under heavy machine load a short entrance fade can still be finishing when
     * we sample. Wait (bounded) for the animation list to drain; a real infinite
     * animation under reduced motion would never drain and still fail the check. */
    const waitAnimationsSettled = (timeout = 6000) =>
      page.waitFor(`document.getAnimations().length === 0`, { timeout, label: 'animations to settle' }).catch(() => {});
    await waitAnimationsSettled();
    const info = await page.evaluate(`(() => {
      const star = document.querySelector('#home canvas[data-hero-starfield]');
      if (star) window.__qaStarPrev = star.getContext('2d').getImageData(0, 0, star.width, star.height).data.slice();
      return { reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, animations: document.getAnimations().length, scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior };
    })()`);
    check('Reduced motion: media query honoured, no running animations, instant scrolling', info.reduced && info.animations === 0 && info.scrollBehavior === 'auto', JSON.stringify(info));
    const cropA = await page.send('Page.captureScreenshot', { format: 'png', clip: { ...desktopCrop, scale: 1 } });
    await sleep(1300);
    const cropB = await page.send('Page.captureScreenshot', { format: 'png', clip: { ...desktopCrop, scale: 1 } });
    const starDiff = await page.evaluate(`(() => {
      const star = document.querySelector('#home canvas[data-hero-starfield]');
      const d = star.getContext('2d').getImageData(0, 0, star.width, star.height).data;
      const prev = window.__qaStarPrev;
      let changed = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (Math.abs(d[i] - prev[i]) + Math.abs(d[i + 1] - prev[i + 1]) + Math.abs(d[i + 2] - prev[i + 2]) > 14) changed++;
      }
      return changed;
    })()`);
    check('Reduced motion: globe and starfield stay still over 1.3s', cropA.data === cropB.data && starDiff === 0, `crop identical=${cropA.data === cropB.data}, star pixels changed=${starDiff}`);
    await page.screenshot('reduced-motion-hero.jpg', { dir: SHOTS });

    await scrollThroughPage(page, { step: 520, pause: 120, extraPause: 900 });
    await settleLazyImages(page);
    await waitAnimationsSettled();
    const after = await page.evaluate(`(() => {
      const hidden = [...document.querySelectorAll('#root *')].filter((el) => {
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0
          && rect.bottom > 0 && rect.top < innerHeight
          && Number(style.opacity) < 0.05 && el.getAttribute('aria-hidden') !== 'true' && !/group-hover:/.test(el.className);
      });
      const contactCard = document.querySelector('#contact .ew-form-card');
      const style = contactCard ? getComputedStyle(contactCard) : null;
      return { hidden: hidden.length, sample: hidden.slice(0, 4).map((el) => el.tagName + '.' + String(el.className).slice(0, 50)), animations: document.getAnimations().length, contactOpacity: style?.opacity || '', overflow: document.documentElement.scrollWidth - window.innerWidth };
    })()`);
    check('Reduced motion: scroll reveals show all content, contact card visible, zero animations', after.hidden === 0 && after.animations === 0 && after.contactOpacity === '1' && after.overflow <= 1, after.hidden ? after.sample.join(' | ') : `animations=${after.animations}, contact opacity=${after.contactOpacity}`);
    const broken = await brokenImages(page);
    check('Reduced motion: all images still load', broken.length === 0, broken.join(', ') || `${await page.evaluate(`document.images.length`)} images`);

    await scrollToSection(page, 'home');
    await sleep(250);
    const clicked = await clickButton(page, `document.querySelector('header nav')`, `b.innerText.trim() === 'Experiences'`);
    await sleep(450);
    const arrived = await sectionInView(page, 'experiences', 200);
    check('Reduced motion: navigation jumps to the section without smooth scrolling', clicked && arrived, arrived ? 'Experiences in view after 450ms' : 'not in view');
    const allowedLogs = page.allowClockWarningOnly();
    check('Reduced motion: no console errors or exceptions', allowedLogs.length === 0 && page.exceptions.length === 0, [...allowedLogs, ...page.exceptions].slice(0, 2).join(' | ') || 'clean');
  } finally {
    await page.close();
  }
}

/* =====================================================================
 * 5. MOBILE PASS (390×844, DPR 2)
 * ===================================================================== */
const openMobileMenu = async (page) => {
  await page.evaluate(`[...document.querySelectorAll('header button')].find((b) => /Open menu/i.test(b.getAttribute('aria-label') || '')).click()`);
  await page.waitFor(`document.querySelectorAll('[role="dialog"]').length === 1`, { timeout: 3500, label: 'mobile menu' });
  await sleep(600);
};

async function runMobilePass() {
  group('Mobile pass — 390×844, DPR 2');
  const page = await new Page({ port: BASE_PORT + 3, width: 390, height: 844, dpr: 2, mobile: true }).open();
  try {
    await page.navigate(INDEX_URL);
    await page.waitFor(`!!document.querySelector('#home canvas[data-engine]')`, { timeout: 12000 }).catch(() => {});
    await sleep(1100);
    const layout = await page.evaluate(`(() => {
      const header = document.querySelector('#root header');
      const nav = header.querySelector('nav');
      const menuBtn = [...header.querySelectorAll('button')].find((b) => /Open menu/i.test(b.getAttribute('aria-label') || ''));
      const h1 = document.querySelector('h1').getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        navHidden: getComputedStyle(nav).display === 'none',
        menuVisible: !!menuBtn && menuBtn.getBoundingClientRect().width > 20,
        h1Width: Math.round(h1.width), viewport: window.innerWidth,
        canvas: !!document.querySelector('#home canvas[data-engine]'),
        menuLabel: menuBtn?.getAttribute('aria-label') || '',
      };
    })()`);
    check('Mobile: no horizontal overflow, desktop nav collapses to a menu button, hero fits', layout.overflow <= 1 && layout.navHidden && layout.menuVisible && layout.menuLabel === 'Open menu' && layout.h1Width <= layout.viewport && layout.canvas, `overflow=${layout.overflow}px, h1=${layout.h1Width}px, menu=${layout.menuLabel}`);
    await page.screenshot('mobile-hero.jpg', { dir: SHOTS });

    await openMobileMenu(page);
    const menu = await dialogInfo(page);
    check('Mobile menu opens with every nav item, CTA and Close', CONFIG.nav.every((n) => menu.text.includes(n.label)) && menu.text.includes(CONFIG.navCta.label) && menu.text.includes('Close'), menu.text.slice(0, 120));
    await page.screenshot('mobile-menu.jpg', { dir: SHOTS });
    await clickButton(page, `document.querySelector('[role="dialog"]')`, `/^Destinations\\b/.test(b.innerText.replace(/\\s+/g, ' ').trim())`);
    await waitNoDialog(page).catch(() => {});
    await waitSectionInView(page, 'destinations', 170, 5000).catch(() => {});
    await sleep(700);
    check('Mobile menu link closes the menu and scrolls to Destinations', (await dialogInfo(page)).count === 0 && await sectionInView(page, 'destinations', 180));
    await page.screenshot('mobile-destinations.jpg', { dir: SHOTS });

    const mobileChip = async (label) => {
      await clickButton(page, `document.querySelector('#destinations')`, `b.classList.contains('ew-chip') && b.innerText.trim().startsWith(${JSON.stringify(label)})`);
      await sleep(600);
      return page.evaluate(`[...document.querySelectorAll('#destinations div.grid > div > div[class*="h-[460px]"] h3')].map((h) => h.innerText.trim())`);
    };
    const europe = await mobileChip('Europe');
    const europeExpected = CONFIG.portfolio.filter((i) => i.region === 'Europe').map((i) => i.name).sort();
    const allBack = await mobileChip(CONFIG.destinations.allLabel);
    check('Mobile: destination filters work with tap-sized chips', sameJson([...europe].sort(), europeExpected) && allBack.length === CONFIG.portfolio.length, `Europe: ${europe.join(', ')}`);

    await openMobileMenu(page);
    await clickButton(page, `document.querySelector('[role="dialog"]')`, `/^${CONFIG.navCta.label}$/.test(b.innerText.trim())`);
    await waitNoDialog(page).catch(() => {});
    await waitSectionInView(page, 'destinations', 170, 5000).catch(() => {});
    await sleep(600);
    check('Mobile menu CTA closes the menu and scrolls to its configured target', (await dialogInfo(page)).count === 0 && await sectionInView(page, 'destinations', 180));

    await scrollToSection(page, 'experiences');
    await sleep(950);
    await page.screenshot('mobile-experiences.jpg', { dir: SHOTS });
    await scrollToSection(page, 'contact');
    await sleep(950);
    await page.screenshot('mobile-contact.jpg', { dir: SHOTS });
    await scrollToSection(page, 'newsletter');
    await sleep(950);
    await page.screenshot('mobile-newsletter.jpg', { dir: SHOTS });
    await page.evaluate(`window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })`);
    await sleep(750);
    await page.screenshot('mobile-footer.jpg', { dir: SHOTS });

    await scrollThroughPage(page, { step: 560, pause: 90, extraPause: 900 });
    await settleLazyImages(page);
    const after = await page.evaluate(`(() => {
      const hidden = [...document.querySelectorAll('#root *')].filter((el) => {
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0
          && rect.bottom > 0 && rect.top < innerHeight
          && Number(style.opacity) < 0.05 && el.getAttribute('aria-hidden') !== 'true' && !/group-hover:/.test(el.className);
      });
      return { hidden: hidden.length, sample: hidden.slice(0, 4).map((el) => el.tagName + '.' + String(el.className).slice(0, 50)), overflow: document.documentElement.scrollWidth - window.innerWidth };
    })()`);
    const broken = await brokenImages(page);
    check('Mobile: every section reveals after scrolling and all images load', after.hidden === 0 && broken.length === 0, after.hidden ? after.sample.join(' | ') : broken.join(', ') || 'clean');
    check('Mobile: no horizontal overflow on the full page', after.overflow <= 1, `scrollWidth − innerWidth = ${after.overflow}px`);
    const allowedLogs = page.allowClockWarningOnly();
    const remote = page.requestUrls.filter((url) => /^https?:/i.test(url));
    check('Mobile: no remote requests, failed requests, console errors or exceptions', remote.length === 0 && page.failures.filter((f) => !f.canceled).length === 0 && allowedLogs.length === 0 && page.exceptions.length === 0, [...allowedLogs, ...page.exceptions].slice(0, 2).join(' | ') || 'clean');
  } finally {
    await page.close();
  }
}

/* =====================================================================
 * 6. TABLET PASS (768×1024)
 * ===================================================================== */
async function runTabletPass() {
  group('Tablet pass — 768×1024');
  const page = await new Page({ port: BASE_PORT + 4, width: 768, height: 1024, dpr: 1 }).open();
  try {
    await page.navigate(INDEX_URL);
    await page.waitFor(`!!document.querySelector('#home canvas[data-engine]')`, { timeout: 12000 }).catch(() => {});
    await sleep(1000);
    const layout = await page.evaluate(`(() => {
      const header = document.querySelector('#root header');
      const nav = header.querySelector('nav');
      const menuBtn = [...header.querySelectorAll('button')].find((b) => /Open menu/i.test(b.getAttribute('aria-label') || ''));
      const navVisible = !!nav && getComputedStyle(nav).display !== 'none' && nav.getBoundingClientRect().width > 100;
      const menuVisible = !!menuBtn && menuBtn.getBoundingClientRect().width > 20 && getComputedStyle(menuBtn).display !== 'none';
      const grid = document.querySelector('#destinations div.grid');
      return { overflow: document.documentElement.scrollWidth - window.innerWidth, navVisible, menuVisible, columns: grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length : 0 };
    })()`);
    check('Tablet: no horizontal overflow and a single clear navigation pattern', layout.overflow <= 1 && (layout.navVisible || layout.menuVisible), `overflow=${layout.overflow}px, desktopNav=${layout.navVisible}, menuButton=${layout.menuVisible}`);
    check('Tablet: destination cards use the 2-column layout', layout.columns === 2, `${layout.columns} columns`);
    await page.screenshot('tablet-hero.jpg', { dir: SHOTS });

    if (layout.navVisible) {
      await clickButton(page, `document.querySelector('header nav')`, `b.innerText.trim() === 'Destinations'`);
    } else {
      await openMobileMenu(page);
      await clickButton(page, `document.querySelector('[role="dialog"]')`, `/^Destinations\\b/.test(b.innerText.replace(/\\s+/g, ' ').trim())`);
      await waitNoDialog(page).catch(() => {});
    }
    await waitSectionInView(page, 'destinations', 180, 5000).catch(() => {});
    await sleep(800);
    check('Tablet: navigation reaches Destinations', await sectionInView(page, 'destinations', 190));
    await page.screenshot('tablet-destinations.jpg', { dir: SHOTS });

    await scrollThroughPage(page, { step: 600, pause: 90, extraPause: 900 });
    await settleLazyImages(page);
    const after = await page.evaluate(`(() => {
      const hidden = [...document.querySelectorAll('#root *')].filter((el) => {
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0
          && rect.bottom > 0 && rect.top < innerHeight
          && Number(style.opacity) < 0.05 && el.getAttribute('aria-hidden') !== 'true' && !/group-hover:/.test(el.className);
      });
      return { hidden: hidden.length, overflow: document.documentElement.scrollWidth - window.innerWidth };
    })()`);
    const broken = await brokenImages(page);
    check('Tablet: content reveals, images load and layout stays inside the viewport', after.hidden === 0 && after.overflow <= 1 && broken.length === 0, `hidden=${after.hidden}, overflow=${after.overflow}px, broken=${broken.join(', ') || 'none'}`);
    const allowedLogs = page.allowClockWarningOnly();
    check('Tablet: no console errors or exceptions', allowedLogs.length === 0 && page.exceptions.length === 0, [...allowedLogs, ...page.exceptions].slice(0, 2).join(' | ') || 'clean');
  } finally {
    await page.close();
  }
}

/* =====================================================================
 * 7. STATIC HOSTING PASS (HTTP — GitHub Pages-style sub-path and root)
 * ===================================================================== */
async function runStaticHostingPass() {
  group('Static hosting pass — HTTP, GitHub Pages-style /ExploreWorld/ sub-path and domain root');
  const MIME = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
    '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  };
  const serverMisses = [];
  const server = http.createServer((req, res) => {
    const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
    let rel = null;
    for (const prefix of ['/ExploreWorld/', '/']) {
      if (pathname.startsWith(prefix)) { rel = pathname.slice(prefix.length) || 'index.html'; break; }
    }
    if (rel === null) { serverMisses.push(pathname); res.writeHead(404); res.end('not found'); return; }
    const file = resolve(ROOT, rel);
    if (!file.startsWith(ROOT)) { serverMisses.push(pathname); res.writeHead(403); res.end('forbidden'); return; }
    try {
      const body = readFileSync(file);
      res.writeHead(200, { 'Content-Type': MIME[extname(file).toLowerCase()] || 'application/octet-stream' });
      res.end(body);
    } catch {
      serverMisses.push(pathname);
      res.writeHead(404);
      res.end('not found');
    }
  });
  await new Promise((done, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', done); });
  const httpBase = `http://127.0.0.1:${server.address().port}`;
  const page = await new Page({ port: BASE_PORT + 5, width: 1296, height: 886 }).open();
  try {
    const visit = async (url) => {
      const marks = { logs: page.logs.length, exceptions: page.exceptions.length, requests: page.requestUrls.length, responses: page.responses.length, failures: page.failures.length };
      await page.navigate(url, { waitForApp: false, timeout: 15000 }).catch(() => {});
      await page.waitFor(`document.querySelectorAll('#root section').length >= 7 && !!document.querySelector('#root header')`, { timeout: 12000 }).catch(() => {});
      await page.waitFor(`!!document.querySelector('#home canvas[data-engine]')`, { timeout: 8000 }).catch(() => {});
      await sleep(700);
      const state = await page.evaluate(`({
        title: document.title,
        sections: document.querySelectorAll('#root section').length,
        header: !!document.querySelector('#root header'),
        h1: (document.querySelector('#root h1')?.innerText || '').replace(/\\s+/g, ' ').trim(),
        badge: (document.querySelector('#home h1')?.previousElementSibling?.innerText || '').replace(/\\s+/g, ' ').trim(),
        globe: !!document.querySelector('#home canvas[data-engine]'),
        starfield: !!document.querySelector('#home canvas[data-hero-starfield]'),
        notFound: /Page Not Found/.test(document.body.innerText),
        pathname: location.pathname,
      })`);
      return {
        state,
        requests: page.requestUrls.slice(marks.requests),
        responses: page.responses.slice(marks.responses),
        failures: page.failures.slice(marks.failures),
      };
    };

    const sub = await visit(`${httpBase}/ExploreWorld/`);
    check('Static hosting (/ExploreWorld/): app boots instead of the router 404 page', sub.state.sections === 7 && sub.state.header && !sub.state.notFound && sub.state.pathname === '/ExploreWorld/', `sections=${sub.state.sections}, header=${sub.state.header}, pathname=${sub.state.pathname}, notFound=${sub.state.notFound}`);
    const expectedBadge = String(CONFIG.hero?.badge || '');
    check('Static hosting (/ExploreWorld/): title, hero copy, globe and starfield render', sub.state.title === CONFIG.seo.title && sub.state.h1.length > 5 && (expectedBadge ? includesCI(sub.state.badge, expectedBadge) : true) && sub.state.globe && sub.state.starfield, `${sub.state.title} · globe=${sub.state.globe}, starfield=${sub.state.starfield}`);
    await page.screenshot('github-pages-subpath.jpg', { dir: SHOTS });

    await clickButton(page, `document.querySelector('header nav')`, `b.innerText.trim() === 'Destinations'`);
    await waitSectionInView(page, 'destinations', 180, 5000).catch(() => {});
    await sleep(600);
    check('Static hosting (/ExploreWorld/): navigation reaches Destinations', await sectionInView(page, 'destinations', 190));

    const subHttp = sub.requests.filter((u) => /^https?:/.test(u));
    const outsideSubpath = subHttp.filter((u) => !u.startsWith(`${httpBase}/ExploreWorld/`));
    const remote = subHttp.filter((u) => !u.startsWith(httpBase));
    const badResponses = sub.responses.filter((r) => r.status >= 400);
    check('Static hosting (/ExploreWorld/): all requests stay inside the sub-path with no 404, failed or remote requests', outsideSubpath.length === 0 && remote.length === 0 && badResponses.length === 0 && sub.failures.length === 0 && serverMisses.length === 0, `requests=${subHttp.length}, outsideSubpath=${outsideSubpath.length}, remote=${remote.length}, 4xx/5xx=${badResponses.length}, failed=${sub.failures.length}, server404=${serverMisses.length}`);

    const deep = await visit(`${httpBase}/ExploreWorld/index.html`);
    check('Static hosting (/ExploreWorld/index.html): direct index.html link boots the same page', deep.state.sections === 7 && deep.state.header && deep.state.globe && deep.state.starfield && !deep.state.notFound && deep.state.pathname === '/ExploreWorld/index.html', `sections=${deep.state.sections}, globe=${deep.state.globe}, pathname=${deep.state.pathname}`);

    const root = await visit(`${httpBase}/`);
    check('Static hosting (domain root /): app boots and renders sections, globe and starfield', root.state.sections === 7 && root.state.header && root.state.globe && root.state.starfield && !root.state.notFound, `sections=${root.state.sections}, header=${root.state.header}, globe=${root.state.globe}, notFound=${root.state.notFound}`);
    const rootBad = root.responses.filter((r) => r.status >= 400);
    check('Static hosting (domain root /): no 404, failed or remote requests', rootBad.length === 0 && root.failures.length === 0 && serverMisses.length === 0, `requests=${root.requests.filter((u) => /^https?:/.test(u)).length}, 4xx/5xx=${rootBad.length}, failed=${root.failures.length}, server404=${serverMisses.length}`);

    const allowedLogs = page.allowClockWarningOnly();
    check('Static hosting: no console errors or uncaught exceptions on any URL', allowedLogs.length === 0 && page.exceptions.length === 0, [...allowedLogs, ...page.exceptions].slice(0, 2).join(' | ') || 'clean');
  } finally {
    await page.close();
    await new Promise((done) => server.close(done));
  }
}

/* =====================================================================
 * MAIN
 * ===================================================================== */
let aborted = null;
try {
  runStaticChecks();
  await runDesktopPass();
  await runEndpointPass();
  await runReducedMotionPass();
  await runMobilePass();
  await runTabletPass();
  await runStaticHostingPass();
} catch (error) {
  aborted = error;
  console.error('\nQA run aborted:', error?.stack || error);
  results.push({ name: 'QA suite ran to completion without throwing', pass: false, details: String(error?.message || error) });
}

const failed = results.filter((r) => !r.pass);
const duration = ((Date.now() - startedAt) / 1000).toFixed(1);
console.log(`\n${'='.repeat(64)}`);
console.log(`QA summary: ${results.length - failed.length}/${results.length} checks passed in ${duration}s`);
if (failed.length) {
  console.log('Failed checks:');
  for (const item of failed) console.log(`  FAIL  ${item.name}${item.details ? ` — ${item.details}` : ''}`);
}
console.log(`${'='.repeat(64)}`);
try {
  writeFileSync(join(SHOTS, 'qa-report.json'), JSON.stringify({
    generatedAt: new Date().toISOString(), durationSeconds: Number(duration), total: results.length,
    passed: results.length - failed.length, failed: failed.length, results,
  }, null, 2));
} catch (error) {
  console.log('Could not write screenshots/qa-report.json:', error.message);
}
process.exit(failed.length || aborted ? 1 : 0);
