import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, storage } from './firebase';
import { DEFAULT_PUBLIC_SERVICE_ROUTING } from '../data/serviceProviders';
import type { PublicServiceRoutingConfig } from '../types/marketplace';

let activeServiceRouting: PublicServiceRoutingConfig = DEFAULT_PUBLIC_SERVICE_ROUTING;

/**
 * Keeps the browser uploader synchronized with Admin's Primary + Fallback provider routing.
 */
export function setActiveServiceRoutingConfig(cfg: PublicServiceRoutingConfig): void {
  activeServiceRouting = cfg;
}

export function getActiveServiceRoutingConfig(): PublicServiceRoutingConfig {
  return activeServiceRouting;
}

function generateRandomMediaName(ext: string): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex}.${ext}`;
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; mimeType: string; ext: 'webp' | 'jpg' | 'png' } {
  const match = /^data:(image\/(webp|jpeg|jpg|png));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    throw new Error('Unsupported image encoding.');
  }
  const mimeType = match[1];
  const rawExt = match[2];
  const ext: 'webp' | 'jpg' | 'png' = rawExt === 'webp' ? 'webp' : rawExt === 'png' ? 'png' : 'jpg';
  const binary = atob(match[3]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { blob: new Blob([bytes], { type: mimeType }), mimeType, ext };
}

async function tryPresignedDirectUpload(
  blob: Blob,
  ext: string,
  mimeType: string,
  mediaKind: 'image' | 'video' | 'audio'
): Promise<string | null> {
  try {
    const presignRes = await fetch('/api/uploads/presign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mediaKind, ext, sizeBytes: blob.size }),
      signal: AbortSignal.timeout(5000),
    });
    if (!presignRes.ok) return null;
    const contentType = presignRes.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) return null;

    const json = (await presignRes.json()) as {
      mode?: 'presigned_put' | 'cloudinary_signed' | 'server_relay';
      uploadUrl?: string;
      publicUrl?: string;
      contentType?: string;
      fields?: Record<string, string>;
    };

    const uploadTimeoutMs = mediaKind === 'video' ? 25000 : 15000;

    if (json.mode === 'presigned_put' && json.uploadUrl && json.publicUrl) {
      const putRes = await fetch(json.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': json.contentType || mimeType },
        body: blob,
        signal: AbortSignal.timeout(uploadTimeoutMs),
      });
      if (putRes.ok) {
        return json.publicUrl;
      }
    }

    if (json.mode === 'cloudinary_signed' && json.uploadUrl && json.fields) {
      const form = new FormData();
      form.append('file', blob, generateRandomMediaName(ext));
      Object.entries(json.fields).forEach(([k, v]) => form.append(k, v));
      const cloudRes = await fetch(json.uploadUrl, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(uploadTimeoutMs),
      });
      if (cloudRes.ok) {
        const cloudJson = (await cloudRes.json()) as { secure_url?: string };
        if (cloudJson.secure_url && cloudJson.secure_url.startsWith('https://')) {
          return cloudJson.secure_url;
        }
      }
    }

    return null;
  } catch {
    return null;
  }
}

async function tryCloudinaryUnsignedDirectUpload(
  blob: Blob,
  ext: string,
  mediaKind: 'image' | 'video' | 'audio'
): Promise<string | null> {
  const cloudName = activeServiceRouting.cloudinaryCloudName?.trim();
  const uploadPreset = activeServiceRouting.cloudinaryUploadPreset?.trim();
  if (!cloudName || !uploadPreset) return null;

  try {
    const resourceType = mediaKind === 'image' ? 'image' : 'video';
    const form = new FormData();
    form.append('file', blob, generateRandomMediaName(ext));
    form.append('upload_preset', uploadPreset);

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${resourceType}/upload`,
      {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(mediaKind === 'video' ? 25000 : 15000),
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { secure_url?: string };
    return json.secure_url && json.secure_url.startsWith('https://') ? json.secure_url : null;
  } catch {
    return null;
  }
}

