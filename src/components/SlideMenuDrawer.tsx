import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Compass,
  Globe,
  LifeBuoy,
  LogIn,
  LogOut,
  Megaphone,
  Moon,
  Pin,
  PinOff,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Store,
  Sun,
  UserPlus,
  Users,
  Wallet,
  Wifi,
  X,
} from 'lucide-react';
import { BIKAY_MARK_PATH } from '../data/catalogSeed';
import { getCountryMarketToolkit } from '../data/countryMarketPresets';
import { CURRENCIES, formatCurrency, formatCurrencyOptionLabel, LANGUAGES } from '../data/localization';
import { useBikay, type PinnedLocationFilter } from '../context/BikayContext';
import type {
  CurrencyCode,
  LanguageCode,
  Listing,
  MarketplaceVertical,
  ThemeIconSlot,
} from '../types/marketplace';
import type { AppView } from './Header';
import { ProfileAvatar } from './ProfileMediaVisuals';
import { PWAInstallButton } from './PWAInstallButton';
import { RoleSwitcher } from './RoleSwitcher';
import { ThemeIcon } from './ThemeIcon';
import { ToggleSwitch } from './ToggleSwitch';

interface SlideMenuDrawerProps {
  open: boolean;
  onClose: () => void;
  activeView: AppView;
  activeVertical: MarketplaceVertical;
  verifiedOnly: boolean;
  compactMode: boolean;
  onToggleVerifiedOnly: () => void;
  onToggleCompactMode: () => void;
  onNavigate: (view: AppView) => void;
  onSelectVertical: (vertical: MarketplaceVertical) => void;
  onApplyPinnedFilter: (preset: PinnedLocationFilter) => void;
  onSelectListing: (listing: Listing) => void;
  onOpenSell: () => void;
  onOpenCreateAd?: () => void;
}

/**
 * Streamlined 1-Tap Slidebar Drawer:
 * Clean account strip, instant menu search, 4 non-duplicated quick tiles (Sell, Wallet, Cart, Help),
 * single-tap page navigation, category switcher, and collapsible Pins & Settings sections.
 */
