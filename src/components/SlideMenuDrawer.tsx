import React, { useEffect, useState } from 'react';
import {
  Compass,
  Globe,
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
  Sun,
  UserPlus,
  Users,
  Wallet,
  Wifi,
  X,
} from 'lucide-react';
import { BIKAY_LOGO_PATH } from '../data/catalogSeed';
import { CURRENCIES, formatCurrency, LANGUAGES } from '../data/localization';
import { useBikay, type PinnedLocationFilter } from '../context/BikayContext';
import type {
  CurrencyCode,
  LanguageCode,
  Listing,
  MarketplaceVertical,
  ThemeIconSlot,
} from '../types/marketplace';
import type { AppView } from './Header';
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
 * Easy-to-understand A-to-Z Navigation, Tools & Pin Menu Drawer:
 * Houses instant menu search, account status, wallet, quick actions, clear plain-language
 * descriptions for every marketplace section, pinned shortcuts, settings, and cross-device App Install.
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
    t,
  } = useBikay();

  const [menuQuery, setMenuQuery] = useState('');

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

  const activeSupportCount = mySupportTickets.filter(
    (tk) => tk.status === 'open' || tk.status === 'in_progress' || tk.status === 'waiting_on_user'
  ).length;

  const navItems: {
    id: AppView;
    label: string;
    subtitle: string;
    slot?: ThemeIconSlot;
    badge?: number;
  }[] = [
    {
      id: 'explore',
      label: t.navExplore,
      subtitle: 'Browse products, property & vehicles nearby',
      slot: 'explore',
    },
    {
      id: 'messages',
      label: t.navMessages,
      subtitle: 'Live buyer-seller chat & price offers',
      slot: 'messages',
    },
    {
      id: 'activity',
      label: t.navActivity,
      subtitle: 'Orders, escrow tracking & saved alerts',
      slot: 'activity',
      badge: unreadNotificationCount,
    },
    {
      id: 'profile',
      label: t.navProfile,
      subtitle: 'Storefront setup, ID ticks, delivery & security',
      slot: 'profile',
    },
  ];

  if (isSuperAdmin) {
    navItems.push({
      id: 'admin',
      label: 'Super Admin Panel',
      subtitle: 'Templates, wallet controls, users & governance',
      badge: pendingModerationListings.length,
    });
  }

  if (isTeamMember) {
    navItems.push({
      id: 'team',
      label: 'Admin Team Dashboard',
      subtitle: 'Moderation queue, tickets & safety review',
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

  return (
    <div
      className="fixed inset-0 z-50 flex bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Full marketplace navigation and tools menu"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="bk-surface flex h-[100dvh] w-[90vw] max-w-sm flex-col rounded-none border-r border-slate-200 dark:border-slate-800 shadow-2xl"
      >
        {/* Sticky Drawer Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4 pt-safe">
          <div className="flex items-center gap-2.5">
            <img
              src={BIKAY_LOGO_PATH}
              alt={`${siteTheme.brandName || 'Bikay'} logo`}
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
            />
            <div>
              <p className="font-display text-base font-bold bk-primary-text">
                {siteTheme.brandName || 'Bikay'} Directory
              </p>
              <p className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                <Globe className="h-3 w-3 bk-accent-text" />
                {homeCountry.name} ({homeCountry.code})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close slide menu"
            className="bk-control inline-flex h-11 w-11 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Sidebar Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Quick Search Everything in Menu */}
          <div className="bk-control bk-inset bk-focus-primary flex items-center gap-2 border border-slate-200 dark:border-slate-700 px-3 min-h-[42px]">
            <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <input
              type="search"
              value={menuQuery}
              onChange={(e) => setMenuQuery(e.target.value)}
              placeholder="Find menu, wallet, ads, theme, help..."
              aria-label="Filter menu items and tools"
              className="w-full bg-transparent text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
            {menuQuery && (
              <button
                type="button"
                onClick={() => setMenuQuery('')}
                aria-label="Clear menu filter"
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Account Card */}
          <div className="bk-inset border border-slate-200 dark:border-slate-800 p-3.5">
            {user ? (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {userPublic?.displayName || user.displayName || 'Bikay Member'}
                    {userPublic?.username ? ` · @${userPublic.username}` : ''}
                  </p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {userPublic
                      ? `${userPublic.storeName ? `${userPublic.storeName} · ` : ''}${userPublic.city}, ${userPublic.state}`
                      : user.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void signOutUser();
                    onClose();
                  }}
                  aria-label="Sign out"
                  className="bk-control bk-surface inline-flex min-h-[38px] items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Welcome to {siteTheme.brandName || 'Bikay'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Post ads, open a COD store, chat &amp; sync across all devices
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      openAuthModal('login');
                    }}
                    className="bk-btn-primary inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold cursor-pointer min-h-[44px]"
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
                    className="bk-btn-accent inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold cursor-pointer min-h-[44px]"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Register Free
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 3-Column Visual Quick Action Shortcuts */}
          {matchesMenu('post ad sell cart store wallet chats') && (
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSell();
                }}
                className="bk-inset bk-hover-accent flex flex-col items-center justify-center gap-1.5 border border-slate-200 dark:border-slate-800 px-2 py-2.5 text-center text-[11px] font-semibold text-slate-800 dark:text-slate-100 cursor-pointer min-h-[64px]"
              >
                <ThemeIcon slot="sell" withTile className="h-4 w-4 bk-accent-text" />
                <span className="truncate max-w-full">Post Ad</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setShowWalletModal(true);
                }}
                className="bk-inset bk-hover-primary flex flex-col items-center justify-center gap-1.5 border border-slate-200 dark:border-slate-800 px-2 py-2.5 text-center text-[11px] font-semibold text-slate-800 dark:text-slate-100 cursor-pointer min-h-[64px]"
              >
                <span className="bk-icon-tile p-1.5 inline-flex items-center justify-center">
                  <Wallet className="h-4 w-4 bk-primary-text" />
                </span>
                <span className="truncate max-w-full">Wallet</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setShowCartDrawer(true);
                }}
                className="bk-inset bk-hover-primary flex flex-col items-center justify-center gap-1.5 border border-slate-200 dark:border-slate-800 px-2 py-2.5 text-center text-[11px] font-semibold text-slate-800 dark:text-slate-100 cursor-pointer min-h-[64px]"
              >
                <span className="bk-icon-tile p-1.5 inline-flex items-center justify-center">
                  <ShoppingBag className="h-4 w-4 bk-accent-text" />
                </span>
                <span className="truncate max-w-full">
                  Cart{cartCount > 0 ? ` (${cartCount})` : ''}
                </span>
              </button>
            </div>
          )}

          {/* Wallet Quick Card */}
          {matchesMenu('wallet balance deposit withdraw send gift rewards pay') && (
            <button
              type="button"
              onClick={() => {
                onClose();
                setShowWalletModal(true);
              }}
              className={`bk-control flex w-full items-center justify-between border px-3.5 py-3 text-left text-xs cursor-pointer min-h-[54px] ${
                isWalletEnabled
                  ? 'bk-inset bk-hover-primary border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white'
                  : 'border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Wallet className="h-4 w-4 bk-primary-text shrink-0" />
                <span className="min-w-0">
                  <span className="block font-semibold">Marketplace Wallet</span>
                  <span className="block text-[11px] font-normal text-slate-500 dark:text-slate-400 truncate">
                    Deposit, withdraw, pay &amp; send gifts
                  </span>
                </span>
              </span>
              <span className="font-mono-tabular font-semibold shrink-0 ml-2">
                {!user
                  ? 'Sign in'
                  : isWalletEnabled
                  ? wallet?.hideBalanceInHeader
                    ? `•••• ${wallet?.currency || homeCountry.currency}`
                    : formatCurrency(wallet?.balance ?? 0, wallet?.currency || homeCountry.currency, currency)
                  : 'Off'}
              </span>
            </button>
          )}

          {/* Workspace Role Switcher */}
          {matchesMenu('role buyer seller mode switch') && (
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Active Mode (Buyer / Seller)
              </p>
              <RoleSwitcher compact fullWidth />
            </div>
          )}

          {/* Primary App Sections with Plain-English Explanations */}
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Pages &amp; Tools
            </p>
            <div className="space-y-1.5">
              {navItems
                .filter((item) => matchesMenu(item.label, item.subtitle, item.id))
                .map((item) => {
                  const active = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onNavigate(item.id);
                        onClose();
                      }}
                      className={`bk-control flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors cursor-pointer min-h-[48px] ${
                        active
                          ? 'bk-btn-primary'
                          : 'text-slate-800 dark:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        {item.slot ? (
                          <ThemeIcon
                            slot={item.slot}
                            withTile={!active}
                            className="h-4 w-4 shrink-0"
                          />
                        ) : item.id === 'team' ? (
                          <Users className="h-4 w-4 shrink-0" />
                        ) : (
                          <ShieldCheck className="h-4 w-4 shrink-0" />
                        )}
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold truncate">{item.label}</span>
                          <span
                            className={`block text-[11px] truncate ${
                              active ? 'text-white/80' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {item.subtitle}
                          </span>
                        </span>
                      </span>
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span
                          className={`font-mono-tabular text-xs font-semibold shrink-0 ${
                            active ? 'text-white' : 'bk-accent-text'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              {supportEnabled && matchesMenu('help safety support bug ticket report') && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openSupportCenter({ initialTab: 'solutions', pageContext: activeView });
                  }}
                  className="bk-control flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-slate-800 dark:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition-colors cursor-pointer min-h-[48px]"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <ThemeIcon slot="support" withTile className="h-4 w-4 shrink-0 bk-primary-text" />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold truncate">
                        Help &amp; Safety Center
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        Quick answers, bug reports &amp; support tickets
                      </span>
                    </span>
                  </span>
                  {activeSupportCount > 0 && (
                    <span className="font-mono-tabular text-xs font-semibold bk-accent-text shrink-0">
                      {activeSupportCount}
                    </span>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Dedicated Marketplace Hubs */}
          {matchesMenu('marketplace categories products motors vehicles auto property real estate homes') && (
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Marketplace Categories ({homeCountry.code})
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
                    className={`bk-control flex flex-col items-center justify-center gap-1.5 border p-2.5 text-center text-xs font-semibold transition-colors cursor-pointer min-h-[60px] ${
                      active
                        ? 'bk-btn-primary border-transparent'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 bk-hover-primary'
                    }`}
                  >
                    <ThemeIcon
                      slot={hub.slot}
                      withTile={!active}
                      className="h-4 w-4 shrink-0"
                    />
                    <span className="line-clamp-1">{hub.label.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>
          )}

          {/* Pin Menu Section */}
          {pinsEnabled && matchesMenu('pins saved areas shortcuts favorites') && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Pin className="h-3.5 w-3.5 bk-accent-text" />
                  Saved Pins ({pinnedFilters.length + pinnedListings.length})
                </p>
              </div>

              {pinnedFilters.length === 0 && pinnedListings.length === 0 ? (
                <p className="bk-control border border-dashed border-slate-300 dark:border-slate-700 p-3 text-xs text-slate-500 dark:text-slate-400">
                  Pin any local area or listing card from the 3-dot menu for 1-tap shortcuts here.
                </p>
              ) : (
                <div className="space-y-2">
                  {pinnedFilters.map((preset) => (
                    <div
                      key={preset.id}
                      className="bk-inset flex items-center justify-between gap-2 border border-slate-200 dark:border-slate-800 px-3 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onApplyPinnedFilter(preset);
                          onClose();
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                      >
                        <ThemeIcon slot="location" className="h-3.5 w-3.5 bk-accent-text shrink-0" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                            {preset.label}
                          </p>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {preset.vertical.replace('_', ' ')}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => togglePinFilter(preset)}
                        aria-label={`Unpin ${preset.label}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
                      >
                        <PinOff className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}

                  {pinnedListings.map((item) => (
                    <div
                      key={item.id}
                      className="bk-inset flex items-center justify-between gap-2 border border-slate-200 dark:border-slate-800 px-3 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectListing(item);
                          onClose();
                        }}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                      >
                        <img
                          src={item.imageUrls[0]}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="h-9 w-9 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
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
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
                      >
                        <PinOff className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Quick Controls */}
          {matchesMenu('display filter dark mode theme verified compact grid ads sponsored data saver') && (
          <div className="space-y-2.5">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Display &amp; Filter Controls
            </p>
            {darkModeEnabled && (
              <ToggleSwitch
                checked={darkMode}
                onChange={() => void toggleDarkMode()}
                label="Dark Mode"
                description={darkMode ? 'Night surface active' : 'Daylight surface active'}
                icon={darkMode ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              />
            )}
            <ToggleSwitch
              checked={verifiedOnly}
              onChange={onToggleVerifiedOnly}
              label={t.verifiedOnly}
              description="Show identity-verified sellers only"
              icon={<ShieldCheck className="h-4 w-4 bk-primary-text" />}
            />
            <ToggleSwitch
              checked={compactMode}
              onChange={onToggleCompactMode}
              label="Compact Catalog Grid"
              description="Fit more listings per screen row"
              icon={<Compass className="h-4 w-4" />}
            />
            {adsDisplayEnabled && (
              <ToggleSwitch
                checked={showAds}
                onChange={toggleShowAds}
                label="Sponsored Highlights"
                description="Show local featured promotions"
                icon={<Megaphone className="h-4 w-4 bk-accent-text" />}
              />
            )}
            <ToggleSwitch
              checked={dataSaverMode}
              onChange={() => void toggleDataSaverMode()}
              label="Data Saver Mode"
              description="Lightweight images for slow connections"
              icon={<Wifi className="h-4 w-4 bk-primary-text" />}
            />
          </div>
          )}

          {/* Locale & Currency Dropdowns */}
          {matchesMenu('language currency english country locale translate') && (
          <div className={`grid gap-2.5 ${currencyEnabled ? 'grid-cols-2' : 'grid-cols-1'}`}>
            <div>
              <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                <Globe className="h-3 w-3" />
                Language
              </label>
              <select
                value={language}
                onChange={(e) => void setLanguage(e.target.value as LanguageCode)}
                aria-label="Language"
                className="bk-inset bk-control w-full border border-slate-300 dark:border-slate-700 px-2.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer min-h-[42px]"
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
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => void setCurrency(e.target.value as CurrencyCode)}
                  aria-label="Currency"
                  className="bk-inset bk-control w-full border border-slate-300 dark:border-slate-700 px-2.5 py-2 text-xs font-mono-tabular font-medium text-slate-800 dark:text-slate-100 cursor-pointer min-h-[42px]"
                >
                  {CURRENCIES.map((code) => (
                    <option key={code} value={code} className="bg-white dark:bg-slate-900">
                      {code}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          )}
        </div>

        {/* Sticky Drawer Footer with App Install & Primary Actions */}
        <div className="border-t border-slate-200 dark:border-slate-800 p-4 pb-safe space-y-2">
          {cartCount > 0 && (
            <button
              type="button"
              onClick={() => {
                onClose();
                setShowCartDrawer(true);
              }}
              className="bk-btn-primary flex w-full items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer min-h-[44px]"
            >
              <ThemeIcon slot="cart" className="h-3.5 w-3.5" />
              Open Store Cart ({cartCount})
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSell();
            }}
            className="bk-btn-accent flex w-full items-center justify-center gap-2 px-4 py-3 text-sm font-semibold transition-colors cursor-pointer min-h-[44px]"
          >
            <ThemeIcon slot="sell" className="h-4 w-4" />
            {t.sellItem}
          </button>
          <PWAInstallButton fullWidth />
          {onOpenCreateAd && (selfServeAdsEnabled || isAdmin) && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCreateAd();
              }}
              className="bk-control bk-primary-text flex w-full items-center justify-center gap-2 border border-current px-4 py-2.5 text-xs font-semibold hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors cursor-pointer min-h-[42px]"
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
