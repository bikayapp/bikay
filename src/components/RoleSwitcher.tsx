import React from 'react';
import { ShoppingBag, Store } from 'lucide-react';
import { useBikay } from '../context/BikayContext';

interface RoleSwitcherProps {
  compact?: boolean;
  fullWidth?: boolean;
}

/**
 * Clean segmented switcher allowing any member to switch seamlessly between
 * Buyer Mode (purchases, escrow tracking, watchlist, alerts) and
 * Seller Mode (listings, COD store inventory, incoming orders, ad promotions).
 */
export const RoleSwitcher: React.FC<RoleSwitcherProps> = ({
  compact = false,
  fullWidth = false,
}) => {
  const { workspaceRole, setWorkspaceRole } = useBikay();

  return (
    <div
      role="group"
      aria-label="Workspace role switcher"
      className={`bk-control inline-grid grid-cols-2 border border-slate-200 dark:border-slate-700/80 bk-inset p-1 ${
        fullWidth ? 'w-full' : ''
      }`}
    >
      <button
        type="button"
        aria-pressed={workspaceRole === 'buyer'}
        onClick={() => setWorkspaceRole('buyer')}
        className={`bk-control inline-flex items-center justify-center gap-1.5 font-semibold transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'min-h-[38px] px-3 py-1.5 text-xs' : 'min-h-[42px] px-4 py-2 text-xs sm:text-sm'
        } ${
          workspaceRole === 'buyer'
            ? 'bk-btn-primary shadow-sm'
            : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
        }`}
      >
        <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
        <span>Buyer Mode</span>
      </button>
      <button
        type="button"
        aria-pressed={workspaceRole === 'seller'}
        onClick={() => setWorkspaceRole('seller')}
        className={`bk-control inline-flex items-center justify-center gap-1.5 font-semibold transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'min-h-[38px] px-3 py-1.5 text-xs' : 'min-h-[42px] px-4 py-2 text-xs sm:text-sm'
        } ${
          workspaceRole === 'seller'
            ? 'bk-btn-accent shadow-sm'
            : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
        }`}
      >
        <Store className="h-3.5 w-3.5 shrink-0" />
        <span>Seller Mode</span>
      </button>
    </div>
  );
};
