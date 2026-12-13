/**
 * Client-side image compression and upload utility.
 * Resizes images on an offscreen canvas to max 1280px and encodes as WebP/JPEG
 * before uploading to `/api/uploads/image` so listing and ad photos stay fast and lightweight.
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

    // Base64 overhead is ~4/3; keep well below server's 2 MB binary cap
    const maxDataUrlLen = 2_450_000;
    let dataUrl = encodeAtQuality(0.82);
    if (dataUrl.length > maxDataUrlLen) {
      dataUrl = encodeAtQuality(0.65);
    }
    if (dataUrl.length > maxDataUrlLen) {
      dataUrl = encodeAtQuality(0.48);
    }

    const res = await fetch('/api/uploads/image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl, fileName: file.name }),
    });
    const data = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !data.url) {
      throw new Error(data.error || 'Image upload failed.');
    }
    return data.url;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

/**
 * Uploads a short listing walkaround video (MP4/WebM <= 6 MB) or chat voice note (audio <= 2 MB)
 * to `/api/uploads/media` and returns the served `/uploads/...` URL.
 */
export async function uploadMediaFile(
  file: Blob,
  kind: 'video' | 'audio'
): Promise<{ url: string; mediaType: 'video' | 'audio'; sizeBytes: number }> {
  const maxBytes = kind === 'video' ? 6 * 1024 * 1024 : 2 * 1024 * 1024;
  if (file.size < 64 || file.size > maxBytes) {
    throw new Error(
      kind === 'video'
        ? 'Video walkaround must be 6 MB or smaller (recommended 10-20s MP4/WebM).'
        : 'Voice note must be 2 MB or smaller.'
    );
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read media file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read media file.'));
    reader.readAsDataURL(file);
  });

  const res = await fetch('/api/uploads/media', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dataUrl, kind }),
  });
  const data = (await res.json()) as {
    url?: string;
    mediaType?: 'video' | 'audio';
    sizeBytes?: number;
    error?: string;
  };
  if (!res.ok || !data.url) {
    throw new Error(data.error || `${kind === 'video' ? 'Video' : 'Voice note'} upload failed.`);
  }
  return {
    url: data.url,
    mediaType: data.mediaType || kind,
    sizeBytes: data.sizeBytes ?? file.size,
  };
}

