import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  BellRing,
  Check,
  Clock,
  ExternalLink,
  Film,
  Flame,
  Globe,
  Heart,
  MapPin,
  Megaphone,
  MessageCircle,
  Minus,
  Pencil,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Trash2,
  Truck,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { toSafeExternalUrl } from '../lib/urlSafety';
import { CATEGORY_CATALOG } from '../data/categories';
import { mapLegacyCategoryToTaxonomy } from '../lib/taxonomyEngine';
import { calculateDistanceKm, formatCurrency } from '../data/localization';
import { useBikay } from '../context/BikayContext';
import { BLUEPRINT_LIMITS, type Listing, type Shop, type UserPublic } from '../types/marketplace';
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

export interface ShopNavigationTarget {
  shopId?: string;
  shopUsername?: string;
  ownerId?: string;
}

interface ShopsDirectoryViewProps {
  onSelectListing: (listing: Listing) => void;
  onViewProfile: (target: ProfileTargetHint) => void;
  onOpenSellStoreProduct: (shopId?: string) => void;
  onNavigateExplore: () => void;
  selectedShopTarget?: ShopNavigationTarget | null;
  onSelectShopTarget?: (target: ShopNavigationTarget | null) => void;
  onOpenChat?: (conversationId: string) => void;
  onSponsorShop?: (shop: Shop) => void;
  onPromoteProduct?: (listing: Listing) => void;
}

type ShopFilterTab = 'all' | 'cod' | 'free_local' | 'verified' | 'followed';
type ShopSortMode = 'rating' | 'products' | 'delivery_fee' | 'nearest';
type ShopBrowseMode = 'stores' | 'products' | 'videos';
type StorefrontSubTab = 'products' | 'videos' | 'about';

interface StoreEntry {
  key: string;
  shopId?: string;
  isRegisteredShop: boolean;
  sellerId: string;
  storeName: string;
  shopUsername?: string;
  ownerUsername?: string;
  tagline: string;
  description?: string;
  buyLink?: string;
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
  videoProducts: Listing[];
  profile?: UserPublic;
  shopRecord?: Shop;
}

const SHOP_CATEGORIES = [
  'General Store',
  ...CATEGORY_CATALOG.map((c) => c.category),
];

