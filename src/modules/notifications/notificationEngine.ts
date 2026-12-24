/**
 * @fileoverview Notification Categorization, Grouping, Priority, Badge & Paid Profile Visit Engine.
 */

import type {
  NotificationItem,
  NotificationType,
  SubscriptionPlan,
  UserPublic,
} from '../../types/marketplace';

export type NotificationGroupId =
  | 'all'
  | 'visits'
  | 'messages'
  | 'orders'
  | 'listings'
  | 'social'
  | 'safety'
  | 'account';

export interface NotificationTypeMeta {
  group: Exclude<NotificationGroupId, 'all'>;
  label: string;
  priority: 'high' | 'normal';
}

export const PROFILE_VISIT_LINK_PREFIX = 'profile_visit:';
const PROFILE_VISIT_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const PROFILE_VISIT_CACHE_KEY = 'bikay_profile_visit_alerts_v1';

export const NOTIFICATION_TYPE_META: Record<NotificationType, NotificationTypeMeta> = {
  order_update: { group: 'orders', label: 'Order Update', priority: 'high' },
  dispute_update: { group: 'orders', label: 'Dispute Update', priority: 'high' },
  new_message: { group: 'messages', label: 'New Message', priority: 'high' },
  listing_approved: { group: 'listings', label: 'Listing Approved', priority: 'normal' },
  listing_rejected: { group: 'listings', label: 'Listing Action Needed', priority: 'high' },
  price_drop: { group: 'listings', label: 'Price Drop', priority: 'normal' },
  product_engagement: { group: 'social', label: 'Listing Activity', priority: 'normal' },
  social_update: { group: 'social', label: 'Social Update', priority: 'normal' },
  new_review: { group: 'social', label: 'New Review', priority: 'normal' },
  report_update: { group: 'safety', label: 'Safety Report', priority: 'high' },
  support_reply: { group: 'safety', label: 'Support Reply', priority: 'high' },
  verification_update: { group: 'account', label: 'Verification', priority: 'high' },
};

/**
 * Identifies paid Profile Visit Alert notifications stored under the existing
 * Firestore-permitted `social_update` notification type.
 */
export function isProfileVisitNotification(item: Pick<NotificationItem, 'linkTarget' | 'title'>): boolean {
  if (item.linkTarget?.startsWith(PROFILE_VISIT_LINK_PREFIX)) return true;
  return item.title === 'New Profile Visit';
}

export function extractProfileVisitTargetUid(item: Pick<NotificationItem, 'linkTarget'>): string | null {
  if (!item.linkTarget?.startsWith(PROFILE_VISIT_LINK_PREFIX)) return null;
  const uid = item.linkTarget.slice(PROFILE_VISIT_LINK_PREFIX.length).trim();
  return uid || null;
}

export function resolveNotificationGroup(item: NotificationItem): Exclude<NotificationGroupId, 'all'> {
  if (isProfileVisitNotification(item)) return 'visits';
  return NOTIFICATION_TYPE_META[item.type]?.group || 'account';
}

/**
 * Checks whether a member holds an active paid subscription tier eligible
 * for real-time "Who Viewed My Profile" alerts.
 */
export function isUserPaidForProfileVisitAlerts(
  profile: Pick<UserPublic, 'subscriptionTier'> | null | undefined,
  plans: SubscriptionPlan[]
): boolean {
  const tier = (profile?.subscriptionTier || '').trim().toLowerCase();
  if (!tier || tier === 'free' || tier === 'starter' || tier === 'free_starter') {
    return false;
  }
  const matched = plans.find((p) => p.id.toLowerCase() === tier);
  if (matched) {
    return Number(matched.monthlyPriceUsd) > 0;
  }
  return ['pro', 'premium', 'gold', 'enterprise', 'business', 'vip'].some((k) =>
    tier.includes(k)
  );
}

/**
 * Prevents duplicate visit notifications when the same viewer revisits a profile
 * within a 24-hour window.
 */
export function shouldSendProfileVisitAlert(viewerUid: string, ownerUid: string): boolean {
  if (!viewerUid || !ownerUid || viewerUid === ownerUid) return false;
  const pairKey = `${viewerUid}:${ownerUid}`;
  const now = Date.now();
  try {
    const raw = window.localStorage.getItem(PROFILE_VISIT_CACHE_KEY);
    const parsed: Record<string, number> = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const lastSentAt = Number(parsed[pairKey] || 0);
    if (lastSentAt > 0 && now - lastSentAt < PROFILE_VISIT_COOLDOWN_MS) {
      return false;
    }
    const next: Record<string, number> = {};
    for (const [k, ts] of Object.entries(parsed)) {
      if (now - Number(ts) < PROFILE_VISIT_COOLDOWN_MS) {
        next[k] = Number(ts);
      }
    }
    next[pairKey] = now;
    window.localStorage.setItem(PROFILE_VISIT_CACHE_KEY, JSON.stringify(next));
    return true;
  } catch {
    return true;
  }
}

export interface NotificationDateBucket {
  label: 'Today' | 'Yesterday' | 'This Week' | 'Earlier';
  items: NotificationItem[];
}

export function getNotificationTimeMs(item: NotificationItem): number {
  const raw = item.createdAt;
  if (typeof raw === 'number') return raw;
  if (typeof raw === 'string') return Date.parse(raw) || 0;
  if (raw && typeof raw === 'object') {
    const ts = raw as { toMillis?: () => number; seconds?: number };
    if (typeof ts.toMillis === 'function') return ts.toMillis();
    if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  }
  return 0;
}

export function filterNotificationsByGroup(
  items: NotificationItem[],
  group: NotificationGroupId,
  unreadOnly = false
): NotificationItem[] {
  return items.filter((item) => {
    if (unreadOnly && item.read) return false;
    if (group === 'all') return true;
    return resolveNotificationGroup(item) === group;
  });
}

export function getUnreadCountsByGroup(
  items: NotificationItem[]
): Record<NotificationGroupId, number> {
  const counts: Record<NotificationGroupId, number> = {
    all: 0,
    visits: 0,
    messages: 0,
    orders: 0,
    listings: 0,
    social: 0,
    safety: 0,
    account: 0,
  };
  for (const item of items) {
    if (item.read) continue;
    counts.all += 1;
    counts[resolveNotificationGroup(item)] += 1;
  }
  return counts;
}

export function groupNotificationsByDate(
  items: NotificationItem[],
  nowMs = Date.now()
): NotificationDateBucket[] {
  const sorted = [...items].sort((a, b) => getNotificationTimeMs(b) - getNotificationTimeMs(a));
  const now = new Date(nowMs);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86_400_000;
  const startOfWeek = startOfToday - 6 * 86_400_000;

  const buckets: Record<NotificationDateBucket['label'], NotificationItem[]> = {
    Today: [],
    Yesterday: [],
    'This Week': [],
    Earlier: [],
  };

  for (const item of sorted) {
    const ms = getNotificationTimeMs(item);
    if (ms >= startOfToday) buckets.Today.push(item);
    else if (ms >= startOfYesterday) buckets.Yesterday.push(item);
    else if (ms >= startOfWeek) buckets['This Week'].push(item);
    else buckets.Earlier.push(item);
  }

  return (['Today', 'Yesterday', 'This Week', 'Earlier'] as const)
    .filter((label) => buckets[label].length > 0)
    .map((label) => ({ label, items: buckets[label] }));
}
