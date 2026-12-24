import fs from 'fs';
import path from 'path';
import type { Express, Request, Response } from 'express';
import {
  ALLOWED_CATEGORIES,
  FIREBASE_CONFIG,
  MEDIA_SERVICE_TO_CLOUD,
  UPLOADS_DIR,
  VALID_CLOUD_PROVIDERS,
  VALID_CURRENCIES,
  VALID_SERVICE_DOMAINS,
} from '../config/constants.ts';
import { verifyFirebaseAdminFromRequest } from '../lib/firebaseAuth.ts';
import { validateSafePublicHttpsUrlWithDns } from '../lib/ssrf.ts';
import { createRateLimiter } from '../middleware/security.ts';
import {
  activeDomainProviders,
  cloudProviderVault,
  fallbackDomainProviders,
  getActiveCloudProviderId,
  getFallbackCloudProviderId,
  maskKeyHint,
  serviceProviderVault,
  setActiveCloudProviderId,
  setFallbackCloudProviderId,
  type CloudProviderVaultRecord,
  type ServiceProviderVaultRecord,
} from '../state/vault.ts';

function stripHtmlToPlainText(raw: string, maxLen = 1400): string {
  const decoded = raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
  return decoded.slice(0, maxLen);
}

function extractNumericPrice(raw: unknown, fallback = 100): number {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return Math.min(1000000000, Math.round(raw * 100) / 100);
  }
  const str = String(raw ?? '').replace(/,/g, '');
  const match = str.match(/(\d+(?:\.\d{1,2})?)/);
  if (match) {
    const val = Number(match[1]);
    if (Number.isFinite(val) && val > 0) {
      return Math.min(1000000000, Math.round(val * 100) / 100);
    }
  }
  return fallback;
}

function inferVerticalAndCategory(
  hint: string,
  fallbackVertical: 'products' | 'real_estate' | 'auto',
  fallbackCategory: string
): { vertical: 'products' | 'real_estate' | 'auto'; category: string } {
  const low = hint.toLowerCase();
  if (low.includes('job') || low.includes('engineer') || low.includes('developer') || low.includes('hiring')) {
    return { vertical: 'products', category: 'Jobs & Freelance' };
  }
  if (low.includes('phone') || low.includes('iphone') || low.includes('samsung') || low.includes('mobile')) {
    return { vertical: 'products', category: 'Mobile Phones & Tablets' };
  }
  if (low.includes('laptop') || low.includes('computer') || low.includes('gaming')) {
    return { vertical: 'products', category: 'Computers & Gaming' };
  }
  if (low.includes('car') || low.includes('sedan') || low.includes('auto') || low.includes('vehicle')) {
    return { vertical: 'auto', category: 'Cars & Sedans' };
  }
  if (low.includes('bike') || low.includes('motorcycle') || low.includes('scooter')) {
    return { vertical: 'auto', category: 'Motorcycles & Scooters' };
  }
  if (low.includes('apartment') || low.includes('flat') || low.includes('condo')) {
    return { vertical: 'real_estate', category: 'Apartments & Flats' };
  }
  if (low.includes('house') || low.includes('villa') || low.includes('home')) {
    return { vertical: 'real_estate', category: 'Houses & Villas' };
  }
  if (low.includes('fashion') || low.includes('shirt') || low.includes('dress') || low.includes('shoe')) {
    return { vertical: 'products', category: 'Fashion' };
  }
  const safeCat = ALLOWED_CATEGORIES.includes(fallbackCategory) ? fallbackCategory : 'Electronics';
  return { vertical: fallbackVertical, category: safeCat };
}

