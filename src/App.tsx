import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';
import { AlertTriangle, KeyRound, ShieldCheck, Users, WifiOff } from 'lucide-react';
import { db } from './lib/firebase';
import { DynamicAdZone } from './components/AdBannerSlot';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header, type AppView } from './components/Header';
import { MarketplaceExplore } from './components/MarketplaceExplore';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ThemeIcon } from './components/ThemeIcon';
import { useSpatialNavigation } from './hooks/useSpatialNavigation';

const loadActivityDashboard = () =>
  import('./components/ActivityDashboard').then((m) => ({ default: m.ActivityDashboard }));
const loadAdminDashboard = () =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }));
const loadAdminTeamDashboard = () =>
  import('./components/AdminTeamDashboard').then((m) => ({ default: m.AdminTeamDashboard }));
const loadAuthModal = () =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }));
const loadCartDrawer = () =>
  import('./components/CartDrawer').then((m) => ({ default: m.CartDrawer }));
const loadChatWorkspace = () =>
  import('./components/ChatWorkspace').then((m) => ({ default: m.ChatWorkspace }));
const loadCreateAdModal = () =>
  import('./components/CreateAdModal').then((m) => ({ default: m.CreateAdModal }));
const loadInterstitialAdOverlay = () =>
  import('./components/InterstitialAdOverlay').then((m) => ({ default: m.InterstitialAdOverlay }));
const loadListingDetailPage = () =>
  import('./components/ListingDetailModal').then((m) => ({ default: m.ListingDetailPage }));
const loadProfileSettingsView = () =>
  import('./components/ProfileSettingsView').then((m) => ({ default: m.ProfileSettingsView }));
const loadPublicUserProfileModal = () =>
  import('./components/PublicUserProfileModal').then((m) => ({ default: m.PublicUserProfileModal }));
const loadRegistrationLocationModal = () =>
  import('./components/RegistrationLocationModal').then((m) => ({
    default: m.RegistrationLocationModal,
  }));
const loadReportTargetModal = () =>
  import('./components/ReportTargetModal').then((m) => ({ default: m.ReportTargetModal }));
const loadSellListingModal = () =>
  import('./components/SellListingModal').then((m) => ({ default: m.SellListingModal }));
const loadShopsDirectoryView = () =>
  import('./components/ShopsDirectoryView').then((m) => ({ default: m.ShopsDirectoryView }));
const loadSlideMenuDrawer = () =>
  import('./components/SlideMenuDrawer').then((m) => ({ default: m.SlideMenuDrawer }));
const loadSupportCenterModal = () =>
  import('./components/SupportCenterModal').then((m) => ({ default: m.SupportCenterModal }));
const loadWalletModal = () =>
  import('./components/WalletModal').then((m) => ({ default: m.WalletModal }));

const ActivityDashboard = lazy(loadActivityDashboard);
const AdminDashboard = lazy(loadAdminDashboard);
const AdminTeamDashboard = lazy(loadAdminTeamDashboard);
const AuthModal = lazy(loadAuthModal);
const CartDrawer = lazy(loadCartDrawer);
const ChatWorkspace = lazy(loadChatWorkspace);
const CreateAdModal = lazy(loadCreateAdModal);
const InterstitialAdOverlay = lazy(loadInterstitialAdOverlay);
const ListingDetailPage = lazy(loadListingDetailPage);
const ProfileSettingsView = lazy(loadProfileSettingsView);
const PublicUserProfileModal = lazy(loadPublicUserProfileModal);
const RegistrationLocationModal = lazy(loadRegistrationLocationModal);
const ReportTargetModal = lazy(loadReportTargetModal);
const SellListingModal = lazy(loadSellListingModal);
const ShopsDirectoryView = lazy(loadShopsDirectoryView);
const SlideMenuDrawer = lazy(loadSlideMenuDrawer);
const SupportCenterModal = lazy(loadSupportCenterModal);
const WalletModal = lazy(loadWalletModal);

const ViewSkeletonFallback: React.FC = () => (
  <div className="bk-container px-4 py-6 sm:px-6 lg:px-8 space-y-5 animate-pulse" aria-busy="true">
    <div className="h-8 w-56 rounded-xl bg-slate-200 dark:bg-slate-800" />
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div className="h-44 rounded-2xl bg-slate-200/80 dark:bg-slate-800/70" />
      <div className="h-44 rounded-2xl bg-slate-200/80 dark:bg-slate-800/70" />
      <div className="hidden lg:block h-44 rounded-2xl bg-slate-200/80 dark:bg-slate-800/70" />
    </div>
    <div className="h-64 rounded-2xl bg-slate-200/60 dark:bg-slate-800/50" />
  </div>
);
import {
  BikayProvider,
  useBikay,
  type PinnedLocationFilter,
  type SavedSearchPreset,
} from './context/BikayContext';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { PENDING_CRASH_REPORT_KEY, type PendingCrashReport } from './lib/supportDiagnostics';
import type { Advertisement, Listing, ListingMode, MarketplaceVertical } from './types/marketplace';

interface ProfileTargetState {
  userId: string;
  displayName?: string;
  verified?: boolean;
  countryCode?: string;
  username?: string;
}

function updateListingQueryParam(listingId: string | null) {
  try {
    const url = new URL(window.location.href);
    if (listingId) {
      url.searchParams.set('listing', listingId);
    } else {
      url.searchParams.delete('listing');
    }
    window.history.replaceState(window.history.state, '', url.toString());
  } catch {
    // ignore restricted history errors
  }
}

