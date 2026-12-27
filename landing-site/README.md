# Buddy Static Landing Site

Standalone, zero-dependency static website for **Buddy** (designed to live in its own repository and deploy to a separate static-only domain).

## Configuration

Before deploying to production, update `APP_URL` in [app.js](./app.js) to your live Buddy PWA origin (e.g. `https://app.buddyflatmates.in`):

```js
const APP_URL = window.BUDDY_APP_URL || 'https://app.buddyflatmates.in';
```

## How "Install app" works across domains

Because browser `beforeinstallprompt` only fires on the same origin as the PWA's `manifest.webmanifest` and Service Worker, clicking **Install app** on this static domain:
- **Android / Desktop:** Opens `${APP_URL}/?install=1`, which immediately triggers the Buddy PWA install prompt.
- **iOS Safari:** Displays a quick 3-step "Add to Home Screen" guide and links to `${APP_URL}/?install=1`.

## Deploying to a Separate Repo & Static Host

1. Copy the contents of `landing-site/` into a new repository:
   ```bash
   git init && git add . && git commit -m "Initial Buddy landing site"
   ```
2. Deploy with zero build step on **Cloudflare Pages** (recommended), **Netlify**, **Vercel**, or **GitHub Pages** (publish directory: `.`).

