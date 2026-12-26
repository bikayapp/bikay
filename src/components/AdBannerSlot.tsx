import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  EyeOff,
  Film,
  Flag,
  Info,
  MapPin,
  Megaphone,
  Store,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';
import { toSafeExternalUrl } from '../lib/urlSafety';
import { formatCurrency } from '../data/localization';
import { useBikay } from '../context/BikayContext';
import type {
  AdFormat,
  AdPageLocation,
  AdPlacement,
  AdStandardSize,
  Advertisement,
  Listing,
  MarketplaceVertical,
} from '../types/marketplace';

interface AdBannerSlotProps {
  placement: AdPlacement;
  activeVertical: MarketplaceVertical | 'all';
  spaceId?: string;
  spaceName?: string;
  adSizeOverride?: AdStandardSize;
  allowedFormats?: AdFormat[];
  onSelectListing?: (listing: Listing) => void;
  onOpenShop?: (target: { shopId?: string; shopUsername?: string; ownerId?: string }) => void;
  onOpenCreateAd?: () => void;
}

const SIZE_CONTAINER_MAP: Record<AdStandardSize, string> = {
  responsive: 'w-full',
  '728x90': 'mx-auto w-full max-w-[728px] min-h-[90px]',
  '970x250': 'mx-auto w-full max-w-[970px] min-h-[190px] sm:min-h-[250px]',
  '300x250': 'mx-auto w-full max-w-[300px] min-h-[250px]',
  '336x280': 'mx-auto w-full max-w-[336px] min-h-[280px]',
  '320x50': 'mx-auto w-full max-w-[320px] min-h-[56px]',
  '320x100': 'mx-auto w-full max-w-[320px] min-h-[100px]',
  '300x600': 'mx-auto w-full max-w-[300px] min-h-[380px] lg:min-h-[540px]',
  '160x600': 'mx-auto w-full max-w-[200px] min-h-[380px] lg:min-h-[540px]',
  popup_card: 'w-full max-w-lg',
  full_page_interstitial: 'w-full',
};

/**
 * Multi-format, IAB-standard & mobile-adaptive Sponsored Advertisement slot.
 * Renders picture, HTML5 video (with audio toggle & Data Saver support), animated cards,
 * copyable offer badges, interactive AdChoices menu, and auto-rotating candidate carousels.
 */
