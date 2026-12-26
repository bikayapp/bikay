import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Bell,
  Bookmark,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Flag,
  Flame,
  Gift,
  Heart,
  LayoutDashboard,
  LayoutGrid,
  LifeBuoy,
  List,
  Loader2,
  Megaphone,
  MoreVertical,
  Package,
  PackageCheck,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Star,
  Store,
  Trash2,
  TrendingDown,
  Truck,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { compressAndUploadImage } from '../lib/imageUploader';
import { toSafeMediaUrl } from '../lib/urlSafety';
import { convertCurrency, formatCurrency } from '../data/localization';
import { useBikay, type SavedSearchPreset } from '../context/BikayContext';
import {
  BLUEPRINT_LIMITS,
  LISTING_CONDITIONS,
  type AdStatus,
  type Advertisement,
  type BoostTier,
  type EscrowOrder,
  type Listing,
  type ListingCondition,
  type ListingMode,
  type ListingStatus,
  type Shop,
} from '../types/marketplace';
import { OrderReceiptModal } from './OrderReceiptModal';
import { RoleSwitcher } from './RoleSwitcher';
import { StoreQrModal } from './StoreQrModal';
import { NotificationsModule } from '../modules/notifications';

function getDaysSinceCreated(createdAt: unknown): number | null {
  let ms = 0;
  if (typeof createdAt === 'number') {
    ms = createdAt;
  } else if (typeof createdAt === 'string') {
    ms = Date.parse(createdAt) || 0;
  } else if (createdAt && typeof createdAt === 'object') {
    const ts = createdAt as { toMillis?: () => number; seconds?: number };
    if (typeof ts.toMillis === 'function') ms = ts.toMillis();
    else if (typeof ts.seconds === 'number') ms = ts.seconds * 1000;
  }
  if (!ms || !Number.isFinite(ms)) return null;
  return Math.max(0, Math.floor((Date.now() - ms) / 86400000));
}

function getEscrowStepIndex(status: EscrowOrder['escrowStatus']): number {
  if (status === 'released') return 3;
  if (status === 'meetup_confirmed') return 2;
  if (status === 'held_in_escrow') return 1;
  return 0; // refunded
}

export interface ActivityIntent {
  target: 'my_ads' | 'orders' | 'saved' | 'packages' | 'alerts';
  ts: number;
}

interface ActivityDashboardProps {
  activityIntent?: ActivityIntent | null;
  onSelectListing: (listing: Listing) => void;
  onOpenSell: (initialMode?: ListingMode) => void;
  onApplySavedSearch?: (preset: SavedSearchPreset) => void;
  onViewProfile?: (target: {
    userId: string;
    displayName?: string;
    verified?: boolean;
    countryCode?: string;
  }) => void;
  onOpenCreateAd?: (
    listing?: Listing,
    editingAd?: Advertisement,
    duplicateFromAd?: Advertisement,
    options?: { prefillShop?: Shop; initialGoal?: 'boost' | 'campaign' }
  ) => void;
  onPreviewAd?: (ad: Advertisement) => void;
  onNavigateExplore?: () => void;
}

type BuyerTab = 'overview' | 'purchases' | 'saved' | 'reviews' | 'alerts';
type SellerTab = 'overview' | 'listings' | 'sales' | 'ads' | 'reviews';

/**
 * Dual-Mode Workspace Dashboard:
 * Switching between Buyer Mode and Seller Mode shows ONLY role-relevant KPIs, queues, and tools.
 */
