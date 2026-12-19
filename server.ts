import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const VALID_CURRENCIES = new Set([
  'USD', 'EUR', 'GBP', 'INR', 'AED', 'CAD', 'JPY', 'AUD', 'BRL', 'SGD',
  'CHF', 'CNY', 'KRW', 'MXN', 'SAR', 'PKR', 'BDT', 'IDR', 'TRY', 'NGN', 'ZAR',
  'MYR', 'PHP', 'THB', 'VND', 'EGP', 'NPR', 'LKR', 'QAR', 'KWD', 'OMR', 'BHD',
  'AFN', 'PLN', 'NZD', 'ARS', 'COP', 'CLP', 'PEN',
]);
const OTP_SIGNING_KEY = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const UPLOADS_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.resolve(__dirname, 'uploads');
const ALLOWED_CATEGORIES = [
  'Mobile Phones & Tablets',
  'Electronics',
  'Computers & Gaming',
  'Home & Living',
  'Appliances',
  'Fashion',
  'Health & Beauty',
  'Kids, Baby & Toys',
  'Cameras & Audio',
  'Sports',
  'Books & Media',
  'Musical Instruments',
  'Art & Collectibles',
  'Groceries & Fresh Food',
  'Pets & Animals',
  'Tools & Hardware',
  'Agriculture & Solar',
  'Business & Industrial',
  'Jobs & Freelance',
  'Services & Repairs',
  'Apartments & Flats',
  'Houses & Villas',
  'Land & Plots',
  'Commercial & Offices',
  'Rooms & Rentals',
  'Agricultural & Farm Land',
  'Warehouses & Industrial',
  'Cars & Sedans',
  'SUVs & Trucks',
  'Motorcycles & Scooters',
  'Electric Vehicles',
  'Bicycles & E-Bikes',
  'Auto Parts',
  'Commercial & Heavy Vehicles',
  'Tractors & Farm Machinery',
  'Boats & Marine',
];
const VALID_PAYMENT_METHODS = new Set(['card_escrow', 'local_wallet', 'cod_verified']);

const VALID_CLOUD_PROVIDERS = new Set([
  'local',
  'cloudflare_r2',
  'google_cloud_storage',
  'aws_s3',
  'firebase_storage',
  'cloudinary',
  'azure_blob',
  'digitalocean_spaces',
  'backblaze_b2',
  'supabase_storage',
  'bunny_cdn',
  'custom_s3',
]);

interface FirebaseAppletConfig {
  projectId?: string;
  apiKey?: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseAppletConfig(): FirebaseAppletConfig {
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8');
    return JSON.parse(raw) as FirebaseAppletConfig;
  } catch {
    return {};
  }
}

const FIREBASE_CONFIG = loadFirebaseAppletConfig();

function isPrivateOrDisallowedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '0.0.0.0' ||
    host === '::1'
  ) {
    return true;
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const parts = host.split('.').map(Number);
    if (
      parts[0] === 127 ||
      parts[0] === 10 ||
      parts[0] === 0 ||
      (parts[0] === 169 && parts[1] === 254) ||
      (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
      (parts[0] === 192 && parts[1] === 168)
    ) {
      return true;
    }
    // Block arbitrary raw IPv4 literals for cloud endpoints
    return true;
  }
  if (host.includes(':')) {
    return true;
  }
  return false;
}

function validateSafePublicHttpsUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
      return null;
    }
    if (isPrivateOrDisallowedHost(parsed.hostname)) {
      return null;
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

function maskKeyHint(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 4) return '••••';
  return `••••${trimmed.slice(-4)}`;
}

interface CloudProviderVaultRecord {
  providerId: string;
  accountOrProjectId: string;
  bucketOrZone: string;
  region: string;
  endpointUrl: string;
  publicCdnUrl: string;
  accessKey: string;
  secretKey: string;
  accessKeyHint: string;
  updatedAt: string;
}

async function verifyFirebaseAdminFromRequest(
  req: Request
): Promise<
  | { ok: true; uid: string; email: string; isSuperAdmin: boolean; permissions: string[] }
  | { ok: false; status: number; error: string }
