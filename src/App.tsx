import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';
import { AlertTriangle, Globe, KeyRound, LifeBuoy, LogIn, Power, ShieldCheck, Users, WifiOff } from 'lucide-react';
import { db } from './lib/firebase';
import { BIKAY_MARK_PATH } from './data/catalogSeed';
import { DynamicAdZone } from './components/AdBannerSlot';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header, type AppView } from './components/Header';
import { MarketplaceExplore } from './components/MarketplaceExplore';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ThemeIcon } from './components/ThemeIcon';
import { useOnlineStatus, useSpatialNavigation } from './hooks';
import {
  BikayProvider,
  useBikay,
  type PinnedLocationFilter,
  type SavedSearchPreset,
} from './context/BikayContext';
import { getWorldCountry } from './data/worldLocations';
import { PENDING_CRASH_REPORT_KEY, type PendingCrashReport } from './lib/supportDiagnostics';
import type { Advertisement, Listing, ListingMode, MarketplaceVertical, Shop } from './types/marketplace';
import type { ShopNavigationTarget } from './modules/shops';
import {
  updateListingQueryParam,
  updateProfileQueryParams,
  updateShopQueryParam,
  type ProfileTargetState,
} from './app/urlSync';
import { ViewSkeletonFallback } from './app/ViewSkeletonFallback';
import {
  ActivityDashboard,
  AdminDashboard,
  AdminTeamDashboard,
  AuthModal,
  CartDrawer,
  ChatWorkspace,
  CreateAdModal,
  InterstitialAdOverlay,
  ListingDetailPage,
  LocationExplorerModal,
  ProfileSettingsView,
  PublicUserProfileModal,
  RegistrationLocationModal,
  ReportTargetModal,
  SellListingModal,
  ShopsDirectoryView,
  SlideMenuDrawer,
  SupportCenterModal,
  WalletModal,
  loadActivityDashboard,
  loadAdminDashboard,
  loadAdminTeamDashboard,
  loadAuthModal,
  loadChatWorkspace,
  loadListingDetailPage,
  loadProfileSettingsView,
  loadSellListingModal,
  loadShopsDirectoryView,
} from './modules/lazyViews';

