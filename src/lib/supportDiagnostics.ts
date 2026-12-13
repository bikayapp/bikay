import type { SupportCategory } from '../types/marketplace';

const MAX_CAPTURED_ERRORS = 8;
const recentErrors: string[] = [];
let captureInstalled = false;

export const PENDING_CRASH_REPORT_KEY = 'bikay_pending_crash_report_v1';

export interface PendingCrashReport {
  subject: string;
  description: string;
  category: SupportCategory;
  diagnostics: string;
}

function sanitizeDiagnosticLine(input: string): string {
  return input
    .replace(/(token|key|secret|password|auth|bearer|code)=[^\s&]+/gi, '$1=[REDACTED]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140);
}

function pushCapturedError(raw: string): void {
  const msg = sanitizeDiagnosticLine(raw);
  if (!msg) return;
  if (recentErrors[0] === msg) return;
  recentErrors.unshift(msg);
  if (recentErrors.length > MAX_CAPTURED_ERRORS) {
    recentErrors.length = MAX_CAPTURED_ERRORS;
  }
}

/**
 * Records a PII-safe diagnostic breadcrumb when an upload, checkout,
 * form submit, or network operation fails so users can report it in 1 tap.
 */
export function recordSupportBreadcrumb(area: string, message: string): void {
  const cleanArea = area.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'app';
  pushCapturedError(`[${cleanArea}] ${message}`);
}

/**
 * Installs lightweight global listeners once to capture unexpected JS errors,
 * unhandled promise rejections, and failed same-origin /api/* responses
 * so users can attach them with 1 tap when reporting bugs.
 */
export function installSupportErrorCapture(): void {
  if (captureInstalled || typeof window === 'undefined') return;
  captureInstalled = true;

  try {
    window.addEventListener('error', (event) => {
      const msg = `${event.message || 'Runtime error'}${
        event.filename ? ` (${event.filename.split('/').pop()}:${event.lineno})` : ''
      }`;
      pushCapturedError(msg);
    });

    window.addEventListener('unhandledrejection', (event) => {
      const reason =
        event.reason instanceof Error
          ? event.reason.message
          : typeof event.reason === 'string'
          ? event.reason
          : 'Unhandled promise rejection';
      pushCapturedError(`Promise: ${reason}`);
    });
  } catch {
    // ignore listener errors in restricted frames
  }

  if (typeof window.fetch === 'function') {
    try {
      const desc = Object.getOwnPropertyDescriptor(window, 'fetch');
      const canWrap =
        !desc || desc.configurable || (Boolean(desc.writable) && !desc.get) || Boolean(desc.set);
      if (!canWrap) return;

      const originalFetch = window.fetch.bind(window);
      const wrappedFetch = async (
        input: RequestInfo | URL,
        init?: RequestInit
      ): Promise<Response> => {
        const rawUrl =
          typeof input === 'string'
            ? input
            : input instanceof URL
            ? input.toString()
            : typeof Request !== 'undefined' && input instanceof Request
            ? input.url
            : String(input ?? '');
        const isApiCall =
          rawUrl.startsWith('/api/') ||
          rawUrl.startsWith(`${window.location.origin}/api/`);
        const method = (
          init?.method ||
          (typeof Request !== 'undefined' && input instanceof Request ? input.method : 'GET')
        ).toUpperCase();

        try {
          const res = await originalFetch(input, init);
          if (isApiCall && res.status >= 400 && res.status !== 404) {
            const cleanPath = rawUrl.replace(window.location.origin, '').split('?')[0].slice(0, 60);
            pushCapturedError(`API ${method} ${cleanPath} -> HTTP ${res.status}`);
          }
          return res;
        } catch (err) {
          if (isApiCall) {
            const cleanPath = rawUrl.replace(window.location.origin, '').split('?')[0].slice(0, 60);
            const errText = err instanceof Error ? err.message : 'Network error';
            if (!/abort/i.test(errText)) {
              pushCapturedError(`API ${method} ${cleanPath} -> ${errText}`);
            }
          }
          throw err;
        }
      };

      if (!desc || desc.configurable) {
        Object.defineProperty(window, 'fetch', {
          value: wrappedFetch,
          configurable: true,
          writable: true,
        });
      } else if (desc.writable || desc.set) {
        window.fetch = wrappedFetch;
      }
    } catch {
      // window.fetch is read-only or getter-only in this browser/sandbox; skip fetch interception safely
    }
  }
}

export function getRecentCapturedErrors(): string[] {
  return [...recentErrors];
}

export function clearCapturedErrors(): void {
  recentErrors.length = 0;
}

/**
 * Builds a concise, PII-safe browser and app context summary bounded <= 580 chars
 * matching firestore.rules `deviceDiagnostics.size() <= 600`.
 */
export function collectSupportDiagnostics(ctx?: {
  activeView?: string;
  countryCode?: string;
  role?: string;
  language?: string;
  currency?: string;
}): string {
  if (typeof window === 'undefined') return 'env=server';
  const viewport = `${window.innerWidth}x${window.innerHeight}`;
  const online = typeof navigator !== 'undefined' ? String(navigator.onLine) : 'unknown';
  const path = `${window.location.pathname}${window.location.search}`.slice(0, 90);
  const uaShort =
    typeof navigator !== 'undefined'
      ? navigator.userAgent
          .replace(/Mozilla\/5\.0\s*\(/i, '')
          .split(')')[0]
          .slice(0, 60)
      : 'unknown';

  const parts = [
    `view=${ctx?.activeView || 'explore'}`,
    `role=${ctx?.role || 'buyer'}`,
    `mkt=${ctx?.countryCode || 'US'}/${ctx?.currency || 'USD'}/${ctx?.language || 'en'}`,
    `vp=${viewport}`,
    `online=${online}`,
    `url=${path}`,
    `ua=${uaShort}`,
  ];

  if (recentErrors.length > 0) {
    parts.push(`err=${recentErrors.slice(0, 2).join(' | ')}`);
  }

  return parts.join(' ; ').slice(0, 580);
}

export function formatCopyableDiagnostics(ctx?: {
  activeView?: string;
  countryCode?: string;
  role?: string;
  language?: string;
  currency?: string;
}): string {
  const base = collectSupportDiagnostics(ctx);
  if (recentErrors.length <= 2) return base;
  return `${base}\nRecent errors (${recentErrors.length}):\n- ${recentErrors.join('\n- ')}`;
}
