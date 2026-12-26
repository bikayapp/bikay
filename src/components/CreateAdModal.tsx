import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Film,
  Flame,
  Gift,
  ImagePlus,
  Layers,
  LifeBuoy,
  Loader2,
  MapPin,
  Megaphone,
  Monitor,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Store,
  Tag,
  Upload,
  Video,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, OperationType } from '../lib/firebase';
import {
  compressAndUploadImage,
  isSupportedImageFile,
  isSupportedVideoFile,
  uploadMediaFile,
} from '../lib/imageUploader';
import { recordSupportBreadcrumb } from '../lib/supportDiagnostics';
import { toSafeExternalUrl, toSafeMediaUrl } from '../lib/urlSafety';
import { PRESET_LISTING_IMAGES } from '../data/catalogSeed';
import { formatCurrency } from '../data/localization';
import { ALL_WORLD_COUNTRIES } from '../data/worldLocations';
import { useBikay } from '../context/BikayContext';
import {
  AD_FORMAT_OPTIONS,
  AD_STANDARD_SIZES,
  type AdAnimationStyle,
  type AdBudgetTier,
  type AdFormat,
  type AdPlacement,
  type AdStandardSize,
  type AdStatus,
  type AdVerticalScope,
  type Advertisement,
  type BoostTier,
  type Listing,
  type Shop,
} from '../types/marketplace';

interface CreateAdModalProps {
  onClose: () => void;
  prefillListing?: Listing | null;
  prefillShop?: Shop | null;
  initialGoal?: 'boost' | 'campaign';
  editingAd?: Advertisement | null;
  duplicateFromAd?: Advertisement | null;
}

const BUDGET_PACKAGES: {
  id: AdBudgetTier;
  label: string;
  badge: string;
  reach: string;
  estViewsDay: string;
  suggestedDailyUsd: number;
  placement: AdPlacement;
  priority: number;
}[] = [
  {
    id: 'starter_boost',
    label: 'Starter Boost',
    badge: 'Best for 1 item',
    reach: '~1,500 local buyer views',
    estViewsDay: '~500+ views/day',
    suggestedDailyUsd: 5,
    placement: 'detail_banner',
    priority: 65,
  },
  {
    id: 'city_spotlight',
    label: 'City Spotlight',
    badge: 'Most Popular',
    reach: '~5,000 category feed views',
    estViewsDay: '~1,800+ views/day',
    suggestedDailyUsd: 15,
    placement: 'feed_spotlight',
    priority: 82,
  },
  {
    id: 'national_banner',
    label: 'National Hero / Takeover',
    badge: 'Max Reach',
    reach: '~25,000+ impressions & overlays',
    estViewsDay: '~8,500+ views/day',
    suggestedDailyUsd: 45,
    placement: 'top_banner',
    priority: 95,
  },
];

const SIMPLE_PLACEMENTS: {
  id: AdPlacement;
  label: string;
  hint: string;
}[] = [
  { id: 'feed_spotlight', label: 'Explore Feed', hint: 'Between top listings' },
  { id: 'top_banner', label: 'Hero Top Banner', hint: 'Top of Marketplace' },
  { id: 'detail_banner', label: 'Listing Detail', hint: 'High-intent buyers' },
  { id: 'popup_modal', label: 'Popup Spotlight', hint: 'Featured offer card' },
];

const ANIMATION_STYLES: { id: AdAnimationStyle; label: string }[] = [
  { id: 'pulse_glow', label: 'Pulse Glow' },
  { id: 'gradient_wave', label: 'Gradient Wave' },
  { id: 'spotlight_zoom', label: 'Spotlight Zoom' },
  { id: 'slide_marquee', label: 'Slide Motion' },
  { id: 'neon_border', label: 'Accent Border Glow' },
];

const ACCENT_COLORS = ['#0D4A47', '#FF5A36', '#1E3A8A', '#6D28D9', '#B45309'];
const CTA_PRESETS = ['View Listing', 'Shop Now', 'Order COD', 'Book Viewing', 'Message Seller', 'Claim Offer'];

interface CampaignTemplate {
  id: string;
  label: string;
  adFormat: AdFormat;
  placement: AdPlacement;
  targetVertical: AdVerticalScope;
  titlePrefix: string;
  tagline: string;
  ctaLabel: string;
  promoBadge: string;
  highlights: string[];
  accentColor: string;
}

const CAMPAIGN_TEMPLATES: CampaignTemplate[] = [
  {
    id: 'flash_deal',
    label: 'Flash Sale Offer',
    adFormat: 'picture',
    placement: 'top_banner',
    targetVertical: 'all',
    titlePrefix: 'Limited-Time Clearance: Save Up to 25%',
    tagline: 'Verified local stock ready for same-day pickup or Escrow-protected Cash on Delivery.',
    ctaLabel: 'Claim Offer',
    promoBadge: 'SAVE25',
    highlights: ['Same-Day Local Handover', 'Bikay Escrow Protected', 'Limited Quantity'],
    accentColor: '#FF5A36',
  },
  {
    id: 'verified_store',
    label: 'Storefront Launch',
    adFormat: 'product_ad',
    placement: 'feed_spotlight',
    targetVertical: 'products',
    titlePrefix: 'Shop Our Verified Store with Cash on Delivery',
    tagline: 'Direct store pricing with warranty, multi-item checkout, and tracked city delivery.',
    ctaLabel: 'Shop Now',
    promoBadge: 'FREE COD',
    highlights: ['Official COD Storefront', 'Buyer Escrow Protection', 'Fast City Dispatch'],
    accentColor: '#0D4A47',
  },
  {
    id: 'video_showcase',
    label: 'Video Walkaround',
    adFormat: 'video',
    placement: 'feed_spotlight',
    targetVertical: 'all',
    titlePrefix: 'Watch Full Live Condition Walkaround Video',
    tagline: 'Inspect real product details before booking delivery or safe-zone meetup.',
    ctaLabel: 'View Listing',
    promoBadge: 'VERIFIED VIDEO',
    highlights: ['HD Video Walkthrough', 'Honest Inspection', 'Direct Seller Chat'],
    accentColor: '#1E3A8A',
  },
  {
    id: 'real_estate',
    label: 'Property Open House',
    adFormat: 'classified_ad',
    placement: 'feed_spotlight',
    targetVertical: 'real_estate',
    titlePrefix: 'Prime Move-In Ready Property — Schedule Viewing',
    tagline: 'Exact map pin, verified floor specs, and direct owner walkthrough appointments.',
    ctaLabel: 'Book Viewing',
    promoBadge: 'ZERO BROKER FEE',
    highlights: ['Exact Map Location', 'Verified Ownership', 'Flexible Inspection Times'],
    accentColor: '#0D4A47',
  },
  {
    id: 'auto_deal',
    label: 'Auto Showroom',
    adFormat: 'animation',
    placement: 'top_banner',
    targetVertical: 'auto',
    titlePrefix: 'Inspected Showroom Vehicle — Ready for Test Drive',
    tagline: 'Complete service history, transparent pricing, and secure escrow handover.',
    ctaLabel: 'View Listing',
    promoBadge: 'CERTIFIED AUTO',
    highlights: ['Full Service Records', 'Test Drive Available', 'Escrow Handover'],
    accentColor: '#B45309',
  },
];

