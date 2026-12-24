import React, { useEffect, useState } from 'react';
import { formatRelativeTime } from '../data/localization';
import { toSafeMediaUrl } from '../lib/urlSafety';
import type {
  AvatarFitMode,
  AvatarMotionStyle,
  CoverAnimationMode,
  CoverFocusMode,
  LanguageCode,
  UserPublic,
} from '../types/marketplace';

export const COVER_ANIMATION_OPTIONS: {
  id: CoverAnimationMode;
  label: string;
  description: string;
  previewClass: string;
}[] = [
  {
    id: 'aurora',
    label: 'Aurora Glow',
    description: 'Smooth flowing ambient colors',
    previewClass: 'bk-cover-aurora',
  },
  {
    id: 'mesh_shift',
    label: 'Prism Mesh',
    description: 'Dynamic marketplace color wave',
    previewClass: 'bk-cover-mesh',
  },
  {
    id: 'shimmer',
    label: 'Velvet Shimmer',
    description: 'Subtle diagonal glass sheen',
    previewClass: 'bk-cover-shimmer',
  },
  {
    id: 'pan_zoom',
    label: 'Slow Motion Photo',
    description: 'Gentle Ken Burns pan on wall photo',
    previewClass: 'bk-cover-panzoom',
  },
  {
    id: 'gif',
    label: 'Animated GIF',
    description: 'Native GIF / animated WebP motion',
    previewClass: '',
  },
  {
    id: 'none',
    label: 'Static Clean',
    description: 'Calm, crisp wall without motion',
    previewClass: '',
  },
];

export const AVATAR_MOTION_OPTIONS: {
  id: AvatarMotionStyle;
  label: string;
  hint: string;
}[] = [
  { id: 'static', label: 'Classic Clean', hint: 'Crisp static border' },
  { id: 'animated_ring', label: 'Aura Ring', hint: 'Rotating gradient halo' },
  { id: 'animated_pulse', label: 'Soft Glow', hint: 'Gentle breathing highlight' },
  { id: 'animated_float', label: 'Floating Card', hint: 'Smooth levitation motion' },
  { id: 'gif', label: 'Animated GIF', hint: 'Play uploaded GIF frames' },
];

export function evaluateLivePresence(
  profile?: Pick<UserPublic, 'isOnline' | 'lastActiveAt' | 'privacySettings'> | null
): {
  hiddenByPrivacy: boolean;
  isOnlineNow: boolean;
  isAwayNow: boolean;
  statusTier: 'online' | 'away' | 'offline';
  lastActiveAt: number;
} {
  if (profile?.privacySettings?.showOnlineStatus === false) {
    return {
      hiddenByPrivacy: true,
      isOnlineNow: false,
      isAwayNow: false,
      statusTier: 'offline',
      lastActiveAt: 0,
    };
  }
  const lastActiveAt = typeof profile?.lastActiveAt === 'number' ? profile.lastActiveAt : 0;
  const ageMs = lastActiveAt > 0 ? Math.max(0, Date.now() - lastActiveAt) : Number.POSITIVE_INFINITY;
  const freshThresholdMs = 210_000; // 3.5 minutes heartbeat freshness
  const awayThresholdMs = 900_000; // 15 minutes recent activity window
  const isOnlineNow = Boolean(profile?.isOnline && lastActiveAt > 0 && ageMs <= freshThresholdMs);
  const isAwayNow = Boolean(!isOnlineNow && lastActiveAt > 0 && ageMs <= awayThresholdMs);
  const statusTier: 'online' | 'away' | 'offline' = isOnlineNow
    ? 'online'
    : isAwayNow
    ? 'away'
    : 'offline';
  return { hiddenByPrivacy: false, isOnlineNow, isAwayNow, statusTier, lastActiveAt };
}

