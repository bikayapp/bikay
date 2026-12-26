import type { Listing } from '../types/marketplace';

export interface ScoredListingEntry {
  item: Listing;
  distanceKm: number;
}

export interface UserFeedSignals {
  recentSearches: string[];
  savedListingIds: string[];
  favoriteListingIds: string[];
  recentlyViewedIds: string[];
  followedSellerIds: string[];
  allListings: Listing[];
}

export interface SmartDiscoverySection {
  id: 'latest_popular' | 'search_interest' | 'recommended' | 'other';
  entries: ScoredListingEntry[];
  matchedTerms: string[];
  personalizedCount: number;
}

export interface SmartDiscoveryResult {
  latestPopular: ScoredListingEntry[];
  searchInterested: ScoredListingEntry[];
  recommended: ScoredListingEntry[];
  other: ScoredListingEntry[];
  matchedSearchTerms: string[];
  hasSearchSignals: boolean;
  hasPersonalSignals: boolean;
  orderedFlat: ScoredListingEntry[];
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'for', 'and', 'or', 'in', 'on', 'at', 'to', 'of', 'with', 'by', 'is',
  'buy', 'sell', 'sale', 'new', 'used', 'best', 'cheap', 'price', 'near', 'me', 'good',
]);

const DAY_MS = 24 * 60 * 60 * 1000;

export function getListingCreatedMs(ts: unknown): number {
  if (typeof ts === 'number' && Number.isFinite(ts)) return ts;
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (ts && typeof ts === 'object') {
    if ('toMillis' in ts && typeof (ts as { toMillis?: unknown }).toMillis === 'function') {
      try {
        const ms = (ts as { toMillis: () => number }).toMillis();
        return Number.isFinite(ms) ? ms : 0;
      } catch {
        return 0;
      }
    }
    if ('seconds' in ts && typeof (ts as { seconds?: unknown }).seconds === 'number') {
      return (ts as { seconds: number }).seconds * 1000;
    }
  }
  return 0;
}

export function hasActiveBoost(item: Listing, now = Date.now()): boolean {
  if (!item.boostTier || item.boostTier === 'none') return false;
  if (item.boostExpiresAt && item.boostExpiresAt <= now) return false;
  return true;
}

export function getBoostWeight(item: Listing, now = Date.now()): number {
  if (!hasActiveBoost(item, now)) return 0;
  if (item.boostTier === 'spotlight_30d') return 3;
  if (item.boostTier === 'featured_7d') return 2;
  return 1;
}

export function computeFreshnessScore(item: Listing, now = Date.now()): number {
  const createdMs = getListingCreatedMs(item.createdAt);
  if (!createdMs || createdMs > now + DAY_MS) return 0;
  const ageDays = Math.max(0, (now - createdMs) / DAY_MS);
  if (ageDays <= 1) return 10;
  if (ageDays <= 3) return 8;
  if (ageDays <= 7) return 6;
  if (ageDays <= 14) return 4;
  if (ageDays <= 30) return 2;
  return Math.max(0, 1.5 - ageDays / 180);
}

export function computePopularityScore(item: Listing, now = Date.now()): number {
  const views = Math.max(0, item.viewsCount || 0);
  const viewsScore = Math.log10(views + 1) * 4.5;
  const boostScore = getBoostWeight(item, now) * 2.2;
  const mediaScore =
    (item.videoUrl ? 1.5 : 0) +
    (item.imageUrls && item.imageUrls.length >= 3 ? 1 : item.imageUrls?.length ? 0.5 : 0);
  const priceDropBonus =
    item.previousPrice && item.previousPrice > item.price ? 1.2 : 0;
  const verifiedBonus = item.sellerVerified ? 1.0 : 0;

  return viewsScore + boostScore + mediaScore + priceDropBonus + verifiedBonus;
}

export function computeLatestPopularScore(item: Listing, now = Date.now()): number {
  return computeFreshnessScore(item, now) * 1.15 + computePopularityScore(item, now);
}

function tokenizeQuery(raw: string): string[] {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff\s]+/g, ' ')
    .split(/\s+/)
    .map((tok) => tok.trim())
    .filter((tok) => tok.length >= 2 && !STOP_WORDS.has(tok));
}

