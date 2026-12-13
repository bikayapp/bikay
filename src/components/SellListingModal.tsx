import React, { useEffect, useMemo, useState } from 'react';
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
  Copy,
  Film,
  Globe,
  Layers,
  LifeBuoy,
  Loader2,
  MapPin,
  Megaphone,
  Package,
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
  Zap,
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
import { CURRENCIES, formatCurrency } from '../data/localization';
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

type PostFlowMode = 'express' | 'guided';

/**
 * Ultra-Easy Posting Studio:
 * - Express 1-Page Mode (default): Drop/snap photos, type title (auto-picks category & subcategory),
 *   tap price/condition, auto-write description, and submit in seconds — with location pre-filled.
 * - Guided 2-Step Mode: Optional step-by-step category explorer for browsing all hubs & subcategories.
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

  const [flowMode, setFlowMode] = useState<PostFlowMode>('express');
  const [step, setStep] = useState<1 | 2>(1);
  const [listingMode, setListingMode] = useState<ListingMode>(initialMode);
  const [storeName, setStoreName] = useState<string>(userPublic?.storeName || '');
  const [codAvailable, setCodAvailable] = useState<boolean>(userPublic?.storeCodEnabled ?? true);
  const [stockQty, setStockQty] = useState<string>('5');

  const [vertical, setVertical] = useState<MarketplaceVertical>(resolvedInitVertical);
  const [category, setCategory] = useState<ListingCategory>(initCategory);
  const [subcategory, setSubcategory] = useState<string>(initSubcategory);
  const [categoryManuallyLocked, setCategoryManuallyLocked] = useState(false);
  const [autoMatchNotice, setAutoMatchNotice] = useState<string | null>(null);
  const [categorySearch, setCategorySearch] = useState('');
  const [showManualCategoryEditor, setShowManualCategoryEditor] = useState(false);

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

  // Price & Handover Options + Optional Extras
  const [priceType, setPriceType] = useState<'negotiable' | 'fixed-price'>('negotiable');
  const [handoverMode, setHandoverMode] = useState<'local-meetup' | 'delivery-available'>('local-meetup');
  const [showOptionalExtras, setShowOptionalExtras] = useState(false);
  const [variantsText, setVariantsText] = useState('');
  const [safeZoneLabel, setSafeZoneLabel] = useState('');
  const [autoRelist, setAutoRelist] = useState(false);

  const [imageUrls, setImageUrls] = useState<string[]>([PRESET_LISTING_IMAGES[1].url]);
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

  const verticalCategoriesMeta = useMemo(
    () => getCategoriesMetaForVertical(vertical),
    [vertical]
  );
  const activeCategoryMeta = useMemo(() => getCategoryMeta(category), [category]);
  const activeSubcategories = useMemo(
    () => getSubcategoriesForCategory(category),
    [category]
  );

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

  // Smart auto-detection as user types title (until user manually chooses a category)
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
      setAutoMatchNotice(`Auto-matched: ${match.category} › ${match.subcategory}`);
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
    setAutoMatchNotice(null);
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
    setAutoMatchNotice(null);
    setCategory(nextCat);
    const subs = getSubcategoriesForCategory(nextCat);
    setSubcategory(subs[0] || '');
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
    setAutoMatchNotice(`Template applied: ${tpl.category} › ${tpl.subcategory}`);
    if (flowMode === 'guided') {
      setStep(2);
    }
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
    setAutoMatchNotice(`Cloned settings from "${prev.title.slice(0, 32)}"`);
    if (flowMode === 'guided') setStep(2);
    showToast('Copied category, location & delivery settings — just enter new title, price & photos!');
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
    setDescription(generated);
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
        // If only the single starter preset placeholder was present, replace it with the user's real photo first!
        setImageUrls((prev) => {
          const isOnlyDefaultPreset =
            prev.length === 1 && prev[0] === PRESET_LISTING_IMAGES[1].url;
          const base = isOnlyDefaultPreset ? [] : prev;
          return [...base, ...uploaded].slice(0, BLUEPRINT_LIMITS.MAX_IMAGES);
        });
        showToast(`Uploaded ${uploaded.length} photo${uploaded.length > 1 ? 's' : ''}`);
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
    if (description.trim().length < BLUEPRINT_LIMITS.DESCRIPTION_MIN) {
      setFormError('Enter or Auto-Write a description of at least 10 characters.');
      return;
    }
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
          description: description.trim(),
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
    // If seller left description blank or ultra-short, generate a clean fallback only if <10 chars? Better: guide them cleanly or auto-fill if >=3 char title? Wait — let's auto-populate only if description was empty AND they hit Auto-Write, or make a 1-tap auto-fill in validation? Let's keep explicit validation if <10 chars OR auto-assist: actually auto-generating when empty removes the #1 blocker for mobile sellers! Wait: let's check if blueprint requires >= 10 chars. Yes! If description.trim().length === 0, automatically building from `buildSmartDescription` when cleanTitle >= 3 makes posting literally 10 seconds ("Title + Price + Submit") while still keeping custom description fully editable! Let's only auto-fill if completely blank, or show a clear error if they typed 1-9 chars.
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
    const cleanDesc = rawDesc.slice(0, BLUEPRINT_LIMITS.DESCRIPTION_MAX);
    const numPrice = Number(price);

    if (cleanTitle.length < BLUEPRINT_LIMITS.TITLE_MIN) {
      setFormError('Enter an item or ad title (at least 3 characters).');
      return;
    }
    if (cleanDesc.length < BLUEPRINT_LIMITS.DESCRIPTION_MIN) {
      setFormError('Description must be at least 10 characters (or tap Auto-Write).');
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

    const cleanVillage = (villageName.trim() || activeCity.villages[0]?.name || '').slice(
      0,
      BLUEPRINT_LIMITS.VILLAGE_MAX
    );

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
        [priceType, handoverMode, ...baseKeywords]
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
        if (makeModel.trim()) {
          payload.makeModel = makeModel.trim().slice(0, 80);
        }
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
        setImageUrls([PRESET_LISTING_IMAGES[1].url]);
        setCategoryManuallyLocked(false);
        setAutoMatchNotice(null);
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
      : 'Products & Goods';

  const parsedNumericPrice = Number(price);
  const titleReady = title.trim().length >= BLUEPRINT_LIMITS.TITLE_MIN;
  const priceReady = Number.isFinite(parsedNumericPrice) && parsedNumericPrice > 0;
  const photoReady = imageUrls.length > 0;
  const formReady = titleReady && priceReady && photoReady;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Post a Classified Listing"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-sm sm:items-center sm:p-6"
    >
      <div className="bk-surface flex h-[100dvh] sm:h-auto sm:max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-none border-0 sm:border border-slate-200 dark:border-slate-800">
        {/* Header + Flow Mode Switcher */}
        <div className="shrink-0 border-b border-slate-200 dark:border-slate-800 px-5 py-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={flowMode === 'guided' && step === 2 ? () => setStep(1) : onClose}
                aria-label={flowMode === 'guided' && step === 2 ? 'Back to Category Selection' : 'Go back'}
                className="bk-control flex h-10 w-10 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0 sm:hidden"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h2 className="truncate font-display text-lg font-bold text-slate-900 dark:text-white">
                  Post in {homeCountry.name}
                </h2>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {flowMode === 'express'
                    ? 'Express 1-Page Post — just drop a photo, title & price'
                    : 'Guided 2-Step Post — browse categories then add details'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-[#0B1211] p-0.5">
                <button
                  type="button"
                  onClick={() => setFlowMode('express')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[34px] ${
                    flowMode === 'express'
                      ? 'bg-white dark:bg-[#121C1B] text-[#0D4A47] dark:text-emerald-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  1-Page Express
                </button>
                <button
                  type="button"
                  onClick={() => setFlowMode('guided')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[34px] ${
                    flowMode === 'guided'
                      ? 'bg-white dark:bg-[#121C1B] text-[#0D4A47] dark:text-emerald-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  2-Step Guide
                </button>
              </div>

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

          {flowMode === 'guided' && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className={`bk-control flex items-center justify-center gap-2 border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer min-h-[40px] ${
                  step === 1
                    ? 'bk-active-primary'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1211] text-slate-700 dark:text-slate-200'
                }`}
              >
                <span className="font-mono-tabular">1.</span>
                <span>Type &amp; Category</span>
                {step === 2 && <Check className="h-3.5 w-3.5 text-emerald-500" />}
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className={`bk-control flex items-center justify-center gap-2 border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer min-h-[40px] ${
                  step === 2
                    ? 'bk-active-primary'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1211] text-slate-700 dark:text-slate-200'
                }`}
              >
                <span className="font-mono-tabular">2.</span>
                <span>Details, Price &amp; Photos</span>
              </button>
            </div>
          )}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto space-y-5 p-5 sm:p-6">
            {!user && (
              <div className="bk-control flex flex-wrap items-center justify-between gap-3 border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs text-amber-900 dark:text-amber-200">
                <span>Sign in or create a free account to verify your home country and publish listings.</span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openAuthModal('login')}
                    className="bk-btn-primary min-h-[38px] px-3.5 py-1.5 font-semibold cursor-pointer"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthModal('register')}
                    className="bk-control min-h-[38px] border border-amber-400/70 bg-white/80 dark:bg-slate-900/60 px-3.5 py-1.5 font-semibold text-amber-900 dark:text-amber-100 hover:bg-white cursor-pointer"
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
                    Report Error / Get Help
                  </button>
                )}
              </div>
            )}

            {/* ==================== GUIDED STEP 1 VIEW ==================== */}
            {flowMode === 'guided' && step === 1 ? (
              <div className="space-y-5">
                {/* 1A. Quick-Start Templates */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    1-Tap Quick Templates (Jump Straight to Details)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_POST_TEMPLATES.filter((t) => allowedVerticals.includes(t.vertical)).map(
                      (tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => applyQuickTemplate(tpl)}
                          className="bk-control bk-hover-primary border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1211] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
                        >
                          {tpl.label}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* 1B. Search Any Category or Subcategory */}
                <div className="space-y-2">
                  <div className="flex items-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1211] px-3 min-h-[44px]">
                    <Search className="h-4 w-4 text-slate-400 shrink-0" />
                    <input
                      type="search"
                      value={categorySearch}
                      onChange={(e) => setCategorySearch(e.target.value)}
                      placeholder="Search any category (e.g. iPhone, Solar, Flat, Hilux, Job)..."
                      className="w-full bg-transparent px-2.5 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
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
                            setCategorySearch('');
                            setStep(2);
                          }}
                          className="bk-control flex items-center justify-between gap-2 border border-[#0D4A47]/30 bg-[#0D4A47]/5 px-3 py-2 text-left text-xs font-semibold text-slate-900 dark:text-white cursor-pointer"
                        >
                          <span className="truncate">
                            {m.category} › {m.subcategory}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 bk-primary-text" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* 1C. Ads Post vs Store Product */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Posting Format
                  </label>
                  <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      disabled={!adsPostingAllowed}
                      onClick={() => setListingMode('classified_ad')}
                      className={`bk-control flex items-start gap-3 border p-3.5 text-left transition-colors ${
                        !adsPostingAllowed
                          ? 'opacity-50 cursor-not-allowed border-slate-200 dark:border-slate-800'
                          : listingMode === 'classified_ad'
                          ? 'bk-active-primary cursor-pointer'
                          : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer'
                      }`}
                    >
                      <Megaphone className="mt-0.5 h-4 w-4 shrink-0 bk-accent-text" />
                      <div>
                        <p className="text-xs font-bold">
                          Ads Post (Used, New, Property &amp; Auto){!adsPostingAllowed ? ' · Paused' : ''}
                        </p>
                        <p className="mt-0.5 text-[11px] opacity-80">
                          Post any personal item, apartment, house, land, car, bike, or service.
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={!storeCodAllowed}
                      onClick={() => {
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
                      }}
                      className={`bk-control flex items-start gap-3 border p-3.5 text-left transition-colors ${
                        !storeCodAllowed
                          ? 'opacity-50 cursor-not-allowed border-slate-200 dark:border-slate-800'
                          : listingMode === 'store_product'
                          ? 'bk-active-primary cursor-pointer'
                          : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer'
                      }`}
                    >
                      <Store className="mt-0.5 h-4 w-4 shrink-0" />
                      <div>
                        <p className="text-xs font-bold">
                          Store Product (Cash on Delivery){!storeCodAllowed ? ' · Paused' : ''}
                        </p>
                        <p className="mt-0.5 text-[11px] opacity-80">
                          Sell retail inventory with stock tracking &amp; COD delivery.
                        </p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* 1D. Marketplace Section */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Marketplace Section
                  </label>
                  <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {[
                      {
                        id: 'products' as MarketplaceVertical,
                        label: 'Products & Goods',
                        sub: 'Electronics, Home, Fashion',
                        icon: Package,
                        enabled: true,
                      },
                      {
                        id: 'real_estate' as MarketplaceVertical,
                        label: 'Real Estate',
                        sub: 'Flats, Houses, Land, Rooms',
                        icon: Building2,
                        enabled: realEstateAllowed,
                      },
                      {
                        id: 'auto' as MarketplaceVertical,
                        label: 'Auto & Vehicles',
                        sub: 'Cars, Bikes, EVs, Parts',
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
                            className={`bk-control flex flex-col items-start gap-1 border p-3 text-left transition-colors cursor-pointer min-h-[68px] ${
                              active
                                ? 'bk-active-primary'
                                : 'border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <Icon className="h-4 w-4 shrink-0" />
                              <span className="text-xs sm:text-sm font-bold">{opt.label}</span>
                            </div>
                            <span
                              className={`text-[11px] line-clamp-1 ${
                                active ? 'opacity-90' : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {opt.sub}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                </div>

                {/* 1E. Category & Subcategory Cards */}
                <div className="bk-surface border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1211] p-4 space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Category
                      </label>
                      <select
                        value={category}
                        onChange={(e) => handleSelectCategory(e.target.value as ListingCategory)}
                        aria-label="Select Category"
                        className="bk-control mt-1.5 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 cursor-pointer min-h-[44px]"
                      >
                        {verticalCategoriesMeta.map((c) => (
                          <option key={c.category} value={c.category}>
                            {c.category}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Subcategory
                      </label>
                      <select
                        value={subcategory}
                        onChange={(e) => {
                          setCategoryManuallyLocked(true);
                          setSubcategory(e.target.value);
                        }}
                        aria-label="Select Subcategory"
                        className="bk-control mt-1.5 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 cursor-pointer min-h-[44px]"
                      >
                        {activeSubcategories.map((sub) => (
                          <option key={sub} value={sub}>
                            {sub}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Or Tap a {verticalLabel} Category
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {verticalCategoriesMeta.map((meta) => {
                        const selected = category === meta.category;
                        return (
                          <button
                            key={meta.category}
                            type="button"
                            onClick={() => handleSelectCategory(meta.category)}
                            className={`bk-control border px-3 py-2.5 text-left transition-colors cursor-pointer min-h-[48px] ${
                              selected
                                ? 'bk-active-primary'
                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C1B] text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                          >
                            <p className="text-xs font-semibold leading-tight">{meta.category}</p>
                            <p className={`mt-0.5 text-[11px] line-clamp-1 ${selected ? 'opacity-90' : 'text-slate-500 dark:text-slate-400'}`}>
                              {meta.shortDesc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {activeSubcategories.length > 0 && (
                    <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Exact Subcategory under {category}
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
                                setSubcategory(sub);
                              }}
                              className={`bk-control bk-hover-primary border px-3 py-2 text-xs font-medium transition-colors cursor-pointer min-h-[38px] ${
                                selected
                                  ? 'bk-active-accent'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] text-slate-700 dark:text-slate-200'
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
              </div>
            ) : (
              /* ==================== EXPRESS 1-PAGE OR GUIDED STEP 2 DETAILS ==================== */
              <div className="space-y-5">
                {/* Express Top Controls: Format Switch + Quick Templates + Clone Previous */}
                {flowMode === 'express' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={!adsPostingAllowed}
                        onClick={() => setListingMode('classified_ad')}
                        className={`bk-control flex items-center justify-center gap-2 border px-3 py-2.5 text-xs font-semibold transition-colors min-h-[42px] ${
                          !adsPostingAllowed
                            ? 'opacity-50 cursor-not-allowed border-slate-200 dark:border-slate-800'
                            : listingMode === 'classified_ad'
                            ? 'bk-active-primary cursor-pointer'
                            : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer'
                        }`}
                      >
                        <Megaphone className="h-3.5 w-3.5 shrink-0" />
                        <span>Ads Post (Item / Auto / Property)</span>
                      </button>
                      <button
                        type="button"
                        disabled={!storeCodAllowed}
                        onClick={() => {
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
                        }}
                        className={`bk-control flex items-center justify-center gap-2 border px-3 py-2.5 text-xs font-semibold transition-colors min-h-[42px] ${
                          !storeCodAllowed
                            ? 'opacity-50 cursor-not-allowed border-slate-200 dark:border-slate-800'
                            : listingMode === 'store_product'
                            ? 'bk-active-primary cursor-pointer'
                            : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer'
                        }`}
                      >
                        <Store className="h-3.5 w-3.5 shrink-0" />
                        <span>Store Product (COD)</span>
                      </button>
                    </div>

                    {/* Quick 1-Tap Category Presets */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 pr-1">
                        Quick Start:
                      </span>
                      {QUICK_POST_TEMPLATES.filter((t) => allowedVerticals.includes(t.vertical)).map(
                        (tpl) => {
                          const isCurrent =
                            category === tpl.category && subcategory === tpl.subcategory;
                          return (
                            <button
                              key={tpl.id}
                              type="button"
                              onClick={() => applyQuickTemplate(tpl)}
                              className={`bk-control border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[34px] ${
                                isCurrent
                                  ? 'bk-active-accent'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1211] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                              }`}
                            >
                              {tpl.label}
                            </button>
                          );
                        }
                      )}
                    </div>

                    {/* Clone Previous Listing if returning seller */}
                    {myListings.length > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1211] px-3.5 py-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
                          <Copy className="h-3.5 w-3.5 bk-primary-text" />
                          Clone settings from an earlier listing:
                        </span>
                        <select
                          defaultValue=""
                          onChange={(e) => {
                            const found = myListings.find((l) => l.id === e.target.value);
                            if (found) clonePreviousListing(found);
                            e.target.value = '';
                          }}
                          aria-label="Clone settings from a previous listing"
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer max-w-[230px]"
                        >
                          <option value="">Choose previous item...</option>
                          {myListings.slice(0, 12).map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.title.slice(0, 36)} ({l.category})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                )}

                {/* Store Product Settings */}
                {listingMode === 'store_product' && (
                  <div className="bk-control grid grid-cols-1 gap-3 border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1211] p-4 sm:grid-cols-12">
                    <div className="sm:col-span-6">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Store Name
                      </label>
                      <input
                        type="text"
                        required={listingMode === 'store_product'}
                        maxLength={BLUEPRINT_LIMITS.STORE_NAME_MAX}
                        value={storeName}
                        onChange={(e) => setStoreName(e.target.value)}
                        placeholder="e.g. City Tech Store"
                        className="bk-control mt-1 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 min-h-[42px]"
                      />
                    </div>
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
                        className={`bk-control w-full border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer min-h-[42px] ${
                          codAvailable
                            ? 'bk-active-primary'
                            : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {codAvailable ? 'COD Available ✓' : 'Prepaid / Meetup Only'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Photos Dropzone + Camera Snap (Right near top in Express flow!) */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragOverPhotos(true);
                  }}
                  onDragLeave={() => setIsDragOverPhotos(false)}
                  onDrop={(e) => void handleDropPhotos(e)}
                  className={`rounded-2xl border-2 border-dashed p-4 space-y-3 transition-colors ${
                    isDragOverPhotos
                      ? 'border-[#0D4A47] bg-[#0D4A47]/5 dark:border-emerald-400'
                      : 'border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-[#0B1211]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        1. Photos ({imageUrls.length}/{BLUEPRINT_LIMITS.MAX_IMAGES})
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Drag &amp; drop, browse gallery, take a live photo, or tap a preset below.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label
                        className={`bk-control bk-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer min-h-[38px] whitespace-nowrap shrink-0 ${
                          uploadingPhotos || imageUrls.length >= BLUEPRINT_LIMITS.MAX_IMAGES
                            ? 'opacity-60 pointer-events-none'
                            : ''
                        }`}
                      >
                        {uploadingPhotos ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                        {uploadingPhotos ? 'Uploading...' : 'Add Photos'}
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={(e) => void handlePhotoFilesUpload(e)}
                          className="hidden"
                        />
                      </label>
                      <label
                        className={`bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer min-h-[38px] whitespace-nowrap shrink-0 ${
                          uploadingPhotos || imageUrls.length >= BLUEPRINT_LIMITS.MAX_IMAGES
                            ? 'opacity-60 pointer-events-none'
                            : ''
                        }`}
                      >
                        <Camera className="h-3.5 w-3.5" />
                        Camera
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          onChange={(e) => void handlePhotoFilesUpload(e)}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  {imageUrls.length > 0 && (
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
                              {idx === 0 ? 'Cover' : 'Set Cover'}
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
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Quick Starter Photos:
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
                        }}
                        className={`bk-control h-9 w-9 overflow-hidden border cursor-pointer ${
                          imageUrls[0] === preset.url
                            ? 'bk-active-accent ring-1'
                            : 'border-slate-200 dark:border-slate-800 opacity-75 hover:opacity-100'
                        }`}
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
                </div>

                {/* Title + Live Auto-Matched Category Bar */}
                <div className="space-y-2.5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        2. What are you selling or offering? *
                      </label>
                      <span className="font-mono-tabular text-[11px] text-slate-400">
                        {title.length}/{BLUEPRINT_LIMITS.TITLE_MAX}
                      </span>
                    </div>
                    <input
                      type="text"
                      required
                      maxLength={BLUEPRINT_LIMITS.TITLE_MAX}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={titlePlaceholderOverride || activeCategoryMeta.titlePlaceholder}
                      className="bk-control mt-1.5 w-full border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none min-h-[44px]"
                    />
                  </div>

                  {/* Compact Category Bar (Auto-Matched + 1-Tap Expand to Change) */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1211] px-3.5 py-2.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5 text-slate-800 dark:text-slate-100 min-w-0">
                        <span className="font-semibold bk-primary-text">{verticalLabel}</span>
                        <span aria-hidden="true">›</span>
                        <span className="font-semibold">{category}</span>
                        {subcategory && (
                          <>
                            <span aria-hidden="true">›</span>
                            <span className="font-semibold bk-accent-text">{subcategory}</span>
                          </>
                        )}
                        {autoMatchNotice && (
                          <span className="text-[11px] text-emerald-700 dark:text-emerald-300">
                            · Auto-selected
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          flowMode === 'guided'
                            ? setStep(1)
                            : setShowManualCategoryEditor((v) => !v)
                        }
                        className="font-semibold bk-primary-text hover:underline cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {flowMode === 'guided'
                          ? 'Change Category'
                          : showManualCategoryEditor
                          ? 'Done'
                          : 'Change Category'}
                      </button>
                    </div>

                    {flowMode === 'express' && showManualCategoryEditor && (
                      <div className="grid grid-cols-1 gap-2.5 border-t border-slate-200 dark:border-slate-800 pt-2.5 sm:grid-cols-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-500">
                            Section
                          </label>
                          <select
                            value={vertical}
                            onChange={(e) =>
                              handleSelectVertical(e.target.value as MarketplaceVertical)
                            }
                            className="bk-control mt-1 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-2.5 py-2 text-xs min-h-[38px]"
                          >
                            <option value="products">Products &amp; Goods</option>
                            {realEstateAllowed && (
                              <option value="real_estate">Real Estate</option>
                            )}
                            {autoAllowed && <option value="auto">Auto &amp; Vehicles</option>}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-500">
                            Category
                          </label>
                          <select
                            value={category}
                            onChange={(e) =>
                              handleSelectCategory(e.target.value as ListingCategory)
                            }
                            className="bk-control mt-1 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-2.5 py-2 text-xs min-h-[38px]"
                          >
                            {verticalCategoriesMeta.map((c) => (
                              <option key={c.category} value={c.category}>
                                {c.category}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-500">
                            Subcategory
                          </label>
                          <select
                            value={subcategory}
                            onChange={(e) => {
                              setCategoryManuallyLocked(true);
                              setSubcategory(e.target.value);
                            }}
                            className="bk-control mt-1 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-2.5 py-2 text-xs min-h-[38px]"
                          >
                            {activeSubcategories.map((sub) => (
                              <option key={sub} value={sub}>
                                {sub}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Hub-Specific Fields: Real Estate OR Auto */}
                {vertical === 'real_estate' && (
                  <div className="bk-control grid grid-cols-1 gap-3 border border-slate-200 dark:border-slate-800 bg-[#F8F9F8] dark:bg-[#0B1211] p-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Listing Purpose
                      </label>
                      <select
                        value={listingIntent}
                        onChange={(e) => setListingIntent(e.target.value as 'For Sale' | 'For Rent')}
                        className="bk-control mt-1.5 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-sm min-h-[42px]"
                      >
                        <option value="For Sale">For Sale</option>
                        <option value="For Rent">For Rent</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Bedrooms
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={bedrooms}
                        onChange={(e) => setBedrooms(e.target.value)}
                        className="bk-control mt-1.5 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 font-mono-tabular text-sm min-h-[42px]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Area (sq.ft)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={10000000}
                        value={areaSqFt}
                        onChange={(e) => setAreaSqFt(e.target.value)}
                        className="bk-control mt-1.5 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 font-mono-tabular text-sm min-h-[42px]"
                      />
                    </div>
                  </div>
                )}

                {vertical === 'auto' && (
                  <div className="bk-control grid grid-cols-2 gap-3 border border-slate-200 dark:border-slate-800 bg-[#F8F9F8] dark:bg-[#0B1211] p-4 sm:grid-cols-4">
                    <div className="col-span-2 sm:col-span-1">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Make &amp; Model
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={makeModel}
                        onChange={(e) => setMakeModel(e.target.value)}
                        placeholder="Toyota RAV4"
                        className="bk-control mt-1.5 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-sm min-h-[42px]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Year
                      </label>
                      <input
                        type="number"
                        min={1900}
                        max={2035}
                        value={modelYear}
                        onChange={(e) => setModelYear(e.target.value)}
                        className="bk-control mt-1.5 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 font-mono-tabular text-sm min-h-[42px]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Mileage (km)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={5000000}
                        value={mileageKm}
                        onChange={(e) => setMileageKm(e.target.value)}
                        className="bk-control mt-1.5 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 font-mono-tabular text-sm min-h-[42px]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Fuel
                      </label>
                      <select
                        value={fuelType}
                        onChange={(e) =>
                          setFuelType(
                            e.target.value as 'Petrol' | 'Diesel' | 'Electric' | 'Hybrid'
                          )
                        }
                        className="bk-control mt-1.5 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-sm min-h-[42px]"
                      >
                        <option value="Petrol">Petrol</option>
                        <option value="Diesel">Diesel</option>
                        <option value="Electric">Electric</option>
                        <option value="Hybrid">Hybrid</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* 3. Price, Live Formatted Preview & 1-Tap Price Presets */}
                <div className="space-y-2">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-8">
                      <div className="flex items-center justify-between gap-2">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                          3. Price *
                        </label>
                        {priceReady && (
                          <span className="font-mono-tabular text-xs font-semibold bk-primary-text">
                            {formatCurrency(parsedNumericPrice, currency, currency)}
                          </span>
                        )}
                      </div>
                      <input
                        type="number"
                        required
                        min={1}
                        step="any"
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        placeholder={`e.g. ${pricePresets[1]}`}
                        className="bk-control mt-1.5 w-full border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 font-mono-tabular text-sm text-slate-900 dark:text-slate-100 min-h-[44px]"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Currency
                      </label>
                      <select
                        value={currency}
                        disabled={!currencyEnabled}
                        onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                        className="bk-control mt-1.5 w-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1211] px-3 py-2.5 font-mono-tabular text-sm disabled:opacity-60 min-h-[44px]"
                      >
                        {CURRENCIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Quick Prices:
                    </span>
                    {pricePresets.map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setPrice(String(val))}
                        className="bk-control border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1211] px-2.5 py-1 font-mono-tabular text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {currency} {val.toLocaleString()}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 1-Tap Condition & Price Type Toggles */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                  <div className="sm:col-span-7">
                    <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Condition (1-Tap)
                    </span>
                    <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                      {LISTING_CONDITIONS.map((c) => {
                        const active = condition === c;
                        return (
                          <button
                            key={c}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setCondition(c)}
                            className={`bk-control bk-hover-primary min-h-[42px] border px-2 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                              active
                                ? 'bk-active-primary'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1211] text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {c === 'Like New' ? 'Like New · Used Once' : c}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="sm:col-span-5">
                    <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Price Type
                    </span>
                    <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'negotiable', label: 'Negotiable' },
                          { id: 'fixed-price', label: 'Fixed Price' },
                        ] as const
                      ).map((opt) => {
                        const active = priceType === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setPriceType(opt.id)}
                            className={`bk-control bk-hover-accent min-h-[42px] border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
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
                </div>

                {/* 4. Description with 1-Tap Auto-Write */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      4. Description{' '}
                      <span className="font-normal text-slate-400">
                        (optional — leave blank to auto-write on submit)
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={handleAutoWriteDescription}
                      className="inline-flex items-center gap-1 text-xs font-semibold bk-primary-text hover:underline cursor-pointer"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      Auto-Write Description
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    maxLength={BLUEPRINT_LIMITS.DESCRIPTION_MAX}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Add extra notes, accessories, or tap 'Auto-Write Description' above..."
                    className="bk-control mt-1.5 w-full border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                </div>

                {/* Auto-Filled Compact Location Row */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1211] p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs text-slate-800 dark:text-slate-100 min-w-0">
                      <Globe className="h-3.5 w-3.5 bk-accent-text shrink-0" />
                      <span className="font-semibold">Location:</span>
                      <span className="truncate">
                        {villageName ? `${villageName}, ` : ''}
                        {cityName || activeCity.name}, {activeState.name}, {homeCountry.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowLocationEditor((v) => !v)}
                        className="text-xs font-semibold bk-primary-text hover:underline cursor-pointer"
                      >
                        {showLocationEditor ? 'Done' : 'Change Location'}
                      </button>
                      {mapsAllowed && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowLocationEditor(true);
                            setShowMapPicker((v) => !v);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold bk-primary-text hover:underline cursor-pointer"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          {showMapPicker ? 'Hide Pin' : 'Map Pin'}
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

                {/* Collapsible Optional Pro Features */}
                <div className="bk-control border border-slate-200 dark:border-slate-800 bg-[#F8F9F8] dark:bg-[#0B1211]">
                  <button
                    type="button"
                    onClick={() => setShowOptionalExtras((v) => !v)}
                    className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer min-h-[44px]"
                  >
                    <span>
                      {videoAllowed
                        ? 'Optional Pro Extras (Video Walkaround, Delivery/Meetup, Variants, AI Check)'
                        : 'Optional Pro Extras (Delivery/Meetup, Variants, AI Check)'}
                    </span>
                    {showOptionalExtras ? (
                      <ChevronUp className="h-4 w-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-500" />
                    )}
                  </button>

                  {showOptionalExtras && (
                    <div className="space-y-4 border-t border-slate-200 dark:border-slate-800 p-4">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                            Handover Option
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
                              Local Meetup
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
                            Variants / Sizes (comma-separated)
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
                          Add Photo URL
                        </button>
                      </div>

                      {videoAllowed && (
                        <div className="bk-control flex flex-wrap items-center justify-between gap-2 border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C1B] p-3">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                            <Film className="h-3.5 w-3.5 bk-accent-text" />
                            Short Video Walkaround (MP4/WebM ≤ 6MB)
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
                              AI Listing Check &amp; SEO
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
                            Run AI Check
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Quiet Quota Meter */}
            {user && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                <span>
                  {isAdmin ? 'Admin Unlimited' : effectivePlan.name} ·{' '}
                  <span className="font-mono-tabular">
                    {modeUsedCount}/{isAdmin || modeMaxCount < 0 ? 'Unlimited' : modeMaxCount}
                  </span>{' '}
                  {listingMode === 'store_product' ? 'COD Store items' : 'Ads posts'}
                </span>
                {quotaExhausted && (
                  <span className="font-semibold text-red-600 dark:text-red-400">
                    Plan limit reached — upgrade in Profile
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Footer Action Bar */}
          <div className="flex flex-wrap shrink-0 items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C1B] px-5 py-3.5 pb-safe">
            {flowMode === 'guided' && step === 1 ? (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="bk-control bk-hover-primary border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer min-h-[44px]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="bk-control bk-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold cursor-pointer min-h-[44px]"
                >
                  <span>Continue to Details</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                  {flowMode === 'guided' && (
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="bk-control bk-hover-primary inline-flex items-center gap-1 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer min-h-[40px]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Category
                    </button>
                  )}
                  <span className="hidden sm:inline">
                    {titleReady ? 'Title ✓' : 'Title'} · {priceReady ? 'Price ✓' : 'Price'} ·{' '}
                    {photoReady ? 'Photo ✓' : 'Photo'}
                    {formReady ? ' · Ready' : ''}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 ml-auto">
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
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
                    className="bk-control bk-btn-accent inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold disabled:opacity-60 cursor-pointer min-h-[44px] whitespace-nowrap shrink-0"
                  >
                    {(submitting || uploadingPhotos || uploadingVideo) && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    {uploadingPhotos || uploadingVideo
                      ? 'Uploading Media...'
                      : submitting
                      ? 'Publishing...'
                      : 'Publish Now'}
                  </button>
                </div>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