function msToDateInput(ms?: number): string {
  if (!ms || !Number.isFinite(ms)) return '';
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dateInputToMs(val: string, endOfDay = false): number | undefined {
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  const iso = endOfDay ? `${trimmed}T23:59:59` : `${trimmed}T00:00:00`;
  const parsed = new Date(iso).getTime();
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

const ALLOWED_AD_PLACEMENTS = new Set([
  'top_banner', 'feed_spotlight', 'in_feed_native', 'detail_banner',
  'detail_sidebar', 'footer_banner', 'popup_modal', 'full_page_interstitial', 'custom_slot',
]);
const ALLOWED_AD_SIZES = new Set([
  'responsive', '728x90', '970x250', '300x250', '336x280',
  '320x50', '320x100', '300x600', '160x600', 'popup_card', 'full_page_interstitial',
]);
const ALLOWED_AD_FORMATS = new Set([
  'picture', 'video', 'animation', 'text_post', 'product_ad', 'classified_ad', 'future_interactive',
]);
const ALLOWED_AD_ANIMATIONS = new Set([
  'pulse_glow', 'slide_marquee', 'gradient_wave', 'spotlight_zoom', 'neon_border',
]);
const ALLOWED_AD_KEYS = new Set([
  'id', 'ownerId', 'sponsorName', 'title', 'tagline', 'ctaLabel',
  'targetUrl', 'linkedListingId', 'imageUrl', 'videoUrl',
  'adFormat', 'adSize', 'animationStyle', 'textHighlights',
  'accentColor', 'skipAfterSec', 'spaceId', 'locationLabel',
  'promoBadge', 'targetCity', 'startsAtMs', 'endsAtMs', 'dailyBudgetUsd', 'moderationNote',
  'placement', 'targetVertical', 'countryCode', 'priority',
  'budgetTier', 'status', 'createdAt', 'updatedAt',
]);

function collectAdRuleFailures(payload: Record<string, unknown>, adId: string, isCreate: boolean): string[] {
  const fails: string[] = [];
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(adId)) fails.push('invalid:adId');
  for (const k of Object.keys(payload)) {
    if (!ALLOWED_AD_KEYS.has(k)) fails.push(`extraKey:${k}`);
  }
  if (isCreate) {
    for (const req of ['id', 'ownerId', 'sponsorName', 'title', 'tagline', 'ctaLabel', 'placement', 'targetVertical', 'countryCode', 'priority', 'budgetTier', 'status', 'createdAt', 'updatedAt']) {
      if (!(req in payload)) fails.push(`missing:${req}`);
    }
  }
  if (typeof payload.sponsorName !== 'string' || payload.sponsorName.length < 1 || payload.sponsorName.length > 80) fails.push('invalid:sponsorName');
  if (typeof payload.title !== 'string' || payload.title.length < 3 || payload.title.length > 100) fails.push('invalid:title');
  if (typeof payload.tagline !== 'string' || payload.tagline.length < 5 || payload.tagline.length > 220) fails.push('invalid:tagline');
  if (typeof payload.ctaLabel !== 'string' || payload.ctaLabel.length < 2 || payload.ctaLabel.length > 32) fails.push('invalid:ctaLabel');
  if (!ALLOWED_AD_PLACEMENTS.has(String(payload.placement))) fails.push('invalid:placement');
  if (!['all', 'products', 'real_estate', 'auto'].includes(String(payload.targetVertical))) fails.push('invalid:targetVertical');
  if ('adFormat' in payload && !ALLOWED_AD_FORMATS.has(String(payload.adFormat))) fails.push('invalid:adFormat');
  if ('adSize' in payload && !ALLOWED_AD_SIZES.has(String(payload.adSize))) fails.push('invalid:adSize');
  if ('animationStyle' in payload && !ALLOWED_AD_ANIMATIONS.has(String(payload.animationStyle))) fails.push('invalid:animationStyle');
  if ('textHighlights' in payload && (!Array.isArray(payload.textHighlights) || payload.textHighlights.length > 5 || payload.textHighlights.some((h) => typeof h !== 'string' || h.length > 80))) fails.push('invalid:textHighlights');
  if ('targetUrl' in payload && (typeof payload.targetUrl !== 'string' || payload.targetUrl.length > 300)) fails.push('invalid:targetUrl');
  if ('linkedListingId' in payload && (typeof payload.linkedListingId !== 'string' || payload.linkedListingId.length > 128)) fails.push('invalid:linkedListingId');
  if ('imageUrl' in payload && (typeof payload.imageUrl !== 'string' || payload.imageUrl.length > 500)) fails.push('invalid:imageUrl');
  if ('videoUrl' in payload && (typeof payload.videoUrl !== 'string' || payload.videoUrl.length > 500)) fails.push('invalid:videoUrl');
  if ('accentColor' in payload && (typeof payload.accentColor !== 'string' || payload.accentColor.length > 24)) fails.push('invalid:accentColor');
  if ('skipAfterSec' in payload && (typeof payload.skipAfterSec !== 'number' || !Number.isFinite(payload.skipAfterSec) || payload.skipAfterSec < 0 || payload.skipAfterSec > 30)) fails.push('invalid:skipAfterSec');
  if ('spaceId' in payload && (typeof payload.spaceId !== 'string' || payload.spaceId.length > 128)) fails.push('invalid:spaceId');
  if ('locationLabel' in payload && (typeof payload.locationLabel !== 'string' || payload.locationLabel.length > 80)) fails.push('invalid:locationLabel');
  if ('promoBadge' in payload && (typeof payload.promoBadge !== 'string' || payload.promoBadge.length > 36)) fails.push('invalid:promoBadge');
  if ('targetCity' in payload && (typeof payload.targetCity !== 'string' || payload.targetCity.length > 80)) fails.push('invalid:targetCity');
  if ('dailyBudgetUsd' in payload && (typeof payload.dailyBudgetUsd !== 'number' || !Number.isFinite(payload.dailyBudgetUsd) || payload.dailyBudgetUsd < 0 || payload.dailyBudgetUsd > 100000)) fails.push('invalid:dailyBudgetUsd');
  if ('moderationNote' in payload && (typeof payload.moderationNote !== 'string' || payload.moderationNote.length > 240)) fails.push('invalid:moderationNote');
  if ('countryCode' in payload && !(payload.countryCode === 'GLOBAL' || (typeof payload.countryCode === 'string' && /^[A-Z]{2}$/.test(payload.countryCode)))) fails.push('invalid:countryCode');
  if ('priority' in payload && (typeof payload.priority !== 'number' || !Number.isFinite(payload.priority) || payload.priority < 1 || payload.priority > 100)) fails.push('invalid:priority');
  if ('budgetTier' in payload && !['starter_boost', 'city_spotlight', 'national_banner'].includes(String(payload.budgetTier))) fails.push('invalid:budgetTier');
  if ('status' in payload && !['pending_review', 'active', 'paused', 'rejected', 'ended'].includes(String(payload.status))) fails.push('invalid:status');
  if ('startsAtMs' in payload && 'endsAtMs' in payload && Number(payload.endsAtMs) < Number(payload.startsAtMs)) fails.push('invalid:dateRange');
  return fails;
}

/**
 * Easy-to-Pro Boost & Sponsored Campaign Builder:
 * Defaults to a clean 3-Step Quick Boost workflow with visual listing picker,
 * instant package & reach estimation, and collapsible Pro Studio options.
 */
export const CreateAdModal: React.FC<CreateAdModalProps> = ({
  onClose,
  prefillListing,
  prefillShop,
  initialGoal,
  editingAd,
  duplicateFromAd,
}) => {
  const {
    user,
    userPublic,
    isAdmin,
    homeCountry,
    currency,
    myListings,
    myShops,
    wallet,
    isWalletEnabled,
    adSpaces,
    boostListingWithPackage,
    openAuthModal,
    openSupportCenter,
    isFeatureEnabled,
    showToast,
  } = useBikay();

  const selfServeAdsEnabled = isFeatureEnabled('self_serve_ad_campaigns');
  const videoMediaEnabled = isFeatureEnabled('video_media_uploads');
  const realEstateEnabled = isFeatureEnabled('real_estate_hub');
  const autoEnabled = isFeatureEnabled('auto_vehicles_hub');
  const supportEnabled = isFeatureEnabled('support_help_center');
  const canSubmitCampaign = selfServeAdsEnabled || isAdmin;

  const seedSource = editingAd || duplicateFromAd || null;

  const [goalMode, setGoalMode] = useState<'campaign' | 'boost'>(
    seedSource || prefillShop ? 'campaign' : initialGoal || 'campaign'
  );
  const [selectedBoostListingId, setSelectedBoostListingId] = useState<string>(
    prefillListing?.id || myListings.find((l) => l.status === 'active')?.id || ''
  );
  const [selectedBoostTier, setSelectedBoostTier] = useState<Exclude<BoostTier, 'none'> | 'free_48h'>(
    !userPublic?.freeFirstBoostUsed ? 'free_48h' : 'featured_7d'
  );
  const [payBoostWithWallet, setPayBoostWithWallet] = useState<boolean>(false);
  const [selectedShopId, setSelectedShopId] = useState<string>(prefillShop?.id || '');

  const [builderMode, setBuilderMode] = useState<'quick' | 'studio'>(
    isAdmin || Boolean(seedSource?.spaceId) ? 'studio' : 'quick'
  );
  const [showMoreOptions, setShowMoreOptions] = useState(
    Boolean(
      seedSource?.promoBadge ||
        seedSource?.startsAtMs ||
        seedSource?.videoUrl ||
        seedSource?.textHighlights?.length ||
        prefillShop
    )
  );

  const [sponsorName, setSponsorName] = useState(
    seedSource?.sponsorName ||
      prefillShop?.shopName ||
      userPublic?.storeName ||
      userPublic?.displayName ||
      user?.displayName ||
      ''
  );
  const [title, setTitle] = useState(
    editingAd
      ? editingAd.title
      : duplicateFromAd
      ? `${duplicateFromAd.title.slice(0, 92)} (Copy)`
      : prefillShop
      ? `Shop ${prefillShop.shopName} (@${prefillShop.shopUsername}) — ${prefillShop.category}`.slice(0, 100)
      : prefillListing
      ? `Featured: ${prefillListing.title.slice(0, 88)}`
      : ''
  );
  const [tagline, setTagline] = useState(
    seedSource?.tagline ||
      (prefillShop
        ? `${prefillShop.tagline || prefillShop.description || `Explore ${prefillShop.category} products in ${prefillShop.city || homeCountry.name}.`} ${prefillShop.codEnabled ? 'Cash on Delivery & Escrow Protection.' : 'Direct Bikay Storefront.'}`.slice(
            0,
            220
          )
        : prefillListing
        ? `${prefillListing.category} in ${prefillListing.city}, ${prefillListing.state} — Verified local handover & Bikay Escrow protection.`
        : '')
  );
  const [ctaLabel, setCtaLabel] = useState(
    seedSource?.ctaLabel ||
      (prefillShop
        ? 'Explore Shop'
        : prefillListing
        ? prefillListing.codAvailable
          ? 'Order COD'
          : 'View Listing'
        : 'Shop Now')
  );
  const [budgetTier, setBudgetTier] = useState<AdBudgetTier>(
    seedSource?.budgetTier || 'city_spotlight'
  );
  const [dailyBudgetUsd, setDailyBudgetUsd] = useState<string>(
    typeof seedSource?.dailyBudgetUsd === 'number' ? String(seedSource.dailyBudgetUsd) : '15'
  );
  const [adFormat, setAdFormat] = useState<AdFormat>(
    seedSource?.adFormat ||
      (prefillShop || prefillListing?.listingMode === 'store_product'
        ? 'product_ad'
        : prefillListing
        ? 'classified_ad'
        : 'picture')
  );
  const [adSize, setAdSize] = useState<AdStandardSize>(seedSource?.adSize || 'responsive');
  const [spaceId, setSpaceId] = useState<string>(seedSource?.spaceId || '');
  const [placement, setPlacement] = useState<AdPlacement>(
    seedSource?.placement || 'feed_spotlight'
  );
  const [targetVertical, setTargetVertical] = useState<AdVerticalScope>(
    seedSource?.targetVertical || (prefillShop ? 'products' : prefillListing?.vertical || 'all')
  );
  const [countryCode, setCountryCode] = useState<string>(
    seedSource?.countryCode || prefillShop?.countryCode || homeCountry.code
  );
  const [targetCity, setTargetCity] = useState<string>(
    seedSource?.targetCity || prefillShop?.city || prefillListing?.city || userPublic?.city || ''
  );
  const [linkedListingId, setLinkedListingId] = useState<string>(
    seedSource?.linkedListingId || prefillListing?.id || ''
  );
  const [targetUrl, setTargetUrl] = useState<string>(
    seedSource?.targetUrl ||
      (prefillShop ? `/?shop=${encodeURIComponent(prefillShop.shopUsername)}` : '')
  );
  const [imageUrl, setImageUrl] = useState<string>(
    seedSource?.imageUrl || prefillShop?.coverUrl || prefillShop?.logoUrl || prefillListing?.imageUrls[0] || ''
  );
  const [videoUrl, setVideoUrl] = useState<string>(
    seedSource?.videoUrl || prefillListing?.videoUrl || ''
  );
  const [animationStyle, setAnimationStyle] = useState<AdAnimationStyle>(
    seedSource?.animationStyle || 'pulse_glow'
  );
  const [highlightsText, setHighlightsText] = useState<string>(
    seedSource?.textHighlights?.join('\n') || ''
  );
  const [promoBadge, setPromoBadge] = useState<string>(seedSource?.promoBadge || '');
  const [accentColor, setAccentColor] = useState<string>(seedSource?.accentColor || '#0D4A47');
  const [skipAfterSec, setSkipAfterSec] = useState<number>(seedSource?.skipAfterSec ?? 5);
  const [locationLabel, setLocationLabel] = useState<string>(
    seedSource?.locationLabel ||
      (prefillListing
        ? `${prefillListing.city}, ${prefillListing.state}`
        : userPublic?.city
        ? `${userPublic.city}, ${homeCountry.name}`
        : `${homeCountry.name} Market`)
  );
  const [startDate, setStartDate] = useState<string>(
    editingAd ? msToDateInput(editingAd.startsAtMs) : ''
  );
  const [endDate, setEndDate] = useState<string>(
    editingAd ? msToDateInput(editingAd.endsAtMs) : ''
  );
  const [status, setStatus] = useState<AdStatus>(
    editingAd?.status || (isAdmin ? 'active' : 'pending_review')
  );
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!seedSource && !sponsorName && (userPublic?.displayName || user?.displayName)) {
      setSponsorName(
        (userPublic?.storeName || userPublic?.displayName || user?.displayName || '').slice(0, 80)
      );
    }
  }, [seedSource, sponsorName, userPublic?.storeName, userPublic?.displayName, user?.displayName]);

  const activeListingsForPromo = useMemo(
    () => myListings.filter((l) => l.status !== 'archived' && l.status !== 'sold').slice(0, 14),
    [myListings]
  );

  const parsedHighlights = useMemo(
    () =>
      highlightsText
        .split(/[\n,]/)
        .map((s) => s.trim().slice(0, 80))
        .filter(Boolean)
        .slice(0, 5),
    [highlightsText]
  );

  const isOverlayPlacement =
    placement === 'popup_modal' ||
    placement === 'full_page_interstitial' ||
    adSize === 'popup_card' ||
    adSize === 'full_page_interstitial';

  const selectedPackage = useMemo(
    () => BUDGET_PACKAGES.find((p) => p.id === budgetTier) || BUDGET_PACKAGES[1],
    [budgetTier]
  );

  const campaignScheduleSummary = useMemo(() => {
    const startMs = dateInputToMs(startDate, false);
    const endMs = dateInputToMs(endDate, true);
    const daily = Math.max(0, Number(dailyBudgetUsd) || 0);
    if (startMs && endMs && endMs >= startMs) {
      const days = Math.max(1, Math.ceil((endMs - startMs) / (24 * 60 * 60 * 1000)));
      return {
        days,
        totalUsd: Math.round(days * daily * 100) / 100,
        daily,
      };
    }
    return { days: null as number | null, totalUsd: null as number | null, daily };
  }, [startDate, endDate, dailyBudgetUsd]);

  const campaignStepReady = {
    target: Boolean(linkedListingId || selectedShopId || sponsorName.trim()),
    reach: Boolean(budgetTier && placement),
    creative: sponsorName.trim().length >= 1 && title.trim().length >= 3 && tagline.trim().length >= 5,
  };
  const safePreviewImageUrl = toSafeMediaUrl(imageUrl) || '';
  const safePreviewVideoUrl = toSafeMediaUrl(videoUrl) || '';

  const applyTemplate = (tpl: CampaignTemplate) => {
    setAdFormat(tpl.adFormat);
    setPlacement(tpl.placement);
    setTargetVertical(tpl.targetVertical);
    setTitle(tpl.titlePrefix);
    setTagline(tpl.tagline);
    setCtaLabel(tpl.ctaLabel);
    setPromoBadge(tpl.promoBadge);
    setHighlightsText(tpl.highlights.join('\n'));
    setAccentColor(tpl.accentColor);
    showToast(`Applied "${tpl.label}" template`);
  };

  const syncFromListing = (listingId: string, forceOverwrite = false) => {
    const found = myListings.find((l) => l.id === listingId);
    if (!found) return;
    setSelectedShopId('');
    setTargetUrl('');
    setLinkedListingId(found.id);
    setTargetVertical(found.vertical);
    setTargetCity(found.city);
    setLocationLabel(`${found.city}, ${found.state}`);
    if (forceOverwrite || !title.trim() || title.startsWith('Featured:')) {
      setTitle(`Featured: ${found.title.slice(0, 88)}`);
    }
    if (forceOverwrite || !tagline.trim() || tagline.includes('Verified local handover & Bikay Escrow protection')) {
      setTagline(
        `${found.category} in ${found.city}, ${found.state} — Verified local handover & Bikay Escrow protection.`.slice(
          0,
          220
        )
      );
    }
    if ((forceOverwrite || !imageUrl.trim()) && found.imageUrls[0]) {
      setImageUrl(found.imageUrls[0]);
    }
    if ((forceOverwrite || !videoUrl.trim()) && found.videoUrl) {
      setVideoUrl(found.videoUrl);
    }
    if (!seedSource) {
      setAdFormat(found.listingMode === 'store_product' ? 'product_ad' : 'classified_ad');
      setCtaLabel(found.codAvailable ? 'Order COD' : 'View Listing');
    }
  };

  const syncFromShop = (shop: Shop) => {
    setSelectedShopId(shop.id);
    setLinkedListingId('');
    setSponsorName(shop.shopName.slice(0, 80));
    setTargetUrl(`/?shop=${encodeURIComponent(shop.shopUsername)}`);
    setTargetVertical('products');
    setTargetCity(shop.city || userPublic?.city || '');
    setLocationLabel(`${shop.city || homeCountry.name} · @${shop.shopUsername}`.slice(0, 80));
    setTitle(`Shop ${shop.shopName} (@${shop.shopUsername}) — ${shop.category}`.slice(0, 100));
    setTagline(
      `${shop.tagline || shop.description || `Explore ${shop.category} products in ${shop.city || homeCountry.name}.`} ${
        shop.codEnabled ? 'Cash on Delivery & Escrow Protection.' : 'Direct Bikay Storefront.'
      }`.slice(0, 220)
    );
    if (shop.coverUrl || shop.logoUrl) {
      setImageUrl((shop.coverUrl || shop.logoUrl || '').slice(0, 500));
    }
    setAdFormat('product_ad');
    setCtaLabel('Explore Shop');
    setShowMoreOptions(true);
    showToast(`Pre-filled Sponsored Ad for @${shop.shopUsername}`);
  };

  const handleSmartAutoWrite = () => {
    const selectedListing = myListings.find((l) => l.id === linkedListingId);
    const selectedShop = myShops.find((s) => s.id === selectedShopId);
    if (selectedListing) {
      setTitle(`${selectedListing.title.slice(0, 68)} — Best Deal in ${selectedListing.city}`.slice(0, 100));
      setTagline(
        `${selectedListing.category} at ${formatCurrency(selectedListing.price, selectedListing.currency, currency)}. Verified seller in ${selectedListing.city} with ${
          selectedListing.codAvailable ? 'Cash on Delivery & Bikay Escrow.' : 'Escrow Buyer Protection.'
        }`.slice(0, 220)
      );
      setHighlightsText(
        [
          selectedListing.codAvailable ? 'Cash on Delivery Available' : 'Escrow Buyer Protection',
          `Fast Meetup in ${selectedListing.city}`,
          selectedListing.condition === 'New' ? 'Brand New Condition' : 'Verified Condition',
        ].join('\n')
      );
      if (!promoBadge.trim()) setPromoBadge(selectedListing.codAvailable ? 'COD READY' : 'TOP DEAL');
      showToast('Smart Ad Copy generated from your listing');
      return;
    }
    if (selectedShop) {
      setTitle(`Visit ${selectedShop.shopName} (@${selectedShop.shopUsername}) Official Shop`.slice(0, 100));
      setTagline(
        `Browse fresh ${selectedShop.category} arrivals & short product videos in ${selectedShop.city || homeCountry.name}. ${
          selectedShop.codEnabled ? 'Same-city COD & Escrow.' : 'Protected Checkout.'
        }`.slice(0, 220)
      );
      setHighlightsText(
        [
          `Verified Shop @${selectedShop.shopUsername}`,
          selectedShop.localDeliveryFee === 0 ? 'Free Local Delivery' : 'Tracked City Delivery',
          'Direct Shop Chat & Deals',
        ].join('\n')
      );
      if (!promoBadge.trim()) setPromoBadge('OFFICIAL SHOP');
      showToast('Smart Ad Copy generated from your shop');
      return;
    }
    const cleanBrand = sponsorName.trim() || userPublic?.displayName || 'Verified Seller';
    const cleanCity = targetCity.trim() || userPublic?.city || homeCountry.name;
    setTitle(`${cleanBrand} — Featured Deals & Verified Products in ${cleanCity}`.slice(0, 100));
    setTagline(
      `Direct local offers from ${cleanBrand} in ${cleanCity}. Fast replies, verified listing quality, and safe Bikay Escrow protection.`.slice(
        0,
        220
      )
    );
    setHighlightsText(['Verified Local Seller', 'Bikay Escrow Protected', `Fast Support in ${cleanCity}`].join('\n'));
    showToast('Smart Ad Copy generated');
  };

  const BOOST_TIERS: {
    id: Exclude<BoostTier, 'none'> | 'free_48h';
    label: string;
    priceUsd: number;
    days: number;
    badge: string;
    desc: string;
  }[] = [
    ...(!userPublic?.freeFirstBoostUsed
      ? [
          {
            id: 'free_48h' as const,
            label: 'Free 48h Urgent Gift',
            priceUsd: 0,
            days: 2,
            badge: 'Free Gift',
            desc: 'Instant Urgent pin for 48 hours at $0',
          },
        ]
      : []),
    {
      id: 'urgent',
      label: 'Urgent · 2 Days',
      priceUsd: 2,
      days: 2,
      badge: 'Fast Sale',
      desc: 'Urgent tag + priority local sorting for 48h',
    },
    {
      id: 'featured_7d',
      label: 'Featured · 7 Days',
      priceUsd: 5,
      days: 7,
      badge: 'Most Popular',
      desc: 'Featured rank boost across search & category feeds',
    },
    {
      id: 'spotlight_30d',
      label: 'Spotlight · 30 Days',
      priceUsd: 12,
      days: 30,
      badge: 'Max Reach',
      desc: 'Highest search weight + Spotlight showcase for 30 days',
    },
  ];

  const handleActivateDirectBoost = async () => {
    setFormError(null);
    const activeTarget = activeListingsForPromo.find((l) => l.id === selectedBoostListingId);
    if (!activeTarget) {
      setFormError('Select an active listing or shop product to boost.');
      return;
    }
    const chosenTier = BOOST_TIERS.find((t) => t.id === selectedBoostTier) || BOOST_TIERS[0];
    setSubmitting(true);
    try {
      const ok = await boostListingWithPackage({
        listing: activeTarget,
        tier: chosenTier.id,
        amountUsd: chosenTier.priceUsd,
        days: chosenTier.days,
        payWithWallet: chosenTier.priceUsd > 0 && payBoostWithWallet,
      });
      if (ok) {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const applyPresetDuration = (days: number) => {
    const start = new Date();
    const end = new Date(start.getTime() + Math.max(0, days - 1) * 24 * 60 * 60 * 1000);
    setStartDate(msToDateInput(start.getTime()));
    setEndDate(msToDateInput(end.getTime()));
  };

  const handleSelectSpace = (nextSpaceId: string) => {
    setSpaceId(nextSpaceId);
    const chosen = adSpaces.find((s) => s.id === nextSpaceId);
    if (chosen) {
      setPlacement(chosen.placement);
      setAdSize(chosen.adSize);
      if (chosen.skipAfterSec > 0) {
        setSkipAfterSec(chosen.skipAfterSec);
      }
      if (chosen.allowedFormats.length > 0 && !chosen.allowedFormats.includes(adFormat)) {
        setAdFormat(chosen.allowedFormats[0]);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!user || !user.emailVerified) {
      openAuthModal('login');
      return;
    }

    if (uploadingImage || uploadingVideo) {
      setFormError('Please wait for your banner image or video upload to finish first.');
      return;
    }

    if (!canSubmitCampaign) {
      setFormError('Self-serve ad campaigns are currently paused in your country.');
      return;
    }

    const cleanSponsor = sponsorName.trim().slice(0, 80);
    const cleanTitle = title.trim().slice(0, 100);
    const cleanTagline = tagline.trim().slice(0, 220);
    const rawCta = ctaLabel.trim().slice(0, 32);
    const cleanCta = rawCta.length >= 2 ? rawCta : 'Explore';

    if (cleanSponsor.length < 1 || cleanTitle.length < 3 || cleanTagline.length < 5) {
      const msg = 'Enter sponsor name, headline (3+ chars), and description (5+ chars).';
      setFormError(msg);
      showToast(msg);
      return;
    }

    const startsAtMs = dateInputToMs(startDate, false);
    const endsAtMs = dateInputToMs(endDate, true);
    if (startsAtMs && endsAtMs && endsAtMs < startsAtMs) {
      const msg = 'Campaign end date must be on or after the start date.';
      setFormError(msg);
      showToast(msg);
      return;
    }

    const trimmedTargetUrl = targetUrl.trim();
    const trimmedImageUrl = imageUrl.trim();
    const trimmedVideoUrl = videoUrl.trim();

    const safeTargetUrl = trimmedTargetUrl ? toSafeExternalUrl(trimmedTargetUrl) : undefined;
    if (trimmedTargetUrl && !safeTargetUrl) {
      const msg = 'Destination link must start with https://, http://, or /';
      setFormError(msg);
      showToast(msg);
      return;
    }
    const safeImageUrl = trimmedImageUrl ? toSafeMediaUrl(trimmedImageUrl) : undefined;
    if (trimmedImageUrl && !safeImageUrl) {
      const msg = 'Banner image URL must start with https://, http://, or /';
      setFormError(msg);
      showToast(msg);
      return;
    }
    const safeVideoUrl = trimmedVideoUrl ? toSafeMediaUrl(trimmedVideoUrl) : undefined;
    if (trimmedVideoUrl && !safeVideoUrl) {
      const msg = 'Video URL must start with https://, http://, or /';
      setFormError(msg);
      showToast(msg);
      return;
    }

    const parsedDailyBudget = Number(dailyBudgetUsd);
    const safeDailyBudget =
      Number.isFinite(parsedDailyBudget) && parsedDailyBudget >= 0
        ? Math.min(100000, Math.round(parsedDailyBudget * 100) / 100)
        : undefined;

    const adId = editingAd?.id || `ad_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const resolvedStatus: AdStatus = isAdmin
      ? status
      : editingAd?.status === 'active'
      ? 'active'
      : 'pending_review';
    const resolvedCountry = isAdmin ? countryCode : homeCountry.code;

    setSubmitting(true);
    let lastAdPayloadForDiag: Record<string, unknown> | null = null;
    try {
      const currentAuth = auth.currentUser;
      if (!currentAuth) {
        setFormError('Your login session expired. Please sign in again to launch your ad.');
        showToast('Please sign in again.');
        return;
      }

      const payload: Record<string, unknown> = {
        sponsorName: cleanSponsor,
        title: cleanTitle,
        tagline: cleanTagline,
        ctaLabel: cleanCta,
        adFormat,
        adSize,
        animationStyle,
        textHighlights: parsedHighlights,
        accentColor,
        skipAfterSec: isOverlayPlacement
          ? Math.max(0, Math.min(30, Number(skipAfterSec) || 0))
          : 0,
        placement,
        targetVertical,
        status: resolvedStatus,
        updatedAt: serverTimestamp(),
      };

      if (safeTargetUrl) payload.targetUrl = safeTargetUrl.slice(0, 300);
      if (linkedListingId.trim()) payload.linkedListingId = linkedListingId.trim().slice(0, 128);
      if (safeImageUrl) payload.imageUrl = safeImageUrl.slice(0, 500);
      if (safeVideoUrl) payload.videoUrl = safeVideoUrl.slice(0, 500);
      if (spaceId.trim()) payload.spaceId = spaceId.trim().slice(0, 128);
      if (locationLabel.trim()) payload.locationLabel = locationLabel.trim().slice(0, 80);
      if (promoBadge.trim()) payload.promoBadge = promoBadge.trim().slice(0, 36);
      if (targetCity.trim()) payload.targetCity = targetCity.trim().slice(0, 80);
      if (typeof startsAtMs === 'number') payload.startsAtMs = startsAtMs;
      if (typeof endsAtMs === 'number') payload.endsAtMs = endsAtMs;
      if (typeof safeDailyBudget === 'number') payload.dailyBudgetUsd = safeDailyBudget;

      if (editingAd) {
        if (isAdmin) {
          payload.countryCode = resolvedCountry;
          payload.priority = selectedPackage.priority;
          payload.budgetTier = budgetTier;
        }
        lastAdPayloadForDiag = payload;
        const preflightFails = collectAdRuleFailures(payload, adId, false);
        if (preflightFails.length > 0) {
          setFormError(`Please check ad details (${preflightFails.slice(0, 3).join(', ')}).`);
          return;
        }
        try {
          await updateDoc(doc(db, 'advertisements', adId), payload);
        } catch (writeErr) {
          if ((writeErr as { code?: string })?.code === 'permission-denied') {
            await currentAuth.getIdToken(true);
            await updateDoc(doc(db, 'advertisements', adId), payload);
          } else {
            throw writeErr;
          }
        }
        showToast(
          !isAdmin && (editingAd.status === 'rejected' || editingAd.status === 'ended')
            ? 'Campaign updated and resubmitted for review!'
            : 'Advertisement campaign updated'
        );
      } else {
        const createPayload: Record<string, unknown> = {
          ...payload,
          id: adId,
          ownerId: user.uid,
          countryCode: resolvedCountry,
          priority: selectedPackage.priority,
          budgetTier,
          createdAt: serverTimestamp(),
        };
        lastAdPayloadForDiag = createPayload;
        const preflightFails = collectAdRuleFailures(createPayload, adId, true);
        if (preflightFails.length > 0) {
          setFormError(`Please check ad details (${preflightFails.slice(0, 3).join(', ')}).`);
          return;
        }
        try {
          await setDoc(doc(db, 'advertisements', adId), createPayload);
        } catch (writeErr) {
          if ((writeErr as { code?: string })?.code === 'permission-denied') {
            await currentAuth.getIdToken(true);
            await setDoc(doc(db, 'advertisements', adId), createPayload);
          } else {
            throw writeErr;
          }
        }
        showToast(
          isAdmin
            ? 'Sponsored campaign published live!'
            : duplicateFromAd
            ? 'Duplicated campaign submitted for review!'
            : 'Boost ad submitted for quick review!'
        );
      }
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save advertisement campaign';
      const errCode = (err as { code?: string })?.code || 'unknown';
      const localFails = lastAdPayloadForDiag
        ? collectAdRuleFailures(lastAdPayloadForDiag, adId, !editingAd)
        : [];
      const currentAuth = auth.currentUser;
      let tokVer = 'na';
      let hasEmail = 'na';
      if (currentAuth && errCode === 'permission-denied') {
        try {
          const tok = await currentAuth.getIdTokenResult(false);
          tokVer = String(Boolean(tok.claims.email_verified));
          hasEmail = String(Boolean(tok.claims.email));
        } catch {
          tokVer = 'err';
        }
      }
      const diagSummary = [
        `code=${errCode}`,
        `authMatch=${currentAuth?.uid === user?.uid}`,
        `verified=${currentAuth?.emailVerified ?? false}`,
        `tokVer=${tokVer}`,
        `hasEmail=${hasEmail}`,
        `country=${resolvedCountry}`,
        `ruleFails=${localFails.length > 0 ? localFails.slice(0, 3).join('|') : 'none'}`,
      ].join(', ');
      recordSupportBreadcrumb('ad_campaign_submit', msg);
      console.error('Ad campaign error:', {
        operation: editingAd ? OperationType.UPDATE : OperationType.CREATE,
        path: `advertisements/${adId}`,
        code: errCode,
        authMatch: currentAuth?.uid === user?.uid,
        verified: currentAuth?.emailVerified ?? false,
        tokVer,
        hasEmail,
        countryCode: resolvedCountry,
        prevStatus: editingAd?.status || null,
        nextStatus: resolvedStatus,
        localRuleFails: localFails,
        error: msg,
      });
      setFormError(errCode === 'permission-denied' ? `${msg} [${diagSummary}]` : msg);
      showToast('Could not submit ad campaign — check the red error message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create or edit advertisement boost"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[100dvh] sm:h-auto sm:max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C1B] shadow-2xl"
      >
        {/* Fixed Header + Easy vs Pro Studio Mode Switcher */}
        <div className="shrink-0 z-10 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#121C1B]/95 backdrop-blur-md px-4 sm:px-5 py-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={onClose}
                aria-label="Back"
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 sm:hidden cursor-pointer shrink-0"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              <Megaphone className="h-5 w-5 text-[#FF5A36] shrink-0" />
              <div className="min-w-0">
                <h2 className="truncate font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  {editingAd
                    ? 'Edit Banner Ad'
                    : duplicateFromAd
                    ? 'Duplicate Banner Ad'
                    : 'Promote & Boost'}
                </h2>
                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {isAdmin
                    ? 'Instant publishing & slot targeting'
                    : `Get more buyers across ${homeCountry.name}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {goalMode === 'campaign' && (
                <div className="hidden sm:inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8F9F8] dark:bg-[#0B1211] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setBuilderMode('quick')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold whitespace-nowrap cursor-pointer ${
                      builderMode === 'quick'
                        ? 'bg-[#0D4A47] text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Zap className="h-3 w-3" />
                    Simple
                  </button>
                  <button
                    type="button"
                    onClick={() => setBuilderMode('studio')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold whitespace-nowrap cursor-pointer ${
                      builderMode === 'studio'
                        ? 'bg-[#0D4A47] text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    Advanced
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="Close ad builder"
                className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Goal Mode Bar: Boost a Listing vs Banner Ad */}
          {!seedSource && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setGoalMode('boost')}
                className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                  goalMode === 'boost'
                    ? 'border-[#FF5A36] bg-[#FF5A36]/10 dark:bg-[#FF5A36]/15'
                    : 'border-slate-200 dark:border-slate-700 bg-[#F8F9F8] dark:bg-[#0B1211]'
                }`}
              >
                <Flame className="h-4 w-4 text-[#FF5A36] shrink-0" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                    Boost a Listing
                  </p>
                  <p className="hidden sm:block truncate text-[10px] text-slate-500 dark:text-slate-400">
                    Push your existing post to the top
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setGoalMode('campaign')}
                className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                  goalMode === 'campaign'
                    ? 'border-[#0D4A47] dark:border-emerald-400 bg-[#0D4A47]/10 dark:bg-emerald-950/30'
                    : 'border-slate-200 dark:border-slate-700 bg-[#F8F9F8] dark:bg-[#0B1211]'
                }`}
              >
                <Megaphone className="h-4 w-4 text-[#0D4A47] dark:text-emerald-300 shrink-0" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                    Banner Ad
                  </p>
                  <p className="hidden sm:block truncate text-[10px] text-slate-500 dark:text-slate-400">
                    Show a featured ad for a shop or link
                  </p>
                </div>
              </button>
            </div>
          )}

          {/* Compact Step Readiness Strip + Mobile Mode Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
              {goalMode === 'boost' && !seedSource ? (
                <>
                  <span
                    className={`inline-flex items-center gap-1 ${
                      selectedBoostListingId
                        ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <span>1. Item</span>
                    {selectedBoostListingId && <Check className="h-3 w-3 shrink-0" />}
                  </span>
                  <span className="text-slate-300 dark:text-slate-600">·</span>
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-semibold">
                    <span>2. Boost Tier</span>
                    <Check className="h-3 w-3 shrink-0" />
                  </span>
                </>
              ) : (
                <>
                  <span
                    className={`inline-flex items-center gap-1 ${
                      campaignStepReady.target
                        ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <span>1. Target</span>
                    {campaignStepReady.target && <Check className="h-3 w-3 shrink-0" />}
                  </span>
                  <span className="text-slate-300 dark:text-slate-600">·</span>
                  <span
                    className={`inline-flex items-center gap-1 ${
                      campaignStepReady.reach
                        ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <span>2. Package</span>
                    {campaignStepReady.reach && <Check className="h-3 w-3 shrink-0" />}
                  </span>
                  <span className="text-slate-300 dark:text-slate-600">·</span>
                  <span
                    className={`inline-flex items-center gap-1 ${
                      campaignStepReady.creative
                        ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <span>3. Copy &amp; Preview</span>
                    {campaignStepReady.creative && <Check className="h-3 w-3 shrink-0" />}
                  </span>
                </>
              )}
            </div>

            {goalMode === 'campaign' && (
              <div className="flex sm:hidden items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8F9F8] dark:bg-[#0B1211] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setBuilderMode('quick')}
                  className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 font-semibold cursor-pointer ${
                    builderMode === 'quick'
                      ? 'bg-[#0D4A47] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Zap className="h-3 w-3" />
                  Easy
                </button>
                <button
                  type="button"
                  onClick={() => setBuilderMode('studio')}
                  className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 font-semibold cursor-pointer ${
                    builderMode === 'studio'
                      ? 'bg-[#0D4A47] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  Studio
                </button>
              </div>
            )}
          </div>
        </div>

        {goalMode === 'boost' && !seedSource ? (
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {formError && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8F9F8] dark:bg-[#0B1211] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  1. Pick Your Active Listing or Shop Product
                </h3>
                <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                  {activeListingsForPromo.filter((l) => l.status === 'active').length} active
                </span>
              </div>
              {activeListingsForPromo.filter((l) => l.status === 'active').length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center space-y-2">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    You need at least 1 active listing or shop product to boost to the top. You can still launch a Sponsored Banner / Shop Ad instead!
                  </p>
                  <button
                    type="button"
                    onClick={() => setGoalMode('campaign')}
                    className="bk-btn-primary min-h-[44px] px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    Switch to Sponsored Campaign
                  </button>
                </div>
              ) : (
                <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                  {activeListingsForPromo
                    .filter((l) => l.status === 'active')
                    .map((item) => {
                      const chosen = selectedBoostListingId === item.id;
                      const boostedNow =
                        item.boostTier &&
                        item.boostTier !== 'none' &&
                        (!item.boostExpiresAt || item.boostExpiresAt > Date.now());
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedBoostListingId(item.id)}
                          className={`flex min-w-[220px] max-w-[245px] shrink-0 items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                            chosen
                              ? 'border-[#FF5A36] bg-white dark:bg-[#121C1B] ring-2 ring-[#FF5A36]/25'
                              : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-[#121C1B]/60'
                          }`}
                        >
                          <img
                            src={toSafeMediaUrl(item.imageUrls[0]) || '/assets/aistudio/placeholder.png'}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="h-11 w-11 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                              {item.title}
                            </p>
                            <p className="truncate font-mono-tabular text-[11px] font-semibold text-[#0D4A47] dark:text-emerald-300">
                              {formatCurrency(item.price, item.currency, currency)} · {item.city}
                            </p>
                            {boostedNow && (
                              <p className="text-[10px] font-semibold text-[#FF5A36]">
                                Active: {item.boostTier?.replace(/_/g, ' ')}
                              </p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8F9F8] dark:bg-[#0B1211] p-4 space-y-3">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                2. Choose Boost Package
              </h3>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {BOOST_TIERS.map((tier) => {
                  const active = selectedBoostTier === tier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => setSelectedBoostTier(tier.id)}
                      className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#0D4A47] bg-white dark:bg-[#121C1B] ring-2 ring-[#0D4A47]/20 dark:border-emerald-400'
                          : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-[#121C1B]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                          {tier.id === 'free_48h' ? (
                            <Gift className="h-3.5 w-3.5 text-[#FF5A36]" />
                          ) : (
                            <Flame className="h-3.5 w-3.5 text-[#FF5A36]" />
                          )}
                          {tier.label}
                        </span>
                        <span className="font-mono-tabular text-xs font-bold text-[#0D4A47] dark:text-emerald-300">
                          {tier.priceUsd === 0 ? 'FREE' : `$${tier.priceUsd}`}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        {tier.desc}
                      </p>
                    </button>
                  );
                })}
              </div>

              {selectedBoostTier !== 'free_48h' && isWalletEnabled && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] p-3">
                  <div className="flex items-center gap-2.5 text-xs">
                    <Wallet className="h-4 w-4 text-[#0D4A47] dark:text-emerald-300 shrink-0" />
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        Payment Method
                      </p>
                      <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                        Wallet Balance: {wallet ? formatCurrency(wallet.balance, wallet.currency, currency) : '$0.00'}
                      </p>
                    </div>
                  </div>
                  <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setPayBoostWithWallet(false)}
                      className={`min-h-[38px] rounded-md px-3 py-1.5 font-semibold cursor-pointer ${
                        !payBoostWithWallet
                          ? 'bg-[#0D4A47] text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Instant Checkout
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayBoostWithWallet(true)}
                      className={`min-h-[38px] rounded-md px-3 py-1.5 font-semibold cursor-pointer ${
                        payBoostWithWallet
                          ? 'bg-[#0D4A47] text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Pay via Wallet
                    </button>
                  </div>
                </div>
              )}
            </div>
            </div>

            <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#121C1B]/95 backdrop-blur-md px-4 sm:px-5 py-3 pb-safe">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Instant activation in <strong className="text-slate-900 dark:text-white">{homeCountry.name}</strong> — no moderation wait.
              </p>
              <div className="flex w-full sm:w-auto items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting || !selectedBoostListingId}
                  onClick={() => void handleActivateDirectBoost()}
                  className="min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF5A36] px-5 py-2 text-xs font-semibold text-white hover:bg-[#E54826] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Flame className="h-3.5 w-3.5" />}
                  Activate Boost Now
                </button>
              </div>
            </div>
          </div>
        ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {(!user || !user.emailVerified) && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200">
              <span>
                {user
                  ? 'Verify your email address first to publish sponsored ad campaigns.'
                  : 'Sign in or register free to boost listings & launch sponsored campaigns.'}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="min-h-[38px] rounded-lg bg-[#0D4A47] px-3 py-1.5 font-semibold text-white hover:bg-[#093836] cursor-pointer"
                >
                  Sign In
                </button>
                {!user && (
                  <button
                    type="button"
                    onClick={() => openAuthModal('register')}
                    className="min-h-[38px] rounded-lg border border-amber-400/70 bg-white/80 dark:bg-slate-900/60 px-3 py-1.5 font-semibold text-amber-900 dark:text-amber-100 hover:bg-white cursor-pointer"
                  >
                    Register Free
                  </button>
                )}
              </div>
            </div>
          )}

          {editingAd?.moderationNote && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200 space-y-1">
              <p className="font-bold">Admin Moderation Feedback</p>
              <p>{editingAd.moderationNote}</p>
            </div>
          )}

          {!canSubmitCampaign && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>
                Self-serve ad campaign creation is currently paused in {homeCountry.name}. Super Admins can re-enable it under Country ON/OFF Switches.
              </span>
            </div>
          )}

          {formError && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
              {supportEnabled && (
                <button
                  type="button"
                  onClick={() =>
                    openSupportCenter({
                      initialTab: 'contact',
                      initialCategory: 'seller_store',
                      prefillSubject: 'Sponsored Ad Studio error',
                      prefillDescription: `I ran into this error while creating an ad campaign:\n${formError}`,
                      pageContext: 'ad_studio',
                    })
                  }
                  className="inline-flex items-center gap-1 font-semibold underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LifeBuoy className="h-3.5 w-3.5" />
                  Get Ad Help
                </button>
              )}
            </div>
          )}

          {/* STEP 1: WHAT ARE YOU PROMOTING? */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8F9F8] dark:bg-[#0B1211] p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#0D4A47] font-mono-tabular text-xs font-bold text-white">
                  1
                </span>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Pick What to Promote
                </h3>
              </div>
              {!editingAd && (
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tap any listing or template to auto-fill in 1 click
                </span>
              )}
            </div>

            {/* Visual 1-Tap Listing & Registered Shop Picker Strip */}
            {(activeListingsForPromo.length > 0 || myShops.length > 0) && (
              <div className="space-y-2.5">
                {myShops.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Sponsor Your Registered Shop ({myShops.length})
                    </p>
                    <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                      {myShops.map((shop) => {
                        const chosen = selectedShopId === shop.id;
                        return (
                          <button
                            key={shop.id}
                            type="button"
                            onClick={() => syncFromShop(shop)}
                            className={`flex min-w-[205px] max-w-[235px] shrink-0 items-center gap-2.5 rounded-xl border p-2 text-left transition-colors cursor-pointer ${
                              chosen
                                ? 'border-[#FF5A36] bg-white dark:bg-[#121C1B] ring-1 ring-[#FF5A36]/30'
                                : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-[#121C1B]/60 hover:border-slate-300'
                            }`}
                          >
                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#FF5A36]/12 text-[#FF5A36] shrink-0">
                              <Store className="h-4 w-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[11px] font-bold text-slate-900 dark:text-white">
                                {shop.shopName}
                              </p>
                              <p className="truncate font-mono-tabular text-[10px] font-semibold text-[#0D4A47] dark:text-emerald-300">
                                @{shop.shopUsername} · {shop.category}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {activeListingsForPromo.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Or Promote a Specific Listing / Product ({activeListingsForPromo.length})
                    </p>
                    <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                      <button
                        type="button"
                        onClick={() => {
                          setLinkedListingId('');
                          setSelectedShopId('');
                        }}
                        className={`flex min-w-[136px] shrink-0 items-center gap-2 rounded-xl border p-2 text-left transition-colors cursor-pointer ${
                          !linkedListingId && !selectedShopId
                            ? 'border-[#0D4A47] bg-white dark:bg-[#121C1B] ring-1 ring-[#0D4A47]/30'
                            : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-[#121C1B]/60 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0D4A47]/10 text-[#0D4A47] dark:text-emerald-300 shrink-0">
                          <Megaphone className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-bold text-slate-900 dark:text-white">
                            Custom Ad
                          </p>
                          <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                            Brand or external URL
                          </p>
                        </div>
                      </button>

                      {activeListingsForPromo.map((item) => {
                        const selected = linkedListingId === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => syncFromListing(item.id, true)}
                            className={`flex min-w-[205px] max-w-[230px] shrink-0 items-center gap-2.5 rounded-xl border p-2 text-left transition-colors cursor-pointer ${
                              selected
                                ? 'border-[#0D4A47] bg-white dark:bg-[#121C1B] ring-1 ring-[#0D4A47]/30'
                                : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-[#121C1B]/60 hover:border-slate-300'
                            }`}
                          >
                            <img
                              src={toSafeMediaUrl(item.imageUrls[0]) || '/assets/aistudio/placeholder.png'}
                              alt={item.title}
                              referrerPolicy="no-referrer"
                              className="h-10 w-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[11px] font-bold text-slate-900 dark:text-white">
                                {item.title}
                              </p>
                              <p className="truncate font-mono-tabular text-[10px] font-semibold text-[#0D4A47] dark:text-emerald-300">
                                {formatCurrency(item.price, item.currency, currency)} · {item.city}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 1-Click Templates */}
            {!editingAd && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Or Start from a Ready Template
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {CAMPAIGN_TEMPLATES.filter((tpl) => {
                    if (!isAdmin) {
                      if (tpl.adFormat === 'video' && !videoMediaEnabled) return false;
                      if (tpl.targetVertical === 'real_estate' && !realEstateEnabled) return false;
                      if (tpl.targetVertical === 'auto' && !autoEnabled) return false;
                    }
                    return true;
                  }).map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplate(tpl)}
                      className="inline-flex min-h-[40px] sm:min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#0D4A47] dark:hover:border-emerald-400 cursor-pointer whitespace-nowrap"
                    >
                      <Sparkles className="h-3 w-3 text-[#FF5A36]" />
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* STEP 2: REACH PACKAGE & PLACEMENT */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8F9F8] dark:bg-[#0B1211] p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#0D4A47] font-mono-tabular text-xs font-bold text-white">
                  2
                </span>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Choose Reach Package &amp; Spot
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                {[3, 7, 14].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => applyPresetDuration(d)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-2.5 py-1 font-mono-tabular text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[#0D4A47] cursor-pointer"
                  >
                    {d} Days
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {BUDGET_PACKAGES.map((pkg) => {
                const active = budgetTier === pkg.id;
                const disabled = Boolean(editingAd && !isAdmin);
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setBudgetTier(pkg.id);
                      setDailyBudgetUsd(String(pkg.suggestedDailyUsd));
                      if (builderMode === 'quick') {
                        setPlacement(pkg.placement);
                      }
                    }}
                    className={`rounded-xl border p-3.5 text-left transition-colors ${
                      disabled ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer'
                    } ${
                      active
                        ? 'border-[#0D4A47] bg-white dark:bg-[#121C1B] ring-2 ring-[#0D4A47]/20 dark:border-emerald-400'
                        : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-[#121C1B]/60 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">{pkg.label}</p>
                      <span className="font-mono-tabular text-xs font-bold text-[#0D4A47] dark:text-emerald-300">
                        ~${pkg.suggestedDailyUsd}/day
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] font-medium text-[#FF5A36]">{pkg.estViewsDay}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {pkg.reach}
                    </p>
                  </button>
                );
              })}
            </div>

            {builderMode === 'quick' ? (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Where Should Buyers See It?
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {SIMPLE_PLACEMENTS.map((sp) => {
                    const active = placement === sp.id;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => {
                          setPlacement(sp.id);
                          if (sp.id === 'popup_modal') setAdSize('popup_card');
                          else if (adSize === 'popup_card' || adSize === 'full_page_interstitial') {
                            setAdSize('responsive');
                          }
                        }}
                        className={`rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#0D4A47] bg-white dark:bg-[#121C1B] text-[#0D4A47] dark:text-emerald-300'
                            : 'border-slate-200 dark:border-slate-700 bg-white/60 dark:bg-[#121C1B]/60 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <p className="text-xs font-bold">{sp.label}</p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">{sp.hint}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* PRO STUDIO CONTROLS: Formats, Ad Spaces, IAB Sizes & All Placements */
              <div className="space-y-4 pt-1 border-t border-slate-200 dark:border-slate-800">
                <div className="space-y-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    <Layers className="h-3.5 w-3.5 text-[#0D4A47]" />
                    Ad Creative Format
                  </label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {AD_FORMAT_OPTIONS.filter(
                      (opt) => opt.id !== 'video' || videoMediaEnabled || isAdmin || adFormat === 'video'
                    ).map((opt) => {
                      const active = adFormat === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setAdFormat(opt.id)}
                          className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[#0D4A47] bg-white dark:border-emerald-400 dark:bg-emerald-950/40'
                              : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-[#121C1B]'
                          }`}
                        >
                          <p className="text-xs font-bold text-slate-900 dark:text-white">{opt.label}</p>
                          <p className="mt-0.5 line-clamp-2 text-[10px] text-slate-500 dark:text-slate-400">
                            {opt.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Active Ad Space (Optional)
                    </label>
                    <select
                      value={spaceId}
                      onChange={(e) => handleSelectSpace(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs font-medium"
                    >
                      <option value="">Auto-Match by Placement</option>
                      {adSpaces
                        .filter((sp) => sp.active)
                        .map((sp) => (
                          <option key={sp.id} value={sp.id}>
                            {sp.name} ({sp.adSize})
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Standard Size (IAB / Mobile)
                    </label>
                    <select
                      value={adSize}
                      onChange={(e) => {
                        const sz = e.target.value as AdStandardSize;
                        setAdSize(sz);
                        if (sz === 'popup_card') setPlacement('popup_modal');
                        else if (sz === 'full_page_interstitial') setPlacement('full_page_interstitial');
                      }}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs font-medium"
                    >
                      {AD_STANDARD_SIZES.map((sz) => (
                        <option key={sz.id} value={sz.id}>
                          {sz.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Placement Type
                    </label>
                    <select
                      value={placement}
                      onChange={(e) => setPlacement(e.target.value as AdPlacement)}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs font-medium"
                    >
                      <option value="top_banner">Hero Top Banner</option>
                      <option value="feed_spotlight">Feed Spotlight</option>
                      <option value="in_feed_native">In-Feed Native Card</option>
                      <option value="detail_banner">Detail Page Banner</option>
                      <option value="detail_sidebar">Detail Page Sidebar</option>
                      <option value="footer_banner">Page Bottom Banner</option>
                      <option value="popup_modal">Popup Overlay Card</option>
                      <option value="full_page_interstitial">Full-Page Skip Interstitial</option>
                      <option value="custom_slot">Custom Page Ad Space</option>
                    </select>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* STEP 3: HEADLINE, MEDIA & BUTTON */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C1B] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#0D4A47] font-mono-tabular text-xs font-bold text-white">
                  3
                </span>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Headline, Photo &amp; Action Button
                </h3>
              </div>
              <button
                type="button"
                onClick={handleSmartAutoWrite}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8F9F8] dark:bg-[#0B1211] px-2.5 py-1.5 text-[11px] font-semibold text-[#0D4A47] dark:text-emerald-300 hover:border-[#0D4A47] cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#FF5A36]" />
                Smart Auto-Write
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Your Name / Store Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={sponsorName}
                  onChange={(e) => setSponsorName(e.target.value)}
                  placeholder="e.g. Verified Tech Hub"
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8F9F8] dark:bg-[#0B1211] px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Target City (Optional)
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={targetCity}
                  onChange={(e) => setTargetCity(e.target.value)}
                  placeholder="e.g. Sialkot, Lahore, London"
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8F9F8] dark:bg-[#0B1211] px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Headline
                </label>
                <span className="font-mono-tabular text-[10px] text-slate-400">
                  {title.length}/100
                </span>
              </div>
              <input
                type="text"
                required
                minLength={3}
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Write a clear headline buyers will tap (3–100 chars)"
                className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8F9F8] dark:bg-[#0B1211] px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Short Offer Description
                </label>
                <span className="font-mono-tabular text-[10px] text-slate-400">
                  {tagline.length}/220
                </span>
              </div>
              <textarea
                rows={2}
                required
                minLength={5}
                maxLength={220}
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Mention price advantage, warranty, COD delivery, or location..."
                className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8F9F8] dark:bg-[#0B1211] px-3.5 py-2 text-sm"
              />
            </div>

            {/* Action Button Presets */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Action Button Text
              </label>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {CTA_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCtaLabel(preset)}
                    className={`min-h-[40px] sm:min-h-[34px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                      ctaLabel === preset
                        ? 'border-[#0D4A47] bg-[#0D4A47] text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#0D4A47]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={32}
                  value={ctaLabel}
                  onChange={(e) => setCtaLabel(e.target.value)}
                  aria-label="Custom CTA label"
                  className="min-w-[120px] min-h-[40px] sm:min-h-[34px] flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-[#F8F9F8] dark:bg-[#0B1211] px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            {/* Banner Image Upload (Drag & Drop + Camera + Presets) */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={async (e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (!file || !isSupportedImageFile(file)) return;
                setUploadingImage(true);
                try {
                  const uploadedUrl = await compressAndUploadImage(file);
                  setImageUrl(uploadedUrl);
                  showToast('Ad banner uploaded & compressed');
                } catch (err) {
                  const msg = err instanceof Error ? err.message : 'Banner upload failed';
                  recordSupportBreadcrumb('ad_banner_upload', msg);
                  setFormError(msg);
                  showToast(msg);
                } finally {
                  setUploadingImage(false);
                }
              }}
              className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3 rounded-xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <ImagePlus className="h-3.5 w-3.5 text-[#0D4A47] dark:text-emerald-400" />
                  Banner Photo (Drag &amp; drop, camera, or upload)
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  <label
                    className={`inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer ${
                      uploadingImage ? 'opacity-60 pointer-events-none' : ''
                    }`}
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Camera
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setUploadingImage(true);
                        try {
                          const uploadedUrl = await compressAndUploadImage(file);
                          setImageUrl(uploadedUrl);
                          showToast('Ad banner captured & uploaded');
                        } catch (err) {
                          const msg = err instanceof Error ? err.message : 'Banner upload failed';
                          recordSupportBreadcrumb('ad_banner_upload', msg);
                          setFormError(msg);
                          showToast(msg);
                        } finally {
                          setUploadingImage(false);
                        }
                      }}
                      className="hidden"
                    />
                  </label>
                  <label
                    className={`inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1.5 rounded-xl bg-[#0D4A47] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#093836] cursor-pointer ${
                      uploadingImage ? 'opacity-60 pointer-events-none' : ''
                    }`}
                  >
                    {uploadingImage ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    {uploadingImage ? 'Uploading...' : 'Upload Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setUploadingImage(true);
                        try {
                          const uploadedUrl = await compressAndUploadImage(file);
                          setImageUrl(uploadedUrl);
                          showToast('Ad banner uploaded & compressed');
                        } catch (err) {
                          const msg = err instanceof Error ? err.message : 'Banner upload failed';
                          recordSupportBreadcrumb('ad_banner_upload', msg);
                          setFormError(msg);
                          showToast(msg);
                        } finally {
                          setUploadingImage(false);
                        }
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
              <input
                type="text"
                maxLength={500}
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="/uploads/... or https://... (optional)"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-[#F8F9F8] dark:bg-[#0B1211] px-3.5 py-2 text-xs"
              />
              <div className="flex flex-wrap gap-1.5">
                {PRESET_LISTING_IMAGES.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setImageUrl(preset.url)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] text-slate-600 dark:text-slate-300 hover:border-[#0D4A47] cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* COLLAPSIBLE MORE OPTIONS (Offer Code, Video, Dates, URL, Audience, Color) */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8F9F8] dark:bg-[#0B1211]">
            <button
              type="button"
              onClick={() => setShowMoreOptions((v) => !v)}
              className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <span>
                Optional: Offer Code, Schedule Dates, Video, Target Link &amp; Colors
              </span>
              {showMoreOptions || builderMode === 'studio' ? (
                <ChevronUp className="h-4 w-4 text-slate-500 shrink-0" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-500 shrink-0" />
              )}
            </button>

            {(showMoreOptions || builderMode === 'studio') && (
              <div className="border-t border-slate-200 dark:border-slate-800 p-4 space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Promo / Coupon Code (Optional)
                    </label>
                    <div className="relative mt-1">
                      <Tag className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        maxLength={36}
                        value={promoBadge}
                        onChange={(e) => setPromoBadge(e.target.value)}
                        placeholder="e.g. SAVE20 or FREE COD"
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] pl-8 pr-3 py-2 text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Destination Link (Shop / Listing / Website)
                    </label>
                    <input
                      type="text"
                      maxLength={300}
                      value={targetUrl}
                      onChange={(e) => setTargetUrl(e.target.value)}
                      placeholder="/?shop=yourshop or https://example.com/offer"
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                {(videoMediaEnabled || isAdmin) && (adFormat === 'video' || videoUrl || builderMode === 'studio') && (
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={async (e) => {
                      e.preventDefault();
                      const file = e.dataTransfer.files?.[0];
                      if (!file || !isSupportedVideoFile(file)) return;
                      setUploadingVideo(true);
                      try {
                        const result = await uploadMediaFile(file, 'video');
                        setVideoUrl(result.url);
                        setAdFormat('video');
                        showToast('Promo video uploaded');
                      } catch (err) {
                        const msg = err instanceof Error ? err.message : 'Video upload failed';
                        recordSupportBreadcrumb('ad_video_upload', msg);
                        setFormError(msg);
                        showToast(msg);
                      } finally {
                        setUploadingVideo(false);
                      }
                    }}
                    className="space-y-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                        <Film className="h-3.5 w-3.5 text-[#FF5A36]" />
                        Promo Video (Drag &amp; drop, record, or upload ≤ 15 MB)
                      </label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <label
                          className={`inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer ${
                            uploadingVideo ? 'opacity-60 pointer-events-none' : ''
                          }`}
                        >
                          <Video className="h-3.5 w-3.5 text-[#FF5A36]" />
                          Record
                          <input
                            type="file"
                            accept="video/*"
                            capture="environment"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              setUploadingVideo(true);
                              try {
                                const result = await uploadMediaFile(file, 'video');
                                setVideoUrl(result.url);
                                setAdFormat('video');
                                showToast('Promo video recorded & uploaded');
                              } catch (err) {
                                const msg = err instanceof Error ? err.message : 'Video upload failed';
                                recordSupportBreadcrumb('ad_video_upload', msg);
                                setFormError(msg);
                                showToast(msg);
                              } finally {
                                setUploadingVideo(false);
                              }
                            }}
                            className="hidden"
                          />
                        </label>
                        <label
                          className={`inline-flex items-center gap-1.5 rounded-xl bg-[#0D4A47] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#093836] cursor-pointer ${
                            uploadingVideo ? 'opacity-60 pointer-events-none' : ''
                          }`}
                        >
                          {uploadingVideo ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Upload className="h-3.5 w-3.5" />
                          )}
                          {uploadingVideo ? 'Uploading Video...' : 'Upload Video'}
                          <input
                            type="file"
                            accept="video/*"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              setUploadingVideo(true);
                              try {
                                const result = await uploadMediaFile(file, 'video');
                                setVideoUrl(result.url);
                                setAdFormat('video');
                                showToast('Promo video uploaded');
                              } catch (err) {
                                const msg = err instanceof Error ? err.message : 'Video upload failed';
                                recordSupportBreadcrumb('ad_video_upload', msg);
                                setFormError(msg);
                                showToast(msg);
                              } finally {
                                setUploadingVideo(false);
                              }
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                    <input
                      type="text"
                      maxLength={500}
                      value={videoUrl}
                      onChange={(e) => setVideoUrl(e.target.value)}
                      placeholder="/uploads/... or https://example.com/promo.mp4"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3.5 py-2 text-xs"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Category Audience
                    </label>
                    <select
                      value={targetVertical}
                      onChange={(e) => setTargetVertical(e.target.value as AdVerticalScope)}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs font-medium"
                    >
                      <option value="all">All Categories</option>
                      <option value="products">Products &amp; Goods</option>
                      {(realEstateEnabled || isAdmin) && <option value="real_estate">Real Estate</option>}
                      {(autoEnabled || isAdmin) && <option value="auto">Auto &amp; Vehicles</option>}
                    </select>
                  </div>

                  <div>
                    <label className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <Calendar className="h-3 w-3 text-[#0D4A47]" />
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-2.5 py-2 text-xs font-mono-tabular"
                    />
                  </div>

                  <div>
                    <label className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <Calendar className="h-3 w-3 text-[#FF5A36]" />
                      End Date
                    </label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-2.5 py-2 text-xs font-mono-tabular"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Daily Budget (USD)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      step="1"
                      value={dailyBudgetUsd}
                      onChange={(e) => setDailyBudgetUsd(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs font-mono-tabular"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Brand Button Color
                    </label>
                    <div className="mt-1.5 flex items-center gap-2">
                      {ACCENT_COLORS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setAccentColor(hex)}
                          aria-label={`Select accent color ${hex}`}
                          style={{ backgroundColor: hex }}
                          className={`h-7 w-7 rounded-lg cursor-pointer transition-transform ${
                            accentColor === hex
                              ? 'ring-2 ring-slate-900 dark:ring-white scale-110'
                              : 'opacity-80 hover:opacity-100'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {isAdmin ? (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Admin Market &amp; Publish Status
                      </label>
                      <div className="mt-1 flex gap-2">
                        <select
                          value={countryCode}
                          onChange={(e) => setCountryCode(e.target.value)}
                          aria-label="Country targeting"
                          className="w-1/2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs font-mono-tabular"
                        >
                          <option value="GLOBAL">GLOBAL (All Markets)</option>
                          {ALL_WORLD_COUNTRIES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.name} ({c.code})
                            </option>
                          ))}
                        </select>
                        <select
                          value={status}
                          onChange={(e) => setStatus(e.target.value as AdStatus)}
                          aria-label="Campaign status"
                          className="w-1/2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs"
                        >
                          <option value="active">Active Live</option>
                          <option value="pending_review">Pending Review</option>
                          <option value="paused">Paused</option>
                          <option value="rejected">Rejected</option>
                          <option value="ended">Ended</option>
                        </select>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Location Display Text
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={locationLabel}
                        onChange={(e) => setLocationLabel(e.target.value)}
                        placeholder={`e.g. ${homeCountry.name} · Citywide`}
                        className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs"
                      />
                    </div>
                  )}
                </div>

                {(adFormat === 'animation' || adFormat === 'future_interactive') && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Motion / Animation Effect
                    </label>
                    <select
                      value={animationStyle}
                      onChange={(e) => setAnimationStyle(e.target.value as AdAnimationStyle)}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs"
                    >
                      {ANIMATION_STYLES.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {isOverlayPlacement && (
                  <div>
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <Clock className="h-3.5 w-3.5 text-[#FF5A36]" />
                      Skip Countdown Timer ({skipAfterSec}s)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={15}
                      value={skipAfterSec}
                      onChange={(e) => setSkipAfterSec(Number(e.target.value))}
                      className="mt-2 h-1.5 w-full cursor-pointer accent-[#FF5A36]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Key Highlights (1 per line, up to 5)
                  </label>
                  <textarea
                    rows={2}
                    value={highlightsText}
                    onChange={(e) => setHighlightsText(e.target.value)}
                    placeholder={'Same-day Cash on Delivery\nVerified Seller Warranty\nEscrow Buyer Protection'}
                    className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-2 text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Authentic Multi-Device Live Preview */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F8F9F8] dark:bg-[#0B1211] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono-tabular font-semibold text-slate-600 dark:text-slate-300">
                Live Preview · {selectedPackage.label} · {placement.replace('_', ' ')}
              </span>
              <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setPreviewViewport('desktop')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                    previewViewport === 'desktop'
                      ? 'bg-[#0D4A47] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Monitor className="h-3 w-3" />
                  Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('mobile')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                    previewViewport === 'mobile'
                      ? 'bg-[#0D4A47] text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Smartphone className="h-3 w-3" />
                  Mobile
                </button>
              </div>
            </div>

            <div
              style={{
                borderTopWidth: adFormat === 'text_post' ? 2 : undefined,
                borderTopColor: adFormat === 'text_post' ? accentColor : undefined,
              }}
              className={`rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121C1B] p-4 transition-all ${
                previewViewport === 'mobile' ? 'max-w-xs mx-auto' : 'w-full'
              }`}
            >
              <div
                className={`flex gap-3.5 ${
                  previewViewport === 'mobile' ? 'flex-col' : 'items-center justify-between'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  {adFormat === 'video' && safePreviewVideoUrl ? (
                    <div className="flex h-16 w-24 items-center justify-center rounded-xl bg-slate-900 text-white shrink-0">
                      <Film className="h-5 w-5 text-[#FF5A36]" />
                    </div>
                  ) : safePreviewImageUrl ? (
                    <img
                      src={safePreviewImageUrl}
                      alt="Ad preview"
                      referrerPolicy="no-referrer"
                      className="h-16 w-24 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <div
                      style={{ backgroundColor: `${accentColor}1A`, color: accentColor }}
                      className="flex h-16 w-16 items-center justify-center rounded-xl shrink-0"
                    >
                      <Megaphone className="h-6 w-6" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 truncate">
                      <span className="font-semibold text-[#C93B1C] dark:text-[#FF7D61]">
                        Sponsored
                      </span>{' '}
                      · {sponsorName || 'Sponsor'}
                      {(targetCity || locationLabel) && (
                        <>
                          {' · '}
                          <span className="inline-flex items-center gap-0.5">
                            <MapPin className="h-2.5 w-2.5 inline text-[#FF5A36]" />
                            {targetCity || locationLabel}
                          </span>
                        </>
                      )}
                    </p>
                    <p className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                      {title || 'Your Sponsored Headline Appears Here'}
                    </p>
                    <p className="line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                      {tagline || 'Promotional tagline and offer highlights.'}
                    </p>
                    {promoBadge.trim() && (
                      <p className="font-mono-tabular text-[11px] font-semibold text-[#C93B1C] dark:text-[#FF7D61]">
                        Offer: {promoBadge.trim()}
                      </p>
                    )}
                    {parsedHighlights.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-0.5">
                        {parsedHighlights.slice(0, 3).map((hl) => (
                          <span
                            key={hl}
                            className="inline-flex items-center gap-1 text-[10px] font-medium text-[#0D4A47] dark:text-emerald-300"
                          >
                            <CheckCircle2 className="h-3 w-3 shrink-0" />
                            {hl}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  style={{ backgroundColor: accentColor }}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
                >
                  <span>{ctaLabel.trim() || 'Explore'}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
          </div>

          {/* Sticky Bottom Reach Summary + Launch Actions */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#121C1B]/95 backdrop-blur-md px-4 sm:px-5 py-3 pb-safe">
            {formError && (
              <div className="flex w-full items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-[11px] font-medium text-rose-700 dark:text-rose-300">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span className="break-words min-w-0">{formError}</span>
              </div>
            )}
            <div className="space-y-0.5 min-w-0">
              <p className="truncate font-mono-tabular text-xs font-bold text-slate-900 dark:text-white">
                {selectedPackage.label} · ${campaignScheduleSummary.daily}/day
                {campaignScheduleSummary.days !== null && campaignScheduleSummary.totalUsd !== null
                  ? ` · ${campaignScheduleSummary.days}d total $${campaignScheduleSummary.totalUsd}`
                  : ' · Flexible duration'}
              </p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                Estimated reach: {selectedPackage.reach}
              </p>
            </div>

            <div className="flex w-full sm:w-auto items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || uploadingImage || uploadingVideo || !canSubmitCampaign}
                className="min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF5A36] px-5 py-2 text-xs font-semibold text-white hover:bg-[#E54826] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {editingAd
                  ? editingAd.status === 'rejected' && !isAdmin
                    ? 'Fix & Resubmit Ad'
                    : 'Save Campaign'
                  : isAdmin
                  ? 'Publish Live Campaign'
                  : duplicateFromAd
                  ? 'Launch Duplicate Ad'
                  : 'Launch Ad Boost'}
              </button>
            </div>
          </div>
        </form>
        )}
      </div>
    </div>
  );
};