async function tryFirebaseStorageDirectUpload(
  blob: Blob,
  ext: string,
  mimeType: string,
  mediaKind: 'image' | 'video' | 'audio'
): Promise<string | null> {
  const uid = auth.currentUser?.uid;
  if (!uid) return null;

  const timeoutMs = mediaKind === 'video' ? 20000 : 8000;
  try {
    const folder = mediaKind === 'image' ? 'images' : mediaKind === 'video' ? 'videos' : 'audio';
    const fileRef = ref(storage, `bikay_media/${uid}/${folder}/${generateRandomMediaName(ext)}`);
    const uploadWork = async () => {
      await uploadBytes(fileRef, blob, { contentType: mimeType });
      return getDownloadURL(fileRef);
    };
    const timeoutGuard = new Promise<null>((resolve) => {
      setTimeout(() => resolve(null), timeoutMs);
    });
    const url = await Promise.race([uploadWork(), timeoutGuard]);
    return url || null;
  } catch {
    return null;
  }
}

async function tryDirectConfiguredProvider(
  providerId: string,
  blob: Blob,
  ext: string,
  mimeType: string,
  mediaKind: 'image' | 'video' | 'audio'
): Promise<string | null> {
  if (providerId === 'media_cloudinary' || providerId === 'cloudinary') {
    return tryCloudinaryUnsignedDirectUpload(blob, ext, mediaKind);
  }
  if (providerId === 'media_firebase_storage' || providerId === 'firebase_storage') {
    return tryFirebaseStorageDirectUpload(blob, ext, mimeType, mediaKind);
  }
  return null;
}

/**
 * Client-side image compression and resilient multi-provider upload utility.
 * Supports:
 * 1. Signed direct uploads (Cloudflare R2 / AWS S3 / GCS / Cloudinary) bypassing server body limits
 * 2. Zero-serverless browser uploads for Vercel (`bikay.vercel.app`) via Firebase Storage or Cloudinary Unsigned
 * 3. Server relay fallback (`/api/uploads/image`) with automatic backup provider cascade
 */
export async function compressAndUploadImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (PNG, JPG, or WebP).');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected image.'));
      el.src = bitmapUrl;
    });

    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image canvas unavailable in this browser.');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const encodeAtQuality = (q: number): string => {
      const webp = canvas.toDataURL('image/webp', q);
      if (webp.startsWith('data:image/webp')) return webp;
      return canvas.toDataURL('image/jpeg', q);
    };

    const maxDataUrlLen = 2_450_000;
    let dataUrl = encodeAtQuality(0.82);
    if (dataUrl.length > maxDataUrlLen) {
      dataUrl = encodeAtQuality(0.65);
    }
    if (dataUrl.length > maxDataUrlLen) {
      dataUrl = encodeAtQuality(0.48);
    }

    const { blob, mimeType, ext } = dataUrlToBlob(dataUrl);

    // 1. Try direct browser upload to Primary (e.g. Firebase Storage / Cloudinary Unsigned)
    const primaryDirectUrl = await tryDirectConfiguredProvider(
      activeServiceRouting.mediaPrimaryId,
      blob,
      ext,
      mimeType,
      'image'
    );
    if (primaryDirectUrl) {
      return primaryDirectUrl;
    }

    // 2. Try Server-Presigned Direct-to-Cloud Upload (Cloudflare R2 / S3 / GCS / Signed Cloudinary)
    const presignedUrl = await tryPresignedDirectUpload(blob, ext, mimeType, 'image');
    if (presignedUrl) {
      return presignedUrl;
    }

    // 3. Try Server Upload Relay (/api/uploads/image -> Primary -> Fallback -> Local ./uploads)
    try {
      const res = await fetch('/api/uploads/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl, fileName: file.name }),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = (await res.json()) as { url?: string };
        if (data.url) return data.url;
      }
    } catch {
      // Fall through to backup direct provider
    }

    // 4. Backup Direct Provider Cascade (Vercel-safe fallback)
    const fallbackCandidates = [
      activeServiceRouting.mediaFallbackId,
      'media_cloudinary',
      'media_firebase_storage',
    ].filter((id, idx, arr) => Boolean(id) && arr.indexOf(id) === idx);

    for (const candidate of fallbackCandidates) {
      const backupUrl = await tryDirectConfiguredProvider(candidate, blob, ext, mimeType, 'image');
      if (backupUrl) return backupUrl;
    }

    throw new Error(
      'Image upload unavailable right now. Please sign in or configure Firebase Storage / Cloudinary / Cloudflare R2 in Admin → Service Providers.'
    );
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