const BikayShell: React.FC = () => {
  const {
    toastMessage,
    listings,
    cartCount,
    showCartDrawer,
    setShowCartDrawer,
    showWalletModal,
    setShowWalletModal,
    setLanguage,
    browseCountryCode,
    browseCountry,
    setBrowseCountryCode,
    selectedState,
    setSelectedState,
    selectedCity,
    setSelectedCity,
    selectedVillage,
    setSelectedVillage,
    selectedIsland,
    setSelectedIsland,
    setUserCoords,
    runAutoLocationDetector,
    showLocationPicker,
    setShowLocationPicker,
    showToast,
    needsLocationRegistration,
    cancelLocationRegistration,
    reportModalTarget,
    closeReportModal,
    supportCenterState,
    openSupportCenter,
    closeSupportCenter,
    authModalState,
    openAuthModal,
    closeAuthModal,
    siteTheme,
    isAdmin,
    isSuperAdmin,
    isTeamMember,
    isImpersonating,
    user,
    userPublic,
    exitImpersonation,
    featureToggleRules,
    isFeatureEnabled,
  } = useBikay();
  const isOnline = useOnlineStatus();
  const [locatingGpsGlobal, setLocatingGpsGlobal] = useState(false);

  const globalExtraCities = React.useMemo(() => {
    const seen = new Set<string>();
    return listings
      .filter(
        (l) =>
          l.countryCode === browseCountryCode &&
          (selectedState === 'ALL' || l.state === selectedState) &&
          l.city
      )
      .filter((l) => {
        if (seen.has(l.city)) return false;
        seen.add(l.city);
        return true;
      })
      .map((l) => ({ name: l.city, lat: l.lat, lng: l.lng }));
  }, [listings, browseCountryCode, selectedState]);

  const globalExtraVillages = React.useMemo(() => {
    const seen = new Set<string>();
    const results: { name: string; lat: number; lng: number }[] = [];
    for (const l of listings) {
      if (
        l.countryCode === browseCountryCode &&
        (selectedState === 'ALL' || l.state === selectedState) &&
        (selectedCity === 'ALL' || l.city === selectedCity) &&
        l.village &&
        !seen.has(l.village)
      ) {
        seen.add(l.village);
        results.push({ name: l.village, lat: l.lat, lng: l.lng });
      }
    }
    return results;
  }, [listings, browseCountryCode, selectedState, selectedCity]);

  const platformOnline = isFeatureEnabled('platform_online_status');
  const pageExploreEnabled = isFeatureEnabled('page_explore');
  const pageShopsEnabled = isFeatureEnabled('page_shops_directory');
  const pageSellEnabled = isFeatureEnabled('page_sell_post');
  const pageMessagesEnabled = isFeatureEnabled('page_messages');
  const pageActivityEnabled = isFeatureEnabled('page_activity_hub');
  const pageProfileEnabled = isFeatureEnabled('page_profile_settings');

  const offlineCustomNote = React.useMemo(() => {
    const rule = featureToggleRules.find(
      (r) =>
        r.featureKey === 'platform_online_status' &&
        !r.enabled &&
        (r.countryCode === browseCountryCode || r.countryCode === 'GLOBAL') &&
        r.note &&
        !r.note.startsWith('Switchboard:') &&
        !r.note.startsWith('Country switchboard:') &&
        !r.note.startsWith('Preset ')
    );
    return rule?.note || '';
  }, [featureToggleRules, browseCountryCode]);

  const realEstateEnabled = isFeatureEnabled('real_estate_hub');
  const autoEnabled = isFeatureEnabled('auto_vehicles_hub');
  const supportEnabled = isFeatureEnabled('support_help_center');
  const selfServeAdsEnabled = isFeatureEnabled('self_serve_ad_campaigns');

  const [viewHistory, setViewHistory] = useState<AppView[]>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const viewParam = params.get('view');
      const shopParam = params.get('shop');
      if (viewParam === 'shops' || Boolean(shopParam && shopParam.trim())) {
        return ['explore', 'shops'];
      }
    } catch {
      // ignore
    }
    return ['explore'];
  });
  const activeView = viewHistory[viewHistory.length - 1];
  const [activeShopTarget, setActiveShopTarget] = useState<ShopNavigationTarget | null>(() => {
    try {
      const rawShop = new URLSearchParams(window.location.search).get('shop')?.trim();
      if (!rawShop) return null;
      const clean = rawShop.replace(/^@+/, '').toLowerCase();
      return rawShop.startsWith('shop_')
        ? { shopId: rawShop }
        : { shopUsername: clean };
    } catch {
      return null;
    }
  });
  const [activeVertical, setActiveVertical] = useState<MarketplaceVertical>(() => {
    try {
      const v = new URLSearchParams(window.location.search).get('vertical');
      if (v === 'real_estate' || v === 'auto' || v === 'products') return v;
    } catch {
      // ignore
    }
    return 'products';
  });
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [compactMode, setCompactMode] = useState(false);
  const [showSlideMenu, setShowSlideMenu] = useState(false);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [sellModalState, setSellModalState] = useState<{
    open: boolean;
    initialMode?: ListingMode;
    initialVertical?: MarketplaceVertical;
    initialShopId?: string;
  }>({
    open: false,
  });
  const [viewedProfileTarget, setViewedProfileTarget] = useState<ProfileTargetState | null>(null);
  const [adModalState, setAdModalState] = useState<{
    open: boolean;
    prefillListing?: Listing | null;
    prefillShop?: Shop | null;
    initialGoal?: 'boost' | 'campaign';
    editingAd?: Advertisement | null;
    duplicateFromAd?: Advertisement | null;
  }>({ open: false });
  const [previewInterstitialAd, setPreviewInterstitialAd] = useState<Advertisement | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [appliedSearchPreset, setAppliedSearchPreset] = useState<SavedSearchPreset | null>(null);
  const [activityIntent, setActivityIntent] = useState<{
    target: 'my_ads' | 'orders' | 'saved' | 'packages' | 'alerts';
    ts: number;
  } | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const deepLinkResolvedRef = useRef(false);

  // Gracefully switch back to Products if Real Estate or Auto hub is disabled in this country
  useEffect(() => {
    if (activeVertical === 'real_estate' && !realEstateEnabled) {
      setActiveVertical('products');
    } else if (activeVertical === 'auto' && !autoEnabled) {
      setActiveVertical('products');
    }
  }, [activeVertical, realEstateEnabled, autoEnabled]);

  // Listen for Google Maps Demo Key quota/auth failure signals
  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Warm up high-frequency buyer chunks on idle without blocking initial render
  useEffect(() => {
    const warm = () => {
      void loadListingDetailPage();
      void loadAuthModal();
      void loadSellListingModal();
    };
    const w = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(warm, { timeout: 2800 });
      return () => {
        w.cancelIdleCallback?.(id);
      };
    }
    const timer = window.setTimeout(warm, 1800);
    return () => window.clearTimeout(timer);
  }, []);

  // Re-open Support Center pre-filled when recovering from an ErrorBoundary crash
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(PENDING_CRASH_REPORT_KEY);
      if (!raw) return;
      window.sessionStorage.removeItem(PENDING_CRASH_REPORT_KEY);
      const parsed = JSON.parse(raw) as PendingCrashReport;
      openSupportCenter({
        initialTab: 'contact',
        initialCategory: parsed.category || 'bug_glitch',
        prefillSubject: parsed.subject,
        prefillDescription: parsed.description,
        prefillDiagnostics: parsed.diagnostics,
        pageContext: 'crash_recovery',
      });
    } catch {
      // ignore invalid session payload
    }
  }, [openSupportCenter]);

  // Resolve ?listing=<id>, ?store=<username>, or ?seller=<uid> URL deep links
  useEffect(() => {
    if (deepLinkResolvedRef.current) return;
    let params: URLSearchParams;
    try {
      params = new URLSearchParams(window.location.search);
    } catch {
      return;
    }
    const targetListingId = params.get('listing');
    const targetStoreUsername = params.get('store')?.trim().toLowerCase() || '';
    const targetSellerUid = params.get('seller')?.trim() || '';

    if (!targetListingId && !targetStoreUsername && !targetSellerUid) {
      deepLinkResolvedRef.current = true;
      return;
    }

    if (targetListingId) {
      const fromFeed = listings.find((l) => l.id === targetListingId);
      if (fromFeed) {
        deepLinkResolvedRef.current = true;
        setSelectedListing(fromFeed);
        return;
      }

      if (listings.length === 0) return;
      deepLinkResolvedRef.current = true;
      void (async () => {
        try {
          const snap = await getDoc(doc(db, 'listings', targetListingId));
          if (snap.exists()) {
            setSelectedListing({ ...(snap.data() as Listing), id: snap.id });
          }
        } catch {
          // ignore missing or unauthorized deep-link item
        }
      })();
      return;
    }

    if (targetStoreUsername) {
      const fromFeed = listings.find(
        (l) => (l.sellerUsername || '').toLowerCase() === targetStoreUsername
      );
      if (fromFeed) {
        deepLinkResolvedRef.current = true;
        setViewedProfileTarget({
          userId: fromFeed.sellerId,
          displayName: fromFeed.sellerName,
          verified: fromFeed.sellerVerified,
          countryCode: fromFeed.countryCode,
          username: fromFeed.sellerUsername,
        });
        return;
      }

      if (listings.length === 0) return;
      deepLinkResolvedRef.current = true;
      void (async () => {
        try {
          const snap = await getDocs(
            query(
              collection(db, 'usersPublic'),
              where('username', '==', targetStoreUsername),
              where('ratingCount', '>=', 0),
              limit(1)
            )
          );
          if (!snap.empty) {
            const prof = snap.docs[0].data() as {
              uid: string;
              displayName?: string;
              verificationStatus?: string;
              countryCode?: string;
              username?: string;
            };
            setViewedProfileTarget({
              userId: prof.uid || snap.docs[0].id,
              displayName: prof.displayName,
              verified: prof.verificationStatus === 'verified',
              countryCode: prof.countryCode,
              username: prof.username || targetStoreUsername,
            });
          }
        } catch {
          // ignore store query error
        }
      })();
      return;
    }

    if (targetSellerUid) {
      deepLinkResolvedRef.current = true;
      const fromFeed = listings.find((l) => l.sellerId === targetSellerUid);
      setViewedProfileTarget({
        userId: targetSellerUid,
        displayName: fromFeed?.sellerName,
        verified: fromFeed?.sellerVerified,
        countryCode: fromFeed?.countryCode,
        username: fromFeed?.sellerUsername,
      });
    }
  }, [listings]);

  // Track latest modal/history state in a ref for mobile hardware/gesture Back (popstate) handling
  const navStateRef = useRef({
    needsLocationRegistration,
    showAuthModal: authModalState.open,
    showWalletModal,
    hasReportModal: Boolean(reportModalTarget),
    showSupportCenter: supportCenterState.open,
    showSlideMenu,
    showAdModal: adModalState.open,
    hasViewedProfile: Boolean(viewedProfileTarget),
    showSellModal: sellModalState.open,
    hasSelectedListing: Boolean(selectedListing),
    historyLength: viewHistory.length,
    activeView,
  });
  navStateRef.current = {
    needsLocationRegistration,
    showAuthModal: authModalState.open,
    showWalletModal,
    hasReportModal: Boolean(reportModalTarget),
    showSupportCenter: supportCenterState.open,
    showSlideMenu,
    showAdModal: adModalState.open,
    hasViewedProfile: Boolean(viewedProfileTarget),
    showSellModal: sellModalState.open,
    hasSelectedListing: Boolean(selectedListing),
    historyLength: viewHistory.length,
    activeView,
  };

  const navigateTo = useCallback((nextView: AppView) => {
    setSelectedListing(null);
    updateListingQueryParam(null);
    setViewedProfileTarget(null);
    updateProfileQueryParams(null);
    if (nextView !== 'shops') {
      setActiveShopTarget(null);
      updateShopQueryParam(null);
    }
    setViewHistory((prev) => {
      const current = prev[prev.length - 1];
      if (current === nextView) return prev;
      try {
        window.history.pushState({ bikayView: nextView }, '');
      } catch {
        // ignore history errors in restricted frames
      }
      return [...prev, nextView].slice(-15);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenShop = useCallback(
    (target: ShopNavigationTarget) => {
      setActiveShopTarget(target);
      updateShopQueryParam(target);
      navigateTo('shops');
    },
    [navigateTo]
  );

  const handleSelectShopTarget = useCallback((target: ShopNavigationTarget | null) => {
    setActiveShopTarget(target);
    updateShopQueryParam(target);
  }, []);

  const handleOpenChatFromAnywhere = useCallback(
    (conversationId: string) => {
      setActiveConversationId(conversationId);
      navigateTo('messages');
    },
    [navigateTo]
  );

  const openActivityAt = useCallback(
    (target: 'my_ads' | 'orders' | 'saved' | 'packages' | 'alerts') => {
      setActivityIntent({ target, ts: Date.now() });
      navigateTo('activity');
    },
    [navigateTo]
  );

  const closeListingDetail = useCallback(() => {
    setSelectedListing(null);
    updateListingQueryParam(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openListingDetail = useCallback((item: Listing) => {
    setViewedProfileTarget(null);
    updateProfileQueryParams(null);
    setSelectedListing(item);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('listing', item.id);
      window.history.pushState({ bikayPage: 'listing', listingId: item.id }, '', url.toString());
    } catch {
      // ignore
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openSellModal = useCallback(
    (initialMode?: ListingMode, initialVertical?: MarketplaceVertical, initialShopId?: string) => {
      if (!isAdmin && (!platformOnline || !pageSellEnabled)) {
        showToast('Sell & Post Studio is currently turned OFF by Admin.');
        return;
      }
      setSellModalState({ open: true, initialMode, initialVertical, initialShopId });
      try {
        window.history.pushState({ bikayModal: 'sell' }, '');
      } catch {
        // ignore
      }
    },
    [isAdmin, platformOnline, pageSellEnabled, showToast]
  );

  const openSlideMenu = useCallback(() => {
    setShowSlideMenu(true);
    try {
      window.history.pushState({ bikayModal: 'slideMenu' }, '');
    } catch {
      // ignore
    }
  }, []);

  const openPublicProfile = useCallback((target: ProfileTargetState) => {
    setSelectedListing(null);
    updateListingQueryParam(null);
    setViewedProfileTarget(target);
    updateProfileQueryParams(target);
    try {
      window.history.pushState({ bikayPage: 'profile', userId: target.userId }, '');
    } catch {
      // ignore
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const closePublicProfile = useCallback(() => {
    setViewedProfileTarget(null);
    updateProfileQueryParams(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openCreateAdModal = useCallback(
    (
      prefillListing?: Listing,
      editingAd?: Advertisement,
      duplicateFromAd?: Advertisement,
      options?: { prefillShop?: Shop; initialGoal?: 'boost' | 'campaign' }
    ) => {
      setAdModalState({
        open: true,
        prefillListing: prefillListing || null,
        prefillShop: options?.prefillShop || null,
        initialGoal: options?.initialGoal,
        editingAd: editingAd || null,
        duplicateFromAd: duplicateFromAd || null,
      });
      try {
        window.history.pushState({ bikayModal: 'createAd' }, '');
      } catch {
        // ignore
      }
    },
    []
  );

  // Push a history entry when RegistrationLocationModal opens so mobile Back closes it cleanly
  useEffect(() => {
    if (needsLocationRegistration) {
      try {
        window.history.pushState({ bikayModal: 'registration' }, '');
      } catch {
        // ignore
      }
    }
  }, [needsLocationRegistration]);

  const handleBackStep = useCallback(() => {
    const state = navStateRef.current;
    if (state.needsLocationRegistration) {
      void cancelLocationRegistration();
      return;
    }
    if (state.showAuthModal) {
      closeAuthModal();
      return;
    }
    if (state.showWalletModal) {
      setShowWalletModal(false);
      return;
    }
    if (state.hasReportModal) {
      closeReportModal();
      return;
    }
    if (state.showSupportCenter) {
      closeSupportCenter();
      return;
    }
    if (state.showSlideMenu) {
      setShowSlideMenu(false);
      return;
    }
    if (state.showAdModal) {
      setAdModalState({ open: false });
      return;
    }
    if (state.hasViewedProfile) {
      closePublicProfile();
      return;
    }
    if (state.showSellModal) {
      setSellModalState({ open: false });
      return;
    }
    if (state.hasSelectedListing) {
      closeListingDetail();
      return;
    }
    setViewHistory((prev) => {
      if (prev.length > 1) {
        return prev.slice(0, -1);
      }
      if (prev[0] !== 'explore') {
        return ['explore'];
      }
      return prev;
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [
    cancelLocationRegistration,
    closeAuthModal,
    closeListingDetail,
    closePublicProfile,
    closeReportModal,
    closeSupportCenter,
    setShowWalletModal,
  ]);

  // Connect Android / Mobile browser physical or swipe Back button to multi-step app back stack
  useEffect(() => {
    const onPopState = () => {
      handleBackStep();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [handleBackStep]);

  // Close open secondary modals / drawers on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (
        needsLocationRegistration ||
        authModalState.open ||
        reportModalTarget ||
        supportCenterState.open ||
        showSlideMenu
      ) {
        return;
      }
      if (showWalletModal) {
        setShowWalletModal(false);
        return;
      }
      if (showCartDrawer) {
        setShowCartDrawer(false);
        return;
      }
      if (adModalState.open) {
        setAdModalState({ open: false });
        return;
      }
      if (viewedProfileTarget) {
        closePublicProfile();
        return;
      }
      if (sellModalState.open) {
        setSellModalState({ open: false });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    needsLocationRegistration,
    authModalState.open,
    reportModalTarget,
    supportCenterState.open,
    showSlideMenu,
    showWalletModal,
    setShowWalletModal,
    showCartDrawer,
    setShowCartDrawer,
    adModalState.open,
    viewedProfileTarget,
    closePublicProfile,
    sellModalState.open,
  ]);

  const handleApplyPinnedFilter = useCallback(
    (preset: PinnedLocationFilter) => {
      setActiveVertical(preset.vertical);
      setSelectedState(preset.stateName);
      setSelectedCity(preset.cityName);
      setSelectedVillage(preset.villageName);
      navigateTo('explore');
    },
    [setSelectedState, setSelectedCity, setSelectedVillage, navigateTo]
  );

  const canGoBack = Boolean(selectedListing) || viewHistory.length > 1 || activeView !== 'explore';

  useSpatialNavigation({
    enabled: true,
    canGoBack,
    onBack: handleBackStep,
  });

  return (
    <div className="bk-app-canvas flex flex-col text-slate-900 dark:text-slate-100">
      <Header
        activeView={activeView}
        canGoBack={canGoBack}
        hideMobileDock={Boolean(selectedListing)}
        onBack={handleBackStep}
        onNavigate={navigateTo}
        onOpenMyAds={() => openActivityAt('my_ads')}
        onOpenSell={() => openSellModal()}
        onOpenSlideMenu={openSlideMenu}
      />

      {/* Offline Connectivity Banner */}
      {!isOnline && (
        <div
          role="status"
          className="border-b border-amber-400 dark:border-amber-800 bg-amber-600 px-4 py-2 text-center text-xs font-semibold text-white"
        >
          <span className="inline-flex items-center gap-1.5">
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            Offline Mode — Cached listings &amp; profiles active
          </span>
        </div>
      )}

      {/* Demo Key Quota / Auth Fallback Banner */}
      {mapsQuotaExceeded && (
        <div
          role="alert"
          className="border-b border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-2.5 text-center text-xs font-medium text-amber-900 dark:text-amber-200"
        >
          <span className="inline-flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            Google Maps Demo Key quota or authorization limit reached — interactive fallback location cards & direct map links remain active.
          </span>
        </div>
      )}

      {/* Super Admin Active Account Impersonation Bar */}
      {isSuperAdmin && isImpersonating && user && (
        <div
          role="region"
          aria-label="Super Admin Account Switch Active"
          className="sticky top-0 z-50 border-b border-emerald-700/40 bg-[#0D4A47] px-4 py-2.5 text-white shadow-sm"
        >
          <div className="bk-container flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <KeyRound className="h-4 w-4 shrink-0 text-[#FF8A6F]" />
              <p className="truncate text-xs sm:text-sm font-medium">
                <span className="font-bold">Super Admin Logged Into Account:</span>{' '}
                <span>{userPublic?.displayName || user.displayName || 'Member'}</span>
                {userPublic?.username && (
                  <span className="ml-1 font-mono-tabular text-emerald-200">
                    @{userPublic.username}
                  </span>
                )}
                <span className="ml-2 hidden sm:inline font-mono-tabular text-[11px] text-emerald-200/90">
                  ID: {user.uid}
                </span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {activeView !== 'profile' && (
                <button
                  type="button"
                  onClick={() => navigateTo('profile')}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer min-h-[36px]"
                >
                  Open Account Profile
                </button>
              )}
              {activeView !== 'admin' && (
                <button
                  type="button"
                  onClick={() => navigateTo('admin')}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer min-h-[36px]"
                >
                  <Users className="h-3.5 w-3.5" />
                  Switch Account
                </button>
              )}
              <button
                type="button"
                onClick={() => exitImpersonation()}
                className="inline-flex items-center gap-1 rounded-lg bg-[#FF5A36] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#E54826] cursor-pointer min-h-[36px]"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Return to Super Admin
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Bypass Bar when Platform is Offline for Visitors */}
      {isAdmin && !platformOnline && (
        <div
          role="status"
          className="border-b border-rose-300 dark:border-rose-900 bg-rose-600 px-4 py-2 text-white"
        >
          <div className="bk-container flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <Power className="h-3.5 w-3.5 shrink-0" />
              Platform Offline for Visitors ({browseCountry.name}) · Admin Bypass Active
            </span>
            <button
              type="button"
              onClick={() => navigateTo(isSuperAdmin ? 'admin' : 'team')}
              className="rounded-lg bg-white/15 px-3 py-1 text-xs font-bold text-white hover:bg-white/25 whitespace-nowrap cursor-pointer"
            >
              Open Switchboard
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {!platformOnline && !isAdmin && activeView !== 'admin' && activeView !== 'team' ? (
          <section className="bk-container px-4 py-12 sm:py-20">
            <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-6 sm:p-10 text-center space-y-5 shadow-sm">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2">
                <img
                  src={BIKAY_MARK_PATH}
                  alt={`${siteTheme.brandName || 'Bikay'} logo`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="space-y-2">
                <p className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                  <Power className="h-3.5 w-3.5" />
                  Site Offline · {browseCountry.name}
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                  {siteTheme.brandName || 'Bikay'} is temporarily offline
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {offlineCustomNote ||
                    'We are performing scheduled updates to keep the marketplace fast and reliable. Please check back shortly.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowLocationPicker(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[44px]"
                >
                  <Globe className="h-4 w-4 bk-accent-text" />
                  Switch Country ({browseCountry.code})
                </button>
                {supportEnabled && (
                  <button
                    type="button"
                    onClick={() => openSupportCenter({ initialTab: 'contact', pageContext: 'offline' })}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[44px]"
                  >
                    <LifeBuoy className="h-4 w-4 bk-primary-text" />
                    Help Center
                  </button>
                )}
                {!user && (
                  <button
                    type="button"
                    onClick={() => openAuthModal('login')}
                    className="inline-flex items-center gap-1.5 rounded-xl bk-btn-primary px-4 py-2.5 text-xs sm:text-sm font-semibold cursor-pointer min-h-[44px]"
                  >
                    <LogIn className="h-4 w-4" />
                    Admin / Team Sign In
                  </button>
                )}
              </div>
            </div>
          </section>
        ) : viewedProfileTarget ? (
          <Suspense fallback={<ViewSkeletonFallback />}>
            <PublicUserProfileModal
              userId={viewedProfileTarget.userId}
              fallback={viewedProfileTarget}
              onClose={closePublicProfile}
              onSelectListing={(item) => {
                closePublicProfile();
                openListingDetail(item);
              }}
              onViewProfile={openPublicProfile}
              onEditOwnProfile={() => {
                closePublicProfile();
                navigateTo('profile');
              }}
              onOpenShop={handleOpenShop}
              onOpenChat={handleOpenChatFromAnywhere}
            />
          </Suspense>
        ) : selectedListing ? (
          <Suspense fallback={<ViewSkeletonFallback />}>
            <ListingDetailPage
              listing={selectedListing}
              onClose={closeListingDetail}
              onOpenChat={handleOpenChatFromAnywhere}
              onOrderCreated={() => navigateTo('activity')}
              onSwitchListing={openListingDetail}
              onViewProfile={openPublicProfile}
              onPromoteListing={(item) => openCreateAdModal(item)}
              onOpenShop={handleOpenShop}
            />
          </Suspense>
        ) : (
          <>
            {activeView === 'explore' &&
              (!isAdmin && !pageExploreEnabled ? (
                <section className="bk-container px-4 py-12">
                  <div className="mx-auto max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-6 text-center space-y-4">
                    <Power className="mx-auto h-8 w-8 text-amber-500" />
                    <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                      Explore Feed is Offline
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                      This page is currently turned off by Admin for {browseCountry.name}.
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      {pageShopsEnabled && (
                        <button
                          type="button"
                          onClick={() => navigateTo('shops')}
                          className="rounded-xl bk-btn-primary px-4 py-2.5 text-xs font-semibold cursor-pointer min-h-[44px]"
                        >
                          Open Shops
                        </button>
                      )}
                      {supportEnabled && (
                        <button
                          type="button"
                          onClick={() => openSupportCenter({ initialTab: 'solutions', pageContext: 'explore_offline' })}
                          className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold cursor-pointer min-h-[44px]"
                        >
                          Help Center
                        </button>
                      )}
                    </div>
                  </div>
                </section>
              ) : (
                <MarketplaceExplore
                  activeVertical={activeVertical}
                  onChangeVertical={setActiveVertical}
                  verifiedOnly={verifiedOnly}
                  onToggleVerifiedOnly={() => setVerifiedOnly((v) => !v)}
                  compactMode={compactMode}
                  onToggleCompactMode={() => setCompactMode((v) => !v)}
                  appliedSearchPreset={appliedSearchPreset}
                  onClearAppliedSearch={() => setAppliedSearchPreset(null)}
                  onOpenSlideMenu={openSlideMenu}
                  onSelectListing={openListingDetail}
                  onOpenSell={(mode, vert) => openSellModal(mode, vert ?? activeVertical)}
                  onOpenShops={() => {
                    handleSelectShopTarget(null);
                    navigateTo('shops');
                  }}
                  onOpenShop={handleOpenShop}
                  onViewProfile={openPublicProfile}
                  onOpenCreateAd={(listing) => openCreateAdModal(listing)}
                />
              ))}

            {activeView === 'shops' &&
              (!isAdmin && !pageShopsEnabled ? (
                <section className="bk-container px-4 py-12">
                  <div className="mx-auto max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-6 text-center space-y-4">
                    <Power className="mx-auto h-8 w-8 text-amber-500" />
                    <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                      Shops Directory is Offline
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                      Storefronts and Shops Directory are currently turned off in {browseCountry.name}.
                    </p>
                    {pageExploreEnabled && (
                      <button
                        type="button"
                        onClick={() => navigateTo('explore')}
                        className="rounded-xl bk-btn-primary px-4 py-2.5 text-xs font-semibold cursor-pointer min-h-[44px]"
                      >
                        Back to Marketplace
                      </button>
                    )}
                  </div>
                </section>
              ) : (
                <Suspense fallback={<ViewSkeletonFallback />}>
                  <ShopsDirectoryView
                    onSelectListing={openListingDetail}
                    onViewProfile={openPublicProfile}
                    onOpenSellStoreProduct={(shopId) =>
                      openSellModal('store_product', 'products', shopId)
                    }
                    onNavigateExplore={() => navigateTo('explore')}
                    selectedShopTarget={activeShopTarget}
                    onSelectShopTarget={handleSelectShopTarget}
                    onOpenChat={handleOpenChatFromAnywhere}
                    onSponsorShop={(shop) =>
                      openCreateAdModal(undefined, undefined, undefined, { prefillShop: shop })
                    }
                    onPromoteProduct={(item) =>
                      openCreateAdModal(item, undefined, undefined, { initialGoal: 'boost' })
                    }
                  />
                </Suspense>
              ))}

            {activeView === 'messages' &&
              (!isAdmin && !pageMessagesEnabled ? (
                <section className="bk-container px-4 py-12">
                  <div className="mx-auto max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-6 text-center space-y-4">
                    <Power className="mx-auto h-8 w-8 text-amber-500" />
                    <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                      Messages Inbox is Offline
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                      Buyer &amp; seller messaging is currently disabled by Admin for {browseCountry.name}.
                    </p>
                    {pageExploreEnabled && (
                      <button
                        type="button"
                        onClick={() => navigateTo('explore')}
                        className="rounded-xl bk-btn-primary px-4 py-2.5 text-xs font-semibold cursor-pointer min-h-[44px]"
                      >
                        Back to Marketplace
                      </button>
                    )}
                  </div>
                </section>
              ) : (
                <Suspense fallback={<ViewSkeletonFallback />}>
                  <div className="bk-container px-4 pt-4 sm:px-6 lg:px-8">
                    <DynamicAdZone
                      pageLocation="messages_top"
                      activeVertical={activeVertical}
                      onSelectListing={openListingDetail}
                      onOpenShop={handleOpenShop}
                      onOpenCreateAd={() => openCreateAdModal()}
                    />
                  </div>
                  <ChatWorkspace
                    initialConversationId={activeConversationId}
                    onOpenListing={openListingDetail}
                    onViewProfile={openPublicProfile}
                  />
                </Suspense>
              ))}

            {activeView === 'activity' &&
              (!isAdmin && !pageActivityEnabled ? (
                <section className="bk-container px-4 py-12">
                  <div className="mx-auto max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-6 text-center space-y-4">
                    <Power className="mx-auto h-8 w-8 text-amber-500" />
                    <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                      Activity &amp; Orders Hub is Offline
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                      This page is currently turned off by Admin for {browseCountry.name}.
                    </p>
                    {pageExploreEnabled && (
                      <button
                        type="button"
                        onClick={() => navigateTo('explore')}
                        className="rounded-xl bk-btn-primary px-4 py-2.5 text-xs font-semibold cursor-pointer min-h-[44px]"
                      >
                        Back to Marketplace
                      </button>
                    )}
                  </div>
                </section>
              ) : (
                <Suspense fallback={<ViewSkeletonFallback />}>
                  <div className="bk-container px-4 pt-4 sm:px-6 lg:px-8">
                    <DynamicAdZone
                      pageLocation="activity_top"
                      activeVertical={activeVertical}
                      onSelectListing={openListingDetail}
                      onOpenShop={handleOpenShop}
                      onOpenCreateAd={() => openCreateAdModal()}
                    />
                  </div>
                  <ActivityDashboard
                    activityIntent={activityIntent}
                    onSelectListing={openListingDetail}
                    onOpenSell={(mode) => openSellModal(mode)}
                    onNavigateExplore={() => navigateTo('explore')}
                    onApplySavedSearch={(preset) => {
                      setAppliedSearchPreset(preset);
                      navigateTo('explore');
                    }}
                    onViewProfile={openPublicProfile}
                    onOpenCreateAd={openCreateAdModal}
                    onPreviewAd={(ad) => setPreviewInterstitialAd(ad)}
                  />
                </Suspense>
              ))}

            {activeView === 'profile' &&
              (!isAdmin && !pageProfileEnabled ? (
                <section className="bk-container px-4 py-12">
                  <div className="mx-auto max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-6 text-center space-y-4">
                    <Power className="mx-auto h-8 w-8 text-amber-500" />
                    <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                      Profile &amp; Settings Page is Offline
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                      Account Settings are temporarily turned off by Admin for {browseCountry.name}.
                    </p>
                    {pageExploreEnabled && (
                      <button
                        type="button"
                        onClick={() => navigateTo('explore')}
                        className="rounded-xl bk-btn-primary px-4 py-2.5 text-xs font-semibold cursor-pointer min-h-[44px]"
                      >
                        Back to Marketplace
                      </button>
                    )}
                  </div>
                </section>
              ) : (
                <Suspense fallback={<ViewSkeletonFallback />}>
                  <div className="bk-container px-4 pt-4 sm:px-6 lg:px-8">
                    <DynamicAdZone
                      pageLocation="profile_top"
                      activeVertical={activeVertical}
                      onSelectListing={openListingDetail}
                      onOpenShop={handleOpenShop}
                      onOpenCreateAd={() => openCreateAdModal()}
                    />
                  </div>
                  <ProfileSettingsView
                    onSelectListing={openListingDetail}
                    onOpenSell={(mode) => openSellModal(mode)}
                    onApplyPinnedFilter={handleApplyPinnedFilter}
                    onViewProfile={openPublicProfile}
                    onOpenCreateAd={openCreateAdModal}
                    onPreviewAd={(ad) => setPreviewInterstitialAd(ad)}
                    onOpenActivity={openActivityAt}
                    onNavigateExplore={() => navigateTo('explore')}
                    onOpenShop={handleOpenShop}
                    onNavigateShops={() => {
                      handleSelectShopTarget(null);
                      navigateTo('shops');
                    }}
                    onNavigateAdmin={
                      isSuperAdmin || isTeamMember
                        ? () => navigateTo(isSuperAdmin ? 'admin' : 'team')
                        : undefined
                    }
                  />
                </Suspense>
              ))}

            {activeView === 'admin' && (
              <Suspense fallback={<ViewSkeletonFallback />}>
                <AdminDashboard
                  onSwitchToTeamDashboard={() => navigateTo('team')}
                  onViewProfile={openPublicProfile}
                  onOpenCreateAd={openCreateAdModal}
                  onSelectListing={openListingDetail}
                  onPreviewInterstitialAd={(ad) => setPreviewInterstitialAd(ad)}
                />
              </Suspense>
            )}

            {activeView === 'team' && (
              <Suspense fallback={<ViewSkeletonFallback />}>
                <AdminTeamDashboard
                  onSwitchToSuperAdmin={() => navigateTo('admin')}
                  onViewProfile={openPublicProfile}
                  onSelectListing={openListingDetail}
                  onOpenCreateAd={openCreateAdModal}
                  onPreviewInterstitialAd={(ad) => setPreviewInterstitialAd(ad)}
                />
              </Suspense>
            )}
          </>
        )}
      </main>

      <footer className="hidden lg:block border-t border-slate-200 dark:border-slate-800 bk-bar-surface">
        <div className="bk-container flex flex-wrap items-center justify-between gap-4 px-8 py-6 text-xs text-slate-500 dark:text-slate-400">
          <p>
            © {new Date().getFullYear()} {siteTheme.brandName || 'Bikay'} · Verified Local Classifieds Marketplace
          </p>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => navigateTo('explore')}
              className="hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
            >
              Browse Marketplace
            </button>
            <button
              type="button"
              onClick={() => navigateTo('profile')}
              className="hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
            >
              Seller Verification
            </button>
            {(selfServeAdsEnabled || isAdmin) && (
              <button
                type="button"
                onClick={() => openCreateAdModal()}
                className="hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
              >
                Advertise on {siteTheme.brandName || 'Bikay'}
              </button>
            )}
            {supportEnabled && (
              <>
                <button
                  type="button"
                  onClick={() => openSupportCenter({ initialTab: 'solutions', pageContext: activeView })}
                  className="hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                >
                  Help &amp; Support
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openSupportCenter({
                      initialTab: 'contact',
                      initialCategory: 'bug_glitch',
                      pageContext: activeView,
                    })
                  }
                  className="hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                >
                  Report a Bug
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => void setLanguage('en')}
              className="hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
            >
              English
            </button>
            <PWAInstallButton compact />
          </div>
        </div>
      </footer>

      {showSlideMenu && (
        <Suspense fallback={null}>
          <SlideMenuDrawer
            open={showSlideMenu}
            onClose={() => setShowSlideMenu(false)}
            activeView={activeView}
            activeVertical={activeVertical}
            verifiedOnly={verifiedOnly}
            compactMode={compactMode}
            onToggleVerifiedOnly={() => setVerifiedOnly((v) => !v)}
            onToggleCompactMode={() => setCompactMode((v) => !v)}
            onNavigate={navigateTo}
            onSelectVertical={setActiveVertical}
            onApplyPinnedFilter={handleApplyPinnedFilter}
            onSelectListing={openListingDetail}
            onOpenSell={() => openSellModal()}
            onOpenCreateAd={() => openCreateAdModal()}
          />
        </Suspense>
      )}

      {showCartDrawer && (
        <Suspense fallback={null}>
          <CartDrawer
            onOpenShops={() => {
              setShowCartDrawer(false);
              navigateTo('shops');
            }}
            onOpenOrders={() => {
              setShowCartDrawer(false);
              openActivityAt('orders');
            }}
            onViewProfile={(target) => {
              setShowCartDrawer(false);
              openPublicProfile(target);
            }}
          />
        </Suspense>
      )}

      {cartCount > 0 && (
        <button
          type="button"
          onClick={() => setShowCartDrawer(true)}
          aria-label={`Open Store Cart (${cartCount} items)`}
          className="bk-btn-primary fixed bottom-22 left-4 lg:bottom-5 lg:left-5 z-40 inline-flex items-center gap-2 !rounded-full px-4 py-2.5 text-xs font-semibold shadow-lg cursor-pointer min-h-[44px]"
        >
          <ThemeIcon slot="cart" className="h-4 w-4" />
          <span>Store Cart ({cartCount})</span>
        </button>
      )}

      {adModalState.open && (
        <Suspense fallback={null}>
          <CreateAdModal
            onClose={() => setAdModalState({ open: false })}
            prefillListing={adModalState.prefillListing}
            prefillShop={adModalState.prefillShop}
            initialGoal={adModalState.initialGoal}
            editingAd={adModalState.editingAd}
            duplicateFromAd={adModalState.duplicateFromAd}
          />
        </Suspense>
      )}

      {sellModalState.open && (
        <Suspense fallback={null}>
          <SellListingModal
            initialMode={sellModalState.initialMode}
            initialVertical={sellModalState.initialVertical ?? activeVertical}
            initialShopId={sellModalState.initialShopId}
            onClose={() => setSellModalState({ open: false })}
            onSubmitted={() => navigateTo('activity')}
            onSwitchToPromote={() => {
              setSellModalState({ open: false });
              openCreateAdModal(undefined, undefined, undefined, { initialGoal: 'boost' });
            }}
          />
        </Suspense>
      )}

      <Suspense fallback={null}>
        <InterstitialAdOverlay
          activeVertical={activeVertical}
          previewAd={previewInterstitialAd}
          onClosePreview={() => setPreviewInterstitialAd(null)}
          onSelectListing={openListingDetail}
          onOpenShop={handleOpenShop}
          onOpenCreateAd={() => openCreateAdModal()}
        />
      </Suspense>

      {showLocationPicker && (
        <Suspense fallback={null}>
          <LocationExplorerModal
            open={showLocationPicker}
            onClose={() => setShowLocationPicker(false)}
            countryCode={browseCountryCode}
            onChangeCountry={(nextCode) => setBrowseCountryCode(nextCode)}
            stateName={selectedState}
            onChangeState={(nextState) => {
              setSelectedState(nextState);
              setSelectedIsland('ALL');
              const foundState = browseCountry.states.find((s) => s.name === nextState);
              if (foundState?.cities[0]) {
                setUserCoords({
                  lat: foundState.cities[0].lat,
                  lng: foundState.cities[0].lng,
                  label: `${foundState.name}, ${browseCountry.name}`,
                });
              }
            }}
            cityName={selectedCity}
            onChangeCity={(nextCity) => {
              setSelectedCity(nextCity);
              setSelectedIsland('ALL');
              const foundCity = browseCountry.states
                .flatMap((s) => s.cities)
                .find((c) => c.name === nextCity);
              if (foundCity) {
                setUserCoords({
                  lat: foundCity.lat,
                  lng: foundCity.lng,
                  label: `${foundCity.name}, ${browseCountry.name}`,
                });
              }
            }}
            villageName={selectedVillage}
            onChangeVillage={(nextVillage) => {
              setSelectedVillage(nextVillage);
              const matched = globalExtraVillages.find((v) => v.name === nextVillage);
              if (matched) {
                setUserCoords({
                  lat: matched.lat,
                  lng: matched.lng,
                  label: `${matched.name}, ${selectedCity !== 'ALL' ? selectedCity : browseCountry.name}`,
                });
              }
            }}
            islandName={selectedIsland}
            onChangeIsland={(nextIsl) => setSelectedIsland(nextIsl || 'ALL')}
            onPickQuickMatch={(match) => {
              if (match.countryCode !== browseCountryCode) {
                setBrowseCountryCode(match.countryCode);
              }
              setSelectedState(match.stateName);
              setSelectedCity(match.cityName);
              setSelectedVillage(match.villageName);
              setSelectedIsland(match.islandName || 'ALL');
              setUserCoords({
                lat: match.lat,
                lng: match.lng,
                label: match.displayLabel,
              });
              showToast(`Exploring ${match.displayLabel}`);
            }}
            onDetectGps={async () => {
              setLocatingGpsGlobal(true);
              try {
                const detected = await runAutoLocationDetector(true);
                if (detected.countryCode !== browseCountryCode) {
                  setBrowseCountryCode(detected.countryCode);
                }
                setSelectedState(detected.stateName);
                setSelectedCity(detected.cityName);
                setSelectedVillage(detected.villageName);
                setSelectedIsland(detected.islandName || 'ALL');
                showToast(
                  `GPS centered at ${detected.islandName || detected.villageName}, ${detected.cityName} (${detected.countryName})`
                );
              } finally {
                setLocatingGpsGlobal(false);
              }
            }}
            detectingGps={locatingGpsGlobal}
            onReset={() => {
              setSelectedState('ALL');
              setSelectedCity('ALL');
              setSelectedVillage('ALL');
              setSelectedIsland('ALL');
              const c = getWorldCountry(browseCountryCode);
              setUserCoords({ lat: c.lat, lng: c.lng, label: c.name });
            }}
            onSetCoords={setUserCoords}
            extraDynamicCities={globalExtraCities}
            extraDynamicVillages={globalExtraVillages}
          />
        </Suspense>
      )}

      {needsLocationRegistration && (
        <Suspense fallback={null}>
          <RegistrationLocationModal />
        </Suspense>
      )}

      {authModalState.open && (
        <Suspense fallback={null}>
          <AuthModal />
        </Suspense>
      )}
      {showWalletModal && (
        <Suspense fallback={null}>
          <WalletModal />
        </Suspense>
      )}
      {reportModalTarget && (
        <Suspense fallback={null}>
          <ReportTargetModal />
        </Suspense>
      )}
      {supportCenterState.open && (
        <Suspense fallback={null}>
          <SupportCenterModal />
        </Suspense>
      )}

      {supportEnabled && !supportCenterState.open && !reportModalTarget && (
        <button
          type="button"
          onClick={() => openSupportCenter({ initialTab: 'solutions', pageContext: activeView })}
          aria-label="Open Help, Bug Reports & Support Center"
          className="bk-surface bk-primary-text hidden lg:inline-flex fixed bottom-5 right-5 z-40 items-center gap-2 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-xs font-semibold shadow-lg cursor-pointer min-h-[44px]"
        >
          <ThemeIcon slot="support" className="h-4 w-4 bk-accent-text" />
          <span>Help &amp; Support</span>
        </button>
      )}

      {/* Non-intrusive Action Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 right-4 lg:bottom-20 lg:right-5 z-[85] max-w-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-900 dark:bg-white px-4 py-2.5 text-xs font-medium text-white dark:text-slate-900 shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <BikayProvider>
        <BikayShell />
      </BikayProvider>
    </ErrorBoundary>
  );
}
