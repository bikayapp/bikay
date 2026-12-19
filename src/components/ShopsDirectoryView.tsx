import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  MapPin,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Truck,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { calculateDistanceKm, formatCurrency } from '../data/localization';
import { useBikay } from '../context/BikayContext';
import type { Listing, UserPublic } from '../types/marketplace';
import { ListingVisual } from './ListingVisual';
import { ProfileAvatar, ProfileCoverBackdrop, evaluateLivePresence } from './ProfileMediaVisuals';
import { VerificationTicksBadge } from './VerificationTicksBadge';

interface ProfileTargetHint {
  userId: string;
  username?: string;
  displayName?: string;
  verified?: boolean;
  countryCode?: string;
}

interface ShopsDirectoryViewProps {
  onSelectListing: (listing: Listing) => void;
  onViewProfile: (target: ProfileTargetHint) => void;
  onOpenSellStoreProduct: () => void;
  onNavigateExplore: () => void;
}

type ShopFilterTab = 'all' | 'cod' | 'free_local' | 'verified' | 'followed';
type ShopSortMode = 'rating' | 'products' | 'delivery_fee' | 'nearest';
type ShopBrowseMode = 'stores' | 'products';

interface StoreEntry {
  sellerId: string;
  storeName: string;
  tagline: string;
  username?: string;
  city: string;
  state: string;
  countryCode: string;
  verified: boolean;
  codEnabled: boolean;
  localDeliveryFee: number;
  nationalDeliveryFee: number;
  ratingAvg: number;
  ratingCount: number;
  completedSales: number;
  avgResponseMinutes?: number;
  avatarUrl?: string;
  coverUrl?: string;
  isUnclaimedProfile?: boolean;
  distanceKm: number;
  categories: string[];
  products: Listing[];
  profile?: UserPublic;
}

