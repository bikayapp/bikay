/**
 * @fileoverview Verified Buyer/Seller Reviews & Shop Reputation Engine.
 */

import type { EscrowOrder, Review } from '../../types/marketplace';

export type ReviewSortMode = 'newest' | 'highest' | 'lowest';
export type SellerReputationTier = 'New Seller' | 'Rising' | 'Trusted' | 'Top Rated';

export interface SellerReviewSummary {
  sellerId: string;
  totalReviews: number;
  averageRating: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, { count: number; percent: number }>;
  verifiedOrderCount: number;
  reputationTier: SellerReputationTier;
}

function getReviewTimeMs(review: Review): number {
  const raw = review.createdAt;
  if (typeof raw === 'number') return raw;
  if (typeof raw === 'string') return Date.parse(raw) || 0;
  if (raw && typeof raw === 'object') {
    const ts = raw as { toMillis?: () => number; seconds?: number };
    if (typeof ts.toMillis === 'function') return ts.toMillis();
    if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  }
  return 0;
}

export function computeSellerReviewSummary(
  reviews: Review[],
  sellerId: string
): SellerReviewSummary {
  const matched = reviews.filter((r) => r.sellerId === sellerId);
  const distribution: SellerReviewSummary['distribution'] = {
    1: { count: 0, percent: 0 },
    2: { count: 0, percent: 0 },
    3: { count: 0, percent: 0 },
    4: { count: 0, percent: 0 },
    5: { count: 0, percent: 0 },
  };

  let sum = 0;
  let verifiedOrderCount = 0;

  for (const r of matched) {
    const star = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 0))) as 1 | 2 | 3 | 4 | 5;
    sum += star;
    distribution[star].count += 1;
    if (r.orderId) verifiedOrderCount += 1;
  }

  const totalReviews = matched.length;
  const averageRating = totalReviews > 0 ? Math.round((sum / totalReviews) * 10) / 10 : 0;

  for (const star of [1, 2, 3, 4, 5] as const) {
    distribution[star].percent =
      totalReviews > 0 ? Math.round((distribution[star].count / totalReviews) * 100) : 0;
  }

  let reputationTier: SellerReputationTier = 'New Seller';
  if (totalReviews >= 15 && averageRating >= 4.6) reputationTier = 'Top Rated';
  else if (totalReviews >= 5 && averageRating >= 4.2) reputationTier = 'Trusted';
  else if (totalReviews >= 1 && averageRating >= 3.5) reputationTier = 'Rising';

  return {
    sellerId,
    totalReviews,
    averageRating,
    distribution,
    verifiedOrderCount,
    reputationTier,
  };
}

export function canBuyerReviewOrder(
  order: EscrowOrder,
  existingReviews: Review[],
  userId?: string
): { allowed: boolean; reason?: string } {
  if (!userId || order.buyerId !== userId) {
    return { allowed: false, reason: 'Only the buyer can review this order.' };
  }
  if (order.escrowStatus !== 'released' && order.escrowStatus !== 'meetup_confirmed') {
    return { allowed: false, reason: 'Reviews unlock after handover or payout release.' };
  }
  if (existingReviews.some((r) => r.orderId === order.id && r.reviewerId === userId)) {
    return { allowed: false, reason: 'You already submitted a review for this order.' };
  }
  return { allowed: true };
}

export function sortAndFilterReviews(
  reviews: Review[],
  opts?: { sort?: ReviewSortMode; minRating?: number | null }
): Review[] {
  const minRating = opts?.minRating ?? null;
  const filtered =
    typeof minRating === 'number'
      ? reviews.filter((r) => Number(r.rating) >= minRating)
      : reviews;
  const sort = opts?.sort || 'newest';
  return [...filtered].sort((a, b) => {
    if (sort === 'highest') return Number(b.rating) - Number(a.rating);
    if (sort === 'lowest') return Number(a.rating) - Number(b.rating);
    return getReviewTimeMs(b) - getReviewTimeMs(a);
  });
}
