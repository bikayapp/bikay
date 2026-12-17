import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Clock,
  Copy,
  ExternalLink,
  Flag,
  Loader2,
  MapPin,
  Package,
  Phone,
  QrCode,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Star,
  Store,
  Truck,
  UserCheck,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import { formatCurrency } from '../data/localization';
import { getWorldCountry } from '../data/worldLocations';
import { useBikay } from '../context/BikayContext';
import type { Listing, ListingMode, MarketplaceVertical, UserPublic } from '../types/marketplace';
import { ListingVisual } from './ListingVisual';
import {
  PresenceStatusBadge,
  ProfileAvatar,
  ProfileCoverBackdrop,
  evaluateLivePresence,
} from './ProfileMediaVisuals';
import { SOCIAL_PLATFORMS, SocialMediaLinksBar } from './SocialMediaIcons';
import { StoreQrModal } from './StoreQrModal';
import { VerificationTicksBadge } from './VerificationTicksBadge';

interface PublicUserProfileModalProps {
  userId: string;
  fallback?: {
    displayName?: string;
    verified?: boolean;
    countryCode?: string;
  };
  onClose: () => void;
  onSelectListing: (listing: Listing) => void;
}

/**
 * Mutual Public Storefront & Member Profile Modal:
 * Allows any buyer, seller, or admin to explore another member's storefront,
 * trust rating distribution, verified KYC/phone badges, delivery rates,
 * searchable inventory with instant Add-to-Cart for COD store items, and buyer reviews.
 */