function buildListingSearchText(item: Listing): {
  title: string;
  taxonomy: string;
  meta: string;
  desc: string;
} {
  return {
    title: [item.title, item.makeModel || ''].join(' ').toLowerCase(),
    taxonomy: [item.category, item.subcategory || '', ...(item.hashtags || []), ...(item.seoKeywords || [])]
      .join(' ')
      .toLowerCase(),
    meta: [item.storeName || '', item.sellerName || '', item.city, item.state, item.fuelType || '']
      .join(' ')
      .toLowerCase(),
    desc: (item.description || '').toLowerCase(),
  };
}

export function computeSearchInterestScore(
  item: Listing,
  recentSearches: string[]
): { score: number; matchedQuery: string | null } {
  const cleaned = recentSearches
    .map((s) => s.trim())
    .filter((s) => s.length >= 2)
    .slice(0, 10);

  if (cleaned.length === 0) return { score: 0, matchedQuery: null };

  const text = buildListingSearchText(item);
  let bestScore = 0;
  let bestQuery: string | null = null;
  let cumulative = 0;

  cleaned.forEach((rawQuery, idx) => {
    const qLower = rawQuery.toLowerCase();
    const recencyWeight = Math.max(0.45, 1 - idx * 0.08);
    let qScore = 0;

    if (text.title.includes(qLower)) {
      qScore += 12;
    } else if (text.taxonomy.includes(qLower)) {
      qScore += 9;
    } else if (text.meta.includes(qLower)) {
      qScore += 5;
    } else if (text.desc.includes(qLower)) {
      qScore += 3.5;
    }

    const tokens = tokenizeQuery(rawQuery);
    if (tokens.length > 0 && qScore < 12) {
      let tokenHits = 0;
      for (const tok of tokens) {
        if (text.title.includes(tok)) {
          qScore += 4;
          tokenHits += 1;
        } else if (text.taxonomy.includes(tok)) {
          qScore += 3;
          tokenHits += 1;
        } else if (text.meta.includes(tok)) {
          qScore += 1.5;
          tokenHits += 1;
        } else if (text.desc.includes(tok)) {
          qScore += 1;
          tokenHits += 1;
        }
      }
      if (tokenHits === tokens.length && tokens.length >= 2) {
        qScore += 3;
      }
    }

    const weighted = qScore * recencyWeight;
    if (weighted > 0) {
      cumulative += weighted * (weighted === bestScore ? 1 : 0.65);
      if (weighted > bestScore) {
        bestScore = weighted;
        bestQuery = rawQuery;
      }
    }
  });

  return {
    score: Math.round((bestScore + Math.min(4, cumulative * 0.2)) * 100) / 100,
    matchedQuery: bestQuery,
  };
}

interface UserAffinityProfile {
  categoryWeights: Map<string, number>;
  subcategoryWeights: Map<string, number>;
  verticalWeights: Map<string, number>;
  cityWeights: Map<string, number>;
  followedSellers: Set<string>;
  savedOrFavSellers: Set<string>;
  avgPriceByVertical: Map<string, number>;
  hasSignals: boolean;
}

