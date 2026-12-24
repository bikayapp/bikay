import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Film,
  Flag,
  MapPin,
  Megaphone,
  SkipForward,
  Store,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';
import { toSafeExternalUrl } from '../lib/urlSafety';
import { formatCurrency } from '../data/localization';
import { useBikay } from '../context/BikayContext';
import type { Advertisement, Listing, MarketplaceVertical } from '../types/marketplace';

interface InterstitialAdOverlayProps {
  activeVertical: MarketplaceVertical | 'all';
  previewAd?: Advertisement | null;
  onClosePreview?: () => void;
  onSelectListing?: (listing: Listing) => void;
  onOpenShop?: (target: { shopId?: string; shopUsername?: string; ownerId?: string }) => void;
  onOpenCreateAd?: () => void;
}

const SESSION_KEY = 'bikay_interstitial_shown_v1';

/**
 * International-Standard Popup Overlay & Full-Page Interstitial Ad Runner with Skip Countdown,
 * Report Ad action, Mute/Unmute video control, copyable promo codes, and Zero-Broken-Image fallback.
 */
export const InterstitialAdOverlay: React.FC<InterstitialAdOverlayProps> = ({
  activeVertical,
  previewAd = null,
  onClosePreview,
  onSelectListing,
  onOpenShop,
  onOpenCreateAd,
}) => {
  const {
    advertisements,
    adSpaces,
    listings,
    recentlyViewedIds,
    currency,
    showAds,
    dataSaverMode,
    trackAdEvent,
    openReportModal,
    homeCountry,
    showToast,
    isFeatureEnabled,
  } = useBikay();

  const popupAdsEnabled = isFeatureEnabled('popup_interstitial_ads');
  const [autoAd, setAutoAd] = useState<Advertisement | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);
  const [videoMuted, setVideoMuted] = useState(true);
  const [copiedPromo, setCopiedPromo] = useState(false);
  const lastTrackedOverlayIdRef = useRef<string | null>(null);

  const activeTakeoverAd = previewAd || autoAd;

  const hasBrowsingIntent = useMemo(() => {
    if (recentlyViewedIds.length >= 2) return true;
    try {
      const count = Number(window.sessionStorage.getItem('bikay_browse_count') || '0');
      return Number.isFinite(count) && count >= 3;
    } catch {
      return false;
    }
  }, [recentlyViewedIds.length]);

  const autoCandidate = useMemo(() => {
    if (!showAds || !popupAdsEnabled || previewAd || !hasBrowsingIntent) return null;

    const activeOverlaySpaces = adSpaces.filter(
      (sp) =>
        sp.active &&
        (sp.pageLocation === 'interstitial_skip' || sp.pageLocation === 'popup_overlay')
    );
    if (activeOverlaySpaces.length === 0) return null;

    const spaceMap = new Map(activeOverlaySpaces.map((sp) => [sp.id, sp]));
    const matching = advertisements.filter((ad) => {
      if (ad.status !== 'active') return false;
      if (
        activeVertical !== 'all' &&
        ad.targetVertical !== 'all' &&
        ad.targetVertical !== activeVertical
      ) {
        return false;
      }
      if (ad.spaceId && spaceMap.has(ad.spaceId)) return true;
      return ad.placement === 'full_page_interstitial' || ad.placement === 'popup_modal';
    });

    if (matching.length === 0) return null;
    return matching[0];
  }, [
    showAds,
    popupAdsEnabled,
    previewAd,
    hasBrowsingIntent,
    adSpaces,
    advertisements,
    activeVertical,
  ]);

  // Schedule auto interstitial/popup once per browser session after browsing intent is established
  useEffect(() => {
    if (previewAd || !autoCandidate || !hasBrowsingIntent) return;
    try {
      if (window.sessionStorage.getItem(SESSION_KEY) === '1') {
        return;
      }
    } catch {
      // ignore storage failure
    }

    const timer = window.setTimeout(() => {
      setAutoAd(autoCandidate);
      try {
        window.sessionStorage.setItem(SESSION_KEY, '1');
      } catch {
        // ignore
      }
    }, 3500);

    return () => window.clearTimeout(timer);
  }, [previewAd, autoCandidate, hasBrowsingIntent]);

  // Initialize skip countdown once per shown overlay ad
  const activeTakeoverAdId = activeTakeoverAd?.id ?? null;
  useEffect(() => {
    if (!activeTakeoverAdId || !activeTakeoverAd) {
      lastTrackedOverlayIdRef.current = null;
      return;
    }
    if (lastTrackedOverlayIdRef.current === activeTakeoverAdId) return;
    lastTrackedOverlayIdRef.current = activeTakeoverAdId;

    setImgFailed(false);
    setCopiedPromo(false);
    void trackAdEvent(activeTakeoverAdId, 'impression');

    const matchingSpace = activeTakeoverAd.spaceId
      ? adSpaces.find((s) => s.id === activeTakeoverAd.spaceId)
      : adSpaces.find(
          (s) =>
            (activeTakeoverAd.placement === 'full_page_interstitial' &&
              s.pageLocation === 'interstitial_skip') ||
            (activeTakeoverAd.placement === 'popup_modal' && s.pageLocation === 'popup_overlay')
        );

    const initialSec =
      typeof activeTakeoverAd.skipAfterSec === 'number'
        ? activeTakeoverAd.skipAfterSec
        : matchingSpace?.skipAfterSec ??
          (activeTakeoverAd.placement === 'full_page_interstitial' ? 5 : 3);

    setCountdown(Math.max(0, Math.min(30, previewAd ? Math.min(2, initialSec) : initialSec)));
  }, [activeTakeoverAdId, activeTakeoverAd, previewAd, adSpaces, trackAdEvent]);

  useEffect(() => {
    if (!activeTakeoverAd || countdown <= 0) return;
    const interval = window.setInterval(() => {
      setCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [activeTakeoverAd, countdown]);

  if (!activeTakeoverAd) return null;

  const isFullPage =
    activeTakeoverAd.placement === 'full_page_interstitial' ||
    activeTakeoverAd.adSize === 'full_page_interstitial';
  const format = activeTakeoverAd.adFormat || 'picture';
  const accentColor = activeTakeoverAd.accentColor || '#0D4A47';
  const linkedListing = activeTakeoverAd.linkedListingId
    ? listings.find((l) => l.id === activeTakeoverAd.linkedListingId) || null
    : null;
  const canSkip = countdown <= 0;

  const dismissTakeover = () => {
    if (previewAd && onClosePreview) {
      onClosePreview();
    } else {
      setAutoAd(null);
    }
  };

  const handleClose = () => {
    if (!canSkip) return;
    dismissTakeover();
  };

  const shopMatch = activeTakeoverAd.targetUrl?.trim().match(/(?:^|\/|\?|&)shop=([^&#]+)/i);
  const resolvedShopTarget = shopMatch?.[1]
    ? (() => {
        const clean = decodeURIComponent(shopMatch[1]).trim().replace(/^@+/, '').toLowerCase();
        return clean.startsWith('shop_') ? { shopId: clean } : { shopUsername: clean };
      })()
    : null;
  const listingMatch = activeTakeoverAd.targetUrl?.trim().match(/(?:^|\/|\?|&)listing=([^&#]+)/i);
  const effectiveLinkedListing =
    linkedListing ||
    (listingMatch?.[1]
      ? listings.find((l) => l.id === decodeURIComponent(listingMatch[1]).trim()) || null
      : null);

  const safeExternalCtaUrl = toSafeExternalUrl(activeTakeoverAd.targetUrl);
  const isExternalCta =
    !effectiveLinkedListing &&
    !resolvedShopTarget &&
    activeTakeoverAd.targetUrl !== '#promote' &&
    Boolean(safeExternalCtaUrl);

  const handleCta = () => {
    void trackAdEvent(activeTakeoverAd.id, 'click');
    dismissTakeover();

    if (activeTakeoverAd.targetUrl === '#promote' && onOpenCreateAd) {
      onOpenCreateAd();
      return;
    }
    if (effectiveLinkedListing && onSelectListing) {
      onSelectListing(effectiveLinkedListing);
      return;
    }
    if (resolvedShopTarget && onOpenShop) {
      onOpenShop(resolvedShopTarget);
      return;
    }
    if (onOpenCreateAd) {
      onOpenCreateAd();
    } else {
      showToast(`Opened offer by ${activeTakeoverAd.sponsorName}`);
    }
  };

  const handleCopyPromo = async () => {
    if (!activeTakeoverAd.promoBadge) return;
    try {
      await navigator.clipboard.writeText(activeTakeoverAd.promoBadge);
      setCopiedPromo(true);
      showToast(`Copied offer code "${activeTakeoverAd.promoBadge}"`);
      window.setTimeout(() => setCopiedPromo(false), 2000);
    } catch {
      showToast(`Offer: ${activeTakeoverAd.promoBadge}`);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Sponsored showcase: ${activeTakeoverAd.title}`}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md ${
        isFullPage ? 'p-0 sm:p-6' : 'p-4'
      }`}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2 }}
        className={`relative flex flex-col overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C1B] shadow-2xl ${
          isFullPage
            ? 'h-full w-full sm:max-w-4xl sm:h-auto sm:max-h-[90dvh] sm:rounded-3xl'
            : 'w-full max-w-lg rounded-3xl max-h-[90dvh]'
        }`}
      >
        {/* Top Control Bar with Mandatory Countdown / Skip & Report Button */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-[#F8F9F8] dark:bg-[#0B1211] px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-2 text-xs font-mono-tabular text-slate-600 dark:text-slate-300 min-w-0">
            <span className="font-semibold text-[#C93B1C] dark:text-[#FF7D61] whitespace-nowrap">
              {isFullPage ? 'Full-Page Ad' : 'Sponsored Popup'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{activeTakeoverAd.sponsorName}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                dismissTakeover();
                openReportModal({
                  targetType: linkedListing ? 'listing' : 'service',
                  targetId: linkedListing?.id || activeTakeoverAd.id,
                  targetTitle: activeTakeoverAd.title,
                  targetOwnerId: activeTakeoverAd.ownerId,
                  subtitle: `Sponsored by ${activeTakeoverAd.sponsorName}`,
                });
              }}
              aria-label="Report this ad"
              title="Report this ad"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-500 cursor-pointer"
            >
              <Flag className="h-3.5 w-3.5" />
            </button>

            {!canSkip ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-1.5 font-mono-tabular text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                <Clock className="h-3.5 w-3.5 text-[#FF5A36]" />
                Skip in {countdown}s
              </span>
            ) : (
              <button
                type="button"
                onClick={handleClose}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-white px-3.5 py-1.5 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                <SkipForward className="h-3.5 w-3.5" />
                <span>Skip Ad</span>
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Multi-Format Creative Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-8 space-y-5">
          {format === 'video' && activeTakeoverAd.videoUrl ? (
            <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-black">
              <video
                src={activeTakeoverAd.videoUrl}
                poster={activeTakeoverAd.imageUrl}
                autoPlay={!dataSaverMode}
                muted={videoMuted}
                loop
                playsInline
                controls
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 rounded-lg bg-black/75 px-2 py-1 text-[11px] font-semibold text-white">
                  <Film className="h-3 w-3" />
                  Video Spotlight
                </span>
                <button
                  type="button"
                  onClick={() => setVideoMuted((m) => !m)}
                  aria-label={videoMuted ? 'Unmute video' : 'Mute video'}
                  className="pointer-events-auto inline-flex h-8 w-8 items-center justify-center rounded-lg bg-black/75 text-white hover:bg-black cursor-pointer"
                >
                  {videoMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
              </div>
            </div>
          ) : activeTakeoverAd.imageUrl && !imgFailed ? (
            <div className="aspect-[16/9] w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
              <img
                src={activeTakeoverAd.imageUrl}
                alt={activeTakeoverAd.title}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <div
              style={{
                background: `linear-gradient(135deg, ${accentColor}22 0%, rgba(255,90,54,0.16) 100%)`,
              }}
              className="flex h-36 w-full items-center justify-center rounded-2xl border border-slate-200 dark:border-slate-800"
            >
              {format === 'future_interactive' ? (
                <Zap className="h-12 w-12" style={{ color: accentColor }} />
              ) : format === 'product_ad' ? (
                <Store className="h-12 w-12" style={{ color: accentColor }} />
              ) : (
                <Megaphone className="h-12 w-12" style={{ color: accentColor }} />
              )}
            </div>
          )}

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
              <span>
                {activeTakeoverAd.targetCity ||
                  activeTakeoverAd.locationLabel ||
                  `${homeCountry.name} Market`}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {activeTakeoverAd.targetVertical === 'all'
                  ? 'All Categories'
                  : activeTakeoverAd.targetVertical.replace('_', ' ')}
              </span>
              {activeTakeoverAd.promoBadge && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => void handleCopyPromo()}
                    className="inline-flex items-center gap-1 font-semibold text-[#C93B1C] dark:text-[#FF7D61] hover:underline cursor-pointer"
                  >
                    {copiedPromo ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    Offer: {activeTakeoverAd.promoBadge}
                  </button>
                </>
              )}
              {linkedListing && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#0D4A47] dark:text-emerald-300">
                    <MapPin className="h-3 w-3 text-[#FF5A36]" />
                    {linkedListing.city}, {linkedListing.state}
                  </span>
                </>
              )}
            </div>

            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white leading-tight">
              {activeTakeoverAd.title}
            </h2>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {activeTakeoverAd.tagline}
            </p>

            {activeTakeoverAd.textHighlights && activeTakeoverAd.textHighlights.length > 0 && (
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 pt-2">
                {activeTakeoverAd.textHighlights.map((hl) => (
                  <li
                    key={hl}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8F9F8] dark:bg-[#0B1211] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
                  >
                    <CheckCircle2 className="h-4 w-4 text-[#0D4A47] dark:text-emerald-400 shrink-0" />
                    <span>{hl}</span>
                  </li>
                ))}
              </ul>
            )}

            {linkedListing && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8F9F8] dark:bg-[#0B1211] p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {linkedListing.storeName || linkedListing.sellerName}
                  </p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {linkedListing.title}
                  </p>
                </div>
                <p className="font-mono-tabular text-lg font-bold text-[#0D4A47] dark:text-emerald-300">
                  {formatCurrency(linkedListing.price, linkedListing.currency, currency)}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 bg-[#F8F9F8] dark:bg-[#0B1211] px-5 sm:px-8 py-4">
          {onOpenCreateAd ? (
            <button
              type="button"
              onClick={() => {
                dismissTakeover();
                onOpenCreateAd();
              }}
              className="text-xs font-semibold text-[#0D4A47] dark:text-emerald-300 hover:underline cursor-pointer"
            >
              Advertise your store or post here →
            </button>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Sponsored by {activeTakeoverAd.sponsorName}
            </span>
          )}

          <div className="flex items-center gap-2.5 ml-auto">
            {canSkip && (
              <button
                type="button"
                onClick={handleClose}
                className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Continue to Bikay
              </button>
            )}
            {isExternalCta && safeExternalCtaUrl ? (
              <a
                href={safeExternalCtaUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  void trackAdEvent(activeTakeoverAd.id, 'click');
                  dismissTakeover();
                }}
                style={{ backgroundColor: accentColor }}
                className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:opacity-90 cursor-pointer"
              >
                <span>{activeTakeoverAd.ctaLabel}</span>
                <ArrowUpRight className="h-4 w-4" />
              </a>
            ) : (
              <button
                type="button"
                onClick={handleCta}
                style={{ backgroundColor: accentColor }}
                className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:opacity-90 cursor-pointer"
              >
                <span>{activeTakeoverAd.ctaLabel}</span>
                <ArrowUpRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
