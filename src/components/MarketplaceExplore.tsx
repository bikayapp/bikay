import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  BellPlus,
  Bookmark,
  Camera,
  Check,
  ChevronDown,
  HelpCircle,
  Clock,
  Compass,
  Crown,
  ExternalLink,
  Film,
  Flag,
  Flame,
  Globe,
  Heart,
  History,
  LayoutGrid,
  Loader2,
  Map as MapIcon,
  MapPin,
  Mic,
  Moon,
  MoreVertical,
  Navigation,
  Pin,
  PinOff,
  Plus,
  Repeat2,
  RotateCcw,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Sun,
  Tag,
  TrendingDown,
  User,
  X,
  Zap,
} from 'lucide-react';
import { toSafeExternalUrl } from '../lib/urlSafety';
import {
  getSubcategoriesForCategory,
  isCategoryRelevantForCountry,
  matchesSubcategoryFilter,
} from '../data/categories';
import { GlobalTaxonomyBrowser } from './GlobalTaxonomyBrowser';
import { DynamicFilterPanel } from './DynamicFilterPanel';
import {
  filterListingsByDynamicAttributes,
  mapLegacyListingToTaxonomy,
  mapTaxonomyToLegacyVerticalAndCategory,
  resolveSearchFilterSchema,
} from '../lib/taxonomyEngine';
import type { GlobalHubId, TaxonomyCategory } from '../types/taxonomy';
import {
  CATEGORY_VISUAL_STYLES,
  MOTOR_PRICE_BUCKETS_USD,
  POPULAR_MOTOR_MAKES,
  POPULAR_MOTOR_MODELS,
  ROTATING_SEARCH_HINTS,
} from '../data/categoryVisuals';
import {
  getCountryCategoryPreset,
  getCountryJobsQuickFilters,
  getCountryMobileQuickFilters,
  getCountryRealEstateQuickFilters,
  getTopBrandsForCountryVertical,
} from '../data/countryMarketPresets';
import { BIKAY_MARK_PATH } from '../data/catalogSeed';
import {
  calculateDistanceKm,
  convertCurrency,
  CURRENCIES,
  formatCurrency,
  formatCurrencyOptionLabel,
  LANGUAGES,
  VOICE_SPEECH_LOCALES,
} from '../data/localization';
import { getCountryIslands, getWorldCountry } from '../data/worldLocations';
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
import { BrandBadgeIcon } from './BrandBadgeIcon';
import { ListingVisual } from './ListingVisual';
import { ThemeIcon } from './ThemeIcon';
import { ToggleSwitch } from './ToggleSwitch';
import { VerificationTicksBadge } from './VerificationTicksBadge';
import {
  analyzeSearchQueryLocally,
  buildInstantSearchSuggestions,
  type SearchSuggestionItem,
} from '../lib/searchSuggestionsEngine';
import {
  buildSmartDiscoverySections,
  computeLatestPopularScore,
  computePopularityScore,
  getBoostWeight,
  getListingCreatedMs,
} from '../lib/feedRanker';

import {
  formatAreaInCountryPrimaryUnit,
  formatDistanceForCountry,
  getStoredUnitSystem,
} from '../data/countryMarketPresets';

const MarketplaceClusterMap = lazy(() =>
  import('./GoogleMapLocation').then((m) => ({ default: m.MarketplaceClusterMap }))
);
const CountryToolkitModal = lazy(() =>
  import('./CountryToolkitModal').then((m) => ({ default: m.CountryToolkitModal }))
);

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
  onOpenShops?: () => void;
  onOpenShop?: (target: { shopId?: string; shopUsername?: string; ownerId?: string }) => void;
  onViewProfile?: (target: ProfileTargetHint) => void;
  onOpenCreateAd?: (listing?: Listing) => void;
}