export const ActivityDashboard: React.FC<ActivityDashboardProps> = ({
  activityIntent,
  onSelectListing,
  onOpenSell,
  onApplySavedSearch,
  onViewProfile,
  onOpenCreateAd,
  onPreviewAd,
  onNavigateExplore,
}) => {
  const {
    user,
    userPublic,
    isAdmin,
    workspaceRole,
    setWorkspaceRole,
    homeCountry,
    myListings,
    myAds,
    myShops,
    adMetrics,
    boostListingWithPackage,
    clearListingBoost,
    extendAdvertisementCampaign,
    wallet,
    isWalletEnabled,
    listings,
    savedListingIds,
    toggleSaveListing,
    savedSearches,
    removeSavedSearchPreset,
    recentlyViewedIds,
    followedSellerIds,
    toggleFollowSeller,
    orders,
    reviews,
    notifications,
    currency,
    effectivePlan,
    usageQuota,
    cartCount,
    addToCart,
    setShowCartDrawer,
    openAuthModal,
    markNotificationRead,
    markAllNotificationsRead,
    createNotification,
    openSupportCenter,
    openReportModal,
    isFeatureEnabled,
    showToast,
  } = useBikay();

  const abuseReportingEnabled = isFeatureEnabled('abuse_reporting');
  const supportEnabled = isFeatureEnabled('support_help_center');
  const selfServeAdsEnabled = isFeatureEnabled('self_serve_ad_campaigns');
  const pinsEnabled = isFeatureEnabled('saved_alerts_pins');
  const reviewsEnabled = isFeatureEnabled('seller_reviews');
  const storeCodEnabled = isFeatureEnabled('storefront_cod');
  const adsPostingEnabled = isFeatureEnabled('classified_ads_posting');

  const [buyerTab, setBuyerTab] = useState<BuyerTab>('overview');
  const [sellerTab, setSellerTab] = useState<SellerTab>('overview');
  const [ordersSubTab, setOrdersSubTab] = useState<'delivery' | 'packages'>('delivery');
  const [savedSubTab, setSavedSubTab] = useState<'favourites' | 'searches'>('favourites');
  const [openListingActionsId, setOpenListingActionsId] = useState<string | null>(null);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState<EscrowOrder['escrowStatus'] | 'all'>('all');
  const [listingSearch, setListingSearch] = useState('');
  const [listingStatusFilter, setListingStatusFilter] = useState<ListingStatus | 'all'>('all');
  const [listingModeFilter, setListingModeFilter] = useState<'all' | ListingMode>('all');
  const [sellerInventoryView, setSellerInventoryView] = useState<'cards' | 'table'>(() => {
    try {
      const saved = window.localStorage.getItem('bikay_seller_inventory_view');
      return saved === 'table' ? 'table' : 'cards';
    } catch {
      return 'cards';
    }
  });
  const [adSearch, setAdSearch] = useState('');
  const [adStatusFilter, setAdStatusFilter] = useState<AdStatus | 'all'>('all');
  const [adSortBy, setAdSortBy] = useState<'newest' | 'views' | 'clicks' | 'ctr' | 'budget'>('newest');
  const [confirmDeleteAdId, setConfirmDeleteAdId] = useState<string | null>(null);
  const [quickBoostListingId, setQuickBoostListingId] = useState<string>('');
  const [payBoostViaWallet, setPayBoostViaWallet] = useState<boolean>(false);

  const [reviewOrder, setReviewOrder] = useState<EscrowOrder | null>(null);
  const [receiptModalState, setReceiptModalState] = useState<{
    order: EscrowOrder;
    perspective: 'buyer' | 'seller';
  } | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editCondition, setEditCondition] = useState<ListingCondition>('Like New');
  const [editDesc, setEditDesc] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [boostMenuListingId, setBoostMenuListingId] = useState<string | null>(null);
  const [trackingOrder, setTrackingOrder] = useState<EscrowOrder | null>(null);
  const [courierDraft, setCourierDraft] = useState('');
  const [trackingDraft, setTrackingDraft] = useState('');
  const [disputeOrder, setDisputeOrder] = useState<EscrowOrder | null>(null);
  const [disputeReasonDraft, setDisputeReasonDraft] = useState('');
  const [showStoreQr, setShowStoreQr] = useState(false);

  // Sync deep-route intent from bottom dock "My Ads" or Account Hub tiles
  useEffect(() => {
    if (!activityIntent) return;
    if (activityIntent.target === 'my_ads') {
      setWorkspaceRole('seller');
      setSellerTab('listings');
    } else if (activityIntent.target === 'orders') {
      setOrdersSubTab('delivery');
      if (workspaceRole === 'seller') setSellerTab('sales');
      else setBuyerTab('purchases');
    } else if (activityIntent.target === 'packages') {
      setOrdersSubTab('packages');
      if (workspaceRole === 'seller') setSellerTab('sales');
      else setBuyerTab('purchases');
    } else if (activityIntent.target === 'saved') {
      setWorkspaceRole('buyer');
      setBuyerTab('saved');
      setSavedSubTab('favourites');
    } else if (activityIntent.target === 'alerts') {
      setWorkspaceRole('buyer');
      setBuyerTab('alerts');
    }
  }, [activityIntent?.ts]); // eslint-disable-line react-hooks/exhaustive-deps

  // Close listing Actions menu on outside click
  useEffect(() => {
    if (!openListingActionsId) return;
    const onOutside = (e: MouseEvent) => {
      if (!(e.target as HTMLElement | null)?.closest(`[data-listing-actions="${openListingActionsId}"]`)) {
        setOpenListingActionsId(null);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [openListingActionsId]);

  const handleSetInventoryView = (mode: 'cards' | 'table') => {
    setSellerInventoryView(mode);
    try {
      window.localStorage.setItem('bikay_seller_inventory_view', mode);
    } catch {
      // ignore storage failure
    }
  };

  // Buyer-scoped derived data
  const buyerOrders = useMemo(
    () => (user ? orders.filter((o) => o.buyerId === user.uid) : []),
    [orders, user]
  );
  const activeBuyerOrders = useMemo(
    () =>
      buyerOrders.filter(
        (o) => o.escrowStatus === 'held_in_escrow' || o.escrowStatus === 'meetup_confirmed'
      ),
    [buyerOrders]
  );
  const totalBuyerSpent = useMemo(
    () =>
      buyerOrders
        .filter((o) => o.escrowStatus !== 'refunded')
        .reduce((sum, o) => sum + convertCurrency(o.totalAmount, o.currency, currency), 0),
    [buyerOrders, currency]
  );
  const buyerHeldAmount = useMemo(
    () =>
      activeBuyerOrders.reduce(
        (sum, o) => sum + convertCurrency(o.totalAmount, o.currency, currency),
        0
      ),
    [activeBuyerOrders, currency]
  );
  const savedListings = useMemo(
    () => listings.filter((l) => savedListingIds.includes(l.id)),
    [listings, savedListingIds]
  );
  const savedPriceDrops = useMemo(
    () => savedListings.filter((l) => typeof l.previousPrice === 'number' && l.previousPrice > l.price),
    [savedListings]
  );
  const recentlyViewedListings = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => listings.find((l) => l.id === id))
        .filter((l): l is Listing => Boolean(l))
        .slice(0, 4),
    [recentlyViewedIds, listings]
  );
  const buyerWrittenReviews = useMemo(
    () => (user ? reviews.filter((r) => r.reviewerId === user.uid) : []),
    [reviews, user]
  );
  const awaitingBuyerReviews = useMemo(
    () =>
      buyerOrders.filter(
        (o) => o.escrowStatus === 'released' && !reviews.some((r) => r.orderId === o.id)
      ),
    [buyerOrders, reviews]
  );

  // Seller-scoped derived data
  const sellerOrders = useMemo(
    () => (user ? orders.filter((o) => o.sellerId === user.uid) : []),
    [orders, user]
  );
  const pendingSellerOrders = useMemo(
    () =>
      sellerOrders.filter(
        (o) => o.escrowStatus === 'held_in_escrow' || o.escrowStatus === 'meetup_confirmed'
      ),
    [sellerOrders]
  );
  const totalSellerRevenue = useMemo(
    () =>
      sellerOrders
        .filter((o) => o.escrowStatus !== 'refunded')
        .reduce((sum, o) => sum + convertCurrency(o.amount, o.currency, currency), 0),
    [sellerOrders, currency]
  );
  const sellerReleasedRevenue = useMemo(
    () =>
      sellerOrders
        .filter((o) => o.escrowStatus === 'released')
        .reduce((sum, o) => sum + convertCurrency(o.amount, o.currency, currency), 0),
    [sellerOrders, currency]
  );
  const sellerHeldRevenue = useMemo(
    () =>
      pendingSellerOrders.reduce(
        (sum, o) => sum + convertCurrency(o.amount, o.currency, currency),
        0
      ),
    [pendingSellerOrders, currency]
  );
  const activeMyListings = useMemo(
    () => myListings.filter((l) => l.status === 'active'),
    [myListings]
  );
  const pendingMyListings = useMemo(
    () => myListings.filter((l) => l.status === 'pending_verification'),
    [myListings]
  );
  const rejectedMyListings = useMemo(
    () => myListings.filter((l) => l.status === 'rejected'),
    [myListings]
  );
  const expiringSoonListings = useMemo(
    () =>
      activeMyListings.filter((l) => {
        if (l.autoRelist) return false;
        const age = getDaysSinceCreated(l.createdAt);
        return age !== null && age >= 23;
      }),
    [activeMyListings]
  );
  const totalMyListingViews = useMemo(
    () => myListings.reduce((sum, l) => sum + (l.viewsCount || 0), 0),
    [myListings]
  );
  const sellerAdStats = useMemo(() => {
    let impressions = 0;
    let clicks = 0;
    let activeCount = 0;
    let pendingCount = 0;
    let dailyBudgetTotal = 0;
    for (const ad of myAds) {
      if (ad.status === 'active') {
        activeCount += 1;
        if (typeof ad.dailyBudgetUsd === 'number' && ad.dailyBudgetUsd > 0) {
          dailyBudgetTotal += ad.dailyBudgetUsd;
        }
      }
      if (ad.status === 'pending_review') pendingCount += 1;
      const m = adMetrics[ad.id];
      if (m) {
        impressions += m.impressions;
        clicks += m.clicks;
      }
    }
    const ctr = impressions > 0 ? ((clicks / impressions) * 100).toFixed(1) : '0.0';
    return { impressions, clicks, ctr, activeCount, pendingCount, dailyBudgetTotal };
  }, [myAds, adMetrics]);

  const filteredMyAds = useMemo(() => {
    const q = adSearch.trim().toLowerCase();
    const list = myAds.filter((ad) => {
      if (adStatusFilter !== 'all' && ad.status !== adStatusFilter) return false;
      if (q) {
        const hay = `${ad.title} ${ad.tagline} ${ad.sponsorName} ${ad.targetCity || ''} ${ad.promoBadge || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (adSortBy === 'views') {
        return (adMetrics[b.id]?.impressions || 0) - (adMetrics[a.id]?.impressions || 0);
      }
      if (adSortBy === 'clicks') {
        return (adMetrics[b.id]?.clicks || 0) - (adMetrics[a.id]?.clicks || 0);
      }
      if (adSortBy === 'ctr') {
        const ma = adMetrics[a.id] || { impressions: 0, clicks: 0 };
        const mb = adMetrics[b.id] || { impressions: 0, clicks: 0 };
        const ctrA = ma.impressions > 0 ? ma.clicks / ma.impressions : 0;
        const ctrB = mb.impressions > 0 ? mb.clicks / mb.impressions : 0;
        return ctrB - ctrA;
      }
      if (adSortBy === 'budget') {
        return (b.dailyBudgetUsd || 0) - (a.dailyBudgetUsd || 0);
      }
      const timeA = a.startsAtMs || 0;
      const timeB = b.startsAtMs || 0;
      return timeB - timeA;
    });
  }, [myAds, adSearch, adStatusFilter, adSortBy, adMetrics]);
  const sellerReceivedReviews = useMemo(
    () => (user ? reviews.filter((r) => r.sellerId === user.uid) : []),
    [reviews, user]
  );

  const activeOrdersPool = workspaceRole === 'buyer' ? buyerOrders : sellerOrders;
  const filteredOrders = useMemo(() => {
    return activeOrdersPool.filter((o) => {
      if (orderFilter !== 'all' && o.escrowStatus !== orderFilter) return false;
      if (orderSearch.trim()) {
        const q = orderSearch.trim().toLowerCase();
        return `${o.listingTitle} ${o.buyerName} ${o.sellerName} ${o.verificationCode}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [activeOrdersPool, orderFilter, orderSearch]);

  const filteredMyListings = useMemo(() => {
    const q = listingSearch.trim().toLowerCase();
    return myListings.filter((l) => {
      if (listingStatusFilter !== 'all' && l.status !== listingStatusFilter) return false;
      const mode: ListingMode = l.listingMode === 'store_product' ? 'store_product' : 'classified_ad';
      if (listingModeFilter !== 'all' && mode !== listingModeFilter) return false;
      if (q && !`${l.title} ${l.category} ${l.city}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [myListings, listingStatusFilter, listingModeFilter, listingSearch]);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  // Firestore Handlers
  const handleMarkListingStatus = async (
    listing: Listing,
    nextStatus: 'active' | 'sold' | 'archived'
  ) => {
    setBusyId(listing.id);
    try {
      await updateDoc(doc(db, 'listings', listing.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      showToast(
        nextStatus === 'active'
          ? 'Listing reactivated and live'
          : nextStatus === 'sold'
          ? 'Marked listing as sold'
          : 'Listing archived'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const openEditModal = (listing: Listing) => {
    setEditingListing(listing);
    setEditTitle(listing.title);
    setEditPrice(String(listing.price));
    setEditCondition(listing.condition);
    setEditDesc(listing.description);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingListing) return;
    const cleanTitle = editTitle.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX);
    const cleanDesc = editDesc.trim().slice(0, BLUEPRINT_LIMITS.DESCRIPTION_MAX);
    const numPrice = Number(editPrice);
    if (cleanTitle.length < BLUEPRINT_LIMITS.TITLE_MIN) {
      showToast('Title must be at least 3 characters');
      return;
    }
    if (cleanDesc.length < BLUEPRINT_LIMITS.DESCRIPTION_MIN) {
      showToast('Description must be at least 10 characters');
      return;
    }
    if (!Number.isFinite(numPrice) || numPrice <= 0) {
      showToast('Enter a valid positive price');
      return;
    }

    setBusyId(editingListing.id);
    try {
      await updateDoc(doc(db, 'listings', editingListing.id), {
        title: cleanTitle,
        description: cleanDesc,
        condition: editCondition,
        price: numPrice,
        status: 'pending_verification',
        updatedAt: serverTimestamp(),
      });
      showToast('Listing updated and submitted for quick verification.');
      setEditingListing(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${editingListing.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteListing = async (listingId: string) => {
    setBusyId(listingId);
    try {
      await deleteDoc(doc(db, 'listings', listingId));
      showToast('Listing removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `listings/${listingId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateOrderStatus = async (
    order: EscrowOrder,
    nextStatus: 'meetup_confirmed' | 'released' | 'refunded'
  ) => {
    setBusyId(order.id);
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        escrowStatus: nextStatus,
        updatedAt: serverTimestamp(),
      });
      const peerId = user?.uid === order.buyerId ? order.sellerId : order.buyerId;
      await createNotification({
        userId: peerId,
        type: 'order_update',
        title: 'Escrow Order Updated',
        body: `Order "${order.listingTitle.slice(0, 40)}" is now ${nextStatus.replace('_', ' ')}.`,
        linkTarget: 'activity',
      });
      showToast(`Order updated to ${nextStatus.replace('_', ' ')}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveTracking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackingOrder) return;
    const cleanCourier = courierDraft.trim().slice(0, 60);
    const cleanTracking = trackingDraft.trim().slice(0, 60);
    if (cleanCourier.length < 2 || cleanTracking.length < 3) {
      showToast('Enter both courier name and tracking number');
      return;
    }
    setBusyId(trackingOrder.id);
    try {
      const updates: Record<string, unknown> = {
        courierName: cleanCourier,
        trackingNumber: cleanTracking,
        updatedAt: serverTimestamp(),
      };
      if (trackingOrder.escrowStatus === 'held_in_escrow') {
        updates.escrowStatus = 'meetup_confirmed';
      }
      await updateDoc(doc(db, 'orders', trackingOrder.id), updates);
      await createNotification({
        userId: trackingOrder.buyerId,
        type: 'order_update',
        title: 'Shipment Tracking Added',
        body: `${cleanCourier} (${cleanTracking}) dispatched for "${trackingOrder.listingTitle.slice(0, 40)}".`,
        linkTarget: 'activity',
      });
      showToast('Courier tracking saved & buyer notified');
      setTrackingOrder(null);
      setCourierDraft('');
      setTrackingDraft('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${trackingOrder.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !disputeOrder) return;
    const cleanReason = disputeReasonDraft.trim().slice(0, 200);
    if (cleanReason.length < 4) {
      showToast('Please describe the issue (at least 4 characters).');
      return;
    }
    setBusyId(disputeOrder.id);
    try {
      await updateDoc(doc(db, 'orders', disputeOrder.id), {
        disputeStatus: 'open',
        disputeReason: cleanReason,
        updatedAt: serverTimestamp(),
      });
      const peerId = user.uid === disputeOrder.buyerId ? disputeOrder.sellerId : disputeOrder.buyerId;
      await createNotification({
        userId: peerId,
        type: 'dispute_update',
        title: 'Escrow Dispute Opened',
        body: `Dispute opened for "${disputeOrder.listingTitle.slice(0, 38)}": ${cleanReason.slice(0, 80)}`,
        linkTarget: 'activity',
      });
      showToast('Dispute opened — Admin resolution team notified');
      setDisputeOrder(null);
      setDisputeReasonDraft('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${disputeOrder.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickPriceDrop = async (listing: Listing) => {
    if (listing.price <= 1) {
      showToast('Price is already at minimum threshold');
      return;
    }
    const reduced = Math.max(1, Math.round(listing.price * 0.9));
    const nextPrice = reduced < listing.price ? reduced : listing.price - 1;
    setBusyId(listing.id);
    try {
      await updateDoc(doc(db, 'listings', listing.id), {
        price: nextPrice,
        previousPrice: listing.price,
        updatedAt: serverTimestamp(),
      });
      showToast(`Price dropped 10% to ${formatCurrency(nextPrice, listing.currency, currency)}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleApplyBoostTier = async (
    listing: Listing,
    tier: Exclude<BoostTier, 'none'>,
    amountUsd: number,
    days: number
  ) => {
    setBusyId(listing.id);
    try {
      const ok = await boostListingWithPackage({
        listing,
        tier,
        amountUsd,
        days,
        payWithWallet: payBoostViaWallet,
      });
      if (ok) {
        setBoostMenuListingId(null);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleStopBoost = async (listingId: string) => {
    setBusyId(listingId);
    try {
      await clearListingBoost(listingId);
    } finally {
      setBusyId(null);
    }
  };

  const handleExtendAd = async (ad: Advertisement, extraDays: number) => {
    setBusyId(ad.id);
    try {
      await extendAdvertisementCampaign(ad, extraDays);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleAutoRelist = async (listing: Listing) => {
    setBusyId(listing.id);
    try {
      const next = !listing.autoRelist;
      await updateDoc(doc(db, 'listings', listing.id), {
        autoRelist: next,
        updatedAt: serverTimestamp(),
      });
      showToast(next ? 'Auto-Relist enabled' : 'Auto-Relist paused');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleClaimFreeFirstBoost = async (listing: Listing) => {
    if (!user || userPublic?.freeFirstBoostUsed || listing.status !== 'active') return;
    setBusyId(listing.id);
    try {
      const ok = await boostListingWithPackage({
        listing,
        tier: 'free_48h',
        amountUsd: 0,
        days: 2,
      });
      if (ok) {
        setBoostMenuListingId(null);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleUploadHandoverProof = async (
    order: EscrowOrder,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusyId(order.id);
    try {
      const url = await compressAndUploadImage(file);
      await updateDoc(doc(db, 'orders', order.id), {
        handoverPhotoUrl: url,
        updatedAt: serverTimestamp(),
      });
      showToast('Handover proof photo attached to escrow order');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to upload handover proof');
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !reviewOrder) return;
    const cleanComment = comment.trim().slice(0, BLUEPRINT_LIMITS.REVIEW_MAX);
    if (cleanComment.length < BLUEPRINT_LIMITS.REVIEW_MIN) {
      showToast('Please write at least 4 characters for your review');
      return;
    }

    const reviewId = `rev_${reviewOrder.id}`;
    setBusyId(reviewId);
    try {
      await setDoc(doc(db, 'reviews', reviewId), {
        id: reviewId,
        orderId: reviewOrder.id,
        listingId: reviewOrder.listingId,
        reviewerId: user.uid,
        reviewerName: (userPublic?.displayName || user.displayName || 'Buyer').slice(0, 80),
        sellerId: reviewOrder.sellerId,
        rating,
        comment: cleanComment,
        createdAt: serverTimestamp(),
      });

      await createNotification({
        userId: reviewOrder.sellerId,
        type: 'new_review',
        title: `New ${rating}-star review received`,
        body: cleanComment.slice(0, 120),
        linkTarget: 'profile',
      });

      showToast('Verified review published');
      setReviewOrder(null);
      setComment('');
      setRating(5);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `reviews/${reviewId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleMyAdPause = async (ad: Advertisement) => {
    const nextStatus = ad.status === 'active' ? 'paused' : 'pending_review';
    setBusyId(ad.id);
    try {
      await updateDoc(doc(db, 'advertisements', ad.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      showToast(nextStatus === 'paused' ? 'Ad campaign paused' : 'Ad submitted for reactivation');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `advertisements/${ad.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteMyAd = async (adId: string) => {
    setBusyId(adId);
    try {
      await deleteDoc(doc(db, 'advertisements', adId));
      setConfirmDeleteAdId(null);
      showToast('Ad campaign deleted');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `advertisements/${adId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleExportAdsCsv = () => {
    if (myAds.length === 0) {
      showToast('No ad campaigns to export yet.');
      return;
    }
    const escapeCell = (val: unknown) => {
      const str = String(val ?? '').replace(/"/g, '""');
      return `"${str}"`;
    };
    const header = [
      'Ad ID',
      'Headline',
      'Status',
      'Placement',
      'Target City',
      'Daily Budget USD',
      'Views',
      'Clicks',
      'CTR %',
      'Offer Code',
    ];
    const rows = filteredMyAds.map((ad) => {
      const m = adMetrics[ad.id] || { impressions: 0, clicks: 0 };
      const ctr = m.impressions > 0 ? ((m.clicks / m.impressions) * 100).toFixed(1) : '0.0';
      return [
        ad.id,
        ad.title,
        ad.status,
        ad.placement,
        ad.targetCity || '',
        ad.dailyBudgetUsd ?? '',
        m.impressions,
        m.clicks,
        ctr,
        ad.promoBadge || '',
      ];
    });
    const csv = [header, ...rows].map((r) => r.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bikay-ad-campaigns-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredMyAds.length} ad campaign(s) to CSV`);
  };

  const handleExportSalesCsv = () => {
    if (sellerOrders.length === 0) {
      showToast('No sales orders available to export yet.');
      return;
    }
    const escapeCell = (val: unknown) => {
      const str = String(val ?? '').replace(/"/g, '""');
      return `"${str}"`;
    };
    const header = [
      'Order ID',
      'Handover Code',
      'Status',
      'Listing Title',
      'Buyer Name',
      'Amount',
      'Escrow Fee',
      'Total',
      'Currency',
      'Courier',
      'Tracking Number',
    ];
    const rows = sellerOrders.map((o) =>
      [
        o.id,
        o.verificationCode,
        o.escrowStatus,
        o.listingTitle,
        o.buyerName,
        o.amount,
        o.protectionFee,
        o.totalAmount,
        o.currency,
        o.courierName || '',
        o.trackingNumber || '',
      ]
        .map(escapeCell)
        .join(',')
    );
    const csv = [header.map(escapeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bikay_seller_orders_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Exported ${sellerOrders.length} sales orders to CSV`);
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <div className="bk-surface border border-slate-200 dark:border-slate-800 p-10 space-y-5">
          <PackageCheck className="mx-auto h-10 w-10 bk-primary-text" />
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Buyer Dashboard &amp; Seller Studio
          </h2>
          <p className="mx-auto max-w-md text-sm text-slate-600 dark:text-slate-300">
            Sign in to switch effortlessly between Buyer purchases &amp; saved price alerts or Seller listings, COD storefront &amp; analytics.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="bk-btn-primary px-6 py-3 text-sm font-semibold cursor-pointer min-h-[44px]"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('register')}
              className="bk-btn-accent px-6 py-3 text-sm font-semibold cursor-pointer min-h-[44px]"
            >
              Create Free Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  const buyerNavItems: {
    id: BuyerTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'purchases', label: 'My Purchases', icon: ShoppingBag, count: buyerOrders.length },
    { id: 'saved', label: 'Saved & Alerts', icon: Bookmark, count: savedListings.length },
    { id: 'reviews', label: 'My Reviews', icon: Star, count: awaitingBuyerReviews.length },
    { id: 'alerts', label: 'Notifications', icon: Bell, count: unreadNotificationsCount },
  ];

  const sellerNavItems: {
    id: SellerTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }[] = [
    { id: 'overview', label: 'Studio Overview', icon: LayoutDashboard },
    { id: 'listings', label: 'Inventory & Ads', icon: Package, count: myListings.length },
    { id: 'sales', label: 'Sales & Orders', icon: Truck, count: sellerOrders.length },
    { id: 'ads', label: 'Ad Campaigns', icon: Megaphone, count: myAds.length },
    { id: 'reviews', label: 'Reviews & Alerts', icon: Star, count: sellerReceivedReviews.length },
  ];

  const renderOrderCard = (order: EscrowOrder, perspective: 'buyer' | 'seller') => {
    const isBuyer = perspective === 'buyer';
    const peerId = isBuyer ? order.sellerId : order.buyerId;
    const peerName = isBuyer ? order.sellerName : order.buyerName;
    const alreadyReviewed = reviews.some((r) => r.orderId === order.id);
    const linkedListing = listings.find((l) => l.id === order.listingId) || null;
    const step = getEscrowStepIndex(order.escrowStatus);

    return (
      <div
        key={order.id}
        className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-4"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {isBuyer ? 'Buyer Purchase' : 'Seller Sale'}
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(order.verificationCode);
                  showToast(`Handover code ${order.verificationCode} copied`);
                }}
                className="inline-flex items-center gap-1 font-mono-tabular font-semibold bk-primary-text hover:underline cursor-pointer"
                title="Copy handover verification code"
              >
                <span>Code: {order.verificationCode}</span>
                <Copy className="h-3 w-3" />
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onViewProfile?.({ userId: peerId, displayName: peerName })}
                className="inline-flex items-center gap-1 font-medium bk-primary-text hover:underline cursor-pointer"
              >
                <User className="h-3 w-3" />
                {isBuyer ? `Seller: ${peerName}` : `Buyer: ${peerName}`}
              </button>
            </div>

            <h3 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
              {order.listingTitle}
            </h3>

            {order.itemsSummary && (
              <p className="text-xs text-slate-600 dark:text-slate-300">Items: {order.itemsSummary}</p>
            )}
            {order.deliveryAddress && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Delivery: {order.deliveryAddress}
              </p>
            )}
            {(order.courierName || order.trackingNumber) && (
              <p className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-medium bk-primary-text">
                <Truck className="h-3.5 w-3.5" />
                Courier: {order.courierName || 'Dispatch'} · Tracking: {order.trackingNumber || 'Pending'}
              </p>
            )}

            <p className="font-mono-tabular text-sm font-semibold text-slate-800 dark:text-slate-100">
              {formatCurrency(order.totalAmount, order.currency, currency)}{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                (incl. escrow protection)
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setReceiptModalState({ order, perspective })}
              className="bk-control inline-flex items-center gap-1 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Receipt</span>
            </button>
            {linkedListing && (
              <button
                type="button"
                onClick={() => onSelectListing(linkedListing)}
                className="bk-control inline-flex items-center gap-1 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>View Item</span>
              </button>
            )}

            {!isBuyer && order.escrowStatus === 'held_in_escrow' && (
              <button
                type="button"
                disabled={busyId === order.id}
                onClick={() => void handleUpdateOrderStatus(order, 'meetup_confirmed')}
                className="bk-btn-primary px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
              >
                Confirm Handover Ready
              </button>
            )}

            {!isBuyer &&
              (order.escrowStatus === 'held_in_escrow' ||
                order.escrowStatus === 'meetup_confirmed') && (
                <button
                  type="button"
                  onClick={() => {
                    setTrackingOrder(order);
                    setCourierDraft(order.courierName || '');
                    setTrackingDraft(order.trackingNumber || '');
                  }}
                  className="bk-control inline-flex items-center gap-1.5 border bk-border-primary px-3 py-2 text-xs font-semibold bk-primary-text whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                >
                  <Truck className="h-3.5 w-3.5" />
                  {order.trackingNumber ? 'Update Tracking' : 'Add Courier Tracking'}
                </button>
              )}

            {isBuyer &&
              (order.escrowStatus === 'held_in_escrow' ||
                order.escrowStatus === 'meetup_confirmed') && (
                <>
                  <button
                    type="button"
                    disabled={busyId === order.id}
                    onClick={() => void handleUpdateOrderStatus(order, 'released')}
                    className="bk-btn-primary px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                  >
                    Confirm & Release Escrow
                  </button>
                  <button
                    type="button"
                    disabled={busyId === order.id}
                    onClick={() => void handleUpdateOrderStatus(order, 'refunded')}
                    className="bk-control border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                  >
                    Request Refund
                  </button>
                </>
              )}

            {(order.escrowStatus === 'held_in_escrow' ||
              order.escrowStatus === 'meetup_confirmed') && (
              <label className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]">
                <Camera className="h-3.5 w-3.5 bk-accent-text" />
                <span>{order.handoverPhotoUrl ? 'Update Proof' : 'Handover Proof'}</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={busyId === order.id}
                  onChange={(e) => void handleUploadHandoverProof(order, e)}
                  className="hidden"
                />
              </label>
            )}

            {(order.escrowStatus === 'held_in_escrow' ||
              order.escrowStatus === 'meetup_confirmed') &&
              (!order.disputeStatus || order.disputeStatus === 'none') && (
                <button
                  type="button"
                  onClick={() => {
                    setDisputeOrder(order);
                    setDisputeReasonDraft('');
                  }}
                  className="bk-control inline-flex items-center gap-1 border border-amber-300 dark:border-amber-800 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Open Dispute
                </button>
              )}

            {isBuyer && reviewsEnabled && order.escrowStatus === 'released' && !alreadyReviewed && (
              <button
                type="button"
                onClick={() => setReviewOrder(order)}
                className="bk-btn-accent inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
              >
                <Star className="h-3.5 w-3.5" />
                Rate Seller
              </button>
            )}

            {supportEnabled && (
              <button
                type="button"
                onClick={() =>
                  openSupportCenter({
                    initialTab: 'contact',
                    initialCategory: 'order_escrow',
                    prefillSubject: `Order help (${order.verificationCode}): ${order.listingTitle.slice(0, 50)}`,
                    relatedId: order.id,
                    pageContext: 'activity_orders',
                  })
                }
                className="bk-control inline-flex items-center gap-1 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium bk-primary-text hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
              >
                <LifeBuoy className="h-3.5 w-3.5" />
                Order Support
              </button>
            )}

            {abuseReportingEnabled && (
              <button
                type="button"
                onClick={() =>
                  openReportModal({
                    targetType: 'order',
                    targetId: order.id,
                    targetTitle: order.listingTitle,
                    targetOwnerId: isBuyer ? order.sellerId : order.buyerId,
                    subtitle: `Order ${order.verificationCode}`,
                  })
                }
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
              >
                <Flag className="h-3.5 w-3.5" />
                Report Issue
              </button>
            )}
          </div>
        </div>

        {/* 3-Step Escrow Fulfillment Progress */}
        {step > 0 ? (
          <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
            <div className="grid grid-cols-3 gap-2 text-[11px]">
              {[
                { num: 1, label: 'Escrow Held' },
                { num: 2, label: 'Confirmed / Dispatched' },
                { num: 3, label: 'Delivered & Released' },
              ].map((st) => {
                const done = step >= st.num;
                return (
                  <div key={st.num} className="space-y-1.5">
                    <div
                      className={`h-1.5 w-full rounded-full ${
                        done
                          ? st.num === 3
                            ? 'bg-emerald-600'
                            : ''
                          : 'bg-slate-200 dark:bg-slate-800'
                      }`}
                      style={done && st.num !== 3 ? { backgroundColor: 'var(--bk-primary)' } : undefined}
                    />
                    <p
                      className={`truncate font-medium ${
                        done
                          ? 'text-slate-900 dark:text-white'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {st.num}. {st.label}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
            Status: Escrow Refunded
          </div>
        )}

        {toSafeMediaUrl(order.handoverPhotoUrl) && (
          <a
            href={toSafeMediaUrl(order.handoverPhotoUrl)!}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bk-inset p-1.5 pr-3 text-xs font-medium bk-primary-text hover:underline"
          >
            <img
              src={toSafeMediaUrl(order.handoverPhotoUrl)!}
              alt="Safe meetup handover proof"
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-lg object-cover"
            />
            <span>Handover Proof Photo Attached</span>
          </a>
        )}

        {order.disputeStatus && order.disputeStatus !== 'none' && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300 space-y-0.5">
            <p className="font-semibold inline-flex items-center gap-1">
              <AlertTriangle className="h-3.5 w-3.5" />
              Dispute: {order.disputeStatus.replace(/_/g, ' ')}
            </p>
            {order.disputeReason && <p>Reason: {order.disputeReason}</p>}
            {order.disputeResolutionNote && (
              <p className="font-medium">Resolution: {order.disputeResolutionNote}</p>
            )}
          </div>
        )}
      </div>
    );
  };

  const listingStatusCounts = useMemo(() => {
    const counts: Record<ListingStatus | 'all', number> = {
      all: myListings.length,
      active: 0,
      pending_verification: 0,
      sold: 0,
      archived: 0,
      rejected: 0,
    };
    for (const l of myListings) {
      if (l.status in counts) counts[l.status] += 1;
    }
    return counts;
  }, [myListings]);

  const boostedMyListings = useMemo(
    () =>
      myListings.filter(
        (l) =>
          l.boostTier &&
          l.boostTier !== 'none' &&
          (!l.boostExpiresAt || l.boostExpiresAt > Date.now())
      ),
    [myListings]
  );

  const renderPackagesPanel = () => {
    const selectedTarget =
      activeMyListings.find((l) => l.id === quickBoostListingId) || activeMyListings[0] || null;
    const formatRemainingBoost = (expiresAt?: number) => {
      if (!expiresAt) return '';
      const diffMs = Math.max(0, expiresAt - Date.now());
      const days = Math.floor(diffMs / 86400000);
      const hours = Math.floor((diffMs % 86400000) / 3600000);
      if (days > 0) return `${days}d ${hours}h left`;
      return `${Math.max(1, hours)}h left`;
    };

    return (
      <div className="space-y-4">
        {/* Simple Plain-English Guide: Post Boost vs Sponsored Campaign */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="bk-surface border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 bk-accent-text shrink-0" />
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Post &amp; Product Boost ($0–$12)
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Instantly pins your existing Ad Post or Shop Product to the top of city &amp; category search results. No extra design needed.
            </p>
          </div>
          <div className="bk-surface border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 bk-primary-text shrink-0" />
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Sponsored Banner, Shop &amp; Video Ads
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Shows custom photo, short video, or @shop storefront banners in Hero, Explore Feed, and Detail Page ad spaces with CTR% analytics.
            </p>
          </div>
        </div>

        {/* Current Active Membership Plan */}
        <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2">
              <Sparkles className="h-4 w-4 bk-accent-text" />
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Active Plan: {effectivePlan.name}
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ad Posts: {usageQuota.activeAdPosts}/
              {usageQuota.maxAdPosts < 0 ? 'Unlimited' : usageQuota.maxAdPosts} · Store Products:{' '}
              {usageQuota.activeStoreProducts}/
              {usageQuota.maxStoreProducts < 0 ? 'Unlimited' : usageQuota.maxStoreProducts} · Shops:{' '}
              {usageQuota.activeShopsCount}/{usageQuota.maxShops < 0 ? 'Unlimited' : usageQuota.maxShops}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {myShops.length > 0 && onOpenCreateAd && (selfServeAdsEnabled || isAdmin) && (
              <button
                type="button"
                onClick={() => onOpenCreateAd(undefined, undefined, undefined, { prefillShop: myShops[0] })}
                className="bk-btn-accent inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
              >
                <Store className="h-3.5 w-3.5" />
                Sponsor @{myShops[0].shopUsername}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setWorkspaceRole('seller');
                setSellerTab('listings');
              }}
              className="bk-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
            >
              Manage Inventory
            </button>
          </div>
        </div>

        {/* 1-Click Quick-Boost Builder for ANY Active Listing */}
        <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="inline-flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
                <Flame className="h-4 w-4 bk-accent-text" />
                1-Click Listing &amp; Product Boost ({boostedMyListings.length} active)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pick any live listing below and boost it immediately using Checkout or your Bikay Wallet.
              </p>
            </div>
            {isWalletEnabled && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bk-inset px-3 py-1.5 text-xs">
                <span className="font-mono-tabular text-slate-600 dark:text-slate-300">
                  Wallet: {wallet ? formatCurrency(wallet.balance, wallet.currency, currency) : '$0.00'}
                </span>
                <button
                  type="button"
                  onClick={() => setPayBoostViaWallet((v) => !v)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    payBoostViaWallet
                      ? 'bk-btn-primary'
                      : 'border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {payBoostViaWallet ? 'Using Wallet' : 'Instant Pay'}
                </button>
              </div>
            )}
          </div>

          {activeMyListings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Post an ad or shop product first to boost it to the top of search results.
              </p>
              <button
                type="button"
                onClick={() => onOpenSell('classified_ad')}
                className="bk-btn-accent px-4 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
              >
                Post Your First Ad
              </button>
            </div>
          ) : (
            <div className="bk-inset rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
                  Target Listing:
                </label>
                <select
                  value={selectedTarget?.id || ''}
                  onChange={(e) => setQuickBoostListingId(e.target.value)}
                  aria-label="Choose listing to boost"
                  className="bk-control bk-surface flex-1 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold min-h-[40px]"
                >
                  {activeMyListings.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title.slice(0, 56)} · {formatCurrency(l.price, l.currency, currency)} (
                      {l.boostTier && l.boostTier !== 'none' ? l.boostTier.replace(/_/g, ' ') : 'Standard'})
                    </option>
                  ))}
                </select>
              </div>

              {selectedTarget && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {!userPublic?.freeFirstBoostUsed && (
                    <button
                      type="button"
                      disabled={busyId === selectedTarget.id}
                      onClick={() => void handleClaimFreeFirstBoost(selectedTarget)}
                      className="bk-btn-accent inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold cursor-pointer min-h-[40px]"
                    >
                      <Gift className="h-3.5 w-3.5" />
                      Free 48h Urgent ($0)
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === selectedTarget.id}
                    onClick={() => void handleApplyBoostTier(selectedTarget, 'urgent', 2, 2)}
                    className="bk-control bk-surface border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[40px]"
                  >
                    Urgent · 2 Days ($2)
                  </button>
                  <button
                    type="button"
                    disabled={busyId === selectedTarget.id}
                    onClick={() => void handleApplyBoostTier(selectedTarget, 'featured_7d', 5, 7)}
                    className="bk-btn-primary inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold cursor-pointer min-h-[40px]"
                  >
                    <Flame className="h-3.5 w-3.5" />
                    Featured · 7 Days ($5)
                  </button>
                  <button
                    type="button"
                    disabled={busyId === selectedTarget.id}
                    onClick={() => void handleApplyBoostTier(selectedTarget, 'spotlight_30d', 12, 30)}
                    className="bk-control bk-surface border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[40px]"
                  >
                    Spotlight · 30 Days ($12)
                  </button>
                </div>
              )}
            </div>
          )}

          {boostedMyListings.length > 0 && (
            <div className="space-y-2.5 pt-1">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Currently Boosted Items ({boostedMyListings.length})
              </p>
              {boostedMyListings.map((item) => (
                <div
                  key={item.id}
                  className="bk-inset flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <img
                      src={item.imageUrls[0]}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-11 w-11 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {item.title}
                      </p>
                      <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                        Tier:{' '}
                        <span className="font-semibold bk-accent-text capitalize">
                          {item.boostTier?.replace(/_/g, ' ')}
                        </span>
                        {item.boostExpiresAt
                          ? ` · ${formatRemainingBoost(item.boostExpiresAt)} (${new Date(item.boostExpiresAt).toLocaleDateString()})`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {item.boostTier !== 'spotlight_30d' && (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleApplyBoostTier(item, 'spotlight_30d', 12, 30)}
                        className="bk-btn-accent px-3 py-1.5 text-xs font-semibold cursor-pointer min-h-[38px]"
                      >
                        Upgrade Spotlight ($12)
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() =>
                        void handleApplyBoostTier(
                          item,
                          (item.boostTier && item.boostTier !== 'none'
                            ? item.boostTier
                            : 'featured_7d') as Exclude<BoostTier, 'none'>,
                          5,
                          7
                        )
                      }
                      className="bk-control border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold bk-primary-text hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[38px]"
                    >
                      +7d Extend ($5)
                    </button>
                    {onOpenCreateAd && (selfServeAdsEnabled || isAdmin) && (
                      <button
                        type="button"
                        onClick={() => onOpenCreateAd(item)}
                        className="bk-control border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[38px]"
                      >
                        Banner Ad
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleStopBoost(item.id)}
                      className="bk-control border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer min-h-[38px]"
                    >
                      Stop Boost
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sponsored Ad Campaigns Summary */}
        <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="inline-flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
                <Megaphone className="h-4 w-4 bk-primary-text" />
                Sponsored Ad Campaigns ({myAds.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Show your offer in Hero Banners, Explore Spotlights, Shops, and Video Ads.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {myAds.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setWorkspaceRole('seller');
                    setSellerTab('ads');
                  }}
                  className="text-xs font-semibold bk-primary-text hover:underline cursor-pointer"
                >
                  Manage All ({myAds.length}) →
                </button>
              )}
              {onOpenCreateAd && (selfServeAdsEnabled || isAdmin) && (
                <button
                  type="button"
                  onClick={() => onOpenCreateAd()}
                  className="bk-btn-accent inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer min-h-[38px]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Launch Promo Ad
                </button>
              )}
            </div>
          </div>
          {myAds.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No banner, video, or spotlight campaigns purchased yet. Launch your first ad in 3 easy steps.
            </p>
          ) : (
            <div className="space-y-2">
              {myAds.slice(0, 4).map((ad) => {
                const m = adMetrics[ad.id] || { impressions: 0, clicks: 0 };
                return (
                  <div
                    key={ad.id}
                    className="bk-inset flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {ad.title}
                      </p>
                      <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                        {ad.status.replace(/_/g, ' ')} · {m.impressions.toLocaleString()} views ·{' '}
                        {m.clicks.toLocaleString()} clicks
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === ad.id}
                        onClick={() => void handleExtendAd(ad, 7)}
                        className="text-xs font-semibold bk-accent-text hover:underline cursor-pointer"
                      >
                        +7d Extend
                      </button>
                      {onOpenCreateAd && (selfServeAdsEnabled || isAdmin) && (
                        <button
                          type="button"
                          onClick={() => onOpenCreateAd(undefined, ad)}
                          className="text-xs font-semibold text-slate-700 dark:text-slate-200 hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                      )}
                      {onPreviewAd && (
                        <button
                          type="button"
                          onClick={() => onPreviewAd(ad)}
                          className="text-xs font-semibold bk-primary-text hover:underline cursor-pointer"
                        >
                          Preview
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderListingManagementCard = (item: Listing) => {
    const hasActiveBoost = Boolean(
      item.boostTier &&
        item.boostTier !== 'none' &&
        (!item.boostExpiresAt || item.boostExpiresAt > Date.now())
    );
    const boostMenuOpen = boostMenuListingId === item.id;
    const actionsMenuOpen = openListingActionsId === item.id;
    const ageDays = getDaysSinceCreated(item.createdAt);
    const remainingDays = ageDays !== null ? Math.max(0, 30 - ageDays) : null;
    const isStoreProduct = item.listingMode === 'store_product';
    const listingLeadsCount = orders.filter((o) => o.listingId === item.id).length;

    return (
      <div
        key={item.id}
        className="bk-surface border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3"
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onSelectListing(item)}
              className="shrink-0 cursor-pointer rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700"
            >
              {item.imageUrls[0] ? (
                <img
                  src={item.imageUrls[0]}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="h-20 w-20 object-cover"
                />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-400">
                  <Package className="h-6 w-6" />
                </div>
              )}
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span
                  className={`font-semibold capitalize ${
                    item.status === 'active'
                      ? 'bk-primary-text'
                      : item.status === 'rejected'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {item.status.replace(/_/g, ' ')}
                </span>
                <span aria-hidden="true">·</span>
                <span>{isStoreProduct ? 'Store Product (COD)' : 'Classified Ad'}</span>
                <span aria-hidden="true">·</span>
                <span>{item.category}</span>
                {hasActiveBoost && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold bk-accent-text">
                      Boost: {item.boostTier?.replace(/_/g, ' ')}
                    </span>
                  </>
                )}
              </div>

              <h3 className="mt-1 truncate font-display text-base font-semibold text-slate-900 dark:text-white">
                {item.title}
              </h3>

              <p className="mt-0.5 font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
                {formatCurrency(item.price, item.currency, currency)}{' '}
                <span className="font-normal text-xs text-slate-500 dark:text-slate-400">
                  · {item.city}
                </span>
                {item.previousPrice && item.previousPrice > item.price ? (
                  <span className="ml-2 text-xs font-normal bk-accent-text line-through">
                    {formatCurrency(item.previousPrice, item.currency, currency)}
                  </span>
                ) : null}
              </p>

              {/* Clean Views & Leads/Orders Metrics Row */}
              <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1 font-mono-tabular">
                  <Eye className="h-3.5 w-3.5 bk-primary-text" />
                  <strong>{item.viewsCount.toLocaleString()}</strong> Views
                </span>
                <span className="inline-flex items-center gap-1 font-mono-tabular">
                  <ShoppingBag className="h-3.5 w-3.5 bk-accent-text" />
                  <strong>{listingLeadsCount}</strong> Orders
                </span>
                {ageDays !== null && remainingDays !== null && (
                  <span className="inline-flex items-center gap-1 font-mono-tabular text-slate-500 dark:text-slate-400">
                    <Clock className="h-3.5 w-3.5" />
                    {item.autoRelist ? 'Auto-renews 30d' : `${remainingDays}d left`}
                  </span>
                )}
              </div>

              {item.moderationNote && (
                <p className="mt-1.5 text-xs text-amber-700 dark:text-amber-300">
                  Moderation: {item.moderationNote}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {item.status === 'active' && (
              <>
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void handleMarkListingStatus(item, 'sold')}
                  className="bk-btn-primary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                >
                  {busyId === item.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  <span>Mark Sold</span>
                </button>

                <button
                  type="button"
                  disabled={busyId === item.id || item.price <= 1}
                  onClick={() => void handleQuickPriceDrop(item)}
                  title="Reduce price by 10% and alert saved buyers"
                  className="bk-control inline-flex items-center gap-1 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold bk-accent-text hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                >
                  <TrendingDown className="h-3.5 w-3.5" />
                  <span>-10% Price</span>
                </button>

                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => setBoostMenuListingId((cur) => (cur === item.id ? null : item.id))}
                  className="bk-btn-accent inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                >
                  <Flame className="h-3.5 w-3.5" />
                  <span>{hasActiveBoost ? 'Boosted' : 'Boost'}</span>
                </button>
              </>
            )}

            {(item.status === 'sold' || item.status === 'archived') && (
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => void handleMarkListingStatus(item, 'active')}
                className="bk-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reactivate</span>
              </button>
            )}

            {(item.status === 'pending_verification' || item.status === 'rejected') && (
              <button
                type="button"
                onClick={() => openEditModal(item)}
                className="bk-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit</span>
              </button>
            )}

            {/* Secondary Actions Dropdown */}
            <div data-listing-actions={item.id} className="relative">
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() =>
                  setOpenListingActionsId((cur) => (cur === item.id ? null : item.id))
                }
                aria-label="More listing actions"
                aria-expanded={actionsMenuOpen}
                className="bk-control bk-surface inline-flex h-[40px] w-[40px] items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
              >
                {busyId === item.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <MoreVertical className="h-4 w-4" />
                )}
              </button>

              {actionsMenuOpen && (
                <div
                  role="menu"
                  className="bk-surface absolute right-0 top-11 z-30 w-52 border border-slate-200 dark:border-slate-700 p-1.5 shadow-xl space-y-0.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setOpenListingActionsId(null);
                      onSelectListing(item);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[38px]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>View Listing</span>
                  </button>

                  {(item.status === 'active' ||
                    item.status === 'pending_verification' ||
                    item.status === 'rejected') && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpenListingActionsId(null);
                        openEditModal(item);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[38px]"
                    >
                      <Pencil className="h-3.5 w-3.5 bk-primary-text" />
                      <span>Edit Details</span>
                    </button>
                  )}

                  {item.status === 'active' && (
                    <>
                      {onOpenCreateAd && (selfServeAdsEnabled || isAdmin) && (
                        <button
                          type="button"
                          onClick={() => {
                            setOpenListingActionsId(null);
                            onOpenCreateAd(item);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium bk-primary-text hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[38px]"
                        >
                          <Megaphone className="h-3.5 w-3.5" />
                          <span>Promote Ad Campaign</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setOpenListingActionsId(null);
                          void handleToggleAutoRelist(item);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[38px]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Auto-Relist: {item.autoRelist ? 'ON' : 'OFF'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const url = `${window.location.origin}/?listing=${encodeURIComponent(item.id)}`;
                          void navigator.clipboard?.writeText(url);
                          showToast('Listing link copied');
                          setOpenListingActionsId(null);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[38px]"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        <span>Copy Share Link</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setOpenListingActionsId(null);
                          void handleMarkListingStatus(item, 'archived');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[38px]"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        <span>Pause / Archive</span>
                      </button>
                    </>
                  )}

                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <button
                    type="button"
                    onClick={() => {
                      setOpenListingActionsId(null);
                      void handleDeleteListing(item.id);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer min-h-[38px]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {boostMenuOpen && item.status === 'active' && (
          <div className="bk-active-accent space-y-2.5 rounded-xl border p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                Boost &amp; Promote &ldquo;{item.title.slice(0, 32)}&rdquo;
              </p>
              {onOpenCreateAd && (selfServeAdsEnabled || isAdmin) && (
                <button
                  type="button"
                  onClick={() => onOpenCreateAd(item)}
                  className="inline-flex items-center gap-1 text-xs font-bold bk-accent-text hover:underline cursor-pointer"
                >
                  <Megaphone className="h-3.5 w-3.5" />
                  Launch Banner / Video Ad →
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {!userPublic?.freeFirstBoostUsed && (
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void handleClaimFreeFirstBoost(item)}
                  className="bk-btn-accent flex flex-col items-start rounded-xl px-3 py-2 text-left cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1 text-xs font-bold">
                    <Gift className="h-3.5 w-3.5" />
                    Free 48h ($0)
                  </span>
                  <span className="text-[10px] opacity-90">First-boost gift</span>
                </button>
              )}
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => void handleApplyBoostTier(item, 'urgent', 2, 2)}
                className="bk-inset flex flex-col items-start rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-left bk-hover-accent cursor-pointer"
              >
                <span className="text-xs font-bold text-slate-900 dark:text-white">Urgent · $2 (2d)</span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">Red Urgent badge</span>
              </button>
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => void handleApplyBoostTier(item, 'featured_7d', 5, 7)}
                className="bk-inset flex flex-col items-start rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-left bk-hover-accent cursor-pointer"
              >
                <span className="text-xs font-bold text-slate-900 dark:text-white">Featured · $5 (7d)</span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">Priority feed rank</span>
              </button>
              <button
                type="button"
                disabled={busyId === item.id}
                onClick={() => void handleApplyBoostTier(item, 'spotlight_30d', 12, 30)}
                className="bk-btn-primary flex flex-col items-start rounded-xl px-3 py-2 text-left cursor-pointer"
              >
                <span className="text-xs font-bold">Spotlight · $12 (30d)</span>
                <span className="text-[10px] opacity-90">Top hero &amp; city pin</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="bk-container px-4 py-6 pb-24 sm:px-6 lg:px-8 space-y-6">
      {/* Top Role Workspace Header */}
      <div className="bk-surface flex flex-col gap-4 border border-slate-200 dark:border-slate-800 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold bk-primary-text">
              {workspaceRole === 'buyer' ? 'Buyer Workspace' : 'Seller Studio'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{userPublic?.displayName || user.displayName || 'Bikay Member'}</span>
            <span aria-hidden="true">·</span>
            <span>
              {userPublic?.city || homeCountry.states[0].cities[0].name}, {homeCountry.code}
            </span>
            {workspaceRole === 'seller' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{effectivePlan.name}</span>
              </>
            )}
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {workspaceRole === 'buyer'
              ? 'Buyer Purchases, Watchlist & Delivery Tracker'
              : userPublic?.hasStore && userPublic.storeName
                ? `${userPublic.storeName} · Seller Studio`
                : 'Seller Listings, Sales & Ad Studio'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <RoleSwitcher />
          {workspaceRole === 'buyer' ? (
            cartCount > 0 ? (
              <button
                type="button"
                onClick={() => setShowCartDrawer(true)}
                className="bk-btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
              >
                <ShoppingBag className="h-4 w-4 bk-accent-text" />
                <span>Store Cart ({cartCount})</span>
              </button>
            ) : onNavigateExplore ? (
              <button
                type="button"
                onClick={onNavigateExplore}
                className="bk-btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
              >
                <span>Browse Deals</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : null
          ) : (
            <button
              type="button"
              onClick={() => onOpenSell('classified_ad')}
              className="bk-btn-accent inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
            >
              <Plus className="h-4 w-4" />
              <span>Post Ad</span>
            </button>
          )}
        </div>
      </div>

      {/* Desktop Left Workspace Rail + Mobile Segmented Tabs + Main Content */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Desktop Sidebar Navigation */}
        <aside className="hidden lg:block lg:col-span-3 sticky top-20 space-y-4">
          <div className="bk-surface border border-slate-200 dark:border-slate-800 p-3 space-y-1">
            <p className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {workspaceRole === 'buyer' ? 'Buyer Sections' : 'Seller Tools'}
            </p>
            {workspaceRole === 'buyer'
              ? buyerNavItems.map((nav) => {
                  const Icon = nav.icon;
                  const active = buyerTab === nav.id;
                  return (
                    <button
                      key={nav.id}
                      type="button"
                      onClick={() => setBuyerTab(nav.id)}
                      className={`bk-control flex w-full items-center justify-between px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer min-h-[42px] ${
                        active
                          ? 'bk-btn-primary'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{nav.label}</span>
                      </span>
                      {typeof nav.count === 'number' && nav.count > 0 && (
                        <span
                          className={`font-mono-tabular text-[11px] ${
                            active ? 'text-white/90' : 'bk-accent-text'
                          }`}
                        >
                          {nav.count}
                        </span>
                      )}
                    </button>
                  );
                })
              : sellerNavItems.map((nav) => {
                  const Icon = nav.icon;
                  const active = sellerTab === nav.id;
                  return (
                    <button
                      key={nav.id}
                      type="button"
                      onClick={() => setSellerTab(nav.id)}
                      className={`bk-control flex w-full items-center justify-between px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer min-h-[42px] ${
                        active
                          ? 'bk-btn-primary'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{nav.label}</span>
                      </span>
                      {typeof nav.count === 'number' && nav.count > 0 && (
                        <span
                          className={`font-mono-tabular text-[11px] ${
                            active ? 'text-white/90' : 'bk-accent-text'
                          }`}
                        >
                          {nav.count}
                        </span>
                      )}
                    </button>
                  );
                })}
          </div>

          {/* Role-Contextual Action Box */}
          <div className="bk-surface border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
            {workspaceRole === 'buyer' ? (
              <>
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Buyer Quick Actions
                </p>
                {onNavigateExplore && (
                  <button
                    type="button"
                    onClick={onNavigateExplore}
                    className="bk-control flex w-full items-center justify-between border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer min-h-[40px]"
                  >
                    <span>Explore Marketplace</span>
                    <ArrowRight className="h-3.5 w-3.5 bk-primary-text" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setWorkspaceRole('seller')}
                  className="bk-control bk-active-accent flex w-full items-center justify-between border px-3 py-2.5 text-xs font-semibold cursor-pointer min-h-[40px]"
                >
                  <span>Want to Sell? Open Studio</span>
                  <Store className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <>
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Seller Quick Actions
                </p>
                {storeCodEnabled && (
                  <button
                    type="button"
                    onClick={() => onOpenSell('store_product')}
                    className="bk-btn-primary flex w-full items-center gap-2 px-3 py-2.5 text-xs font-semibold cursor-pointer min-h-[40px]"
                  >
                    <Store className="h-3.5 w-3.5" />
                    <span>Add COD Store Product</span>
                  </button>
                )}
                {onOpenCreateAd && (selfServeAdsEnabled || isAdmin) && (
                  <button
                    type="button"
                    onClick={() => onOpenCreateAd()}
                    className="bk-control flex w-full items-center gap-2 border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer min-h-[40px]"
                  >
                    <Megaphone className="h-3.5 w-3.5 bk-accent-text" />
                    <span>Launch Sponsored Ad</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowStoreQr(true)}
                  className="bk-control flex w-full items-center gap-2 border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer min-h-[40px]"
                >
                  <QrCode className="h-3.5 w-3.5 bk-primary-text" />
                  <span>Store QR Flyer</span>
                </button>
                {sellerOrders.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExportSalesCsv}
                    className="bk-control flex w-full items-center gap-2 border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer min-h-[40px]"
                  >
                    <Download className="h-3.5 w-3.5 bk-primary-text" />
                    <span>Export Sales CSV</span>
                  </button>
                )}
              </>
            )}
            {supportEnabled && (
              <button
                type="button"
                onClick={() => openSupportCenter({ initialTab: 'solutions', pageContext: 'activity' })}
                className="bk-control flex w-full items-center justify-between border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer min-h-[40px]"
              >
                <span>Help &amp; Support Center</span>
                <LifeBuoy className="h-3.5 w-3.5 bk-accent-text" />
              </button>
            )}
          </div>
        </aside>

        {/* Mobile/Tablet Horizontal Navigation Strip */}
        <div className="lg:hidden">
          <div className="bk-surface flex items-center gap-1.5 overflow-x-auto border border-slate-200 dark:border-slate-800 p-1.5 no-scrollbar">
            {workspaceRole === 'buyer'
              ? buyerNavItems.map((nav) => {
                  const Icon = nav.icon;
                  const active = buyerTab === nav.id;
                  return (
                    <button
                      key={nav.id}
                      type="button"
                      onClick={() => setBuyerTab(nav.id)}
                      className={`bk-control inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[42px] ${
                        active
                          ? 'bk-btn-primary'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{nav.label}</span>
                      {typeof nav.count === 'number' && nav.count > 0 && (
                        <span className="font-mono-tabular opacity-80">({nav.count})</span>
                      )}
                    </button>
                  );
                })
              : sellerNavItems.map((nav) => {
                  const Icon = nav.icon;
                  const active = sellerTab === nav.id;
                  return (
                    <button
                      key={nav.id}
                      type="button"
                      onClick={() => setSellerTab(nav.id)}
                      className={`bk-control inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[42px] ${
                        active
                          ? 'bk-btn-primary'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{nav.label}</span>
                      {typeof nav.count === 'number' && nav.count > 0 && (
                        <span className="font-mono-tabular opacity-80">({nav.count})</span>
                      )}
                    </button>
                  );
                })}
          </div>
        </div>

        {/* Main Workspace Viewport */}
        <div className="lg:col-span-9 min-w-0 space-y-6">
          {/* Role-Specific 4-Card KPI Strip */}
          {workspaceRole === 'buyer' ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
              <div className="bk-surface border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Active Escrow Orders</p>
                <p className="mt-1 font-mono-tabular text-2xl font-bold bk-primary-text">
                  {activeBuyerOrders.length}
                </p>
                <p className="mt-1 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                  {buyerOrders.length} total purchases
                </p>
              </div>
              <div className="bk-surface border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Protected Spend</p>
                <p className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
                  {formatCurrency(totalBuyerSpent, currency, currency)}
                </p>
                <p className="mt-1 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                  {buyerHeldAmount > 0
                    ? `${formatCurrency(buyerHeldAmount, currency, currency)} held in escrow`
                    : '100% handover code backed'}
                </p>
              </div>
              <div className="bk-surface border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Watchlist &amp; Drops</p>
                <p className="mt-1 font-mono-tabular text-2xl font-bold bk-accent-text">
                  {savedListings.length}
                  {savedPriceDrops.length > 0 && (
                    <span className="ml-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      ({savedPriceDrops.length} reduced)
                    </span>
                  )}
                </p>
                <p className="mt-1 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                  {savedSearches.length} saved search alerts
                </p>
              </div>
              <div className="bk-surface border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Followed &amp; Reviews</p>
                <p className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
                  {followedSellerIds.length} · {buyerWrittenReviews.length}
                </p>
                <p className="mt-1 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                  {awaitingBuyerReviews.length} awaiting your rating
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
              <div className="bk-surface border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Sales &amp; Escrow Volume</p>
                <p className="mt-1 font-mono-tabular text-2xl font-bold bk-primary-text">
                  {formatCurrency(totalSellerRevenue, currency, currency)}
                </p>
                <p className="mt-1 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                  {pendingSellerOrders.length} active · {sellerOrders.length} total sales
                </p>
              </div>
              <div className="bk-surface border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Active Listings &amp; Views</p>
                <p className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
                  {activeMyListings.length}
                  <span className="ml-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                    / {myListings.length}
                  </span>
                </p>
                <p className="mt-1 font-mono-tabular text-[11px] bk-primary-text">
                  {totalMyListingViews.toLocaleString()} buyer views
                </p>
              </div>
              <div className="bk-surface border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Ad Reach &amp; CTR</p>
                <p className="mt-1 font-mono-tabular text-2xl font-bold bk-accent-text">
                  {sellerAdStats.impressions.toLocaleString()}
                </p>
                <p className="mt-1 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                  {sellerAdStats.clicks} clicks · {sellerAdStats.ctr}% CTR
                </p>
              </div>
              <div className="bk-surface border border-slate-200 dark:border-slate-800 p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Trust &amp; Speed</p>
                <p className="mt-1 inline-flex items-center gap-1.5 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
                  {userPublic && userPublic.ratingCount > 0 ? (
                    <>
                      <span>{userPublic.ratingAvg.toFixed(1)}</span>
                      <Star className="h-5 w-5 fill-amber-400 text-amber-500 shrink-0" />
                    </>
                  ) : (
                    'New'
                  )}
                </p>
                <p className="mt-1 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                  {typeof userPublic?.avgResponseMinutes === 'number'
                    ? `~${userPublic.avgResponseMinutes} min reply speed`
                    : `${sellerReceivedReviews.length} verified reviews`}
                </p>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* BUYER MODE VIEWS                                               */}
          {/* ============================================================== */}
          {workspaceRole === 'buyer' && (
            <>
              {buyerTab === 'overview' && (
                <div className="space-y-6">
                  {/* Action-Needed Buyer Attention Strip */}
                  {(awaitingBuyerReviews.length > 0 || cartCount > 0 || unreadNotificationsCount > 0) && (
                    <section className="bk-surface border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                        <ShieldCheck className="h-4 w-4 bk-accent-text shrink-0" />
                        <span>Action Center</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {cartCount > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowCartDrawer(true)}
                            className="bk-btn-accent inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                          >
                            <ShoppingCart className="h-3.5 w-3.5" />
                            <span>Checkout Store Cart ({cartCount})</span>
                          </button>
                        )}
                        {awaitingBuyerReviews.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setBuyerTab('reviews')}
                            className="bk-control border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bk-hover-primary cursor-pointer"
                          >
                            Rate {awaitingBuyerReviews.length} Completed Order{awaitingBuyerReviews.length > 1 ? 's' : ''}
                          </button>
                        )}
                        {unreadNotificationsCount > 0 && (
                          <button
                            type="button"
                            onClick={() => setBuyerTab('alerts')}
                            className="bk-control border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bk-hover-primary cursor-pointer"
                          >
                            {unreadNotificationsCount} Unread Alert{unreadNotificationsCount > 1 ? 's' : ''}
                          </button>
                        )}
                      </div>
                    </section>
                  )}

                  {/* Pending Deliveries / Handover Queue */}
                  <section className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                          Active Purchases &amp; Handover Codes ({activeBuyerOrders.length})
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Verify item condition at meetup or delivery before releasing escrow payment.
                        </p>
                      </div>
                      {buyerOrders.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setBuyerTab('purchases')}
                          className="text-xs font-semibold bk-primary-text hover:underline cursor-pointer"
                        >
                          View All Purchases →
                        </button>
                      )}
                    </div>

                    {activeBuyerOrders.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center space-y-2">
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                          No active escrow orders waiting for pickup or delivery.
                        </p>
                        {onNavigateExplore && (
                          <button
                            type="button"
                            onClick={onNavigateExplore}
                            className="bk-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
                          >
                            Browse Protected Deals
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {activeBuyerOrders.slice(0, 3).map((order) => renderOrderCard(order, 'buyer'))}
                      </div>
                    )}
                  </section>

                  {/* Watchlist Price Drops */}
                  {savedPriceDrops.length > 0 && (
                    <section className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="inline-flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
                          <TrendingDown className="h-4 w-4 bk-accent-text" />
                          Recent Price Drops on Your Saved Items ({savedPriceDrops.length})
                        </h2>
                        <button
                          type="button"
                          onClick={() => setBuyerTab('saved')}
                          className="text-xs font-semibold bk-primary-text hover:underline cursor-pointer"
                        >
                          Manage Watchlist →
                        </button>
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {savedPriceDrops.slice(0, 4).map((item) => {
                          const prev = item.previousPrice || item.price;
                          const pct = Math.max(1, Math.round(((prev - item.price) / prev) * 100));
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => onSelectListing(item)}
                              className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3 text-left bk-hover-accent cursor-pointer"
                            >
                              {item.imageUrls[0] && (
                                <img
                                  src={item.imageUrls[0]}
                                  alt={item.title}
                                  referrerPolicy="no-referrer"
                                  className="h-14 w-14 rounded-lg object-cover shrink-0"
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                                  {item.title}
                                </p>
                                <p className="mt-0.5 font-mono-tabular text-sm font-bold bk-primary-text">
                                  {formatCurrency(item.price, item.currency, currency)}{' '}
                                  <span className="text-xs font-semibold bk-accent-text">
                                    (-{pct}%)
                                  </span>
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* Recently Viewed Quick Resume */}
                  {recentlyViewedListings.length > 0 && (
                    <section className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        Recently Viewed Items
                      </h2>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        {recentlyViewedListings.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => onSelectListing(item)}
                            className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3 text-left bk-hover-primary cursor-pointer"
                          >
                            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                              {item.title}
                            </p>
                            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                              {item.city} · {item.category}
                            </p>
                            <p className="mt-1.5 font-mono-tabular text-sm font-bold bk-primary-text">
                              {formatCurrency(item.price, item.currency, currency)}
                            </p>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              )}

              {buyerTab === 'purchases' && (
                <div className="space-y-4">
                  {/* Delivery Orders vs Bought Packages Sub-Tabs */}
                  <div className="bk-surface flex items-center gap-2 border border-slate-200 dark:border-slate-800 p-1.5">
                    <button
                      type="button"
                      onClick={() => setOrdersSubTab('delivery')}
                      className={`bk-control flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer min-h-[42px] ${
                        ordersSubTab === 'delivery'
                          ? 'bk-btn-primary'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Truck className="h-4 w-4" />
                      <span>Delivery Orders ({buyerOrders.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrdersSubTab('packages')}
                      className={`bk-control flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer min-h-[42px] ${
                        ordersSubTab === 'packages'
                          ? 'bk-btn-primary'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>Bought Packages ({boostedMyListings.length + myAds.length})</span>
                    </button>
                  </div>

                  {ordersSubTab === 'packages' ? (
                    renderPackagesPanel()
                  ) : (
                    <>
                      {/* Quick Horizontal Order State Filter Pills */}
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                        {[
                          { id: 'all' as const, label: 'All Orders' },
                          { id: 'held_in_escrow' as const, label: 'Held / To Pay' },
                          { id: 'meetup_confirmed' as const, label: 'Dispatched' },
                          { id: 'released' as const, label: 'Delivered' },
                          { id: 'refunded' as const, label: 'Refunded' },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setOrderFilter(opt.id)}
                            className={`bk-control border px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                              orderFilter === opt.id
                                ? 'bk-btn-primary border-transparent'
                                : 'bk-surface border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      {buyerOrders.length > 0 && (
                        <div className="relative">
                          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                          <input
                            type="search"
                            value={orderSearch}
                            onChange={(e) => setOrderSearch(e.target.value)}
                            placeholder="Search purchases by item, seller, or handover code..."
                            className="bk-control w-full border border-slate-300 dark:border-slate-700 bk-surface pl-9 pr-3 py-2.5 text-xs sm:text-sm min-h-[42px]"
                          />
                        </div>
                      )}

                      {filteredOrders.length === 0 ? (
                        <div className="bk-surface border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3 text-sm text-slate-500 dark:text-slate-400">
                          <ShoppingBag className="mx-auto h-8 w-8 text-slate-400" />
                          <p>
                            {buyerOrders.length === 0
                              ? 'You have no delivery orders yet. Every item ordered through Bikay gets a 6-character handover protection code.'
                              : 'No purchases match your filter.'}
                          </p>
                          {onNavigateExplore && buyerOrders.length === 0 && (
                            <button
                              type="button"
                              onClick={onNavigateExplore}
                              className="bk-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
                            >
                              Explore Marketplace
                            </button>
                          )}
                        </div>
                      ) : (
                        filteredOrders.map((order) => renderOrderCard(order, 'buyer'))
                      )}
                    </>
                  )}
                </div>
              )}

              {buyerTab === 'saved' && (
                <div className="space-y-5">
                  {/* Favourites vs Saved Searches 2-Tab Header */}
                  <div className="bk-surface flex items-center gap-2 border border-slate-200 dark:border-slate-800 p-1.5">
                    <button
                      type="button"
                      onClick={() => setSavedSubTab('favourites')}
                      className={`bk-control flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer min-h-[42px] ${
                        savedSubTab === 'favourites'
                          ? 'bk-btn-primary'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Heart className="h-4 w-4" />
                      <span>Favourites ({savedListings.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSavedSubTab('searches')}
                      className={`bk-control flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer min-h-[42px] ${
                        savedSubTab === 'searches'
                          ? 'bk-btn-primary'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Search className="h-4 w-4" />
                      <span>Saved Searches ({savedSearches.length})</span>
                    </button>
                  </div>

                  {savedSubTab === 'favourites' ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {savedListings.length === 0 ? (
                      <div className="col-span-full bk-surface border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3 text-sm text-slate-500 dark:text-slate-400">
                        <Heart className="mx-auto h-8 w-8 text-slate-400" />
                        <p>
                          Tap the heart icon on any listing while browsing to save it here and track price drops.
                        </p>
                        {onNavigateExplore && (
                          <button
                            type="button"
                            onClick={onNavigateExplore}
                            className="bk-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
                          >
                            Browse Marketplace
                          </button>
                        )}
                      </div>
                    ) : (
                      savedListings.map((item) => {
                        const isStoreCartEligible =
                          storeCodEnabled &&
                          item.listingMode === 'store_product' &&
                          item.status === 'active' &&
                          Boolean(item.codAvailable);
                        return (
                          <div
                            key={item.id}
                            className="bk-surface border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3"
                          >
                            <button
                              type="button"
                              onClick={() => onSelectListing(item)}
                              className="flex items-start gap-3 text-left cursor-pointer"
                            >
                              {item.imageUrls[0] ? (
                                <img
                                  src={item.imageUrls[0]}
                                  alt={item.title}
                                  referrerPolicy="no-referrer"
                                  className="h-16 w-16 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                                />
                              ) : (
                                <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 shrink-0">
                                  <Package className="h-5 w-5" />
                                </div>
                              )}
                              <div className="min-w-0 flex-1 space-y-1">
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                  {item.category} · {item.city}
                                </p>
                                <h3 className="truncate font-display text-sm font-semibold text-slate-900 dark:text-white">
                                  {item.title}
                                </h3>
                                <p className="font-mono-tabular text-base font-bold bk-primary-text">
                                  {formatCurrency(item.price, item.currency, currency)}
                                  {item.previousPrice && item.previousPrice > item.price && (
                                    <span className="ml-2 text-xs bk-accent-text line-through">
                                      {formatCurrency(item.previousPrice, item.currency, currency)}
                                    </span>
                                  )}
                                </p>
                              </div>
                            </button>
                            <div className="flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-2.5 text-xs">
                              <div className="flex items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => onSelectListing(item)}
                                  className="font-semibold bk-primary-text hover:underline cursor-pointer"
                                >
                                  Open Listing
                                </button>
                                {isStoreCartEligible && (
                                  <button
                                    type="button"
                                    onClick={() => addToCart(item, undefined, 1)}
                                    className="inline-flex items-center gap-1 font-semibold bk-accent-text hover:underline cursor-pointer"
                                  >
                                    <ShoppingCart className="h-3 w-3" />
                                    Add to Cart
                                  </button>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => void toggleSaveListing(item.id)}
                                className="text-slate-400 hover:text-red-500 cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                  ) : (
                  <div className={`grid grid-cols-1 gap-6 ${pinsEnabled ? 'md:grid-cols-2' : ''}`}>
                    {pinsEnabled && (
                      <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                          Saved Search Alerts ({savedSearches.length})
                        </h3>
                        {savedSearches.length === 0 ? (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Save searches from the marketplace filter bar to re-run them with 1 tap.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {savedSearches.map((preset) => (
                              <div
                                key={preset.id}
                                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset px-3 py-2.5"
                              >
                                <button
                                  type="button"
                                  onClick={() => onApplySavedSearch?.(preset)}
                                  className="inline-flex items-center gap-2 text-left text-xs font-semibold text-slate-800 dark:text-slate-100 hover:underline cursor-pointer truncate"
                                >
                                  <Search className="h-3.5 w-3.5 shrink-0 bk-primary-text" />
                                  <span className="truncate">{preset.label}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeSavedSearchPreset(preset.id)}
                                  aria-label={`Delete saved search ${preset.label}`}
                                  className="rounded-lg p-1 text-slate-400 hover:text-red-500 cursor-pointer"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                      <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        Followed Sellers & Stores ({followedSellerIds.length})
                      </h3>
                      {followedSellerIds.length === 0 ? (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Follow trusted sellers on any listing page to access their store quickly.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {followedSellerIds.map((sid) => {
                            const matchedListing = listings.find((l) => l.sellerId === sid);
                            const sellerLabel = matchedListing?.sellerName || sid.slice(0, 14);
                            return (
                              <div
                                key={sid}
                                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset px-3 py-2.5"
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    onViewProfile?.({
                                      userId: sid,
                                      displayName: sellerLabel,
                                      verified: matchedListing?.sellerVerified,
                                      countryCode: matchedListing?.countryCode,
                                    })
                                  }
                                  className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:underline cursor-pointer"
                                >
                                  <UserCheck className="h-3.5 w-3.5 bk-accent-text" />
                                  {sellerLabel}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleFollowSeller(sid, sellerLabel)}
                                  className="text-xs font-medium text-slate-500 hover:text-red-500 cursor-pointer"
                                >
                                  Unfollow
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                  )}
                </div>
              )}

              {buyerTab === 'reviews' && (
                <div className="space-y-6">
                  {awaitingBuyerReviews.length > 0 && (
                    <section className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        Completed Orders Awaiting Your Rating ({awaitingBuyerReviews.length})
                      </h2>
                      <div className="space-y-2.5">
                        {awaitingBuyerReviews.map((ord) => (
                          <div
                            key={ord.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3.5"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                {ord.listingTitle}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                Seller: {ord.sellerName}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setReviewOrder(ord)}
                              className="bk-btn-accent inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
                            >
                              <Star className="h-3.5 w-3.5" />
                              Write Review
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  <section className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      My Published Reviews ({buyerWrittenReviews.length})
                    </h2>
                    {buyerWrittenReviews.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        After releasing an escrow order, your verified seller ratings appear here.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {buyerWrittenReviews.map((rev) => (
                          <div
                            key={rev.id}
                            className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-4 space-y-1"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-slate-900 dark:text-white">
                                Seller ID: {rev.sellerId.slice(0, 12)}
                              </span>
                              <span className="font-mono-tabular font-semibold text-amber-600 dark:text-amber-400">
                                {rev.rating.toFixed(1)} / 5.0
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300">{rev.comment}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              )}

              {buyerTab === 'alerts' && (
                <NotificationsModule onViewProfile={onViewProfile} />
              )}
            </>
          )}

          {/* ============================================================== */}
          {/* SELLER MODE VIEWS                                              */}
          {/* ============================================================== */}
          {workspaceRole === 'seller' && (
            <>
              {sellerTab === 'overview' && (
                <div className="space-y-6">
                  {/* Unified Attention Center (Only appears when action is needed) */}
                  {(pendingSellerOrders.length > 0 ||
                    rejectedMyListings.length > 0 ||
                    expiringSoonListings.length > 0 ||
                    pendingMyListings.length > 0 ||
                    unreadNotificationsCount > 0) && (
                    <section className="bk-surface border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                        <Bell className="h-4 w-4 bk-accent-text shrink-0" />
                        <span>Needs Attention</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {pendingSellerOrders.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSellerTab('sales')}
                            className="bk-btn-primary px-3 py-1.5 font-semibold cursor-pointer"
                          >
                            {pendingSellerOrders.length} Order{pendingSellerOrders.length > 1 ? 's' : ''} to Dispatch
                          </button>
                        )}
                        {rejectedMyListings.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setListingStatusFilter('rejected');
                              setSellerTab('listings');
                            }}
                            className="bk-control border border-red-300 dark:border-red-800 px-3 py-1.5 font-semibold text-red-700 dark:text-red-300 cursor-pointer"
                          >
                            {rejectedMyListings.length} Need Fix
                          </button>
                        )}
                        {pendingMyListings.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setListingStatusFilter('pending_verification');
                              setSellerTab('listings');
                            }}
                            className="bk-control border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            {pendingMyListings.length} Pending Review
                          </button>
                        )}
                        {expiringSoonListings.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setListingStatusFilter('active');
                              setSellerTab('listings');
                            }}
                            className="bk-control border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-semibold bk-accent-text cursor-pointer"
                          >
                            {expiringSoonListings.length} Expiring Soon
                          </button>
                        )}
                        {unreadNotificationsCount > 0 && (
                          <button
                            type="button"
                            onClick={() => setSellerTab('reviews')}
                            className="bk-control border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            {unreadNotificationsCount} Unread Alert{unreadNotificationsCount > 1 ? 's' : ''}
                          </button>
                        )}
                      </div>
                    </section>
                  )}

                  {/* Combined Payouts, Storefront & Quota Control Bar */}
                  <section className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                          {userPublic?.hasStore && userPublic.storeName
                            ? userPublic.storeName
                            : `Seller Hub · ${effectivePlan.name}`}
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {userPublic?.hasStore && userPublic.storeName
                            ? `${effectivePlan.name} · ${userPublic.storeCodEnabled ? 'COD Active' : 'COD Paused'} · Ads ${usageQuota.activeAdPosts}/${usageQuota.maxAdPosts < 0 ? '∞' : usageQuota.maxAdPosts} · Store ${usageQuota.activeStoreProducts}/${usageQuota.maxStoreProducts < 0 ? '∞' : usageQuota.maxStoreProducts}`
                            : `Ads ${usageQuota.activeAdPosts}/${usageQuota.maxAdPosts < 0 ? '∞' : usageQuota.maxAdPosts} · Store Items ${usageQuota.activeStoreProducts}/${usageQuota.maxStoreProducts < 0 ? '∞' : usageQuota.maxStoreProducts}`}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowStoreQr(true)}
                          className="bk-control inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <QrCode className="h-3.5 w-3.5 bk-accent-text" />
                          Store QR
                        </button>
                        {storeCodEnabled && (
                          <button
                            type="button"
                            onClick={() => onOpenSell('store_product')}
                            className="bk-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add Product
                          </button>
                        )}
                        {sellerOrders.length > 0 && (
                          <button
                            type="button"
                            onClick={handleExportSalesCsv}
                            className="bk-control inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5 bk-primary-text" />
                            CSV
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 border-t border-slate-100 dark:border-slate-800 pt-3.5">
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Released</p>
                        <p className="mt-0.5 font-mono-tabular text-base sm:text-lg font-bold text-emerald-700 dark:text-emerald-300">
                          {formatCurrency(sellerReleasedRevenue, currency, currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">In Escrow</p>
                        <p className="mt-0.5 font-mono-tabular text-base sm:text-lg font-bold bk-accent-text">
                          {formatCurrency(sellerHeldRevenue, currency, currency)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">Completed Sales</p>
                        <p className="mt-0.5 font-mono-tabular text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                          {sellerOrders.filter((o) => o.escrowStatus === 'released').length} / {sellerOrders.length}
                        </p>
                      </div>
                    </div>
                  </section>

                  {/* Free First 48h Urgent Boost Offer Banner (If eligible) */}
                  {!userPublic?.freeFirstBoostUsed && activeMyListings.length > 0 && (
                    <div className="bk-surface bk-active-accent flex flex-wrap items-center justify-between gap-3 border p-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <Gift className="h-5 w-5 bk-accent-text shrink-0" />
                        <div className="min-w-0">
                          <p className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                            Free 48h Urgent Boost Available
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                            Highlight &quot;{activeMyListings[0].title}&quot; at the top of local search for $0.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busyId === activeMyListings[0].id}
                        onClick={() => void handleClaimFreeFirstBoost(activeMyListings[0])}
                        className="bk-btn-accent px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Activate Free Boost
                      </button>
                    </div>
                  )}

                  {/* Quick-Manage Live Ads & Products Directly From Overview */}
                  <section className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                          Quick-Manage Listings ({myListings.length})
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Mark sold, drop price 10%, boost, or edit in one tap.
                        </p>
                      </div>
                      {myListings.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setListingStatusFilter('all');
                            setSellerTab('listings');
                          }}
                          className="text-xs font-semibold bk-primary-text hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Manage All ({myListings.length}) →
                        </button>
                      )}
                    </div>

                    {myListings.length === 0 ? (
                      <div className="bk-surface rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-3">
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                          You haven&apos;t posted any ads or store products yet.
                        </p>
                        {(adsPostingEnabled || storeCodEnabled) && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenSell(adsPostingEnabled ? 'classified_ad' : 'store_product')
                            }
                            className="bk-btn-accent inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold cursor-pointer min-h-[40px]"
                          >
                            <Plus className="h-4 w-4" />
                            Post Your First Item
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {(activeMyListings.length > 0 ? activeMyListings : myListings)
                          .slice(0, 4)
                          .map(renderListingManagementCard)}
                      </div>
                    )}
                  </section>

                  {/* Incoming Sales Orders Requiring Dispatch */}
                  <section className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                          Incoming Orders ({pendingSellerOrders.length})
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Confirm handover readiness or add courier tracking.
                        </p>
                      </div>
                      {sellerOrders.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSellerTab('sales')}
                          className="text-xs font-semibold bk-primary-text hover:underline cursor-pointer"
                        >
                          All Sales →
                        </button>
                      )}
                    </div>

                    {pendingSellerOrders.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                        No open incoming orders awaiting dispatch right now.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {pendingSellerOrders.slice(0, 3).map((ord) => renderOrderCard(ord, 'seller'))}
                      </div>
                    )}
                  </section>
                </div>
              )}

              {sellerTab === 'listings' && (
                <div className="space-y-4">
                  {/* Highlighted Promo Strip inside My Ads */}
                  <button
                    type="button"
                    onClick={() => {
                      setOrdersSubTab('packages');
                      setSellerTab('sales');
                    }}
                    className="bk-surface bk-active-accent flex w-full items-center justify-between gap-3 border px-4 py-3 text-left transition-all hover:opacity-95 cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bk-btn-accent">
                        <Sparkles className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                          Sell faster with Discounted Boost Packages
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                          View active ad packages or boost any listing in 1 tap
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold bk-accent-text whitespace-nowrap shrink-0">
                      Packages →
                    </span>
                  </button>

                  <div className="bk-surface flex flex-col gap-3 border border-slate-200 dark:border-slate-800 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[
                          { id: 'all' as const, label: 'All Inventory' },
                          { id: 'classified_ad' as const, label: 'Classified Ads' },
                          { id: 'store_product' as const, label: 'Store Products (COD)' },
                        ].map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setListingModeFilter(m.id)}
                            className={`bk-control px-3 py-1.5 text-xs font-semibold cursor-pointer min-h-[38px] ${
                              listingModeFilter === m.id
                                ? 'bk-btn-primary'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        {/* Cards vs High-Density SaaS Table View Toggle */}
                        <div
                          role="group"
                          aria-label="Inventory view layout"
                          className="bk-control bk-inset inline-flex border border-slate-200 dark:border-slate-700 p-0.5"
                        >
                          <button
                            type="button"
                            onClick={() => handleSetInventoryView('cards')}
                            aria-pressed={sellerInventoryView === 'cards'}
                            className={`bk-control inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                              sellerInventoryView === 'cards'
                                ? 'bk-btn-primary'
                                : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <LayoutGrid className="h-3.5 w-3.5" />
                            <span>Cards</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSetInventoryView('table')}
                            aria-pressed={sellerInventoryView === 'table'}
                            className={`bk-control inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                              sellerInventoryView === 'table'
                                ? 'bk-btn-primary'
                                : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <List className="h-3.5 w-3.5" />
                            <span>Table</span>
                          </button>
                        </div>

                        {(adsPostingEnabled || storeCodEnabled) && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenSell(adsPostingEnabled ? 'classified_ad' : 'store_product')
                            }
                            className="bk-btn-accent inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer min-h-[38px]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Post Ad</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Horizontal Status Filter Pills with Live Counts */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                      {(
                        ['all', 'active', 'pending_verification', 'sold', 'archived', 'rejected'] as const
                      ).map((st) => {
                        const label =
                          st === 'all'
                            ? 'All'
                            : st === 'pending_verification'
                            ? 'Pending'
                            : st === 'archived'
                            ? 'Inactive'
                            : st.charAt(0).toUpperCase() + st.slice(1);
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setListingStatusFilter(st)}
                            className={`bk-control inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                              listingStatusFilter === st
                                ? 'bk-btn-primary border-transparent'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <span>{label}</span>
                            <span className="font-mono-tabular opacity-80">
                              ({listingStatusCounts[st]})
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                      <input
                        type="search"
                        value={listingSearch}
                        onChange={(e) => setListingSearch(e.target.value)}
                        placeholder="Search my ads by title, category, or city..."
                        className="bk-control bk-inset w-full border border-slate-300 dark:border-slate-700 pl-9 pr-3 py-2 text-xs sm:text-sm min-h-[40px]"
                      />
                    </div>
                  </div>

                  {filteredMyListings.length === 0 ? (
                    <div className="bk-surface border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        {myListings.length === 0
                          ? 'You have not posted any listings or COD store products yet.'
                          : 'No listings match this filter.'}
                      </p>
                      {(adsPostingEnabled || storeCodEnabled) && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenSell(adsPostingEnabled ? 'classified_ad' : 'store_product')
                          }
                          className="bk-btn-accent px-4 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
                        >
                          Post First Ad
                        </button>
                      )}
                    </div>
                  ) : sellerInventoryView === 'table' ? (
                    <div className="bk-surface overflow-x-auto border border-slate-200 dark:border-slate-800">
                      <table className="w-full min-w-[720px] text-left text-xs">
                        <thead className="border-b border-slate-200 dark:border-slate-800 bk-inset text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          <tr>
                            <th className="px-4 py-3">Listing / Mode</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3 text-right">Price</th>
                            <th className="px-4 py-3 text-right">Views</th>
                            <th className="px-4 py-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {filteredMyListings.map((item) => (
                            <tr
                              key={item.id}
                              className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40"
                            >
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-3 min-w-0">
                                  {item.imageUrls[0] ? (
                                    <img
                                      src={item.imageUrls[0]}
                                      alt={item.title}
                                      referrerPolicy="no-referrer"
                                      className="h-10 w-10 rounded-lg object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                                    />
                                  ) : (
                                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 shrink-0">
                                      <Package className="h-4 w-4" />
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <p className="max-w-[240px] truncate font-semibold text-slate-900 dark:text-white">
                                      {item.title}
                                    </p>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                      {item.listingMode === 'store_product' ? 'COD Store' : 'Ad Post'} ·{' '}
                                      {item.category} · {item.city}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 font-medium capitalize">
                                <span
                                  className={
                                    item.status === 'active'
                                      ? 'bk-primary-text font-semibold'
                                      : item.status === 'rejected'
                                        ? 'text-red-600 dark:text-red-400 font-semibold'
                                        : 'text-amber-600 dark:text-amber-400 font-semibold'
                                  }
                                >
                                  {item.status.replace(/_/g, ' ')}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right font-mono-tabular font-semibold text-slate-900 dark:text-white">
                                {formatCurrency(item.price, item.currency, currency)}
                              </td>
                              <td className="px-4 py-3 text-right font-mono-tabular text-slate-600 dark:text-slate-300">
                                {item.viewsCount.toLocaleString()}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  {item.status === 'active' && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => onSelectListing(item)}
                                        className="bk-control border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                      >
                                        View
                                      </button>
                                      <button
                                        type="button"
                                        disabled={busyId === item.id || item.price <= 1}
                                        onClick={() => void handleQuickPriceDrop(item)}
                                        className="bk-control border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold bk-accent-text cursor-pointer disabled:opacity-50"
                                      >
                                        -10%
                                      </button>
                                      <button
                                        type="button"
                                        disabled={busyId === item.id}
                                        onClick={() => void handleMarkListingStatus(item, 'sold')}
                                        className="bk-control border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold bk-primary-text cursor-pointer"
                                      >
                                        Sold
                                      </button>
                                    </>
                                  )}
                                  {(item.status === 'active' ||
                                    item.status === 'pending_verification' ||
                                    item.status === 'rejected') && (
                                    <button
                                      type="button"
                                      onClick={() => openEditModal(item)}
                                      className="bk-control border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium cursor-pointer"
                                    >
                                      Edit
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    disabled={busyId === item.id}
                                    onClick={() => void handleDeleteListing(item.id)}
                                    aria-label={`Remove ${item.title}`}
                                    className="bk-control border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    filteredMyListings.map(renderListingManagementCard)
                  )}
                </div>
              )}

              {sellerTab === 'sales' && (
                <div className="space-y-4">
                  {/* Delivery Orders vs Bought Packages Sub-Tabs */}
                  <div className="bk-surface flex items-center gap-2 border border-slate-200 dark:border-slate-800 p-1.5">
                    <button
                      type="button"
                      onClick={() => setOrdersSubTab('delivery')}
                      className={`bk-control flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer min-h-[42px] ${
                        ordersSubTab === 'delivery'
                          ? 'bk-btn-primary'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Truck className="h-4 w-4" />
                      <span>Delivery Orders ({sellerOrders.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrdersSubTab('packages')}
                      className={`bk-control flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer min-h-[42px] ${
                        ordersSubTab === 'packages'
                          ? 'bk-btn-primary'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>Bought Packages ({boostedMyListings.length + myAds.length})</span>
                    </button>
                  </div>

                  {ordersSubTab === 'packages' ? (
                    renderPackagesPanel()
                  ) : (
                    <>
                      <div className="bk-surface flex flex-wrap items-center justify-between gap-3 border border-slate-200 dark:border-slate-800 px-4 py-3 text-xs">
                        <div className="flex flex-wrap items-center gap-4">
                          <span className="font-mono-tabular">
                            <span className="text-slate-500 dark:text-slate-400">Released:</span>{' '}
                            <strong className="text-emerald-700 dark:text-emerald-300">
                              {formatCurrency(sellerReleasedRevenue, currency, currency)}
                            </strong>
                          </span>
                          <span className="font-mono-tabular">
                            <span className="text-slate-500 dark:text-slate-400">In Escrow:</span>{' '}
                            <strong className="bk-accent-text">
                              {formatCurrency(sellerHeldRevenue, currency, currency)}
                            </strong>
                          </span>
                        </div>
                        {sellerOrders.length > 0 && (
                          <button
                            type="button"
                            onClick={handleExportSalesCsv}
                            className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5 bk-primary-text" />
                            <span>Download CSV</span>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                        {[
                          { id: 'all' as const, label: 'All Orders' },
                          { id: 'held_in_escrow' as const, label: 'Held / To Ship' },
                          { id: 'meetup_confirmed' as const, label: 'Dispatched' },
                          { id: 'released' as const, label: 'Released' },
                          { id: 'refunded' as const, label: 'Refunded' },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setOrderFilter(opt.id)}
                            className={`bk-control border px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                              orderFilter === opt.id
                                ? 'bk-btn-primary border-transparent'
                                : 'bk-surface border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      {sellerOrders.length > 0 && (
                        <div className="relative">
                          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                          <input
                            type="search"
                            value={orderSearch}
                            onChange={(e) => setOrderSearch(e.target.value)}
                            placeholder="Search sales by item, buyer, or handover code..."
                            className="bk-control bk-surface w-full border border-slate-300 dark:border-slate-700 pl-9 pr-3 py-2.5 text-xs sm:text-sm min-h-[42px]"
                          />
                        </div>
                      )}

                      {filteredOrders.length === 0 ? (
                        <div className="bk-surface border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                          {sellerOrders.length === 0
                            ? 'No incoming buyer orders yet. Promote an item or enable COD on your store products to start receiving orders.'
                            : 'No sales match this filter.'}
                        </div>
                      ) : (
                        filteredOrders.map((order) => renderOrderCard(order, 'seller'))
                      )}
                    </>
                  )}
                </div>
              )}

              {sellerTab === 'ads' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        Sponsored Ad Campaigns ({myAds.length})
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Track impressions, clicks, CTR%, schedules, and ad placements across Bikay.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {myAds.length > 0 && (
                        <button
                          type="button"
                          onClick={handleExportAdsCsv}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Export CSV
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSellerTab('sales');
                          setOrdersSubTab('packages');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Flame className="h-3.5 w-3.5 bk-accent-text" />
                        Boost Posts ({boostedMyListings.length})
                      </button>
                      {myShops.length > 0 && onOpenCreateAd && (selfServeAdsEnabled || isAdmin) && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenCreateAd(undefined, undefined, undefined, { prefillShop: myShops[0] })
                          }
                          className="bk-btn-accent inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
                        >
                          <Store className="h-3.5 w-3.5" />
                          Sponsor Shop
                        </button>
                      )}
                      {onOpenCreateAd && (selfServeAdsEnabled || isAdmin) && (
                        <button
                          type="button"
                          onClick={() => onOpenCreateAd()}
                          className="bk-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Create Ad Campaign
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Advertiser KPI Summary Strip */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                    <div className="bk-surface border border-slate-200 dark:border-slate-800 p-3.5">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Active Live Ads</p>
                      <p className="mt-1 font-mono-tabular text-lg font-bold bk-primary-text">
                        {sellerAdStats.activeCount}
                      </p>
                    </div>
                    <div className="bk-surface border border-slate-200 dark:border-slate-800 p-3.5">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Pending Review</p>
                      <p className="mt-1 font-mono-tabular text-lg font-bold bk-accent-text">
                        {sellerAdStats.pendingCount}
                      </p>
                    </div>
                    <div className="bk-surface border border-slate-200 dark:border-slate-800 p-3.5">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Total Views</p>
                      <p className="mt-1 font-mono-tabular text-lg font-bold text-slate-900 dark:text-white">
                        {sellerAdStats.impressions.toLocaleString()}
                      </p>
                    </div>
                    <div className="bk-surface border border-slate-200 dark:border-slate-800 p-3.5">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Clicks &amp; Avg CTR</p>
                      <p className="mt-1 font-mono-tabular text-lg font-bold text-slate-900 dark:text-white">
                        {sellerAdStats.clicks.toLocaleString()}{' '}
                        <span className="text-xs font-semibold text-slate-500">
                          ({sellerAdStats.ctr}%)
                        </span>
                      </p>
                    </div>
                    <div className="col-span-2 sm:col-span-1 bk-surface border border-slate-200 dark:border-slate-800 p-3.5">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Active Daily Budget</p>
                      <p className="mt-1 font-mono-tabular text-lg font-bold text-slate-900 dark:text-white">
                        ${sellerAdStats.dailyBudgetTotal.toLocaleString()}
                      </p>
                    </div>
                  </div>

                  {myAds.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                        {[
                          { id: 'all' as const, label: 'All', count: myAds.length },
                          {
                            id: 'active' as const,
                            label: 'Live Active',
                            count: myAds.filter((a) => a.status === 'active').length,
                          },
                          {
                            id: 'pending_review' as const,
                            label: 'Pending Review',
                            count: myAds.filter((a) => a.status === 'pending_review').length,
                          },
                          {
                            id: 'paused' as const,
                            label: 'Paused',
                            count: myAds.filter((a) => a.status === 'paused').length,
                          },
                          {
                            id: 'rejected' as const,
                            label: 'Needs Fix',
                            count: myAds.filter((a) => a.status === 'rejected').length,
                          },
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setAdStatusFilter(tab.id)}
                            className={`bk-control border px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                              adStatusFilter === tab.id
                                ? 'bk-btn-primary border-transparent'
                                : 'bk-surface border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {tab.label}{' '}
                            <span className="font-mono-tabular opacity-80">({tab.count})</span>
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <div className="relative flex-1">
                          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                          <input
                            type="search"
                            value={adSearch}
                            onChange={(e) => setAdSearch(e.target.value)}
                            placeholder="Search campaigns by headline, city, or offer code..."
                            className="bk-control bk-surface w-full border border-slate-300 dark:border-slate-700 pl-9 pr-9 py-2.5 text-xs sm:text-sm min-h-[42px]"
                          />
                          {adSearch && (
                            <button
                              type="button"
                              onClick={() => setAdSearch('')}
                              aria-label="Clear campaign search"
                              className="absolute right-2.5 top-2.5 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                        <select
                          value={adSortBy}
                          onChange={(e) =>
                            setAdSortBy(
                              e.target.value as 'newest' | 'views' | 'clicks' | 'ctr' | 'budget'
                            )
                          }
                          aria-label="Sort ad campaigns"
                          className="bk-control bk-surface border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold cursor-pointer min-h-[42px]"
                        >
                          <option value="newest">Sort: Newest</option>
                          <option value="views">Most Views</option>
                          <option value="clicks">Most Clicks</option>
                          <option value="ctr">Highest CTR%</option>
                          <option value="budget">Budget High–Low</option>
                        </select>
                      </div>
                    </div>
                  )}

                  {myAds.length === 0 ? (
                    <div className="bk-surface border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
                      <Megaphone className="mx-auto h-8 w-8 bk-accent-text" />
                      <p className="text-sm text-slate-600 dark:text-slate-300">
                        No active promotional campaigns yet. Launch a banner, video, or popup ad to reach local buyers faster.
                      </p>
                      {onOpenCreateAd && (selfServeAdsEnabled || isAdmin) && (
                        <button
                          type="button"
                          onClick={() => onOpenCreateAd()}
                          className="bk-btn-accent px-4 py-2 text-xs font-semibold cursor-pointer"
                        >
                          Promote First Listing
                        </button>
                      )}
                    </div>
                  ) : filteredMyAds.length === 0 ? (
                    <div className="bk-surface border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3 text-xs text-slate-500 dark:text-slate-400">
                      <p>No campaigns match your current filter.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setAdSearch('');
                          setAdStatusFilter('all');
                        }}
                        className="bk-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer"
                      >
                        Clear Filters
                      </button>
                    </div>
                  ) : (
                    filteredMyAds.map((ad) => {
                      const stats = adMetrics[ad.id] || { impressions: 0, clicks: 0 };
                      const ctr =
                        stats.impressions > 0
                          ? ((stats.clicks / stats.impressions) * 100).toFixed(1)
                          : '0.0';
                      const now = Date.now();
                      const scheduleNote =
                        ad.startsAtMs && ad.startsAtMs > now
                          ? `Starts ${new Date(ad.startsAtMs).toLocaleDateString()}`
                          : ad.endsAtMs && ad.endsAtMs < now
                          ? `Ended ${new Date(ad.endsAtMs).toLocaleDateString()}`
                          : ad.endsAtMs
                          ? `Ends ${new Date(ad.endsAtMs).toLocaleDateString()}`
                          : '';
                      return (
                        <div
                          key={ad.id}
                          className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            <div className="flex min-w-0 flex-1 items-start gap-3">
                              {ad.imageUrl && (
                                <img
                                  src={ad.imageUrl}
                                  alt={ad.title}
                                  referrerPolicy="no-referrer"
                                  className="hidden sm:block h-16 w-20 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                                />
                              )}
                              <div className="space-y-1 min-w-0 flex-1">
                                <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                                  <span
                                    className={`font-semibold ${
                                      ad.status === 'active'
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : ad.status === 'rejected'
                                        ? 'text-rose-600 dark:text-rose-400'
                                        : ad.status === 'pending_review'
                                        ? 'text-amber-600 dark:text-amber-400'
                                        : ''
                                    }`}
                                  >
                                    {ad.status.replace('_', ' ')}
                                  </span>{' '}
                                  · {(ad.adFormat || 'picture').replace('_', ' ')} ·{' '}
                                  {ad.placement.replace('_', ' ')}
                                  {ad.targetCity ? ` · ${ad.targetCity}` : ''}
                                  {scheduleNote ? ` · ${scheduleNote}` : ''}
                                  {typeof ad.dailyBudgetUsd === 'number' && ad.dailyBudgetUsd > 0
                                    ? ` · $${ad.dailyBudgetUsd}/day`
                                    : ''}{' '}
                                  · {stats.impressions.toLocaleString()} views ·{' '}
                                  {stats.clicks.toLocaleString()} clicks ({ctr}% CTR)
                                </p>
                                <h3 className="truncate font-display text-base font-semibold text-slate-900 dark:text-white">
                                  {ad.title}
                                </h3>
                                <p className="truncate text-xs text-slate-600 dark:text-slate-300">
                                  {ad.tagline}
                                </p>
                                {ad.promoBadge && (
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="font-mono-tabular text-[11px] font-semibold bk-accent-text">
                                      Offer Code: {ad.promoBadge}
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        void navigator.clipboard?.writeText(ad.promoBadge || '').then(
                                          () => showToast(`Copied offer code "${ad.promoBadge}"`),
                                          () => showToast(`Offer code: ${ad.promoBadge}`)
                                        );
                                      }}
                                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                    >
                                      <Copy className="h-2.5 w-2.5" />
                                      Copy
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {onPreviewAd && (
                                <button
                                  type="button"
                                  onClick={() => onPreviewAd(ad)}
                                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  Preview
                                </button>
                              )}
                              {onOpenCreateAd && (selfServeAdsEnabled || isAdmin) && (
                                <button
                                  type="button"
                                  onClick={() => onOpenCreateAd(undefined, ad)}
                                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                  {ad.status === 'rejected' ? 'Fix & Resubmit' : 'Edit'}
                                </button>
                              )}
                              {onOpenCreateAd && (selfServeAdsEnabled || isAdmin) && (
                                <button
                                  type="button"
                                  onClick={() => onOpenCreateAd(undefined, undefined, ad)}
                                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                  Duplicate
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busyId === ad.id}
                                onClick={() => void handleExtendAd(ad, 7)}
                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold bk-accent-text hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <Clock className="h-3.5 w-3.5" />
                                +7d Extend
                              </button>
                              {(ad.status === 'active' || ad.status === 'paused') && (
                                <button
                                  type="button"
                                  disabled={busyId === ad.id}
                                  onClick={() => void handleToggleMyAdPause(ad)}
                                  className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  {ad.status === 'active' ? 'Pause' : 'Request Resume'}
                                </button>
                              )}
                              {confirmDeleteAdId === ad.id ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={busyId === ad.id}
                                    onClick={() => void handleDeleteMyAd(ad.id)}
                                    className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer disabled:opacity-50"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    Confirm Delete
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteAdId(null)}
                                    className="rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busyId === ad.id}
                                  onClick={() => setConfirmDeleteAdId(ad.id)}
                                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Remove
                                </button>
                              )}
                            </div>
                          </div>

                          {ad.moderationNote && (
                            <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
                              <span className="font-semibold">Moderation Note:</span>{' '}
                              {ad.moderationNote}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {sellerTab === 'reviews' && (
                <div className="space-y-6">
                  {/* Seller Rating Distribution + Reviews Received */}
                  <section className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        Verified Buyer Reviews Received ({sellerReceivedReviews.length})
                      </h2>
                      <span className="font-mono-tabular text-sm font-bold bk-primary-text">
                        {userPublic && userPublic.ratingCount > 0
                          ? `${userPublic.ratingAvg.toFixed(1)} / 5.0`
                          : 'No ratings yet'}
                      </span>
                    </div>

                    {sellerReceivedReviews.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Completed buyers can leave verified ratings once escrow funds are released.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {sellerReceivedReviews.map((rev) => (
                          <div
                            key={rev.id}
                            className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-4 space-y-1"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {rev.reviewerName}
                              </span>
                              <span className="font-mono-tabular font-semibold text-amber-600 dark:text-amber-400">
                                {rev.rating.toFixed(1)} / 5.0
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300">{rev.comment}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Seller Notifications */}
                  <section className="space-y-3">
                    <NotificationsModule onViewProfile={onViewProfile} compactHeader />
                  </section>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Store QR Poster Modal */}
      <StoreQrModal
        isOpen={showStoreQr}
        onClose={() => setShowStoreQr(false)}
        storeName={userPublic?.storeName || userPublic?.displayName || user.displayName || 'My Bikay Store'}
        username={userPublic?.username}
        sellerUid={user.uid}
        verified={userPublic?.verificationStatus === 'verified'}
        tagline={userPublic?.storeTagline || userPublic?.bio}
      />

      {/* Escrow & Order Receipt Modal */}
      <OrderReceiptModal
        order={receiptModalState?.order || null}
        perspective={receiptModalState?.perspective || 'buyer'}
        displayCurrency={currency}
        onClose={() => setReceiptModalState(null)}
        onCopyCode={(code) => {
          void navigator.clipboard?.writeText(code);
          showToast(`Handover code ${code} copied`);
        }}
      />

      {/* Verified Review Modal */}
      {reviewOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <form
            onSubmit={(e) => void handleSubmitReview(e)}
            className="bk-surface w-full max-w-md border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <div className="flex items-center gap-2 bk-primary-text">
              <ShieldCheck className="h-5 w-5" />
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Rate {reviewOrder.sellerName}
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Verified review for &quot;{reviewOrder.listingTitle}&quot;
            </p>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="p-1 cursor-pointer"
                  aria-label={`Rate ${star} stars`}
                >
                  <Star
                    className={`h-6 w-6 ${
                      star <= rating
                        ? 'fill-amber-500 text-amber-500'
                        : 'text-slate-300 dark:text-slate-700'
                    }`}
                  />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              required
              maxLength={BLUEPRINT_LIMITS.REVIEW_MAX}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share how smooth the handover and item condition were..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent p-3 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewOrder(null)}
                className="bk-control border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={Boolean(busyId)}
                className="bk-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Submit Review
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Listing Modal */}
      {editingListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <form
            onSubmit={(e) => void handleSaveEdit(e)}
            className="bk-surface w-full max-w-lg border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Edit Listing Details
              </h3>
              <button
                type="button"
                onClick={() => setEditingListing(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Edited ads pass through quick moderation verification before going live again.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Title
              </label>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.TITLE_MAX}
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Price ({editingListing.currency})
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  step="any"
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 font-mono-tabular text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Condition
                </label>
                <select
                  value={editCondition}
                  onChange={(e) => setEditCondition(e.target.value as ListingCondition)}
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-sm"
                >
                  {LISTING_CONDITIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Description
              </label>
              <textarea
                rows={3}
                required
                maxLength={BLUEPRINT_LIMITS.DESCRIPTION_MAX}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent p-3 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingListing(null)}
                className="bk-control border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === editingListing.id}
                className="bk-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                {busyId === editingListing.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save & Re-submit
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Courier Tracking Modal */}
      {trackingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <form
            onSubmit={(e) => void handleSaveTracking(e)}
            className="bk-surface w-full max-w-md border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 bk-primary-text">
                <Truck className="h-5 w-5" />
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Courier Dispatch Tracking
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTrackingOrder(null)}
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Order: {trackingOrder.listingTitle} (Code {trackingOrder.verificationCode})
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Courier / Rider Service
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={courierDraft}
                onChange={(e) => setCourierDraft(e.target.value)}
                placeholder="e.g. TCS, Leopards, DHL, Local Rider"
                className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Tracking Number / Waybill
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={trackingDraft}
                onChange={(e) => setTrackingDraft(e.target.value)}
                placeholder="e.g. TRK-9482011"
                className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 font-mono-tabular text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTrackingOrder(null)}
                className="bk-control border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === trackingOrder.id}
                className="bk-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Save Tracking
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Open Dispute Modal */}
      {disputeOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <form
            onSubmit={(e) => void handleSubmitDispute(e)}
            className="bk-surface w-full max-w-md border border-slate-200 dark:border-slate-800 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="h-5 w-5" />
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Open Escrow Dispute
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDisputeOrder(null)}
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Our Trust & Safety team will review order {disputeOrder.verificationCode} and mediate funds release or refund.
            </p>
            <textarea
              rows={3}
              required
              maxLength={200}
              value={disputeReasonDraft}
              onChange={(e) => setDisputeReasonDraft(e.target.value)}
              placeholder="Describe the issue clearly (item mismatch, damaged package, delayed delivery)..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent p-3 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDisputeOrder(null)}
                className="bk-control border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === disputeOrder.id}
                className="bk-btn-accent px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Submit Dispute
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
