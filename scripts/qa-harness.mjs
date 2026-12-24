/*
 * Minimal Chrome DevTools Protocol harness used by scripts/qa-file.mjs.
 * No npm dependencies: uses Node 22+ built-in fetch and WebSocket.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

export function findChrome() {
  const candidates = [
    process.env.CHROME,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  return candidates.find((candidate) => existsSync(candidate)) || 'chrome';
}

export class Page {
  constructor({ port, width = 1296, height = 886, dpr = 1, mobile = false, reduced = false, fetchHandler = null }) {
    this.port = port;
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.mobile = mobile;
    this.reduced = reduced;
    this.fetchHandler = fetchHandler;
    this.nextId = 0;
    this.pending = new Map();
    this.logs = [];
    this.exceptions = [];
    this.requestUrls = [];
    this.requestMap = new Map();
    this.responses = [];
    this.failures = [];
    this.paused = [];
    this.closed = false;
  }

  async open() {
    const userDataDir = mkdtempSync(join(tmpdir(), 'explore-world-qa-'));
    this.userDataDir = userDataDir;
    this.proc = spawn(findChrome(), [
      '--headless=new',
      `--remote-debugging-port=${this.port}`,
      `--user-data-dir=${userDataDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--hide-scrollbars',
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      'about:blank',
    ], { stdio: 'ignore' });

    let target = null;
    for (let attempt = 0; attempt < 100 && !target; attempt++) {
      try {
        const response = await fetch(`http://127.0.0.1:${this.port}/json/new?about:blank`, { method: 'PUT' });
        if (response.ok) target = await response.json();
      } catch { /* browser is still starting */ }
      if (!target) await sleep(100);
    }
    if (!target) throw new Error('Chrome DevTools target did not start (set CHROME to your browser path)');

    this.socket = new WebSocket(target.webSocketDebuggerUrl);
    this.socket.addEventListener('message', (event) => this.onMessage(JSON.parse(event.data)));
    await new Promise((done, fail) => {
      this.socket.addEventListener('open', done, { once: true });
      this.socket.addEventListener('error', () => fail(new Error('CDP socket error')), { once: true });
    });

    await this.send('Page.enable');
    await this.send('Runtime.enable');
    await this.send('Network.enable');
    await this.send('Emulation.setDeviceMetricsOverride', { width: this.width, height: this.height, deviceScaleFactor: this.dpr, mobile: this.mobile });
    if (this.reduced) await this.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    if (this.fetchHandler) {
      await this.send('Fetch.enable', { patterns: [{ urlPattern: 'https://forms.example.test/*', requestStage: 'Request' }] });
    }
    return this;
  }

  onMessage(message) {
    if (message.id && this.pending.has(message.id)) {
      const { done, fail } = this.pending.get(message.id);
      this.pending.delete(message.id);
      if (message.error) fail(new Error(message.error.message || 'CDP error'));
      else done(message.result);
      return;
    }
    const { method, params } = message;
    if (method === 'Runtime.exceptionThrown') {
      const details = params.exceptionDetails;
      const frames = (details.stackTrace?.callFrames || []).slice(0, 4).map((f) => `${f.functionName || '(anon)'}@${String(f.url).split('/').pop()}:${f.lineNumber}`);
      this.exceptions.push(`${details.exception?.description || details.text} ${frames.join(' ')}`);
    } else if (method === 'Runtime.consoleAPICalled') {
      if (['error', 'warning', 'assert'].includes(params.type)) {
        const text = params.args.map((arg) => arg.value ?? arg.description ?? '').join(' ').slice(0, 500);
        this.logs.push(`${params.type.toUpperCase()}: ${text}`);
      }
    } else if (method === 'Network.requestWillBeSent') {
      this.requestMap.set(params.requestId, params.request.url);
      this.requestUrls.push(params.request.url);
    } else if (method === 'Network.responseReceived') {
      this.responses.push({ url: params.response.url, status: params.response.status, mimeType: params.response.mimeType || '' });
    } else if (method === 'Network.loadingFailed') {
      this.failures.push({ url: this.requestMap.get(params.requestId) || '', error: params.errorText || 'failed', canceled: !!params.canceled });
    } else if (method === 'Fetch.requestPaused') {
      this.paused.push({ url: params.request.url, method: params.request.method });
      if (this.fetchHandler) {
        Promise.resolve(this.fetchHandler(params, this)).catch(() => {
          this.send('Fetch.failRequest', { requestId: params.requestId, errorReason: 'Failed' }).catch(() => {});
        });
      }
    }
  }

  send(method, params = {}) {
    return new Promise((done, fail) => {
      const id = ++this.nextId;
      this.pending.set(id, { done, fail });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression, awaitPromise = false) {
    const result = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || 'evaluation failed');
    }
    return result.result.value;
  }

  async waitFor(expression, { timeout = 10000, interval = 100, label = '' } = {}) {
    const started = Date.now();
    let lastError = null;
    while (Date.now() - started < timeout) {
      try {
        const value = await this.evaluate(expression);
        if (value) return value;
      } catch (error) {
        lastError = error;
      }
      await sleep(interval);
    }
    throw new Error(`Timed out waiting for ${label || expression.slice(0, 90)}${lastError ? ` (${lastError.message})` : ''}`);
  }

  async navigate(url, { waitForApp = true, timeout = 20000 } = {}) {
    await this.send('Page.navigate', { url });
    await this.waitFor(`document.readyState === 'complete'`, { timeout, label: 'document ready' });
    if (waitForApp) {
      await this.waitFor(`document.querySelectorAll('#root section').length >= 6 && !!document.querySelector('#root header')`, { timeout, label: 'app render' });
    }
  }

  async screenshot(name, { dir, quality = 84, clip = null } = {}) {
    const params = { format: 'jpeg', quality };
    if (clip) params.clip = { ...clip, scale: 1 };
    const result = await this.send('Page.captureScreenshot', params);
    const buffer = Buffer.from(result.data, 'base64');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, name), buffer);
    return buffer;
  }

  allowClockWarningOnly() {
    return this.logs.filter((line) => !/THREE\.Clock: This module has been deprecated/.test(line));
  }

  async close() {
    if (this.closed) return;
    this.closed = true;
    try { this.socket?.close(); } catch { /* ignore */ }
    try { this.proc?.kill(); } catch { /* ignore */ }
    await sleep(250);
  }
}
