import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Camera,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  Film,
  Flame,
  Globe,
  Hash,
  ImagePlus,
  LifeBuoy,
  Link2,
  Loader2,
  MapPin,
  Megaphone,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Tags,
  Trash2,
  Upload,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { apiFetch } from '../lib/apiClient';
import { auth, db } from '../lib/firebase';
import {
  compressAndUploadImage,
  isSupportedImageFile,
  isSupportedVideoFile,
  uploadMediaFile,
} from '../lib/imageUploader';
import { toSafeExternalUrl, toSafeMediaUrl } from '../lib/urlSafety';
import {
  buildSmartDescription,
  detectCategoryFromText,
  getSmartPricePresets,
  QUICK_POST_TEMPLATES,
  type QuickPostTemplate,
} from '../lib/quickPostHelper';
import { recordSupportBreadcrumb } from '../lib/supportDiagnostics';
import {
  CATEGORY_CATALOG,
  getCategoriesMetaForVertical,
  getCategoryMeta,
  getCategoryShortDescForCountry,
  getSubcategoriesForCategory,
  isCategoryRelevantForCountry,
} from '../data/categories';
import { countryHasIslands } from '../data/worldLocations';
import { DynamicSchemaFields } from './DynamicSchemaFields';
import {
  convertMeasurement,
  mapLegacyCategoryToTaxonomy,
  resolveCountryConfig,
  resolveListingFormSchema,
} from '../lib/taxonomyEngine';
import type { MeasurementUnitId } from '../types/taxonomy';
import { checkLegalCompliance, LEGAL_ONLY_NOTICE } from '../lib/legalCompliance';
import { PRESET_LISTING_IMAGES } from '../data/catalogSeed';
import {
  formatAreaInCountryPrimaryUnit,
  getCountryCategoryPreset,
  getCountryJobsQuickFilters,
  getCountryMobileQuickFilters,
  getCountryQuickShortcuts,
  getModelSpecForBrand,
} from '../data/countryMarketPresets';
import { CURRENCIES, formatCurrency, formatCurrencyOptionLabel } from '../data/localization';
import { useBikay } from '../context/BikayContext';
import {
  BLUEPRINT_LIMITS,
  getCategoriesForVertical,
  LISTING_CONDITIONS,
  type CurrencyCode,
  type Listing,
  type ListingCategory,
  type ListingCondition,
  type ListingMode,
  type MarketplaceVertical,
} from '../types/marketplace';
import { BrandBadgeIcon } from './BrandBadgeIcon';
import { CascadingLocationSelector } from './CascadingLocationSelector';
import { ListingLocationPickerMap } from './GoogleMapLocation';
import { LiveMediaCaptureModal, type LiveCaptureMode } from './LiveMediaCaptureModal';

interface SellListingModalProps {
  initialMode?: ListingMode;
  initialVertical?: MarketplaceVertical;
  initialShopId?: string;
  onClose: () => void;
  onSubmitted: () => void;
  onSwitchToPromote?: () => void;
}

interface AIVerifyResult {
  policyPassed: boolean;
  clarityScore: number;
  qualitySummary: string;
  seoKeywords: string[];
  moderationNotes: string;
}

interface SavedSellDraft {
  listingMode: ListingMode;
  vertical: MarketplaceVertical;
  category: ListingCategory;
  subcategory: string;
  title: string;
  description: string;
  price: string;
  condition: ListingCondition;
  priceType: 'negotiable' | 'fixed-price';
  handoverMode: 'local-meetup' | 'delivery-available';
  storeName: string;
  stockQty: string;
  codAvailable: boolean;
  imageUrls: string[];
  listingIntent: 'For Sale' | 'For Rent';
  bedrooms: string;
  areaSqFt: string;
  makeModel: string;
  modelYear: string;
  mileageKm: string;
  fuelType: 'Petrol' | 'Diesel' | 'Electric' | 'Hybrid';
  updatedAt: number;
}

const SELL_DRAFT_STORAGE_KEY = 'bikay_sell_draft_v1';

function readSellDraft(): SavedSellDraft | null {
  try {
    const raw = window.localStorage.getItem(SELL_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedSellDraft>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.title?.trim() && !parsed.price?.trim() && !parsed.description?.trim()) return null;
    return parsed as SavedSellDraft;
  } catch {
    return null;
  }
}

const ALLOWED_HUB_IDS = new Set([
  'hub_products',
  'hub_motors',
  'hub_real_estate',
  'hub_jobs',
  'hub_services',
  'hub_business',
  'hub_agriculture',
  'hub_lifestyle',
  'hub_community',
]);

const ALLOWED_AREA_UNITS = new Set([
  'sqft',
  'sqyd',
  'sqm',
  'marla',
  'kanal',
  'acre',
  'hectare',
  'katha_bd',
  'decimal_bd',
  'ropani_np',
  'aana_np',
  'paisa_np',
  'daam_np',
  'bigha_np',
  'kattha_np',
  'dhur_np',
  'km',
  'mi',
]);

const ALLOWED_LISTING_KEYS = new Set([
  'id', 'sellerId', 'sellerName', 'sellerUsername', 'sellerVerified', 'vertical',
  'listingMode', 'codAvailable', 'storeName', 'shopId', 'shopUsername', 'buyLink', 'hashtags', 'stockQty',
  'variants', 'boostTier', 'boostExpiresAt', 'autoRelist', 'previousPrice', 'safeZoneLabel',
  'title', 'description', 'category', 'subcategory',
  'hubId', 'categoryId', 'subcategoryId', 'productTypeId',
  'dynamicAttributes', 'areaValue', 'areaUnit', 'schemaVersion',
  'condition', 'price', 'currency',
  'countryCode', 'state', 'city', 'village', 'lat', 'lng', 'imageUrls', 'videoUrl',
  'status', 'moderationNote', 'aiQualitySummary', 'seoKeywords',
  'listingIntent', 'bedrooms', 'areaSqFt', 'makeModel', 'modelYear',
  'mileageKm', 'fuelType', 'viewsCount',
  'sourceFeedId', 'sourceFeedName', 'externalSourceId', 'sourceUrl', 'lastSyncedAt', 'expiresAt', 'addedByAdminUid',
  'createdAt', 'updatedAt',
]);

const REQUIRED_LISTING_KEYS = [
  'id', 'sellerId', 'sellerName', 'sellerVerified', 'vertical', 'title',
  'description', 'category', 'condition', 'price', 'currency',
  'countryCode', 'state', 'city', 'lat', 'lng', 'imageUrls', 'status',
  'viewsCount', 'createdAt', 'updatedAt',
];

const ALLOWED_LISTING_CATEGORIES = new Set<string>(
  CATEGORY_CATALOG.map((c) => c.category)
);
const ALLOWED_CURRENCIES = new Set<string>(CURRENCIES);

function collectListingRuleFailures(
  payload: Record<string, unknown>,
  listingId: string
): string[] {
  const fails: string[] = [];
  const keys = Object.keys(payload);
  for (const req of REQUIRED_LISTING_KEYS) {
    if (!(req in payload)) fails.push(`missing:${req}`);
  }
  for (const k of keys) {
    if (!ALLOWED_LISTING_KEYS.has(k)) fails.push(`extraKey:${k}`);
  }
  if (!BLUEPRINT_LIMITS.ID_PATTERN.test(listingId)) fails.push('invalid:listingId');
  if (payload.id !== listingId) fails.push('mismatch:id');
  if (typeof payload.sellerId !== 'string' || !BLUEPRINT_LIMITS.ID_PATTERN.test(payload.sellerId)) {
    fails.push('invalid:sellerId');
  }
  if (
    typeof payload.sellerName !== 'string' ||
    payload.sellerName.length < 1 ||
    payload.sellerName.length > 80
  ) {
    fails.push('invalid:sellerName');
  }
  if (
    'sellerUsername' in payload &&
    (typeof payload.sellerUsername !== 'string' || payload.sellerUsername.length > 32)
  ) {
    fails.push('invalid:sellerUsername');
  }
  if (typeof payload.sellerVerified !== 'boolean') fails.push('invalid:sellerVerified');
  if (!['products', 'real_estate', 'auto'].includes(String(payload.vertical))) {
    fails.push('invalid:vertical');
  }
  if (
    'listingMode' in payload &&
    !['classified_ad', 'store_product'].includes(String(payload.listingMode))
  ) {
    fails.push('invalid:listingMode');
  }
  if ('codAvailable' in payload && typeof payload.codAvailable !== 'boolean') {
    fails.push('invalid:codAvailable');
  }
  if (
    'storeName' in payload &&
    (typeof payload.storeName !== 'string' || payload.storeName.length > 80)
  ) {
    fails.push('invalid:storeName');
  }
  if (
    'shopId' in payload &&
    (typeof payload.shopId !== 'string' || payload.shopId.length > 128)
  ) {
    fails.push('invalid:shopId');
  }
  if (
    'buyLink' in payload &&
    (typeof payload.buyLink !== 'string' || payload.buyLink.length > 500)
  ) {
    fails.push('invalid:buyLink');
  }
  if (
    'stockQty' in payload &&
    (typeof payload.stockQty !== 'number' ||
      !Number.isFinite(payload.stockQty) ||
      payload.stockQty < 1 ||
      payload.stockQty > 10000)
  ) {
    fails.push('invalid:stockQty');
  }
  if (
    'variants' in payload &&
    (!Array.isArray(payload.variants) ||
      payload.variants.length > 12 ||
      payload.variants.some((v) => typeof v !== 'string' || v.length > 40))
  ) {
    fails.push('invalid:variants');
  }
  if ('autoRelist' in payload && typeof payload.autoRelist !== 'boolean') {
    fails.push('invalid:autoRelist');
  }
  if (
    'safeZoneLabel' in payload &&
    (typeof payload.safeZoneLabel !== 'string' || payload.safeZoneLabel.length > 80)
  ) {
    fails.push('invalid:safeZoneLabel');
  }
  if (
    typeof payload.title !== 'string' ||
    payload.title.length < 3 ||
    payload.title.length > 120
  ) {
    fails.push('invalid:title');
  }
  if (
    typeof payload.description !== 'string' ||
    payload.description.length < 10 ||
    payload.description.length > 1500
  ) {
    fails.push('invalid:description');
  }
  if (!ALLOWED_LISTING_CATEGORIES.has(String(payload.category))) {
    fails.push('invalid:category');
  }
  if (
    'subcategory' in payload &&
    (typeof payload.subcategory !== 'string' || payload.subcategory.length > 64)
  ) {
    fails.push('invalid:subcategory');
  }
  if (!['New', 'Like New', 'Good', 'Fair'].includes(String(payload.condition))) {
    fails.push('invalid:condition');
  }
  if (
    typeof payload.price !== 'number' ||
    !Number.isFinite(payload.price) ||
    payload.price <= 0 ||
    payload.price > 100000000000
  ) {
    fails.push('invalid:price');
  }
  if (!ALLOWED_CURRENCIES.has(String(payload.currency))) {
    fails.push('invalid:currency');
  }
  if (typeof payload.countryCode !== 'string' || !/^[A-Z]{2}$/.test(payload.countryCode)) {
    fails.push('invalid:countryCode');
  }
  if (typeof payload.state !== 'string' || payload.state.length < 1 || payload.state.length > 80) {
    fails.push('invalid:state');
  }
  if (typeof payload.city !== 'string' || payload.city.length < 1 || payload.city.length > 80) {
    fails.push('invalid:city');
  }
  if (
    'village' in payload &&
    (typeof payload.village !== 'string' || payload.village.length > 80)
  ) {
    fails.push('invalid:village');
  }
  if (
    typeof payload.lat !== 'number' ||
    !Number.isFinite(payload.lat) ||
    payload.lat < -90 ||
    payload.lat > 90
  ) {
    fails.push('invalid:lat');
  }
  if (
    typeof payload.lng !== 'number' ||
    !Number.isFinite(payload.lng) ||
    payload.lng < -180 ||
    payload.lng > 180
  ) {
    fails.push('invalid:lng');
  }
  if (
    !Array.isArray(payload.imageUrls) ||
    payload.imageUrls.length > 5 ||
    payload.imageUrls.some((u) => typeof u !== 'string' || u.length > 500)
  ) {
    fails.push('invalid:imageUrls');
  }
  if (
    'videoUrl' in payload &&
    (typeof payload.videoUrl !== 'string' || payload.videoUrl.length > 500)
  ) {
    fails.push('invalid:videoUrl');
  }
  if (
    'moderationNote' in payload &&
    (typeof payload.moderationNote !== 'string' || payload.moderationNote.length > 300)
  ) {
    fails.push('invalid:moderationNote');
  }
  if (
    'aiQualitySummary' in payload &&
    (typeof payload.aiQualitySummary !== 'string' || payload.aiQualitySummary.length > 240)
  ) {
    fails.push('invalid:aiQualitySummary');
  }
  if (
    'hashtags' in payload &&
    (!Array.isArray(payload.hashtags) ||
      payload.hashtags.length > 5 ||
      payload.hashtags.some((h) => typeof h !== 'string' || h.length > 40))
  ) {
    fails.push('invalid:hashtags');
  }
  if (
    'seoKeywords' in payload &&
    (!Array.isArray(payload.seoKeywords) ||
      payload.seoKeywords.length > 8 ||
      payload.seoKeywords.some((kw) => typeof kw !== 'string' || kw.length > 40))
  ) {
    fails.push('invalid:seoKeywords');
  }
  if ('hubId' in payload && !ALLOWED_HUB_IDS.has(String(payload.hubId))) {
    fails.push('invalid:hubId');
  }
  if (
    'categoryId' in payload &&
    (typeof payload.categoryId !== 'string' ||
      payload.categoryId.length > 64 ||
      !/^[a-z0-9_]+$/.test(payload.categoryId))
  ) {
    fails.push('invalid:categoryId');
  }
  if (
    'subcategoryId' in payload &&
    (typeof payload.subcategoryId !== 'string' ||
      payload.subcategoryId.length > 80 ||
      !/^[a-z0-9_]+$/.test(payload.subcategoryId))
  ) {
    fails.push('invalid:subcategoryId');
  }
  if (
    'schemaVersion' in payload &&
    (typeof payload.schemaVersion !== 'string' || payload.schemaVersion.length > 24)
  ) {
    fails.push('invalid:schemaVersion');
  }
  if (
    'dynamicAttributes' in payload &&
    (!payload.dynamicAttributes ||
      typeof payload.dynamicAttributes !== 'object' ||
      Array.isArray(payload.dynamicAttributes) ||
      Object.keys(payload.dynamicAttributes as Record<string, unknown>).length > 24)
  ) {
    fails.push('invalid:dynamicAttributes');
  }
  if (
    'areaValue' in payload &&
    (typeof payload.areaValue !== 'number' ||
      !Number.isFinite(payload.areaValue) ||
      payload.areaValue <= 0 ||
      payload.areaValue > 10000000)
  ) {
    fails.push('invalid:areaValue');
  }
  if ('areaUnit' in payload && !ALLOWED_AREA_UNITS.has(String(payload.areaUnit))) {
    fails.push('invalid:areaUnit');
  }
  if (
    'areaSqFt' in payload &&
    (typeof payload.areaSqFt !== 'number' ||
      !Number.isFinite(payload.areaSqFt) ||
      payload.areaSqFt <= 0 ||
      payload.areaSqFt > 10000000)
  ) {
    fails.push('invalid:areaSqFt');
  }
  if (
    'bedrooms' in payload &&
    (typeof payload.bedrooms !== 'number' ||
      !Number.isFinite(payload.bedrooms) ||
      payload.bedrooms < 0 ||
      payload.bedrooms > 50)
  ) {
    fails.push('invalid:bedrooms');
  }
  if (
    'listingIntent' in payload &&
    !['For Sale', 'For Rent'].includes(String(payload.listingIntent))
  ) {
    fails.push('invalid:listingIntent');
  }
  if (
    'makeModel' in payload &&
    (typeof payload.makeModel !== 'string' || payload.makeModel.length > 80)
  ) {
    fails.push('invalid:makeModel');
  }
  if (
    'modelYear' in payload &&
    (typeof payload.modelYear !== 'number' ||
      !Number.isFinite(payload.modelYear) ||
      payload.modelYear < 1900 ||
      payload.modelYear > 2035)
  ) {
    fails.push('invalid:modelYear');
  }
  if (
    'mileageKm' in payload &&
    (typeof payload.mileageKm !== 'number' ||
      !Number.isFinite(payload.mileageKm) ||
      payload.mileageKm < 0 ||
      payload.mileageKm > 5000000)
  ) {
    fails.push('invalid:mileageKm');
  }
  if (
    'fuelType' in payload &&
    !['Petrol', 'Diesel', 'Electric', 'Hybrid'].includes(String(payload.fuelType))
  ) {
    fails.push('invalid:fuelType');
  }
  if (
    'shopUsername' in payload &&
    (typeof payload.shopUsername !== 'string' ||
      (payload.shopUsername !== '' && !BLUEPRINT_LIMITS.USERNAME_PATTERN.test(payload.shopUsername)))
  ) {
    fails.push('invalid:shopUsername');
  }
  if (payload.status !== 'pending_verification') fails.push('invalid:status');
  if (payload.viewsCount !== 0) fails.push('invalid:viewsCount');
  return fails;
}

/**
 * 15-Second "Snap & Sell" Studio:
 * - Default single-screen canvas: Snap/upload photos -> Title (auto-picks category) -> Price & Condition -> Publish.
 * - Optional category browser, location editor, and pro extras (description, delivery, safe zone, video, AI check)
 *   stay neatly collapsed unless needed.
 */
