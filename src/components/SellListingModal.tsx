import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Camera,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Film,
  Globe,
  LifeBuoy,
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
  Store,
  Tags,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { compressAndUploadImage, uploadMediaFile } from '../lib/imageUploader';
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
  getSubcategoriesForCategory,
} from '../data/categories';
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

interface SellListingModalProps {
  initialMode?: ListingMode;
  initialVertical?: MarketplaceVertical;
  onClose: () => void;
  onSubmitted: () => void;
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

/**
 * 15-Second "Snap & Sell" Studio:
 * - Default single-screen canvas: Snap/upload photos -> Title (auto-picks category) -> Price & Condition -> Publish.
 * - Optional category browser, location editor, and pro extras (description, delivery, safe zone, video, AI check)
 *   stay neatly collapsed unless needed.
 */
export const SellListingModal: React.FC<SellListingModalProps> = ({
  initialMode = 'classified_ad',
  initialVertical = 'products',
  onClose,
  onSubmitted,
}) => {
  const {
    user,
    userPublic,
    homeCountry,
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
  } = useBikay();

  const adsPostingAllowed = isFeatureEnabled('classified_ads_posting');
  const storeCodAllowed = isFeatureEnabled('storefront_cod');
  const realEstateAllowed = isFeatureEnabled('real_estate_hub');
  const autoAllowed = isFeatureEnabled('auto_vehicles_hub');
  const videoAllowed = isFeatureEnabled('video_media_uploads');
  const supportEnabled = isFeatureEnabled('support_help_center');
  const currencyEnabled = isFeatureEnabled('currency_selector');
  const mapsAllowed = isFeatureEnabled('google_maps_view');
  const aiAllowed = isFeatureEnabled('ai_search_verify');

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

  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [showClonePicker, setShowClonePicker] = useState(false);
  const [listingMode, setListingMode] = useState<ListingMode>(initialMode);
  const [storeName, setStoreName] = useState<string>(userPublic?.storeName || '');
  const [codAvailable, setCodAvailable] = useState<boolean>(userPublic?.storeCodEnabled ?? true);
  const [stockQty, setStockQty] = useState<string>('5');

  const [vertical, setVertical] = useState<MarketplaceVertical>(resolvedInitVertical);
  const [category, setCategory] = useState<ListingCategory>(initCategory);
  const [subcategory, setSubcategory] = useState<string>(initSubcategory);
  const [categoryManuallyLocked, setCategoryManuallyLocked] = useState(false);
  const [autoMatched, setAutoMatched] = useState(false);
  const [categorySearch, setCategorySearch] = useState('');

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
  const [customImageUrl, setCustomImageUrl] = useState('');
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [isDragOverPhotos, setIsDragOverPhotos] = useState(false);
  const [videoUrl, setVideoUrl] = useState('');
  const [uploadingVideo, setUploadingVideo] = useState(false);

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

  const verticalCategoriesMeta = useMemo(
    () => getCategoriesMetaForVertical(vertical),
    [vertical]
  );
  const activeCategoryMeta = useMemo(() => getCategoryMeta(category), [category]);
  const activeSubcategories = useMemo(
    () => getSubcategoriesForCategory(category),
    [category]
  );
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
      if (meta.category.toLowerCase().includes(q) || meta.shortDesc.toLowerCase().includes(q)) {
        results.push({
          vertical: meta.vertical,
          category: meta.category,
          subcategory: meta.subcategories[0] || '',
        });
      }
      for (const sub of meta.subcategories) {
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
  }, [categorySearch, allowedVerticals]);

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
    const nextCats = getCategoriesForVertical(next);
    const firstCat = nextCats[0];
    setCategory(firstCat);
    const subs = getSubcategoriesForCategory(firstCat);
    setSubcategory(subs[0] || '');
  };

  const handleSelectCategory = (nextCat: ListingCategory, lockManual = true) => {
    if (lockManual) setCategoryManuallyLocked(true);
    setAutoMatched(false);
    setCategory(nextCat);
    const subs = getSubcategoriesForCategory(nextCat);
    setSubcategory(subs[0] || '');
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
    if (!storeName && userPublic?.storeName) {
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
    setSubcategory(prev.subcategory || getSubcategoriesForCategory(prev.category)[0] || '');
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
    const imageFiles = files.filter((f) => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(f.name));
    if (imageFiles.length === 0) {
      showToast('Select PNG, JPG, or WebP photo files.');
      return;
    }
    const remainingSlots = BLUEPRINT_LIMITS.MAX_IMAGES - imageUrls.length;
    if (remainingSlots <= 0) {
      showToast(`Maximum ${BLUEPRINT_LIMITS.MAX_IMAGES} photos allowed per listing.`);
      return;
    }
    setUploadingPhotos(true);
    try {
      const uploaded: string[] = [];
      for (const file of imageFiles.slice(0, remainingSlots)) {
        const uploadedUrl = await compressAndUploadImage(file);
        uploaded.push(uploadedUrl);
      }
      if (uploaded.length > 0) {
        setImageUrls((prev) => [...prev, ...uploaded].slice(0, BLUEPRINT_LIMITS.MAX_IMAGES));
        setShowPresetPhotos(false);
        showToast(`Added ${uploaded.length} photo${uploaded.length > 1 ? 's' : ''}`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Photo upload failed';
      recordSupportBreadcrumb('listing_photo_upload', msg);
      setFormError(msg);
      showToast(msg);
    } finally {
      setUploadingPhotos(false);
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

  const handleAddCustomImageUrl = () => {
    const clean = customImageUrl.trim();
    if (!clean) return;
    if (imageUrls.length >= BLUEPRINT_LIMITS.MAX_IMAGES) {
      showToast(`Maximum ${BLUEPRINT_LIMITS.MAX_IMAGES} photos allowed.`);
      return;
    }
    if (!imageUrls.includes(clean)) {
      setImageUrls((prev) => [...prev, clean.slice(0, 500)].slice(0, BLUEPRINT_LIMITS.MAX_IMAGES));
    }
    setCustomImageUrl('');
  };

  const handleVideoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const normalizedType = file.type.toLowerCase();
    const isAllowedVideo =
      normalizedType.startsWith('video/mp4') ||
      normalizedType.startsWith('video/webm') ||
      (!normalizedType && /\.(mp4|webm)$/i.test(file.name));
    if (!isAllowedVideo) {
      showToast('Please upload an MP4 or WebM short video walkaround.');
      return;
    }
    setUploadingVideo(true);
    try {
      const res = await uploadMediaFile(file, 'video');
      setVideoUrl(res.url);
      showToast('Video walkaround uploaded!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Video upload failed';
      recordSupportBreadcrumb('listing_video_upload', msg);
      setFormError(msg);
      showToast(msg);
    } finally {
      setUploadingVideo(false);
    }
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
      const res = await fetch('/api/ai/verify-listing', {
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

  const handleSubmit = async (e: React.FormEvent) => {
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
      setFormError('Enter an item or ad title (at least 3 characters).');
      return;
    }
    if (cleanDesc.length < BLUEPRINT_LIMITS.DESCRIPTION_MIN) {
      setShowMoreDetails(true);
      setFormError('Description must be at least 10 characters (or leave it empty to auto-write).');
      return;
    }
    if (!Number.isFinite(numPrice) || numPrice <= 0 || numPrice > 1000000000) {
      setFormError('Enter a valid price above 0.');
      return;
    }

    const cleanStoreName = (storeName.trim() || userPublic.displayName || '').slice(
      0,
      BLUEPRINT_LIMITS.STORE_NAME_MAX
    );
    const parsedStock = Math.max(1, Math.min(10000, Math.round(Number(stockQty) || 1)));
    if (listingMode === 'store_product' && cleanStoreName.length < 2) {
      setFormError('Enter your Store Name to publish a Store Product with COD.');
      return;
    }

    const baseVillage = villageName.trim() || activeCity.villages[0]?.name || '';
    const trimmedIsland = islandName.trim();
    const combinedArea = trimmedIsland
      ? baseVillage && baseVillage.toLowerCase() !== trimmedIsland.toLowerCase()
        ? `${baseVillage} (${trimmedIsland})`
        : trimmedIsland
      : baseVillage;
    const cleanVillage = combinedArea.slice(0, BLUEPRINT_LIMITS.VILLAGE_MAX);

    const pendingUrl = customImageUrl.trim();
    const combinedImages = [...imageUrls];
    if (
      pendingUrl &&
      !combinedImages.includes(pendingUrl) &&
      combinedImages.length < BLUEPRINT_LIMITS.MAX_IMAGES
    ) {
      combinedImages.push(pendingUrl);
    }
    const finalImages = combinedImages
      .map((u) => u.trim().slice(0, 500))
      .filter(Boolean)
      .slice(0, BLUEPRINT_LIMITS.MAX_IMAGES);

    const parsedVariants = variantsText
      .split(',')
      .map((v) => v.trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 10);

    const listingId = `lst_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const marketCountryCode = userPublic.countryCode || homeCountry.code;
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
    const finalKeywords = Array.from(
      new Set(
        [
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

    setSubmitting(true);
    try {
      try {
        const spamRes = await fetch('/api/listings/check-spam', {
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

      const payload: Record<string, unknown> = {
        id: listingId,
        sellerId: user.uid,
        sellerName: (userPublic.displayName || user.displayName || 'Bikay Seller').slice(0, 80),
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
        state: activeState.name.slice(0, BLUEPRINT_LIMITS.STATE_MAX),
        city: (cityName.trim() || activeCity.name).slice(0, BLUEPRINT_LIMITS.CITY_MAX),
        village: cleanVillage,
        lat: effectiveCoords.lat,
        lng: effectiveCoords.lng,
        imageUrls: finalImages,
        autoRelist,
        status: 'pending_verification',
        moderationNote: (aiResult?.moderationNotes || 'Submitted for moderator verification.').slice(
          0,
          BLUEPRINT_LIMITS.MODERATION_NOTE_MAX
        ),
        aiQualitySummary: (aiResult?.qualitySummary || '').slice(0, 240),
        seoKeywords: finalKeywords,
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
      if (videoUrl.trim()) {
        payload.videoUrl = videoUrl.trim().slice(0, 500);
      }

      if (listingMode === 'store_product') {
        payload.codAvailable = codAvailable;
        payload.storeName = cleanStoreName;
        payload.stockQty = parsedStock;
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

      await setDoc(doc(db, 'listings', listingId), payload);
      try {
        window.localStorage.removeItem(SELL_DRAFT_STORAGE_KEY);
      } catch {
        // Ignore
      }
      setPendingDraft(null);
      showToast(
        listingMode === 'store_product'
          ? 'Store product submitted! Buyers can order with COD once verified.'
          : 'Ad submitted! It will go live in your local market once verified.'
      );
      onSubmitted();
      if (keepOpenAfterSubmit) {
        setTitle('');
        setDescription('');
        setPrice('');
        setAiResult(null);
        setVideoUrl('');
        setImageUrls([]);
        setCategoryManuallyLocked(false);
        setAutoMatched(false);
      } else {
        onClose();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not publish listing. Please retry.';
      recordSupportBreadcrumb('listing_submit', msg);
      console.error('Listing submit error:', msg);
      setFormError(msg);
      showToast('Listing submission failed — check the notice at the top.');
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sell on Bikay"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-sm sm:items-center sm:p-6"
    >
      <div className="bk-surface flex h-[100dvh] sm:h-auto sm:max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-none border-0 sm:border border-slate-200 dark:border-slate-800">
        {/* Calm Header */}
        <div className="shrink-0 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {showCategoryPicker ? (
                <button
                  type="button"
                  onClick={() => setShowCategoryPicker(false)}
                  aria-label="Back to post"
                  className="bk-control flex h-9 w-9 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="bk-control flex h-9 w-9 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0 sm:hidden"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}

              <div className="min-w-0">
                <h2 className="truncate font-display text-lg font-bold text-slate-900 dark:text-white">
                  {showCategoryPicker
                    ? 'Choose Category'
                    : listingMode === 'store_product'
                    ? `Add Store Product · ${homeCountry.name}`
                    : `Sell in ${homeCountry.name}`}
                </h2>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {showCategoryPicker
                    ? 'Search or tap a category — returns automatically'
                    : 'Snap photos, enter title & price — the rest fills in automatically'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!showCategoryPicker && adsPostingAllowed && storeCodAllowed && (
                <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-[#0B1211] p-0.5">
                  <button
                    type="button"
                    onClick={() => setListingMode('classified_ad')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors min-h-[34px] ${
                      listingMode === 'classified_ad'
                        ? 'bg-white dark:bg-[#121C1B] text-[#0D4A47] dark:text-emerald-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Megaphone className="h-3.5 w-3.5 hidden sm:inline" />
                    Ad Post
                  </button>
                  <button
                    type="button"
                    onClick={switchToStoreMode}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors min-h-[34px] ${
                      listingMode === 'store_product'
                        ? 'bg-white dark:bg-[#121C1B] text-[#0D4A47] dark:text-emerald-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Store className="h-3.5 w-3.5 hidden sm:inline" />
                    Store Item
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="bk-control hidden sm:flex h-9 w-9 items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto space-y-5 p-5 sm:p-6">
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
                <span>Sign in or create a free account to publish in {homeCountry.name}.</span>
                <div className="flex flex-wrap items-center gap-2">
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
              /* ==================== MAIN 15-SECOND SNAP & SELL CANVAS ==================== */
              <div className="space-y-5">
                {/* Store Bar (Only shown when selling a Store Item) */}
                {listingMode === 'store_product' && (
                  <div className="bk-control grid grid-cols-1 gap-3 border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1211] p-3.5 sm:grid-cols-12">
                    <div className="sm:col-span-6">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Store Name *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={BLUEPRINT_LIMITS.STORE_NAME_MAX}
                        value={storeName}
                        onChange={(e) => setStoreName(e.target.value)}
                        placeholder="e.g. City Tech Store"
                        className="bk-control mt-1 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 min-h-[40px]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Stock
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={10000}
                        value={stockQty}
                        onChange={(e) => setStockQty(e.target.value)}
                        className="bk-control mt-1 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 font-mono-tabular text-xs text-slate-900 dark:text-slate-100 min-h-[40px]"
                      />
                    </div>
                    <div className="sm:col-span-4 flex items-end">
                      <button
                        type="button"
                        onClick={() => setCodAvailable((v) => !v)}
                        className={`bk-control w-full border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer min-h-[40px] ${
                          codAvailable
                            ? 'bk-active-primary'
                            : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {codAvailable ? 'Cash on Delivery ✓' : 'Prepaid / Pickup Only'}
                      </button>
                    </div>
                  </div>
                )}

                {/* 0. ONE-TAP COUNTRY SHORTCUTS (Easiest start for mobile & desktop) */}
                {countryShortcuts.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Quick Sell in {homeCountry.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowCategoryPicker(true)}
                        className="text-[11px] font-semibold bk-primary-text hover:underline cursor-pointer"
                      >
                        All Categories ›
                      </button>
                    </div>
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                      {countryShortcuts.map((sc) => {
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
                              const subs = getSubcategoriesForCategory(sc.category);
                              setSubcategory(subs[0] || '');
                              if (sc.defaultFuelType && sc.vertical === 'auto') {
                                setFuelType(sc.defaultFuelType);
                              }
                              setCategoryManuallyLocked(true);
                              setAutoMatched(false);
                            }}
                            className={`bk-control inline-flex items-center gap-2 border px-2.5 py-2 text-left whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[44px] ${
                              active
                                ? 'bk-border-primary bg-[#0D4A47]/8 dark:bg-emerald-950/35 ring-1 ring-[var(--bk-primary)]/20'
                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C1B] bk-hover-primary'
                            }`}
                          >
                            <BrandBadgeIcon
                              iconKey={sc.iconKey}
                              brandName={sc.label}
                              brandColor={sc.color}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                                {sc.label}
                              </p>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                                {sc.easySub}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 1. PHOTOS — Clean Dropzone / Camera Snap */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragOverPhotos(true);
                  }}
                  onDragLeave={() => setIsDragOverPhotos(false)}
                  onDrop={(e) => void handleDropPhotos(e)}
                  className={`rounded-2xl border-2 border-dashed p-4 transition-colors ${
                    isDragOverPhotos
                      ? 'border-[#0D4A47] bg-[#0D4A47]/5 dark:border-emerald-400'
                      : 'border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-[#0B1211]'
                  }`}
                >
                  {imageUrls.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-2 text-center space-y-3">
                      <div className="flex flex-wrap items-center justify-center gap-2.5">
                        <label
                          className={`bk-control bk-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold cursor-pointer min-h-[44px] ${
                            uploadingPhotos ? 'opacity-60 pointer-events-none' : ''
                          }`}
                        >
                          {uploadingPhotos ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Camera className="h-4 w-4" />
                          )}
                          {uploadingPhotos ? 'Uploading...' : 'Take Photo'}
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            onChange={(e) => void handlePhotoFilesUpload(e)}
                            className="hidden"
                          />
                        </label>

                        <label
                          className={`bk-control inline-flex items-center gap-2 border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer min-h-[44px] ${
                            uploadingPhotos ? 'opacity-60 pointer-events-none' : ''
                          }`}
                        >
                          <Upload className="h-4 w-4" />
                          Choose Photos
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={(e) => void handlePhotoFilesUpload(e)}
                            className="hidden"
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>Up to {BLUEPRINT_LIMITS.MAX_IMAGES} photos (or drag &amp; drop)</span>
                        <span>·</span>
                        <button
                          type="button"
                          onClick={() => setShowPresetPhotos((v) => !v)}
                          className="font-medium bk-primary-text hover:underline cursor-pointer"
                        >
                          {showPresetPhotos ? 'Hide sample photos' : 'Use a sample photo'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                          Photos ({imageUrls.length}/{BLUEPRINT_LIMITS.MAX_IMAGES})
                        </span>
                        <div className="flex items-center gap-2">
                          <label className="text-xs font-semibold bk-primary-text hover:underline cursor-pointer">
                            Camera
                            <input
                              type="file"
                              accept="image/*"
                              capture="environment"
                              onChange={(e) => void handlePhotoFilesUpload(e)}
                              className="hidden"
                            />
                          </label>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <button
                            type="button"
                            onClick={() => setShowPresetPhotos((v) => !v)}
                            className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                          >
                            {showPresetPhotos ? 'Hide samples' : 'Samples'}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-5 gap-2">
                        {imageUrls.map((url, idx) => (
                          <div
                            key={`${url}_${idx}`}
                            className={`bk-control group relative overflow-hidden border-2 aspect-square ${
                              idx === 0
                                ? 'bk-active-accent'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <img
                              src={url}
                              alt={`Upload ${idx + 1}`}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/65 px-1.5 py-1 text-[10px] text-white">
                              <button
                                type="button"
                                onClick={() => {
                                  if (idx === 0) return;
                                  setImageUrls((prev) => [
                                    prev[idx],
                                    ...prev.filter((_, i) => i !== idx),
                                  ]);
                                }}
                                className="font-semibold hover:underline cursor-pointer"
                              >
                                {idx === 0 ? 'Cover' : 'Cover'}
                              </button>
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
                        ))}

                        {imageUrls.length < BLUEPRINT_LIMITS.MAX_IMAGES && (
                          <label className="bk-control flex aspect-square cursor-pointer flex-col items-center justify-center border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] text-slate-500 hover:border-[#0D4A47] hover:text-[#0D4A47] dark:hover:text-emerald-300">
                            {uploadingPhotos ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Plus className="h-5 w-5" />
                            )}
                            <span className="mt-0.5 text-[10px] font-medium">Add</span>
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              onChange={(e) => void handlePhotoFilesUpload(e)}
                              className="hidden"
                            />
                          </label>
                        )}
                      </div>
                    </div>
                  )}

                  {showPresetPhotos && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200/70 dark:border-slate-800 pt-3">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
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

                {/* 2. TITLE + AUTO-MATCHED CATEGORY */}
                <div className="space-y-2">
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

                  {/* Country-Relevant Top Companies, Brand Icons, Model Specs & Product Quick Highlights */}
                  {(countryCategoryPreset.brands.length > 0 || countryCategoryPreset.quickDetails.length > 0) && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1211] p-3.5 space-y-3">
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
                                    className={`bk-control border px-2.5 py-1 text-[11px] font-semibold cursor-pointer min-h-[30px] transition-colors ${
                                      selected
                                        ? 'bk-active-primary'
                                        : isModelSpecific
                                        ? 'border-[#0D4A47]/30 dark:border-emerald-700/50 bg-[#0D4A47]/5 dark:bg-emerald-950/20 text-slate-800 dark:text-slate-100'
                                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    {selected ? `✓ ${chip}` : `+ ${chip}`}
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

                {vertical === 'products' && category === 'Mobile Phones & Tablets' && (() => {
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
                              className={`bk-control border px-2.5 py-1 text-[11px] font-semibold cursor-pointer min-h-[32px] ${
                                selected
                                  ? 'bk-active-primary'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              {selected ? `✓ ${chip}` : `+ ${chip}`}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {vertical === 'products' && category === 'Jobs & Freelance' && (() => {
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
                              className={`bk-control border px-2.5 py-1 text-[11px] font-semibold cursor-pointer min-h-[32px] ${
                                selected
                                  ? 'bk-active-primary'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              {selected ? `✓ ${chip}` : `+ ${chip}`}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* 3. PRICE & CONDITION */}
                <div className="space-y-3">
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
                        <strong className="font-semibold">Area:</strong>{' '}
                        {islandName ? `${islandName}, ` : ''}
                        {villageName ? `${villageName}, ` : ''}
                        {cityName || activeCity.name}, {activeState.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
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
                        showIslandField
                        islandName={islandName}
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

                      <div className="flex gap-2">
                        <input
                          type="url"
                          maxLength={500}
                          value={customImageUrl}
                          onChange={(e) => setCustomImageUrl(e.target.value)}
                          placeholder="Paste external https:// photo URL"
                          className="bk-control flex-1 border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs min-h-[40px]"
                        />
                        <button
                          type="button"
                          onClick={handleAddCustomImageUrl}
                          className="bk-control bk-hover-primary border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
                        >
                          Add URL
                        </button>
                      </div>

                      {videoAllowed && (
                        <div className="bk-control flex flex-wrap items-center justify-between gap-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C1B] p-3">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                            <Film className="h-3.5 w-3.5 bk-accent-text" />
                            Short Video Walkaround (MP4/WebM)
                          </span>
                          <label className="bk-control bk-hover-primary inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold bk-primary-text cursor-pointer min-h-[36px]">
                            {uploadingVideo ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Upload className="h-3.5 w-3.5" />
                            )}
                            {uploadingVideo ? 'Uploading...' : videoUrl ? 'Replace Video' : 'Upload Video'}
                            <input
                              type="file"
                              accept="video/mp4,video/webm"
                              onChange={(e) => void handleVideoFileUpload(e)}
                              className="hidden"
                            />
                          </label>
                        </div>
                      )}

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

          {/* Clean Footer Action Bar */}
          <div className="flex flex-wrap shrink-0 items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C1B] px-5 py-3.5 pb-safe">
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
                <label className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={keepOpenAfterSubmit}
                    onChange={(e) => setKeepOpenAfterSubmit(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#0D4A47]"
                  />
                  Post another after
                </label>

                <button
                  type="submit"
                  disabled={submitting || uploadingPhotos || uploadingVideo || !modeFeatureEnabled || quotaExhausted}
                  className="bk-control bk-btn-accent ml-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold disabled:opacity-60 cursor-pointer min-h-[44px] w-full sm:w-auto whitespace-nowrap"
                >
                  {(submitting || uploadingPhotos || uploadingVideo) && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {uploadingPhotos || uploadingVideo
                    ? 'Uploading Media...'
                    : submitting
                    ? 'Publishing...'
                    : listingMode === 'store_product'
                    ? 'Publish Product'
                    : 'Publish Ad'}
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
