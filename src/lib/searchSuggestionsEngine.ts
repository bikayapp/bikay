import { CATEGORY_CATALOG, getSubcategoriesForCategory } from '../data/categories';
import { detectCategoryFromText } from './quickPostHelper';
import {
  COUNTRY_MARKET_CATALOGS,
  getCountryQuickShortcuts,
  type CountryBrandEntry,
} from '../data/countryMarketPresets';
import { resolveBrandIconKey } from '../components/BrandBadgeIcon';
import type {
  AISearchAssistResult,
  Listing,
  ListingCategory,
  MarketplaceVertical,
} from '../types/marketplace';

export interface SearchSuggestionItem {
  id: string;
  text: string;
  type: 'correction' | 'autocomplete' | 'brand' | 'model' | 'category' | 'listing' | 'trending';
  subLabel?: string;
  brandIconKey?: string;
  brandColor?: string;
  categoryTarget?: ListingCategory;
  verticalTarget?: MarketplaceVertical;
}

export interface LocalSearchIntelligence {
  correctedQuery: string;
  didYouMean: boolean;
  inferredCategory: ListingCategory | 'All';
  inferredVertical?: MarketplaceVertical;
  maxPriceHint: number | null;
  keywords: string[];
  inlineCompletion: string;
}

const COMMON_TYPO_MAP: Record<string, string> = {
  // Smartphones & Computers
  ifone: 'iPhone',
  iphonee: 'iPhone',
  iphon: 'iPhone',
  iphne: 'iPhone',
  aple: 'Apple',
  appel: 'Apple',
  samsng: 'Samsung',
  samung: 'Samsung',
  samsun: 'Samsung',
  sumsung: 'Samsung',
  galxy: 'Galaxy',
  galaxyy: 'Galaxy',
  xiami: 'Xiaomi',
  xaomi: 'Xiaomi',
  xiomi: 'Xiaomi',
  redme: 'Redmi',
  redmii: 'Redmi',
  infnx: 'Infinix',
  infinx: 'Infinix',
  infenix: 'Infinix',
  tekno: 'Tecno',
  tcno: 'Tecno',
  vivoo: 'Vivo',
  opoo: 'Oppo',
  onepls: 'OnePlus',
  pixl: 'Pixel',
  lapotp: 'Laptop',
  labtop: 'Laptop',
  laptp: 'Laptop',
  macbok: 'MacBook',
  mackbook: 'MacBook',
  playstaton: 'PlayStation',
  playstaion: 'PlayStation',
  ps55: 'PS5',
  // Bikes, EV Scooters & Cars
  hnda: 'Honda',
  hodna: 'Honda',
  honnda: 'Honda',
  yamha: 'Yamaha',
  yammaha: 'Yamaha',
  suzki: 'Suzuki',
  suzukii: 'Suzuki',
  yadia: 'Yadea',
  yadaa: 'Yadea',
  yadeaa: 'Yadea',
  jolt: 'Jolta',
  joltaa: 'Jolta',
  evee: 'Evee',
  vlectra: 'Vlektra',
  scoty: 'Scooty',
  scoti: 'Scooty',
  scooti: 'Scooty',
  skoty: 'Scooty',
  scoter: 'Scooter',
  motercycle: 'Motorcycle',
  motorcyle: 'Motorcycle',
  motorbik: 'Motorbike',
  moterbike: 'Motorbike',
  bick: 'Bike',
  byke: 'Bike',
  bycle: 'Bicycle',
  baiskal: 'Bicycle',
  toyta: 'Toyota',
  toyot: 'Toyota',
  toyouta: 'Toyota',
  corola: 'Corolla',
  corrola: 'Corolla',
  civc: 'Civic',
  ciivc: 'Civic',
  alots: 'Alto',
  altoo: 'Alto',
  cults: 'Cultus',
  hyndai: 'Hyundai',
  hundai: 'Hyundai',
  hyundia: 'Hyundai',
  kiaa: 'Kia',
  sportge: 'Sportage',
  fortner: 'Fortuner',
  hlux: 'Hilux',
  revoo: 'Revo',
  tesal: 'Tesla',
  bydd: 'BYD',
  electrc: 'Electric',
  eletric: 'Electric',
  electrik: 'Electric',
  hybrd: 'Hybrid',
  // Appliances, Solar & Electronics
  soler: 'Solar',
  solor: 'Solar',
  solarr: 'Solar',
  inverx: 'Inverex',
  invrex: 'Inverex',
  invrter: 'Inverter',
  inveter: 'Inverter',
  battry: 'Battery',
  batery: 'Battery',
  lithum: 'Lithium',
  haer: 'Haier',
  haire: 'Haier',
  dawlanc: 'Dawlance',
  dawlnce: 'Dawlance',
  fridg: 'Fridge',
  refrigrator: 'Refrigerator',
  refregirator: 'Refrigerator',
  conditoner: 'Conditioner',
  wasing: 'Washing',
  camra: 'Camera',
  camara: 'Camera',
  // Real Estate, Fashion & General
  apartmnt: 'Apartment',
  apratment: 'Apartment',
  flatt: 'Flat',
  houe: 'House',
  hous: 'House',
  marlaa: 'Marla',
  kenal: 'Kanal',
  bahra: 'Bahria',
  furnitur: 'Furniture',
  furnicher: 'Furniture',
  sofaa: 'Sofa',
  kitchan: 'Kitchen',
  khadi: 'Khaadi',
  sapphir: 'Sapphire',
  sneeker: 'Sneakers',
  snikers: 'Sneakers',
  watche: 'Watch',
  perfuem: 'Perfume',
  trctor: 'Tractor',
  trector: 'Tractor',
  massey: 'Massey',
};