export const ShopsDirectoryView: React.FC<ShopsDirectoryViewProps> = ({
  onSelectListing,
  onViewProfile,
  onOpenSellStoreProduct,
  onNavigateExplore,
  selectedShopTarget,
  onSelectShopTarget,
  onOpenChat,
  onSponsorShop,
  onPromoteProduct,
}) => {
  const {
    user,
    userPublic,
    isAdmin,
    openAuthModal,
    listings,
    shops,
    myShops,
    usageQuota,
    createOrUpdateShop,
    deleteShop,
    homeCountry,
    browseCountry,
    resetToHomeCountry,
    setShowLocationPicker,
    currency,
    userCoords,
    dataSaverMode,
    reportedListingIds,
    blockedSellerIds,
    followedSellerIds,
    toggleFollowSeller,
    getPublicProfile,
    getTargetSocialStats,
    toggleFollowTarget,
    toggleSubscribeTarget,
    startDirectMessage,
    isUsernameReservedOrTaken,
    checkUsernameAvailabilityRemote,
    cartItems,
    cartCount,
    addToCart,
    updateCartQty,
    setShowCartDrawer,
    isFeatureEnabled,
    showToast,
  } = useBikay();

  const codFeatureEnabled = isFeatureEnabled('storefront_cod');
  const escrowEnabled = isFeatureEnabled('escrow_payments');
  const selfServeAdsEnabled = isFeatureEnabled('self_serve_ad_campaigns');
  const shopRegistrationEnabled = isFeatureEnabled('shop_registration_multi') || isAdmin;
  const socialFollowEnabled = isFeatureEnabled('social_follow_subscribe') || isAdmin;
  const shortVideosEnabled = isFeatureEnabled('short_video_reels') || isAdmin;

  const [browseMode, setBrowseMode] = useState<ShopBrowseMode>('stores');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<ShopFilterTab>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [sortBy, setSortBy] = useState<ShopSortMode>('rating');
  const [profileMap, setProfileMap] = useState<Record<string, UserPublic>>({});
  const requestedSellerIdsRef = useRef<Set<string>>(new Set());
  const [selectedVariantByListing, setSelectedVariantByListing] = useState<Record<string, string>>({});

  // Dedicated storefront sub-tab & local selected shop (mirrors selectedShopTarget when controlled)
  const [internalShopTarget, setInternalShopTarget] = useState<ShopNavigationTarget | null>(null);
  const effectiveShopTarget =
    selectedShopTarget !== undefined ? selectedShopTarget : internalShopTarget;
  const setShopTarget = (target: ShopNavigationTarget | null) => {
    setInternalShopTarget(target);
    onSelectShopTarget?.(target);
  };
  const [storefrontSubTab, setStorefrontSubTab] = useState<StorefrontSubTab>('products');

  // Shop registration / edit modal state
  const [showShopModal, setShowShopModal] = useState(false);
  const [editingShop, setEditingShop] = useState<Shop | null>(null);
  const [shopNameInput, setShopNameInput] = useState('');
  const [shopUsernameInput, setShopUsernameInput] = useState('');
  const [shopCategoryInput, setShopCategoryInput] = useState('General Store');
  const [shopTaglineInput, setShopTaglineInput] = useState('');
  const [shopDescInput, setShopDescInput] = useState('');
  const [shopBuyLinkInput, setShopBuyLinkInput] = useState('');
  const [shopCodInput, setShopCodInput] = useState(true);
  const [shopLocalFeeInput, setShopLocalFeeInput] = useState('0');
  const [shopNationalFeeInput, setShopNationalFeeInput] = useState('0');
  const [shopUsernameState, setShopUsernameState] = useState<{
    checking: boolean;
    available: boolean | null;
    reason?: string;
  }>({ checking: false, available: null });
  const [savingShop, setSavingShop] = useState(false);
  const [confirmDeleteShopId, setConfirmDeleteShopId] = useState<string | null>(null);

  // All active store items in the selected browse country
  const storeListings = useMemo(() => {
    return listings.filter(
      (item) =>
        item.countryCode === browseCountry.code &&
        item.status === 'active' &&
        (item.listingMode === 'store_product' || Boolean(item.storeName) || Boolean(item.shopId)) &&
        !reportedListingIds.includes(item.id) &&
        !blockedSellerIds.includes(item.sellerId)
    );
  }, [listings, browseCountry.code, reportedListingIds, blockedSellerIds]);

  const countryRegisteredShops = useMemo(
    () =>
      shops.filter(
        (s) =>
          s.active &&
          s.countryCode === browseCountry.code &&
          !blockedSellerIds.includes(s.ownerId)
      ),
    [shops, browseCountry.code, blockedSellerIds]
  );

  const uniqueSellerIds = useMemo(() => {
    const ids = new Set<string>();
    storeListings.forEach((l) => ids.add(l.sellerId));
    countryRegisteredShops.forEach((s) => ids.add(s.ownerId));
    return Array.from(ids);
  }, [storeListings, countryRegisteredShops]);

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
        const shopMatch = countryRegisteredShops.find((s) => s.ownerId === sellerId);
        return getPublicProfile(sellerId, {
          displayName: shopMatch?.ownerName || sample?.storeName || sample?.sellerName,
          verified: sample?.sellerVerified,
          countryCode: shopMatch?.countryCode || sample?.countryCode,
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
  }, [uniqueSellerIds, storeListings, countryRegisteredShops, getPublicProfile]);

  // Build unified storefront entries combining multi-shop `shops` + legacy single-store listings
  const storeEntries = useMemo<StoreEntry[]>(() => {
    const entries: StoreEntry[] = [];
    const consumedListingIds = new Set<string>();
    const ownerPrimaryShopId = new Map<string, string>();
    for (const s of countryRegisteredShops) {
      if (!ownerPrimaryShopId.has(s.ownerId)) {
        ownerPrimaryShopId.set(s.ownerId, s.id);
      }
    }

    // 1. Add every registered Shop document
    for (const shop of countryRegisteredShops) {
      const prof = profileMap[shop.ownerId];
      const matchedItems = storeListings.filter((item) => {
        if (item.shopId === shop.id) return true;
        if (!item.shopId && item.sellerId === shop.ownerId && ownerPrimaryShopId.get(shop.ownerId) === shop.id) {
          return true;
        }
        return false;
      });
      matchedItems.forEach((item) => consumedListingIds.add(item.id));

      const categories = Array.from(
        new Set([shop.category, ...matchedItems.map((i) => i.category)].filter(Boolean))
      );
      const minDist =
        matchedItems.length > 0
          ? Math.min(...matchedItems.map((i) => calculateDistanceKm(userCoords.lat, userCoords.lng, i.lat, i.lng)))
          : 0;

      entries.push({
        key: `shop_${shop.id}`,
        shopId: shop.id,
        isRegisteredShop: true,
        sellerId: shop.ownerId,
        storeName: shop.shopName,
        shopUsername: shop.shopUsername,
        ownerUsername: prof?.username || shop.ownerUsername,
        tagline:
          shop.tagline ||
          (shop.codEnabled
            ? 'Direct storefront with Cash on Delivery & buyer protection'
            : 'Verified shop catalog with online checkout'),
        description: shop.description,
        buyLink: shop.buyLink,
        city: shop.city || prof?.city || browseCountry.name,
        state: shop.state || prof?.state || '',
        countryCode: shop.countryCode,
        verified: Boolean(shop.verified || prof?.verificationStatus === 'verified'),
        codEnabled: Boolean(shop.codEnabled && codFeatureEnabled),
        localDeliveryFee: shop.localDeliveryFee ?? 0,
        nationalDeliveryFee: shop.nationalDeliveryFee ?? 0,
        ratingAvg:
          prof?.ratingAvg && prof.ratingAvg > 0
            ? prof.ratingAvg
            : shop.verified
            ? 4.9
            : 4.7,
        ratingCount: prof?.ratingCount ?? 0,
        completedSales: prof?.completedSales ?? 0,
        avgResponseMinutes: prof?.avgResponseMinutes,
        avatarUrl: shop.logoUrl || prof?.avatarUrl,
        coverUrl: shop.coverUrl || prof?.coverUrl,
        isUnclaimedProfile: prof?.isUnclaimedProfile,
        distanceKm: Number.isFinite(minDist) ? minDist : 0,
        categories: categories.filter((c): c is string => Boolean(c)),
        products: matchedItems,
        videoProducts: matchedItems.filter((p) => Boolean(p.videoUrl)),
        profile: prof,
        shopRecord: shop,
      });
    }

    // 2. Group remaining legacy single-store listings not attached to a Shop doc
    const legacyGrouped = new Map<string, Listing[]>();
    for (const item of storeListings) {
      if (consumedListingIds.has(item.id)) continue;
      const list = legacyGrouped.get(item.sellerId) || [];
      list.push(item);
      legacyGrouped.set(item.sellerId, list);
    }

    legacyGrouped.forEach((items, sellerId) => {
      const prof = profileMap[sellerId];
      const lead = items[0];
      const categories = Array.from(new Set(items.map((i) => i.category)));
      const anyCod = items.some((i) => Boolean(i.codAvailable));
      const minDist = Math.min(
        ...items.map((i) => calculateDistanceKm(userCoords.lat, userCoords.lng, i.lat, i.lng))
      );

      entries.push({
        key: `legacy_${sellerId}`,
        isRegisteredShop: false,
        sellerId,
        storeName: prof?.storeName || lead.storeName || prof?.displayName || lead.sellerName,
        shopUsername: lead.shopUsername || undefined,
        ownerUsername: prof?.username || lead.sellerUsername,
        tagline:
          prof?.storeTagline ||
          (anyCod
            ? 'Direct storefront with Cash on Delivery & buyer protection'
            : 'Verified retail catalog with escrow checkout'),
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
        videoProducts: items.filter((p) => Boolean(p.videoUrl)),
        profile: prof,
      });
    });

    return entries;
  }, [countryRegisteredShops, storeListings, profileMap, userCoords.lat, userCoords.lng, codFeatureEnabled, browseCountry.name]);

  // Active dedicated storefront (if navigated to a specific shop)
  const activeShop = useMemo<StoreEntry | null>(() => {
    if (!effectiveShopTarget) return null;
    const { shopId, shopUsername, ownerId } = effectiveShopTarget;
    if (shopId) {
      const byId = storeEntries.find((s) => s.shopId === shopId || s.key === shopId);
      if (byId) return byId;
    }
    if (shopUsername) {
      const cleanHandle = shopUsername.trim().replace(/^@+/, '').toLowerCase();
      const byHandle = storeEntries.find(
        (s) => s.shopUsername?.toLowerCase() === cleanHandle || s.ownerUsername?.toLowerCase() === cleanHandle
      );
      if (byHandle) return byHandle;
    }
    if (ownerId) {
      const byOwner = storeEntries.find((s) => s.sellerId === ownerId);
      if (byOwner) return byOwner;
    }
    // Check across all countries' shops if user arrived from deep link
    if (shopId || shopUsername) {
      const cleanHandle = shopUsername?.trim().replace(/^@+/, '').toLowerCase();
      const globalMatch = shops.find(
        (s) =>
          (shopId && s.id === shopId) ||
          (cleanHandle && s.shopUsername.toLowerCase() === cleanHandle)
      );
      if (globalMatch) {
        const items = listings.filter(
          (l) =>
            l.status === 'active' &&
            (l.shopId === globalMatch.id || (!l.shopId && l.sellerId === globalMatch.ownerId))
        );
        return {
          key: `shop_${globalMatch.id}`,
          shopId: globalMatch.id,
          isRegisteredShop: true,
          sellerId: globalMatch.ownerId,
          storeName: globalMatch.shopName,
          shopUsername: globalMatch.shopUsername,
          ownerUsername: globalMatch.ownerUsername,
          tagline: globalMatch.tagline || 'Direct Bikay Storefront',
          description: globalMatch.description,
          buyLink: globalMatch.buyLink,
          city: globalMatch.city || browseCountry.name,
          state: globalMatch.state || '',
          countryCode: globalMatch.countryCode,
          verified: Boolean(globalMatch.verified),
          codEnabled: Boolean(globalMatch.codEnabled && codFeatureEnabled),
          localDeliveryFee: globalMatch.localDeliveryFee ?? 0,
          nationalDeliveryFee: globalMatch.nationalDeliveryFee ?? 0,
          ratingAvg: globalMatch.verified ? 4.9 : 4.7,
          ratingCount: 0,
          completedSales: 0,
          avatarUrl: globalMatch.logoUrl,
          coverUrl: globalMatch.coverUrl,
          distanceKm: 0,
          categories: globalMatch.category ? [globalMatch.category] : ['General Store'],
          products: items,
          videoProducts: items.filter((p) => Boolean(p.videoUrl)),
          shopRecord: globalMatch,
        };
      }
    }
    return null;
  }, [effectiveShopTarget, storeEntries, shops, listings, codFeatureEnabled]);

  useEffect(() => {
    setStorefrontSubTab('products');
  }, [activeShop?.key]);

  // Live Shop @shopUsername checker inside registration modal
  useEffect(() => {
    if (!showShopModal) return;
    const clean = shopUsernameInput.trim().replace(/^@+/, '').toLowerCase();
    if (!clean) {
      setShopUsernameState({ checking: false, available: null });
      return;
    }
    const localCheck = isUsernameReservedOrTaken(clean, user?.uid, 'shop', editingShop?.id);
    if (localCheck.blocked) {
      setShopUsernameState({ checking: false, available: false, reason: localCheck.reason });
      return;
    }
    let cancelled = false;
    setShopUsernameState({ checking: true, available: null });
    const timer = window.setTimeout(() => {
      void checkUsernameAvailabilityRemote(clean, user?.uid, 'shop', editingShop?.id).then((res) => {
        if (cancelled) return;
        setShopUsernameState({
          checking: false,
          available: res.available,
          reason: res.reason,
        });
      });
    }, 280);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    showShopModal,
    shopUsernameInput,
    editingShop?.id,
    user?.uid,
    isUsernameReservedOrTaken,
    checkUsernameAvailabilityRemote,
  ]);

  const openCreateShopModal = () => {
    if (!user) {
      openAuthModal('login');
      showToast('Sign in to register your Shop username');
      return;
    }
    if (!shopRegistrationEnabled) {
      showToast('New Shop registration is currently disabled by Admin.');
      return;
    }
    if (!usageQuota.canCreateShop) {
      const capLabel = usageQuota.maxShops === 1 ? 'Free (1 shop)' : usageQuota.maxShops === 5 ? 'Pro (5 shops)' : `${usageQuota.maxShops} shops`;
      showToast(`Shop limit reached on ${capLabel}. Upgrade plan for up to 5 (Pro) or 10 (Gold) shops.`);
      return;
    }
    setEditingShop(null);
    setShopNameInput('');
    setShopUsernameInput('');
    setShopCategoryInput('General Store');
    setShopTaglineInput('');
    setShopDescInput('');
    setShopBuyLinkInput('');
    setShopCodInput(true);
    setShopLocalFeeInput('0');
    setShopNationalFeeInput('0');
    setShowShopModal(true);
  };

  const openEditShopModal = (shop: Shop) => {
    setEditingShop(shop);
    setShopNameInput(shop.shopName);
    setShopUsernameInput(shop.shopUsername);
    setShopCategoryInput(shop.category || 'General Store');
    setShopTaglineInput(shop.tagline || '');
    setShopDescInput(shop.description || '');
    setShopBuyLinkInput(shop.buyLink || '');
    setShopCodInput(shop.codEnabled);
    setShopLocalFeeInput(String(shop.localDeliveryFee ?? 0));
    setShopNationalFeeInput(String(shop.nationalDeliveryFee ?? 0));
    setShowShopModal(true);
  };

  const handleSaveShopForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopNameInput.trim() || !shopUsernameInput.trim()) {
      showToast('Shop name and unique @shopusername are required');
      return;
    }
    setSavingShop(true);
    try {
      const taxMapped = mapLegacyCategoryToTaxonomy(shopCategoryInput);
      const saved = await createOrUpdateShop({
        id: editingShop?.id,
        shopName: shopNameInput.trim(),
        shopUsername: shopUsernameInput.trim(),
        category: shopCategoryInput,
        primaryCategoryId: taxMapped.categoryId,
        tagline: shopTaglineInput.trim(),
        description: shopDescInput.trim(),
        buyLink: shopBuyLinkInput.trim(),
        codEnabled: shopCodInput,
        localDeliveryFee: Number(shopLocalFeeInput) || 0,
        nationalDeliveryFee: Number(shopNationalFeeInput) || 0,
        active: true,
      });
      if (saved) {
        setShowShopModal(false);
        setShopTarget({ shopId: saved.id, shopUsername: saved.shopUsername, ownerId: saved.ownerId });
      }
    } finally {
      setSavingShop(false);
    }
  };

  const availableCategories = useMemo(() => {
    const counts = new Map<string, number>();
    storeListings.forEach((l) => {
      counts.set(l.category, (counts.get(l.category) || 0) + 1);
    });
    countryRegisteredShops.forEach((s) => {
      if (s.category) counts.set(s.category, (counts.get(s.category) || 0) + 1);
    });
    return ['All', ...Array.from(counts.keys()).sort((a, b) => (counts.get(b) || 0) - (counts.get(a) || 0))];
  }, [storeListings, countryRegisteredShops]);

  const filteredStores = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = storeEntries.filter((store) => {
      const ownerProfile = profileMap[store.sellerId];
      const isOwnStore = Boolean(user && user.uid === store.sellerId);
      if (ownerProfile?.privacySettings?.hideFromSearch && !isOwnStore) {
        const exactHandleMatch =
          Boolean(q) &&
          (store.shopUsername?.toLowerCase() === q.replace(/^@/, '') ||
            store.ownerUsername?.toLowerCase() === q.replace(/^@/, ''));
        if (!exactHandleMatch) return false;
      }
      if (activeTab === 'cod' && !store.codEnabled) return false;
      if (activeTab === 'free_local' && store.localDeliveryFee > 0) return false;
      if (activeTab === 'verified' && !store.verified) return false;
      if (activeTab === 'followed') {
        const stats = store.shopId ? getTargetSocialStats('shop', store.shopId) : null;
        if (!followedSellerIds.includes(store.sellerId) && !stats?.isFollowing) return false;
      }
      if (selectedCategory !== 'All' && !store.categories.includes(selectedCategory)) return false;
      if (q) {
        const hay = [
          store.storeName,
          store.shopUsername || '',
          store.ownerUsername || '',
          store.tagline,
          store.description || '',
          store.city,
          store.state,
          ...store.categories,
          ...store.products.flatMap((p) => [p.title, ...(p.hashtags || []), ...(p.seoKeywords || [])]),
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
  }, [storeEntries, profileMap, user, activeTab, selectedCategory, searchQuery, sortBy, followedSellerIds, getTargetSocialStats]);

  const storeBySellerId = useMemo(() => {
    const map = new Map<string, StoreEntry>();
    for (const store of storeEntries) {
      if (store.shopId) map.set(store.shopId, store);
      if (!map.has(store.sellerId)) map.set(store.sellerId, store);
    }
    return map;
  }, [storeEntries]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = storeListings.filter((item) => {
      const store = (item.shopId ? storeBySellerId.get(item.shopId) : undefined) || storeBySellerId.get(item.sellerId);
      if (browseMode === 'videos' && !item.videoUrl) return false;
      if (activeTab === 'cod' && !(item.codAvailable && codFeatureEnabled)) return false;
      if (activeTab === 'free_local' && (store?.localDeliveryFee ?? 0) > 0) return false;
      if (activeTab === 'verified' && !item.sellerVerified && !store?.verified) return false;
      if (activeTab === 'followed') {
        const shopStats = item.shopId ? getTargetSocialStats('shop', item.shopId) : null;
        if (!followedSellerIds.includes(item.sellerId) && !shopStats?.isFollowing) return false;
      }
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (q) {
        const hay = [
          item.title,
          item.description,
          item.category,
          item.subcategory || '',
          item.storeName || '',
          item.shopUsername || '',
          item.sellerName,
          item.city,
          ...(item.hashtags || []),
          ...(item.seoKeywords || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'delivery_fee') {
        const feeA = storeBySellerId.get(a.shopId || a.sellerId)?.localDeliveryFee ?? 0;
        const feeB = storeBySellerId.get(b.shopId || b.sellerId)?.localDeliveryFee ?? 0;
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
    storeBySellerId,
    browseMode,
    activeTab,
    selectedCategory,
    searchQuery,
    sortBy,
    codFeatureEnabled,
    followedSellerIds,
    getTargetSocialStats,
    userCoords.lat,
    userCoords.lng,
  ]);

  const videoCount = useMemo(
    () => storeListings.filter((l) => Boolean(l.videoUrl)).length,
    [storeListings]
  );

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

  const hasActiveFilters = Boolean(
    searchQuery.trim() || activeTab !== 'all' || selectedCategory !== 'All'
  );

  const resetShopFilters = () => {
    setSearchQuery('');
    setActiveTab('all');
    setSelectedCategory('All');
  };

  const handleShareStore = async (store: StoreEntry) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const handle = store.shopUsername || store.ownerUsername;
    const url = store.shopUsername
      ? `${origin}/?shop=${encodeURIComponent(store.shopUsername)}`
      : handle
      ? `${origin}/@${handle}`
      : `${origin}/?user=${encodeURIComponent(store.sellerId)}`;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: `${store.storeName} on Bikay`,
          text: store.tagline,
          url,
        });
        return;
      }
    } catch {
      // Fall through to clipboard copy
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast(`Copied ${store.storeName} link`);
    } catch {
      showToast('Shop link ready to share');
    }
  };

  const handleMessageShop = async (store: StoreEntry) => {
    const convId = await startDirectMessage({
      targetUserId: store.sellerId,
      targetName: store.storeName,
      shopId: store.shopId,
      shopName: store.storeName,
    });
    if (convId) {
      onOpenChat?.(convId);
    }
  };

  const cartSubtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.price * item.qty, 0),
    [cartItems]
  );

  const renderProductCard = (item: Listing, showShortVideoPlayer = false) => {
    const variants = item.variants || [];
    const activeVariant = selectedVariantByListing[item.id] || variants[0] || undefined;
    const inBagQty = getCartQtyForListing(item.id, activeVariant);
    const isOwn = Boolean(user && user.uid === item.sellerId);
    const discountPct =
      item.previousPrice && item.previousPrice > item.price
        ? Math.round(((item.previousPrice - item.price) / item.previousPrice) * 100)
        : 0;
    const validBuyLink = toSafeExternalUrl(item.buyLink) || '';

    return (
      <article
        key={item.id}
        className="bk-listing-card bk-surface flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 transition-transform hover:-translate-y-0.5"
      >
        <div>
          {shortVideosEnabled && showShortVideoPlayer && item.videoUrl ? (
            <div className="aspect-[16/10] w-full overflow-hidden bg-slate-950 relative">
              <video
                src={item.videoUrl}
                poster={item.imageUrls?.[0]}
                controls
                playsInline
                preload="metadata"
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onSelectListing(item)}
              className="relative block w-full text-left cursor-pointer"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
                <ListingVisual
                  imageUrls={item.imageUrls}
                  title={item.title}
                  category={item.category}
                  dataSaver={dataSaverMode}
                />
              </div>
              {shortVideosEnabled && item.videoUrl && (
                <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-slate-950/80 px-2 py-0.5 text-[10px] font-semibold text-white">
                  <Film className="h-3 w-3" />
                  <span>Short Video</span>
                </span>
              )}
            </button>
          )}

          <div className="p-3.5 sm:p-4 space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() =>
                  setShopTarget({
                    shopId: item.shopId,
                    shopUsername: item.shopUsername,
                    ownerId: item.sellerId,
                  })
                }
                className="truncate font-semibold hover:underline cursor-pointer text-left"
              >
                {item.storeName || item.sellerName}
                {item.shopUsername ? ` · @${item.shopUsername}` : ''}
              </button>
              {typeof item.stockQty === 'number' && item.stockQty === 0 ? (
                <span className="shrink-0 font-mono-tabular font-semibold text-rose-600 dark:text-rose-400">
                  Out of stock
                </span>
              ) : typeof item.stockQty === 'number' && item.stockQty <= 5 ? (
                <span className="shrink-0 font-mono-tabular font-semibold bk-accent-text">
                  {item.stockQty} left
                </span>
              ) : null}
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

        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 dark:border-slate-800 px-3.5 py-2.5 sm:px-4">
          {validBuyLink ? (
            <a
              href={validBuyLink}
              target="_blank"
              rel="noopener noreferrer"
              className="bk-control bk-btn-accent inline-flex flex-1 items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold min-h-[38px] whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              <span>Buy Link</span>
            </a>
          ) : (() => {
            const isOutOfStock = item.stockQty === 0;
            const maxStock =
              typeof item.stockQty === 'number' && item.stockQty > 0
                ? Math.min(20, item.stockQty)
                : 20;
            const atMaxStock = inBagQty >= maxStock;
            if (inBagQty > 0 && !isOwn && escrowEnabled) {
              return (
                <div className="flex flex-1 items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Remove one ${item.title} from bag`}
                    onClick={() => updateCartQty(item.id, activeVariant, inBagQty - 1)}
                    className="bk-control inline-flex h-[38px] w-9 shrink-0 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={atMaxStock || isOutOfStock}
                    onClick={() => addToCart(item, activeVariant, 1)}
                    className="bk-control bk-btn-primary inline-flex flex-1 items-center justify-center gap-1 py-2 px-2 text-xs font-semibold cursor-pointer transition-colors min-h-[38px] disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <Check className="h-3.5 w-3.5 shrink-0" />
                    <span>{atMaxStock ? `Max (${inBagQty})` : `In Bag (${inBagQty}) · +1`}</span>
                  </button>
                </div>
              );
            }
            return (
              <button
                type="button"
                disabled={isOwn || !escrowEnabled || isOutOfStock}
                onClick={() => addToCart(item, activeVariant, 1)}
                className="bk-control bk-btn-accent inline-flex flex-1 items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold cursor-pointer transition-colors min-h-[38px] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {isOwn ? 'Your Product' : isOutOfStock ? 'Out of Stock' : 'Add to Bag'}
                </span>
              </button>
            );
          })()}
          {isOwn && item.status === 'active' && onPromoteProduct && (selfServeAdsEnabled || isAdmin) && (
            <button
              type="button"
              onClick={() => onPromoteProduct(item)}
              className="bk-btn-primary inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold cursor-pointer min-h-[38px] whitespace-nowrap"
            >
              <Flame className="h-3.5 w-3.5 shrink-0" />
              <span>Boost</span>
            </button>
          )}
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
  };

  // Dedicated Single-Shop Storefront View
  if (activeShop) {
    const socialTargetType: 'shop' | 'user' = activeShop.isRegisteredShop ? 'shop' : 'user';
    const socialTargetId = activeShop.shopId || activeShop.sellerId;
    const socialStats = getTargetSocialStats(socialTargetType, socialTargetId);
    const isOwnActiveShop = Boolean(user && user.uid === activeShop.sellerId);
    const activeBuyLink = toSafeExternalUrl(activeShop.buyLink) || '';

    return (
      <div className="bk-container px-3 sm:px-6 lg:px-8 pt-4 pb-24 lg:pb-16 space-y-6">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShopTarget(null)}
            aria-label="Back to all shops"
            title="All Shops"
            className="bk-control bk-surface inline-flex h-[40px] items-center gap-1.5 border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
            <span className="hidden sm:inline">All Shops</span>
          </button>
          <div className="flex items-center gap-1.5 sm:gap-2">
            {isOwnActiveShop && (
              <>
                {activeShop.shopRecord && (
                  <button
                    type="button"
                    onClick={() => openEditShopModal(activeShop.shopRecord!)}
                    aria-label="Edit Shop"
                    title="Edit Shop"
                    className="bk-control bk-surface inline-flex h-[40px] w-[40px] items-center justify-center border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                )}
                {activeShop.shopRecord && onSponsorShop && (selfServeAdsEnabled || isAdmin) && (
                  <button
                    type="button"
                    onClick={() => onSponsorShop(activeShop.shopRecord!)}
                    title="Sponsor Shop"
                    className="bk-btn-primary inline-flex h-[40px] items-center gap-1.5 px-3 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <Megaphone className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden sm:inline">Sponsor</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenSellStoreProduct(activeShop.shopId)}
                  className="bk-btn-accent inline-flex h-[40px] items-center gap-1.5 px-3.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span>Add Product</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => void handleShareStore(activeShop)}
              aria-label="Share Shop"
              title="Share Shop"
              className="bk-control bk-surface inline-flex h-[40px] w-[40px] items-center justify-center border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <Share2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Storefront Banner */}
        <section className="bk-surface overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
          <ProfileCoverBackdrop
            coverUrl={activeShop.coverUrl}
            coverFocus={activeShop.profile?.coverFocus || 'auto'}
            coverAnimation={activeShop.profile?.coverAnimation || 'aurora'}
            dataSaverMode={dataSaverMode}
            heightClass="h-36 sm:h-44"
          >
            <div className="relative z-10 flex h-full items-start justify-between p-4 sm:p-5 text-white">
              <div className="text-xs font-semibold text-white/95 drop-shadow-sm">
                {activeShop.city}{activeShop.state ? `, ${activeShop.state}` : ''} · {activeShop.countryCode}
              </div>
              <div className="font-mono-tabular text-xs font-semibold text-white/95 drop-shadow-sm">
                {activeShop.products.length} products · {activeShop.videoProducts.length} videos
              </div>
            </div>
          </ProfileCoverBackdrop>

          <div className="px-4 sm:px-6 pb-5 pt-3 space-y-4">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="-mt-12 relative z-10 shrink-0">
                  <ProfileAvatar
                    src={activeShop.avatarUrl}
                    name={activeShop.storeName}
                    sizeClass="h-20 w-20 ring-4 ring-white dark:ring-[#121C1B]"
                    roundedClass="rounded-2xl"
                    presenceTier={evaluateLivePresence(activeShop.profile).statusTier}
                    showPresenceDot
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h1 className="font-display text-xl sm:text-2xl font-extrabold leading-tight text-slate-900 dark:text-white break-words">
                      {activeShop.storeName}
                    </h1>
                    <VerificationTicksBadge
                      grantedTicks={activeShop.profile?.grantedTicks}
                      legacyVerified={activeShop.verified}
                    />
                  </div>
                  {activeShop.shopUsername && (
                    <p className="font-mono-tabular text-xs sm:text-sm font-semibold bk-primary-text break-all">
                      @{activeShop.shopUsername}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <button
                      type="button"
                      onClick={() =>
                        onViewProfile({
                          userId: activeShop.sellerId,
                          username: activeShop.ownerUsername,
                          displayName: activeShop.profile?.displayName || activeShop.storeName,
                          verified: activeShop.verified,
                          countryCode: activeShop.countryCode,
                        })
                      }
                      className="font-medium text-slate-700 dark:text-slate-300 hover:underline cursor-pointer"
                    >
                      Owner: {activeShop.profile?.displayName || (activeShop.ownerUsername ? `@${activeShop.ownerUsername}` : 'View Profile')}
                    </button>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      {socialStats.followersCount} followers · {socialStats.subscribersCount} subscribers
                    </span>
                  </div>
                </div>
              </div>

              {/* Follow, Subscribe for Updates, Message Shop, Buy Link */}
              <div className="flex w-full md:w-auto min-w-0 flex-wrap items-center gap-2">
                {!isOwnActiveShop && (
                  <>
                    {socialFollowEnabled && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void toggleFollowTarget(socialTargetType, socialTargetId, {
                              targetName: activeShop.storeName,
                              targetUsername: activeShop.shopUsername || activeShop.ownerUsername,
                              targetOwnerId: activeShop.sellerId,
                            })
                          }
                          className={`bk-control inline-flex items-center gap-1.5 border px-3.5 py-2 text-xs font-semibold cursor-pointer min-h-[40px] ${
                            socialStats.isFollowing
                              ? 'bk-active-primary'
                              : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {socialStats.isFollowing ? (
                            <UserCheck className="h-4 w-4" />
                          ) : (
                            <UserPlus className="h-4 w-4" />
                          )}
                          <span>{socialStats.isFollowing ? 'Following Shop' : 'Follow Shop'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void toggleSubscribeTarget(socialTargetType, socialTargetId, {
                              targetName: activeShop.storeName,
                              targetUsername: activeShop.shopUsername || activeShop.ownerUsername,
                              targetOwnerId: activeShop.sellerId,
                            })
                          }
                          className={`bk-control inline-flex items-center gap-1.5 border px-3.5 py-2 text-xs font-semibold cursor-pointer min-h-[40px] ${
                            socialStats.isSubscribed
                              ? 'bk-btn-primary border-transparent'
                              : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {socialStats.isSubscribed ? (
                            <BellRing className="h-4 w-4" />
                          ) : (
                            <Bell className="h-4 w-4" />
                          )}
                          <span>{socialStats.isSubscribed ? 'Subscribed' : 'Subscribe for Updates'}</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleMessageShop(activeShop)}
                      className="bk-btn-accent inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>Message Shop</span>
                    </button>
                  </>
                )}

                {activeBuyLink && (
                  <a
                    href={activeBuyLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Open Direct Buy Link"
                    title="Direct Shop Buy Link"
                    className="bk-control bk-inset inline-flex h-[40px] items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 text-xs font-semibold text-slate-800 dark:text-slate-100"
                  >
                    <ExternalLink className="h-3.5 w-3.5 bk-accent-text shrink-0" />
                    <span className="hidden sm:inline">Buy Link</span>
                  </a>
                )}
              </div>
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-300">{activeShop.tagline}</p>

            {/* Sub-navigation Tabs inside Storefront */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar border-t border-slate-100 dark:border-slate-800 pt-3">
              {(
                [
                  { id: 'products', label: 'Products', count: activeShop.products.length, Icon: ShoppingBag },
                  { id: 'videos', label: 'Videos', count: activeShop.videoProducts.length, Icon: Film },
                  { id: 'about', label: 'Policy & About', Icon: ShieldCheck },
                ] as const
              ).map((t) => {
                const TIcon = t.Icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setStorefrontSubTab(t.id)}
                    className={`bk-control inline-flex items-center gap-1.5 border px-3.5 py-2 text-xs font-semibold cursor-pointer min-h-[38px] whitespace-nowrap shrink-0 ${
                      storefrontSubTab === t.id
                        ? 'bk-btn-primary border-transparent'
                        : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <TIcon className="h-3.5 w-3.5 shrink-0" />
                    <span>{t.label}</span>
                    {'count' in t && (
                      <span className={`font-mono-tabular ${storefrontSubTab === t.id ? 'text-white/90' : 'text-slate-500 dark:text-slate-400'}`}>
                        {t.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {storefrontSubTab === 'about' ? (
          <section className="bk-surface rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 text-sm text-slate-700 dark:text-slate-300">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              About {activeShop.storeName}
            </h2>
            <p className="leading-relaxed">
              {activeShop.description || activeShop.tagline}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs">
              <div className="bk-inset rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 flex items-start gap-2.5">
                <ShieldCheck className="h-4 w-4 bk-primary-text shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">Payment &amp; Protection</p>
                  <p className="mt-1 text-slate-500 dark:text-slate-400">
                    {activeShop.codEnabled ? 'Cash on Delivery + Escrow' : 'Escrow Checkout'}
                  </p>
                </div>
              </div>
              <div className="bk-inset rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 flex items-start gap-2.5">
                <Truck className="h-4 w-4 bk-accent-text shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">Local City Delivery</p>
                  <p className="mt-1 font-mono-tabular text-slate-500 dark:text-slate-400">
                    {activeShop.localDeliveryFee > 0
                      ? formatCurrency(activeShop.localDeliveryFee, browseCountry.currency, currency)
                      : 'Free local delivery'}
                  </p>
                </div>
              </div>
              <div className="bk-inset rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 flex items-start gap-2.5">
                <Globe className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">Nationwide Shipping</p>
                  <p className="mt-1 font-mono-tabular text-slate-500 dark:text-slate-400">
                    {activeShop.nationalDeliveryFee > 0
                      ? formatCurrency(activeShop.nationalDeliveryFee, browseCountry.currency, currency)
                      : 'Free nationwide delivery'}
                  </p>
                </div>
              </div>
            </div>
          </section>
        ) : storefrontSubTab === 'videos' ? (
          activeShop.videoProducts.length === 0 ? (
            <div className="bk-surface rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-2">
              <Film className="mx-auto h-8 w-8 text-slate-400" />
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                No short product videos uploaded yet in this shop
              </p>
              {isOwnActiveShop && (
                <button
                  type="button"
                  onClick={() => onOpenSellStoreProduct(activeShop.shopId)}
                  className="bk-btn-accent mt-2 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Upload Product + Short Video</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {activeShop.videoProducts.map((item) => renderProductCard(item, true))}
            </div>
          )
        ) : activeShop.products.length === 0 ? (
          <div className="bk-surface rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-2">
            <ShoppingBag className="mx-auto h-8 w-8 text-slate-400" />
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              No products added to {activeShop.storeName} yet
            </p>
            {isOwnActiveShop && (
              <button
                type="button"
                onClick={() => onOpenSellStoreProduct(activeShop.shopId)}
                className="bk-btn-accent mt-2 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Add First Product</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3">
            {activeShop.products.map((item) => renderProductCard(item, false))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bk-container px-3 sm:px-6 lg:px-8 pt-4 pb-24 lg:pb-16 space-y-6">
      {/* 1. Storefront Hero Banner */}
      <section className="bk-surface border border-slate-200 dark:border-slate-800 p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider bk-accent-text">
              {browseCountry.name} ({browseCountry.code}) Storefronts · {currency} ·{' '}
              {codFeatureEnabled ? 'Cash on Delivery & Escrow' : 'Escrow Protected'}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              Shops, Storefronts &amp; Short Product Videos
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Showing{' '}
              <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                {storeEntries.length}
              </span>{' '}
              shop{storeEntries.length === 1 ? '' : 's'} with{' '}
              <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                {storeListings.length}
              </span>{' '}
              product{storeListings.length === 1 ? '' : 's'} in {browseCountry.name}. Follow shops, subscribe for updates, or register your own shop handle.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowLocationPicker(true)}
              className="bk-control bk-inset inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 bk-hover-primary whitespace-nowrap cursor-pointer min-h-[42px]"
            >
              <Globe className="h-4 w-4 bk-accent-text shrink-0" />
              <span>{browseCountry.code}</span>
            </button>

            {userPublic && browseCountry.code !== homeCountry.code && (
              <button
                type="button"
                onClick={() => {
                  resetToHomeCountry();
                  showToast(`Switched back to ${homeCountry.name}`);
                }}
                className="bk-control bk-primary-soft border px-3 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer min-h-[42px]"
              >
                Home ({homeCountry.code})
              </button>
            )}

            <button
              type="button"
              onClick={openCreateShopModal}
              className="bk-control bk-surface inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 bk-hover-primary whitespace-nowrap cursor-pointer min-h-[42px]"
            >
              <Plus className="h-4 w-4 bk-primary-text shrink-0" />
              <span>Open Shop</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenSellStoreProduct(myShops[0]?.id)}
              className="bk-btn-accent inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer min-h-[42px]"
            >
              <Store className="h-4 w-4 shrink-0" />
              <span>Add Product</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCartDrawer(true)}
              aria-label={`Shopping bag (${cartCount})`}
              title="Shopping bag"
              className="bk-control bk-surface inline-flex h-[42px] items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 text-xs font-semibold text-slate-800 dark:text-slate-100 bk-hover-primary whitespace-nowrap cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4 bk-primary-text shrink-0" />
              {cartCount > 0 && (
                <span className="font-mono-tabular font-bold bk-accent-text">{cartCount}</span>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* 1B. My Registered Shops & Plan Quota Strip */}
      {user && (
        <section className="bk-surface border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  My Shops
                </h2>
                <span className="font-mono-tabular text-xs font-semibold bk-primary-text">
                  {usageQuota.activeShopsCount} / {usageQuota.maxShops < 0 ? 'Unlimited' : usageQuota.maxShops} Registered
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  · Free: 1 Shop · Pro: 5 Shops · Gold: 10 Shops
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Your personal profile (@{userPublic?.username || 'profile'}) posts Classified Ads; each Shop has its own unique @shopusername for products &amp; short videos.
              </p>
            </div>
            {shopRegistrationEnabled && (
              <button
                type="button"
                onClick={openCreateShopModal}
                className="bk-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer min-h-[38px]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>
                  {usageQuota.canCreateShop
                    ? 'Register New Shop'
                    : 'Upgrade for More Shops'}
                </span>
              </button>
            )}
          </div>

          {myShops.length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 pt-1">
              {myShops.map((shop) => {
                const count = storeListings.filter(
                  (l) => l.shopId === shop.id || (!l.shopId && l.sellerId === shop.ownerId && myShops[0]?.id === shop.id)
                ).length;
                const stats = getTargetSocialStats('shop', shop.id);
                return (
                  <div
                    key={shop.id}
                    className="bk-inset flex flex-col justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                          {shop.shopName}
                        </p>
                        <p className="truncate text-xs font-semibold bk-primary-text">
                          @{shop.shopUsername} · {shop.category}
                        </p>
                        <p className="mt-1 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                          {count} products · {stats.followersCount} followers · {stats.subscribersCount} subscribers
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setShopTarget({
                            shopId: shop.id,
                            shopUsername: shop.shopUsername,
                            ownerId: shop.ownerId,
                          })
                        }
                        className="bk-control bk-surface border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[34px] whitespace-nowrap"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenSellStoreProduct(shop.id)}
                        className="bk-btn-accent inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer min-h-[34px] whitespace-nowrap"
                      >
                        <Plus className="h-3 w-3 shrink-0" />
                        <span>Product</span>
                      </button>
                      {onSponsorShop && (selfServeAdsEnabled || isAdmin) && (
                        <button
                          type="button"
                          onClick={() => onSponsorShop(shop)}
                          aria-label={`Sponsor ${shop.shopName}`}
                          title="Sponsor Shop"
                          className="bk-btn-primary inline-flex h-[34px] w-[34px] items-center justify-center cursor-pointer shrink-0"
                        >
                          <Megaphone className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditShopModal(shop)}
                        aria-label={`Edit ${shop.shopName}`}
                        title="Edit Shop"
                        className="bk-control bk-surface inline-flex h-[34px] w-[34px] items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {confirmDeleteShopId === shop.id ? (
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteShop(shop.id);
                            setConfirmDeleteShopId(null);
                          }}
                          className="rounded-lg bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white cursor-pointer min-h-[34px] whitespace-nowrap"
                        >
                          Delete?
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteShopId(shop.id)}
                          aria-label={`Delete ${shop.shopName}`}
                          title="Delete Shop"
                          className="bk-control bk-surface inline-flex h-[34px] w-[34px] items-center justify-center border border-slate-200 dark:border-slate-700 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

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
              placeholder={`Search @shopusername, shops, #hashtags, or products in ${browseCountry.name}...`}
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

          {/* Segmented View Toggle: Shops vs Products vs Short Videos */}
          <div
            role="group"
            aria-label="Shop browse view"
            className="bk-inset inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 p-1 shrink-0 overflow-x-auto no-scrollbar"
          >
            <button
              type="button"
              onClick={() => setBrowseMode('stores')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors min-h-[34px] ${
                browseMode === 'stores'
                  ? 'bk-btn-primary shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Store className="h-3.5 w-3.5 shrink-0" />
              <span>Shops ({filteredStores.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setBrowseMode('products')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors min-h-[34px] ${
                browseMode === 'products'
                  ? 'bk-btn-primary shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
              <span>Products ({storeListings.length})</span>
            </button>
            {shortVideosEnabled && (
              <button
                type="button"
                onClick={() => setBrowseMode('videos')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors min-h-[34px] ${
                  browseMode === 'videos'
                    ? 'bk-btn-primary shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Film className="h-3.5 w-3.5 shrink-0" />
                <span>Short Videos ({videoCount})</span>
              </button>
            )}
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

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetShopFilters}
                className="bk-control inline-flex items-center gap-1 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[36px] whitespace-nowrap"
              >
                <X className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 3. Directory Content: Storefronts Grid OR All Shop Products / Short Videos Grid */}
      {browseMode === 'stores' ? (
        filteredStores.length === 0 ? (
          <div className="bk-surface border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-3">
            <Store className="mx-auto h-9 w-9 text-slate-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              No shops matched your filters in {browseCountry.name}
            </h2>
            <p className="mx-auto max-w-md text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Try clearing your filter selection, browse all marketplace ads, or launch your own shop with a unique @shopusername.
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
                onClick={openCreateShopModal}
                className="bk-btn-accent px-4 py-2 text-xs font-semibold cursor-pointer min-h-[38px]"
              >
                Register Shop (Free 1)
              </button>
              <button
                type="button"
                onClick={onNavigateExplore}
                className="bk-control border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer min-h-[38px]"
              >
                Explore Main Feed
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredStores.map((store) => {
              const targetType: 'shop' | 'user' = store.isRegisteredShop ? 'shop' : 'user';
              const targetId = store.shopId || store.sellerId;
              const socialStats = getTargetSocialStats(targetType, targetId);
              const isFollowed =
                socialStats.isFollowing || followedSellerIds.includes(store.sellerId);
              const presence = evaluateLivePresence(store.profile);
              const previewItems = store.products.slice(0, 3);
              const isOwnStore = Boolean(user && user.uid === store.sellerId);

              return (
                <article
                  key={store.key}
                  className="bk-surface flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 transition-transform hover:-translate-y-0.5"
                >
                  <div>
                    {/* Store Cover Header */}
                    <button
                      type="button"
                      onClick={() =>
                        setShopTarget({
                          shopId: store.shopId,
                          shopUsername: store.shopUsername,
                          ownerId: store.sellerId,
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
                        <div className="relative z-10 flex h-full items-start justify-between gap-2 p-3 text-white">
                          <span className="text-[11px] font-medium text-white/95 drop-shadow-sm truncate">
                            {store.city}{store.state ? `, ${store.state}` : ''}
                          </span>
                          <span className="font-mono-tabular text-[11px] font-semibold text-white/95 drop-shadow-sm shrink-0">
                            {store.products.length} {store.products.length === 1 ? 'item' : 'items'}
                            {store.videoProducts.length > 0 ? ` · ${store.videoProducts.length} vid` : ''}
                          </span>
                        </div>
                      </ProfileCoverBackdrop>
                    </button>

                    {/* Identity & Clean Unboxed Store Metadata */}
                    <div className="px-4 pt-3 pb-3 space-y-2.5">
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setShopTarget({
                              shopId: store.shopId,
                              shopUsername: store.shopUsername,
                              ownerId: store.sellerId,
                            })
                          }
                          className="-mt-9 relative z-10 shrink-0 cursor-pointer"
                          aria-label={`Open ${store.storeName}`}
                        >
                          <ProfileAvatar
                            src={store.avatarUrl}
                            name={store.storeName}
                            sizeClass="h-14 w-14 ring-4 ring-white dark:ring-[#121C1B]"
                            roundedClass="rounded-xl"
                            presenceTier={presence.statusTier}
                            showPresenceDot={!presence.hiddenByPrivacy}
                          />
                        </button>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              setShopTarget({
                                shopId: store.shopId,
                                shopUsername: store.shopUsername,
                                ownerId: store.sellerId,
                              })
                            }
                            className="flex flex-wrap items-center gap-1.5 text-left text-base font-bold leading-snug text-slate-900 dark:text-white hover:underline cursor-pointer w-full break-words"
                          >
                            <span className="break-words">{store.storeName}</span>
                            <VerificationTicksBadge
                              grantedTicks={store.profile?.grantedTicks}
                              legacyVerified={store.verified}
                              compact
                            />
                          </button>
                          <p className="font-mono-tabular text-xs font-semibold bk-primary-text break-all">
                            {store.shopUsername
                              ? `@${store.shopUsername}`
                              : store.ownerUsername
                              ? `@${store.ownerUsername}`
                              : 'Storefront'}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {store.categories.slice(0, 2).join(' · ')}
                          </p>
                        </div>
                      </div>

                      {!isOwnStore && socialFollowEnabled && (
                        <div className="grid grid-cols-[1fr_auto] gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (store.isRegisteredShop && store.shopId) {
                                void toggleFollowTarget('shop', store.shopId, {
                                  targetName: store.storeName,
                                  targetUsername: store.shopUsername,
                                  targetOwnerId: store.sellerId,
                                });
                              } else {
                                toggleFollowSeller(store.sellerId, store.storeName);
                              }
                            }}
                            aria-label={isFollowed ? `Unfollow ${store.storeName}` : `Follow ${store.storeName}`}
                            className={`bk-control inline-flex items-center justify-center gap-1.5 border px-3 py-1.5 text-xs font-semibold cursor-pointer min-h-[38px] whitespace-nowrap ${
                              isFollowed
                                ? 'bk-active-primary'
                                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {isFollowed ? (
                              <>
                                <UserCheck className="h-3.5 w-3.5 shrink-0" />
                                <span>Following Shop</span>
                              </>
                            ) : (
                              <>
                                <UserPlus className="h-3.5 w-3.5 shrink-0" />
                                <span>Follow Shop</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void toggleSubscribeTarget(targetType, targetId, {
                                targetName: store.storeName,
                                targetUsername: store.shopUsername || store.ownerUsername,
                                targetOwnerId: store.sellerId,
                              })
                            }
                            aria-label={`Subscribe to updates from ${store.storeName}`}
                            title={socialStats.isSubscribed ? 'Subscribed' : 'Subscribe for product updates'}
                            className={`bk-control inline-flex items-center justify-center gap-1.5 border px-3 min-h-[38px] text-xs font-semibold cursor-pointer whitespace-nowrap ${
                              socialStats.isSubscribed
                                ? 'bk-btn-primary border-transparent'
                                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            {socialStats.isSubscribed ? (
                              <BellRing className="h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <Bell className="h-3.5 w-3.5 shrink-0" />
                            )}
                            <span>{socialStats.isSubscribed ? 'Subscribed' : 'Alerts'}</span>
                          </button>
                        </div>
                      )}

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
                      {previewItems.length > 0 ? (
                        <div className="grid grid-cols-3 gap-2 pt-1">
                          {previewItems.map((prod) => (
                            <button
                              key={prod.id}
                              type="button"
                              onClick={() => onSelectListing(prod)}
                              className="group/item overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bk-inset text-left cursor-pointer transition-colors hover:border-slate-300 dark:hover:border-slate-700"
                            >
                              <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
                                <ListingVisual
                                  imageUrls={prod.imageUrls}
                                  title={prod.title}
                                  category={prod.category}
                                  dataSaver={dataSaverMode}
                                  className="transition-transform duration-200 group-hover/item:scale-105"
                                />
                                {prod.videoUrl && (
                                  <span className="absolute bottom-1 right-1 rounded bg-black/75 p-0.5 text-white">
                                    <Film className="h-2.5 w-2.5" />
                                  </span>
                                )}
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
                      ) : (
                        <div className="bk-inset rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-3 text-center text-[11px] text-slate-500 dark:text-slate-400">
                          Freshly registered shop · Upload products &amp; short videos soon
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 px-4 py-3">
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <MapPin className="h-3 w-3 shrink-0" />
                      {store.distanceKm > 0 && store.distanceKm < 1
                        ? 'Nearby'
                        : store.distanceKm > 0
                        ? `${Math.round(store.distanceKm)} km away`
                        : store.city}
                    </span>

                    <div className="flex items-center gap-2">
                      {!isOwnStore && (
                        <button
                          type="button"
                          onClick={() => void handleMessageShop(store)}
                          aria-label={`Message ${store.storeName}`}
                          title="Message Shop"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer transition-colors"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleShareStore(store)}
                        aria-label={`Share ${store.storeName}`}
                        title="Share shop link"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer transition-colors"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setShopTarget({
                            shopId: store.shopId,
                            shopUsername: store.shopUsername,
                            ownerId: store.sellerId,
                          })
                        }
                        className="inline-flex items-center gap-1 text-xs font-bold bk-primary-text hover:underline cursor-pointer whitespace-nowrap"
                      >
                        <span>Explore Shop</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : filteredProducts.length === 0 ? (
        <div className="bk-surface border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-3">
          {browseMode === 'videos' ? (
            <Film className="mx-auto h-9 w-9 text-slate-400" />
          ) : (
            <ShoppingBag className="mx-auto h-9 w-9 text-slate-400" />
          )}
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {browseMode === 'videos'
              ? 'No short product videos matched your search'
              : 'No store products matched your search'}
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
        <div
          className={
            browseMode === 'videos'
              ? 'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3'
              : 'grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3'
          }
        >
          {filteredProducts.map((item) => renderProductCard(item, browseMode === 'videos'))}
        </div>
      )}

      {/* Plan Quotas Comparison & Trust Footer */}
      <section className="bk-surface border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <Award className="h-4 w-4 bk-accent-text shrink-0" />
            <span>
              1 Profile (Ads Only) · Free: 1 Shop · Pro: 5 Shops · Gold: 10 Shops
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 bk-primary-text shrink-0" />
            <span>6-digit handover protection for COD &amp; Escrow orders.</span>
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

      {/* Register / Edit Shop Modal */}
      {showShopModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingShop ? 'Edit Shop' : 'Register New Shop'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-5 backdrop-blur-xs"
        >
          <div className="bk-surface max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                  {editingShop ? `Edit ${editingShop.shopName}` : 'Register Your Shop'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Separate from your personal profile (@{userPublic?.username || 'profile'}). Upload products, short videos, buy links &amp; 5 hashtags.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowShopModal(false)}
                aria-label="Close shop registration modal"
                className="bk-control p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveShopForm(e)} className="space-y-4">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Shop Display Name *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.STORE_NAME_MAX}
                    value={shopNameInput}
                    onChange={(e) => setShopNameInput(e.target.value)}
                    placeholder="e.g. Karam Tech Store"
                    className="bk-inset mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm min-h-[42px]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Unique Shop Username (@handle) *
                  </label>
                  <div className="bk-inset mt-1 flex items-center rounded-xl border border-slate-300 dark:border-slate-700 px-3 min-h-[42px]">
                    <span className="text-sm font-bold text-slate-400">@</span>
                    <input
                      type="text"
                      required
                      maxLength={BLUEPRINT_LIMITS.SHOP_USERNAME_MAX}
                      value={shopUsernameInput}
                      onChange={(e) =>
                        setShopUsernameInput(
                          e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_')
                        )
                      }
                      placeholder="karamtechshop"
                      className="w-full bg-transparent px-1.5 py-2 text-sm focus:outline-none"
                    />
                  </div>
                  {shopUsernameInput.trim() && (
                    <p
                      className={`mt-1 text-[11px] font-medium ${
                        shopUsernameState.checking
                          ? 'text-slate-400'
                          : shopUsernameState.available
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {shopUsernameState.checking
                        ? 'Checking shop username...'
                        : shopUsernameState.available
                        ? `@${shopUsernameInput.trim().replace(/^@+/, '')} is available!`
                        : shopUsernameState.reason || 'Unavailable'}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Primary Shop Category
                  </label>
                  <select
                    value={shopCategoryInput}
                    onChange={(e) => setShopCategoryInput(e.target.value)}
                    className="bk-inset mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm min-h-[42px]"
                  >
                    {SHOP_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Default Buy Link (Optional HTTPS)
                  </label>
                  <input
                    type="url"
                    value={shopBuyLinkInput}
                    onChange={(e) => setShopBuyLinkInput(e.target.value)}
                    placeholder="https://yourstore.com/order"
                    className="bk-inset mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm min-h-[42px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Short Tagline
                </label>
                <input
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.STORE_TAGLINE_MAX}
                  value={shopTaglineInput}
                  onChange={(e) => setShopTaglineInput(e.target.value)}
                  placeholder="Same-day local dispatch · Cash on Delivery available"
                  className="bk-inset mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm min-h-[42px]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Shop Description
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={shopDescInput}
                  onChange={(e) => setShopDescInput(e.target.value)}
                  placeholder="Describe your products, warranty, and delivery hours..."
                  className="bk-inset mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="bk-inset flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shopCodInput}
                    onChange={(e) => setShopCodInput(e.target.checked)}
                    className="h-4 w-4"
                  />
                  <span>Cash on Delivery</span>
                </label>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500">
                    Local Fee ({currency})
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={shopLocalFeeInput}
                    onChange={(e) => setShopLocalFeeInput(e.target.value)}
                    className="bk-inset mt-0.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-mono-tabular text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500">
                    National Fee ({currency})
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={shopNationalFeeInput}
                    onChange={(e) => setShopNationalFeeInput(e.target.value)}
                    className="bk-inset mt-0.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-mono-tabular text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-800 pt-3">
                <button
                  type="button"
                  onClick={() => setShowShopModal(false)}
                  className="bk-control border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer min-h-[40px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingShop || shopUsernameState.available === false}
                  className="bk-btn-accent px-5 py-2 text-xs font-semibold cursor-pointer min-h-[40px] disabled:opacity-60"
                >
                  {savingShop
                    ? 'Saving...'
                    : editingShop
                    ? 'Save Shop Changes'
                    : 'Register Shop'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Floating Quick Store Bag Bar */}
      {cartCount > 0 && (
        <div className="fixed bottom-16 left-1/2 z-30 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 lg:bottom-6">
          <button
            type="button"
            onClick={() => setShowCartDrawer(true)}
            className="bk-btn-primary flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs sm:text-sm font-semibold shadow-2xl cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 shrink-0" />
              <span>
                {cartCount} {cartCount === 1 ? 'item' : 'items'} in Store Bag
              </span>
            </span>
            <span className="font-mono-tabular">
              {formatCurrency(cartSubtotal, cartItems[0]?.currency || currency, currency)} · Checkout →
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
