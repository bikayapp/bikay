import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  AtSign,
  Bell,
  Bookmark,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  Globe,
  Heart,
  Image as ImageIcon,
  LayoutGrid,
  LifeBuoy,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  Moon,
  MoreVertical,
  Navigation,
  Package,
  Phone,
  Pin,
  PinOff,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Share2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store,
  Sun,
  Trash2,
  Truck,
  User,
  UserCheck,
  Video,
  Wallet,
  Wifi,
  X,
} from 'lucide-react';
import { doc, deleteDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { apiFetch } from '../lib/apiClient';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { compressAndUploadImage, uploadProfileShortVideo } from '../lib/imageUploader';
import { computePrivacySafetyScore } from '../lib/privacySafety';
import {
  getCountryMarketToolkit,
  getStoredUnitSystem,
  setStoredUnitSystem,
  type PreferredUnitSystem,
} from '../data/countryMarketPresets';
import { countryHasIslands } from '../data/worldLocations';
import { toSafeMediaUrl } from '../lib/urlSafety';
import { CURRENCIES, formatCurrency, formatCurrencyOptionLabel, LANGUAGES } from '../data/localization';
import { useBikay, type PinnedLocationFilter } from '../context/BikayContext';
import {
  BLUEPRINT_LIMITS,
  type Advertisement,
  type AvatarFitMode,
  type AvatarMotionStyle,
  type CoverAnimationMode,
  type CoverFocusMode,
  type CurrencyCode,
  type LanguageCode,
  type Listing,
  type ListingMode,
  type ListingStatus,
  type ProfilePrivacySettings,
  type Shop,
  type SocialLinksMap,
  type SubscriptionPlan,
} from '../types/marketplace';
import { CascadingLocationSelector } from './CascadingLocationSelector';
import { ListingVisual } from './ListingVisual';
import {
  AVATAR_MOTION_OPTIONS,
  COVER_ANIMATION_OPTIONS,
  PresenceStatusBadge,
  ProfileAvatar,
  ProfileCoverBackdrop,
} from './ProfileMediaVisuals';
import { PWAInstallButton } from './PWAInstallButton';
import { RoleSwitcher } from './RoleSwitcher';
import {
  SOCIAL_PLATFORMS,
  SocialMediaLinksBar,
  SocialPlatformBrandIcon,
  sanitizeSocialLinksMap,
} from './SocialMediaIcons';
import { StoreQrModal } from './StoreQrModal';
import { ToggleSwitch } from './ToggleSwitch';
import { renderTickIcon, VerificationTicksBadge } from './VerificationTicksBadge';

interface ProfileSettingsViewProps {
  onSelectListing?: (listing: Listing) => void;
  onOpenSell?: (initialMode?: ListingMode) => void;
  onApplyPinnedFilter?: (preset: PinnedLocationFilter) => void;
  onViewProfile?: (target: {
    userId: string;
    displayName?: string;
    verified?: boolean;
    countryCode?: string;
    username?: string;
  }) => void;
  onOpenCreateAd?: (
    listing?: Listing,
    editingAd?: Advertisement,
    duplicateFromAd?: Advertisement,
    options?: { prefillShop?: Shop; initialGoal?: 'boost' | 'campaign' }
  ) => void;
  onPreviewAd?: (ad: Advertisement) => void;
  onOpenActivity?: (target: 'my_ads' | 'orders' | 'saved' | 'packages' | 'alerts') => void;
  onNavigateExplore?: () => void;
  onNavigateAdmin?: () => void;
  onOpenShop?: (target: { shopId?: string; shopUsername?: string; ownerId?: string }) => void;
  onNavigateShops?: () => void;
}

type ProfileTab =
  | 'hub'
  | 'profile_menu'
  | 'profile'
  | 'storefront'
  | 'preferences'
  | 'trust'
  | 'privacy';

/**
 * Comprehensive User Profile, Account Hub, Seller Studio, Preferences & Account Security Center.
 */
export const ProfileSettingsView: React.FC<ProfileSettingsViewProps> = ({
  onSelectListing,
  onOpenSell,
  onApplyPinnedFilter,
  onViewProfile,
  onOpenCreateAd,
  onPreviewAd,
  onOpenActivity,
  onNavigateAdmin,
  onOpenShop,
  onNavigateShops,
}) => {
  const {
    user,
    isAdmin,
    myShops,
    extendAdvertisementCampaign,
    getTargetSocialStats,
    isUsernameReservedOrTaken,
    checkUsernameAvailabilityRemote,
    workspaceRole,
    setWorkspaceRole,
    userPublic,
    userPrivate,
    homeCountry,
    darkMode,
    toggleDarkMode,
    language,
    setLanguage,
    currency,
    setCurrency,
    radiusKm,
    setRadiusKm,
    runAutoLocationDetector,
    myListings,
    myAds,
    adMetrics,
    listings,
    orders,
    notifications,
    reviews,
    savedListingIds,
    toggleSaveListing,
    followedSellerIds,
    toggleFollowSeller,
    reportedListingIds,
    clearReportedListings,
    blockedSellerIds,
    unblockSellerLocally,
    clearBlockedSellers,
    hiddenAdIds,
    clearHiddenAds,
    showAds,
    toggleShowAds,
    dataSaverMode,
    toggleDataSaverMode,
    pinnedListingIds,
    pinnedFilters,
    togglePinFilter,
    clearPinnedShortcuts,
    clearBrowsingHistory,
    verificationRequests,
    tickDefinitions,
    subscriptionPlans,
    effectivePlan,
    usageQuota,
    isFeatureEnabled,
    openAuthModal,
    signOutUser,
    requestPushPermission,
    mySupportTickets,
    openSupportCenter,
    wallet,
    isWalletEnabled,
    setShowWalletModal,
    cartCount,
    setShowCartDrawer,
    unreadNotificationCount,
    isSuperAdmin,
    showToast,
  } = useBikay();

  const [activeTab, setActiveTab] = useState<ProfileTab>('hub');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [avatarStyle, setAvatarStyle] = useState<AvatarMotionStyle>('static');
  const [avatarFit, setAvatarFit] = useState<AvatarFitMode>('cover');
  const [coverUrl, setCoverUrl] = useState('');
  const [coverFocus, setCoverFocus] = useState<CoverFocusMode>('auto');
  const [coverAnimation, setCoverAnimation] = useState<CoverAnimationMode>('aurora');
  const [profileVideoUrl, setProfileVideoUrl] = useState('');
  const [bio, setBio] = useState('');
  const [about, setAbout] = useState('');
  const [socialLinks, setSocialLinks] = useState<SocialLinksMap>({});
  const [privacySettings, setPrivacySettings] = useState<ProfilePrivacySettings>({
    showOnlineStatus: true,
    showLocationLevel: 'full',
    allowDirectMessages: 'everyone',
    showSocialLinks: true,
    showSavedAndFavorites: true,
    showPhoneNumber: false,
    hideFromSearch: false,
  });
  const [loginAlerts, setLoginAlerts] = useState(true);
  const [twoStepEmailLock, setTwoStepEmailLock] = useState(false);
  const [requireMeetupPin, setRequireMeetupPin] = useState(true);
  const [hasStore, setHasStore] = useState(false);
  const [storeName, setStoreName] = useState('');
  const [storeTagline, setStoreTagline] = useState('');
  const [storeCodEnabled, setStoreCodEnabled] = useState(true);
  const [localDeliveryFee, setLocalDeliveryFee] = useState('');
  const [nationalDeliveryFee, setNationalDeliveryFee] = useState('');
  const [showStoreQr, setShowStoreQr] = useState(false);
  const [stateName, setStateName] = useState(homeCountry.states[0].name);
  const [city, setCity] = useState(homeCountry.states[0].cities[0].name);
  const [village, setVillage] = useState(homeCountry.states[0].cities[0].villages[0]?.name || '');
  const [island, setIsland] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [detectingGps, setDetectingGps] = useState(false);
  const [unitSystem, setUnitSystem] = useState<PreferredUnitSystem>(() => getStoredUnitSystem());

  const [myListingFilter, setMyListingFilter] = useState<ListingStatus | 'all'>('all');
  const [myModeFilter, setMyModeFilter] = useState<'all' | ListingMode>('all');
  const [myListingSearch, setMyListingSearch] = useState('');
  const [openListingMenuId, setOpenListingMenuId] = useState<string | null>(null);

  const [selectedTickType, setSelectedTickType] = useState<string>('identity_tick');
  const [docType, setDocType] = useState<'national_id' | 'passport' | 'driver_license'>('national_id');
  const [docLast4, setDocLast4] = useState('');
  const [saving, setSaving] = useState(false);
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [showHeroAboutExpanded, setShowHeroAboutExpanded] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [requestingPlanId, setRequestingPlanId] = useState<string | null>(null);
  const [otpChallengeToken, setOtpChallengeToken] = useState<string | null>(null);
  const [otpCodeInput, setOtpCodeInput] = useState('');
  const [otpPreviewHint, setOtpPreviewHint] = useState<string | null>(null);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);

  const activeState = useMemo(
    () => homeCountry.states.find((s) => s.name === stateName) || homeCountry.states[0],
    [homeCountry, stateName]
  );

  const activeCity = useMemo(
    () => activeState.cities.find((c) => c.name === city) || activeState.cities[0],
    [activeState, city]
  );

  useEffect(() => {
    if (userPublic) {
      setDisplayName(userPublic.displayName || '');
      setUsername(userPublic.username || '');
      setAvatarUrl(userPublic.avatarUrl || '');
      setAvatarStyle(userPublic.avatarStyle || 'static');
      setAvatarFit(userPublic.avatarFit || 'cover');
      setCoverUrl(userPublic.coverUrl || '');
      setCoverFocus(userPublic.coverFocus || 'auto');
      setCoverAnimation(userPublic.coverAnimation || 'aurora');
      setProfileVideoUrl(userPublic.profileVideoUrl || '');
      setBio(userPublic.bio || '');
      setAbout(userPublic.about || '');
      setSocialLinks(userPublic.socialLinks || {});
      setPrivacySettings({
        showOnlineStatus: userPublic.privacySettings?.showOnlineStatus !== false,
        showLocationLevel: userPublic.privacySettings?.showLocationLevel || 'full',
        allowDirectMessages: userPublic.privacySettings?.allowDirectMessages || 'everyone',
        showSocialLinks: userPublic.privacySettings?.showSocialLinks !== false,
        showSavedAndFavorites: userPublic.privacySettings?.showSavedAndFavorites !== false,
        showPhoneNumber: Boolean(userPublic.privacySettings?.showPhoneNumber),
        hideFromSearch: Boolean(userPublic.privacySettings?.hideFromSearch),
      });
      setHasStore(Boolean(userPublic.hasStore));
      setStoreName(userPublic.storeName || '');
      setStoreTagline(userPublic.storeTagline || '');
      setStoreCodEnabled(userPublic.storeCodEnabled !== false);
      setLocalDeliveryFee(
        typeof userPublic.localDeliveryFee === 'number' ? String(userPublic.localDeliveryFee) : ''
      );
      setNationalDeliveryFee(
        typeof userPublic.nationalDeliveryFee === 'number' ? String(userPublic.nationalDeliveryFee) : ''
      );
      setStateName(userPublic.state || homeCountry.states[0].name);
      setCity(userPublic.city || homeCountry.states[0].cities[0].name);
      setVillage(userPublic.village || '');
      setIsland(userPublic.island || '');
    }
    if (userPrivate) {
      setPhone(userPrivate.phone || '');
      setAddress(userPrivate.address || '');
      setEmailAlerts(Boolean(userPrivate.emailAlerts));
      setLoginAlerts(userPrivate.loginAlerts !== false);
      setTwoStepEmailLock(Boolean(userPrivate.twoStepEmailLock));
      setRequireMeetupPin(userPrivate.requireMeetupPin !== false);
    }
  }, [userPublic, userPrivate, homeCountry]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (
        openListingMenuId &&
        !(e.target as HTMLElement | null)?.closest(`[data-profile-menu="${openListingMenuId}"]`)
      ) {
        setOpenListingMenuId(null);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [openListingMenuId]);

  const myVerificationRequests = useMemo(
    () => (user ? verificationRequests.filter((v) => v.userId === user.uid) : []),
    [verificationRequests, user]
  );
  const myVerificationReq = myVerificationRequests[0];
  const myReviews = useMemo(
    () => (user ? reviews.filter((r) => r.sellerId === user.uid) : []),
    [reviews, user]
  );
  const myReviewBreakdown = useMemo(() => {
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of myReviews) {
      const b = Math.max(1, Math.min(5, Math.round(r.rating)));
      counts[b] += 1;
    }
    const total = myReviews.length;
    return [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: counts[stars],
      pct: total > 0 ? Math.round((counts[stars] / total) * 100) : 0,
    }));
  }, [myReviews]);
  const savedListings = useMemo(
    () =>
      savedListingIds
        .map((id) => listings.find((l) => l.id === id))
        .filter((l): l is Listing => Boolean(l)),
    [savedListingIds, listings]
  );
  const myListingCounts = useMemo(() => {
    let storeCount = 0;
    let adCount = 0;
    for (const l of myListings) {
      if (l.listingMode === 'store_product') storeCount += 1;
      else adCount += 1;
    }
    return { all: myListings.length, store: storeCount, ad: adCount };
  }, [myListings]);
  const filteredMyListings = useMemo(() => {
    const q = myListingSearch.trim().toLowerCase();
    return myListings.filter((l) => {
      if (myListingFilter !== 'all' && l.status !== myListingFilter) return false;
      const mode: ListingMode = l.listingMode === 'store_product' ? 'store_product' : 'classified_ad';
      if (myModeFilter !== 'all' && mode !== myModeFilter) return false;
      if (q) {
        const hay = `${l.title} ${l.category} ${l.city} ${l.status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [myListings, myListingFilter, myModeFilter, myListingSearch]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const cleanUsername = username.trim().toLowerCase().replace(/^_+|_+$/g, '');
    if (cleanUsername && !BLUEPRINT_LIMITS.USERNAME_PATTERN.test(cleanUsername)) {
      showToast('Username must be 3–32 characters using lowercase letters, numbers, or underscores.');
      return;
    }
    const trimmedAbout = about.trim();
    const aboutWords = trimmedAbout ? trimmedAbout.split(/\s+/).length : 0;
    if (trimmedAbout && aboutWords < BLUEPRINT_LIMITS.ABOUT_MIN_WORDS) {
      showToast(`About section must be at least ${BLUEPRINT_LIMITS.ABOUT_MIN_WORDS} words (currently ${aboutWords}).`);
      return;
    }
    if (aboutWords > BLUEPRINT_LIMITS.ABOUT_MAX_WORDS) {
      showToast(`About section cannot exceed ${BLUEPRINT_LIMITS.ABOUT_MAX_WORDS.toLocaleString()} words.`);
      return;
    }
    if (hasStore && storeName.trim().length < 2) {
      showToast('Please enter a Store Name to enable your Seller Store.');
      return;
    }

    const parsedLocal = hasStore && localDeliveryFee.trim() !== '' ? Number(localDeliveryFee) : 0;
    const parsedNational =
      hasStore && nationalDeliveryFee.trim() !== '' ? Number(nationalDeliveryFee) : 0;
    const safeLocalFee =
      Number.isFinite(parsedLocal) && parsedLocal >= 0 && parsedLocal <= 100000
        ? Math.round(parsedLocal * 100) / 100
        : 0;
    const safeNationalFee =
      Number.isFinite(parsedNational) && parsedNational >= 0 && parsedNational <= 100000
        ? Math.round(parsedNational * 100) / 100
        : 0;

    setSaving(true);
    try {
      const prevUsername = (userPublic?.username || '').toLowerCase();
      const didChangeUsername = cleanUsername !== prevUsername && prevUsername !== '';
      if (cleanUsername && cleanUsername !== prevUsername && !isSuperAdmin) {
        const availability = await checkUsernameAvailabilityRemote(cleanUsername, user.uid);
        if (!availability.available) {
          showToast(
            availability.reason || `Username @${cleanUsername} is reserved or already taken.`
          );
          setSaving(false);
          return;
        }
      }
      const nextChangeCount = didChangeUsername
        ? (userPublic?.usernameChangeCount || 0) + 1
        : userPublic?.usernameChangeCount || 0;
      const cleanSocials = sanitizeSocialLinksMap(socialLinks);
      await updateDoc(doc(db, 'usersPublic', user.uid), {
        displayName:
          displayName.trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) || 'Bikay Member',
        username: cleanUsername,
        usernameChangeCount: nextChangeCount,
        avatarUrl: (toSafeMediaUrl(avatarUrl, { allowImageDataUrl: true }) || '').slice(0, 500),
        avatarStyle,
        avatarFit,
        coverUrl: (toSafeMediaUrl(coverUrl, { allowImageDataUrl: true }) || '').slice(0, 500),
        coverFocus,
        coverAnimation,
        profileVideoUrl: (toSafeMediaUrl(profileVideoUrl) || '').slice(0, 500),
        bio: bio.trim().slice(0, BLUEPRINT_LIMITS.BIO_MAX),
        about: trimmedAbout.slice(0, BLUEPRINT_LIMITS.ABOUT_MAX),
        socialLinks: cleanSocials,
        privacySettings,
        publicSavedIds:
          privacySettings.showSavedAndFavorites !== false ? savedListingIds.slice(0, 60) : [],
        hasStore,
        storeName: hasStore ? storeName.trim().slice(0, BLUEPRINT_LIMITS.STORE_NAME_MAX) : '',
        storeTagline: hasStore
          ? storeTagline.trim().slice(0, BLUEPRINT_LIMITS.STORE_TAGLINE_MAX)
          : '',
        storeCodEnabled: hasStore ? storeCodEnabled : false,
        localDeliveryFee: safeLocalFee,
        nationalDeliveryFee: safeNationalFee,
        state: activeState.name.slice(0, BLUEPRINT_LIMITS.STATE_MAX),
        city: (city.trim() || activeCity.name).slice(0, BLUEPRINT_LIMITS.CITY_MAX),
        village: village.trim().slice(0, BLUEPRINT_LIMITS.VILLAGE_MAX),
        island: countryHasIslands(homeCountry.code) ? island.trim().slice(0, 80) : '',
        preferredLanguage: language,
        preferredCurrency: currency,
        updatedAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'usersPrivate', user.uid), {
        phone: phone.trim().slice(0, BLUEPRINT_LIMITS.PHONE_MAX),
        address: address.trim().slice(0, BLUEPRINT_LIMITS.ADDRESS_MAX),
        emailAlerts,
        loginAlerts,
        twoStepEmailLock,
        requireMeetupPin,
        updatedAt: serverTimestamp(),
      });

      setSocialLinks(cleanSocials);
      showToast('Profile, media, socials & preferences synced across all devices');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `usersPublic/${user.uid}`);
    } finally {
      setSaving(false);
    }
  };

  const handleSavePrivacyAndSecurity = async () => {
    if (!user) return;
    setSavingPrivacy(true);
    try {
      await updateDoc(doc(db, 'usersPublic', user.uid), {
        privacySettings,
        publicSavedIds:
          privacySettings.showSavedAndFavorites !== false ? savedListingIds.slice(0, 60) : [],
        ...(privacySettings.showOnlineStatus === false ? { isOnline: false } : {}),
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'usersPrivate', user.uid), {
        loginAlerts,
        twoStepEmailLock,
        requireMeetupPin,
        updatedAt: serverTimestamp(),
      });
      showToast('Privacy & account security settings saved');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `usersPublic/${user.uid}`);
    } finally {
      setSavingPrivacy(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user) return;
    setUploadingAvatar(true);
    try {
      const isGif = file.type === 'image/gif' || /\.gif$/i.test(file.name);
      const uploadedUrl = await compressAndUploadImage(file, { preserveAnimation: true, maxDim: 1024 });
      const clipped = uploadedUrl.slice(0, 500);
      const nextStyle: AvatarMotionStyle = isGif ? 'gif' : avatarStyle;
      setAvatarUrl(clipped);
      if (isGif) setAvatarStyle('gif');
      await updateDoc(doc(db, 'usersPublic', user.uid), {
        avatarUrl: clipped,
        avatarStyle: nextStyle,
        updatedAt: serverTimestamp(),
      });
      showToast(isGif ? 'Animated GIF profile picture updated!' : 'Profile picture updated across all devices');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not upload profile picture');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user) return;
    setUploadingCover(true);
    try {
      const isGif = file.type === 'image/gif' || /\.gif$/i.test(file.name);
      const uploadedUrl = await compressAndUploadImage(file, { preserveAnimation: true, maxDim: 1920 });
      const clipped = uploadedUrl.slice(0, 500);
      const nextAnim: CoverAnimationMode = isGif
        ? 'gif'
        : coverAnimation === 'gif'
        ? 'pan_zoom'
        : coverAnimation;
      setCoverUrl(clipped);
      setCoverAnimation(nextAnim);
      await updateDoc(doc(db, 'usersPublic', user.uid), {
        coverUrl: clipped,
        coverAnimation: nextAnim,
        updatedAt: serverTimestamp(),
      });
      showToast(isGif ? 'Animated wall cover GIF updated!' : 'Wall cover picture updated across all devices');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not upload wall cover picture');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleProfileVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user) return;
    setUploadingVideo(true);
    try {
      const res = await uploadProfileShortVideo(file, 15.5);
      const clipped = res.url.slice(0, 500);
      setProfileVideoUrl(clipped);
      await updateDoc(doc(db, 'usersPublic', user.uid), {
        profileVideoUrl: clipped,
        updatedAt: serverTimestamp(),
      });
      showToast(`Profile intro video (${res.durationSec}s) saved!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not upload 10–15s profile video');
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleSendPhoneOtp = async () => {
    const cleanPhone = phone.trim();
    if (!cleanPhone) {
      showToast('Enter a mobile number with country code first.');
      return;
    }
    setOtpSending(true);
    try {
      const res = await apiFetch('/api/auth/send-phone-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: cleanPhone }),
      });
      const data = (await res.json()) as {
        challengeToken?: string;
        previewCode?: string;
        error?: string;
      };
      if (!res.ok || !data.challengeToken) {
        showToast(data.error || 'Could not generate phone OTP code.');
        return;
      }
      setOtpChallengeToken(data.challengeToken);
      setOtpPreviewHint(data.previewCode || null);
      setOtpCodeInput('');
      showToast('6-digit OTP verification code generated.');
    } catch {
      showToast('Network error sending OTP challenge.');
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyPhoneOtp = async () => {
    if (!user || !otpChallengeToken) return;
    setOtpVerifying(true);
    try {
      const res = await apiFetch('/api/auth/verify-phone-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeToken: otpChallengeToken, code: otpCodeInput.trim() }),
      });
      const data = (await res.json()) as { verified?: boolean; phone?: string; error?: string };
      if (!res.ok || !data.verified || !data.phone) {
        showToast(data.error || 'Incorrect or expired verification code.');
        return;
      }
      await updateDoc(doc(db, 'usersPrivate', user.uid), {
        phone: data.phone.slice(0, BLUEPRINT_LIMITS.PHONE_MAX),
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'usersPublic', user.uid), {
        phoneVerified: true,
        updatedAt: serverTimestamp(),
      });
      setOtpChallengeToken(null);
      setOtpCodeInput('');
      setOtpPreviewHint(null);
      showToast('Mobile number verified via OTP');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `usersPublic/${user.uid}`);
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleDetectLocalArea = async () => {
    setDetectingGps(true);
    try {
      const detected = await runAutoLocationDetector(true);
      if (detected.countryCode === homeCountry.code) {
        setStateName(detected.stateName);
        setCity(detected.cityName);
        setVillage(detected.villageName);
        showToast(`Area detected: ${detected.villageName}, ${detected.cityName}`);
      } else {
        showToast(
          `Your marketplace region is ${homeCountry.name}. Select your state/province, city, and village inside ${homeCountry.name}.`
        );
      }
    } finally {
      setDetectingGps(false);
    }
  };

  const handleUpdateMyListingStatus = async (item: Listing, status: ListingStatus) => {
    try {
      await updateDoc(doc(db, 'listings', item.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      showToast(`Listing marked as ${status}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${item.id}`);
    } finally {
      setOpenListingMenuId(null);
    }
  };

  const handleDeleteMyListing = async (listingId: string) => {
    try {
      await deleteDoc(doc(db, 'listings', listingId));
      showToast('Listing deleted');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `listings/${listingId}`);
    } finally {
      setOpenListingMenuId(null);
    }
  };

  const userApplicableTicks = useMemo(
    () => tickDefinitions.filter((t) => t.enabled && t.userApplicable),
    [tickDefinitions]
  );

  const grantedTickSet = useMemo(() => {
    const s = new Set<string>(userPublic?.grantedTicks || []);
    if (userPublic?.verificationStatus === 'verified' && s.size === 0) {
      s.add('identity_tick');
    }
    return s;
  }, [userPublic?.grantedTicks, userPublic?.verificationStatus]);

  const tickApplicationsAllowed = isFeatureEnabled('tick_applications');
  const subscriptionUpgradesAllowed = isFeatureEnabled('subscription_upgrades');
  const reviewsFeatureEnabled = isFeatureEnabled('seller_reviews');
  const classifiedsAllowed = isFeatureEnabled('classified_ads_posting');
  const storefrontCodAllowed = isFeatureEnabled('storefront_cod');
  const darkModeEnabled = isFeatureEnabled('dark_mode_switching');
  const currencyEnabled = isFeatureEnabled('currency_selector');
  const supportEnabled = isFeatureEnabled('support_help_center');
  const selfServeAdsEnabled = isFeatureEnabled('self_serve_ad_campaigns');
  const adsDisplayEnabled = isFeatureEnabled('sponsored_ads');
  const pinsEnabled = isFeatureEnabled('saved_alerts_pins');

  const handleSubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!tickApplicationsAllowed) {
      showToast('Verification tick applications are currently paused in your area.');
      return;
    }
    const cleanLast4 = docLast4.trim();
    if (!/^[a-zA-Z0-9]{4}$/.test(cleanLast4)) {
      showToast('Enter exactly the last 4 alphanumeric characters of your ID');
      return;
    }

    const reqId = `ver_${user.uid}_${Date.now()}`;
    const tickObj = tickDefinitions.find((t) => t.id === selectedTickType);
    setVerifying(true);
    try {
      await setDoc(doc(db, 'verificationRequests', reqId), {
        id: reqId,
        userId: user.uid,
        userName: (displayName || user.displayName || 'Member').slice(0, 80),
        countryCode: userPublic?.countryCode || homeCountry.code,
        requestKind: 'tick_verification',
        tickType: selectedTickType,
        documentType: docType,
        documentLast4: cleanLast4.toUpperCase(),
        status: 'pending',
        reviewNote: `Application for ${tickObj?.label || selectedTickType}`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setDocLast4('');
      showToast(`${tickObj?.shortLabel || 'Tick'} application submitted for Admin review`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `verificationRequests/${reqId}`);
    } finally {
      setVerifying(false);
    }
  };

  const handleRequestPlanChange = async (plan: SubscriptionPlan) => {
    if (!user) return;
    if (!subscriptionUpgradesAllowed && plan.id !== 'free') {
      showToast('Membership upgrades are currently paused in your area.');
      return;
    }
    setRequestingPlanId(plan.id);
    try {
      if (plan.id === 'free') {
        await updateDoc(doc(db, 'usersPublic', user.uid), {
          subscriptionTier: 'free',
          updatedAt: serverTimestamp(),
        });
        showToast(`Switched to ${plan.name}`);
        return;
      }

      const alreadyPending = verificationRequests.some(
        (r) =>
          r.userId === user.uid &&
          r.requestKind === 'subscription_upgrade' &&
          r.requestedPlanId === plan.id &&
          r.status === 'pending'
      );
      if (alreadyPending) {
        showToast(`Your upgrade request for ${plan.name} is already pending review.`);
        return;
      }

      let checkoutReference = '';
      const intentRes = await apiFetch('/api/payments/create-checkout-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemType: 'plan',
          itemId: plan.id,
          amountUsd: plan.monthlyPriceUsd,
        }),
      });
      if (intentRes.ok) {
        const intentData = (await intentRes.json()) as { reference?: string };
        checkoutReference = intentData.reference || '';
      }

      const reqId = `plan_${user.uid}_${Date.now()}`;
      const reviewNote = checkoutReference
        ? `Membership upgrade request: ${plan.name} ($${plan.monthlyPriceUsd}/mo) · Ref ${checkoutReference}`
        : `Membership upgrade request: ${plan.name} ($${plan.monthlyPriceUsd}/mo)`;
      await setDoc(doc(db, 'verificationRequests', reqId), {
        id: reqId,
        userId: user.uid,
        userName: (displayName || user.displayName || 'Member').slice(0, 80),
        countryCode: userPublic?.countryCode || homeCountry.code,
        requestKind: 'subscription_upgrade',
        requestedPlanId: plan.id,
        documentType: 'national_id',
        documentLast4: 'PLAN',
        status: 'pending',
        reviewNote: reviewNote.slice(0, 240),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(
        checkoutReference
          ? `Checkout confirmed (Ref ${checkoutReference}). ${plan.name} submitted for activation.`
          : `Upgrade request for ${plan.name} submitted to Admin`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'verificationRequests');
    } finally {
      setRequestingPlanId(null);
    }
  };

  const handleTogglePush = async () => {
    if (!user || !userPrivate) return;
    if (userPrivate.pushEnabled) {
      try {
        await updateDoc(doc(db, 'usersPrivate', user.uid), {
          pushEnabled: false,
          updatedAt: serverTimestamp(),
        });
        showToast('Browser push alerts paused');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `usersPrivate/${user.uid}`);
      }
    } else {
      await requestPushPermission();
    }
  };

  const handleToggleEmailAlerts = async () => {
    const next = !emailAlerts;
    setEmailAlerts(next);
    if (user && userPrivate) {
      try {
        await updateDoc(doc(db, 'usersPrivate', user.uid), {
          emailAlerts: next,
          updatedAt: serverTimestamp(),
        });
        showToast(next ? 'Email transaction summaries enabled' : 'Email summaries paused');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `usersPrivate/${user.uid}`);
      }
    }
  };

  const handleCopyProfileCard = async () => {
    const locParts = [
      countryHasIslands(homeCountry.code) ? island : '',
      activeCity.name,
      activeState.name,
      homeCountry.name,
    ].filter(Boolean);
    const summary = `${displayName || user?.displayName || 'Bikay Member'}${
      userPublic?.username ? ` (@${userPublic.username})` : ''
    } · ${locParts.join(', ')} · ${
      userPublic?.verificationStatus === 'verified' ? 'Verified Seller' : 'Local Member'
    } on Bikay\n${storefrontDirectUrl}`;
    try {
      await navigator.clipboard.writeText(summary);
      showToast('Seller profile card & link copied');
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = summary;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast('Seller profile card & link copied');
      } catch {
        showToast('Could not copy profile summary');
      }
    }
  };

  const handleDownloadAccountExport = () => {
    if (!user) return;
    const payload = {
      schemaVersion: '1.0',
      exportedAt: new Date().toISOString(),
      publicProfile: userPublic,
      privacySettings,
      privateSettings: userPrivate,
      myListings,
      orders,
      notificationsCount: notifications.length,
      pinnedFilters,
      pinnedListingIds,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bikay_account_${user.uid.slice(0, 8)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Downloaded your Bikay account data (JSON)');
  };

  const handleClearPinnedLocalCache = () => {
    clearPinnedShortcuts();
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:py-16 text-center">
        <div className="bk-surface border border-slate-200 dark:border-slate-800 p-6 sm:p-10 space-y-6">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 dark:bg-emerald-950/50">
            <ShieldCheck className="h-6 w-6 bk-primary-text" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Your Bikay Account, Shop &amp; Privacy Hub
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xl mx-auto">
              Create a free account in seconds to post ads, open your own shop, chat safely, and keep full control over your privacy across mobile and desktop.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-left">
            {[
              { icon: Search, title: 'Explore Free', desc: 'Browse local ads & shops' },
              { icon: Plus, title: 'Post in 15s', desc: 'Live camera & gallery' },
              { icon: Store, title: 'Open a Shop', desc: 'Storefront, COD & QR' },
              { icon: Lock, title: 'Private & Safe', desc: 'Masked area & PIN lock' },
            ].map((step) => {
              const IconComp = step.icon;
              return (
                <div
                  key={step.title}
                  className="bk-inset rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1"
                >
                  <IconComp className="h-4 w-4 bk-primary-text" />
                  <p className="text-xs font-bold text-slate-900 dark:text-white">{step.title}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{step.desc}</p>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => openAuthModal('register')}
              className="bk-btn-accent min-h-[46px] px-6 py-3 text-sm font-semibold cursor-pointer"
            >
              Create Free Account
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="bk-btn-primary min-h-[46px] px-6 py-3 text-sm font-semibold cursor-pointer"
            >
              Sign In
            </button>
            <PWAInstallButton />
          </div>
        </div>
      </div>
    );
  }

  const isBuyerRole = workspaceRole === 'buyer';
  const buyerOrdersCount = orders.filter((o) => o.buyerId === user.uid).length;
  const completedBuyerCount = orders.filter(
    (o) => o.buyerId === user.uid && o.escrowStatus === 'released'
  ).length;
  const activeAvatarSrc = userPublic?.avatarUrl || avatarUrl || user.photoURL || '';
  const storefrontOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const storefrontDirectUrl = `${storefrontOrigin}/?${
    userPublic?.username
      ? `store=${encodeURIComponent(userPublic.username)}`
      : `seller=${encodeURIComponent(user.uid)}`
  }`;

  const readinessSteps = [
    {
      id: 'name',
      label: 'Display Name',
      done: Boolean((userPublic?.displayName || user.displayName || '').trim()),
      targetTab: 'profile' as ProfileTab,
    },
    {
      id: 'username',
      label: '@Username Handle',
      done: Boolean(userPublic?.username),
      targetTab: 'profile' as ProfileTab,
    },
    {
      id: 'phone',
      label: 'Phone OTP Verified',
      done: Boolean(userPublic?.phoneVerified),
      targetTab: 'profile' as ProfileTab,
    },
    {
      id: 'location',
      label: 'City & State Set',
      done: Boolean(userPublic?.city && userPublic?.state),
      targetTab: 'profile' as ProfileTab,
    },
    isBuyerRole
      ? {
          id: 'delivery',
          label: 'Delivery Address',
          done: Boolean(userPrivate?.address?.trim()),
          targetTab: 'profile' as ProfileTab,
        }
      : {
          id: 'store',
          label: 'Storefront or Listing',
          done: Boolean(userPublic?.hasStore || myListings.length > 0),
          targetTab: 'profile' as ProfileTab,
        },
  ];
  const profileCompletenessPct = Math.round(
    (readinessSteps.filter((s) => s.done).length / readinessSteps.length) * 100
  );
  const missingReadinessSteps = readinessSteps.filter((s) => !s.done);

  const profileTabs: { id: ProfileTab; label: string; count?: number }[] = isBuyerRole
    ? [
        { id: 'hub', label: 'Account Hub' },
        { id: 'profile', label: 'Edit Profile & Address' },
        { id: 'storefront', label: 'Watchlist & Pinned', count: savedListings.length },
        { id: 'preferences', label: 'Settings & Alerts' },
        { id: 'trust', label: 'Verification & Safety', count: grantedTickSet.size },
        { id: 'privacy', label: 'Privacy & Data' },
      ]
    : [
        { id: 'hub', label: 'Account Hub' },
        { id: 'profile', label: 'Edit Profile & Store' },
        { id: 'storefront', label: 'Store (COD) & Ads', count: myListings.length },
        { id: 'preferences', label: 'Settings & Alerts' },
        { id: 'trust', label: 'Plans, Boosts & Ticks', count: grantedTickSet.size },
        { id: 'privacy', label: 'Privacy & Data' },
      ];

  const myOrdersTotalCount = orders.filter(
    (o) => o.buyerId === user.uid || o.sellerId === user.uid
  ).length;
  const activeTabLabel =
    activeTab === 'profile_menu'
      ? 'Profile'
      : profileTabs.find((t) => t.id === activeTab)?.label || 'Account Details';

  return (
    <div className="bk-container px-4 py-6 pb-24 sm:px-6 lg:px-8 space-y-6">
      {/* Full-Page Profile Identity Hero with Animated Wall Cover, Avatar, Intro Video, Bio/About & Social Links */}
      <div className="bk-surface overflow-hidden border border-slate-200 dark:border-slate-800">
        <ProfileCoverBackdrop
          coverUrl={coverUrl || userPublic?.coverUrl}
          coverFocus={coverFocus}
          coverAnimation={coverAnimation}
          dataSaverMode={dataSaverMode}
          heightClass="h-28 sm:h-40 lg:h-48"
        >
          <div className="absolute inset-x-0 top-0 flex items-center justify-end gap-2 p-3 sm:p-4">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              aria-label="Customize cover and media"
              title="Customize Cover & Media"
              className="bk-control inline-flex items-center gap-1.5 bg-black/55 hover:bg-black/75 backdrop-blur-sm border border-white/20 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white cursor-pointer min-h-[38px]"
            >
              <Camera className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Customize Cover &amp; Media</span>
              <span className="sm:hidden">Cover</span>
            </button>
            {onOpenActivity && (
              <button
                type="button"
                onClick={() => onOpenActivity('alerts')}
                aria-label="Notifications and alerts"
                title="Notifications"
                className="bk-control relative inline-flex h-[38px] w-[38px] items-center justify-center bg-black/55 hover:bg-black/75 backdrop-blur-sm border border-white/20 text-white cursor-pointer shrink-0"
              >
                <Bell className="h-4 w-4" />
                {unreadNotificationCount > 0 && (
                  <span
                    className="absolute -end-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono-tabular text-[9px] font-bold text-white"
                    style={{ backgroundColor: 'var(--bk-accent)' }}
                  >
                    {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </ProfileCoverBackdrop>

        <div className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="-mt-14 sm:-mt-16 relative z-10 shrink-0 self-start">
              <ProfileAvatar
                src={activeAvatarSrc}
                name={displayName || 'B'}
                styleMode={avatarStyle}
                fitMode={avatarFit}
                sizeClass="h-20 w-20 sm:h-24 sm:w-24 ring-4 ring-white dark:ring-[#121C1B]"
                roundedClass="rounded-2xl"
                showPresenceDot={privacySettings.showOnlineStatus !== false}
                presenceTier={privacySettings.showOnlineStatus !== false ? 'online' : 'offline'}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <div className="w-full sm:w-auto">
                <RoleSwitcher compact fullWidth />
              </div>
              {onViewProfile && (
                <button
                  type="button"
                  onClick={() =>
                    onViewProfile({
                      userId: user.uid,
                      displayName: userPublic?.displayName || user.displayName || 'Member',
                      verified: userPublic?.verificationStatus === 'verified',
                      countryCode: userPublic?.countryCode || homeCountry.code,
                      username: userPublic?.username,
                    })
                  }
                  className="bk-btn-primary inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                >
                  <Eye className="h-3.5 w-3.5 shrink-0" />
                  <span>Public View</span>
                </button>
              )}
              {!isBuyerRole && (
                <button
                  type="button"
                  onClick={() => setShowStoreQr(true)}
                  className="bk-control bk-inset inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bk-hover-primary whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
                >
                  <QrCode className="h-3.5 w-3.5 shrink-0" />
                  <span>Store QR</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex flex-col sm:flex-row sm:items-start gap-4 min-w-0 flex-1">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="space-y-1">
                  <h1 className="font-display text-xl sm:text-2xl font-bold leading-tight text-slate-900 dark:text-white break-words">
                    {userPublic?.displayName || user.displayName}
                  </h1>
                  <div className="flex flex-wrap items-center gap-2">
                    {userPublic?.username && (
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(storefrontDirectUrl);
                          showToast(`Copied storefront link (@${userPublic.username})`);
                        }}
                        className="font-mono-tabular text-xs font-semibold bk-primary-text hover:underline cursor-pointer break-all"
                        title="Copy direct @username storefront link"
                      >
                        @{userPublic.username}
                      </button>
                    )}
                    <VerificationTicksBadge
                      grantedTicks={userPublic?.grantedTicks}
                      legacyVerified={userPublic?.verificationStatus === 'verified'}
                      teamRoleTitle={userPublic?.teamRoleTitle}
                      subscriptionTier={userPublic?.subscriptionTier}
                      showLabels
                    />
                    {userPublic?.phoneVerified && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        <Phone className="h-3 w-3 shrink-0" />
                        Phone Verified
                      </span>
                    )}
                    <PresenceStatusBadge
                      profile={{
                        isOnline: privacySettings.showOnlineStatus !== false,
                        lastActiveAt: userPublic?.lastActiveAt || Date.now(),
                        privacySettings,
                      }}
                      language={language}
                      size="sm"
                    />
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  {user.email} · {[countryHasIslands(homeCountry.code) ? island : '', activeCity.name, activeState.name, homeCountry.name].filter(Boolean).join(', ')}
                  {!isBuyerRole ? ` · ${effectivePlan.name}` : ' · Buyer Account'}
                  {` · Username changes: ${userPublic?.usernameChangeCount || 0}`}
                  {isAdmin ? ' · Admin' : ''}
                </p>
                {!isBuyerRole && userPublic?.hasStore && userPublic.storeName && (
                  <p className="inline-flex flex-wrap items-center gap-1.5 text-xs font-semibold bk-accent-text">
                    <Store className="h-3.5 w-3.5" />
                    Store: {userPublic.storeName}
                    {userPublic.storeCodEnabled ? ' · Cash on Delivery Enabled' : ''}
                    {typeof userPublic.avgResponseMinutes === 'number' && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                        · <Clock className="h-3 w-3" /> Replies in ~{userPublic.avgResponseMinutes} mins
                      </span>
                    )}
                  </p>
                )}

                {(bio || userPublic?.bio) && (
                  <p className="pt-1 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
                    {bio || userPublic?.bio}
                  </p>
                )}

                {(about || userPublic?.about) && (
                  <div className="pt-0.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    <p className={showHeroAboutExpanded ? '' : 'line-clamp-2'}>
                      {about || userPublic?.about}
                    </p>
                    {(about || userPublic?.about || '').length > 120 && (
                      <button
                        type="button"
                        onClick={() => setShowHeroAboutExpanded((v) => !v)}
                        className="mt-0.5 text-[11px] font-semibold bk-primary-text hover:underline cursor-pointer"
                      >
                        {showHeroAboutExpanded ? 'Show less' : 'Read full about'}
                      </button>
                    )}
                  </div>
                )}

                {Object.values(socialLinks).some((v) => Boolean(v && v.trim())) && (
                  <div className="pt-2">
                    <SocialMediaLinksBar socialLinks={socialLinks} showLabels compact />
                  </div>
                )}
              </div>
            </div>

            {(profileVideoUrl || userPublic?.profileVideoUrl) && (
              <div className="w-full lg:w-64 shrink-0 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-black shadow-sm">
                <div className="relative aspect-video w-full">
                  <video
                    src={profileVideoUrl || userPublic?.profileVideoUrl}
                    controls
                    playsInline
                    muted
                    loop
                    preload="metadata"
                    className="h-full w-full object-cover"
                  />
                  <span className="pointer-events-none absolute top-2 start-2 inline-flex items-center gap-1 rounded-md bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white">
                    <Video className="h-3 w-3 bk-accent-text" />
                    Profile Video
                  </span>
                </div>
              </div>
            )}
          </div>

        {/* Role-Contextual 4-Column Account Scorecard + Completeness */}
        <div className="grid grid-cols-2 gap-4 border-t border-slate-100 dark:border-slate-800 pt-5 sm:grid-cols-4">
          {isBuyerRole ? (
            <>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Escrow Purchases</p>
                <p className="mt-1 font-mono-tabular text-xl font-bold bk-primary-text">
                  {buyerOrdersCount}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Completed Deliveries</p>
                <p className="mt-1 font-mono-tabular text-xl font-bold text-slate-900 dark:text-white">
                  {completedBuyerCount}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Watchlist &amp; Followed</p>
                <p className="mt-1 font-mono-tabular text-xl font-bold bk-accent-text">
                  {savedListingIds.length} · {followedSellerIds.length}
                </p>
              </div>
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Account Readiness</span>
                  <span className="font-mono-tabular font-semibold bk-primary-text">
                    {profileCompletenessPct}%
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${profileCompletenessPct}%`, backgroundColor: 'var(--bk-primary)' }}
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">My Listings</p>
                <p className="mt-1 font-mono-tabular text-xl font-bold text-slate-900 dark:text-white">
                  {myListings.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Completed Sales</p>
                <p className="mt-1 font-mono-tabular text-xl font-bold bk-primary-text">
                  {userPublic?.completedSales || 0}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Seller Rating</p>
                <p className="mt-1 font-mono-tabular text-xl font-bold text-slate-900 dark:text-white">
                  {userPublic && userPublic.ratingCount > 0
                    ? `${userPublic.ratingAvg.toFixed(1)} (${userPublic.ratingCount})`
                    : 'No reviews yet'}
                </p>
              </div>
              <div>
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>Store Setup</span>
                  <span className="font-mono-tabular font-semibold bk-accent-text">
                    {profileCompletenessPct}%
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${profileCompletenessPct}%`, backgroundColor: 'var(--bk-accent)' }}
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Actionable Readiness Checklist when < 100% */}
        {missingReadinessSteps.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-4 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Complete next for higher trust:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {missingReadinessSteps.map((step) => (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setActiveTab(step.targetTab)}
                  className="bk-control inline-flex items-center gap-1 border border-slate-200 dark:border-slate-700 bk-inset px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 bk-hover-primary cursor-pointer"
                >
                  <Plus className="h-3 w-3 bk-accent-text" />
                  {step.label}
                </button>
              ))}
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Desktop Sidebar Rail + Mobile Segmented Tabs + Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <aside className="hidden lg:block lg:col-span-3 sticky top-20 space-y-3">
          <div className="bk-surface border border-slate-200 dark:border-slate-800 p-3 space-y-1">
            <p className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {isBuyerRole ? 'Buyer Account' : 'Seller & Store Account'}
            </p>
            {profileTabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`bk-control flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer min-h-[42px] ${
                    active
                      ? 'bk-btn-primary'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="truncate">{tab.label}</span>
                  {typeof tab.count === 'number' && (
                    <span className={`font-mono-tabular text-[11px] ${active ? 'text-white/90' : 'text-slate-400'}`}>
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </aside>

        {/* Mobile/Tablet Quick Sub-Navigation Bar when inside a sub-page */}
        {activeTab !== 'hub' && (
          <div className="lg:hidden flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('hub')}
              className="bk-control bk-surface inline-flex items-center gap-2 border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[44px]"
            >
              <ArrowLeft className="h-4 w-4 bk-primary-text" />
              <span>Account</span>
            </button>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
              {activeTabLabel}
            </span>
          </div>
        )}

        <div className="lg:col-span-9 min-w-0 space-y-6">

      {/* TAB 0: CLEAN ACCOUNT HUB (1-Tap Visual Quick Tiles + Chevron Settings List) */}
      {activeTab === 'hub' && (
        <div className="space-y-5">
          {/* Top Visual Quick Tiles: Orders, Favourites, Cart, Wallet */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <button
              type="button"
              onClick={() =>
                onOpenActivity ? onOpenActivity('orders') : setActiveTab('storefront')
              }
              className="bk-surface bk-hover-primary flex flex-col items-start gap-2 border border-slate-200 dark:border-slate-800 p-4 text-left transition-all active:scale-[0.98] cursor-pointer min-h-[88px]"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-300">
                <ShoppingBag className="h-5 w-5" />
              </span>
              <div className="min-w-0 w-full">
                <p className="text-sm font-bold text-slate-900 dark:text-white">Orders</p>
                <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                  {myOrdersTotalCount} active &amp; past
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                onOpenActivity ? onOpenActivity('saved') : setActiveTab('storefront')
              }
              className="bk-surface bk-hover-accent flex flex-col items-start gap-2 border border-slate-200 dark:border-slate-800 p-4 text-left transition-all active:scale-[0.98] cursor-pointer min-h-[88px]"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300">
                <Heart className="h-5 w-5" />
              </span>
              <div className="min-w-0 w-full">
                <p className="text-sm font-bold text-slate-900 dark:text-white">Favourites</p>
                <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                  {savedListingIds.length} saved items
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setShowCartDrawer(true)}
              className="bk-surface bk-hover-primary flex flex-col items-start gap-2 border border-slate-200 dark:border-slate-800 p-4 text-left transition-all active:scale-[0.98] cursor-pointer min-h-[88px]"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-300">
                <ShoppingCart className="h-5 w-5" />
              </span>
              <div className="min-w-0 w-full">
                <p className="text-sm font-bold text-slate-900 dark:text-white">Cart</p>
                <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                  {cartCount} {cartCount === 1 ? 'item' : 'items'} in cart
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setShowWalletModal(true)}
              className="bk-surface bk-hover-primary flex flex-col items-start gap-2 border border-slate-200 dark:border-slate-800 p-4 text-left transition-all active:scale-[0.98] cursor-pointer min-h-[88px]"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-300">
                <Wallet className="h-5 w-5" />
              </span>
              <div className="min-w-0 w-full">
                <p className="text-sm font-bold text-slate-900 dark:text-white">Wallet</p>
                <p className="font-mono-tabular truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {isWalletEnabled
                    ? wallet?.hideBalanceInHeader
                      ? 'Balance hidden'
                      : formatCurrency(
                          wallet?.balance ?? 0,
                          wallet?.currency || homeCountry.currency,
                          currency
                        )
                    : 'Paused'}
                </p>
              </div>
            </button>
          </div>

          {/* Highlighted Promo Banner: Buy Discounted Packages */}
          <button
            type="button"
            onClick={() =>
              onOpenActivity ? onOpenActivity('packages') : setActiveTab('trust')
            }
            className="bk-surface bk-active-accent flex w-full items-center justify-between gap-4 border p-4 sm:p-5 text-left transition-all hover:opacity-95 active:scale-[0.99] cursor-pointer min-h-[72px]"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bk-btn-accent shadow-sm">
                <Sparkles className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Buy Discounted Packages
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                  Save more on Spotlight Ad Boosts, Pro Store plans &amp; featured listings
                </p>
              </div>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 bk-accent-text" />
          </button>

          {/* Section 1: Everyday Account Essentials */}
          <div className="space-y-2">
            <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Account &amp; Preferences
            </p>
            <div className="bk-surface divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 overflow-hidden">
              {[
                {
                  id: 'profile_menu',
                  title: 'My Profile & Local Area',
                  subtitle:
                    [island, activeCity.name, activeState.name, homeCountry.name]
                      .filter(Boolean)
                      .join(', ') || 'Name, photo, @username & address',
                  icon: User,
                  tone: 'bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-300',
                  onClick: () => setActiveTab('profile_menu'),
                },
                {
                  id: 'notifications',
                  title: 'Notifications & Alerts',
                  subtitle:
                    unreadNotificationCount > 0
                      ? `${unreadNotificationCount} unread alerts waiting for you`
                      : 'Order updates, price drops & messages',
                  icon: Bell,
                  tone: 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-300',
                  onClick: () =>
                    onOpenActivity ? onOpenActivity('alerts') : setActiveTab('preferences'),
                },
                {
                  id: 'settings',
                  title: 'Language, Currency & Theme',
                  subtitle: `${language.toUpperCase()} · ${currency} · ${radiusKm >= 2500 ? 'Countrywide' : `${radiusKm} km radius`}`,
                  icon: SlidersHorizontal,
                  tone: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200',
                  onClick: () => setActiveTab('preferences'),
                },
                {
                  id: 'privacy',
                  title: 'Privacy, Security & Data',
                  subtitle: 'Export JSON, safety switches & hidden ads',
                  icon: Shield,
                  tone: 'bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-300',
                  onClick: () => setActiveTab('privacy'),
                },
                ...(supportEnabled
                  ? [
                      {
                        id: 'help',
                        title: 'Help & Support Center',
                        subtitle: 'Order protection, safety tips & tickets',
                        icon: LifeBuoy,
                        tone: 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-600 dark:text-cyan-300',
                        onClick: () =>
                          openSupportCenter({ initialTab: 'solutions', pageContext: 'profile' }),
                      },
                    ]
                  : []),
              ].map((row) => {
                const Icon = row.icon;
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={row.onClick}
                    className="flex w-full items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-start hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer min-h-[60px]"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${row.tone}`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {row.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {row.subtitle}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 rtl:rotate-180" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 2: Seller Store, Verification & Admin Tools */}
          <div className="space-y-2">
            <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {isBuyerRole ? 'Selling & Trust Badges' : 'Seller Store & Growth'}
            </p>
            <div className="bk-surface divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 overflow-hidden">
              {[
                {
                  id: 'my_ads',
                  title: 'My Ads & Store Inventory',
                  subtitle: `${myListings.length} posted · 1-tap Mark Sold, -10% Price & Boost`,
                  icon: LayoutGrid,
                  tone: 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300',
                  onClick: () =>
                    onOpenActivity ? onOpenActivity('my_ads') : setActiveTab('storefront'),
                },
                {
                  id: 'verification',
                  title: 'Verification, Ticks & Plans',
                  subtitle: `${effectivePlan.name} · ${grantedTickSet.size} earned trust tick(s)`,
                  icon: ShieldCheck,
                  tone: 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-300',
                  onClick: () => setActiveTab('trust'),
                },
                ...(onNavigateAdmin
                  ? [
                      {
                        id: 'admin',
                        title: isSuperAdmin ? 'Super Admin Control Panel' : 'Team Operations Dashboard',
                        subtitle: 'Manage listings, countries, themes, templates & users',
                        icon: ShieldCheck,
                        tone: 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300',
                        onClick: onNavigateAdmin,
                      },
                    ]
                  : []),
              ].map((row) => {
                const Icon = row.icon;
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={row.onClick}
                    className="flex w-full items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-start hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer min-h-[60px]"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${row.tone}`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {row.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {row.subtitle}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 rtl:rotate-180" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Share Link, Install App + Sign Out Footer Row */}
          <div className="bk-surface border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <PWAInstallButton />
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(storefrontDirectUrl);
                  void handleCopyProfileCard();
                }}
                className="bk-control inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[44px]"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Store Link</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="bk-control inline-flex items-center gap-2 border border-rose-200 dark:border-rose-900 px-4 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer min-h-[44px]"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}

      {/* SUB-MENU: PROFILE CHOOSER (Edit Profile vs Public Profile) */}
      {activeTab === 'profile_menu' && (
        <div className="bk-surface border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-5 py-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Profile Options
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Choose whether to update your profile details or preview how buyers see you.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('hub')}
              className="hidden lg:inline-flex items-center gap-1.5 text-xs font-semibold bk-primary-text hover:underline cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Account Hub</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer min-h-[64px]"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-300">
                <User className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Edit Profile &amp; Local Address
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Update name, photo, @username, phone OTP, COD store &amp; area
                </p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          </button>

          {onViewProfile && (
            <button
              type="button"
              onClick={() =>
                onViewProfile({
                  userId: user.uid,
                  displayName: userPublic?.displayName || user.displayName || 'Member',
                  verified: userPublic?.verificationStatus === 'verified',
                  countryCode: userPublic?.countryCode || homeCountry.code,
                })
              }
              className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer min-h-[64px]"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-300">
                  <Eye className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Public Profile
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Preview your storefront, published ads, trust badges &amp; buyer reviews
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
            </button>
          )}

          {!isBuyerRole && (
            <button
              type="button"
              onClick={() => setShowStoreQr(true)}
              className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer min-h-[64px]"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-300">
                  <QrCode className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Store QR Poster &amp; Direct Link
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Print or share your storefront QR code with walk-in buyers
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
            </button>
          )}
        </div>
      )}

      {/* TAB 1: PROFILE & LOCAL ADDRESS */}
      {activeTab === 'profile' && (
        <form
          onSubmit={(e) => void handleSaveProfile(e)}
          className="bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Public Profile, Username, Store & Local Area
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Update your @username, register your Cash on Delivery (COD) Store, and select your state/province, city, and village in {homeCountry.name}.
              </p>
            </div>
            <button
              type="button"
              disabled={detectingGps}
              onClick={() => void handleDetectLocalArea()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {detectingGps ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Navigation className="h-3.5 w-3.5 bk-accent-text" />
              )}
              Detect GPS Area
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Public Display Name
                </label>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  {displayName.length}/{BLUEPRINT_LIMITS.DISPLAY_NAME_MAX}
                </span>
              </div>
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.DISPLAY_NAME_MAX}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2 text-sm min-h-[42px]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Public Username (@handle)
                </label>
                <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                  Changed {userPublic?.usernameChangeCount || 0}×
                </span>
              </div>
              <div className="relative mt-1.5">
                <AtSign className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  maxLength={32}
                  value={username}
                  onChange={(e) =>
                    setUsername(
                      e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_')
                    )
                  }
                  placeholder="your_username"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset pl-9 pr-3 py-2 font-mono-tabular text-sm min-h-[42px]"
                />
              </div>
              {(() => {
                const candidate = username.trim().toLowerCase().replace(/^_+|_+$/g, '');
                if (!candidate) return null;
                if (candidate.length < 3) {
                  return (
                    <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">
                      Username must be at least 3 characters.
                    </p>
                  );
                }
                const check = isUsernameReservedOrTaken(candidate, user?.uid);
                if (check.blocked && !isSuperAdmin) {
                  return (
                    <p className="mt-1 text-[11px] font-semibold text-red-600 dark:text-red-400">
                      {check.reason || 'This @handle is reserved or already taken.'}
                    </p>
                  );
                }
                return (
                  <p className="mt-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    @{candidate} is {isSuperAdmin && check.blocked ? 'reserved (Super Admin override allowed)' : 'available'}
                  </p>
                );
              })()}
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Personal profile (@username) is for Classified Ads, liking, saving &amp; following. Shops use their own separate @shopusername.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Private Phone (Only visible to you)
                </label>
                {userPublic?.phoneVerified ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <Check className="h-3 w-3" />
                    Verified
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={otpSending}
                    onClick={() => void handleSendPhoneOtp()}
                    className="text-[11px] font-semibold bk-primary-text hover:underline cursor-pointer"
                  >
                    {otpSending ? 'Sending...' : 'Verify OTP'}
                  </button>
                )}
              </div>
              <input
                type="tel"
                maxLength={BLUEPRINT_LIMITS.PHONE_MAX}
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setOtpChallengeToken(null);
                  setOtpPreviewHint(null);
                }}
                placeholder="+92 300 0000000"
                className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2 text-sm min-h-[42px]"
              />
              {otpChallengeToken && (
                <div className="mt-2 space-y-1.5 rounded-xl border bk-primary-soft p-2.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                    <span>Enter 6-digit OTP</span>
                    {otpPreviewHint && (
                      <span className="font-mono-tabular font-bold bk-primary-text">
                        Code: {otpPreviewHint}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      maxLength={6}
                      value={otpCodeInput}
                      onChange={(e) => setOtpCodeInput(e.target.value.replace(/[^0-9]/g, ''))}
                      placeholder="123456"
                      className="bk-surface w-full rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 font-mono-tabular text-xs"
                    />
                    <button
                      type="button"
                      disabled={otpVerifying}
                      onClick={() => void handleVerifyPhoneOtp()}
                      className="bk-btn-primary px-3 py-1.5 text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      {otpVerifying ? '...' : 'Confirm'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Seller Store (COD) Registration Box — Shown ONLY in Seller Mode */}
          {!isBuyerRole ? (
            <div className="bk-inset space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <ToggleSwitch
                checked={hasStore}
                onChange={() => setHasStore((v) => !v)}
                label="Register Seller Store (Cash on Delivery Products)"
                description="Separate your business/retail Store (with COD shipping) from your personal used/new Classified Ads"
                icon={<Store className="h-4 w-4 bk-accent-text" />}
              />

              {hasStore && (
                <div className="grid grid-cols-1 gap-4 border-t border-slate-200 dark:border-slate-800 pt-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Store Name
                    </label>
                    <input
                      type="text"
                      required={hasStore}
                      maxLength={BLUEPRINT_LIMITS.STORE_NAME_MAX}
                      value={storeName}
                      onChange={(e) => setStoreName(e.target.value)}
                      placeholder={`e.g. ${activeCity.name} Super Store`}
                      className="bk-surface mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-sm min-h-[42px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Store Tagline & Delivery Policy
                    </label>
                    <input
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.STORE_TAGLINE_MAX}
                      value={storeTagline}
                      onChange={(e) => setStoreTagline(e.target.value)}
                      placeholder="Cash on Delivery nationwide · 7-day check warranty"
                      className="bk-surface mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-sm min-h-[42px]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <ToggleSwitch
                      checked={storeCodEnabled}
                      onChange={() => setStoreCodEnabled((v) => !v)}
                      label="Cash on Delivery (COD) Active for Store Products"
                      description="Buyers can order your store products and pay cash on delivery"
                      icon={<Truck className="h-4 w-4 bk-primary-text" />}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Local City Delivery Fee ({currency})
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      step="any"
                      value={localDeliveryFee}
                      onChange={(e) => setLocalDeliveryFee(e.target.value)}
                      placeholder="0 (Free local delivery)"
                      className="bk-surface mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 font-mono-tabular text-sm min-h-[42px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Nationwide Delivery Fee ({currency})
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      step="any"
                      value={nationalDeliveryFee}
                      onChange={(e) => setNationalDeliveryFee(e.target.value)}
                      placeholder="e.g. 5"
                      className="bk-surface mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 font-mono-tabular text-sm min-h-[42px]"
                    />
                  </div>

                  {/* My Shop Quick Hub */}
                  <div className="sm:col-span-2 bk-surface flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 p-3.5">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        My Shop Quick Hub ·{' '}
                        <span className="font-mono-tabular bk-primary-text">
                          {myListings.filter((l) => l.listingMode === 'store_product').length} Store Products
                        </span>
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {storeCodEnabled ? 'COD Active' : 'Escrow Online'} · Instant storefront &amp; QR tools
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {onViewProfile && user && (
                        <button
                          type="button"
                          onClick={() =>
                            onViewProfile({
                              userId: user.uid,
                              displayName: storeName || userPublic?.displayName || 'My Shop',
                              verified: userPublic?.verificationStatus === 'verified',
                              countryCode: userPublic?.countryCode,
                            })
                          }
                          className="bk-control inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>Open Public Shop</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowStoreQr(true)}
                        className="bk-control inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <QrCode className="h-3.5 w-3.5 bk-accent-text" />
                        <span>QR Flyer</span>
                      </button>
                      {onOpenSell && (
                        <button
                          type="button"
                          onClick={() => onOpenSell('store_product')}
                          className="bk-btn-accent inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add Shop Product</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bk-inset flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <div>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  Selling items or running a Cash on Delivery Store?
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Switch to Seller Mode to configure store name, COD delivery fees, and QR posters.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWorkspaceRole('seller')}
                className="bk-btn-accent px-3.5 py-2 text-xs font-semibold cursor-pointer shrink-0 min-h-[40px]"
              >
                Switch to Seller Mode
              </button>
            </div>
          )}

          {/* Multi-Shop Portfolio Summary (Free: 1 · Pro: 5 · Gold: 10) */}
          <div className="bk-inset rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Store className="h-4 w-4 bk-primary-text" />
                  <span>My Registered Shops (Separate @shopusername Handles)</span>
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Used {usageQuota.activeShopsCount} / {usageQuota.maxShops < 0 ? 'Unlimited' : usageQuota.maxShops} shop slots · Free: 1 · Pro: 5 · Gold: 10
                </p>
              </div>
              {onNavigateShops && (
                <button
                  type="button"
                  onClick={onNavigateShops}
                  className="bk-btn-primary px-3 py-1.5 text-xs font-semibold cursor-pointer min-h-[34px]"
                >
                  {myShops.length === 0 ? 'Register Free Shop →' : 'Manage All Shops →'}
                </button>
              )}
            </div>

            {myShops.length > 0 && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {myShops.map((shop) => {
                  const sStats = getTargetSocialStats('shop', shop.id);
                  const shopProdCount = myListings.filter((l) => l.shopId === shop.id).length;
                  return (
                    <div
                      key={shop.id}
                      className="bk-surface flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-700 p-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-bold leading-snug text-slate-900 dark:text-white break-words">
                          {shop.shopName}
                        </p>
                        <p className="font-mono-tabular text-xs font-semibold bk-primary-text break-all">
                          @{shop.shopUsername}
                        </p>
                        <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                          {shopProdCount} products · {sStats.followersCount} followers
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {onOpenCreateAd && (selfServeAdsEnabled || isAdmin) && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenCreateAd(undefined, undefined, undefined, { prefillShop: shop })
                            }
                            className="bk-btn-accent px-2.5 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                          >
                            Sponsor
                          </button>
                        )}
                        {onOpenShop && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenShop({
                                shopId: shop.id,
                                shopUsername: shop.shopUsername,
                                ownerId: shop.ownerId,
                              })
                            }
                            className="bk-control border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            Open
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Short Bio & Extended About */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Short Bio (Shown on Profile &amp; Store Products Page)
                </label>
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  {bio.length}/{BLUEPRINT_LIMITS.BIO_MAX}
                </span>
              </div>
              <textarea
                rows={3}
                maxLength={BLUEPRINT_LIMITS.BIO_MAX}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Quick intro: what you sell, meetup spots, COD availability..."
                className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  About Me / Full Story (4 to 5,000 words · Shown on Profile &amp; Storefront)
                </label>
                {(() => {
                  const wc = about.trim() ? about.trim().split(/\s+/).length : 0;
                  const tooShort = wc > 0 && wc < BLUEPRINT_LIMITS.ABOUT_MIN_WORDS;
                  const tooLong = wc > BLUEPRINT_LIMITS.ABOUT_MAX_WORDS;
                  return (
                    <span
                      className={`font-mono-tabular text-[11px] ${
                        tooShort || tooLong ? 'font-semibold text-amber-600 dark:text-amber-400' : 'text-slate-400'
                      }`}
                    >
                      {wc.toLocaleString()}/{BLUEPRINT_LIMITS.ABOUT_MAX_WORDS.toLocaleString()} words
                    </span>
                  );
                })()}
              </div>
              <textarea
                rows={5}
                maxLength={BLUEPRINT_LIMITS.ABOUT_MAX}
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                placeholder="Share 4 to 5,000 words about your background, specialties, warranty terms, business hours, and delivery coverage..."
                className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          {/* Media Studio: Animated Avatar/GIF, Animated Wall Cover & 10-15s Short Video */}
          <div className="bk-inset rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <Sparkles className="h-4 w-4 bk-accent-text" />
                  Profile Picture, Animated Wall Cover &amp; 10–15s Video Studio
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Upload static photos, animated GIFs, animated cover effects, or a 10–15 second intro video.
                </p>
              </div>
            </div>

            {/* 1. Profile Picture / Animated Picture */}
            <div className="bk-surface rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                1. Profile Picture &amp; Animated Frame (Supports JPG, PNG, WebP &amp; Animated GIF)
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <ProfileAvatar
                  src={activeAvatarSrc}
                  name={displayName || 'B'}
                  styleMode={avatarStyle}
                  fitMode={avatarFit}
                  sizeClass="h-16 w-16"
                  roundedClass="rounded-2xl"
                />
                <label className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bk-hover-primary cursor-pointer min-h-[42px]">
                  {uploadingAvatar ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Camera className="h-3.5 w-3.5 bk-accent-text" />
                  )}
                  <span>{uploadingAvatar ? 'Uploading...' : 'Upload Photo / GIF'}</span>
                  <input
                    type="file"
                    accept="image/*,.gif"
                    disabled={uploadingAvatar}
                    onChange={(e) => void handleAvatarUpload(e)}
                    className="hidden"
                  />
                </label>
                <input
                  type="url"
                  maxLength={500}
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="Or paste photo/GIF URL (https://...)"
                  className="bk-control min-w-[200px] flex-1 border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2 text-sm min-h-[42px]"
                />
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl('')}
                    className="bk-control border border-rose-200 dark:border-rose-900 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer min-h-[42px]"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Avatar Animation Effect
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {AVATAR_MOTION_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAvatarStyle(opt.id)}
                        className={`bk-control border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer min-h-[34px] ${
                          avatarStyle === opt.id
                            ? 'bk-btn-primary border-transparent'
                            : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Auto-Adjust Picture Framing
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'cover', label: 'Auto Fill' },
                        { id: 'contain', label: 'Fit Full Picture' },
                        { id: 'top', label: 'Focus Face / Top' },
                        { id: 'center', label: 'Center Crop' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAvatarFit(opt.id)}
                        className={`bk-control border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer min-h-[34px] ${
                          avatarFit === opt.id
                            ? 'bk-btn-accent border-transparent'
                            : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Background Wall Cover (Static, Animated GIF, or Animated Motion Wall) */}
            <div className="bk-surface rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  2. Background Wall Cover (Auto-Adjustable Picture or Animated Wall)
                </p>
                {coverUrl && (
                  <button
                    type="button"
                    onClick={() => setCoverUrl('')}
                    className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    Remove Cover Image
                  </button>
                )}
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                <ProfileCoverBackdrop
                  coverUrl={coverUrl}
                  coverFocus={coverFocus}
                  coverAnimation={coverAnimation}
                  dataSaverMode={dataSaverMode}
                  heightClass="h-28 sm:h-36"
                >
                  <div className="absolute bottom-2.5 start-3 text-xs font-semibold text-white/95">
                    Live Wall Preview ({coverFocus.toUpperCase()} · {coverAnimation.replace('_', ' ')})
                  </div>
                </ProfileCoverBackdrop>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <label className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bk-hover-primary cursor-pointer min-h-[42px]">
                  {uploadingCover ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ImageIcon className="h-3.5 w-3.5 bk-primary-text" />
                  )}
                  <span>{uploadingCover ? 'Uploading...' : 'Upload Wall Photo / GIF'}</span>
                  <input
                    type="file"
                    accept="image/*,.gif"
                    disabled={uploadingCover}
                    onChange={(e) => void handleCoverUpload(e)}
                    className="hidden"
                  />
                </label>
                <input
                  type="url"
                  maxLength={500}
                  value={coverUrl}
                  onChange={(e) => setCoverUrl(e.target.value)}
                  placeholder="Or paste cover / GIF URL (https://...)"
                  className="bk-control min-w-[200px] flex-1 border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2 text-sm min-h-[42px]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Wall Animation Style
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {COVER_ANIMATION_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCoverAnimation(opt.id)}
                        className={`bk-control border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer min-h-[34px] ${
                          coverAnimation === opt.id
                            ? 'bk-btn-primary border-transparent'
                            : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    Auto-Adjustable Wall Alignment
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'auto', label: 'Auto Smart Fit' },
                        { id: 'center', label: 'Center' },
                        { id: 'top', label: 'Top Align' },
                        { id: 'bottom', label: 'Bottom Align' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setCoverFocus(opt.id)}
                        className={`bk-control border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer min-h-[34px] ${
                          coverFocus === opt.id
                            ? 'bk-btn-accent border-transparent'
                            : 'bk-inset border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Short 10-15 Second Profile Video */}
            <div className="bk-surface rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    3. Short 10–15 Second Profile Intro Video
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Welcome buyers or showcase your shop in a quick 10–15s MP4/WebM clip on your Profile &amp; Storefront.
                  </p>
                </div>
                {profileVideoUrl && (
                  <button
                    type="button"
                    onClick={() => setProfileVideoUrl('')}
                    className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    Remove Video
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bk-hover-primary cursor-pointer min-h-[42px]">
                  {uploadingVideo ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Video className="h-3.5 w-3.5 bk-accent-text" />
                  )}
                  <span>{uploadingVideo ? 'Uploading Video...' : 'Upload 10–15s Video'}</span>
                  <input
                    type="file"
                    accept="video/*"
                    disabled={uploadingVideo}
                    onChange={(e) => void handleProfileVideoUpload(e)}
                    className="hidden"
                  />
                </label>
                <input
                  type="url"
                  maxLength={500}
                  value={profileVideoUrl}
                  onChange={(e) => setProfileVideoUrl(e.target.value)}
                  placeholder="Or paste MP4/WebM short clip URL (https://...)"
                  className="bk-control min-w-[200px] flex-1 border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2 text-sm min-h-[42px]"
                />
              </div>

              {profileVideoUrl && (
                <div className="max-w-sm overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-black">
                  <video
                    src={profileVideoUrl}
                    controls
                    playsInline
                    muted
                    loop
                    preload="metadata"
                    className="aspect-video w-full object-cover"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Connected Social Media Accounts Manager */}
          <div className="bk-inset rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <Globe className="h-4 w-4 bk-primary-text" />
                  Social Media Accounts &amp; Direct Contact Icons
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enter your @username, WhatsApp number, or full link — icons appear on your Profile and Seller Storefront.
                </p>
              </div>
              {Object.keys(sanitizeSocialLinksMap(socialLinks)).length > 0 && (
                <div className="shrink-0">
                  <SocialMediaLinksBar socialLinks={socialLinks} compact />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {SOCIAL_PLATFORMS.map((plat) => (
                <div
                  key={plat.id}
                  className="bk-surface rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1.5"
                >
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border ${plat.bgClass}`}
                    >
                      <SocialPlatformBrandIcon platform={plat.id} className="h-4 w-4" />
                    </span>
                    <span>{plat.label}</span>
                  </label>
                  <input
                    type="text"
                    maxLength={180}
                    value={socialLinks[plat.id] || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSocialLinks((prev) => {
                        const next = { ...prev };
                        if (val.trim()) next[plat.id] = val;
                        else delete next[plat.id];
                        return next;
                      });
                    }}
                    placeholder={plat.placeholder}
                    className="bk-inset w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs min-h-[38px]"
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Private Pickup / Delivery Street Address (Only visible to you)
            </label>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.ADDRESS_MAX}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Optional landmark or safe meetup hub"
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2 text-sm"
            />
          </div>

          <CascadingLocationSelector
            mode="form"
            countryCode={homeCountry.code}
            lockCountry
            title={`Country & Local Market: ${homeCountry.name} (${homeCountry.code})`}
            stateName={stateName}
            cityName={city}
            villageName={village}
            onChangeState={(nextS) => setStateName(nextS)}
            onChangeCity={(nextC) => setCity(nextC)}
            onChangeVillage={(nextV) => setVillage(nextV)}
            onPickQuickMatch={(match) => {
              const targetState =
                homeCountry.states.find((s) => s.name === match.stateName) ||
                homeCountry.states[0];
              setStateName(targetState.name);
              setCity(match.cityName !== 'ALL' ? match.cityName : targetState.cities[0]?.name || '');
              setVillage(
                match.villageName !== 'ALL'
                  ? match.villageName
                  : targetState.cities[0]?.villages[0]?.name || ''
              );
            }}
            showIslandField={countryHasIslands(homeCountry.code)}
            islandName={island}
            onChangeIsland={setIsland}
          />

          <button
            type="submit"
            disabled={saving}
            className="bk-btn-primary inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold disabled:opacity-60 cursor-pointer min-h-[44px]"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Save &amp; Sync Profile</span>
          </button>
        </form>
      )}

      {/* TAB 2: MY STORE (COD) & CLASSIFIED ADS MANAGER (Seller) / WATCHLIST & PINNED (Buyer) */}
      {activeTab === 'storefront' && (
        <div className="space-y-8">
          {!isBuyerRole && (
          <section className="bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  <Package className="h-5 w-5 bk-primary-text" />
                  My Store Products (COD) &amp; Classified Ads ({filteredMyListings.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manage your Store inventory (Cash on Delivery) separately from your Used &amp; New Classified Ads.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={myListingFilter}
                  onChange={(e) => setMyListingFilter(e.target.value as ListingStatus | 'all')}
                  aria-label="Filter my listings"
                  className="bk-inset rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium cursor-pointer min-h-[40px]"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active Live</option>
                  <option value="pending_verification">Pending Review</option>
                  <option value="sold">Sold</option>
                  <option value="archived">Archived</option>
                  <option value="rejected">Rejected</option>
                </select>
                {onOpenSell && (
                  <>
                    {storefrontCodAllowed && (
                      <button
                        type="button"
                        onClick={() => onOpenSell('store_product')}
                        className="bk-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
                      >
                        <Store className="h-3.5 w-3.5" />
                        Add Store Product (COD)
                      </button>
                    )}
                    {classifiedsAllowed && (
                      <button
                        type="button"
                        onClick={() => onOpenSell('classified_ad')}
                        className="bk-btn-accent inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
                      >
                        <Plus className="h-4 w-4" />
                        Post Used/New Ad
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* Plan Quota Summary Banner */}
            <div className="bk-inset flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <span className="font-semibold text-slate-900 dark:text-white">
                  Plan: {effectivePlan.name}
                </span>
                <span className="font-mono-tabular text-slate-600 dark:text-slate-300">
                  Ads Posts: {usageQuota.activeAdPosts} /{' '}
                  {usageQuota.maxAdPosts < 0 ? 'Unlimited' : usageQuota.maxAdPosts}
                </span>
                <span className="font-mono-tabular text-slate-600 dark:text-slate-300">
                  COD Store Products: {usageQuota.activeStoreProducts} /{' '}
                  {usageQuota.maxStoreProducts < 0 ? 'Unlimited' : usageQuota.maxStoreProducts}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('trust')}
                className="font-semibold bk-primary-text hover:underline cursor-pointer"
              >
                Manage Plan &amp; Quotas →
              </button>
            </div>

            {/* Mode Switcher: All | Store Products (COD) | Ads Posts */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all' as const, label: 'All Items', count: myListingCounts.all },
                  { id: 'store_product' as const, label: 'Store Products (COD)', count: myListingCounts.store },
                  { id: 'classified_ad' as const, label: 'Ads Posts (Used & New)', count: myListingCounts.ad },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMyModeFilter(opt.id)}
                    className={`bk-control px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors min-h-[38px] ${
                      myModeFilter === opt.id
                        ? 'bk-btn-primary'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}{' '}
                    <span className="font-mono-tabular opacity-80">({opt.count})</span>
                  </button>
                ))}
              </div>
              {!userPublic?.hasStore && (
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  className="text-xs font-semibold bk-accent-text hover:underline cursor-pointer"
                >
                  Open a COD Seller Store in Profile Setup →
                </button>
              )}
            </div>

            {myListings.length > 0 && (
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={myListingSearch}
                  onChange={(e) => setMyListingSearch(e.target.value)}
                  placeholder="Search your products or ads by title, category, or city..."
                  className="bk-control bk-inset w-full border border-slate-300 dark:border-slate-700 pl-9 pr-9 py-2.5 text-xs sm:text-sm min-h-[42px]"
                />
                {myListingSearch && (
                  <button
                    type="button"
                    onClick={() => setMyListingSearch('')}
                    aria-label="Clear inventory search"
                    className="absolute right-2.5 top-2.5 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}

            {filteredMyListings.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400 space-y-3">
                <p>No listings found under this filter.</p>
                {(myListingSearch || myListingFilter !== 'all' || myModeFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setMyListingSearch('');
                      setMyListingFilter('all');
                      setMyModeFilter('all');
                    }}
                    className="bk-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredMyListings.map((item) => {
                  const menuOpen = openListingMenuId === item.id;
                  const isStore = item.listingMode === 'store_product';
                  return (
                    <div
                      key={item.id}
                      className="bk-inset flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 p-4"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <div className="h-12 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
                          <ListingVisual
                            imageUrls={item.imageUrls}
                            title={item.title}
                            category={item.category}
                            dataSaver={dataSaverMode}
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                            {isStore
                              ? `Store Product${item.codAvailable ? ' · COD' : ''}${
                                  typeof item.stockQty === 'number'
                                    ? item.stockQty === 0
                                      ? ' · Out of stock'
                                      : ` · ${item.stockQty} stock`
                                    : ''
                                }`
                              : 'Classified Ad'}
                            {' · '}
                            <span
                              className={
                                item.status === 'active'
                                  ? 'font-semibold text-emerald-600 dark:text-emerald-400'
                                  : item.status === 'rejected'
                                  ? 'font-semibold text-rose-600 dark:text-rose-400'
                                  : item.status === 'pending_verification'
                                  ? 'font-semibold text-amber-600 dark:text-amber-400'
                                  : ''
                              }
                            >
                              {item.status.replace('_', ' ')}
                            </span>{' '}
                            · {item.category} · {item.city} · {item.viewsCount} views
                          </p>
                          <h3 className="truncate font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                            {item.title}
                          </h3>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
                          {formatCurrency(item.price, item.currency, currency)}
                        </span>

                        <div data-profile-menu={item.id} className="relative">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenListingMenuId((cur) => (cur === item.id ? null : item.id))
                            }
                            aria-label="Manage listing"
                            className="bk-surface inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>

                          {menuOpen && (
                            <div
                              role="menu"
                              className="bk-surface absolute right-0 top-11 z-30 w-48 border border-slate-200 dark:border-slate-700 p-1.5 shadow-xl"
                            >
                              {onSelectListing && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSelectListing(item);
                                    setOpenListingMenuId(null);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  Open Listing
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  const origin = typeof window !== 'undefined' ? window.location.origin : '';
                                  const shareUrl = `${origin}/?listing=${encodeURIComponent(item.id)}`;
                                  void navigator.clipboard?.writeText(shareUrl).then(
                                    () => showToast('Listing link copied to clipboard'),
                                    () => showToast('Listing link ready to share')
                                  );
                                  setOpenListingMenuId(null);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <Share2 className="h-3.5 w-3.5" />
                                Copy Share Link
                              </button>
                              {onOpenCreateAd &&
                                (selfServeAdsEnabled || isAdmin) &&
                                item.status === 'active' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onOpenCreateAd(item);
                                    setOpenListingMenuId(null);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium bk-primary-text hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <Megaphone className="h-3.5 w-3.5" />
                                  Boost / Promote Ad
                                </button>
                              )}
                              {item.status === 'active' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void handleUpdateMyListingStatus(item, 'sold')}
                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium bk-primary-text hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Mark as Sold
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleUpdateMyListingStatus(item, 'archived')}
                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                  >
                                    <Archive className="h-3.5 w-3.5" />
                                    Archive Listing
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => void handleDeleteMyListing(item.id)}
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete Listing
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
          )}

          {/* Saved Watchlist & Pinned Areas */}
          <div className={`grid grid-cols-1 gap-6 ${pinsEnabled ? 'md:grid-cols-2' : ''}`}>
            <section className="bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <h3 className="inline-flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
                <Bookmark className="h-4 w-4 bk-accent-text" />
                Saved Watchlist ({savedListings.length})
              </h3>
              {savedListings.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Bookmark any listing while browsing to save it across your synced devices.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {savedListings.map((item) => (
                    <div
                      key={item.id}
                      className="bk-inset flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectListing?.(item)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                          {item.title}
                        </p>
                        <p className="font-mono-tabular text-[11px] bk-primary-text">
                          {formatCurrency(item.price, item.currency, currency)} · {item.city}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleSaveListing(item.id)}
                        className="text-xs font-medium text-slate-400 hover:text-red-500 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {pinsEnabled && (
              <section className="bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-4">
                <h3 className="inline-flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
                  <Pin className="h-4 w-4 bk-accent-text" />
                  Pinned Area Filters ({pinnedFilters.length})
                </h3>
                {pinnedFilters.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Pin areas from the marketplace toolbar to jump straight back into neighborhood feeds.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {pinnedFilters.map((preset) => (
                      <div
                        key={preset.id}
                        className="bk-inset flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => onApplyPinnedFilter?.(preset)}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                        >
                          <MapPin className="h-3.5 w-3.5 bk-accent-text shrink-0" />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                              {preset.label}
                            </p>
                            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {preset.vertical.replace('_', ' ')}
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => togglePinFilter(preset)}
                          aria-label={`Unpin ${preset.label}`}
                          className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                        >
                          <PinOff className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>

          {/* Sponsored Campaigns (Seller Only) & Followed Sellers */}
          <div className={`grid grid-cols-1 gap-6 ${!isBuyerRole && (selfServeAdsEnabled || isAdmin || myAds.length > 0) ? 'md:grid-cols-2' : ''}`}>
            {!isBuyerRole && (selfServeAdsEnabled || isAdmin || myAds.length > 0) && (
            <section className="bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="inline-flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
                  <Megaphone className="h-4 w-4 bk-accent-text" />
                  My Promoted Ads ({myAds.length})
                </h3>
                {onOpenCreateAd && (selfServeAdsEnabled || isAdmin) && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenCreateAd(undefined, undefined, undefined, { initialGoal: 'boost' })
                      }
                      className="bk-btn-accent inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Sparkles className="h-3 w-3" />
                      Boost Listing
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenCreateAd()}
                      className="bk-btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="h-3 w-3" />
                      Promo Ad
                    </button>
                  </div>
                )}
              </div>
              {myAds.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Launch a sponsored highlight to pin your storefront listings to top category feeds.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {myAds.map((ad) => {
                    const stats = adMetrics[ad.id] || { impressions: 0, clicks: 0 };
                    const ctr =
                      stats.impressions > 0
                        ? ((stats.clicks / stats.impressions) * 100).toFixed(1)
                        : '0.0';
                    return (
                      <div
                        key={ad.id}
                        className="bk-inset flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                            {ad.title}
                          </p>
                          <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                            {ad.status.replace('_', ' ')} · {stats.impressions} views · {stats.clicks} clicks ({ctr}% CTR)
                            {ad.promoBadge ? ` · ${ad.promoBadge}` : ''}
                          </p>
                          {ad.moderationNote && (
                            <p className="mt-0.5 truncate text-[11px] text-amber-700 dark:text-amber-300">
                              Note: {ad.moderationNote}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void extendAdvertisementCampaign(ad, 7)}
                            className="text-xs font-semibold bk-accent-text hover:underline cursor-pointer whitespace-nowrap"
                          >
                            +7d Extend
                          </button>
                          {onPreviewAd && (
                            <button
                              type="button"
                              onClick={() => onPreviewAd(ad)}
                              className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                            >
                              Preview
                            </button>
                          )}
                          {onOpenCreateAd && (selfServeAdsEnabled || isAdmin) && (
                            <>
                              <button
                                type="button"
                                onClick={() => onOpenCreateAd(undefined, undefined, ad)}
                                className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                              >
                                Clone
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenCreateAd(undefined, ad)}
                                className="text-xs font-semibold bk-primary-text hover:underline cursor-pointer"
                              >
                                Edit
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
            )}

            <section className="bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <h3 className="inline-flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
                <UserCheck className="h-4 w-4 bk-primary-text" />
                Followed Sellers ({followedSellerIds.length})
              </h3>
              {followedSellerIds.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Follow trusted sellers on any ad detail page to inspect their storefront anytime.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {followedSellerIds.map((sid) => {
                    const match = listings.find((l) => l.sellerId === sid);
                    const label = match?.sellerName || sid.slice(0, 14);
                    return (
                      <div
                        key={sid}
                        className="bk-inset flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onViewProfile?.({
                              userId: sid,
                              displayName: label,
                              verified: match?.sellerVerified,
                              countryCode: match?.countryCode,
                            })
                          }
                          className="text-xs font-semibold text-slate-800 dark:text-slate-100 hover:underline cursor-pointer"
                        >
                          {label}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFollowSeller(sid, label)}
                          className="text-xs font-medium text-slate-400 hover:text-red-500 cursor-pointer"
                        >
                          Unfollow
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 3: PREFERENCES, LOCALIZATION, RADIUS SLIDER & ALERT SWITCHES */}
      {activeTab === 'preferences' && (
        <div className="bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Display, Country Units, Currency &amp; Notification Preferences
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                All changes sync automatically with your Bikay profile across desktop, iPad, and mobile.
              </p>
            </div>
            {(() => {
              const cc = userPublic?.countryCode || homeCountry.code;
              const toolkit = getCountryMarketToolkit(cc);
              const recLang = toolkit.recommendedLanguages[0] || 'en';
              const recCurr = toolkit.defaultCurrency;
              const isMatched = language === recLang && currency === recCurr;
              return (
                <button
                  type="button"
                  onClick={async () => {
                    await setLanguage(recLang);
                    if (currencyEnabled) {
                      await setCurrency(recCurr);
                    }
                    const nextUnits: PreferredUnitSystem =
                      cc === 'PK' || cc === 'IN' || cc === 'BD'
                        ? 'south_asia'
                        : toolkit.distanceUnit === 'mi'
                        ? 'imperial'
                        : 'metric';
                    setStoredUnitSystem(nextUnits);
                    setUnitSystem(nextUnits);
                    showToast(
                      `Matched ${homeCountry.name}: ${recLang.toUpperCase()} · ${recCurr}`
                    );
                  }}
                  className={`bk-control inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer min-h-[40px] whitespace-nowrap shrink-0 ${
                    isMatched
                      ? 'border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                      : 'bk-btn-primary'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {isMatched
                    ? `Synced to ${homeCountry.name}`
                    : `1-Tap Match ${homeCountry.name} (${recCurr})`}
                </button>
              );
            })()}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <Globe className="h-3.5 w-3.5 bk-primary-text" />
                Preferred Language ({LANGUAGES.length} supported)
              </label>
              <select
                value={language}
                onChange={(e) => void setLanguage(e.target.value as LanguageCode)}
                className="bk-inset w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-sm min-h-[44px]"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            {currencyEnabled && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Preferred Display Currency ({CURRENCIES.length} supported)
                </label>
                <select
                  value={currency}
                  onChange={(e) => void setCurrency(e.target.value as CurrencyCode)}
                  className="bk-inset w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2.5 font-mono-tabular text-sm min-h-[44px]"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {formatCurrencyOptionLabel(c)}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="bk-inset rounded-xl border border-slate-200 dark:border-slate-800 p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                <SlidersHorizontal className="h-3.5 w-3.5 bk-accent-text" />
                Default Local Search Radius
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
              aria-label="Default search radius"
              style={{ accentColor: 'var(--bk-primary)' }}
              className="mt-2.5 h-1.5 w-full cursor-pointer"
            />
          </div>

          {/* Local Distance & Land Measurement Units */}
          <div className="bk-inset rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                Local Plot &amp; Distance Units
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Applies across listings &amp; converters
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  { id: 'auto', label: `Auto (${homeCountry.code})` },
                  { id: 'south_asia', label: 'Marla / Kanal · km' },
                  { id: 'metric', label: 'm² · km' },
                  { id: 'imperial', label: 'sq.ft / Acres · mi' },
                ] as const
              ).map((opt) => {
                const active = unitSystem === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setStoredUnitSystem(opt.id);
                      setUnitSystem(opt.id);
                      showToast(`Unit display set to ${opt.label}`);
                    }}
                    className={`bk-control border px-3 py-2 text-xs font-semibold cursor-pointer min-h-[38px] ${
                      active
                        ? 'bk-btn-primary border-transparent'
                        : 'bk-surface border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Country Features, Payments & Couriers Summary */}
          {(() => {
            const activeCountry = userPublic?.countryCode || homeCountry.code;
            const toolkit = getCountryMarketToolkit(activeCountry);
            const activeSummary = [
              { label: 'Classified Ads', on: isFeatureEnabled('classified_ads_posting') },
              { label: 'COD Stores', on: isFeatureEnabled('storefront_cod') },
              { label: 'User Wallet', on: isFeatureEnabled('wallet_payments') },
              { label: 'Escrow Pay', on: isFeatureEnabled('escrow_payments') },
              { label: 'Motors Hub', on: isFeatureEnabled('auto_vehicles_hub') },
              { label: 'Property Hub', on: isFeatureEnabled('real_estate_hub') },
              { label: 'Maps & GPS', on: isFeatureEnabled('google_maps_view') },
              { label: 'AI Search', on: isFeatureEnabled('ai_search_verify') },
            ];
            return (
              <div className="bk-inset rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    What&apos;s Active in {homeCountry.name} ({activeCountry})
                  </p>
                  <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                    {activeSummary.filter((s) => s.on).length}/{activeSummary.length} core tools ON
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {activeSummary.map((item) => (
                    <div
                      key={item.label}
                      className="bk-surface flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-2 text-[11px]"
                    >
                      <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                        {item.label}
                      </span>
                      <span
                        className={`font-bold shrink-0 ${
                          item.on
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {item.on ? 'ON' : 'OFF'}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Local payment channels:{' '}
                  <strong className="text-slate-700 dark:text-slate-200">
                    {toolkit.paymentRails.map((r) => r.label).join(' · ')}
                  </strong>
                  {' '}· Couriers:{' '}
                  <strong className="text-slate-700 dark:text-slate-200">
                    {toolkit.courierPartners.join(', ')}
                  </strong>
                </p>
              </div>
            );
          })()}

          <div className="space-y-3">
            {darkModeEnabled && (
              <ToggleSwitch
                checked={darkMode}
                onChange={() => void toggleDarkMode()}
                label="Dark Mode Appearance"
                description={darkMode ? 'Night surface active across devices' : 'Light surface active'}
                icon={darkMode ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              />
            )}
            <ToggleSwitch
              checked={Boolean(userPrivate?.pushEnabled)}
              onChange={() => void handleTogglePush()}
              label="Real-Time Browser Push Notifications"
              description="Instant alerts for chat messages, escrow handovers & listing approvals"
              icon={<Bell className="h-4 w-4 bk-accent-text" />}
            />
            <ToggleSwitch
              checked={emailAlerts}
              onChange={() => void handleToggleEmailAlerts()}
              label="Email Transaction Summaries"
              description="Receive escrow receipts and verification decisions by email"
              icon={<ShieldCheck className="h-4 w-4 bk-primary-text" />}
            />
            {adsDisplayEnabled && (
              <ToggleSwitch
                checked={showAds}
                onChange={toggleShowAds}
                label="Sponsored Marketplace Highlights"
                description="Show promoted local listings and verified partner spotlights"
                icon={<Megaphone className="h-4 w-4 bk-accent-text" />}
              />
            )}
            <ToggleSwitch
              checked={dataSaverMode}
              onChange={() => void toggleDataSaverMode()}
              label="Data Saver Mode"
              description="Use lightweight thumbnails to save mobile data on slower connections"
              icon={<Wifi className="h-4 w-4 bk-primary-text" />}
            />
          </div>

          <div className="bk-inset border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                Install Bikay App on Phone, iPad, Mac or Desktop
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Add Bikay directly to your home screen or desktop dock for full-screen launch and offline access.
              </p>
            </div>
            <div className="shrink-0">
              <PWAInstallButton />
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: VERIFICATION TICKS, MEMBERSHIP PLANS & REVIEWS */}
      {activeTab === 'trust' && (
        <div className="space-y-6">
          {/* Membership Plan & Usage Quotas — Seller Mode Only */}
          {!isBuyerRole && (
          <section className="bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Membership Plan &amp; Posting Quotas
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Classified Ads Post limits and COD Storefront inventory limits adjust automatically with your membership tier.
                </p>
              </div>
              <span
                className="bk-control inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono-tabular text-xs font-bold"
                style={{ borderColor: effectivePlan.badgeColor, color: effectivePlan.badgeColor }}
              >
                Active Tier: {effectivePlan.name}
              </span>
            </div>

            {/* Live Usage Meters */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-700 dark:text-slate-200">
                    Classified Ads Posts Used
                  </span>
                  <span className="font-mono-tabular bk-primary-text">
                    {usageQuota.activeAdPosts} /{' '}
                    {usageQuota.maxAdPosts < 0 ? 'Unlimited' : usageQuota.maxAdPosts}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      backgroundColor: 'var(--bk-accent)',
                      width: `${
                        usageQuota.maxAdPosts <= 0
                          ? 25
                          : Math.min(100, Math.round((usageQuota.activeAdPosts / usageQuota.maxAdPosts) * 100))
                      }%`,
                    }}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-700 dark:text-slate-200">
                    COD Storefront Products Used
                  </span>
                  <span className="font-mono-tabular bk-primary-text">
                    {usageQuota.activeStoreProducts} /{' '}
                    {usageQuota.maxStoreProducts < 0 ? 'Unlimited' : usageQuota.maxStoreProducts}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      backgroundColor: 'var(--bk-primary)',
                      width: `${
                        usageQuota.maxStoreProducts <= 0
                          ? 15
                          : Math.min(
                              100,
                              Math.round((usageQuota.activeStoreProducts / usageQuota.maxStoreProducts) * 100)
                            )
                      }%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Subscription Tier Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {subscriptionPlans.map((plan) => {
                const isCurrent = effectivePlan.id === plan.id;
                const includedTick = plan.grantedTickId
                  ? tickDefinitions.find((t) => t.id === plan.grantedTickId)
                  : undefined;
                const pendingPlanReq = verificationRequests.some(
                  (r) =>
                    r.userId === user.uid &&
                    r.requestKind === 'subscription_upgrade' &&
                    r.requestedPlanId === plan.id &&
                    r.status === 'pending'
                );
                return (
                  <div
                    key={plan.id}
                    className={`flex flex-col justify-between rounded-xl border p-4 space-y-4 ${
                      isCurrent
                        ? 'bk-active-primary'
                        : 'border-slate-200 dark:border-slate-800 bk-inset'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                          {plan.name}
                        </h3>
                        {includedTick && (
                          <span title={`Includes ${includedTick.label}`}>
                            {renderTickIcon(includedTick.iconName, 'h-4 w-4', includedTick.colorHex)}
                          </span>
                        )}
                      </div>
                      <p className="font-mono-tabular text-xl font-bold text-slate-900 dark:text-white">
                        {plan.monthlyPriceUsd === 0 ? 'Free' : `$${plan.monthlyPriceUsd}`}
                        {plan.monthlyPriceUsd > 0 && (
                          <span className="text-xs font-normal text-slate-500"> / mo</span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {plan.tagline}
                      </p>
                      <ul className="space-y-1 pt-1 text-[11px] text-slate-700 dark:text-slate-300">
                        <li>
                          • {plan.maxAdPosts < 0 ? 'Unlimited' : plan.maxAdPosts} Ads Posts
                        </li>
                        <li>
                          • {plan.maxStoreProducts < 0 ? 'Unlimited' : plan.maxStoreProducts.toLocaleString()} Store Products (COD)
                        </li>
                        {plan.features.slice(0, 2).map((feat, idx) => (
                          <li key={idx}>• {feat}</li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      disabled={
                        isCurrent ||
                        pendingPlanReq ||
                        requestingPlanId === plan.id ||
                        (plan.id !== 'free' && !subscriptionUpgradesAllowed)
                      }
                      onClick={() => void handleRequestPlanChange(plan)}
                      className={`bk-control w-full py-2 text-xs font-semibold cursor-pointer transition-colors disabled:opacity-60 min-h-[38px] ${
                        isCurrent
                          ? 'bk-btn-primary'
                          : 'border border-slate-300 dark:border-slate-700 bk-surface text-slate-800 dark:text-slate-100 bk-hover-primary'
                      }`}
                    >
                      {isCurrent
                        ? 'Current Active Plan'
                        : pendingPlanReq
                        ? 'Upgrade Pending Review'
                        : requestingPlanId === plan.id
                        ? 'Submitting...'
                        : plan.id === 'free'
                        ? 'Switch to Free'
                        : !subscriptionUpgradesAllowed
                        ? 'Paused in Area'
                        : `Request ${plan.name}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Multi-Tick Verification Application Card */}
            <div className="bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-4 lg:col-span-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {isBuyerRole ? 'Buyer Identity & Trust Ticks' : 'Verification Ticks & Badges'}
                </h2>
                <span className="font-mono-tabular text-xs font-semibold bk-primary-text">
                  {grantedTickSet.size} earned
                </span>
              </div>

              {/* Graduated Trust Tier Readiness — Seller Mode Only */}
              {!isBuyerRole && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-800 dark:text-slate-100">
                    Top Seller &amp; Gold Store Readiness
                  </span>
                  <span className="font-mono-tabular bk-primary-text">
                    {(userPublic?.completedSales || 0) >= 3 && (userPublic?.ratingAvg || 0) >= 4.5
                      ? 'Qualified'
                      : 'In Progress'}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                      <span>Completed Sales</span>
                      <span className="font-mono-tabular font-semibold">
                        {Math.min(3, userPublic?.completedSales || 0)} / 3
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          backgroundColor: 'var(--bk-primary)',
                          width: `${Math.min(100, Math.round(((userPublic?.completedSales || 0) / 3) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                      <span>Average Rating</span>
                      <span className="font-mono-tabular font-semibold">
                        {(userPublic?.ratingAvg || 0).toFixed(1)} / 4.5
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          backgroundColor: 'var(--bk-accent)',
                          width: `${Math.min(100, Math.round(((userPublic?.ratingAvg || 0) / 4.5) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
              )}

              {/* Earned Ticks */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3.5 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Your Active Ticks &amp; Official Roles
                </p>
                {grantedTickSet.size > 0 || userPublic?.teamRoleTitle ? (
                  <VerificationTicksBadge
                    grantedTicks={userPublic?.grantedTicks}
                    legacyVerified={userPublic?.verificationStatus === 'verified'}
                    teamRoleTitle={userPublic?.teamRoleTitle}
                    subscriptionTier={userPublic?.subscriptionTier}
                    showLabels
                    maxVisible={12}
                  />
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No ticks earned yet. Select a verification tick below to apply.
                  </p>
                )}
              </div>

              {/* Available User-Applicable Ticks Grid */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {userApplicableTicks
                  .filter((tick) =>
                    isBuyerRole ? tick.id === 'identity_tick' || tick.id === 'buyer_tick' : true
                  )
                  .map((tick) => {
                  const hasTick = grantedTickSet.has(tick.id);
                  const isPendingTick = verificationRequests.some(
                    (r) =>
                      r.userId === user.uid &&
                      r.status === 'pending' &&
                      (r.tickType || 'identity_tick') === tick.id &&
                      r.requestKind !== 'subscription_upgrade'
                  );
                  const isSelected = selectedTickType === tick.id;
                  return (
                    <button
                      key={tick.id}
                      type="button"
                      disabled={hasTick}
                      onClick={() => setSelectedTickType(tick.id)}
                      className={`bk-control flex items-start gap-2.5 border p-3 text-left transition-colors cursor-pointer disabled:opacity-75 ${
                        isSelected && !hasTick
                          ? 'bk-active-primary'
                          : 'border-slate-200 dark:border-slate-800 bk-inset'
                      }`}
                    >
                      <span className="mt-0.5 shrink-0">
                        {renderTickIcon(tick.iconName, 'h-4 w-4', tick.colorHex)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                            {tick.shortLabel}
                          </span>
                          <span className="font-mono-tabular text-[10px] font-semibold bk-primary-text">
                            {hasTick ? 'Granted' : isPendingTick ? 'Pending' : 'Apply'}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">
                          {tick.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {!tickApplicationsAllowed ? (
                <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/20 p-3 text-xs text-amber-800 dark:text-amber-300">
                  New tick applications are currently paused by marketplace governance in your region.
                </div>
              ) : (
                <form onSubmit={(e) => void handleSubmitVerification(e)} className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-3">
                  {myVerificationReq?.reviewNote && myVerificationReq.status === 'rejected' && (
                    <p className="rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/60 dark:bg-red-950/20 p-3 text-xs text-red-700 dark:text-red-300">
                      Previous note: {myVerificationReq.reviewNote}
                    </p>
                  )}
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Applying for:{' '}
                    <span className="bk-primary-text">
                      {tickDefinitions.find((t) => t.id === selectedTickType)?.label || selectedTickType}
                    </span>
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <select
                      value={docType}
                      onChange={(e) =>
                        setDocType(e.target.value as 'national_id' | 'passport' | 'driver_license')
                      }
                      className="bk-control w-full border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs"
                    >
                      <option value="national_id">National ID</option>
                      <option value="passport">Passport</option>
                      <option value="driver_license">Driver&apos;s License</option>
                    </select>
                    <input
                      type="text"
                      required
                      maxLength={4}
                      minLength={4}
                      value={docLast4}
                      onChange={(e) => setDocLast4(e.target.value)}
                      placeholder="ID Last 4 chars (e.g. 4821)"
                      className="bk-control w-full border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 font-mono-tabular text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={verifying || grantedTickSet.has(selectedTickType)}
                    className="bk-btn-accent w-full py-2.5 text-xs font-semibold disabled:opacity-50 cursor-pointer min-h-[40px]"
                  >
                    {verifying
                      ? 'Submitting...'
                      : grantedTickSet.has(selectedTickType)
                      ? 'Tick Already Granted'
                      : 'Submit Tick Verification Request'}
                  </button>
                </form>
              )}

              {/* KYC & Plan Request Timeline */}
              {myVerificationRequests.length > 0 && (
                <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Verification &amp; Plan History ({myVerificationRequests.length})
                  </p>
                  <div className="space-y-1.5">
                    {myVerificationRequests.slice(0, 4).map((req) => (
                      <div
                        key={req.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bk-inset px-3 py-2 text-[11px]"
                      >
                        <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                          {req.requestKind === 'subscription_upgrade'
                            ? `Plan: ${req.requestedPlanId || 'Upgrade'}`
                            : req.reviewNote || req.tickType || 'Identity Tick'}
                        </span>
                        <span
                          className={`font-mono-tabular font-semibold capitalize shrink-0 ${
                            req.status === 'approved'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : req.status === 'rejected'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Verified Buyer Reviews */}
            <div className="bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-4 lg:col-span-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  <Star className="h-5 w-5 text-amber-500" />
                  Verified Buyer Reviews ({myReviews.length})
                </h2>
                {userPublic && userPublic.ratingCount > 0 && (
                  <span className="font-mono-tabular text-sm font-bold bk-primary-text">
                    {userPublic.ratingAvg.toFixed(1)} / 5.0
                  </span>
                )}
              </div>

              {myReviews.length > 0 && (
                <div className="space-y-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3.5">
                  {myReviewBreakdown.map((row) => (
                    <div key={row.stars} className="flex items-center gap-2 text-[11px]">
                      <span className="inline-flex w-9 items-center gap-1 font-mono-tabular font-semibold text-slate-700 dark:text-slate-300">
                        <span>{row.stars}</span>
                        <Star className="h-3 w-3 fill-amber-400 text-amber-500 shrink-0" />
                      </span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                        <div
                          className="h-full rounded-full bg-amber-500"
                          style={{ width: `${row.pct}%` }}
                        />
                      </div>
                      <span className="w-7 text-right font-mono-tabular text-slate-500 dark:text-slate-400">
                        {row.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {!reviewsFeatureEnabled ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Seller reviews display is currently paused in your area.
                </div>
              ) : myReviews.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Completed escrow buyers can leave verified ratings and reviews on your profile after handover.
                </div>
              ) : (
                <div className="space-y-3">
                  {myReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {rev.reviewerName}
                        </span>
                        <span className="font-mono-tabular font-semibold text-amber-600 dark:text-amber-400">
                          {rev.rating.toFixed(1)} / 5.0
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {rev.comment}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: PRIVACY, SECURITY, SAFETY & ACCOUNT DATA */}
      {activeTab === 'privacy' && (() => {
        const shield = computePrivacySafetyScore({
          emailVerified: Boolean(user.emailVerified),
          requireMeetupPin,
          loginAlerts,
          twoStepEmailLock,
          locationLevel: privacySettings.showLocationLevel || 'full',
          allowDirectMessages: privacySettings.allowDirectMessages || 'everyone',
        });

        const handleShieldQuickFix = (itemId: string) => {
          if (itemId === 'login_alerts') setLoginAlerts(true);
          else if (itemId === 'two_step') setTwoStepEmailLock(true);
          else if (itemId === 'meetup_pin') setRequireMeetupPin(true);
          else if (itemId === 'location_privacy') {
            setPrivacySettings((p) => ({ ...p, showLocationLevel: 'city_only' }));
          } else if (itemId === 'chat_access') {
            setPrivacySettings((p) => ({ ...p, allowDirectMessages: 'verified_only' }));
          } else if (itemId === 'email_verified') {
            openAuthModal('login');
          }
        };

        return (
        <div className="space-y-6">
          {/* Privacy & Safety Shield Score Card */}
          <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                    shield.tier === 'Strong'
                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      : shield.tier === 'Good'
                      ? 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                      : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    Safety Shield: {shield.tier} ({shield.passedCount}/{shield.totalCount})
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Tap any item below to strengthen your privacy, then save your settings.
                  </p>
                </div>
              </div>
              <span className="font-mono-tabular text-sm font-bold bk-primary-text">
                {shield.percent}%
              </span>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  shield.tier === 'Strong'
                    ? 'bg-emerald-500'
                    : shield.tier === 'Good'
                    ? 'bg-sky-500'
                    : 'bg-amber-500'
                }`}
                style={{ width: `${shield.percent}%` }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {shield.items.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                    item.passed
                      ? 'border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/20 text-emerald-900 dark:text-emerald-200'
                      : 'border-slate-200 dark:border-slate-800 bk-inset text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 font-medium truncate">
                    <CheckCircle2
                      className={`h-3.5 w-3.5 shrink-0 ${
                        item.passed ? 'text-emerald-600 dark:text-emerald-400' : 'opacity-30'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {!item.passed && item.actionLabel && (
                    <button
                      type="button"
                      onClick={() => handleShieldQuickFix(item.id)}
                      className="text-[11px] font-bold bk-primary-text hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      {item.actionLabel}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Visibility & Chat Privacy Controls */}
            <div className="bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  <Shield className="h-5 w-5 bk-primary-text" />
                  Profile Visibility &amp; Chat Privacy
                </h2>
                <span className="font-mono-tabular text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  Synced
                </span>
              </div>

              <div className="space-y-3">
                <ToggleSwitch
                  checked={privacySettings.showOnlineStatus !== false}
                  onChange={() =>
                    setPrivacySettings((p) => ({ ...p, showOnlineStatus: !(p.showOnlineStatus !== false) }))
                  }
                  label="Show Live Online & Last Seen Status in Chat"
                  description="Let buyers and sellers see when you are active or when you were last online."
                  icon={<Wifi className="h-4 w-4 text-emerald-500" />}
                />

                <ToggleSwitch
                  checked={privacySettings.showSocialLinks !== false}
                  onChange={() =>
                    setPrivacySettings((p) => ({ ...p, showSocialLinks: !(p.showSocialLinks !== false) }))
                  }
                  label="Display Social Media Accounts on Storefront"
                  description="Show your connected social icons on your Public Profile & Seller Store."
                  icon={<Globe className="h-4 w-4 bk-primary-text" />}
                />

                <ToggleSwitch
                  checked={privacySettings.showSavedAndFavorites !== false}
                  onChange={() =>
                    setPrivacySettings((p) => ({
                      ...p,
                      showSavedAndFavorites: !(p.showSavedAndFavorites !== false),
                    }))
                  }
                  label="Show Saved Ads & Favorites on Public Profile"
                  description="Allow profile visitors to browse your Saved Ads and Favorite Ads & Products sections."
                  icon={<Heart className="h-4 w-4 text-rose-500" />}
                />

                <ToggleSwitch
                  checked={Boolean(privacySettings.showPhoneNumber)}
                  onChange={() =>
                    setPrivacySettings((p) => ({ ...p, showPhoneNumber: !p.showPhoneNumber }))
                  }
                  label="Allow Verified Buyers to Request Phone Contact"
                  description="Your number stays protected on private records — turn OFF to keep all communication strictly inside in-app chat."
                  icon={<Phone className="h-4 w-4 text-emerald-600" />}
                />

                <ToggleSwitch
                  checked={Boolean(privacySettings.hideFromSearch)}
                  onChange={() =>
                    setPrivacySettings((p) => ({ ...p, hideFromSearch: !p.hideFromSearch }))
                  }
                  label="Hide Profile & Shop from Public Directory Suggestions"
                  description="Only people with your direct link, exact @handle, or active chat can find you."
                  icon={<Eye className="h-4 w-4 text-slate-500" />}
                />

                <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                      Public Location Precision
                    </label>
                    <select
                      value={privacySettings.showLocationLevel || 'full'}
                      onChange={(e) =>
                        setPrivacySettings((p) => ({
                          ...p,
                          showLocationLevel: e.target.value as ProfilePrivacySettings['showLocationLevel'],
                        }))
                      }
                      className="bk-inset w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs min-h-[42px]"
                    >
                      <option value="full">Full Local Area (Village / City / State)</option>
                      <option value="city_only">City &amp; Country Only</option>
                      <option value="country_only">Country Only (Max Privacy)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                      Who Can Start New Chats
                    </label>
                    <select
                      value={privacySettings.allowDirectMessages || 'everyone'}
                      onChange={(e) =>
                        setPrivacySettings((p) => ({
                          ...p,
                          allowDirectMessages: e.target.value as ProfilePrivacySettings['allowDirectMessages'],
                        }))
                      }
                      className="bk-inset w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs min-h-[42px]"
                    >
                      <option value="everyone">Everyone on Bikay</option>
                      <option value="verified_only">Email-Verified Members Only</option>
                    </select>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={savingPrivacy}
                onClick={() => void handleSavePrivacyAndSecurity()}
                className="bk-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60 min-h-[42px]"
              >
                {savingPrivacy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Save Privacy &amp; Visibility</span>
              </button>
            </div>

            {/* Security & Account Safety Locks */}
            <div className="bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  <Lock className="h-5 w-5 bk-accent-text" />
                  Account Security &amp; Safety Locks
                </h2>
                <span className="font-mono-tabular text-xs font-semibold bk-primary-text">
                  {user.emailVerified ? 'Verified Email' : 'Verify Needed'}
                </span>
              </div>

              <div className="space-y-3">
                <ToggleSwitch
                  checked={loginAlerts}
                  onChange={() => setLoginAlerts((v) => !v)}
                  label="Sign-In & New Device Security Alerts"
                  description="Receive immediate notice when your account is accessed on a new device."
                  icon={<Bell className="h-4 w-4 bk-accent-text" />}
                />

                <ToggleSwitch
                  checked={twoStepEmailLock}
                  onChange={() => setTwoStepEmailLock((v) => !v)}
                  label="Two-Step Account Protection Lock"
                  description="Require verified email confirmation before high-value wallet or storefront updates."
                  icon={<ShieldCheck className="h-4 w-4 text-emerald-500" />}
                />

                <ToggleSwitch
                  checked={requireMeetupPin}
                  onChange={() => setRequireMeetupPin((v) => !v)}
                  label="Require 6-Digit Escrow / COD Handover Code"
                  description="Protect every pickup or delivery until you confirm the buyer's handover PIN."
                  icon={<ShieldAlert className="h-4 w-4 text-amber-500" />}
                />

                <div className="bk-inset rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 text-xs space-y-1 text-slate-600 dark:text-slate-300">
                  <p>
                    <strong>PII Isolation Active:</strong> Your email ({user.email}), phone number, and street address remain strictly private on owner-only records.
                  </p>
                  <p>
                    <strong>Signed-In Region Lock:</strong> Protected under {homeCountry.name} ({homeCountry.code}) marketplace rules.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={savingPrivacy}
                onClick={() => void handleSavePrivacyAndSecurity()}
                className="bk-btn-accent inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60 min-h-[42px]"
              >
                {savingPrivacy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Save Security Locks</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Blocked Sellers Manager */}
            <div className="bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="inline-flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
                  <ShieldAlert className="h-4 w-4 text-rose-500" />
                  Blocked Sellers &amp; Muted Accounts ({blockedSellerIds.length})
                </h3>
                {blockedSellerIds.length > 0 && (
                  <button
                    type="button"
                    onClick={clearBlockedSellers}
                    className="text-xs font-semibold bk-primary-text hover:underline cursor-pointer"
                  >
                    Unblock All
                  </button>
                )}
              </div>
              {blockedSellerIds.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  You have not blocked any sellers or stores. Blocked users cannot clutter your local marketplace feed.
                </p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {blockedSellerIds.map((sid) => (
                    <div
                      key={sid}
                      className="bk-inset flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5"
                    >
                      <span className="truncate font-mono-tabular text-xs font-medium text-slate-700 dark:text-slate-200">
                        Member {sid.slice(0, 16)}
                      </span>
                      <button
                        type="button"
                        onClick={() => unblockSellerLocally(sid)}
                        className="bk-control border border-slate-300 dark:border-slate-700 bk-surface px-3 py-1 text-xs font-semibold bk-primary-text hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Unblock
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Session, Export & Safety Tools */}
            <div className="bk-surface border border-slate-200 dark:border-slate-800 p-6 space-y-3">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Account Data, Restores &amp; Session Controls
              </h3>

              {supportEnabled && (
                <button
                  type="button"
                  onClick={() => openSupportCenter({ initialTab: 'solutions', pageContext: 'profile' })}
                  className="bk-primary-soft bk-control flex w-full items-center justify-between border px-4 py-3 text-xs font-semibold hover:opacity-90 cursor-pointer min-h-[44px]"
                >
                  <span>
                    Help, Safety &amp; Support Center (
                    {mySupportTickets.filter((tk) => tk.status !== 'closed' && tk.status !== 'resolved').length}{' '}
                    active)
                  </span>
                  <LifeBuoy className="h-4 w-4 bk-accent-text" />
                </button>
              )}

              <button
                type="button"
                onClick={handleDownloadAccountExport}
                className="flex w-full items-center justify-between rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-3 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer min-h-[44px]"
              >
                <span>Download My Account Data (JSON Export)</span>
                <Download className="h-4 w-4 bk-primary-text" />
              </button>

              <button
                type="button"
                onClick={clearBrowsingHistory}
                className="flex w-full items-center justify-between rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-3 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer min-h-[44px]"
              >
                <span>Clear Browsing History &amp; Unfinished Draft</span>
                <Trash2 className="h-4 w-4 text-slate-500" />
              </button>

              <button
                type="button"
                onClick={handleClearPinnedLocalCache}
                className="flex w-full items-center justify-between rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-3 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer min-h-[44px]"
              >
                <span>Clear Local Pinned Cache</span>
                <PinOff className="h-4 w-4 text-slate-500" />
              </button>

              <button
                type="button"
                disabled={reportedListingIds.length === 0}
                onClick={clearReportedListings}
                className="flex w-full items-center justify-between rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-3 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer min-h-[44px]"
              >
                <span>Restore Hidden / Reported Ads ({reportedListingIds.length})</span>
                <RotateCcw className="h-4 w-4 text-slate-500" />
              </button>

              <button
                type="button"
                disabled={hiddenAdIds.length === 0}
                onClick={clearHiddenAds}
                className="flex w-full items-center justify-between rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-3 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer min-h-[44px]"
              >
                <span>Restore Hidden Sponsored Ads ({hiddenAdIds.length})</span>
                <RotateCcw className="h-4 w-4 text-slate-500" />
              </button>

              <button
                type="button"
                onClick={() => void signOutUser()}
                className="flex w-full items-center justify-between rounded-xl border border-red-300 dark:border-red-800 px-4 py-3 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer min-h-[44px]"
              >
                <span>Sign Out of Bikay</span>
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
        );
      })()}
        </div>
      </div>

      <StoreQrModal
        isOpen={showStoreQr}
        onClose={() => setShowStoreQr(false)}
        storeName={userPublic?.storeName || userPublic?.displayName || user.displayName || 'My Bikay Store'}
        username={userPublic?.username}
        sellerUid={user.uid}
        verified={userPublic?.verificationStatus === 'verified'}
        tagline={userPublic?.storeTagline || userPublic?.bio}
      />
    </div>
  );
};