interface VocabularyToken {
  canonical: string;
  lower: string;
  brandIconKey?: string;
  category?: ListingCategory;
  vertical?: MarketplaceVertical;
}

function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 3) return 99;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + cost);
      }
      dp[i][j] = val;
    }
  }
  return dp[m][n];
}

function getCountryVocabulary(countryCode: string, listings: Listing[]) {
  const code = (countryCode || '').toUpperCase();
  const catalog = COUNTRY_MARKET_CATALOGS[code];
  const entries: {
    text: string;
    type: SearchSuggestionItem['type'];
    subLabel: string;
    brandIconKey?: string;
    brandColor?: string;
    categoryTarget?: ListingCategory;
    verticalTarget?: MarketplaceVertical;
  }[] = [];

  const tokensMap = new Map<string, VocabularyToken>();
  const addVocabWord = (
    word: string,
    extra?: { brandIconKey?: string; category?: ListingCategory; vertical?: MarketplaceVertical }
  ) => {
    const clean = word.trim();
    if (clean.length < 3 || /^\d+$/.test(clean)) return;
    const low = clean.toLowerCase();
    if (!tokensMap.has(low)) {
      tokensMap.set(low, { canonical: clean, lower: low, ...extra });
    }
  };

  const registerBrandEntry = (
    b: CountryBrandEntry,
    category: ListingCategory,
    vertical: MarketplaceVertical
  ) => {
    const brandShort = (b.shortName || b.name).split('/')[0].trim();
    const iconKey = resolveBrandIconKey(b.iconKey, brandShort);
    if (brandShort) {
      entries.push({
        text: brandShort,
        type: 'brand',
        subLabel: b.easyHint ? `${category} · ${b.easyHint}` : category,
        brandIconKey: iconKey,
        brandColor: b.brandColor,
        categoryTarget: category,
        verticalTarget: vertical,
      });
      brandShort.split(/[\s/]+/).forEach((w) => addVocabWord(w, { brandIconKey: iconKey, category, vertical }));
    }
    for (const model of b.popularModels) {
      const fullModel = model.toLowerCase().includes(brandShort.toLowerCase())
        ? model
        : `${brandShort} ${model}`;
      entries.push({
        text: fullModel,
        type: 'model',
        subLabel: `${category} Model`,
        brandIconKey: iconKey,
        brandColor: b.brandColor,
        categoryTarget: category,
        verticalTarget: vertical,
      });
      fullModel.split(/[\s/]+/).forEach((w) => addVocabWord(w, { brandIconKey: iconKey, category, vertical }));
    }
  };

  if (catalog) {
    for (const [catKey, preset] of Object.entries(catalog.categoryPresets)) {
      if (!preset) continue;
      const cat = catKey as ListingCategory;
      const meta = CATEGORY_CATALOG.find((c) => c.category === cat);
      const vert: MarketplaceVertical = meta?.vertical || 'products';
      for (const b of preset.brands) {
        registerBrandEntry(b, cat, vert);
      }
    }
  }

  for (const meta of CATEGORY_CATALOG) {
    entries.push({
      text: meta.category,
      type: 'category',
      subLabel: meta.shortDesc,
      categoryTarget: meta.category,
      verticalTarget: meta.vertical,
    });
    meta.category.split(/[\s&,]+/).forEach((w) => addVocabWord(w, { category: meta.category, vertical: meta.vertical }));
    for (const sub of getSubcategoriesForCategory(meta.category)) {
      sub.split(/[\s/(),]+/).forEach((w) => addVocabWord(w, { category: meta.category, vertical: meta.vertical }));
    }
  }

  for (const item of listings) {
    if (item.makeModel) {
      item.makeModel.split(/\s+/).forEach((w) => addVocabWord(w, { category: item.category, vertical: item.vertical }));
    }
    item.title
      .split(/[\s·,|/-]+/)
      .slice(0, 6)
      .forEach((w) => addVocabWord(w, { category: item.category, vertical: item.vertical }));
  }

  return { entries, tokens: Array.from(tokensMap.values()) };
}

