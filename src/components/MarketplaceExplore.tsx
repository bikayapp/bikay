import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BellPlus,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Flag,
  History,
  LayoutGrid,
  Loader2,
  Map as MapIcon,
  MapPin,
  Moon,
  MoreVertical,
  Navigation,
  Pin,
  PinOff,
  RotateCcw,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  Tag,
  User,
  UserCheck,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import {
  getSubcategoriesForCategory,
  matchesSubcategoryFilter,
} from '../data/categories';
import { HERO_IMAGE_PATH } from '../data/catalogSeed';
import {
  calculateDistanceKm,
  convertCurrency,
  CURRENCIES,
  formatCurrency,
  LANGUAGES,
} from '../data/localization';
import { getWorldCountry } from '../data/worldLocations';
import { useBikay, type SavedSearchPreset } from '../context/BikayContext';
import {
  AUTO_CATEGORIES,
  getCategoriesForVertical,
  LISTING_CONDITIONS,
  REAL_ESTATE_CATEGORIES,
  type AISearchAssistResult,
  type CurrencyCode,
  type LanguageCode,
  type Listing,
  type ListingCategory,
  type ListingCondition,
  type ListingMode,
  type MarketplaceVertical,
  type ThemeIconChoice,
  type ThemeIconSlot,
} from '../types/marketplace';
import { DynamicAdZone } from './AdBannerSlot';
import { CascadingLocationSelector } from './CascadingLocationSelector';
import { MarketplaceClusterMap } from './GoogleMapLocation';
import { ListingVisual } from './ListingVisual';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemeIcon } from './ThemeIcon';
import { ToggleSwitch } from './ToggleSwitch';
import { VerificationTicksBadge } from './VerificationTicksBadge';

interface ProfileTargetHint {
  userId: string;
  username?: string;
  displayName?: string;
  verified?: boolean;
  countryCode?: string;
}

interface MarketplaceExploreProps {
  activeVertical: MarketplaceVertical;
  onChangeVertical: (vertical: MarketplaceVertical) => void;
  verifiedOnly: boolean;
  onToggleVerifiedOnly: () => void;
  compactMode: boolean;
  onToggleCompactMode: () => void;
  appliedSearchPreset?: SavedSearchPreset | null;
  onClearAppliedSearch?: () => void;
  onOpenSlideMenu: () => void;
  onSelectListing: (listing: Listing) => void;
  onOpenSell: (mode?: ListingMode, vertical?: MarketplaceVertical) => void;
  onViewProfile?: (target: ProfileTargetHint) => void;
  onOpenCreateAd?: (listing?: Listing) => void;
}

type SortOption = 'nearest' | 'newest' | 'price_asc' | 'price_desc';

const BUDGET_CAP_USD: Record<MarketplaceVertical, { max: number; step: number }> = {
  products: { max: 5000, step: 50 },
  auto: { max: 150000, step: 1500 },
  real_estate: { max: 2000000, step: 25000 },
};

const CATEGORY_ICON_CHOICE_MAP: Record<ListingCategory, ThemeIconChoice> = {
  Electronics: 'smartphone',
  'Mobile Phones & Tablets': 'smartphone',
  'Computers & Gaming': 'laptop',
  'Home & Living': 'sofa',
  'Cameras & Audio': 'camera',
  Fashion: 'tag',
  'Health & Beauty': 'heart',
  'Kids, Baby & Toys': 'baby',
  Sports: 'award',
  'Books & Media': 'bookmark',
  'Musical Instruments': 'music',
  'Art & Collectibles': 'palette',
  Appliances: 'zap',
  'Groceries & Fresh Food': 'utensils',
  'Pets & Animals': 'paw_print',
  'Tools & Hardware': 'wrench',
  'Agriculture & Solar': 'sprout',
  'Business & Industrial': 'briefcase',
  'Jobs & Freelance': 'briefcase',
  'Services & Repairs': 'wrench',
  'Apartments & Flats': 'building',
  'Houses & Villas': 'home',
  'Land & Plots': 'map',
  'Commercial & Offices': 'briefcase',
  'Rooms & Rentals': 'key',
  'Agricultural & Farm Land': 'sprout',
  'Warehouses & Industrial': 'warehouse',
  'Cars & Sedans': 'car',
  'SUVs & Trucks': 'truck',
  'Motorcycles & Scooters': 'gauge',
  'Electric Vehicles': 'zap',
  'Bicycles & E-Bikes': 'bike',
  'Auto Parts': 'wrench',
  'Commercial & Heavy Vehicles': 'truck',
  'Tractors & Farm Machinery': 'tractor',
  'Boats & Marine': 'anchor',
};

/**
 * Calm, intuitive Bikay Storefront & Classifieds Discovery Workspace:
 * - Spacious hero with direct Browse & Post actions
 * - Clean 3-hub switcher: Products & Goods | Real Estate | Auto & Vehicles
 * - Single-row Search + Cascading Category & Subcategory dropdowns + Collapsible Filters Drawer
 * - Quick Category & Subcategory browse strips for zero-confusion navigation
 */
