import React from 'react';
import { Globe } from 'lucide-react';
import type { SocialLinksMap, SocialPlatformId } from '../types/marketplace';

export interface SocialPlatformMeta {
  id: SocialPlatformId;
  label: string;
  placeholder: string;
  handleHint: string;
  bgClass: string;
  ringClass: string;
  accentHex: string;
}

export const SOCIAL_PLATFORMS: SocialPlatformMeta[] = [
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    placeholder: '+92 300 1234567 or https://wa.me/...',
    handleHint: 'Phone with country code or wa.me link',
    bgClass: 'bg-[#25D366]/12 text-[#128C7E] dark:text-[#4ADE80] border-[#25D366]/30',
    ringClass: 'hover:border-[#25D366]',
    accentHex: '#25D366',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    placeholder: '@yourstore or instagram.com/yourstore',
    handleHint: '@username or profile URL',
    bgClass: 'bg-[#E1306C]/12 text-[#C13584] dark:text-[#F472B6] border-[#E1306C]/30',
    ringClass: 'hover:border-[#E1306C]',
    accentHex: '#E1306C',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    placeholder: '@yourhandle or tiktok.com/@yourhandle',
    handleHint: '@username or TikTok URL',
    bgClass: 'bg-slate-900/10 text-slate-900 dark:bg-white/10 dark:text-white border-slate-300 dark:border-slate-700',
    ringClass: 'hover:border-slate-900 dark:hover:border-white',
    accentHex: '#111827',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    placeholder: '@channel or youtube.com/@channel',
    handleHint: '@channel or channel URL',
    bgClass: 'bg-[#FF0000]/12 text-[#DC2626] dark:text-[#F87171] border-[#FF0000]/30',
    ringClass: 'hover:border-[#FF0000]',
    accentHex: '#FF0000',
  },
  {
    id: 'threads',
    label: 'Threads',
    placeholder: '@username or threads.net/@username',
    handleHint: '@username or Threads URL',
    bgClass: 'bg-slate-900/10 text-slate-900 dark:bg-white/10 dark:text-white border-slate-300 dark:border-slate-700',
    ringClass: 'hover:border-slate-900 dark:hover:border-white',
    accentHex: '#111827',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    placeholder: 'page-name or facebook.com/page-name',
    handleHint: 'Page name or Facebook URL',
    bgClass: 'bg-[#1877F2]/12 text-[#1877F2] dark:text-[#60A5FA] border-[#1877F2]/30',
    ringClass: 'hover:border-[#1877F2]',
    accentHex: '#1877F2',
  },
  {
    id: 'twitter',
    label: 'X / Twitter',
    placeholder: '@handle or x.com/handle',
    handleHint: '@handle or x.com URL',
    bgClass: 'bg-slate-900/10 text-slate-900 dark:bg-white/10 dark:text-white border-slate-300 dark:border-slate-700',
    ringClass: 'hover:border-slate-900 dark:hover:border-white',
    accentHex: '#0F172A',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    placeholder: 'in/your-name or linkedin.com/in/...',
    handleHint: 'Username or LinkedIn URL',
    bgClass: 'bg-[#0A66C2]/12 text-[#0A66C2] dark:text-[#60A5FA] border-[#0A66C2]/30',
    ringClass: 'hover:border-[#0A66C2]',
    accentHex: '#0A66C2',
  },
  {
    id: 'pinterest',
    label: 'Pinterest',
    placeholder: 'username or pinterest.com/username',
    handleHint: 'Username or Pinterest URL',
    bgClass: 'bg-[#E60023]/12 text-[#E60023] dark:text-[#FB7185] border-[#E60023]/30',
    ringClass: 'hover:border-[#E60023]',
    accentHex: '#E60023',
  },
  {
    id: 'telegram',
    label: 'Telegram',
    placeholder: '@username or t.me/username',
    handleHint: '@username or t.me URL',
    bgClass: 'bg-[#26A5E4]/12 text-[#0284C7] dark:text-[#38BDF8] border-[#26A5E4]/30',
    ringClass: 'hover:border-[#26A5E4]',
    accentHex: '#26A5E4',
  },
  {
    id: 'snapchat',
    label: 'Snapchat',
    placeholder: 'username or snapchat.com/add/...',
    handleHint: 'Snap username or add link',
    bgClass: 'bg-[#FFFC00]/25 text-amber-800 dark:text-[#FACC15] border-amber-400/50',
    ringClass: 'hover:border-amber-400',
    accentHex: '#EAB308',
  },
  {
    id: 'github',
    label: 'GitHub',
    placeholder: 'username or github.com/username',
    handleHint: 'GitHub username or URL',
    bgClass: 'bg-slate-800/10 text-slate-800 dark:bg-slate-700/40 dark:text-slate-100 border-slate-300 dark:border-slate-700',
    ringClass: 'hover:border-slate-700 dark:hover:border-slate-400',
    accentHex: '#334155',
  },
  {
    id: 'website',
    label: 'Website / Shop',
    placeholder: 'yourstore.com or https://yourstore.com',
    handleHint: 'Public website URL',
    bgClass: 'bk-primary-soft',
    ringClass: 'bk-hover-primary',
    accentHex: '#0D4A47',
  },
];