type SortOption = 'smart' | 'latest' | 'popular' | 'recommended' | 'nearest' | 'price_asc' | 'price_desc';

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
  onSelectListing,
  onOpenSell,
  onOpenShops,
  onOpenShop,
  onViewProfile,
  onOpenCreateAd,
}) => {
  const {
    userPublic,
    listings,
    shops,
    getListingEngagementSummary,
    toggleListingEngagement,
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
    resetToHomeCountry,
    setShowLocationPicker,
    selectedState,
    setSelectedState,
    selectedCity,
    setSelectedCity,
    selectedVillage,
    setSelectedVillage,
    selectedIsland,
    setSelectedIsland,
    runAutoLocationDetector,
    userCoords,
    setUserCoords,
    radiusKm,
    setRadiusKm,
    savedListingIds,
    toggleSaveListing,
    favoriteListingIds,
    toggleFavoriteListing,
    myWallShares,
    reshareToWall,
    removeWallReshare,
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
    siteTheme,
    cartItems,
    addToCart,
    t,
    showToast,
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
  const sellPageEnabled = isFeatureEnabled('page_sell_post');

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
  const [sortBy, setSortBy] = useState<SortOption>('smart');
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [locatingGps, setLocatingGps] = useState(false);

  const budgetBounds = BUDGET_CAP_USD[activeVertical] || BUDGET_CAP_USD.products;
  const [maxBudgetUsd, setMaxBudgetUsd] = useState<number>(budgetBounds.max);
  const [showFiltersDrawer, setShowFiltersDrawer] = useState(false);
  const [showCountryToolkit, setShowCountryToolkit] = useState<boolean>(false);
  const [showAllCategoriesGrid, setShowAllCategoriesGrid] = useState(false);
  const [showGlobalHubs, setShowGlobalHubs] = useState(false);
  const [categoryFilterQuery, setCategoryFilterQuery] = useState('');
  const [showPinsAndSaved, setShowPinsAndSaved] = useState(false);
  const [savedOnlyFilter, setSavedOnlyFilter] = useState(false);
  const [videosOnlyFilter, setVideosOnlyFilter] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 520);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const [motorQuickTab, setMotorQuickTab] = useState<'make' | 'model' | 'city' | 'price'>('make');
  const [reQuickTab, setReQuickTab] = useState<'type' | 'city_island' | 'size' | 'areas'>('type');
  const [mobileQuickTab, setMobileQuickTab] = useState<'brand' | 'model' | 'storage' | 'verify'>('brand');
  const [jobsQuickTab, setJobsQuickTab] = useState<'role' | 'mode' | 'city' | 'pay'>('role');
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [openCardMenuId, setOpenCardMenuId] = useState<string | null>(null);
  const [selectedHubId, setSelectedHubId] = useState<GlobalHubId | 'all'>('all');
  const [selectedTaxCategoryId, setSelectedTaxCategoryId] = useState<string | 'all'>('all');
  const [selectedTaxSubcategoryId, setSelectedTaxSubcategoryId] = useState<string | 'all'>('all');
  const [selectedProductTypeId, setSelectedProductTypeId] = useState<string | 'all'>('all');
  const [dynamicFilters, setDynamicFilters] = useState<Record<string, string | number | boolean>>({});
  const pendingCategoryRef = useRef<ListingCategory | 'All' | null>(null);

  const [aiAssist, setAiAssist] = useState<AISearchAssistResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [highlightedSuggestionIdx, setHighlightedSuggestionIdx] = useState(-1);
  const [visibleCount, setVisibleCount] = useState(20);
  const [isVoiceListening, setIsVoiceListening] = useState(false);

  const searchBoxRef = useRef<HTMLDivElement>(null);
  const catalogSectionRef = useRef<HTMLElement>(null);
  const speechRecRef = useRef<{ stop: () => void; abort?: () => void } | null>(null);

  const voiceSearchSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const win = window as unknown as {
      SpeechRecognition?: unknown;
      webkitSpeechRecognition?: unknown;
    };
    return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
  }, []);

  useEffect(() => {
    return () => {
      try {
        speechRecRef.current?.abort?.();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  const handleToggleVoiceSearch = () => {
    if (isVoiceListening) {
      try {
        speechRecRef.current?.stop();
      } catch {
        // ignore
      }
      setIsVoiceListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((ev: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
        abort: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((ev: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
        abort: () => void;
      };
    };

    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechCtor) {
      showToast('Voice search is not supported on this browser.');
      return;
    }

    try {
      const rec = new SpeechCtor();
      rec.lang = VOICE_SPEECH_LOCALES[language] || 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      speechRecRef.current = rec;
      setIsVoiceListening(true);

      rec.onresult = (event) => {
        const spoken = event.results?.[0]?.[0]?.transcript?.trim();
        if (spoken) {
          setQueryText(spoken);
          recordSearchQuery(spoken);
          setShowSuggestions(false);
          showToast(`Searching for "${spoken}"`);
        }
      };
      rec.onerror = () => {
        setIsVoiceListening(false);
        showToast('Microphone unavailable — please type or check mic permission.');
      };
      rec.onend = () => {
        setIsVoiceListening(false);
      };
      rec.start();
    } catch {
      setIsVoiceListening(false);
      showToast('Could not start voice search.');
    }
  };

  // Rotate search placeholder prompts cleanly like mobile marketplace discovery apps
  useEffect(() => {
    const hints = ROTATING_SEARCH_HINTS[activeVertical] || ROTATING_SEARCH_HINTS.products;
    const interval = window.setInterval(() => {
      setPlaceholderIndex((prev) => (prev + 1) % hints.length);
    }, 2800);
    return () => window.clearInterval(interval);
  }, [activeVertical]);

  const rotatingSearchHint = useMemo(() => {
    const hints = ROTATING_SEARCH_HINTS[activeVertical] || ROTATING_SEARCH_HINTS.products;
    return hints[placeholderIndex % hints.length] || t.searchPlaceholder;
  }, [activeVertical, placeholderIndex, t.searchPlaceholder]);

  const verticalCategories = useMemo(
    () =>
      getCategoriesForVertical(activeVertical).filter((cat) =>
        isCategoryRelevantForCountry(cat, browseCountry.code)
      ),
    [activeVertical, browseCountry.code]
  );

  const availableSubcategories = useMemo(
    () => getSubcategoriesForCategory(selectedCategory, browseCountry.code),
    [selectedCategory, browseCountry.code]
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
    setMaxBudgetUsd((BUDGET_CAP_USD[activeVertical] || BUDGET_CAP_USD.products).max);
    setPropertyIntentFilter('All');
    setFuelFilter('All');
    const queuedCategory = pendingCategoryRef.current;
    pendingCategoryRef.current = null;
    if (queuedCategory !== null) {
      if (queuedCategory === 'All' || getCategoriesForVertical(activeVertical).includes(queuedCategory)) {
        setSelectedCategory(queuedCategory);
        setSelectedSubcategory('All');
        return;
      }
    }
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
    setCategoryFilterQuery('');
  };

  useEffect(() => {
    setVisibleCount(18);
  }, [
    activeVertical,
    selectedState,
    selectedCity,
    selectedVillage,
    selectedIsland,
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
      selectedIsland !== 'ALL'
        ? `${selectedIsland}, ${selectedCity !== 'ALL' ? selectedCity : browseCountry.name}`
        : selectedVillage !== 'ALL'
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
    selectedIsland,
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

  const localSearchIntel = useMemo(
    () => analyzeSearchQueryLocally(queryText, browseCountry.code, listings, activeVertical),
    [queryText, browseCountry.code, listings, activeVertical]
  );

  useEffect(() => {
    setHighlightedSuggestionIdx(-1);
  }, [queryText]);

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
      setSelectedIsland(detected.islandName || 'ALL');
      showToast(
        `GPS centered at ${detected.islandName || detected.villageName}, ${detected.cityName} (${detected.countryName})`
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

  const { categoryCounts, subcategoryCounts } = useMemo(() => {
    const catMap: Record<string, number> = {};
    const subMap: Record<string, number> = {};
    for (const item of listings) {
      if (item.countryCode !== browseCountry.code || item.vertical !== activeVertical) continue;
      if (reportedListingIds.includes(item.id) || blockedSellerIds.includes(item.sellerId)) continue;
      catMap[item.category] = (catMap[item.category] || 0) + 1;
      if (item.subcategory) {
        const key = `${item.category}::${item.subcategory}`;
        subMap[key] = (subMap[key] || 0) + 1;
      }
    }
    return { categoryCounts: catMap, subcategoryCounts: subMap };
  }, [listings, browseCountry.code, activeVertical, reportedListingIds, blockedSellerIds]);

  const filteredCategoryTiles = useMemo(() => {
    const q = categoryFilterQuery.trim().toLowerCase();
    if (!q) return ['All', ...verticalCategories] as const;
    return verticalCategories.filter((cat) => {
      if (cat.toLowerCase().includes(q)) return true;
      const subs = getSubcategoriesForCategory(cat, browseCountry.code);
      return subs.some((s) => s.toLowerCase().includes(q));
    });
  }, [categoryFilterQuery, verticalCategories, browseCountry.code]);

  const countryProductBrands = useMemo(
    () => getTopBrandsForCountryVertical(browseCountry.code, 'products'),
    [browseCountry.code]
  );

  const { countryMotorMakes, countryMotorModels } = useMemo(() => {
    const bikePreset = getCountryCategoryPreset(browseCountry.code, 'auto', 'Motorcycles & Scooters');
    const evPreset = getCountryCategoryPreset(browseCountry.code, 'auto', 'Electric Vehicles');
    const carPreset = getCountryCategoryPreset(browseCountry.code, 'auto', 'Cars & Sedans');
    const suvPreset = getCountryCategoryPreset(browseCountry.code, 'auto', 'SUVs & Trucks');

    const makeAccents = [
      'text-teal-600 dark:text-teal-400',
      'text-red-600 dark:text-red-400',
      'text-sky-600 dark:text-sky-400',
      'text-emerald-600 dark:text-emerald-400',
      'text-violet-600 dark:text-violet-400',
      'text-amber-600 dark:text-amber-400',
    ];
    const makesList: { name: string; accent: string; subLabel?: string; iconKey?: string }[] = [];
    const seenMake = new Set<string>();
    const modelsList: string[] = [];
    const seenModel = new Set<string>();

    const collectFrom = (
      preset: ReturnType<typeof getCountryCategoryPreset>,
      subLabel: string,
      maxBrands: number
    ) => {
      for (const b of preset.brands.slice(0, maxBrands)) {
        const cleanMake = (b.shortName || b.name).split('/')[0].trim();
        if (cleanMake && !seenMake.has(cleanMake.toLowerCase())) {
          seenMake.add(cleanMake.toLowerCase());
          makesList.push({
            name: cleanMake,
            accent: makeAccents[makesList.length % makeAccents.length],
            subLabel,
            iconKey: b.iconKey,
          });
        }
        for (const m of b.popularModels.slice(0, 2)) {
          if (m && !seenModel.has(m.toLowerCase())) {
            seenModel.add(m.toLowerCase());
            modelsList.push(m);
          }
        }
      }
    };

    collectFrom(evPreset, 'EV / Scooty', 4);
    collectFrom(bikePreset, 'Bike', 4);
    collectFrom(carPreset, 'Car', 3);
    collectFrom(suvPreset, 'SUV / 4x4', 2);

    if (makesList.length === 0) {
      return {
        countryMotorMakes: POPULAR_MOTOR_MAKES.map((m) => ({
          ...m,
          subLabel: 'Auto',
          iconKey: undefined as string | undefined,
        })),
        countryMotorModels: POPULAR_MOTOR_MODELS,
      };
    }

    return {
      countryMotorMakes: makesList.slice(0, 12),
      countryMotorModels: modelsList.slice(0, 14),
    };
  }, [browseCountry.code]);

  const countryIslands = useMemo(
    () => getCountryIslands(browseCountry.code).slice(0, 8),
    [browseCountry.code]
  );

  const realEstateHubQuick = useMemo(
    () => getCountryRealEstateQuickFilters(browseCountry.code),
    [browseCountry.code]
  );

  const mobileHubQuick = useMemo(
    () => getCountryMobileQuickFilters(browseCountry.code),
    [browseCountry.code]
  );

  const jobsHubQuick = useMemo(
    () => getCountryJobsQuickFilters(browseCountry.code),
    [browseCountry.code]
  );

  const directSubcategoryMatches = useMemo(() => {
    const q = categoryFilterQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const matches: { category: ListingCategory; subcategory: string }[] = [];
    for (const cat of verticalCategories) {
      for (const sub of getSubcategoriesForCategory(cat, browseCountry.code)) {
        if (sub.toLowerCase().includes(q)) {
          matches.push({ category: cat, subcategory: sub });
        }
      }
    }
    return matches.slice(0, 8);
  }, [categoryFilterQuery, verticalCategories, browseCountry.code]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (selectedState !== 'ALL') count++;
    if (selectedCity !== 'ALL') count++;
    if (selectedVillage !== 'ALL') count++;
    if (selectedIsland !== 'ALL') count++;
    if (radiusKm < 2500) count++;
    if (maxBudgetUsd < budgetBounds.max) count++;
    if (minPriceLocal.trim()) count++;
    if (maxPriceLocal.trim()) count++;
    if (listingModeFilter !== 'all') count++;
    if (selectedCondition !== 'All') count++;
    if (negotiableOnly) count++;
    if (verifiedOnly) count++;
    if (savedOnlyFilter) count++;
    if (videosOnlyFilter) count++;
    if (activeVertical === 'real_estate' && propertyIntentFilter !== 'All') count++;
    if (activeVertical === 'auto' && fuelFilter !== 'All') count++;
    return count;
  }, [
    selectedState,
    selectedCity,
    selectedVillage,
    selectedIsland,
    radiusKm,
    maxBudgetUsd,
    budgetBounds.max,
    minPriceLocal,
    maxPriceLocal,
    listingModeFilter,
    selectedCondition,
    negotiableOnly,
    verifiedOnly,
    savedOnlyFilter,
    videosOnlyFilter,
    activeVertical,
    propertyIntentFilter,
    fuelFilter,
  ]);

  const filteredListings = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const semanticTokens = Array.from(
      new Set([...(aiAssist?.keywords || []), ...localSearchIntel.keywords])
    ).map((k) => k.toLowerCase());
    const correctedToken = (
      aiAssist?.correctedQuery ||
      localSearchIntel.correctedQuery ||
      ''
    ).toLowerCase();
    const effectiveMaxPriceHint = aiAssist?.maxPriceHint ?? localSearchIntel.maxPriceHint;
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
    const islandNeedle = selectedIsland !== 'ALL' ? selectedIsland.trim().toLowerCase() : '';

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
      if (islandNeedle) {
        const islandHaystack = `${item.village || ''} ${item.city} ${item.state} ${item.title} ${item.description}`.toLowerCase();
        if (!islandHaystack.includes(islandNeedle)) return false;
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
      if (savedOnlyFilter && !savedListingIds.includes(item.id)) return false;
      if (videosOnlyFilter && !item.videoUrl) return false;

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
      if (effectiveMaxPriceHint && item.price > effectiveMaxPriceHint * 1.15) return false;

      if (selectedHubId !== 'all' || selectedTaxCategoryId !== 'all') {
        const mapped = mapLegacyListingToTaxonomy(item);
        if (selectedHubId !== 'all' && mapped.hubId !== selectedHubId) return false;
        if (selectedTaxCategoryId !== 'all' && mapped.categoryId !== selectedTaxCategoryId) return false;
        if (selectedTaxSubcategoryId !== 'all' && mapped.subcategoryId && mapped.subcategoryId !== selectedTaxSubcategoryId) {
          return false;
        }
        if (selectedProductTypeId !== 'all' && item.productTypeId && item.productTypeId !== selectedProductTypeId) {
          return false;
        }
      }
      if (Object.keys(dynamicFilters).length > 0) {
        if (filterListingsByDynamicAttributes([item], dynamicFilters).length === 0) return false;
      }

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
          item.shopUsername || '',
          item.sellerName,
          item.sellerUsername || '',
          item.codAvailable ? 'cod cash on delivery' : '',
          item.makeModel || '',
          item.fuelType || '',
          item.listingIntent || '',
          ...(item.hashtags || []),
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

    const now = Date.now();
    filtered.sort((a, b) => {
      if (sortBy === 'price_asc') {
        const boostDiff = getBoostWeight(b.item, now) - getBoostWeight(a.item, now);
        if (boostDiff !== 0) return boostDiff;
        return a.item.price - b.item.price;
      }
      if (sortBy === 'price_desc') {
        const boostDiff = getBoostWeight(b.item, now) - getBoostWeight(a.item, now);
        if (boostDiff !== 0) return boostDiff;
        return b.item.price - a.item.price;
      }
      if (sortBy === 'latest') {
        const boostDiff = getBoostWeight(b.item, now) - getBoostWeight(a.item, now);
        if (boostDiff !== 0) return boostDiff;
        const timeDiff = getListingCreatedMs(b.item.createdAt) - getListingCreatedMs(a.item.createdAt);
        if (timeDiff !== 0) return timeDiff;
        return a.distanceKm - b.distanceKm;
      }
      if (sortBy === 'popular') {
        const popDiff = computePopularityScore(b.item, now) - computePopularityScore(a.item, now);
        if (Math.abs(popDiff) > 0.01) return popDiff;
        return getListingCreatedMs(b.item.createdAt) - getListingCreatedMs(a.item.createdAt);
      }
      if (sortBy === 'nearest') {
        const boostDiff = getBoostWeight(b.item, now) - getBoostWeight(a.item, now);
        if (boostDiff !== 0) return boostDiff;
        return a.distanceKm - b.distanceKm;
      }

      if (sortBy === 'recommended') {
        const scoreA =
          (a.item.sellerVerified ? 3 : 0) +
          (a.item.listingMode === 'store_product' ? 2 : 0) +
          (a.item.previousPrice && a.item.previousPrice > a.item.price ? 2 : 0) +
          (followedSellerIds.includes(a.item.sellerId) ? 5 : 0) +
          computePopularityScore(a.item, now) * 0.4;
        const scoreB =
          (b.item.sellerVerified ? 3 : 0) +
          (b.item.listingMode === 'store_product' ? 2 : 0) +
          (b.item.previousPrice && b.item.previousPrice > b.item.price ? 2 : 0) +
          (followedSellerIds.includes(b.item.sellerId) ? 5 : 0) +
          computePopularityScore(b.item, now) * 0.4;
        if (Math.abs(scoreB - scoreA) > 0.01) return scoreB - scoreA;
        return a.distanceKm - b.distanceKm;
      }

      const lpDiff = computeLatestPopularScore(b.item, now) - computeLatestPopularScore(a.item, now);
      if (Math.abs(lpDiff) > 0.01) return lpDiff;
      return a.distanceKm - b.distanceKm;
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
    selectedIsland,
    radiusKm,
    selectedCategory,
    selectedSubcategory,
    selectedCondition,
    listingModeFilter,
    negotiableOnly,
    propertyIntentFilter,
    fuelFilter,
    verifiedOnly,
    savedOnlyFilter,
    videosOnlyFilter,
    savedListingIds,
    followedSellerIds,
    selectedHubId,
    selectedTaxCategoryId,
    selectedTaxSubcategoryId,
    selectedProductTypeId,
    dynamicFilters,
    currency,
    minPriceLocal,
    maxPriceLocal,
    maxBudgetUsd,
    budgetBounds.max,
    queryText,
    aiAssist,
    localSearchIntel,
    sortBy,
  ]);

  const smartFeed = useMemo(
    () =>
      buildSmartDiscoverySections(filteredListings, {
        recentSearches,
        savedListingIds,
        favoriteListingIds,
        recentlyViewedIds,
        followedSellerIds,
        allListings: listings,
      }),
    [
      filteredListings,
      recentSearches,
      savedListingIds,
      favoriteListingIds,
      recentlyViewedIds,
      followedSellerIds,
      listings,
    ]
  );

  const showSmartSections =
    viewMode === 'grid' &&
    sortBy === 'smart' &&
    !queryText.trim() &&
    filteredListings.length > 0;

  const displayOrderedListings =
    sortBy === 'smart' && !queryText.trim()
      ? smartFeed.orderedFlat
      : filteredListings;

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

  const richSuggestions = useMemo(
    () =>
      buildInstantSearchSuggestions({
        query: queryText,
        countryCode: browseCountry.code,
        activeVertical,
        listings,
        localIntel: localSearchIntel,
        aiAssist,
      }),
    [queryText, browseCountry.code, activeVertical, listings, localSearchIntel, aiAssist]
  );

  const activeAutoCorrection = useMemo(() => {
    const qLower = queryText.trim().toLowerCase();
    if (!qLower) return null;
    if (aiAssist?.didYouMean && aiAssist.correctedQuery && aiAssist.correctedQuery.toLowerCase() !== qLower) {
      return aiAssist.correctedQuery;
    }
    if (localSearchIntel.didYouMean && localSearchIntel.correctedQuery.toLowerCase() !== qLower) {
      return localSearchIntel.correctedQuery;
    }
    return null;
  }, [queryText, aiAssist, localSearchIntel]);

  const handleSelectSuggestionItem = (sug: SearchSuggestionItem) => {
    if (sug.type === 'category' && sug.categoryTarget) {
      const targetVert = sug.verticalTarget || inferVerticalForCategory(sug.categoryTarget);
      onChangeVertical(targetVert);
      setTimeout(() => {
        handleSelectCategory(sug.categoryTarget as ListingCategory);
      }, 0);
      setQueryText('');
      recordSearchQuery(sug.text);
      setShowSuggestions(false);
      return;
    }
    if (sug.verticalTarget && sug.verticalTarget !== activeVertical) {
      onChangeVertical(sug.verticalTarget);
    }
    setQueryText(sug.text);
    recordSearchQuery(sug.text);
    setShowSuggestions(false);
    setHighlightedSuggestionIdx(-1);
  };

  const currentLocationLabel = useMemo(() => {
    const parts: string[] = [];
    if (selectedIsland && selectedIsland !== 'ALL') parts.push(selectedIsland);
    if (selectedVillage && selectedVillage !== 'ALL' && selectedVillage !== selectedIsland) {
      parts.push(selectedVillage);
    }
    if (selectedCity && selectedCity !== 'ALL') parts.push(selectedCity);
    if (selectedState && selectedState !== 'ALL') parts.push(selectedState);
    parts.push(browseCountry.name);
    return parts.join(', ');
  }, [selectedIsland, selectedVillage, selectedCity, selectedState, browseCountry.name]);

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
    setSelectedIsland('ALL');
    setSavedOnlyFilter(false);
    setVideosOnlyFilter(false);
    setSortBy('smart');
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
    shortName: string;
    subtitle: string;
    slot: ThemeIconSlot;
    count: number;
  }[] = [
    {
      id: 'products',
      label: t.tabProducts,
      shortName: siteTheme.brandName || 'Bikay',
      subtitle: 'All Products & Ads',
      slot: 'products',
      count: verticalCounts.products,
    },
  ];

  if (autoEnabled) {
    verticalTabs.push({
      id: 'auto',
      label: t.tabAuto,
      shortName: 'Motors',
      subtitle: 'Cars, Bikes & Parts',
      slot: 'auto',
      count: verticalCounts.auto,
    });
  }

  if (realEstateEnabled) {
    verticalTabs.push({
      id: 'real_estate',
      label: t.tabRealEstate,
      shortName: 'Property',
      subtitle: 'Homes, Flats & Plots',
      slot: 'real_estate',
      count: verticalCounts.real_estate,
    });
  }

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
      ? 'p-3.5 sm:p-6'
      : siteTheme.cardStyle === 'compact_spec' || compactMode
      ? 'p-2.5 sm:p-4'
      : 'p-3 sm:p-4';

  const totalPinsAndSaved = pinnedFilters.length + pinnedListingsList.length + savedSearches.length;

  const popularCitiesForMotors = useMemo(
    () =>
      browseCountry.states
        .flatMap((st) => st.cities.map((c) => ({ stateName: st.name, city: c })))
        .slice(0, 10),
    [browseCountry.states]
  );

  return (
    <div className="space-y-3 sm:space-y-5 pb-24 lg:pb-16">
      {/* Section 1: Clean Marketplace Discovery Workspace (Starts directly at Hubs, Search, Location & Listings) */}
      <section
        ref={catalogSectionRef}
        className="bk-container px-3 sm:px-6 lg:px-8 pt-3 sm:pt-5 space-y-3.5 sm:space-y-4"
      >
        {/* Top Marketplace Hubs + Direct Create & Quick Category Bar */}
        <div
          role="tablist"
          aria-label="Marketplace Sections"
          className={`grid gap-2 sm:gap-3 ${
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
                className={`bk-surface group flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-1 sm:gap-2.5 border px-2 py-2 sm:px-3.5 sm:py-2 transition-colors cursor-pointer min-h-[54px] sm:min-h-[52px] ${
                  active
                    ? 'bk-border-primary bg-[var(--bk-primary)]/[0.04]'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2.5 min-w-0">
                  {tab.id === 'products' ? (
                    <img
                      src={BIKAY_MARK_PATH}
                      alt={tab.shortName}
                      referrerPolicy="no-referrer"
                      className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-white p-0.5 object-contain border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <span
                      className={`inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl border shadow-2xs transition-transform duration-150 shrink-0 ${
                        tab.id === 'auto'
                          ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-200 dark:border-sky-800 text-sky-600 dark:text-sky-400'
                          : 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      <ThemeIcon slot={tab.slot} filled={active} className="h-4 w-4 sm:h-5 sm:w-5" />
                    </span>
                  )}
                  <div className="min-w-0 text-center sm:text-start">
                    <span
                      className={`block truncate text-xs sm:text-sm font-bold ${
                        active ? 'bk-primary-text' : 'text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {tab.shortName}
                    </span>
                    <span className="hidden sm:block bk-short-hide truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {tab.subtitle}
                    </span>
                  </div>
                </div>
                <span
                  className={`hidden md:inline-flex rounded-lg px-2 py-0.5 font-mono-tabular text-xs font-semibold ${
                    active
                      ? 'bk-primary-soft border'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Property Buy / Rent Instant Segmented Switch */}
        {activeVertical === 'real_estate' && (
          <div className="bk-surface border border-slate-200 dark:border-slate-800 p-1 grid grid-cols-3 gap-1">
            {(
              [
                { id: 'All', label: 'All Property' },
                { id: 'For Sale', label: 'Buy' },
                { id: 'For Rent', label: 'Rent' },
              ] as const
            ).map((intentOpt) => {
              const active = propertyIntentFilter === intentOpt.id;
              return (
                <button
                  key={intentOpt.id}
                  type="button"
                  onClick={() => setPropertyIntentFilter(intentOpt.id)}
                  className={`bk-control py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer min-h-[40px] ${
                    active
                      ? 'bk-btn-primary'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  {intentOpt.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Prominent Search Bar + Quick Wishlist Heart + Category/Filter Strip */}
        <div className="bk-surface border border-slate-200 dark:border-slate-800 p-3 sm:p-4 space-y-3">
          <div className="flex items-center gap-2">
            {/* Search Input + Inline Auto-Complete + Explicit Search Submit */}
            <div ref={searchBoxRef} className="relative flex-1 min-w-0">
              <div className="bk-control bk-inset bk-focus-primary flex items-center border border-slate-300 dark:border-slate-700 ps-3.5 pe-1.5 min-h-[46px]">
                <ThemeIcon slot="search" className="h-4 w-4 text-slate-400 shrink-0" />
                <div className="relative flex-1 min-w-0">
                  {localSearchIntel.inlineCompletion &&
                    queryText.length >= 2 &&
                    !queryText.endsWith(' ') &&
                    localSearchIntel.inlineCompletion.toLowerCase().startsWith(queryText.toLowerCase()) && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 flex items-center overflow-hidden px-2.5 py-2 text-sm text-slate-400/75 whitespace-pre"
                      >
                        <span className="invisible">{queryText}</span>
                        <span>{localSearchIntel.inlineCompletion.slice(queryText.length)}</span>
                      </div>
                    )}
                  <input
                    type="search"
                    data-bikay-search="true"
                    value={queryText}
                    onFocus={() => setShowSuggestions(true)}
                    onChange={(e) => {
                      setQueryText(e.target.value);
                      setShowSuggestions(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Tab' && localSearchIntel.inlineCompletion && queryText.trim()) {
                        e.preventDefault();
                        setQueryText(localSearchIntel.inlineCompletion);
                        setShowSuggestions(true);
                        return;
                      }
                      if (e.key === 'ArrowDown' && richSuggestions.length > 0) {
                        e.preventDefault();
                        setShowSuggestions(true);
                        setHighlightedSuggestionIdx((prev) => (prev + 1) % richSuggestions.length);
                        return;
                      }
                      if (e.key === 'ArrowUp' && richSuggestions.length > 0) {
                        e.preventDefault();
                        setHighlightedSuggestionIdx((prev) =>
                          prev <= 0 ? richSuggestions.length - 1 : prev - 1
                        );
                        return;
                      }
                      if (e.key === 'Enter') {
                        if (
                          highlightedSuggestionIdx >= 0 &&
                          highlightedSuggestionIdx < richSuggestions.length
                        ) {
                          e.preventDefault();
                          handleSelectSuggestionItem(richSuggestions[highlightedSuggestionIdx]);
                        } else if (queryText.trim()) {
                          recordSearchQuery(queryText);
                          setShowSuggestions(false);
                        }
                      } else if (e.key === 'Escape') {
                        setShowSuggestions(false);
                        setHighlightedSuggestionIdx(-1);
                        (e.currentTarget as HTMLInputElement).blur();
                      }
                    }}
                    placeholder={rotatingSearchHint}
                    aria-label={rotatingSearchHint}
                    autoComplete="off"
                    className="relative z-10 w-full bg-transparent px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
                {localSearchIntel.inlineCompletion && queryText.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      setQueryText(localSearchIntel.inlineCompletion);
                      recordSearchQuery(localSearchIntel.inlineCompletion);
                    }}
                    title="Press Tab to auto-complete"
                    className="hidden md:inline-flex items-center rounded-md border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-800 px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer me-1 shrink-0"
                  >
                    Tab ↹
                  </button>
                )}
                {aiLoading && (
                  <Loader2 className="h-4 w-4 animate-spin bk-primary-text shrink-0 me-1" />
                )}
                {queryText && (
                  <button
                    type="button"
                    onClick={() => {
                      setQueryText('');
                      setAiAssist(null);
                      setHighlightedSuggestionIdx(-1);
                    }}
                    className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
                    aria-label="Clear search"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
                {voiceSearchSupported && (
                  <button
                    type="button"
                    onClick={handleToggleVoiceSearch}
                    aria-label={isVoiceListening ? 'Stop voice search' : 'Search by voice'}
                    title={isVoiceListening ? 'Listening... tap to stop' : 'Speak to search'}
                    className={`ms-1 inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer shrink-0 ${
                      isVoiceListening
                        ? 'bg-rose-500 text-white animate-pulse'
                        : 'text-slate-500 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Mic className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (queryText.trim()) {
                      recordSearchQuery(activeAutoCorrection || queryText);
                    }
                    setShowSuggestions(false);
                  }}
                  aria-label="Search marketplace"
                  className="bk-btn-primary ms-1 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer shrink-0 min-h-[40px] whitespace-nowrap"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Search</span>
                </button>
              </div>

              {showSuggestions && (richSuggestions.length > 0 || recentSearches.length > 0) && (
                <div className="bk-surface absolute left-0 right-0 top-full z-30 mt-2 border border-slate-200 dark:border-slate-700 p-2 shadow-xl max-h-[380px] overflow-y-auto">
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

                  {richSuggestions.length > 0 && (
                    <>
                      <div className="flex items-center justify-between px-2.5 py-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5 bk-accent-text" />
                          {queryText.trim()
                            ? 'Smart Auto-Complete & Auto-Correct'
                            : `Trending in ${browseCountry.name}`}
                        </span>
                        {(aiAssist?.inferredCategory && aiAssist.inferredCategory !== 'All'
                          ? aiAssist.inferredCategory
                          : localSearchIntel.inferredCategory !== 'All'
                          ? localSearchIntel.inferredCategory
                          : null) && (
                          <button
                            type="button"
                            onClick={() => {
                              const targetCat = (aiAssist?.inferredCategory && aiAssist.inferredCategory !== 'All'
                                ? aiAssist.inferredCategory
                                : localSearchIntel.inferredCategory) as ListingCategory;
                              const targetVert = inferVerticalForCategory(targetCat);
                              onChangeVertical(targetVert);
                              setTimeout(() => {
                                handleSelectCategory(targetCat);
                              }, 0);
                              setShowSuggestions(false);
                            }}
                            className="text-xs font-semibold bk-primary-text hover:underline cursor-pointer"
                          >
                            Jump to{' '}
                            {aiAssist?.inferredCategory && aiAssist.inferredCategory !== 'All'
                              ? aiAssist.inferredCategory
                              : localSearchIntel.inferredCategory}
                          </button>
                        )}
                      </div>
                      {richSuggestions.map((sug, idx) => {
                        const isHighlighted = idx === highlightedSuggestionIdx;
                        const typeLabel =
                          sug.type === 'correction'
                            ? 'Auto-Correct'
                            : sug.type === 'brand'
                            ? 'Brand'
                            : sug.type === 'model'
                            ? 'Model'
                            : sug.type === 'category'
                            ? 'Category'
                            : sug.type === 'trending'
                            ? 'Popular'
                            : sug.type === 'listing'
                            ? 'Live Ad'
                            : 'Suggestion';
                        return (
                          <button
                            key={sug.id}
                            type="button"
                            onMouseEnter={() => setHighlightedSuggestionIdx(idx)}
                            onClick={() => handleSelectSuggestionItem(sug)}
                            className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm cursor-pointer transition-colors ${
                              isHighlighted
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-slate-900 dark:text-white'
                                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {sug.brandIconKey ? (
                                <BrandBadgeIcon
                                  iconKey={sug.brandIconKey}
                                  brandName={sug.text}
                                  brandColor={sug.brandColor}
                                  size="sm"
                                />
                              ) : sug.type === 'correction' ? (
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 shrink-0">
                                  <Sparkles className="h-3.5 w-3.5" />
                                </span>
                              ) : (
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-400 shrink-0">
                                  <Search className="h-3.5 w-3.5" />
                                </span>
                              )}
                              <div className="min-w-0">
                                <span className="block truncate font-semibold text-slate-900 dark:text-slate-100">
                                  {sug.text}
                                </span>
                                {sug.subLabel && (
                                  <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                                    {sug.subLabel}
                                  </span>
                                )}
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                sug.type === 'correction'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                              }`}
                            >
                              {typeLabel}
                            </span>
                          </button>
                        );
                      })}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Quick Saved / Watchlist Heart Button (Matching Video) */}
            <button
              type="button"
              onClick={() => {
                setSavedOnlyFilter((v) => !v);
                showToast(
                  !savedOnlyFilter
                    ? `Showing ${savedListingIds.length} saved items`
                    : 'Showing all marketplace listings'
                );
              }}
              aria-label="Toggle Saved Wishlist Filter"
              title="View Saved Favorites"
              className={`bk-control relative inline-flex h-[46px] w-[46px] items-center justify-center border shrink-0 cursor-pointer transition-colors ${
                savedOnlyFilter
                  ? 'bk-btn-accent border-transparent'
                  : 'bk-inset border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-rose-400'
              }`}
            >
              <Heart
                className="h-5 w-5"
                fill={savedOnlyFilter ? 'currentColor' : 'none'}
              />
              {savedListingIds.length > 0 && !savedOnlyFilter && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 font-mono-tabular text-[9px] font-bold text-white">
                  {savedListingIds.length > 9 ? '9+' : savedListingIds.length}
                </span>
              )}
            </button>

            {/* Filters Drawer Toggle Button */}
            <button
              type="button"
              onClick={() => setShowFiltersDrawer((v) => !v)}
              aria-expanded={showFiltersDrawer}
              className={`bk-control inline-flex items-center justify-center gap-1.5 border px-3 py-2.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer min-h-[46px] shrink-0 whitespace-nowrap ${
                showFiltersDrawer || activeFiltersCount > 0
                  ? 'bk-active-primary'
                  : 'bk-inset border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <ThemeIcon slot="filters" className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Filters</span>
              {activeFiltersCount > 0 && (
                <span className="font-mono-tabular font-bold bk-accent-text">
                  ({activeFiltersCount})
                </span>
              )}
            </button>
          </div>

          {/* Instant Auto-Correct & Smart Budget Notice */}
          {activeAutoCorrection && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/25 px-3 py-1.5 text-xs">
              <div className="flex flex-wrap items-center gap-1.5 text-slate-700 dark:text-slate-200">
                <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Also showing results for</span>
                <button
                  type="button"
                  onClick={() => {
                    setQueryText(activeAutoCorrection);
                    recordSearchQuery(activeAutoCorrection);
                    setShowSuggestions(false);
                  }}
                  className="font-bold text-amber-800 dark:text-amber-300 underline decoration-dotted hover:decoration-solid cursor-pointer"
                >
                  {activeAutoCorrection}
                </button>
                {(aiAssist?.maxPriceHint ?? localSearchIntel.maxPriceHint) && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    · Budget cap applied
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setQueryText(activeAutoCorrection);
                  recordSearchQuery(activeAutoCorrection);
                }}
                className="font-semibold bk-primary-text hover:underline cursor-pointer"
              >
                Use correction
              </button>
            </div>
          )}

          {/* 1-Tap Location Row (Matching Video: <Pin /> Kashmir Road, Sialkot ⌄ + GPS Detect) */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setShowLocationPicker(true)}
              className="group inline-flex items-center gap-1.5 min-w-0 text-start cursor-pointer rounded-lg py-1 pe-2 hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
            >
              <MapPin className="h-4 w-4 bk-primary-text shrink-0" />
              <span className="truncate text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                {currentLocationLabel}
              </span>
              <ChevronDown className="h-4 w-4 text-slate-500 shrink-0 group-hover:translate-y-0.5 transition-transform" />
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void handleRefineGps()}
                disabled={locatingGps}
                className="bk-control bk-inset bk-hover-primary inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer min-h-[44px] sm:min-h-[36px] whitespace-nowrap"
              >
                {locatingGps ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Navigation className="h-3.5 w-3.5 bk-accent-text" />
                )}
                <span>{locatingGps ? 'Detecting...' : <><span className="sm:hidden">GPS</span><span className="hidden sm:inline">Auto GPS</span></>}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCountryToolkit(true)}
                title={`Open ${browseCountry.name} Tools, Converters, Checklists & Payments`}
                className="bk-control bk-inset bk-hover-primary inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer min-h-[44px] sm:min-h-[36px] whitespace-nowrap"
              >
                <Globe className="h-3.5 w-3.5 bk-primary-text" />
                <span>Tools</span>
              </button>
            </div>
          </div>

          {((userPublic && browseCountry.code !== homeCountry.code) ||
            currency !== browseCountry.currency) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset px-3 py-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5 text-slate-700 dark:text-slate-200">
                <Globe className="h-3.5 w-3.5 bk-accent-text shrink-0" />
                {userPublic && browseCountry.code !== homeCountry.code ? (
                  <span>
                    Browsing <strong>{browseCountry.name}</strong> ({currency}) · Your posts go to{' '}
                    <strong>{homeCountry.name}</strong>
                  </span>
                ) : (
                  <span>
                    Viewing <strong>{browseCountry.name}</strong> prices in{' '}
                    <strong>{currency}</strong>
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {currencyEnabled && currency !== browseCountry.currency && (
                  <button
                    type="button"
                    onClick={() => void setCurrency(browseCountry.currency)}
                    className="font-semibold bk-primary-text hover:underline cursor-pointer"
                  >
                    Use {browseCountry.currency}
                  </button>
                )}
                {userPublic && browseCountry.code !== homeCountry.code && (
                  <button
                    type="button"
                    onClick={() => {
                      resetToHomeCountry();
                      showToast(`Returned to ${homeCountry.name}`);
                    }}
                    className="font-semibold bk-accent-text hover:underline cursor-pointer"
                  >
                    Back to {homeCountry.name}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Active Filter Clear Pills */}
          {(selectedState !== 'ALL' ||
            selectedCity !== 'ALL' ||
            selectedVillage !== 'ALL' ||
            selectedIsland !== 'ALL' ||
            selectedCategory !== 'All' ||
            savedOnlyFilter ||
            queryText.trim()) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(selectedState !== 'ALL' ||
                selectedCity !== 'ALL' ||
                selectedVillage !== 'ALL' ||
                selectedIsland !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedState('ALL');
                    setSelectedCity('ALL');
                    setSelectedVillage('ALL');
                    setSelectedIsland('ALL');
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
              {savedOnlyFilter && (
                <button
                  type="button"
                  onClick={() => setSavedOnlyFilter(false)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-2.5 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300 cursor-pointer"
                >
                  <Heart className="h-3 w-3 fill-current" />
                  <span>Saved Favorites Only</span>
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

        {/* Spotlight Banner Ad Zone (Matching Video Top Promotional Banner) */}
        <DynamicAdZone
          pageLocation="explore_top"
          activeVertical={activeVertical}
          onSelectListing={onSelectListing}
          onOpenShop={onOpenShop}
          onOpenCreateAd={() => onOpenCreateAd?.()}
        />

        {/* Motors Quick Discovery Tabs: Make | Model | City | Price Range (Matching Video) */}
        {activeVertical === 'auto' && (
          <div className="bk-surface border border-slate-200 dark:border-slate-800 p-3 sm:p-4 space-y-3">
            <div className="flex items-center border-b border-slate-200 dark:border-slate-800 gap-4 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'make', label: 'Make' },
                  { id: 'model', label: 'Model' },
                  { id: 'city', label: 'City' },
                  { id: 'price', label: 'Price Range' },
                ] as const
              ).map((tab) => {
                const active = motorQuickTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMotorQuickTab(tab.id)}
                    className={`relative pb-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bk-primary-text'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                    {active && (
                      <span
                        className="absolute inset-x-0 bottom-0 h-0.5 rounded-full"
                        style={{ backgroundColor: 'var(--bk-primary)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {motorQuickTab === 'make' && (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                {countryMotorMakes.map((make) => {
                  const active = queryText.toLowerCase() === make.name.toLowerCase();
                  return (
                    <button
                      key={make.name}
                      type="button"
                      onClick={() => setQueryText(active ? '' : make.name)}
                      className={`bk-control flex flex-col items-center justify-center gap-1 border px-2.5 py-2.5 text-xs font-bold cursor-pointer transition-colors min-h-[66px] ${
                        active
                          ? 'bk-active-primary'
                          : 'bk-inset border-slate-200 dark:border-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <BrandBadgeIcon
                        iconKey={make.iconKey}
                        brandName={make.name}
                        size="sm"
                      />
                      <span className={`text-xs sm:text-sm font-extrabold tracking-tight text-center leading-tight ${make.accent}`}>
                        {make.name}
                      </span>
                      {make.subLabel && (
                        <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                          {make.subLabel}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {motorQuickTab === 'model' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
                {countryMotorModels.map((modelName) => {
                  const active = queryText.toLowerCase() === modelName.toLowerCase();
                  return (
                    <button
                      key={modelName}
                      type="button"
                      onClick={() => setQueryText(active ? '' : modelName)}
                      className={`bk-control border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors min-h-[40px] ${
                        active
                          ? 'bk-btn-primary border-transparent'
                          : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bk-hover-primary'
                      }`}
                    >
                      {modelName}
                    </button>
                  );
                })}
              </div>
            )}

            {motorQuickTab === 'city' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                {popularCitiesForMotors.map(({ stateName: stName, city }) => {
                  const active = selectedCity === city.name;
                  return (
                    <button
                      key={`${stName}-${city.name}`}
                      type="button"
                      onClick={() => {
                        if (active) {
                          setSelectedCity('ALL');
                          setSelectedState('ALL');
                        } else {
                          setSelectedState(stName);
                          setSelectedCity(city.name);
                          setSelectedVillage('ALL');
                          setUserCoords({
                            lat: city.lat,
                            lng: city.lng,
                            label: `${city.name}, ${browseCountry.name}`,
                          });
                        }
                      }}
                      className={`bk-control border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors min-h-[40px] ${
                        active
                          ? 'bk-btn-primary border-transparent'
                          : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bk-hover-primary'
                      }`}
                    >
                      {city.name}
                    </button>
                  );
                })}
              </div>
            )}

            {motorQuickTab === 'price' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {MOTOR_PRICE_BUCKETS_USD.map((bucket) => {
                  const active = maxBudgetUsd === bucket.maxUsd;
                  return (
                    <button
                      key={bucket.maxUsd}
                      type="button"
                      onClick={() =>
                        setMaxBudgetUsd(active ? budgetBounds.max : bucket.maxUsd)
                      }
                      className={`bk-control border px-3 py-2.5 text-xs font-semibold cursor-pointer transition-colors min-h-[42px] ${
                        active
                          ? 'bk-btn-primary border-transparent'
                          : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bk-hover-primary'
                      }`}
                    >
                      Under {formatCurrency(bucket.maxUsd, 'USD', currency)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Real Estate Quick Discovery Panel */}
        {activeVertical === 'real_estate' && (
          <div className="bk-surface border border-slate-200 dark:border-slate-800 p-3 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
              <div className="flex items-center gap-4 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'type', label: 'Property Type' },
                    { id: 'city_island', label: countryIslands.length > 0 ? 'City & Island' : 'Popular Cities' },
                    { id: 'size', label: 'Local Area / Size' },
                    { id: 'areas', label: `Top ${browseCountry.code} Areas` },
                  ] as const
                ).map((tab) => {
                  const active = reQuickTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setReQuickTab(tab.id)}
                      className={`relative pb-1 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'bk-primary-text'
                          : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                      {active && (
                        <span
                          className="absolute inset-x-0 -bottom-2.5 h-0.5 rounded-full"
                          style={{ backgroundColor: 'var(--bk-primary)' }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-1.5">
                {(['For Sale', 'For Rent'] as const).map((intent) => {
                  const active = propertyIntentFilter === intent;
                  return (
                    <button
                      key={intent}
                      type="button"
                      onClick={() => setPropertyIntentFilter(active ? 'All' : intent)}
                      className={`bk-control border px-2.5 py-1 text-[11px] font-semibold cursor-pointer min-h-[32px] ${
                        active
                          ? 'bk-btn-primary border-transparent'
                          : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {intent === 'For Sale' ? 'Buy / Sale' : 'Rent'}
                    </button>
                  );
                })}
              </div>
            </div>

            {reQuickTab === 'type' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                {realEstateHubQuick.propertyTypes.map((propCat) => {
                  const active = selectedCategory === propCat;
                  return (
                    <button
                      key={propCat}
                      type="button"
                      onClick={() => handleSelectCategory(active ? 'All' : propCat)}
                      className={`bk-control border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors min-h-[40px] ${
                        active
                          ? 'bk-btn-primary border-transparent'
                          : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bk-hover-primary'
                      }`}
                    >
                      {propCat}
                    </button>
                  );
                })}
              </div>
            )}

            {reQuickTab === 'city_island' && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                  {popularCitiesForMotors.map(({ stateName: stName, city }) => {
                    const active = selectedCity === city.name;
                    return (
                      <button
                        key={`re-${stName}-${city.name}`}
                        type="button"
                        onClick={() => {
                          if (active) {
                            setSelectedCity('ALL');
                            setSelectedState('ALL');
                          } else {
                            setSelectedState(stName);
                            setSelectedCity(city.name);
                            setSelectedVillage('ALL');
                            setSelectedIsland('ALL');
                            setUserCoords({
                              lat: city.lat,
                              lng: city.lng,
                              label: `${city.name}, ${browseCountry.name}`,
                            });
                          }
                        }}
                        className={`bk-control border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors min-h-[40px] ${
                          active
                            ? 'bk-btn-primary border-transparent'
                            : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bk-hover-primary'
                        }`}
                      >
                        {city.name}
                      </button>
                    );
                  })}
                </div>
                {countryIslands.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Islands:
                    </span>
                    {countryIslands.map((isl) => {
                      const active = selectedIsland === isl.name;
                      return (
                        <button
                          key={`re-isl-${isl.name}`}
                          type="button"
                          onClick={() => {
                            if (active) {
                              setSelectedIsland('ALL');
                            } else {
                              setSelectedState(isl.stateName);
                              setSelectedCity(isl.cityName);
                              setSelectedVillage(isl.name);
                              setSelectedIsland(isl.name);
                              setUserCoords({
                                lat: isl.lat,
                                lng: isl.lng,
                                label: `${isl.name}, ${browseCountry.name}`,
                              });
                            }
                          }}
                          className={`bk-control border px-2.5 py-1.5 text-xs font-semibold cursor-pointer min-h-[36px] ${
                            active
                              ? 'bk-btn-primary border-transparent'
                              : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bk-hover-primary'
                          }`}
                        >
                          {isl.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {reQuickTab === 'size' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {realEstateHubQuick.plotSizes.map((sz) => {
                  const active = queryText.toLowerCase() === sz.toLowerCase();
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setQueryText(active ? '' : sz)}
                      className={`bk-control border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors min-h-[40px] ${
                        active
                          ? 'bk-btn-primary border-transparent'
                          : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bk-hover-primary'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>
            )}

            {reQuickTab === 'areas' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
                {realEstateHubQuick.popularSocieties.map((areaName) => {
                  const active = queryText.toLowerCase() === areaName.toLowerCase();
                  return (
                    <button
                      key={areaName}
                      type="button"
                      onClick={() => setQueryText(active ? '' : areaName)}
                      className={`bk-control border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors min-h-[40px] ${
                        active
                          ? 'bk-btn-primary border-transparent'
                          : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bk-hover-primary'
                      }`}
                    >
                      {areaName}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Mobile Phones & Tablets Quick Discovery Panel */}
        {activeVertical === 'products' && selectedCategory === 'Mobile Phones & Tablets' && (
          <div className="bk-surface border border-slate-200 dark:border-slate-800 p-3 sm:p-4 space-y-3">
            <div className="flex items-center border-b border-slate-200 dark:border-slate-800 gap-4 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'brand', label: 'Brand' },
                  { id: 'model', label: 'Latest Models' },
                  { id: 'storage', label: 'Storage' },
                  { id: 'verify', label: `${browseCountry.code} Verification` },
                ] as const
              ).map((tab) => {
                const active = mobileQuickTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMobileQuickTab(tab.id)}
                    className={`relative pb-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bk-primary-text'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                    {active && (
                      <span
                        className="absolute inset-x-0 bottom-0 h-0.5 rounded-full"
                        style={{ backgroundColor: 'var(--bk-primary)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {mobileQuickTab === 'brand' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                {mobileHubQuick.brands.map((brand) => {
                  const active = queryText.toLowerCase() === brand.toLowerCase();
                  return (
                    <button
                      key={brand}
                      type="button"
                      onClick={() => setQueryText(active ? '' : brand)}
                      className={`bk-control border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors min-h-[40px] ${
                        active
                          ? 'bk-btn-primary border-transparent'
                          : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bk-hover-primary'
                      }`}
                    >
                      {brand}
                    </button>
                  );
                })}
              </div>
            )}

            {mobileQuickTab === 'model' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {mobileHubQuick.latestModels.map((model) => {
                  const active = queryText.toLowerCase() === model.toLowerCase();
                  return (
                    <button
                      key={model}
                      type="button"
                      onClick={() => setQueryText(active ? '' : model)}
                      className={`bk-control border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors min-h-[40px] ${
                        active
                          ? 'bk-btn-primary border-transparent'
                          : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bk-hover-primary'
                      }`}
                    >
                      {model}
                    </button>
                  );
                })}
              </div>
            )}

            {mobileQuickTab === 'storage' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {mobileHubQuick.storageOptions.map((stOpt) => {
                  const active = queryText.toLowerCase() === stOpt.toLowerCase();
                  return (
                    <button
                      key={stOpt}
                      type="button"
                      onClick={() => setQueryText(active ? '' : stOpt)}
                      className={`bk-control border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors min-h-[40px] ${
                        active
                          ? 'bk-btn-primary border-transparent'
                          : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bk-hover-primary'
                      }`}
                    >
                      {stOpt}
                    </button>
                  );
                })}
              </div>
            )}

            {mobileQuickTab === 'verify' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {mobileHubQuick.localChecks.map((chk) => {
                  const active = queryText.toLowerCase() === chk.toLowerCase();
                  return (
                    <button
                      key={chk}
                      type="button"
                      onClick={() => setQueryText(active ? '' : chk)}
                      className={`bk-control border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors min-h-[40px] ${
                        active
                          ? 'bk-btn-primary border-transparent'
                          : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bk-hover-primary'
                      }`}
                    >
                      {chk}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Jobs & Freelance Quick Discovery Panel */}
        {activeVertical === 'products' && selectedCategory === 'Jobs & Freelance' && (
          <div className="bk-surface border border-slate-200 dark:border-slate-800 p-3 sm:p-4 space-y-3">
            <div className="flex items-center border-b border-slate-200 dark:border-slate-800 gap-4 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'role', label: 'Top Roles' },
                  { id: 'mode', label: 'Work Mode' },
                  { id: 'city', label: countryIslands.length > 0 ? 'City & Island' : 'City' },
                  { id: 'pay', label: 'Pay Schedule' },
                ] as const
              ).map((tab) => {
                const active = jobsQuickTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setJobsQuickTab(tab.id)}
                    className={`relative pb-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bk-primary-text'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                    {active && (
                      <span
                        className="absolute inset-x-0 bottom-0 h-0.5 rounded-full"
                        style={{ backgroundColor: 'var(--bk-primary)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {jobsQuickTab === 'role' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {jobsHubQuick.jobRoles.map((role) => {
                  const active = queryText.toLowerCase() === role.toLowerCase();
                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setQueryText(active ? '' : role)}
                      className={`bk-control border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors min-h-[40px] ${
                        active
                          ? 'bk-btn-primary border-transparent'
                          : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bk-hover-primary'
                      }`}
                    >
                      {role}
                    </button>
                  );
                })}
              </div>
            )}

            {jobsQuickTab === 'mode' && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {jobsHubQuick.workModes.map((mode) => {
                  const active = queryText.toLowerCase() === mode.toLowerCase();
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setQueryText(active ? '' : mode)}
                      className={`bk-control border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors min-h-[40px] ${
                        active
                          ? 'bk-btn-primary border-transparent'
                          : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bk-hover-primary'
                      }`}
                    >
                      {mode}
                    </button>
                  );
                })}
              </div>
            )}

            {jobsQuickTab === 'city' && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                  {popularCitiesForMotors.map(({ stateName: stName, city }) => {
                    const active = selectedCity === city.name;
                    return (
                      <button
                        key={`job-${stName}-${city.name}`}
                        type="button"
                        onClick={() => {
                          if (active) {
                            setSelectedCity('ALL');
                            setSelectedState('ALL');
                          } else {
                            setSelectedState(stName);
                            setSelectedCity(city.name);
                            setSelectedVillage('ALL');
                            setSelectedIsland('ALL');
                            setUserCoords({
                              lat: city.lat,
                              lng: city.lng,
                              label: `${city.name}, ${browseCountry.name}`,
                            });
                          }
                        }}
                        className={`bk-control border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors min-h-[40px] ${
                          active
                            ? 'bk-btn-primary border-transparent'
                            : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bk-hover-primary'
                        }`}
                      >
                        {city.name}
                      </button>
                    );
                  })}
                </div>
                {countryIslands.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Islands:
                    </span>
                    {countryIslands.map((isl) => {
                      const active = selectedIsland === isl.name;
                      return (
                        <button
                          key={`job-isl-${isl.name}`}
                          type="button"
                          onClick={() => {
                            if (active) {
                              setSelectedIsland('ALL');
                            } else {
                              setSelectedState(isl.stateName);
                              setSelectedCity(isl.cityName);
                              setSelectedVillage(isl.name);
                              setSelectedIsland(isl.name);
                              setUserCoords({
                                lat: isl.lat,
                                lng: isl.lng,
                                label: `${isl.name}, ${browseCountry.name}`,
                              });
                            }
                          }}
                          className={`bk-control border px-2.5 py-1.5 text-xs font-semibold cursor-pointer min-h-[36px] ${
                            active
                              ? 'bk-btn-primary border-transparent'
                              : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bk-hover-primary'
                          }`}
                        >
                          {isl.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {jobsQuickTab === 'pay' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {jobsHubQuick.payPeriods.map((payOpt) => {
                  const active = queryText.toLowerCase() === payOpt.toLowerCase();
                  return (
                    <button
                      key={payOpt}
                      type="button"
                      onClick={() => setQueryText(active ? '' : payOpt)}
                      className={`bk-control border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors min-h-[40px] ${
                        active
                          ? 'bk-btn-primary border-transparent'
                          : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bk-hover-primary'
                      }`}
                    >
                      {payOpt}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Clean Category Grid + Searchable Directory + Optional 9-Hub Global Taxonomy Browser */}
        <div className="bk-surface border border-slate-200 dark:border-slate-800 p-3.5 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {activeVertical === 'real_estate'
                ? 'Property Categories'
                : activeVertical === 'auto'
                ? 'Vehicle & Auto Categories'
                : 'Categories'}
            </h2>
            <div className="flex items-center gap-3">
              {(selectedCategory !== 'All' || selectedHubId !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    handleSelectCategory('All');
                    setSelectedHubId('all');
                    setSelectedTaxCategoryId('all');
                    setSelectedTaxSubcategoryId('all');
                    setSelectedProductTypeId('all');
                    setDynamicFilters({});
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  Reset
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowGlobalHubs((v) => !v)}
                title="Browse all 9 marketplace hubs with dynamic specification filters"
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer whitespace-nowrap"
              >
                <Globe className="h-3.5 w-3.5 bk-accent-text" />
                <span>
                  {showGlobalHubs || selectedHubId !== 'all' ? 'Hide Hubs' : '9 Hubs'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAllCategoriesGrid((v) => {
                    if (v) setCategoryFilterQuery('');
                    return !v;
                  });
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold bk-primary-text hover:underline cursor-pointer whitespace-nowrap"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>{showAllCategoriesGrid ? 'Less' : 'See All'}</span>
              </button>
            </div>
          </div>

          {(showGlobalHubs || selectedHubId !== 'all' || selectedTaxCategoryId !== 'all') && (
            <div className="space-y-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <GlobalTaxonomyBrowser
                countryCode={browseCountry.code}
                language={language}
                selectedHubId={selectedHubId}
                selectedCategoryId={selectedTaxCategoryId}
                selectedSubcategoryId={selectedTaxSubcategoryId}
                selectedProductTypeId={selectedProductTypeId}
                onSelectHub={(hubId) => {
                  setSelectedHubId(hubId);
                  setDynamicFilters({});
                  if (hubId !== 'all') {
                    const legacy = mapTaxonomyToLegacyVerticalAndCategory(hubId, '');
                    if (legacy.vertical !== activeVertical) onChangeVertical(legacy.vertical);
                    setSelectedCategory('All');
                    setSelectedSubcategory('All');
                  }
                }}
                onSelectCategory={(cat: TaxonomyCategory | null) => {
                  setSelectedTaxCategoryId(cat ? cat.id : 'all');
                  setDynamicFilters({});
                  if (cat && cat.legacyCategoryNames[0]) {
                    setSelectedCategory(cat.legacyCategoryNames[0] as ListingCategory);
                    setSelectedSubcategory('All');
                  } else {
                    setSelectedCategory('All');
                  }
                }}
                onSelectSubcategory={(subId) => setSelectedTaxSubcategoryId(subId)}
                onSelectProductType={(ptId) => setSelectedProductTypeId(ptId)}
                onClearAll={() => {
                  setSelectedHubId('all');
                  setSelectedTaxCategoryId('all');
                  setSelectedTaxSubcategoryId('all');
                  setSelectedProductTypeId('all');
                  setDynamicFilters({});
                  setSelectedCategory('All');
                  setSelectedSubcategory('All');
                }}
              />
              {(selectedHubId !== 'all' || selectedTaxCategoryId !== 'all') && (
                <DynamicFilterPanel
                  filters={resolveSearchFilterSchema(
                    selectedTaxCategoryId === 'all' ? undefined : selectedTaxCategoryId,
                    selectedHubId === 'all' ? undefined : selectedHubId,
                    browseCountry.code
                  )}
                  values={dynamicFilters}
                  language={language}
                  onChange={(k, v) => setDynamicFilters((prev) => ({ ...prev, [k]: v }))}
                  onReset={() => setDynamicFilters({})}
                />
              )}
            </div>
          )}

          {/* Inline Category & Subcategory Search when See All Grid is open */}
          {showAllCategoriesGrid && (
            <div className="space-y-2">
              <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bk-inset px-3 min-h-[40px]">
                <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <input
                  type="search"
                  value={categoryFilterQuery}
                  onChange={(e) => setCategoryFilterQuery(e.target.value)}
                  placeholder="Find category or subcategory (e.g. Solar, Phones, Plots, Bikes)..."
                  className="w-full bg-transparent px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                />
                {categoryFilterQuery && (
                  <button
                    type="button"
                    onClick={() => setCategoryFilterQuery('')}
                    className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    aria-label="Clear category search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {directSubcategoryMatches.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Direct Subcategories:
                  </span>
                  {directSubcategoryMatches.map((m) => (
                    <button
                      key={`${m.category}-${m.subcategory}`}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(m.category);
                        setSelectedSubcategory(m.subcategory);
                        setCategoryFilterQuery('');
                        setShowAllCategoriesGrid(false);
                      }}
                      className="bk-control bk-hover-accent border border-slate-200 dark:border-slate-700 bk-inset px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      {m.category} › {m.subcategory}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div
            className={
              showAllCategoriesGrid
                ? 'grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7'
                : 'flex items-start gap-2.5 sm:gap-3.5 overflow-x-auto no-scrollbar pb-1'
            }
          >
            {(showAllCategoriesGrid ? filteredCategoryTiles : (['All', ...verticalCategories] as const)).map((cat) => {
              const active = selectedCategory === cat;
              const catCount =
                cat === 'All' ? verticalCounts[activeVertical] || 0 : categoryCounts[cat] || 0;
              const style =
                cat === 'All'
                  ? {
                      icon: (activeVertical === 'auto'
                        ? 'car'
                        : activeVertical === 'real_estate'
                        ? 'home'
                        : 'layout_grid') as ThemeIconChoice,
                      shortLabel: 'All',
                      tileClass:
                        'bg-teal-50 dark:bg-teal-950/50 border-teal-200/80 dark:border-teal-800/70',
                      iconColorClass: 'text-teal-700 dark:text-teal-300',
                    }
                  : CATEGORY_VISUAL_STYLES[cat] || {
                      icon: CATEGORY_ICON_CHOICE_MAP[cat] || 'tag',
                      shortLabel: cat,
                      tileClass:
                        'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700',
                      iconColorClass: 'bk-primary-text',
                    };

              return (
                <button
                  key={cat}
                  type="button"
                  title={cat === 'All' ? `${t.allCategories} (${catCount})` : `${cat} (${catCount})`}
                  onClick={() => handleSelectCategory(cat)}
                  className={`group flex flex-col items-center gap-1.5 text-center cursor-pointer transition-transform active:scale-95 ${
                    !showAllCategoriesGrid ? 'w-[78px] sm:w-[86px] shrink-0' : ''
                  }`}
                >
                  <span
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl border shadow-2xs transition-all duration-150 ${
                      active
                        ? 'bk-btn-primary border-transparent shadow-sm scale-105'
                        : `${style.tileClass} group-hover:scale-105 group-hover:shadow-sm`
                    }`}
                  >
                    <ThemeIcon
                      choice={style.icon}
                      filled={active}
                      className={`h-5 w-5 sm:h-[22px] sm:w-[22px] ${active ? 'text-white' : style.iconColorClass}`}
                    />
                  </span>
                  <span
                    className={`line-clamp-2 text-[11px] sm:text-xs leading-tight font-medium ${
                      active ? 'bk-primary-text font-semibold' : 'text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {cat === 'All' ? t.allCategories : showAllCategoriesGrid ? cat : style.shortLabel}
                  </span>
                  {showAllCategoriesGrid && cat !== 'All' && catCount > 0 && (
                    <span className="font-mono-tabular text-[10px] text-slate-400 dark:text-slate-500 leading-none">
                      {catCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {showAllCategoriesGrid && filteredCategoryTiles.length === 0 && (
            <p className="py-3 text-center text-xs text-slate-500 dark:text-slate-400">
              No category matched “{categoryFilterQuery}”.{' '}
              <button
                type="button"
                onClick={() => setCategoryFilterQuery('')}
                className="font-semibold bk-primary-text underline cursor-pointer"
              >
                Show all
              </button>
            </p>
          )}

          {/* Subcategory Quick-Browse Strip (Appears cleanly when a Category is selected) */}
          {selectedCategory !== 'All' && availableSubcategories.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-t border-slate-100 dark:border-slate-800 pt-3 pb-1">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 pr-1 shrink-0">
                Subcategories:
              </span>
              <button
                type="button"
                onClick={() => setSelectedSubcategory('All')}
                className={`border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[40px] sm:min-h-[36px] ${
                  selectedSubcategory === 'All'
                    ? 'bk-btn-accent border-transparent'
                    : 'bk-control bk-hover-accent border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                All {selectedCategory}
              </button>
              {availableSubcategories.map((sub) => {
                const active = selectedSubcategory === sub;
                const subCount = subcategoryCounts[`${selectedCategory}::${sub}`] || 0;
                return (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setSelectedSubcategory(sub)}
                    className={`border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[40px] sm:min-h-[36px] ${
                      active
                        ? 'bk-btn-accent border-transparent'
                        : 'bk-control bk-hover-accent border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {sub}
                    {subCount > 0 ? ` (${subCount})` : ''}
                  </button>
                );
              })}
            </div>
          )}

          {/* Country Top Brand Quick Filters */}
          {!showAllCategoriesGrid && activeVertical === 'products' && countryProductBrands.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-t border-slate-100 dark:border-slate-800 pt-2.5 pb-0.5">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 pr-1 shrink-0">
                Top {browseCountry.name} Brands:
              </span>
              {countryProductBrands.map((brand) => {
                const active = queryText.toLowerCase() === brand.toLowerCase();
                return (
                  <button
                    key={brand}
                    type="button"
                    onClick={() => setQueryText(active ? '' : brand)}
                    className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[36px] sm:min-h-[34px] ${
                      active
                        ? 'bk-btn-primary border-transparent'
                        : 'bk-control bk-hover-primary border-slate-200 dark:border-slate-700 bk-inset text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <BrandBadgeIcon brandName={brand} size="sm" />
                    <span>{brand}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Collapsible Filters Drawer (Thumb-Zone Bottom Sheet on Phones, Clean Inline Panel on Tablets/Desktop/TV) */}
          {showFiltersDrawer && (
            <div
              className="fixed inset-0 z-50 flex items-end bg-black/50 backdrop-blur-sm sm:static sm:block sm:bg-transparent sm:backdrop-blur-none sm:border-t sm:border-slate-200 sm:dark:border-slate-800 sm:pt-4"
              onClick={() => setShowFiltersDrawer(false)}
            >
              <div
                role="dialog"
                aria-label="Marketplace filters"
                onClick={(e) => e.stopPropagation()}
                className="bk-surface w-full max-h-[84dvh] overflow-y-auto rounded-t-3xl sm:rounded-none sm:max-h-none sm:overflow-visible p-4 sm:p-0 pb-safe space-y-4 shadow-2xl sm:shadow-none"
              >
                <div className="sm:hidden space-y-2 pb-1">
                  <div className="mx-auto h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Filter Listings
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowFiltersDrawer(false)}
                      aria-label="Close filters"
                      className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              {/* Row 1: Distance & Price Range */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset px-3.5 py-2.5">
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

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset px-3.5 py-2.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      Price Range ({currency})
                    </span>
                    {maxBudgetUsd < budgetBounds.max && (
                      <button
                        type="button"
                        onClick={() => setMaxBudgetUsd(budgetBounds.max)}
                        className="text-[11px] font-semibold bk-primary-text hover:underline cursor-pointer"
                      >
                        Clear cap ({formatCurrency(maxBudgetUsd, 'USD', currency)})
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      value={minPriceLocal}
                      onChange={(e) => setMinPriceLocal(e.target.value)}
                      placeholder={`Min ${currency}`}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono-tabular text-xs min-h-[38px]"
                    />
                    <span className="text-xs text-slate-400">–</span>
                    <input
                      type="number"
                      min={0}
                      value={maxPriceLocal}
                      onChange={(e) => setMaxPriceLocal(e.target.value)}
                      placeholder={`Max ${currency}`}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono-tabular text-xs min-h-[38px]"
                    />
                  </div>
                </div>
              </div>

              {/* Row 2: Listing Filters & Toggles */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <select
                  value={listingModeFilter}
                  onChange={(e) => setListingModeFilter(e.target.value as 'all' | ListingMode)}
                  aria-label="Listing type"
                  className="rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs font-medium min-h-[40px] cursor-pointer"
                >
                  <option value="all">All Store &amp; Ads</option>
                  <option value="store_product">COD Stores</option>
                  <option value="classified_ad">Ads Posts</option>
                </select>

                <select
                  value={selectedCondition}
                  onChange={(e) => setSelectedCondition(e.target.value as ListingCondition | 'All')}
                  aria-label="Item condition"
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
                    aria-label="Property intent"
                    className="rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs font-medium min-h-[40px] cursor-pointer"
                  >
                    <option value="All">Buy &amp; Rent</option>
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
                    aria-label="Fuel type"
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
                  className={`bk-control inline-flex items-center justify-center gap-1.5 border px-3 py-2 text-xs font-medium cursor-pointer min-h-[40px] ${
                    negotiableOnly
                      ? 'bk-active-accent'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Tag className="h-3.5 w-3.5" />
                  Negotiable
                </button>
              </div>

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

              {/* Row 3: Quick Actions, Display & Reset */}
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
                        {isCurrentFilterPinned ? 'Unpin Area' : 'Pin Area'}
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveCurrentSearch}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <BellPlus className="h-3.5 w-3.5 bk-primary-text" />
                        Save Alert
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowPinsAndSaved((v) => !v)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer ${
                          showPinsAndSaved
                            ? 'bk-active-primary'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Pin className="h-3.5 w-3.5 bk-accent-text" />
                        {showPinsAndSaved
                          ? 'Hide Pins'
                          : `Pins & Saved${totalPinsAndSaved > 0 ? ` (${totalPinsAndSaved})` : ''}`}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleCopyShareUrl()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Share
                  </button>
                  {currencyEnabled && (
                    <select
                      value={currency}
                      onChange={(e) => void setCurrency(e.target.value as CurrencyCode)}
                      aria-label="Currency"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bk-inset px-2.5 py-2 font-mono-tabular text-xs font-medium cursor-pointer"
                    >
                      {CURRENCIES.map((code) => (
                        <option key={code} value={code}>
                          {formatCurrencyOptionLabel(code)}
                        </option>
                      ))}
                    </select>
                  )}
                  <select
                    value={language}
                    onChange={(e) => void setLanguage(e.target.value as LanguageCode)}
                    aria-label="Language"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bk-inset px-2.5 py-2 text-xs font-medium cursor-pointer"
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
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold bk-accent-text hover:underline cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset All
                </button>
              </div>

              {/* Sticky Bottom Sheet Apply CTA on Mobile */}
              <div className="sm:hidden sticky bottom-0 bg-gradient-to-t from-white via-white to-transparent dark:from-[#121C1B] dark:via-[#121C1B] pt-3 pb-1 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowFiltersDrawer(false)}
                  className="bk-btn-primary w-full h-12 text-sm font-bold flex items-center justify-center shadow-lg cursor-pointer"
                >
                  Show {filteredListings.length} Listings
                </button>
              </div>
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

        {/* Recently Viewed Carousel (Matching Video: Right Above Discover Listings) */}
        {recentlyViewedList.length > 0 && (
          <div className="space-y-2.5 pt-1">
            <h2 className="inline-flex items-center gap-2 font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              <History className="h-4 w-4 bk-primary-text" />
              Recently Viewed
            </h2>
            <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {recentlyViewedList.map((rv) => (
                <button
                  key={`rv-${rv.id}`}
                  type="button"
                  onClick={() => onSelectListing(rv)}
                  className="bk-surface bk-control bk-hover-primary flex w-56 sm:w-64 shrink-0 items-center gap-2.5 border border-slate-200 dark:border-slate-800 p-2 text-left cursor-pointer transition-colors"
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
                    <p className="font-mono-tabular text-xs font-bold bk-primary-text">
                      {formatCurrency(rv.price, rv.currency, currency)}
                    </p>
                    <p className="mt-0.5 truncate text-xs font-semibold text-slate-900 dark:text-white">
                      {rv.title}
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

        {/* Featured Shops Strip — Click Any Shop to Explore More Products */}
        {(() => {
          const countryShops = shops.filter(
            (s) => s.active && s.countryCode === browseCountry.code && !blockedSellerIds.includes(s.ownerId)
          );
          if (countryShops.length === 0) return null;
          return (
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  <Store className="h-4 w-4 bk-accent-text" />
                  <span>Shops in {browseCountry.name}</span>
                </h2>
                {onOpenShops && (
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenSell('store_product', activeVertical)}
                      className="text-xs font-semibold bk-accent-text hover:underline cursor-pointer whitespace-nowrap"
                    >
                      + Open Shop
                    </button>
                    <button
                      type="button"
                      onClick={onOpenShops}
                      className="text-xs font-semibold bk-primary-text hover:underline cursor-pointer whitespace-nowrap"
                    >
                      All Shops →
                    </button>
                  </div>
                )}
              </div>
              <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {countryShops.slice(0, 12).map((shop) => {
                  const prodCount = listings.filter(
                    (l) => l.status === 'active' && l.shopId === shop.id
                  ).length;
                  return (
                    <button
                      key={shop.id}
                      type="button"
                      onClick={() =>
                        onOpenShop
                          ? onOpenShop({
                              shopId: shop.id,
                              shopUsername: shop.shopUsername,
                              ownerId: shop.ownerId,
                            })
                          : onOpenShops?.()
                      }
                      className="bk-surface bk-control bk-hover-primary flex w-60 shrink-0 items-center justify-between gap-2.5 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-left cursor-pointer transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                          {shop.shopName}
                        </p>
                        <p className="truncate text-[11px] font-semibold bk-primary-text">
                          @{shop.shopUsername} · {prodCount} {prodCount === 1 ? 'product' : 'products'}
                        </p>
                      </div>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* Discover Feed Header: 1 Clear Title + 1 Sort Dropdown + Grid/Map + 4 Simple Content Tabs */}
        <div className="space-y-2.5 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Discover Feed
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-200">
                  {filteredListings.length}
                </span>{' '}
                {filteredListings.length === 1 ? 'listing' : 'listings'} ·{' '}
                <span className="font-medium text-slate-700 dark:text-slate-300">{currentLocationLabel}</span>
                {selectedCategory !== 'All' && ` · ${selectedCategory}`}
                {selectedSubcategory !== 'All' && ` › ${selectedSubcategory}`}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort listings"
                className="bk-surface bk-control border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer min-h-[40px] sm:min-h-[38px]"
              >
                <option value="smart">Best Order</option>
                <option value="latest">Latest First</option>
                <option value="popular">Most Popular</option>
                <option value="recommended">Recommended</option>
                <option value="nearest">Nearest First</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>

              {mapsEnabled && (
                <div
                  role="group"
                  aria-label="Listings view mode"
                  className="bk-surface bk-control inline-flex items-center border border-slate-200 dark:border-slate-700 p-0.5 shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    aria-label="Grid view"
                    className={`bk-control inline-flex min-h-[36px] sm:min-h-[34px] items-center gap-1 px-2 sm:px-2.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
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
                    aria-label="Map view"
                    className={`bk-control inline-flex min-h-[36px] sm:min-h-[34px] items-center gap-1 px-2 sm:px-2.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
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
            </div>
          </div>

          {/* 4 Mutually Exclusive Content-Type Tabs (Sorting lives strictly in the Sort dropdown above) */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-5 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'all', label: 'All', icon: null },
                  { id: 'ads', label: 'Ads', icon: Tag },
                  { id: 'shops', label: 'Shops', icon: Store },
                  { id: 'videos', label: 'Videos', icon: Film },
                ] as const
              ).map((tab) => {
                const TabIcon = tab.icon;
                const active =
                  tab.id === 'videos'
                    ? videosOnlyFilter
                    : !videosOnlyFilter &&
                      ((tab.id === 'all' && listingModeFilter === 'all') ||
                        (tab.id === 'ads' && listingModeFilter === 'classified_ad') ||
                        (tab.id === 'shops' && listingModeFilter === 'store_product'));
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      if (tab.id === 'videos') {
                        setListingModeFilter('all');
                        setVideosOnlyFilter(true);
                      } else if (tab.id === 'ads') {
                        setVideosOnlyFilter(false);
                        setListingModeFilter('classified_ad');
                      } else if (tab.id === 'shops') {
                        setVideosOnlyFilter(false);
                        setListingModeFilter('store_product');
                      } else {
                        setVideosOnlyFilter(false);
                        setListingModeFilter('all');
                      }
                    }}
                    className={`relative py-2.5 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bk-primary-text'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {TabIcon && <TabIcon className="h-3.5 w-3.5 shrink-0" />}
                    <span>{tab.label}</span>
                    {active && (
                      <span
                        className="absolute inset-x-0 bottom-0 h-0.5 rounded-full"
                        style={{ backgroundColor: 'var(--bk-primary)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {(activeFiltersCount > 0 || selectedCategory !== 'All' || queryText || listingModeFilter !== 'all' || videosOnlyFilter) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="pb-1.5 text-xs font-semibold bk-accent-text hover:underline cursor-pointer whitespace-nowrap shrink-0"
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        {/* Section 3: 2-Column Mobile / Adaptive Multi-Column Listings Grid OR Map */}
        {filteredListings.length === 0 ? (
          <div className="bk-surface border border-slate-200 dark:border-slate-800 p-8 sm:p-10 text-center space-y-4">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              {t.noListingsTitle}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {t.noListingsBody}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleResetFilters}
                className="bk-btn-primary min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4 shrink-0" />
                <span>Show All Listings in {browseCountry.name}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowLocationPicker(true)}
                className="bk-control bk-surface min-h-[44px] inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 bk-hover-primary cursor-pointer whitespace-nowrap"
              >
                <Globe className="h-4 w-4 shrink-0 bk-primary-text" />
                <span>Change City / Country</span>
              </button>
              {sellPageEnabled && (
                <button
                  type="button"
                  onClick={() => onOpenSell('classified_ad', activeVertical)}
                  className="bk-btn-accent min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span>Post First Ad</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => openSupportCenter({ initialTab: 'solutions', pageContext: 'explore' })}
                className="bk-control min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline cursor-pointer whitespace-nowrap"
              >
                <HelpCircle className="h-4 w-4 shrink-0" />
                <span>Need Help?</span>
              </button>
            </div>
          </div>
        ) : mapsEnabled && viewMode === 'map' ? (
          <Suspense
            fallback={
              <div className="h-[420px] w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 animate-pulse" />
            }
          >
            <MarketplaceClusterMap
              listings={displayOrderedListings.map((entry) => entry.item)}
              onSelectListing={onSelectListing}
            />
          </Suspense>
        ) : (
          (() => {
            const renderListingCard = (
              { item, distanceKm }: { item: Listing; distanceKm: number },
              index: number
            ) => {
              const isSaved = savedListingIds.includes(item.id);
              const isFavorited = favoriteListingIds.includes(item.id);
              const isOnMyWall = myWallShares.some((s) => s.listingId === item.id);
              const isPinned = pinnedListingIds.includes(item.id);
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
              if (item.vertical === 'real_estate') {
                if (item.listingIntent) metaParts.push(item.listingIntent);
                if (typeof item.bedrooms === 'number' && item.bedrooms > 0) {
                  metaParts.push(`${item.bedrooms} Beds`);
                }
                if (typeof item.areaSqFt === 'number' && item.areaSqFt > 0) {
                  const localUnitStr = formatAreaInCountryPrimaryUnit(
                    item.areaSqFt,
                    item.countryCode,
                    getStoredUnitSystem()
                  );
                  metaParts.push(
                    localUnitStr || `${item.areaSqFt.toLocaleString()} sq.ft`
                  );
                }
              } else if (item.vertical === 'auto') {
                if (item.modelYear) metaParts.push(String(item.modelYear));
                if (typeof item.mileageKm === 'number') {
                  metaParts.push(`${item.mileageKm.toLocaleString()} km`);
                }
              } else {
                if (item.listingMode === 'store_product' && item.codAvailable) {
                  metaParts.push('COD');
                }
                if (item.condition) {
                  metaParts.push(item.condition);
                }
                if (
                  item.listingMode === 'store_product' &&
                  typeof item.stockQty === 'number' &&
                  item.stockQty > 0 &&
                  item.stockQty <= 5
                ) {
                  metaParts.push(`${item.stockQty} left`);
                }
                metaParts.push(
                  distanceKm < 1
                    ? 'Nearby'
                    : formatDistanceForCountry(distanceKm, item.countryCode, getStoredUnitSystem())
                );
              }
              const bagQty =
                item.listingMode === 'store_product'
                  ? cartItems
                      .filter((c) => c.listingId === item.id)
                      .reduce((sum, c) => sum + c.qty, 0)
                  : 0;

              return (
                <article
                  key={item.id}
                  tabIndex={0}
                  role="button"
                  aria-label={`${item.title}, ${formatCurrency(item.price, item.currency, currency)}`}
                  style={{ animationDelay: `${Math.min(index, 7) * 28}ms` }}
                  onClick={() => onSelectListing(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectListing(item);
                    }
                  }}
                  className={`bk-listing-card bk-card-enter bk-surface group relative flex flex-col border border-slate-200 dark:border-slate-800 hover:-translate-y-0.5 hover:shadow-md transition-all duration-200 cursor-pointer ${
                    menuOpen ? 'z-20' : ''
                  }`}
                >
                  <div className={`relative ${cardAspectClass} w-full overflow-hidden rounded-t-[calc(var(--bk-radius-card)-1px)] bg-slate-100 dark:bg-slate-900`}>
                    <ListingVisual
                      imageUrls={item.imageUrls}
                      title={item.title}
                      category={item.category}
                      dataSaver={dataSaverMode}
                      priority={index < 4}
                      className="transition-transform duration-300 group-hover:scale-[1.04]"
                    />

                    {hasActiveBoost && (
                      <span
                        className={`absolute top-2 start-2 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold text-white shadow-sm backdrop-blur-xs ${
                          item.boostTier === 'spotlight_30d'
                            ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                            : item.boostTier === 'featured_7d'
                            ? 'bg-teal-700/90'
                            : 'bg-rose-600/92'
                        }`}
                      >
                        {item.boostTier === 'spotlight_30d' ? (
                          <Crown className="h-2.5 w-2.5 shrink-0 fill-white/30 bk-icon-sway" />
                        ) : item.boostTier === 'featured_7d' ? (
                          <Zap className="h-2.5 w-2.5 shrink-0 fill-white/35" />
                        ) : (
                          <Flame className="h-2.5 w-2.5 shrink-0 fill-white/30 bk-icon-sway" />
                        )}
                        <span>
                          {item.boostTier === 'spotlight_30d'
                            ? 'Spotlight'
                            : item.boostTier === 'featured_7d'
                            ? 'Featured'
                            : 'Urgent'}
                        </span>
                      </span>
                    )}

                    {item.videoUrl && (
                      <span className="absolute bottom-2 start-2 inline-flex items-center gap-1 rounded-md bg-slate-950/75 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs transition-transform duration-150 group-hover:scale-105">
                        <Film className="h-3 w-3 shrink-0" />
                        <span>Video</span>
                      </span>
                    )}

                    {item.imageUrls.length > 1 && (
                      <span
                        aria-label={`${item.imageUrls.length} photos`}
                        className="absolute bottom-2 end-2 inline-flex items-center gap-1 rounded-md bg-slate-950/70 px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-white backdrop-blur-xs"
                      >
                        <Camera className="h-2.5 w-2.5 shrink-0" />
                        <span>{item.imageUrls.length}</span>
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void toggleSaveListing(item.id);
                      }}
                      aria-label={isSaved ? 'Remove from saved' : 'Save listing'}
                      className={`absolute end-2 top-2 flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full shadow-sm backdrop-blur-md transition-all duration-150 active:scale-90 cursor-pointer ${
                        isSaved
                          ? 'bg-rose-500 text-white'
                          : 'bg-white/90 dark:bg-slate-900/85 text-slate-700 dark:text-slate-200 hover:bg-white hover:scale-105'
                      }`}
                    >
                      <Heart
                        key={isSaved ? 'saved' : 'unsaved'}
                        className={`h-4 w-4 ${isSaved ? 'bk-heart-pop' : ''}`}
                        fill={isSaved ? 'currentColor' : 'none'}
                      />
                    </button>
                  </div>

                  <div className={`flex flex-1 flex-col justify-between gap-2 ${cardBodyPaddingClass}`}>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                        <p className="font-mono-tabular text-sm sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                          {formatCurrency(item.price, item.currency, currency)}
                        </p>
                        {priceDropPct > 0 && item.previousPrice && (
                          <>
                            <span className="font-mono-tabular text-[10px] sm:text-[11px] text-slate-400 line-through">
                              {formatCurrency(item.previousPrice, item.currency, currency)}
                            </span>
                            <span className="inline-flex items-center gap-0.5 font-mono-tabular text-[11px] font-bold bk-accent-text">
                              <TrendingDown className="h-3 w-3 shrink-0" />
                              <span>-{priceDropPct}%</span>
                            </span>
                          </>
                        )}
                      </div>

                      <h3 className="line-clamp-2 font-display text-xs sm:text-sm font-medium leading-snug text-slate-800 dark:text-slate-100 group-hover:text-[#0D4A47] dark:group-hover:text-teal-300 transition-colors">
                        {item.title}
                      </h3>

                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {metaParts.filter((p) => p !== 'Spotlight' && p !== 'Featured' && p !== 'Urgent').slice(0, 3).join(' · ')}
                      </p>
                    </div>

                    {item.listingMode === 'store_product' && (
                      <div>
                        {toSafeExternalUrl(item.buyLink) ? (
                          <a
                            href={toSafeExternalUrl(item.buyLink)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="bk-control bk-btn-accent inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap"
                          >
                            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                            <span>Buy Now</span>
                          </a>
                        ) : (
                          <button
                            type="button"
                            disabled={item.stockQty === 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              addToCart(item, item.variants?.[0], 1);
                            }}
                            className={`bk-control inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                              bagQty > 0
                                ? 'bk-primary-soft border'
                                : 'bk-inset border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 bk-hover-primary'
                            }`}
                          >
                            {bagQty > 0 ? (
                              <Check className="h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <ShoppingBag className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover:scale-105" />
                            )}
                            <span>
                              {item.stockQty === 0
                                ? 'Out of Stock'
                                : bagQty > 0
                                ? `In Bag (${bagQty})`
                                : 'Add to Bag'}
                            </span>
                          </button>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-1 border-t border-slate-100 dark:border-slate-800 pt-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (item.listingMode === 'store_product' && onOpenShop) {
                            onOpenShop({
                              shopId: item.shopId,
                              shopUsername: item.shopUsername,
                              ownerId: item.sellerId,
                            });
                          } else {
                            onViewProfile?.({
                              userId: item.sellerId,
                              username: item.sellerUsername,
                              displayName: item.storeName || item.sellerName,
                              verified: item.sellerVerified,
                              countryCode: item.countryCode,
                            });
                          }
                        }}
                        className="flex items-center gap-1 min-w-0 text-start text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        <VerificationTicksBadge legacyVerified={item.sellerVerified} compact />
                        <span className="truncate">
                          {item.listingMode === 'store_product'
                            ? item.storeName || item.city
                            : item.city}
                        </span>
                      </button>

                      <div
                        data-card-menu={item.id}
                        className="relative flex items-center shrink-0"
                      >

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenCardMenuId((cur) => (cur === item.id ? null : item.id));
                          }}
                          aria-label="Listing options menu"
                          aria-expanded={menuOpen}
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                            isPinned
                              ? 'bk-primary-text bg-slate-100 dark:bg-slate-800'
                              : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                          }`}
                        >
                          <MoreVertical className="h-3.5 w-3.5" />
                        </button>

                        {menuOpen && (
                          <div
                            role="menu"
                            onClick={(e) => e.stopPropagation()}
                            className="bk-surface absolute end-0 bottom-8 z-30 w-48 border border-slate-200 dark:border-slate-700 p-1.5 shadow-xl"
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
                                void toggleFavoriteListing(item.id);
                                setOpenCardMenuId(null);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Heart
                                className={`h-3.5 w-3.5 ${isFavorited ? 'text-rose-500' : ''}`}
                                fill={isFavorited ? 'currentColor' : 'none'}
                              />
                              {isFavorited ? 'Remove Favorite' : 'Add to Favorites'}
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                if (isOnMyWall) {
                                  void removeWallReshare(item.id);
                                } else {
                                  void reshareToWall(item);
                                }
                                setOpenCardMenuId(null);
                              }}
                              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Repeat2
                                className={`h-3.5 w-3.5 ${isOnMyWall ? 'text-emerald-600 dark:text-emerald-400' : ''}`}
                              />
                              {isOnMyWall ? 'Remove from Wall' : 'Share to Profile Wall'}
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
                  </div>
                </article>
              );
            };

            if (showSmartSections) {
              const sections: Array<{
                id: string;
                title: string;
                subtitle: string;
                icon: React.ReactNode;
                items: typeof filteredListings;
                action?: React.ReactNode;
              }> = [];

              if (smartFeed.latestPopular.length > 0) {
                sections.push({
                  id: 'latest_popular',
                  title: 'Latest & Popular',
                  subtitle: 'Fresh posts & trending activity right now',
                  icon: <Flame className="h-4 w-4 text-orange-500 fill-orange-500/20 bk-icon-sway shrink-0" />,
                  items: smartFeed.latestPopular,
                  action: (
                    <button
                      type="button"
                      onClick={() => {
                        setSortBy('popular');
                      }}
                      className="text-[11px] sm:text-xs font-semibold bk-primary-text hover:underline cursor-pointer whitespace-nowrap"
                    >
                      See all →
                    </button>
                  ),
                });
              }

              if (smartFeed.searchInterested.length > 0) {
                sections.push({
                  id: 'search_interest',
                  title: 'Based on Your Searches',
                  subtitle:
                    smartFeed.matchedSearchTerms.length > 0
                      ? `Matched: ${smartFeed.matchedSearchTerms.join(' · ')}`
                      : 'Picked from what you recently searched',
                  icon: <History className="h-4 w-4 bk-primary-text shrink-0" />,
                  items: smartFeed.searchInterested,
                  action: (
                    <button
                      type="button"
                      onClick={() => clearRecentSearches()}
                      className="text-[11px] font-medium text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      Clear history
                    </button>
                  ),
                });
              }

              if (smartFeed.recommended.length > 0) {
                sections.push({
                  id: 'recommended',
                  title: 'Recommended for You',
                  subtitle: smartFeed.hasPersonalSignals
                    ? 'Tailored to your saved items, views & followed sellers'
                    : 'Verified stores, price drops & top-rated listings',
                  icon: <Sparkles className="h-4 w-4 text-amber-500 fill-amber-400/25 shrink-0" />,
                  items: smartFeed.recommended,
                  action: (
                    <button
                      type="button"
                      onClick={() => {
                        setSortBy('recommended');
                      }}
                      className="text-[11px] sm:text-xs font-semibold bk-primary-text hover:underline cursor-pointer whitespace-nowrap"
                    >
                      See all →
                    </button>
                  ),
                });
              }

              const visibleOther = smartFeed.other.slice(0, visibleCount);
              if (visibleOther.length > 0) {
                sections.push({
                  id: 'more_to_explore',
                  title: 'More to Explore',
                  subtitle: `Other listings in ${currentLocationLabel}`,
                  icon: <Compass className="h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0" />,
                  items: visibleOther,
                });
              }

              return (
                <div className="space-y-6 sm:space-y-8">
                  {sections.map((section, sIdx) => (
                    <section key={section.id} className="space-y-3">
                      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800/80">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="bk-icon-tile inline-flex h-8 w-8 items-center justify-center shrink-0">
                            {section.icon}
                          </span>
                          <div className="min-w-0">
                            <h3
                              className={`font-display text-sm sm:text-base font-bold leading-tight truncate ${
                                section.id === 'latest_popular'
                                  ? 'bk-text-shimmer'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {section.title}
                            </h3>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {section.subtitle}
                            </p>
                          </div>
                        </div>
                        {section.action && <div className="shrink-0">{section.action}</div>}
                      </div>
                      <div className={`grid grid-cols-2 gap-3.5 sm:gap-5 lg:gap-6 ${gridColumnsClass}`}>
                        {section.items.map((entry, idx) =>
                          renderListingCard(entry, sIdx === 0 ? idx : idx + 8)
                        )}
                      </div>
                    </section>
                  ))}
                </div>
              );
            }

            return (
              <div className={`grid grid-cols-2 gap-3.5 sm:gap-5 lg:gap-6 ${gridColumnsClass}`}>
                {displayOrderedListings
                  .slice(0, visibleCount)
                  .map((entry, index) => renderListingCard(entry, index))}
              </div>
            );
          })()
        )}

        {viewMode === 'grid' &&
          (showSmartSections
            ? smartFeed.other.length > visibleCount
            : displayOrderedListings.length > visibleCount) && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 20)}
                className="bk-surface bk-control bk-hover-primary border border-slate-300 dark:border-slate-700 px-6 py-3 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                Load More Listings (
                {showSmartSections
                  ? smartFeed.other.length - visibleCount
                  : displayOrderedListings.length - visibleCount}{' '}
                remaining)
              </button>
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
                  Need help or spotted an issue?
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Quick guides, safety reports, or message {heroBrandName} Support directly.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openSupportCenter({ initialTab: 'solutions', pageContext: 'explore' })}
                className="bk-control min-h-[40px] px-4 py-2 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Help Center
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
                className="bk-btn-primary min-h-[40px] px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Report Issue
              </button>
            </div>
          </div>
        )}

        {/* Sponsored Footer Zone */}
        <DynamicAdZone
          pageLocation="explore_bottom"
          activeVertical={activeVertical}
          onSelectListing={onSelectListing}
          onOpenShop={onOpenShop}
          onOpenCreateAd={() => onOpenCreateAd?.()}
        />
      </section>

      {showCountryToolkit && (
        <Suspense fallback={null}>
          <CountryToolkitModal
            open={showCountryToolkit}
            onClose={() => setShowCountryToolkit(false)}
            countryCode={browseCountryCode}
            initialVertical={activeVertical}
            onSwitchExploreCountry={(nextCode) => setBrowseCountryCode(nextCode)}
          />
        </Suspense>
      )}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll back to top"
          title="Back to top"
          className="fixed bottom-20 lg:bottom-6 end-4 z-30 inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#121C1B]/95 text-slate-800 dark:text-slate-100 shadow-lg backdrop-blur-sm hover:border-[#0D4A47] hover:text-[#0D4A47] dark:hover:text-emerald-400 active:scale-95 transition-all cursor-pointer"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      )}
    </div>
  );
};
