import type { Express, NextFunction, Request, Response } from 'express';

/**
 * Applies defense-in-depth HTTP headers while keeping AI Studio preview iframe compatibility intact
 * (intentionally omits X-Frame-Options) and Google Sign-In popups working smoothly.
 */
export function applySecurityMiddleware(app: Express): void {
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'camera=(self), microphone=(self), geolocation=(self), payment=()'
    );
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (process.env.NODE_ENV === 'production' && req.secure) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });
}

/**
 * Enforces same-origin protection on /api/* endpoints when a browser Origin header is present,
 * blocking arbitrary cross-origin websites from invoking marketplace APIs.
 */
export function apiOriginGuard(req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Vary', 'Origin');
  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  if (!originHeader) {
    next();
    return;
  }

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(originHeader);
  } catch {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  const requestHost = (typeof req.get('host') === 'string' ? req.get('host')! : '').toLowerCase();
  const configuredAppUrl =
    process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL' ? process.env.APP_URL.trim() : '';

  const allowedHosts = new Set<string>();
  if (requestHost) allowedHosts.add(requestHost);
  if (configuredAppUrl) {
    try {
      allowedHosts.add(new URL(configuredAppUrl).host.toLowerCase());
    } catch {
      // ignore invalid APP_URL
    }
  }

  if (allowedHosts.has(parsedOrigin.host.toLowerCase())) {
    next();
    return;
  }

  res.status(403).json({ error: 'Cross-origin API request denied.' });
}

interface RateBucket {
  count: number;
  resetAt: number;
}

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  keyPrefix: string;
  keyExtractor?: (req: Request) => string;
}

/**
 * Bounded fixed-window in-memory rate limiter for API routes.
 */
export function createRateLimiter(options: RateLimitOptions) {
  const buckets = new Map<string, RateBucket>();
  const MAX_BUCKETS = 25000;

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    if (buckets.size >= MAX_BUCKETS) {
      for (const [k, b] of buckets.entries()) {
        if (b.resetAt <= now) buckets.delete(k);
        if (buckets.size < MAX_BUCKETS * 0.8) break;
      }
      if (buckets.size >= MAX_BUCKETS) {
        buckets.clear();
      }
    }

    const identity = options.keyExtractor
      ? options.keyExtractor(req)
      : req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${options.keyPrefix}:${identity}`;
    const current = buckets.get(key);

    if (!current || current.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    if (current.count >= options.max) {
      const retryAfterSec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'Too many requests. Please wait briefly before trying again.',
        retryAfterSec,
      });
      return;
    }

    current.count += 1;
    next();
  };
}
