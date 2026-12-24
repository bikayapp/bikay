import dns from 'dns/promises';
import net from 'net';
import type { Request } from 'express';

/**
 * Checks whether an IPv4 or IPv6 literal falls inside loopback, private,
 * link-local, CGNAT, multicast, or unspecified address space.
 */
export function isPrivateIpAddress(ipRaw: string): boolean {
  const ip = ipRaw.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!ip) return true;

  const zoneIdx = ip.indexOf('%');
  const cleanIp = zoneIdx >= 0 ? ip.slice(0, zoneIdx) : ip;

  if (net.isIPv4(cleanIp)) {
    const parts = cleanIp.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true; // Unspecified, RFC1918, Loopback
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT RFC6598
    if (a === 169 && b === 254) return true; // Link-local / Cloud Metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
    if (a === 192 && b === 0 && parts[2] === 0) return true; // IETF Protocol
    if (a === 192 && b === 0 && parts[2] === 2) return true; // TEST-NET-1
    if (a === 192 && b === 168) return true; // RFC1918
    if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
    if (a === 198 && b === 51 && parts[2] === 100) return true; // TEST-NET-2
    if (a === 203 && b === 0 && parts[2] === 113) return true; // TEST-NET-3
    if (a >= 224) return true; // Multicast & Reserved
    return false;
  }

  if (net.isIPv6(cleanIp)) {
    if (cleanIp === '::' || cleanIp === '::1') return true;

    // Handle IPv4-mapped IPv6 addresses (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
    if (cleanIp.startsWith('::ffff:')) {
      const tail = cleanIp.slice(7);
      if (net.isIPv4(tail)) {
        return isPrivateIpAddress(tail);
      }
      const hexMatch = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(tail);
      if (hexMatch) {
        const hi = parseInt(hexMatch[1], 16);
        const lo = parseInt(hexMatch[2], 16);
        const mappedV4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
        return isPrivateIpAddress(mappedV4);
      }
      return true;
    }

    const firstHextetStr = cleanIp.split(':')[0] || '0';
    const firstHextet = parseInt(firstHextetStr, 16);
    if (!Number.isNaN(firstHextet)) {
      if ((firstHextet & 0xfe00) === 0xfc00) return true; // fc00::/7 Unique Local
      if ((firstHextet & 0xffc0) === 0xfe80) return true; // fe80::/10 Link-Local
      if ((firstHextet & 0xff00) === 0xff00) return true; // ff00::/8 Multicast
    }
    if (cleanIp.startsWith('2001:db8:')) return true; // Documentation
    if (cleanIp.startsWith('64:ff9b:')) return true; // NAT64
    return false;
  }

  return true;
}

export function isPrivateOrDisallowedHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.home.arpa') ||
    host.includes('metadata.google.internal')
  ) {
    return true;
  }

  // Block all raw IPv4, IPv6, and integer/octal/hex numeric IP notations
  if (net.isIP(host) !== 0 || host.includes(':')) {
    return true;
  }
  if (/^(0x[0-9a-f]+|0[0-7]+|\d+)$/i.test(host)) {
    return true;
  }
  if (/^[0-9a-fx.]+$/i.test(host) && !/[a-z]/i.test(host.replace(/x/gi, ''))) {
    return true;
  }

  // Require at least one dot for valid public domain names
  if (!host.includes('.') || host.length > 253) {
    return true;
  }
  return false;
}

/**
 * Synchronous syntactic validation of public HTTPS URLs without credentials.
 */
export function validateSafePublicHttpsUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
      return null;
    }
    if (parsed.port && parsed.port !== '443') {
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

/**
 * Resolves DNS records for a hostname and confirms every returned IP is public.
 * Prevents DNS-rebinding and split-horizon SSRF into private networks or metadata endpoints.
 */
export async function resolveAndVerifyPublicHost(hostname: string): Promise<boolean> {
  if (isPrivateOrDisallowedHost(hostname)) {
    return false;
  }
  try {
    const records = await dns.lookup(hostname, { all: true, verbatim: true });
    if (!Array.isArray(records) || records.length === 0) {
      return false;
    }
    return records.every((rec) => rec.address && !isPrivateIpAddress(rec.address));
  } catch {
    return false;
  }
}

export async function validateSafePublicHttpsUrlWithDns(rawUrl: string): Promise<string | null> {
  const syntaxValid = validateSafePublicHttpsUrl(rawUrl);
  if (!syntaxValid) {
    return syntaxValid; // '' for empty or null for invalid
  }
  const hostname = new URL(syntaxValid).hostname;
  const isPublic = await resolveAndVerifyPublicHost(hostname);
  return isPublic ? syntaxValid : null;
}

/**
 * Safely computes canonical public origin for robots.txt and sitemap.xml,
 * refusing untrusted Host header injections.
 */
export function sanitizePublicOrigin(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && configured !== 'MY_APP_URL') {
    const safeCfg = validateSafePublicHttpsUrl(configured);
    if (safeCfg) {
      return new URL(safeCfg).origin;
    }
  }

  const rawHost = typeof req.get('host') === 'string' ? req.get('host')!.trim() : '';
  const validHostMatch = /^([a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*)(?::(\d{1,5}))?$/.exec(rawHost);
  if (!validHostMatch) {
    return 'http://localhost:3000';
  }
  const proto = req.protocol === 'https' ? 'https' : 'http';
  return `${proto}://${rawHost}`;
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
