import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Bell,
  BellRing,
  Bookmark,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Flag,
  Heart,
  Info,
  Loader2,
  Lock,
  MapPin,
  Megaphone,
  MessageCircle,
  Package,
  Phone,
  QrCode,
  Repeat2,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Star,
  Store,
  ThumbsUp,
  Trash2,
  Truck,
  UserCheck,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import { toSafeExternalUrl } from '../lib/urlSafety';
import { formatCurrency } from '../data/localization';
import { countryHasIslands, getWorldCountry } from '../data/worldLocations';
import { useBikay } from '../context/BikayContext';
import type {
  Listing,
  ListingCategory,
  MarketplaceVertical,
  UserPublic,
  WallShare,
} from '../types/marketplace';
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
import {
  isUserPaidForProfileVisitAlerts,
  shouldSendProfileVisitAlert,
} from '../modules/notifications/notificationEngine';

export type ProfilePageSection =
  | 'posted_ads'
  | 'store'
  | 'shop_products'
  | 'wall_reshares'
  | 'saved_ads'
  | 'favorites'
  | 'about';

interface PublicUserProfileModalProps {
  userId: string;
  fallback?: {
    displayName?: string;
    verified?: boolean;
    countryCode?: string;
    username?: string;
  };
  onClose: () => void;
  onSelectListing: (listing: Listing) => void;
  onViewProfile?: (target: {
    userId: string;
    displayName?: string;
    verified?: boolean;
    countryCode?: string;
    username?: string;
  }) => void;
  onEditOwnProfile?: () => void;
  onOpenShop?: (target: { shopId?: string; shopUsername?: string; ownerId?: string }) => void;
  onOpenChat?: (conversationId: string) => void;
}

function formatRegistrationDate(createdAt: unknown): string {
  if (!createdAt) return 'Active member';
  try {
    let dateObj: Date | null = null;
    if (typeof (createdAt as { toDate?: () => Date }).toDate === 'function') {
      dateObj = (createdAt as { toDate: () => Date }).toDate();
    } else if (typeof (createdAt as { seconds?: number }).seconds === 'number') {
      dateObj = new Date((createdAt as { seconds: number }).seconds * 1000);
    } else if (typeof createdAt === 'number') {
      dateObj = new Date(createdAt);
    } else if (typeof createdAt === 'string') {
      dateObj = new Date(createdAt);
    }
    if (!dateObj || Number.isNaN(dateObj.getTime())) return 'Active member';
    return dateObj.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return 'Active member';
  }
}

