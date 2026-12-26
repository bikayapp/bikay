import React from 'react';
import {
  ArrowLeft,
  Globe,
  LogIn,
  Plus,
  ShieldCheck,
  Store,
  Users,
  Wallet,
} from 'lucide-react';
import { BIKAY_MARK_PATH } from '../data/catalogSeed';
import { formatCurrency } from '../data/localization';
import { useBikay } from '../context/BikayContext';
import type { ThemeIconSlot } from '../types/marketplace';
import { ThemeIcon } from './ThemeIcon';

export type AppView = 'explore' | 'shops' | 'messages' | 'activity' | 'profile' | 'admin' | 'team';

interface HeaderProps {
  activeView: AppView;
  canGoBack: boolean;
  hideMobileDock?: boolean;
  onBack: () => void;
  onNavigate: (view: AppView) => void;
  onOpenMyAds?: () => void;
  onOpenSell: () => void;
  onOpenSlideMenu: () => void;
}

/**
 * Responsive navigation architecture across Desktop, Laptop, iPad/Tablet, Mobile & Smart TV:
 * - Large Screens (lg+, iPad Landscape / Laptops / Desktops / TVs): 3-zone Top Bar
 * - Phones & Portrait Tablets (<lg, Mobile & iPad Portrait): Compact Top Bar + 5-Slot Bottom Tab Dock with raised + Sell center action
 */