function buildAffinityProfile(signals: UserFeedSignals): UserAffinityProfile {
  const byId = new Map<string, Listing>();
  for (const l of signals.allListings) {
    byId.set(l.id, l);
  }

  const categoryWeights = new Map<string, number>();
  const subcategoryWeights = new Map<string, number>();
  const verticalWeights = new Map<string, number>();
  const cityWeights = new Map<string, number>();
  const savedOrFavSellers = new Set<string>();
  const priceAccum = new Map<string, { sum: number; count: number }>();

  const bump = (map: Map<string, number>, key: string | undefined, weight: number) => {
    if (!key) return;
    map.set(key, (map.get(key) || 0) + weight);
  };

  const applyListing = (id: string, weight: number, markSeller: boolean) => {
    const item = byId.get(id);
    if (!item) return;
    bump(categoryWeights, item.category, weight);
    bump(subcategoryWeights, item.subcategory, weight * 1.25);
    bump(verticalWeights, item.vertical, weight * 0.7);
    bump(cityWeights, item.city, weight * 0.5);
    if (markSeller && item.sellerId) savedOrFavSellers.add(item.sellerId);
    if (item.price > 0) {
      const prev = priceAccum.get(item.vertical) || { sum: 0, count: 0 };
      priceAccum.set(item.vertical, { sum: prev.sum + item.price * weight, count: prev.count + weight });
    }
  };

  signals.favoriteListingIds.forEach((id) => applyListing(id, 3.0, true));
  signals.savedListingIds.forEach((id) => applyListing(id, 2.5, true));
  signals.recentlyViewedIds.slice(0, 20).forEach((id, idx) => {
    const decay = Math.max(0.5, 1.5 - idx * 0.05);
    applyListing(id, decay, false);
  });

  const avgPriceByVertical = new Map<string, number>();
  priceAccum.forEach((val, key) => {
    if (val.count > 0) avgPriceByVertical.set(key, val.sum / val.count);
  });

  const followedSellers = new Set(signals.followedSellerIds);
  const hasSignals =
    categoryWeights.size > 0 ||
    subcategoryWeights.size > 0 ||
    followedSellers.size > 0 ||
    savedOrFavSellers.size > 0;

  return {
    categoryWeights,
    subcategoryWeights,
    verticalWeights,
    cityWeights,
    followedSellers,
    savedOrFavSellers,
    avgPriceByVertical,
    hasSignals,
  };
}

function computeRecommendationScore(
  entry: ScoredListingEntry,
  affinity: UserAffinityProfile,
  now = Date.now()
): { score: number; isPersonalMatch: boolean } {
  const { item, distanceKm } = entry;
  let personal = 0;

  const catW = affinity.categoryWeights.get(item.category) || 0;
  const subW = item.subcategory ? affinity.subcategoryWeights.get(item.subcategory) || 0 : 0;
  const vertW = affinity.verticalWeights.get(item.vertical) || 0;
  const cityW = affinity.cityWeights.get(item.city) || 0;

  personal += Math.min(8, catW * 2.1);
  personal += Math.min(7, subW * 2.4);
  personal += Math.min(3, vertW * 0.8);
  personal += Math.min(2.5, cityW * 0.9);

  if (affinity.followedSellers.has(item.sellerId)) {
    personal += 7;
  } else if (affinity.savedOrFavSellers.has(item.sellerId)) {
    personal += 3;
  }

  const avgPrice = affinity.avgPriceByVertical.get(item.vertical);
  if (avgPrice && avgPrice > 0 && item.price > 0) {
    const ratio = item.price / avgPrice;
    if (ratio >= 0.45 && ratio <= 1.8) {
      personal += 2.0;
    }
  }

  const quality =
    (item.sellerVerified ? 3.0 : 0) +
    (item.listingMode === 'store_product' ? 1.8 : 0) +
    (item.previousPrice && item.previousPrice > item.price ? 2.2 : 0) +
    (item.videoUrl ? 1.2 : 0) +
    (item.imageUrls && item.imageUrls.length >= 2 ? 0.8 : 0) +
    getBoostWeight(item, now) * 1.4 +
    Math.min(3, Math.log10((item.viewsCount || 0) + 1) * 1.5);

  const proximityBonus = distanceKm <= 10 ? 2.0 : distanceKm <= 35 ? 1.2 : distanceKm <= 100 ? 0.6 : 0;
  const freshnessBonus = Math.min(2.5, computeFreshnessScore(item, now) * 0.25);

  return {
    score: personal + quality + proximityBonus + freshnessBonus,
    isPersonalMatch: personal >= 2.0,
  };
}

