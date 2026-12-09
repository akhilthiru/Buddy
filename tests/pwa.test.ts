import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { app } from '../src/app.ts';

let server: http.Server;
let baseUrl: string;

before(async () => {
  server = http.createServer((req, res) => app.handleRequest(req, res));
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('Buddy PWA Assets & Installability', () => {
  it('serves valid /manifest.webmanifest with required fields and maskable icon', async () => {
    const res = await fetch(`${baseUrl}/manifest.webmanifest`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /application\/manifest\+json/);
    const manifest = (await res.json()) as any;
    assert.equal(manifest.short_name, 'Buddy');
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.start_url, '/');
    assert.equal(manifest.theme_color, '#FF6B4A');
    assert.equal(manifest.background_color, '#F8FAFC');
    assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 4);
    assert.ok(manifest.icons.some((i: any) => i.sizes === '192x192'));
    assert.ok(manifest.icons.some((i: any) => i.sizes === '512x512' && i.purpose === 'maskable'));
  });

  it('serves /sw.js with no-cache headers and Service-Worker-Allowed: /', async () => {
    const res = await fetch(`${baseUrl}/sw.js`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /javascript/);
    assert.match(res.headers.get('cache-control') || '', /no-cache/);
    assert.equal(res.headers.get('service-worker-allowed'), '/');
    const body = await res.text();
    assert.match(body, /buddy-shell-v2/);
    assert.match(body, /\/offline\.html/);
  });

  it('serves /offline.html, branding assets, and all PWA PNG icons', async () => {
    const offRes = await fetch(`${baseUrl}/offline.html`);
    assert.equal(offRes.status, 200);
    const offHtml = await offRes.text();
    assert.match(offHtml, /You're offline/);
    assert.match(offHtml, /\/logo\/buddy-logo\.svg/);

    for (const icon of ['icon-192.png', 'icon-512.png', 'icon-512-maskable.png', 'apple-touch-icon.png']) {
      const iconRes = await fetch(`${baseUrl}/icons/${icon}`);
      assert.equal(iconRes.status, 200, `Expected 200 for /icons/${icon}`);
      assert.equal(iconRes.headers.get('content-type'), 'image/png');
      const buf = Buffer.from(await iconRes.arrayBuffer());
      assert.equal(buf.subarray(0, 4).toString('hex'), '89504e47', `${icon} should have PNG magic bytes`);
    }

    for (const asset of [
      { path: '/logo/buddy-logo.svg', type: /svg/ },
      { path: '/logo/buddy-mark.svg', type: /svg/ },
      { path: '/logo/buddy-logo.png', type: /png/ },
      { path: '/favicon.svg', type: /svg/ },
      { path: '/favicon.ico', type: /icon/ },
      { path: '/og-image.png', type: /png/ },
      { path: '/tokens.css', type: /css/ },
    ]) {
      const res = await fetch(`${baseUrl}${asset.path}`);
      assert.equal(res.status, 200, `Expected 200 for ${asset.path}`);
      assert.match(res.headers.get('content-type') || '', asset.type);
    }
  });

  it('injects PWA meta tags, manifest link, SW registration, and excludes in-app install/sign-in header buttons in /', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /viewport-fit=cover/);
    assert.match(html, /<link rel="manifest" href="\/manifest\.webmanifest">/);
    assert.match(html, /<meta name="theme-color" content="#FF6B4A">/);
    assert.match(html, /<link rel="stylesheet" href="\/tokens\.css">/);
    assert.match(html, /src="\/logo\/buddy-mark\.svg"/);
    assert.match(html, /<span class="brand-label">BUDDY<\/span>/);
    assert.match(html, /navigator\.serviceWorker\.register\('\/sw\.js'/);
    assert.doesNotMatch(html, /headerInstallBtn/);
    assert.doesNotMatch(html, /beforeinstallprompt/);
    assert.doesNotMatch(html, /triggerPwaInstall/);
    assert.doesNotMatch(html, /Install Buddy on iPhone/);
    assert.doesNotMatch(html, /headerSignInBtn/);
    assert.match(html, /id="dnav-profile"/);
  });

  it('includes standalone static landing site files in landing-site/', () => {
    const landingHtml = fs.readFileSync(path.resolve(process.cwd(), 'landing-site/index.html'), 'utf8');
    const landingJs = fs.readFileSync(path.resolve(process.cwd(), 'landing-site/app.js'), 'utf8');
    assert.match(landingHtml, /Install app/);
    assert.match(landingHtml, /How Buddy works/);
    assert.match(landingHtml, /Frequently asked questions/);
    assert.match(landingJs, /\?install=1/);
  });
});

