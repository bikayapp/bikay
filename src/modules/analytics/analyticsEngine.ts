/**
 * @fileoverview Pure Marketplace & Seller Analytics Engine (real computed metrics only).
 */

import type { EscrowOrder, Listing, Review } from '../../types/marketplace';
import { computeSellerReviewSummary } from '../reviews/reviewEngine';

export interface SellerPerformanceMetrics {
  totalListings: number;
  activeListings: number;
  pendingListings: number;
  soldListings: number;
  totalViews: number;
  averagePrice: number;
  completedOrders: number;
  completedRevenue: number;
  conversionRatePercent: number;
  averageRating: number;
  reviewCount: number;
  topListings: Array<{ id: string; title: string; viewsCount: number; price: number }>;
}

export interface AdminMarketplaceInsights {
  totalListings: number;
  activeListings: number;
  pendingModeration: number;
  totalOrders: number;
  activeEscrowOrders: number;
  releasedOrders: number;
  disputedOrders: number;
  totalOrderVolume: number;
  totalUsers: number;
  byHub: Array<{ hubId: string; count: number }>;
  topCountries: Array<{ countryCode: string; count: number }>;
  topCategories: Array<{ category: string; count: number }>;
}

export function computeSellerPerformance(
  listings: Listing[],
  orders: EscrowOrder[],
  reviews: Review[],
  sellerId: string
): SellerPerformanceMetrics {
  const mine = listings.filter((l) => l.sellerId === sellerId);
  const myOrders = orders.filter((o) => o.sellerId === sellerId);

  let activeListings = 0;
  let pendingListings = 0;
  let soldListings = 0;
  let totalViews = 0;
  let priceSum = 0;

  for (const l of mine) {
    totalViews += Number(l.viewsCount) || 0;
    priceSum += Number(l.price) || 0;
    if (l.status === 'active') activeListings += 1;
    else if (l.status === 'pending_verification') pendingListings += 1;
    else if (l.status === 'sold') soldListings += 1;
  }

  const completed = myOrders.filter((o) => o.escrowStatus === 'released');
  const completedRevenue = completed.reduce((acc, o) => acc + (Number(o.totalAmount) || 0), 0);
  const conversionRatePercent =
    totalViews > 0 ? Math.round((myOrders.length / totalViews) * 1000) / 10 : 0;

  const reviewSummary = computeSellerReviewSummary(reviews, sellerId);

  const topListings = [...mine]
    .sort((a, b) => (Number(b.viewsCount) || 0) - (Number(a.viewsCount) || 0))
    .slice(0, 5)
    .map((l) => ({
      id: l.id,
      title: l.title,
      viewsCount: Number(l.viewsCount) || 0,
      price: Number(l.price) || 0,
    }));

  return {
    totalListings: mine.length,
    activeListings,
    pendingListings,
    soldListings,
    totalViews,
    averagePrice: mine.length > 0 ? Math.round((priceSum / mine.length) * 100) / 100 : 0,
    completedOrders: completed.length,
    completedRevenue: Math.round(completedRevenue * 100) / 100,
    conversionRatePercent,
    averageRating: reviewSummary.averageRating,
    reviewCount: reviewSummary.totalReviews,
    topListings,
  };
}

export function computeAdminMarketplaceInsights(
  listings: Listing[],
  orders: EscrowOrder[],
  totalUsers: number
): AdminMarketplaceInsights {
  const hubCounts = new Map<string, number>();
  const countryCounts = new Map<string, number>();
  const catCounts = new Map<string, number>();

  let activeListings = 0;
  let pendingModeration = 0;

  for (const l of listings) {
    if (l.status === 'active') activeListings += 1;
    if (l.status === 'pending_verification') pendingModeration += 1;
    const hub = l.hubId || `vertical_${l.vertical}`;
    hubCounts.set(hub, (hubCounts.get(hub) || 0) + 1);
    if (l.countryCode) {
      const code = l.countryCode.toUpperCase();
      countryCounts.set(code, (countryCounts.get(code) || 0) + 1);
    }
    if (l.category) {
      catCounts.set(l.category, (catCounts.get(l.category) || 0) + 1);
    }
  }

  let activeEscrowOrders = 0;
  let releasedOrders = 0;
  let disputedOrders = 0;
  let totalOrderVolume = 0;

  for (const o of orders) {
    totalOrderVolume += Number(o.totalAmount) || 0;
    if (o.escrowStatus === 'released') releasedOrders += 1;
    else if (o.escrowStatus !== 'refunded') activeEscrowOrders += 1;
    if (o.disputeStatus === 'open' || o.disputeStatus === 'under_review') disputedOrders += 1;
  }

  const sortDesc = <T extends { count: number }>(arr: T[]) => arr.sort((a, b) => b.count - a.count);

  return {
    totalListings: listings.length,
    activeListings,
    pendingModeration,
    totalOrders: orders.length,
    activeEscrowOrders,
    releasedOrders,
    disputedOrders,
    totalOrderVolume: Math.round(totalOrderVolume * 100) / 100,
    totalUsers,
    byHub: sortDesc(Array.from(hubCounts.entries()).map(([hubId, count]) => ({ hubId, count }))),
    topCountries: sortDesc(
      Array.from(countryCounts.entries()).map(([countryCode, count]) => ({ countryCode, count }))
    ).slice(0, 10),
    topCategories: sortDesc(
      Array.from(catCounts.entries()).map(([category, count]) => ({ category, count }))
    ).slice(0, 10),
  };
}