export const PresenceStatusBadge: React.FC<{
  profile?: Pick<UserPublic, 'isOnline' | 'lastActiveAt' | 'privacySettings'> | null;
  language?: LanguageCode;
  size?: 'sm' | 'md';
  showOfflineLabel?: boolean;
}> = ({ profile, language = 'en', size = 'sm', showOfflineLabel = true }) => {
  const { hiddenByPrivacy, isOnlineNow, isAwayNow, lastActiveAt } = evaluateLivePresence(profile);

  if (hiddenByPrivacy) {
    if (!showOfflineLabel) return null;
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-medium text-slate-400 dark:text-slate-500 ${
          size === 'sm' ? 'text-[11px]' : 'text-xs'
        }`}
      >
        <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600 shrink-0" />
        <span>Activity hidden</span>
      </span>
    );
  }

  if (isOnlineNow) {
    return (
      <span
        className={`inline-flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-300 ${
          size === 'sm' ? 'text-[11px]' : 'text-xs'
        }`}
      >
        <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
          <span className="bk-presence-radar absolute inline-flex h-full w-full rounded-full bg-emerald-400" />
          <span className="bk-presence-radar-delay absolute inline-flex h-full w-full rounded-full bg-emerald-300" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-500/25" />
        </span>
        <span>Online now</span>
      </span>
    );
  }

  if (isAwayNow) {
    const awaySeen = lastActiveAt > 0 ? formatRelativeTime(lastActiveAt, language) : 'recently';
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-semibold text-amber-700 dark:text-amber-300 ${
          size === 'sm' ? 'text-[11px]' : 'text-xs'
        }`}
      >
        <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
          <span className="absolute inline-flex h-full w-full animate-pulse rounded-full bg-amber-400 opacity-60" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
        </span>
        <span className="truncate">Active {awaySeen}</span>
      </span>
    );
  }

  if (!showOfflineLabel) return null;

  const seenLabel =
    lastActiveAt > 0 ? `Offline · Last seen ${formatRelativeTime(lastActiveAt, language)}` : 'Offline';

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium text-slate-500 dark:text-slate-400 ${
        size === 'sm' ? 'text-[11px]' : 'text-xs'
      }`}
    >
      <span className="h-2 w-2 rounded-full bg-slate-400 dark:bg-slate-500 shrink-0" />
      <span className="truncate">{seenLabel}</span>
    </span>
  );
};

export const ProfileAvatar: React.FC<{
  src?: string;
  name?: string;
  styleMode?: AvatarMotionStyle;
  fitMode?: AvatarFitMode;
  sizeClass?: string;
  roundedClass?: string;
  isOnline?: boolean;
  presenceTier?: 'online' | 'away' | 'offline';
  showPresenceDot?: boolean;
}> = ({
  src,
  name = 'B',
  styleMode = 'static',
  fitMode = 'cover',
  sizeClass = 'h-16 w-16',
  roundedClass = 'rounded-2xl',
  isOnline,
  presenceTier,
  showPresenceDot = false,
}) => {
  const safeSrc = toSafeMediaUrl(src, { allowImageDataUrl: true });
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [safeSrc]);

  const showImg = Boolean(safeSrc && !imgFailed);
  const isCompact = /\bh-(?:7|8|9|10)\b/.test(sizeClass);

  const effectiveTier: 'online' | 'away' | 'offline' | undefined =
    presenceTier ?? (typeof isOnline === 'boolean' ? (isOnline ? 'online' : 'offline') : undefined);

  const fitClass =
    fitMode === 'contain'
      ? 'object-contain bg-slate-900/5 dark:bg-white/5 p-0.5'
      : fitMode === 'top'
      ? 'object-cover object-top'
      : 'object-cover object-center';

  const motionWrapperClass =
    styleMode === 'animated_ring'
      ? 'bk-avatar-ring-frame p-[2.5px]'
      : styleMode === 'animated_pulse'
      ? 'ring-2 ring-[var(--bk-accent)]/60 animate-pulse p-[2px]'
      : styleMode === 'animated_float'
      ? 'bk-avatar-float p-[2px] bg-gradient-to-tr from-[var(--bk-primary)] to-[var(--bk-accent)]'
      : showPresenceDot && effectiveTier === 'online'
      ? 'bk-presence-glow-ring'
      : '';

  return (
    <div className={`relative inline-flex shrink-0 ${roundedClass} ${motionWrapperClass}`}>
      {showImg ? (
        <img
          src={safeSrc!}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`${sizeClass} ${roundedClass} ${fitClass} border-2 border-white dark:border-slate-900 shadow-sm`}
        />
      ) : (
        <div
          className={`flex ${sizeClass} ${roundedClass} items-center justify-center ${
            isCompact ? 'text-sm' : 'text-xl'
          } font-bold text-white border-2 border-white dark:border-slate-900 shadow-sm`}
          style={{ backgroundColor: 'var(--bk-primary)' }}
        >
          {(name || 'B').charAt(0).toUpperCase()}
        </div>
      )}
      {showPresenceDot && effectiveTier && (
        <span
          title={
            effectiveTier === 'online'
              ? 'Online now'
              : effectiveTier === 'away'
              ? 'Recently active'
              : 'Offline'
          }
          className={`absolute -bottom-0.5 -end-0.5 flex ${
            isCompact ? 'h-3 w-3' : 'h-4 w-4'
          } items-center justify-center rounded-full bg-white dark:bg-slate-900 shadow-sm`}
        >
          {effectiveTier === 'online' ? (
            <span className={`relative flex ${isCompact ? 'h-2 w-2' : 'h-2.5 w-2.5'} items-center justify-center`}>
              <span className="bk-presence-radar absolute inline-flex h-full w-full rounded-full bg-emerald-400" />
              <span className={`relative inline-flex ${isCompact ? 'h-2 w-2' : 'h-2.5 w-2.5'} rounded-full bg-emerald-500`} />
            </span>
          ) : effectiveTier === 'away' ? (
            <span className={`${isCompact ? 'h-2 w-2' : 'h-2.5 w-2.5'} animate-pulse rounded-full bg-amber-400`} />
          ) : (
            <span className={`${isCompact ? 'h-2 w-2' : 'h-2.5 w-2.5'} rounded-full bg-slate-400 dark:bg-slate-600`} />
          )}
        </span>
      )}
    </div>
  );
};

export const ProfileCoverBackdrop: React.FC<{
  coverUrl?: string;
  coverFocus?: CoverFocusMode;
  coverAnimation?: CoverAnimationMode;
  dataSaverMode?: boolean;
  heightClass?: string;
  children?: React.ReactNode;
}> = ({
  coverUrl,
  coverFocus = 'auto',
  coverAnimation = 'aurora',
  dataSaverMode = false,
  heightClass = 'h-44 sm:h-56',
  children,
}) => {
  const safeCoverUrl = toSafeMediaUrl(coverUrl, { allowImageDataUrl: true });
  const [coverFailed, setCoverFailed] = useState(false);

  useEffect(() => {
    setCoverFailed(false);
  }, [safeCoverUrl]);

  const showCoverImg = Boolean(safeCoverUrl && !coverFailed);
  const effectiveAnimation: CoverAnimationMode = dataSaverMode ? 'none' : coverAnimation;
  const objectPosClass =
    coverFocus === 'top'
      ? 'object-top'
      : coverFocus === 'bottom'
      ? 'object-bottom'
      : 'object-center';

  const presetBgClass =
    effectiveAnimation === 'aurora'
      ? 'bk-cover-aurora'
      : effectiveAnimation === 'mesh_shift'
      ? 'bk-cover-mesh'
      : effectiveAnimation === 'shimmer'
      ? 'bk-cover-shimmer'
      : 'bg-gradient-to-br from-[#0D4A47] via-[#135D58] to-[#FF5A36]';

  return (
    <div
      className={`relative w-full overflow-hidden ${heightClass} ${
        !showCoverImg ? presetBgClass : 'bg-slate-900'
      }`}
    >
      {showCoverImg && (
        <img
          src={safeCoverUrl!}
          alt="Profile wall cover"
          referrerPolicy="no-referrer"
          onError={() => setCoverFailed(true)}
          className={`h-full w-full object-cover ${objectPosClass} ${
            effectiveAnimation === 'pan_zoom' ? 'bk-cover-panzoom' : ''
          }`}
        />
      )}

      {showCoverImg && effectiveAnimation === 'shimmer' && (
        <div className="pointer-events-none absolute inset-0 bk-cover-shimmer opacity-35 mix-blend-overlay" />
      )}

      {/* Measured scrim for legible overlay buttons & labels */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/15" />

      {children}
    </div>
  );
};