/**
 * Uploads a short listing walkaround video (MP4/WebM) or chat voice note
 * using direct-to-cloud uploads first (bypassing Vercel's 4.5 MB payload cap)
 * with automatic backup fallback and server relay support.
 */
export async function uploadMediaFile(
  file: Blob,
  kind: 'video' | 'audio'
): Promise<{ url: string; mediaType: 'video' | 'audio'; sizeBytes: number }> {
  const directCloudCap = 25 * 1024 * 1024;
  const serverRelayCap = kind === 'video' ? 6 * 1024 * 1024 : 2 * 1024 * 1024;

  if (file.size < 64 || file.size > (kind === 'video' ? directCloudCap : serverRelayCap)) {
    throw new Error(
      kind === 'video'
        ? 'Video walkaround must be 25 MB or smaller (MP4/WebM).'
        : 'Voice note must be 2 MB or smaller.'
    );
  }

  const mimeType = file.type || (kind === 'video' ? 'video/mp4' : 'audio/webm');
  const ext = mimeType.includes('webm')
    ? 'webm'
    : mimeType.includes('mp4')
    ? kind === 'video'
      ? 'mp4'
      : 'm4a'
    : mimeType.includes('ogg')
    ? 'ogg'
    : mimeType.includes('wav')
    ? 'wav'
    : mimeType.includes('mpeg') || mimeType.includes('mp3')
    ? 'mp3'
    : kind === 'video'
    ? 'mp4'
    : 'webm';

  // 1. Direct configured browser provider (Firebase Storage / Cloudinary Unsigned)
  const primaryDirect = await tryDirectConfiguredProvider(
    activeServiceRouting.mediaPrimaryId,
    file,
    ext,
    mimeType,
    kind
  );
  if (primaryDirect) {
    return { url: primaryDirect, mediaType: kind, sizeBytes: file.size };
  }

  // 2. Signed Presigned Direct PUT / Cloudinary Signed Upload
  const presignedUrl = await tryPresignedDirectUpload(file, ext, mimeType, kind);
  if (presignedUrl) {
    return { url: presignedUrl, mediaType: kind, sizeBytes: file.size };
  }

  // 3. Server Upload Relay when within relay size limits
  if (file.size <= serverRelayCap) {
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') resolve(reader.result);
          else reject(new Error('Could not read media file.'));
        };
        reader.onerror = () => reject(new Error('Failed to read media file.'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/uploads/media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl, kind }),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = (await res.json()) as {
          url?: string;
          mediaType?: 'video' | 'audio';
          sizeBytes?: number;
        };
        if (data.url) {
          return {
            url: data.url,
            mediaType: data.mediaType || kind,
            sizeBytes: data.sizeBytes ?? file.size,
          };
        }
      }
    } catch {
      // Fall through to backup direct provider
    }
  }

  // 4. Backup Direct Provider Cascade
  const fallbackCandidates = [
    activeServiceRouting.mediaFallbackId,
    'media_cloudinary',
    'media_firebase_storage',
  ].filter((id, idx, arr) => Boolean(id) && arr.indexOf(id) === idx);

  for (const candidate of fallbackCandidates) {
    const backupUrl = await tryDirectConfiguredProvider(candidate, file, ext, mimeType, kind);
    if (backupUrl) {
      return { url: backupUrl, mediaType: kind, sizeBytes: file.size };
    }
  }

  throw new Error(
    file.size > serverRelayCap
      ? 'Videos over 6 MB require Firebase Storage, Cloudinary, or Cloudflare R2 configured in Admin → Service Providers.'
      : `${kind === 'video' ? 'Video' : 'Voice note'} upload failed. Please configure a Cloud Storage provider in Admin → Service Providers.`
  );
}