export const PublicUserProfileModal: React.FC<PublicUserProfileModalProps> = ({
  userId,
  fallback,
  onClose,
  onSelectListing,
}) => {
  const {
    user,
    listings,
    reviews,
    currency,
    reportedListingIds,
    followedSellerIds,
    toggleFollowSeller,
    getPublicProfile,
    subscribeToUserPresence,
    subscriptionPlans,
    isFeatureEnabled,
    dataSaverMode,
    language,
    cartCount,
    addToCart,
    setShowCartDrawer,
    openReportModal,
    showToast,
  } = useBikay();

  const reviewsFeatureEnabled = isFeatureEnabled('seller_reviews');
  const abuseReportingEnabled = isFeatureEnabled('abuse_reporting');
  const realEstateEnabled = isFeatureEnabled('real_estate_hub');
  const autoEnabled = isFeatureEnabled('auto_vehicles_hub');
  const storeCodFeatureEnabled = isFeatureEnabled('storefront_cod');

  const [profile, setProfile] = useState<UserPublic | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'listings' | 'reviews'>('listings');
  const [verticalFilter, setVerticalFilter] = useState<MarketplaceVertical | 'all'>('all');
  const [modeFilter, setModeFilter] = useState<'all' | ListingMode>('all');
  const [storeSearch, setStoreSearch] = useState('');
  const [showQrModal, setShowQrModal] = useState(false);
  const [showFullAbout, setShowFullAbout] = useState(false);
  const [showDataSaverVideo, setShowDataSaverVideo] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setShowFullAbout(false);
    setShowDataSaverVideo(false);

    void getPublicProfile(userId, fallback).then((resolved) => {
      if (active) {
        setProfile((prev) => prev || resolved);
        setLoading(false);
      }
    });

    const unsubPresence = subscribeToUserPresence(userId, (liveProfile) => {
      if (active && liveProfile) {
        setProfile(liveProfile);
        setLoading(false);
      }
    });

    return () => {
      active = false;
      unsubPresence();
    };
  }, [userId, fallback, getPublicProfile, subscribeToUserPresence]);

  const isOwnProfile = Boolean(user && user.uid === userId);
  const isFollowed = followedSellerIds.includes(userId);

  const allMemberListings = useMemo(
    () => listings.filter((l) => l.sellerId === userId && !reportedListingIds.includes(l.id)),
    [listings, userId, reportedListingIds]
  );

  const memberListings = useMemo(() => {
    const q = storeSearch.trim().toLowerCase();
    return allMemberListings.filter((l) => {
      if (verticalFilter !== 'all' && l.vertical !== verticalFilter) return false;
      const m: ListingMode = l.listingMode === 'store_product' ? 'store_product' : 'classified_ad';
      if (modeFilter !== 'all' && m !== modeFilter) return false;
      if (q && !`${l.title} ${l.category} ${l.city}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allMemberListings, verticalFilter, modeFilter, storeSearch]);

  const storeProductsCount = useMemo(
    () => allMemberListings.filter((l) => l.listingMode === 'store_product').length,
    [allMemberListings]
  );

  const memberReviews = useMemo(
    () => reviews.filter((r) => r.sellerId === userId),
    [reviews, userId]
  );

  const computedRating = useMemo(() => {
    if (memberReviews.length > 0) {
      const total = memberReviews.reduce((acc, r) => acc + r.rating, 0);
      return Math.round((total / memberReviews.length) * 10) / 10;
    }
    return profile?.ratingAvg || 0;
  }, [memberReviews, profile?.ratingAvg]);

  const ratingBreakdown = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of memberReviews) {
      const bucket = Math.max(1, Math.min(5, Math.round(r.rating)));
      counts[bucket] += 1;
    }
    const total = memberReviews.length;
    return [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: counts[stars],
      pct: total > 0 ? Math.round((counts[stars] / total) * 100) : 0,
    }));
  }, [memberReviews]);

  const countryInfo = getWorldCountry(profile?.countryCode || fallback?.countryCode || 'US');
  const displayName = profile?.displayName || fallback?.displayName || 'Bikay Member';
  const isVerified = profile?.verificationStatus === 'verified';
  const presenceState = evaluateLivePresence(profile);
  const locationLevel = profile?.privacySettings?.showLocationLevel || 'full';
  const formattedLocation = useMemo(() => {
    if (locationLevel === 'country_only') return countryInfo.name;
    if (locationLevel === 'city_only') {
      return [profile?.city, profile?.state, countryInfo.name].filter(Boolean).join(', ');
    }
    return [profile?.island, profile?.village, profile?.city, profile?.state, countryInfo.name]
      .filter(Boolean)
      .join(', ');
  }, [locationLevel, profile?.island, profile?.village, profile?.city, profile?.state, countryInfo.name]);

  const hasVisibleSocialLinks = useMemo(() => {
    if (profile?.privacySettings?.showSocialLinks === false) return false;
    if (!profile?.socialLinks) return false;
    return SOCIAL_PLATFORMS.some((plat) => Boolean(profile.socialLinks?.[plat.id]?.trim()));
  }, [profile?.privacySettings?.showSocialLinks, profile?.socialLinks]);

  const storefrontShareUrl = useMemo(() => {
    return `${window.location.origin}/?${
      profile?.username
        ? `store=${encodeURIComponent(profile.username)}`
        : `seller=${encodeURIComponent(userId)}`
    }`;
  }, [profile?.username, userId]);

  const handleShareProfile = async () => {
    const summary = `${profile?.storeName || displayName} on Bikay (${countryInfo.name}) · ${
      isVerified ? 'Verified Seller' : 'Member'
    } · ${allMemberListings.length} active listings`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${profile?.storeName || displayName} · Bikay`,
          text: summary,
          url: storefrontShareUrl,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(storefrontShareUrl);
      showToast('Shareable store & profile link copied to clipboard');
    } catch {
      showToast('Share link ready');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Public profile of ${displayName}`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bk-surface max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-t-3xl sm:rounded-[var(--bk-radius-card)] border border-slate-200 dark:border-slate-800 shadow-2xl"
      >
        {/* Sticky Top Bar with Mobile Back */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bk-bar-surface px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back"
              className="bk-control inline-flex h-9 items-center gap-1 border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="sm:hidden">Back</span>
            </button>
            <div className="min-w-0">
              <p className="truncate font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {isOwnProfile
                  ? 'My Public Profile Preview'
                  : profile?.hasStore && profile.storeName
                    ? profile.storeName
                    : `${displayName}'s Profile`}
              </p>
              {profile?.username && (
                <p className="truncate font-mono-tabular text-[11px] bk-primary-text">
                  @{profile.username}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {cartCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setShowCartDrawer(true);
                }}
                className="bk-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer min-h-[38px]"
              >
                <ShoppingBag className="h-3.5 w-3.5 bk-accent-text" />
                <span>Cart ({cartCount})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="bk-control inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[38px]"
            >
              <QrCode className="h-3.5 w-3.5 bk-accent-text" />
              <span className="hidden sm:inline">QR Poster</span>
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                `Browse ${profile?.storeName || displayName}'s Bikay profile & listings: ${storefrontShareUrl}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="bk-control inline-flex items-center gap-1.5 border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 min-h-[38px]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={() => void handleShareProfile()}
              className="bk-control inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[38px]"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Share</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close member profile"
              className="bk-control flex h-9 w-9 items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {loading && !profile ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <Loader2 className="h-7 w-7 animate-spin bk-primary-text" />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Loading member storefront &amp; ratings...
            </p>
          </div>
        ) : (
          <div className="p-5 sm:p-6 space-y-6">
            {/* Member & Storefront Hero with Animated Cover, Avatar, Bio, Video & Social Links */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bk-inset">
              <ProfileCoverBackdrop
                coverUrl={profile?.coverUrl}
                coverFocus={profile?.coverFocus}
                coverAnimation={profile?.coverAnimation}
                dataSaverMode={dataSaverMode}
                heightClass="h-36 sm:h-48"
              >
                <div className="relative z-10 flex h-full items-start justify-between p-3.5 sm:p-5">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-black/50 backdrop-blur-md px-2.5 py-1 text-[11px] font-semibold text-white">
                    <MapPin className="h-3 w-3 text-emerald-300" />
                    <span>{countryInfo.name}</span>
                  </span>
                  {profile?.hasStore && profile.storeCodEnabled && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/90 backdrop-blur-md px-2.5 py-1 text-[11px] font-semibold text-white">
                      <Truck className="h-3 w-3" />
                      <span>COD Store</span>
                    </span>
                  )}
                </div>
              </ProfileCoverBackdrop>

              <div className="p-4 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4 relative z-10">
                  <div className="flex flex-col sm:flex-row sm:items-end gap-3 sm:gap-4 min-w-0">
                    <div className="-mt-14 sm:-mt-16 shrink-0 self-start sm:self-auto">
                      <ProfileAvatar
                        src={profile?.avatarUrl}
                        name={displayName}
                        styleMode={profile?.avatarStyle}
                        fitMode={profile?.avatarFit}
                        sizeClass="h-20 w-20 sm:h-24 sm:w-24"
                        roundedClass="rounded-2xl"
                        isOnline={presenceState.isOnlineNow}
                        showPresenceDot={!presenceState.hiddenByPrivacy}
                      />
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                          {displayName}
                        </h2>
                        {profile?.username && (
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(storefrontShareUrl);
                              showToast(`Copied storefront link (@${profile.username})`);
                            }}
                            className="font-mono-tabular text-xs font-semibold bk-primary-text hover:underline cursor-pointer"
                            title="Copy storefront link"
                          >
                            @{profile.username}
                          </button>
                        )}
                        <VerificationTicksBadge
                          grantedTicks={profile?.grantedTicks}
                          legacyVerified={isVerified}
                          teamRoleTitle={profile?.teamRoleTitle}
                          subscriptionTier={profile?.subscriptionTier}
                          showLabels
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <PresenceStatusBadge profile={profile} language={language} size="sm" />
                        <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                          <MapPin className="h-3.5 w-3.5 bk-accent-text shrink-0" />
                          <span>{formattedLocation}</span>
                        </span>
                      </div>

                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                        <span>
                          {subscriptionPlans.find((p) => p.id === (profile?.subscriptionTier || 'free'))
                            ?.name || 'Free Starter'}
                        </span>
                        {profile?.phoneVerified && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-sans font-semibold bk-primary-text">
                              <Phone className="h-3 w-3" /> Phone Verified
                            </span>
                          </>
                        )}
                        {typeof profile?.avgResponseMinutes === 'number' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-sans font-semibold text-emerald-700 dark:text-emerald-300">
                              <Clock className="h-3 w-3" /> ~{profile.avgResponseMinutes}m reply
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(userId);
                            showToast('Member ID copied');
                          }}
                          className="inline-flex items-center gap-1 underline hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                        >
                          ID {userId.slice(0, 10)}
                          <Copy className="h-2.5 w-2.5" />
                        </button>
                      </p>
                    </div>
                  </div>

                  {!isOwnProfile && (
                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => toggleFollowSeller(userId, displayName)}
                        className={`bk-control inline-flex items-center gap-1.5 border px-4 py-2 text-xs font-semibold cursor-pointer transition-colors min-h-[42px] ${
                          isFollowed
                            ? 'bk-btn-primary border-transparent'
                            : 'border-slate-300 dark:border-slate-700 bk-surface text-slate-800 dark:text-slate-100 bk-hover-primary'
                        }`}
                      >
                        {isFollowed ? (
                          <>
                            <UserCheck className="h-4 w-4" />
                            <span>Following Seller</span>
                          </>
                        ) : (
                          <>
                            <UserPlus className="h-4 w-4" />
                            <span>Follow Seller</span>
                          </>
                        )}
                      </button>
                      {abuseReportingEnabled && (
                        <button
                          type="button"
                          onClick={() =>
                            openReportModal({
                              targetType: profile?.hasStore ? 'service' : 'profile',
                              targetId: userId,
                              targetTitle: profile?.storeName || displayName,
                              targetOwnerId: userId,
                              subtitle: countryInfo.name,
                            })
                          }
                          className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 bk-surface px-3.5 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer whitespace-nowrap shrink-0 min-h-[42px]"
                        >
                          <Flag className="h-3.5 w-3.5" />
                          <span>{profile?.hasStore ? 'Report Store' : 'Report'}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {profile?.hasStore && profile.storeName && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bk-surface px-4 py-3">
                    <div className="min-w-0">
                      <p className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold bk-primary-text">
                        <Store className="h-4 w-4 bk-accent-text shrink-0" />
                        {profile.storeName}
                      </p>
                      {profile.storeTagline && (
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                          {profile.storeTagline}
                        </p>
                      )}
                    </div>
                    <div className="space-y-0.5 text-right">
                      {profile.storeCodEnabled && (
                        <span className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-semibold bk-primary-text">
                          <Truck className="h-3.5 w-3.5 bk-accent-text" />
                          Cash on Delivery (COD)
                        </span>
                      )}
                      {(typeof profile.localDeliveryFee === 'number' ||
                        typeof profile.nationalDeliveryFee === 'number') && (
                        <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                          {typeof profile.localDeliveryFee === 'number' &&
                            `Local: ${formatCurrency(
                              profile.localDeliveryFee,
                              profile.preferredCurrency || countryInfo.currency,
                              currency
                            )}`}
                          {typeof profile.localDeliveryFee === 'number' &&
                            typeof profile.nationalDeliveryFee === 'number' &&
                            ' · '}
                          {typeof profile.nationalDeliveryFee === 'number' &&
                            `Nationwide: ${formatCurrency(
                              profile.nationalDeliveryFee,
                              profile.preferredCurrency || countryInfo.currency,
                              currency
                            )}`}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Short Bio & About Section on User Products / Storefront */}
                {(profile?.bio || profile?.about) && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-surface p-3.5 sm:p-4 space-y-2">
                    {profile?.bio && (
                      <p className="text-xs sm:text-sm font-medium leading-relaxed text-slate-800 dark:text-slate-100">
                        {profile.bio}
                      </p>
                    )}
                    {profile?.about && (
                      <div className={profile.bio ? 'border-t border-slate-100 dark:border-slate-800 pt-2' : ''}>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
                          About {profile.storeName || displayName}
                        </p>
                        <p className="whitespace-pre-line text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {showFullAbout || profile.about.length <= 180
                            ? profile.about
                            : `${profile.about.slice(0, 180).trim()}...`}
                        </p>
                        {profile.about.length > 180 && (
                          <button
                            type="button"
                            onClick={() => setShowFullAbout((v) => !v)}
                            className="mt-1 text-[11px] font-semibold bk-primary-text hover:underline cursor-pointer"
                          >
                            {showFullAbout ? 'Show less' : 'Read full about'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Short 10-15s Profile Intro Video */}
                {profile?.profileVideoUrl && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-surface p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                        <Video className="h-3.5 w-3.5 bk-accent-text" />
                        <span>Intro Video (10–15s)</span>
                      </span>
                      {dataSaverMode && !showDataSaverVideo && (
                        <button
                          type="button"
                          onClick={() => setShowDataSaverVideo(true)}
                          className="bk-control border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold bk-primary-text cursor-pointer"
                        >
                          Load video
                        </button>
                      )}
                    </div>
                    {(!dataSaverMode || showDataSaverVideo) && (
                      <div className="overflow-hidden rounded-lg bg-black aspect-video max-h-64 w-full">
                        <video
                          src={profile.profileVideoUrl}
                          controls
                          playsInline
                          muted
                          loop
                          preload="metadata"
                          className="h-full w-full object-contain"
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Social Media Accounts with Brand Icons */}
                {hasVisibleSocialLinks && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                      Connect on Social Media
                    </p>
                    <SocialMediaLinksBar socialLinks={profile?.socialLinks} showLabels compact />
                  </div>
                )}

                {/* 4-Metric Trust Scorecard */}
                <div className="grid grid-cols-2 gap-3 border-t border-slate-200 dark:border-slate-800 pt-4 sm:grid-cols-4">
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Trust Rating</p>
                    <p className="mt-0.5 inline-flex items-center gap-1 font-mono-tabular text-base font-bold text-slate-900 dark:text-white">
                      <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                      {computedRating > 0 ? computedRating.toFixed(1) : 'New'}
                      {memberReviews.length > 0 && (
                        <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                          ({memberReviews.length})
                        </span>
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Completed Sales</p>
                    <p className="mt-0.5 font-mono-tabular text-base font-bold bk-primary-text">
                      {profile?.completedSales || 0}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Store &amp; Ads</p>
                    <p className="mt-0.5 font-mono-tabular text-base font-bold text-slate-900 dark:text-white">
                      {allMemberListings.length}
                      {storeProductsCount > 0 && (
                        <span className="ml-1 text-[11px] font-normal text-slate-500 dark:text-slate-400">
                          ({storeProductsCount} COD)
                        </span>
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Marketplace</p>
                    <p className="mt-0.5 font-mono-tabular text-base font-bold bk-accent-text">
                      {countryInfo.name}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Section Tabs + Storefront Search & Filters */}
            <div className="space-y-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTab('listings')}
                    className={`bk-control inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer min-h-[40px] ${
                      tab === 'listings'
                        ? 'bk-btn-primary'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <Package className="h-3.5 w-3.5" />
                    <span>Storefront ({allMemberListings.length})</span>
                  </button>
                  {reviewsFeatureEnabled && (
                    <button
                      type="button"
                      onClick={() => setTab('reviews')}
                      className={`bk-control inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer min-h-[40px] ${
                        tab === 'reviews'
                          ? 'bk-btn-primary'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <Award className="h-3.5 w-3.5" />
                      <span>Verified Reviews ({memberReviews.length})</span>
                    </button>
                  )}
                </div>

                {tab === 'listings' && allMemberListings.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={modeFilter}
                      onChange={(e) => setModeFilter(e.target.value as 'all' | ListingMode)}
                      aria-label="Filter between store products and ads"
                      className="bk-control border border-slate-300 dark:border-slate-700 bk-inset px-3 py-1.5 text-xs font-medium cursor-pointer min-h-[38px]"
                    >
                      <option value="all">Store &amp; Ads</option>
                      <option value="store_product">Store Products (COD)</option>
                      <option value="classified_ad">Classified Ads</option>
                    </select>
                    <select
                      value={verticalFilter}
                      onChange={(e) => setVerticalFilter(e.target.value as MarketplaceVertical | 'all')}
                      aria-label="Filter member listings by vertical"
                      className="bk-control border border-slate-300 dark:border-slate-700 bk-inset px-3 py-1.5 text-xs font-medium cursor-pointer min-h-[38px]"
                    >
                      <option value="all">All Verticals</option>
                      <option value="products">Products &amp; Goods</option>
                      {realEstateEnabled && <option value="real_estate">Real Estate</option>}
                      {autoEnabled && <option value="auto">Auto &amp; Vehicles</option>}
                    </select>
                  </div>
                )}
              </div>

              {tab === 'listings' && allMemberListings.length > 2 && (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="search"
                    value={storeSearch}
                    onChange={(e) => setStoreSearch(e.target.value)}
                    placeholder={`Search ${profile?.storeName || displayName}'s items by title, category, or city...`}
                    className="bk-control w-full border border-slate-300 dark:border-slate-700 bk-inset pl-9 pr-3 py-2 text-xs sm:text-sm"
                  />
                </div>
              )}
            </div>

            {tab === 'listings' ? (
              memberListings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  No active listings found for {displayName} under this filter.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {memberListings.map((ad) => {
                    const canQuickCart =
                      storeCodFeatureEnabled &&
                      !isOwnProfile &&
                      ad.listingMode === 'store_product' &&
                      ad.status === 'active' &&
                      Boolean(ad.codAvailable);
                    return (
                      <div
                        key={ad.id}
                        className="bk-listing-card flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectListing(ad);
                            onClose();
                          }}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                        >
                          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-900">
                            <ListingVisual
                              imageUrls={ad.imageUrls}
                              title={ad.title}
                              category={ad.category}
                              dataSaver={dataSaverMode}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                              {ad.listingMode === 'store_product'
                                ? `Store${ad.codAvailable ? ' · COD' : ''}`
                                : 'Ad Post'}{' '}
                              · {ad.category} · {ad.city}
                            </p>
                            <p className="mt-0.5 truncate text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                              {ad.title}
                            </p>
                            <p className="mt-1 font-mono-tabular text-xs font-bold bk-primary-text">
                              {formatCurrency(ad.price, ad.currency, currency)}
                            </p>
                          </div>
                        </button>

                        {canQuickCart && (
                          <button
                            type="button"
                            onClick={() => addToCart(ad, undefined, 1)}
                            title="Add COD Store item to Cart"
                            aria-label={`Add ${ad.title} to Cart`}
                            className="bk-btn-accent inline-flex h-10 w-10 shrink-0 items-center justify-center cursor-pointer"
                          >
                            <ShoppingCart className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )
            ) : memberReviews.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500 dark:text-slate-400 space-y-1.5">
                <ShieldCheck className="mx-auto h-7 w-7 bk-primary-text" />
                <p>No written buyer reviews yet. Ratings appear after completed escrow handovers.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Real Rating Star Breakdown */}
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-4 sm:grid-cols-12 sm:items-center">
                  <div className="sm:col-span-4 text-center sm:border-r sm:border-slate-200 sm:dark:border-slate-800 sm:pr-4">
                    <p className="font-mono-tabular text-3xl font-bold text-slate-900 dark:text-white">
                      {computedRating.toFixed(1)}
                    </p>
                    <div className="mt-1 flex items-center justify-center gap-0.5 text-amber-500">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`h-3.5 w-3.5 ${
                            s <= Math.round(computedRating) ? 'fill-current' : 'opacity-25'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="mt-1 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                      {memberReviews.length} verified reviews
                    </p>
                  </div>
                  <div className="sm:col-span-8 space-y-1.5">
                    {ratingBreakdown.map((row) => (
                      <div key={row.stars} className="flex items-center gap-2 text-[11px]">
                        <span className="w-8 font-mono-tabular font-semibold text-slate-700 dark:text-slate-300">
                          {row.stars} ★
                        </span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-amber-500 transition-all"
                            style={{ width: `${row.pct}%` }}
                          />
                        </div>
                        <span className="w-8 text-right font-mono-tabular text-slate-500 dark:text-slate-400">
                          {row.count}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  {memberReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {rev.reviewerName}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono-tabular font-semibold text-amber-600 dark:text-amber-400">
                          <Star className="h-3.5 w-3.5 fill-current" />
                          {rev.rating.toFixed(1)} / 5.0
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {rev.comment}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <StoreQrModal
        isOpen={showQrModal}
        onClose={() => setShowQrModal(false)}
        storeName={profile?.storeName || displayName}
        username={profile?.username}
        sellerUid={userId}
        verified={isVerified}
        tagline={profile?.storeTagline || profile?.bio}
      />
    </div>
  );
};