export const AdBannerSlot: React.FC<AdBannerSlotProps> = ({
  placement,
  activeVertical,
  spaceId,
  adSizeOverride,
  allowedFormats,
  onSelectListing,
  onOpenShop,
  onOpenCreateAd,
}) => {
  const {
    advertisements,
    listings,
    currency,
    showAds,
    dataSaverMode,
    toggleShowAds,
    hideAdLocally,
    trackAdEvent,
    openReportModal,
    showToast,
    isFeatureEnabled,
  } = useBikay();

  const adsEnabled = isFeatureEnabled('sponsored_ads');
  const [rotationIdx, setRotationIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [videoMuted, setVideoMuted] = useState(true);
  const [copiedPromo, setCopiedPromo] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const lastTrackedAdIdRef = useRef<string | null>(null);

  const candidates: Advertisement[] = useMemo(() => {
    if (!showAds || !adsEnabled) return [];
    const verticalMatched = advertisements.filter((ad) => {
      if (ad.status !== 'active') return false;
      if (
        activeVertical !== 'all' &&
        ad.targetVertical !== 'all' &&
        ad.targetVertical !== activeVertical
      ) {
        return false;
      }
      return true;
    });

    // 1) Exact Space ID match first
    const bySpace = spaceId ? verticalMatched.filter((ad) => ad.spaceId === spaceId) : [];
    if (bySpace.length > 0) return bySpace;

    // 2) Placement + allowed format match
    const byPlacementAndFormat = verticalMatched.filter((ad) => {
      if (ad.placement !== placement) return false;
      if (allowedFormats && allowedFormats.length > 0) {
        const fmt = ad.adFormat || 'picture';
        return allowedFormats.includes(fmt);
      }
      return true;
    });
    if (byPlacementAndFormat.length > 0) return byPlacementAndFormat;

    // 3) Placement fallback without strict format lock
    const byPlacement = verticalMatched.filter((ad) => ad.placement === placement);
    if (byPlacement.length > 0) return byPlacement;

    // 4) Graceful fallback for inline zones
    if (
      placement === 'feed_spotlight' ||
      placement === 'detail_sidebar' ||
      placement === 'footer_banner' ||
      placement === 'custom_slot'
    ) {
      return verticalMatched.filter(
        (ad) => ad.placement !== 'popup_modal' && ad.placement !== 'full_page_interstitial'
      );
    }

    return [];
  }, [advertisements, showAds, adsEnabled, placement, activeVertical, spaceId, allowedFormats]);

  useEffect(() => {
    setRotationIdx(0);
  }, [placement, activeVertical, spaceId, candidates.length]);

  // Auto-rotate carousel smoothly when multiple eligible ads share a placement
  useEffect(() => {
    if (candidates.length <= 1 || isPaused || menuOpen) return;
    const timer = window.setInterval(() => {
      setRotationIdx((idx) => (idx + 1) % candidates.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [candidates.length, isPaused, menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [menuOpen]);

  const matchedAd: Advertisement | null =
    candidates.length > 0 ? candidates[rotationIdx % candidates.length] : null;

  const matchedAdId = matchedAd?.id ?? null;
  useEffect(() => {
    if (!matchedAdId) {
      lastTrackedAdIdRef.current = null;
      return;
    }
    if (lastTrackedAdIdRef.current === matchedAdId) return;
    lastTrackedAdIdRef.current = matchedAdId;
    setImgFailed(false);
    setCopiedPromo(false);
    setMenuOpen(false);
    void trackAdEvent(matchedAdId, 'impression');
  }, [matchedAdId, trackAdEvent]);

  if (!matchedAd) return null;

  const effectiveSize: AdStandardSize = adSizeOverride || matchedAd.adSize || 'responsive';
  const effectiveFormat: AdFormat = matchedAd.adFormat || 'picture';
  const accentColor = matchedAd.accentColor || '#0D4A47';
  const isCompactMobileStrip = effectiveSize === '320x50';
  const isVerticalRail =
    effectiveSize === '300x600' ||
    effectiveSize === '160x600' ||
    effectiveSize === '300x250' ||
    effectiveSize === '336x280';

  const linkedListing = matchedAd.linkedListingId
    ? listings.find((l) => l.id === matchedAd.linkedListingId) || null
    : null;

  const parseShopQuery = (rawUrl?: string): { shopUsername?: string; shopId?: string } | null => {
    if (!rawUrl) return null;
    const trimmed = rawUrl.trim();
    const match = trimmed.match(/(?:^|\/|\?|&)shop=([^&#]+)/i);
    if (!match?.[1]) return null;
    const decoded = decodeURIComponent(match[1]).trim().replace(/^@+/, '').toLowerCase();
    if (!decoded) return null;
    return decoded.startsWith('shop_') ? { shopId: decoded } : { shopUsername: decoded };
  };

  const parseListingQuery = (rawUrl?: string): string | null => {
    if (!rawUrl) return null;
    const match = rawUrl.trim().match(/(?:^|\/|\?|&)listing=([^&#]+)/i);
    return match?.[1] ? decodeURIComponent(match[1]).trim() : null;
  };

  const shopTarget = parseShopQuery(matchedAd.targetUrl);
  const queryListingId = parseListingQuery(matchedAd.targetUrl);
  const targetListingFromUrl =
    !linkedListing && queryListingId
      ? listings.find((l) => l.id === queryListingId) || null
      : null;
  const effectiveLinkedListing = linkedListing || targetListingFromUrl;
  const safeExternalAdUrl = toSafeExternalUrl(matchedAd.targetUrl);
  const isExternalAnchor =
    !effectiveLinkedListing &&
    !shopTarget &&
    matchedAd.targetUrl !== '#promote' &&
    Boolean(safeExternalAdUrl);

  const handleActionClick = () => {
    void trackAdEvent(matchedAd.id, 'click');

    if (matchedAd.targetUrl === '#promote' && onOpenCreateAd) {
      onOpenCreateAd();
      return;
    }

    if (effectiveLinkedListing && onSelectListing) {
      onSelectListing(effectiveLinkedListing);
      return;
    }

    if (shopTarget && onOpenShop) {
      onOpenShop(shopTarget);
      return;
    }

    if (onOpenCreateAd) {
      onOpenCreateAd();
    } else {
      showToast(`Sponsored offer by ${matchedAd.sponsorName}`);
    }
  };

  const handleCopyPromo = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!matchedAd.promoBadge) return;
    try {
      await navigator.clipboard.writeText(matchedAd.promoBadge);
      setCopiedPromo(true);
      showToast(`Copied offer code "${matchedAd.promoBadge}"`);
      window.setTimeout(() => setCopiedPromo(false), 2000);
    } catch {
      showToast(`Offer: ${matchedAd.promoBadge}`);
    }
  };

  const renderFallbackArt = () => (
    <div
      style={{ backgroundColor: `${accentColor}16`, color: accentColor }}
      className={`flex items-center justify-center rounded-xl border border-slate-200/80 dark:border-slate-700/70 shrink-0 ${
        isVerticalRail
          ? 'w-full h-28'
          : isCompactMobileStrip
          ? 'h-9 w-9'
          : 'h-16 w-16 sm:h-20 sm:w-20'
      }`}
    >
      {effectiveFormat === 'future_interactive' ? (
        <Zap className="h-7 w-7" />
      ) : effectiveFormat === 'product_ad' ? (
        <Store className="h-7 w-7" />
      ) : (
        <Megaphone className="h-7 w-7" />
      )}
    </div>
  );

  const renderMediaBlock = () => {
    if (effectiveFormat === 'video' && matchedAd.videoUrl) {
      return (
        <div
          className={`relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-950 shrink-0 ${
            isVerticalRail
              ? 'w-full h-40'
              : isCompactMobileStrip
              ? 'h-10 w-14'
              : 'h-24 w-36 sm:h-28 sm:w-44'
          }`}
        >
          <video
            src={matchedAd.videoUrl}
            poster={matchedAd.imageUrl}
            controls={!isCompactMobileStrip}
            autoPlay={!dataSaverMode && !isCompactMobileStrip}
            muted={videoMuted}
            loop
            playsInline
            preload={dataSaverMode ? 'none' : 'metadata'}
            className="h-full w-full object-cover"
          />
          {!isCompactMobileStrip && (
            <div className="pointer-events-none absolute inset-x-1.5 top-1.5 flex items-center justify-between">
              <span className="inline-flex items-center gap-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                <Film className="h-2.5 w-2.5" />
                Video
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setVideoMuted((m) => !m);
                }}
                aria-label={videoMuted ? 'Unmute video ad' : 'Mute video ad'}
                className="pointer-events-auto inline-flex h-6 w-6 items-center justify-center rounded bg-black/75 text-white hover:bg-black cursor-pointer"
              >
                {videoMuted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
              </button>
            </div>
          )}
        </div>
      );
    }

    if (matchedAd.imageUrl && !imgFailed) {
      return (
        <img
          src={matchedAd.imageUrl}
          alt={matchedAd.title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0 ${
            isVerticalRail
              ? 'w-full h-44'
              : isCompactMobileStrip
              ? 'h-9 w-12'
              : effectiveSize === '970x250'
              ? 'h-24 w-32 sm:h-36 sm:w-52'
              : 'h-16 w-20 sm:h-20 sm:w-28'
          }`}
        />
      );
    }

    return renderFallbackArt();
  };

  const animStyle = matchedAd.animationStyle || 'pulse_glow';
  const motionProps =
    effectiveFormat === 'animation' || effectiveFormat === 'future_interactive'
      ? {
          initial: { opacity: 0.94, scale: 0.995 },
          animate:
            animStyle === 'spotlight_zoom'
              ? { scale: [1, 1.008, 1] }
              : animStyle === 'slide_marquee'
              ? { x: [0, 3, 0] }
              : { opacity: [0.96, 1, 0.96] },
          transition: { duration: 3.4, repeat: Infinity, ease: 'easeInOut' as const },
        }
      : {};

  const geoDisplay = matchedAd.targetCity || matchedAd.locationLabel;

  return (
    <motion.aside
      {...motionProps}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      aria-label={`Sponsored advertisement: ${matchedAd.title}`}
      style={{
        borderTopWidth: effectiveFormat === 'text_post' ? 2 : undefined,
        borderTopColor: effectiveFormat === 'text_post' ? accentColor : undefined,
        boxShadow:
          effectiveFormat === 'animation' && animStyle === 'neon_border'
            ? `0 0 0 1px ${accentColor}44, 0 8px 24px -14px ${accentColor}55`
            : undefined,
      }}
      className={`group/ad relative rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface transition-all duration-200 hover:shadow-md ${
        isCompactMobileStrip ? 'px-3 py-2' : 'p-4 sm:p-5'
      } ${SIZE_CONTAINER_MAP[effectiveSize] || 'w-full'}`}
    >
      {effectiveFormat === 'animation' && animStyle === 'gradient_wave' && (
        <div
          aria-hidden="true"
          style={{
            background: `linear-gradient(120deg, ${accentColor}12 0%, rgba(255,90,54,0.08) 50%, transparent 100%)`,
          }}
          className="pointer-events-none absolute inset-0 rounded-2xl"
        />
      )}

      <motion.div
        key={matchedAd.id}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className={`relative flex ${
          isVerticalRail
            ? 'flex-col gap-3.5 h-full justify-between'
            : isCompactMobileStrip
            ? 'items-center justify-between gap-2.5'
            : 'flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'
        }`}
      >
        <div
          className={`flex min-w-0 flex-1 ${
            isVerticalRail ? 'flex-col gap-3' : 'items-start gap-3 sm:gap-4'
          }`}
        >
          {renderMediaBlock()}

          <div className="min-w-0 flex-1 space-y-1">
            {!isCompactMobileStrip && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1 font-bold bk-text-shimmer">
                  <Megaphone className="h-3 w-3 shrink-0 bk-accent-text bk-icon-sway" />
                  <span>Sponsored</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate max-w-[180px]">{matchedAd.sponsorName}</span>
                {geoDisplay && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-0.5 shrink-0">
                      <MapPin className="h-2.5 w-2.5 bk-accent-text" />
                      {geoDisplay}
                    </span>
                  </>
                )}
              </div>
            )}

            <h3
              className={`font-display font-bold text-slate-900 dark:text-white ${
                isCompactMobileStrip
                  ? 'text-xs truncate'
                  : effectiveSize === '970x250'
                  ? 'text-lg sm:text-xl'
                  : 'text-base sm:text-lg truncate'
              }`}
            >
              {matchedAd.title}
            </h3>

            {!isCompactMobileStrip && (
              <p className="line-clamp-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                {matchedAd.tagline}
              </p>
            )}

            {!isCompactMobileStrip &&
              matchedAd.textHighlights &&
              matchedAd.textHighlights.length > 0 && (
                <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1">
                  {matchedAd.textHighlights.slice(0, 4).map((hl) => (
                    <span
                      key={hl}
                      className="inline-flex items-center gap-1 text-[11px] font-medium bk-primary-text"
                    >
                      <CheckCircle2 className="h-3 w-3 shrink-0" />
                      {hl}
                    </span>
                  ))}
                </div>
              )}

            {!isCompactMobileStrip && (linkedListing || matchedAd.promoBadge) && (
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                {linkedListing && (
                  <span className="font-mono-tabular font-semibold bk-primary-text">
                    {formatCurrency(linkedListing.price, linkedListing.currency, currency)} ·{' '}
                    {linkedListing.city}, {linkedListing.countryCode}
                    {linkedListing.codAvailable ? ' · COD Ready' : ''}
                  </span>
                )}
                {matchedAd.promoBadge && (
                  <button
                    type="button"
                    onClick={(e) => void handleCopyPromo(e)}
                    title="Copy offer code"
                    className="inline-flex items-center gap-1 font-mono-tabular font-semibold bk-accent-text hover:underline cursor-pointer"
                  >
                    {copiedPromo ? (
                      <Check className="h-3 w-3 bk-heart-pop shrink-0" />
                    ) : (
                      <Copy className="h-3 w-3 shrink-0" />
                    )}
                    <span>{copiedPromo ? `Copied: ${matchedAd.promoBadge}` : `Offer: ${matchedAd.promoBadge}`}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div
          className={`flex items-center gap-1.5 shrink-0 ${
            isVerticalRail
              ? 'w-full justify-between pt-2 border-t border-slate-100 dark:border-slate-800'
              : ''
          }`}
        >
          {isExternalAnchor && safeExternalAdUrl ? (
            <a
              href={safeExternalAdUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => void trackAdEvent(matchedAd.id, 'click')}
              style={{ backgroundColor: accentColor }}
              className={`group/cta inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold text-white hover:opacity-95 hover:shadow-sm active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                isCompactMobileStrip ? 'px-2.5 py-1.5 text-[11px]' : 'px-4 py-2.5 text-xs'
              } ${isVerticalRail ? 'flex-1' : ''}`}
            >
              <span>{matchedAd.ctaLabel}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover/cta:translate-x-0.5 group-hover/cta:-translate-y-0.5" />
            </a>
          ) : (
            <button
              type="button"
              onClick={handleActionClick}
              style={{ backgroundColor: accentColor }}
              className={`group/cta inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold text-white hover:opacity-95 hover:shadow-sm active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                isCompactMobileStrip ? 'px-2.5 py-1.5 text-[11px]' : 'px-4 py-2.5 text-xs'
              } ${isVerticalRail ? 'flex-1' : ''}`}
            >
              <span>{matchedAd.ctaLabel}</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover/cta:translate-x-0.5 group-hover/cta:-translate-y-0.5" />
            </button>
          )}

          {candidates.length > 1 && !isCompactMobileStrip && (
            <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bk-inset">
              <button
                type="button"
                onClick={() =>
                  setRotationIdx((idx) => (idx - 1 + candidates.length) % candidates.length)
                }
                aria-label="Previous sponsored ad"
                className="p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="px-1 font-mono-tabular text-[10px] text-slate-500">
                {(rotationIdx % candidates.length) + 1}/{candidates.length}
              </span>
              <button
                type="button"
                onClick={() => setRotationIdx((idx) => (idx + 1) % candidates.length)}
                aria-label="Next sponsored ad"
                className="p-2 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              title="Ad choices & reporting"
              aria-label="Ad choices and reporting"
              aria-expanded={menuOpen}
              className={`inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer ${
                isCompactMobileStrip ? 'h-7 w-7' : 'h-9 w-9'
              }`}
            >
              <Info className="h-3.5 w-3.5" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 bottom-full mb-2 w-60 rounded-xl border border-slate-200 dark:border-slate-700 bk-surface p-1.5 shadow-xl z-30 text-xs"
              >
                <div className="px-2.5 py-2 border-b border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
                  <p className="font-semibold text-slate-800 dark:text-slate-200">
                    Why this sponsored ad?
                  </p>
                  <p>
                    Matches {matchedAd.targetVertical === 'all' ? 'all categories' : matchedAd.targetVertical.replace('_', ' ')} ·{' '}
                    {geoDisplay || matchedAd.countryCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    hideAdLocally(matchedAd.id);
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                  Hide this ad
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    openReportModal({
                      targetType: linkedListing ? 'listing' : 'service',
                      targetId: linkedListing?.id || matchedAd.id,
                      targetTitle: matchedAd.title,
                      targetOwnerId: matchedAd.ownerId,
                      subtitle: `Sponsored by ${matchedAd.sponsorName}`,
                    });
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                >
                  <Flag className="h-3.5 w-3.5" />
                  Report this ad
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    toggleShowAds();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <EyeOff className="h-3.5 w-3.5 text-slate-400" />
                  Pause all sponsored ads
                </button>
                {onOpenCreateAd && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenCreateAd();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-semibold bk-primary-soft hover:opacity-90 cursor-pointer"
                  >
                    <Megaphone className="h-3.5 w-3.5" />
                    Promote your listing
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </motion.div>

      {candidates.length > 1 && !isCompactMobileStrip && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden rounded-b-2xl bg-slate-200/60 dark:bg-slate-800/70"
        >
          <div
            key={`${matchedAd.id}-${rotationIdx}`}
            style={{ backgroundColor: accentColor }}
            className={`h-full w-full bk-ad-progress ${
              isPaused || menuOpen ? 'bk-ad-progress-paused' : ''
            }`}
          />
        </div>
      )}
    </motion.aside>
  );
};

interface DynamicAdZoneProps {
  pageLocation: AdPageLocation;
  activeVertical: MarketplaceVertical | 'all';
  onSelectListing?: (listing: Listing) => void;
  onOpenShop?: (target: { shopId?: string; shopUsername?: string; ownerId?: string }) => void;
  onOpenCreateAd?: () => void;
  className?: string;
}

/**
 * Renders every active Admin-configured AdSpace registered at a specific page location.
 */
export const DynamicAdZone: React.FC<DynamicAdZoneProps> = ({
  pageLocation,
  activeVertical,
  onSelectListing,
  onOpenShop,
  onOpenCreateAd,
  className = '',
}) => {
  const { adSpaces, showAds, isFeatureEnabled } = useBikay();
  const adsEnabled = isFeatureEnabled('sponsored_ads');

  const matchingSpaces = useMemo(
    () =>
      adSpaces
        .filter((sp) => sp.active && sp.pageLocation === pageLocation)
        .sort((a, b) => b.priority - a.priority),
    [adSpaces, pageLocation]
  );

  if (!showAds || !adsEnabled || matchingSpaces.length === 0) return null;

  return (
    <div className={`space-y-3 ${className}`}>
      {matchingSpaces.map((space) => (
        <AdBannerSlot
          key={space.id}
          placement={space.placement}
          activeVertical={activeVertical}
          spaceId={space.id}
          spaceName={space.name}
          adSizeOverride={space.adSize}
          allowedFormats={space.allowedFormats}
          onSelectListing={onSelectListing}
          onOpenShop={onOpenShop}
          onOpenCreateAd={onOpenCreateAd}
        />
      ))}
    </div>
  );
};