export const SellListingModal: React.FC<SellListingModalProps> = ({
  initialMode = 'classified_ad',
  initialVertical = 'products',
  initialShopId,
  onClose,
  onSubmitted,
  onSwitchToPromote,
}) => {
  const {
    user,
    userPublic,
    homeCountry,
    browseCountry,
    setShowLocationPicker,
    currency: defaultCurrency,
    needsLocationRegistration,
    openAuthModal,
    openSupportCenter,
    showToast,
    isFeatureEnabled,
    usageQuota,
    effectivePlan,
    isAdmin,
    myListings,
    myShops,
    createOrUpdateShop,
    isUsernameReservedOrTaken,
    checkUsernameAvailabilityRemote,
    notifySubscribersOnPublish,
  } = useBikay();

  const adsPostingAllowed = isFeatureEnabled('classified_ads_posting');
  const storeCodAllowed = isFeatureEnabled('storefront_cod');
  const shopRegistrationAllowed = isFeatureEnabled('shop_registration_multi') || isAdmin;
  const realEstateAllowed = isFeatureEnabled('real_estate_hub');
  const autoAllowed = isFeatureEnabled('auto_vehicles_hub');
  const videoAllowed = isFeatureEnabled('video_media_uploads') && isFeatureEnabled('short_video_reels');
  const supportEnabled = isFeatureEnabled('support_help_center');
  const currencyEnabled = isFeatureEnabled('currency_selector');
  const mapsAllowed = isFeatureEnabled('google_maps_view');
  const aiAllowed = isFeatureEnabled('ai_search_verify');
  const selfServeAdsAllowed = isFeatureEnabled('self_serve_ad_campaigns') || isAdmin;

  const allowedVerticals = useMemo<MarketplaceVertical[]>(() => {
    const list: MarketplaceVertical[] = ['products'];
    if (realEstateAllowed) list.push('real_estate');
    if (autoAllowed) list.push('auto');
    return list;
  }, [realEstateAllowed, autoAllowed]);

  const resolvedInitVertical: MarketplaceVertical =
    (initialMode === 'store_product' && initialVertical === 'real_estate') ||
    (initialVertical === 'real_estate' && !realEstateAllowed) ||
    (initialVertical === 'auto' && !autoAllowed)
      ? 'products'
      : initialVertical;
  const initCategories = getCategoriesForVertical(resolvedInitVertical);
  const initCategory = initCategories[0];
  const initSubcategory = getSubcategoriesForCategory(initCategory)[0] || '';

  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(1);
  const [showVideoSection, setShowVideoSection] = useState(false);
  const [showBrandSpecs, setShowBrandSpecs] = useState(false);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [showClonePicker, setShowClonePicker] = useState(false);
  const [listingMode, setListingMode] = useState<ListingMode>(initialMode);
  const [selectedShopId, setSelectedShopId] = useState<string>(
    initialShopId || myShops[0]?.id || ''
  );
  const activeSelectedShop = useMemo(
    () => myShops.find((s) => s.id === selectedShopId) || myShops[0] || null,
    [myShops, selectedShopId]
  );
  const [storeName, setStoreName] = useState<string>(
    myShops.find((s) => s.id === (initialShopId || myShops[0]?.id))?.shopName ||
      userPublic?.storeName ||
      ''
  );
  const [codAvailable, setCodAvailable] = useState<boolean>(
    myShops.find((s) => s.id === (initialShopId || myShops[0]?.id))?.codEnabled ??
      userPublic?.storeCodEnabled ??
      true
  );
  const [stockQty, setStockQty] = useState<string>('5');
  const [buyLink, setBuyLink] = useState<string>(
    myShops.find((s) => s.id === (initialShopId || myShops[0]?.id))?.buyLink || ''
  );
  const [hashtagsList, setHashtagsList] = useState<string[]>([]);
  const [hashtagInput, setHashtagInput] = useState<string>('');
  const [keywordsInput, setKeywordsInput] = useState<string>('');

  // Inline Quick Shop Registration inside Sell Modal
  const [showQuickShopBuilder, setShowQuickShopBuilder] = useState<boolean>(false);
  const [quickShopName, setQuickShopName] = useState('');
  const [quickShopUsername, setQuickShopUsername] = useState('');
  const [quickShopCod, setQuickShopCod] = useState(true);
  const [quickShopStatus, setQuickShopStatus] = useState<{
    checking: boolean;
    available: boolean | null;
    reason?: string;
  }>({ checking: false, available: null });
  const [creatingQuickShop, setCreatingQuickShop] = useState(false);

  const [vertical, setVertical] = useState<MarketplaceVertical>(resolvedInitVertical);
  const [category, setCategory] = useState<ListingCategory>(initCategory);
  const [subcategory, setSubcategory] = useState<string>(initSubcategory);
  const [categoryManuallyLocked, setCategoryManuallyLocked] = useState(false);
  const [autoMatched, setAutoMatched] = useState(false);
  const [categorySearch, setCategorySearch] = useState('');
  const [dynamicAttributes, setDynamicAttributes] = useState<Record<string, string | number | boolean>>({});
  const [taxAreaValue, setTaxAreaValue] = useState('');
  const [taxAreaUnit, setTaxAreaUnit] = useState<MeasurementUnitId>(() =>
    resolveCountryConfig(homeCountry.code).defaultAreaUnit
  );

  const [title, setTitle] = useState('');
  const [titlePlaceholderOverride, setTitlePlaceholderOverride] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [condition, setCondition] = useState<ListingCondition>(
    initialMode === 'store_product' ? 'New' : 'Like New'
  );
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(homeCountry.currency || defaultCurrency);

  // Hierarchical location inside user's local country market (pre-filled cleanly)
  const [stateName, setStateName] = useState<string>(
    userPublic?.state || homeCountry.states[0].name
  );
  const activeState = useMemo(
    () => homeCountry.states.find((s) => s.name === stateName) || homeCountry.states[0],
    [homeCountry, stateName]
  );

  const [cityName, setCityName] = useState<string>(
    userPublic?.city || activeState.cities[0].name
  );
  const activeCity = useMemo(
    () => activeState.cities.find((c) => c.name === cityName) || activeState.cities[0],
    [activeState, cityName]
  );

  const [villageName, setVillageName] = useState<string>(
    userPublic?.village || activeCity.villages[0]?.name || ''
  );
  const [islandName, setIslandName] = useState<string>(
    userPublic?.island || ''
  );
  const [customCoords, setCustomCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [showLocationEditor, setShowLocationEditor] = useState<boolean>(!userPublic?.city);
  const [showMapPicker, setShowMapPicker] = useState(false);

  // Sync currency and local area whenever a guest switches country
  useEffect(() => {
    if (userPublic?.countryCode) return;
    const s0 = homeCountry.states[0];
    const c0 = s0?.cities[0];
    setCurrency(homeCountry.currency);
    if (s0) setStateName(s0.name);
    if (c0) setCityName(c0.name);
    setVillageName(c0?.villages[0]?.name || '');
    setIslandName('');
    setCustomCoords(null);
  }, [homeCountry, userPublic?.countryCode]);

  const effectiveCoords = useMemo(() => {
    if (customCoords) return customCoords;
    const matchedVillage = activeCity.villages.find((v) => v.name === villageName.trim());
    return {
      lat: matchedVillage?.lat ?? activeCity.lat,
      lng: matchedVillage?.lng ?? activeCity.lng,
    };
  }, [customCoords, activeCity, villageName]);

  // Real Estate vertical attributes
  const [listingIntent, setListingIntent] = useState<'For Sale' | 'For Rent'>('For Sale');
  const [bedrooms, setBedrooms] = useState('2');
  const [areaSqFt, setAreaSqFt] = useState('1200');

  // Auto vertical attributes
  const [makeModel, setMakeModel] = useState('');
  const [modelYear, setModelYear] = useState(String(new Date().getFullYear() - 2));
  const [mileageKm, setMileageKm] = useState('25000');
  const [fuelType, setFuelType] = useState<'Petrol' | 'Diesel' | 'Electric' | 'Hybrid'>('Petrol');

  // Price & Handover Options + Optional Extras (collapsed by default for 15-sec posting)
  const [priceType, setPriceType] = useState<'negotiable' | 'fixed-price'>('negotiable');
  const [handoverMode, setHandoverMode] = useState<'local-meetup' | 'delivery-available'>('local-meetup');
  const [showMoreDetails, setShowMoreDetails] = useState(false);
  const [variantsText, setVariantsText] = useState('');
  const [safeZoneLabel, setSafeZoneLabel] = useState('');
  const [autoRelist, setAutoRelist] = useState(false);
  const [selectedBrandName, setSelectedBrandName] = useState('');
  const [selectedModelName, setSelectedModelName] = useState('');
  const [selectedDetailChips, setSelectedDetailChips] = useState<string[]>([]);
  const [titleAutoBuilt, setTitleAutoBuilt] = useState(false);

  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [showPresetPhotos, setShowPresetPhotos] = useState(false);
  const [showQuickPhotoUrl, setShowQuickPhotoUrl] = useState(false);
  const [customImageUrl, setCustomImageUrl] = useState('');
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [photoUploadProgress, setPhotoUploadProgress] = useState<{ current: number; total: number } | null>(null);
  const [isDragOverPhotos, setIsDragOverPhotos] = useState(false);
  const [videoUrl, setVideoUrl] = useState('');
  const [showVideoUrlInput, setShowVideoUrlInput] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [isDragOverVideo, setIsDragOverVideo] = useState(false);
  const [liveCaptureMode, setLiveCaptureMode] = useState<LiveCaptureMode | null>(null);

  const nativePhotoCameraRef = useRef<HTMLInputElement | null>(null);
  const photoGalleryRef = useRef<HTMLInputElement | null>(null);
  const nativeVideoCameraRef = useRef<HTMLInputElement | null>(null);
  const videoGalleryRef = useRef<HTMLInputElement | null>(null);

  const [aiResult, setAiResult] = useState<AIVerifyResult | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [keepOpenAfterSubmit, setKeepOpenAfterSubmit] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDraft, setPendingDraft] = useState<SavedSellDraft | null>(() => readSellDraft());

  // Persist meaningful unfinished drafts automatically so mobile users never lose progress
  useEffect(() => {
    const hasMeaningfulInput =
      title.trim().length >= 2 ||
      price.trim().length > 0 ||
      description.trim().length >= 4 ||
      imageUrls.length > 0;
    if (!hasMeaningfulInput) return;

    const timer = window.setTimeout(() => {
      try {
        const draft: SavedSellDraft = {
          listingMode,
          vertical,
          category,
          subcategory,
          title,
          description,
          price,
          condition,
          priceType,
          handoverMode,
          storeName,
          stockQty,
          codAvailable,
          imageUrls: imageUrls.slice(0, BLUEPRINT_LIMITS.MAX_IMAGES),
          listingIntent,
          bedrooms,
          areaSqFt,
          makeModel,
          modelYear,
          mileageKm,
          fuelType,
          updatedAt: Date.now(),
        };
        window.localStorage.setItem(SELL_DRAFT_STORAGE_KEY, JSON.stringify(draft));
      } catch {
        // Ignore private-browsing quota issues
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    listingMode,
    vertical,
    category,
    subcategory,
    title,
    description,
    price,
    condition,
    priceType,
    handoverMode,
    storeName,
    stockQty,
    codAvailable,
    imageUrls,
    listingIntent,
    bedrooms,
    areaSqFt,
    makeModel,
    modelYear,
    mileageKm,
    fuelType,
  ]);

  const handleResumeDraft = () => {
    if (!pendingDraft) return;
    if (pendingDraft.listingMode) setListingMode(pendingDraft.listingMode);
    if (pendingDraft.vertical && allowedVerticals.includes(pendingDraft.vertical)) {
      setVertical(pendingDraft.vertical);
    }
    if (pendingDraft.category) setCategory(pendingDraft.category);
    if (pendingDraft.subcategory !== undefined) setSubcategory(pendingDraft.subcategory);
    setTitle(pendingDraft.title || '');
    setDescription(pendingDraft.description || '');
    setPrice(pendingDraft.price || '');
    if (pendingDraft.condition) setCondition(pendingDraft.condition);
    if (pendingDraft.priceType) setPriceType(pendingDraft.priceType);
    if (pendingDraft.handoverMode) setHandoverMode(pendingDraft.handoverMode);
    if (pendingDraft.storeName !== undefined) setStoreName(pendingDraft.storeName);
    if (pendingDraft.stockQty !== undefined) setStockQty(pendingDraft.stockQty);
    if (typeof pendingDraft.codAvailable === 'boolean') setCodAvailable(pendingDraft.codAvailable);
    if (Array.isArray(pendingDraft.imageUrls) && pendingDraft.imageUrls.length > 0) {
      setImageUrls(pendingDraft.imageUrls);
    }
    if (pendingDraft.listingIntent) setListingIntent(pendingDraft.listingIntent);
    if (pendingDraft.bedrooms) setBedrooms(pendingDraft.bedrooms);
    if (pendingDraft.areaSqFt) setAreaSqFt(pendingDraft.areaSqFt);
    if (pendingDraft.makeModel) setMakeModel(pendingDraft.makeModel);
    if (pendingDraft.modelYear) setModelYear(pendingDraft.modelYear);
    if (pendingDraft.mileageKm) setMileageKm(pendingDraft.mileageKm);
    if (pendingDraft.fuelType) setFuelType(pendingDraft.fuelType);
    if (pendingDraft.description?.trim()) setShowMoreDetails(true);
    setCategoryManuallyLocked(true);
    setPendingDraft(null);
    showToast('Draft restored — review and tap Publish.');
  };

  const handleDiscardDraft = () => {
    setPendingDraft(null);
    try {
      window.localStorage.removeItem(SELL_DRAFT_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const homeHasIslands = useMemo(
    () => countryHasIslands(homeCountry.code),
    [homeCountry.code]
  );

  const verticalCategoriesMeta = useMemo(
    () => getCategoriesMetaForVertical(vertical, homeCountry.code),
    [vertical, homeCountry.code]
  );
  const activeCategoryMeta = useMemo(
    () => ({
      ...getCategoryMeta(category),
      shortDesc: getCategoryShortDescForCountry(category, homeCountry.code),
    }),
    [category, homeCountry.code]
  );
  const activeSubcategories = useMemo(
    () => getSubcategoriesForCategory(category, homeCountry.code),
    [category, homeCountry.code]
  );

  // Keep subcategory aligned if country changes to one without island-only subcategories
  useEffect(() => {
    if (activeSubcategories.length > 0 && subcategory && !activeSubcategories.includes(subcategory)) {
      setSubcategory(activeSubcategories[0]);
    }
  }, [activeSubcategories, subcategory]);

  // If user switches to a landlocked country while Boats & Marine is selected, move to first valid auto category
  useEffect(() => {
    if (!isCategoryRelevantForCountry(category, homeCountry.code)) {
      const valid = getCategoriesMetaForVertical(vertical, homeCountry.code);
      if (valid[0]) {
        setCategory(valid[0].category);
        setSubcategory(valid[0].subcategories[0] || '');
      }
    }
  }, [category, vertical, homeCountry.code]);
  const countryShortcuts = useMemo(
    () =>
      getCountryQuickShortcuts(homeCountry.code).filter((s) =>
        allowedVerticals.includes(s.vertical)
      ),
    [homeCountry.code, allowedVerticals]
  );
  const countryCategoryPreset = useMemo(
    () => getCountryCategoryPreset(homeCountry.code, vertical, category),
    [homeCountry.code, vertical, category]
  );
  const activeCountryBrandEntry = useMemo(
    () => countryCategoryPreset.brands.find((b) => b.name === selectedBrandName) || null,
    [countryCategoryPreset, selectedBrandName]
  );
  const activeModelSpec = useMemo(
    () => getModelSpecForBrand(activeCountryBrandEntry, selectedModelName),
    [activeCountryBrandEntry, selectedModelName]
  );

  useEffect(() => {
    setSelectedBrandName('');
    setSelectedModelName('');
    setSelectedDetailChips([]);
    setMakeModel((prev) => (selectedBrandName ? '' : prev));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vertical, category]);

  const pricePresets = useMemo(
    () => getSmartPricePresets(vertical, currency),
    [vertical, currency]
  );

  const searchableCategoryMatches = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    if (!q) return [];
    const results: {
      vertical: MarketplaceVertical;
      category: ListingCategory;
      subcategory: string;
    }[] = [];
    for (const meta of CATEGORY_CATALOG) {
      if (!allowedVerticals.includes(meta.vertical)) continue;
      if (!isCategoryRelevantForCountry(meta.category, homeCountry.code)) continue;
      const countryDesc = getCategoryShortDescForCountry(meta.category, homeCountry.code);
      const countrySubs = getSubcategoriesForCategory(meta.category, homeCountry.code);
      if (meta.category.toLowerCase().includes(q) || countryDesc.toLowerCase().includes(q)) {
        results.push({
          vertical: meta.vertical,
          category: meta.category,
          subcategory: countrySubs[0] || '',
        });
      }
      for (const sub of countrySubs) {
        if (sub.toLowerCase().includes(q)) {
          results.push({
            vertical: meta.vertical,
            category: meta.category,
            subcategory: sub,
          });
        }
      }
    }
    return results.slice(0, 8);
  }, [categorySearch, allowedVerticals, homeCountry.code]);

  useEffect(() => {
    if (listingMode === 'classified_ad' && !adsPostingAllowed && storeCodAllowed) {
      setListingMode('store_product');
      if (vertical === 'real_estate') {
        handleSelectVertical('products', false);
      }
      setCondition('New');
    } else if (listingMode === 'store_product' && !storeCodAllowed && adsPostingAllowed) {
      setListingMode('classified_ad');
    }
    if ((vertical === 'real_estate' && !realEstateAllowed) || (vertical === 'auto' && !autoAllowed)) {
      handleSelectVertical('products', false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listingMode, adsPostingAllowed, storeCodAllowed, vertical, realEstateAllowed, autoAllowed]);

  // Smart auto-detection as user types title (until user manually picks a category)
  useEffect(() => {
    if (categoryManuallyLocked || title.trim().length < 3) return;
    const match = detectCategoryFromText(title, allowedVerticals);
    if (!match) return;
    if (listingMode === 'store_product' && match.vertical === 'real_estate') return;
    if (
      match.vertical !== vertical ||
      match.category !== category ||
      match.subcategory !== subcategory
    ) {
      setVertical(match.vertical);
      setCategory(match.category);
      setSubcategory(match.subcategory);
      setAutoMatched(true);
    }
  }, [title, categoryManuallyLocked, allowedVerticals, listingMode, vertical, category, subcategory]);

  const modeUsedCount =
    listingMode === 'store_product'
      ? usageQuota.activeStoreProducts
      : usageQuota.activeAdPosts;
  const modeMaxCount =
    listingMode === 'store_product'
      ? usageQuota.maxStoreProducts
      : usageQuota.maxAdPosts;
  const modeFeatureEnabled =
    listingMode === 'store_product' ? storeCodAllowed : adsPostingAllowed;
  const quotaExhausted =
    !isAdmin &&
    (listingMode === 'store_product'
      ? !usageQuota.canPostStoreProduct
      : !usageQuota.canPostAd);

  const handleSelectVertical = (next: MarketplaceVertical, lockManual = true) => {
    if (lockManual) setCategoryManuallyLocked(true);
    setAutoMatched(false);
    if (listingMode === 'store_product' && next === 'real_estate') {
      setListingMode('classified_ad');
    }
    setVertical(next);
    const nextCats = getCategoriesMetaForVertical(next, homeCountry.code);
    const firstCat = nextCats[0]?.category || getCategoriesForVertical(next)[0];
    setCategory(firstCat);
    const subs = getSubcategoriesForCategory(firstCat, homeCountry.code);
    setSubcategory(subs[0] || '');
  };

  const handleSelectCategory = (nextCat: ListingCategory, lockManual = true) => {
    if (lockManual) setCategoryManuallyLocked(true);
    setAutoMatched(false);
    setCategory(nextCat);
    const subs = getSubcategoriesForCategory(nextCat, homeCountry.code);
    setSubcategory(subs[0] || '');
  };

  // Keep shop fields in sync when switching between registered shops
  useEffect(() => {
    if (!selectedShopId && myShops.length > 0) {
      setSelectedShopId(myShops[0].id);
      return;
    }
    const matched = myShops.find((s) => s.id === selectedShopId);
    if (matched) {
      setStoreName(matched.shopName);
      setCodAvailable(matched.codEnabled);
      if (!buyLink.trim() && matched.buyLink) {
        setBuyLink(matched.buyLink);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedShopId, myShops]);

  // Live check for Quick Shop Username inside modal
  useEffect(() => {
    if (!showQuickShopBuilder) return;
    const clean = quickShopUsername.trim().replace(/^@+/, '').toLowerCase();
    if (!clean) {
      setQuickShopStatus({ checking: false, available: null });
      return;
    }
    const localCheck = isUsernameReservedOrTaken(clean, user?.uid, 'shop');
    if (localCheck.blocked) {
      setQuickShopStatus({ checking: false, available: false, reason: localCheck.reason });
      return;
    }
    let cancelled = false;
    setQuickShopStatus({ checking: true, available: null });
    const t = window.setTimeout(() => {
      void checkUsernameAvailabilityRemote(clean, user?.uid, 'shop').then((res) => {
        if (!cancelled) {
          setQuickShopStatus({ checking: false, available: res.available, reason: res.reason });
        }
      });
    }, 280);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [
    showQuickShopBuilder,
    quickShopUsername,
    user?.uid,
    isUsernameReservedOrTaken,
    checkUsernameAvailabilityRemote,
  ]);

  const handleAddHashtag = (rawValue?: string) => {
    const token = (rawValue ?? hashtagInput)
      .trim()
      .toLowerCase()
      .replace(/^#+/, '')
      .replace(/[^a-z0-9_]/g, '');
    if (!token) return;
    if (hashtagsList.length >= BLUEPRINT_LIMITS.MAX_HASHTAGS) {
      showToast(`Maximum ${BLUEPRINT_LIMITS.MAX_HASHTAGS} hashtags per post.`);
      return;
    }
    const tag = `#${token.slice(0, 30)}`;
    if (!hashtagsList.includes(tag)) {
      setHashtagsList((prev) => [...prev, tag].slice(0, BLUEPRINT_LIMITS.MAX_HASHTAGS));
    }
    if (!rawValue) setHashtagInput('');
  };

  const handleSuggestHashtags = () => {
    const rawTokens = [
      ...title.split(/\s+/),
      category.split('&')[0],
      subcategory.split(' ')[0],
      activeCity.name,
      activeSelectedShop?.shopUsername || storeName,
      codAvailable ? 'cod' : 'bikay',
    ];
    const next: string[] = [...hashtagsList];
    for (const part of rawTokens) {
      if (next.length >= BLUEPRINT_LIMITS.MAX_HASHTAGS) break;
      const cleaned = part.toLowerCase().replace(/[^a-z0-9_]/g, '');
      if (cleaned.length < 2) continue;
      const formatted = `#${cleaned.slice(0, 24)}`;
      if (!next.includes(formatted)) next.push(formatted);
    }
    setHashtagsList(next.slice(0, BLUEPRINT_LIMITS.MAX_HASHTAGS));
    showToast('Suggested up to 5 relevant hashtags!');
  };

  const handleSuggestKeywords = () => {
    const tokens = Array.from(
      new Set(
        [
          ...title
            .toLowerCase()
            .split(/[\s,·/-]+/)
            .filter((w) => w.length >= 3),
          category.toLowerCase(),
          subcategory.toLowerCase(),
          activeCity.name.toLowerCase(),
          activeSelectedShop?.shopName.toLowerCase() || '',
          makeModel.toLowerCase(),
        ]
          .map((t) => t.trim())
          .filter(Boolean)
      )
    ).slice(0, BLUEPRINT_LIMITS.MAX_KEYWORDS);
    setKeywordsInput(tokens.join(', '));
    showToast('Search keywords filled!');
  };

  const handleCreateQuickShop = async () => {
    if (!quickShopName.trim() || !quickShopUsername.trim()) {
      showToast('Enter Shop Name and unique @shopusername.');
      return;
    }
    setCreatingQuickShop(true);
    try {
      const created = await createOrUpdateShop({
        shopName: quickShopName.trim(),
        shopUsername: quickShopUsername.trim(),
        category,
        codEnabled: quickShopCod,
        buyLink: buyLink.trim(),
      });
      if (created) {
        setSelectedShopId(created.id);
        setStoreName(created.shopName);
        setCodAvailable(created.codEnabled);
        setShowQuickShopBuilder(false);
        setQuickShopName('');
        setQuickShopUsername('');
      }
    } finally {
      setCreatingQuickShop(false);
    }
  };

  const switchToStoreMode = () => {
    if (!storeCodAllowed) return;
    setListingMode('store_product');
    if (vertical === 'real_estate') {
      handleSelectVertical('products', false);
    }
    setCondition('New');
    setHandoverMode('delivery-available');
    setPriceType('fixed-price');
    if (activeSelectedShop) {
      setStoreName(activeSelectedShop.shopName);
      setCodAvailable(activeSelectedShop.codEnabled);
      if (!buyLink.trim() && activeSelectedShop.buyLink) {
        setBuyLink(activeSelectedShop.buyLink);
      }
    } else if (!storeName && userPublic?.storeName) {
      setStoreName(userPublic.storeName);
    }
  };

  const applyQuickTemplate = (tpl: QuickPostTemplate) => {
    if (!allowedVerticals.includes(tpl.vertical)) {
      showToast('That section is paused in your market right now.');
      return;
    }
    if (tpl.listingMode) {
      setListingMode(tpl.listingMode);
    }
    setVertical(tpl.vertical);
    setCategory(tpl.category);
    setSubcategory(tpl.subcategory);
    setCondition(tpl.condition);
    setTitlePlaceholderOverride(tpl.titleHint);
    setCategoryManuallyLocked(true);
    setAutoMatched(false);
    setShowCategoryPicker(false);
  };

  const clonePreviousListing = (prev: Listing) => {
    if (!allowedVerticals.includes(prev.vertical)) return;
    setListingMode(prev.listingMode === 'store_product' && storeCodAllowed ? 'store_product' : 'classified_ad');
    setVertical(prev.vertical);
    setCategory(prev.category);
    setSubcategory(prev.subcategory || getSubcategoriesForCategory(prev.category, homeCountry.code)[0] || '');
    setCondition(prev.condition);
    setCurrency(prev.currency);
    if (prev.storeName) setStoreName(prev.storeName);
    if (typeof prev.codAvailable === 'boolean') setCodAvailable(prev.codAvailable);
    if (prev.state) setStateName(prev.state);
    if (prev.city) setCityName(prev.city);
    if (prev.village) setVillageName(prev.village);
    if (prev.safeZoneLabel) setSafeZoneLabel(prev.safeZoneLabel);
    setCategoryManuallyLocked(true);
    setAutoMatched(false);
    setShowClonePicker(false);
    showToast('Copied settings from past listing — just add photos, title & price.');
  };

  const handleAutoWriteDescription = () => {
    const generated = buildSmartDescription({
      title,
      vertical,
      category,
      subcategory,
      condition,
      listingMode,
      codAvailable,
      city: cityName.trim() || activeCity.name,
      state: activeState.name,
      priceType,
      handoverMode,
      listingIntent,
      bedrooms,
      areaSqFt,
      makeModel,
      modelYear,
      mileageKm,
      fuelType,
    });
    const detailLine =
      selectedDetailChips.length > 0 ? `\n• Highlights: ${selectedDetailChips.join(' · ')}` : '';
    const brandNote =
      vertical !== 'auto' && makeModel.trim() ? `\n• Brand / Model: ${makeModel.trim()}` : '';
    setDescription(`${generated}${brandNote}${detailLine}`.slice(0, BLUEPRINT_LIMITS.DESCRIPTION_MAX));
    showToast('Description written! Feel free to customize any line.');
  };

  const processPhotoFiles = async (files: File[]) => {
    const imageFiles = files.filter(isSupportedImageFile);
    if (imageFiles.length === 0) {
      showToast('Select PNG, JPG, WebP, or GIF photo files.');
      return;
    }
    const remainingSlots = BLUEPRINT_LIMITS.MAX_IMAGES - imageUrls.length;
    if (remainingSlots <= 0) {
      showToast(`Maximum ${BLUEPRINT_LIMITS.MAX_IMAGES} photos allowed per listing.`);
      return;
    }
    const batch = imageFiles.slice(0, remainingSlots);
    setUploadingPhotos(true);
    setPhotoUploadProgress({ current: 0, total: batch.length });
    const uploaded: string[] = [];
    let completed = 0;
    let lastErrorMsg = '';
    try {
      const concurrency = Math.min(3, batch.length);
      let cursor = 0;
      const runWorker = async () => {
        while (cursor < batch.length) {
          const idx = cursor;
          cursor += 1;
          const file = batch[idx];
          try {
            const uploadedUrl = await compressAndUploadImage(file);
            uploaded.push(uploadedUrl);
            setImageUrls((prev) =>
              prev.includes(uploadedUrl) ? prev : [...prev, uploadedUrl].slice(0, BLUEPRINT_LIMITS.MAX_IMAGES)
            );
          } catch (err) {
            lastErrorMsg = err instanceof Error ? err.message : 'Photo upload failed';
            recordSupportBreadcrumb('listing_photo_upload', lastErrorMsg);
          } finally {
            completed += 1;
            setPhotoUploadProgress({ current: completed, total: batch.length });
          }
        }
      };
      await Promise.all(Array.from({ length: concurrency }, () => runWorker()));
      if (uploaded.length > 0) {
        setShowPresetPhotos(false);
        showToast(
          uploaded.length === batch.length
            ? `Added ${uploaded.length} photo${uploaded.length > 1 ? 's' : ''}`
            : `Added ${uploaded.length} of ${batch.length} photos. ${lastErrorMsg}`
        );
      } else if (lastErrorMsg) {
        setFormError(lastErrorMsg);
        showToast(lastErrorMsg);
      }
    } finally {
      setUploadingPhotos(false);
      setPhotoUploadProgress(null);
    }
  };

  const handlePhotoFilesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length > 0) await processPhotoFiles(files);
  };

  const handleDropPhotos = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOverPhotos(false);
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length > 0) await processPhotoFiles(files);
  };

  const handlePasteMedia = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = Array.from(e.clipboardData?.items || []);
    const pastedImages = items
      .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter((f): f is File => Boolean(f));
    if (pastedImages.length > 0) {
      e.preventDefault();
      void processPhotoFiles(pastedImages);
    }
  };

  const handleAddCustomImageUrl = () => {
    const safeUrl = toSafeMediaUrl(customImageUrl, { allowImageDataUrl: false });
    if (!safeUrl) {
      if (customImageUrl.trim()) {
        showToast('Enter a valid https:// photo URL.');
      }
      return;
    }
    if (imageUrls.length >= BLUEPRINT_LIMITS.MAX_IMAGES) {
      showToast(`Maximum ${BLUEPRINT_LIMITS.MAX_IMAGES} photos allowed.`);
      return;
    }
    if (!imageUrls.includes(safeUrl)) {
      setImageUrls((prev) => [...prev, safeUrl.slice(0, 500)].slice(0, BLUEPRINT_LIMITS.MAX_IMAGES));
      showToast('Photo added from link!');
    }
    setCustomImageUrl('');
    setShowQuickPhotoUrl(false);
  };

  const processVideoFile = async (file: File) => {
    if (!isSupportedVideoFile(file)) {
      showToast('Please choose or record a valid video file (MP4, MOV, WebM, 3GP).');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      showToast('Video is too large. Please keep it under 15 MB (or 25 MB with Cloud CDN).');
      return;
    }
    setUploadingVideo(true);
    setFormError(null);
    try {
      const res = await uploadMediaFile(file, 'video');
      setVideoUrl(res.url);
      showToast('Video uploaded!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Video upload failed';
      recordSupportBreadcrumb('listing_video_upload', msg);
      setFormError(msg);
      showToast(msg);
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleVideoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processVideoFile(file);
  };

  const handleDropVideo = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOverVideo(false);
    const file = e.dataTransfer.files?.[0];
    if (file) await processVideoFile(file);
  };

  const handleRunAiCheck = async () => {
    setFormError(null);
    const numPrice = Number(price);
    if (title.trim().length < BLUEPRINT_LIMITS.TITLE_MIN) {
      setFormError('Enter a clear title (at least 3 characters) before AI check.');
      return;
    }
    const checkDesc =
      description.trim().length >= BLUEPRINT_LIMITS.DESCRIPTION_MIN
        ? description.trim()
        : buildSmartDescription({
            title: title.trim(),
            vertical,
            category,
            subcategory,
            condition,
            listingMode,
            codAvailable,
            city: cityName.trim() || activeCity.name,
            state: activeState.name,
            priceType,
            handoverMode,
            listingIntent,
            bedrooms,
            areaSqFt,
            makeModel,
            modelYear,
            mileageKm,
            fuelType,
          });
    if (!Number.isFinite(numPrice) || numPrice <= 0) {
      setFormError('Enter a valid positive price.');
      return;
    }

    setAiBusy(true);
    try {
      const res = await apiFetch('/api/ai/verify-listing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: checkDesc,
          category,
          condition,
          price: numPrice,
          currency,
          countryCode: homeCountry.code,
        }),
      });
      const data = (await res.json()) as AIVerifyResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'AI pre-check failed');
      }
      setAiResult(data);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to run AI check');
    } finally {
      setAiBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent, addAnotherOverride = false) => {
    e.preventDefault();
    setFormError(null);

    if (!user || !user.emailVerified) {
      openAuthModal('login');
      return;
    }
    if (uploadingPhotos || uploadingVideo) {
      setFormError('Please wait for your photo or video upload to finish before submitting.');
      return;
    }
    if (needsLocationRegistration || !userPublic) {
      setFormError('Confirm your home location first to unlock posting.');
      return;
    }
    if (!modeFeatureEnabled) {
      setFormError('This posting channel is currently paused in your location.');
      return;
    }
    if (quotaExhausted) {
      setFormError(
        `You have reached your ${effectivePlan.name} limit (${modeMaxCount}). Upgrade your plan under Profile > KYC, Ticks & Plans.`
      );
      return;
    }

    const cleanTitle = title.trim().slice(0, BLUEPRINT_LIMITS.TITLE_MAX);
    const rawDesc =
      description.trim().length === 0 && cleanTitle.length >= BLUEPRINT_LIMITS.TITLE_MIN
        ? buildSmartDescription({
            title: cleanTitle,
            vertical,
            category,
            subcategory,
            condition,
            listingMode,
            codAvailable,
            city: cityName.trim() || activeCity.name,
            state: activeState.name,
            priceType,
            handoverMode,
            listingIntent,
            bedrooms,
            areaSqFt,
            makeModel,
            modelYear,
            mileageKm,
            fuelType,
          })
        : description.trim();
    const extraDetailLines = [
      description.trim().length === 0 && vertical !== 'auto' && makeModel.trim()
        ? `• Brand / Model: ${makeModel.trim()}`
        : '',
      description.trim().length === 0 && selectedDetailChips.length > 0
        ? `• Key Details: ${selectedDetailChips.join(' · ')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
    const cleanDesc = `${rawDesc}${extraDetailLines ? `\n${extraDetailLines}` : ''}`.slice(
      0,
      BLUEPRINT_LIMITS.DESCRIPTION_MAX
    );
    const numPrice = Number(price);

    if (cleanTitle.length < BLUEPRINT_LIMITS.TITLE_MIN) {
      setActiveStep(2);
      setFormError('Enter an item or ad title (at least 3 characters).');
      return;
    }
    if (cleanDesc.length < BLUEPRINT_LIMITS.DESCRIPTION_MIN) {
      setActiveStep(3);
      setShowMoreDetails(true);
      setFormError('Description must be at least 10 characters (or leave it empty to auto-write).');
      return;
    }
    if (!Number.isFinite(numPrice) || numPrice <= 0 || numPrice > 1000000000) {
      setActiveStep(3);
      setFormError('Enter a valid price above 0.');
      return;
    }

    const legalCheck = checkLegalCompliance({
      title: cleanTitle,
      description: cleanDesc,
      categoryName: category,
      subcategoryName: subcategory || undefined,
      tags: selectedDetailChips,
      countryCode: homeCountry.code,
    });
    if (!legalCheck.allowed) {
      setFormError(legalCheck.policyMessage);
      return;
    }

    const cleanStoreName = (storeName.trim() || userPublic.displayName || '').slice(
      0,
      BLUEPRINT_LIMITS.STORE_NAME_MAX
    );
    const parsedStock = Math.max(1, Math.min(10000, Math.round(Number(stockQty) || 1)));
    if (listingMode === 'store_product' && cleanStoreName.length < 2) {
      setActiveStep(2);
      setFormError('Enter your Store Name to publish a Store Product with COD.');
      return;
    }

    const baseVillage = villageName.trim() || activeCity.villages[0]?.name || '';
    const trimmedIsland = homeHasIslands ? islandName.trim() : '';
    const combinedArea = trimmedIsland
      ? baseVillage && baseVillage.toLowerCase() !== trimmedIsland.toLowerCase()
        ? `${baseVillage} (${trimmedIsland})`
        : trimmedIsland
      : baseVillage;
    const cleanVillage = combinedArea.slice(0, BLUEPRINT_LIMITS.VILLAGE_MAX);

    const pendingUrl = toSafeMediaUrl(customImageUrl, { allowImageDataUrl: false }) || '';
    const combinedImages = [...imageUrls];
    if (
      pendingUrl &&
      !combinedImages.includes(pendingUrl) &&
      combinedImages.length < BLUEPRINT_LIMITS.MAX_IMAGES
    ) {
      combinedImages.push(pendingUrl);
    }
    const finalImages = combinedImages
      .map((u) => toSafeMediaUrl(u, { allowImageDataUrl: true }) || '')
      .filter(Boolean)
      .map((u) => u.slice(0, 500))
      .slice(0, BLUEPRINT_LIMITS.MAX_IMAGES);

    const parsedVariants = variantsText
      .split(',')
      .map((v) => v.trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 10);

    const listingId = `lst_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const marketCountryCode = (userPublic.countryCode || homeCountry.code).trim().toUpperCase();
    const cleanSubcategory = subcategory.trim().slice(0, 64);

    const baseKeywords = (
      aiResult?.seoKeywords ||
      [
        category.toLowerCase(),
        cleanSubcategory.toLowerCase(),
        activeCity.name.toLowerCase(),
        cleanVillage.toLowerCase(),
      ].filter(Boolean)
    ).filter((kw) => {
      const low = kw.toLowerCase();
      return (
        low !== 'negotiable' &&
        low !== 'fixed-price' &&
        low !== 'local-meetup' &&
        low !== 'delivery-available'
      );
    });
    const userEnteredKeywords = keywordsInput
      .split(',')
      .map((k) => k.trim().toLowerCase().slice(0, 40))
      .filter(Boolean);

    const finalHashtags = hashtagsList
      .map((h) => h.trim().toLowerCase().slice(0, 40))
      .filter(Boolean)
      .slice(0, BLUEPRINT_LIMITS.MAX_HASHTAGS);

    const cleanBuyLink = (toSafeExternalUrl(buyLink) || '').slice(0, 500);
    const safeVideoUrl = (toSafeMediaUrl(videoUrl) || '').slice(0, 500);

    const finalKeywords = Array.from(
      new Set(
        [
          ...userEnteredKeywords,
          priceType,
          handoverMode,
          ...(makeModel.trim() ? [makeModel.trim().toLowerCase()] : []),
          ...selectedDetailChips.map((d) => d.toLowerCase()),
          ...baseKeywords,
        ]
          .map((k) => k.trim().slice(0, 40))
          .filter(Boolean)
      )
    ).slice(0, BLUEPRINT_LIMITS.MAX_KEYWORDS);

    let lastPayloadForDiag: Record<string, unknown> | null = null;
    let retryCode: string | null = null;
    let stage2Code: string | null = null;
    let stage3Code: string | null = null;
    setSubmitting(true);
    try {
      try {
        const spamRes = await apiFetch('/api/listings/check-spam', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: cleanTitle,
            description: cleanDesc,
            existingTitles: myListings.map((l) => l.title),
          }),
        });
        if (spamRes.ok) {
          const spamData = (await spamRes.json()) as {
            allowed: boolean;
            riskFlags?: string[];
            suggestion?: string;
          };
          if (!spamData.allowed) {
            const flagNote = (spamData.riskFlags || []).join(' · ');
            setFormError(
              `${flagNote || 'Listing flagged by spam check'}${spamData.suggestion ? ` — ${spamData.suggestion}` : ''}`
            );
            setSubmitting(false);
            return;
          }
        }
      } catch {
        // Non-blocking fallback
      }

      const safeState = (activeState.name.trim() || homeCountry.states[0]?.name || 'State').slice(
        0,
        BLUEPRINT_LIMITS.STATE_MAX
      );
      const safeCity = (cityName.trim() || activeCity.name.trim() || 'City').slice(
        0,
        BLUEPRINT_LIMITS.CITY_MAX
      );
      const safeLat =
        Number.isFinite(effectiveCoords.lat) && effectiveCoords.lat >= -90 && effectiveCoords.lat <= 90
          ? effectiveCoords.lat
          : activeCity.lat;
      const safeLng =
        Number.isFinite(effectiveCoords.lng) && effectiveCoords.lng >= -180 && effectiveCoords.lng <= 180
          ? effectiveCoords.lng
          : activeCity.lng;

      const payload: Record<string, unknown> = {
        id: listingId,
        sellerId: user.uid,
        sellerName: (userPublic.displayName?.trim() || user.displayName?.trim() || 'Bikay Seller').slice(
          0,
          80
        ),
        sellerVerified: userPublic.verificationStatus === 'verified',
        listingMode,
        vertical,
        title: cleanTitle,
        description: cleanDesc,
        category,
        condition,
        price: numPrice,
        currency,
        countryCode: marketCountryCode,
        state: safeState,
        city: safeCity,
        village: cleanVillage,
        lat: safeLat,
        lng: safeLng,
        imageUrls: finalImages,
        autoRelist,
        status: 'pending_verification',
        moderationNote: (aiResult?.moderationNotes || 'Submitted for moderator verification.').slice(
          0,
          BLUEPRINT_LIMITS.MODERATION_NOTE_MAX
        ),
        aiQualitySummary: (aiResult?.qualitySummary || '').slice(0, 240),
        seoKeywords: finalKeywords,
        hashtags: finalHashtags,
        viewsCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (cleanSubcategory) {
        payload.subcategory = cleanSubcategory;
      }
      if (userPublic.username) {
        payload.sellerUsername = userPublic.username.slice(0, 32);
      }
      if (parsedVariants.length > 0) {
        payload.variants = parsedVariants;
      }
      if (safeZoneLabel.trim()) {
        payload.safeZoneLabel = safeZoneLabel.trim().slice(0, 80);
      }
      if (safeVideoUrl) {
        payload.videoUrl = safeVideoUrl;
      }
      if (cleanBuyLink) {
        payload.buyLink = cleanBuyLink;
      }

      if (listingMode === 'store_product') {
        payload.codAvailable = codAvailable;
        payload.storeName = cleanStoreName;
        payload.stockQty = parsedStock;
        if (activeSelectedShop) {
          payload.shopId = activeSelectedShop.id.slice(0, 128);
          const candidateShopUsername = (activeSelectedShop.shopUsername || '').trim().toLowerCase();
          if (BLUEPRINT_LIMITS.USERNAME_PATTERN.test(candidateShopUsername)) {
            payload.shopUsername = candidateShopUsername;
          }
          const resolvedShopName = activeSelectedShop.shopName.trim().slice(
            0,
            BLUEPRINT_LIMITS.STORE_NAME_MAX
          );
          if (resolvedShopName) {
            payload.storeName = resolvedShopName;
          }
        }
      }

      if (makeModel.trim()) {
        payload.makeModel = makeModel.trim().slice(0, 80);
      }

      if (vertical === 'real_estate') {
        payload.listingIntent = listingIntent;
        const parsedBeds = Number(bedrooms);
        if (Number.isFinite(parsedBeds) && parsedBeds >= 0 && parsedBeds <= 50) {
          payload.bedrooms = Math.round(parsedBeds);
        }
        const parsedArea = Number(areaSqFt);
        if (Number.isFinite(parsedArea) && parsedArea > 0 && parsedArea <= 10000000) {
          payload.areaSqFt = Math.round(parsedArea);
        }
      } else if (vertical === 'auto') {
        const parsedYear = Number(modelYear);
        if (Number.isFinite(parsedYear) && parsedYear >= 1900 && parsedYear <= 2035) {
          payload.modelYear = Math.round(parsedYear);
        }
        const parsedMileage = Number(mileageKm);
        if (Number.isFinite(parsedMileage) && parsedMileage >= 0 && parsedMileage <= 5000000) {
          payload.mileageKm = Math.round(parsedMileage);
        }
        payload.fuelType = fuelType;
      }

      // Attach Global Taxonomy v4 permanent IDs & structured dynamic attributes (non-destructive alongside legacy fields)
      const taxMapped = mapLegacyCategoryToTaxonomy(category, cleanSubcategory || undefined);
      const resolvedSchema = resolveListingFormSchema(taxMapped.categoryId, marketCountryCode);
      if (ALLOWED_HUB_IDS.has(taxMapped.hubId)) {
        payload.hubId = taxMapped.hubId;
      }
      if (
        typeof taxMapped.categoryId === 'string' &&
        taxMapped.categoryId.length <= 64 &&
        /^[a-z0-9_]+$/.test(taxMapped.categoryId)
      ) {
        payload.categoryId = taxMapped.categoryId;
      }
      if (
        taxMapped.subcategoryId &&
        taxMapped.subcategoryId.length <= 80 &&
        /^[a-z0-9_]+$/.test(taxMapped.subcategoryId)
      ) {
        payload.subcategoryId = taxMapped.subcategoryId;
      }
      if (resolvedSchema.version && resolvedSchema.version.length <= 24) {
        payload.schemaVersion = resolvedSchema.version.slice(0, 24);
      }
      const sanitizedAttrs: Record<string, string | number | boolean> = {};
      for (const [k, v] of Object.entries(dynamicAttributes).slice(0, 24)) {
        if (!/^[a-zA-Z0-9_]{1,40}$/.test(k)) continue;
        if (v === '' || v === undefined || v === null) continue;
        if (typeof v === 'string') sanitizedAttrs[k] = v.trim().slice(0, 120);
        else if (typeof v === 'number' && Number.isFinite(v)) sanitizedAttrs[k] = v;
        else if (typeof v === 'boolean') sanitizedAttrs[k] = v;
      }
      if (Object.keys(sanitizedAttrs).length > 0) {
        payload.dynamicAttributes = sanitizedAttrs;
      }
      const parsedTaxArea = Number(taxAreaValue);
      if (Number.isFinite(parsedTaxArea) && parsedTaxArea > 0 && parsedTaxArea <= 10000000) {
        payload.areaValue = parsedTaxArea;
        if (ALLOWED_AREA_UNITS.has(taxAreaUnit)) {
          payload.areaUnit = taxAreaUnit;
        }
        if (!payload.areaSqFt) {
          payload.areaSqFt = Math.min(
            10000000,
            Math.max(1, Math.round(convertMeasurement(parsedTaxArea, taxAreaUnit, 'sqft')))
          );
        }
      }

      lastPayloadForDiag = payload;
      const preflightFails = collectListingRuleFailures(payload, listingId);
      if (preflightFails.length > 0) {
        console.error('Listing preflight validation failed:', preflightFails);
        setFormError(`Please check listing details (${preflightFails.slice(0, 3).join(', ')}).`);
        setSubmitting(false);
        return;
      }

      const currentAuthBeforeWrite = auth.currentUser;
      if (!currentAuthBeforeWrite) {
        setFormError('Your login session expired. Please sign in again to publish.');
        showToast('Please sign in again to publish.');
        setSubmitting(false);
        return;
      }

      const listingDocRef = doc(db, 'listings', listingId);
      let publishStage: 'full' | 'legacy_no_v4' | 'core_2026_12_11' = 'full';

      const appendMetaLinesToDesc = (base: string, lines: string[]): string => {
        const cleanLines = lines.map((l) => l.trim()).filter(Boolean);
        if (cleanLines.length === 0) return base;
        const combined = `${base}\n\n${cleanLines.join('\n')}`;
        return combined.slice(0, BLUEPRINT_LIMITS.DESCRIPTION_MAX);
      };

      const buildLegacyNoV4Payload = (): Record<string, unknown> => {
        const next: Record<string, unknown> = { ...payload };
        const extraLines: string[] = [];
        if (finalHashtags.length > 0) {
          extraLines.push(`Tags: ${finalHashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ')}`);
        }
        const attrPairs = Object.entries(sanitizedAttrs)
          .slice(0, 6)
          .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${String(v)}`);
        if (attrPairs.length > 0) {
          extraLines.push(`Specs: ${attrPairs.join(' · ')}`);
        }
        if (Number.isFinite(parsedTaxArea) && parsedTaxArea > 0) {
          extraLines.push(`Size: ${parsedTaxArea} ${taxAreaUnit}`);
        }
        delete next.hashtags;
        delete next.hubId;
        delete next.categoryId;
        delete next.subcategoryId;
        delete next.schemaVersion;
        delete next.dynamicAttributes;
        delete next.areaValue;
        delete next.areaUnit;
        next.description = appendMetaLinesToDesc(cleanDesc, extraLines);
        return next;
      };

      const buildCore20261211Payload = (): Record<string, unknown> => {
        const extraLines: string[] = [];
        if (listingMode === 'store_product') {
          const resolvedShopLabel =
            typeof payload.storeName === 'string' && payload.storeName
              ? payload.storeName
              : cleanStoreName;
          const shopBits = [
            resolvedShopLabel ? `Store: ${resolvedShopLabel}` : '',
            typeof payload.shopUsername === 'string' && payload.shopUsername
              ? `@${payload.shopUsername}`
              : '',
            codAvailable ? 'COD Available' : '',
            `Stock: ${parsedStock}`,
          ].filter(Boolean);
          if (shopBits.length > 0) extraLines.push(shopBits.join(' · '));
        }
        if (parsedVariants.length > 0) extraLines.push(`Options: ${parsedVariants.join(', ')}`);
        if (makeModel.trim()) extraLines.push(`Model: ${makeModel.trim()}`);
        if (vertical === 'real_estate') {
          extraLines.push(`Intent: ${listingIntent}`);
          if (typeof payload.bedrooms === 'number') extraLines.push(`Bedrooms: ${payload.bedrooms}`);
          if (typeof payload.areaSqFt === 'number') extraLines.push(`Area: ${payload.areaSqFt} sq ft`);
        } else if (vertical === 'auto') {
          if (typeof payload.modelYear === 'number') extraLines.push(`Year: ${payload.modelYear}`);
          if (typeof payload.mileageKm === 'number') extraLines.push(`Mileage: ${payload.mileageKm} km`);
          extraLines.push(`Fuel: ${fuelType}`);
        }
        if (safeZoneLabel.trim()) extraLines.push(`Meetup Zone: ${safeZoneLabel.trim()}`);
        if (cleanBuyLink) extraLines.push(`Link: ${cleanBuyLink}`);
        if (safeVideoUrl) extraLines.push(`Video: ${safeVideoUrl}`);
        if (finalHashtags.length > 0) {
          extraLines.push(`Tags: ${finalHashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ')}`);
        }
        const attrPairs = Object.entries(sanitizedAttrs)
          .slice(0, 6)
          .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${String(v)}`);
        if (attrPairs.length > 0) extraLines.push(`Specs: ${attrPairs.join(' · ')}`);

        const core: Record<string, unknown> = {
          id: listingId,
          sellerId: user.uid,
          sellerName: payload.sellerName,
          sellerVerified: payload.sellerVerified,
          vertical,
          listingMode,
          title: cleanTitle,
          description: appendMetaLinesToDesc(cleanDesc, extraLines),
          category,
          condition,
          price: numPrice,
          currency,
          countryCode: marketCountryCode,
          state: safeState,
          city: safeCity,
          village: cleanVillage,
          lat: safeLat,
          lng: safeLng,
          imageUrls: finalImages,
          autoRelist,
          status: 'pending_verification',
          moderationNote: payload.moderationNote,
          aiQualitySummary: payload.aiQualitySummary,
          seoKeywords: finalKeywords,
          viewsCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (typeof payload.sellerUsername === 'string') {
          core.sellerUsername = payload.sellerUsername;
        }
        if (typeof payload.subcategory === 'string' && payload.subcategory) {
          core.subcategory = payload.subcategory;
        }
        return core;
      };

      try {
        await setDoc(listingDocRef, payload);
      } catch (writeErr) {
        const writeCode = (writeErr as { code?: string })?.code || '';
        if (writeCode === 'permission-denied') {
          let activeErr: unknown = writeErr;
          try {
            // Force-refresh ID token once in case email_verified claim was stale in cached session token
            await currentAuthBeforeWrite.getIdToken(true);
            await setDoc(listingDocRef, payload);
            activeErr = null;
          } catch (retryErr) {
            retryCode = (retryErr as { code?: string })?.code || 'unknown';
            activeErr = retryErr;
          }

          // Stage 2: retry without post-2026-12-11 taxonomy/hashtag optional metadata keys if live rules reject them
          if (activeErr && (retryCode === 'permission-denied' || writeCode === 'permission-denied')) {
            const legacyPayload = buildLegacyNoV4Payload();
            if (collectListingRuleFailures(legacyPayload, listingId).length === 0) {
              try {
                lastPayloadForDiag = legacyPayload;
                await setDoc(listingDocRef, legacyPayload);
                publishStage = 'legacy_no_v4';
                activeErr = null;
                console.warn('Listing published via compatibility stage: legacy_no_v4');
              } catch (s2Err) {
                stage2Code = (s2Err as { code?: string })?.code || 'unknown';
                activeErr = s2Err;
              }
            } else {
              stage2Code = 'preflight_fail';
            }
          }

          // Stage 3: retry with exact proven 2026-12-11 core keyset (all extra store/meta details preserved in description)
          if (activeErr && (stage2Code === 'permission-denied' || stage2Code === 'preflight_fail')) {
            const corePayload = buildCore20261211Payload();
            if (collectListingRuleFailures(corePayload, listingId).length === 0) {
              try {
                lastPayloadForDiag = corePayload;
                await setDoc(listingDocRef, corePayload);
                publishStage = 'core_2026_12_11';
                activeErr = null;
                console.warn('Listing published via compatibility stage: core_2026_12_11');
              } catch (s3Err) {
                stage3Code = (s3Err as { code?: string })?.code || 'unknown';
                activeErr = s3Err;
              }
            } else {
              stage3Code = 'preflight_fail';
            }
          }

          if (activeErr) {
            throw activeErr;
          }
        } else {
          throw writeErr;
        }
      }

      // Notify subscribed followers of this user or shop
      void notifySubscribersOnPublish({
        id: listingId,
        sellerId: user.uid,
        sellerName: String(payload.sellerName),
        sellerUsername: userPublic.username,
        sellerVerified: Boolean(payload.sellerVerified),
        listingMode,
        vertical,
        title: cleanTitle,
        description: cleanDesc,
        category,
        subcategory: cleanSubcategory || undefined,
        hubId: taxMapped.hubId,
        categoryId: taxMapped.categoryId,
        subcategoryId: taxMapped.subcategoryId,
        dynamicAttributes: Object.keys(sanitizedAttrs).length > 0 ? sanitizedAttrs : undefined,
        areaValue: Number.isFinite(parsedTaxArea) && parsedTaxArea > 0 ? parsedTaxArea : undefined,
        areaUnit: Number.isFinite(parsedTaxArea) && parsedTaxArea > 0 ? taxAreaUnit : undefined,
        schemaVersion: resolvedSchema.version,
        condition,
        price: numPrice,
        currency,
        countryCode: marketCountryCode,
        state: String(payload.state),
        city: String(payload.city),
        village: cleanVillage,
        lat: effectiveCoords.lat,
        lng: effectiveCoords.lng,
        imageUrls: finalImages,
        videoUrl: safeVideoUrl || undefined,
        buyLink: cleanBuyLink || undefined,
        hashtags: finalHashtags,
        seoKeywords: finalKeywords,
        shopId: typeof payload.shopId === 'string' ? payload.shopId : undefined,
        shopUsername: typeof payload.shopUsername === 'string' ? payload.shopUsername : undefined,
        storeName: typeof payload.storeName === 'string' ? payload.storeName : undefined,
        autoRelist,
        status: 'pending_verification',
        viewsCount: 0,
      });

      try {
        window.localStorage.removeItem(SELL_DRAFT_STORAGE_KEY);
      } catch {
        // Ignore
      }
      setPendingDraft(null);
      const shouldKeepOpen = keepOpenAfterSubmit || addAnotherOverride;
      const compatNote = publishStage === 'full' ? '' : ' (compat mode)';
      showToast(
        shouldKeepOpen
          ? `Published${compatNote}! Ready for your next item.`
          : listingMode === 'store_product'
          ? `Shop product submitted${compatNote}! Subscribers notified & ready once verified.`
          : `Ad submitted${compatNote}! It will go live in your local market once verified.`
      );
      if (shouldKeepOpen) {
        setTitle('');
        setDescription('');
        setPrice('');
        setAiResult(null);
        setVideoUrl('');
        setHashtagsList([]);
        setHashtagInput('');
        setKeywordsInput('');
        setImageUrls([]);
        setSelectedBrandName('');
        setSelectedModelName('');
        setSelectedDetailChips([]);
        setTitleAutoBuilt(false);
        setCategoryManuallyLocked(false);
        setAutoMatched(false);
      } else {
        onSubmitted();
        onClose();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not publish listing. Please retry.';
      const errCode = (err as { code?: string })?.code || 'unknown';
      const localFails = lastPayloadForDiag
        ? collectListingRuleFailures(lastPayloadForDiag, listingId)
        : [];
      const currentAuth = auth.currentUser;
      let tokVer: string = 'na';
      let hasEmail: string = 'na';
      let isAdminEmail: string = 'na';
      if (currentAuth && errCode === 'permission-denied') {
        try {
          const tok = await currentAuth.getIdTokenResult(false);
          tokVer = String(Boolean(tok.claims.email_verified));
          hasEmail = String(Boolean(tok.claims.email));
          isAdminEmail = String(tok.claims.email === 'bikayapp@gmail.com');
        } catch {
          tokVer = 'err';
        }
      }
      const img0 = finalImages[0] || '';
      const img0Kind = !img0
        ? 'none'
        : img0.startsWith('/')
        ? 'rel'
        : img0.startsWith('https://')
        ? 'https'
        : img0.startsWith('data:')
        ? 'data'
        : 'other';
      const payloadMeta = lastPayloadForDiag
        ? {
            keys: Object.keys(lastPayloadForDiag),
            titleLen: typeof lastPayloadForDiag.title === 'string' ? lastPayloadForDiag.title.length : -1,
            descLen: typeof lastPayloadForDiag.description === 'string' ? lastPayloadForDiag.description.length : -1,
            currency: String(lastPayloadForDiag.currency || ''),
            condition: String(lastPayloadForDiag.condition || ''),
            stateLen: typeof lastPayloadForDiag.state === 'string' ? lastPayloadForDiag.state.length : -1,
            cityLen: typeof lastPayloadForDiag.city === 'string' ? lastPayloadForDiag.city.length : -1,
            villageLen: typeof lastPayloadForDiag.village === 'string' ? lastPayloadForDiag.village.length : -1,
            imgLen0: Array.isArray(lastPayloadForDiag.imageUrls) && typeof lastPayloadForDiag.imageUrls[0] === 'string'
              ? lastPayloadForDiag.imageUrls[0].length
              : 0,
            hubId: String(lastPayloadForDiag.hubId || ''),
            categoryId: String(lastPayloadForDiag.categoryId || ''),
            subcategoryId: String(lastPayloadForDiag.subcategoryId || ''),
            schemaVersion: String(lastPayloadForDiag.schemaVersion || ''),
            hashtagsCount: Array.isArray(lastPayloadForDiag.hashtags) ? lastPayloadForDiag.hashtags.length : 0,
            seoCount: Array.isArray(lastPayloadForDiag.seoKeywords) ? lastPayloadForDiag.seoKeywords.length : 0,
            dynAttrCount:
              lastPayloadForDiag.dynamicAttributes && typeof lastPayloadForDiag.dynamicAttributes === 'object'
                ? Object.keys(lastPayloadForDiag.dynamicAttributes as Record<string, unknown>).length
                : 0,
          }
        : null;
      recordSupportBreadcrumb('listing_submit', msg);
      const diagSummary = [
        `code=${errCode}`,
        ...(retryCode ? [`retry=${retryCode}`] : []),
        ...(stage2Code ? [`s2=${stage2Code}`] : []),
        ...(stage3Code ? [`s3=${stage3Code}`] : []),
        `authMatch=${currentAuth?.uid === user?.uid}`,
        `verified=${currentAuth?.emailVerified ?? false}`,
        `tokVer=${tokVer}`,
        `hasEmail=${hasEmail}`,
        `adm=${isAdminEmail}`,
        `country=${marketCountryCode}`,
        `mode=${listingMode}`,
        `cat=${category}`,
        `tLen=${cleanTitle.length}`,
        `dLen=${cleanDesc.length}`,
        `p=${numPrice}:${currency}`,
        `imgs=${finalImages.length}:${img0Kind}`,
        `ruleFails=${localFails.length > 0 ? localFails.slice(0, 3).join('|') : 'none'}`,
      ].join(', ');
      console.error('Listing submit error:', msg, {
        code: errCode,
        retryCode,
        stage2Code,
        stage3Code,
        uid: user?.uid || null,
        authUid: currentAuth?.uid || null,
        authMatchesSeller: currentAuth?.uid === user?.uid,
        emailVerified: user?.emailVerified ?? false,
        authEmailVerified: currentAuth?.emailVerified ?? false,
        tokVer,
        hasEmail,
        isAdminEmail,
        listingMode,
        vertical,
        category,
        countryCode: marketCountryCode,
        imageCount: finalImages.length,
        img0Kind,
        hasVideo: Boolean(safeVideoUrl),
        localRuleFails: localFails,
        payloadMeta,
      });
      setFormError(
        errCode === 'permission-denied' ? `${msg} [${diagSummary}]` : msg
      );
      showToast('Could not publish ad — check the red error message.');
    } finally {
      setSubmitting(false);
    }
  };

  const verticalLabel =
    vertical === 'real_estate'
      ? 'Real Estate'
      : vertical === 'auto'
      ? 'Auto & Vehicles'
      : 'Products';

  const parsedNumericPrice = Number(price);
  const priceReady = Number.isFinite(parsedNumericPrice) && parsedNumericPrice > 0;
  const mediaReady = imageUrls.length > 0 || Boolean(videoUrl.trim());
  const titleReady = title.trim().length >= BLUEPRINT_LIMITS.TITLE_MIN;
  const shopReady =
    listingMode === 'classified_ad' ||
    Boolean(activeSelectedShop) ||
    storeName.trim().length >= 2;
  const stepTwoReady = titleReady && shopReady;
  const previewCoverUrl = imageUrls[0]
    ? toSafeMediaUrl(imageUrls[0], { allowImageDataUrl: true })
    : null;
  const safeVideoPreviewUrl = videoUrl.trim() ? toSafeMediaUrl(videoUrl) : null;
  const safePreviewBuyLink = buyLink.trim() ? toSafeExternalUrl(buyLink) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sell on Bikay"
      onPaste={handlePasteMedia}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-sm sm:items-center sm:p-4 lg:p-6"
    >
      <div
        className={`bk-surface flex h-[100dvh] sm:h-auto sm:max-h-[92dvh] w-full flex-col overflow-hidden rounded-none sm:rounded-2xl border-0 sm:border border-slate-200 dark:border-slate-800 transition-all ${
          showCategoryPicker ? 'max-w-3xl' : 'max-w-5xl'
        }`}
      >
        {/* Calm Header + Clear 3-Mode Top Switcher */}
        <div className="shrink-0 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3.5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {showCategoryPicker ? (
                <button
                  type="button"
                  onClick={() => setShowCategoryPicker(false)}
                  aria-label="Back to post"
                  className="bk-control flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="bk-control flex h-11 w-11 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0 sm:hidden"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}

              <div className="min-w-0">
                <h2 className="truncate font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  {showCategoryPicker
                    ? 'Choose Category'
                    : listingMode === 'store_product'
                    ? 'Add Shop Product'
                    : 'Post Ad'}
                </h2>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {showCategoryPicker
                    ? 'Tap a category to select it'
                    : `Step ${activeStep} of 3 · ${
                        activeStep === 1
                          ? 'Add photos'
                          : activeStep === 2
                          ? 'Title & category'
                          : 'Price & publish'
                      }`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!showCategoryPicker && onSwitchToPromote && selfServeAdsAllowed && (
                <button
                  type="button"
                  onClick={onSwitchToPromote}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#C93B1C] dark:text-[#FF8A6B] hover:bg-orange-50 dark:hover:bg-orange-950/30 cursor-pointer whitespace-nowrap"
                >
                  <Flame className="h-3.5 w-3.5 shrink-0" />
                  <span>Promote</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="bk-control hidden sm:flex h-10 w-10 items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {!showCategoryPicker && (
            <div className="space-y-2.5">
              {adsPostingAllowed && storeCodAllowed && (
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#0B1211] p-1">
                  <button
                    type="button"
                    onClick={() => setListingMode('classified_ad')}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors min-h-[40px] sm:min-h-[36px] ${
                      listingMode === 'classified_ad'
                        ? 'bg-white dark:bg-[#121C1B] text-[#0D4A47] dark:text-emerald-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Megaphone className="h-3.5 w-3.5 shrink-0" />
                    <span>Personal Ad</span>
                  </button>

                  <button
                    type="button"
                    onClick={switchToStoreMode}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors min-h-[40px] sm:min-h-[36px] ${
                      listingMode === 'store_product'
                        ? 'bg-white dark:bg-[#121C1B] text-[#0D4A47] dark:text-emerald-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Store className="h-3.5 w-3.5 shrink-0" />
                    <span>Shop Product</span>
                  </button>
                </div>
              )}

              {/* Real Clickable 3-Step Navigation Bar */}
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2 text-[11px] sm:text-xs">
                {(
                  [
                    { step: 1 as const, label: '1. Photos', ready: mediaReady },
                    { step: 2 as const, label: '2. Details', ready: stepTwoReady },
                    { step: 3 as const, label: '3. Price', ready: priceReady },
                  ]
                ).map((item) => {
                  const isCurrent = activeStep === item.step;
                  return (
                    <button
                      key={item.step}
                      type="button"
                      onClick={() => setActiveStep(item.step)}
                      className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-2 font-semibold whitespace-nowrap cursor-pointer transition-colors min-h-[36px] ${
                        isCurrent
                          ? 'bk-border-primary bg-[var(--bk-primary)]/10 bk-primary-text'
                          : item.ready
                          ? 'border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/25 text-emerald-800 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {item.ready && !isCurrent && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <form onSubmit={(e) => void handleSubmit(e, false)} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {pendingDraft && !showCategoryPicker && (
              <div className="bk-control flex flex-wrap items-center justify-between gap-2.5 border border-[#0D4A47]/25 dark:border-emerald-700/40 bg-[#0D4A47]/5 dark:bg-emerald-950/25 px-3.5 py-2.5 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-white truncate">
                    Unfinished draft: {pendingDraft.title?.trim() || pendingDraft.category || 'Saved listing'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleResumeDraft}
                    className="bk-btn-primary px-3 py-1.5 text-xs font-semibold cursor-pointer min-h-[34px]"
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={handleDiscardDraft}
                    className="px-2 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {!user && (
              <div className="bk-control flex flex-wrap items-center justify-between gap-3 border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200">
                <span>Sign in or create a free account to publish in {homeCountry.name} ({homeCountry.currency}).</span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowLocationPicker(true)}
                    className="bk-control min-h-[36px] border border-amber-400/70 bg-white/80 dark:bg-slate-900/60 px-3 py-1.5 font-semibold text-amber-900 dark:text-amber-100 hover:bg-white cursor-pointer"
                  >
                    Switch Country
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthModal('login')}
                    className="bk-btn-primary min-h-[36px] px-3.5 py-1.5 font-semibold cursor-pointer"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthModal('register')}
                    className="bk-control min-h-[36px] border border-amber-400/70 bg-white/80 dark:bg-slate-900/60 px-3.5 py-1.5 font-semibold text-amber-900 dark:text-amber-100 hover:bg-white cursor-pointer"
                  >
                    Register Free
                  </button>
                </div>
              </div>
            )}

            {user && userPublic && browseCountry.code !== homeCountry.code && (
              <div className="bk-control flex flex-wrap items-center gap-2 border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/30 p-3 text-xs text-sky-900 dark:text-sky-200">
                <Globe className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
                <span>
                  You are browsing <strong>{browseCountry.name}</strong>. For buyer trust, new listings always publish to your registered country: <strong>{homeCountry.name} ({homeCountry.code})</strong>.
                </span>
              </div>
            )}

            {formError && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300">
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
                {supportEnabled && (
                  <button
                    type="button"
                    onClick={() =>
                      openSupportCenter({
                        initialTab: 'contact',
                        initialCategory: 'bug_glitch',
                        prefillSubject: 'Listing posting or media upload issue',
                        prefillDescription: `I ran into this error while posting an ad:\n${formError}`,
                        pageContext: 'sell_modal',
                      })
                    }
                    className="inline-flex items-center gap-1 font-semibold underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LifeBuoy className="h-3.5 w-3.5" />
                    Get Help
                  </button>
                )}
              </div>
            )}

            {/* ==================== CATEGORY PICKER VIEW (ON DEMAND) ==================== */}
            {showCategoryPicker ? (
              <div className="space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1211] px-3 min-h-[44px]">
                    <Search className="h-4 w-4 text-slate-400 shrink-0" />
                    <input
                      type="search"
                      value={categorySearch}
                      onChange={(e) => setCategorySearch(e.target.value)}
                      placeholder="Search any category (e.g. iPhone, Solar, Flat, Hilux, Job)..."
                      className="w-full bg-transparent px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
                    />
                  </div>
                  {searchableCategoryMatches.length > 0 && (
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {searchableCategoryMatches.map((m) => (
                        <button
                          key={`${m.category}_${m.subcategory}`}
                          type="button"
                          onClick={() => {
                            setVertical(m.vertical);
                            setCategory(m.category);
                            setSubcategory(m.subcategory);
                            setCategoryManuallyLocked(true);
                            setAutoMatched(false);
                            setCategorySearch('');
                            setShowCategoryPicker(false);
                          }}
                          className="bk-control flex items-center justify-between gap-2 border border-[#0D4A47]/30 bg-[#0D4A47]/5 px-3 py-2.5 text-left text-xs font-semibold text-slate-900 dark:text-white cursor-pointer"
                        >
                          <span className="truncate">
                            {m.category} › {m.subcategory}
                          </span>
                          <Check className="h-3.5 w-3.5 shrink-0 bk-primary-text" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Popular Presets
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_POST_TEMPLATES.filter((tpl) => allowedVerticals.includes(tpl.vertical)).map(
                      (tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => applyQuickTemplate(tpl)}
                          className="bk-control bk-hover-primary border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1211] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap cursor-pointer min-h-[38px]"
                        >
                          {tpl.label}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {[
                    {
                      id: 'products' as MarketplaceVertical,
                      label: 'Products & Goods',
                      icon: Package,
                      enabled: true,
                    },
                    {
                      id: 'real_estate' as MarketplaceVertical,
                      label: 'Real Estate',
                      icon: Building2,
                      enabled: realEstateAllowed,
                    },
                    {
                      id: 'auto' as MarketplaceVertical,
                      label: 'Auto & Vehicles',
                      icon: Car,
                      enabled: autoAllowed,
                    },
                  ]
                    .filter((opt) => opt.enabled)
                    .map((opt) => {
                      const Icon = opt.icon;
                      const active = vertical === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectVertical(opt.id)}
                          className={`bk-control flex items-center gap-2 border p-3 text-left text-xs font-bold transition-colors cursor-pointer min-h-[44px] ${
                            active
                              ? 'bk-active-primary'
                              : 'border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {verticalCategoriesMeta.map((meta) => {
                    const selected = category === meta.category;
                    return (
                      <button
                        key={meta.category}
                        type="button"
                        onClick={() => handleSelectCategory(meta.category)}
                        className={`bk-control border px-3 py-2.5 text-left transition-colors cursor-pointer min-h-[46px] ${
                          selected
                            ? 'bk-active-primary'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1211] text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <p className="text-xs font-semibold leading-tight">{meta.category}</p>
                      </button>
                    );
                  })}
                </div>

                {activeSubcategories.length > 0 && (
                  <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Subcategory ({category})
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {activeSubcategories.map((sub) => {
                        const selected = subcategory === sub;
                        return (
                          <button
                            key={sub}
                            type="button"
                            onClick={() => {
                              setCategoryManuallyLocked(true);
                              setAutoMatched(false);
                              setSubcategory(sub);
                              setShowCategoryPicker(false);
                            }}
                            className={`bk-control bk-hover-primary border px-3 py-2 text-xs font-medium transition-colors cursor-pointer min-h-[38px] ${
                              selected
                                ? 'bk-active-accent'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1211] text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {sub}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* ==================== SIMPLE 3-STEP POSTING STUDIO ==================== */
              <div className="lg:grid lg:grid-cols-12 lg:gap-6 items-start space-y-5 lg:space-y-0">
                <div className="lg:col-span-8 space-y-5">
                  {/* STEP 1 · PHOTOS & OPTIONAL VIDEO */}
                  {activeStep === 1 && (
                  <section className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="inline-flex items-center gap-1.5 font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                        <Camera className="h-4 w-4 bk-primary-text shrink-0" />
                        <span>Add Photos</span>
                        {imageUrls.length > 0 && (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                      </h3>
                      <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                        {imageUrls.length}/{BLUEPRINT_LIMITS.MAX_IMAGES} photos
                      </span>
                    </div>

                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragOverPhotos(true);
                      }}
                      onDragLeave={() => setIsDragOverPhotos(false)}
                      onDrop={(e) => void handleDropPhotos(e)}
                      className={`rounded-2xl border-2 border-dashed p-4 transition-colors ${
                        isDragOverPhotos
                          ? 'border-[#0D4A47] bg-[#0D4A47]/8 dark:border-emerald-400 dark:bg-emerald-950/30'
                          : 'border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-[#0B1211]'
                      }`}
                    >
                      {uploadingPhotos && photoUploadProgress && (
                        <div className="mb-3 space-y-1.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/80 dark:bg-emerald-950/40 px-3 py-2">
                          <div className="flex items-center justify-between text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                            <span className="inline-flex items-center gap-1.5">
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Uploading photo {photoUploadProgress.current} of {photoUploadProgress.total}...
                            </span>
                            <span className="font-mono-tabular">
                              {Math.round((photoUploadProgress.current / Math.max(1, photoUploadProgress.total)) * 100)}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-emerald-200/70 dark:bg-emerald-900/60">
                            <div
                              className="h-full bg-[#0D4A47] dark:bg-emerald-400 transition-all duration-200"
                              style={{
                                width: `${Math.round((photoUploadProgress.current / Math.max(1, photoUploadProgress.total)) * 100)}%`,
                              }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Hidden direct native camera & gallery inputs */}
                      <input
                        ref={nativePhotoCameraRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={(e) => void handlePhotoFilesUpload(e)}
                        className="hidden"
                      />
                      <input
                        ref={photoGalleryRef}
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={(e) => void handlePhotoFilesUpload(e)}
                        className="hidden"
                      />

                      {imageUrls.length === 0 ? (
                        <div className="space-y-3">
                          <div className="grid grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              disabled={uploadingPhotos}
                              onClick={() => setLiveCaptureMode('photo')}
                              className="bk-control bk-btn-primary flex flex-col items-center justify-center gap-1 px-3 py-3 text-center cursor-pointer min-h-[68px] disabled:opacity-60 active:scale-[0.98] transition-transform"
                            >
                              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold whitespace-nowrap">
                                {uploadingPhotos ? (
                                  <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                                ) : (
                                  <Camera className="h-4 w-4 shrink-0" />
                                )}
                                <span>{uploadingPhotos ? 'Uploading...' : 'Take Photo'}</span>
                              </div>
                              <span className="text-[10px] font-medium opacity-85">
                                Open live camera
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={uploadingPhotos}
                              onClick={() => photoGalleryRef.current?.click()}
                              className="bk-control flex flex-col items-center justify-center gap-1 border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-3 text-center text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer min-h-[68px] disabled:opacity-60 active:scale-[0.98] transition-transform"
                            >
                              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold whitespace-nowrap">
                                <ImagePlus className="h-4 w-4 bk-primary-text shrink-0" />
                                <span>Photo Gallery</span>
                              </div>
                              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                                Pick up to {BLUEPRINT_LIMITS.MAX_IMAGES}
                              </span>
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <span>Clear photos help items sell faster.</span>
                            <button
                              type="button"
                              onClick={() => setShowQuickPhotoUrl((v) => !v)}
                              className="inline-flex items-center gap-1 font-semibold bk-primary-text hover:underline cursor-pointer"
                            >
                              <Link2 className="h-3.5 w-3.5" />
                              {showQuickPhotoUrl ? 'Hide link' : 'Paste URL'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                              <Star className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                              Cover: Photo #1 ({imageUrls.length}/{BLUEPRINT_LIMITS.MAX_IMAGES})
                            </span>
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              {imageUrls.length < BLUEPRINT_LIMITS.MAX_IMAGES && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setLiveCaptureMode('photo')}
                                    className="inline-flex items-center gap-1 rounded-lg bg-[#0D4A47]/10 dark:bg-emerald-950/50 px-2 py-1 font-semibold bk-primary-text hover:bg-[#0D4A47]/15 cursor-pointer"
                                  >
                                    <Camera className="h-3.5 w-3.5" />
                                    Camera
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => photoGalleryRef.current?.click()}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-2 py-1 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
                                  >
                                    <ImagePlus className="h-3.5 w-3.5" />
                                    Gallery
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => setShowQuickPhotoUrl((v) => !v)}
                                className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white cursor-pointer"
                              >
                                <Link2 className="h-3.5 w-3.5" />
                                URL
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                            {imageUrls.map((url, idx) => {
                              const safeImg = toSafeMediaUrl(url, { allowImageDataUrl: true }) || '';
                              return (
                                <div
                                  key={`${url}_${idx}`}
                                  className={`bk-control group relative overflow-hidden border-2 aspect-square ${
                                    idx === 0
                                      ? 'bk-active-accent'
                                      : 'border-slate-200 dark:border-slate-700'
                                  }`}
                                >
                                  <img
                                    src={safeImg}
                                    alt={`Upload ${idx + 1}`}
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-cover"
                                  />
                                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-black/75 px-1.5 py-1 text-[10px] text-white">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (idx === 0) return;
                                        setImageUrls((prev) => [
                                          prev[idx],
                                          ...prev.filter((_, i) => i !== idx),
                                        ]);
                                      }}
                                      className="inline-flex items-center gap-0.5 font-semibold hover:underline cursor-pointer"
                                      title={idx === 0 ? 'Cover photo' : 'Make Cover photo'}
                                    >
                                      {idx === 0 && <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />}
                                      {idx === 0 ? 'Cover' : 'Set #1'}
                                    </button>
                                    <div className="flex items-center gap-1">
                                      {idx > 0 && (
                                        <button
                                          type="button"
                                          aria-label="Move photo left"
                                          onClick={() =>
                                            setImageUrls((prev) => {
                                              const next = [...prev];
                                              [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                              return next;
                                            })
                                          }
                                          className="hover:text-emerald-300 cursor-pointer"
                                        >
                                          <ArrowLeft className="h-3 w-3" />
                                        </button>
                                      )}
                                      {idx < imageUrls.length - 1 && (
                                        <button
                                          type="button"
                                          aria-label="Move photo right"
                                          onClick={() =>
                                            setImageUrls((prev) => {
                                              const next = [...prev];
                                              [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                                              return next;
                                            })
                                          }
                                          className="hover:text-emerald-300 cursor-pointer"
                                        >
                                          <ArrowRight className="h-3 w-3" />
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        aria-label="Remove photo"
                                        onClick={() =>
                                          setImageUrls((prev) => prev.filter((_, i) => i !== idx))
                                        }
                                        className="text-red-300 hover:text-red-200 cursor-pointer"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}

                            {imageUrls.length < BLUEPRINT_LIMITS.MAX_IMAGES && (
                              <button
                                type="button"
                                disabled={uploadingPhotos}
                                onClick={() => photoGalleryRef.current?.click()}
                                className="bk-control flex aspect-square cursor-pointer flex-col items-center justify-center border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] text-slate-500 hover:border-[#0D4A47] hover:text-[#0D4A47] dark:hover:text-emerald-300 disabled:opacity-60"
                              >
                                {uploadingPhotos ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <ImagePlus className="h-5 w-5" />
                                )}
                                <span className="mt-1 text-[10px] font-semibold">Add Photo</span>
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {showQuickPhotoUrl && (
                        <div className="mt-3 flex flex-col sm:flex-row gap-2 border-t border-slate-200/70 dark:border-slate-800 pt-3">
                          <input
                            type="url"
                            maxLength={500}
                            value={customImageUrl}
                            onChange={(e) => setCustomImageUrl(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddCustomImageUrl();
                              }
                            }}
                            placeholder="Paste https:// image URL"
                            className="bk-control flex-1 border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs min-h-[40px]"
                          />
                          <button
                            type="button"
                            onClick={handleAddCustomImageUrl}
                            className="bk-control bk-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add Photo
                          </button>
                        </div>
                      )}

                      {showPresetPhotos && (
                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200/70 dark:border-slate-800 pt-3">
                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                            <Sparkles className="h-3 w-3" />
                            Samples:
                          </span>
                          {PRESET_LISTING_IMAGES.map((preset) => (
                            <button
                              key={preset.url}
                              type="button"
                              onClick={() => {
                                setImageUrls((prev) => {
                                  if (prev.includes(preset.url)) {
                                    return [preset.url, ...prev.filter((u) => u !== preset.url)];
                                  }
                                  return [preset.url, ...prev].slice(0, BLUEPRINT_LIMITS.MAX_IMAGES);
                                });
                                setShowPresetPhotos(false);
                              }}
                              className="bk-control h-10 w-10 overflow-hidden border border-slate-200 dark:border-slate-800 opacity-85 hover:opacity-100 cursor-pointer"
                              title={preset.label}
                            >
                              <img
                                src={preset.url}
                                alt={preset.label}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Collapsed Optional Short Video Toggle */}
                    {videoAllowed && (
                      !showVideoSection && !videoUrl.trim() ? (
                        <button
                          type="button"
                          onClick={() => setShowVideoSection(true)}
                          className="bk-control flex w-full items-center justify-between gap-2 border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1211] px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer min-h-[46px]"
                        >
                          <span className="inline-flex items-center gap-2">
                            <Film className="h-4 w-4 bk-accent-text shrink-0" />
                            <span>+ Add Short Video <span className="font-normal text-slate-500">(Optional)</span></span>
                          </span>
                          <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                        </button>
                      ) : (
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragOverVideo(true);
                        }}
                        onDragLeave={() => setIsDragOverVideo(false)}
                        onDrop={(e) => void handleDropVideo(e)}
                        className={`bk-control border-2 border-dashed p-3 space-y-2.5 transition-colors ${
                          isDragOverVideo
                            ? 'border-[#0D4A47] bg-[#0D4A47]/8 dark:border-emerald-400 dark:bg-emerald-950/30'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0B1211]'
                        }`}
                      >
                        {/* Hidden direct native video camera & video gallery inputs */}
                        <input
                          ref={nativeVideoCameraRef}
                          type="file"
                          accept="video/*"
                          capture="environment"
                          onChange={(e) => void handleVideoFileUpload(e)}
                          className="hidden"
                        />
                        <input
                          ref={videoGalleryRef}
                          type="file"
                          accept="video/*"
                          onChange={(e) => void handleVideoFileUpload(e)}
                          className="hidden"
                        />

                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 min-w-0">
                            <Film className="h-4 w-4 bk-accent-text shrink-0" />
                            <span className="truncate">
                              {listingMode === 'store_product'
                                ? 'Product Video (Optional)'
                                : 'Short Video (Optional)'}
                            </span>
                            {safeVideoPreviewUrl && (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowVideoUrlInput((v) => !v)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold bk-primary-text hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            <Link2 className="h-3.5 w-3.5" />
                            {showVideoUrlInput ? 'Hide link' : 'Paste link'}
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            disabled={uploadingVideo}
                            onClick={() => setLiveCaptureMode('video')}
                            className="bk-control flex flex-col items-center justify-center gap-0.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2.5 text-center text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer min-h-[56px] disabled:opacity-60 active:scale-[0.98] transition-transform"
                          >
                            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold whitespace-nowrap">
                              <Video className="h-4 w-4 bk-accent-text shrink-0" />
                              <span>Record Video</span>
                            </div>
                            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                              Live up to 30s
                            </span>
                          </button>

                          <button
                            type="button"
                            disabled={uploadingVideo}
                            onClick={() => videoGalleryRef.current?.click()}
                            className="bk-control bk-btn-primary flex flex-col items-center justify-center gap-0.5 px-3 py-2.5 text-center cursor-pointer min-h-[56px] disabled:opacity-60 active:scale-[0.98] transition-transform"
                          >
                            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold whitespace-nowrap">
                              {uploadingVideo ? (
                                <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                              ) : (
                                <Upload className="h-4 w-4 shrink-0" />
                              )}
                              <span>
                                {uploadingVideo
                                  ? 'Uploading...'
                                  : videoUrl
                                  ? 'Replace Video'
                                  : 'Video Gallery'}
                              </span>
                            </div>
                            <span className="text-[10px] font-medium opacity-85">
                              {uploadingVideo ? 'Please wait' : 'Open phone videos'}
                            </span>
                          </button>
                        </div>

                        {(showVideoUrlInput || (videoUrl && !safeVideoPreviewUrl)) && (
                          <div className="relative flex items-center pt-0.5">
                            <Link2 className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
                            <input
                              type="url"
                              maxLength={500}
                              value={videoUrl}
                              onChange={(e) => setVideoUrl(e.target.value)}
                              placeholder="Paste https:// video URL"
                              className="bk-control w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] pl-8 pr-3 py-2 text-xs min-h-[40px]"
                            />
                          </div>
                        )}

                        {safeVideoPreviewUrl && (
                          <div className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-black">
                            <video
                              src={safeVideoPreviewUrl}
                              controls
                              playsInline
                              preload="metadata"
                              className="max-h-44 w-full object-contain"
                            />
                            <button
                              type="button"
                              onClick={() => setVideoUrl('')}
                              aria-label="Remove video"
                              className="absolute right-2 top-2 rounded-lg bg-black/75 p-1.5 text-white hover:bg-black cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                      )
                    )}
                  </section>
                  )}

                  {/* STEP 2 · TITLE, CATEGORY & OPTIONAL SPECS */}
                  {activeStep === 2 && (
                  <>
                  <div className="space-y-3 pt-1">
                    <h3 className="inline-flex items-center gap-1.5 font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      <Tags className="h-4 w-4 bk-primary-text shrink-0" />
                      <span>What are you selling?</span>
                      {title.trim().length >= BLUEPRINT_LIMITS.TITLE_MIN && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                    </h3>
                    <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="bk-sell-title"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      What are you selling? *
                    </label>
                    <div className="flex items-center gap-3 text-[11px]">
                      {myListings.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowClonePicker((v) => !v)}
                          className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                        >
                          <Copy className="h-3 w-3" />
                          Reuse past ad
                        </button>
                      )}
                      <span className="font-mono-tabular text-slate-400">
                        {title.length}/{BLUEPRINT_LIMITS.TITLE_MAX}
                      </span>
                    </div>
                  </div>

                  {showClonePicker && myListings.length > 0 && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1211] p-2.5">
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const found = myListings.find((l) => l.id === e.target.value);
                          if (found) clonePreviousListing(found);
                          e.target.value = '';
                        }}
                        aria-label="Reuse settings from a previous listing"
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer min-h-[38px]"
                      >
                        <option value="">Choose one of your past listings...</option>
                        {myListings.slice(0, 12).map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.title.slice(0, 42)} ({l.category})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <input
                    id="bk-sell-title"
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.TITLE_MAX}
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      setTitleAutoBuilt(false);
                    }}
                    placeholder={titlePlaceholderOverride || activeCategoryMeta.titlePlaceholder}
                    className="bk-control w-full border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm sm:text-base font-medium text-slate-900 dark:text-slate-100 focus:outline-none min-h-[46px]"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5 text-slate-600 dark:text-slate-300 min-w-0">
                      <span>{verticalLabel}</span>
                      <span aria-hidden="true">›</span>
                      <span className="font-semibold text-slate-900 dark:text-white">{category}</span>
                      {subcategory && (
                        <>
                          <span aria-hidden="true">›</span>
                          <span className="font-medium bk-primary-text truncate">{subcategory}</span>
                        </>
                      )}
                      {autoMatched && (
                        <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                          · Auto-picked
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowCategoryPicker(true)}
                      className="font-semibold bk-primary-text hover:underline cursor-pointer shrink-0"
                    >
                      Change
                    </button>
                  </div>

                  {/* Compact Quick Category Picker Shortcuts */}
                  {countryShortcuts.length > 0 && (
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                      {countryShortcuts.slice(0, 6).map((sc) => {
                        const active = vertical === sc.vertical && category === sc.category;
                        return (
                          <button
                            key={sc.id}
                            type="button"
                            onClick={() => {
                              if (listingMode === 'store_product' && sc.vertical === 'real_estate') {
                                setListingMode('classified_ad');
                              }
                              setVertical(sc.vertical);
                              setCategory(sc.category);
                              const subs = getSubcategoriesForCategory(sc.category, homeCountry.code);
                              setSubcategory(subs[0] || '');
                              if (sc.defaultFuelType && sc.vertical === 'auto') {
                                setFuelType(sc.defaultFuelType);
                              }
                              setCategoryManuallyLocked(true);
                              setAutoMatched(false);
                            }}
                            className={`bk-control inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] ${
                              active
                                ? 'bk-border-primary bg-[var(--bk-primary)]/10 bk-primary-text'
                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C1B] text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            <BrandBadgeIcon
                              iconKey={sc.iconKey}
                              brandName={sc.label}
                              brandColor={sc.color}
                              size="sm"
                            />
                            <span>{sc.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Collapsed Optional Brand / Model / Quick Highlights Accordion */}
                  {(countryCategoryPreset.brands.length > 0 || countryCategoryPreset.quickDetails.length > 0) && (
                    <div className="bk-control border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1211]">
                      <button
                        type="button"
                        onClick={() => setShowBrandSpecs((v) => !v)}
                        className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer min-h-[42px]"
                      >
                        <span className="truncate">
                          + Brand, model &amp; quick highlights{' '}
                          <span className="font-normal text-slate-500">
                            {selectedBrandName || selectedDetailChips.length > 0
                              ? `(${[selectedBrandName, selectedModelName].filter(Boolean).join(' ') || `${selectedDetailChips.length} selected`})`
                              : '(Optional)'}
                          </span>
                        </span>
                        {showBrandSpecs ? (
                          <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                        )}
                      </button>
                      {showBrandSpecs && (
                    <div className="border-t border-slate-200 dark:border-slate-800 p-3.5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                            {countryCategoryPreset.detailLabel || `${category} Quick Highlights`}
                          </span>
                          {countryCategoryPreset.easyPostingTip && (
                            <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                              {countryCategoryPreset.easyPostingTip}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {makeModel.trim() && (
                            <span className="font-mono-tabular text-[11px] font-semibold bk-primary-text">
                              {makeModel}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              handleAutoWriteDescription();
                              setShowMoreDetails(true);
                            }}
                            className="bk-control inline-flex items-center gap-1 border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-2.5 py-1 text-[11px] font-semibold bk-primary-text cursor-pointer"
                          >
                            <Wand2 className="h-3 w-3" />
                            Auto Description
                          </button>
                        </div>
                      </div>

                      {countryCategoryPreset.brands.length > 0 && (
                        <div className="flex items-stretch gap-2 overflow-x-auto no-scrollbar pb-0.5">
                          {countryCategoryPreset.brands.map((brand) => {
                            const active = selectedBrandName === brand.name;
                            const labelText = brand.shortName || brand.name;
                            return (
                              <button
                                key={brand.name}
                                type="button"
                                onClick={() => {
                                  if (active) {
                                    setSelectedBrandName('');
                                    setSelectedModelName('');
                                    return;
                                  }
                                  setSelectedBrandName(brand.name);
                                  setSelectedModelName('');
                                  const cleanBrand = (brand.shortName || brand.name).split('/')[0].trim();
                                  setMakeModel(cleanBrand);
                                  if (brand.defaultFuelType && vertical === 'auto') {
                                    setFuelType(brand.defaultFuelType);
                                  }
                                }}
                                className={`bk-control inline-flex items-center gap-2 border px-2.5 py-2 text-left whitespace-nowrap shrink-0 cursor-pointer min-h-[42px] transition-colors ${
                                  active
                                    ? 'bk-btn-primary border-transparent shadow-xs'
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] text-slate-800 dark:text-slate-100 bk-hover-primary'
                                }`}
                              >
                                <BrandBadgeIcon
                                  iconKey={brand.iconKey}
                                  brandName={brand.name}
                                  brandColor={brand.brandColor}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-bold leading-tight">{labelText}</p>
                                  {brand.easyHint && (
                                    <p
                                      className={`text-[10px] leading-tight truncate max-w-[155px] ${
                                        active
                                          ? 'text-white/85'
                                          : 'text-slate-500 dark:text-slate-400'
                                      }`}
                                    >
                                      {brand.easyHint}
                                    </p>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {activeCountryBrandEntry && activeCountryBrandEntry.popularModels.length > 0 && (
                        <div className="space-y-2 border-t border-slate-200/70 dark:border-slate-800 pt-2.5">
                          <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                            Choose {activeCountryBrandEntry.shortName || activeCountryBrandEntry.name} Model:
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {activeCountryBrandEntry.popularModels.map((model) => {
                              const spec = getModelSpecForBrand(activeCountryBrandEntry, model);
                              const active = selectedModelName === model || makeModel === model;
                              return (
                                <button
                                  key={model}
                                  type="button"
                                  onClick={() => {
                                    setSelectedModelName(model);
                                    const brandShort = (
                                      activeCountryBrandEntry.shortName || activeCountryBrandEntry.name
                                    )
                                      .split('/')[0]
                                      .trim();
                                    const fullModel = model.toLowerCase().includes(brandShort.toLowerCase())
                                      ? model
                                      : `${brandShort} ${model}`;
                                    setMakeModel(fullModel.slice(0, 80));
                                    const targetFuel =
                                      spec?.defaultFuelType || activeCountryBrandEntry.defaultFuelType;
                                    if (targetFuel && vertical === 'auto') {
                                      setFuelType(targetFuel);
                                    }
                                    if (!title.trim() || titleAutoBuilt) {
                                      const prefix =
                                        vertical === 'auto' && modelYear ? `${modelYear} ` : '';
                                      setTitle(
                                        `${prefix}${fullModel}`.slice(0, BLUEPRINT_LIMITS.TITLE_MAX)
                                      );
                                      setTitleAutoBuilt(true);
                                    }
                                  }}
                                  className={`bk-control border px-2.5 py-1.5 text-left cursor-pointer min-h-[34px] transition-colors ${
                                    active
                                      ? 'bk-active-accent'
                                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] text-slate-800 dark:text-slate-200'
                                  }`}
                                >
                                  <span className="block text-[11px] font-bold leading-tight">
                                    {model}
                                  </span>
                                  {spec?.tagline && (
                                    <span
                                      className={`block text-[10px] leading-tight ${
                                        active
                                          ? 'text-slate-800/80 dark:text-white/85'
                                          : 'text-slate-500 dark:text-slate-400'
                                      }`}
                                    >
                                      {spec.tagline}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Model-Specific Features + Country Quick Details */}
                      {(() => {
                        const modelSpecificList = activeModelSpec?.features || activeCountryBrandEntry?.brandFeatures || [];
                        const combinedQuick = Array.from(
                          new Set([...modelSpecificList, ...countryCategoryPreset.quickDetails])
                        );
                        if (combinedQuick.length === 0) return null;
                        return (
                          <div className="space-y-1.5 border-t border-slate-200/70 dark:border-slate-800 pt-2.5">
                            <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              {activeModelSpec
                                ? `${activeModelSpec.name} Specs & Highlights (Tap to add):`
                                : `${category} Quick Details (Tap to add):`}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {combinedQuick.map((chip) => {
                                const selected = selectedDetailChips.includes(chip);
                                const isModelSpecific = modelSpecificList.includes(chip);
                                return (
                                  <button
                                    key={chip}
                                    type="button"
                                    onClick={() => {
                                      const next = selected
                                        ? selectedDetailChips.filter((c) => c !== chip)
                                        : [...selectedDetailChips, chip];
                                      setSelectedDetailChips(next);
                                      if (
                                        !selected &&
                                        title.trim() &&
                                        !title.toLowerCase().includes(chip.toLowerCase())
                                      ) {
                                        const appended = `${title.trim()} · ${chip}`;
                                        if (appended.length <= BLUEPRINT_LIMITS.TITLE_MAX) {
                                          setTitle(appended);
                                        }
                                      }
                                    }}
                                    className={`bk-control inline-flex items-center gap-1 border px-2.5 py-1 text-[11px] font-semibold cursor-pointer min-h-[30px] transition-colors ${
                                      selected
                                        ? 'bk-active-primary'
                                        : isModelSpecific
                                        ? 'border-[#0D4A47]/30 dark:border-emerald-700/50 bg-[#0D4A47]/5 dark:bg-emerald-950/20 text-slate-800 dark:text-slate-100'
                                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    {selected ? (
                                      <Check className="h-3 w-3 shrink-0" />
                                    ) : (
                                      <Plus className="h-3 w-3 shrink-0 opacity-70" />
                                    )}
                                    <span>{chip}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Hub-Specific Specs (Shown automatically only for Property or Vehicles) */}
                {vertical === 'real_estate' && (
                  <div className="bk-control grid grid-cols-3 gap-2.5 border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1211] p-3.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Purpose
                      </label>
                      <select
                        value={listingIntent}
                        onChange={(e) => setListingIntent(e.target.value as 'For Sale' | 'For Rent')}
                        className="bk-control mt-1 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-2.5 py-2 text-xs min-h-[40px]"
                      >
                        <option value="For Sale">For Sale</option>
                        <option value="For Rent">For Rent</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Bedrooms
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={bedrooms}
                        onChange={(e) => setBedrooms(e.target.value)}
                        className="bk-control mt-1 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-2.5 py-2 font-mono-tabular text-xs min-h-[40px]"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          Area (sq.ft)
                        </label>
                        {(() => {
                          const localUnit = formatAreaInCountryPrimaryUnit(
                            Number(areaSqFt),
                            homeCountry.code
                          );
                          return localUnit ? (
                            <span className="font-mono-tabular text-[10px] font-semibold bk-primary-text">
                              ≈ {localUnit}
                            </span>
                          ) : null;
                        })()}
                      </div>
                      <input
                        type="number"
                        min={1}
                        max={10000000}
                        value={areaSqFt}
                        onChange={(e) => setAreaSqFt(e.target.value)}
                        className="bk-control mt-1 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-2.5 py-2 font-mono-tabular text-xs min-h-[40px]"
                      />
                    </div>
                  </div>
                )}

                {vertical === 'auto' && (
                  <div className="bk-control grid grid-cols-2 gap-2.5 border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1211] p-3.5 sm:grid-cols-4">
                    <div className="col-span-2 sm:col-span-1">
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Make / Model
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={makeModel}
                        onChange={(e) => setMakeModel(e.target.value)}
                        placeholder="Honda Civic"
                        className="bk-control mt-1 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-2.5 py-2 text-xs min-h-[40px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Year
                      </label>
                      <input
                        type="number"
                        min={1900}
                        max={2035}
                        value={modelYear}
                        onChange={(e) => setModelYear(e.target.value)}
                        className="bk-control mt-1 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-2.5 py-2 font-mono-tabular text-xs min-h-[40px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Mileage (km)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={5000000}
                        value={mileageKm}
                        onChange={(e) => setMileageKm(e.target.value)}
                        className="bk-control mt-1 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-2.5 py-2 font-mono-tabular text-xs min-h-[40px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Fuel
                      </label>
                      <select
                        value={fuelType}
                        onChange={(e) =>
                          setFuelType(e.target.value as 'Petrol' | 'Diesel' | 'Electric' | 'Hybrid')
                        }
                        className="bk-control mt-1 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-2.5 py-2 text-xs min-h-[40px]"
                      >
                        <option value="Petrol">Petrol</option>
                        <option value="Diesel">Diesel</option>
                        <option value="Electric">Electric</option>
                        <option value="Hybrid">Hybrid</option>
                      </select>
                    </div>
                  </div>
                )}

                {showBrandSpecs && vertical === 'products' && category === 'Mobile Phones & Tablets' && (() => {
                  const mQuick = getCountryMobileQuickFilters(homeCountry.code);
                  const quickChips = [...mQuick.storageOptions, ...mQuick.localChecks];
                  return (
                    <div className="bk-control border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1211] p-3.5 space-y-2">
                      <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Storage &amp; {homeCountry.code} Verification (Tap to add):
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {quickChips.map((chip) => {
                          const selected = selectedDetailChips.includes(chip);
                          return (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => {
                                const next = selected
                                  ? selectedDetailChips.filter((c) => c !== chip)
                                  : [...selectedDetailChips, chip];
                                setSelectedDetailChips(next);
                                if (
                                  !selected &&
                                  title.trim() &&
                                  !title.toLowerCase().includes(chip.toLowerCase())
                                ) {
                                  const appended = `${title.trim()} · ${chip}`;
                                  if (appended.length <= BLUEPRINT_LIMITS.TITLE_MAX) {
                                    setTitle(appended);
                                  }
                                }
                              }}
                              className={`bk-control inline-flex items-center gap-1 border px-2.5 py-1 text-[11px] font-semibold cursor-pointer min-h-[32px] ${
                                selected
                                  ? 'bk-active-primary'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              {selected ? (
                                <Check className="h-3 w-3 shrink-0" />
                              ) : (
                                <Plus className="h-3 w-3 shrink-0 opacity-70" />
                              )}
                              <span>{chip}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {showBrandSpecs && vertical === 'products' && category === 'Jobs & Freelance' && (() => {
                  const jQuick = getCountryJobsQuickFilters(homeCountry.code);
                  const quickChips = [...jQuick.workModes, ...jQuick.payPeriods];
                  return (
                    <div className="bk-control border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1211] p-3.5 space-y-2">
                      <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        Work Mode &amp; Pay Schedule (Tap to add):
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {quickChips.map((chip) => {
                          const selected = selectedDetailChips.includes(chip);
                          return (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => {
                                const next = selected
                                  ? selectedDetailChips.filter((c) => c !== chip)
                                  : [...selectedDetailChips, chip];
                                setSelectedDetailChips(next);
                                if (
                                  !selected &&
                                  title.trim() &&
                                  !title.toLowerCase().includes(chip.toLowerCase())
                                ) {
                                  const appended = `${title.trim()} · ${chip}`;
                                  if (appended.length <= BLUEPRINT_LIMITS.TITLE_MAX) {
                                    setTitle(appended);
                                  }
                                }
                              }}
                              className={`bk-control inline-flex items-center gap-1 border px-2.5 py-1 text-[11px] font-semibold cursor-pointer min-h-[32px] ${
                                selected
                                  ? 'bk-active-primary'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              {selected ? (
                                <Check className="h-3 w-3 shrink-0" />
                              ) : (
                                <Plus className="h-3 w-3 shrink-0 opacity-70" />
                              )}
                              <span>{chip}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* Schema-Driven Dynamic Fields (Shown inside optional specs accordion) */}
                {showBrandSpecs && (() => {
                  const taxMap = mapLegacyCategoryToTaxonomy(category, subcategory || undefined);
                  const schema = resolveListingFormSchema(taxMap.categoryId, homeCountry.code);
                  return (
                    <DynamicSchemaFields
                      fields={schema.fields}
                      values={dynamicAttributes}
                      onChange={(fieldId, val) =>
                        setDynamicAttributes((prev) => ({ ...prev, [fieldId]: val }))
                      }
                      countryCode={homeCountry.code}
                      areaValue={taxAreaValue}
                      areaUnit={taxAreaUnit}
                      onChangeArea={(val, unit) => {
                        setTaxAreaValue(val);
                        setTaxAreaUnit(unit);
                        const num = Number(val);
                        if (Number.isFinite(num) && num > 0 && vertical === 'real_estate') {
                          setAreaSqFt(String(Math.round(convertMeasurement(num, unit, 'sqft'))));
                        }
                      }}
                    />
                  );
                })()}

                {/* Shop & Inventory Studio (Rendered cleanly in Step 2 after Title & Category) */}
                {listingMode === 'store_product' && (
                  <div className="bk-control space-y-3 border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1211] p-3.5 sm:p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <Store className="h-4 w-4 bk-accent-text" />
                          <span>Shop &amp; Stock Details</span>
                          <span className="font-mono-tabular text-[11px] font-semibold bk-primary-text">
                            ({myShops.length}/{usageQuota.maxShops < 0 ? '∞' : usageQuota.maxShops} Shops)
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Choose which @shop owns this product, stock level, COD &amp; optional buy link.
                        </p>
                      </div>
                      {user && usageQuota.canCreateShop && shopRegistrationAllowed && (
                        <button
                          type="button"
                          onClick={() => setShowQuickShopBuilder((v) => !v)}
                          className="bk-btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold cursor-pointer min-h-[38px]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>{showQuickShopBuilder ? 'Hide Form' : 'New Shop'}</span>
                        </button>
                      )}
                    </div>

                    {showQuickShopBuilder && (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] p-3 space-y-2.5">
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          <input
                            type="text"
                            maxLength={BLUEPRINT_LIMITS.STORE_NAME_MAX}
                            value={quickShopName}
                            onChange={(e) => setQuickShopName(e.target.value)}
                            placeholder="New Shop Display Name"
                            className="bk-inset rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs min-h-[40px]"
                          />
                          <div>
                            <div className="bk-inset flex items-center rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 min-h-[40px]">
                              <span className="text-xs font-bold text-slate-400">@</span>
                              <input
                                type="text"
                                maxLength={BLUEPRINT_LIMITS.SHOP_USERNAME_MAX}
                                value={quickShopUsername}
                                onChange={(e) =>
                                  setQuickShopUsername(
                                    e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_')
                                  )
                                }
                                placeholder="unique_shop_handle"
                                className="w-full bg-transparent px-1 py-1.5 text-xs focus:outline-none"
                              />
                            </div>
                            {quickShopUsername.trim() && (
                              <p
                                className={`mt-0.5 text-[10px] font-medium ${
                                  quickShopStatus.checking
                                    ? 'text-slate-400'
                                    : quickShopStatus.available
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {quickShopStatus.checking
                                  ? 'Checking @shopusername...'
                                  : quickShopStatus.available
                                  ? 'Shop @username available!'
                                  : quickShopStatus.reason || 'Unavailable'}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={quickShopCod}
                              onChange={(e) => setQuickShopCod(e.target.checked)}
                            />
                            <span>Cash on Delivery Active</span>
                          </label>
                          <button
                            type="button"
                            disabled={creatingQuickShop || quickShopStatus.available === false}
                            onClick={() => void handleCreateQuickShop()}
                            className="bk-btn-accent px-3.5 py-1.5 text-xs font-semibold cursor-pointer min-h-[38px] disabled:opacity-60"
                          >
                            {creatingQuickShop ? 'Creating...' : 'Create & Select Shop'}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                      {myShops.length > 0 ? (
                        <div className="sm:col-span-6">
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                            Select Registered Shop *
                          </label>
                          <select
                            value={activeSelectedShop?.id || ''}
                            onChange={(e) => setSelectedShopId(e.target.value)}
                            className="bk-control mt-1 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 min-h-[42px]"
                          >
                            {myShops.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.shopName} (@{s.shopUsername})
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div className="sm:col-span-6">
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                            Shop Display Name *
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={BLUEPRINT_LIMITS.STORE_NAME_MAX}
                            value={storeName}
                            onChange={(e) => setStoreName(e.target.value)}
                            placeholder="e.g. City Tech Store (or tap New Shop)"
                            className="bk-control mt-1 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 min-h-[42px]"
                          />
                        </div>
                      )}
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Stock Qty
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={10000}
                          value={stockQty}
                          onChange={(e) => setStockQty(e.target.value)}
                          className="bk-control mt-1 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 font-mono-tabular text-xs text-slate-900 dark:text-slate-100 min-h-[42px]"
                        />
                      </div>
                      <div className="sm:col-span-4 flex items-end">
                        <button
                          type="button"
                          onClick={() => setCodAvailable((v) => !v)}
                          className={`bk-control inline-flex w-full items-center justify-center gap-1.5 border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer min-h-[42px] ${
                            codAvailable
                              ? 'bk-active-primary'
                              : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {codAvailable && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                          <span>{codAvailable ? 'Cash on Delivery' : 'Prepaid / Pickup Only'}</span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <Link2 className="h-3.5 w-3.5 bk-accent-text" />
                        <span>Direct Product Buy Link (Optional HTTPS)</span>
                      </label>
                      <input
                        type="url"
                        maxLength={500}
                        value={buyLink}
                        onChange={(e) => setBuyLink(e.target.value)}
                        placeholder="https://yourshop.com/product/buy"
                        className="bk-control mt-1 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs min-h-[40px]"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                            <Hash className="h-3.5 w-3.5 bk-primary-text" />
                            <span>Hashtags ({hashtagsList.length}/{BLUEPRINT_LIMITS.MAX_HASHTAGS})</span>
                          </label>
                          <button
                            type="button"
                            onClick={handleSuggestHashtags}
                            className="text-[11px] font-semibold bk-primary-text hover:underline cursor-pointer"
                          >
                            Auto-Suggest 5
                          </button>
                        </div>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={hashtagInput}
                            disabled={hashtagsList.length >= BLUEPRINT_LIMITS.MAX_HASHTAGS}
                            onChange={(e) => setHashtagInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ',') {
                                e.preventDefault();
                                handleAddHashtag();
                              }
                            }}
                            placeholder="#wireless, #newarrival..."
                            className="bk-control flex-1 border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-1.5 text-xs min-h-[40px] disabled:opacity-50"
                          />
                          <button
                            type="button"
                            disabled={hashtagsList.length >= BLUEPRINT_LIMITS.MAX_HASHTAGS}
                            onClick={() => handleAddHashtag()}
                            className="bk-control border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50 min-h-[40px]"
                          >
                            Add
                          </button>
                        </div>
                        {hashtagsList.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {hashtagsList.map((tag) => (
                              <button
                                key={tag}
                                type="button"
                                onClick={() =>
                                  setHashtagsList((prev) => prev.filter((t) => t !== tag))
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-[#0D4A47]/25 bg-[#0D4A47]/8 px-2 py-0.5 text-[11px] font-semibold bk-primary-text cursor-pointer"
                              >
                                <span>{tag}</span>
                                <X className="h-3 w-3" />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                            Search Keywords
                          </label>
                          <button
                            type="button"
                            onClick={handleSuggestKeywords}
                            className="text-[11px] font-semibold bk-primary-text hover:underline cursor-pointer"
                          >
                            Auto-Fill
                          </button>
                        </div>
                        <input
                          type="text"
                          value={keywordsInput}
                          onChange={(e) => setKeywordsInput(e.target.value)}
                          placeholder="e.g. headphones, warranty, fast delivery"
                          className="bk-control w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-1.5 text-xs min-h-[40px]"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Product Description <span className="font-normal text-slate-400">(Auto-writes if blank)</span>
                        </label>
                        <button
                          type="button"
                          onClick={handleAutoWriteDescription}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold bk-primary-text hover:underline cursor-pointer"
                        >
                          <Wand2 className="h-3 w-3" />
                          <span>Auto-Write</span>
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        maxLength={BLUEPRINT_LIMITS.DESCRIPTION_MAX}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Specs, warranty, delivery time & box contents (or tap Auto-Write)..."
                        className="bk-control mt-1 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                )}
                  </>
                  )}

                {/* STEP 3 · PRICE, CONDITION & AREA */}
                {activeStep === 3 && (
                <>
                <div className="space-y-3 pt-1">
                  <h3 className="inline-flex items-center gap-1.5 font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    <MapPin className="h-4 w-4 bk-primary-text shrink-0" />
                    <span>Price, Condition &amp; Location</span>
                    {priceReady && (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </h3>
                  <div className="grid grid-cols-12 gap-2.5 items-end">
                    <div className="col-span-7 sm:col-span-6">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="bk-sell-price"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                        >
                          Price *
                        </label>
                        {priceReady && (
                          <span className="font-mono-tabular text-xs font-semibold bk-primary-text">
                            {formatCurrency(parsedNumericPrice, currency, currency)}
                          </span>
                        )}
                      </div>
                      <input
                        id="bk-sell-price"
                        type="number"
                        required
                        min={1}
                        step="any"
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        placeholder={`e.g. ${pricePresets[1]}`}
                        className="bk-control mt-1.5 w-full border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 font-mono-tabular text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 min-h-[44px]"
                      />
                    </div>

                    <div className="col-span-5 sm:col-span-2">
                      <label
                        htmlFor="bk-sell-currency"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        Currency
                      </label>
                      <select
                        id="bk-sell-currency"
                        value={currency}
                        disabled={!currencyEnabled}
                        onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                        className="bk-control mt-1.5 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1211] px-2.5 py-2.5 font-mono-tabular text-xs sm:text-sm disabled:opacity-60 min-h-[44px]"
                      >
                        {CURRENCIES.map((c) => (
                          <option key={c} value={c}>
                            {formatCurrencyOptionLabel(c)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-span-12 sm:col-span-4 grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'negotiable', label: 'Negotiable' },
                          { id: 'fixed-price', label: 'Fixed' },
                        ] as const
                      ).map((opt) => {
                        const active = priceType === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setPriceType(opt.id)}
                            className={`bk-control min-h-[44px] border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                              active
                                ? 'bk-active-accent'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1211] text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {pricePresets.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Quick Price:
                      </span>
                      {pricePresets.map((presetVal) => {
                        const isSelected = Number(price) === presetVal;
                        return (
                          <button
                            key={presetVal}
                            type="button"
                            onClick={() => setPrice(String(presetVal))}
                            className={`bk-control border px-2.5 py-1 font-mono-tabular text-[11px] font-semibold cursor-pointer min-h-[28px] transition-colors ${
                              isSelected
                                ? 'bk-active-primary'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1211] text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {formatCurrency(presetVal, currency, currency)}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Clean 1-Tap Condition */}
                  <div>
                    <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Condition
                    </span>
                    <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                      {LISTING_CONDITIONS.map((c) => {
                        const active = condition === c;
                        return (
                          <button
                            key={c}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setCondition(c)}
                            className={`bk-control bk-hover-primary min-h-[40px] border px-2 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                              active
                                ? 'bk-active-primary'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1211] text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {c}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Auto-Filled Compact Location Row */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1211] p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 text-slate-800 dark:text-slate-100 min-w-0">
                      <Globe className="h-3.5 w-3.5 bk-accent-text shrink-0" />
                      <span className="truncate">
                        <strong className="font-semibold">Posting in {homeCountry.name} ({homeCountry.code}):</strong>{' '}
                        {homeHasIslands && islandName ? `${islandName}, ` : ''}
                        {villageName ? `${villageName}, ` : ''}
                        {cityName || activeCity.name}, {activeState.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {!user && (
                        <button
                          type="button"
                          onClick={() => setShowLocationPicker(true)}
                          className="font-semibold bk-accent-text hover:underline cursor-pointer"
                        >
                          Country
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowLocationEditor((v) => !v)}
                        className="font-semibold bk-primary-text hover:underline cursor-pointer"
                      >
                        {showLocationEditor ? 'Done' : 'Change'}
                      </button>
                      {mapsAllowed && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowLocationEditor(true);
                            setShowMapPicker((v) => !v);
                          }}
                          className="inline-flex items-center gap-1 font-semibold bk-primary-text hover:underline cursor-pointer"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          {showMapPicker ? 'Hide Pin' : 'Map'}
                        </button>
                      )}
                    </div>
                  </div>

                  {showLocationEditor && (
                    <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-3">
                      <CascadingLocationSelector
                        mode="form"
                        compact
                        countryCode={homeCountry.code}
                        lockCountry
                        stateName={stateName}
                        cityName={cityName}
                        villageName={villageName}
                        showIslandField={homeHasIslands}
                        islandName={homeHasIslands ? islandName : ''}
                        onChangeState={(nextS) => {
                          setStateName(nextS);
                          setCustomCoords(null);
                        }}
                        onChangeCity={(nextC) => {
                          setCityName(nextC);
                          setCustomCoords(null);
                        }}
                        onChangeVillage={(nextV) => {
                          setVillageName(nextV);
                          setCustomCoords(null);
                        }}
                        onChangeIsland={(nextIsl) => {
                          setIslandName(nextIsl);
                          setCustomCoords(null);
                        }}
                        onPickQuickMatch={(match) => {
                          const targetState =
                            homeCountry.states.find((s) => s.name === match.stateName) ||
                            homeCountry.states[0];
                          setStateName(targetState.name);
                          setCityName(
                            match.cityName !== 'ALL'
                              ? match.cityName
                              : targetState.cities[0]?.name || ''
                          );
                          setVillageName(
                            match.villageName !== 'ALL'
                              ? match.villageName
                              : targetState.cities[0]?.villages[0]?.name || ''
                          );
                          setIslandName(match.islandName || (match.isIsland ? match.villageName : ''));
                          setCustomCoords({ lat: match.lat, lng: match.lng });
                        }}
                      />
                      {mapsAllowed && showMapPicker && (
                        <ListingLocationPickerMap
                          lat={effectiveCoords.lat}
                          lng={effectiveCoords.lng}
                          countryCode={homeCountry.code}
                          locationLabel={`${villageName ? `${villageName}, ` : ''}${cityName.trim() || activeCity.name}, ${activeState.name}`}
                          onChangeCoords={(c) => setCustomCoords(c)}
                        />
                      )}
                    </div>
                  )}
                </div>

                {/* Optional More Details (Collapsed by default so casual posts stay effortless) */}
                <div className="bk-control border border-slate-200 dark:border-slate-800 bg-[#F8F9F8] dark:bg-[#0B1211]">
                  <button
                    type="button"
                    onClick={() => setShowMoreDetails((v) => !v)}
                    className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left cursor-pointer min-h-[44px]"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                        Add description, delivery &amp; extras{' '}
                        <span className="font-normal text-slate-500">(Optional)</span>
                      </p>
                      {!showMoreDetails && (
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          Description auto-fills if left blank · Safe meetup · Video · AI check
                        </p>
                      )}
                    </div>
                    {showMoreDetails ? (
                      <ChevronUp className="h-4 w-4 text-slate-500 shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-500 shrink-0" />
                    )}
                  </button>

                  {showMoreDetails && (
                    <div className="space-y-4 border-t border-slate-200 dark:border-slate-800 p-4">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                            Description
                          </label>
                          <button
                            type="button"
                            onClick={handleAutoWriteDescription}
                            className="inline-flex items-center gap-1 text-xs font-semibold bk-primary-text hover:underline cursor-pointer"
                          >
                            <Wand2 className="h-3.5 w-3.5" />
                            Auto-Write
                          </button>
                        </div>
                        <textarea
                          rows={3}
                          maxLength={BLUEPRINT_LIMITS.DESCRIPTION_MAX}
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder="Add notes, battery health, included accessories, or tap Auto-Write..."
                          className="bk-control mt-1.5 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                            Handover
                          </label>
                          <div className="mt-1.5 grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setHandoverMode('local-meetup')}
                              className={`bk-control bk-hover-primary border py-2 text-xs font-semibold cursor-pointer min-h-[40px] ${
                                handoverMode === 'local-meetup'
                                  ? 'bk-active-primary'
                                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              Meetup
                            </button>
                            <button
                              type="button"
                              onClick={() => setHandoverMode('delivery-available')}
                              className={`bk-control bk-hover-primary border py-2 text-xs font-semibold cursor-pointer min-h-[40px] ${
                                handoverMode === 'delivery-available'
                                  ? 'bk-active-primary'
                                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              Delivery + Meetup
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                            <ShieldCheck className="h-3.5 w-3.5 bk-primary-text" />
                            Safe Meetup Zone
                          </label>
                          <input
                            type="text"
                            maxLength={80}
                            value={safeZoneLabel}
                            onChange={(e) => setSafeZoneLabel(e.target.value)}
                            placeholder={`e.g. City Mall Entrance, ${activeCity.name}`}
                            className="bk-control mt-1.5 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs min-h-[40px]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                            <Tags className="h-3.5 w-3.5 bk-accent-text" />
                            Variants / Sizes
                          </label>
                          <input
                            type="text"
                            maxLength={240}
                            value={variantsText}
                            onChange={(e) => setVariantsText(e.target.value)}
                            placeholder="e.g. Black 128GB, Silver 256GB"
                            className="bk-control mt-1.5 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs min-h-[40px]"
                          />
                        </div>

                        <div className="flex items-end">
                          <button
                            type="button"
                            onClick={() => setAutoRelist((v) => !v)}
                            className={`bk-control bk-hover-primary flex w-full items-center justify-between border px-3 py-2 text-xs font-semibold cursor-pointer min-h-[40px] ${
                              autoRelist
                                ? 'bk-active-primary'
                                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <RefreshCw className="h-3.5 w-3.5" />
                              Auto-Relist (30d)
                            </span>
                            <span>{autoRelist ? 'ON' : 'OFF'}</span>
                          </button>
                        </div>
                      </div>

                      {aiAllowed && (
                        <div className="bk-control flex flex-wrap items-center justify-between gap-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C1B] p-3">
                          <div className="text-xs">
                            <strong className="text-slate-900 dark:text-white">
                              AI Quality Check
                            </strong>
                            {aiResult && (
                              <p className="mt-0.5 flex items-center gap-1 bk-primary-text">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Clarity {aiResult.clarityScore}/100 · {aiResult.qualitySummary}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={aiBusy}
                            onClick={() => void handleRunAiCheck()}
                            className="bk-control bk-hover-primary inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold bk-primary-text cursor-pointer min-h-[36px]"
                          >
                            {aiBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="h-3.5 w-3.5" />
                            )}
                            Run Check
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                </>
                )}
                </div>

                {/* Desktop Live Feed Card Preview Sidebar */}
                <aside className="hidden lg:block lg:col-span-4 lg:sticky lg:top-0 space-y-3">
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1211] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Live Feed Preview
                      </span>
                      <span className="font-mono-tabular text-[11px] font-semibold bk-primary-text">
                        {homeCountry.code}
                      </span>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C1B]">
                      <div className="relative aspect-[4/3] w-full bg-slate-100 dark:bg-slate-900 flex items-center justify-center overflow-hidden">
                        {previewCoverUrl ? (
                          <img
                            src={previewCoverUrl}
                            alt="Listing cover preview"
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="text-center px-4">
                            <Camera className="mx-auto h-7 w-7 text-slate-400" />
                            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                              Your cover photo appears here
                            </p>
                          </div>
                        )}
                        {safeVideoPreviewUrl && (
                          <span className="absolute bottom-2 start-2 inline-flex items-center gap-1 rounded-md bg-slate-950/75 px-2 py-0.5 text-[10px] font-semibold text-white">
                            <Film className="h-3 w-3" />
                            <span>Video</span>
                          </span>
                        )}
                      </div>
                      <div className="p-3 space-y-1.5">
                        <p className="truncate text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {listingMode === 'store_product'
                            ? `Shop Product · ${activeSelectedShop?.shopName || storeName || 'Your Shop'}${
                                activeSelectedShop?.shopUsername ? ` (@${activeSelectedShop.shopUsername})` : ''
                              }`
                            : `Ad Post · ${userPublic?.username ? `@${userPublic.username}` : 'Your Profile'}`}
                        </p>
                        <p className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white">
                          {priceReady ? formatCurrency(parsedNumericPrice, currency, currency) : formatCurrency(pricePresets[1] || 0, currency, currency)}
                        </p>
                        <p className="line-clamp-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {title.trim() || activeCategoryMeta.titlePlaceholder}
                        </p>
                        <p className="truncate font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                          {subcategory || category} · {cityName || activeCity.name}
                        </p>
                        {hashtagsList.length > 0 && (
                          <p className="truncate text-[11px] font-medium bk-primary-text">
                            {hashtagsList.slice(0, 3).join(' ')}
                          </p>
                        )}
                        {listingMode === 'store_product' && (
                          <div className="pt-1">
                            <span
                              className={`inline-flex w-full items-center justify-center rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                                safePreviewBuyLink
                                  ? 'bk-btn-accent'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                              }`}
                            >
                              {safePreviewBuyLink ? 'Direct Buy Link' : codAvailable ? 'Add to Bag · COD' : 'Add to Bag'}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      Description auto-fills if left blank, and approved followers get notified automatically on publish.
                    </p>
                  </div>
                </aside>
              </div>
            )}

            {/* Quiet Quota Meter */}
            {user && !showCategoryPicker && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span>
                  {isAdmin ? 'Admin Unlimited' : effectivePlan.name} ·{' '}
                  <span className="font-mono-tabular">
                    {modeUsedCount}/{isAdmin || modeMaxCount < 0 ? 'Unlimited' : modeMaxCount}
                  </span>{' '}
                  {listingMode === 'store_product' ? 'store items' : 'ads'}
                </span>
                {quotaExhausted && (
                  <span className="font-semibold text-red-600 dark:text-red-400">
                    Limit reached — upgrade in Profile
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Clean Sticky Footer Action Bar */}
          <div className="flex flex-wrap shrink-0 items-center justify-between gap-2.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C1B] px-4 sm:px-6 py-3 pb-safe">
            {formError && !showCategoryPicker && (
              <div className="flex w-full items-center gap-2 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-[11px] font-medium text-red-700 dark:text-red-300">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                <span className="break-words min-w-0">{formError}</span>
              </div>
            )}
            {showCategoryPicker ? (
              <button
                type="button"
                onClick={() => setShowCategoryPicker(false)}
                className="bk-control bk-btn-primary ml-auto inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold cursor-pointer min-h-[44px]"
              >
                Done
              </button>
            ) : (
              <>
                <div className="hidden md:flex flex-col gap-1">
                  {activeStep === 3 ? (
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={keepOpenAfterSubmit}
                        onChange={(e) => setKeepOpenAfterSubmit(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-[#0D4A47]"
                      />
                      Post another item right after
                    </label>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span title={LEGAL_ONLY_NOTICE}>
                        {activeStep === 1 ? 'Step 1 of 3 · Add photos or skip ahead' : 'Step 2 of 3 · Category auto-fills from title'}
                      </span>
                    </span>
                  )}
                </div>

                <div className="flex flex-1 sm:flex-initial items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
                  {activeStep > 1 ? (
                    <button
                      type="button"
                      onClick={() => setActiveStep((prev) => (prev === 3 ? 2 : 1))}
                      className="bk-control inline-flex items-center justify-center gap-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1211] px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 bk-hover-primary cursor-pointer min-h-[44px] whitespace-nowrap"
                    >
                      <ArrowLeft className="h-4 w-4 shrink-0" />
                      <span>Back</span>
                    </button>
                  ) : (
                    <span className="text-[11px] font-medium text-slate-500 sm:hidden">
                      Step 1 / 3
                    </span>
                  )}

                  {activeStep < 3 ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (activeStep === 2 && title.trim().length < BLUEPRINT_LIMITS.TITLE_MIN) {
                          setFormError('Enter an item title (at least 3 characters) to continue.');
                          return;
                        }
                        setFormError(null);
                        setActiveStep((prev) => (prev === 1 ? 2 : 3));
                      }}
                      className="bk-control bk-btn-primary flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-6 py-2.5 text-xs sm:text-sm font-semibold cursor-pointer min-h-[44px] whitespace-nowrap"
                    >
                      <span>{activeStep === 1 ? 'Next: Details' : 'Next: Price & Post'}</span>
                      <ArrowRight className="h-4 w-4 shrink-0" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={submitting || uploadingPhotos || uploadingVideo || !modeFeatureEnabled || quotaExhausted}
                      className="bk-control bk-btn-accent flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-6 py-2.5 text-xs sm:text-sm font-semibold disabled:opacity-60 cursor-pointer min-h-[44px] whitespace-nowrap"
                    >
                      {submitting || uploadingPhotos || uploadingVideo ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Check className="h-4 w-4 shrink-0" />
                      )}
                      {uploadingPhotos || uploadingVideo
                        ? 'Uploading...'
                        : submitting
                        ? 'Publishing...'
                        : listingMode === 'store_product'
                        ? 'Publish Product'
                        : 'Publish Ad'}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </form>
      </div>

      <LiveMediaCaptureModal
        isOpen={liveCaptureMode !== null}
        mode={liveCaptureMode || 'photo'}
        maxPhotos={Math.max(1, BLUEPRINT_LIMITS.MAX_IMAGES - imageUrls.length)}
        maxVideoSeconds={30}
        onClose={() => setLiveCaptureMode(null)}
        onCapturePhotos={(files) => {
          void processPhotoFiles(files);
        }}
        onCaptureVideo={(file) => {
          void processVideoFile(file);
        }}
        onFallbackNativeCamera={(mode) => {
          if (mode === 'video') {
            nativeVideoCameraRef.current?.click();
          } else {
            nativePhotoCameraRef.current?.click();
          }
        }}
        onOpenGallery={(mode) => {
          if (mode === 'video') {
            videoGalleryRef.current?.click();
          } else {
            photoGalleryRef.current?.click();
          }
        }}
      />
    </div>
  );
};
