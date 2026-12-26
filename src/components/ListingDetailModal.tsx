import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Banknote,
  Bell,
  BellRing,
  Bookmark,
  Building2,
  Calendar,
  Car,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Eye,
  Film,
  Flag,
  Flame,
  Fuel,
  Gauge,
  Gift,
  Hash,
  Heart,
  LifeBuoy,
  Loader2,
  MapPin,
  Maximize2,
  Megaphone,
  MessageCircle,
  MessageSquare,
  Minus,
  Package,
  Plus,
  Repeat2,
  Send,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Tag,
  ThumbsUp,
  TrendingDown,
  Truck,
  User,
  UserCheck,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { apiFetch } from '../lib/apiClient';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatPrivacySafeLocation } from '../lib/privacySafety';
import { toSafeExternalUrl } from '../lib/urlSafety';
import { formatCurrency } from '../data/localization';
import {
  formatAreaInCountryPrimaryUnit,
  getCountryMarketToolkit,
  getStoredUnitSystem,
} from '../data/countryMarketPresets';
import { useBikay } from '../context/BikayContext';
import { BLUEPRINT_LIMITS, type Listing, type PaymentMethod, type UserPublic } from '../types/marketplace';
import { DynamicAdZone } from './AdBannerSlot';
import { BrandBadgeIcon } from './BrandBadgeIcon';
import { CountryToolkitModal } from './CountryToolkitModal';
import { SellerLocationMap } from './GoogleMapLocation';
import { ListingVisual } from './ListingVisual';
import {
  PresenceStatusBadge,
  ProfileAvatar,
  evaluateLivePresence,
} from './ProfileMediaVisuals';
import { VerificationTicksBadge } from './VerificationTicksBadge';

interface ListingDetailModalProps {
  listing: Listing;
  onClose: () => void;
  onOpenChat: (conversationId: string) => void;
  onOrderCreated: () => void;
  onSwitchListing?: (nextListing: Listing) => void;
  onViewProfile?: (target: {
    userId: string;
    displayName?: string;
    verified?: boolean;
    countryCode?: string;
    username?: string;
  }) => void;
  onPromoteListing?: (listing: Listing) => void;
  onOpenShop?: (target: { shopId?: string; shopUsername?: string; ownerId?: string }) => void;
}

/**
 * Full-Page Product, Classified Ad, Real Estate & Auto Detail View.
 * Renders cleanly inside <main> with spacious multi-image gallery, structured specs,
 * interactive Google Map of the seller/property/vehicle location, Escrow/COD checkout,
 * quick offer chat, seller trust card, reviews, similar local ads, and dynamic AdSpaces.
 */
