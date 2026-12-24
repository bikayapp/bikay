import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  Crown,
  Eye,
  Heart,
  LifeBuoy,
  MessageCircle,
  Package,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Tag,
  TrendingDown,
  UserCheck,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { formatRelativeTime } from '../../data/localization';
import { useBikay } from '../../context/BikayContext';
import type { NotificationItem } from '../../types/marketplace';
import {
  extractProfileVisitTargetUid,
  filterNotificationsByGroup,
  getNotificationTimeMs,
  getUnreadCountsByGroup,
  groupNotificationsByDate,
  isProfileVisitNotification,
  isUserPaidForProfileVisitAlerts,
  type NotificationGroupId,
} from './notificationEngine';

interface NotificationsModuleProps {
  onViewProfile?: (target: { userId: string; displayName?: string }) => void;
  onOpenChat?: () => void;
  onOpenUpgrade?: () => void;
  onOpenSettings?: () => void;
  compactHeader?: boolean;
}

const GROUP_TABS: Array<{
  id: NotificationGroupId;
  label: string;
  icon: React.FC<{ className?: string }>;
  paid?: boolean;
}> = [
  { id: 'all', label: 'All', icon: Bell },
  { id: 'visits', label: 'Visits', icon: Eye, paid: true },
  { id: 'messages', label: 'Chats', icon: MessageCircle },
  { id: 'orders', label: 'Orders', icon: Package },
  { id: 'listings', label: 'Ads', icon: Tag },
  { id: 'social', label: 'Social', icon: UserPlus },
  { id: 'safety', label: 'Safety', icon: ShieldAlert },
  { id: 'account', label: 'Account', icon: UserCheck },
];

function getNotificationIconConfig(item: NotificationItem): {
  Icon: React.FC<{ className?: string }>;
  tileClass: string;
} {
  if (isProfileVisitNotification(item)) {
    return {
      Icon: Eye,
      tileClass: 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300',
    };
  }
  switch (item.type) {
    case 'new_message':
      return {
        Icon: MessageCircle,
        tileClass: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
      };
    case 'order_update':
      return {
        Icon: Package,
        tileClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
      };
    case 'dispute_update':
      return {
        Icon: AlertTriangle,
        tileClass: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
      };
    case 'listing_approved':
      return {
        Icon: ShieldCheck,
        tileClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
      };
    case 'listing_rejected':
      return {
        Icon: XCircle,
        tileClass: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
      };
    case 'price_drop':
      return {
        Icon: TrendingDown,
        tileClass: 'bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300',
      };
    case 'product_engagement':
      return {
        Icon: Heart,
        tileClass: 'bg-pink-100 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300',
      };
    case 'social_update':
      return {
        Icon: UserPlus,
        tileClass: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
      };
    case 'new_review':
      return {
        Icon: Star,
        tileClass: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
      };
    case 'report_update':
      return {
        Icon: ShieldAlert,
        tileClass: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
      };
    case 'support_reply':
      return {
        Icon: LifeBuoy,
        tileClass: 'bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300',
      };
    case 'verification_update':
      return {
        Icon: Sparkles,
        tileClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
      };
    default:
      return {
        Icon: Bell,
        tileClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
      };
  }
}

