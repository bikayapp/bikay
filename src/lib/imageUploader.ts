import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { apiFetch } from './apiClient';
import { auth, storage } from './firebase';
import { DEFAULT_PUBLIC_SERVICE_ROUTING } from '../data/serviceProviders';
import type { PublicServiceRoutingConfig } from '../types/marketplace';

let activeServiceRouting: PublicServiceRoutingConfig = DEFAULT_PUBLIC_SERVICE_ROUTING;

// In-memory health caches so dead cloud providers or non-presign backends never stall repeat uploads
const PROVIDER_COOLDOWN_MS = 10 * 60 * 1000;
const PRESIGN_RELAY_CACHE_MS = 5 * 60 * 1000;
const providerCooldownUntil = new Map<string, number>();
let presignRelayCachedUntil = 0;

function isProviderCoolingDown(providerId: string): boolean {
  const until = providerCooldownUntil.get(providerId) || 0;
  return until > Date.now();
}

function markProviderFailed(providerId: string): void {
  if (!providerId || providerId === 'media_local' || providerId === 'local') return;
  providerCooldownUntil.set(providerId, Date.now() + PROVIDER_COOLDOWN_MS);
}

/**
 * Keeps the browser uploader synchronized with Admin's Primary + Fallback provider routing.
 */
export function setActiveServiceRoutingConfig(cfg: PublicServiceRoutingConfig): void {
  const changed =
    cfg.mediaPrimaryId !== activeServiceRouting.mediaPrimaryId ||
    cfg.mediaFallbackId !== activeServiceRouting.mediaFallbackId ||
    cfg.cloudinaryCloudName !== activeServiceRouting.cloudinaryCloudName ||
    cfg.cloudinaryUploadPreset !== activeServiceRouting.cloudinaryUploadPreset;
  activeServiceRouting = cfg;
  if (changed) {
    providerCooldownUntil.clear();
    presignRelayCachedUntil = 0;
  }
}

export function getActiveServiceRoutingConfig(): PublicServiceRoutingConfig {
  return activeServiceRouting;
}

function normalizeProviderKey(providerId: string): string {
  if (providerId === 'cloudinary') return 'media_cloudinary';
  if (providerId === 'firebase_storage') return 'media_firebase_storage';
  if (providerId === 'local') return 'media_local';
  return providerId;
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

export function isSupportedImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  return /\.(png|jpe?g|webp|gif|avif|bmp)$/i.test(file.name);
}

export function isSupportedVideoFile(file: File): boolean {
  if (file.type && file.type.startsWith('video/')) return true;
  return /\.(mp4|webm|mov|m4v|3gp|3gpp|mkv|avi)$/i.test(file.name);
}

function resolveVideoMimeAndExt(file: Blob): { mimeType: string; ext: string } {
  const rawName = file instanceof File ? file.name.toLowerCase() : '';
  const rawType = (file.type || '').toLowerCase().split(';')[0];

  if (rawType === 'video/quicktime' || rawName.endsWith('.mov')) {
    return { mimeType: 'video/quicktime', ext: 'mov' };
  }
  if (rawType === 'video/3gpp' || rawType === 'video/3gpp2' || rawName.endsWith('.3gp')) {
    return { mimeType: 'video/3gpp', ext: '3gp' };
  }
  if (rawType === 'video/webm' || rawName.endsWith('.webm')) {
    return { mimeType: 'video/webm', ext: 'webm' };
  }
  if (rawType === 'video/x-m4v' || rawType === 'video/mp4' || rawName.endsWith('.mp4') || rawName.endsWith('.m4v')) {
    return { mimeType: 'video/mp4', ext: 'mp4' };
  }
  if (rawType.includes('matroska') || rawName.endsWith('.mkv')) {
    return { mimeType: 'video/x-matroska', ext: 'mkv' };
  }
  return { mimeType: rawType || 'video/mp4', ext: 'mp4' };
}