export const ListingDetailPage: React.FC<ListingDetailModalProps> = ({
  listing,
  onClose,
  onOpenChat,
  onOrderCreated,
  onSwitchListing,
  onViewProfile,
  onPromoteListing,
  onOpenShop,
}) => {
  const {
    user,
    userPublic,
    isAdmin,
    listings,
    currency,
    language,
    reviews,
    savedListingIds,
    toggleSaveListing,
    favoriteListingIds,
    toggleFavoriteListing,
    myWallShares,
    reshareToWall,
    removeWallReshare,
    followedSellerIds,
    toggleFollowSeller,
    getListingEngagementSummary,
    toggleListingEngagement,
    getTargetSocialStats,
    toggleFollowTarget,
    toggleSubscribeTarget,
    startDirectMessage,
    recordListingView,
    reportedListingIds,
    blockedSellerIds,
    blockSellerLocally,
    unblockSellerLocally,
    openReportModal,
    openSupportCenter,
    openAuthModal,
    createNotification,
    showToast,
    t,
    isFeatureEnabled,
    dataSaverMode,
    cartItems,
    cartCount,
    setShowCartDrawer,
    addToCart,
    getPublicProfile,
    wallet,
    isWalletEnabled,
    payWithWalletForOrder,
    setShowWalletModal,
    boostListingWithPackage,
    clearListingBoost,
  } = useBikay();

  const targetLocCtx = {
    countryCode: listing.countryCode,
    state: listing.state,
    city: listing.city,
    village: listing.village,
  };
  const mapsEnabled = isFeatureEnabled('google_maps_view', targetLocCtx);
  const reviewsEnabled = isFeatureEnabled('seller_reviews', targetLocCtx);
  const escrowEnabled = isFeatureEnabled('escrow_payments', targetLocCtx);
  const codEnabled = isFeatureEnabled('storefront_cod', targetLocCtx);
  const chatOffersEnabled = isFeatureEnabled('chat_offers', targetLocCtx);
  const abuseReportingEnabled = isFeatureEnabled('abuse_reporting', targetLocCtx);
  const supportEnabled = isFeatureEnabled('support_help_center', targetLocCtx);
  const selfServeAdsEnabled = isFeatureEnabled('self_serve_ad_campaigns', targetLocCtx);
  const socialFollowEnabled = isFeatureEnabled('social_follow_subscribe', targetLocCtx);

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [showCheckout, setShowCheckout] = useState(false);
  const [showMakeOffer, setShowMakeOffer] = useState(false);
  const [offerAmount, setOfferAmount] = useState<string>(() =>
    String(Math.max(1, Math.round(listing.price * 0.9)))
  );
  const [offerNote, setOfferNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() =>
    (listing.codAvailable || listing.listingMode === 'store_product') && codEnabled
      ? 'cod_verified'
      : 'card_escrow'
  );
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [chatBusy, setChatBusy] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState<string>(listing.variants?.[0] || '');
  const [cartQty, setCartQty] = useState<number>(1);
  const [sellerProfile, setSellerProfile] = useState<UserPublic | null>(null);
  const [showCountryToolkit, setShowCountryToolkit] = useState(false);
  const [toolkitInitialTab, setToolkitInitialTab] = useState<'tools' | 'safety' | 'payments'>('tools');
  const [activeSectionTab, setActiveSectionTab] = useState<
    'details' | 'description' | 'posted_by' | 'related'
  >('details');
  const [showWallShareComposer, setShowWallShareComposer] = useState(false);
  const [wallShareNote, setWallShareNote] = useState('');
  const [wallShareBusy, setWallShareBusy] = useState(false);
  const [boostBusy, setBoostBusy] = useState(false);

  const detailsRef = useRef<HTMLDivElement | null>(null);
  const descriptionRef = useRef<HTMLDivElement | null>(null);
  const postedByRef = useRef<HTMLDivElement | null>(null);
  const relatedRef = useRef<HTMLDivElement | null>(null);
  const actionsPanelRef = useRef<HTMLDivElement | null>(null);

  const scrollToSection = (
    tab: 'details' | 'description' | 'posted_by' | 'related',
    ref: React.RefObject<HTMLDivElement | null>
  ) => {
    setActiveSectionTab(tab);
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    if (!codEnabled && paymentMethod === 'cod_verified') {
      setPaymentMethod('card_escrow');
    }
  }, [codEnabled, paymentMethod]);

  useEffect(() => {
    let active = true;
    void getPublicProfile(listing.sellerId, {
      displayName: listing.sellerName,
      verified: listing.sellerVerified,
      countryCode: listing.countryCode,
    }).then((prof) => {
      if (active) setSellerProfile(prof);
    });
    return () => {
      active = false;
    };
  }, [listing.sellerId, listing.sellerName, listing.sellerVerified, listing.countryCode, getPublicProfile]);

  useEffect(() => {
    recordListingView(listing.id);
    setActiveImageIndex(0);
    setShowCheckout(false);
    setShowMakeOffer(false);
    setShowWallShareComposer(false);
    setWallShareNote('');
    setActiveSectionTab('details');
    setSelectedVariant(listing.variants?.[0] || '');
    setCartQty(1);
    setPaymentMethod(
      (listing.codAvailable || listing.listingMode === 'store_product') && codEnabled
        ? 'cod_verified'
        : 'card_escrow'
    );
    setOfferAmount(String(Math.max(1, Math.round(listing.price * 0.9))));
    setOfferNote('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [listing.id, listing.price, listing.codAvailable, listing.listingMode, listing.variants, codEnabled, recordListingView]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.key === 'Escape') {
        if (showWallShareComposer) setShowWallShareComposer(false);
        else if (showMakeOffer) setShowMakeOffer(false);
        else if (showCheckout) setShowCheckout(false);
        return;
      }
      const imgCount = listing.imageUrls?.length ?? 0;
      if (imgCount > 1 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        e.preventDefault();
        setActiveImageIndex((idx) =>
          e.key === 'ArrowRight' ? (idx + 1) % imgCount : (idx - 1 + imgCount) % imgCount
        );
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [listing.imageUrls?.length, showWallShareComposer, showMakeOffer, showCheckout]);

  const isSaved = savedListingIds.includes(listing.id);
  const isFavorited = favoriteListingIds.includes(listing.id);
  const isOnMyWall = myWallShares.some((s) => s.listingId === listing.id);
  const isFollowed = followedSellerIds.includes(listing.sellerId);
  const isOwnListing = user?.uid === listing.sellerId;
  const isNegotiable = listing.seoKeywords?.some((k) => k.toLowerCase() === 'negotiable');
  const deliveryAvailable = listing.seoKeywords?.some(
    (k) => k.toLowerCase() === 'delivery-available'
  );

  const orderedImageUrls = useMemo(() => {
    if (!listing.imageUrls || listing.imageUrls.length === 0) return [];
    const safeIdx = Math.min(activeImageIndex, listing.imageUrls.length - 1);
    if (safeIdx === 0) return listing.imageUrls;
    return [
      listing.imageUrls[safeIdx],
      ...listing.imageUrls.filter((_, idx) => idx !== safeIdx),
    ];
  }, [listing.imageUrls, activeImageIndex]);

  const sellerReviews = useMemo(
    () => reviews.filter((r) => r.sellerId === listing.sellerId),
    [reviews, listing.sellerId]
  );

  const sellerOtherAds = useMemo(
    () =>
      listings
        .filter(
          (l) =>
            l.sellerId === listing.sellerId &&
            l.id !== listing.id &&
            !reportedListingIds.includes(l.id)
        )
        .slice(0, 4),
    [listings, listing.sellerId, listing.id, reportedListingIds]
  );

  const similarAds = useMemo(
    () =>
      listings
        .filter(
          (l) =>
            l.id !== listing.id &&
            l.vertical === listing.vertical &&
            l.countryCode === listing.countryCode &&
            !reportedListingIds.includes(l.id) &&
            !blockedSellerIds.includes(l.sellerId)
        )
        .sort((a, b) => {
          const scoreA =
            (a.category === listing.category ? 2 : 0) + (a.city === listing.city ? 1 : 0);
          const scoreB =
            (b.category === listing.category ? 2 : 0) + (b.city === listing.city ? 1 : 0);
          return scoreB - scoreA;
        })
        .slice(0, 3),
    [
      listings,
      listing.id,
      listing.vertical,
      listing.countryCode,
      listing.category,
      listing.city,
      reportedListingIds,
      blockedSellerIds,
    ]
  );

  const sellerRatingAvg = useMemo(() => {
    if (sellerReviews.length === 0) return listing.sellerVerified ? 4.9 : 0;
    const total = sellerReviews.reduce((acc, r) => acc + r.rating, 0);
    return Math.round((total / sellerReviews.length) * 10) / 10;
  }, [sellerReviews, listing.sellerVerified]);

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/?listing=${encodeURIComponent(listing.id)}`;
    const shareText = `${listing.title} (${formatCurrency(listing.price, listing.currency, currency)}) on Bikay`;
    if (navigator.share) {
      try {
        await navigator.share({ title: listing.title, text: shareText, url: shareUrl });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Listing link copied for sharing');
    } catch {
      showToast('Share URL ready in your browser bar');
    }
  };

  const handleStartChat = async (options?: { initialText?: string; offerPrice?: number }) => {
    if (!user) {
      openAuthModal('login');
      return;
    }
    if (isOwnListing) {
      showToast('This is your own listing');
      return;
    }
    setChatBusy(true);
    const conversationId = `conv_${listing.id}_${user.uid}`
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 120);
    const messageText = (
      options?.initialText ||
      `Hi ${listing.sellerName}, is "${listing.title.slice(0, 40)}" still available?`
    ).slice(0, BLUEPRINT_LIMITS.MESSAGE_MAX);

    try {
      const listingSnap = await getDoc(doc(db, 'listings', listing.id));
      if (!listingSnap.exists()) {
        showToast('Sync the catalog in Admin Moderation first to chat on sample items.');
        return;
      }

      const convRef = doc(db, 'conversations', conversationId);
      const existingConv = await getDoc(convRef);
      if (!existingConv.exists()) {
        await setDoc(convRef, {
          id: conversationId,
          listingId: listing.id,
          listingTitle: listing.title.slice(0, 120),
          listingPrice: listing.price,
          listingCurrency: listing.currency,
          buyerId: user.uid,
          buyerName: (userPublic?.displayName || user.displayName || 'Buyer').slice(0, 80),
          sellerId: listing.sellerId,
          sellerName: listing.sellerName.slice(0, 80),
          lastMessage: messageText.slice(0, 500),
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(convRef, {
          lastMessage: messageText.slice(0, 500),
          status: 'active',
          updatedAt: serverTimestamp(),
        });
      }

      if (options?.initialText || options?.offerPrice) {
        const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const msgPayload: Record<string, unknown> = {
          id: msgId,
          conversationId,
          senderId: user.uid,
          senderName: (userPublic?.displayName || user.displayName || 'Buyer').slice(0, 80),
          text: messageText,
          createdAt: serverTimestamp(),
        };
        if (options.offerPrice && Number.isFinite(options.offerPrice) && options.offerPrice > 0) {
          msgPayload.offerPrice = options.offerPrice;
        }
        await setDoc(doc(db, 'conversations', conversationId, 'messages', msgId), msgPayload);

        await createNotification({
          userId: listing.sellerId,
          type: 'new_message',
          title: options.offerPrice
            ? `New Offer on ${listing.title.slice(0, 32)}`
            : `Inquiry on ${listing.title.slice(0, 34)}`,
          body: messageText.slice(0, 140),
          linkTarget: 'messages',
        });
      }

      onOpenChat(conversationId);
      onClose();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `conversations/${conversationId}`);
    } finally {
      setChatBusy(false);
    }
  };

  const handleSubmitOfferChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericOffer = Number(offerAmount);
    if (!Number.isFinite(numericOffer) || numericOffer <= 0) {
      showToast('Enter a valid positive offer amount');
      return;
    }
    const text =
      offerNote.trim() ||
      `Hi ${listing.sellerName}, would you accept ${numericOffer.toLocaleString()} ${listing.currency} for "${listing.title.slice(0, 36)}"?`;
    await handleStartChat({ initialText: text, offerPrice: numericOffer });
  };

  const handleCheckoutConfirm = async () => {
    if (!user) {
      openAuthModal('login');
      return;
    }
    if (isOwnListing) {
      showToast('You cannot purchase your own listing');
      return;
    }

    setCheckoutBusy(true);
    try {
      const listingSnap = await getDoc(doc(db, 'listings', listing.id));
      if (!listingSnap.exists()) {
        showToast('Sync the catalog in Admin Moderation first to checkout on sample items.');
        return;
      }

      const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      if (paymentMethod === 'local_wallet') {
        if (!isWalletEnabled) {
          showToast('Wallet payments are turned OFF by Admin.');
          return;
        }
        const paid = await payWithWalletForOrder({
          amount: listing.price,
          amountCurrency: listing.currency,
          orderId,
          note: `Escrow checkout for ${listing.title.slice(0, 72)}`,
        });
        if (!paid) return;
      }

      const intentRes = await apiFetch('/api/payments/create-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId: listing.id,
          price: listing.price,
          currency: listing.currency,
          paymentMethod,
        }),
      });

      if (!intentRes.ok) {
        const errBody = (await intentRes.json()) as { error?: string };
        throw new Error(errBody.error || 'Failed to initialize escrow payment');
      }

      const intent = (await intentRes.json()) as {
        intentId: string;
        amount: number;
        protectionFee: number;
        totalAmount: number;
        currency: Listing['currency'];
        paymentMethod: PaymentMethod;
        verificationCode: string;
      };

      await setDoc(doc(db, 'orders', orderId), {
        id: orderId,
        listingId: listing.id,
        listingTitle: listing.title.slice(0, 120),
        buyerId: user.uid,
        buyerName: (userPublic?.displayName || user.displayName || 'Buyer').slice(0, 80),
        sellerId: listing.sellerId,
        sellerName: listing.sellerName.slice(0, 80),
        amount: intent.amount,
        protectionFee: intent.protectionFee,
        totalAmount: intent.totalAmount,
        currency: intent.currency,
        paymentMethod: intent.paymentMethod,
        escrowStatus: 'held_in_escrow',
        verificationCode: intent.verificationCode,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await createNotification({
        userId: listing.sellerId,
        type: 'order_update',
        title: 'New Escrow Order',
        body: `${userPublic?.displayName || 'A buyer'} placed an escrow order for ${listing.title.slice(0, 50)}.`,
        linkTarget: 'activity',
      });

      showToast(`Escrow secured! Handover code: ${intent.verificationCode}`);
      setShowCheckout(false);
      onOrderCreated();
      onClose();
    } catch (err) {
      if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
        showToast('Sample listings require Admin seeding in Moderation before live escrow checkout.');
      } else {
        showToast(err instanceof Error ? err.message : 'Checkout failed');
      }
    } finally {
      setCheckoutBusy(false);
    }
  };

  return (
    <article
      aria-label={listing.title}
      className="mx-auto max-w-7xl px-4 pb-24 pt-4 sm:px-6 lg:px-8 space-y-6"
    >
      {/* Full-Page Top Breadcrumb & Action Bar */}
      <div className="bk-surface sm:sticky sm:top-16 z-20 flex flex-wrap items-center justify-between gap-2.5 border border-slate-200 dark:border-slate-800 backdrop-blur-md px-3.5 py-2.5 sm:px-4 sm:py-3 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="bk-btn-primary inline-flex min-h-[40px] items-center gap-1.5 px-3.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Marketplace</span>
          </button>

          <nav
            aria-label="Breadcrumb"
            className="hidden sm:flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate"
          >
            <span>
              {listing.vertical === 'real_estate'
                ? 'Real Estate'
                : listing.vertical === 'auto'
                ? 'Auto & Vehicles'
                : 'Products & Store'}
            </span>
            <span aria-hidden="true">/</span>
            <span>{listing.category}</span>
            {listing.subcategory && (
              <>
                <span aria-hidden="true">/</span>
                <span>{listing.subcategory}</span>
              </>
            )}
            <span aria-hidden="true">/</span>
            <span className="font-medium text-slate-800 dark:text-slate-200">
              {listing.city}, {listing.countryCode}
            </span>
          </nav>
        </div>

        <div className="flex w-full sm:w-auto min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
          {(() => {
            const eng = getListingEngagementSummary(listing.id);
            return (
              <>
                <button
                  type="button"
                  onClick={() => void toggleListingEngagement(listing, 'liked')}
                  className={`bk-control inline-flex min-h-[38px] sm:min-h-[40px] items-center gap-1.5 border px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    eng.likedByMe
                      ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Heart className="h-3.5 w-3.5 shrink-0" fill={eng.likedByMe ? 'currentColor' : 'none'} />
                  <span className="font-mono-tabular">Like ({eng.likesCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => void toggleListingEngagement(listing, 'interested')}
                  className={`bk-control inline-flex min-h-[38px] sm:min-h-[40px] items-center gap-1.5 border px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    eng.interestedByMe
                      ? 'bk-active-primary'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>Interested{eng.interestedCount > 0 ? ` (${eng.interestedCount})` : ''}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void toggleListingEngagement(listing, 'recommended')}
                  className={`bk-control inline-flex min-h-[38px] sm:min-h-[40px] items-center gap-1.5 border px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    eng.recommendedByMe
                      ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <ThumbsUp className="h-3.5 w-3.5 shrink-0" />
                  <span className="font-mono-tabular">Recommend ({eng.recommendedCount})</span>
                </button>
              </>
            );
          })()}
          <button
            type="button"
            onClick={() => void toggleFavoriteListing(listing.id)}
            aria-label={isFavorited ? 'Remove from favorites' : 'Add to favorites'}
            className={`bk-control inline-flex min-h-[38px] sm:min-h-[40px] items-center gap-1.5 border px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              isFavorited
                ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Heart className="h-3.5 w-3.5 shrink-0" fill={isFavorited ? 'currentColor' : 'none'} />
            <span className="hidden sm:inline">{isFavorited ? 'Favorited' : 'Favorite'}</span>
          </button>
          <button
            type="button"
            disabled={wallShareBusy}
            onClick={() => {
              if (isOnMyWall) {
                setWallShareBusy(true);
                void removeWallReshare(listing.id).finally(() => setWallShareBusy(false));
              } else {
                setShowWallShareComposer((prev) => !prev);
              }
            }}
            className={`bk-control inline-flex min-h-[38px] sm:min-h-[40px] items-center gap-1.5 border px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              isOnMyWall
                ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Repeat2 className="h-3.5 w-3.5 shrink-0" />
            <span>{isOnMyWall ? 'On Your Wall' : 'Share to Wall'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleShare()}
            aria-label="Share listing"
            className="bk-control inline-flex min-h-[38px] sm:min-h-[40px] items-center gap-1.5 border border-slate-200 dark:border-slate-700 px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Share2 className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Share</span>
          </button>
          <button
            type="button"
            onClick={() => void toggleSaveListing(listing.id)}
            className={`bk-control inline-flex min-h-[38px] sm:min-h-[40px] items-center gap-1.5 border px-2.5 sm:px-3 py-1.5 sm:py-2 text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              isSaved
                ? 'bk-active-accent'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5 shrink-0" fill={isSaved ? 'currentColor' : 'none'} />
            <span>{isSaved ? 'Saved' : 'Save'}</span>
          </button>
        </div>
      </div>

      {showWallShareComposer && !isOnMyWall && (
        <div className="bk-surface flex flex-col gap-2.5 border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-3.5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
            <Repeat2 className="h-4 w-4" />
            <span>Share onto your Profile Wall</span>
          </div>
          <input
            type="text"
            maxLength={280}
            value={wallShareNote}
            onChange={(e) => setWallShareNote(e.target.value)}
            placeholder="Add an optional note for your followers (e.g. Great deal nearby!)..."
            className="bk-input flex-1 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none"
          />
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={wallShareBusy}
              onClick={async () => {
                setWallShareBusy(true);
                const ok = await reshareToWall(listing, wallShareNote.trim());
                setWallShareBusy(false);
                if (ok) {
                  setWallShareNote('');
                  setShowWallShareComposer(false);
                }
              }}
              className="bk-btn-primary inline-flex min-h-[38px] items-center gap-1.5 px-3.5 text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {wallShareBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Repeat2 className="h-3.5 w-3.5" />}
              Post to Wall
            </button>
            <button
              type="button"
              onClick={() => setShowWallShareComposer(false)}
              aria-label="Close share to wall box"
              className="bk-control inline-flex h-[38px] w-[38px] items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Quick Section Jump Tabs */}
      <nav
        aria-label="Listing sections"
        className="bk-surface grid grid-cols-4 sm:flex sm:items-center gap-1 sm:gap-1.5 border border-slate-200 dark:border-slate-800 p-1.5 shadow-sm overflow-hidden"
      >
        {(
          [
            { id: 'details', label: 'Details', shortLabel: 'Details', ref: detailsRef },
            { id: 'description', label: 'Description', shortLabel: 'Info', ref: descriptionRef },
            { id: 'posted_by', label: 'Posted By', shortLabel: 'Seller', ref: postedByRef },
            { id: 'related', label: 'Related Ads', shortLabel: 'Related', ref: relatedRef },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => scrollToSection(tab.id, tab.ref)}
            className={`bk-control inline-flex min-h-[40px] items-center justify-center px-2 sm:px-4 py-2 text-[11px] sm:text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              activeSectionTab === tab.id
                ? 'bk-btn-primary'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <span className="sm:hidden">{tab.shortLabel}</span>
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </nav>

      {/* Main 12-Column Full-Page Split */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Content Column */}
        <div className="space-y-6 lg:col-span-7">
          {/* Primary Media Stage & Thumbnail Strip */}
          <div className="space-y-3">
            <div className="relative bk-surface aspect-[16/10] sm:aspect-[4/3] overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
              <ListingVisual
                imageUrls={orderedImageUrls}
                title={listing.title}
                category={listing.category}
                dataSaver={dataSaverMode}
              />

              {listing.imageUrls && listing.imageUrls.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous photo"
                    onClick={() =>
                      setActiveImageIndex((prev) =>
                        prev === 0 ? listing.imageUrls.length - 1 : prev - 1
                      )
                    }
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-slate-950/65 text-white backdrop-blur-sm hover:bg-slate-950/85 cursor-pointer transition-colors"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next photo"
                    onClick={() =>
                      setActiveImageIndex((prev) =>
                        prev >= listing.imageUrls.length - 1 ? 0 : prev + 1
                      )
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-slate-950/65 text-white backdrop-blur-sm hover:bg-slate-950/85 cursor-pointer transition-colors"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}

              {listing.imageUrls && listing.imageUrls.length > 0 && (
                <span className="absolute bottom-3 right-3 z-10 rounded-lg bg-slate-950/75 px-2.5 py-1 font-mono-tabular text-xs font-semibold text-white backdrop-blur-sm">
                  {activeImageIndex + 1} / {listing.imageUrls.length}
                </span>
              )}
            </div>

            {listing.imageUrls && listing.imageUrls.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {listing.imageUrls.map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setActiveImageIndex(idx)}
                    className={`bk-control h-16 w-20 shrink-0 overflow-hidden border-2 cursor-pointer transition-all ${
                      activeImageIndex === idx
                        ? 'bk-active-accent'
                        : 'border-slate-200 dark:border-slate-800 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={url}
                      alt={`${listing.title} photo ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            {listing.videoUrl && (
              <div className="bk-surface overflow-hidden border border-slate-200 dark:border-slate-800 bg-black">
                <div className="flex items-center gap-1.5 border-b border-slate-800 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white">
                  <Film className="h-3.5 w-3.5 bk-accent-text" />
                  <span>Video Walkaround</span>
                </div>
                <video
                  src={listing.videoUrl}
                  poster={listing.imageUrls[0]}
                  controls
                  playsInline
                  preload="metadata"
                  className="max-h-80 w-full bg-black object-contain"
                />
              </div>
            )}
          </div>

          {/* Core Headline, Mode Badges & Full Description */}
          <div
            ref={detailsRef}
            className="scroll-mt-24 bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                <Eye className="h-3.5 w-3.5" />
                {listing.viewsCount.toLocaleString()} views · Ad ID:{' '}
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(listing.id);
                    showToast('Ad ID copied');
                  }}
                  className="underline hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  {listing.id.slice(0, 16)}
                </button>
              </span>
              <span>
                {[
                  listing.listingMode === 'store_product'
                    ? listing.codAvailable
                      ? 'Store Product · Cash on Delivery (COD)'
                      : 'Store Product'
                    : 'Classified Ad',
                  isNegotiable ? 'Price Negotiable' : 'Fixed Price',
                  deliveryAvailable || listing.codAvailable
                    ? 'Delivery / Local Meetup'
                    : 'Local Meetup',
                ].join(' · ')}
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white leading-tight">
              {listing.title}
            </h1>

            {/* Structured Specification Cards by Vertical */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3">
                <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Category
                </p>
                <p className="mt-0.5 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                  {listing.category}
                </p>
                {listing.subcategory && (
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {listing.subcategory}
                  </p>
                )}
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3">
                <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Condition
                </p>
                <p className="mt-0.5 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                  {listing.condition}
                </p>
              </div>

              {listing.listingMode === 'store_product' && (
                <>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3">
                    <p className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      <Banknote className="h-3 w-3 bk-accent-text" />
                      Payment
                    </p>
                    <p className="mt-0.5 text-xs sm:text-sm font-semibold bk-primary-text">
                      {listing.codAvailable ? 'Cash on Delivery (COD)' : 'Escrow Online'}
                    </p>
                  </div>
                  {typeof listing.stockQty === 'number' && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3">
                      <p className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        <Package className="h-3 w-3" />
                        Stock Available
                      </p>
                      <p className="mt-0.5 font-mono-tabular text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                        {listing.stockQty} units
                      </p>
                    </div>
                  )}
                </>
              )}

              {listing.vertical === 'real_estate' && (
                <>
                  {listing.listingIntent && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3">
                      <p className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        <Building2 className="h-3 w-3 bk-primary-text" />
                        Property Type
                      </p>
                      <p className="mt-0.5 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                        {listing.listingIntent}
                      </p>
                    </div>
                  )}
                  {typeof listing.bedrooms === 'number' && listing.bedrooms > 0 && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3">
                      <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Bedrooms
                      </p>
                      <p className="mt-0.5 font-mono-tabular text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                        {listing.bedrooms} Beds
                      </p>
                    </div>
                  )}
                  {typeof listing.areaSqFt === 'number' && listing.areaSqFt > 0 && (() => {
                    const localArea = formatAreaInCountryPrimaryUnit(
                      listing.areaSqFt,
                      listing.countryCode,
                      getStoredUnitSystem()
                    );
                    return (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3">
                        <p className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                          <Maximize2 className="h-3 w-3" />
                          Floor / Plot Area
                        </p>
                        <p className="mt-0.5 font-mono-tabular text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                          {listing.areaSqFt.toLocaleString()} sq.ft
                          {localArea ? ` · ${localArea}` : ''}
                        </p>
                      </div>
                    );
                  })()}
                </>
              )}

              {listing.makeModel && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3">
                  <p className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {listing.vertical === 'auto' ? (
                      <Car className="h-3 w-3 bk-primary-text" />
                    ) : (
                      <Package className="h-3 w-3 bk-primary-text" />
                    )}
                    {listing.vertical === 'auto' ? 'Make & Model' : 'Brand / Model'}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                    <BrandBadgeIcon brandName={listing.makeModel} size="sm" />
                    <span className="truncate">{listing.makeModel}</span>
                  </p>
                </div>
              )}

              {listing.vertical === 'auto' && (
                <>
                  {listing.modelYear && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3">
                      <p className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        <Calendar className="h-3 w-3" />
                        Model Year
                      </p>
                      <p className="mt-0.5 font-mono-tabular text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                        {listing.modelYear}
                      </p>
                    </div>
                  )}
                  {typeof listing.mileageKm === 'number' && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3">
                      <p className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        <Gauge className="h-3 w-3" />
                        Mileage Driven
                      </p>
                      <p className="mt-0.5 font-mono-tabular text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                        {listing.mileageKm.toLocaleString()} km
                      </p>
                    </div>
                  )}
                  {listing.fuelType && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3">
                      <p className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        <Fuel className="h-3 w-3" />
                        Fuel Type
                      </p>
                      <p className="mt-0.5 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                        {listing.fuelType}
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Country-Specific Tools & Buyer Safety Quick Strip */}
            {(() => {
              const toolkit = getCountryMarketToolkit(listing.countryCode);
              const topCheck =
                toolkit.verificationChecks.find(
                  (c) => c.vertical === listing.vertical || c.vertical === 'all'
                ) || toolkit.verificationChecks[0];
              return (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                      <ShieldCheck className="h-3.5 w-3.5 bk-primary-text shrink-0" />
                      {topCheck
                        ? `${topCheck.title} (${listing.countryCode})`
                        : `Safe Handover Guide (${listing.countryCode})`}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      {topCheck ? topCheck.quickStep : toolkit.safeMeetupHint}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setToolkitInitialTab('tools');
                        setShowCountryToolkit(true);
                      }}
                      className="bk-control bk-surface border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bk-hover-primary cursor-pointer whitespace-nowrap min-h-[34px]"
                    >
                      {listing.vertical === 'real_estate' ? 'Plot Converter' : 'EMI & Tools'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setToolkitInitialTab('safety');
                        setShowCountryToolkit(true);
                      }}
                      className="bk-control bk-surface border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold bk-primary-text bk-hover-primary cursor-pointer whitespace-nowrap min-h-[34px]"
                    >
                      Verify Steps
                    </button>
                  </div>
                </div>
              );
            })()}

            <div
              ref={descriptionRef}
              className="scroll-mt-24 border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3"
            >
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Description
              </h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {listing.description}
              </p>
              {listing.aiQualitySummary && (
                <p className="text-xs bk-primary-text">
                  Verification summary: {listing.aiQualitySummary}
                </p>
              )}
              {listing.hashtags && listing.hashtags.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Hash className="h-3.5 w-3.5 bk-primary-text shrink-0" />
                  {listing.hashtags.slice(0, 5).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md border border-[#0D4A47]/20 bg-[#0D4A47]/5 px-2 py-0.5 text-xs font-semibold bk-primary-text"
                    >
                      {tag.startsWith('#') ? tag : `#${tag}`}
                    </span>
                  ))}
                </div>
              )}
              {listing.seoKeywords && listing.seoKeywords.length > 0 && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Keywords: {listing.seoKeywords.join(' · ')}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(listing.id);
                    showToast('Ad ID copied');
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 font-mono-tabular text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Ad ID: {listing.id}</span>
                </button>

                {abuseReportingEnabled && !isOwnListing && (
                  <button
                    type="button"
                    onClick={() =>
                      openReportModal({
                        targetType: 'listing',
                        targetId: listing.id,
                        targetTitle: listing.title,
                        targetOwnerId: listing.sellerId,
                        subtitle: `${listing.category} · ${listing.city}`,
                      })
                    }
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    <span>Report This Ad</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Dynamic Sponsored Ad Above Seller Map */}
          <DynamicAdZone
            pageLocation="detail_above_map"
            activeVertical={listing.vertical}
            onSelectListing={onSwitchListing}
            onOpenShop={onOpenShop}
            onOpenCreateAd={() => onPromoteListing?.(listing)}
          />

          {/* Interactive Google Map of Seller / Property / Vehicle Location */}
          {mapsEnabled && <SellerLocationMap listing={listing} />}

          {/* Verified Buyer Reviews */}
          {reviewsEnabled && (
            <div className="bk-surface border border-slate-200 dark:border-slate-800 p-6">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Seller Reviews ({sellerReviews.length})
              </h3>
              {sellerReviews.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  No written buyer reviews yet for this seller.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {sellerReviews.slice(0, 4).map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            onViewProfile?.({
                              userId: rev.reviewerId,
                              displayName: rev.reviewerName,
                              countryCode: listing.countryCode,
                            })
                          }
                          className="font-semibold text-slate-800 dark:text-slate-200 hover:underline cursor-pointer"
                        >
                          {rev.reviewerName}
                        </button>
                        <span className="inline-flex items-center gap-1 font-mono-tabular text-amber-600 dark:text-amber-400">
                          <Star className="h-3.5 w-3.5 fill-current" />
                          {rev.rating.toFixed(1)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                        {rev.comment}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Seller's Other Local Ads */}
          {sellerOtherAds.length > 0 && (
            <div className="bk-surface border border-slate-200 dark:border-slate-800 p-6">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                More Ads by {listing.storeName || listing.sellerName} ({sellerOtherAds.length})
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {sellerOtherAds.map((other) => (
                  <button
                    key={other.id}
                    type="button"
                    onClick={() => onSwitchListing?.(other)}
                    className="bk-inset bk-hover-primary flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 text-left cursor-pointer"
                  >
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-900">
                      <ListingVisual
                        imageUrls={other.imageUrls}
                        title={other.title}
                        category={other.category}
                        dataSaver={dataSaverMode}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {other.title}
                      </p>
                      <p className="mt-0.5 font-mono-tabular text-xs font-bold bk-primary-text">
                        {formatCurrency(other.price, other.currency, currency)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Sticky Purchase, Location & Seller Trust Sidebar */}
        <div className="space-y-5 lg:col-span-5">
          <div className="lg:sticky lg:top-36 space-y-5">
            <div
              ref={actionsPanelRef}
              className="scroll-mt-24 bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-5 shadow-sm"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Listed Price</p>
                  {listing.boostTier && (!listing.boostExpiresAt || listing.boostExpiresAt > Date.now()) && (
                    <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-wide bk-accent-text">
                      {listing.boostTier === 'spotlight_30d'
                        ? 'Spotlight Ad'
                        : listing.boostTier === 'featured_7d'
                        ? 'Featured Ad'
                        : 'Urgent Ad'}
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                  <p className="font-mono-tabular text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">
                    {formatCurrency(listing.price, listing.currency, currency)}
                  </p>
                  {listing.previousPrice && listing.previousPrice > listing.price && (
                    <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      <TrendingDown className="h-3.5 w-3.5" />
                      <span className="line-through opacity-60">
                        {formatCurrency(listing.previousPrice, listing.currency, currency)}
                      </span>
                      <span>
                        (-{Math.max(1, Math.round(((listing.previousPrice - listing.price) / listing.previousPrice) * 100))}%)
                      </span>
                    </span>
                  )}
                </div>
                {listing.currency !== currency && (
                  <p className="mt-1 font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                    Original: {listing.price.toLocaleString()} {listing.currency}
                  </p>
                )}
              </div>

              {listing.variants && listing.variants.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Select Variant / Option
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {listing.variants.map((variant) => (
                      <button
                        key={variant}
                        type="button"
                        onClick={() => setSelectedVariant(variant)}
                        className={`bk-control border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                          selectedVariant === variant
                            ? 'bk-btn-primary border-transparent'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bk-hover-primary'
                        }`}
                      >
                        {variant}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="bk-inset flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-3 text-xs text-slate-700 dark:text-slate-200">
                <MapPin className="h-4 w-4 bk-accent-text shrink-0 mt-0.5" />
                <div>
                  {(() => {
                    const safeLoc = formatPrivacySafeLocation(
                      {
                        village: listing.village,
                        city: listing.city,
                        state: listing.state,
                        countryCode: listing.countryCode,
                      },
                      sellerProfile?.privacySettings?.showLocationLevel || 'full'
                    );
                    return (
                      <>
                        <p className="font-semibold">{safeLoc.label}</p>
                        {safeLoc.isMasked ? (
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                            Exact area protected by seller privacy setting
                          </p>
                        ) : listing.safeZoneLabel ? (
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold bk-primary-text">
                            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                            Safe Meetup Zone: {listing.safeZoneLabel}
                          </p>
                        ) : (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Interactive Google Map pin &amp; safe meetup zones shown below
                          </p>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>

              <div
                ref={postedByRef}
                className="scroll-mt-24 border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Posted by
                  </span>
                  {!isOwnListing && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {user && user.uid !== listing.sellerId && (
                        <button
                          type="button"
                          onClick={() => {
                            if (blockedSellerIds.includes(listing.sellerId)) {
                              unblockSellerLocally(listing.sellerId);
                            } else {
                              blockSellerLocally(listing.sellerId, listing.sellerName);
                            }
                          }}
                          aria-label={
                            blockedSellerIds.includes(listing.sellerId)
                              ? 'Unblock seller'
                              : 'Block seller'
                          }
                          title={
                            blockedSellerIds.includes(listing.sellerId)
                              ? 'Unblock seller'
                              : 'Block seller'
                          }
                          className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer whitespace-nowrap transition-colors"
                        >
                          <Ban className="h-3.5 w-3.5 shrink-0" />
                          <span className="hidden sm:inline">
                            {blockedSellerIds.includes(listing.sellerId) ? 'Unblock' : 'Block'}
                          </span>
                        </button>
                      )}
                      {abuseReportingEnabled && (
                        <button
                          type="button"
                          onClick={() =>
                            openReportModal({
                              targetType:
                                listing.shopId || listing.listingMode === 'store_product'
                                  ? 'service'
                                  : 'profile',
                              targetId: listing.sellerId,
                              targetTitle:
                                listing.storeName || sellerProfile?.storeName || listing.sellerName,
                              targetOwnerId: listing.sellerId,
                              subtitle: `${listing.city}, ${listing.countryCode}`,
                            })
                          }
                          aria-label="Report Seller or Store"
                          title="Report Seller or Store"
                          className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2 text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer whitespace-nowrap transition-colors"
                        >
                          <Flag className="h-3.5 w-3.5 shrink-0" />
                          <span className="hidden sm:inline">Report</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      onViewProfile?.({
                        userId: listing.sellerId,
                        displayName: listing.sellerName,
                        verified: listing.sellerVerified,
                        countryCode: listing.countryCode,
                        username: listing.sellerUsername || sellerProfile?.username,
                      })
                    }
                    className="flex items-start gap-3 text-left group cursor-pointer min-w-0 flex-1 rounded-xl p-1 -m-1 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    {(() => {
                      const sPres = evaluateLivePresence(sellerProfile);
                      return (
                        <div className="shrink-0 pt-0.5">
                          <ProfileAvatar
                            src={sellerProfile?.avatarUrl}
                            name={listing.storeName || listing.sellerName}
                            styleMode={sellerProfile?.avatarStyle || 'static'}
                            fitMode={sellerProfile?.avatarFit || 'cover'}
                            sizeClass="h-11 w-11"
                            roundedClass="rounded-xl"
                            showPresenceDot={!sPres.hiddenByPrivacy && Boolean(sellerProfile)}
                            presenceTier={sPres.statusTier}
                          />
                        </div>
                      );
                    })()}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm sm:text-[15px] font-bold leading-snug text-slate-900 dark:text-white group-hover:underline break-words">
                        {listing.storeName || listing.sellerName}
                      </p>
                      {(listing.sellerUsername || sellerProfile?.username || listing.shopUsername) && (
                        <p className="font-mono-tabular text-xs font-medium text-slate-500 dark:text-slate-400 group-hover:bk-primary-text break-all">
                          @{listing.sellerUsername || sellerProfile?.username || listing.shopUsername}
                        </p>
                      )}
                      <div className="pt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-600 dark:text-slate-300">
                        <VerificationTicksBadge
                          grantedTicks={sellerProfile?.grantedTicks}
                          legacyVerified={
                            listing.sellerVerified ||
                            sellerProfile?.verificationStatus === 'verified'
                          }
                          teamRoleTitle={sellerProfile?.teamRoleTitle}
                          subscriptionTier={sellerProfile?.subscriptionTier}
                          compact
                        />
                        <PresenceStatusBadge
                          profile={sellerProfile}
                          language={language}
                          size="sm"
                          showOfflineLabel={false}
                        />
                        {typeof sellerProfile?.avgResponseMinutes === 'number' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-medium">
                              <Clock className="h-3 w-3 shrink-0" />
                              ~{sellerProfile.avgResponseMinutes}m reply
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>
                  {sellerRatingAvg > 0 && (
                    <div className="text-right shrink-0 pt-0.5">
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
                        <Star className="h-4 w-4 fill-amber-500 text-amber-500 shrink-0" />
                        {sellerRatingAvg.toFixed(1)}
                      </span>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        Trust rating
                      </p>
                    </div>
                  )}
                </div>

                {sellerProfile?.hasStore &&
                  (typeof sellerProfile.localDeliveryFee === 'number' ||
                    typeof sellerProfile.nationalDeliveryFee === 'number') && (
                    <div className="bk-control bk-inset flex flex-wrap items-center gap-2 border border-slate-200 dark:border-slate-800 px-3 py-2 text-[11px] text-slate-600 dark:text-slate-300">
                      <Truck className="h-3.5 w-3.5 bk-primary-text shrink-0" />
                      {typeof sellerProfile.localDeliveryFee === 'number' && (
                        <span>
                          Local delivery:{' '}
                          <strong className="font-mono-tabular text-slate-900 dark:text-white">
                            {formatCurrency(
                              sellerProfile.localDeliveryFee,
                              sellerProfile.preferredCurrency || listing.currency,
                              currency
                            )}
                          </strong>
                        </span>
                      )}
                      {typeof sellerProfile.nationalDeliveryFee === 'number' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            Nationwide:{' '}
                            <strong className="font-mono-tabular text-slate-900 dark:text-white">
                              {formatCurrency(
                                sellerProfile.nationalDeliveryFee,
                                sellerProfile.preferredCurrency || listing.currency,
                                currency
                              )}
                            </strong>
                          </span>
                        </>
                      )}
                    </div>
                  )}

                {sellerProfile?.isUnclaimedProfile && sellerProfile.claimStatus !== 'claimed' && (
                  <div className="bk-control flex flex-wrap items-center justify-between gap-2 border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 px-3 py-2 text-[11px]">
                    <span className="text-amber-900 dark:text-amber-200 font-medium">
                      Directory Business · Own {listing.storeName || listing.sellerName}?
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onViewProfile?.({
                          userId: listing.sellerId,
                          displayName: listing.sellerName,
                          verified: listing.sellerVerified,
                          countryCode: listing.countryCode,
                        })
                      }
                      className="font-bold text-amber-800 dark:text-amber-300 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Claim Profile &amp; Ads →
                    </button>
                  </div>
                )}

                {!isOwnListing ? (
                  (() => {
                    const isShopListing = Boolean(listing.shopId || listing.listingMode === 'store_product');
                    const hasShopAction = Boolean(sellerProfile?.hasStore || isShopListing);
                    const targetType: 'shop' | 'user' = listing.shopId ? 'shop' : 'user';
                    const targetId = listing.shopId || listing.sellerId;
                    const sStats = getTargetSocialStats(targetType, targetId);
                    return (
                      <div className="space-y-2">
                        {socialFollowEnabled && (
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                if (listing.shopId) {
                                  void toggleFollowTarget('shop', listing.shopId, {
                                    targetName: listing.storeName || listing.sellerName,
                                    targetUsername: listing.shopUsername,
                                    targetOwnerId: listing.sellerId,
                                  });
                                } else {
                                  toggleFollowSeller(listing.sellerId, listing.sellerName);
                                }
                              }}
                              className={`bk-control inline-flex items-center justify-center gap-1.5 border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors min-h-[42px] whitespace-nowrap ${
                                isFollowed || sStats.isFollowing
                                  ? 'bk-active-primary'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              {isFollowed || sStats.isFollowing ? (
                                <>
                                  <UserCheck className="h-3.5 w-3.5 shrink-0" />
                                  <span>Following</span>
                                </>
                              ) : (
                                <>
                                  <UserPlus className="h-3.5 w-3.5 shrink-0" />
                                  <span>Follow</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                void toggleSubscribeTarget(targetType, targetId, {
                                  targetName: listing.storeName || listing.sellerName,
                                  targetUsername: listing.shopUsername || listing.sellerUsername,
                                  targetOwnerId: listing.sellerId,
                                })
                              }
                              className={`bk-control inline-flex items-center justify-center gap-1.5 border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors min-h-[42px] whitespace-nowrap ${
                                sStats.isSubscribed
                                  ? 'bk-btn-primary border-transparent'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              {sStats.isSubscribed ? (
                                <BellRing className="h-3.5 w-3.5 shrink-0" />
                              ) : (
                                <Bell className="h-3.5 w-3.5 shrink-0" />
                              )}
                              <span>{sStats.isSubscribed ? 'Subscribed' : 'Subscribe'}</span>
                            </button>
                          </div>
                        )}

                        <div className={`grid gap-2 ${hasShopAction ? 'grid-cols-2' : 'grid-cols-1'}`}>
                          <button
                            type="button"
                            onClick={async () => {
                              const convId = await startDirectMessage({
                                targetUserId: listing.sellerId,
                                targetName: listing.storeName || listing.sellerName,
                                shopId: listing.shopId,
                                shopName: listing.storeName,
                                listing,
                              });
                              if (convId) onOpenChat(convId);
                            }}
                            className="bk-control inline-flex items-center justify-center gap-1.5 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[42px] whitespace-nowrap"
                          >
                            <MessageCircle className="h-3.5 w-3.5 bk-primary-text shrink-0" />
                            <span>{isShopListing ? 'Message Shop' : 'Message Seller'}</span>
                          </button>

                          {hasShopAction && (
                            <button
                              type="button"
                              onClick={() => {
                                if (onOpenShop) {
                                  onOpenShop({
                                    shopId: listing.shopId,
                                    shopUsername: listing.shopUsername,
                                    ownerId: listing.sellerId,
                                  });
                                } else {
                                  onViewProfile?.({
                                    userId: listing.sellerId,
                                    displayName: listing.sellerName,
                                    verified: listing.sellerVerified,
                                    countryCode: listing.countryCode,
                                  });
                                }
                              }}
                              className="bk-control inline-flex items-center justify-center gap-1.5 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold bk-primary-text hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap min-h-[42px]"
                            >
                              <Store className="h-3.5 w-3.5 shrink-0" />
                              <span>Explore Shop →</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  (() => {
                    const liveItem = listings.find((l) => l.id === listing.id) || listing;
                    const hasActiveBoost = Boolean(
                      liveItem.boostTier &&
                        liveItem.boostTier !== 'none' &&
                        (!liveItem.boostExpiresAt || liveItem.boostExpiresAt > Date.now())
                    );
                    const canBoostActive = liveItem.status === 'active';
                    return (
                      <div className="bk-inset rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                            <Flame className="h-3.5 w-3.5 bk-accent-text shrink-0" />
                            <span>
                              {hasActiveBoost
                                ? `Boosted: ${liveItem.boostTier?.replace(/_/g, ' ')}`
                                : 'Boost & Promote Your Item'}
                            </span>
                          </div>
                          {hasActiveBoost && (
                            <button
                              type="button"
                              disabled={boostBusy}
                              onClick={async () => {
                                setBoostBusy(true);
                                try {
                                  await clearListingBoost(listing.id);
                                } finally {
                                  setBoostBusy(false);
                                }
                              }}
                              className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            >
                              Stop Boost
                            </button>
                          )}
                        </div>
                        {hasActiveBoost && liveItem.boostExpiresAt ? (
                          <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                            Active until {new Date(liveItem.boostExpiresAt).toLocaleDateString()}
                          </p>
                        ) : (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Pin to top of local search or launch a sponsored banner ad.
                          </p>
                        )}
                        {canBoostActive && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {!userPublic?.freeFirstBoostUsed && !hasActiveBoost && (
                              <button
                                type="button"
                                disabled={boostBusy}
                                onClick={async () => {
                                  setBoostBusy(true);
                                  try {
                                    await boostListingWithPackage({
                                      listing: liveItem,
                                      tier: 'free_48h',
                                      amountUsd: 0,
                                      days: 2,
                                    });
                                  } finally {
                                    setBoostBusy(false);
                                  }
                                }}
                                className="bk-btn-accent inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap min-h-[36px] disabled:opacity-50"
                              >
                                <Gift className="h-3 w-3" />
                                Free 48h ($0)
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={boostBusy}
                              onClick={async () => {
                                setBoostBusy(true);
                                try {
                                  await boostListingWithPackage({
                                    listing: liveItem,
                                    tier: 'featured_7d',
                                    amountUsd: 5,
                                    days: 7,
                                  });
                                } finally {
                                  setBoostBusy(false);
                                }
                              }}
                              className="bk-control bk-surface border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap min-h-[36px] disabled:opacity-50"
                            >
                              Featured 7d ($5)
                            </button>
                            <button
                              type="button"
                              disabled={boostBusy}
                              onClick={async () => {
                                setBoostBusy(true);
                                try {
                                  await boostListingWithPackage({
                                    listing: liveItem,
                                    tier: 'spotlight_30d',
                                    amountUsd: 12,
                                    days: 30,
                                  });
                                } finally {
                                  setBoostBusy(false);
                                }
                              }}
                              className="bk-control bk-surface border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap min-h-[36px] disabled:opacity-50"
                            >
                              Spotlight 30d ($12)
                            </button>
                          </div>
                        )}
                        {onPromoteListing && (selfServeAdsEnabled || isAdmin) && (
                          <button
                            type="button"
                            onClick={() => onPromoteListing(liveItem)}
                            className="bk-btn-primary flex w-full items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer transition-colors min-h-[40px] whitespace-nowrap"
                          >
                            <Megaphone className="h-3.5 w-3.5" />
                            Run Banner / Video Ad
                          </button>
                        )}
                      </div>
                    );
                  })()
                )}
              </div>

              {!showCheckout ? (
                <div className="space-y-2.5">
                  {toSafeExternalUrl(listing.buyLink) && (
                    <a
                      href={toSafeExternalUrl(listing.buyLink)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bk-btn-primary flex w-full items-center justify-center gap-2 px-4 py-3 text-sm font-semibold"
                    >
                      <ExternalLink className="h-4 w-4" />
                      <span>Buy via Shop Direct Link</span>
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={isOwnListing || !escrowEnabled}
                    onClick={() => setShowCheckout(true)}
                    className="bk-btn-accent flex w-full min-h-[46px] items-center justify-center gap-2 px-4 py-3 text-sm font-semibold whitespace-nowrap disabled:opacity-50 cursor-pointer transition-colors"
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    {isOwnListing ? (
                      <span>Your Active Listing</span>
                    ) : !escrowEnabled ? (
                      <span>Escrow Checkout Paused</span>
                    ) : listing.codAvailable && codEnabled ? (
                      <>
                        <span className="sm:hidden">Order Cash on Delivery</span>
                        <span className="hidden sm:inline">Order with Cash on Delivery (COD)</span>
                      </>
                    ) : (
                      <span>Buy with Escrow Protection</span>
                    )}
                  </button>

                  {!isOwnListing && escrowEnabled && (() => {
                    const maxOrderQty = Math.max(
                      1,
                      Math.min(20, listing.stockQty && listing.stockQty > 0 ? listing.stockQty : 20)
                    );
                    const inBagForItem = cartItems
                      .filter(
                        (c) =>
                          c.listingId === listing.id &&
                          (!selectedVariant || (c.variant || undefined) === selectedVariant)
                      )
                      .reduce((sum, c) => sum + c.qty, 0);
                    const remainingStock = Math.max(0, maxOrderQty - inBagForItem);
                    const effectiveAddQty = Math.min(cartQty, Math.max(1, remainingStock));
                    const isOutOrMaxed = listing.stockQty === 0 || remainingStock === 0;
                    return (
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="bk-control bk-inset inline-flex items-center border border-slate-300 dark:border-slate-700">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            disabled={effectiveAddQty <= 1 || isOutOrMaxed}
                            onClick={() => setCartQty((q) => Math.max(1, q - 1))}
                            className="flex h-10 w-8 items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-7 text-center font-mono-tabular text-xs font-bold text-slate-900 dark:text-white">
                            {isOutOrMaxed ? 0 : effectiveAddQty}
                          </span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            disabled={effectiveAddQty >= remainingStock || isOutOrMaxed}
                            onClick={() => setCartQty((q) => Math.min(Math.max(1, remainingStock), q + 1))}
                            className="flex h-10 w-8 items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={isOutOrMaxed}
                          onClick={() => addToCart(listing, selectedVariant || undefined, effectiveAddQty)}
                          className="bk-control bk-primary-text flex flex-1 items-center justify-center gap-1.5 border border-current/30 px-3 py-2.5 text-xs font-semibold hover:bg-slate-100/70 dark:hover:bg-slate-800/70 cursor-pointer transition-colors min-h-[42px] whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {listing.stockQty === 0
                              ? 'Out of Stock'
                              : remainingStock === 0
                              ? `Max in Bag (${inBagForItem})`
                              : inBagForItem > 0
                              ? `Add +${effectiveAddQty} (${inBagForItem} in Bag)`
                              : `Add to Bag${selectedVariant ? ` · ${selectedVariant}` : ''}`}
                          </span>
                        </button>
                        {cartCount > 0 && (
                          <button
                            type="button"
                            onClick={() => setShowCartDrawer(true)}
                            className="bk-btn-primary px-3 py-2.5 text-xs font-semibold cursor-pointer min-h-[42px] whitespace-nowrap"
                          >
                            Bag ({cartCount})
                          </button>
                        )}
                      </div>
                    );
                  })()}

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={chatBusy || isOwnListing || !chatOffersEnabled}
                      onClick={() =>
                        void handleStartChat({
                          initialText: `Hi ${listing.sellerName}, is "${listing.title.slice(0, 40)}" still available?`,
                        })
                      }
                      className="bk-control bk-primary-text flex items-center justify-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold hover:bg-slate-100/70 dark:hover:bg-slate-800/70 disabled:opacity-50 cursor-pointer transition-colors"
                    >
                      {chatBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <MessageSquare className="h-3.5 w-3.5" />
                      )}
                      {chatOffersEnabled ? 'Ask Availability' : 'Chat Paused'}
                    </button>

                    <button
                      type="button"
                      disabled={chatBusy || isOwnListing || !chatOffersEnabled}
                      onClick={() => setShowMakeOffer((v) => !v)}
                      className="bk-control bk-primary-text flex items-center justify-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold hover:bg-slate-100/70 dark:hover:bg-slate-800/70 disabled:opacity-50 cursor-pointer transition-colors"
                    >
                      <Tag className="h-3.5 w-3.5" />
                      {chatOffersEnabled ? 'Make Offer' : 'Offers Paused'}
                    </button>
                  </div>

                  {/* Quick Make Offer Drawer */}
                  {showMakeOffer && !isOwnListing && (
                    <form
                      onSubmit={(e) => void handleSubmitOfferChat(e)}
                      className="bk-control bk-inset border border-slate-200 dark:border-slate-700 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          Quick Offer ({listing.currency})
                        </span>
                        <div className="flex items-center gap-1">
                          {[0.95, 0.9, 0.85].map((ratio) => {
                            const val = Math.max(1, Math.round(listing.price * ratio));
                            return (
                              <button
                                key={ratio}
                                type="button"
                                onClick={() => setOfferAmount(String(val))}
                                className="bk-control border border-slate-200 dark:border-slate-700 px-2 py-0.5 font-mono-tabular text-[11px] font-medium bk-hover-accent cursor-pointer"
                              >
                                {Math.round(ratio * 100)}%
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <input
                        type="number"
                        min={1}
                        required
                        value={offerAmount}
                        onChange={(e) => setOfferAmount(e.target.value)}
                        className="bk-control bk-surface w-full border border-slate-300 dark:border-slate-700 px-3 py-2 font-mono-tabular text-sm"
                      />
                      <input
                        type="text"
                        maxLength={200}
                        value={offerNote}
                        onChange={(e) => setOfferNote(e.target.value)}
                        placeholder="Optional message (e.g. can pick up today)..."
                        className="bk-control bk-surface w-full border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs"
                      />
                      <button
                        type="submit"
                        disabled={chatBusy}
                        className="bk-btn-primary flex w-full items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Send Offer to Seller
                      </button>
                    </form>
                  )}

                  <div className={`grid gap-2 ${abuseReportingEnabled ? 'grid-cols-3' : 'grid-cols-2'}`}>
                    <button
                      type="button"
                      onClick={() => {
                        const url = `${window.location.origin}/?listing=${encodeURIComponent(listing.id)}`;
                        void navigator.clipboard?.writeText(url);
                        showToast('Copied direct listing URL');
                      }}
                      className="bk-control flex items-center justify-center gap-1 border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </button>

                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(
                        `Check out "${listing.title}" (${formatCurrency(
                          listing.price,
                          listing.currency,
                          currency
                        )}) on Bikay: ${typeof window !== 'undefined' ? window.location.origin : ''}/?listing=${encodeURIComponent(listing.id)}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bk-control flex items-center justify-center gap-1 border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 px-2.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>WhatsApp</span>
                    </a>

                    {abuseReportingEnabled && (
                      <button
                        type="button"
                        onClick={() =>
                          openReportModal({
                            targetType: 'listing',
                            targetId: listing.id,
                            targetTitle: listing.title,
                            targetOwnerId: listing.sellerId,
                            subtitle: `${listing.category} · ${listing.city}`,
                          })
                        }
                        className="bk-control flex items-center justify-center gap-1 border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Flag className="h-3.5 w-3.5 text-red-500" />
                        <span>Report</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-4">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Choose Secure Payment Method
                  </h4>
                  <div className="space-y-2">
                    {[
                      {
                        id: 'card_escrow' as PaymentMethod,
                        label: 'Card / Apple Pay Escrow (2.5% protection)',
                        icon: CreditCard,
                        disabled: false,
                      },
                      {
                        id: 'local_wallet' as PaymentMethod,
                        label: !isWalletEnabled
                          ? 'Marketplace Wallet (Turned Off by Admin)'
                          : wallet?.hideBalanceInHeader
                          ? `Marketplace Wallet · Balance •••• ${wallet?.currency || listing.currency}`
                          : `Marketplace Wallet · Balance ${formatCurrency(wallet?.balance ?? 0, wallet?.currency || listing.currency, currency)}`,
                        icon: Wallet,
                        disabled: !isWalletEnabled,
                      },
                      {
                        id: 'cod_verified' as PaymentMethod,
                        label: !codEnabled
                          ? 'Cash on Delivery (Paused in this area)'
                          : listing.codAvailable
                          ? 'Cash on Delivery (COD) · Verified Code (1% fee)'
                          : 'Verified Meetup Cash + Code (1% fee)',
                        icon: ShieldCheck,
                        disabled: !codEnabled,
                      },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      const selected = paymentMethod === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={opt.disabled}
                          onClick={() => setPaymentMethod(opt.id)}
                          className={`bk-control flex w-full items-center gap-3 border p-3 text-left text-xs font-medium cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                            selected
                              ? 'bk-active-primary'
                              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {isWalletEnabled && (
                    <button
                      type="button"
                      onClick={() => setShowWalletModal(true)}
                      className="text-xs font-semibold bk-primary-text hover:underline cursor-pointer"
                    >
                      + Top Up Wallet Balance
                    </button>
                  )}

                  <p className="rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 px-3 py-2 text-[11px] leading-relaxed text-emerald-900 dark:text-emerald-200">
                    Safety check: Always inspect the item before sharing your 6-character handover code. Never pay outside Bikay Escrow.
                  </p>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCheckout(false)}
                      className="bk-control flex-1 border border-slate-300 dark:border-slate-700 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      disabled={checkoutBusy}
                      onClick={() => void handleCheckoutConfirm()}
                      className="bk-btn-primary flex-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold disabled:opacity-60 cursor-pointer"
                    >
                      {checkoutBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Confirm Protected Order
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Meetup Safety Checklist */}
            <div className="bk-surface border border-slate-200 dark:border-slate-800 p-4 space-y-2">
              <p className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                <AlertTriangle className="h-4 w-4 bk-accent-text shrink-0" />
                <span>Your Safety Matters To Us!</span>
              </p>
              <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                <li>1. Meet in a busy, well-lit public location inside {listing.city}.</li>
                <li>2. Inspect item specs, property papers, or vehicle VIN before handover.</li>
                <li>3. Keep chats & payments inside Bikay protected checkout — never share OTPs.</li>
              </ul>
              {supportEnabled && (
                <button
                  type="button"
                  onClick={() =>
                    openSupportCenter({
                      initialTab: 'solutions',
                      initialCategory: 'order_escrow',
                      relatedId: listing.id,
                      pageContext: 'listing_detail',
                    })
                  }
                  className="pt-1 inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold bk-primary-text hover:underline cursor-pointer"
                >
                  <LifeBuoy className="h-3.5 w-3.5" />
                  Need Order, Escrow or Safety Help?
                </button>
              )}
            </div>

            {/* Dynamic Sponsored Sidebar Zone (IAB 300x250 / 300x600 / responsive) */}
            <DynamicAdZone
              pageLocation="detail_sidebar"
              activeVertical={listing.vertical}
              onSelectListing={onSwitchListing}
              onOpenShop={onOpenShop}
              onOpenCreateAd={() => onPromoteListing?.(listing)}
            />
          </div>
        </div>
      </div>

      {/* Similar Local Ads Carousel */}
      <div ref={relatedRef} className="scroll-mt-24">
        {similarAds.length > 0 && (
          <div className="bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Related Ads Nearby in {listing.countryCode}
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {similarAds.map((sim) => (
                <button
                  key={sim.id}
                  type="button"
                  onClick={() => onSwitchListing?.(sim)}
                  className="bk-inset bk-hover-primary flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-left cursor-pointer"
                >
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-900">
                    <ListingVisual
                      imageUrls={sim.imageUrls}
                      title={sim.title}
                      category={sim.category}
                      dataSaver={dataSaverMode}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                      {sim.title}
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-xs font-bold bk-primary-text">
                      {formatCurrency(sim.price, sim.currency, currency)}
                    </p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {sim.village ? `${sim.village}, ` : ''}
                      {sim.city}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Full-Width Bottom AdSpace Zone */}
      <DynamicAdZone
        pageLocation="detail_bottom"
        activeVertical={listing.vertical}
        onSelectListing={onSwitchListing}
        onOpenShop={onOpenShop}
        onOpenCreateAd={() => onPromoteListing?.(listing)}
      />

      {/* Sticky Thumb-Zone Mobile Bottom CTA Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bk-bar-surface border-t border-slate-200 dark:border-slate-800 px-3 py-2 shadow-2xl backdrop-blur-md">
        {isOwnListing ? (
          <div className="mx-auto flex max-w-xl items-center gap-2">
            {onPromoteListing && (selfServeAdsEnabled || isAdmin) && (
              <button
                type="button"
                onClick={() => onPromoteListing(listing)}
                className="bk-btn-accent flex flex-1 min-h-[44px] items-center justify-center gap-1.5 px-3 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Megaphone className="h-4 w-4 shrink-0" />
                <span>Boost / Promote</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleShare()}
              className="bk-control flex flex-1 min-h-[44px] items-center justify-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap"
            >
              <Share2 className="h-4 w-4 shrink-0" />
              <span>Share Ad</span>
            </button>
          </div>
        ) : (
          <div className="mx-auto flex max-w-xl items-center gap-2">
            <button
              type="button"
              disabled={chatBusy || !chatOffersEnabled}
              onClick={() =>
                void handleStartChat({
                  initialText: `Hi ${listing.sellerName}, is "${listing.title.slice(0, 40)}" still available?`,
                })
              }
              className="bk-control bk-primary-text flex flex-1 min-h-[44px] items-center justify-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {chatBusy ? (
                <Loader2 className="h-4 w-4 animate-spin shrink-0" />
              ) : (
                <MessageSquare className="h-4 w-4 shrink-0" />
              )}
              <span>Chat</span>
            </button>

            <button
              type="button"
              disabled={chatBusy || !chatOffersEnabled}
              onClick={() => {
                setShowMakeOffer(true);
                setShowCheckout(false);
                setTimeout(() => {
                  actionsPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }, 80);
              }}
              className="bk-control bk-primary-text flex flex-1 min-h-[44px] items-center justify-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Tag className="h-4 w-4 shrink-0" />
              <span>Offer</span>
            </button>

            {escrowEnabled && (
              <button
                type="button"
                onClick={() => {
                  setShowCheckout(true);
                  setShowMakeOffer(false);
                  setTimeout(() => {
                    actionsPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }, 80);
                }}
                className="bk-btn-accent flex flex-[1.35] min-h-[44px] items-center justify-center gap-1.5 px-3 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>{listing.codAvailable && codEnabled ? 'Order COD' : 'Buy Safe'}</span>
              </button>
            )}

            {listing.listingMode === 'store_product' && escrowEnabled && (
              <button
                type="button"
                aria-label="Add to Store Cart"
                onClick={() => addToCart(listing, selectedVariant || undefined, 1)}
                className="bk-control bk-primary-text inline-flex min-h-[44px] min-w-[44px] items-center justify-center border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <ShoppingBag className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {showCountryToolkit && (
        <CountryToolkitModal
          open={showCountryToolkit}
          onClose={() => setShowCountryToolkit(false)}
          countryCode={listing.countryCode}
          initialVertical={listing.vertical}
          initialAreaSqFt={listing.areaSqFt}
          initialPrice={listing.price}
          initialPriceCurrency={listing.currency}
          initialTab={toolkitInitialTab}
        />
      )}
    </article>
  );
};

export const ListingDetailModal = ListingDetailPage;