function countWords(text?: string): number {
  if (!text) return 0;
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback for embedded iframes / older mobile browsers
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Full-Page User Profile & Storefront View:
 * Opens as a full page whenever a user profile is clicked anywhere in Bikay.
 * Includes 7 structured profile sections:
 * 1. Posted Ads
 * 2. Store
 * 3. Shop Products
 * 4. Wall Reshares
 * 5. Saved Ads
 * 6. Favorites
 * 7. About (4–5,000 word story, registration date, username change count, social icons, reviews)
 */
export const PublicUserProfilePage: React.FC<PublicUserProfileModalProps> = ({
  userId,
  fallback,
  onClose,
  onSelectListing,
  onViewProfile,
  onEditOwnProfile,
  onOpenShop,
  onOpenChat,
}) => {
  const {
    user,
    userPublic,
    listings,
    myListings,
    shops,
    reviews,
    currency,
    savedListingIds,
    toggleSaveListing,
    favoriteListingIds,
    toggleFavoriteListing,
    getListingEngagementSummary,
    toggleListingEngagement,
    getTargetSocialStats,
    toggleFollowTarget,
    toggleSubscribeTarget,
    startDirectMessage,
    myWallShares,
    reshareToWall,
    removeWallReshare,
    subscribeUserWallShares,
    reportedListingIds,
    blockedSellerIds,
    followedSellerIds,
    toggleFollowSeller,
    getPublicProfile,
    subscribeToUserPresence,
    subscriptionPlans,
    isFeatureEnabled,
    dataSaverMode,
    language,
    cartItems,
    cartCount,
    addToCart,
    setShowCartDrawer,
    openReportModal,
    openAuthModal,
    profileClaims,
    submitProfileClaim,
    createNotification,
    showToast,
  } = useBikay();

  const reviewsFeatureEnabled = isFeatureEnabled('seller_reviews');
  const abuseReportingEnabled = isFeatureEnabled('abuse_reporting');
  const realEstateEnabled = isFeatureEnabled('real_estate_hub');
  const autoEnabled = isFeatureEnabled('auto_vehicles_hub');
  const storeCodFeatureEnabled = isFeatureEnabled('storefront_cod');
  const socialFollowEnabled = isFeatureEnabled('social_follow_subscribe');

  const [profile, setProfile] = useState<UserPublic | null>(null);
  const [wallShares, setWallShares] = useState<WallShare[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<ProfilePageSection>('posted_ads');
  const [verticalFilter, setVerticalFilter] = useState<MarketplaceVertical | 'all'>('all');
  const [sectionSearch, setSectionSearch] = useState('');
  const [showQrModal, setShowQrModal] = useState(false);
  const [showFullAbout, setShowFullAbout] = useState(false);
  const [showDataSaverVideo, setShowDataSaverVideo] = useState(false);
  const [reshareModalListing, setReshareModalListing] = useState<Listing | null>(null);
  const [reshareNote, setReshareNote] = useState('');
  const [reshareSaving, setReshareSaving] = useState(false);
  const [showClaimForm, setShowClaimForm] = useState(false);
  const [claimPhone, setClaimPhone] = useState('');
  const [claimProofUrl, setClaimProofUrl] = useState('');
  const [claimNote, setClaimNote] = useState('');
  const [submittingClaim, setSubmittingClaim] = useState(false);
  const [shopCategoryFilter, setShopCategoryFilter] = useState<string>('All');
  const [shopSortBy, setShopSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [selectedVariantByAd, setSelectedVariantByAd] = useState<Record<string, string>>({});

  const existingClaimForProfile = useMemo(
    () =>
      profileClaims.find(
        (c) => c.targetProfileId === userId && user && c.claimantUid === user.uid
      ),
    [profileClaims, userId, user]
  );

  const isOwnProfile = Boolean(user && user.uid === userId);
  const isFollowed = followedSellerIds.includes(userId);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setActiveSection('posted_ads');
    setVerticalFilter('all');
    setShowFullAbout(false);
    setShowDataSaverVideo(false);
    setSectionSearch('');
    setShopCategoryFilter('All');
    setShopSortBy('featured');
    setSelectedVariantByAd({});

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

    const unsubWall = subscribeUserWallShares(userId, (shares) => {
      if (active) {
        setWallShares(shares);
      }
    });

    return () => {
      active = false;
      unsubPresence();
      unsubWall();
    };
  }, [userId, fallback, getPublicProfile, subscribeToUserPresence, subscribeUserWallShares]);

  const visitNotifiedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!user || !user.emailVerified || !profile || isOwnProfile) return;
    if (blockedSellerIds.includes(userId)) return;
    const visitKey = `${user.uid}:${userId}`;
    if (visitNotifiedRef.current === visitKey) return;
    if (!isUserPaidForProfileVisitAlerts(profile, subscriptionPlans)) return;
    if (!shouldSendProfileVisitAlert(user.uid, userId)) {
      visitNotifiedRef.current = visitKey;
      return;
    }
    visitNotifiedRef.current = visitKey;
    const viewerName = (userPublic?.displayName || user.displayName || 'A Bikay member').slice(0, 60);
    void createNotification({
      userId,
      type: 'social_update',
      title: 'New Profile Visit',
      body: `${viewerName} viewed your profile`,
      linkTarget: `profile_visit:${user.uid}`.slice(0, 120),
    });
  }, [
    user,
    userPublic?.displayName,
    userId,
    profile,
    isOwnProfile,
    blockedSellerIds,
    subscriptionPlans,
    createNotification,
  ]);

  const effectiveWallShares = useMemo(
    () => (isOwnProfile && myWallShares.length >= wallShares.length ? myWallShares : wallShares),
    [isOwnProfile, myWallShares, wallShares]
  );

  const allMemberListings = useMemo(() => {
    const source = isOwnProfile
      ? Array.from(
          new Map([...myListings, ...listings.filter((l) => l.sellerId === userId)].map((l) => [l.id, l])).values()
        )
      : listings.filter((l) => l.sellerId === userId);
    return source.filter((l) => !reportedListingIds.includes(l.id));
  }, [isOwnProfile, myListings, listings, userId, reportedListingIds]);

  const postedAds = useMemo(
    () => allMemberListings.filter((l) => l.listingMode !== 'store_product'),
    [allMemberListings]
  );

  const shopProducts = useMemo(
    () => allMemberListings.filter((l) => l.listingMode === 'store_product'),
    [allMemberListings]
  );

  const canViewSavedAndFavorites =
    isOwnProfile || profile?.privacySettings?.showSavedAndFavorites !== false;

  const profileSavedListings = useMemo(() => {
    if (!canViewSavedAndFavorites) return [];
    const ids = isOwnProfile ? savedListingIds : profile?.publicSavedIds || [];
    const allPool = [...listings, ...myListings];
    return ids
      .map((id) => allPool.find((l) => l.id === id))
      .filter((l): l is Listing => Boolean(l));
  }, [canViewSavedAndFavorites, isOwnProfile, savedListingIds, profile?.publicSavedIds, listings, myListings]);

  const profileFavoriteListings = useMemo(() => {
    if (!canViewSavedAndFavorites) return [];
    const ids = isOwnProfile ? favoriteListingIds : profile?.favoriteListingIds || [];
    const allPool = [...listings, ...myListings];
    return ids
      .map((id) => allPool.find((l) => l.id === id))
      .filter((l): l is Listing => Boolean(l));
  }, [canViewSavedAndFavorites, isOwnProfile, favoriteListingIds, profile?.favoriteListingIds, listings, myListings]);

  const filterListingSlice = (items: Listing[]) => {
    const q = sectionSearch.trim().toLowerCase();
    return items.filter((l) => {
      if (verticalFilter !== 'all' && l.vertical !== verticalFilter) return false;
      if (q && !`${l.title} ${l.category} ${l.city}`.toLowerCase().includes(q)) return false;
      return true;
    });
  };

  const filteredPostedAds = useMemo(
    () => filterListingSlice(postedAds),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [postedAds, verticalFilter, sectionSearch]
  );

  const shopCategories = useMemo(
    () => Array.from(new Set(shopProducts.map((p) => p.category))).sort(),
    [shopProducts]
  );

  const filteredShopProducts = useMemo(() => {
    const base = filterListingSlice(shopProducts).filter(
      (item) => shopCategoryFilter === 'All' || item.category === shopCategoryFilter
    );
    if (shopSortBy === 'price_asc') {
      return [...base].sort((a, b) => a.price - b.price);
    }
    if (shopSortBy === 'price_desc') {
      return [...base].sort((a, b) => b.price - a.price);
    }
    return base;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shopProducts, verticalFilter, sectionSearch, shopCategoryFilter, shopSortBy]);

  const shopCartItems = useMemo(
    () => cartItems.filter((c) => c.sellerId === userId),
    [cartItems, userId]
  );
  const shopCartQty = useMemo(
    () => shopCartItems.reduce((sum, c) => sum + c.qty, 0),
    [shopCartItems]
  );
  const shopCartSubtotal = useMemo(
    () => shopCartItems.reduce((sum, c) => sum + c.price * c.qty, 0),
    [shopCartItems]
  );
  const shopCartCurrency = shopCartItems[0]?.currency || 'USD';

  const filteredWallShares = useMemo(() => {
    const q = sectionSearch.trim().toLowerCase();
    if (!q) return effectiveWallShares;
    return effectiveWallShares.filter((s) =>
      `${s.listingTitle} ${s.listingCategory} ${s.listingCity} ${s.originalSellerName || ''} ${s.note || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [effectiveWallShares, sectionSearch]);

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
    const showIsland = countryHasIslands(countryInfo.code) ? profile?.island : undefined;
    return [showIsland, profile?.village, profile?.city, profile?.state, countryInfo.name]
      .filter(Boolean)
      .join(', ');
  }, [locationLevel, profile?.island, profile?.village, profile?.city, profile?.state, countryInfo.code, countryInfo.name]);

  const hasVisibleSocialLinks = useMemo(() => {
    if (profile?.privacySettings?.showSocialLinks === false) return false;
    if (!profile?.socialLinks) return false;
    return SOCIAL_PLATFORMS.some((plat) => Boolean(profile.socialLinks?.[plat.id]?.trim()));
  }, [profile?.privacySettings?.showSocialLinks, profile?.socialLinks]);

  const registeredDateLabel = useMemo(
    () => formatRegistrationDate(profile?.createdAt),
    [profile?.createdAt]
  );

  const usernameChangesCount = profile?.usernameChangeCount ?? 0;
  const aboutWordCount = useMemo(() => countWords(profile?.about), [profile?.about]);

  const storefrontShareUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/?${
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
    const copied = await copyTextWithFallback(storefrontShareUrl);
    showToast(copied ? 'Shareable store & profile link copied' : 'Could not copy link — tap Share again');
  };

  const handleOpenListingFromWall = (share: WallShare) => {
    const found = listings.find((l) => l.id === share.listingId);
    if (found) {
      onSelectListing(found);
      return;
    }
    const synthetic: Listing = {
      id: share.listingId,
      sellerId: share.originalSellerId || userId,
      sellerName: share.originalSellerName || displayName,
      sellerVerified: false,
      vertical: 'products',
      listingMode: share.listingMode || 'classified_ad',
      title: share.listingTitle,
      description: share.note || `${share.listingTitle} shared on ${displayName}'s Bikay Wall.`,
      category: (share.listingCategory || 'Electronics') as ListingCategory,
      condition: 'Good',
      price: share.listingPrice,
      currency: share.listingCurrency,
      countryCode: share.listingCountryCode,
      state: '',
      city: share.listingCity,
      lat: 0,
      lng: 0,
      imageUrls: share.listingImageUrl ? [share.listingImageUrl] : [],
      status: 'active',
      viewsCount: 0,
      createdAt: share.createdAt,
      updatedAt: share.createdAt,
    };
    onSelectListing(synthetic);
  };

  const handleConfirmReshare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reshareModalListing) return;
    setReshareSaving(true);
    try {
      const ok = await reshareToWall(reshareModalListing, reshareNote);
      if (ok) {
        setReshareModalListing(null);
        setReshareNote('');
      }
    } finally {
      setReshareSaving(false);
    }
  };

  const profileSections: {
    id: ProfilePageSection;
    label: string;
    count?: number;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'posted_ads',
      label: 'Posted Ads',
      count: postedAds.length,
      icon: <Megaphone className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: 'store',
      label: 'Store',
      icon: <Store className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: 'shop_products',
      label: 'Shop Products',
      count: shopProducts.length,
      icon: <ShoppingBag className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: 'wall_reshares',
      label: 'Wall Reshares',
      count: effectiveWallShares.length,
      icon: <Repeat2 className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: 'saved_ads',
      label: 'Saved Ads',
      count: canViewSavedAndFavorites ? profileSavedListings.length : undefined,
      icon: <Bookmark className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: 'favorites',
      label: 'Favorites',
      count: canViewSavedAndFavorites ? profileFavoriteListings.length : undefined,
      icon: <Heart className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: 'about',
      label: 'About',
      icon: <Info className="h-3.5 w-3.5 shrink-0" />,
    },
  ];

  const renderListingCard = (ad: Listing) => {
    const canQuickCart =
      storeCodFeatureEnabled &&
      !isOwnProfile &&
      ad.listingMode === 'store_product' &&
      ad.status === 'active' &&
      ad.stockQty !== 0;
    const activeVariant =
      ad.variants && ad.variants.length > 0
        ? selectedVariantByAd[ad.id] || ad.variants[0]
        : undefined;
    const adBagQty = cartItems
      .filter(
        (c) =>
          c.listingId === ad.id &&
          (!activeVariant || (c.variant || undefined) === activeVariant)
      )
      .reduce((sum, c) => sum + c.qty, 0);
    const priceDropPct =
      ad.previousPrice && ad.previousPrice > ad.price
        ? Math.max(1, Math.round(((ad.previousPrice - ad.price) / ad.previousPrice) * 100))
        : 0;
    const isFav = favoriteListingIds.includes(ad.id);
    const isSaved = savedListingIds.includes(ad.id);
    const isReshared = myWallShares.some((s) => s.listingId === ad.id);

    return (
      <div
        key={ad.id}
        className="bk-listing-card flex flex-col justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bk-surface p-3.5 shadow-sm"
      >
        <div className="space-y-2.5">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => onSelectListing(ad)}
              className="flex min-w-0 flex-1 items-start gap-3 text-left cursor-pointer"
            >
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-900">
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
                    ? `Shop Product${ad.codAvailable ? ' · COD' : ''}`
                    : 'Posted Ad'}{' '}
                  · {ad.category}
                  {ad.listingMode === 'store_product' &&
                  typeof ad.stockQty === 'number' &&
                  ad.stockQty > 0 &&
                  ad.stockQty <= 5
                    ? ` · ${ad.stockQty} left`
                    : ` · ${ad.city}`}
                </p>
                <p className="mt-0.5 line-clamp-2 text-sm font-semibold text-slate-900 dark:text-white">
                  {ad.title}
                </p>
                <p className="mt-1 font-mono-tabular text-sm font-bold bk-primary-text">
                  {formatCurrency(ad.price, ad.currency, currency)}
                  {priceDropPct > 0 && (
                    <span className="ms-1.5 text-[11px] font-semibold bk-accent-text">
                      -{priceDropPct}%
                    </span>
                  )}
                </p>
              </div>
            </button>
          </div>

          {ad.listingMode === 'store_product' && ad.variants && ad.variants.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {ad.variants.slice(0, 4).map((variant) => {
                const selected = activeVariant === variant;
                return (
                  <button
                    key={variant}
                    type="button"
                    onClick={() =>
                      setSelectedVariantByAd((prev) => ({ ...prev, [ad.id]: variant }))
                    }
                    className={`bk-control border px-2 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                      selected
                        ? 'bk-btn-primary border-transparent'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 bk-hover-primary'
                    }`}
                  >
                    {variant}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(() => {
              const eng = getListingEngagementSummary(ad.id);
              return (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      void toggleFavoriteListing(ad.id);
                      if (!isFav && !eng.likedByMe) {
                        void toggleListingEngagement(ad, 'liked');
                      }
                    }}
                    title={isFav ? 'Remove from Favorites' : 'Save to Favorites'}
                    aria-pressed={isFav}
                    className={`bk-control inline-flex items-center gap-1 border px-2 py-1.5 text-[11px] font-semibold cursor-pointer min-h-[34px] ${
                      isFav
                        ? 'border-rose-300 bg-rose-50 text-rose-600 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Heart className={`h-3.5 w-3.5 ${isFav ? 'fill-current' : ''}`} />
                    <span className="font-mono-tabular">
                      {eng.likesCount > 0 ? eng.likesCount : isFav ? 'Saved' : 'Like'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleListingEngagement(ad, 'recommended')}
                    title="Recommend this item"
                    aria-pressed={eng.recommendedByMe}
                    className={`bk-control inline-flex items-center gap-1 border px-2 py-1.5 text-[11px] font-semibold cursor-pointer min-h-[34px] ${
                      eng.recommendedByMe
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <ThumbsUp className="h-3 w-3" />
                    <span className="font-mono-tabular">
                      {eng.recommendedCount > 0 ? eng.recommendedCount : 'Rec'}
                    </span>
                  </button>
                </>
              );
            })()}

            <button
              type="button"
              onClick={() => void toggleSaveListing(ad.id)}
              title={isSaved ? 'Remove from Saved Ads' : 'Save Ad'}
              className={`bk-control inline-flex items-center gap-1 border px-2 py-1.5 text-[11px] font-semibold cursor-pointer min-h-[34px] ${
                isSaved
                  ? 'bk-active-primary'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} />
              <span>{isSaved ? 'Saved' : 'Save'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setReshareNote('');
                setReshareModalListing(ad);
              }}
              title="Share onto your Profile Wall"
              className={`bk-control inline-flex items-center gap-1 border px-2 py-1.5 text-[11px] font-semibold cursor-pointer min-h-[34px] ${
                isReshared
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Repeat2 className="h-3.5 w-3.5" />
              <span>{isReshared ? 'On Wall' : 'Share'}</span>
            </button>
          </div>

          {canQuickCart && (
            <button
              type="button"
              onClick={() => addToCart(ad, activeVariant, 1)}
              className={`inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold cursor-pointer min-h-[34px] whitespace-nowrap ${
                adBagQty > 0 ? 'bk-control bk-primary-soft border' : 'bk-btn-accent'
              }`}
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              <span>{adBagQty > 0 ? `In Bag (${adBagQty}) · +1` : 'Add to Bag'}</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      role="region"
      aria-label={`Full profile page of ${displayName}`}
      className="min-h-[82vh] pb-20"
    >
      {/* Full-Page Top Navigation Bar */}
      <div className="sticky top-0 z-20 border-b border-slate-200 dark:border-slate-800 bk-bar-surface">
        <div className="bk-container flex items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back"
              title="Back"
              className="bk-control inline-flex h-10 w-10 sm:w-auto items-center justify-center sm:px-3 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
            </button>
            <div className="min-w-0">
              <p className="truncate font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-tight">
                {displayName}
              </p>
              <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500 dark:text-slate-400">
                {profile?.username && (
                  <span className="font-mono-tabular font-semibold bk-primary-text">
                    @{profile.username}
                  </span>
                )}
                {isOwnProfile && <span className="font-medium">My Profile</span>}
                <PresenceStatusBadge profile={profile} language={language} size="sm" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isOwnProfile && onEditOwnProfile && (
              <button
                type="button"
                onClick={onEditOwnProfile}
                aria-label="Edit Profile"
                title="Edit Profile"
                className="bk-btn-primary inline-flex h-10 w-10 items-center justify-center cursor-pointer"
              >
                <Edit3 className="h-4 w-4" />
              </button>
            )}
            {cartCount > 0 && (
              <button
                type="button"
                onClick={() => setShowCartDrawer(true)}
                aria-label={`Cart (${cartCount})`}
                title={`Cart (${cartCount})`}
                className="bk-btn-accent inline-flex h-10 items-center gap-1.5 px-2.5 text-xs font-semibold cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4" />
                <span className="font-mono-tabular">{cartCount}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              aria-label="QR Code"
              title="QR Code"
              className="bk-control inline-flex h-10 w-10 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <QrCode className="h-4 w-4 bk-accent-text" />
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(
                `Browse ${profile?.storeName || displayName}'s Bikay profile & listings: ${storefrontShareUrl}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Share on WhatsApp"
              title="Share on WhatsApp"
              className="bk-control inline-flex h-10 w-10 items-center justify-center border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
            >
              <ExternalLink className="h-4 w-4 shrink-0" />
            </a>
            <button
              type="button"
              onClick={() => void handleShareProfile()}
              aria-label="Share Profile"
              title="Share Profile"
              className="bk-control inline-flex h-10 w-10 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Share2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Full-Page Container */}
      <div className="bk-container px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {loading && !profile ? (
          <div className="bk-surface flex flex-col items-center justify-center border border-slate-200 dark:border-slate-800 py-24 gap-3">
            <Loader2 className="h-8 w-8 animate-spin bk-primary-text" />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Loading member profile, wall reshares, store &amp; reviews...
            </p>
          </div>
        ) : (
          <>
            {/* Profile Hero Card */}
            <div className="bk-surface overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm">
              <ProfileCoverBackdrop
                coverUrl={profile?.coverUrl}
                coverFocus={profile?.coverFocus}
                coverAnimation={profile?.coverAnimation}
                dataSaverMode={dataSaverMode}
                heightClass="h-44 sm:h-60 lg:h-72"
              >
                <div className="relative z-10 flex h-full items-start justify-between p-4 sm:p-6">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-black/55 backdrop-blur-md px-3 py-1.5 text-xs font-semibold text-white">
                    <MapPin className="h-3.5 w-3.5 text-emerald-300" />
                    <span>{countryInfo.name}</span>
                  </span>
                  {profile?.hasStore && profile.storeCodEnabled && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600/90 backdrop-blur-md px-3 py-1.5 text-xs font-semibold text-white">
                      <Truck className="h-3.5 w-3.5" />
                      <span>Cash on Delivery Store</span>
                    </span>
                  )}
                </div>
              </ProfileCoverBackdrop>

              <div className="p-5 sm:p-6 lg:p-8 space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 relative z-10">
                  <div className="flex flex-col sm:flex-row sm:items-end gap-4 min-w-0">
                    <div className="-mt-16 sm:-mt-20 shrink-0 self-start sm:self-auto">
                      <ProfileAvatar
                        src={profile?.avatarUrl}
                        name={displayName}
                        styleMode={profile?.avatarStyle}
                        fitMode={profile?.avatarFit}
                        sizeClass="h-24 w-24 sm:h-28 sm:w-28"
                        roundedClass="rounded-2xl"
                        presenceTier={presenceState.statusTier}
                        showPresenceDot={!presenceState.hiddenByPrivacy}
                      />
                    </div>

                    <div className="min-w-0 space-y-1.5">
                      <div className="space-y-1">
                        <h1 className="font-display text-2xl sm:text-3xl font-bold leading-tight text-slate-900 dark:text-white break-words">
                          {displayName}
                        </h1>
                        <div className="flex flex-wrap items-center gap-2">
                          {profile?.username && (
                            <button
                              type="button"
                              onClick={async () => {
                                const ok = await copyTextWithFallback(storefrontShareUrl);
                                showToast(
                                  ok
                                    ? `Copied profile link (@${profile.username})`
                                    : `Handle: @${profile.username}`
                                );
                              }}
                              className="inline-flex items-center gap-1 font-mono-tabular text-xs sm:text-sm font-semibold bk-primary-text hover:underline cursor-pointer break-all"
                              title="Copy direct profile link"
                            >
                              <span>@{profile.username}</span>
                              <Copy className="h-3 w-3 opacity-70 shrink-0" />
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
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm">
                        <PresenceStatusBadge profile={profile} language={language} size="md" />
                        <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                          ·
                        </span>
                        <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                          <MapPin className="h-3.5 w-3.5 bk-accent-text shrink-0" />
                          <span>{formattedLocation}</span>
                        </span>
                      </div>

                      <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1 font-sans">
                          <Calendar className="h-3.5 w-3.5 bk-primary-text" />
                          Joined {registeredDateLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-sans font-medium text-slate-700 dark:text-slate-300">
                          {subscriptionPlans.find((p) => p.id === (profile?.subscriptionTier || 'free'))
                            ?.name || 'Free Starter'}
                        </span>
                        {isOwnProfile && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-sans">
                              Handle edits: <strong className="font-mono-tabular text-slate-700 dark:text-slate-200">{usernameChangesCount}</strong>
                            </span>
                          </>
                        )}
                        {profile?.phoneVerified && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 font-sans font-semibold bk-primary-text">
                              <Phone className="h-3 w-3" /> Verified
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
                          onClick={async () => {
                            const ok = await copyTextWithFallback(userId);
                            showToast(ok ? 'Member ID copied' : `ID: ${userId.slice(0, 12)}`);
                          }}
                          title={`Copy Member ID: ${userId}`}
                          className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                        >
                          <span>ID {userId.slice(0, 8)}</span>
                          <Copy className="h-3 w-3" />
                        </button>
                      </p>
                    </div>
                  </div>

                  {isOwnProfile ? (
                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      {onEditOwnProfile && (
                        <button
                          type="button"
                          onClick={onEditOwnProfile}
                          className="bk-btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold cursor-pointer min-h-[44px]"
                        >
                          <Edit3 className="h-4 w-4" />
                          <span>Edit Profile</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await copyTextWithFallback(storefrontShareUrl);
                          showToast(ok ? 'Profile link copied!' : storefrontShareUrl);
                        }}
                        aria-label="Copy profile link"
                        title="Copy profile link"
                        className="bk-control inline-flex h-[44px] w-[44px] items-center justify-center border border-slate-300 dark:border-slate-700 bk-surface text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowQrModal(true)}
                        aria-label="Show QR poster"
                        title="Show QR poster"
                        className="bk-control inline-flex h-[44px] w-[44px] items-center justify-center border border-slate-300 dark:border-slate-700 bk-surface text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <QrCode className="h-4 w-4 bk-accent-text" />
                      </button>
                    </div>
                  ) : (() => {
                    const userStats = getTargetSocialStats('user', userId);
                    const following = isFollowed || userStats.isFollowing;
                    return (
                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        {socialFollowEnabled && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                toggleFollowSeller(userId, displayName);
                                void toggleFollowTarget('user', userId, {
                                  targetName: displayName,
                                  targetUsername: profile?.username,
                                  targetOwnerId: userId,
                                });
                              }}
                              className={`bk-control inline-flex items-center gap-1.5 border px-4 py-2.5 text-xs sm:text-sm font-semibold cursor-pointer transition-colors min-h-[44px] ${
                                following
                                  ? 'bk-btn-primary border-transparent'
                                  : 'border-slate-300 dark:border-slate-700 bk-surface text-slate-800 dark:text-slate-100 bk-hover-primary'
                              }`}
                            >
                              {following ? (
                                <>
                                  <UserCheck className="h-4 w-4 shrink-0" />
                                  <span>Following</span>
                                </>
                              ) : (
                                <>
                                  <UserPlus className="h-4 w-4 shrink-0" />
                                  <span>Follow</span>
                                </>
                              )}
                              <span className="font-mono-tabular opacity-80">{userStats.followersCount}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                void toggleSubscribeTarget('user', userId, {
                                  targetName: displayName,
                                  targetUsername: profile?.username,
                                  targetOwnerId: userId,
                                })
                              }
                              aria-label={userStats.isSubscribed ? 'Unsubscribe from updates' : 'Subscribe to updates'}
                              title={userStats.isSubscribed ? 'Subscribed to updates' : 'Get notified of new listings'}
                              className={`bk-control inline-flex h-[44px] min-w-[44px] items-center justify-center gap-1.5 border px-3 text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                                userStats.isSubscribed
                                  ? 'bk-active-primary'
                                  : 'border-slate-300 dark:border-slate-700 bk-surface text-slate-800 dark:text-slate-100 bk-hover-primary'
                              }`}
                            >
                              {userStats.isSubscribed ? (
                                <BellRing className="h-4 w-4 shrink-0" />
                              ) : (
                                <Bell className="h-4 w-4 shrink-0" />
                              )}
                              <span className="hidden sm:inline">
                                {userStats.isSubscribed ? 'Subscribed' : 'Alerts'}
                              </span>
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={async () => {
                            const convId = await startDirectMessage({
                              targetUserId: userId,
                              targetName: displayName,
                            });
                            if (convId) onOpenChat?.(convId);
                          }}
                          className="bk-btn-accent inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold cursor-pointer min-h-[44px]"
                        >
                          <MessageCircle className="h-4 w-4 shrink-0" />
                          <span>Message</span>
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
                            aria-label="Report member"
                            title="Report member"
                            className="bk-control inline-flex h-[44px] w-[44px] items-center justify-center border border-slate-300 dark:border-slate-700 bk-surface text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer shrink-0"
                          >
                            <Flag className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Member's Separate Registered Shops (@shopusername) */}
                {(() => {
                  const memberShops = shops.filter((s) => s.ownerId === userId && s.active);
                  if (memberShops.length === 0) return null;
                  return (
                    <div className="bk-inset rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <Store className="h-3.5 w-3.5 bk-accent-text" />
                        <span>Shops ({memberShops.length})</span>
                      </p>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                        {memberShops.map((shop) => {
                          const sStats = getTargetSocialStats('shop', shop.id);
                          const pCount = allMemberListings.filter(
                            (l) => l.status === 'active' && l.shopId === shop.id
                          ).length;
                          return (
                            <button
                              key={shop.id}
                              type="button"
                              onClick={() =>
                                onOpenShop?.({
                                  shopId: shop.id,
                                  shopUsername: shop.shopUsername,
                                  ownerId: shop.ownerId,
                                })
                              }
                              className="bk-surface bk-hover-primary flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 p-3 text-left transition-colors cursor-pointer"
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-950/40 bk-primary-text shrink-0">
                                  <Store className="h-4.5 w-4.5" />
                                </span>
                                <div className="min-w-0 space-y-0.5">
                                  <p className="text-sm font-bold leading-snug text-slate-900 dark:text-white break-words">
                                    {shop.shopName}
                                  </p>
                                  <p className="font-mono-tabular text-xs font-semibold bk-primary-text break-all">
                                    @{shop.shopUsername}
                                  </p>
                                  <p className="font-mono-tabular text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                    {pCount} items · {sStats.followersCount} followers
                                  </p>
                                </div>
                              </div>
                              <span className="text-xs font-bold bk-primary-text shrink-0 whitespace-nowrap">
                                Open →
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* Unclaimed Directory Profile Claim Banner & Form */}
                {profile?.isUnclaimedProfile && profile.claimStatus !== 'claimed' && (
                  <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Building2 className="h-4 w-4 text-amber-700 dark:text-amber-300 shrink-0" />
                          <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                            Unclaimed Directory Profile · {profile.claimSourceLabel || 'Authorized Partner Feed'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          Are you the authorized owner of {profile.storeName || displayName}? Claim this profile to take full control of all{' '}
                          <strong className="font-mono-tabular">{allMemberListings.length}</strong> active listing(s) and storefront messaging.
                        </p>
                        {profile.claimContactHint && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Business reference: {profile.claimContactHint}
                          </p>
                        )}
                        {toSafeExternalUrl(profile.claimSourceUrl) && (
                          <a
                            href={toSafeExternalUrl(profile.claimSourceUrl)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold bk-primary-text hover:underline"
                          >
                            <span>Official Source Link</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>

                      {existingClaimForProfile?.status === 'pending' ? (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-100 dark:bg-amber-900/40 px-3 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200 whitespace-nowrap shrink-0">
                          <Clock className="h-3.5 w-3.5" />
                          Claim Under Review
                        </span>
                      ) : existingClaimForProfile?.status === 'rejected' ? (
                        <button
                          type="button"
                          onClick={() => setShowClaimForm((prev) => !prev)}
                          className="bk-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Re-submit Ownership Claim
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (!user || !user.emailVerified) {
                              showToast('Sign in with a verified email account to claim this business profile.');
                              openAuthModal('login');
                              return;
                            }
                            setShowClaimForm((prev) => !prev);
                          }}
                          className="bk-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          {showClaimForm ? 'Hide Claim Form' : 'Claim Profile & Ads'}
                        </button>
                      )}
                    </div>

                    {showClaimForm && existingClaimForProfile?.status !== 'pending' && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!profile) return;
                          setSubmittingClaim(true);
                          const claimId = await submitProfileClaim({
                            targetProfile: profile,
                            businessPhone: claimPhone,
                            websiteOrSocialProof: claimProofUrl,
                            note: claimNote,
                          });
                          setSubmittingClaim(false);
                          if (claimId) {
                            setShowClaimForm(false);
                            setClaimPhone('');
                            setClaimProofUrl('');
                            setClaimNote('');
                          }
                        }}
                        className="border-t border-amber-200 dark:border-amber-900/50 pt-3 space-y-2.5"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <input
                            type="tel"
                            required
                            value={claimPhone}
                            onChange={(e) => setClaimPhone(e.target.value)}
                            placeholder="Official Business Phone or WhatsApp *"
                            className="bk-input rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                          />
                          <input
                            type="text"
                            value={claimProofUrl}
                            onChange={(e) => setClaimProofUrl(e.target.value)}
                            placeholder="Official Website, Instagram, or Store URL (optional)"
                            className="bk-input rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                          />
                        </div>
                        <textarea
                          required
                          rows={2}
                          value={claimNote}
                          onChange={(e) => setClaimNote(e.target.value)}
                          placeholder="Tell our admin team how to verify you own this business (e.g. matching official domain email, business card, or store ID)..."
                          className="bk-input w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                        />
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={submittingClaim}
                            className="bk-btn-accent inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {submittingClaim ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            Submit Ownership Claim
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {profile?.isUnclaimedProfile && profile.claimStatus === 'claimed' && (
                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/20 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-200">
                      <CheckCircle2 className="h-4 w-4" />
                      Directory listings transferred to the verified business owner.
                    </span>
                    {profile.claimedByUid && onViewProfile && (
                      <button
                        type="button"
                        onClick={() =>
                          onViewProfile({
                            userId: profile.claimedByUid!,
                            displayName: profile.storeName || displayName,
                            countryCode: profile.countryCode,
                          })
                        }
                        className="font-semibold bk-primary-text hover:underline cursor-pointer"
                      >
                        Open Verified Owner Profile →
                      </button>
                    )}
                  </div>
                )}

                {/* Short Bio & Intro Video */}
                {(profile?.bio || profile?.profileVideoUrl) && (
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    {profile?.bio && (
                      <div
                        className={`rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-4 ${
                          profile?.profileVideoUrl ? 'lg:col-span-7' : 'lg:col-span-12'
                        }`}
                      >
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1">
                          Short Bio
                        </p>
                        <p className="text-sm font-medium leading-relaxed text-slate-800 dark:text-slate-100">
                          {profile.bio}
                        </p>
                      </div>
                    )}

                    {profile?.profileVideoUrl && (
                      <div
                        className={`rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3.5 space-y-2 ${
                          profile?.bio ? 'lg:col-span-5' : 'lg:col-span-12'
                        }`}
                      >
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
                          <div className="overflow-hidden rounded-lg bg-black aspect-video max-h-56 w-full">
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
                  </div>
                )}

                {/* Social Media Platform Icons Bar — Clearly visible so visitors recognize connected accounts */}
                {hasVisibleSocialLinks && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-4 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Connected Social Media Profiles
                    </p>
                    <SocialMediaLinksBar socialLinks={profile?.socialLinks} showLabels />
                  </div>
                )}

                {/* 4-Metric Trust & Activity Summary */}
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
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Ads · Shop · Wall
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-base font-bold text-slate-900 dark:text-white">
                      {postedAds.length} · {shopProducts.length} · {effectiveWallShares.length}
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

            {/* 7-Section Profile Navigation Bar */}
            <div className="bk-surface border border-slate-200 dark:border-slate-800 p-3 sm:p-4 space-y-3">
              <div
                role="tablist"
                aria-label="User profile 7 sections"
                className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
              >
                {profileSections.map((sec) => {
                  const active = activeSection === sec.id;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveSection(sec.id)}
                      className={`bk-control inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[42px] transition-colors ${
                        active
                          ? 'bk-btn-primary shadow-sm'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                      }`}
                    >
                      {sec.icon}
                      <span>{sec.label}</span>
                      {typeof sec.count === 'number' && (
                        <span
                          className={`font-mono-tabular text-[11px] ${
                            active ? 'text-emerald-200' : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          ({sec.count})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {(activeSection === 'store' || activeSection === 'shop_products') && shopCartQty > 0 && (
                <div className="bk-inset flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-3">
                  <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                    <ShoppingBag className="h-4 w-4 bk-accent-text shrink-0" />
                    <span>
                      <strong className="font-mono-tabular">{shopCartQty}</strong> item
                      {shopCartQty === 1 ? '' : 's'} in bag from{' '}
                      <strong>{profile?.storeName || displayName}</strong> ·{' '}
                      <strong className="font-mono-tabular bk-primary-text">
                        {formatCurrency(shopCartSubtotal, shopCartCurrency, currency)}
                      </strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCartDrawer(true)}
                    className="bk-btn-accent px-3.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Open Bag &amp; Checkout →
                  </button>
                </div>
              )}

              {(activeSection === 'posted_ads' ||
                activeSection === 'shop_products' ||
                activeSection === 'wall_reshares') && (
                <div className="space-y-2.5 border-t border-slate-100 dark:border-slate-800 pt-3">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                      <input
                        type="search"
                        value={sectionSearch}
                        onChange={(e) => setSectionSearch(e.target.value)}
                        placeholder={`Search ${displayName}'s ${
                          activeSection === 'posted_ads'
                            ? 'posted ads'
                            : activeSection === 'shop_products'
                            ? 'shop products'
                            : 'wall reshares'
                        }...`}
                        className="bk-control w-full border border-slate-300 dark:border-slate-700 bk-inset pl-9 pr-9 py-2 text-xs sm:text-sm min-h-[42px]"
                      />
                      {sectionSearch && (
                        <button
                          type="button"
                          onClick={() => setSectionSearch('')}
                          aria-label="Clear section search"
                          className="absolute right-2.5 top-2.5 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    {(activeSection === 'posted_ads' || activeSection === 'shop_products') && (
                      <select
                        value={verticalFilter}
                        onChange={(e) => setVerticalFilter(e.target.value as MarketplaceVertical | 'all')}
                        aria-label="Filter by marketplace category hub"
                        className="bk-control border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs font-medium cursor-pointer min-h-[42px]"
                      >
                        <option value="all">All Categories</option>
                        <option value="products">Products &amp; Goods</option>
                        {realEstateEnabled && <option value="real_estate">Real Estate</option>}
                        {autoEnabled && <option value="auto">Auto &amp; Vehicles</option>}
                      </select>
                    )}
                    {activeSection === 'shop_products' && (
                      <select
                        value={shopSortBy}
                        onChange={(e) =>
                          setShopSortBy(e.target.value as 'featured' | 'price_asc' | 'price_desc')
                        }
                        aria-label="Sort shop products"
                        className="bk-control border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs font-medium cursor-pointer min-h-[42px]"
                      >
                        <option value="featured">Featured First</option>
                        <option value="price_asc">Price: Low to High</option>
                        <option value="price_desc">Price: High to Low</option>
                      </select>
                    )}
                  </div>

                  {activeSection === 'shop_products' && shopCategories.length > 1 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      {['All', ...shopCategories].map((cat) => {
                        const activeCat = shopCategoryFilter === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setShopCategoryFilter(cat)}
                            className={`bk-control border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                              activeCat
                                ? 'bk-btn-primary border-transparent'
                                : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bk-hover-primary'
                            }`}
                          >
                            {cat}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* SECTION 1: POSTED ADS */}
            {activeSection === 'posted_ads' && (
              <section aria-label="Posted Ads" className="space-y-4">
                {filteredPostedAds.length === 0 ? (
                  <div className="bk-surface border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-2">
                    <Megaphone className="mx-auto h-8 w-8 text-slate-400" />
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      No posted classified ads yet
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {displayName} has no active classified ads matching this filter. Check their Shop Products or Wall Reshares tabs!
                    </p>
                    {(sectionSearch.trim() || verticalFilter !== 'all') && (
                      <button
                        type="button"
                        onClick={() => {
                          setSectionSearch('');
                          setVerticalFilter('all');
                        }}
                        className="bk-btn-primary mt-1 px-4 py-2 text-xs font-semibold cursor-pointer"
                      >
                        Clear Filters
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {filteredPostedAds.map(renderListingCard)}
                  </div>
                )}
              </section>
            )}

            {/* SECTION 2: STORE */}
            {activeSection === 'store' && (
              <section aria-label="Store" className="space-y-4">
                {profile?.hasStore && profile.storeName ? (
                  <div className="space-y-4">
                    <div className="bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-5">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="inline-flex items-center gap-2 text-lg sm:text-xl font-display font-bold bk-primary-text">
                            <Store className="h-5 w-5 bk-accent-text" />
                            <span>{profile.storeName}</span>
                          </div>
                          {profile.storeTagline && (
                            <p className="text-sm text-slate-600 dark:text-slate-300">
                              {profile.storeTagline}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setActiveSection('shop_products')}
                            className="bk-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
                          >
                            <ShoppingBag className="h-4 w-4" />
                            <span>Browse {shopProducts.length} Shop Products</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowQrModal(true)}
                            className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[40px]"
                          >
                            <QrCode className="h-4 w-4 bk-accent-text" />
                            <span>Store QR Code</span>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 border-t border-slate-100 dark:border-slate-800 pt-4">
                        <div className="bk-inset rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                            Payment &amp; Fulfillment
                          </p>
                          <p className="inline-flex items-center gap-1.5 text-sm font-bold bk-primary-text">
                            <Truck className="h-4 w-4 bk-accent-text" />
                            {profile.storeCodEnabled ? 'Cash on Delivery (COD) Active' : 'Escrow & Local Pickup'}
                          </p>
                        </div>
                        <div className="bk-inset rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                            Local City Delivery
                          </p>
                          <p className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
                            {typeof profile.localDeliveryFee === 'number' && profile.localDeliveryFee > 0
                              ? formatCurrency(
                                  profile.localDeliveryFee,
                                  profile.preferredCurrency || countryInfo.currency,
                                  currency
                                )
                              : 'Free / Agreed with seller'}
                          </p>
                        </div>
                        <div className="bk-inset rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                            Nationwide Shipping
                          </p>
                          <p className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
                            {typeof profile.nationalDeliveryFee === 'number' &&
                            profile.nationalDeliveryFee > 0
                              ? formatCurrency(
                                  profile.nationalDeliveryFee,
                                  profile.preferredCurrency || countryInfo.currency,
                                  currency
                                )
                              : 'Calculated at checkout'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {shopProducts.length > 0 && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                            Featured Storefront Catalog
                          </h3>
                          {shopProducts.length > 6 && (
                            <button
                              type="button"
                              onClick={() => setActiveSection('shop_products')}
                              className="text-xs font-semibold bk-primary-text hover:underline cursor-pointer whitespace-nowrap"
                            >
                              View All {shopProducts.length} Products →
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                          {shopProducts.slice(0, 6).map(renderListingCard)}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bk-surface border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-2.5">
                    <Store className="mx-auto h-9 w-9 text-slate-400" />
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                      {isOwnProfile
                        ? 'You have not opened a Cash on Delivery Store yet'
                        : `${displayName} has not opened a dedicated Storefront yet`}
                    </p>
                    <p className="mx-auto max-w-md text-xs text-slate-500 dark:text-slate-400">
                      {isOwnProfile
                        ? 'Switch to Seller Mode in Profile Settings to enable your retail Store name, COD shipping rates, and Store QR poster.'
                        : 'You can still browse their Posted Ads, Wall Reshares, and Reviews on this page.'}
                    </p>
                    {isOwnProfile && onEditOwnProfile && (
                      <button
                        type="button"
                        onClick={onEditOwnProfile}
                        className="bk-btn-accent inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
                      >
                        Open Store Settings
                      </button>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* SECTION 3: SHOP PRODUCTS */}
            {activeSection === 'shop_products' && (
              <section aria-label="Shop Products" className="space-y-4">
                {filteredShopProducts.length === 0 ? (
                  <div className="bk-surface border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-2">
                    <ShoppingBag className="mx-auto h-8 w-8 text-slate-400" />
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      No shop products listed yet
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Store products with Cart &amp; Cash on Delivery checkout appear here.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {filteredShopProducts.map(renderListingCard)}
                  </div>
                )}
              </section>
            )}

            {/* SECTION 4: WALL RESHARES (Shared Other Ads & Products) */}
            {activeSection === 'wall_reshares' && (
              <section aria-label="Wall Reshares" className="space-y-4">
                {filteredWallShares.length === 0 ? (
                  <div className="bk-surface border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-2">
                    <Repeat2 className="mx-auto h-8 w-8 bk-primary-text" />
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      No ads or products shared on this Wall yet
                    </p>
                    <p className="mx-auto max-w-md text-xs text-slate-500 dark:text-slate-400">
                      {isOwnProfile
                        ? 'Click "Share to Wall" on any listing or product across the marketplace to recommend it on your Profile Wall.'
                        : `${displayName} hasn't shared other marketplace ads onto their Wall yet.`}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {filteredWallShares.map((share) => (
                      <div
                        key={share.id}
                        className="bk-surface flex flex-col justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                              <Repeat2 className="h-3.5 w-3.5" />
                              Shared to Wall
                            </span>
                            {isOwnProfile && (
                              <button
                                type="button"
                                onClick={() => void removeWallReshare(share.id)}
                                className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                                Remove
                              </button>
                            )}
                          </div>

                          {share.note && (
                            <p className="rounded-lg bk-inset border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs italic text-slate-700 dark:text-slate-200">
                              &ldquo;{share.note}&rdquo;
                            </p>
                          )}

                          <button
                            type="button"
                            onClick={() => handleOpenListingFromWall(share)}
                            className="flex w-full items-start gap-3 text-left cursor-pointer group"
                          >
                            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-900">
                              <ListingVisual
                                imageUrls={share.listingImageUrl ? [share.listingImageUrl] : []}
                                title={share.listingTitle}
                                category={(share.listingCategory || 'Electronics') as ListingCategory}
                                dataSaver={dataSaverMode}
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                                {share.listingMode === 'store_product' ? 'Shop Product' : 'Ad'} ·{' '}
                                {share.listingCategory} · {share.listingCity}
                              </p>
                              <p className="mt-0.5 line-clamp-2 text-sm font-semibold text-slate-900 dark:text-white group-hover:underline">
                                {share.listingTitle}
                              </p>
                              <p className="mt-1 font-mono-tabular text-sm font-bold bk-primary-text">
                                {formatCurrency(share.listingPrice, share.listingCurrency, currency)}
                              </p>
                            </div>
                          </button>
                        </div>

                        {share.originalSellerName && (
                          <div className="flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-2 text-[11px] text-slate-500 dark:text-slate-400">
                            <span>
                              Originally posted by{' '}
                              {share.originalSellerId && onViewProfile ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onViewProfile({
                                      userId: share.originalSellerId!,
                                      displayName: share.originalSellerName,
                                      countryCode: share.listingCountryCode,
                                    })
                                  }
                                  className="font-semibold bk-primary-text hover:underline cursor-pointer"
                                >
                                  {share.originalSellerName}
                                </button>
                              ) : (
                                <strong className="text-slate-700 dark:text-slate-200">
                                  {share.originalSellerName}
                                </strong>
                              )}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleOpenListingFromWall(share)}
                              className="font-semibold bk-accent-text hover:underline cursor-pointer"
                            >
                              View Item
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* SECTION 5: SAVED ADS */}
            {activeSection === 'saved_ads' && (
              <section aria-label="Saved Ads" className="space-y-4">
                {!canViewSavedAndFavorites ? (
                  <div className="bk-surface border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
                    <Lock className="mx-auto h-8 w-8 text-slate-400" />
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Saved Ads are set to Private
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {displayName} keeps their saved watchlist private in Profile Privacy settings.
                    </p>
                  </div>
                ) : profileSavedListings.length === 0 ? (
                  <div className="bk-surface border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-2">
                    <Bookmark className="mx-auto h-8 w-8 text-slate-400" />
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      No saved ads yet
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Ads bookmarked with the Save button appear here for quick access.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {profileSavedListings.map(renderListingCard)}
                  </div>
                )}
              </section>
            )}

            {/* SECTION 6: FAVORITES (Favorite Ads & Products) */}
            {activeSection === 'favorites' && (
              <section aria-label="Favorites" className="space-y-4">
                {!canViewSavedAndFavorites ? (
                  <div className="bk-surface border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
                    <Lock className="mx-auto h-8 w-8 text-slate-400" />
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Favorites are set to Private
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {displayName} keeps their favorites list private in Profile Privacy settings.
                    </p>
                  </div>
                ) : profileFavoriteListings.length === 0 ? (
                  <div className="bk-surface border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-2">
                    <Heart className="mx-auto h-8 w-8 text-rose-400" />
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      No favorite ads or products yet
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Tap Favorite on any classified ad or shop product to feature it in Favorites.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {profileFavoriteListings.map(renderListingCard)}
                  </div>
                )}
              </section>
            )}

            {/* SECTION 7: ABOUT (Full Story 4–5000 words, Registration Date, Username Changes, Social Media Icons, Reviews) */}
            {activeSection === 'about' && (
              <section aria-label="About User" className="space-y-6">
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  {/* Left: Full About Story + Account History */}
                  <div className="lg:col-span-7 space-y-6">
                    <div className="bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                          About {profile?.storeName || displayName}
                        </h2>
                        {aboutWordCount > 0 && (
                          <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                            {aboutWordCount.toLocaleString()} words
                          </span>
                        )}
                      </div>

                      {profile?.bio && (
                        <div className="rounded-xl bk-inset border border-slate-200 dark:border-slate-800 p-3.5">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1">
                            Short Bio
                          </p>
                          <p className="text-sm font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                            {profile.bio}
                          </p>
                        </div>
                      )}

                      {profile?.about ? (
                        <div className="space-y-2">
                          <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                            {showFullAbout || profile.about.length <= 1200
                              ? profile.about
                              : `${profile.about.slice(0, 1200).trim()}...`}
                          </p>
                          {profile.about.length > 1200 && (
                            <button
                              type="button"
                              onClick={() => setShowFullAbout((v) => !v)}
                              className="text-xs font-semibold bk-primary-text hover:underline cursor-pointer"
                            >
                              {showFullAbout ? 'Collapse full story' : 'Read full story'}
                            </button>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {isOwnProfile
                            ? 'Write 4 to 5,000 words in Edit Profile so buyers know who you are, what you specialize in, and your meetup/delivery preferences.'
                            : `${displayName} has not written a detailed About story yet.`}
                        </p>
                      )}
                    </div>

                    {/* Verified Reviews inside About */}
                    {reviewsFeatureEnabled && (
                      <div className="bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                        <h3 className="inline-flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
                          <Award className="h-4 w-4 bk-accent-text" />
                          Verified Buyer Reviews ({memberReviews.length})
                        </h3>

                        {memberReviews.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400 space-y-1">
                            <ShieldCheck className="mx-auto h-6 w-6 bk-primary-text" />
                            <p>No written buyer reviews yet. Ratings appear after completed handovers.</p>
                          </div>
                        ) : (
                          <div className="space-y-4">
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
                                  {memberReviews.length} reviews
                                </p>
                              </div>
                              <div className="sm:col-span-8 space-y-1.5">
                                {ratingBreakdown.map((row) => (
                                  <div key={row.stars} className="flex items-center gap-2 text-[11px]">
                                    <span className="inline-flex w-9 items-center gap-1 font-mono-tabular font-semibold text-slate-700 dark:text-slate-300">
                                      <span>{row.stars}</span>
                                      <Star className="h-3 w-3 fill-amber-400 text-amber-500 shrink-0" />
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

                  {/* Right: Registration Metadata, Username Change Counter & Connected Social Media Icons */}
                  <div className="lg:col-span-5 space-y-6">
                    <div className="bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        Account Transparency &amp; History
                      </h3>
                      <dl className="space-y-3 text-xs sm:text-sm">
                        <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                          <dt className="text-slate-500 dark:text-slate-400">Member Registered</dt>
                          <dd className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                            {registeredDateLabel}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                          <dt className="text-slate-500 dark:text-slate-400">Current @Username</dt>
                          <dd className="font-mono-tabular font-semibold bk-primary-text">
                            {profile?.username ? `@${profile.username}` : 'Not set yet'}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                          <dt className="text-slate-500 dark:text-slate-400">
                            Username Changed Count
                          </dt>
                          <dd className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                            {usernameChangesCount}{' '}
                            {usernameChangesCount === 1 ? 'time' : 'times'}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                          <dt className="text-slate-500 dark:text-slate-400">Live Status</dt>
                          <dd>
                            <PresenceStatusBadge profile={profile} language={language} size="sm" />
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                          <dt className="text-slate-500 dark:text-slate-400">Location</dt>
                          <dd className="text-right font-medium text-slate-800 dark:text-slate-200">
                            {formattedLocation}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <dt className="text-slate-500 dark:text-slate-400">Verification</dt>
                          <dd className="font-semibold text-slate-900 dark:text-white">
                            {isVerified ? 'Verified Seller' : 'Standard Member'}
                            {profile?.phoneVerified ? ' · Phone OTP' : ''}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-3">
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        Social Media Accounts
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Verified external platforms linked by {displayName} so buyers know where else to reach or verify them.
                      </p>
                      {hasVisibleSocialLinks ? (
                        <SocialMediaLinksBar socialLinks={profile?.socialLinks} showLabels />
                      ) : (
                        <p className="rounded-xl bk-inset border border-dashed border-slate-300 dark:border-slate-700 p-4 text-xs text-slate-500 dark:text-slate-400">
                          {profile?.privacySettings?.showSocialLinks === false
                            ? 'Social links are hidden by user privacy preferences.'
                            : 'No social media accounts added yet.'}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            )}
          </>
        )}
      </div>

      {/* Share to Wall Modal */}
      {reshareModalListing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Share item to your Profile Wall"
          onClick={() => setReshareModalListing(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleConfirmReshare(e)}
            className="bk-surface w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
                <Repeat2 className="h-4 w-4 bk-accent-text" />
                <span>Share onto Your Profile Wall</span>
              </h3>
              <button
                type="button"
                onClick={() => setReshareModalListing(null)}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
            </div>
            <div className="rounded-xl bk-inset border border-slate-200 dark:border-slate-800 p-3">
              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                {reshareModalListing.title}
              </p>
              <p className="mt-0.5 font-mono-tabular text-xs font-bold bk-primary-text">
                {formatCurrency(reshareModalListing.price, reshareModalListing.currency, currency)} ·{' '}
                {reshareModalListing.city}
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Optional Note for Visitors (Recommended)
              </label>
              <textarea
                rows={3}
                maxLength={240}
                value={reshareNote}
                onChange={(e) => setReshareNote(e.target.value)}
                placeholder="Why are you recommending or sharing this ad on your Wall?"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs sm:text-sm"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setReshareModalListing(null)}
                className="bk-control border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer min-h-[40px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={reshareSaving}
                className="bk-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60 min-h-[40px]"
              >
                {reshareSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Share to My Wall</span>
              </button>
            </div>
          </form>
        </div>
      )}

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

// Keep PublicUserProfileModal export alias for existing lazy imports
export const PublicUserProfileModal = PublicUserProfilePage;
