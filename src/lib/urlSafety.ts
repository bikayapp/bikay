/**
 * URL protocol sanitization helpers to prevent `javascript:`, `vbscript:`,
 * `data:text/html`, and malformed protocol links in rendered `href` / `src` attributes.
 */

export function toSafeExternalUrl(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // Allow safe relative routes if ever passed
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function isValidSafeHttpUrl(rawUrl?: string | null): boolean {
  return toSafeExternalUrl(rawUrl) !== null;
}

/**
 * Validates URLs rendered into `<img src>`, `<video src>`, or `<a href>` media links,
 * permitting HTTPS/HTTP remote URLs and safe local `/uploads/` paths (plus strict raster `data:image/*` when explicitly enabled).
 */
export function toSafeMediaUrl(
  rawUrl?: string | null,
  options: { allowImageDataUrl?: boolean } = {}
): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/assets/')) {
    return trimmed;
  }

  if (
    options.allowImageDataUrl &&
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)
  ) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
