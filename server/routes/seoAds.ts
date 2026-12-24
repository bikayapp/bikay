import fs from 'fs';
import path from 'path';
import type { Express, Request, Response } from 'express';
import { UPLOADS_DIR } from '../config/constants.ts';
import { escapeXml, sanitizePublicOrigin } from '../lib/ssrf.ts';
import { createRateLimiter } from '../middleware/security.ts';
import { getActiveCloudProviderId, getFallbackCloudProviderId } from '../state/vault.ts';

interface AdMetricEntry {
  impressions: number;
  clicks: number;
  lastEventAt?: number;
}

const MAX_AD_METRIC_KEYS = 5000;

export function registerSeoAndAdRoutes(app: Express): void {
  const adTrackLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 120,
    keyPrefix: 'ads_track',
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'bikay-marketplace',
      storageProvider: getActiveCloudProviderId(),
      fallbackStorageProvider: getFallbackCloudProviderId(),
    });
  });

  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl = sanitizePublicOrigin(req);
    res
      .type('text/plain')
      .send(`User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const baseUrl = sanitizePublicOrigin(req);
    const urls = [
      '/',
      '/?vertical=products',
      '/?vertical=real_estate',
      '/?vertical=auto',
      '/?category=Electronics',
      '/?category=Apartments+%26+Flats',
      '/?category=Cars+%26+Sedans',
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${escapeXml(`${baseUrl}${u}`)}</loc>
    <changefreq>daily</changefreq>
    <priority>${u === '/' ? '1.0' : '0.8'}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;
    res.type('application/xml').send(xml);
  });

  const adMetricsPath = path.join(UPLOADS_DIR, 'ad-metrics.json');
  const defaultAdMetrics: Record<string, AdMetricEntry> = {
    ad_prod_spotlight: { impressions: 1420, clicks: 94 },
    ad_re_showcase: { impressions: 980, clicks: 67 },
    ad_auto_showcase: { impressions: 1190, clicks: 88 },
  };
  const adMetricsStore: Record<string, AdMetricEntry> = { ...defaultAdMetrics };

  try {
    if (fs.existsSync(adMetricsPath)) {
      const parsed = JSON.parse(fs.readFileSync(adMetricsPath, 'utf8')) as Record<
        string,
        { impressions?: unknown; clicks?: unknown; lastEventAt?: unknown }
      >;
      if (parsed && typeof parsed === 'object') {
        for (const [key, val] of Object.entries(parsed)) {
          if (
            Object.keys(adMetricsStore).length < MAX_AD_METRIC_KEYS &&
            val &&
            typeof val === 'object' &&
            typeof val.impressions === 'number' &&
            typeof val.clicks === 'number'
          ) {
            adMetricsStore[key] = {
              impressions: Math.max(0, Math.floor(val.impressions)),
              clicks: Math.max(0, Math.floor(val.clicks)),
              ...(typeof val.lastEventAt === 'number' ? { lastEventAt: val.lastEventAt } : {}),
            };
          }
        }
      }
    }
  } catch {
    // Keep default seed metrics if file cannot be read
  }

  let flushAdMetricsTimer: NodeJS.Timeout | null = null;
  const scheduleAdMetricsFlush = () => {
    if (flushAdMetricsTimer) return;
    flushAdMetricsTimer = setTimeout(() => {
      flushAdMetricsTimer = null;
      fs.promises
        .writeFile(adMetricsPath, JSON.stringify(adMetricsStore, null, 2), 'utf8')
        .catch(() => {});
    }, 1500);
  };

  app.get('/api/ads/metrics', (_req: Request, res: Response) => {
    res.json({ metrics: adMetricsStore });
  });

  app.post('/api/ads/track', adTrackLimiter, (req: Request, res: Response) => {
    const adId = typeof req.body?.adId === 'string' ? req.body.adId.trim() : '';
    const event = req.body?.event;
    if (!adId || !/^[a-zA-Z0-9_-]{1,128}$/.test(adId)) {
      res.status(400).json({ error: 'Invalid advertisement id.' });
      return;
    }
    if (event !== 'impression' && event !== 'click') {
      res.status(400).json({ error: 'Invalid ad telemetry event.' });
      return;
    }
    if (!(adId in adMetricsStore) && Object.keys(adMetricsStore).length >= MAX_AD_METRIC_KEYS) {
      res.status(429).json({ error: 'Ad telemetry store capacity reached.' });
      return;
    }
    const existing = adMetricsStore[adId] || { impressions: 0, clicks: 0 };
    if (event === 'impression') {
      existing.impressions += 1;
    } else {
      existing.clicks += 1;
    }
    existing.lastEventAt = Date.now();
    adMetricsStore[adId] = existing;
    scheduleAdMetricsFlush();
    res.json({ adId, metrics: existing });
  });
}