export const SlideMenuDrawer: React.FC<SlideMenuDrawerProps> = ({
  open,
  onClose,
  activeView,
  activeVertical,
  verifiedOnly,
  compactMode,
  onToggleVerifiedOnly,
  onToggleCompactMode,
  onNavigate,
  onSelectVertical,
  onApplyPinnedFilter,
  onSelectListing,
  onOpenSell,
  onOpenCreateAd,
}) => {
  const {
    user,
    userPublic,
    isAdmin,
    isSuperAdmin,
    isTeamMember,
    isFeatureEnabled,
    homeCountry,
    browseCountry,
    setShowLocationPicker,
    darkMode,
    toggleDarkMode,
    language,
    setLanguage,
    currency,
    setCurrency,
    listings,
    pinnedListingIds,
    togglePinListing,
    pinnedFilters,
    togglePinFilter,
    unreadNotificationCount,
    pendingModerationListings,
    showAds,
    toggleShowAds,
    dataSaverMode,
    toggleDataSaverMode,
    cartCount,
    setShowCartDrawer,
    openAuthModal,
    signOutUser,
    mySupportTickets,
    openSupportCenter,
    siteTheme,
    wallet,
    isWalletEnabled,
    setShowWalletModal,
    showToast,
    t,
  } = useBikay();

  const [menuQuery, setMenuQuery] = useState('');
  const [pinsExpanded, setPinsExpanded] = useState(false);
  const [controlsExpanded, setControlsExpanded] = useState(false);

  const platformOnline = isFeatureEnabled('platform_online_status');
  const pageExploreEnabled = isFeatureEnabled('page_explore');
  const pageShopsEnabled = isFeatureEnabled('page_shops_directory');
  const pageSellEnabled = isFeatureEnabled('page_sell_post');
  const pageMessagesEnabled = isFeatureEnabled('page_messages');
  const pageActivityEnabled = isFeatureEnabled('page_activity_hub');
  const pageProfileEnabled = isFeatureEnabled('page_profile_settings');

  const pageEnabledMap: Record<AppView, boolean> = {
    explore: pageExploreEnabled,
    shops: pageShopsEnabled,
    messages: pageMessagesEnabled,
    activity: pageActivityEnabled,
    profile: pageProfileEnabled,
    admin: isSuperAdmin,
    team: isTeamMember,
  };

  const realEstateEnabled = isFeatureEnabled('real_estate_hub');
  const autoEnabled = isFeatureEnabled('auto_vehicles_hub');
  const darkModeEnabled = isFeatureEnabled('dark_mode_switching');
  const currencyEnabled = isFeatureEnabled('currency_selector');
  const supportEnabled = isFeatureEnabled('support_help_center');
  const adsDisplayEnabled = isFeatureEnabled('sponsored_ads');
  const selfServeAdsEnabled = isFeatureEnabled('self_serve_ad_campaigns');
  const pinsEnabled = isFeatureEnabled('saved_alerts_pins');

  useEffect(() => {
    if (!open) {
      setMenuQuery('');
      setPinsExpanded(false);
      setControlsExpanded(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const normalizedMenuQ = menuQuery.trim().toLowerCase();
  const matchesMenu = (...texts: string[]) =>
    !normalizedMenuQ || texts.some((txt) => txt.toLowerCase().includes(normalizedMenuQ));

  const pinnedListings = pinnedListingIds
    .map((id) => listings.find((l) => l.id === id))
    .filter((item): item is Listing => Boolean(item));

  const totalPins = pinnedFilters.length + pinnedListings.length;

  const activeSupportCount = mySupportTickets.filter(
    (tk) => tk.status === 'open' || tk.status === 'in_progress' || tk.status === 'waiting_on_user'
  ).length;

  const allNavItems: {
    id: AppView;
    label: string;
    keywords: string;
    slot?: ThemeIconSlot;
    badge?: number;
  }[] = [
    {
      id: 'explore',
      label: t.navExplore,
      keywords: 'home browse listings search',
      slot: 'explore',
    },
    {
      id: 'shops',
      label: 'Shops · Open / Browse',
      keywords: 'shops open create storefront store cod retail buy bag delivery',
    },
    {
      id: 'messages',
      label: t.navMessages,
      keywords: 'chat inbox offers buyer seller safe',
      slot: 'messages',
    },
    {
      id: 'activity',
      label: t.navActivity,
      keywords: 'orders my ads escrow alerts tracking manage',
      slot: 'activity',
      badge: unreadNotificationCount,
    },
    {
      id: 'profile',
      label: user ? t.navProfile : 'Account & Privacy',
      keywords: 'account settings address store verification ticks privacy security safety shield data export blocked',
      slot: 'profile',
    },
  ];

  const navItems = allNavItems.filter(
    (item) => isAdmin || (platformOnline && pageEnabledMap[item.id])
  );

  if (isSuperAdmin) {
    navItems.push({
      id: 'admin',
      label: 'Super Admin Panel',
      keywords: 'admin moderation users theme switches cloud',
      badge: pendingModerationListings.length,
    });
  }

  if (isTeamMember) {
    navItems.push({
      id: 'team',
      label: 'Team Operations',
      keywords: 'team moderation tickets queue',
      badge: pendingModerationListings.length,
    });
  }

  const verticalLinks: {
    id: MarketplaceVertical;
    label: string;
    slot: ThemeIconSlot;
  }[] = [{ id: 'products', label: t.tabProducts, slot: 'products' }];

  if (realEstateEnabled) {
    verticalLinks.push({ id: 'real_estate', label: t.tabRealEstate, slot: 'real_estate' });
  }
  if (autoEnabled) {
    verticalLinks.push({ id: 'auto', label: t.tabAuto, slot: 'auto' });
  }

  const showPinsBody = pinsExpanded || Boolean(normalizedMenuQ);
  const showControlsBody = controlsExpanded || Boolean(normalizedMenuQ);

  const walletSubtitle = !user
    ? 'Sign in'
    : isWalletEnabled
    ? wallet?.hideBalanceInHeader
      ? `•••• ${wallet?.currency || homeCountry.currency}`
      : formatCurrency(wallet?.balance ?? 0, wallet?.currency || homeCountry.currency, currency)
    : 'Off';

  return (
    <div
      className="fixed inset-0 z-50 flex bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Quick navigation drawer"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="bk-surface flex h-[100dvh] w-[88vw] max-w-sm flex-col rounded-none border-e border-slate-200 dark:border-slate-800 shadow-2xl"
      >
        {/* Clean Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4 py-3.5 pt-safe">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={BIKAY_MARK_PATH}
              alt={`${siteTheme.brandName || 'Bikay'} logo`}
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-xl bg-white p-0.5 object-contain border border-slate-200 dark:border-slate-700 shrink-0"
            />
            <div className="min-w-0">
              <p className="font-display text-base font-bold bk-primary-text truncate">
                {siteTheme.brandName || 'Bikay'}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setShowLocationPicker(true);
                }}
                title="Switch country or city"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:underline truncate cursor-pointer"
              >
                <Globe className="h-3 w-3 bk-accent-text shrink-0" />
                <span>
                  {browseCountry.name} ({browseCountry.code})
                  {user && homeCountry.code !== browseCountry.code
                    ? ` · Home: ${homeCountry.code}`
                    : ''}
                </span>
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close slidebar"
            className="bk-control inline-flex h-11 w-11 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {/* Compact Account Row */}
          <div className="bk-inset border border-slate-200 dark:border-slate-800 p-3">
            {user ? (
              <div className="flex items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('profile');
                    onClose();
                  }}
                  className="flex items-center gap-2.5 min-w-0 text-start cursor-pointer"
                >
                  <ProfileAvatar
                    src={userPublic?.avatarUrl || user.photoURL || undefined}
                    name={userPublic?.displayName || user.displayName || 'B'}
                    styleMode={userPublic?.avatarStyle || 'static'}
                    fitMode={userPublic?.avatarFit || 'cover'}
                    sizeClass="h-9 w-9"
                    roundedClass="rounded-xl"
                    showPresenceDot={userPublic?.privacySettings?.showOnlineStatus !== false}
                    presenceTier={userPublic?.privacySettings?.showOnlineStatus !== false ? 'online' : 'offline'}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {userPublic?.displayName || user.displayName || 'Member'}
                    </p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {userPublic?.city
                        ? `${userPublic.city}, ${userPublic.state}`
                        : user.email}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void signOutUser();
                    onClose();
                  }}
                  aria-label="Sign out"
                  title="Sign out"
                  className="bk-control bk-surface inline-flex h-10 w-10 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openAuthModal('login');
                  }}
                  className="bk-btn-primary inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer min-h-[44px]"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openAuthModal('register');
                  }}
                  className="bk-btn-accent inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer min-h-[44px]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Register Free
                </button>
              </div>
            )}
          </div>

          {/* Instant Filter Search */}
          <div className="bk-control bk-inset bk-focus-primary flex items-center gap-2 border border-slate-200 dark:border-slate-700 px-3 min-h-[44px]">
            <Search className="h-4 w-4 text-slate-400 shrink-0" />
            <input
              type="search"
              value={menuQuery}
              onChange={(e) => setMenuQuery(e.target.value)}
              placeholder="Find anything in menu..."
              aria-label="Find anything in slidebar menu"
              className="w-full bg-transparent text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
            {menuQuery && (
              <button
                type="button"
                onClick={() => setMenuQuery('')}
                aria-label="Clear filter"
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* 4 Big 1-Tap Action Tiles (No Duplicates Elsewhere) */}
          {matchesMenu('sell post ad wallet money cart bag help safety support') && (
            <div className="grid grid-cols-2 gap-2">
              {(isAdmin || (platformOnline && pageSellEnabled)) && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSell();
                  }}
                  className="bk-btn-accent flex items-center gap-2.5 px-3 py-3 text-start cursor-pointer min-h-[56px] shadow-sm"
                >
                  <ThemeIcon slot="sell" className="h-5 w-5 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{t.sellItem}</p>
                    <p className="text-[10px] opacity-90 truncate">
                      {pageSellEnabled ? '15s quick post' : 'Page OFF (Admin)'}
                    </p>
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  setShowWalletModal(true);
                }}
                className={`bk-control flex items-center gap-2.5 border px-3 py-3 text-start cursor-pointer min-h-[56px] ${
                  isWalletEnabled
                    ? 'bk-inset bk-hover-primary border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white'
                    : 'border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                }`}
              >
                <Wallet className="h-5 w-5 bk-primary-text shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">Wallet</p>
                  <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {walletSubtitle}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  setShowCartDrawer(true);
                }}
                className="bk-control bk-inset bk-hover-primary flex items-center gap-2.5 border border-slate-200 dark:border-slate-800 px-3 py-3 text-start text-slate-900 dark:text-white cursor-pointer min-h-[56px]"
              >
                <ShoppingBag className="h-5 w-5 bk-accent-text shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">Cart</p>
                  <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {cartCount} {cartCount === 1 ? 'item' : 'items'}
                  </p>
                </div>
              </button>

              {supportEnabled ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openSupportCenter({ initialTab: 'solutions', pageContext: activeView });
                  }}
                  className="bk-control bk-inset bk-hover-primary flex items-center gap-2.5 border border-slate-200 dark:border-slate-800 px-3 py-3 text-start text-slate-900 dark:text-white cursor-pointer min-h-[56px]"
                >
                  <LifeBuoy className="h-5 w-5 bk-primary-text shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">Help &amp; Safety</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {activeSupportCount > 0 ? `${activeSupportCount} open` : 'FAQ & tickets'}
                    </p>
                  </div>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('activity');
                    onClose();
                  }}
                  className="bk-control bk-inset bk-hover-primary flex items-center gap-2.5 border border-slate-200 dark:border-slate-800 px-3 py-3 text-start text-slate-900 dark:text-white cursor-pointer min-h-[56px]"
                >
                  <ThemeIcon slot="activity" className="h-5 w-5 bk-primary-text shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">Orders</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      Track &amp; manage
                    </p>
                  </div>
                </button>
              )}
            </div>
          )}

          {/* Buyer / Seller Mode Switch */}
          {matchesMenu('role buyer seller mode switch') && (
            <RoleSwitcher compact fullWidth />
          )}

          {/* Clean 1-Line Page Navigation */}
          <nav aria-label="Menu pages" className="space-y-1">
            {navItems
              .filter((item) => matchesMenu(item.label, item.keywords, item.id))
              .map((item) => {
                const active = activeView === item.id;
                const isPageOff =
                  isAdmin &&
                  item.id !== 'admin' &&
                  item.id !== 'team' &&
                  (!platformOnline || !pageEnabledMap[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onNavigate(item.id);
                      onClose();
                    }}
                    className={`bk-control flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-start transition-colors cursor-pointer min-h-[46px] ${
                      active
                        ? 'bk-btn-primary'
                        : isPageOff
                        ? 'text-slate-400 dark:text-slate-500 hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
                        : 'text-slate-800 dark:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      {item.slot ? (
                        <ThemeIcon slot={item.slot} filled={active} className="h-4 w-4 shrink-0" />
                      ) : item.id === 'shops' ? (
                        <Store className="h-4 w-4 shrink-0" fill={active ? 'currentColor' : 'none'} fillOpacity={active ? 0.16 : undefined} />
                      ) : item.id === 'team' ? (
                        <Users className="h-4 w-4 shrink-0" fill={active ? 'currentColor' : 'none'} fillOpacity={active ? 0.16 : undefined} />
                      ) : (
                        <ShieldCheck className="h-4 w-4 shrink-0" fill={active ? 'currentColor' : 'none'} fillOpacity={active ? 0.16 : undefined} />
                      )}
                      <span className="truncate text-sm font-semibold">{item.label}</span>
                      {isPageOff && (
                        <span className="font-mono-tabular text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400 shrink-0">
                          Off
                        </span>
                      )}
                    </span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span
                        className={`font-mono-tabular text-xs font-bold shrink-0 ${
                          active ? 'text-white' : 'bk-accent-text'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
          </nav>

          {/* Marketplace Sections */}
          {matchesMenu('marketplace categories products motors vehicles auto property real estate homes') && (
            <div className="space-y-1.5">
              <p className="px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Sections
              </p>
              <div
                className={`grid gap-2 ${
                  verticalLinks.length === 3
                    ? 'grid-cols-3'
                    : verticalLinks.length === 2
                    ? 'grid-cols-2'
                    : 'grid-cols-1'
                }`}
              >
                {verticalLinks.map((hub) => {
                  const active = activeView === 'explore' && activeVertical === hub.id;
                  return (
                    <button
                      key={hub.id}
                      type="button"
                      onClick={() => {
                        onSelectVertical(hub.id);
                        onNavigate('explore');
                        onClose();
                      }}
                      className={`bk-control flex flex-col items-center justify-center gap-1 border p-2 text-center text-xs font-semibold transition-colors cursor-pointer min-h-[54px] ${
                        active
                          ? 'bk-btn-primary border-transparent'
                          : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 bk-hover-primary'
                      }`}
                    >
                      <ThemeIcon slot={hub.slot} className="h-4 w-4 shrink-0" />
                      <span className="line-clamp-1">{hub.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Collapsible Accordion 1: Saved Pins */}
          {pinsEnabled && matchesMenu('pins saved areas shortcuts favorites') && (
            <div className="bk-inset border border-slate-200 dark:border-slate-800 overflow-hidden">
              <button
                type="button"
                onClick={() => setPinsExpanded((v) => !v)}
                aria-expanded={showPinsBody}
                className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-start cursor-pointer min-h-[46px]"
              >
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
                  <Pin className="h-4 w-4 bk-accent-text shrink-0" />
                  <span>Saved Pins</span>
                  {totalPins > 0 && (
                    <span className="font-mono-tabular text-[11px] font-bold bk-primary-text">
                      ({totalPins})
                    </span>
                  )}
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-slate-400 transition-transform ${
                    showPinsBody ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showPinsBody && (
                <div className="border-t border-slate-200 dark:border-slate-800 p-3 space-y-2">
                  {totalPins === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Tap the 3-dot menu on any listing or area to pin a 1-tap shortcut here.
                    </p>
                  ) : (
                    <>
                      {pinnedFilters.map((preset) => (
                        <div
                          key={preset.id}
                          className="bk-surface flex items-center justify-between gap-2 border border-slate-200 dark:border-slate-700 px-3 py-2"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onApplyPinnedFilter(preset);
                              onClose();
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2 text-start cursor-pointer"
                          >
                            <ThemeIcon slot="location" className="h-3.5 w-3.5 bk-accent-text shrink-0" />
                            <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                              {preset.label}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => togglePinFilter(preset)}
                            aria-label={`Unpin ${preset.label}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
                          >
                            <PinOff className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}

                      {pinnedListings.map((item) => (
                        <div
                          key={item.id}
                          className="bk-surface flex items-center justify-between gap-2 border border-slate-200 dark:border-slate-700 px-3 py-2"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectListing(item);
                              onClose();
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2 text-start cursor-pointer"
                          >
                            <img
                              src={item.imageUrls[0]}
                              alt={item.title}
                              referrerPolicy="no-referrer"
                              className="h-8 w-8 rounded-lg object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                                {item.title}
                              </p>
                              <p className="font-mono-tabular text-[11px] bk-primary-text">
                                {formatCurrency(item.price, item.currency, currency)}
                              </p>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => togglePinListing(item.id)}
                            aria-label={`Unpin ${item.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
                          >
                            <PinOff className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Collapsible Accordion 2: Display, Language & Filters */}
          {matchesMenu('display filter dark mode theme verified compact grid ads sponsored data saver language currency') && (
            <div className="bk-inset border border-slate-200 dark:border-slate-800 overflow-hidden">
              <button
                type="button"
                onClick={() => setControlsExpanded((v) => !v)}
                aria-expanded={showControlsBody}
                className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-start cursor-pointer min-h-[46px]"
              >
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100 min-w-0">
                  <SlidersHorizontal className="h-4 w-4 bk-primary-text shrink-0" />
                  <span className="truncate">Display, Language &amp; Filters</span>
                </span>
                <span className="inline-flex items-center gap-1.5 shrink-0">
                  <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                    {language.toUpperCase()} · {currency}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      showControlsBody ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </button>

              {showControlsBody && (
                <div className="border-t border-slate-200 dark:border-slate-800 p-3 space-y-2.5">
                  <div className={`grid gap-2 ${currencyEnabled ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    <div>
                      <label className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        <Globe className="h-3 w-3" />
                        Language
                      </label>
                      <select
                        value={language}
                        onChange={(e) => void setLanguage(e.target.value as LanguageCode)}
                        aria-label="Language"
                        className="bk-surface bk-control w-full border border-slate-300 dark:border-slate-700 px-2.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer min-h-[42px]"
                      >
                        {LANGUAGES.map((lang) => (
                          <option key={lang.code} value={lang.code} className="bg-white dark:bg-slate-900">
                            {lang.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    {currencyEnabled && (
                      <div>
                        <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                          Currency
                        </label>
                        <select
                          value={currency}
                          onChange={(e) => void setCurrency(e.target.value as CurrencyCode)}
                          aria-label="Currency"
                          className="bk-surface bk-control w-full border border-slate-300 dark:border-slate-700 px-2.5 py-2 text-xs font-mono-tabular font-medium text-slate-800 dark:text-slate-100 cursor-pointer min-h-[42px]"
                        >
                          {CURRENCIES.map((code) => (
                            <option key={code} value={code} className="bg-white dark:bg-slate-900">
                              {formatCurrencyOptionLabel(code)}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {(() => {
                    const activeCountry = userPublic?.countryCode || homeCountry.code;
                    const toolkit = getCountryMarketToolkit(activeCountry);
                    const recLang = toolkit.recommendedLanguages[0] || 'en';
                    const recCurrency = toolkit.defaultCurrency;
                    const alreadyMatched = language === recLang && currency === recCurrency;
                    return (
                      <button
                        type="button"
                        onClick={async () => {
                          await setLanguage(recLang);
                          if (currencyEnabled) {
                            await setCurrency(recCurrency);
                          }
                          showToast(
                            `Matched ${homeCountry.name}: ${recLang.toUpperCase()} & ${recCurrency}`
                          );
                        }}
                        className={`bk-control flex w-full items-center justify-between gap-2 border px-3 py-2 text-xs font-semibold cursor-pointer min-h-[38px] transition-colors ${
                          alreadyMatched
                            ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/25 text-emerald-800 dark:text-emerald-300'
                            : 'bk-surface border-slate-200 dark:border-slate-700 bk-primary-text bk-hover-primary'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 truncate">
                          {alreadyMatched ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5 bk-accent-text shrink-0" />
                          )}
                          <span className="truncate">
                            {alreadyMatched
                              ? `Matched to ${homeCountry.code}`
                              : `1-Tap Match ${homeCountry.code} (${recLang.toUpperCase()} · ${recCurrency})`}
                          </span>
                        </span>
                      </button>
                    );
                  })()}

                  {darkModeEnabled && (
                    <ToggleSwitch
                      checked={darkMode}
                      onChange={() => void toggleDarkMode()}
                      label="Dark Mode"
                      description={darkMode ? 'Night theme active' : 'Light theme active'}
                      icon={darkMode ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                    />
                  )}
                  <ToggleSwitch
                    checked={verifiedOnly}
                    onChange={onToggleVerifiedOnly}
                    label={t.verifiedOnly}
                    description="Verified sellers only"
                    icon={<ShieldCheck className="h-4 w-4 bk-primary-text" />}
                  />
                  <ToggleSwitch
                    checked={compactMode}
                    onChange={onToggleCompactMode}
                    label="Compact Grid"
                    description="More items per screen"
                    icon={<Compass className="h-4 w-4" />}
                  />
                  {adsDisplayEnabled && (
                    <ToggleSwitch
                      checked={showAds}
                      onChange={toggleShowAds}
                      label="Sponsored Ads"
                      description="Local featured promotions"
                      icon={<Megaphone className="h-4 w-4 bk-accent-text" />}
                    />
                  )}
                  <ToggleSwitch
                    checked={dataSaverMode}
                    onChange={() => void toggleDataSaverMode()}
                    label="Data Saver"
                    description="Lightweight images for slow networks"
                    icon={<Wifi className="h-4 w-4 bk-primary-text" />}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Minimal Footer: App Install + Optional Promote Link */}
        <div className="border-t border-slate-200 dark:border-slate-800 p-3.5 pb-safe space-y-2">
          <PWAInstallButton fullWidth />
          {onOpenCreateAd && (selfServeAdsEnabled || isAdmin) && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCreateAd();
              }}
              className="bk-control bk-primary-text flex w-full items-center justify-center gap-2 border border-current px-4 py-2 text-xs font-semibold hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors cursor-pointer min-h-[42px]"
            >
              <Megaphone className="h-3.5 w-3.5" />
              Promote / Advertise on {siteTheme.brandName || 'Bikay'}
            </button>
          )}
        </div>
      </aside>
    </div>
  );
};