/**
 * Safely converts a user-entered social media @username, WhatsApp phone, or URL
 * into a strict public https:// link, blocking unsafe protocols.
 */
export function normalizeSocialUrl(platform: SocialPlatformId, rawInput: string): string | null {
  const cleaned = rawInput.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 180);
  if (!cleaned) return null;

  const lower = cleaned.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:')
  ) {
    return null;
  }

  if (lower.startsWith('https://') || lower.startsWith('http://')) {
    try {
      const parsed = new URL(cleaned.startsWith('http://') ? `https://${cleaned.slice(7)}` : cleaned);
      if (parsed.protocol !== 'https:' || !parsed.hostname.includes('.')) return null;
      return parsed.toString().slice(0, 180);
    } catch {
      return null;
    }
  }

  const handle = cleaned.replace(/^@+/, '').replace(/\s+/g, '');
  if (!handle) return null;

  if (platform === 'whatsapp') {
    const digits = cleaned.replace(/[^0-9]/g, '');
    if (digits.length >= 6 && digits.length <= 16) {
      return `https://wa.me/${digits}`;
    }
    if (cleaned.includes('wa.me/')) {
      return `https://${cleaned.replace(/^\/+/, '')}`;
    }
    return null;
  }

  if (
    lower.includes('threads.net') ||
    lower.includes('pinterest.') ||
    lower.includes('youtube.com') ||
    lower.includes('youtu.be') ||
    lower.includes('linkedin.com') ||
    lower.includes('twitter.com') ||
    lower.includes('x.com') ||
    lower.includes('tiktok.com') ||
    lower.includes('instagram.com') ||
    lower.includes('facebook.com') ||
    lower.includes('fb.com') ||
    lower.includes('t.me') ||
    lower.includes('snapchat.com') ||
    lower.includes('github.com') ||
    (platform === 'website' && cleaned.includes('.'))
  ) {
    try {
      const parsed = new URL(`https://${cleaned.replace(/^\/+/, '')}`);
      if (!parsed.hostname.includes('.')) return null;
      return parsed.toString().slice(0, 180);
    } catch {
      return null;
    }
  }

  switch (platform) {
    case 'threads':
      return `https://www.threads.net/@${encodeURIComponent(handle)}`;
    case 'pinterest':
      return `https://www.pinterest.com/${encodeURIComponent(handle)}`;
    case 'youtube':
      return `https://www.youtube.com/@${encodeURIComponent(handle)}`;
    case 'linkedin':
      return handle.startsWith('in/') || handle.startsWith('company/')
        ? `https://www.linkedin.com/${handle}`
        : `https://www.linkedin.com/in/${encodeURIComponent(handle)}`;
    case 'twitter':
      return `https://x.com/${encodeURIComponent(handle)}`;
    case 'tiktok':
      return `https://www.tiktok.com/@${encodeURIComponent(handle)}`;
    case 'instagram':
      return `https://www.instagram.com/${encodeURIComponent(handle)}`;
    case 'facebook':
      return `https://www.facebook.com/${encodeURIComponent(handle)}`;
    case 'telegram':
      return `https://t.me/${encodeURIComponent(handle)}`;
    case 'snapchat':
      return `https://www.snapchat.com/add/${encodeURIComponent(handle)}`;
    case 'github':
      return `https://github.com/${encodeURIComponent(handle)}`;
    case 'website':
      return handle.includes('.') ? `https://${handle}` : null;
    default:
      return null;
  }
}

export function sanitizeSocialLinksMap(input?: SocialLinksMap | null): SocialLinksMap {
  if (!input || typeof input !== 'object') return {};
  const out: SocialLinksMap = {};
  for (const plat of SOCIAL_PLATFORMS) {
    const raw = input[plat.id];
    if (typeof raw === 'string' && raw.trim()) {
      const safe = normalizeSocialUrl(plat.id, raw);
      if (safe) {
        out[plat.id] = safe;
      } else {
        out[plat.id] = raw.trim().slice(0, 180);
      }
    }
  }
  return out;
}