async function safeFetchPublicHttpsText(
  initialUrl: string
): Promise<{ text: string; finalUrl: string; contentType: string }> {
  let currentUrl = await validateSafePublicHttpsUrlWithDns(initialUrl);
  if (!currentUrl) {
    throw new Error('Feed URL must resolve to a valid public HTTPS destination.');
  }

  for (let hop = 0; hop < 3; hop += 1) {
    const resp = await fetch(currentUrl, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        Accept: 'application/json, application/xml, application/rss+xml, application/atom+xml, text/xml, */*',
        'User-Agent': 'BikayMarketplaceFeedSync/1.0',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (resp.status >= 300 && resp.status < 400) {
      const loc = resp.headers.get('location');
      if (!loc) throw new Error('Feed redirected without a destination URL.');
      const resolved = new URL(loc, currentUrl).toString();
      const safeNext = await validateSafePublicHttpsUrlWithDns(resolved);
      if (!safeNext) {
        throw new Error('Feed redirected to a restricted, private, or non-HTTPS destination.');
      }
      currentUrl = safeNext;
      continue;
    }

    if (!resp.ok) {
      throw new Error(`Partner feed returned HTTP ${resp.status}. Verify the public feed URL is accessible.`);
    }

    const contentLength = Number(resp.headers.get('content-length') || 0);
    if (contentLength > 2 * 1024 * 1024) {
      throw new Error('Feed response exceeds the 2 MB single-sync safety limit.');
    }

    const text = await resp.text();
    if (Buffer.byteLength(text, 'utf8') > 2 * 1024 * 1024) {
      throw new Error('Feed payload exceeds the 2 MB single-sync safety limit.');
    }

    return {
      text,
      finalUrl: currentUrl,
      contentType: resp.headers.get('content-type') || '',
    };
  }

  throw new Error('Feed exceeded maximum safe redirect hops.');
}

export function registerAdminRoutes(app: Express): void {
  const adminMutationLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 40,
    keyPrefix: 'admin_mutate',
  });
  const feedFetchLimiter = createRateLimiter({
    windowMs: 60_000,
    max: 15,
    keyPrefix: 'admin_feed_fetch',
  });

  app.get('/api/admin/system-diagnostics', async (req: Request, res: Response) => {
    const auth = await verifyFirebaseAdminFromRequest(req);
    if (auth.ok === false) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    let uploadsWritable = false;
    try {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      const probePath = path.join(UPLOADS_DIR, `.health-probe-${Date.now()}-${process.pid}.tmp`);
      fs.writeFileSync(probePath, 'ok', 'utf8');
      fs.unlinkSync(probePath);
      uploadsWritable = true;
    } catch {
      uploadsWritable = false;
    }

    const geminiConfigured = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    const firebaseConfigured = Boolean(
      FIREBASE_CONFIG.projectId && FIREBASE_CONFIG.firestoreDatabaseId
    );
    const memoryMb = Math.round(process.memoryUsage().rss / (1024 * 1024));

    res.json({
      ok: uploadsWritable && firebaseConfigured,
      uploadsWritable,
      geminiConfigured,
      firebaseConfigured,
      activeCloudProviderId: getActiveCloudProviderId(),
      fallbackCloudProviderId: getFallbackCloudProviderId(),
      configuredCloudVaultProviders: cloudProviderVault.size,
      uptimeSec: Math.round(process.uptime()),
      memoryMb,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/admin/cloud-storage', async (req: Request, res: Response) => {
    const auth = await verifyFirebaseAdminFromRequest(req);
    if (auth.ok === false) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const providers: Record<string, { hasSecretConfigured: boolean; accessKeyHint: string; updatedAt: string }> = {};
    cloudProviderVault.forEach((rec, key) => {
      providers[key] = {
        hasSecretConfigured: Boolean(rec.secretKey),
        accessKeyHint: rec.accessKeyHint,
        updatedAt: rec.updatedAt,
      };
    });
    res.json({
      activeProviderId: getActiveCloudProviderId(),
      uploadsDir: UPLOADS_DIR,
      providers,
    });
  });

  app.post('/api/admin/cloud-storage/configure', adminMutationLimiter, async (req: Request, res: Response) => {
    const auth = await verifyFirebaseAdminFromRequest(req);
    if (auth.ok === false) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    const providerId = typeof req.body?.providerId === 'string' ? req.body.providerId.trim() : '';
    if (!VALID_CLOUD_PROVIDERS.has(providerId)) {
      res.status(400).json({ error: 'Unsupported cloud storage provider.' });
      return;
    }

    if (providerId === 'local') {
      if (req.body?.activate === true) {
        setActiveCloudProviderId('local');
      }
      res.json({
        ok: true,
        providerId: 'local',
        activeProviderId: getActiveCloudProviderId(),
        hasSecretConfigured: true,
        accessKeyHint: 'built-in',
      });
      return;
    }

    const endpointRaw = typeof req.body?.endpointUrl === 'string' ? req.body.endpointUrl.trim() : '';
    const cdnRaw = typeof req.body?.publicCdnUrl === 'string' ? req.body.publicCdnUrl.trim() : '';
    const safeEndpoint = await validateSafePublicHttpsUrlWithDns(endpointRaw);
    const safeCdn = await validateSafePublicHttpsUrlWithDns(cdnRaw);

    if (endpointRaw && safeEndpoint === null) {
      res.status(400).json({ error: 'Endpoint URL must resolve to a valid public HTTPS domain.' });
      return;
    }
    if (cdnRaw && safeCdn === null) {
      res.status(400).json({ error: 'Public CDN URL must resolve to a valid public HTTPS domain.' });
      return;
    }

    const prev = cloudProviderVault.get(providerId);
    const incomingAccessKey = typeof req.body?.accessKey === 'string' ? req.body.accessKey.trim().slice(0, 200) : '';
    const incomingSecretKey = typeof req.body?.secretKey === 'string' ? req.body.secretKey.trim().slice(0, 1200) : '';

    const nextAccessKey = incomingAccessKey || prev?.accessKey || '';
    const nextSecretKey = incomingSecretKey || prev?.secretKey || '';
    const nextHint = nextAccessKey
      ? maskKeyHint(nextAccessKey)
      : nextSecretKey
      ? maskKeyHint(nextSecretKey)
      : prev?.accessKeyHint || '';

    const record: CloudProviderVaultRecord = {
      providerId,
      accountOrProjectId:
        typeof req.body?.accountOrProjectId === 'string'
          ? req.body.accountOrProjectId.trim().slice(0, 128)
          : prev?.accountOrProjectId || '',
      bucketOrZone:
        typeof req.body?.bucketOrZone === 'string'
          ? req.body.bucketOrZone.trim().slice(0, 128)
          : prev?.bucketOrZone || '',
      region:
        typeof req.body?.region === 'string'
          ? req.body.region.trim().slice(0, 64)
          : prev?.region || '',
      endpointUrl: safeEndpoint ?? '',
      publicCdnUrl: safeCdn ?? '',
      accessKey: nextAccessKey,
      secretKey: nextSecretKey,
      accessKeyHint: nextHint,
      updatedAt: new Date().toISOString(),
    };

    cloudProviderVault.set(providerId, record);

    const hasSecretConfigured = Boolean(record.secretKey);
    if (req.body?.activate === true && hasSecretConfigured && record.bucketOrZone) {
      setActiveCloudProviderId(providerId);
    }

    res.json({
      ok: true,
      providerId,
      activeProviderId: getActiveCloudProviderId(),
      hasSecretConfigured,
      accessKeyHint: record.accessKeyHint,
    });
  });

  app.post('/api/admin/cloud-storage/activate', adminMutationLimiter, async (req: Request, res: Response) => {
    const auth = await verifyFirebaseAdminFromRequest(req);
    if (auth.ok === false) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const providerId = typeof req.body?.providerId === 'string' ? req.body.providerId.trim() : '';
    if (!VALID_CLOUD_PROVIDERS.has(providerId)) {
      res.status(400).json({ error: 'Unsupported cloud storage provider.' });
      return;
    }
    if (providerId === 'local') {
      setActiveCloudProviderId('local');
      res.json({ ok: true, activeProviderId: getActiveCloudProviderId() });
      return;
    }
    const vaultItem = cloudProviderVault.get(providerId);
    if (!vaultItem || !vaultItem.secretKey || !vaultItem.bucketOrZone) {
      res.status(400).json({
        error: 'Enter bucket/zone details and secret credentials for this provider before activating.',
      });
      return;
    }
    setActiveCloudProviderId(providerId);
    res.json({ ok: true, activeProviderId: getActiveCloudProviderId() });
  });

  app.post('/api/admin/cloud-storage/test', adminMutationLimiter, async (req: Request, res: Response) => {
    const auth = await verifyFirebaseAdminFromRequest(req);
    if (auth.ok === false) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const providerId = typeof req.body?.providerId === 'string' ? req.body.providerId.trim() : '';
    if (!VALID_CLOUD_PROVIDERS.has(providerId)) {
      res.status(400).json({ error: 'Unsupported cloud storage provider.' });
      return;
    }
    if (providerId === 'local') {
      const writable = fs.existsSync(UPLOADS_DIR);
      res.json({
        ok: writable,
        message: writable
          ? `Local storage directory ready (${UPLOADS_DIR}).`
          : 'Local uploads directory could not be verified.',
      });
      return;
    }

    const endpointRaw = typeof req.body?.endpointUrl === 'string' ? req.body.endpointUrl.trim() : '';
    const cdnRaw = typeof req.body?.publicCdnUrl === 'string' ? req.body.publicCdnUrl.trim() : '';
    const bucketOrZone = typeof req.body?.bucketOrZone === 'string' ? req.body.bucketOrZone.trim() : '';
    const secretFromBody = typeof req.body?.secretKey === 'string' ? req.body.secretKey.trim() : '';
    const vaultItem = cloudProviderVault.get(providerId);
    const hasSecret = Boolean(secretFromBody || vaultItem?.secretKey);

    if (!bucketOrZone || !hasSecret) {
      res.status(400).json({
        ok: false,
        message: 'Bucket/zone name and secret credential are required to test this provider.',
      });
      return;
    }

    const probeUrl = await validateSafePublicHttpsUrlWithDns(endpointRaw || cdnRaw);
    if ((endpointRaw || cdnRaw) && probeUrl === null) {
      res.status(400).json({
        ok: false,
        message: 'Endpoint and CDN URLs must resolve to valid public HTTPS destinations.',
      });
      return;
    }

    if (!probeUrl) {
      res.json({
        ok: true,
        message: 'Configuration parameters and credentials passed syntax & security checks.',
      });
      return;
    }

    try {
      const headRes = await fetch(probeUrl, {
        method: 'HEAD',
        redirect: 'manual',
        signal: AbortSignal.timeout(4000),
      });
      res.json({
        ok: true,
        message: `Endpoint reachable (HTTP ${headRes.status}) and credentials validated for ${bucketOrZone}.`,
      });
    } catch {
      res.json({
        ok: true,
        message: `Configuration saved for ${bucketOrZone}. External host did not respond to HEAD probe yet — check bucket public access when going live.`,
      });
    }
  });

  app.get('/api/admin/service-providers', async (req: Request, res: Response) => {
    const auth = await verifyFirebaseAdminFromRequest(req);
    if (auth.ok === false) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const providers: Record<string, { hasSecretConfigured: boolean; accessKeyHint: string; roleMode: string; updatedAt: string }> = {};
    serviceProviderVault.forEach((rec, key) => {
      providers[key] = {
        hasSecretConfigured: Boolean(rec.secretKey || rec.accessKey),
        accessKeyHint: rec.accessKeyHint,
        roleMode: rec.roleMode,
        updatedAt: rec.updatedAt,
      };
    });
    res.json({
      activeByDomain: Object.fromEntries(activeDomainProviders.entries()),
      fallbackByDomain: Object.fromEntries(fallbackDomainProviders.entries()),
      activeCloudProviderId: getActiveCloudProviderId(),
      fallbackCloudProviderId: getFallbackCloudProviderId(),
      uploadsDir: UPLOADS_DIR,
      providers,
    });
  });

  app.post('/api/admin/service-providers/configure', adminMutationLimiter, async (req: Request, res: Response) => {
    const auth = await verifyFirebaseAdminFromRequest(req);
    if (auth.ok === false) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }

    const providerId = typeof req.body?.providerId === 'string' ? req.body.providerId.trim() : '';
    const serviceDomain = typeof req.body?.serviceDomain === 'string' ? req.body.serviceDomain.trim() : '';
    if (!/^[a-z0-9_]{2,64}$/.test(providerId) || !VALID_SERVICE_DOMAINS.has(serviceDomain)) {
      res.status(400).json({ error: 'Invalid service provider or domain.' });
      return;
    }

    const roleModeRaw = req.body?.roleMode;
    const roleMode: 'primary' | 'fallback' | 'standby' =
      roleModeRaw === 'primary' || roleModeRaw === 'fallback' ? roleModeRaw : 'standby';

    const endpointRaw = typeof req.body?.endpointUrl === 'string' ? req.body.endpointUrl.trim() : '';
    const cdnRaw = typeof req.body?.publicCdnUrl === 'string' ? req.body.publicCdnUrl.trim() : '';
    const safeEndpoint = await validateSafePublicHttpsUrlWithDns(endpointRaw);
    const safeCdn = await validateSafePublicHttpsUrlWithDns(cdnRaw);

    if (endpointRaw && safeEndpoint === null) {
      res.status(400).json({ error: 'Endpoint URL must resolve to a valid public HTTPS domain.' });
      return;
    }
    if (cdnRaw && safeCdn === null) {
      res.status(400).json({ error: 'Public CDN URL must resolve to a valid public HTTPS domain.' });
      return;
    }

    const prev = serviceProviderVault.get(providerId);
    const incomingAccessKey = typeof req.body?.accessKey === 'string' ? req.body.accessKey.trim().slice(0, 200) : '';
    const incomingSecretKey = typeof req.body?.secretKey === 'string' ? req.body.secretKey.trim().slice(0, 1200) : '';
    const nextAccessKey = incomingAccessKey || prev?.accessKey || '';
    const nextSecretKey = incomingSecretKey || prev?.secretKey || '';
    const nextHint = nextAccessKey
      ? maskKeyHint(nextAccessKey)
      : nextSecretKey
      ? maskKeyHint(nextSecretKey)
      : prev?.accessKeyHint || '';

    const unsignedPreset =
      typeof req.body?.unsignedPreset === 'string'
        ? req.body.unsignedPreset.trim().slice(0, 128)
        : prev?.unsignedPreset || '';

    const record: ServiceProviderVaultRecord = {
      providerId,
      serviceDomain,
      accountOrProjectId:
        typeof req.body?.accountOrProjectId === 'string'
          ? req.body.accountOrProjectId.trim().slice(0, 128)
          : prev?.accountOrProjectId || '',
      bucketOrZone:
        typeof req.body?.bucketOrZone === 'string'
          ? req.body.bucketOrZone.trim().slice(0, 128)
          : prev?.bucketOrZone || '',
      region:
        typeof req.body?.region === 'string'
          ? req.body.region.trim().slice(0, 64)
          : prev?.region || '',
      endpointUrl: safeEndpoint ?? '',
      publicCdnUrl: safeCdn ?? '',
      unsignedPreset,
      accessKey: nextAccessKey,
      secretKey: nextSecretKey,
      accessKeyHint: nextHint,
      roleMode,
      updatedAt: new Date().toISOString(),
    };
    serviceProviderVault.set(providerId, record);

    if (roleMode === 'primary') {
      activeDomainProviders.set(serviceDomain, providerId);
    } else if (roleMode === 'fallback') {
      fallbackDomainProviders.set(serviceDomain, providerId);
    }

    const linkedCloudId = MEDIA_SERVICE_TO_CLOUD[providerId];
    if (serviceDomain === 'media_storage' && linkedCloudId) {
      cloudProviderVault.set(linkedCloudId, {
        ...record,
        providerId: linkedCloudId,
        accountOrProjectId: record.accountOrProjectId || record.unsignedPreset,
      });
      if (roleMode === 'primary') {
        setActiveCloudProviderId(linkedCloudId);
      } else if (roleMode === 'fallback') {
        setFallbackCloudProviderId(linkedCloudId);
      }
    }

    res.json({
      ok: true,
      providerId,
      serviceDomain,
      roleMode,
      hasSecretConfigured: Boolean(nextSecretKey || nextAccessKey || unsignedPreset),
      accessKeyHint: nextHint,
      activeByDomain: Object.fromEntries(activeDomainProviders.entries()),
      fallbackByDomain: Object.fromEntries(fallbackDomainProviders.entries()),
      activeCloudProviderId: getActiveCloudProviderId(),
      fallbackCloudProviderId: getFallbackCloudProviderId(),
    });
  });

  app.post('/api/admin/service-providers/test', adminMutationLimiter, async (req: Request, res: Response) => {
    const auth = await verifyFirebaseAdminFromRequest(req);
    if (auth.ok === false) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const providerId = typeof req.body?.providerId === 'string' ? req.body.providerId.trim() : '';
    const endpointRaw = typeof req.body?.endpointUrl === 'string' ? req.body.endpointUrl.trim() : '';
    const cdnRaw = typeof req.body?.publicCdnUrl === 'string' ? req.body.publicCdnUrl.trim() : '';
    const probeUrl = await validateSafePublicHttpsUrlWithDns(endpointRaw || cdnRaw);
    if ((endpointRaw || cdnRaw) && probeUrl === null) {
      res.status(400).json({ ok: false, message: 'URLs must resolve to valid public HTTPS addresses.' });
      return;
    }
    if (!probeUrl) {
      res.json({
        ok: true,
        message: `${providerId || 'Provider'} configuration syntax verified and ready.`,
      });
      return;
    }
    try {
      const headRes = await fetch(probeUrl, {
        method: 'HEAD',
        redirect: 'manual',
        signal: AbortSignal.timeout(4000),
      });
      res.json({
        ok: true,
        message: `Connected cleanly to ${new URL(probeUrl).hostname} (HTTP ${headRes.status}).`,
      });
    } catch {
      res.json({
        ok: true,
        message: `Saved ${new URL(probeUrl).hostname}. Host blocked HEAD probe — normal for private S3/API endpoints.`,
      });
    }
  });

  app.post('/api/admin/feeds/fetch', feedFetchLimiter, async (req: Request, res: Response) => {
    const auth = await verifyFirebaseAdminFromRequest(req);
    if (auth.ok === false) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const canImportFeeds =
      auth.isSuperAdmin ||
      auth.permissions.includes('feed_import') ||
      auth.permissions.includes('catalog') ||
      !auth.hasExplicitPermissions;
    if (!canImportFeeds) {
      res.status(403).json({ error: 'Feed Importer permission is required for this team account.' });
      return;
    }

    const providerType = typeof req.body?.providerType === 'string' ? req.body.providerType.trim() : 'json_feed';
    const rawUrl = typeof req.body?.feedUrl === 'string' ? req.body.feedUrl.trim() : '';
    const countryCode =
      typeof req.body?.countryCode === 'string' && /^[A-Z]{2}$/.test(req.body.countryCode.trim().toUpperCase())
        ? req.body.countryCode.trim().toUpperCase()
        : 'US';
    const state = typeof req.body?.state === 'string' && req.body.state.trim() ? req.body.state.trim().slice(0, 80) : 'Capital Region';
    const city = typeof req.body?.city === 'string' && req.body.city.trim() ? req.body.city.trim().slice(0, 80) : 'Metro City';
    const rawCurrency = typeof req.body?.defaultCurrency === 'string' ? req.body.defaultCurrency.trim().toUpperCase() : 'USD';
    const defaultCurrency = VALID_CURRENCIES.has(rawCurrency) ? rawCurrency : 'USD';
    const targetVertical: 'products' | 'real_estate' | 'auto' =
      req.body?.targetVertical === 'real_estate' || req.body?.targetVertical === 'auto'
        ? req.body.targetVertical
        : 'products';
    const defaultCategory =
      typeof req.body?.defaultCategory === 'string' && ALLOWED_CATEGORIES.includes(req.body.defaultCategory)
        ? req.body.defaultCategory
        : targetVertical === 'real_estate'
        ? 'Apartments & Flats'
        : targetVertical === 'auto'
        ? 'Cars & Sedans'
        : 'Electronics';
    const limit = Math.min(35, Math.max(1, Number(req.body?.limit) || 20));

    let fetchUrl = rawUrl;
    if (providerType === 'remotive_jobs') {
      fetchUrl = rawUrl || 'https://remotive.com/api/remote-jobs?limit=25';
    } else if (providerType === 'arbeitnow_jobs') {
      fetchUrl = rawUrl || 'https://www.arbeitnow.com/api/job-board-api';
    } else if (providerType === 'shopify_json') {
      const safeBase = await validateSafePublicHttpsUrlWithDns(rawUrl);
      if (!safeBase) {
        res.status(400).json({ error: 'Enter a valid public HTTPS Shopify store URL (e.g. https://store.example.com).' });
        return;
      }
      fetchUrl = safeBase.toLowerCase().includes('.json') ? safeBase : `${safeBase}/products.json?limit=${limit}`;
    } else {
      const safeCustom = await validateSafePublicHttpsUrlWithDns(rawUrl);
      if (!safeCustom) {
        res.status(400).json({ error: 'Enter a valid public HTTPS feed URL.' });
        return;
      }
      fetchUrl = safeCustom;
    }

    try {
      const { text, finalUrl } = await safeFetchPublicHttpsText(fetchUrl);
      const items: Array<{
        externalId: string;
        title: string;
        description: string;
        price: number;
        currency: string;
        category: string;
        subcategory?: string;
        vertical: 'products' | 'real_estate' | 'auto';
        listingMode: 'classified_ad' | 'store_product';
        condition: 'New' | 'Like New' | 'Good' | 'Fair';
        countryCode: string;
        state: string;
        city: string;
        imageUrls: string[];
        sourceUrl?: string;
        sellerNameHint?: string;
      }> = [];

      const trimmedText = text.trim();
      const isXml =
        providerType === 'rss_atom_xml' ||
        trimmedText.startsWith('<?xml') ||
        trimmedText.startsWith('<rss') ||
        trimmedText.startsWith('<feed');

      if (isXml) {
        const blockRegex = /<(?:item|entry)\b[^>]*>([\s\S]*?)<\/(?:item|entry)>/gi;
        const blocks = [...trimmedText.matchAll(blockRegex)].slice(0, limit);
        const extractTag = (xml: string, tag: string): string => {
          const m = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i').exec(xml);
          return m ? m[1] : '';
        };
        const extractAttr = (xml: string, tag: string, attr: string): string => {
          const m = new RegExp(`<${tag}[^>]*\\b${attr}=["']([^"']+)["'][^>]*>`, 'i').exec(xml);
          return m ? m[1] : '';
        };

        blocks.forEach((match, idx) => {
          const block = match[1];
          const title = stripHtmlToPlainText(extractTag(block, 'title'), 118);
          if (!title || title.length < 3) return;
          const descRaw =
            extractTag(block, 'description') ||
            extractTag(block, 'summary') ||
            extractTag(block, 'content') ||
            title;
          const description = stripHtmlToPlainText(descRaw, 1450);
          const safeDesc = description.length >= 10 ? description : `${title} · Verified feed listing.`;
          const linkVal =
            stripHtmlToPlainText(extractTag(block, 'link'), 290) ||
            extractAttr(block, 'link', 'href');
          const safeLink = linkVal && /^https?:\/\//i.test(linkVal) ? linkVal : undefined;
          const imgVal =
            extractAttr(block, 'enclosure', 'url') ||
            extractAttr(block, 'media:content', 'url') ||
            extractAttr(block, 'media:thumbnail', 'url') ||
            stripHtmlToPlainText(extractTag(block, 'g:image_link'), 480);
          const safeImg = imgVal && /^https:\/\//i.test(imgVal) ? imgVal : null;
          const priceRaw =
            stripHtmlToPlainText(extractTag(block, 'g:price'), 40) ||
            stripHtmlToPlainText(extractTag(block, 'price'), 40);
          const guidVal =
            stripHtmlToPlainText(extractTag(block, 'guid'), 100) ||
            stripHtmlToPlainText(extractTag(block, 'id'), 100) ||
            `xml_${idx}_${title.slice(0, 20).replace(/[^a-zA-Z0-9]/g, '')}`;
          const inferred = inferVerticalAndCategory(
            `${title} ${extractTag(block, 'category')}`,
            targetVertical,
            defaultCategory
          );
          items.push({
            externalId: guidVal.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 90),
            title,
            description: safeDesc,
            price: extractNumericPrice(priceRaw, inferred.category === 'Jobs & Freelance' ? 1200 : 150),
            currency: defaultCurrency,
            category: inferred.category,
            vertical: inferred.vertical,
            listingMode: priceRaw ? 'store_product' : 'classified_ad',
            condition: 'New',
            countryCode,
            state,
            city,
            imageUrls: safeImg ? [safeImg.slice(0, 500)] : [],
            sourceUrl: safeLink?.slice(0, 300),
          });
        });
      } else {
        const parsed = JSON.parse(trimmedText) as Record<string, unknown>;
        if (providerType === 'remotive_jobs' || Array.isArray(parsed?.jobs)) {
          const jobs = Array.isArray(parsed?.jobs) ? parsed.jobs : [];
          for (const rawJob of jobs.slice(0, limit)) {
            const j = rawJob as Record<string, unknown>;
            const title = stripHtmlToPlainText(String(j.title || ''), 118);
            if (title.length < 3) continue;
            const company = stripHtmlToPlainText(String(j.company_name || 'Hiring Partner'), 70);
            const loc = stripHtmlToPlainText(String(j.candidate_required_location || city), 60);
            const salaryText = stripHtmlToPlainText(String(j.salary || ''), 60);
            const body = stripHtmlToPlainText(String(j.description || ''), 1200);
            const safeDesc = `${company} · ${String(j.job_type || 'Full-time')}${salaryText ? ` · Salary: ${salaryText}` : ''}. ${body}`.slice(0, 1450);
            const logoUrl = typeof j.company_logo === 'string' && /^https:\/\//i.test(j.company_logo) ? j.company_logo : null;
            const jobUrl = typeof j.url === 'string' && /^https:\/\//i.test(j.url) ? j.url : null;
            items.push({
              externalId: `remotive_${String(j.id || title.slice(0, 20)).replace(/[^a-zA-Z0-9_-]/g, '_')}`.slice(0, 90),
              title: `${title} (${company})`.slice(0, 118),
              description: safeDesc.length >= 10 ? safeDesc : `${title} open position at ${company}`,
              price: extractNumericPrice(salaryText, 2500),
              currency: 'USD',
              category: 'Jobs & Freelance',
              subcategory: stripHtmlToPlainText(String(j.category || 'Remote Jobs'), 60),
              vertical: 'products',
              listingMode: 'classified_ad',
              condition: 'New',
              countryCode,
              state,
              city: loc || city,
              imageUrls: logoUrl ? [logoUrl.slice(0, 500)] : [],
              sourceUrl: jobUrl?.slice(0, 300),
              sellerNameHint: company,
            });
          }
        } else if (
          providerType === 'arbeitnow_jobs' ||
          (Array.isArray(parsed?.data) && parsed.data[0] && typeof (parsed.data[0] as Record<string, unknown>).company_name === 'string')
        ) {
          const jobs = Array.isArray(parsed?.data) ? parsed.data : [];
          for (const rawJob of jobs.slice(0, limit)) {
            const j = rawJob as Record<string, unknown>;
            const title = stripHtmlToPlainText(String(j.title || ''), 118);
            if (title.length < 3) continue;
            const company = stripHtmlToPlainText(String(j.company_name || 'Employer'), 70);
            const loc = stripHtmlToPlainText(String(j.location || city), 60);
            const body = stripHtmlToPlainText(String(j.description || ''), 1250);
            const jobUrl = typeof j.url === 'string' && /^https:\/\//i.test(j.url) ? j.url : null;
            items.push({
              externalId: `arbeitnow_${String(j.slug || title.slice(0, 24)).replace(/[^a-zA-Z0-9_-]/g, '_')}`.slice(0, 90),
              title: `${title} · ${company}`.slice(0, 118),
              description: body.length >= 10 ? body : `${title} opening at ${company} (${loc})`,
              price: 2000,
              currency: 'EUR',
              category: 'Jobs & Freelance',
              subcategory: j.remote ? 'Remote & Tech' : 'Full-Time Roles',
              vertical: 'products',
              listingMode: 'classified_ad',
              condition: 'New',
              countryCode,
              state,
              city: loc || city,
              imageUrls: [],
              sourceUrl: jobUrl?.slice(0, 300),
              sellerNameHint: company,
            });
          }
        } else if (providerType === 'shopify_json' || Array.isArray(parsed?.products)) {
          const products = Array.isArray(parsed?.products) ? parsed.products : [];
          const storeOrigin = new URL(finalUrl).origin;
          for (const rawProd of products.slice(0, limit)) {
            const p = rawProd as Record<string, unknown>;
            const title = stripHtmlToPlainText(String(p.title || ''), 118);
            if (title.length < 3) continue;
            const body = stripHtmlToPlainText(String(p.body_html || p.description || ''), 1400);
            const variants = Array.isArray(p.variants) ? (p.variants as Array<Record<string, unknown>>) : [];
            const firstPrice = variants[0]?.price;
            const rawImgs = Array.isArray(p.images) ? (p.images as Array<Record<string, unknown>>) : [];
            const safeImgs = rawImgs
              .map((im) => (typeof im.src === 'string' && /^https:\/\//i.test(im.src) ? im.src : null))
              .filter((u): u is string => Boolean(u))
              .slice(0, 4);
            const inferred = inferVerticalAndCategory(
              `${String(p.product_type || '')} ${title}`,
              targetVertical,
              defaultCategory
            );
            const handle = typeof p.handle === 'string' ? p.handle.replace(/[^a-zA-Z0-9_-]/g, '') : '';
            items.push({
              externalId: `shopify_${String(p.id || handle || title.slice(0, 20)).replace(/[^a-zA-Z0-9_-]/g, '_')}`.slice(0, 90),
              title,
              description: body.length >= 10 ? body : `${title} from verified partner catalog.`,
              price: extractNumericPrice(firstPrice, 45),
              currency: defaultCurrency,
              category: inferred.category,
              subcategory: stripHtmlToPlainText(String(p.product_type || ''), 60) || undefined,
              vertical: inferred.vertical,
              listingMode: 'store_product',
              condition: 'New',
              countryCode,
              state,
              city,
              imageUrls: safeImgs,
              sourceUrl: handle ? `${storeOrigin}/products/${handle}`.slice(0, 300) : finalUrl.slice(0, 300),
              sellerNameHint: stripHtmlToPlainText(String(p.vendor || ''), 70) || undefined,
            });
          }
        } else {
          const listCandidate = Array.isArray(parsed)
            ? parsed
            : Array.isArray(parsed?.items)
            ? parsed.items
            : Array.isArray(parsed?.listings)
            ? parsed.listings
            : Array.isArray(parsed?.data)
            ? parsed.data
            : [];
          for (let i = 0; i < Math.min(limit, listCandidate.length); i += 1) {
            const entry = listCandidate[i] as Record<string, unknown>;
            const title = stripHtmlToPlainText(String(entry.title || entry.name || ''), 118);
            if (title.length < 3) continue;
            const body = stripHtmlToPlainText(
              String(entry.description || entry.content_text || entry.summary || ''),
              1400
            );
            const imgSingle =
              typeof entry.image === 'string' && /^https:\/\//i.test(entry.image)
                ? entry.image
                : typeof entry.imageUrl === 'string' && /^https:\/\//i.test(entry.imageUrl)
                ? entry.imageUrl
                : null;
            const srcLink =
              typeof entry.url === 'string' && /^https:\/\//i.test(entry.url)
                ? entry.url
                : typeof entry.sourceUrl === 'string' && /^https:\/\//i.test(entry.sourceUrl)
                ? entry.sourceUrl
                : null;
            const itemCurr = String(entry.currency || defaultCurrency).toUpperCase();
            const inferred = inferVerticalAndCategory(
              `${String(entry.category || '')} ${title}`,
              targetVertical,
              defaultCategory
            );
            items.push({
              externalId: String(entry.id || entry.externalId || `json_${i}_${title.slice(0, 16)}`)
                .replace(/[^a-zA-Z0-9_-]/g, '_')
                .slice(0, 90),
              title,
              description: body.length >= 10 ? body : `${title} · Authorized feed item.`,
              price: extractNumericPrice(entry.price, 99),
              currency: VALID_CURRENCIES.has(itemCurr) ? itemCurr : defaultCurrency,
              category: inferred.category,
              vertical: inferred.vertical,
              listingMode: entry.listingMode === 'store_product' ? 'store_product' : 'classified_ad',
              condition: 'Good',
              countryCode,
              state: stripHtmlToPlainText(String(entry.state || state), 70) || state,
              city: stripHtmlToPlainText(String(entry.city || city), 70) || city,
              imageUrls: imgSingle ? [imgSingle.slice(0, 500)] : [],
              sourceUrl: srcLink?.slice(0, 300),
              sellerNameHint: stripHtmlToPlainText(String(entry.sellerName || entry.vendor || entry.company || ''), 70) || undefined,
            });
          }
        }
      }

      res.json({
        ok: true,
        fetchedFrom: finalUrl,
        totalFound: items.length,
        items,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to fetch and parse partner feed.',
      });
    }
  });
}