function resolveAudioMimeAndExt(file: Blob): { mimeType: string; ext: string } {
  const rawType = (file.type || '').toLowerCase().split(';')[0];
  if (rawType.includes('webm')) return { mimeType: 'audio/webm', ext: 'webm' };
  if (rawType.includes('ogg')) return { mimeType: 'audio/ogg', ext: 'ogg' };
  if (rawType.includes('wav')) return { mimeType: 'audio/wav', ext: 'wav' };
  if (rawType.includes('mpeg') || rawType.includes('mp3')) return { mimeType: 'audio/mpeg', ext: 'mp3' };
  if (rawType.includes('mp4') || rawType.includes('m4a')) return { mimeType: 'audio/mp4', ext: 'm4a' };
  return { mimeType: rawType || 'audio/webm', ext: 'webm' };
}

async function tryPresignedDirectUpload(
  blob: Blob,
  ext: string,
  mimeType: string,
  mediaKind: 'image' | 'video' | 'audio'
): Promise<string | null> {
  if (presignRelayCachedUntil > Date.now()) {
    return null;
  }

  try {
    const presignRes = await apiFetch('/api/uploads/presign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mediaKind, ext, sizeBytes: blob.size }),
      signal: AbortSignal.timeout(3500),
    });
    if (!presignRes.ok) {
      presignRelayCachedUntil = Date.now() + PRESIGN_RELAY_CACHE_MS;
      return null;
    }
    const contentType = presignRes.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      presignRelayCachedUntil = Date.now() + PRESIGN_RELAY_CACHE_MS;
      return null;
    }

    const json = (await presignRes.json()) as {
      mode?: 'presigned_put' | 'cloudinary_signed' | 'server_relay';
      uploadUrl?: string;
      publicUrl?: string;
      contentType?: string;
      fields?: Record<string, string>;
    };

    if (json.mode === 'server_relay') {
      presignRelayCachedUntil = Date.now() + PRESIGN_RELAY_CACHE_MS;
      return null;
    }

    const uploadTimeoutMs = mediaKind === 'video' ? 25000 : 12000;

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
  if (isProviderCoolingDown('media_cloudinary')) return null;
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
        signal: AbortSignal.timeout(mediaKind === 'video' ? 25000 : 12000),
      }
    );
    if (!res.ok) {
      markProviderFailed('media_cloudinary');
      return null;
    }
    const json = (await res.json()) as { secure_url?: string };
    return json.secure_url && json.secure_url.startsWith('https://') ? json.secure_url : null;
  } catch {
    markProviderFailed('media_cloudinary');
    return null;
  }
}

async function tryFirebaseStorageDirectUpload(
  blob: Blob,
  ext: string,
  mimeType: string,
  mediaKind: 'image' | 'video' | 'audio'
): Promise<string | null> {
  if (isProviderCoolingDown('media_firebase_storage')) return null;
  const uid = auth.currentUser?.uid;
  if (!uid) return null;

  const timeoutMs = mediaKind === 'video' ? 10000 : 3500;
  try {
    const folder = mediaKind === 'image' ? 'images' : mediaKind === 'video' ? 'videos' : 'audio';
    const fileRef = ref(storage, `bikay_media/${uid}/${folder}/${generateRandomMediaName(ext)}`);
    const uploadWork = async () => {
      await uploadBytes(fileRef, blob, { contentType: mimeType });
      return getDownloadURL(fileRef);
    };
    let timerId: number | undefined;
    const timeoutGuard = new Promise<null>((resolve) => {
      timerId = window.setTimeout(() => resolve(null), timeoutMs);
    });
    const url = await Promise.race([uploadWork(), timeoutGuard]);
    if (timerId !== undefined) window.clearTimeout(timerId);
    if (!url) {
      markProviderFailed('media_firebase_storage');
      return null;
    }
    return url;
  } catch {
    markProviderFailed('media_firebase_storage');
    return null;
  }
}

async function tryDirectConfiguredProvider(
  providerId: string,
  blob: Blob,
  ext: string,
  mimeType: string,
  mediaKind: 'image' | 'video' | 'audio',
  tried: Set<string>
): Promise<string | null> {
  const key = normalizeProviderKey(providerId);
  if (!key || key === 'media_local' || tried.has(key)) return null;
  tried.add(key);

  if (key === 'media_cloudinary') {
    return tryCloudinaryUnsignedDirectUpload(blob, ext, mediaKind);
  }
  if (key === 'media_firebase_storage') {
    return tryFirebaseStorageDirectUpload(blob, ext, mimeType, mediaKind);
  }
  return null;
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read selected file.'));
    };
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(blob);
  });
}

