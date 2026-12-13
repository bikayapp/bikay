import React, { useCallback, useEffect, useRef, useState } from 'react';
import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';
import { AlertTriangle, WifiOff } from 'lucide-react';
import { db } from './lib/firebase';
import { ActivityDashboard } from './components/ActivityDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminTeamDashboard } from './components/AdminTeamDashboard';
import { DynamicAdZone } from './components/AdBannerSlot';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { ChatWorkspace } from './components/ChatWorkspace';
import { CreateAdModal } from './components/CreateAdModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header, type AppView } from './components/Header';
import { InterstitialAdOverlay } from './components/InterstitialAdOverlay';
import { ListingDetailPage } from './components/ListingDetailModal';
import { MarketplaceExplore } from './components/MarketplaceExplore';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import { PublicUserProfileModal } from './components/PublicUserProfileModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RegistrationLocationModal } from './components/RegistrationLocationModal';
import { ReportTargetModal } from './components/ReportTargetModal';
import { SellListingModal } from './components/SellListingModal';
import { SlideMenuDrawer } from './components/SlideMenuDrawer';
import { SupportCenterModal } from './components/SupportCenterModal';
import { ThemeIcon } from './components/ThemeIcon';
import { WalletModal } from './components/WalletModal';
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
    isFeatureEnabled,
  } = useBikay();
  const isOnline = useOnlineStatus();

  const realEstateEnabled = isFeatureEnabled('real_estate_hub');
  const autoEnabled = isFeatureEnabled('auto_vehicles_hub');
  const supportEnabled = isFeatureEnabled('support_help_center');
  const selfServeAdsEnabled = isFeatureEnabled('self_serve_ad_campaigns');

  const [viewHistory, setViewHistory] = useState<AppView[]>(['explore']);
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

  const closeListingDetail = useCallback(() => {
    setSelectedListing(null);
    updateListingQueryParam(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openListingDetail = useCallback((item: Listing) => {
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
    setViewedProfileTarget(target);
    updateProfileQueryParams(target);
    try {
      window.history.pushState({ bikayModal: 'profile', userId: target.userId }, '');
    } catch {
      // ignore
    }
  }, []);

  const closePublicProfile = useCallback(() => {
    setViewedProfileTarget(null);
    updateProfileQueryParams(null);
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

  return (
    <div className="bk-app-canvas flex flex-col text-slate-900 dark:text-slate-100">
      <Header
        activeView={activeView}
        canGoBack={canGoBack}
        onBack={handleBackStep}
        onNavigate={navigateTo}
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

      <main className="flex-1">
        {selectedListing ? (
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
                onViewProfile={openPublicProfile}
                onOpenCreateAd={(listing) => openCreateAdModal(listing)}
              />
            )}

            {activeView === 'messages' && (
              <>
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
              </>
            )}

            {activeView === 'activity' && (
              <>
                <div className="bk-container px-4 pt-4 sm:px-6 lg:px-8">
                  <DynamicAdZone
                    pageLocation="activity_top"
                    activeVertical={activeVertical}
                    onSelectListing={openListingDetail}
                    onOpenCreateAd={() => openCreateAdModal()}
                  />
                </div>
                <ActivityDashboard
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
              </>
            )}

            {activeView === 'profile' && (
              <>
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
                />
              </>
            )}

            {activeView === 'admin' && (
              <AdminDashboard
                onSwitchToTeamDashboard={() => navigateTo('team')}
                onViewProfile={openPublicProfile}
                onOpenCreateAd={openCreateAdModal}
                onSelectListing={openListingDetail}
                onPreviewInterstitialAd={(ad) => setPreviewInterstitialAd(ad)}
              />
            )}

            {activeView === 'team' && (
              <AdminTeamDashboard
                onSwitchToSuperAdmin={() => navigateTo('admin')}
                onViewProfile={openPublicProfile}
                onSelectListing={openListingDetail}
              />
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

      {viewedProfileTarget && (
        <PublicUserProfileModal
          userId={viewedProfileTarget.userId}
          fallback={viewedProfileTarget}
          onClose={closePublicProfile}
          onSelectListing={(item) => {
            closePublicProfile();
            openListingDetail(item);
          }}
        />
      )}

      <CartDrawer />

      {cartCount > 0 && (
        <button
          type="button"
          onClick={() => setShowCartDrawer(true)}
          aria-label={`Open Store Cart (${cartCount} items)`}
          className="bk-btn-primary fixed bottom-20 left-4 lg:bottom-5 lg:left-5 z-40 inline-flex items-center gap-2 !rounded-full px-4 py-2.5 text-xs font-semibold shadow-lg cursor-pointer min-h-[44px]"
        >
          <ThemeIcon slot="cart" className="h-4 w-4" />
          <span>Store Cart ({cartCount})</span>
        </button>
      )}

      {adModalState.open && (
        <CreateAdModal
          onClose={() => setAdModalState({ open: false })}
          prefillListing={adModalState.prefillListing}
          editingAd={adModalState.editingAd}
          duplicateFromAd={adModalState.duplicateFromAd}
        />
      )}

      {sellModalState.open && (
        <SellListingModal
          initialMode={sellModalState.initialMode}
          initialVertical={sellModalState.initialVertical ?? activeVertical}
          onClose={() => setSellModalState({ open: false })}
          onSubmitted={() => navigateTo('activity')}
        />
      )}

      <InterstitialAdOverlay
        activeVertical={activeVertical}
        previewAd={previewInterstitialAd}
        onClosePreview={() => setPreviewInterstitialAd(null)}
        onSelectListing={openListingDetail}
        onOpenCreateAd={() => openCreateAdModal()}
      />

      {needsLocationRegistration && <RegistrationLocationModal />}

      <AuthModal />
      <WalletModal />
      <ReportTargetModal />
      <SupportCenterModal />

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