export const SocialPlatformBrandIcon: React.FC<{
  platform: SocialPlatformId;
  className?: string;
}> = ({ platform, className = 'h-4 w-4' }) => {
  switch (platform) {
    case 'whatsapp':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12.04 2C6.51 2 2.02 6.49 2.02 12.02c0 1.77.46 3.5 1.34 5.02L2 22l5.1-1.34a9.97 9.97 0 0 0 4.94 1.3h.01c5.53 0 10.02-4.49 10.02-10.02C22.07 6.49 17.57 2 12.04 2Zm5.82 14.23c-.24.69-1.42 1.31-1.97 1.39-.51.07-1.15.1-1.85-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.29-5.06-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.76-2.18 1.03-2.48.27-.3.6-.37.8-.37.2 0 .4.01.58.02.18.01.43-.07.68.52.25.6.85 2.08.92 2.23.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.17-.31.38-.45.51-.15.15-.3.31-.13.61.18.3.78 1.29 1.68 2.09 1.15 1.03 2.13 1.35 2.43 1.5.3.15.48.13.65-.08.18-.2.75-.87.95-1.17.2-.3.4-.25.68-.15.27.1 1.74.82 2.04.97.3.15.5.23.57.35.08.13.08.73-.17 1.42Z" />
        </svg>
      );
    case 'threads':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M16.12 11.17c-.08-2.36-1.41-3.71-3.68-3.73h-.05c-1.35 0-2.49.57-3.17 1.56l1.42.98c.46-.68 1.14-.91 1.77-.91 1.11.01 1.76.6 1.88 1.71a6.4 6.4 0 0 0-1.95-.25c-2.22.05-3.65 1.28-3.59 3.09.04 1.01.55 1.87 1.42 2.41.73.46 1.68.67 2.66.62 1.3-.07 2.32-.58 2.95-1.46.47-.65.74-1.47.82-2.47.55.34.95.81 1.15 1.41.36 1.06.31 2.79-1.2 4.3-1.23 1.23-2.72 1.76-4.96 1.78-2.49-.02-4.4-.84-5.67-2.43-1.18-1.48-1.8-3.6-1.82-6.29.02-2.69.64-4.81 1.82-6.29 1.27-1.59 3.18-2.41 5.67-2.43 2.51.02 4.46.84 5.77 2.45.64.79 1.11 1.77 1.41 2.91l1.75-.47c-.37-1.39-.96-2.58-1.78-3.58C17.13 2.65 14.72 1.64 11.77 1.62h-.03c-3 .02-5.34 1.04-6.97 3.04C3.31 6.47 2.55 9.03 2.53 12.2v.02c.02 3.17.78 5.73 2.24 7.54 1.63 2 3.97 3.02 6.97 3.04h.03c2.71-.02 4.6-.72 6.13-2.25 2.09-2.09 2.03-4.66 1.38-6.37-.43-1.15-1.22-2.07-2.31-2.68-.22-.12-.45-.23-.85-.33Zm-3.64 3.63c-1.08.06-1.98-.42-2.01-1.2-.03-.83.78-1.42 1.98-1.46.63-.02 1.24.06 1.78.23-.15 1.54-.8 2.38-1.75 2.43Z" />
        </svg>
      );
    case 'pinterest':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12.02 2C6.49 2 2 6.49 2 12.02c0 4.24 2.64 7.86 6.37 9.32-.09-.79-.17-2.01.04-2.88.18-.78 1.19-5.04 1.19-5.04s-.3-.61-.3-1.51c0-1.41.82-2.47 1.84-2.47.87 0 1.29.65 1.29 1.43 0 .87-.56 2.18-.84 3.39-.24 1.01.51 1.84 1.51 1.84 1.81 0 3.2-1.91 3.2-4.67 0-2.44-1.75-4.15-4.26-4.15-2.9 0-4.6 2.17-4.6 4.42 0 .88.34 1.82.76 2.33.08.1.1.19.07.29-.08.32-.25 1.01-.29 1.15-.04.19-.15.23-.35.14-1.29-.6-2.1-2.48-2.1-4 0-3.26 2.37-6.25 6.83-6.25 3.59 0 6.37 2.55 6.37 5.97 0 3.56-2.25 6.43-5.37 6.43-1.05 0-2.03-.55-2.37-1.19l-.65 2.46c-.23.9-.86 2.02-1.29 2.7.97.3 2 .46 3.07.46C17.53 22.04 22 17.55 22 12.02 22 6.49 17.53 2 12.02 2Z" />
        </svg>
      );
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M21.58 7.19a2.74 2.74 0 0 0-1.93-1.94C17.95 4.8 12 4.8 12 4.8s-5.95 0-7.65.45A2.74 2.74 0 0 0 2.42 7.19 28.6 28.6 0 0 0 2 12a28.6 28.6 0 0 0 .42 4.81 2.74 2.74 0 0 0 1.93 1.94c1.7.45 7.65.45 7.65.45s5.95 0 7.65-.45a2.74 2.74 0 0 0 1.93-1.94c.42-1.7.42-4.81.42-4.81s0-3.11-.42-4.81ZM10 15.11V8.89L15.4 12 10 15.11Z" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77Z" />
        </svg>
      );
    case 'twitter':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.2a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.73a8.19 8.19 0 0 0 4.76 1.52V6.79a4.82 4.82 0 0 1-1-.1Z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3Z" />
        </svg>
      );
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 2.04c-5.5 0-10 4.49-10 10.02 0 5 3.66 9.15 8.44 9.9v-7H7.9v-2.9h2.54V9.85c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.23.19 2.23.19v2.47h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.45 2.9h-2.33v7a10 10 0 0 0 8.44-9.9c0-5.53-4.5-10.02-10-10.02Z" />
        </svg>
      );
    case 'telegram':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635Z" />
        </svg>
      );
    case 'snapchat':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12.017 2c-3.168 0-5.417 2.25-5.417 5.502v1.676c-.414.172-.892.067-1.244-.11-.348-.176-.757-.073-.965.25-.178.275-.118.64.14.84.568.442 1.242.735 1.933.914-.263 1.11-.976 2.183-2.068 2.866-.343.214-.46.654-.274 1.013.153.297.465.475.792.475.294 0 .647-.08.997-.211.672.971 1.662 1.628 2.752 1.882.431.835 1.217 1.384 2.119 1.384.427 0 .828-.114 1.196-.306.368.192.769.306 1.196.306.902 0 1.688-.549 2.119-1.384 1.09-.254 2.08-.911 2.752-1.882.35.131.703.211.997.211.327 0 .639-.178.792-.475.186-.359.069-.799-.274-1.013-1.092-.683-1.805-1.756-2.068-2.866.691-.179 1.365-.472 1.933-.914.258-.2.318-.565.14-.84-.208-.323-.617-.426-.965-.25-.352.177-.83.282-1.244.11V7.502C17.434 4.25 15.185 2 12.017 2Z" />
        </svg>
      );
    case 'github':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12 2C6.475 2 2 6.475 2 12a9.994 9.994 0 0 0 6.838 9.488c.5.087.687-.213.687-.476 0-.237-.013-1.024-.013-1.862-2.512.463-3.162-.612-3.362-1.175-.113-.288-.6-1.175-1.025-1.413-.35-.187-.85-.65-.013-.662.788-.013 1.35.725 1.538 1.025.9 1.512 2.338 1.087 2.912.825.088-.65.35-1.087.638-1.337-2.225-.25-4.55-1.113-4.55-4.938 0-1.088.387-1.987 1.025-2.688-.1-.25-.45-1.275.1-2.65 0 0 .837-.262 2.75 1.026a9.28 9.28 0 0 1 2.5-.338c.85 0 1.7.112 2.5.337 1.912-1.3 2.75-1.024 2.75-1.024.55 1.375.2 2.4.1 2.65.637.7 1.025 1.587 1.025 2.687 0 3.838-2.337 4.688-4.562 4.938.362.312.675.912.675 1.85 0 1.337-.013 2.412-.013 2.75 0 .262.188.574.688.474A10.016 10.016 0 0 0 22 12c0-5.525-4.475-10-10-10Z" />
        </svg>
      );
    case 'website':
    default:
      return <Globe className={className} />;
  }
};

