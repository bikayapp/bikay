/**
 * @fileoverview Enhanced Search Ranking, Dynamic Filter Chip & Query Intelligence Engine.
 */

import type { Listing } from '../../types/marketplace';
import { filterListingsByDynamicAttributes } from '../../lib/taxonomyEngine';

export type SearchSortMode = 'relevance' | 'newest' | 'price_asc' | 'price_desc' | 'most_viewed';

export interface ActiveFilterChip {
  id: string;
  label: string;
  value: string;
  kind: 'query' | 'hub' | 'category' | 'subcategory' | 'price' | 'dynamic';
}

export function normalizeSearchText(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[^\p{L}\p{N}\s.-]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function scoreListingRelevance(
  listing: Listing,
  query: string,
  preferredCity?: string,
  preferredCountry?: string
): number {
  const norm = normalizeSearchText(query);
  let score = 0;

  // Boost / trust signals
  if (listing.boostTier === 'spotlight_30d') score += 28;
  else if (listing.boostTier === 'featured_7d') score += 18;
  else if (listing.boostTier === 'urgent') score += 12;
  if (listing.sellerVerified) score += 8;

  // Local relevance signals
  if (preferredCountry && listing.countryCode?.toUpperCase() === preferredCountry.toUpperCase()) {
    score += 14;
  }
  if (preferredCity && listing.city?.toLowerCase() === preferredCity.toLowerCase()) {
    score += 10;
  }

  if (!norm) {
    return score + Math.min(20, Math.log10((listing.viewsCount || 0) + 1) * 6);
  }

  const title = normalizeSearchText(listing.title);
  const desc = normalizeSearchText(listing.description);
  const cat = normalizeSearchText(listing.category);
  const makeModel = normalizeSearchText(listing.makeModel || '');
  const attrs = normalizeSearchText(Object.values(listing.dynamicAttributes || {}).join(' '));
  const tokens = norm.split(' ').filter((t) => t.length >= 2);

  if (title === norm) score += 120;
  else if (title.startsWith(norm)) score += 80;
  else if (title.includes(norm)) score += 55;

  if (makeModel && makeModel.includes(norm)) score += 45;
  if (cat.includes(norm)) score += 25;

  for (const tok of tokens) {
    if (title.includes(tok)) score += 16;
    if (makeModel.includes(tok)) score += 12;
    if (attrs.includes(tok)) score += 10;
    if (cat.includes(tok)) score += 8;
    if (desc.includes(tok)) score += 4;
  }

  score += Math.min(15, Math.log10((listing.viewsCount || 0) + 1) * 4);
  return score;
}

function getListingTimeMs(listing: Listing): number {
  const raw = listing.createdAt;
  if (typeof raw === 'number') return raw;
  if (typeof raw === 'string') return Date.parse(raw) || 0;
  if (raw && typeof raw === 'object') {
    const ts = raw as { toMillis?: () => number; seconds?: number };
    if (typeof ts.toMillis === 'function') return ts.toMillis();
    if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  }
  return 0;
}

export function rankAndFilterSearchListings(
  listings: Listing[],
  opts: {
    query?: string;
    sort?: SearchSortMode;
    dynamicFilters?: Record<string, string | number | boolean>;
    minPrice?: number | null;
    maxPrice?: number | null;
    preferredCity?: string;
    preferredCountry?: string;
  }
): Listing[] {
  let pool = listings;

  if (typeof opts.minPrice === 'number' && Number.isFinite(opts.minPrice)) {
    pool = pool.filter((l) => l.price >= (opts.minPrice as number));
  }
  if (typeof opts.maxPrice === 'number' && Number.isFinite(opts.maxPrice)) {
    pool = pool.filter((l) => l.price <= (opts.maxPrice as number));
  }
  if (opts.dynamicFilters && Object.keys(opts.dynamicFilters).length > 0) {
    pool = filterListingsByDynamicAttributes(pool, opts.dynamicFilters);
  }

  const sortMode = opts.sort || 'relevance';
  const query = opts.query || '';

  return [...pool].sort((a, b) => {
    if (sortMode === 'price_asc') return a.price - b.price;
    if (sortMode === 'price_desc') return b.price - a.price;
    if (sortMode === 'newest') return getListingTimeMs(b) - getListingTimeMs(a);
    if (sortMode === 'most_viewed') return (b.viewsCount || 0) - (a.viewsCount || 0);
    return (
      scoreListingRelevance(b, query, opts.preferredCity, opts.preferredCountry) -
      scoreListingRelevance(a, query, opts.preferredCity, opts.preferredCountry)
    );
  });
}

export function extractActiveFilterChips(input: {
  query?: string;
  hubLabel?: string;
  categoryLabel?: string;
  subcategoryLabel?: string;
  minPrice?: number | null;
  maxPrice?: number | null;
  dynamicFilters?: Record<string, string | number | boolean>;
}): ActiveFilterChip[] {
  const chips: ActiveFilterChip[] = [];
  if (input.query?.trim()) {
    chips.push({ id: 'query', label: 'Search', value: input.query.trim(), kind: 'query' });
  }
  if (input.hubLabel) {
    chips.push({ id: 'hub', label: 'Hub', value: input.hubLabel, kind: 'hub' });
  }
  if (input.categoryLabel) {
    chips.push({ id: 'category', label: 'Category', value: input.categoryLabel, kind: 'category' });
  }
  if (input.subcategoryLabel) {
    chips.push({
      id: 'subcategory',
      label: 'Subcategory',
      value: input.subcategoryLabel,
      kind: 'subcategory',
    });
  }
  if (input.minPrice != null || input.maxPrice != null) {
    const range = `${input.minPrice ?? 0} – ${input.maxPrice ?? 'Any'}`;
    chips.push({ id: 'price', label: 'Price', value: range, kind: 'price' });
  }
  for (const [k, v] of Object.entries(input.dynamicFilters || {})) {
    if (v === '' || v === undefined || v === null) continue;
    chips.push({
      id: `dyn:${k}`,
      label: k.replace(/^f_/, '').replace(/_/g, ' '),
      value: typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v),
      kind: 'dynamic',
    });
  }
  return chips;
}