export const NotificationsModule: React.FC<NotificationsModuleProps> = ({
  onViewProfile,
  onOpenChat,
  onOpenUpgrade,
  onOpenSettings,
  compactHeader = false,
}) => {
  const {
    notifications,
    userPublic,
    subscriptionPlans,
    markNotificationRead,
    markAllNotificationsRead,
    openSupportCenter,
    isFeatureEnabled,
    language,
  } = useBikay();

  const [activeGroup, setActiveGroup] = useState<NotificationGroupId>('all');
  const [unreadOnly, setUnreadOnly] = useState(false);

  const supportEnabled = isFeatureEnabled('support_help_center');
  const hasPaidVisitAlerts = useMemo(
    () => isUserPaidForProfileVisitAlerts(userPublic, subscriptionPlans),
    [userPublic, subscriptionPlans]
  );

  const unreadCounts = useMemo(
    () => getUnreadCountsByGroup(notifications),
    [notifications]
  );

  const totalVisitCount = useMemo(
    () => notifications.filter((n) => isProfileVisitNotification(n)).length,
    [notifications]
  );

  const filteredItems = useMemo(() => {
    const base = filterNotificationsByGroup(notifications, activeGroup, unreadOnly);
    // Gate viewing individual visit alerts strictly behind paid plans
    if (!hasPaidVisitAlerts && activeGroup === 'visits') {
      return [];
    }
    return base;
  }, [notifications, activeGroup, unreadOnly, hasPaidVisitAlerts]);

  const dateBuckets = useMemo(
    () => groupNotificationsByDate(filteredItems),
    [filteredItems]
  );

  const handleOpenNotification = (n: NotificationItem) => {
    void markNotificationRead(n.id);
    const visitorUid = extractProfileVisitTargetUid(n);
    if (visitorUid && hasPaidVisitAlerts && onViewProfile) {
      const guessedName = n.body.replace(/\s+viewed your profile.*$/i, '').trim() || undefined;
      onViewProfile({ userId: visitorUid, displayName: guessedName });
      return;
    }
    if (n.linkTarget === 'messages' && onOpenChat) {
      onOpenChat();
      return;
    }
    if (n.linkTarget === 'support' && supportEnabled) {
      openSupportCenter({ initialTab: 'tickets', pageContext: 'notifications' });
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Header row with icon-only utility actions */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0D4A47]/10 dark:bg-emerald-950/50 shrink-0">
            <Bell className="h-4 w-4 bk-primary-text" />
          </div>
          <div className="min-w-0">
            <h2
              className={`font-display font-bold text-slate-900 dark:text-white truncate ${
                compactHeader ? 'text-sm sm:text-base' : 'text-base sm:text-lg'
              }`}
            >
              Notifications
              {unreadCounts.all > 0 && (
                <span className="ml-1.5 font-mono-tabular text-xs font-bold bk-accent-text">
                  ({unreadCounts.all})
                </span>
              )}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setUnreadOnly((v) => !v)}
            aria-label={unreadOnly ? 'Show all notifications' : 'Filter unread only'}
            title={unreadOnly ? 'Showing unread only' : 'Unread only'}
            className={`bk-control inline-flex h-9 w-9 items-center justify-center border cursor-pointer transition-colors ${
              unreadOnly
                ? 'bk-btn-primary border-transparent'
                : 'border-slate-200 dark:border-slate-700 bk-surface text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={unreadCounts.all === 0}
            onClick={() => void markAllNotificationsRead()}
            aria-label="Mark all notifications read"
            title="Mark all read"
            className="bk-control inline-flex h-9 w-9 items-center justify-center border border-slate-200 dark:border-slate-700 bk-surface bk-primary-text hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer transition-colors"
          >
            <CheckCheck className="h-4 w-4" />
          </button>

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Notification preferences"
              title="Notification preferences"
              className="bk-control inline-flex h-9 w-9 items-center justify-center border border-slate-200 dark:border-slate-700 bk-surface text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
            >
              <Bell className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Icon-first Category Strip */}
      <div
        role="tablist"
        aria-label="Notification categories"
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
      >
        {GROUP_TABS.map((tab) => {
          const IconComp = tab.icon;
          const active = activeGroup === tab.id;
          const count = unreadCounts[tab.id];
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={`${tab.label}${count > 0 ? ` (${count} unread)` : ''}`}
              title={tab.paid ? `${tab.label} (Paid)` : tab.label}
              onClick={() => setActiveGroup(tab.id)}
              className={`relative inline-flex items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[38px] ${
                active
                  ? 'bk-btn-primary border-transparent'
                  : 'border-slate-200 dark:border-slate-800 bk-surface text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
              }`}
            >
              <IconComp className="h-3.5 w-3.5 shrink-0" />
              <span className={active ? 'inline' : 'hidden sm:inline'}>{tab.label}</span>
              {tab.paid && !hasPaidVisitAlerts && (
                <Crown
                  className={`h-3 w-3 shrink-0 ${
                    active ? 'text-amber-300' : 'text-amber-500'
                  }`}
                />
              )}
              {count > 0 && (
                <span
                  className={`font-mono-tabular text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none ${
                    active
                      ? 'bg-white/25 text-white'
                      : 'bg-[#E8502A]/12 text-[#C93B1C] dark:text-[#FF8A6B]'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Paid Feature Banner: Profile Visit Alerts */}
      {(activeGroup === 'visits' || (activeGroup === 'all' && !hasPaidVisitAlerts)) && (
        <div
          className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
            hasPaidVisitAlerts
              ? 'border-violet-200 dark:border-violet-900/60 bg-violet-50/70 dark:bg-violet-950/25'
              : 'border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                hasPaidVisitAlerts
                  ? 'bg-violet-600 text-white'
                  : 'bg-amber-500 text-white'
              }`}
            >
              {hasPaidVisitAlerts ? <Eye className="h-5 w-5" /> : <Crown className="h-5 w-5" />}
            </div>
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                <span>Profile Visit Alerts</span>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                    hasPaidVisitAlerts
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                      : 'bg-amber-200/80 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200'
                  }`}
                >
                  {hasPaidVisitAlerts ? 'Active' : 'Paid'}
                </span>
              </p>
              <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300">
                {hasPaidVisitAlerts
                  ? `See who visits your profile in real time · ${totalVisitCount} recorded visit${totalVisitCount === 1 ? '' : 's'}.`
                  : 'Upgrade to Pro, Premium, or Gold to get instant alerts when buyers visit your profile.'}
              </p>
            </div>
          </div>
          {!hasPaidVisitAlerts && onOpenUpgrade && (
            <button
              type="button"
              onClick={onOpenUpgrade}
              className="bk-btn-accent inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer min-h-[38px] whitespace-nowrap shrink-0"
            >
              <Crown className="h-3.5 w-3.5" />
              <span>Upgrade</span>
            </button>
          )}
        </div>
      )}

      {/* Date-grouped Notification List */}
      {dateBuckets.length === 0 ? (
        <div className="bk-surface border border-slate-200 dark:border-slate-800 p-8 sm:p-10 text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bk-inset text-slate-400">
            {activeGroup === 'visits' ? (
              <Eye className="h-6 w-6" />
            ) : (
              <Bell className="h-6 w-6" />
            )}
          </div>
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {activeGroup === 'visits' && !hasPaidVisitAlerts
              ? 'Upgrade to unlock Profile Visit Alerts'
              : unreadOnly
              ? 'All caught up!'
              : 'No notifications yet'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {activeGroup === 'visits'
              ? 'Member visits appear here automatically with 24h anti-spam protection.'
              : 'Alerts for messages, orders, ads, followers, and safety updates appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {dateBuckets.map((bucket) => (
            <div key={bucket.label} className="space-y-2">
              <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {bucket.label}
              </p>
              <div className="space-y-2">
                {bucket.items.map((n) => {
                  const { Icon: ItemIcon, tileClass } = getNotificationIconConfig(n);
                  const isVisit = isProfileVisitNotification(n);
                  const tsMs = getNotificationTimeMs(n);
                  const relativeLabel = tsMs > 0 ? formatRelativeTime(tsMs, language) : '';
                  const lockedVisit = isVisit && !hasPaidVisitAlerts;

                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => (lockedVisit ? onOpenUpgrade?.() : handleOpenNotification(n))}
                      className={`w-full text-left flex items-start gap-3 rounded-2xl border p-3.5 cursor-pointer transition-colors ${
                        n.read
                          ? 'bk-surface border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          : 'bk-active-primary shadow-xs'
                      }`}
                    >
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tileClass}`}
                      >
                        <ItemIcon className="h-4.5 w-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="truncate text-xs sm:text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <span className="truncate">{n.title}</span>
                            {isVisit && (
                              <Crown className="h-3 w-3 text-amber-500 shrink-0" aria-label="Paid feature" />
                            )}
                          </h4>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {relativeLabel && (
                              <span className="font-mono-tabular text-[10px] text-slate-400 whitespace-nowrap">
                                {relativeLabel}
                              </span>
                            )}
                            {!n.read && (
                              <span
                                className="h-2 w-2 rounded-full bg-[#E8502A] shrink-0"
                                aria-label="Unread"
                              />
                            )}
                          </div>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                          {lockedVisit
                            ? 'A member visited your profile — upgrade to view who.'
                            : n.body}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