export function extractBudgetCeiling(query: string): number | null {
  const q = query.toLowerCase();
  const match = q.match(/(?:under|below|less\s+than|max|upto|up\s+to|<)\s*([\d.,]+)\s*(k|lac|lakh|cr|crore|m)?/i);
  if (!match) return null;
  const rawNum = Number(match[1].replace(/,/g, ''));
  if (!Number.isFinite(rawNum) || rawNum <= 0) return null;
  const unit = (match[2] || '').toLowerCase();
  if (unit === 'k') return Math.round(rawNum * 1000);
  if (unit === 'lac' || unit === 'lakh') return Math.round(rawNum * 100000);
  if (unit === 'cr' || unit === 'crore') return Math.round(rawNum * 10000000);
  if (unit === 'm') return Math.round(rawNum * 1000000);
  return Math.round(rawNum);
}

/**
 * Instant client-side Auto-Correct, Category Inference & Budget Parser.
 * Works synchronously on every keystroke (<2ms) even without AI keys or internet latency.
 */
export function analyzeSearchQueryLocally(
  query: string,
  countryCode: string,
  listings: Listing[],
  activeVertical: MarketplaceVertical
): LocalSearchIntelligence {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      correctedQuery: '',
      didYouMean: false,
      inferredCategory: 'All',
      maxPriceHint: null,
      keywords: [],
      inlineCompletion: '',
    };
  }

  const { entries, tokens } = getCountryVocabulary(countryCode, listings);
  const words = trimmed.split(/\s+/);
  let changed = false;

  const correctedWords = words.map((rawWord) => {
    const clean = rawWord.replace(/[^a-zA-Z0-9-]/g, '');
    const low = clean.toLowerCase();
    if (low.length < 3 || /^\d+$/.test(low)) return rawWord;

    // 1. Direct typo dictionary match
    if (COMMON_TYPO_MAP[low]) {
      changed = true;
      return COMMON_TYPO_MAP[low];
    }

    // 2. Skip if word already exists accurately in marketplace vocabulary
    if (tokens.some((t) => t.lower === low)) {
      return rawWord;
    }

    // 3. Fuzzy edit-distance match against country brands/models/categories
    if (low.length >= 4) {
      let bestMatch: VocabularyToken | null = null;
      let bestDist = 3;
      const maxAllowed = low.length <= 5 ? 1 : 2;
      for (const tok of tokens) {
        if (Math.abs(tok.lower.length - low.length) > maxAllowed) continue;
        // Require matching first character for short words so we don't over-correct valid terms
        if (low.length <= 5 && tok.lower[0] !== low[0]) continue;
        const dist = damerauLevenshtein(low, tok.lower);
        if (dist > 0 && dist <= maxAllowed && dist < bestDist) {
          bestDist = dist;
          bestMatch = tok;
        }
      }
      if (bestMatch) {
        changed = true;
        return bestMatch.canonical;
      }
    }

    return rawWord;
  });

  const correctedQuery = correctedWords.join(' ');
  const qLower = correctedQuery.toLowerCase();

  // Infer category + vertical
  const detectedCat = detectCategoryFromText(correctedQuery, ['products', 'real_estate', 'auto']);
  let inferredCategory: ListingCategory | 'All' = detectedCat?.category || 'All';
  let inferredVertical: MarketplaceVertical | undefined = detectedCat?.vertical;

  if (inferredCategory === 'All') {
    const matchedBrandOrModel = entries.find(
      (e) =>
        (e.type === 'brand' || e.type === 'model') &&
        e.categoryTarget &&
        (e.text.toLowerCase() === qLower || qLower.includes(e.text.toLowerCase()))
    );
    if (matchedBrandOrModel?.categoryTarget) {
      inferredCategory = matchedBrandOrModel.categoryTarget;
      inferredVertical = matchedBrandOrModel.verticalTarget;
    }
  }

  // Inline prefix autocomplete
  let inlineCompletion = '';
  const targetForPrefix = trimmed.toLowerCase();
  if (targetForPrefix.length >= 2) {
    const prefixEntry =
      entries.find(
        (e) =>
          (e.verticalTarget === activeVertical || !e.verticalTarget) &&
          e.text.toLowerCase().startsWith(targetForPrefix) &&
          e.text.toLowerCase() !== targetForPrefix
      ) ||
      entries.find(
        (e) =>
          e.text.toLowerCase().startsWith(targetForPrefix) &&
          e.text.toLowerCase() !== targetForPrefix
      );
    if (prefixEntry) {
      inlineCompletion = `${trimmed}${prefixEntry.text.slice(trimmed.length)}`;
    }
  }

  const keywords = Array.from(
    new Set(
      correctedWords
        .map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, ''))
        .filter((w) => w.length >= 2 && !['under', 'below', 'for', 'and', 'with', 'near', 'the'].includes(w))
    )
  ).slice(0, 6);

  return {
    correctedQuery,
    didYouMean: changed && correctedQuery.toLowerCase() !== trimmed.toLowerCase(),
    inferredCategory,
    inferredVertical,
    maxPriceHint: extractBudgetCeiling(correctedQuery),
    keywords,
    inlineCompletion,
  };
}