function updateProfileQueryParams(target: ProfileTargetState | null) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('store');
    url.searchParams.delete('seller');
    if (target) {
      if (target.username) {
        url.searchParams.set('store', target.username);
      } else {
        url.searchParams.set('seller', target.userId);
      }
    }
    window.history.replaceState(window.history.state, '', url.toString());
  } catch {
    // ignore restricted history errors
  }
}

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
    setSelectedState,
    setSelectedCity,
    setSelectedVillage,
    needsLocationRegistration,
    cancelLocationRegistration,
    reportModalTarget,
    closeReportModal,
    supportCenterState,
    openSupportCenter,
    closeSupportCenter,
    authModalState,
    closeAuthModal,
    siteTheme,
    isAdmin,
    isSuperAdmin,
    isTeamMember,
    isImpersonating,
    user,
    userPublic,
    exitImpersonation,
    isFeatureEnabled,
  } = useBikay();
  const isOnline = useOnlineStatus();

  const realEstateEnabled = isFeatureEnabled('real_estate_hub');
  const autoEnabled = isFeatureEnabled('auto_vehicles_hub');
  const supportEnabled = isFeatureEnabled('support_help_center');
  const selfServeAdsEnabled = isFeatureEnabled('self_serve_ad_campaigns');

  const [viewHistory, setViewHistory] = useState<AppView[]>(() => {
    try {
      const viewParam = new URLSearchParams(window.location.search).get('view');
      if (viewParam === 'shops') return ['explore', 'shops'];
    } catch {
      // ignore
    }
    return ['explore'];
  });
  const activeView = viewHistory[viewHistory.length - 1];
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
  }>({
    open: false,
  });
  const [viewedProfileTarget, setViewedProfileTarget] = useState<ProfileTargetState | null>(null);
  const [adModalState, setAdModalState] = useState<{
    open: boolean;
    prefillListing?: Listing | null;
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
    (initialMode?: ListingMode, initialVertical?: MarketplaceVertical) => {
      setSellModalState({ open: true, initialMode, initialVertical });
      try {
        window.history.pushState({ bikayModal: 'sell' }, '');
      } catch {
        // ignore
      }
    },
    []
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
    (prefillListing?: Listing, editingAd?: Advertisement, duplicateFromAd?: Advertisement) => {
      setAdModalState({
        open: true,
        prefillListing: prefillListing || null,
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

      <main className="flex-1">
        {viewedProfileTarget ? (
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
            />
          </Suspense>
        ) : selectedListing ? (
          <Suspense fallback={<ViewSkeletonFallback />}>
            <ListingDetailPage
              listing={selectedListing}
              onClose={closeListingDetail}
              onOpenChat={(convId) => {
                setActiveConversationId(convId);
                navigateTo('messages');
              }}
              onOrderCreated={() => navigateTo('activity')}
              onSwitchListing={openListingDetail}
              onViewProfile={openPublicProfile}
              onPromoteListing={(item) => openCreateAdModal(item)}
            />
          </Suspense>
        ) : (
          <>
            {activeView === 'explore' && (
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
                onOpenShops={() => navigateTo('shops')}
                onViewProfile={openPublicProfile}
                onOpenCreateAd={(listing) => openCreateAdModal(listing)}
              />
            )}

            {activeView === 'shops' && (
              <Suspense fallback={<ViewSkeletonFallback />}>
                <ShopsDirectoryView
                  onSelectListing={openListingDetail}
                  onViewProfile={openPublicProfile}
                  onOpenSellStoreProduct={() => openSellModal('store_product', 'products')}
                  onNavigateExplore={() => navigateTo('explore')}
                />
              </Suspense>
            )}

            {activeView === 'messages' && (
              <Suspense fallback={<ViewSkeletonFallback />}>
                <div className="bk-container px-4 pt-4 sm:px-6 lg:px-8">
                  <DynamicAdZone
                    pageLocation="messages_top"
                    activeVertical={activeVertical}
                    onSelectListing={openListingDetail}
                    onOpenCreateAd={() => openCreateAdModal()}
                  />
                </div>
                <ChatWorkspace
                  initialConversationId={activeConversationId}
                  onOpenListing={openListingDetail}
                  onViewProfile={openPublicProfile}
                />
              </Suspense>
            )}

            {activeView === 'activity' && (
              <Suspense fallback={<ViewSkeletonFallback />}>
                <div className="bk-container px-4 pt-4 sm:px-6 lg:px-8">
                  <DynamicAdZone
                    pageLocation="activity_top"
                    activeVertical={activeVertical}
                    onSelectListing={openListingDetail}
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
            )}

            {activeView === 'profile' && (
              <Suspense fallback={<ViewSkeletonFallback />}>
                <div className="bk-container px-4 pt-4 sm:px-6 lg:px-8">
                  <DynamicAdZone
                    pageLocation="profile_top"
                    activeVertical={activeVertical}
                    onSelectListing={openListingDetail}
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
                  onNavigateAdmin={
                    isSuperAdmin || isTeamMember
                      ? () => navigateTo(isSuperAdmin ? 'admin' : 'team')
                      : undefined
                  }
                />
              </Suspense>
            )}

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
            onClose={() => setSellModalState({ open: false })}
            onSubmitted={() => navigateTo('activity')}
          />
        </Suspense>
      )}

      <Suspense fallback={null}>
        <InterstitialAdOverlay
          activeVertical={activeVertical}
          previewAd={previewInterstitialAd}
          onClosePreview={() => setPreviewInterstitialAd(null)}
          onSelectListing={openListingDetail}
          onOpenCreateAd={() => openCreateAdModal()}
        />
      </Suspense>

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
