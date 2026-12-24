import crypto from 'crypto';
import {
  cloudProviderVault,
  getActiveCloudProviderId,
  getFallbackCloudProviderId,
} from '../state/vault.ts';
import { validateSafePublicHttpsUrlWithDns } from './ssrf.ts';

function hmacSha256(key: string | Buffer, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

export async function trySingleCloudUpload(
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
      const baseHost = await validateSafePublicHttpsUrlWithDns(
        cfg.endpointUrl || 'https://storage.bunnycdn.com'
      );
      const cdnBase = await validateSafePublicHttpsUrlWithDns(cfg.publicCdnUrl || '');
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
      const baseHost = await validateSafePublicHttpsUrlWithDns(cfg.endpointUrl || '');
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
      const safeCdn = await validateSafePublicHttpsUrlWithDns(cfg.publicCdnUrl || '');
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
      const safeCdn = await validateSafePublicHttpsUrlWithDns(cfg.publicCdnUrl || cfg.endpointUrl || '');
      const container = cfg.bucketOrZone.trim().replace(/[^a-z0-9-]/gi, '');
      if (!safeCdn || !container || !cfg.secretKey) return null;
      const sasPart = cfg.secretKey.startsWith('?') ? cfg.secretKey : `?${cfg.secretKey}`;
      const base = safeCdn.endsWith(`/${container}`)
        ? safeCdn
        : `${safeCdn}/${encodeURIComponent(container)}`;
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

      const safeEndpoint = await validateSafePublicHttpsUrlWithDns(derivedEndpoint || '');
      const safeCdn = await validateSafePublicHttpsUrlWithDns(cfg.publicCdnUrl || '');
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

export async function createPresignedS3PutUpload(
  providerId: string,
  fileName: string,
  mimeType: string
): Promise<{ uploadUrl: string; publicUrl: string; storageProvider: string; contentType: string } | null> {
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

  const safeEndpoint = await validateSafePublicHttpsUrlWithDns(derivedEndpoint || '');
  const safeCdn = await validateSafePublicHttpsUrlWithDns(cfg.publicCdnUrl || '');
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
  const publicUrl = safeCdn
    ? `${safeCdn}/${encodeURIComponent(fileName)}`
    : `${endpointParsed.origin}${objectPath}`;
  return { uploadUrl, publicUrl, storageProvider: providerId, contentType: mimeType };
}

export async function tryCloudStorageUpload(
  buffer: Buffer,
  fileName: string,
  mimeType: string,
  mediaKind: 'image' | 'video' | 'audio'
): Promise<{ url: string; storageProvider: string; fallback?: boolean } | null> {
  const activeId = getActiveCloudProviderId();
  const fallbackId = getFallbackCloudProviderId();

  const primaryRes = await trySingleCloudUpload(activeId, buffer, fileName, mimeType, mediaKind);
  if (primaryRes) {
    return primaryRes;
  }

  if (fallbackId && fallbackId !== 'local' && fallbackId !== activeId) {
    const backupRes = await trySingleCloudUpload(fallbackId, buffer, fileName, mimeType, mediaKind);
    if (backupRes) {
      return { ...backupRes, fallback: true };
    }
  }

  return null;
}