export function buildSmartDiscoverySections(
  entries: ScoredListingEntry[],
  signals: UserFeedSignals,
  options?: {
    maxLatestPopular?: number;
    maxSearch?: number;
    maxRecommended?: number;
  }
): SmartDiscoveryResult {
  const now = Date.now();
  const total = entries.length;

  // Keep sections balanced for both small and large catalogs so all tiers stay visible.
  const defaultLatest = total <= 8 ? 3 : total <= 14 ? 4 : 6;
  const defaultSearch = total <= 8 ? 3 : total <= 14 ? 4 : 6;
  const defaultRec = total <= 8 ? 3 : total <= 14 ? 4 : 6;

  const maxLatestPopular = options?.maxLatestPopular ?? defaultLatest;
  const maxSearch = options?.maxSearch ?? defaultSearch;
  const maxRecommended = options?.maxRecommended ?? defaultRec;

  const affinity = buildAffinityProfile(signals);
  const usedIds = new Set<string>();

  // 1) Latest & Popular
  const latestPopularCandidates = [...entries].sort((a, b) => {
    const scoreDiff = computeLatestPopularScore(b.item, now) - computeLatestPopularScore(a.item, now);
    if (Math.abs(scoreDiff) > 0.01) return scoreDiff;
    const tDiff = getListingCreatedMs(b.item.createdAt) - getListingCreatedMs(a.item.createdAt);
    if (tDiff !== 0) return tDiff;
    return a.distanceKm - b.distanceKm;
  });

  const latestPopular: ScoredListingEntry[] = [];
  for (const entry of latestPopularCandidates) {
    if (latestPopular.length >= maxLatestPopular) break;
    latestPopular.push(entry);
    usedIds.add(entry.item.id);
  }

  // 2) Interested Based on User Searches
  const searchScored: Array<{ entry: ScoredListingEntry; score: number; matchedQuery: string }> = [];
  const matchedCounts = new Map<string, number>();

  if (signals.recentSearches.length > 0) {
    for (const entry of entries) {
      if (usedIds.has(entry.item.id)) continue;
      const { score, matchedQuery } = computeSearchInterestScore(entry.item, signals.recentSearches);
      if (score >= 2.5 && matchedQuery) {
        searchScored.push({ entry, score, matchedQuery });
        matchedCounts.set(matchedQuery, (matchedCounts.get(matchedQuery) || 0) + 1);
      }
    }
    searchScored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return computeLatestPopularScore(b.entry.item, now) - computeLatestPopularScore(a.entry.item, now);
    });
  }

  const searchInterested: ScoredListingEntry[] = [];
  for (const candidate of searchScored) {
    if (searchInterested.length >= maxSearch) break;
    searchInterested.push(candidate.entry);
    usedIds.add(candidate.entry.item.id);
  }

  const matchedSearchTerms = Array.from(matchedCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([term]) => term)
    .slice(0, 3);

  // 3) Recommended For You
  const recCandidates = entries
    .filter((entry) => !usedIds.has(entry.item.id))
    .map((entry) => ({
      entry,
      ...computeRecommendationScore(entry, affinity, now),
    }))
    .sort((a, b) => {
      if (a.isPersonalMatch !== b.isPersonalMatch) return a.isPersonalMatch ? -1 : 1;
      if (b.score !== a.score) return b.score - a.score;
      return a.entry.distanceKm - b.entry.distanceKm;
    });

  const recommended: ScoredListingEntry[] = [];
  for (const candidate of recCandidates) {
    if (recommended.length >= maxRecommended) break;
    // Always surface high-trust recommended picks when enough items remain
    recommended.push(candidate.entry);
    usedIds.add(candidate.entry.item.id);
  }

  // 4) More to Explore / Other
  const other = entries
    .filter((entry) => !usedIds.has(entry.item.id))
    .sort((a, b) => {
      const boostDiff = getBoostWeight(b.item, now) - getBoostWeight(a.item, now);
      if (boostDiff !== 0) return boostDiff;
      const freshDiff = computeFreshnessScore(b.item, now) - computeFreshnessScore(a.item, now);
      if (Math.abs(freshDiff) > 0.5) return freshDiff;
      const distDiff = a.distanceKm - b.distanceKm;
      if (Math.abs(distDiff) > 1) return distDiff;
      return (b.item.sellerVerified ? 1 : 0) - (a.item.sellerVerified ? 1 : 0);
    });

  const orderedFlat = [...latestPopular, ...searchInterested, ...recommended, ...other];

  return {
    latestPopular,
    searchInterested,
    recommended,
    other,
    matchedSearchTerms,
    hasSearchSignals: searchInterested.length > 0,
    hasPersonalSignals: affinity.hasSignals,
    orderedFlat,
  };
}
