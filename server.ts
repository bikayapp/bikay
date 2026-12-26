import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { PORT, UPLOADS_DIR } from './server/config/constants.ts';
import { apiOriginGuard, applySecurityMiddleware } from './server/middleware/security.ts';
import { registerAllRoutes } from './server/routes/index.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  const app = express();

  // Global security headers & origin protection before routes
  applySecurityMiddleware(app);
  app.use('/api', apiOriginGuard);

  // Scoped payload limits: raw binary fast-path (16MB), JSON relay (10MB), 1MB elsewhere
  app.use('/api/uploads/raw', express.raw({ type: '*/*', limit: '16mb' }));
  app.use('/api/uploads', express.json({ limit: '10mb' }));
  app.use(express.json({ limit: '1mb' }));

  // Domain route modules
  registerAllRoutes(app);

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distPath, {
        index: false,
        setHeaders: (res, filePath) => {
          if (/[/\\](index\.html|sw\.js|registerSW\.js|manifest\.webmanifest)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('/registerSW.js', (_req, res) => {
      res
        .status(200)
        .type('application/javascript; charset=utf-8')
        .setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
        .send(
          "if('serviceWorker' in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(()=>{});});}"
        );
    });
    app.get('/{*splat}', (req, res) => {
      if (/\.(js|mjs|css|map|json|png|jpg|jpeg|webp|svg|ico|woff2?|webmanifest)$/i.test(req.path)) {
        res.status(404).end();
        return;
      }
      const indexFile = path.join(distPath, 'index.html');
      if (!fs.existsSync(indexFile)) {
        res.status(503).type('text/plain').send('Application build unavailable.');
        return;
      }
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(indexFile);
    });
  } else {
    app.get('/manifest.webmanifest', (_req, res) => {
      res
        .status(200)
        .type('application/manifest+json; charset=utf-8')
        .setHeader('Cache-Control', 'no-store')
        .json({
          id: '/',
          name: 'Bikay — Verified Local Classifieds',
          short_name: 'Bikay',
          description:
            'Buy and sell verified used items locally with real-time chat, geolocation search, and escrow protection.',
          theme_color: '#0D4A47',
          background_color: '#FFFFFF',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        });
    });
    app.get('/registerSW.js', (_req, res) => {
      res
        .status(200)
        .type('application/javascript; charset=utf-8')
        .setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
        .send(
          "if('serviceWorker' in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(()=>{});});}"
        );
    });
    app.get('/sw.js', (_req, res) => {
      res
        .status(200)
        .type('application/javascript; charset=utf-8')
        .setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
        .send(
          "self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',(e)=>e.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.map((k)=>caches.delete(k)));await self.clients.claim();})()));"
        );
    });

    const hmrDisabled =
      process.env.DISABLE_HMR === 'true' ||
      Boolean(process.env.APP_URL) ||
      Boolean(process.env.K_SERVICE);
    if (hmrDisabled) {
      app.get('/@vite/client', (_req, res) => {
        res
          .status(200)
          .type('application/javascript; charset=utf-8')
          .setHeader('Cache-Control', 'no-store')
          .send(`const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  }
  style.textContent = content;
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
    decline() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
`);
      });
    }
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: !hmrDisabled,
        ws: hmrDisabled ? false : { server: httpServer },
        watch: hmrDisabled ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Bikay full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Bikay server:', err);
  process.exit(1);
});