/**
 * Builds rich, categorized Auto-Suggestions (brands + icons, models, categories, auto-corrections, and live items).
 */
export function buildInstantSearchSuggestions(params: {
  query: string;
  countryCode: string;
  activeVertical: MarketplaceVertical;
  listings: Listing[];
  localIntel: LocalSearchIntelligence;
  aiAssist: AISearchAssistResult | null;
}): SearchSuggestionItem[] {
  const { query, countryCode, activeVertical, listings, localIntel, aiAssist } = params;
  const trimmed = query.trim();
  const qLower = trimmed.toLowerCase();
  const correctedLower = (aiAssist?.correctedQuery || localIntel.correctedQuery || trimmed).toLowerCase();

  const { entries } = getCountryVocabulary(countryCode, listings);
  const seen = new Set<string>();
  const results: SearchSuggestionItem[] = [];

  const pushUnique = (item: SearchSuggestionItem) => {
    const key = item.text.trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    results.push(item);
  };

  // Empty query -> Show country shortcuts + top trending items
  if (!trimmed) {
    const shortcuts = getCountryQuickShortcuts(countryCode);
    for (const sc of shortcuts.slice(0, 4)) {
      pushUnique({
        id: `sc_${sc.id}`,
        text: sc.label.split('(')[0].split('/')[0].trim(),
        type: 'trending',
        subLabel: `${sc.easySub} · ${sc.category}`,
        brandIconKey: sc.iconKey,
        brandColor: sc.color,
        categoryTarget: sc.category,
        verticalTarget: sc.vertical,
      });
    }
    listings
      .filter((l) => l.vertical === activeVertical && l.countryCode === countryCode)
      .slice(0, 3)
      .forEach((l) => {
        pushUnique({
          id: `live_${l.id}`,
          text: l.title.split('·')[0].trim().slice(0, 46),
          type: 'listing',
          subLabel: `${l.category} · ${l.city}`,
          categoryTarget: l.category,
          verticalTarget: l.vertical,
        });
      });
    return results.slice(0, 7);
  }

  // 1. Auto-correction top chip if typo detected
  const effectiveCorrection =
    aiAssist?.didYouMean && aiAssist.correctedQuery
      ? aiAssist.correctedQuery
      : localIntel.didYouMean
      ? localIntel.correctedQuery
      : '';

  if (effectiveCorrection && effectiveCorrection.toLowerCase() !== qLower) {
    pushUnique({
      id: 'autocorrect_top',
      text: effectiveCorrection,
      type: 'correction',
      subLabel:
        localIntel.inferredCategory !== 'All'
          ? `Auto-corrected · ${localIntel.inferredCategory}`
          : 'Auto-corrected spelling',
      categoryTarget: localIntel.inferredCategory !== 'All' ? localIntel.inferredCategory : undefined,
      verticalTarget: localIntel.inferredVertical,
    });
  }

  // 2. AI autocomplete phrases if present
  if (aiAssist?.autocompleteSuggestions?.length) {
    for (const sug of aiAssist.autocompleteSuggestions.slice(0, 3)) {
      pushUnique({
        id: `ai_${sug}`,
        text: sug,
        type: 'autocomplete',
        subLabel:
          aiAssist.inferredCategory && aiAssist.inferredCategory !== 'All'
            ? aiAssist.inferredCategory
            : 'Smart suggestion',
      });
    }
  }

  // 3. Matching brands, models, and categories (prefix matches first, then substring matches)
  const needles = correctedLower !== qLower ? [qLower, correctedLower] : [qLower];
  const scoredEntries = entries
    .map((e) => {
      const low = e.text.toLowerCase();
      let score = 0;
      for (const n of needles) {
        if (low === n) score = Math.max(score, 100);
        else if (low.startsWith(n)) score = Math.max(score, 85);
        else if (low.includes(` ${n}`)) score = Math.max(score, 70);
        else if (low.includes(n)) score = Math.max(score, 50);
      }
      if (score > 0 && e.verticalTarget === activeVertical) score += 12;
      if (score > 0 && e.type === 'model') score += 5;
      if (score > 0 && e.type === 'brand') score += 3;
      return { e, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  for (const { e } of scoredEntries.slice(0, 6)) {
    pushUnique({
      id: `cat_${e.type}_${e.text}`,
      text: e.text,
      type: e.type,
      subLabel: e.subLabel,
      brandIconKey: e.brandIconKey,
      brandColor: e.brandColor,
      categoryTarget: e.categoryTarget,
      verticalTarget: e.verticalTarget,
    });
  }

  // 4. Live listing matches in country
  listings
    .filter((item) => item.countryCode === countryCode)
    .filter((item) => {
      const titleLow = item.title.toLowerCase();
      const mmLow = (item.makeModel || '').toLowerCase();
      return needles.some((n) => titleLow.includes(n) || mmLow.includes(n));
    })
    .slice(0, 4)
    .forEach((item) => {
      pushUnique({
        id: `item_${item.id}`,
        text: item.title.split('·')[0].trim().slice(0, 50),
        type: 'listing',
        subLabel: `${item.category} · ${item.city}`,
        brandIconKey: item.makeModel ? resolveBrandIconKey(undefined, item.makeModel) : undefined,
        categoryTarget: item.category,
        verticalTarget: item.vertical,
      });
    });

  return results.slice(0, 8);
}