export const ShopsDirectoryView: React.FC<ShopsDirectoryViewProps> = ({
  onSelectListing,
  onViewProfile,
  onOpenSellStoreProduct,
  onNavigateExplore,
}) => {
  const {
    user,
    userPublic,
    listings,
    browseCountry,
    currency,
    userCoords,
    dataSaverMode,
    reportedListingIds,
    blockedSellerIds,
    followedSellerIds,
    toggleFollowSeller,
    getPublicProfile,
    cartItems,
    cartCount,
    addToCart,
    setShowCartDrawer,
    isFeatureEnabled,
  } = useBikay();

  const codFeatureEnabled = isFeatureEnabled('storefront_cod');
  const escrowEnabled = isFeatureEnabled('escrow_payments');

  const [browseMode, setBrowseMode] = useState<ShopBrowseMode>('stores');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<ShopFilterTab>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [sortBy, setSortBy] = useState<ShopSortMode>('rating');
  const [profileMap, setProfileMap] = useState<Record<string, UserPublic>>({});
  const requestedSellerIdsRef = useRef<Set<string>>(new Set());
  const [selectedVariantByListing, setSelectedVariantByListing] = useState<Record<string, string>>({});

  // All active store items in the selected browse country
  const storeListings = useMemo(() => {
    return listings.filter(
      (item) =>
        item.countryCode === browseCountry.code &&
        item.status === 'active' &&
        (item.listingMode === 'store_product' || Boolean(item.storeName)) &&
        !reportedListingIds.includes(item.id) &&
        !blockedSellerIds.includes(item.sellerId)
    );
  }, [listings, browseCountry.code, reportedListingIds, blockedSellerIds]);

  const uniqueSellerIds = useMemo(() => {
    const ids = new Set<string>();
    storeListings.forEach((l) => ids.add(l.sellerId));
    return Array.from(ids);
  }, [storeListings]);

  // Fetch public storefront profiles for every active store seller
  useEffect(() => {
    if (uniqueSellerIds.length === 0) return;
    let active = true;
    const missing = uniqueSellerIds.filter((id) => !requestedSellerIdsRef.current.has(id));
    if (missing.length === 0) return;
    const batch = missing.slice(0, 40);
    batch.forEach((id) => requestedSellerIdsRef.current.add(id));
    void Promise.all(
      batch.map((sellerId) => {
        const sample = storeListings.find((l) => l.sellerId === sellerId);
        return getPublicProfile(sellerId, {
          displayName: sample?.storeName || sample?.sellerName,
          verified: sample?.sellerVerified,
          countryCode: sample?.countryCode,
        })
          .then((prof) => ({ sellerId, prof }))
          .catch(() => null);
      })
    ).then((entries) => {
      if (!active) return;
      setProfileMap((prev) => {
        const next = { ...prev };
        entries.forEach((entry) => {
          if (entry?.prof) {
            next[entry.sellerId] = entry.prof;
          }
        });
        return next;
      });
    });
    return () => {
      active = false;
    };
  }, [uniqueSellerIds, storeListings, getPublicProfile]);

  const storeEntries = useMemo<StoreEntry[]>(() => {
    const grouped = new Map<string, Listing[]>();
    for (const item of storeListings) {
      const list = grouped.get(item.sellerId) || [];
      list.push(item);
      grouped.set(item.sellerId, list);
    }

    const entries: StoreEntry[] = [];
    grouped.forEach((items, sellerId) => {
      const prof = profileMap[sellerId];
      const lead = items[0];
      const categories = Array.from(new Set(items.map((i) => i.category)));
      const anyCod = items.some((i) => Boolean(i.codAvailable));
      const minDist = Math.min(
        ...items.map((i) => calculateDistanceKm(userCoords.lat, userCoords.lng, i.lat, i.lng))
      );

      entries.push({
        sellerId,
        storeName: prof?.storeName || lead.storeName || prof?.displayName || lead.sellerName,
        tagline:
          prof?.storeTagline ||
          (anyCod
            ? 'Direct storefront with Cash on Delivery & buyer protection'
            : 'Verified retail catalog with escrow checkout'),
        username: prof?.username || lead.sellerUsername,
        city: prof?.city || lead.city,
        state: prof?.state || lead.state,
        countryCode: prof?.countryCode || lead.countryCode,
        verified: prof?.verificationStatus === 'verified' || lead.sellerVerified,
        codEnabled: (prof?.storeCodEnabled ?? anyCod) && codFeatureEnabled,
        localDeliveryFee: typeof prof?.localDeliveryFee === 'number' ? prof.localDeliveryFee : 0,
        nationalDeliveryFee:
          typeof prof?.nationalDeliveryFee === 'number' ? prof.nationalDeliveryFee : 0,
        ratingAvg: prof?.ratingAvg && prof.ratingAvg > 0 ? prof.ratingAvg : lead.sellerVerified ? 4.8 : 4.5,
        ratingCount: prof?.ratingCount ?? 0,
        completedSales: prof?.completedSales ?? 0,
        avgResponseMinutes: prof?.avgResponseMinutes,
        avatarUrl: prof?.avatarUrl,
        coverUrl: prof?.coverUrl,
        isUnclaimedProfile: prof?.isUnclaimedProfile,
        distanceKm: Number.isFinite(minDist) ? minDist : 0,
        categories,
        products: items,
        profile: prof,
      });
    });

    return entries;
  }, [storeListings, profileMap, userCoords.lat, userCoords.lng, codFeatureEnabled]);

  const availableCategories = useMemo(() => {
    const counts = new Map<string, number>();
    storeListings.forEach((l) => {
      counts.set(l.category, (counts.get(l.category) || 0) + 1);
    });
    return ['All', ...Array.from(counts.keys()).sort((a, b) => (counts.get(b) || 0) - (counts.get(a) || 0))];
  }, [storeListings]);

  const filteredStores = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = storeEntries.filter((store) => {
      if (activeTab === 'cod' && !store.codEnabled) return false;
      if (activeTab === 'free_local' && store.localDeliveryFee > 0) return false;
      if (activeTab === 'verified' && !store.verified) return false;
      if (activeTab === 'followed' && !followedSellerIds.includes(store.sellerId)) return false;
      if (selectedCategory !== 'All' && !store.categories.includes(selectedCategory)) return false;
      if (q) {
        const hay = [
          store.storeName,
          store.tagline,
          store.username || '',
          store.city,
          store.state,
          ...store.categories,
          ...store.products.map((p) => p.title),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'products') return b.products.length - a.products.length;
      if (sortBy === 'delivery_fee') return a.localDeliveryFee - b.localDeliveryFee;
      if (sortBy === 'nearest') return a.distanceKm - b.distanceKm;
      const ratingDiff = b.ratingAvg - a.ratingAvg;
      if (Math.abs(ratingDiff) > 0.05) return ratingDiff;
      return b.products.length - a.products.length;
    });
  }, [storeEntries, activeTab, selectedCategory, searchQuery, sortBy, followedSellerIds]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = storeListings.filter((item) => {
      const store = storeEntries.find((s) => s.sellerId === item.sellerId);
      if (activeTab === 'cod' && !(item.codAvailable && codFeatureEnabled)) return false;
      if (activeTab === 'free_local' && (store?.localDeliveryFee ?? 0) > 0) return false;
      if (activeTab === 'verified' && !item.sellerVerified && !store?.verified) return false;
      if (activeTab === 'followed' && !followedSellerIds.includes(item.sellerId)) return false;
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (q) {
        const hay = [
          item.title,
          item.description,
          item.category,
          item.subcategory || '',
          item.storeName || '',
          item.sellerName,
          item.city,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'delivery_fee') {
        const feeA = storeEntries.find((s) => s.sellerId === a.sellerId)?.localDeliveryFee ?? 0;
        const feeB = storeEntries.find((s) => s.sellerId === b.sellerId)?.localDeliveryFee ?? 0;
        return feeA - feeB;
      }
      if (sortBy === 'nearest') {
        const dA = calculateDistanceKm(userCoords.lat, userCoords.lng, a.lat, a.lng);
        const dB = calculateDistanceKm(userCoords.lat, userCoords.lng, b.lat, b.lng);
        return dA - dB;
      }
      return (b.viewsCount || 0) - (a.viewsCount || 0);
    });
  }, [
    storeListings,
    storeEntries,
    activeTab,
    selectedCategory,
    searchQuery,
    sortBy,
    codFeatureEnabled,
    followedSellerIds,
    userCoords.lat,
    userCoords.lng,
  ]);

  const getCartQtyForListing = (listingId: string, variant?: string) => {
    const cleanVar = variant?.trim() || undefined;
    const match = cartItems.find(
      (c) => c.listingId === listingId && (c.variant || undefined) === cleanVar
    );
    if (match) return match.qty;
    if (!cleanVar) {
      return cartItems
        .filter((c) => c.listingId === listingId)
        .reduce((sum, c) => sum + c.qty, 0);
    }
    return 0;
  };

  const resetShopFilters = () => {
    setSearchQuery('');
    setActiveTab('all');
    setSelectedCategory('All');
  };

  return (
    <div className="bk-container px-3 sm:px-6 lg:px-8 pt-4 pb-24 lg:pb-16 space-y-6">
      {/* 1. Storefront Hero Banner (Clean Retail Focal Anchor) */}
      <section className="bk-surface border border-slate-200 dark:border-slate-800 p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider bk-accent-text">
              {browseCountry.name} Storefronts · {codFeatureEnabled ? 'Cash on Delivery & Escrow' : 'Escrow Protected'}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              Verified Local Shops &amp; Direct Storefronts
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Browse{' '}
              <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                {storeEntries.length}
              </span>{' '}
              active shop{storeEntries.length === 1 ? '' : 's'} with{' '}
              <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                {storeListings.length}
              </span>{' '}
              ready-to-ship product{storeListings.length === 1 ? '' : 's'}. Bundle items from the same shop for single-delivery checkout.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenSellStoreProduct}
              className="bk-btn-accent inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer min-h-[42px]"
            >
              <Store className="h-4 w-4 shrink-0" />
              <span>{userPublic?.hasStore ? 'Add Shop Product' : 'Open Your Shop'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCartDrawer(true)}
              className="bk-control bk-surface inline-flex items-center gap-2 border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 bk-hover-primary whitespace-nowrap cursor-pointer min-h-[42px]"
            >
              <ShoppingBag className="h-4 w-4 bk-primary-text shrink-0" />
              <span>Store Bag</span>
              {cartCount > 0 && (
                <span className="font-mono-tabular font-bold bk-accent-text">({cartCount})</span>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* 2. Search, Browse Mode Switch & Filter Strip */}
      <section className="bk-surface border border-slate-200 dark:border-slate-800 p-4 space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          {/* Search Input */}
          <div className="bk-control bk-inset bk-focus-primary flex flex-1 items-center border border-slate-300 dark:border-slate-700 px-3.5 min-h-[44px]">
            <Search className="h-4 w-4 text-slate-400 shrink-0" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search shops, brands, or products in ${browseCountry.name}...`}
              aria-label="Search shops and store products"
              className="w-full bg-transparent px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear shop search"
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Segmented View Toggle: Shops vs Products */}
          <div
            role="group"
            aria-label="Shop browse view"
            className="bk-inset inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 p-1 shrink-0"
          >
            <button
              type="button"
              onClick={() => setBrowseMode('stores')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors min-h-[34px] ${
                browseMode === 'stores'
                  ? 'bk-btn-primary shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Store className="h-3.5 w-3.5 shrink-0" />
              <span>Storefronts ({filteredStores.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setBrowseMode('products')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors min-h-[34px] ${
                browseMode === 'products'
                  ? 'bk-btn-primary shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
              <span>Shop Products ({filteredProducts.length})</span>
            </button>
          </div>
        </div>

        {/* Filter Tabs + Category & Sort Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'all', label: 'All Shops' },
                { id: 'cod', label: 'COD Ready' },
                { id: 'free_local', label: 'Free Local Delivery' },
                { id: 'verified', label: 'Verified Sellers' },
                { id: 'followed', label: `Followed (${followedSellerIds.length})` },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`bk-control border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[36px] ${
                    active
                      ? 'bk-btn-primary border-transparent'
                      : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bk-hover-primary'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              aria-label="Filter shops by category"
              className="bk-control bk-inset border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer min-h-[36px]"
            >
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'All' ? 'All Categories' : cat}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ShopSortMode)}
              aria-label="Sort shops"
              className="bk-control bk-inset border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer min-h-[36px]"
            >
              <option value="rating">Top Rated</option>
              <option value="products">Most Products</option>
              <option value="delivery_fee">Lowest Delivery Fee</option>
              <option value="nearest">Nearest City</option>
            </select>
          </div>
        </div>
      </section>

      {/* 3. Directory Content: Storefronts Grid OR All Shop Products Grid */}
      {browseMode === 'stores' ? (
        filteredStores.length === 0 ? (
          <div className="bk-surface border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-3">
            <Store className="mx-auto h-9 w-9 text-slate-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              No shops matched your filters in {browseCountry.name}
            </h2>
            <p className="mx-auto max-w-md text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Try clearing your filter selection, browse all marketplace ads, or launch your own storefront.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={resetShopFilters}
                className="bk-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer min-h-[38px]"
              >
                Reset Shop Filters
              </button>
              <button
                type="button"
                onClick={onNavigateExplore}
                className="bk-control border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer min-h-[38px]"
              >
                Explore All Listings
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredStores.map((store) => {
              const isFollowed = followedSellerIds.includes(store.sellerId);
              const presence = evaluateLivePresence(store.profile);
              const previewItems = store.products.slice(0, 3);
              const isOwnStore = Boolean(user && user.uid === store.sellerId);

              return (
                <article
                  key={store.sellerId}
                  className="bk-surface flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 transition-transform hover:-translate-y-0.5"
                >
                  <div>
                    {/* Store Cover Header */}
                    <button
                      type="button"
                      onClick={() =>
                        onViewProfile({
                          userId: store.sellerId,
                          username: store.username,
                          displayName: store.storeName,
                          verified: store.verified,
                          countryCode: store.countryCode,
                        })
                      }
                      className="block w-full text-left cursor-pointer"
                    >
                      <ProfileCoverBackdrop
                        coverUrl={store.coverUrl}
                        coverFocus={store.profile?.coverFocus || 'auto'}
                        coverAnimation={store.profile?.coverAnimation || 'aurora'}
                        dataSaverMode={dataSaverMode}
                        heightClass="h-24"
                      >
                        <div className="relative z-10 flex h-full items-end justify-between p-3 text-white">
                          <span className="text-[11px] font-medium text-white/90 truncate">
                            {store.city}, {store.state}
                          </span>
                          <span className="font-mono-tabular text-[11px] font-semibold text-white/95 shrink-0">
                            {store.products.length} {store.products.length === 1 ? 'product' : 'products'}
                          </span>
                        </div>
                      </ProfileCoverBackdrop>
                    </button>

                    {/* Identity & Clean Unboxed Store Metadata */}
                    <div className="px-4 pt-3 pb-3 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="-mt-8 relative z-10 shrink-0">
                            <ProfileAvatar
                              src={store.avatarUrl}
                              name={store.storeName}
                              sizeClass="h-14 w-14"
                              roundedClass="rounded-xl"
                              presenceTier={presence.statusTier}
                              showPresenceDot={!presence.hiddenByPrivacy}
                            />
                          </div>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() =>
                                onViewProfile({
                                  userId: store.sellerId,
                                  username: store.username,
                                  displayName: store.storeName,
                                  verified: store.verified,
                                  countryCode: store.countryCode,
                                })
                              }
                              className="inline-flex items-center gap-1.5 text-left text-base font-bold text-slate-900 dark:text-white hover:underline cursor-pointer max-w-full"
                            >
                              <span className="truncate">{store.storeName}</span>
                              <VerificationTicksBadge
                                grantedTicks={store.profile?.grantedTicks}
                                legacyVerified={store.verified}
                                compact
                              />
                            </button>
                            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {store.username ? `@${store.username} · ` : ''}
                              {store.categories.slice(0, 2).join(' · ')}
                            </p>
                          </div>
                        </div>

                        {!isOwnStore && (
                          <button
                            type="button"
                            onClick={() => toggleFollowSeller(store.sellerId, store.storeName)}
                            aria-label={isFollowed ? `Unfollow ${store.storeName}` : `Follow ${store.storeName}`}
                            className={`bk-control inline-flex items-center gap-1 border px-2.5 py-1.5 text-[11px] font-semibold shrink-0 cursor-pointer min-h-[32px] ${
                              isFollowed
                                ? 'bk-active-primary'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {isFollowed ? (
                              <>
                                <UserCheck className="h-3 w-3" />
                                <span>Following</span>
                              </>
                            ) : (
                              <>
                                <UserPlus className="h-3 w-3" />
                                <span>Follow</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      <p className="line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                        {store.tagline}
                      </p>

                      {/* Unboxed Store Metrics */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {store.ratingAvg.toFixed(1)}
                          {store.ratingCount > 0 ? ` (${store.ratingCount})` : ''}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Truck className="h-3 w-3 bk-primary-text" />
                          {store.codEnabled ? 'COD Ready' : 'Escrow Checkout'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {store.localDeliveryFee > 0
                            ? `Local ${formatCurrency(
                                store.localDeliveryFee,
                                store.profile?.preferredCurrency || browseCountry.currency,
                                currency
                              )}`
                            : 'Free local delivery'}
                        </span>
                        {typeof store.avgResponseMinutes === 'number' && store.avgResponseMinutes > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              ~{store.avgResponseMinutes}m reply
                            </span>
                          </>
                        )}
                      </div>

                      {/* 3-Item Live Product Preview Strip */}
                      <div className="grid grid-cols-3 gap-2 pt-1">
                        {previewItems.map((prod) => (
                          <button
                            key={prod.id}
                            type="button"
                            onClick={() => onSelectListing(prod)}
                            className="group/item overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bk-inset text-left cursor-pointer transition-colors hover:border-slate-300 dark:hover:border-slate-700"
                          >
                            <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
                              <ListingVisual
                                imageUrls={prod.imageUrls}
                                title={prod.title}
                                category={prod.category}
                                dataSaver={dataSaverMode}
                                className="transition-transform duration-200 group-hover/item:scale-105"
                              />
                            </div>
                            <div className="p-1.5">
                              <p className="truncate text-[10px] font-medium text-slate-700 dark:text-slate-200">
                                {prod.title}
                              </p>
                              <p className="font-mono-tabular text-[11px] font-bold bk-primary-text">
                                {formatCurrency(prod.price, prod.currency, currency)}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 px-4 py-3">
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {store.distanceKm < 1
                        ? 'Nearby'
                        : `${Math.round(store.distanceKm)} km away`}
                      {store.isUnclaimedProfile ? ' · Directory' : ''}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        onViewProfile({
                          userId: store.sellerId,
                          username: store.username,
                          displayName: store.storeName,
                          verified: store.verified,
                          countryCode: store.countryCode,
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-bold bk-primary-text hover:underline cursor-pointer whitespace-nowrap"
                    >
                      <span>Open Shop</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : filteredProducts.length === 0 ? (
        <div className="bk-surface border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-3">
          <ShoppingBag className="mx-auto h-9 w-9 text-slate-400" />
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            No store products matched your search
          </h2>
          <button
            type="button"
            onClick={resetShopFilters}
            className="bk-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer min-h-[38px]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3">
          {filteredProducts.map((item) => {
            const variants = item.variants || [];
            const activeVariant = selectedVariantByListing[item.id] || variants[0] || undefined;
            const inBagQty = getCartQtyForListing(item.id, activeVariant);
            const isOwn = Boolean(user && user.uid === item.sellerId);
            const discountPct =
              item.previousPrice && item.previousPrice > item.price
                ? Math.round(((item.previousPrice - item.price) / item.previousPrice) * 100)
                : 0;

            return (
              <article
                key={item.id}
                className="bk-listing-card bk-surface flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 transition-transform hover:-translate-y-0.5"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onSelectListing(item)}
                    className="block w-full text-left cursor-pointer"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
                      <ListingVisual
                        imageUrls={item.imageUrls}
                        title={item.title}
                        category={item.category}
                        dataSaver={dataSaverMode}
                      />
                    </div>
                  </button>

                  <div className="p-3.5 sm:p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      <button
                        type="button"
                        onClick={() =>
                          onViewProfile({
                            userId: item.sellerId,
                            username: item.sellerUsername,
                            displayName: item.storeName || item.sellerName,
                            verified: item.sellerVerified,
                            countryCode: item.countryCode,
                          })
                        }
                        className="truncate font-semibold hover:underline cursor-pointer"
                      >
                        {item.storeName || item.sellerName}
                      </button>
                      {typeof item.stockQty === 'number' && item.stockQty <= 5 && (
                        <span className="shrink-0 font-mono-tabular font-semibold bk-accent-text">
                          {item.stockQty} left
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectListing(item)}
                      className="block w-full text-left cursor-pointer"
                    >
                      <h3 className="line-clamp-2 font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-white leading-snug">
                        {item.title}
                      </h3>
                    </button>

                    <div className="flex flex-wrap items-baseline gap-2 pt-0.5">
                      <span className="font-mono-tabular text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                        {formatCurrency(item.price, item.currency, currency)}
                      </span>
                      {discountPct > 0 && item.previousPrice && (
                        <span className="font-mono-tabular text-xs text-slate-400 line-through">
                          {formatCurrency(item.previousPrice, item.currency, currency)}
                        </span>
                      )}
                      {discountPct > 0 && (
                        <span className="font-mono-tabular text-xs font-semibold bk-accent-text">
                          -{discountPct}%
                        </span>
                      )}
                    </div>

                    <p className="truncate font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                      {item.category} · {item.codAvailable && codFeatureEnabled ? 'COD' : 'Escrow'} ·{' '}
                      {item.city}
                    </p>

                    {variants.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {variants.slice(0, 4).map((variant) => {
                          const selected = activeVariant === variant;
                          return (
                            <button
                              key={variant}
                              type="button"
                              onClick={() =>
                                setSelectedVariantByListing((prev) => ({
                                  ...prev,
                                  [item.id]: variant,
                                }))
                              }
                              className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold cursor-pointer transition-colors ${
                                selected
                                  ? 'bk-btn-primary border-transparent'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              {variant}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 border-t border-slate-100 dark:border-slate-800 px-3.5 py-2.5 sm:px-4">
                  <button
                    type="button"
                    disabled={isOwn || !escrowEnabled}
                    onClick={() => addToCart(item, activeVariant, 1)}
                    className={`bk-control inline-flex flex-1 items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold cursor-pointer transition-colors min-h-[38px] disabled:opacity-50 disabled:cursor-not-allowed ${
                      inBagQty > 0 ? 'bk-btn-primary' : 'bk-btn-accent'
                    }`}
                  >
                    {inBagQty > 0 ? (
                      <>
                        <Check className="h-3.5 w-3.5 shrink-0" />
                        <span>In Bag ({inBagQty}) · +1</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
                        <span>{isOwn ? 'Your Product' : 'Add to Bag'}</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectListing(item)}
                    className="bk-control border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[38px]"
                  >
                    Details
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Trust Footer Strip */}
      <section className="bk-surface border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 bk-primary-text shrink-0" />
          <span>
            Every Bikay Storefront order uses a 6-digit handover verification code for Cash on Delivery &amp; Escrow protection.
          </span>
        </div>
        {cartCount > 0 && (
          <button
            type="button"
            onClick={() => setShowCartDrawer(true)}
            className="font-semibold bk-primary-text hover:underline cursor-pointer whitespace-nowrap"
          >
            Open Store Bag ({cartCount}) →
          </button>
        )}
      </section>
    </div>
  );
};