export const MarketplaceExplore: React.FC<MarketplaceExploreProps> = ({
  activeVertical,
  onChangeVertical,
  verifiedOnly,
  onToggleVerifiedOnly,
  compactMode,
  onToggleCompactMode,
  appliedSearchPreset,
  onClearAppliedSearch,
  onOpenSlideMenu,
  onSelectListing,
  onOpenSell,
  onViewProfile,
  onOpenCreateAd,
}) => {
  const {
    listings,
    darkMode,
    toggleDarkMode,
    language,
    setLanguage,
    currency,
    setCurrency,
    homeCountry,
    browseCountry,
    browseCountryCode,
    setBrowseCountryCode,
    selectedState,
    setSelectedState,
    selectedCity,
    setSelectedCity,
    selectedVillage,
    setSelectedVillage,
    runAutoLocationDetector,
    userCoords,
    setUserCoords,
    radiusKm,
    setRadiusKm,
    savedListingIds,
    toggleSaveListing,
    pinnedListingIds,
    togglePinListing,
    pinnedFilters,
    togglePinFilter,
    savedSearches,
    saveSearchPreset,
    removeSavedSearchPreset,
    recentSearches,
    recordSearchQuery,
    clearRecentSearches,
    recentlyViewedIds,
    followedSellerIds,
    reportedListingIds,
    blockedSellerIds,
    openReportModal,
    openSupportCenter,
    dataSaverMode,
    cartCount,
    setShowCartDrawer,
    siteTheme,
    t,
    showToast,
    user,
    openAuthModal,
    wallet,
    isWalletEnabled,
    setShowWalletModal,
    isFeatureEnabled,
  } = useBikay();

  const mapsEnabled = isFeatureEnabled('google_maps_view');
  const aiSearchEnabled = isFeatureEnabled('ai_search_verify');
  const pinsAlertsEnabled = isFeatureEnabled('saved_alerts_pins');
  const realEstateEnabled = isFeatureEnabled('real_estate_hub');
  const autoEnabled = isFeatureEnabled('auto_vehicles_hub');
  const darkModeEnabled = isFeatureEnabled('dark_mode_switching');
  const currencyEnabled = isFeatureEnabled('currency_selector');
  const supportEnabled = isFeatureEnabled('support_help_center');
  const abuseReportingEnabled = isFeatureEnabled('abuse_reporting');

  const [queryText, setQueryText] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('q') || '';
    } catch {
      return '';
    }
  });
  const [selectedCategory, setSelectedCategory] = useState<ListingCategory | 'All'>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return (params.get('category') as ListingCategory) || 'All';
    } catch {
      return 'All';
    }
  });
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('All');
  const [selectedCondition, setSelectedCondition] = useState<ListingCondition | 'All'>('All');
  const [listingModeFilter, setListingModeFilter] = useState<'all' | ListingMode>('all');
  const [negotiableOnly, setNegotiableOnly] = useState(false);
  const [propertyIntentFilter, setPropertyIntentFilter] = useState<'All' | 'For Sale' | 'For Rent'>('All');
  const [fuelFilter, setFuelFilter] = useState<'All' | 'Petrol' | 'Diesel' | 'Electric' | 'Hybrid'>('All');
  const [minPriceLocal, setMinPriceLocal] = useState('');
  const [maxPriceLocal, setMaxPriceLocal] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('nearest');
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [locatingGps, setLocatingGps] = useState(false);

  const budgetBounds = BUDGET_CAP_USD[activeVertical];
  const [maxBudgetUsd, setMaxBudgetUsd] = useState<number>(budgetBounds.max);
  const [showFiltersDrawer, setShowFiltersDrawer] = useState(false);
  const [showLocationPicker, setShowLocationPicker] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [showAllCategoriesGrid, setShowAllCategoriesGrid] = useState(false);
  const [showPinsAndSaved, setShowPinsAndSaved] = useState(false);
  const [openCardMenuId, setOpenCardMenuId] = useState<string | null>(null);

  const [aiAssist, setAiAssist] = useState<AISearchAssistResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [visibleCount, setVisibleCount] = useState(18);

  const searchBoxRef = useRef<HTMLDivElement>(null);
  const catalogSectionRef = useRef<HTMLElement>(null);

  const verticalCategories = useMemo(
    () => getCategoriesForVertical(activeVertical),
    [activeVertical]
  );

  const availableSubcategories = useMemo(
    () => getSubcategoriesForCategory(selectedCategory),
    [selectedCategory]
  );

  // Apply external saved search preset
  useEffect(() => {
    if (!appliedSearchPreset) return;
    onChangeVertical(appliedSearchPreset.vertical);
    setQueryText(appliedSearchPreset.query);
    setSelectedCategory((appliedSearchPreset.category as ListingCategory | 'All') || 'All');
    setSelectedSubcategory('All');
    setSelectedCondition((appliedSearchPreset.condition as ListingCondition | 'All') || 'All');
    setSelectedState(appliedSearchPreset.stateName);
    setSelectedCity(appliedSearchPreset.cityName);
    setSelectedVillage(appliedSearchPreset.villageName);
    setMaxBudgetUsd(appliedSearchPreset.maxBudgetUsd);
    onClearAppliedSearch?.();
  }, [
    appliedSearchPreset,
    onChangeVertical,
    setSelectedState,
    setSelectedCity,
    setSelectedVillage,
    onClearAppliedSearch,
  ]);

  // Reset vertical-specific filters when switching between Products, Real Estate, and Auto
  useEffect(() => {
    setMaxBudgetUsd(BUDGET_CAP_USD[activeVertical].max);
    setPropertyIntentFilter('All');
    setFuelFilter('All');
    setSelectedCategory((prev) => {
      if (prev === 'All' || getCategoriesForVertical(activeVertical).includes(prev)) return prev;
      return 'All';
    });
    setSelectedSubcategory('All');
  }, [activeVertical]);

  // Reset subcategory when category switches
  const handleSelectCategory = (nextCat: ListingCategory | 'All') => {
    setSelectedCategory(nextCat);
    setSelectedSubcategory('All');
  };

  useEffect(() => {
    setVisibleCount(18);
  }, [
    activeVertical,
    selectedState,
    selectedCity,
    selectedVillage,
    selectedCategory,
    selectedSubcategory,
    listingModeFilter,
    queryText,
  ]);

  // Dynamic SEO metadata sync
  useEffect(() => {
    const verticalName =
      activeVertical === 'real_estate'
        ? 'Real Estate & Homes'
        : activeVertical === 'auto'
        ? 'Auto & Vehicles'
        : 'Products & Goods';
    const areaLabel =
      selectedVillage !== 'ALL'
        ? `${selectedVillage}, ${selectedCity !== 'ALL' ? selectedCity : browseCountry.name}`
        : selectedCity !== 'ALL'
        ? `${selectedCity}, ${browseCountry.name}`
        : selectedState !== 'ALL'
        ? `${selectedState}, ${browseCountry.name}`
        : browseCountry.name;

    const categoryPrefix =
      selectedCategory !== 'All'
        ? selectedSubcategory !== 'All'
          ? `${selectedSubcategory} · ${selectedCategory} · `
          : `${selectedCategory} · `
        : '';
    const pageTitle = `${categoryPrefix}${verticalName} in ${areaLabel} | Bikay`;
    document.title = pageTitle;

    const descText = `Browse verified ${categoryPrefix}${verticalName.toLowerCase()} in ${areaLabel} on Bikay. Instant local search, secure wallet & escrow payments, real-time chat, and verified sellers.`;
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) descMeta.setAttribute('content', descText);
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', pageTitle);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', descText);
  }, [
    activeVertical,
    selectedCategory,
    selectedSubcategory,
    selectedState,
    selectedCity,
    selectedVillage,
    browseCountry.name,
  ]);

  // Cascading location options for active browseCountry
  const stateOptions = browseCountry.states;
  const activeStateObj = useMemo(
    () => stateOptions.find((s) => s.name === selectedState) || null,
    [stateOptions, selectedState]
  );

  const extraDynamicCities = useMemo(() => {
    const seen = new Set<string>();
    return listings
      .filter(
        (l) =>
          l.countryCode === browseCountry.code &&
          (selectedState === 'ALL' || l.state === selectedState) &&
          l.city
      )
      .filter((l) => {
        if (seen.has(l.city)) return false;
        seen.add(l.city);
        return true;
      })
      .map((l) => ({ name: l.city, lat: l.lat, lng: l.lng }));
  }, [listings, browseCountry.code, selectedState]);

  const extraDynamicVillages = useMemo(() => {
    const seen = new Set<string>();
    return listings
      .filter(
        (l) =>
          l.countryCode === browseCountry.code &&
          (selectedState === 'ALL' || l.state === selectedState) &&
          (selectedCity === 'ALL' || l.city === selectedCity) &&
          l.village
      )
      .filter((l) => {
        const v = l.village as string;
        if (seen.has(v)) return false;
        seen.add(v);
        return true;
      })
      .map((l) => ({ name: l.village as string, lat: l.lat, lng: l.lng }));
  }, [listings, browseCountry.code, selectedState, selectedCity]);

  const cityOptions = useMemo(() => {
    const base = activeStateObj ? activeStateObj.cities : stateOptions.flatMap((s) => s.cities);
    const seen = new Set(base.map((c) => c.name));
    const extras = extraDynamicCities
      .filter((c) => !seen.has(c.name))
      .map((c) => ({ ...c, villages: [] }));
    return [...base, ...extras];
  }, [activeStateObj, stateOptions, extraDynamicCities]);

  // Outside click handlers
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchBoxRef.current && !searchBoxRef.current.contains(target)) {
        setShowSuggestions(false);
      }
      setOpenCardMenuId((current) => {
        if (!current) return null;
        const el = e.target as HTMLElement | null;
        if (el?.closest(`[data-card-menu="${current}"]`)) return current;
        return null;
      });
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const localSuggestions = useMemo(() => {
    const verticalItems = listings.filter((item) => item.vertical === activeVertical);
    const q = queryText.trim().toLowerCase();
    if (!q) {
      return verticalItems
        .slice(0, 4)
        .map((item) => item.title.split('·')[0].trim().slice(0, 48));
    }
    const candidates = new Set<string>();
    verticalItems.forEach((item) => {
      if (item.title.toLowerCase().includes(q)) {
        candidates.add(item.title.split('·')[0].trim().slice(0, 48));
      }
      item.seoKeywords?.forEach((kw) => {
        if (kw.toLowerCase().includes(q)) {
          candidates.add(kw);
        }
      });
    });
    return Array.from(candidates).slice(0, 5);
  }, [queryText, listings, activeVertical]);

  // Debounced AI search optimization
  useEffect(() => {
    const trimmed = queryText.trim();
    if (!aiSearchEnabled || trimmed.length < 3) {
      setAiAssist(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setAiLoading(true);
      try {
        const res = await fetch('/api/ai/search-assist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: trimmed,
            countryCode: browseCountry.code,
            language,
          }),
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as AISearchAssistResult;
          setAiAssist(data);
        }
      } catch {
        // Offline fallback
      } finally {
        setAiLoading(false);
      }
    }, 480);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [queryText, browseCountry.code, language, aiSearchEnabled]);

  const handleRefineGps = async () => {
    setLocatingGps(true);
    try {
      const detected = await runAutoLocationDetector(true);
      if (detected.countryCode !== browseCountry.code) {
        setBrowseCountryCode(detected.countryCode);
      }
      setSelectedState(detected.stateName);
      setSelectedCity(detected.cityName);
      setSelectedVillage(detected.villageName);
      showToast(
        `GPS centered at ${detected.villageName}, ${detected.cityName} (${detected.countryName})`
      );
    } finally {
      setLocatingGps(false);
    }
  };

  const inferVerticalForCategory = (cat: string): MarketplaceVertical => {
    if ((REAL_ESTATE_CATEGORIES as string[]).includes(cat)) return 'real_estate';
    if ((AUTO_CATEGORIES as string[]).includes(cat)) return 'auto';
    return 'products';
  };

  const verticalCounts = useMemo(() => {
    const counts: Record<MarketplaceVertical, number> = {
      products: 0,
      real_estate: 0,
      auto: 0,
    };
    for (const item of listings) {
      if (item.countryCode === browseCountry.code) {
        counts[item.vertical] = (counts[item.vertical] || 0) + 1;
      }
    }
    return counts;
  }, [listings, browseCountry.code]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (selectedState !== 'ALL') count++;
    if (selectedCity !== 'ALL') count++;
    if (selectedVillage !== 'ALL') count++;
    if (radiusKm < 2500) count++;
    if (maxBudgetUsd < budgetBounds.max) count++;
    if (minPriceLocal.trim()) count++;
    if (maxPriceLocal.trim()) count++;
    if (listingModeFilter !== 'all') count++;
    if (selectedCondition !== 'All') count++;
    if (negotiableOnly) count++;
    if (verifiedOnly) count++;
    if (activeVertical === 'real_estate' && propertyIntentFilter !== 'All') count++;
    if (activeVertical === 'auto' && fuelFilter !== 'All') count++;
    return count;
  }, [
    selectedState,
    selectedCity,
    selectedVillage,
    radiusKm,
    maxBudgetUsd,
    budgetBounds.max,
    minPriceLocal,
    maxPriceLocal,
    listingModeFilter,
    selectedCondition,
    negotiableOnly,
    verifiedOnly,
    activeVertical,
    propertyIntentFilter,
    fuelFilter,
  ]);

  const filteredListings = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const semanticTokens = aiAssist?.keywords?.map((k) => k.toLowerCase()) || [];
    const correctedToken = aiAssist?.correctedQuery?.toLowerCase() || '';
    const isBudgetCapped = maxBudgetUsd < budgetBounds.max;
    const minPriceNum = minPriceLocal.trim() ? Number(minPriceLocal) : null;
    const maxPriceNum = maxPriceLocal.trim() ? Number(maxPriceLocal) : null;

    const enriched = listings
      .filter(
        (item) =>
          item.countryCode === browseCountry.code &&
          item.vertical === activeVertical &&
          !reportedListingIds.includes(item.id) &&
          !blockedSellerIds.includes(item.sellerId)
      )
      .map((item) => ({
        item,
        distanceKm: calculateDistanceKm(userCoords.lat, userCoords.lng, item.lat, item.lng),
      }));

    const cityNeedle = selectedCity !== 'ALL' ? selectedCity.trim().toLowerCase() : '';
    const areaNeedle = selectedVillage !== 'ALL' ? selectedVillage.trim().toLowerCase() : '';

    const filtered = enriched.filter(({ item, distanceKm }) => {
      if (selectedState !== 'ALL' && item.state !== selectedState) return false;
      if (cityNeedle) {
        const cityMatch =
          item.city.toLowerCase() === cityNeedle ||
          item.city.toLowerCase().includes(cityNeedle) ||
          (item.village || '').toLowerCase().includes(cityNeedle);
        if (!cityMatch) return false;
      }
      if (areaNeedle) {
        const areaHaystack = `${item.village || ''} ${item.city} ${item.title} ${item.description}`.toLowerCase();
        if (!areaHaystack.includes(areaNeedle)) return false;
      }
      if (radiusKm < 2500 && distanceKm > radiusKm) return false;
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (selectedSubcategory !== 'All' && !matchesSubcategoryFilter(item, selectedSubcategory)) {
        return false;
      }
      if (selectedCondition !== 'All' && item.condition !== selectedCondition) return false;
      if (listingModeFilter === 'store_product' && item.listingMode !== 'store_product') return false;
      if (listingModeFilter === 'classified_ad' && item.listingMode === 'store_product') return false;
      if (negotiableOnly) {
        const isNeg = item.seoKeywords?.some((k) => k.toLowerCase() === 'negotiable');
        if (!isNeg) return false;
      }
      if (activeVertical === 'real_estate' && propertyIntentFilter !== 'All') {
        if (item.listingIntent !== propertyIntentFilter) return false;
      }
      if (activeVertical === 'auto' && fuelFilter !== 'All') {
        if (item.fuelType !== fuelFilter) return false;
      }
      if (verifiedOnly && !item.sellerVerified) return false;

      const itemPriceInCurr = convertCurrency(item.price, item.currency, currency);
      if (minPriceNum !== null && Number.isFinite(minPriceNum) && minPriceNum > 0) {
        if (itemPriceInCurr < minPriceNum) return false;
      }
      if (maxPriceNum !== null && Number.isFinite(maxPriceNum) && maxPriceNum > 0) {
        if (itemPriceInCurr > maxPriceNum) return false;
      }
      if (isBudgetCapped) {
        const priceUsd = convertCurrency(item.price, item.currency, 'USD');
        if (priceUsd > maxBudgetUsd) return false;
      }
      if (aiAssist?.maxPriceHint && item.price > aiAssist.maxPriceHint * 1.15) return false;

      if (q) {
        const haystack = [
          item.title,
          item.description,
          item.category,
          item.subcategory || '',
          item.state,
          item.city,
          item.village || '',
          item.storeName || '',
          item.sellerName,
          item.sellerUsername || '',
          item.codAvailable ? 'cod cash on delivery' : '',
          item.makeModel || '',
          item.fuelType || '',
          item.listingIntent || '',
          ...(item.seoKeywords || []),
        ]
          .join(' ')
          .toLowerCase();

        const directMatch = haystack.includes(q);
        const correctedMatch = correctedToken ? haystack.includes(correctedToken) : false;
        const semanticMatch = semanticTokens.some((tok) => haystack.includes(tok));
        if (!directMatch && !correctedMatch && !semanticMatch) return false;
      }
      return true;
    });

    const getBoostWeight = (item: Listing) => {
      if (!item.boostTier || item.boostTier === 'none') return 0;
      if (item.boostExpiresAt && item.boostExpiresAt <= Date.now()) return 0;
      if (item.boostTier === 'spotlight_30d') return 3;
      if (item.boostTier === 'featured_7d') return 2;
      return 1;
    };

    filtered.sort((a, b) => {
      const boostDiff = getBoostWeight(b.item) - getBoostWeight(a.item);
      if (boostDiff !== 0) return boostDiff;
      if (sortBy === 'nearest') return a.distanceKm - b.distanceKm;
      if (sortBy === 'price_asc') return a.item.price - b.item.price;
      if (sortBy === 'price_desc') return b.item.price - a.item.price;
      return b.item.viewsCount - a.item.viewsCount;
    });

    return filtered;
  }, [
    listings,
    browseCountry.code,
    activeVertical,
    reportedListingIds,
    blockedSellerIds,
    userCoords,
    selectedState,
    selectedCity,
    selectedVillage,
    radiusKm,
    selectedCategory,
    selectedSubcategory,
    selectedCondition,
    listingModeFilter,
    negotiableOnly,
    propertyIntentFilter,
    fuelFilter,
    verifiedOnly,
    currency,
    minPriceLocal,
    maxPriceLocal,
    maxBudgetUsd,
    budgetBounds.max,
    queryText,
    aiAssist,
    sortBy,
  ]);

  const recentlyViewedList = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => listings.find((l) => l.id === id))
        .filter((item): item is Listing =>
          Boolean(
            item &&
              !reportedListingIds.includes(item.id) &&
              !blockedSellerIds.includes(item.sellerId)
          )
        )
        .slice(0, 6),
    [recentlyViewedIds, listings, reportedListingIds, blockedSellerIds]
  );

  const combinedSuggestions = useMemo(() => {
    const merged = new Set<string>([
      ...(aiAssist?.autocompleteSuggestions || []),
      ...localSuggestions,
    ]);
    return Array.from(merged).slice(0, 6);
  }, [aiAssist, localSuggestions]);

  const currentLocationLabel = useMemo(() => {
    const parts: string[] = [];
    if (selectedVillage && selectedVillage !== 'ALL') parts.push(selectedVillage);
    if (selectedCity && selectedCity !== 'ALL') parts.push(selectedCity);
    if (selectedState && selectedState !== 'ALL') parts.push(selectedState);
    parts.push(browseCountry.name);
    return parts.join(', ');
  }, [selectedVillage, selectedCity, selectedState, browseCountry.name]);

  const currentFilterId = `${activeVertical}_${browseCountry.code}_${selectedState}_${selectedCity}_${selectedVillage}`;
  const isCurrentFilterPinned = pinnedFilters.some((p) => p.id === currentFilterId);

  const pinnedListingsList = useMemo(
    () =>
      pinnedListingIds
        .map((id) => listings.find((l) => l.id === id))
        .filter((item): item is Listing => Boolean(item)),
    [pinnedListingIds, listings]
  );

  const handlePinCurrentLocation = () => {
    togglePinFilter({
      label: currentLocationLabel,
      vertical: activeVertical,
      stateName: selectedState,
      cityName: selectedCity,
      villageName: selectedVillage,
    });
    setShowPinsAndSaved(true);
  };

  const handleSaveCurrentSearch = () => {
    const parts = [
      queryText.trim() ||
        (selectedSubcategory !== 'All'
          ? selectedSubcategory
          : selectedCategory !== 'All'
          ? selectedCategory
          : activeVertical.replace('_', ' ')),
      selectedCity !== 'ALL' ? selectedCity : selectedState !== 'ALL' ? selectedState : browseCountry.code,
    ];
    saveSearchPreset({
      label: parts.filter(Boolean).join(' · '),
      query: queryText.trim(),
      vertical: activeVertical,
      category: selectedCategory,
      condition: selectedCondition,
      stateName: selectedState,
      cityName: selectedCity,
      villageName: selectedVillage,
      maxBudgetUsd,
    });
    setShowPinsAndSaved(true);
  };

  const handleApplySavedSearchPreset = (preset: SavedSearchPreset) => {
    onChangeVertical(preset.vertical);
    setQueryText(preset.query);
    setSelectedCategory((preset.category as ListingCategory | 'All') || 'All');
    setSelectedSubcategory('All');
    setSelectedCondition((preset.condition as ListingCondition | 'All') || 'All');
    setSelectedState(preset.stateName);
    setSelectedCity(preset.cityName);
    setSelectedVillage(preset.villageName);
    setMaxBudgetUsd(preset.maxBudgetUsd);
    showToast(`Applied saved search "${preset.label}"`);
  };

  const handleResetFilters = () => {
    setQueryText('');
    setSelectedCategory('All');
    setSelectedSubcategory('All');
    setSelectedCondition('All');
    setListingModeFilter('all');
    setNegotiableOnly(false);
    setPropertyIntentFilter('All');
    setFuelFilter('All');
    setMinPriceLocal('');
    setMaxPriceLocal('');
    setSelectedState('ALL');
    setSelectedCity('ALL');
    setSelectedVillage('ALL');
    setRadiusKm(2500);
    setMaxBudgetUsd(budgetBounds.max);
    if (verifiedOnly) onToggleVerifiedOnly();
    showToast(`All filters reset in ${browseCountry.name}`);
  };

  const handleCopyShareUrl = async (listing?: Listing) => {
    const url = listing
      ? new URL(`${window.location.origin}/?listing=${encodeURIComponent(listing.id)}`)
      : new URL(window.location.href);
    if (!listing) {
      url.searchParams.set('vertical', activeVertical);
      if (queryText.trim()) url.searchParams.set('q', queryText.trim());
    }
    try {
      await navigator.clipboard.writeText(url.toString());
      showToast(listing ? 'Listing link copied to clipboard' : 'Search link copied to clipboard');
    } catch {
      showToast('Share link ready in address bar');
    }
  };

  const verticalTabs: {
    id: MarketplaceVertical;
    label: string;
    slot: ThemeIconSlot;
    count: number;
  }[] = [{ id: 'products', label: t.tabProducts, slot: 'products', count: verticalCounts.products }];

  if (realEstateEnabled) {
    verticalTabs.push({
      id: 'real_estate',
      label: t.tabRealEstate,
      slot: 'real_estate',
      count: verticalCounts.real_estate,
    });
  }
  if (autoEnabled) {
    verticalTabs.push({
      id: 'auto',
      label: t.tabAuto,
      slot: 'auto',
      count: verticalCounts.auto,
    });
  }

  const heroTitle = siteTheme.heroTitleOverride?.trim() || t.heroTitle;
  const heroSubtitle = siteTheme.heroSubtitleOverride?.trim() || t.heroSubtitle;
  const heroImageSrc = siteTheme.heroImageUrl?.trim() || HERO_IMAGE_PATH;
  const showHeroVisual = siteTheme.showHeroVisual !== false;
  const heroBrandName = siteTheme.brandName || 'Bikay';

  const gridColumnsClass = (() => {
    switch (siteTheme.gridDensity) {
      case 'comfortable_3':
        return 'sm:grid-cols-2 lg:grid-cols-3';
      case 'dense_4':
        return 'sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4';
      case 'tv_5':
        return 'sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5';
      case 'auto':
      default:
        return compactMode
          ? 'sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5'
          : 'sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4';
    }
  })();

  const cardAspectClass =
    siteTheme.cardStyle === 'editorial' ? 'aspect-[16/10]' : 'aspect-[4/3]';
  const cardBodyPaddingClass =
    siteTheme.cardStyle === 'editorial'
      ? 'p-5 sm:p-6'
      : siteTheme.cardStyle === 'compact_spec' || compactMode
      ? 'p-3.5 sm:p-4'
      : 'p-5';

  const totalPinsAndSaved = pinnedFilters.length + pinnedListingsList.length + savedSearches.length;

  const activeVerticalTab = verticalTabs.find((v) => v.id === activeVertical) || verticalTabs[0];

  return (
    <div className="space-y-4 sm:space-y-6 pb-24 lg:pb-16">
      {/* Section 1: Focused Template-Aware Hero (Split Card / Editorial Banner / Compact Bar) */}
      <section className="bk-container px-4 pt-3 sm:px-6 lg:px-8 lg:pt-6">
        {siteTheme.heroLayout === 'editorial_banner' ? (
          <div className="bk-hero-frame bk-surface relative overflow-hidden border border-slate-200 dark:border-slate-800">
            {showHeroVisual ? (
              <div className="relative min-h-[260px] sm:min-h-[320px] lg:min-h-[380px] flex flex-col justify-between">
                <img
                  src={heroImageSrc}
                  alt={`Curated verified goods, real estate, and vehicles on ${heroBrandName}`}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    if (e.currentTarget.src !== HERO_IMAGE_PATH) {
                      e.currentTarget.src = HERO_IMAGE_PATH;
                    }
                  }}
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/48 to-black/20" />

                <div className="relative z-10 flex items-center justify-between gap-2 px-5 pt-5 sm:px-8 sm:pt-6">
                  <button
                    type="button"
                    onClick={() => setShowLocationPicker(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-black/45 px-3 py-2 text-xs font-semibold text-white backdrop-blur-md hover:bg-black/65 cursor-pointer min-h-[40px]"
                  >
                    <MapPin className="h-3.5 w-3.5 bk-accent-text shrink-0" />
                    <span className="truncate max-w-[48vw] sm:max-w-xs">{currentLocationLabel}</span>
                  </button>
                  <PWAInstallButton compact />
                </div>

                <div className="relative z-10 w-full p-5 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
                  <div className="max-w-2xl">
                    <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl lg:leading-[1.08] [text-wrap:balance]">
                      {heroTitle}
                    </h1>
                    <p className="mt-2.5 max-w-xl text-sm sm:text-base leading-relaxed text-slate-200">
                      {heroSubtitle}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        catalogSectionRef.current?.scrollIntoView({ behavior: 'smooth' })
                      }
                      className="bk-btn-primary inline-flex items-center gap-1.5 px-5 py-3 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
                    >
                      <ThemeIcon slot="explore" className="h-4 w-4" />
                      <span>{t.heroCta}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenSell('classified_ad', activeVertical)}
                      className="bk-btn-accent inline-flex items-center gap-1.5 px-5 py-3 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
                    >
                      <ThemeIcon slot="sell" className="h-4 w-4" />
                      <span>{t.sellItem}</span>
                    </button>
                    {!user && (
                      <button
                        type="button"
                        onClick={() => openAuthModal('register')}
                        className="bk-control inline-flex items-center gap-1.5 border border-white/40 bg-black/45 px-4 py-3 text-sm font-semibold text-white hover:bg-black/65 backdrop-blur-sm whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
                      >
                        <UserPlus className="h-4 w-4" />
                        <span>Join Free</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-6 sm:p-10 text-center space-y-5">
                <h1 className="mx-auto max-w-3xl font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:leading-[1.12] [text-wrap:balance]">
                  {heroTitle}
                </h1>
                <p className="mx-auto max-w-2xl text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
                  {heroSubtitle}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      catalogSectionRef.current?.scrollIntoView({ behavior: 'smooth' })
                    }
                    className="bk-btn-primary inline-flex items-center gap-1.5 px-5 py-3 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
                  >
                    <ThemeIcon slot="explore" className="h-4 w-4" />
                    <span>{t.heroCta}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenSell('classified_ad', activeVertical)}
                    className="bk-btn-accent inline-flex items-center gap-1.5 px-5 py-3 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
                  >
                    <ThemeIcon slot="sell" className="h-4 w-4" />
                    <span>{t.sellItem}</span>
                  </button>
                  <PWAInstallButton compact />
                </div>
              </div>
            )}
          </div>
        ) : siteTheme.heroLayout === 'compact_bar' ? (
          <div className="bk-hero-frame bk-surface border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              {showHeroVisual && (
                <img
                  src={heroImageSrc}
                  alt={`Featured market on ${heroBrandName}`}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    if (e.currentTarget.src !== HERO_IMAGE_PATH) {
                      e.currentTarget.src = HERO_IMAGE_PATH;
                    }
                  }}
                  className="hidden sm:block h-16 w-24 shrink-0 bk-control object-cover border border-slate-200 dark:border-slate-700"
                />
              )}
              <div className="min-w-0">
                <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
                  {heroTitle}
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300 truncate">
                  {heroSubtitle}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  catalogSectionRef.current?.scrollIntoView({ behavior: 'smooth' })
                }
                className="bk-btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
              >
                <ThemeIcon slot="explore" className="h-4 w-4" />
                <span>{t.heroCta}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenSell('classified_ad', activeVertical)}
                className="bk-btn-accent inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
              >
                <ThemeIcon slot="sell" className="h-4 w-4" />
                <span>{t.sellItem}</span>
              </button>
              <PWAInstallButton compact />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 items-stretch gap-4 sm:gap-5 lg:grid-cols-12">
            <div
              className={`bk-hero-frame flex flex-col justify-between bk-surface border border-slate-200 dark:border-slate-800 p-4 sm:p-7 ${
                showHeroVisual ? 'lg:col-span-7' : 'lg:col-span-12'
              }`}
            >
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold bk-primary-text">
                  <MapPin className="h-3.5 w-3.5 bk-accent-text shrink-0" />
                  <span>{currentLocationLabel}</span>
                </p>
                <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl lg:leading-[1.12] [text-wrap:balance]">
                  {heroTitle}
                </h1>
                <p className="mt-3 max-w-xl text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
                  {heroSubtitle}
                </p>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() =>
                    catalogSectionRef.current?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="bk-btn-primary inline-flex items-center gap-1.5 px-5 py-3 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
                >
                  <ThemeIcon slot="explore" className="h-4 w-4" />
                  <span>{t.heroCta}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenSell('classified_ad', activeVertical)}
                  className="bk-btn-accent inline-flex items-center gap-1.5 px-5 py-3 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
                >
                  <ThemeIcon slot="sell" className="h-4 w-4" />
                  <span>{t.sellItem}</span>
                </button>
                {!user && (
                  <button
                    type="button"
                    onClick={() => openAuthModal('register')}
                    className="bk-control bk-inset inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-4 py-3 text-sm font-semibold text-slate-800 dark:text-slate-100 bk-hover-primary whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
                  >
                    <UserPlus className="h-4 w-4 bk-primary-text" />
                    <span>Join Free</span>
                  </button>
                )}
                <PWAInstallButton compact />
              </div>
            </div>

            {showHeroVisual && (
              <div className="bk-hero-frame relative overflow-hidden bk-surface border border-slate-200 dark:border-slate-800 lg:col-span-5 min-h-[200px] sm:min-h-[240px] lg:min-h-[280px] group">
                <img
                  src={heroImageSrc}
                  alt={`Featured verified products, real estate, and vehicles on ${heroBrandName}`}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    if (e.currentTarget.src !== HERO_IMAGE_PATH) {
                      e.currentTarget.src = HERO_IMAGE_PATH;
                    }
                  }}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-4 sm:p-5 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/90">
                      <ThemeIcon slot={activeVerticalTab.slot} className="h-3.5 w-3.5 bk-accent-text" />
                      <span>{activeVerticalTab.label}</span>
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-white">
                      Escrow &amp; COD Verified Showcase
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      catalogSectionRef.current?.scrollIntoView({ behavior: 'smooth' })
                    }
                    className="bk-control inline-flex items-center gap-1 border border-white/30 bg-black/50 px-3 py-2 text-xs font-semibold text-white backdrop-blur-sm hover:bg-black/70 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                  >
                    <span>Explore</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Section 2: Clean Marketplace Discovery Workspace */}
      <section
        ref={catalogSectionRef}
        className="bk-container px-4 sm:px-6 lg:px-8 space-y-4"
      >
        {/* Clean Dynamic Hub Segmented Navigation */}
        <div
          role="tablist"
          aria-label="Marketplace Sections"
          className={`grid gap-2 sm:gap-3 bk-surface border border-slate-200 dark:border-slate-800 p-1.5 ${
            verticalTabs.length === 3
              ? 'grid-cols-3'
              : verticalTabs.length === 2
              ? 'grid-cols-2'
              : 'grid-cols-1'
          }`}
        >
          {verticalTabs.map((tab) => {
            const active = activeVertical === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeVertical(tab.id)}
                className={`flex items-center justify-center sm:justify-between gap-2 px-3 sm:px-5 py-3 text-xs sm:text-sm font-semibold transition-colors cursor-pointer min-h-[46px] ${
                  active
                    ? 'bk-btn-primary'
                    : 'bk-control text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  <ThemeIcon slot={tab.slot} withTile={!active} className="h-4 w-4 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </span>
                <span
                  className={`hidden sm:inline font-mono-tabular text-xs font-semibold ${
                    active ? 'text-white/90' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* 1-Row Quick Feature Shortcuts Bar (Easy access to Wallet, Cart, Map, Saved & Help) */}
        <div className="bk-surface border border-slate-200 dark:border-slate-800 p-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {isWalletEnabled && (
            <button
              type="button"
              onClick={() => setShowWalletModal(true)}
              className="bk-control bk-inset bk-hover-primary inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            >
              <Wallet className="h-3.5 w-3.5 bk-primary-text" />
              <span>
                {user
                  ? `Wallet · ${
                      wallet?.hideBalanceInHeader
                        ? '••••'
                        : formatCurrency(wallet?.balance ?? 0, wallet?.currency || homeCountry.currency, currency)
                    }`
                  : 'Wallet & Pay'}
              </span>
            </button>
          )}
          {mapsEnabled && (
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'map' ? 'grid' : 'map'))}
              className={`bk-control inline-flex items-center gap-1.5 border px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] ${
                viewMode === 'map'
                  ? 'bk-active-primary'
                  : 'bk-inset bk-hover-primary border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5 bk-accent-text" />
              <span>{viewMode === 'map' ? 'Back to Grid' : 'Explore on Map'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowLocationPicker((v) => !v)}
            className={`bk-control inline-flex items-center gap-1.5 border px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] ${
              showLocationPicker
                ? 'bk-active-primary'
                : 'bk-inset bk-hover-primary border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
            }`}
          >
            <MapPin className="h-3.5 w-3.5 bk-primary-text" />
            <span>{selectedCity !== 'ALL' ? `${selectedCity} Area` : 'Country / City'}</span>
          </button>
          {pinsAlertsEnabled && (
            <button
              type="button"
              onClick={() => setShowPinsAndSaved((v) => !v)}
              className={`bk-control inline-flex items-center gap-1.5 border px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px] ${
                showPinsAndSaved
                  ? 'bk-active-primary'
                  : 'bk-inset bk-hover-primary border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
              }`}
            >
              <Pin className="h-3.5 w-3.5 bk-accent-text" />
              <span>Saved &amp; Pins{totalPinsAndSaved > 0 ? ` (${totalPinsAndSaved})` : ''}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowCartDrawer(true)}
            className="bk-control bk-inset bk-hover-primary inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            <ThemeIcon slot="cart" className="h-3.5 w-3.5 bk-primary-text" />
            <span>Cart{cartCount > 0 ? ` (${cartCount})` : ''}</span>
          </button>
          {supportEnabled && (
            <button
              type="button"
              onClick={() => openSupportCenter({ initialTab: 'solutions', pageContext: 'explore' })}
              className="bk-control bk-inset bk-hover-primary inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            >
              <ThemeIcon slot="support" className="h-3.5 w-3.5 bk-primary-text" />
              <span>Help Center</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSlideMenu}
            className="bk-control bk-inset bk-hover-primary inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            <ThemeIcon slot="menu" className="h-3.5 w-3.5 bk-accent-text" />
            <span>All Menus</span>
          </button>
        </div>

        {/* Unified Search + Category Dropdown + Subcategory Dropdown + Filters Toggle */}
        <div className="bk-surface border border-slate-200 dark:border-slate-800 p-3.5 sm:p-5 space-y-3.5">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            {/* Search Input + Explicit Search Submit Button */}
            <div ref={searchBoxRef} className="relative lg:col-span-5">
              <div className="bk-control bk-inset bk-focus-primary flex items-center border border-slate-300 dark:border-slate-700 pl-3.5 pr-1.5 min-h-[46px]">
                <ThemeIcon slot="search" className="h-4 w-4 text-slate-400 shrink-0" />
                <input
                  type="search"
                  value={queryText}
                  onFocus={() => setShowSuggestions(true)}
                  onChange={(e) => {
                    setQueryText(e.target.value);
                    setShowSuggestions(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && queryText.trim()) {
                      recordSearchQuery(queryText);
                      setShowSuggestions(false);
                    }
                  }}
                  placeholder={t.searchPlaceholder}
                  aria-label={t.searchPlaceholder}
                  className="w-full bg-transparent px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                />
                {aiLoading && (
                  <Loader2 className="h-4 w-4 animate-spin bk-primary-text shrink-0 mr-1" />
                )}
                {queryText && (
                  <button
                    type="button"
                    onClick={() => {
                      setQueryText('');
                      setAiAssist(null);
                    }}
                    className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
                    aria-label="Clear search"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (queryText.trim()) {
                      recordSearchQuery(queryText);
                    }
                    setShowSuggestions(false);
                  }}
                  aria-label="Search marketplace"
                  className="bk-btn-primary ml-1 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer shrink-0 min-h-[36px]"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Search</span>
                </button>
              </div>

              {showSuggestions && (combinedSuggestions.length > 0 || recentSearches.length > 0) && (
                <div className="bk-surface absolute left-0 right-0 top-full z-30 mt-2 border border-slate-200 dark:border-slate-700 p-2 shadow-lg">
                  {recentSearches.length > 0 && !queryText.trim() && (
                    <div className="mb-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                      <div className="flex items-center justify-between px-2.5 py-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5" />
                          Recent Searches
                        </span>
                        <button
                          type="button"
                          onClick={clearRecentSearches}
                          className="text-[11px] font-medium hover:underline cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5 px-2 pt-1">
                        {recentSearches.slice(0, 5).map((recent) => (
                          <button
                            key={recent}
                            type="button"
                            onClick={() => {
                              setQueryText(recent);
                              setShowSuggestions(false);
                            }}
                            className="bk-control bk-inset bk-hover-primary border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            {recent}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {combinedSuggestions.length > 0 && (
                    <>
                      <div className="flex items-center justify-between px-2.5 py-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5 bk-accent-text" />
                          {aiAssist ? 'Smart Suggestions' : 'Trending Searches'}
                        </span>
                        {aiAssist?.inferredCategory && aiAssist.inferredCategory !== 'All' && (
                          <button
                            type="button"
                            onClick={() => {
                              const targetVert = inferVerticalForCategory(aiAssist.inferredCategory);
                              onChangeVertical(targetVert);
                              setTimeout(() => {
                                handleSelectCategory(aiAssist.inferredCategory as ListingCategory);
                              }, 0);
                              setShowSuggestions(false);
                            }}
                            className="text-xs font-medium bk-primary-text hover:underline cursor-pointer"
                          >
                            {aiAssist.inferredCategory}
                          </button>
                        )}
                      </div>
                      {combinedSuggestions.map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => {
                            setQueryText(suggestion);
                            recordSearchQuery(suggestion);
                            setShowSuggestions(false);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <ThemeIcon slot="search" className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{suggestion}</span>
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Category Dropdown */}
            <div className="lg:col-span-3">
              <select
                value={selectedCategory}
                onChange={(e) =>
                  handleSelectCategory(e.target.value as ListingCategory | 'All')
                }
                aria-label="Filter by Category"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 cursor-pointer min-h-[44px]"
              >
                <option value="All">{t.allCategories}</option>
                {verticalCategories.map((cat) => (
                  <option key={cat} value={cat} className="bg-white dark:bg-slate-900">
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Cascading Subcategory Dropdown */}
            <div className="lg:col-span-2">
              <select
                value={selectedSubcategory}
                disabled={selectedCategory === 'All'}
                onChange={(e) => setSelectedSubcategory(e.target.value)}
                aria-label="Filter by Subcategory"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2.5 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 disabled:opacity-50 cursor-pointer min-h-[44px]"
              >
                <option value="All">
                  {selectedCategory === 'All' ? 'All Subcategories' : `All ${selectedCategory}`}
                </option>
                {availableSubcategories.map((sub) => (
                  <option key={sub} value={sub} className="bg-white dark:bg-slate-900">
                    {sub}
                  </option>
                ))}
              </select>
            </div>

            {/* Filters & Location Toggle Button */}
            <div className="flex items-center gap-2 lg:col-span-2">
              <button
                type="button"
                onClick={() => setShowFiltersDrawer((v) => !v)}
                aria-expanded={showFiltersDrawer}
                className={`bk-control flex flex-1 items-center justify-center gap-2 border px-3.5 py-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer min-h-[46px] whitespace-nowrap ${
                  showFiltersDrawer || activeFiltersCount > 0
                    ? 'bk-active-primary'
                    : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <ThemeIcon slot="filters" className="h-4 w-4 shrink-0" />
                <span>Filters</span>
                {activeFiltersCount > 0 && (
                  <span className="font-mono-tabular font-bold bk-accent-text">
                    ({activeFiltersCount})
                  </span>
                )}
                {showFiltersDrawer ? (
                  <ChevronUp className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                )}
              </button>
            </div>
          </div>

          {/* Collapsible 1-Tap Location Summary Bar + 4-Level Cascading Explorer */}
          <div className="space-y-2.5">
            <div className="bk-inset flex flex-wrap items-center justify-between gap-2 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <ThemeIcon slot="location" className="h-4 w-4 bk-accent-text shrink-0" />
                <div className="min-w-0">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mr-1.5">
                    Location:
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {currentLocationLabel}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleRefineGps()}
                  disabled={locatingGps}
                  className="bk-control bk-surface bk-hover-primary inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer min-h-[38px]"
                >
                  {locatingGps ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Navigation className="h-3.5 w-3.5 bk-accent-text" />
                  )}
                  <span className="hidden sm:inline">{locatingGps ? 'Detecting...' : 'GPS Detect'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowLocationPicker((v) => !v)}
                  aria-expanded={showLocationPicker}
                  className={`bk-control inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-semibold cursor-pointer min-h-[38px] ${
                    showLocationPicker
                      ? 'bk-active-primary'
                      : 'bk-surface border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 bk-hover-primary'
                  }`}
                >
                  <span>{showLocationPicker ? 'Hide Location Picker' : 'Change Country / Area'}</span>
                  {showLocationPicker ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            {showLocationPicker && (
              <CascadingLocationSelector
                mode="explore"
                compact
                countryCode={browseCountryCode}
                onChangeCountry={(nextCode) => setBrowseCountryCode(nextCode)}
                stateName={selectedState}
                cityName={selectedCity}
                villageName={selectedVillage}
                onChangeState={(nextState) => {
                  setSelectedState(nextState);
                  const foundState = stateOptions.find((s) => s.name === nextState);
                  if (foundState?.cities[0]) {
                    setUserCoords({
                      lat: foundState.cities[0].lat,
                      lng: foundState.cities[0].lng,
                      label: `${foundState.name}, ${browseCountry.name}`,
                    });
                  }
                }}
                onChangeCity={(nextCity) => {
                  setSelectedCity(nextCity);
                  const foundCity = cityOptions.find((c) => c.name === nextCity);
                  if (foundCity) {
                    setUserCoords({
                      lat: foundCity.lat,
                      lng: foundCity.lng,
                      label: `${foundCity.name}, ${browseCountry.name}`,
                    });
                  }
                }}
                onChangeVillage={(nextVillage) => {
                  setSelectedVillage(nextVillage);
                  const matched = extraDynamicVillages.find((v) => v.name === nextVillage);
                  if (matched) {
                    setUserCoords({
                      lat: matched.lat,
                      lng: matched.lng,
                      label: `${matched.name}, ${selectedCity !== 'ALL' ? selectedCity : browseCountry.name}`,
                    });
                  }
                }}
                onPickQuickMatch={(match) => {
                  if (match.countryCode !== browseCountryCode) {
                    setBrowseCountryCode(match.countryCode);
                  }
                  setSelectedState(match.stateName);
                  setSelectedCity(match.cityName);
                  setSelectedVillage(match.villageName);
                  setUserCoords({
                    lat: match.lat,
                    lng: match.lng,
                    label: match.displayLabel,
                  });
                  showToast(`Exploring ${match.displayLabel}`);
                }}
                onDetectGps={handleRefineGps}
                detectingGps={locatingGps}
                onReset={() => {
                  setSelectedState('ALL');
                  setSelectedCity('ALL');
                  setSelectedVillage('ALL');
                  const c = getWorldCountry(browseCountryCode);
                  setUserCoords({ lat: c.lat, lng: c.lng, label: c.name });
                }}
                extraDynamicCities={extraDynamicCities}
                extraDynamicVillages={extraDynamicVillages}
              />
            )}
          </div>

          {/* 1-Click Quick-Filter Segmented Strip + Active Filter Chips */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(
                [
                  { id: 'all', label: 'All Listings' },
                  { id: 'store_product', label: 'COD Stores' },
                  { id: 'classified_ad', label: 'Ads Posts' },
                ] as const
              ).map((modeOpt) => {
                const active = listingModeFilter === modeOpt.id;
                return (
                  <button
                    key={modeOpt.id}
                    type="button"
                    onClick={() => setListingModeFilter(modeOpt.id)}
                    className={`bk-control px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                      active
                        ? 'bk-btn-primary'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {modeOpt.label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={onToggleVerifiedOnly}
                className={`bk-control inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                  verifiedOnly
                    ? 'bk-active-primary'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Verified Only</span>
              </button>

              <button
                type="button"
                onClick={() => setNegotiableOnly((v) => !v)}
                className={`bk-control inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                  negotiableOnly
                    ? 'bk-active-accent'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Tag className="h-3.5 w-3.5" />
                <span>Negotiable</span>
              </button>
            </div>

            {(selectedState !== 'ALL' ||
              selectedCity !== 'ALL' ||
              selectedVillage !== 'ALL' ||
              selectedCategory !== 'All' ||
              queryText.trim()) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {(selectedState !== 'ALL' || selectedCity !== 'ALL' || selectedVillage !== 'ALL') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedState('ALL');
                      setSelectedCity('ALL');
                      setSelectedVillage('ALL');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bk-inset px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-red-400 cursor-pointer"
                  >
                    <span>{currentLocationLabel}</span>
                    <X className="h-3 w-3" />
                  </button>
                )}
                {selectedCategory !== 'All' && (
                  <button
                    type="button"
                    onClick={() => handleSelectCategory('All')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bk-inset px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-red-400 cursor-pointer"
                  >
                    <span>
                      {selectedCategory}
                      {selectedSubcategory !== 'All' ? ` › ${selectedSubcategory}` : ''}
                    </span>
                    <X className="h-3 w-3" />
                  </button>
                )}
                {queryText.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setQueryText('');
                      setAiAssist(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bk-inset px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-red-400 cursor-pointer"
                  >
                    <span>“{queryText.trim()}”</span>
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Easy Quick-Browse Category Icons Menu Strip + Expand All Categories Grid Toggle */}
          <div className="space-y-2.5 border-t border-slate-100 dark:border-slate-800 pt-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Browse All Categories ({verticalCategories.length})
              </span>
              <button
                type="button"
                onClick={() => setShowAllCategoriesGrid((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-semibold bk-primary-text hover:underline cursor-pointer"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>{showAllCategoriesGrid ? 'Compact Strip' : 'Show Full Category Grid'}</span>
              </button>
            </div>

            <div
              className={
                showAllCategoriesGrid
                  ? 'grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5'
                  : 'flex items-center gap-2 overflow-x-auto no-scrollbar pb-1'
              }
            >
              {(['All', ...verticalCategories] as const).map((cat) => {
                const active = selectedCategory === cat;
                const showIcons = siteTheme.showCategoryIconBar !== false;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleSelectCategory(cat)}
                    className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold cursor-pointer transition-colors min-h-[42px] ${
                      showAllCategoriesGrid ? 'justify-start text-left' : 'whitespace-nowrap shrink-0'
                    } ${
                      active
                        ? 'bk-btn-primary'
                        : 'bk-control bk-hover-primary border border-slate-200/90 dark:border-slate-700/80 bk-inset text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {showIcons &&
                      (cat === 'All' ? (
                        <ThemeIcon
                          slot={activeVertical}
                          withTile={!active}
                          className="h-3.5 w-3.5 shrink-0"
                        />
                      ) : (
                        <ThemeIcon
                          choice={CATEGORY_ICON_CHOICE_MAP[cat] || 'tag'}
                          withTile={!active}
                          className="h-3.5 w-3.5 shrink-0"
                        />
                      ))}
                    <span className={showAllCategoriesGrid ? 'line-clamp-1' : ''}>
                      {cat === 'All' ? t.allCategories : cat}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subcategory Quick-Browse Strip (Appears cleanly when a Category is selected) */}
          {selectedCategory !== 'All' && availableSubcategories.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-t border-slate-100 dark:border-slate-800 pt-3 pb-1">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 pr-1 shrink-0">
                Subcategory:
              </span>
              <button
                type="button"
                onClick={() => setSelectedSubcategory('All')}
                className={`border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[36px] ${
                  selectedSubcategory === 'All'
                    ? 'bk-btn-accent border-transparent'
                    : 'bk-control bk-hover-accent border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                All {selectedCategory}
              </button>
              {availableSubcategories.map((sub) => {
                const active = selectedSubcategory === sub;
                return (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setSelectedSubcategory(sub)}
                    className={`border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[36px] ${
                      active
                        ? 'bk-btn-accent border-transparent'
                        : 'bk-control bk-hover-accent border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {sub}
                  </button>
                );
              })}
            </div>
          )}

          {/* AI Auto-Correct Banner */}
          {aiSearchEnabled &&
            aiAssist?.didYouMean &&
            aiAssist.correctedQuery.toLowerCase() !== queryText.trim().toLowerCase() && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3 text-sm">
                <p className="text-slate-600 dark:text-slate-300">
                  {t.didYouMean}{' '}
                  <button
                    type="button"
                    onClick={() => setQueryText(aiAssist.correctedQuery)}
                    className="font-semibold bk-primary-text underline cursor-pointer"
                  >
                    {aiAssist.correctedQuery}
                  </button>
                  ?
                </p>
              </div>
            )}

          {/* Collapsible Advanced Filters & Budget Drawer */}
          {showFiltersDrawer && (
            <div className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-4">

              {/* Price, Radius & Vertical Attributes */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset px-3.5 py-2.5 md:col-span-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      Distance Radius
                    </span>
                    <span className="font-mono-tabular font-semibold bk-primary-text">
                      {radiusKm >= 2500 ? 'Countrywide' : `${radiusKm} km`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={2500}
                    step={25}
                    value={radiusKm}
                    onChange={(e) => setRadiusKm(Number(e.target.value))}
                    style={{ accentColor: 'var(--bk-primary)' }}
                    className="mt-2 h-1.5 w-full cursor-pointer"
                  />
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset px-3.5 py-2.5 md:col-span-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      Max Budget ({currency})
                    </span>
                    <span className="font-mono-tabular font-semibold bk-primary-text">
                      {maxBudgetUsd >= budgetBounds.max
                        ? 'Any Budget'
                        : formatCurrency(maxBudgetUsd, 'USD', currency)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={budgetBounds.step}
                    max={budgetBounds.max}
                    step={budgetBounds.step}
                    value={maxBudgetUsd}
                    onChange={(e) => setMaxBudgetUsd(Number(e.target.value))}
                    style={{ accentColor: 'var(--bk-accent)' }}
                    className="mt-2 h-1.5 w-full cursor-pointer"
                  />
                </div>

                <div className="flex items-center gap-2 md:col-span-4">
                  <input
                    type="number"
                    min={0}
                    value={minPriceLocal}
                    onChange={(e) => setMinPriceLocal(e.target.value)}
                    placeholder={`Min ${currency}`}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 font-mono-tabular text-xs min-h-[42px]"
                  />
                  <span className="text-xs text-slate-400">–</span>
                  <input
                    type="number"
                    min={0}
                    value={maxPriceLocal}
                    onChange={(e) => setMaxPriceLocal(e.target.value)}
                    placeholder={`Max ${currency}`}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 font-mono-tabular text-xs min-h-[42px]"
                  />
                </div>
              </div>

              {/* Channel, Condition, Vertical Filters & Preferences */}
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={listingModeFilter}
                  onChange={(e) => setListingModeFilter(e.target.value as 'all' | ListingMode)}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs font-medium min-h-[40px] cursor-pointer"
                >
                  <option value="all">All Store & Ads</option>
                  <option value="store_product">Store Products (COD)</option>
                  <option value="classified_ad">Ads Posts</option>
                </select>

                <select
                  value={selectedCondition}
                  onChange={(e) => setSelectedCondition(e.target.value as ListingCondition | 'All')}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs font-medium min-h-[40px] cursor-pointer"
                >
                  <option value="All">All Conditions</option>
                  {LISTING_CONDITIONS.map((cond) => (
                    <option key={cond} value={cond}>
                      {cond}
                    </option>
                  ))}
                </select>

                {activeVertical === 'real_estate' && (
                  <select
                    value={propertyIntentFilter}
                    onChange={(e) =>
                      setPropertyIntentFilter(e.target.value as 'All' | 'For Sale' | 'For Rent')
                    }
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs font-medium min-h-[40px] cursor-pointer"
                  >
                    <option value="All">Buy & Rent</option>
                    <option value="For Sale">For Sale Only</option>
                    <option value="For Rent">For Rent Only</option>
                  </select>
                )}

                {activeVertical === 'auto' && (
                  <select
                    value={fuelFilter}
                    onChange={(e) =>
                      setFuelFilter(
                        e.target.value as 'All' | 'Petrol' | 'Diesel' | 'Electric' | 'Hybrid'
                      )
                    }
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs font-medium min-h-[40px] cursor-pointer"
                  >
                    <option value="All">All Fuel Types</option>
                    <option value="Petrol">Petrol</option>
                    <option value="Diesel">Diesel</option>
                    <option value="Electric">Electric</option>
                    <option value="Hybrid">Hybrid</option>
                  </select>
                )}

                <button
                  type="button"
                  onClick={() => setNegotiableOnly((v) => !v)}
                  className={`bk-control inline-flex items-center gap-1.5 border px-3 py-2 text-xs font-medium cursor-pointer min-h-[40px] ${
                    negotiableOnly
                      ? 'bk-active-accent'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Tag className="h-3.5 w-3.5" />
                  Negotiable
                </button>

                {currencyEnabled && (
                  <select
                    value={currency}
                    onChange={(e) => void setCurrency(e.target.value as CurrencyCode)}
                    aria-label="Currency"
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-2.5 py-2 font-mono-tabular text-xs font-medium min-h-[40px] cursor-pointer"
                  >
                    {CURRENCIES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                )}

                <select
                  value={language}
                  onChange={(e) => void setLanguage(e.target.value as LanguageCode)}
                  aria-label="Language"
                  className="rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-2.5 py-2 text-xs font-medium min-h-[40px] cursor-pointer"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label}
                    </option>
                  ))}
                </select>

                {darkModeEnabled && (
                  <button
                    type="button"
                    onClick={() => void toggleDarkMode()}
                    aria-label="Toggle color theme"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  </button>
                )}
              </div>

              {/* Toggles + Pin/Save Actions */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <ToggleSwitch
                  checked={verifiedOnly}
                  onChange={onToggleVerifiedOnly}
                  label={t.verifiedOnly}
                  icon={<ShieldCheck className="h-4 w-4 bk-primary-text" />}
                />
                <ToggleSwitch
                  checked={compactMode}
                  onChange={onToggleCompactMode}
                  label="Compact Grid"
                  icon={<LayoutGrid className="h-4 w-4" />}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  {pinsAlertsEnabled && (
                    <>
                      <button
                        type="button"
                        onClick={handlePinCurrentLocation}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {isCurrentFilterPinned ? (
                          <PinOff className="h-3.5 w-3.5 bk-accent-text" />
                        ) : (
                          <Pin className="h-3.5 w-3.5 bk-primary-text" />
                        )}
                        {isCurrentFilterPinned ? 'Unpin Area' : 'Pin Current Area'}
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveCurrentSearch}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <BellPlus className="h-3.5 w-3.5 bk-primary-text" />
                        Save Search Alert
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleCopyShareUrl()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Share Search
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold bk-accent-text hover:underline cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset All Filters
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Optional Pinned Locations & Saved Alerts Panel (Shown only when opened) */}
        {pinsAlertsEnabled && showPinsAndSaved && (
          <div className="bk-surface border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                <Pin className="h-3.5 w-3.5 bk-accent-text" />
                Pinned Areas, Listings &amp; Saved Alerts
              </span>
              <button
                type="button"
                onClick={() => setShowPinsAndSaved(false)}
                className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                Hide
              </button>
            </div>
            {totalPinsAndSaved === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No pins or saved alerts yet. Use Filters → Pin Current Area or the card menu to save shortcuts.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {pinnedFilters.map((preset) => (
                  <div
                    key={preset.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bk-inset pl-3 pr-1.5 py-1.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onChangeVertical(preset.vertical);
                        setSelectedState(preset.stateName);
                        setSelectedCity(preset.cityName);
                        setSelectedVillage(preset.villageName);
                      }}
                      className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
                    >
                      <ThemeIcon slot="location" className="h-3 w-3 bk-accent-text" />
                      <span>{preset.label}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => togglePinFilter(preset)}
                      aria-label={`Unpin ${preset.label}`}
                      className="rounded-lg p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {pinnedListingsList.map((item) => (
                  <div
                    key={item.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bk-inset pl-2.5 pr-1.5 py-1.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectListing(item)}
                      className="inline-flex items-center gap-2 font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
                    >
                      <span className="max-w-[16ch] truncate">{item.title}</span>
                      <span className="font-mono-tabular bk-primary-text">
                        {formatCurrency(item.price, item.currency, currency)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => togglePinListing(item.id)}
                      aria-label={`Unpin ${item.title}`}
                      className="rounded-lg p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {savedSearches.map((preset) => (
                  <div
                    key={preset.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bk-inset pl-3 pr-1.5 py-1.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => handleApplySavedSearchPreset(preset)}
                      className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
                    >
                      <ThemeIcon slot="search" className="h-3 w-3 bk-primary-text" />
                      <span>{preset.label}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSavedSearchPreset(preset.id)}
                      aria-label={`Remove ${preset.label}`}
                      className="rounded-lg p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Single Clean Results Summary + Sort + View Mode Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
              {filteredListings.length}
            </span>
            <span>
              {filteredListings.length === 1 ? 'listing' : 'listings'} in{' '}
              <strong className="text-slate-900 dark:text-white">{currentLocationLabel}</strong>
              {selectedCategory !== 'All' && ` · ${selectedCategory}`}
              {selectedSubcategory !== 'All' && ` › ${selectedSubcategory}`}
            </span>
            {(activeFiltersCount > 0 || selectedCategory !== 'All' || queryText) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs font-semibold bk-primary-text hover:underline cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {cartCount > 0 && (
              <button
                type="button"
                onClick={() => setShowCartDrawer(true)}
                className="bk-btn-primary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer min-h-[38px]"
              >
                <ThemeIcon slot="cart" className="h-3.5 w-3.5" />
                <span>Cart ({cartCount})</span>
              </button>
            )}

            {pinsAlertsEnabled && totalPinsAndSaved > 0 && (
              <button
                type="button"
                onClick={() => setShowPinsAndSaved((v) => !v)}
                className="bk-surface bk-control bk-hover-primary inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer min-h-[38px]"
              >
                <Pin className="h-3.5 w-3.5 bk-accent-text" />
                <span>Saved ({totalPinsAndSaved})</span>
              </button>
            )}

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort listings"
              className="bk-surface bk-control border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer min-h-[38px]"
            >
              <option value="nearest">Nearest First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Most Popular</option>
            </select>

            {mapsEnabled && (
              <div
                role="group"
                aria-label="Listings view mode"
                className="bk-surface bk-control inline-flex items-center border border-slate-200 dark:border-slate-700 p-0.5"
              >
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`bk-control inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bk-btn-primary'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Grid</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('map')}
                  className={`bk-control inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    viewMode === 'map'
                      ? 'bk-btn-primary'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <MapIcon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Map</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onOpenSlideMenu}
              aria-label="Open quick menu"
              className="bk-surface bk-control bk-hover-primary hidden md:inline-flex h-9 w-9 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <ThemeIcon slot="menu" className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Section 3: Main Listings Grid OR Map (Front and Center) */}
        {filteredListings.length === 0 ? (
          <div className="bk-surface border border-slate-200 dark:border-slate-800 p-12 text-center">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              {t.noListingsTitle}
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {t.noListingsBody}
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="bk-btn-primary mt-5 px-4 py-2.5 text-sm font-semibold cursor-pointer"
            >
              Show All Listings in {browseCountry.name}
            </button>
          </div>
        ) : mapsEnabled && viewMode === 'map' ? (
          <MarketplaceClusterMap
            listings={filteredListings.map((entry) => entry.item)}
            onSelectListing={onSelectListing}
          />
        ) : (
          <div className={`grid grid-cols-1 gap-6 ${gridColumnsClass}`}>
            {filteredListings.slice(0, visibleCount).map(({ item, distanceKm }) => {
              const isSaved = savedListingIds.includes(item.id);
              const isPinned = pinnedListingIds.includes(item.id);
              const isFollowedSeller = followedSellerIds.includes(item.sellerId);
              const isNegotiable = item.seoKeywords?.some((k) => k.toLowerCase() === 'negotiable');
              const menuOpen = openCardMenuId === item.id;
              const hasActiveBoost = Boolean(
                item.boostTier &&
                  item.boostTier !== 'none' &&
                  (!item.boostExpiresAt || item.boostExpiresAt > Date.now())
              );
              const priceDropPct =
                item.previousPrice && item.previousPrice > item.price
                  ? Math.round(((item.previousPrice - item.price) / item.previousPrice) * 100)
                  : 0;

              const metaParts: string[] = [];
              if (hasActiveBoost) {
                metaParts.push(
                  item.boostTier === 'spotlight_30d'
                    ? 'Spotlight'
                    : item.boostTier === 'featured_7d'
                    ? 'Featured'
                    : 'Urgent'
                );
              }
              if (item.listingMode === 'store_product') {
                metaParts.push(item.codAvailable ? 'Store · COD' : 'Store');
              }
              metaParts.push(item.subcategory || item.category);
              if (item.vertical === 'real_estate') {
                if (item.listingIntent) metaParts.push(item.listingIntent);
                if (typeof item.bedrooms === 'number' && item.bedrooms > 0) {
                  metaParts.push(`${item.bedrooms} Beds`);
                }
                if (typeof item.areaSqFt === 'number' && item.areaSqFt > 0) {
                  metaParts.push(`${item.areaSqFt.toLocaleString()} sq.ft`);
                }
              } else if (item.vertical === 'auto') {
                if (item.modelYear) metaParts.push(String(item.modelYear));
                if (typeof item.mileageKm === 'number') {
                  metaParts.push(`${item.mileageKm.toLocaleString()} km`);
                }
                if (item.fuelType) metaParts.push(item.fuelType);
              } else {
                metaParts.push(item.condition);
                metaParts.push(distanceKm < 1 ? 'Nearby' : `${distanceKm} km`);
              }
              if (isNegotiable) {
                metaParts.push('Negotiable');
              }

              return (
                <article
                  key={item.id}
                  onClick={() => onSelectListing(item)}
                  className="bk-listing-card bk-surface group relative flex flex-col overflow-hidden border border-slate-200 dark:border-slate-800 hover:-translate-y-0.5 cursor-pointer"
                >
                  <div className={`relative ${cardAspectClass} w-full overflow-hidden bg-slate-100 dark:bg-slate-900`}>
                    <ListingVisual
                      imageUrls={item.imageUrls}
                      title={item.title}
                      category={item.category}
                      dataSaver={dataSaverMode}
                      className="transition-transform duration-300 group-hover:scale-[1.03]"
                    />

                    <div
                      data-card-menu={item.id}
                      className="absolute right-3 top-3 flex items-center gap-1.5"
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void toggleSaveListing(item.id);
                        }}
                        aria-label={isSaved ? 'Remove from saved' : 'Save listing'}
                        className={`bk-control flex h-10 w-10 items-center justify-center border backdrop-blur-md transition-colors cursor-pointer ${
                          isSaved
                            ? 'bk-btn-accent border-transparent'
                            : 'border-white/40 bg-black/45 text-white hover:bg-black/65'
                        }`}
                      >
                        <Bookmark className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenCardMenuId((cur) => (cur === item.id ? null : item.id));
                        }}
                        aria-label="Listing options menu"
                        aria-expanded={menuOpen}
                        className={`bk-control flex h-10 w-10 items-center justify-center border backdrop-blur-md transition-colors cursor-pointer ${
                          isPinned
                            ? 'bk-btn-primary border-transparent'
                            : 'border-white/40 bg-black/45 text-white hover:bg-black/65'
                        }`}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>

                      {menuOpen && (
                        <div
                          role="menu"
                          onClick={(e) => e.stopPropagation()}
                          className="bk-surface absolute right-0 top-11 z-30 w-48 border border-slate-200 dark:border-slate-700 p-1.5 shadow-xl"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              togglePinListing(item.id);
                              setOpenCardMenuId(null);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            {isPinned ? (
                              <PinOff className="h-3.5 w-3.5 bk-accent-text" />
                            ) : (
                              <Pin className="h-3.5 w-3.5 bk-primary-text" />
                            )}
                            {isPinned ? 'Unpin' : 'Pin to Saved'}
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              void toggleSaveListing(item.id);
                              setOpenCardMenuId(null);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Bookmark className="h-3.5 w-3.5" />
                            {isSaved ? 'Remove from Saved' : 'Save to Watchlist'}
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              void handleCopyShareUrl(item);
                              setOpenCardMenuId(null);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Share2 className="h-3.5 w-3.5" />
                            Copy Share Link
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              onSelectListing(item);
                              setOpenCardMenuId(null);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium bk-primary-text hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Open Details
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              onViewProfile?.({
                                userId: item.sellerId,
                                username: item.sellerUsername,
                                displayName: item.sellerName,
                                verified: item.sellerVerified,
                                countryCode: item.countryCode,
                              });
                              setOpenCardMenuId(null);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <User className="h-3.5 w-3.5" />
                            View Seller
                          </button>
                          {abuseReportingEnabled && (
                            <>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  openReportModal({
                                    targetType: 'listing',
                                    targetId: item.id,
                                    targetTitle: item.title,
                                    targetOwnerId: item.sellerId,
                                    subtitle: `${item.category} · ${item.city}`,
                                  });
                                  setOpenCardMenuId(null);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-red-600 dark:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <Flag className="h-3.5 w-3.5" />
                                Report Ad / Product
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  const isStore = item.listingMode === 'store_product' || Boolean(item.storeName);
                                  openReportModal({
                                    targetType: isStore ? 'service' : 'profile',
                                    targetId: item.sellerId,
                                    targetTitle: item.storeName || item.sellerName,
                                    targetOwnerId: item.sellerId,
                                    subtitle: `${item.city}, ${item.countryCode}`,
                                  });
                                  setOpenCardMenuId(null);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <ShieldCheck className="h-3.5 w-3.5" />
                                {item.listingMode === 'store_product' || item.storeName
                                  ? 'Report Store / Service'
                                  : 'Report Seller Profile'}
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className={`flex flex-1 flex-col justify-between ${cardBodyPaddingClass}`}>
                    <div>
                      <p
                        className={`truncate font-mono-tabular text-slate-500 dark:text-slate-400 ${
                          siteTheme.cardStyle === 'editorial'
                            ? 'text-[11px] uppercase tracking-wider'
                            : 'text-xs'
                        }`}
                      >
                        {metaParts.join(' · ')}
                      </p>

                      <h3
                        className={`line-clamp-2 font-display font-semibold leading-snug text-slate-900 dark:text-slate-100 ${
                          siteTheme.cardStyle === 'compact_spec'
                            ? 'mt-1 text-sm sm:text-[15px]'
                            : siteTheme.cardStyle === 'editorial'
                            ? 'mt-2 text-base sm:text-lg'
                            : 'mt-1.5 text-base'
                        }`}
                      >
                        {item.title}
                      </h3>
                    </div>

                    <div
                      className={`flex items-end justify-between border-t border-slate-100 dark:border-slate-800 ${
                        siteTheme.cardStyle === 'compact_spec' ? 'mt-3 pt-2.5' : 'mt-4 pt-3.5'
                      }`}
                    >
                      <div>
                        <p className="font-mono-tabular text-lg font-semibold text-slate-900 dark:text-white">
                          {formatCurrency(item.price, item.currency, currency)}
                          {priceDropPct > 0 && item.previousPrice && (
                            <span className="ml-2 text-xs font-medium bk-accent-text">
                              <span className="line-through opacity-75">
                                {formatCurrency(item.previousPrice, item.currency, currency)}
                              </span>{' '}
                              -{priceDropPct}%
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 truncate max-w-[20ch] text-xs text-slate-500 dark:text-slate-400">
                          {item.village ? `${item.village}, ` : ''}
                          {item.city}, {item.state}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onViewProfile?.({
                            userId: item.sellerId,
                            username: item.sellerUsername,
                            displayName: item.sellerName,
                            verified: item.sellerVerified,
                            countryCode: item.countryCode,
                          });
                        }}
                        title={`Inspect ${item.sellerName}'s profile`}
                        className="flex items-center gap-1 rounded-lg px-1.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                      >
                        {isFollowedSeller && (
                          <span title="Followed Seller" className="inline-flex">
                            <UserCheck className="h-3.5 w-3.5 bk-accent-text shrink-0" />
                          </span>
                        )}
                        {item.listingMode === 'store_product' && (
                          <Store className="h-3.5 w-3.5 bk-primary-text shrink-0" />
                        )}
                        <VerificationTicksBadge legacyVerified={item.sellerVerified} compact />
                        <span className="max-w-[12ch] truncate underline-offset-2 hover:underline">
                          {item.storeName ||
                            (item.sellerUsername ? `@${item.sellerUsername}` : item.sellerName)}
                        </span>
                        {siteTheme.cardStyle === 'editorial' && (
                          <ArrowUpRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100 bk-accent-text shrink-0" />
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {viewMode === 'grid' && filteredListings.length > visibleCount && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + 18)}
              className="bk-surface bk-control bk-hover-primary border border-slate-300 dark:border-slate-700 px-6 py-3 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              Load More Listings ({filteredListings.length - visibleCount} remaining)
            </button>
          </div>
        )}

        {/* Recently Viewed (Appears only after inspecting listings) */}
        {recentlyViewedList.length > 0 && (
          <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-6">
            <h2 className="inline-flex items-center gap-2 font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              <History className="h-4 w-4 bk-primary-text" />
              Recently Viewed
            </h2>
            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
              {recentlyViewedList.map((rv) => (
                <button
                  key={`rv-${rv.id}`}
                  type="button"
                  onClick={() => onSelectListing(rv)}
                  className="bk-surface bk-control bk-hover-primary flex w-60 shrink-0 items-center gap-3 border border-slate-200 dark:border-slate-800 p-2.5 text-left cursor-pointer transition-colors"
                >
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-900">
                    <ListingVisual
                      imageUrls={rv.imageUrls}
                      title={rv.title}
                      category={rv.category}
                      dataSaver={dataSaverMode}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                      {rv.title}
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-xs font-bold bk-primary-text">
                      {formatCurrency(rv.price, rv.currency, currency)}
                    </p>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {rv.city}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Help & Support Discovery Strip */}
        {supportEnabled && (
          <div className="bk-surface border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div className="w-10 h-10 bk-control bg-slate-100 dark:bg-slate-800/80 flex items-center justify-center shrink-0">
                <ThemeIcon slot="support" className="w-5 h-5 bk-primary-text" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Need help, spotted a glitch, or want to report a suspicious ad or seller?
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Use quick self-help troubleshooters, track safety reports, or message {heroBrandName} Support directly.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openSupportCenter({ initialTab: 'solutions', pageContext: 'explore' })}
                className="bk-control min-h-[42px] px-4 py-2 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Help &amp; Quick Fixes
              </button>
              <button
                type="button"
                onClick={() =>
                  openSupportCenter({
                    initialTab: 'contact',
                    initialCategory: 'bug_glitch',
                    pageContext: 'explore',
                  })
                }
                className="bk-btn-primary min-h-[42px] px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Report Issue / Bug
              </button>
            </div>
          </div>
        )}

        {/* Sponsored Footer Zone */}
        <DynamicAdZone
          pageLocation="explore_bottom"
          activeVertical={activeVertical}
          onSelectListing={onSelectListing}
          onOpenCreateAd={() => onOpenCreateAd?.()}
        />
      </section>
    </div>
  );
};