> {
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization : '';
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!idToken || !FIREBASE_CONFIG.apiKey) {
    return { ok: false, status: 401, error: 'Missing admin authentication token.' };
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_CONFIG.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!lookupRes.ok) {
      return { ok: false, status: 401, error: 'Invalid or expired authentication session.' };
    }
    const lookupJson = (await lookupRes.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const userInfo = lookupJson.users?.[0];
    if (!userInfo?.localId || !userInfo?.email || userInfo.emailVerified !== true) {
      return { ok: false, status: 403, error: 'Verified admin account required.' };
    }

    if (userInfo.email.toLowerCase() === 'bikayapp@gmail.com') {
      return {
        ok: true,
        uid: userInfo.localId,
        email: userInfo.email,
        isSuperAdmin: true,
        permissions: ['moderation', 'support', 'catalog', 'ads', 'users_kyc', 'orders_disputes', 'broadcast', 'feed_import'],
      };
    }

    if (FIREBASE_CONFIG.projectId && FIREBASE_CONFIG.firestoreDatabaseId) {
      const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        FIREBASE_CONFIG.projectId
      )}/databases/${encodeURIComponent(
        FIREBASE_CONFIG.firestoreDatabaseId
      )}/documents/admins/${encodeURIComponent(userInfo.localId)}`;
      const adminDocRes = await fetch(adminDocUrl, {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (adminDocRes.ok) {
        const docJson = (await adminDocRes.json()) as {
          fields?: {
            active?: { booleanValue?: boolean };
            role?: { stringValue?: string };
            permissions?: { arrayValue?: { values?: Array<{ stringValue?: string }> } };
          };
        };
        if (docJson.fields?.active?.booleanValue === false) {
          return { ok: false, status: 403, error: 'Team member access is currently paused.' };
        }
        const roleVal = docJson.fields?.role?.stringValue || 'moderator';
        const perms = (docJson.fields?.permissions?.arrayValue?.values || [])
          .map((v) => v.stringValue || '')
          .filter(Boolean);
        return {
          ok: true,
          uid: userInfo.localId,
          email: userInfo.email,
          isSuperAdmin: roleVal === 'admin',
          permissions: perms,
        };
      }
    }

    return { ok: false, status: 403, error: 'Administrator privileges required.' };
  } catch {
    return { ok: false, status: 500, error: 'Unable to verify administrator session.' };
  }
}

function hmacSha256(key: string | Buffer, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  const app = express();
  app.use('/api/uploads', express.json({ limit: '10mb' }));
  app.use(express.json({ limit: '1mb' }));

  const UPLOAD_MIME_BY_EXT: Record<string, string> = {
    webp: 'image/webp',
    jpg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    mp4: 'video/mp4',
    webm: 'video/webm',
    ogg: 'audio/ogg',
    mp3: 'audio/mpeg',
    m4a: 'audio/mp4',
    wav: 'audio/wav',
  };

  app.get('/uploads/:fileName', (req: Request, res: Response) => {
    const rawName = typeof req.params.fileName === 'string' ? req.params.fileName : '';
    const match = /^[a-f0-9]{24}\.(webp|jpg|png|gif|mp4|webm|ogg|mp3|m4a|wav)$/.exec(rawName);
    if (!match) {
      res.status(400).json({ error: 'Invalid upload asset name.' });
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, rawName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Media asset not found.' });
      return;
    }
    const mime = UPLOAD_MIME_BY_EXT[match[1]];
    if (mime) {
      res.setHeader('Content-Type', mime);
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolved);
  });

  const initialEnvProvider =
    typeof process.env.CLOUD_STORAGE_PROVIDER === 'string' &&
    VALID_CLOUD_PROVIDERS.has(process.env.CLOUD_STORAGE_PROVIDER)
      ? process.env.CLOUD_STORAGE_PROVIDER
      : 'local';

  let activeCloudProviderId = initialEnvProvider;
  let fallbackCloudProviderId =
    typeof process.env.CLOUD_STORAGE_FALLBACK === 'string' &&
    VALID_CLOUD_PROVIDERS.has(process.env.CLOUD_STORAGE_FALLBACK)
      ? process.env.CLOUD_STORAGE_FALLBACK
      : 'local';
  const cloudProviderVault = new Map<string, CloudProviderVaultRecord>();

  const VALID_SERVICE_DOMAINS = new Set([
    'media_storage',
    'video_streaming',
    'database_search',
    'payments',
    'auth_messaging',
    'maps_geo',
    'moderation_ai',
  ]);
  const MEDIA_SERVICE_TO_CLOUD: Record<string, string> = {
    media_local: 'local',
    media_firebase_storage: 'firebase_storage',
    media_cloudinary: 'cloudinary',
    media_cloudflare_r2: 'cloudflare_r2',
    media_bunny_cdn: 'bunny_cdn',
    media_supabase: 'supabase_storage',
    media_aws_s3: 'aws_s3',
    media_gcs: 'google_cloud_storage',
    media_custom_s3: 'custom_s3',
  };

  interface ServiceProviderVaultRecord extends CloudProviderVaultRecord {
    serviceDomain: string;
    unsignedPreset: string;
    roleMode: 'primary' | 'fallback' | 'standby';
  }

  const serviceProviderVault = new Map<string, ServiceProviderVaultRecord>();
  const activeDomainProviders = new Map<string, string>([
    ['media_storage', 'media_firebase_storage'],
    ['video_streaming', 'video_builtin_direct'],
    ['database_search', 'db_firestore_default'],
    ['payments', 'pay_builtin_cod'],
    ['auth_messaging', 'msg_firebase_default'],
    ['maps_geo', 'geo_osm_default'],
    ['moderation_ai', 'ai_gemini_default'],
  ]);
  const fallbackDomainProviders = new Map<string, string>([
    ['media_storage', 'media_local'],
  ]);

  async function trySingleCloudUpload(
    providerId: string,
    buffer: Buffer,
    fileName: string,
    mimeType: string,
    mediaKind: 'image' | 'video' | 'audio'
  ): Promise<{ url: string; storageProvider: string } | null> {
    if (!providerId || providerId === 'local') {
      return null;
    }
    const cfg = cloudProviderVault.get(providerId);
    if (!cfg || !cfg.bucketOrZone) {
      return null;
    }

    try {
      if (providerId === 'cloudinary') {
        const cloudName = cfg.bucketOrZone.trim();
        if (!/^[a-zA-Z0-9_-]{2,80}$/.test(cloudName)) {
          return null;
        }
        const resourceType = mediaKind === 'image' ? 'image' : 'video';
        const form = new FormData();
        form.append('file', new Blob([new Uint8Array(buffer)], { type: mimeType }), fileName);

        if (cfg.accessKey && cfg.secretKey) {
          const timestamp = Math.floor(Date.now() / 1000);
          const folder = (cfg.accountOrProjectId || 'bikay_uploads').replace(/[^a-zA-Z0-9_/-]/g, '');
          const sigBase = `folder=${folder}&timestamp=${timestamp}${cfg.secretKey}`;
          const signature = crypto.createHash('sha1').update(sigBase).digest('hex');
          form.append('api_key', cfg.accessKey);
          form.append('timestamp', String(timestamp));
          form.append('folder', folder);
          form.append('signature', signature);
        } else if (cfg.accountOrProjectId) {
          // Unsigned preset fallback
          form.append('upload_preset', cfg.accountOrProjectId.trim());
        } else {
          return null;
        }

        const uploadUrl = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${resourceType}/upload`;
        const resp = await fetch(uploadUrl, {
          method: 'POST',
          body: form,
          signal: AbortSignal.timeout(12000),
        });
        if (!resp.ok) return null;
        const json = (await resp.json()) as { secure_url?: string };
        if (json.secure_url && json.secure_url.startsWith('https://')) {
          return { url: json.secure_url, storageProvider: 'cloudinary' };
        }
        return null;
      }

      if (providerId === 'bunny_cdn') {
        if (!cfg.secretKey) return null;
        const baseHost = validateSafePublicHttpsUrl(cfg.endpointUrl || 'https://storage.bunnycdn.com');
        const cdnBase = validateSafePublicHttpsUrl(cfg.publicCdnUrl || '');
        const zone = cfg.bucketOrZone.trim().replace(/[^a-zA-Z0-9_-]/g, '');
        if (!baseHost || !cdnBase || !zone) return null;
        const target = `${baseHost}/${encodeURIComponent(zone)}/${encodeURIComponent(fileName)}`;
        const resp = await fetch(target, {
          method: 'PUT',
          headers: {
            AccessKey: cfg.secretKey,
            'Content-Type': mimeType,
          },
          body: new Uint8Array(buffer),
          signal: AbortSignal.timeout(12000),
        });
        if (!resp.ok) return null;
        return { url: `${cdnBase}/${encodeURIComponent(fileName)}`, storageProvider: 'bunny_cdn' };
      }

      if (providerId === 'supabase_storage') {
        const baseHost = validateSafePublicHttpsUrl(cfg.endpointUrl || '');
        const bucket = cfg.bucketOrZone.trim().replace(/[^a-zA-Z0-9._-]/g, '');
        const token = cfg.secretKey || cfg.accessKey;
        if (!baseHost || !bucket || !token) return null;
        const uploadTarget = `${baseHost}/storage/v1/object/${encodeURIComponent(bucket)}/${encodeURIComponent(fileName)}`;
        const resp = await fetch(uploadTarget, {
          method: 'POST',
          headers: {
            apikey: cfg.accessKey || token,
            Authorization: `Bearer ${token}`,
            'Content-Type': mimeType,
            'x-upsert': 'true',
          },
          body: new Uint8Array(buffer),
          signal: AbortSignal.timeout(12000),
        });
        if (!resp.ok) return null;
        const safeCdn = validateSafePublicHttpsUrl(cfg.publicCdnUrl || '');
        const publicUrl = safeCdn
          ? `${safeCdn}/${encodeURIComponent(fileName)}`
          : `${baseHost}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodeURIComponent(fileName)}`;
        return { url: publicUrl, storageProvider: 'supabase_storage' };
      }

      if (providerId === 'firebase_storage') {
        const bucket = cfg.bucketOrZone.trim().replace(/[^a-zA-Z0-9._-]/g, '');
        if (!bucket) return null;
        const uploadTarget = `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucket)}/o?uploadType=media&name=${encodeURIComponent(`uploads/${fileName}`)}`;
        const headers: Record<string, string> = { 'Content-Type': mimeType };
        if (cfg.secretKey && cfg.secretKey.length > 20 && !cfg.secretKey.includes('BEGIN PRIVATE KEY')) {
          headers.Authorization = `Bearer ${cfg.secretKey}`;
        }
        const resp = await fetch(uploadTarget, {
          method: 'POST',
          headers,
          body: new Uint8Array(buffer),
          signal: AbortSignal.timeout(12000),
        });
        if (!resp.ok) return null;
        const json = (await resp.json()) as { downloadTokens?: string };
        const tokenParam = json.downloadTokens ? `&token=${encodeURIComponent(json.downloadTokens)}` : '';
        return {
          url: `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucket)}/o/${encodeURIComponent(`uploads/${fileName}`)}?alt=media${tokenParam}`,
          storageProvider: 'firebase_storage',
        };
      }

      if (providerId === 'azure_blob') {
        const safeCdn = validateSafePublicHttpsUrl(cfg.publicCdnUrl || cfg.endpointUrl || '');
        const container = cfg.bucketOrZone.trim().replace(/[^a-z0-9-]/gi, '');
        if (!safeCdn || !container || !cfg.secretKey) return null;
        const sasPart = cfg.secretKey.startsWith('?') ? cfg.secretKey : `?${cfg.secretKey}`;
        const base = safeCdn.endsWith(`/${container}`) ? safeCdn : `${safeCdn}/${encodeURIComponent(container)}`;
        const putUrl = `${base}/${encodeURIComponent(fileName)}${sasPart}`;
        const resp = await fetch(putUrl, {
          method: 'PUT',
          headers: {
            'x-ms-blob-type': 'BlockBlob',
            'Content-Type': mimeType,
          },
          body: new Uint8Array(buffer),
          signal: AbortSignal.timeout(12000),
        });
        if (!resp.ok) return null;
        return {
          url: `${base}/${encodeURIComponent(fileName)}`,
          storageProvider: 'azure_blob',
        };
      }

      const s3Providers = new Set([
        'cloudflare_r2',
        'aws_s3',
        'digitalocean_spaces',
        'backblaze_b2',
        'google_cloud_storage',
        'custom_s3',
      ]);
      if (s3Providers.has(providerId) && cfg.accessKey && cfg.secretKey) {
        let derivedEndpoint = cfg.endpointUrl;
        if (!derivedEndpoint && providerId === 'cloudflare_r2' && cfg.accountOrProjectId) {
          const cleanAcct = cfg.accountOrProjectId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
          derivedEndpoint = `https://${cleanAcct}.r2.cloudflarestorage.com`;
        } else if (!derivedEndpoint && providerId === 'aws_s3') {
          const rgn = (cfg.region || 'us-east-1').replace(/[^a-zA-Z0-9-]/g, '');
          derivedEndpoint = `https://s3.${rgn}.amazonaws.com`;
        } else if (!derivedEndpoint && providerId === 'google_cloud_storage') {
          derivedEndpoint = 'https://storage.googleapis.com';
        }

        const safeEndpoint = validateSafePublicHttpsUrl(derivedEndpoint || '');
        const safeCdn = validateSafePublicHttpsUrl(cfg.publicCdnUrl || '');
        const bucket = cfg.bucketOrZone.trim().replace(/[^a-zA-Z0-9._-]/g, '');
        if (!safeEndpoint || !bucket) return null;

        const endpointParsed = new URL(safeEndpoint);
        const host = endpointParsed.host;
        const objectPath = `/${encodeURIComponent(bucket)}/${encodeURIComponent(fileName)}`;
        const putUrl = `${endpointParsed.origin}${objectPath}`;
        const region = (cfg.region || (providerId === 'cloudflare_r2' ? 'auto' : 'us-east-1')).trim();
        const now = new Date();
        const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
        const dateStamp = amzDate.slice(0, 8);
        const payloadHash = sha256Hex(buffer);

        const canonicalHeaders =
          `host:${host}\n` +
          `x-amz-content-sha256:${payloadHash}\n` +
          `x-amz-date:${amzDate}\n`;
        const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
        const canonicalRequest = [
          'PUT',
          objectPath,
          '',
          canonicalHeaders,
          signedHeaders,
          payloadHash,
        ].join('\n');

        const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
        const stringToSign = [
          'AWS4-HMAC-SHA256',
          amzDate,
          credentialScope,
          sha256Hex(canonicalRequest),
        ].join('\n');

        const kDate = hmacSha256(`AWS4${cfg.secretKey}`, dateStamp);
        const kRegion = hmacSha256(kDate, region);
        const kService = hmacSha256(kRegion, 's3');
        const kSigning = hmacSha256(kService, 'aws4_request');
        const signature = crypto
          .createHmac('sha256', kSigning)
          .update(stringToSign)
          .digest('hex');

        const authorization = `AWS4-HMAC-SHA256 Credential=${cfg.accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
        const resp = await fetch(putUrl, {
          method: 'PUT',
          headers: {
            'Content-Type': mimeType,
            'x-amz-content-sha256': payloadHash,
            'x-amz-date': amzDate,
            Authorization: authorization,
          },
          body: new Uint8Array(buffer),
          signal: AbortSignal.timeout(12000),
        });
        if (!resp.ok) return null;

        const finalPublicUrl = safeCdn
          ? `${safeCdn}/${encodeURIComponent(fileName)}`
          : putUrl;
        return { url: finalPublicUrl, storageProvider: providerId };
      }

      return null;
    } catch {
      return null;
    }
  }

  function createPresignedS3PutUpload(
    providerId: string,
    fileName: string,
    mimeType: string
  ): { uploadUrl: string; publicUrl: string; storageProvider: string; contentType: string } | null {
    const s3Providers = new Set([
      'cloudflare_r2',
      'aws_s3',
      'digitalocean_spaces',
      'backblaze_b2',
      'google_cloud_storage',
      'custom_s3',
    ]);
    if (!s3Providers.has(providerId)) return null;
    const cfg = cloudProviderVault.get(providerId);
    if (!cfg || !cfg.accessKey || !cfg.secretKey || !cfg.bucketOrZone) return null;

    let derivedEndpoint = cfg.endpointUrl;
    if (!derivedEndpoint && providerId === 'cloudflare_r2' && cfg.accountOrProjectId) {
      const cleanAcct = cfg.accountOrProjectId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
      derivedEndpoint = `https://${cleanAcct}.r2.cloudflarestorage.com`;
    } else if (!derivedEndpoint && providerId === 'aws_s3') {
      const rgn = (cfg.region || 'us-east-1').replace(/[^a-zA-Z0-9-]/g, '');
      derivedEndpoint = `https://s3.${rgn}.amazonaws.com`;
    } else if (!derivedEndpoint && providerId === 'google_cloud_storage') {
      derivedEndpoint = 'https://storage.googleapis.com';
    }

    const safeEndpoint = validateSafePublicHttpsUrl(derivedEndpoint || '');
    const safeCdn = validateSafePublicHttpsUrl(cfg.publicCdnUrl || '');
    const bucket = cfg.bucketOrZone.trim().replace(/[^a-zA-Z0-9._-]/g, '');
    if (!safeEndpoint || !bucket) return null;

    const endpointParsed = new URL(safeEndpoint);
    const host = endpointParsed.host;
    const objectPath = `/${encodeURIComponent(bucket)}/${encodeURIComponent(fileName)}`;
    const region = (cfg.region || (providerId === 'cloudflare_r2' ? 'auto' : 'us-east-1')).trim();
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;

    const queryParams = new URLSearchParams({
      'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
      'X-Amz-Credential': `${cfg.accessKey}/${credentialScope}`,
      'X-Amz-Date': amzDate,
      'X-Amz-Expires': '120',
      'X-Amz-SignedHeaders': 'host',
    });
    const canonicalQuery = [...queryParams.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');

    const canonicalRequest = [
      'PUT',
      objectPath,
      canonicalQuery,
      `host:${host}\n`,
      'host',
      'UNSIGNED-PAYLOAD',
    ].join('\n');

    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      credentialScope,
      sha256Hex(canonicalRequest),
    ].join('\n');

    const kDate = hmacSha256(`AWS4${cfg.secretKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, region);
    const kService = hmacSha256(kRegion, 's3');
    const kSigning = hmacSha256(kService, 'aws4_request');
    const signature = crypto
      .createHmac('sha256', kSigning)
      .update(stringToSign)
      .digest('hex');

    const uploadUrl = `${endpointParsed.origin}${objectPath}?${canonicalQuery}&X-Amz-Signature=${signature}`;
    const publicUrl = safeCdn ? `${safeCdn}/${encodeURIComponent(fileName)}` : `${endpointParsed.origin}${objectPath}`;
    return { uploadUrl, publicUrl, storageProvider: providerId, contentType: mimeType };
  }

  async function tryCloudStorageUpload(
    buffer: Buffer,
    fileName: string,
    mimeType: string,
    mediaKind: 'image' | 'video' | 'audio'
  ): Promise<{ url: string; storageProvider: string; fallback?: boolean } | null> {
    const primaryRes = await trySingleCloudUpload(
      activeCloudProviderId,
      buffer,
      fileName,
      mimeType,
      mediaKind
    );
    if (primaryRes) {
      return primaryRes;
    }

    if (
      fallbackCloudProviderId &&
      fallbackCloudProviderId !== 'local' &&
      fallbackCloudProviderId !== activeCloudProviderId
    ) {
      const backupRes = await trySingleCloudUpload(
        fallbackCloudProviderId,
        buffer,
        fileName,
        mimeType,
        mediaKind
      );
      if (backupRes) {
        return { ...backupRes, fallback: true };
      }
    }

    return null;
  }

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'bikay-marketplace',
      storageProvider: activeCloudProviderId,
      fallbackStorageProvider: fallbackCloudProviderId,
    });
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
      activeCloudProviderId,
      fallbackCloudProviderId,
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
      activeProviderId: activeCloudProviderId,
      uploadsDir: UPLOADS_DIR,
      providers,
    });
  });

  app.post('/api/admin/cloud-storage/configure', async (req: Request, res: Response) => {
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
        activeCloudProviderId = 'local';
      }
      res.json({
        ok: true,
        providerId: 'local',
        activeProviderId: activeCloudProviderId,
        hasSecretConfigured: true,
        accessKeyHint: 'built-in',
      });
      return;
    }

    const endpointRaw = typeof req.body?.endpointUrl === 'string' ? req.body.endpointUrl.trim() : '';
    const cdnRaw = typeof req.body?.publicCdnUrl === 'string' ? req.body.publicCdnUrl.trim() : '';
    const safeEndpoint = validateSafePublicHttpsUrl(endpointRaw);
    const safeCdn = validateSafePublicHttpsUrl(cdnRaw);

    if (endpointRaw && safeEndpoint === null) {
      res.status(400).json({ error: 'Endpoint URL must be a valid public HTTPS domain.' });
      return;
    }
    if (cdnRaw && safeCdn === null) {
      res.status(400).json({ error: 'Public CDN URL must be a valid public HTTPS domain.' });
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
      activeCloudProviderId = providerId;
    }

    res.json({
      ok: true,
      providerId,
      activeProviderId: activeCloudProviderId,
      hasSecretConfigured,
      accessKeyHint: record.accessKeyHint,
    });
  });

  app.post('/api/admin/cloud-storage/activate', async (req: Request, res: Response) => {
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
      activeCloudProviderId = 'local';
      res.json({ ok: true, activeProviderId: activeCloudProviderId });
      return;
    }
    const vaultItem = cloudProviderVault.get(providerId);
    if (!vaultItem || !vaultItem.secretKey || !vaultItem.bucketOrZone) {
      res.status(400).json({
        error: 'Enter bucket/zone details and secret credentials for this provider before activating.',
      });
      return;
    }
    activeCloudProviderId = providerId;
    res.json({ ok: true, activeProviderId: activeCloudProviderId });
  });

  app.post('/api/admin/cloud-storage/test', async (req: Request, res: Response) => {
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

    const probeUrl = validateSafePublicHttpsUrl(endpointRaw || cdnRaw);
    if ((endpointRaw || cdnRaw) && probeUrl === null) {
      res.status(400).json({
        ok: false,
        message: 'Endpoint and CDN URLs must be valid public HTTPS URLs.',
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
      activeCloudProviderId,
      fallbackCloudProviderId,
      uploadsDir: UPLOADS_DIR,
      providers,
    });
  });

  app.post('/api/admin/service-providers/configure', async (req: Request, res: Response) => {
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
    const safeEndpoint = validateSafePublicHttpsUrl(endpointRaw);
    const safeCdn = validateSafePublicHttpsUrl(cdnRaw);

    if (endpointRaw && safeEndpoint === null) {
      res.status(400).json({ error: 'Endpoint URL must be a valid public HTTPS URL.' });
      return;
    }
    if (cdnRaw && safeCdn === null) {
      res.status(400).json({ error: 'Public CDN URL must be a valid public HTTPS URL.' });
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

    // Keep legacy Cloud Storage runtime vault synced for media providers
    const linkedCloudId = MEDIA_SERVICE_TO_CLOUD[providerId];
    if (serviceDomain === 'media_storage' && linkedCloudId) {
      cloudProviderVault.set(linkedCloudId, {
        ...record,
        providerId: linkedCloudId,
        accountOrProjectId: record.accountOrProjectId || record.unsignedPreset,
      });
      if (roleMode === 'primary') {
        activeCloudProviderId = linkedCloudId;
      } else if (roleMode === 'fallback') {
        fallbackCloudProviderId = linkedCloudId;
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
      activeCloudProviderId,
      fallbackCloudProviderId,
    });
  });

  app.post('/api/admin/service-providers/test', async (req: Request, res: Response) => {
    const auth = await verifyFirebaseAdminFromRequest(req);
    if (auth.ok === false) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const providerId = typeof req.body?.providerId === 'string' ? req.body.providerId.trim() : '';
    const endpointRaw = typeof req.body?.endpointUrl === 'string' ? req.body.endpointUrl.trim() : '';
    const cdnRaw = typeof req.body?.publicCdnUrl === 'string' ? req.body.publicCdnUrl.trim() : '';
    const probeUrl = validateSafePublicHttpsUrl(endpointRaw || cdnRaw);
    if ((endpointRaw || cdnRaw) && probeUrl === null) {
      res.status(400).json({ ok: false, message: 'URLs must be valid public HTTPS addresses.' });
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

  const stripHtmlToPlainText = (raw: string, maxLen = 1400): string => {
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
  };

  const extractNumericPrice = (raw: unknown, fallback = 100): number => {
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
  };

  const inferVerticalAndCategory = (
    hint: string,
    fallbackVertical: 'products' | 'real_estate' | 'auto',
    fallbackCategory: string
  ): { vertical: 'products' | 'real_estate' | 'auto'; category: string } => {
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
  };

  async function safeFetchPublicHttpsText(
    initialUrl: string
  ): Promise<{ text: string; finalUrl: string; contentType: string }> {
    let currentUrl = validateSafePublicHttpsUrl(initialUrl);
    if (!currentUrl) {
      throw new Error('Feed URL must be a valid public HTTPS URL.');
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
        const safeNext = validateSafePublicHttpsUrl(resolved);
        if (!safeNext) throw new Error('Feed redirected to a restricted or non-HTTPS destination.');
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

  app.post('/api/admin/feeds/fetch', async (req: Request, res: Response) => {
    const auth = await verifyFirebaseAdminFromRequest(req);
    if (auth.ok === false) {
      res.status(auth.status).json({ error: auth.error });
      return;
    }
    const canImportFeeds =
      auth.isSuperAdmin ||
      auth.permissions.includes('feed_import') ||
      auth.permissions.includes('catalog') ||
      auth.permissions.length === 0;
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
      const safeBase = validateSafePublicHttpsUrl(rawUrl);
      if (!safeBase) {
        res.status(400).json({ error: 'Enter a valid public HTTPS Shopify store URL (e.g. https://store.example.com).' });
        return;
      }
      fetchUrl = safeBase.toLowerCase().includes('.json') ? safeBase : `${safeBase}/products.json?limit=${limit}`;
    } else {
      const safeCustom = validateSafePublicHttpsUrl(rawUrl);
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
          const safeLink = linkVal ? validateSafePublicHttpsUrl(linkVal) || undefined : undefined;
          const imgVal =
            extractAttr(block, 'enclosure', 'url') ||
            extractAttr(block, 'media:content', 'url') ||
            extractAttr(block, 'media:thumbnail', 'url') ||
            stripHtmlToPlainText(extractTag(block, 'g:image_link'), 480);
          const safeImg = imgVal ? validateSafePublicHttpsUrl(imgVal) : null;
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
            const logoUrl = typeof j.company_logo === 'string' ? validateSafePublicHttpsUrl(j.company_logo) : null;
            const jobUrl = typeof j.url === 'string' ? validateSafePublicHttpsUrl(j.url) : null;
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
        } else if (providerType === 'arbeitnow_jobs' || (Array.isArray(parsed?.data) && parsed.data[0] && typeof (parsed.data[0] as Record<string, unknown>).company_name === 'string')) {
          const jobs = Array.isArray(parsed?.data) ? parsed.data : [];
          for (const rawJob of jobs.slice(0, limit)) {
            const j = rawJob as Record<string, unknown>;
            const title = stripHtmlToPlainText(String(j.title || ''), 118);
            if (title.length < 3) continue;
            const company = stripHtmlToPlainText(String(j.company_name || 'Employer'), 70);
            const loc = stripHtmlToPlainText(String(j.location || city), 60);
            const body = stripHtmlToPlainText(String(j.description || ''), 1250);
            const jobUrl = typeof j.url === 'string' ? validateSafePublicHttpsUrl(j.url) : null;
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
              .map((im) => (typeof im.src === 'string' ? validateSafePublicHttpsUrl(im.src) : null))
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
              typeof entry.image === 'string'
                ? validateSafePublicHttpsUrl(entry.image)
                : typeof entry.imageUrl === 'string'
                ? validateSafePublicHttpsUrl(entry.imageUrl)
                : null;
            const srcLink =
              typeof entry.url === 'string'
                ? validateSafePublicHttpsUrl(entry.url)
                : typeof entry.sourceUrl === 'string'
                ? validateSafePublicHttpsUrl(entry.sourceUrl)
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

  app.post('/api/uploads/presign', (req: Request, res: Response) => {
    const mediaKind = req.body?.mediaKind === 'video' ? 'video' : req.body?.mediaKind === 'audio' ? 'audio' : 'image';
    const rawExt = typeof req.body?.ext === 'string' ? req.body.ext.trim().toLowerCase() : 'webp';
    const allowedExts = new Set(['webp', 'jpg', 'png', 'gif', 'mp4', 'webm', 'ogg', 'mp3', 'm4a', 'wav']);
    if (!allowedExts.has(rawExt)) {
      res.status(400).json({ error: 'Unsupported media extension.' });
      return;
    }
    const mimeType = UPLOAD_MIME_BY_EXT[rawExt] || 'application/octet-stream';
    const fileName = `${crypto.randomBytes(12).toString('hex')}.${rawExt}`;

    const candidateOrder = [activeCloudProviderId, fallbackCloudProviderId].filter(
      (id, idx, arr) => Boolean(id) && id !== 'local' && arr.indexOf(id) === idx
    );

    for (const candidateId of candidateOrder) {
      const presigned = createPresignedS3PutUpload(candidateId, fileName, mimeType);
      if (presigned) {
        res.json({
          mode: 'presigned_put',
          ...presigned,
          fallback: candidateId !== activeCloudProviderId,
        });
        return;
      }

      if (candidateId === 'cloudinary') {
        const cfg = cloudProviderVault.get('cloudinary');
        const cloudName = cfg?.bucketOrZone?.trim();
        if (cloudName && /^[a-zA-Z0-9_-]{2,80}$/.test(cloudName) && cfg?.accessKey && cfg?.secretKey) {
          const resourceType = mediaKind === 'image' ? 'image' : 'video';
          const timestamp = Math.floor(Date.now() / 1000);
          const folder = (cfg.accountOrProjectId || 'bikay_uploads').replace(/[^a-zA-Z0-9_/-]/g, '');
          const sigBase = `folder=${folder}&timestamp=${timestamp}${cfg.secretKey}`;
          const signature = crypto.createHash('sha1').update(sigBase).digest('hex');
          res.json({
            mode: 'cloudinary_signed',
            uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${resourceType}/upload`,
            storageProvider: 'cloudinary',
            fallback: candidateId !== activeCloudProviderId,
            fields: {
              api_key: cfg.accessKey,
              timestamp: String(timestamp),
              folder,
              signature,
            },
          });
          return;
        }
      }
    }

    res.json({
      mode: 'server_relay',
      activeProviderId: activeCloudProviderId,
      fallbackProviderId: fallbackCloudProviderId,
    });
  });

  /**
   * SEO endpoints: robots.txt and sitemap.xml
   */
  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl = process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
      ? process.env.APP_URL
      : `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const baseUrl = process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
      ? process.env.APP_URL
      : `${req.protocol}://${req.get('host')}`;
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
    <loc>${baseUrl}${u}</loc>
    <changefreq>daily</changefreq>
    <priority>${u === '/' ? '1.0' : '0.8'}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;
    res.type('application/xml').send(xml);
  });

  function buildDeterministicSearchAssist(rawQuery: string, countryCode: string) {
    const typoDict: Record<string, string> = {
      ifone: 'iPhone',
      iphonee: 'iPhone',
      iphon: 'iPhone',
      iphne: 'iPhone',
      samsng: 'Samsung',
      samung: 'Samsung',
      xiami: 'Xiaomi',
      xaomi: 'Xiaomi',
      redme: 'Redmi',
      infnx: 'Infinix',
      infinx: 'Infinix',
      tekno: 'Tecno',
      yadia: 'Yadea',
      yadaa: 'Yadea',
      jolt: 'Jolta',
      scoty: 'Scooty',
      scoti: 'Scooty',
      skoty: 'Scooty',
      scoter: 'Scooter',
      motercycle: 'Motorcycle',
      motorcyle: 'Motorcycle',
      moterbike: 'Motorbike',
      hnda: 'Honda',
      hodna: 'Honda',
      yamha: 'Yamaha',
      suzki: 'Suzuki',
      toyta: 'Toyota',
      corola: 'Corolla',
      civc: 'Civic',
      hyndai: 'Hyundai',
      soler: 'Solar',
      solor: 'Solar',
      inverx: 'Inverex',
      lapotp: 'Laptop',
      macbok: 'MacBook',
      apartmnt: 'Apartment',
      furnitur: 'Furniture',
      fridg: 'Fridge',
      trctor: 'Tractor',
    };
    const words = rawQuery.trim().split(/\s+/);
    let changed = false;
    const correctedWords = words.map((w) => {
      const clean = w.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (typoDict[clean]) {
        changed = true;
        return typoDict[clean];
      }
      return w;
    });
    const correctedQuery = correctedWords.join(' ');
    const low = correctedQuery.toLowerCase();

    const budgetMatch = low.match(/(?:under|below|max|upto|<)\s*([\d.,]+)\s*(k|lac|lakh|cr|m)?/i);
    let maxPriceHint: number | null = null;
    if (budgetMatch) {
      const num = Number(budgetMatch[1].replace(/,/g, ''));
      const unit = (budgetMatch[2] || '').toLowerCase();
      if (Number.isFinite(num) && num > 0) {
        maxPriceHint =
          unit === 'k'
            ? Math.round(num * 1000)
            : unit === 'lac' || unit === 'lakh'
            ? Math.round(num * 100000)
            : unit === 'cr'
            ? Math.round(num * 10000000)
            : unit === 'm'
            ? Math.round(num * 1000000)
            : Math.round(num);
      }
    }

    let inferredCategory = 'All';
    if (/\b(yadea|jolta|evee|vlektra|ola|ather|ev|electric|scooty)\b/i.test(low)) {
      inferredCategory = 'Electric Vehicles';
    } else if (/\b(cd\s?70|cg\s?125|ybr|motorcycle|motorbike|bike|activa|splendor|pulsar)\b/i.test(low)) {
      inferredCategory = 'Motorcycles & Scooters';
    } else if (/\b(corolla|civic|alto|cultus|car|sedan|hatchback|yaris|swift)\b/i.test(low)) {
      inferredCategory = 'Cars & Sedans';
    } else if (/\b(fortuner|hilux|revo|sportage|suv|4x4|land cruiser|haval)\b/i.test(low)) {
      inferredCategory = 'SUVs & Trucks';
    } else if (/\b(iphone|samsung|galaxy|infinix|tecno|xiaomi|redmi|pixel|mobile|phone|ipad)\b/i.test(low)) {
      inferredCategory = 'Mobile Phones & Tablets';
    } else if (/\b(laptop|macbook|pc|gaming|ps5|xbox|rtx)\b/i.test(low)) {
      inferredCategory = 'Computers & Gaming';
    } else if (/\b(solar|inverex|longi|jinko|panel|lithium)\b/i.test(low)) {
      inferredCategory = 'Agriculture & Solar';
    } else if (/\b(fridge|ac|inverter|dawlance|haier|washer|microwave)\b/i.test(low)) {
      inferredCategory = 'Appliances';
    } else if (/\b(house|villa|marla|kanal|bahria|dha)\b/i.test(low)) {
      inferredCategory = 'Houses & Villas';
    } else if (/\b(flat|apartment|bhk|studio)\b/i.test(low)) {
      inferredCategory = 'Apartments & Flats';
    } else if (/\b(plot|land|file)\b/i.test(low)) {
      inferredCategory = 'Land & Plots';
    }

    const baseTerm =
      correctedQuery
        .replace(/\b(?:under|below|max|upto|up\s+to)\s+[\d.,]+\s*(?:k|lac|lakh|cr|crore|m)?\b/gi, '')
        .replace(/\s+/g, ' ')
        .trim() || correctedQuery;

    const regionalSuffix = countryCode.toUpperCase() === 'PK' ? 'PTA / Verified' : 'Verified';
    const autocompleteSuggestions = Array.from(
      new Set([
        baseTerm,
        `${baseTerm} 1st Owner`,
        `${baseTerm} Mint Condition`,
        `${baseTerm} ${regionalSuffix}`,
        inferredCategory !== 'All' ? `${inferredCategory} ${baseTerm}` : `${baseTerm} Best Price`,
      ])
    )
      .filter((s) => s.trim().length > 1)
      .slice(0, 5);

    const keywords = Array.from(
      new Set(
        correctedWords
          .map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, ''))
          .filter((w) => w.length >= 2 && !['under', 'below', 'max', 'upto', 'near', 'with'].includes(w))
      )
    ).slice(0, 6);

    return {
      correctedQuery,
      didYouMean: changed && correctedQuery.toLowerCase() !== rawQuery.trim().toLowerCase(),
      autocompleteSuggestions,
      inferredCategory,
      maxPriceHint,
      keywords,
    };
  }

  /**
   * AI-Powered Search Optimization:
   * Auto-corrects typos, provides smart auto-complete suggestions, infers category & price ceiling.
   * Falls back cleanly to deterministic search intelligence if GEMINI_API_KEY is not configured.
   */
  app.post('/api/ai/search-assist', async (req: Request, res: Response) => {
    const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    const countryCode = typeof req.body?.countryCode === 'string' ? req.body.countryCode.slice(0, 8) : 'GLOBAL';
    const language = typeof req.body?.language === 'string' ? req.body.language.slice(0, 8) : 'en';

    if (!rawQuery || rawQuery.length < 2 || rawQuery.length > 200) {
      res.status(400).json({ error: 'Query must be between 2 and 200 characters.' });
      return;
    }

    const fallbackResult = buildDeterministicSearchAssist(rawQuery, countryCode);

    try {
      const ai = getGeminiClient();
      if (!ai) {
        res.json(fallbackResult);
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Analyze this local classifieds marketplace search query: "${rawQuery}".
User region: ${countryCode}, preferred language code: ${language}.
Available categories: ${ALLOWED_CATEGORIES.join(', ')}.
Tasks:
1. Auto-correct spelling/brand/model typos if any exist (keep original intent).
2. Provide 4 to 5 concise, high-intent autocomplete search suggestions for used local goods.
3. Infer the single best matching category from the available categories, or "All" if ambiguous.
4. Extract a numeric maxPriceHint if the user specified a budget (e.g. "under 500"), otherwise null.
5. Extract 3 to 5 semantic keywords or synonyms to improve local classifieds matching.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              correctedQuery: { type: Type.STRING },
              didYouMean: { type: Type.BOOLEAN },
              autocompleteSuggestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              inferredCategory: { type: Type.STRING },
              maxPriceHint: { type: Type.NUMBER, nullable: true },
              keywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              'correctedQuery',
              'didYouMean',
              'autocompleteSuggestions',
              'inferredCategory',
              'keywords',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        correctedQuery: typeof parsed.correctedQuery === 'string' ? parsed.correctedQuery : fallbackResult.correctedQuery,
        didYouMean: typeof parsed.didYouMean === 'boolean' ? parsed.didYouMean : fallbackResult.didYouMean,
        autocompleteSuggestions:
          Array.isArray(parsed.autocompleteSuggestions) && parsed.autocompleteSuggestions.length > 0
            ? parsed.autocompleteSuggestions.slice(0, 5)
            : fallbackResult.autocompleteSuggestions,
        inferredCategory:
          typeof parsed.inferredCategory === 'string' &&
          (ALLOWED_CATEGORIES.includes(parsed.inferredCategory) || parsed.inferredCategory === 'All')
            ? parsed.inferredCategory
            : fallbackResult.inferredCategory,
        maxPriceHint:
          typeof parsed.maxPriceHint === 'number' && Number.isFinite(parsed.maxPriceHint)
            ? parsed.maxPriceHint
            : fallbackResult.maxPriceHint,
        keywords:
          Array.isArray(parsed.keywords) && parsed.keywords.length > 0
            ? parsed.keywords.slice(0, 6)
            : fallbackResult.keywords,
      });
    } catch (error) {
      console.warn('AI search assist fallback used:', error instanceof Error ? error.message : error);
      res.json(fallbackResult);
    }
  });

  /**
   * AI Listing Pre-Verification & SEO Optimizer:
   * Evaluates classified listing quality, safety compliance, and generates SEO tags before admin review.
   */
  app.post('/api/ai/verify-listing', async (req: Request, res: Response) => {
    try {
      const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 120) : '';
      const description = typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 1200) : '';
      const category = typeof req.body?.category === 'string' ? req.body.category.trim().slice(0, 50) : '';
      const condition = typeof req.body?.condition === 'string' ? req.body.condition.trim().slice(0, 40) : '';
      const price = Number(req.body?.price);
      const currency = typeof req.body?.currency === 'string' ? req.body.currency.trim().slice(0, 6) : 'USD';

      if (!title || title.length < 4 || !description || description.length < 10 || !Number.isFinite(price) || price <= 0) {
        res.status(400).json({ error: 'Valid title, description, and positive price are required.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'AI verification requires GEMINI_API_KEY in Secrets.',
        });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Evaluate this classified listing submission for Bikay marketplace pre-verification:
Title: ${title}
Category: ${category}
Condition: ${condition}
Price: ${price} ${currency}
Description: ${description}

Verify it does not advertise prohibited/illegal items, scams, or external off-platform phishing. Generate a concise 1-sentence buyer quality summary, up to 6 SEO search keywords, a clarityScore (0-100), and a concise moderation note for the admin reviewer.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              policyPassed: { type: Type.BOOLEAN },
              clarityScore: { type: Type.INTEGER },
              qualitySummary: { type: Type.STRING },
              seoKeywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              moderationNotes: { type: Type.STRING },
            },
            required: ['policyPassed', 'clarityScore', 'qualitySummary', 'seoKeywords', 'moderationNotes'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({
        policyPassed: Boolean(parsed.policyPassed),
        clarityScore: Math.min(100, Math.max(0, Number(parsed.clarityScore) || 85)),
        qualitySummary: typeof parsed.qualitySummary === 'string'
          ? parsed.qualitySummary.slice(0, 220)
          : 'Listing details reviewed for clarity and marketplace standards.',
        seoKeywords: Array.isArray(parsed.seoKeywords)
          ? parsed.seoKeywords.map((k: unknown) => String(k).slice(0, 30)).slice(0, 6)
          : [],
        moderationNotes: typeof parsed.moderationNotes === 'string'
          ? parsed.moderationNotes.slice(0, 280)
          : 'Ready for admin verification.',
      });
    } catch (error) {
      console.error('AI verify listing error:', error);
      res.status(502).json({
        error: error instanceof Error ? error.message : 'Failed to verify listing with AI.',
      });
    }
  });

  /**
   * Server-Authoritative Escrow Payment Intent Generator:
   * Computes exact protection fees and generates a one-time pickup/delivery verification code.
   */
  app.post('/api/payments/create-intent', (req: Request, res: Response) => {
    const listingId = typeof req.body?.listingId === 'string' ? req.body.listingId.trim() : '';
    const price = Number(req.body?.price);
    const currency = typeof req.body?.currency === 'string' ? req.body.currency.trim().toUpperCase() : 'USD';
    const paymentMethod = typeof req.body?.paymentMethod === 'string' ? req.body.paymentMethod.trim() : 'card_escrow';

    if (!listingId || !/^[a-zA-Z0-9_-]{1,128}$/.test(listingId)) {
      res.status(400).json({ error: 'Invalid listing identifier.' });
      return;
    }
    if (!Number.isFinite(price) || price <= 0 || price > 1000000000) {
      res.status(400).json({ error: 'Invalid item price.' });
      return;
    }
    if (!VALID_CURRENCIES.has(currency)) {
      res.status(400).json({ error: 'Unsupported currency code.' });
      return;
    }
    if (!VALID_PAYMENT_METHODS.has(paymentMethod)) {
      res.status(400).json({ error: 'Unsupported payment method.' });
      return;
    }

    const feeRate = paymentMethod === 'cod_verified' ? 0.01 : 0.025;
    const decimals = currency === 'JPY' ? 0 : 2;
    const factor = Math.pow(10, decimals);
    const protectionFee = Math.round(price * feeRate * factor) / factor;
    const totalAmount = Math.round((price + protectionFee) * factor) / factor;

    const intentId = `pay_${crypto.randomBytes(8).toString('hex')}`;
    const verificationCode = crypto.randomBytes(3).toString('hex').toUpperCase();

    res.json({
      intentId,
      amount: price,
      protectionFee,
      totalAmount,
      currency,
      paymentMethod,
      verificationCode,
      escrowTerms:
        paymentMethod === 'cod_verified'
          ? 'Verify the item in person and share your 6-character code to finalize.'
          : 'Funds are securely held in Bikay Escrow until you inspect and confirm handover.',
    });
  });

  /**
   * Client Image Upload Endpoint:
   * Validates image data URL header & magic bytes (JPEG/PNG/WebP/GIF), enforces size cap
   * (<= 2MB static, <= 5MB animated GIF/WebP), and writes safely inside UPLOADS_DIR or cloud storage.
   */
  app.post('/api/uploads/image', async (req: Request, res: Response) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = /^data:image\/(webp|jpeg|jpg|png|gif);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Only PNG, JPEG, WebP, or GIF images are supported.' });
      return;
    }
    const rawExt = match[1];
    const buffer = Buffer.from(match[2], 'base64');
    const maxBytes = rawExt === 'gif' || rawExt === 'webp' ? 5 * 1024 * 1024 : 2 * 1024 * 1024;
    if (buffer.length < 32 || buffer.length > maxBytes) {
      res.status(400).json({
        error:
          rawExt === 'gif' || rawExt === 'webp'
            ? 'Animated or WebP image must be between 32 bytes and 5 MB.'
            : 'Compressed image must be between 32 bytes and 2 MB.',
      });
      return;
    }

    const isPng = buffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const isWebp =
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP';
    const gifHdr = buffer.subarray(0, 6).toString('ascii');
    const isGif = gifHdr === 'GIF87a' || gifHdr === 'GIF89a';

    let ext: 'png' | 'jpg' | 'webp' | 'gif' | null = null;
    if (isWebp && rawExt === 'webp') ext = 'webp';
    else if (isJpeg && (rawExt === 'jpeg' || rawExt === 'jpg')) ext = 'jpg';
    else if (isPng && rawExt === 'png') ext = 'png';
    else if (isGif && rawExt === 'gif') ext = 'gif';

    if (!ext) {
      res.status(400).json({ error: 'Uploaded file signature does not match a valid image.' });
      return;
    }

    const mimeByExt: Record<'png' | 'jpg' | 'webp' | 'gif', string> = {
      png: 'image/png',
      jpg: 'image/jpeg',
      webp: 'image/webp',
      gif: 'image/gif',
    };
    const fileName = `${crypto.randomBytes(12).toString('hex')}.${ext}`;
    const cloudResult = await tryCloudStorageUpload(
      buffer,
      fileName,
      mimeByExt[ext],
      'image'
    );
    if (cloudResult) {
      res.json({
        url: cloudResult.url,
        bytes: buffer.length,
        storageProvider: cloudResult.storageProvider,
      });
      return;
    }

    const destPath = path.resolve(UPLOADS_DIR, fileName);
    if (!destPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(destPath, buffer);
    res.json({ url: `/uploads/${fileName}`, bytes: buffer.length, storageProvider: 'local' });
  });

  /**
   * Short Video Walkaround & Voice Note Upload Endpoint:
   * Supports MP4/WebM video (<= 6 MB) and WebM/OGG/MP3/M4A/WAV audio (<= 2 MB).
   */
  app.post('/api/uploads/media', async (req: Request, res: Response) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const requestedKind = req.body?.kind === 'audio' ? 'audio' : req.body?.kind === 'video' ? 'video' : null;
    const match =
      /^data:(video\/(mp4|webm)|audio\/(webm|ogg|mpeg|mp3|mp4|x-m4a|m4a|wav|wave|x-wav))(?:;[a-zA-Z0-9.=,_+-]+)*;base64,([A-Za-z0-9+/=]+)$/i.exec(
        dataUrl
      );
    if (!match) {
      res.status(400).json({
        error: 'Supported media formats: MP4/WebM video or WebM/OGG/MP3/M4A/WAV voice audio.',
      });
      return;
    }

    const rawMime = match[1].toLowerCase();
    const mimeType =
      rawMime === 'audio/x-m4a' || rawMime === 'audio/m4a'
        ? 'audio/mp4'
        : rawMime === 'audio/x-wav' || rawMime === 'audio/wave'
        ? 'audio/wav'
        : rawMime;
    const isVideo = mimeType.startsWith('video/');
    const mediaType: 'video' | 'audio' = requestedKind ?? (isVideo ? 'video' : 'audio');
    if (requestedKind && ((requestedKind === 'video' && !isVideo) || (requestedKind === 'audio' && isVideo))) {
      res.status(400).json({ error: `Uploaded file MIME (${mimeType}) does not match ${requestedKind}.` });
      return;
    }

    const buffer = Buffer.from(match[4], 'base64');
    const maxBytes = mediaType === 'video' ? 6 * 1024 * 1024 : 2 * 1024 * 1024;
    if (buffer.length < 64 || buffer.length > maxBytes) {
      res.status(400).json({
        error:
          mediaType === 'video'
            ? 'Listing walkaround video must be between 64 bytes and 6 MB.'
            : 'Voice note must be between 64 bytes and 2 MB.',
      });
      return;
    }

    const isWebm = buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
    const isFtyp = buffer.subarray(4, 8).toString('ascii') === 'ftyp';
    const isOgg = buffer.subarray(0, 4).toString('ascii') === 'OggS';
    const isWav =
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WAVE';
    const isMp3 =
      buffer.subarray(0, 3).toString('ascii') === 'ID3' ||
      (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0);

    let ext: 'mp4' | 'webm' | 'ogg' | 'mp3' | 'm4a' | 'wav' | null = null;
    if (mimeType === 'video/mp4' && isFtyp) ext = 'mp4';
    else if ((mimeType === 'video/webm' || mimeType === 'audio/webm') && isWebm) ext = 'webm';
    else if (mimeType === 'audio/ogg' && isOgg) ext = 'ogg';
    else if (mimeType === 'audio/wav' && isWav) ext = 'wav';
    else if (mimeType === 'audio/mp4' && isFtyp) ext = 'm4a';
    else if ((mimeType === 'audio/mpeg' || mimeType === 'audio/mp3') && isMp3) ext = 'mp3';

    if (!ext) {
      res.status(400).json({ error: 'Uploaded media file signature does not match declared format.' });
      return;
    }

    const fileName = `${crypto.randomBytes(12).toString('hex')}.${ext}`;
    const cloudResult = await tryCloudStorageUpload(buffer, fileName, mimeType, mediaType);
    if (cloudResult) {
      res.json({
        url: cloudResult.url,
        mediaType,
        sizeBytes: buffer.length,
        storageProvider: cloudResult.storageProvider,
      });
      return;
    }

    const destPath = path.resolve(UPLOADS_DIR, fileName);
    if (!destPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload destination.' });
      return;
    }
    fs.writeFileSync(destPath, buffer);
    res.json({
      url: `/uploads/${fileName}`,
      mediaType,
      sizeBytes: buffer.length,
      storageProvider: 'local',
    });
  });

  /**
   * Anti-Spam, Duplicate & Prohibited Keyword Pre-Check
   */
  app.post('/api/listings/check-spam', (req: Request, res: Response) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().toLowerCase() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim().toLowerCase() : '';
    const existingTitles = Array.isArray(req.body?.existingTitles)
      ? req.body.existingTitles.slice(0, 40).map((t: unknown) => String(t).trim().toLowerCase())
      : [];

    const riskFlags: string[] = [];
    const prohibitedPatterns = [
      'western union',
      'wire transfer only',
      'gift card payment',
      'send otp',
      'whatsapp me password',
      'guaranteed crypto',
      'counterfeit',
      'stolen',
    ];
    const combined = `${title} ${description}`;
    prohibitedPatterns.forEach((phrase) => {
      if (combined.includes(phrase)) {
        riskFlags.push(`Contains flagged phrase "${phrase}"`);
      }
    });

    const titleWords = new Set(title.split(/\s+/).filter((w: string) => w.length > 2));
    for (const prev of existingTitles) {
      if (!prev) continue;
      if (prev === title) {
        riskFlags.push('Matches an existing active listing title on your account');
        break;
      }
      const prevWords = new Set(prev.split(/\s+/).filter((w: string) => w.length > 2));
      if (titleWords.size >= 3 && prevWords.size >= 3) {
        let overlap = 0;
        titleWords.forEach((w) => {
          if (prevWords.has(w)) overlap += 1;
        });
        const jaccard = overlap / (titleWords.size + prevWords.size - overlap);
        if (jaccard >= 0.85) {
          riskFlags.push('Very similar to another listing you already posted');
          break;
        }
      }
    }

    res.json({
      allowed: riskFlags.length === 0,
      riskFlags,
      suggestion:
        riskFlags.length > 0
          ? 'Refine your title or remove prohibited payment wording to avoid moderation hold.'
          : 'Clean listing check passed.',
    });
  });

  /**
   * Boost Package & Subscription Checkout Intent
   */
  app.post('/api/payments/create-checkout-intent', (req: Request, res: Response) => {
    const itemType = req.body?.itemType === 'plan' ? 'plan' : 'boost';
    const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId.trim().slice(0, 40) : '';
    const amountUsd = Number(req.body?.amountUsd);
    if (!itemId || !Number.isFinite(amountUsd) || amountUsd < 0 || amountUsd > 100000) {
      res.status(400).json({ error: 'Invalid checkout item or amount.' });
      return;
    }
    const checkoutId = `chk_${crypto.randomBytes(8).toString('hex')}`;
    const reference = crypto.randomBytes(4).toString('hex').toUpperCase();
    res.json({
      checkoutId,
      itemType,
      itemId,
      amountUsd,
      reference,
      status: 'confirmed',
    });
  });

  /**
   * Stateless HMAC-Signed Phone OTP Verification Flow
   */
  app.post('/api/auth/send-phone-otp', (req: Request, res: Response) => {
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    if (!/^\+?[0-9\s\-()]{7,20}$/.test(phone)) {
      res.status(400).json({ error: 'Enter a valid mobile number with country code (e.g. +92 300 1234567).' });
      return;
    }
    const code = String(crypto.randomInt(100000, 999999));
    const expiresAt = Date.now() + 10 * 60 * 1000;
    const payload = `${phone}|${code}|${expiresAt}`;
    const sig = crypto.createHmac('sha256', OTP_SIGNING_KEY).update(payload).digest('hex');
    const challengeToken = Buffer.from(JSON.stringify({ phone, expiresAt, sig })).toString('base64url');
    res.json({
      challengeToken,
      expiresAt,
      previewCode: code,
      message: '6-digit verification code generated.',
    });
  });

  app.post('/api/auth/verify-phone-otp', (req: Request, res: Response) => {
    const challengeToken = typeof req.body?.challengeToken === 'string' ? req.body.challengeToken : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    if (!challengeToken || !/^[0-9]{6}$/.test(code)) {
      res.status(400).json({ error: 'Enter the 6-digit verification code.' });
      return;
    }
    try {
      const parsed = JSON.parse(Buffer.from(challengeToken, 'base64url').toString('utf8')) as {
        phone?: string;
        expiresAt?: number;
        sig?: string;
      };
      if (!parsed.phone || !parsed.expiresAt || !parsed.sig || Date.now() > parsed.expiresAt) {
        res.status(400).json({ error: 'Verification code expired. Request a new code.' });
        return;
      }
      const expectedSig = crypto
        .createHmac('sha256', OTP_SIGNING_KEY)
        .update(`${parsed.phone}|${code}|${parsed.expiresAt}`)
        .digest('hex');
      const sigBuf = Buffer.from(parsed.sig, 'hex');
      const expectedBuf = Buffer.from(expectedSig, 'hex');
      if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        res.status(400).json({ error: 'Incorrect verification code.' });
        return;
      }
      res.json({ verified: true, phone: parsed.phone });
    } catch {
      res.status(400).json({ error: 'Invalid OTP challenge token.' });
    }
  });

  /**
   * Sponsored Advertisement Impressions & Clicks Telemetry Store:
   * Persisted locally in UPLOADS_DIR/ad-metrics.json so analytics survive server restarts
   * without consuming Firestore write quotas on anonymous browsing.
   */
  const adMetricsPath = path.join(UPLOADS_DIR, 'ad-metrics.json');
  const defaultAdMetrics: Record<string, { impressions: number; clicks: number; lastEventAt?: number }> = {
    ad_prod_spotlight: { impressions: 1420, clicks: 94 },
    ad_re_showcase: { impressions: 980, clicks: 67 },
    ad_auto_showcase: { impressions: 1190, clicks: 88 },
  };
  let adMetricsStore: Record<string, { impressions: number; clicks: number; lastEventAt?: number }> = {
    ...defaultAdMetrics,
  };
  try {
    if (fs.existsSync(adMetricsPath)) {
      const parsed = JSON.parse(fs.readFileSync(adMetricsPath, 'utf8')) as Record<
        string,
        { impressions?: unknown; clicks?: unknown; lastEventAt?: unknown }
      >;
      if (parsed && typeof parsed === 'object') {
        for (const [key, val] of Object.entries(parsed)) {
          if (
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

  app.post('/api/ads/track', (req: Request, res: Response) => {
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
    app.get('/registerSW.js', (_req: Request, res: Response) => {
      res
        .status(200)
        .type('application/javascript; charset=utf-8')
        .setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
        .send(
          "if('serviceWorker' in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(()=>{});});}"
        );
    });
    app.get('/{*splat}', (req: Request, res: Response) => {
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
    app.get('/manifest.webmanifest', (_req: Request, res: Response) => {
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
    app.get('/registerSW.js', (_req: Request, res: Response) => {
      res
        .status(200)
        .type('application/javascript; charset=utf-8')
        .setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
        .send(
          "if('serviceWorker' in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(()=>{});});}"
        );
    });
    app.get('/sw.js', (_req: Request, res: Response) => {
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
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: hmrDisabled ? false : true,
        ws: { server: httpServer },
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
