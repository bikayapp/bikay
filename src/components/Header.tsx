import React from 'react';
import { ArrowLeft, LogIn, ShieldCheck, Users, Wallet } from 'lucide-react';
import { BIKAY_LOGO_PATH } from '../data/catalogSeed';
import { formatCurrency } from '../data/localization';
import { useBikay } from '../context/BikayContext';
import type { ThemeIconSlot } from '../types/marketplace';
import { ThemeIcon } from './ThemeIcon';

export type AppView = 'explore' | 'messages' | 'activity' | 'profile' | 'admin' | 'team';

interface HeaderProps {
  activeView: AppView;
  canGoBack: boolean;
  onBack: () => void;
  onNavigate: (view: AppView) => void;
  onOpenSell: () => void;
  onOpenSlideMenu: () => void;
}

/**
 * Responsive navigation architecture across Desktop, Laptop, iPad/Tablet, Mobile & Smart TV:
 * - Large Screens (lg+, iPad Landscape / Laptops / Desktops / TVs): 3-zone Top Bar
 * - Phones & Portrait Tablets (<lg, Mobile & iPad Portrait): Compact Top Bar + Ergonomic Bottom Tab Bar
 */
export const Header: React.FC<HeaderProps> = ({
  activeView,
  canGoBack,
  onBack,
  onNavigate,
  onOpenSell,
  onOpenSlideMenu,
}) => {
  const {
    user,
    openAuthModal,
    isSuperAdmin,
    isTeamMember,
    t,
    unreadNotificationCount,
    pendingModerationListings,
    siteTheme,
    wallet,
    isWalletEnabled,
    setShowWalletModal,
    currency,
    homeCountry,
  } = useBikay();

  const navItems: { id: AppView; label: string; shortLabel: string; slot?: ThemeIconSlot }[] = [
    { id: 'explore', label: t.navExplore, shortLabel: t.navExplore, slot: 'explore' },
    { id: 'messages', label: t.navMessages, shortLabel: t.navMessages, slot: 'messages' },
    {
      id: 'activity',
      label:
        unreadNotificationCount > 0
          ? `${t.navActivity} (${unreadNotificationCount})`
          : t.navActivity,
      shortLabel:
        unreadNotificationCount > 0
          ? `${t.navActivity} (${unreadNotificationCount})`
          : t.navActivity,
      slot: 'activity',
    },
    {
      id: 'profile',
      label: user ? t.navProfile : 'Account',
      shortLabel: user ? t.navProfile : 'Account',
      slot: 'profile',
    },
  ];

  if (isSuperAdmin) {
    navItems.push({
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
    navItems.push({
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

  return (
    <>
      <header className="bk-bar-surface sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 pt-safe">
        <div className="bk-container flex h-13 sm:h-14 lg:h-16 items-center justify-between gap-2 sm:gap-4 lg:gap-6 px-3 sm:px-6 lg:px-8">
          {/* Zone 1: Mobile/Tablet Back + Quick Drawer Menu + Brand Wordmark */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink-0">
            {canGoBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to previous page"
                className="bk-control lg:hidden inline-flex h-11 w-11 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 cursor-pointer shrink-0"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSlideMenu}
              aria-label="Open full navigation and features menu"
              className="bk-control inline-flex h-11 w-11 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 cursor-pointer shrink-0"
            >
              <ThemeIcon slot="menu" className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('explore')}
              className="flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer rounded-lg min-h-[44px]"
            >
              <img
                src={BIKAY_LOGO_PATH}
                alt={`${siteTheme.brandName || 'Bikay'} logo`}
                referrerPolicy="no-referrer"
                className="h-8 w-8 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
              />
              <span className="font-display text-lg sm:text-xl font-bold tracking-tight bk-primary-text">
                {siteTheme.brandName || 'Bikay'}
              </span>
            </button>
          </div>

          {/* Zone 2: Clean Single-Line Navigation Links (iPad Landscape, Laptop, Desktop, TV) */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-5 xl:gap-7 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active =
                activeView === item.id ||
                (item.id === 'admin' && activeView === 'team');
              const showNavIcon = siteTheme.navMenuStyle && siteTheme.navMenuStyle !== 'clean_text';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative inline-flex items-center gap-1.5 py-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bk-primary-text font-semibold'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {showNavIcon &&
                    (item.slot ? (
                      <ThemeIcon slot={item.slot} className="h-4 w-4 shrink-0" />
                    ) : item.id === 'team' ? (
                      <Users className="h-4 w-4 shrink-0" />
                    ) : (
                      <ShieldCheck className="h-4 w-4 shrink-0" />
                    ))}
                  <span>{item.label}</span>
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

          {/* Zone 3: Wallet / Quick Sign In + Primary Post Action */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => setShowWalletModal(true)}
                aria-label="Open Marketplace Wallet"
                className={`bk-control inline-flex items-center gap-1.5 border px-2.5 sm:px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[44px] ${
                  isWalletEnabled
                    ? 'bk-surface border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 bk-hover-primary'
                    : 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                }`}
              >
                <Wallet className="h-3.5 w-3.5 bk-primary-text shrink-0" />
                <span className="font-mono-tabular max-w-[82px] sm:max-w-none truncate">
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
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="bk-control bk-surface inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 bk-hover-primary whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
              >
                <LogIn className="h-3.5 w-3.5 bk-primary-text" />
                <span>Sign In</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSell}
              className="bk-btn-accent inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
            >
              <ThemeIcon slot="sell" className="h-4 w-4" />
              <span className="sm:hidden">Sell</span>
              <span className="hidden sm:inline">{t.sellItem}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile & Portrait iPad Fixed Bottom Tab Bar / Floating Thumb Dock */}
      <nav
        aria-label="Mobile and tablet navigation"
        className={`bk-bar-surface lg:hidden fixed z-40 border-slate-200 dark:border-slate-800 pb-safe transition-all ${
          siteTheme.navMenuStyle === 'mobile_thumb_dock'
            ? 'bottom-2 inset-x-2 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-[540px] rounded-2xl border shadow-lg'
            : 'bottom-0 left-0 right-0 border-t md:bottom-3 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-[540px] md:rounded-2xl md:border md:shadow-lg'
        }`}
      >
        <div
          className={`mx-auto max-w-2xl grid h-14 items-center ${
            navItems.length === 5 ? 'grid-cols-5' : 'grid-cols-4'
          }`}
        >
          {navItems.map((item) => {
            const active =
              activeView === item.id ||
              (item.id === 'admin' && activeView === 'team');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 px-1 cursor-pointer transition-colors ${
                  active ? 'bk-accent-text font-semibold' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {active && (
                  <span
                    className="absolute top-0 inset-x-4 h-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--bk-accent)' }}
                  />
                )}
                {item.slot ? (
                  <ThemeIcon slot={item.slot} className="h-5 w-5" />
                ) : item.id === 'team' ? (
                  <Users className="h-5 w-5" />
                ) : (
                  <ShieldCheck className="h-5 w-5" />
                )}
                <span className="max-w-full truncate text-[10px] sm:text-[11px] font-medium tracking-tight">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