export const Header: React.FC<HeaderProps> = ({
  activeView,
  canGoBack,
  hideMobileDock = false,
  onBack,
  onNavigate,
  onOpenMyAds,
  onOpenSell,
  onOpenSlideMenu,
}) => {
  const {
    user,
    openAuthModal,
    isAdmin,
    isSuperAdmin,
    isTeamMember,
    isFeatureEnabled,
    t,
    unreadNotificationCount,
    pendingModerationListings,
    siteTheme,
    wallet,
    isWalletEnabled,
    setShowWalletModal,
    currency,
    homeCountry,
    browseCountry,
    setShowLocationPicker,
    cartCount,
    setShowCartDrawer,
  } = useBikay();

  const platformOnline = isFeatureEnabled('platform_online_status');
  const pageEnabledMap: Record<AppView, boolean> = {
    explore: isFeatureEnabled('page_explore'),
    shops: isFeatureEnabled('page_shops_directory'),
    messages: isFeatureEnabled('page_messages'),
    activity: isFeatureEnabled('page_activity_hub'),
    profile: isFeatureEnabled('page_profile_settings'),
    admin: isSuperAdmin,
    team: isTeamMember,
  };
  const sellPageEnabled = isFeatureEnabled('page_sell_post');

  const allNavItems: { id: AppView; label: string; shortLabel: string; slot?: ThemeIconSlot }[] = [
    { id: 'explore', label: t.navExplore, shortLabel: 'Home', slot: 'explore' },
    { id: 'shops', label: 'Shops', shortLabel: 'Shops' },
    { id: 'messages', label: t.navMessages, shortLabel: 'Chats', slot: 'messages' },
    {
      id: 'activity',
      label:
        unreadNotificationCount > 0
          ? `${t.navActivity} (${unreadNotificationCount})`
          : t.navActivity,
      shortLabel: 'My Ads',
      slot: 'activity',
    },
    {
      id: 'profile',
      label: user ? t.navProfile : 'Account',
      shortLabel: 'Account',
      slot: 'profile',
    },
  ];

  const navItems = allNavItems.filter(
    (item) => isAdmin || (platformOnline && pageEnabledMap[item.id])
  );

  const desktopNavItems = [...navItems];
  if (isSuperAdmin) {
    desktopNavItems.push({
      id: 'admin',
      label:
        pendingModerationListings.length > 0
          ? `Admin (${pendingModerationListings.length})`
          : 'Admin Panel',
      shortLabel:
        pendingModerationListings.length > 0
          ? `Admin (${pendingModerationListings.length})`
          : 'Admin',
    });
  } else if (isTeamMember) {
    desktopNavItems.push({
      id: 'team',
      label:
        pendingModerationListings.length > 0
          ? `Team Ops (${pendingModerationListings.length})`
          : 'Team Ops',
      shortLabel:
        pendingModerationListings.length > 0
          ? `Team (${pendingModerationListings.length})`
          : 'Team',
    });
  }

  const canShowSellAction = isAdmin || (platformOnline && sellPageEnabled);
  const mobileLeftTabs = allNavItems
    .filter((i) => i.id === 'explore' || i.id === 'messages')
    .filter((i) => isAdmin || (platformOnline && pageEnabledMap[i.id]));
  const mobileRightTabs = allNavItems
    .filter((i) => i.id === 'activity' || i.id === 'profile')
    .filter((i) => isAdmin || (platformOnline && pageEnabledMap[i.id]));
  const showMobileNavDock =
    !hideMobileDock && (isAdmin || platformOnline) && (mobileLeftTabs.length > 0 || mobileRightTabs.length > 0 || canShowSellAction);

  return (
    <>
      <header className="bk-bar-surface sticky top-0 z-40 overflow-x-clip border-b border-slate-200/80 dark:border-slate-800/80 pt-safe">
        <div className="bk-container flex h-[52px] lg:h-16 items-center justify-between gap-1.5 sm:gap-4 lg:gap-6 px-2.5 sm:px-6 lg:px-8">
          {/* Zone 1: Mobile/Tablet Back + Quick Drawer Menu + Brand Wordmark */}
          <div className="flex items-center gap-1 sm:gap-2.5 min-w-0 shrink">
            {canGoBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to previous page"
                title="Go Back"
                className="bk-control lg:hidden inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 cursor-pointer shrink-0"
              >
                <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              </button>
            )}
            {(isAdmin || platformOnline) && (
              <button
                type="button"
                onClick={onOpenSlideMenu}
                aria-label="Open full navigation and features menu"
                title="Menu, Settings & Help"
                className="group bk-control inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 cursor-pointer shrink-0"
              >
                <ThemeIcon slot="menu" className="h-[18px] w-[18px] shrink-0 transition-transform duration-150 group-hover:scale-105" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('explore')}
              className="flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink min-w-0 cursor-pointer rounded-lg min-h-[38px] sm:min-h-[42px]"
            >
              <img
                src={BIKAY_MARK_PATH}
                alt={`${siteTheme.brandName || 'Bikay'} logo`}
                referrerPolicy="no-referrer"
                className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-white p-0.5 object-contain border border-slate-200 dark:border-slate-700 shrink-0"
              />
              <span className="font-display text-base sm:text-xl font-bold tracking-tight bk-primary-text truncate">
                {siteTheme.brandName || 'Bikay'}
              </span>
            </button>
          </div>

          {/* Zone 2: Clean Single-Line Navigation Links (iPad Landscape, Laptop, Desktop, TV) */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-6 xl:gap-8 text-sm font-medium"
          >
            {desktopNavItems.map((item) => {
              const active =
                activeView === item.id ||
                (item.id === 'admin' && activeView === 'team');
              const isItemOffline =
                isAdmin &&
                item.id !== 'admin' &&
                item.id !== 'team' &&
                (!platformOnline || !pageEnabledMap[item.id]);
              const showNavIcon = siteTheme.navMenuStyle && siteTheme.navMenuStyle !== 'clean_text';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative inline-flex items-center gap-1.5 py-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bk-primary-text font-semibold'
                      : isItemOffline
                      ? 'text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {showNavIcon &&
                    (item.slot ? (
                      <ThemeIcon slot={item.slot} filled={active} className="h-4 w-4 shrink-0" />
                    ) : item.id === 'shops' ? (
                      <Store className="h-4 w-4 shrink-0" fill={active ? 'currentColor' : 'none'} fillOpacity={active ? 0.14 : undefined} />
                    ) : item.id === 'team' ? (
                      <Users className="h-4 w-4 shrink-0" fill={active ? 'currentColor' : 'none'} fillOpacity={active ? 0.14 : undefined} />
                    ) : (
                      <ShieldCheck className="h-4 w-4 shrink-0" fill={active ? 'currentColor' : 'none'} fillOpacity={active ? 0.14 : undefined} />
                    ))}
                  <span>{item.label}</span>
                  {isItemOffline && (
                    <span className="font-mono-tabular text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400">
                      Off
                    </span>
                  )}
                  {active && (
                    <span
                      className="absolute inset-x-0 -bottom-[1px] h-0.5 rounded-full"
                      style={{ backgroundColor: 'var(--bk-accent)' }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Quick Admin (Mobile) + Country + Wallet or Sign In + Bag + Sell */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {(isSuperAdmin || isTeamMember) && (
              <button
                type="button"
                onClick={() => onNavigate(isSuperAdmin ? 'admin' : 'team')}
                aria-label={isSuperAdmin ? 'Open Super Admin Panel' : 'Open Team Ops Dashboard'}
                title={isSuperAdmin ? 'Admin Panel' : 'Team Ops'}
                className={`bk-control lg:hidden inline-flex items-center justify-center gap-1 border h-9 w-9 sm:w-auto sm:px-2.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer sm:min-h-[40px] ${
                  activeView === 'admin' || activeView === 'team'
                    ? 'bk-btn-primary border-transparent'
                    : 'bk-surface border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                }`}
              >
                {isSuperAdmin ? (
                  <ShieldCheck className="h-4 w-4 sm:h-3.5 sm:w-3.5 bk-accent-text shrink-0" />
                ) : (
                  <Users className="h-4 w-4 sm:h-3.5 sm:w-3.5 bk-accent-text shrink-0" />
                )}
                <span className="hidden sm:inline">{isSuperAdmin ? 'Admin' : 'Team'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowLocationPicker(true)}
              aria-label={`Change country or city (${browseCountry.name})`}
              title={`Browsing ${browseCountry.name} (${currency}) — tap to switch country or city`}
              className="bk-control bk-surface inline-flex h-9 sm:h-10 items-center gap-1 border border-slate-300 dark:border-slate-700 px-1.5 sm:px-2.5 text-[11px] sm:text-xs font-bold text-slate-800 dark:text-slate-100 bk-hover-primary whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5 bk-accent-text shrink-0" />
              <span className="font-mono-tabular">{browseCountry.code}</span>
            </button>

            {user ? (
              (isAdmin || platformOnline) && (
                <button
                  type="button"
                  onClick={() => setShowWalletModal(true)}
                  aria-label="Open Marketplace Wallet"
                  title={
                    isWalletEnabled
                      ? `Wallet: ${formatCurrency(
                          wallet?.balance ?? 0,
                          wallet?.currency || homeCountry.currency,
                          currency
                        )}`
                      : 'Wallet disabled'
                  }
                  className={`bk-control inline-flex h-9 w-9 sm:h-10 sm:w-auto items-center justify-center gap-1.5 border sm:px-3 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    isWalletEnabled
                      ? 'bk-surface border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 bk-hover-primary'
                      : 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  <Wallet className="h-4 w-4 sm:h-3.5 sm:w-3.5 bk-primary-text shrink-0" />
                  <span className="hidden sm:inline font-mono-tabular">
                    {isWalletEnabled
                      ? wallet?.hideBalanceInHeader
                        ? `•••• ${wallet?.currency || homeCountry.currency}`
                        : formatCurrency(
                            wallet?.balance ?? 0,
                            wallet?.currency || homeCountry.currency,
                            currency
                          )
                      : 'Off'}
                  </span>
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="bk-control bk-surface inline-flex h-9 sm:h-10 items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-2.5 sm:px-3 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 bk-hover-primary whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5 bk-primary-text shrink-0" />
                <span>Sign In</span>
              </button>
            )}

            {(isAdmin || platformOnline) && (
              <button
                type="button"
                onClick={() => setShowCartDrawer(true)}
                aria-label={`Open Store Bag (${cartCount} items)`}
                title="Open Store Bag"
                className="group bk-control bk-surface relative inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 bk-hover-primary cursor-pointer shrink-0"
              >
                <ThemeIcon
                  slot="cart"
                  filled={cartCount > 0}
                  className="h-[18px] w-[18px] bk-accent-text transition-transform duration-150 group-hover:scale-105"
                />
                {cartCount > 0 && (
                  <span
                    className="absolute -end-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono-tabular text-[9px] font-bold text-white"
                    style={{ backgroundColor: 'var(--bk-accent)' }}
                  >
                    {cartCount > 9 ? '9+' : cartCount}
                  </span>
                )}
              </button>
            )}

            {canShowSellAction && (
              <button
                type="button"
                onClick={onOpenSell}
                className="bk-btn-accent hidden sm:inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
              >
                <ThemeIcon slot="sell" className="h-4 w-4" />
                <span>{t.sellItem}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile & Portrait iPad Fixed Bottom Tab Dock */}
      {showMobileNavDock && (
        <nav
          aria-label="Mobile and tablet navigation"
          className={`bk-bar-surface lg:hidden fixed z-40 border-slate-200 dark:border-slate-800 pb-safe transition-all ${
            siteTheme.navMenuStyle === 'mobile_thumb_dock'
              ? 'bottom-2 inset-x-2 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-[540px] rounded-2xl border shadow-xl'
              : 'bottom-0 left-0 right-0 border-t md:bottom-3 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-[540px] md:rounded-2xl md:border md:shadow-xl'
          }`}
        >
          <div
            className={`mx-auto max-w-2xl grid h-14 items-center ${
              canShowSellAction ? 'grid-cols-5' : 'grid-cols-4'
            }`}
          >
            {mobileLeftTabs.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 px-1 cursor-pointer transition-colors ${
                    active ? 'bk-primary-text font-semibold' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {active && (
                    <span
                      className="absolute top-0 inset-x-4 h-0.5 rounded-full"
                      style={{ backgroundColor: 'var(--bk-primary)' }}
                    />
                  )}
                  {item.slot && (
                    <ThemeIcon
                      slot={item.slot}
                      filled={active}
                      className={`h-5 w-5 transition-transform duration-150 ${active ? 'scale-105' : ''}`}
                    />
                  )}
                  <span className="max-w-full truncate text-[11px] font-medium tracking-tight">
                    {item.shortLabel}
                  </span>
                </button>
              );
            })}

            {/* Signature Raised Center + Sell Action */}
            {canShowSellAction && (
              <div className="relative flex flex-col items-center justify-end h-full pb-1">
                <button
                  type="button"
                  onClick={onOpenSell}
                  aria-label="Sell or Post Ad"
                  className="group -mt-6 flex flex-col items-center justify-center cursor-pointer active:scale-95 transition-transform"
                >
                  <span
                    className="flex h-12 w-12 items-center justify-center rounded-full p-[2.5px] shadow-md transition-transform duration-150 group-hover:scale-105"
                    style={{
                      background:
                        'linear-gradient(135deg, var(--bk-primary), var(--bk-accent))',
                    }}
                  >
                    <span className="flex h-full w-full items-center justify-center rounded-full bg-white dark:bg-slate-900 bk-accent-text">
                      <Plus className="h-5 w-5 stroke-[2.5]" />
                    </span>
                  </span>
                  <span className="mt-0.5 text-[11px] font-bold text-slate-800 dark:text-slate-100 tracking-tight">
                    Sell
                  </span>
                </button>
              </div>
            )}

            {mobileRightTabs.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'activity' && onOpenMyAds) {
                      onOpenMyAds();
                    } else {
                      onNavigate(item.id);
                    }
                  }}
                  className={`relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 px-1 cursor-pointer transition-colors ${
                    active ? 'bk-primary-text font-semibold' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {active && (
                    <span
                      className="absolute top-0 inset-x-4 h-0.5 rounded-full"
                      style={{ backgroundColor: 'var(--bk-primary)' }}
                    />
                  )}
                  <span className="relative inline-flex">
                    {item.slot && (
                      <ThemeIcon
                        slot={item.slot}
                        filled={active}
                        className={`h-5 w-5 transition-transform duration-150 ${active ? 'scale-105' : ''}`}
                      />
                    )}
                    {item.id === 'activity' && unreadNotificationCount > 0 && (
                      <span
                        className="absolute -end-1.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono-tabular text-[9px] font-bold text-white"
                        style={{ backgroundColor: 'var(--bk-accent)' }}
                      >
                        {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                      </span>
                    )}
                  </span>
                  <span className="max-w-full truncate text-[11px] font-medium tracking-tight">
                    {item.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
};