export const SocialMediaLinksBar: React.FC<{
  socialLinks?: SocialLinksMap;
  showLabels?: boolean;
  compact?: boolean;
}> = ({ socialLinks, showLabels = false, compact = false }) => {
  if (!socialLinks) return null;

  const activeEntries = SOCIAL_PLATFORMS.map((plat) => {
    const raw = socialLinks[plat.id];
    const safeUrl = raw ? normalizeSocialUrl(plat.id, raw) : null;
    return safeUrl ? { plat, url: safeUrl } : null;
  }).filter((item): item is { plat: SocialPlatformMeta; url: string } => Boolean(item));

  if (activeEntries.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Connected social media accounts">
      {activeEntries.map(({ plat, url }) => (
        <a
          key={plat.id}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          title={`${plat.label}: ${url}`}
          aria-label={`Open ${plat.label}`}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border transition-all duration-150 hover:-translate-y-0.5 hover:scale-[1.04] hover:shadow-sm active:scale-95 ${
            plat.bgClass
          } ${plat.ringClass} ${
            showLabels
              ? 'px-3 py-1.5 text-xs font-semibold min-h-[38px]'
              : compact
              ? 'h-9 w-9'
              : 'h-10 w-10'
          }`}
        >
          <SocialPlatformBrandIcon platform={plat.id} className={compact ? 'h-4 w-4 shrink-0' : 'h-[18px] w-[18px] shrink-0'} />
          {showLabels && <span>{plat.label}</span>}
        </a>
      ))}
    </div>
  );
};