async function tryRawBinaryServerUpload(
  blob: Blob,
  ext: string,
  mimeType: string,
  mediaKind: 'image' | 'video' | 'audio'
): Promise<{ url: string; mediaType?: 'video' | 'audio'; sizeBytes: number } | null> {
  try {
    const res = await apiFetch(
      `/api/uploads/raw?kind=${encodeURIComponent(mediaKind)}&ext=${encodeURIComponent(ext)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': mimeType || 'application/octet-stream' },
        body: blob,
        signal: AbortSignal.timeout(mediaKind === 'video' ? 45000 : 15000),
      }
    );
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      const data = (await res.json()) as {
        url?: string;
        mediaType?: 'video' | 'audio';
        sizeBytes?: number;
        bytes?: number;
      };
      if (data.url) {
        return {
          url: data.url,
          mediaType: data.mediaType,
          sizeBytes: data.sizeBytes ?? data.bytes ?? blob.size,
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function isAnimatedWebp(file: File): Promise<boolean> {
  if (file.type !== 'image/webp' && !/\.webp$/i.test(file.name)) return false;
  try {
    const headerBuf = await file.slice(0, 64).arrayBuffer();
    const bytes = new Uint8Array(headerBuf);
    const ascii = Array.from(bytes, (b) => String.fromCharCode(b)).join('');
    if (ascii.includes('ANIM') || ascii.includes('ANMF')) return true;
    // VP8X byte 16 bit 1 (0x02) indicates animation chunk
    if (bytes.length >= 21 && ascii.slice(12, 16) === 'VP8X') {
      return (bytes[20] & 0x02) !== 0;
    }
    return false;
  } catch {
    return false;
  }
}

function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    } catch {
      resolve(null);
    }
  });
}

async function uploadBlobWithCascade(
  blob: Blob,
  ext: string,
  mimeType: string,
  fileName: string
): Promise<string> {
  const tried = new Set<string>();
  const primaryKey = normalizeProviderKey(activeServiceRouting.mediaPrimaryId);

  // 1. Direct browser upload to configured cloud Primary (if not media_local / cooling down)
  const primaryDirectUrl = await tryDirectConfiguredProvider(
    primaryKey,
    blob,
    ext,
    mimeType,
    'image',
    tried
  );
  if (primaryDirectUrl) {
    return primaryDirectUrl;
  }

  // 2. Server-Presigned Direct-to-Cloud Upload (skipped automatically when server_relay is cached)
  if (primaryKey !== 'media_local') {
    const presignedUrl = await tryPresignedDirectUpload(blob, ext, mimeType, 'image');
    if (presignedUrl) {
      return presignedUrl;
    }
  }

  // 3. Fast raw binary relay (zero base64 overhead)
  const rawCap = ext === 'gif' || ext === 'webp' ? 5 * 1024 * 1024 : 3 * 1024 * 1024;
  if (blob.size <= rawCap) {
    const rawSaved = await tryRawBinaryServerUpload(blob, ext, mimeType, 'image');
    if (rawSaved?.url) {
      return rawSaved.url;
    }
  }

  // 4. Backward-compatible JSON relay fallback
  const relayCap = ext === 'gif' || ext === 'webp' ? 5 * 1024 * 1024 : 2 * 1024 * 1024;
  if (blob.size <= relayCap) {
    try {
      const dataUrl = await blobToDataUrl(blob);
      const res = await apiFetch('/api/uploads/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl, fileName }),
        signal: AbortSignal.timeout(15000),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = (await res.json()) as { url?: string };
        if (data.url) return data.url;
      }
    } catch {
      // Fall through to backup direct provider
    }
  }

  // 5. Untried backup direct cloud provider cascade
  const fallbackCandidates = [
    activeServiceRouting.mediaFallbackId,
    'media_cloudinary',
    'media_firebase_storage',
  ];

  for (const candidate of fallbackCandidates) {
    const backupUrl = await tryDirectConfiguredProvider(
      candidate,
      blob,
      ext,
      mimeType,
      'image',
      tried
    );
    if (backupUrl) return backupUrl;
  }

  throw new Error(
    'Image upload unavailable right now. Please sign in and try again (photos under 3 MB, GIFs under 5 MB).'
  );
}

/**
 * Fast client-side image compression (async `canvas.toBlob` WebP/JPEG) and resilient
 * multi-provider upload utility. Preserves animated GIF and WebP motion when requested.
 */
export async function compressAndUploadImage(
  file: File,
  options?: { preserveAnimation?: boolean; maxDim?: number }
): Promise<string> {
  if (!isSupportedImageFile(file)) {
    throw new Error('Please choose a valid image or animated GIF/WebP file.');
  }

  const preserveAnimation = options?.preserveAnimation !== false;
  const isGif = file.type === 'image/gif' || /\.gif$/i.test(file.name);
  const animatedWebp = preserveAnimation ? await isAnimatedWebp(file) : false;

  if (preserveAnimation && (isGif || animatedWebp)) {
    if (file.size < 32 || file.size > 15 * 1024 * 1024) {
      throw new Error('Animated GIF/WebP must be 15 MB or smaller (5 MB or smaller without cloud CDN).');
    }
    const ext = isGif ? 'gif' : 'webp';
    const mimeType = isGif ? 'image/gif' : 'image/webp';
    return uploadBlobWithCascade(file, ext, mimeType, file.name);
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected image. Try JPG, PNG, or WebP.'));
      el.src = bitmapUrl;
    });

    const maxDim = options?.maxDim ?? 1440;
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

    // Prefer native async WebP blob; gracefully fall back to JPEG blob
    const encodeBlob = async (q: number): Promise<{ blob: Blob; mimeType: string; ext: 'webp' | 'jpg' }> => {
      const webpBlob = await canvasToBlobAsync(canvas, 'image/webp', q);
      if (webpBlob && webpBlob.type === 'image/webp' && webpBlob.size > 0) {
        return { blob: webpBlob, mimeType: 'image/webp', ext: 'webp' };
      }
      const jpgBlob = await canvasToBlobAsync(canvas, 'image/jpeg', q);
      if (jpgBlob && jpgBlob.size > 0) {
        return { blob: jpgBlob, mimeType: 'image/jpeg', ext: 'jpg' };
      }
      throw new Error('Could not compress selected image.');
    };

    const maxBytes = 1_850_000;
    let encoded = await encodeBlob(0.82);
    if (encoded.blob.size > maxBytes) {
      encoded = await encodeBlob(0.66);
    }
    if (encoded.blob.size > maxBytes) {
      encoded = await encodeBlob(0.48);
    }

    return uploadBlobWithCascade(encoded.blob, encoded.ext, encoded.mimeType, file.name);
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

/**
 * Inspects local video duration cleanly using metadata without loading full frames.
 */
export function getVideoDurationSeconds(file: Blob): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    const timer = window.setTimeout(() => {
      URL.revokeObjectURL(url);
      reject(new Error('Timed out reading video length. Try a shorter MP4, MOV, or WebM clip.'));
    }, 6000);

    video.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      URL.revokeObjectURL(url);
      resolve(duration);
    };
    video.onerror = () => {
      window.clearTimeout(timer);
      URL.revokeObjectURL(url);
      reject(new Error('Could not read video metadata. Use MP4, MOV, or WebM format.'));
    };
    video.src = url;
  });
}

/**
 * Uploads a short 10–15 second profile intro/showcase video (strictly capped at maxDurationSec = 15.5s).
 */
export async function uploadProfileShortVideo(
  file: File,
  maxDurationSec = 15.5
): Promise<{ url: string; durationSec: number; sizeBytes: number }> {
  if (!isSupportedVideoFile(file)) {
    throw new Error('Please choose a valid MP4, MOV, or WebM short video.');
  }
  const durationSec = await getVideoDurationSeconds(file);
  if (durationSec > maxDurationSec) {
    throw new Error(
      `Profile video is ${Math.round(durationSec)}s long. Please keep it between 1 and 15 seconds.`
    );
  }
  const uploaded = await uploadMediaFile(file, 'video');
  return {
    url: uploaded.url,
    durationSec: Math.round(durationSec * 10) / 10,
    sizeBytes: uploaded.sizeBytes,
  };
}

/**
 * Uploads a listing walkaround video (MP4/WebM/MOV/3GP) or chat voice note
 * using a fast raw binary relay (zero base64 overhead, up to 15 MB video) with
 * automatic cloud provider cascade and cooldown skipping.
 */
export async function uploadMediaFile(
  file: Blob,
  kind: 'video' | 'audio'
): Promise<{ url: string; mediaType: 'video' | 'audio'; sizeBytes: number }> {
  const directCloudCap = 25 * 1024 * 1024;
  const rawServerCap = kind === 'video' ? 15 * 1024 * 1024 : 2 * 1024 * 1024;
  const jsonRelayCap = kind === 'video' ? 6 * 1024 * 1024 : 2 * 1024 * 1024;

  if (file.size < 64 || file.size > (kind === 'video' ? directCloudCap : rawServerCap)) {
    throw new Error(
      kind === 'video'
        ? 'Video must be 15 MB or smaller (up to 25 MB with Cloud CDN).'
        : 'Voice note must be 2 MB or smaller.'
    );
  }

  const { mimeType, ext } =
    kind === 'video' ? resolveVideoMimeAndExt(file) : resolveAudioMimeAndExt(file);
  const tried = new Set<string>();
  const primaryKey = normalizeProviderKey(activeServiceRouting.mediaPrimaryId);

  // 1. Direct configured cloud provider (skipped when media_local or cooling down)
  const primaryDirect = await tryDirectConfiguredProvider(
    primaryKey,
    file,
    ext,
    mimeType,
    kind,
    tried
  );
  if (primaryDirect) {
    return { url: primaryDirect, mediaType: kind, sizeBytes: file.size };
  }

  // 2. Signed Presigned Direct PUT / Cloudinary Signed Upload
  if (primaryKey !== 'media_local') {
    const presignedUrl = await tryPresignedDirectUpload(file, ext, mimeType, kind);
    if (presignedUrl) {
      return { url: presignedUrl, mediaType: kind, sizeBytes: file.size };
    }
  }

  // 3. Fast raw binary relay (zero base64 overhead, up to 15 MB video / 2 MB audio)
  if (file.size <= rawServerCap) {
    const rawSaved = await tryRawBinaryServerUpload(file, ext, mimeType, kind);
    if (rawSaved?.url) {
      return {
        url: rawSaved.url,
        mediaType: rawSaved.mediaType || kind,
        sizeBytes: rawSaved.sizeBytes,
      };
    }
  }

  // 4. Backward-compatible JSON relay fallback (<= 6 MB video / <= 2 MB audio)
  if (file.size <= jsonRelayCap) {
    try {
      const dataUrl = await blobToDataUrl(file);
      const res = await apiFetch('/api/uploads/media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl, kind }),
        signal: AbortSignal.timeout(30000),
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

  // 5. Untried backup direct cloud provider cascade
  const fallbackCandidates = [
    activeServiceRouting.mediaFallbackId,
    'media_cloudinary',
    'media_firebase_storage',
  ];

  for (const candidate of fallbackCandidates) {
    const backupUrl = await tryDirectConfiguredProvider(
      candidate,
      file,
      ext,
      mimeType,
      kind,
      tried
    );
    if (backupUrl) {
      return { url: backupUrl, mediaType: kind, sizeBytes: file.size };
    }
  }

  throw new Error(
    file.size > rawServerCap
      ? 'Videos over 15 MB require Cloud Storage (R2, Cloudinary, or Firebase Storage) in Admin → Service Providers.'
      : `${kind === 'video' ? 'Video' : 'Voice note'} upload failed. Please sign in and try a shorter MP4, MOV, or WebM clip.`
  );
}
