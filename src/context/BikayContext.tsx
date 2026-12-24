import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromCache,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentReference,
  type DocumentSnapshot,
} from 'firebase/firestore';
import { apiFetch } from '../lib/apiClient';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirestoreOfflineError,
  OperationType,
} from '../lib/firebase';
import {
  buildHomeCountryShowcaseAds,
  buildHomeCountryShowcaseListings,
  DEFAULT_AD_SPACES,
} from '../data/catalogSeed';
import { convertCurrency, CURRENCIES, formatCurrency, getUIStrings, LANGUAGES, type UIStrings } from '../data/localization';
import { getPresetKeysForProfile } from '../data/countryMarketPresets';
import {
  ALL_WORLD_COUNTRIES,
  autoDetectLocationFromSignals,
  getWorldCountry,
  type AutoDetectedLocation,
  type WorldCountry,
} from '../data/worldLocations';
import { DEFAULT_CLOUD_STORAGE_CONFIGS } from '../data/cloudProviders';
import {
  DEFAULT_PUBLIC_SERVICE_ROUTING,
  DEFAULT_SERVICE_PROVIDERS,
} from '../data/serviceProviders';
import { setActiveServiceRoutingConfig } from '../lib/imageUploader';
import {
  applySiteThemeToDocument,
  DEFAULT_SITE_THEME,
  getSiteTemplatePreset,
  normalizeSiteTheme,
} from '../data/siteTemplates';
import { installSupportErrorCapture } from '../lib/supportDiagnostics';
import {
  BLUEPRINT_LIMITS,
  BUILTIN_RESERVED_USERNAMES,
  DEFAULT_SUBSCRIPTION_PLANS,
  DEFAULT_TICK_DEFINITIONS,
  FEATURE_CATALOG,
  LISTING_CATEGORIES,
  getCategoriesForVertical,
  type AdminAuditAction,
  type AdminAuditLog,
  type AdminRecord,
  type AdminTeamPermission,
  type AdMetrics,
  type AdSpace,
  type Advertisement,
  type BoostTier,
  type CartItem,
  type CloudStorageProviderConfig,
  type Conversation,
  type CurrencyCode,
  type EscrowOrder,
  type FeedPreviewItem,
  type FeedProviderType,
  type FeedSource,
  type FeatureKey,
  type FeatureToggleRule,
  type LanguageCode,
  type Listing,
  type ListingCategory,
  type ListingCondition,
  type ListingEngagement,
  type ListingMode,
  type MarketplaceReport,
  type MarketplaceVertical,
  type NotificationItem,
  type NotificationType,
  type ProfileClaimRequest,
  type PublicServiceRoutingConfig,
  type ReportStatus,
  type ReportTargetType,
  type ReservedUsernameRecord,
  type Review,
  type ServiceProviderConfig,
  type Shop,
  type SiteTemplateId,
  type SiteThemeConfig,
  type SocialConnection,
  type SubscriptionPlan,
  type SupportCategory,
  type SupportPriority,
  type SupportTicket,
  type SupportTicketStatus,
  type TickDefinition,
  type UserPrivate,
  type UserPublic,
  type VerificationRequest,
  type VerificationStatus,
  type WallShare,
  type WalletAccount,
  type WalletTransaction,
  type WalletTransfer,
  type WorkspaceRole,
} from '../types/marketplace';
import {
  generateGiftVoucherCode,
  getWalletLimits,
  giftTransferDocIdFromCode,
  hashWalletPin,
  normalizeGiftVoucherCode,
  verifyWalletPin,
  WALLET_REWARD_CATALOG,
} from '../lib/walletSecurity';

interface Coordinates {
  lat: number;
  lng: number;
  label: string;
}

export interface PinnedLocationFilter {
  id: string;
  label: string;
  vertical: 'products' | 'real_estate' | 'auto';
  stateName: string;
  cityName: string;
  villageName: string;
}

export interface SavedSearchPreset {
  id: string;
  label: string;
  query: string;
  vertical: 'products' | 'real_estate' | 'auto';
  category: string;
  condition: string;
  stateName: string;
  cityName: string;
  villageName: string;
  maxBudgetUsd: number;
  createdAt: number;
}

export interface UsageQuotaSummary {
  activeAdPosts: number;
  maxAdPosts: number;
  remainingAdPosts: number;
  canPostAd: boolean;
  activeStoreProducts: number;
  maxStoreProducts: number;
  remainingStoreProducts: number;
  canPostStoreProduct: boolean;
  activeShopsCount: number;
  maxShops: number; // -1 = unlimited
  remainingShops: number;
  canCreateShop: boolean;
}

export interface ListingEngagementSummary {
  likesCount: number;
  interestedCount: number;
  recommendedCount: number;
  likedByMe: boolean;
  interestedByMe: boolean;
  recommendedByMe: boolean;
}

export interface FeatureEvalContext {
  countryCode?: string;
  state?: string;
  city?: string;
  village?: string;
  island?: string;
  userId?: string;
}

function getWorldRegionArea(countryCode: string): string {
  const cc = countryCode.toUpperCase();
  if (['PK', 'IN', 'BD', 'NP', 'LK', 'AF', 'MV', 'BT'].includes(cc)) return 'South Asia';
  if (['AE', 'SA', 'QA', 'KW', 'OM', 'BH', 'TR', 'EG', 'JO', 'IQ', 'IL', 'LB'].includes(cc)) return 'Middle East';
  if (['US', 'CA', 'MX'].includes(cc)) return 'North America';
  if (['BR', 'AR', 'CO', 'CL', 'PE', 'EC', 'VE', 'UY'].includes(cc)) return 'Latin America';
  if (['GB', 'DE', 'FR', 'IT', 'ES', 'NL', 'PL', 'CH', 'SE', 'NO', 'DK', 'PT', 'BE', 'AT', 'IE', 'UA', 'GR'].includes(cc)) return 'Europe';
  if (['CN', 'JP', 'KR', 'TW', 'HK'].includes(cc)) return 'East Asia';
  if (['ID', 'MY', 'PH', 'TH', 'VN', 'SG'].includes(cc)) return 'Southeast Asia';
  if (['AU', 'NZ', 'FJ', 'PG'].includes(cc)) return 'Oceania';
  if (['NG', 'ZA', 'KE', 'GH', 'MA', 'TZ', 'ET'].includes(cc)) return 'Africa';
  return 'Global';
}

export interface ReportModalTarget {
  targetType: ReportTargetType;
  targetId: string;
  targetTitle: string;
  targetOwnerId?: string;
  subtitle?: string;
  prefillReason?: string;
  prefillDetails?: string;
}

export interface SupportCenterLaunchOptions {
  initialTab?: 'solutions' | 'contact' | 'tickets';
  initialCategory?: SupportCategory;
  prefillSubject?: string;
  prefillDescription?: string;
  relatedId?: string;
  pageContext?: string;
  prefillDiagnostics?: string;
}

export type CountryFeaturePreset =
  | 'all_on'
  | 'commerce_core'
  | 'classifieds_only'
  | 'maintenance_readonly';

export type AuthModalMode = 'login' | 'register';

interface BikayContextValue {
  authReady: boolean;
  user: User | null;
  realUser: User | null;
  isImpersonating: boolean;
  impersonatedUid: string | null;
  loginAsAccount: (target: UserPublic | string) => Promise<boolean>;
  exitImpersonation: () => void;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isTeamMember: boolean;
  currentAdminRecord: AdminRecord | null;
  hasTeamPermission: (perm: AdminTeamPermission) => boolean;
  reservedUsernames: ReservedUsernameRecord[];
  isUsernameReservedOrTaken: (
    username: string,
    excludeUid?: string,
    targetKind?: 'profile' | 'shop',
    excludeShopId?: string
  ) => { blocked: boolean; reason?: string; ownerUid?: string; assignedToUid?: string };
  checkUsernameAvailabilityRemote: (
    username: string,
    excludeUid?: string,
    targetKind?: 'profile' | 'shop',
    excludeShopId?: string
  ) => Promise<{ available: boolean; reason?: string }>;
  reserveUsername: (params: {
    username: string;
    reason: string;
    assignedToUid?: string;
  }) => Promise<boolean>;
  releaseReservedUsername: (username: string) => Promise<boolean>;
  adminCreateOrRegisterAccount: (params: {
    customUid?: string;
    displayName: string;
    username?: string;
    email?: string;
    phone?: string;
    countryCode: string;
    stateName?: string;
    cityName?: string;
    villageName?: string;
    hasStore?: boolean;
    storeName?: string;
    storeCodEnabled?: boolean;
    verificationStatus?: VerificationStatus;
    subscriptionTier?: string;
    grantedTicks?: string[];
    teamRoleTitle?: string;
    initialWalletBalance?: number;
    autoLoginAfter?: boolean;
  }) => Promise<UserPublic | null>;
  adminAuditLogs: AdminAuditLog[];
  logAdminAction: (params: {
    action: AdminAuditAction;
    targetType: AdminAuditLog['targetType'];
    targetId: string;
    countryCode?: string;
    summary: string;
  }) => Promise<void>;
  userPublic: UserPublic | null;
  userPrivate: UserPrivate | null;
  needsLocationRegistration: boolean;
  pendingRegistrationCountry: AutoDetectedLocation;
  completeRegistrationLocation: (params: {
    countryCode: string;
    stateName: string;
    cityName: string;
    villageName: string;
    islandName?: string;
    displayName?: string;
    username?: string;
    hasStore?: boolean;
    storeName?: string;
    storeTagline?: string;
    storeCodEnabled?: boolean;
  }) => Promise<void>;
  cancelLocationRegistration: () => Promise<void>;
  runAutoLocationDetector: (preferGps?: boolean) => Promise<AutoDetectedLocation>;
  homeCountry: WorldCountry;
  homeCountryLocked: boolean;
  browseCountryCode: string;
  browseCountry: WorldCountry;
  setBrowseCountryCode: (countryCode: string) => void;
  resetToHomeCountry: () => void;
  showLocationPicker: boolean;
  setShowLocationPicker: (open: boolean) => void;
  darkMode: boolean;
  toggleDarkMode: () => Promise<void>;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => Promise<void>;
  currency: CurrencyCode;
  setCurrency: (curr: CurrencyCode) => Promise<void>;
  userCoords: Coordinates;
  setUserCoords: (coords: Coordinates) => void;
  selectedState: string;
  setSelectedState: (st: string) => void;
  selectedCity: string;
  setSelectedCity: (ct: string) => void;
  selectedVillage: string;
  setSelectedVillage: (vl: string) => void;
  selectedIsland: string;
  setSelectedIsland: (island: string) => void;
  radiusKm: number;
  setRadiusKm: (km: number) => void;
  wallet: WalletAccount | null;
  walletTransactions: WalletTransaction[];
  walletTransfers: WalletTransfer[];
  adminAllWallets: WalletAccount[];
  isWalletEnabled: boolean;
  isWalletDepositEnabled: boolean;
  isWalletWithdrawEnabled: boolean;
  isWalletP2PEnabled: boolean;
  isWalletGiftsRewardsEnabled: boolean;
  isWalletSecurityLocksEnabled: boolean;
  walletDisabledReason: string | null;
  isWalletEnabledForUser: (
    targetUid?: string,
    targetUserPublic?: UserPublic | null,
    targetWallet?: WalletAccount | null
  ) => boolean;
  showWalletModal: boolean;
  setShowWalletModal: (open: boolean) => void;
  ensureWalletInitialized: () => Promise<WalletAccount | null>;
  topUpWallet: (amount: number, note?: string, method?: string) => Promise<boolean>;
  withdrawFromWallet: (
    amount: number,
    destinationNote: string,
    method?: string,
    pin?: string
  ) => Promise<boolean>;
  payWithWalletForOrder: (params: {
    amount: number;
    amountCurrency: CurrencyCode;
    orderId: string;
    note: string;
    pin?: string;
  }) => Promise<boolean>;
  searchWalletRecipients: (queryText: string) => Promise<UserPublic[]>;
  sendWalletTransfer: (params: {
    kind: 'p2p' | 'gift';
    recipient?: UserPublic | null;
    amount: number;
    note: string;
    isAnonymous?: boolean;
    shareableCodeOnly?: boolean;
    pin?: string;
  }) => Promise<{ ok: boolean; claimCode?: string }>;
  requestWalletPayment: (params: {
    payer: UserPublic;
    amount: number;
    note: string;
  }) => Promise<boolean>;
  claimWalletTransferOrGift: (
    transferOrCode: WalletTransfer | string,
    pin?: string
  ) => Promise<boolean>;
  cancelOrDeclineWalletTransfer: (transfer: WalletTransfer) => Promise<boolean>;
  claimWalletReward: (rewardId: string) => Promise<boolean>;
  updateWalletSecurityAndPrivacy: (params: {
    newPin?: string;
    currentPin?: string;
    removePin?: boolean;
    requirePinForSpend?: boolean;
    hideBalanceInHeader?: boolean;
    allowP2PRequests?: boolean;
    allowAnonymousGifts?: boolean;
    selfLocked?: boolean;
  }) => Promise<boolean>;
  adminToggleUserWallet: (
    targetUid: string,
    enabled: boolean,
    options?: { frozen?: boolean; note?: string; targetUser?: UserPublic | null }
  ) => Promise<void>;
  adminAdjustUserWallet: (
    targetUid: string,
    deltaAmount: number,
    note: string,
    targetUser?: UserPublic | null
  ) => Promise<void>;
  adminSetUserWalletLimit: (
    targetUid: string,
    dailyLimitUsd: number | null,
    targetUser?: UserPublic | null
  ) => Promise<void>;
  t: UIStrings;
  isRtl: boolean;
  listings: Listing[];
  myListings: Listing[];
  pendingModerationListings: Listing[];
  adminAllListings: Listing[];
  adminAllUsers: UserPublic[];
  adminAllOrders: EscrowOrder[];
  adminRecords: AdminRecord[];
  conversations: Conversation[];
  orders: EscrowOrder[];
  reviews: Review[];
  notifications: NotificationItem[];
  unreadNotificationCount: number;
  verificationRequests: VerificationRequest[];
  savedListingIds: string[];
  toggleSaveListing: (listingId: string) => Promise<void>;
  favoriteListingIds: string[];
  toggleFavoriteListing: (listingId: string) => Promise<void>;
  myWallShares: WallShare[];
  reshareToWall: (listing: Listing, note?: string) => Promise<boolean>;
  removeWallReshare: (listingIdOrShareId: string) => Promise<void>;
  subscribeUserWallShares: (userId: string, onUpdate: (shares: WallShare[]) => void) => () => void;
  pinnedListingIds: string[];
  togglePinListing: (listingId: string) => void;
  pinnedFilters: PinnedLocationFilter[];
  togglePinFilter: (preset: Omit<PinnedLocationFilter, 'id'>) => void;
  clearPinnedShortcuts: () => void;
  savedSearches: SavedSearchPreset[];
  saveSearchPreset: (preset: Omit<SavedSearchPreset, 'id' | 'createdAt'>) => void;
  removeSavedSearchPreset: (id: string) => void;
  recentSearches: string[];
  recordSearchQuery: (q: string) => void;
  clearRecentSearches: () => void;
  recentlyViewedIds: string[];
  recordListingView: (listingId: string) => void;
  clearBrowsingHistory: () => void;
  followedSellerIds: string[];
  toggleFollowSeller: (sellerId: string, sellerName?: string) => void;
  reportedListingIds: string[];
  reportListing: (listingId: string, reason: string) => void;
  clearReportedListings: () => void;
  blockedSellerIds: string[];
  blockSellerLocally: (sellerId: string, label?: string) => void;
  clearBlockedSellers: () => void;
  hiddenAdIds: string[];
  hideAdLocally: (adId: string) => void;
  clearHiddenAds: () => void;
  showAds: boolean;
  toggleShowAds: () => void;
  dataSaverMode: boolean;
  toggleDataSaverMode: () => void;
  workspaceRole: WorkspaceRole;
  setWorkspaceRole: (role: WorkspaceRole) => void;
  cartItems: CartItem[];
  cartCount: number;
  showCartDrawer: boolean;
  setShowCartDrawer: (open: boolean) => void;
  addToCart: (listing: Listing, variant?: string, qty?: number) => void;
  updateCartQty: (listingId: string, variant: string | undefined, qty: number) => void;
  removeFromCart: (listingId: string, variant?: string) => void;
  clearSellerCart: (sellerId: string) => void;
  clearCart: () => void;
  advertisements: Advertisement[];
  myAds: Advertisement[];
  adminAllAds: Advertisement[];
  adSpaces: AdSpace[];
  adminAllAdSpaces: AdSpace[];
  adMetrics: Record<string, AdMetrics>;
  refreshAdMetrics: () => Promise<void>;
  trackAdEvent: (adId: string, event: 'impression' | 'click') => Promise<void>;
  boostListingWithPackage: (params: {
    listing: Listing;
    tier: Exclude<BoostTier, 'none'> | 'free_48h';
    amountUsd: number;
    days: number;
    payWithWallet?: boolean;
    pin?: string;
  }) => Promise<boolean>;
  clearListingBoost: (listingId: string) => Promise<boolean>;
  extendAdvertisementCampaign: (ad: Advertisement, extraDays: number) => Promise<boolean>;
  seedSampleAdsToFirestore: () => Promise<number>;
  seedDefaultAdSpacesToFirestore: () => Promise<number>;
  tickDefinitions: TickDefinition[];
  allTickDefinitions: TickDefinition[];
  subscriptionPlans: SubscriptionPlan[];
  allSubscriptionPlans: SubscriptionPlan[];
  featureToggleRules: FeatureToggleRule[];
  adminCloudStorageProviders: CloudStorageProviderConfig[];
  adminServiceProviders: ServiceProviderConfig[];
  publicServiceRouting: PublicServiceRoutingConfig;
  effectivePlan: SubscriptionPlan;
  usageQuota: UsageQuotaSummary;
  isFeatureEnabled: (featureKey: FeatureKey, overrideCtx?: FeatureEvalContext) => boolean;
  setCountryFeatureToggle: (
    countryCode: string,
    featureKey: FeatureKey,
    enabled: boolean,
    note?: string
  ) => Promise<void>;
  applyCountryPreset: (countryCode: string, preset: CountryFeaturePreset) => Promise<void>;
  applyCountryPresetToMany: (countryCodes: string[], preset: CountryFeaturePreset) => Promise<void>;
  isFeatureEnabledForUser: (featureKey: FeatureKey, targetUser?: UserPublic | null) => boolean;
  setUserFeatureToggle: (
    targetUid: string,
    featureKey: FeatureKey,
    enabled: boolean,
    options?: { note?: string; targetUser?: UserPublic | null }
  ) => Promise<void>;
  resetUserFeatureToggles: (targetUid: string) => Promise<void>;
  applyUserPreset: (
    targetUid: string,
    preset: 'enable_all' | 'disable_all' | 'safe_restricted',
    targetUser?: UserPublic | null
  ) => Promise<void>;
  seedDefaultTicksToFirestore: () => Promise<number>;
  seedDefaultPlansToFirestore: () => Promise<number>;
  getPublicProfile: (
    userId: string,
    fallback?: { displayName?: string; verified?: boolean; countryCode?: string }
  ) => Promise<UserPublic>;
  subscribeToUserPresence: (
    userId: string,
    onUpdate: (profile: UserPublic | null) => void
  ) => () => void;
  unblockSellerLocally: (sellerId: string) => void;
  authModalState: { open: boolean; mode: AuthModalMode };
  openAuthModal: (mode?: AuthModalMode) => void;
  closeAuthModal: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (fullName: string, email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshCurrentUser: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
  createNotification: (params: {
    userId: string;
    type: NotificationType;
    title: string;
    body: string;
    linkTarget?: string;
  }) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  requestPushPermission: () => Promise<boolean>;
  seedCatalogToFirestore: () => Promise<number>;
  myReports: MarketplaceReport[];
  adminAllReports: MarketplaceReport[];
  mySupportTickets: SupportTicket[];
  adminAllSupportTickets: SupportTicket[];
  reportModalTarget: ReportModalTarget | null;
  openReportModal: (target: ReportModalTarget) => void;
  closeReportModal: () => void;
  supportCenterState: { open: boolean; options?: SupportCenterLaunchOptions };
  openSupportCenter: (options?: SupportCenterLaunchOptions) => void;
  closeSupportCenter: () => void;
  submitReport: (params: {
    targetType: ReportTargetType;
    targetId: string;
    targetTitle: string;
    targetOwnerId?: string;
    reason: string;
    details: string;
    evidenceUrl?: string;
    hideLocally?: boolean;
    blockSellerLocally?: boolean;
  }) => Promise<string | null>;
  submitSupportTicket: (params: {
    category: SupportCategory;
    subject: string;
    description: string;
    priority: SupportPriority;
    deviceDiagnostics?: string;
    screenshotUrl?: string;
    pageContext?: string;
    relatedId?: string;
  }) => Promise<string | null>;
  addSupportReply: (params: {
    ticket: SupportTicket;
    message: string;
    screenshotUrl?: string;
  }) => Promise<void>;
  updateSupportTicketStatus: (params: {
    ticket: SupportTicket;
    status: SupportTicketStatus;
    resolutionNote?: string;
  }) => Promise<void>;
  updateReportStatus: (params: {
    report: MarketplaceReport;
    status: ReportStatus;
    adminNote?: string;
    hideListingToo?: boolean;
  }) => Promise<void>;
  siteTheme: SiteThemeConfig;
  saveSiteTheme: (next: SiteThemeConfig) => Promise<void>;
  resetSiteThemeToPreset: (templateId: SiteTemplateId) => Promise<void>;
  feedSources: FeedSource[];
  profileClaims: ProfileClaimRequest[];
  fetchFeedPreview: (params: {
    providerType: Exclude<FeedProviderType, 'csv_manual'>;
    feedUrl?: string;
    countryCode: string;
    state?: string;
    city?: string;
    defaultCurrency: CurrencyCode;
    targetVertical: MarketplaceVertical;
    defaultCategory: ListingCategory;
    maxItems?: number;
  }) => Promise<{ items: FeedPreviewItem[]; sourceTitle?: string; totalFetched?: number }>;
  createUnclaimedDirectoryProfile: (params: {
    displayName: string;
    storeName?: string;
    storeTagline?: string;
    bio?: string;
    countryCode: string;
    state?: string;
    city?: string;
    sourceLabel?: string;
    sourceUrl?: string;
    contactHint?: string;
    hasStore?: boolean;
  }) => Promise<UserPublic | null>;
  saveFeedSource: (params: {
    id?: string;
    name: string;
    providerType: FeedProviderType;
    feedUrl: string;
    targetVertical: MarketplaceVertical;
    defaultCategory: ListingCategory;
    countryCode: string;
    state: string;
    city: string;
    defaultCurrency: CurrencyCode;
    targetSellerId: string;
    targetSellerName: string;
    syncIntervalHours: number;
    autoApprove: boolean;
    active: boolean;
  }) => Promise<string | null>;
  deleteFeedSource: (feedId: string) => Promise<void>;
  importFeedItemsToListings: (params: {
    feedId?: string;
    feedName: string;
    items: FeedPreviewItem[];
    targetSellerId: string;
    targetSellerName: string;
    targetSellerUsername?: string;
    targetSellerVerified?: boolean;
    autoApprove: boolean;
  }) => Promise<{ createdCount: number; updatedCount: number; skippedCount: number }>;
  submitProfileClaim: (params: {
    targetProfile: UserPublic;
    businessPhone: string;
    websiteOrSocialProof?: string;
    note: string;
  }) => Promise<string | null>;
  resolveProfileClaim: (params: {
    claim: ProfileClaimRequest;
    decision: 'approved' | 'rejected';
    reviewNote?: string;
  }) => Promise<boolean>;
  shops: Shop[];
  myShops: Shop[];
  createOrUpdateShop: (input: {
    id?: string;
    shopName: string;
    shopUsername: string;
    tagline?: string;
    description?: string;
    category?: string;
    primaryCategoryId?: string;
    approvedCategoryIds?: string[];
    shopTypeId?: string;
    logoUrl?: string;
    coverUrl?: string;
    state?: string;
    city?: string;
    village?: string;
    codEnabled: boolean;
    localDeliveryFee?: number;
    nationalDeliveryFee?: number;
    buyLink?: string;
    whatsappOrPhone?: string;
    active?: boolean;
  }) => Promise<Shop | null>;
  deleteShop: (shopId: string) => Promise<boolean>;
  socialConnections: SocialConnection[];
  getTargetSocialStats: (
    targetType: 'user' | 'shop',
    targetId: string
  ) => {
    followersCount: number;
    subscribersCount: number;
    isFollowing: boolean;
    isSubscribed: boolean;
  };
  toggleFollowTarget: (
    targetType: 'user' | 'shop',
    targetId: string,
    meta: { targetName: string; targetUsername?: string; targetOwnerId?: string }
  ) => Promise<void>;
  toggleSubscribeTarget: (
    targetType: 'user' | 'shop',
    targetId: string,
    meta: { targetName: string; targetUsername?: string; targetOwnerId?: string }
  ) => Promise<void>;
  listingEngagements: ListingEngagement[];
  getListingEngagementSummary: (listingId: string) => ListingEngagementSummary;
  toggleListingEngagement: (
    listing: Listing,
    field: 'liked' | 'interested' | 'recommended',
    note?: string
  ) => Promise<void>;
  startDirectMessage: (params: {
    targetUserId: string;
    targetName: string;
    shopId?: string;
    shopName?: string;
    listing?: Listing;
    initialMessage?: string;
  }) => Promise<string | null>;
  notifySubscribersOnPublish: (listing: Listing) => Promise<void>;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const BikayContext = createContext<BikayContextValue | null>(null);

export const BikayProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialDetected = useMemo(() => autoDetectLocationFromSignals(), []);

  const [authReady, setAuthReady] = useState(false);
  const [realUser, setRealUser] = useState<User | null>(null);
  const [impersonatedUid, setImpersonatedUid] = useState<string | null>(() => {
    try {
      const saved = sessionStorage.getItem('bikay_impersonated_uid');
      return saved && /^[a-zA-Z0-9_-]{1,128}$/.test(saved) ? saved : null;
    } catch {
      return null;
    }
  });
  const [authRevision, setAuthRevision] = useState(0);
  const [isAdminDoc, setIsAdminDoc] = useState(false);
  const [myAdminRecordDoc, setMyAdminRecordDoc] = useState<AdminRecord | null>(null);
  const [userPublic, setUserPublic] = useState<UserPublic | null>(null);
  const [userPrivate, setUserPrivate] = useState<UserPrivate | null>(null);
  const [reservedUsernames, setReservedUsernames] = useState<ReservedUsernameRecord[]>([]);
  const [adminAuditLogs, setAdminAuditLogs] = useState<AdminAuditLog[]>([]);
  const [needsLocationRegistration, setNeedsLocationRegistration] = useState(false);
  const [pendingRegistrationCountry, setPendingRegistrationCountry] =
    useState<AutoDetectedLocation>(initialDetected);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('bikay_theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    try {
      const saved = localStorage.getItem('bikay_lang') as LanguageCode | null;
      if (saved && LANGUAGES.some((l) => l.code === saved)) {
        return saved;
      }
      return 'en';
    } catch {
      return 'en';
    }
  });
  const [currency, setCurrencyState] = useState<CurrencyCode>(() => {
    try {
      const manual = localStorage.getItem('bikay_currency_manual') === '1';
      const saved = localStorage.getItem('bikay_currency') as CurrencyCode | null;
      const savedGuestCountry = localStorage.getItem('bikay_guest_country')?.toUpperCase();
      if (manual && saved) return saved;
      if (savedGuestCountry && ALL_WORLD_COUNTRIES.some((c) => c.code === savedGuestCountry)) {
        return getWorldCountry(savedGuestCountry).currency;
      }
      return saved || getWorldCountry(initialDetected.countryCode).currency;
    } catch {
      return 'USD';
    }
  });

  // Home country is locked to auto-detected/saved country for guests and immutable userPublic.countryCode once registered
  const [detectedCountryCode, setDetectedCountryCode] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('bikay_guest_country')?.toUpperCase();
      if (saved && ALL_WORLD_COUNTRIES.some((c) => c.code === saved)) {
        return saved;
      }
    } catch {
      // ignore
    }
    return initialDetected.countryCode;
  });
  const [browseCountryCodeState, setBrowseCountryCodeState] = useState<string>(detectedCountryCode);
  const [hasExplicitBrowseCountry, setHasExplicitBrowseCountry] = useState<boolean>(false);
  const [showLocationPicker, setShowLocationPicker] = useState<boolean>(false);
  const [selectedState, setSelectedState] = useState<string>('ALL');
  const [selectedCity, setSelectedCity] = useState<string>('ALL');
  const [selectedVillage, setSelectedVillage] = useState<string>('ALL');
  const [selectedIsland, setSelectedIsland] = useState<string>('ALL');
  const [userCoords, setUserCoords] = useState<Coordinates>(() => {
    const startCountry = getWorldCountry(detectedCountryCode);
    if (startCountry.code === initialDetected.countryCode) {
      return {
        lat: initialDetected.lat,
        lng: initialDetected.lng,
        label: `${initialDetected.cityName}, ${initialDetected.countryName}`,
      };
    }
    const city0 = startCountry.states[0]?.cities[0];
    return {
      lat: city0?.lat ?? startCountry.lat,
      lng: city0?.lng ?? startCountry.lng,
      label: city0 ? `${city0.name}, ${startCountry.name}` : startCountry.name,
    };
  });
  const [radiusKm, setRadiusKm] = useState<number>(2500);
  const [wallet, setWallet] = useState<WalletAccount | null>(null);
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>([]);
  const [incomingTransfers, setIncomingTransfers] = useState<WalletTransfer[]>([]);
  const [outgoingTransfers, setOutgoingTransfers] = useState<WalletTransfer[]>([]);
  const [adminAllWallets, setAdminAllWallets] = useState<WalletAccount[]>([]);
  const [showWalletModal, setShowWalletModal] = useState<boolean>(false);

  const [activeDbListings, setActiveDbListings] = useState<Listing[]>([]);
  const [myListings, setMyListings] = useState<Listing[]>([]);
  const [adminAllListings, setAdminAllListings] = useState<Listing[]>([]);
  const [adminAllUsers, setAdminAllUsers] = useState<UserPublic[]>([]);
  const [adminAllOrders, setAdminAllOrders] = useState<EscrowOrder[]>([]);
  const [adminRecords, setAdminRecords] = useState<AdminRecord[]>([]);
  const [buyerConvos, setBuyerConvos] = useState<Conversation[]>([]);
  const [sellerConvos, setSellerConvos] = useState<Conversation[]>([]);
  const [buyerOrders, setBuyerOrders] = useState<EscrowOrder[]>([]);
  const [sellerOrders, setSellerOrders] = useState<EscrowOrder[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [verificationRequests, setVerificationRequests] = useState<VerificationRequest[]>([]);
  const [myWallShares, setMyWallShares] = useState<WallShare[]>([]);
  const [localSavedIds, setLocalSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('bikay_saved');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [localFavoriteIds, setLocalFavoriteIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('bikay_favorites');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [pinnedListingIds, setPinnedListingIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('bikay_pinned_listings');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [pinnedFilters, setPinnedFilters] = useState<PinnedLocationFilter[]>(() => {
    try {
      const raw = localStorage.getItem('bikay_pinned_filters');
      return raw ? (JSON.parse(raw) as PinnedLocationFilter[]) : [];
    } catch {
      return [];
    }
  });
  const [savedSearches, setSavedSearches] = useState<SavedSearchPreset[]>(() => {
    try {
      const raw = localStorage.getItem('bikay_saved_searches');
      return raw ? (JSON.parse(raw) as SavedSearchPreset[]) : [];
    } catch {
      return [];
    }
  });
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('bikay_recent_searches');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('bikay_recently_viewed');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [followedSellerIds, setFollowedSellerIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('bikay_followed_sellers');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [reportedListingIds, setReportedListingIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('bikay_reported_listings');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [blockedSellerIds, setBlockedSellerIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('bikay_blocked_sellers');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [hiddenAdIds, setHiddenAdIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('bikay_hidden_ads');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [showAds, setShowAds] = useState<boolean>(() => {
    try {
      return localStorage.getItem('bikay_show_ads') !== 'false';
    } catch {
      return true;
    }
  });
  const [dataSaverMode, setDataSaverMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('bikay_data_saver') === 'true';
    } catch {
      return false;
    }
  });
  const [workspaceRole, setWorkspaceRoleState] = useState<WorkspaceRole>(() => {
    try {
      const saved = localStorage.getItem('bikay_workspace_role');
      return saved === 'seller' ? 'seller' : 'buyer';
    } catch {
      return 'buyer';
    }
  });
  const hasExplicitRoleRef = useRef<boolean>((() => {
    try {
      const saved = localStorage.getItem('bikay_workspace_role');
      return saved === 'buyer' || saved === 'seller';
    } catch {
      return false;
    }
  })());
  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem('bikay_cart');
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [showCartDrawer, setShowCartDrawer] = useState(false);
  const [activeDbAds, setActiveDbAds] = useState<Advertisement[]>([]);
  const [myAds, setMyAds] = useState<Advertisement[]>([]);
  const [adminAllAds, setAdminAllAds] = useState<Advertisement[]>([]);
  const [activeDbAdSpaces, setActiveDbAdSpaces] = useState<AdSpace[]>([]);
  const [adminDbAdSpaces, setAdminDbAdSpaces] = useState<AdSpace[]>([]);
  const [activeDbTicks, setActiveDbTicks] = useState<TickDefinition[]>([]);
  const [adminDbTicks, setAdminDbTicks] = useState<TickDefinition[]>([]);
  const [activeDbPlans, setActiveDbPlans] = useState<SubscriptionPlan[]>([]);
  const [adminDbPlans, setAdminDbPlans] = useState<SubscriptionPlan[]>([]);
  const [featureToggleRules, setFeatureToggleRules] = useState<FeatureToggleRule[]>([]);
  const [adminDbCloudProviders, setAdminDbCloudProviders] = useState<CloudStorageProviderConfig[]>([]);
  const [adminDbServiceProviders, setAdminDbServiceProviders] = useState<ServiceProviderConfig[]>([]);
  const [publicServiceRouting, setPublicServiceRouting] = useState<PublicServiceRoutingConfig>(
    DEFAULT_PUBLIC_SERVICE_ROUTING
  );
  const [myReports, setMyReports] = useState<MarketplaceReport[]>([]);
  const [adminAllReports, setAdminAllReports] = useState<MarketplaceReport[]>([]);
  const [mySupportTickets, setMySupportTickets] = useState<SupportTicket[]>([]);
  const [adminAllSupportTickets, setAdminAllSupportTickets] = useState<SupportTicket[]>([]);
  const [feedSources, setFeedSources] = useState<FeedSource[]>([]);
  const [adminProfileClaims, setAdminProfileClaims] = useState<ProfileClaimRequest[]>([]);
  const [myProfileClaims, setMyProfileClaims] = useState<ProfileClaimRequest[]>([]);
  const [countryDbShops, setCountryDbShops] = useState<Shop[]>([]);
  const [myShops, setMyShops] = useState<Shop[]>([]);
  const [dbSocialConnections, setDbSocialConnections] = useState<SocialConnection[]>([]);
  const [myDbSocialConnections, setMyDbSocialConnections] = useState<SocialConnection[]>([]);
  const [dbListingEngagements, setDbListingEngagements] = useState<ListingEngagement[]>([]);
  const [reportModalTarget, setReportModalTarget] = useState<ReportModalTarget | null>(null);
  const [supportCenterState, setSupportCenterState] = useState<{
    open: boolean;
    options?: SupportCenterLaunchOptions;
  }>({ open: false });
  const [authModalState, setAuthModalState] = useState<{ open: boolean; mode: AuthModalMode }>({
    open: false,
    mode: 'login',
  });
  const [siteTheme, setSiteTheme] = useState<SiteThemeConfig>(() => {
    try {
      const raw = localStorage.getItem('bikay_site_theme_v1');
      if (raw) return normalizeSiteTheme(JSON.parse(raw) as Partial<SiteThemeConfig>);
    } catch {
      // ignore localStorage read failure
    }
    return DEFAULT_SITE_THEME;
  });
  const [adMetrics, setAdMetrics] = useState<Record<string, AdMetrics>>({});
  const publicProfilesCacheRef = useRef<Record<string, UserPublic>>({});
  const trackedImpressionsRef = useRef<Set<string>>(new Set());

  const [isNetworkOnline, setIsNetworkOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const seenNotificationIds = useRef<Set<string>>(new Set());
  const initialNotifsLoaded = useRef<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOnline = () => setIsNetworkOnline(true);
    const onOffline = () => setIsNetworkOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const isRtl = useMemo(
    () => Boolean(LANGUAGES.find((l) => l.code === language)?.rtl),
    [language]
  );

  useEffect(() => {
    installSupportErrorCapture();
  }, []);

  useEffect(() => {
    applySiteThemeToDocument(siteTheme, isRtl);
    try {
      localStorage.setItem('bikay_site_theme_v1', JSON.stringify(siteTheme));
    } catch {
      // ignore localStorage quota error
    }
  }, [siteTheme, isRtl]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 3500);
  }, []);

  const openReportModal = useCallback((target: ReportModalTarget) => {
    setReportModalTarget(target);
  }, []);

  const closeReportModal = useCallback(() => {
    setReportModalTarget(null);
  }, []);

  const openSupportCenter = useCallback((options?: SupportCenterLaunchOptions) => {
    setSupportCenterState({ open: true, options });
  }, []);

  const closeSupportCenter = useCallback(() => {
    setSupportCenterState({ open: false });
  }, []);

  const openAuthModal = useCallback((mode: AuthModalMode = 'login') => {
    setAuthModalState({ open: true, mode });
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalState((prev) => ({ ...prev, open: false }));
  }, []);

  const currentAdminRecord = useMemo<AdminRecord | null>(() => {
    if (!realUser) return null;
    const live = adminRecords.find((r) => r.uid === realUser.uid);
    return live || myAdminRecordDoc;
  }, [realUser, adminRecords, myAdminRecordDoc]);

  const isSuperAdmin = Boolean(
    realUser &&
      realUser.emailVerified &&
      (realUser.email === ADMIN_EMAIL ||
        (currentAdminRecord?.role === 'admin' && currentAdminRecord?.active !== false))
  );

  const isTeamMember = Boolean(
    realUser &&
      realUser.emailVerified &&
      (isSuperAdmin ||
        (isAdminDoc && currentAdminRecord !== null && currentAdminRecord.active !== false))
  );

  const isAdmin = Boolean(isSuperAdmin || isTeamMember);

  const activeImpersonatedUid =
    isSuperAdmin && impersonatedUid && realUser && impersonatedUid !== realUser.uid
      ? impersonatedUid
      : null;
  const isImpersonating = Boolean(activeImpersonatedUid);
  const effectiveUid = activeImpersonatedUid || realUser?.uid || null;

  const user = useMemo<User | null>(() => {
    if (!realUser) return null;
    if (!isImpersonating || !activeImpersonatedUid) return realUser;
    const targetName =
      userPublic?.uid === activeImpersonatedUid
        ? userPublic.displayName
        : adminAllUsers.find((u) => u.uid === activeImpersonatedUid)?.displayName ||
          activeImpersonatedUid;
    const targetAvatar =
      userPublic?.uid === activeImpersonatedUid
        ? userPublic.avatarUrl || null
        : adminAllUsers.find((u) => u.uid === activeImpersonatedUid)?.avatarUrl || null;
    const targetEmail =
      userPrivate?.uid === activeImpersonatedUid && userPrivate.email
        ? userPrivate.email
        : `${
            userPublic?.username || activeImpersonatedUid
          }@bikay.app`;

    return {
      ...realUser,
      uid: activeImpersonatedUid,
      displayName: targetName,
      photoURL: targetAvatar,
      email: targetEmail,
      emailVerified: true,
      getIdToken: (forceRefresh?: boolean) => realUser.getIdToken(forceRefresh),
      getIdTokenResult: (forceRefresh?: boolean) => realUser.getIdTokenResult(forceRefresh),
    } as User;
  }, [
    realUser,
    isImpersonating,
    activeImpersonatedUid,
    userPublic,
    userPrivate,
    adminAllUsers,
  ]);

  const hasTeamPermission = useCallback(
    (perm: AdminTeamPermission): boolean => {
      if (isSuperAdmin) return true;
      if (!isTeamMember || !currentAdminRecord || currentAdminRecord.active === false) {
        return false;
      }
      if (Array.isArray(currentAdminRecord.permissions)) {
        return currentAdminRecord.permissions.includes(perm);
      }
      // Fallback only for legacy moderator docs created before permissions[] field existed
      return currentAdminRecord.permissions === undefined;
    },
    [isSuperAdmin, isTeamMember, currentAdminRecord]
  );

  const logAdminAction = useCallback(
    async (params: {
      action: AdminAuditAction;
      targetType: AdminAuditLog['targetType'];
      targetId: string;
      countryCode?: string;
      summary: string;
    }): Promise<void> => {
      if (!realUser || !realUser.emailVerified || !isAdmin) return;
      const logId = `alog_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const actorName = (
        currentAdminRecord?.displayName ||
        realUser.displayName ||
        realUser.email ||
        'Admin'
      )
        .trim()
        .slice(0, 80);
      const payload: Record<string, unknown> = {
        id: logId,
        actorUid: realUser.uid,
        actorName: actorName || 'Admin',
        actorRole: isSuperAdmin ? 'super_admin' : 'team_member',
        action: params.action,
        targetType: params.targetType,
        targetId: (params.targetId || 'platform').slice(0, 128),
        summary: (params.summary || params.action).trim().slice(0, 240),
        createdAt: serverTimestamp(),
      };
      if (params.countryCode) {
        payload.countryCode = params.countryCode.slice(0, 10);
      }
      try {
        await setDoc(doc(db, 'adminAuditLogs', logId), payload);
      } catch {
        // Non-blocking audit logging
      }
    },
    [realUser, isAdmin, isSuperAdmin, currentAdminRecord]
  );

  const allKnownShops = useMemo(() => {
    const map = new Map<string, Shop>();
    [...countryDbShops, ...myShops].forEach((s) => {
      if (s?.id) map.set(s.id, s);
    });
    return Array.from(map.values());
  }, [countryDbShops, myShops]);

  const isUsernameReservedOrTaken = useCallback(
    (
      rawUsername: string,
      excludeUid?: string,
      targetKind: 'profile' | 'shop' = 'profile',
      excludeShopId?: string
    ): { blocked: boolean; reason?: string; ownerUid?: string; assignedToUid?: string } => {
      const clean = rawUsername
        .trim()
        .toLowerCase()
        .replace(/^@+/, '')
        .replace(/^_+|_+$/g, '');
      if (!clean) return { blocked: false };

      if (BUILTIN_RESERVED_USERNAMES.includes(clean)) {
        return {
          blocked: true,
          reason: `Protected Bikay system handle (@${clean})`,
        };
      }

      const reservedRec = reservedUsernames.find(
        (r) => r.username.toLowerCase() === clean && r.active !== false
      );
      if (reservedRec && (!excludeUid || reservedRec.assignedToUid !== excludeUid)) {
        return {
          blocked: true,
          reason: `Reserved by Super Admin (${reservedRec.reason})`,
          assignedToUid: reservedRec.assignedToUid,
        };
      }

      // Personal @username check (profile vs shop handles stay strictly separate!)
      if (targetKind === 'shop' && userPublic?.username?.trim().toLowerCase() === clean) {
        return {
          blocked: true,
          reason: `@${clean} is your personal Profile @username — shop username must be separate`,
          ownerUid: userPublic.uid,
        };
      }

      const existingOwner = adminAllUsers.find(
        (u) =>
          (u.username || '').trim().toLowerCase() === clean &&
          (targetKind === 'shop' || !excludeUid || u.uid !== excludeUid)
      );
      if (existingOwner) {
        return {
          blocked: true,
          reason: `@${clean} is already registered to a personal profile`,
          ownerUid: existingOwner.uid,
        };
      }

      // Registered Shops @shopUsername check
      const existingShop = allKnownShops.find(
        (s) =>
          (s.shopUsername || '').trim().toLowerCase() === clean &&
          (!excludeShopId || s.id !== excludeShopId)
      );
      if (existingShop) {
        return {
          blocked: true,
          reason: `@${clean} is already registered as a Shop username (${existingShop.shopName})`,
          ownerUid: existingShop.ownerId,
        };
      }

      return { blocked: false };
    },
    [reservedUsernames, adminAllUsers, allKnownShops, userPublic]
  );

  const checkUsernameAvailabilityRemote = useCallback(
    async (
      rawUsername: string,
      excludeUid?: string,
      targetKind: 'profile' | 'shop' = 'profile',
      excludeShopId?: string
    ): Promise<{ available: boolean; reason?: string }> => {
      const clean = rawUsername
        .trim()
        .toLowerCase()
        .replace(/^@+/, '')
        .replace(/^_+|_+$/g, '');
      if (!clean) return { available: true };
      if (!/^[a-z0-9_]{3,32}$/.test(clean)) {
        return {
          available: false,
          reason: 'Use 3–32 lowercase letters, numbers, or underscores.',
        };
      }

      const localCheck = isUsernameReservedOrTaken(clean, excludeUid, targetKind, excludeShopId);
      if (localCheck.blocked) {
        return { available: false, reason: localCheck.reason };
      }

      try {
        const resSnap = await getDoc(doc(db, 'reservedUsernames', clean));
        if (resSnap.exists()) {
          const data = resSnap.data() as ReservedUsernameRecord;
          if (data.active !== false && (!excludeUid || data.assignedToUid !== excludeUid)) {
            return {
              available: false,
              reason: `Reserved by Super Admin (${data.reason})`,
            };
          }
        }
        const dupUserSnap = await getDocs(
          query(
            collection(db, 'usersPublic'),
            where('username', '==', clean),
            where('ratingCount', '>=', 0),
            limit(2)
          )
        );
        const userConflict = dupUserSnap.docs.find(
          (d) => targetKind === 'shop' || !excludeUid || d.id !== excludeUid
        );
        if (userConflict) {
          return {
            available: false,
            reason:
              targetKind === 'shop' && excludeUid && userConflict.id === excludeUid
                ? `@${clean} is your personal Profile @username — shop username must be separate`
                : `@${clean} is already taken by another account`,
          };
        }

        const dupShopSnap = await getDocs(
          query(
            collection(db, 'shops'),
            where('shopUsername', '==', clean),
            where('active', '==', true),
            limit(2)
          )
        );
        const shopConflict = dupShopSnap.docs.find(
          (d) => !excludeShopId || d.id !== excludeShopId
        );
        if (shopConflict) {
          return {
            available: false,
            reason: `@${clean} is already taken by another registered shop`,
          };
        }
      } catch {
        // Fallback to local checks if offline
      }
      return { available: true };
    },
    [isUsernameReservedOrTaken]
  );

  const loginAsAccount = useCallback(
    async (target: UserPublic | string): Promise<boolean> => {
      if (!isSuperAdmin || !realUser) {
        showToast('Only Super Admin can log into another account.');
        return false;
      }

      let resolvedUid = '';
      let resolvedName = '';

      if (typeof target === 'string') {
        const trimmed = target.trim();
        if (!trimmed) {
          showToast('Enter a valid Account ID or @username.');
          return false;
        }
        const handleLookup = trimmed.replace(/^@/, '').toLowerCase();
        const localMatch =
          adminAllUsers.find((u) => u.uid === trimmed) ||
          adminAllUsers.find((u) => (u.username || '').toLowerCase() === handleLookup);
        if (localMatch) {
          resolvedUid = localMatch.uid;
          resolvedName = localMatch.displayName;
        } else {
          if (/^[a-zA-Z0-9_-]{1,128}$/.test(trimmed)) {
            try {
              const directSnap = await getDoc(doc(db, 'usersPublic', trimmed));
              if (directSnap.exists()) {
                const pub = directSnap.data() as UserPublic;
                resolvedUid = pub.uid;
                resolvedName = pub.displayName;
              }
            } catch {
              // fallback to username query below
            }
          }
          if (!resolvedUid && /^[a-z0-9_]{3,32}$/.test(handleLookup)) {
            try {
              const unameSnap = await getDocs(
                query(collection(db, 'usersPublic'), where('username', '==', handleLookup), limit(1))
              );
              if (!unameSnap.empty) {
                const pub = unameSnap.docs[0].data() as UserPublic;
                resolvedUid = pub.uid;
                resolvedName = pub.displayName;
              }
            } catch {
              // ignore
            }
          }
          if (!resolvedUid) {
            showToast(`No registered account found for "${trimmed}". Create it first or check the ID.`);
            return false;
          }
        }
      } else {
        resolvedUid = target.uid;
        resolvedName = target.displayName;
      }

      if (resolvedUid === realUser.uid) {
        try {
          sessionStorage.removeItem('bikay_impersonated_uid');
        } catch {
          // ignore
        }
        setImpersonatedUid(null);
        showToast('Returned to your Super Admin account');
        return true;
      }

      try {
        sessionStorage.setItem('bikay_impersonated_uid', resolvedUid);
      } catch {
        // ignore
      }
      setImpersonatedUid(resolvedUid);
      setNeedsLocationRegistration(false);
      void logAdminAction({
        action: 'login_as_account',
        targetType: 'user',
        targetId: resolvedUid,
        summary: `Super Admin logged into account ${resolvedName || resolvedUid} (${resolvedUid})`,
      });
      showToast(`Logged in as ${resolvedName || resolvedUid}`);
      return true;
    },
    [isSuperAdmin, realUser, adminAllUsers, logAdminAction, showToast]
  );

  const exitImpersonation = useCallback(() => {
    try {
      sessionStorage.removeItem('bikay_impersonated_uid');
    } catch {
      // ignore
    }
    setImpersonatedUid(null);
    showToast('Returned to Super Admin account');
  }, [showToast]);

  const reserveUsername = useCallback(
    async (params: {
      username: string;
      reason: string;
      assignedToUid?: string;
    }): Promise<boolean> => {
      if (!isSuperAdmin || !realUser) {
        showToast('Only Super Admin can reserve usernames.');
        return false;
      }
      const cleanUsername = params.username
        .trim()
        .toLowerCase()
        .replace(/^@/, '')
        .replace(/[^a-z0-9_]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 32);

      if (!/^[a-z0-9_]{3,32}$/.test(cleanUsername)) {
        showToast('Reserved username must be 3–32 lowercase letters, numbers, or underscores.');
        return false;
      }

      const cleanAssignUid = params.assignedToUid?.trim() || '';
      const payload: Record<string, unknown> = {
        username: cleanUsername,
        reason: (params.reason.trim() || 'Super Admin Reserved Handle').slice(0, 120),
        reservedByUid: realUser.uid,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (cleanAssignUid && /^[a-zA-Z0-9_-]{1,128}$/.test(cleanAssignUid)) {
        payload.assignedToUid = cleanAssignUid;
      }

      try {
        const existingRes = await getDoc(doc(db, 'reservedUsernames', cleanUsername));
        if (existingRes.exists() && existingRes.data()?.createdAt) {
          payload.createdAt = existingRes.data().createdAt;
        }
        await setDoc(doc(db, 'reservedUsernames', cleanUsername), payload);

        if (cleanAssignUid) {
          try {
            await updateDoc(doc(db, 'usersPublic', cleanAssignUid), {
              username: cleanUsername,
              updatedAt: serverTimestamp(),
            });
          } catch {
            // Target user doc may be created afterwards
          }
        }

        void logAdminAction({
          action: cleanAssignUid ? 'assign_username' : 'reserve_username',
          targetType: 'username',
          targetId: cleanUsername,
          summary: cleanAssignUid
            ? `Reserved @${cleanUsername} and assigned to ID ${cleanAssignUid}`
            : `Reserved @${cleanUsername} (${String(payload.reason)})`,
        });
        showToast(
          cleanAssignUid
            ? `Reserved @${cleanUsername} & assigned to ${cleanAssignUid}`
            : `Reserved @${cleanUsername} — blocked for public signup`
        );
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `reservedUsernames/${cleanUsername}`);
        return false;
      }
    },
    [isSuperAdmin, realUser, logAdminAction, showToast]
  );

  const releaseReservedUsername = useCallback(
    async (rawUsername: string): Promise<boolean> => {
      if (!isSuperAdmin) {
        showToast('Only Super Admin can release reserved usernames.');
        return false;
      }
      const cleanUsername = rawUsername.trim().toLowerCase().replace(/^@/, '');
      if (!/^[a-z0-9_]{3,32}$/.test(cleanUsername)) return false;
      try {
        await deleteDoc(doc(db, 'reservedUsernames', cleanUsername));
        void logAdminAction({
          action: 'release_username',
          targetType: 'username',
          targetId: cleanUsername,
          summary: `Released reserved username @${cleanUsername}`,
        });
        showToast(`Released @${cleanUsername}`);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `reservedUsernames/${cleanUsername}`);
        return false;
      }
    },
    [isSuperAdmin, logAdminAction, showToast]
  );

  const adminCreateOrRegisterAccount = useCallback(
    async (params: {
      customUid?: string;
      displayName: string;
      username?: string;
      email?: string;
      phone?: string;
      countryCode: string;
      stateName?: string;
      cityName?: string;
      villageName?: string;
      hasStore?: boolean;
      storeName?: string;
      storeCodEnabled?: boolean;
      verificationStatus?: VerificationStatus;
      subscriptionTier?: string;
      grantedTicks?: string[];
      teamRoleTitle?: string;
      initialWalletBalance?: number;
      autoLoginAfter?: boolean;
    }): Promise<UserPublic | null> => {
      if (!isSuperAdmin || !realUser) {
        showToast('Only Super Admin can register arbitrary accounts or IDs.');
        return null;
      }

      const rawCustomId = (params.customUid || '')
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 128);
      const targetUid =
        rawCustomId || `acct_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(targetUid)) {
        showToast('Account ID must contain 1–128 letters, numbers, underscores, or hyphens.');
        return null;
      }

      const countryObj = getWorldCountry(params.countryCode || 'US');
      const stateObj =
        countryObj.states.find((s) => s.name === params.stateName) || countryObj.states[0];
      const cityObj =
        stateObj.cities.find((c) => c.name === params.cityName) || stateObj.cities[0];
      const villageObj =
        cityObj.villages.find((v) => v.name === params.villageName) || cityObj.villages[0];

      const cleanDisplayName = params.displayName.trim().slice(0, 80);
      if (cleanDisplayName.length < 2) {
        showToast('Display Name must be at least 2 characters.');
        return null;
      }

      const cleanUsername = (params.username || '')
        .trim()
        .toLowerCase()
        .replace(/^@/, '')
        .replace(/[^a-z0-9_]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 32);

      const hasStore = Boolean(params.hasStore && params.storeName?.trim());
      const cleanStoreName = hasStore ? (params.storeName || '').trim().slice(0, 80) : '';
      const cleanEmail =
        (params.email || '').trim().slice(0, 120) ||
        `${cleanUsername || targetUid}@bikay.app`;

      const ticksArr = Array.isArray(params.grantedTicks)
        ? params.grantedTicks.slice(0, 16)
        : params.verificationStatus === 'verified'
        ? ['identity_tick']
        : [];

      const verStatus: VerificationStatus =
        params.verificationStatus || (ticksArr.length > 0 ? 'verified' : 'unverified');

      const pubPayload: Record<string, unknown> = {
        uid: targetUid,
        displayName: cleanDisplayName,
        bio: `Verified marketplace profile in ${cityObj.name}, ${countryObj.name}.`.slice(0, 320),
        countryCode: countryObj.code,
        countryLocked: true,
        state: stateObj.name.slice(0, 80),
        city: cityObj.name.slice(0, 80),
        village: (villageObj?.name || cityObj.name).slice(0, 80),
        preferredLanguage: language,
        preferredCurrency: countryObj.currency,
        hasStore,
        storeName: cleanStoreName,
        storeTagline: hasStore ? 'Direct store managed on Bikay' : '',
        storeCodEnabled: hasStore ? params.storeCodEnabled !== false : false,
        verificationStatus: verStatus,
        subscriptionTier: (params.subscriptionTier || 'free').slice(0, 32),
        walletEnabled: true,
        ratingAvg: 0,
        ratingCount: 0,
        completedSales: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (cleanUsername && /^[a-z0-9_]{3,32}$/.test(cleanUsername)) {
        pubPayload.username = cleanUsername;
      }
      if (ticksArr.length > 0) {
        pubPayload.grantedTicks = ticksArr;
      }
      if (params.teamRoleTitle?.trim()) {
        pubPayload.teamRoleTitle = params.teamRoleTitle.trim().slice(0, 60);
      }

      const privPayload: Record<string, unknown> = {
        uid: targetUid,
        email: cleanEmail,
        phone: (params.phone || '').trim().slice(0, 32),
        address: '',
        pushEnabled: false,
        emailAlerts: true,
        darkMode: false,
        savedListingIds: [],
        updatedAt: serverTimestamp(),
      };

      const initBal = Math.max(
        0,
        Math.round((Number(params.initialWalletBalance) || 0) * 100) / 100
      );

      try {
        const existingPub = await getDoc(doc(db, 'usersPublic', targetUid));
        const batch = writeBatch(db);

        if (existingPub.exists()) {
          const prev = existingPub.data();
          if (prev?.createdAt) pubPayload.createdAt = prev.createdAt;
          if (typeof prev?.ratingAvg === 'number') pubPayload.ratingAvg = prev.ratingAvg;
          if (typeof prev?.ratingCount === 'number') pubPayload.ratingCount = prev.ratingCount;
          if (typeof prev?.completedSales === 'number') pubPayload.completedSales = prev.completedSales;
        }

        batch.set(doc(db, 'usersPublic', targetUid), pubPayload);
        batch.set(doc(db, 'usersPrivate', targetUid), privPayload);

        batch.set(doc(db, 'wallets', targetUid), {
          uid: targetUid,
          balance: initBal,
          currency: countryObj.currency,
          walletEnabled: true,
          frozen: false,
          totalTopUp: initBal,
          totalSpent: 0,
          totalReceived: 0,
          totalWithdrawn: 0,
          note: initBal > 0 ? 'Initial balance credited by Super Admin' : 'Initialized by Super Admin',
          updatedAt: serverTimestamp(),
        });

        if (initBal > 0) {
          const txId = `wtx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          batch.set(doc(db, 'walletTransactions', txId), {
            id: txId,
            userId: targetUid,
            type: 'admin_adjustment',
            amount: initBal,
            currency: countryObj.currency,
            balanceAfter: initBal,
            status: 'completed',
            method: 'admin_console',
            note: 'Initial balance credited during account registration',
            actorId: realUser.uid,
            createdAt: serverTimestamp(),
          });
        }

        if (cleanUsername && /^[a-z0-9_]{3,32}$/.test(cleanUsername)) {
          const resSnap = await getDoc(doc(db, 'reservedUsernames', cleanUsername));
          if (resSnap.exists()) {
            batch.update(doc(db, 'reservedUsernames', cleanUsername), {
              assignedToUid: targetUid,
              active: true,
              updatedAt: serverTimestamp(),
            });
          }
        }

        await batch.commit();

        const created: UserPublic = {
          uid: targetUid,
          displayName: cleanDisplayName,
          username: cleanUsername || undefined,
          countryCode: countryObj.code,
          countryLocked: true,
          state: stateObj.name,
          city: cityObj.name,
          village: villageObj?.name || cityObj.name,
          preferredLanguage: language,
          preferredCurrency: countryObj.currency,
          hasStore,
          storeName: cleanStoreName,
          storeCodEnabled: hasStore ? params.storeCodEnabled !== false : false,
          verificationStatus: verStatus,
          subscriptionTier: (params.subscriptionTier || 'free').slice(0, 32),
          grantedTicks: ticksArr,
          teamRoleTitle: params.teamRoleTitle?.trim() || undefined,
          walletEnabled: true,
          ratingAvg: (pubPayload.ratingAvg as number) || 0,
          ratingCount: (pubPayload.ratingCount as number) || 0,
          completedSales: (pubPayload.completedSales as number) || 0,
        };

        void logAdminAction({
          action: 'create_account',
          targetType: 'user',
          targetId: targetUid,
          countryCode: countryObj.code,
          summary: `Super Admin registered account ${cleanDisplayName} (${cleanUsername ? `@${cleanUsername} · ` : ''}${targetUid})`,
        });

        showToast(
          `Registered account "${cleanDisplayName}" (${targetUid})${cleanUsername ? ` · @${cleanUsername}` : ''}`
        );

        if (params.autoLoginAfter) {
          await loginAsAccount(created);
        }
        return created;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `usersPublic/${targetUid}`);
        return null;
      }
    },
    [isSuperAdmin, realUser, language, logAdminAction, loginAsAccount, showToast]
  );

  const effectiveCountryCode = userPublic?.countryCode || detectedCountryCode;
  const homeCountry = useMemo(
    () => getWorldCountry(effectiveCountryCode),
    [effectiveCountryCode]
  );
  const homeCountryLocked = Boolean(userPublic?.countryLocked || true);

  const browseCountryCode = hasExplicitBrowseCountry
    ? browseCountryCodeState
    : effectiveCountryCode;
  const browseCountry = useMemo(
    () => getWorldCountry(browseCountryCode),
    [browseCountryCode]
  );

  const setBrowseCountryCode = useCallback(
    (nextCode: string) => {
      const clean = getWorldCountry(nextCode);
      setHasExplicitBrowseCountry(true);
      setBrowseCountryCodeState(clean.code);
      setSelectedState('ALL');
      setSelectedCity('ALL');
      setSelectedVillage('ALL');
      setSelectedIsland('ALL');
      const firstState = clean.states[0];
      const firstCity = firstState?.cities[0];
      const firstVillage = firstCity?.villages[0];
      if (firstCity) {
        setUserCoords({
          lat: firstCity.lat,
          lng: firstCity.lng,
          label: `${clean.name}`,
        });
      } else {
        setUserCoords({ lat: clean.lat, lng: clean.lng, label: clean.name });
      }
      setRadiusKm(2500);

      // For guests, keep detected/registration country aligned with their chosen country
      if (!user) {
        setDetectedCountryCode(clean.code);
        setPendingRegistrationCountry({
          countryCode: clean.code,
          countryName: clean.name,
          stateName: firstState?.name || clean.name,
          cityName: firstCity?.name || clean.name,
          villageName: firstVillage?.name || firstCity?.name || clean.name,
          islandName: firstCity?.isIsland ? firstCity.name : '',
          lat: firstCity?.lat ?? clean.lat,
          lng: firstCity?.lng ?? clean.lng,
          method: 'timezone_locale',
        });
        try {
          localStorage.setItem('bikay_guest_country', clean.code);
        } catch {
          // ignore
        }
      }

      // Sync display currency to the selected country unless the user explicitly locked a custom currency
      try {
        if (localStorage.getItem('bikay_currency_manual') !== '1') {
          setCurrencyState(clean.currency);
          localStorage.setItem('bikay_currency', clean.currency);
        }
      } catch {
        setCurrencyState(clean.currency);
      }
    },
    [user]
  );

  const resetToHomeCountry = useCallback(() => {
    setHasExplicitBrowseCountry(false);
    setBrowseCountryCodeState(effectiveCountryCode);
    setSelectedState('ALL');
    setSelectedCity('ALL');
    setSelectedVillage('ALL');
    setSelectedIsland('ALL');
    setRadiusKm(2500);
    const homeCity = homeCountry.states
      .flatMap((s) => s.cities)
      .find((c) => c.name === userPublic?.city);
    setUserCoords({
      lat: homeCity?.lat ?? homeCountry.lat,
      lng: homeCity?.lng ?? homeCountry.lng,
      label: homeCity ? `${homeCity.name}, ${homeCountry.name}` : homeCountry.name,
    });
    try {
      if (localStorage.getItem('bikay_currency_manual') !== '1') {
        const targetCurrency = userPublic?.preferredCurrency || homeCountry.currency;
        setCurrencyState(targetCurrency);
        localStorage.setItem('bikay_currency', targetCurrency);
      }
    } catch {
      // ignore
    }
  }, [effectiveCountryCode, homeCountry, userPublic?.city, userPublic?.preferredCurrency]);

  // Sync HTML dark class and RTL direction
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('bikay_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage quota errors
    }
  }, [darkMode]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const runAutoLocationDetector = useCallback(
    async (preferGps = false): Promise<AutoDetectedLocation> => {
      if (preferGps && typeof navigator !== 'undefined' && navigator.geolocation) {
        try {
          const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
            navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000 })
          );
          const detected = autoDetectLocationFromSignals({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
          setPendingRegistrationCountry(detected);
          if (!userPublic?.countryLocked) {
            setDetectedCountryCode(detected.countryCode);
            try {
              localStorage.setItem('bikay_guest_country', detected.countryCode);
              if (localStorage.getItem('bikay_currency_manual') !== '1') {
                const cObj = getWorldCountry(detected.countryCode);
                setCurrencyState(cObj.currency);
                localStorage.setItem('bikay_currency', cObj.currency);
              }
            } catch {
              // ignore
            }
          }
          setUserCoords({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            label: `${detected.islandName || detected.villageName}, ${detected.cityName}`,
          });
          return detected;
        } catch {
          // Fallback to timezone/locale detection
        }
      }

      const fallback = autoDetectLocationFromSignals();
      setPendingRegistrationCountry(fallback);
      if (!userPublic?.countryLocked) {
        setDetectedCountryCode(fallback.countryCode);
        try {
          localStorage.setItem('bikay_guest_country', fallback.countryCode);
          if (localStorage.getItem('bikay_currency_manual') !== '1') {
            const cObj = getWorldCountry(fallback.countryCode);
            setCurrencyState(cObj.currency);
            localStorage.setItem('bikay_currency', cObj.currency);
          }
        } catch {
          // ignore
        }
      }
      setUserCoords({
        lat: fallback.lat,
        lng: fallback.lng,
        label: `${fallback.islandName || fallback.cityName}, ${fallback.countryName}`,
      });
      return fallback;
    },
    [userPublic?.countryLocked]
  );

  const bootstrapRetryTimerRef = useRef<number | null>(null);
  const bootstrapAttemptRef = useRef<number>(0);

  // Resolve any Google signInWithRedirect callback + bootstrap auth state
  const bootstrapAuthenticatedProfile = useCallback(
    async (firebaseUser: User) => {
      if (bootstrapRetryTimerRef.current) {
        window.clearTimeout(bootstrapRetryTimerRef.current);
        bootstrapRetryTimerRef.current = null;
      }

      const readDocResilient = async (
        ref: DocumentReference,
        path: string
      ): Promise<{ snap: DocumentSnapshot | null; offline: boolean }> => {
        try {
          const snap = await getDoc(ref);
          return { snap, offline: false };
        } catch (err) {
          if (!isFirestoreOfflineError(err)) {
            handleFirestoreError(err, OperationType.GET, path);
          }
          try {
            const cached = await getDocFromCache(ref);
            return { snap: cached, offline: true };
          } catch {
            return { snap: null, offline: true };
          }
        }
      };

      const scheduleBootstrapRetry = () => {
        if (bootstrapAttemptRef.current >= 4) return;
        const delayMs = Math.min(12000, 2000 * 2 ** bootstrapAttemptRef.current);
        bootstrapAttemptRef.current += 1;
        bootstrapRetryTimerRef.current = window.setTimeout(() => {
          const activeUser = auth.currentUser;
          if (activeUser && activeUser.uid === firebaseUser.uid && activeUser.emailVerified) {
            void bootstrapAuthenticatedProfile(activeUser);
          }
        }, delayMs);
      };

      const adminRes = await readDocResilient(
        doc(db, 'admins', firebaseUser.uid),
        `admins/${firebaseUser.uid}`
      );
      if (adminRes.snap?.exists()) {
        const adminData = adminRes.snap.data() as AdminRecord;
        setMyAdminRecordDoc(adminData);
        setIsAdminDoc(adminData.active !== false);
      } else if (!adminRes.offline) {
        setMyAdminRecordDoc(null);
        setIsAdminDoc(false);
      }

      const pubRef = doc(db, 'usersPublic', firebaseUser.uid);
      const pubRes = await readDocResilient(pubRef, `usersPublic/${firebaseUser.uid}`);

      if (pubRes.snap) {
        if (!pubRes.snap.exists()) {
          if (!pubRes.offline) {
            const detected = autoDetectLocationFromSignals();
            setPendingRegistrationCountry(detected);
            setNeedsLocationRegistration(true);
          }
        } else {
          setNeedsLocationRegistration(false);
        }
      }

      const privRef = doc(db, 'usersPrivate', firebaseUser.uid);
      const privRes = await readDocResilient(privRef, `usersPrivate/${firebaseUser.uid}`);
      if (privRes.snap && !privRes.snap.exists() && !privRes.offline) {
        try {
          await setDoc(privRef, {
            uid: firebaseUser.uid,
            email: firebaseUser.email || 'user@bikay.app',
            phone: '',
            address: '',
            pushEnabled: false,
            emailAlerts: true,
            darkMode,
            savedListingIds: localSavedIds.slice(0, 100),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          if (!isFirestoreOfflineError(err)) {
            handleFirestoreError(err, OperationType.CREATE, `usersPrivate/${firebaseUser.uid}`);
          }
          scheduleBootstrapRetry();
          return;
        }
      }

      if (adminRes.offline || pubRes.offline || privRes.offline) {
        scheduleBootstrapRetry();
      } else {
        bootstrapAttemptRef.current = 0;
      }

      setAuthModalState((prev) => (prev.open ? { ...prev, open: false } : prev));
    },
    [darkMode, localSavedIds]
  );

  const bootstrapRef = useRef(bootstrapAuthenticatedProfile);
  useEffect(() => {
    bootstrapRef.current = bootstrapAuthenticatedProfile;
  }, [bootstrapAuthenticatedProfile]);

  useEffect(() => {
    const handleOnlineReconnect = () => {
      const current = auth.currentUser;
      if (current && current.emailVerified) {
        bootstrapAttemptRef.current = 0;
        void bootstrapRef.current(current).catch(() => {
          // handled inside bootstrapAuthenticatedProfile
        });
      }
    };
    window.addEventListener('online', handleOnlineReconnect);
    return () => window.removeEventListener('online', handleOnlineReconnect);
  }, []);

  useEffect(() => {
    void getRedirectResult(auth)
      .then((res) => {
        if (res?.user) {
          setAuthModalState((prev) => ({ ...prev, open: false }));
          showToast('Signed in to Bikay');
        }
      })
      .catch((err) => {
        const code = (err as { code?: string })?.code || '';
        if (code && code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
          showToast('Sign-in redirect needs an authorized domain in Firebase Console.');
        }
      });

    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (bootstrapRetryTimerRef.current) {
        window.clearTimeout(bootstrapRetryTimerRef.current);
        bootstrapRetryTimerRef.current = null;
      }
      bootstrapAttemptRef.current = 0;

      setRealUser(firebaseUser);
      setAuthReady(true);
      initialNotifsLoaded.current = false;
      seenNotificationIds.current.clear();

      if (!firebaseUser) {
        try {
          sessionStorage.removeItem('bikay_impersonated_uid');
        } catch {
          // ignore
        }
        setImpersonatedUid(null);
        setIsAdminDoc(false);
        setMyAdminRecordDoc(null);
        setUserPublic(null);
        setUserPrivate(null);
        setAdminAuditLogs([]);
        setNeedsLocationRegistration(false);
        setMyListings([]);
        setMyAds([]);
        setMyWallShares([]);
        setAdminAllListings([]);
        setAdminAllAds([]);
        setAdminDbAdSpaces([]);
        setAdminDbTicks([]);
        setAdminDbPlans([]);
        setAdminDbCloudProviders([]);
        setAdminAllUsers([]);
        setAdminAllOrders([]);
        setAdminRecords([]);
        setBuyerConvos([]);
        setSellerConvos([]);
        setBuyerOrders([]);
        setSellerOrders([]);
        setNotifications([]);
        setVerificationRequests([]);
        setMyReports([]);
        setAdminAllReports([]);
        setMySupportTickets([]);
        setAdminAllSupportTickets([]);
        setFeedSources([]);
        setAdminProfileClaims([]);
        setMyProfileClaims([]);
        setWallet(null);
        setWalletTransactions([]);
        setIncomingTransfers([]);
        setOutgoingTransfers([]);
        setAdminAllWallets([]);
        return;
      }

      if (!firebaseUser.emailVerified) {
        return;
      }

      try {
        await bootstrapRef.current(firebaseUser);
      } catch {
        // Non-offline permission diagnostics are already logged by handleFirestoreError
      }
    });

    return () => {
      if (bootstrapRetryTimerRef.current) {
        window.clearTimeout(bootstrapRetryTimerRef.current);
        bootstrapRetryTimerRef.current = null;
      }
      unsub();
    };
  }, []);
  const dummyNoopAfterBootstrap = null;
  void dummyNoopAfterBootstrap;

  const completeRegistrationLocation = useCallback(
    async (params: {
      countryCode: string;
      stateName: string;
      cityName: string;
      villageName: string;
      islandName?: string;
      displayName?: string;
      username?: string;
      hasStore?: boolean;
      storeName?: string;
      storeTagline?: string;
      storeCodEnabled?: boolean;
    }) => {
      if (!user) return;
      const lockedCountry = getWorldCountry(params.countryCode);
      const stateObj =
        lockedCountry.states.find((s) => s.name === params.stateName) || lockedCountry.states[0];
      const cityObj =
        stateObj.cities.find((c) => c.name === params.cityName) || stateObj.cities[0];
      const villageObj =
        cityObj.villages.find((v) => v.name === params.villageName) || cityObj.villages[0];

      const cleanDisplayName =
        (params.displayName || user.displayName || 'Bikay Member').trim().slice(0, 80) ||
        'Bikay Member';
      const cleanVillage =
        (params.villageName || villageObj?.name || cityObj.name).trim().slice(0, 80) ||
        cityObj.name.slice(0, 80);
      const cleanIsland = (params.islandName || '').trim().slice(0, 80);

      const rawUsername = (params.username || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 32);
      const validUsername = /^[a-z0-9_]{3,32}$/.test(rawUsername) ? rawUsername : '';
      if (validUsername && !isSuperAdmin) {
        const availability = await checkUsernameAvailabilityRemote(validUsername, user.uid);
        if (!availability.available) {
          throw new Error(
            availability.reason || `Username @${validUsername} is reserved or unavailable.`
          );
        }
      }
      const hasStore = Boolean(params.hasStore && params.storeName?.trim());
      const cleanStoreName = hasStore ? (params.storeName || '').trim().slice(0, 80) : '';
      const cleanStoreTagline = hasStore ? (params.storeTagline || '').trim().slice(0, 160) : '';
      const storeCodEnabled = hasStore ? params.storeCodEnabled !== false : false;

      try {
        const pubRef = doc(db, 'usersPublic', user.uid);
        const existingSnap = await getDoc(pubRef);
        if (!existingSnap.exists()) {
          const payload: Record<string, unknown> = {
            uid: user.uid,
            displayName: cleanDisplayName,
            usernameChangeCount: 0,
            avatarUrl: (user.photoURL || '').slice(0, 500),
            bio: `Local member in ${cityObj.name}, ${lockedCountry.name}.`.slice(0, 320),
            privacySettings: {
              showOnlineStatus: true,
              showLocationLevel: 'full',
              allowDirectMessages: 'everyone',
              showSocialLinks: true,
              showSavedAndFavorites: true,
            },
            publicSavedIds: [],
            favoriteListingIds: [],
            countryCode: lockedCountry.code,
            countryLocked: true,
            state: stateObj.name.slice(0, 80),
            city: cityObj.name.slice(0, 80),
            village: cleanVillage,
            island: cleanIsland,
            preferredLanguage: language,
            preferredCurrency: lockedCountry.currency,
            hasStore,
            storeName: cleanStoreName,
            storeTagline: cleanStoreTagline,
            storeCodEnabled,
            verificationStatus: 'unverified',
            subscriptionTier: 'free',
            walletEnabled: true,
            ratingAvg: 0,
            ratingCount: 0,
            completedSales: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (validUsername) {
            payload.username = validUsername;
          }
          await setDoc(pubRef, payload);
        }

        setDetectedCountryCode(lockedCountry.code);
        setCurrencyState(lockedCountry.currency);
        setSelectedState(stateObj.name);
        setSelectedCity(cityObj.name);
        setSelectedVillage('ALL');
        setSelectedIsland(cleanIsland || 'ALL');
        setUserCoords({
          lat: villageObj?.lat ?? cityObj.lat,
          lng: villageObj?.lng ?? cityObj.lng,
          label: `${cleanIsland ? `${cleanIsland}, ` : ''}${cityObj.name}, ${stateObj.name}`,
        });
        setNeedsLocationRegistration(false);
        showToast(
          hasStore
            ? `Welcome to Bikay ${lockedCountry.name}! Store "${cleanStoreName}" ready.`
            : `Welcome to Bikay ${lockedCountry.name}!`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `usersPublic/${user.uid}`);
      }
    },
    [user, isSuperAdmin, checkUsernameAvailabilityRemote, language, showToast]
  );

  const cancelLocationRegistration = useCallback(async () => {
    setNeedsLocationRegistration(false);
    try {
      await signOut(auth);
    } catch {
      // ignore
    }
    showToast('Returned to previous page');
  }, [showToast]);

  const handleListenerError = useCallback(
    (err: unknown, op: OperationType, path: string) => {
      if (isFirestoreOfflineError(err)) {
        return;
      }
      handleFirestoreError(err, op, path);
    },
    []
  );

  // Live country-scoped active listings stream (bounded for quota efficiency)
  useEffect(() => {
    if (!isNetworkOnline) return;

    const qActive = query(
      collection(db, 'listings'),
      where('status', '==', 'active'),
      where('countryCode', '==', browseCountryCode),
      limit(120)
    );
    const unsubListings = onSnapshot(
      qActive,
      (snap) => {
        const rows = snap.docs.map((d) => d.data() as Listing);
        setActiveDbListings(rows);
      },
      (err) => handleListenerError(err, OperationType.LIST, 'listings')
    );

    const qShops = query(
      collection(db, 'shops'),
      where('active', '==', true),
      where('countryCode', '==', browseCountryCode),
      limit(120)
    );
    const unsubShops = onSnapshot(
      qShops,
      (snap) => {
        setCountryDbShops(snap.docs.map((d) => d.data() as Shop));
      },
      (err) => handleListenerError(err, OperationType.LIST, 'shops')
    );

    return () => {
      unsubListings();
      unsubShops();
    };
  }, [browseCountryCode, isNetworkOnline, handleListenerError]);

  // Global public catalog & config reads (bounded one-time getDocs to avoid startup Watch stream flood)
  useEffect(() => {
    if (!isNetworkOnline) return;

    let cancelled = false;
    const loadPublicCatalogAndConfig = async () => {
      try {
        const results = await Promise.allSettled([
          getDocs(query(collection(db, 'reviews'), where('rating', '>=', 1), limit(120))),
          getDocs(query(collection(db, 'advertisements'), where('status', '==', 'active'), limit(60))),
          getDocs(query(collection(db, 'featureToggles'), where('enabled', 'in', [true, false]), limit(100))),
          getDocs(query(collection(db, 'siteSettings'), where('active', '==', true), limit(4))),
          getDocs(query(collection(db, 'adSpaces'), where('active', '==', true), limit(40))),
          getDocs(query(collection(db, 'tickDefinitions'), where('enabled', '==', true), limit(40))),
          getDocs(query(collection(db, 'subscriptionPlans'), where('active', '==', true), limit(20))),
          getDocs(query(collection(db, 'publicServiceRouting'), where('active', '==', true), limit(2))),
          getDocs(query(collection(db, 'reservedUsernames'), limit(200))),
          getDocs(query(collection(db, 'socialConnections'), where('targetId', '!=', ''), limit(300))),
          getDocs(query(collection(db, 'listingEngagements'), where('listingId', '!=', ''), limit(300))),
        ]);
        if (cancelled) return;
        const [
          reviewsRes,
          adsRes,
          featuresRes,
          siteThemeRes,
          adSpacesRes,
          ticksRes,
          plansRes,
          routingRes,
          reservedRes,
          socialRes,
          engagementsRes,
        ] = results;

        if (reviewsRes.status === 'fulfilled') {
          setReviews(reviewsRes.value.docs.map((d) => d.data() as Review));
        }
        if (adsRes.status === 'fulfilled') {
          setActiveDbAds(adsRes.value.docs.map((d) => d.data() as Advertisement));
        }
        if (featuresRes.status === 'fulfilled') {
          setFeatureToggleRules(featuresRes.value.docs.map((d) => d.data() as FeatureToggleRule));
        }
        if (siteThemeRes.status === 'fulfilled' && !siteThemeRes.value.empty) {
          const preferred =
            siteThemeRes.value.docs.find((d) => d.id === 'active_theme')?.data() ||
            siteThemeRes.value.docs[0].data();
          setSiteTheme(normalizeSiteTheme(preferred as Partial<SiteThemeConfig>));
        }
        if (adSpacesRes.status === 'fulfilled') {
          setActiveDbAdSpaces(adSpacesRes.value.docs.map((d) => d.data() as AdSpace));
        }
        if (ticksRes.status === 'fulfilled') {
          setActiveDbTicks(ticksRes.value.docs.map((d) => d.data() as TickDefinition));
        }
        if (plansRes.status === 'fulfilled') {
          setActiveDbPlans(plansRes.value.docs.map((d) => d.data() as SubscriptionPlan));
        }
        if (routingRes.status === 'fulfilled' && !routingRes.value.empty) {
          const preferred =
            (routingRes.value.docs.find((d) => d.id === 'global')?.data() ||
              routingRes.value.docs[0].data()) as PublicServiceRoutingConfig;
          const merged = { ...DEFAULT_PUBLIC_SERVICE_ROUTING, ...preferred };
          setPublicServiceRouting(merged);
          setActiveServiceRoutingConfig(merged);
        }
        if (reservedRes.status === 'fulfilled') {
          setReservedUsernames(reservedRes.value.docs.map((d) => d.data() as ReservedUsernameRecord));
        }
        if (socialRes.status === 'fulfilled') {
          setDbSocialConnections(socialRes.value.docs.map((d) => d.data() as SocialConnection));
        }
        if (engagementsRes.status === 'fulfilled') {
          setDbListingEngagements(engagementsRes.value.docs.map((d) => d.data() as ListingEngagement));
        }
      } catch (err) {
        if (!cancelled && !isFirestoreOfflineError(err)) {
          console.warn('Public catalog config partial load failed:', err);
        }
      }
    };
    void loadPublicCatalogAndConfig();

    return () => {
      cancelled = true;
    };
  }, [isNetworkOnline, handleListenerError]);

  // Authenticated profile, activity, chat, orders, notifications & moderation listeners
  useEffect(() => {
    if (!isNetworkOnline || !authReady || !realUser || !realUser.emailVerified || !effectiveUid) return;

    const uid = effectiveUid;
    setUserPublic(null);
    setUserPrivate(null);
    setMyListings([]);
    setBuyerConvos([]);
    setSellerConvos([]);
    setBuyerOrders([]);
    setSellerOrders([]);
    setNotifications([]);
    setMyAds([]);
    setWallet(null);
    setWalletTransactions([]);
    setIncomingTransfers([]);
    setOutgoingTransfers([]);
    setMyReports([]);
    setMySupportTickets([]);
    initialNotifsLoaded.current = false;
    seenNotificationIds.current.clear();

    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'reservedUsernames'), limit(200)),
        (snap) => setReservedUsernames(snap.docs.map((d) => d.data() as ReservedUsernameRecord)),
        (err) => handleListenerError(err, OperationType.LIST, 'reservedUsernames')
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'usersPublic', uid),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as UserPublic;
            setUserPublic(data);
            setNeedsLocationRegistration(false);
            if (data.countryCode) {
              setDetectedCountryCode(data.countryCode);
            }
            if (data.preferredLanguage) {
              setLanguageState(data.preferredLanguage);
            }
            if (data.preferredCurrency) {
              setCurrencyState(data.preferredCurrency);
            } else if (data.countryCode) {
              setCurrencyState(getWorldCountry(data.countryCode).currency);
            }
          }
        },
        (err) => handleListenerError(err, OperationType.GET, `usersPublic/${uid}`)
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'usersPrivate', uid),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as UserPrivate;
            setUserPrivate(data);
            setDarkMode(Boolean(data.darkMode));
          }
        },
        (err) => handleListenerError(err, OperationType.GET, `usersPrivate/${uid}`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'listings'), where('sellerId', '==', uid), limit(120)),
        (snap) => setMyListings(snap.docs.map((d) => d.data() as Listing)),
        (err) => handleListenerError(err, OperationType.LIST, 'listings')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'conversations'), where('buyerId', '==', uid), limit(80)),
        (snap) => setBuyerConvos(snap.docs.map((d) => d.data() as Conversation)),
        (err) => handleListenerError(err, OperationType.LIST, 'conversations')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'conversations'), where('sellerId', '==', uid), limit(80)),
        (snap) => setSellerConvos(snap.docs.map((d) => d.data() as Conversation)),
        (err) => handleListenerError(err, OperationType.LIST, 'conversations')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'orders'), where('buyerId', '==', uid), limit(80)),
        (snap) => setBuyerOrders(snap.docs.map((d) => d.data() as EscrowOrder)),
        (err) => handleListenerError(err, OperationType.LIST, 'orders')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'orders'), where('sellerId', '==', uid), limit(80)),
        (snap) => setSellerOrders(snap.docs.map((d) => d.data() as EscrowOrder)),
        (err) => handleListenerError(err, OperationType.LIST, 'orders')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'notifications'), where('userId', '==', uid), limit(80)),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as NotificationItem);
          setNotifications(list);

          if (!initialNotifsLoaded.current) {
            list.forEach((n) => seenNotificationIds.current.add(n.id));
            initialNotifsLoaded.current = true;
          } else {
            list.forEach((n) => {
              if (!seenNotificationIds.current.has(n.id) && !n.read) {
                seenNotificationIds.current.add(n.id);
                showToast(`${n.title}: ${n.body}`);
                if (
                  typeof Notification !== 'undefined' &&
                  Notification.permission === 'granted'
                ) {
                  try {
                    new Notification(n.title, {
                      body: n.body,
                      icon: '/pwa-192x192.png',
                    });
                  } catch {
                    // ignore
                  }
                }
              }
            });
          }
        },
        (err) => handleListenerError(err, OperationType.LIST, 'notifications')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'advertisements'), where('ownerId', '==', uid), limit(60)),
        (snap) => setMyAds(snap.docs.map((d) => d.data() as Advertisement)),
        (err) => handleListenerError(err, OperationType.LIST, 'advertisements')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'wallShares'), where('userId', '==', uid), limit(60)),
        (snap) => setMyWallShares(snap.docs.map((d) => d.data() as WallShare)),
        (err) => handleListenerError(err, OperationType.LIST, 'wallShares')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'shops'), where('ownerId', '==', uid), limit(30)),
        (snap) => setMyShops(snap.docs.map((d) => d.data() as Shop)),
        (err) => handleListenerError(err, OperationType.LIST, 'shops')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'socialConnections'), where('followerId', '==', uid), limit(150)),
        (snap) => setMyDbSocialConnections(snap.docs.map((d) => d.data() as SocialConnection)),
        (err) => handleListenerError(err, OperationType.LIST, 'socialConnections')
      )
    );

    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'listings'), limit(200)),
          (snap) => setAdminAllListings(snap.docs.map((d) => d.data() as Listing)),
          (err) => handleListenerError(err, OperationType.LIST, 'listings')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'usersPublic'), limit(200)),
          (snap) => setAdminAllUsers(snap.docs.map((d) => d.data() as UserPublic)),
          (err) => handleListenerError(err, OperationType.LIST, 'usersPublic')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'orders'), limit(150)),
          (snap) => setAdminAllOrders(snap.docs.map((d) => d.data() as EscrowOrder)),
          (err) => handleListenerError(err, OperationType.LIST, 'orders')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'admins'), limit(60)),
          (snap) => setAdminRecords(snap.docs.map((d) => d.data() as AdminRecord)),
          (err) => handleListenerError(err, OperationType.LIST, 'admins')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'verificationRequests'), limit(150)),
          (snap) => setVerificationRequests(snap.docs.map((d) => d.data() as VerificationRequest)),
          (err) => handleListenerError(err, OperationType.LIST, 'verificationRequests')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'advertisements'), limit(150)),
          (snap) => setAdminAllAds(snap.docs.map((d) => d.data() as Advertisement)),
          (err) => handleListenerError(err, OperationType.LIST, 'advertisements')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'adSpaces'), limit(40)),
          (snap) => setAdminDbAdSpaces(snap.docs.map((d) => d.data() as AdSpace)),
          (err) => handleListenerError(err, OperationType.LIST, 'adSpaces')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'tickDefinitions'), limit(40)),
          (snap) => setAdminDbTicks(snap.docs.map((d) => d.data() as TickDefinition)),
          (err) => handleListenerError(err, OperationType.LIST, 'tickDefinitions')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'subscriptionPlans'), limit(20)),
          (snap) => setAdminDbPlans(snap.docs.map((d) => d.data() as SubscriptionPlan)),
          (err) => handleListenerError(err, OperationType.LIST, 'subscriptionPlans')
        )
      );
      if (isSuperAdmin) {
        unsubs.push(
          onSnapshot(
            query(collection(db, 'cloudStorageProviders'), limit(30)),
            (snap) => setAdminDbCloudProviders(snap.docs.map((d) => d.data() as CloudStorageProviderConfig)),
            (err) => handleListenerError(err, OperationType.LIST, 'cloudStorageProviders')
          )
        );
      }
      unsubs.push(
        onSnapshot(
          query(collection(db, 'serviceProviders'), limit(60)),
          (snap) => setAdminDbServiceProviders(snap.docs.map((d) => d.data() as ServiceProviderConfig)),
          (err) => handleListenerError(err, OperationType.LIST, 'serviceProviders')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'reports'), limit(150)),
          (snap) => setAdminAllReports(snap.docs.map((d) => d.data() as MarketplaceReport)),
          (err) => handleListenerError(err, OperationType.LIST, 'reports')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'supportTickets'), limit(150)),
          (snap) => setAdminAllSupportTickets(snap.docs.map((d) => d.data() as SupportTicket)),
          (err) => handleListenerError(err, OperationType.LIST, 'supportTickets')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'feedSources'), limit(60)),
          (snap) => setFeedSources(snap.docs.map((d) => d.data() as FeedSource)),
          (err) => handleListenerError(err, OperationType.LIST, 'feedSources')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'profileClaims'), limit(150)),
          (snap) => setAdminProfileClaims(snap.docs.map((d) => d.data() as ProfileClaimRequest)),
          (err) => handleListenerError(err, OperationType.LIST, 'profileClaims')
        )
      );
    } else {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'verificationRequests'), where('userId', '==', uid), limit(40)),
          (snap) => setVerificationRequests(snap.docs.map((d) => d.data() as VerificationRequest)),
          (err) => handleListenerError(err, OperationType.LIST, 'verificationRequests')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'profileClaims'), where('claimantUid', '==', uid), limit(40)),
          (snap) => setMyProfileClaims(snap.docs.map((d) => d.data() as ProfileClaimRequest)),
          (err) => handleListenerError(err, OperationType.LIST, 'profileClaims')
        )
      );
    }

    unsubs.push(
      onSnapshot(
        query(collection(db, 'reports'), where('reporterId', '==', uid), limit(60)),
        (snap) => setMyReports(snap.docs.map((d) => d.data() as MarketplaceReport)),
        (err) => handleListenerError(err, OperationType.LIST, 'reports')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'supportTickets'), where('userId', '==', uid), limit(60)),
        (snap) => setMySupportTickets(snap.docs.map((d) => d.data() as SupportTicket)),
        (err) => handleListenerError(err, OperationType.LIST, 'supportTickets')
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'wallets', uid),
        (snap) => {
          setWallet(snap.exists() ? (snap.data() as WalletAccount) : null);
        },
        (err) => handleListenerError(err, OperationType.GET, `wallets/${uid}`)
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'walletTransactions'), where('userId', '==', uid), limit(100)),
        (snap) => {
          const rows = snap.docs.map((d) => d.data() as WalletTransaction);
          setWalletTransactions(rows);
        },
        (err) => handleListenerError(err, OperationType.LIST, 'walletTransactions')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'walletTransfers'), where('recipientId', '==', uid), limit(60)),
        (snap) => {
          setIncomingTransfers(snap.docs.map((d) => d.data() as WalletTransfer));
        },
        (err) => handleListenerError(err, OperationType.LIST, 'walletTransfers')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'walletTransfers'), where('senderId', '==', uid), limit(60)),
        (snap) => {
          setOutgoingTransfers(snap.docs.map((d) => d.data() as WalletTransfer));
        },
        (err) => handleListenerError(err, OperationType.LIST, 'walletTransfers')
      )
    );

    if (isSuperAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'wallets'), limit(200)),
          (snap) => setAdminAllWallets(snap.docs.map((d) => d.data() as WalletAccount)),
          (err) => handleListenerError(err, OperationType.LIST, 'wallets')
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'adminAuditLogs'), limit(120)),
          (snap) => {
            const rows = snap.docs.map((d) => d.data() as AdminAuditLog);
            rows.sort((a, b) => {
              const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
              const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
              return tb - ta;
            });
            setAdminAuditLogs(rows);
          },
          (err) => handleListenerError(err, OperationType.LIST, 'adminAuditLogs')
        )
      );
    } else if (isAdmin && realUser?.uid) {
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'adminAuditLogs'),
            where('actorUid', '==', realUser.uid),
            limit(60)
          ),
          (snap) => {
            const rows = snap.docs.map((d) => d.data() as AdminAuditLog);
            rows.sort((a, b) => {
              const ta = (a.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
              const tb = (b.createdAt as { toMillis?: () => number })?.toMillis?.() ?? 0;
              return tb - ta;
            });
            setAdminAuditLogs(rows);
          },
          (err) => handleListenerError(err, OperationType.LIST, 'adminAuditLogs')
        )
      );
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [isNetworkOnline, authReady, realUser, effectiveUid, authRevision, isAdmin, isSuperAdmin, showToast, handleListenerError]);

  const refreshAdMetrics = useCallback(async () => {
    try {
      const res = await fetch('/api/ads/metrics');
      if (res.ok) {
        const data = (await res.json()) as { metrics?: Record<string, AdMetrics> };
        if (data.metrics) setAdMetrics(data.metrics);
      }
    } catch {
      // ignore offline telemetry fetch
    }
  }, []);

  useEffect(() => {
    void refreshAdMetrics();
  }, [refreshAdMetrics]);

  const trackAdEvent = useCallback(async (adId: string, event: 'impression' | 'click') => {
    if (event === 'impression') {
      if (trackedImpressionsRef.current.has(adId)) return;
      trackedImpressionsRef.current.add(adId);
    }
    try {
      const res = await fetch('/api/ads/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adId, event }),
      });
      if (res.ok) {
        const data = (await res.json()) as { adId: string; metrics: AdMetrics };
        setAdMetrics((prev) => ({ ...prev, [data.adId]: data.metrics }));
      }
    } catch {
      // ignore telemetry network errors
    }
  }, []);

  const listings = useMemo(() => {
    const showcase = buildHomeCountryShowcaseListings(browseCountryCode);
    const dbIds = new Set(activeDbListings.map((l) => l.id));
    return [
      ...activeDbListings.filter((l) => l.countryCode === browseCountryCode),
      ...showcase.filter((sample) => !dbIds.has(sample.id)),
    ];
  }, [activeDbListings, browseCountryCode]);

  const advertisements = useMemo(() => {
    const now = Date.now();
    const hiddenSet = new Set(hiddenAdIds);
    const blockedSet = new Set(blockedSellerIds);
    const activeCityLower = selectedCity !== 'ALL' ? selectedCity.trim().toLowerCase() : '';
    const activeStateLower = selectedState !== 'ALL' ? selectedState.trim().toLowerCase() : '';

    const showcaseAds = buildHomeCountryShowcaseAds(browseCountryCode);
    const scopedDbAds = activeDbAds.filter(
      (a) => a.countryCode === 'GLOBAL' || a.countryCode === browseCountryCode
    );
    const dbIds = new Set(scopedDbAds.map((a) => a.id));
    const combined = [...scopedDbAds, ...showcaseAds.filter((sample) => !dbIds.has(sample.id))];

    const eligible = combined.filter((ad) => {
      if (hiddenSet.has(ad.id) || blockedSet.has(ad.ownerId)) return false;
      if (typeof ad.startsAtMs === 'number' && ad.startsAtMs > 0 && ad.startsAtMs > now) {
        return false;
      }
      if (typeof ad.endsAtMs === 'number' && ad.endsAtMs > 0 && ad.endsAtMs < now) {
        return false;
      }
      return true;
    });

    const cityScore = (ad: Advertisement) => {
      const targetStr = `${ad.targetCity || ''} ${ad.locationLabel || ''}`.toLowerCase();
      if (activeCityLower && targetStr.includes(activeCityLower)) return 25;
      if (activeStateLower && targetStr.includes(activeStateLower)) return 12;
      return 0;
    };

    return eligible.sort(
      (a, b) => (b.priority || 0) + cityScore(b) - ((a.priority || 0) + cityScore(a))
    );
  }, [activeDbAds, browseCountryCode, hiddenAdIds, blockedSellerIds, selectedCity, selectedState]);

  const adSpaces = useMemo(() => {
    const source = activeDbAdSpaces.length > 0 ? activeDbAdSpaces : DEFAULT_AD_SPACES;
    return source
      .filter((sp) => sp.active && (sp.countryCode === 'GLOBAL' || sp.countryCode === browseCountryCode))
      .sort((a, b) => (b.priority || 0) - (a.priority || 0));
  }, [activeDbAdSpaces, browseCountryCode]);

  const adminAllAdSpaces = useMemo(() => {
    const source = adminDbAdSpaces.length > 0 ? adminDbAdSpaces : DEFAULT_AD_SPACES;
    return [...source].sort((a, b) => (b.priority || 0) - (a.priority || 0));
  }, [adminDbAdSpaces]);

  const allTickDefinitions = useMemo(() => {
    const map = new Map<string, TickDefinition>();
    DEFAULT_TICK_DEFINITIONS.forEach((t) => map.set(t.id, t));
    (isAdmin && adminDbTicks.length > 0 ? adminDbTicks : activeDbTicks).forEach((t) =>
      map.set(t.id, t)
    );
    return Array.from(map.values()).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  }, [isAdmin, adminDbTicks, activeDbTicks]);

  const tickDefinitions = useMemo(
    () => allTickDefinitions.filter((t) => t.enabled),
    [allTickDefinitions]
  );

  const allSubscriptionPlans = useMemo(() => {
    const map = new Map<string, SubscriptionPlan>();
    DEFAULT_SUBSCRIPTION_PLANS.forEach((p) => map.set(p.id, p));
    (isAdmin && adminDbPlans.length > 0 ? adminDbPlans : activeDbPlans).forEach((p) =>
      map.set(p.id, p)
    );
    return Array.from(map.values()).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  }, [isAdmin, adminDbPlans, activeDbPlans]);

  const subscriptionPlans = useMemo(
    () => allSubscriptionPlans.filter((p) => p.active),
    [allSubscriptionPlans]
  );

  const adminCloudStorageProviders = useMemo(() => {
    const map = new Map<string, CloudStorageProviderConfig>();
    DEFAULT_CLOUD_STORAGE_CONFIGS.forEach((cfg) => map.set(cfg.id, cfg));
    if (isAdmin && adminDbCloudProviders.length > 0) {
      const hasCustomActive = adminDbCloudProviders.some((c) => c.isActive && c.id !== 'local');
      adminDbCloudProviders.forEach((cfg) => {
        const base = map.get(cfg.id);
        map.set(cfg.id, {
          ...base,
          ...cfg,
          isActive: cfg.id === 'local' ? !hasCustomActive && cfg.isActive : cfg.isActive,
        });
      });
      if (hasCustomActive) {
        const localCfg = map.get('local');
        if (localCfg) {
          map.set('local', { ...localCfg, isActive: false, status: 'configured' });
        }
      }
    }
    return Array.from(map.values());
  }, [isAdmin, adminDbCloudProviders]);

  const adminServiceProviders = useMemo(() => {
    const map = new Map<string, ServiceProviderConfig>();
    DEFAULT_SERVICE_PROVIDERS.forEach((cfg) => map.set(cfg.id, cfg));
    if (isAdmin && adminDbServiceProviders.length > 0) {
      adminDbServiceProviders.forEach((cfg) => {
        const base = map.get(cfg.id);
        map.set(cfg.id, {
          ...base,
          ...cfg,
        });
      });
    }
    return Array.from(map.values());
  }, [isAdmin, adminDbServiceProviders]);

  const effectivePlan = useMemo(() => {
    const tierId = userPublic?.subscriptionTier || 'free';
    return (
      allSubscriptionPlans.find((p) => p.id === tierId) ||
      allSubscriptionPlans.find((p) => p.isDefault) ||
      allSubscriptionPlans[0] ||
      DEFAULT_SUBSCRIPTION_PLANS[0]
    );
  }, [userPublic?.subscriptionTier, allSubscriptionPlans]);

  const usageQuota = useMemo<UsageQuotaSummary>(() => {
    const occupying = myListings.filter(
      (l) => l.status === 'active' || l.status === 'pending_verification'
    );
    const activeAdPosts = occupying.filter((l) => l.listingMode !== 'store_product').length;
    const activeStoreProducts = occupying.filter((l) => l.listingMode === 'store_product').length;

    const maxAdPosts =
      typeof userPublic?.customMaxAdPosts === 'number'
        ? userPublic.customMaxAdPosts
        : effectivePlan.maxAdPosts;
    const maxStoreProducts =
      typeof userPublic?.customMaxStoreProducts === 'number'
        ? userPublic.customMaxStoreProducts
        : effectivePlan.maxStoreProducts;
    const remainingAdPosts = maxAdPosts < 0 ? 999999 : Math.max(0, maxAdPosts - activeAdPosts);
    const remainingStoreProducts =
      maxStoreProducts < 0 ? 999999 : Math.max(0, maxStoreProducts - activeStoreProducts);

    const maxShops = (() => {
      if (typeof userPublic?.customMaxShops === 'number') return userPublic.customMaxShops;
      if (typeof effectivePlan.maxShops === 'number') return effectivePlan.maxShops;
      const tier = (effectivePlan.id || 'free').toLowerCase();
      if (tier === 'gold') return 10;
      if (tier === 'pro' || tier === 'premium') return 5;
      return 1;
    })();
    const activeShopsCount = myShops.length;
    const remainingShops = maxShops < 0 ? 999999 : Math.max(0, maxShops - activeShopsCount);
    const canCreateShop = isAdmin || maxShops < 0 || activeShopsCount < maxShops;

    return {
      activeAdPosts,
      maxAdPosts,
      remainingAdPosts,
      canPostAd: isAdmin || maxAdPosts < 0 || activeAdPosts < maxAdPosts,
      activeStoreProducts,
      maxStoreProducts,
      remainingStoreProducts,
      canPostStoreProduct:
        isAdmin || maxStoreProducts < 0 || activeStoreProducts < maxStoreProducts,
      activeShopsCount,
      maxShops,
      remainingShops,
      canCreateShop,
    };
  }, [
    myListings,
    myShops.length,
    userPublic?.customMaxAdPosts,
    userPublic?.customMaxStoreProducts,
    userPublic?.customMaxShops,
    effectivePlan,
    isAdmin,
  ]);

  const isFeatureEnabled = useCallback(
    (featureKey: FeatureKey, overrideCtx?: FeatureEvalContext): boolean => {
      const relevant = featureToggleRules.filter((r) => r.featureKey === featureKey);
      if (relevant.length === 0) return true;

      const ctxCountry = (overrideCtx?.countryCode || effectiveCountryCode || 'GLOBAL').toUpperCase();
      const ctxRegionArea = getWorldRegionArea(ctxCountry).toLowerCase();
      const ctxState = (
        overrideCtx?.state ??
        userPublic?.state ??
        (selectedState !== 'ALL' ? selectedState : '')
      )
        .trim()
        .toLowerCase();
      const ctxCity = (
        overrideCtx?.city ??
        userPublic?.city ??
        (selectedCity !== 'ALL' ? selectedCity : '')
      )
        .trim()
        .toLowerCase();
      const ctxVillage = (
        overrideCtx?.village ??
        userPublic?.village ??
        (selectedVillage !== 'ALL' ? selectedVillage : '')
      )
        .trim()
        .toLowerCase();
      const ctxIsland = (overrideCtx?.island ?? userPublic?.island ?? '').trim().toLowerCase();
      const ctxUserId = (overrideCtx?.userId ?? user?.uid ?? '').trim();

      const priorityOrder: Record<FeatureToggleRule['scopeType'], number> = {
        user: 8,
        island: 7,
        village: 6,
        city: 5,
        state: 4,
        region_area: 3,
        country: 2,
        global: 1,
      };

      const matching = relevant.filter((rule) => {
        const val = rule.scopeValue.trim().toLowerCase();
        const ruleCc = rule.countryCode.toUpperCase();
        const countryMatches = ruleCc === 'GLOBAL' || ruleCc === ctxCountry;

        switch (rule.scopeType) {
          case 'user':
            return Boolean(ctxUserId) && rule.scopeValue.trim() === ctxUserId;
          case 'island':
            return countryMatches && Boolean(ctxIsland) && ctxIsland === val;
          case 'village':
            return countryMatches && Boolean(ctxVillage) && ctxVillage === val;
          case 'city':
            return countryMatches && Boolean(ctxCity) && ctxCity === val;
          case 'state':
            return countryMatches && Boolean(ctxState) && ctxState === val;
          case 'region_area':
            return (
              ctxRegionArea === val ||
              getWorldCountry(ctxCountry).name.toLowerCase() === val ||
              val === ctxCountry.toLowerCase()
            );
          case 'country':
            return ruleCc === ctxCountry || val === ctxCountry.toLowerCase();
          case 'global':
            return true;
          default:
            return false;
        }
      });

      if (matching.length === 0) return true;
      matching.sort((a, b) => priorityOrder[b.scopeType] - priorityOrder[a.scopeType]);
      return matching[0].enabled;
    },
    [
      featureToggleRules,
      effectiveCountryCode,
      userPublic?.state,
      userPublic?.city,
      userPublic?.village,
      userPublic?.island,
      selectedState,
      selectedCity,
      selectedVillage,
      user?.uid,
    ]
  );

  const isWalletEnabledForUser = useCallback(
    (
      targetUid?: string,
      targetUserPublic?: UserPublic | null,
      targetWallet?: WalletAccount | null
    ): boolean => {
      const uid = targetUid || user?.uid;
      const pub = targetUserPublic ?? (uid === user?.uid ? userPublic : adminAllUsers.find((u) => u.uid === uid) || null);
      const wal = targetWallet ?? (uid === user?.uid ? wallet : adminAllWallets.find((w) => w.uid === uid) || null);

      if (pub?.walletEnabled === false) return false;
      if (wal && wal.walletEnabled === false) return false;
      if (wal && wal.frozen === true) return false;

      return isFeatureEnabled('wallet_payments', {
        countryCode: pub?.countryCode || effectiveCountryCode,
        state: pub?.state,
        city: pub?.city,
        village: pub?.village,
        island: pub?.island,
        userId: uid,
      });
    },
    [user?.uid, userPublic, adminAllUsers, wallet, adminAllWallets, isFeatureEnabled, effectiveCountryCode]
  );

  const walletDisabledReason = useMemo(() => {
    if (wallet?.frozen) {
      return wallet.note?.trim() || 'Your wallet is currently frozen by Admin.';
    }
    if (userPublic?.walletEnabled === false || wallet?.walletEnabled === false) {
      return wallet?.note?.trim() || 'Wallet access has been turned OFF for your account by Admin.';
    }
    const geoAllowed = isFeatureEnabled('wallet_payments', {
      countryCode: userPublic?.countryCode || effectiveCountryCode,
      state: userPublic?.state,
      city: userPublic?.city,
      village: userPublic?.village,
      island: userPublic?.island,
      userId: user?.uid,
    });
    if (!geoAllowed) {
      return 'Wallet payments are currently disabled in your region or account rule.';
    }
    return null;
  }, [wallet, userPublic, isFeatureEnabled, effectiveCountryCode, user?.uid]);

  const isWalletEnabled = Boolean(walletDisabledReason === null);

  const walletEvalCtx = useMemo<FeatureEvalContext>(
    () => ({
      countryCode: userPublic?.countryCode || effectiveCountryCode,
      state: userPublic?.state,
      city: userPublic?.city,
      village: userPublic?.village,
      island: userPublic?.island,
      userId: user?.uid,
    }),
    [
      userPublic?.countryCode,
      userPublic?.state,
      userPublic?.city,
      userPublic?.village,
      userPublic?.island,
      effectiveCountryCode,
      user?.uid,
    ]
  );

  const isWalletDepositEnabled =
    isWalletEnabled && isFeatureEnabled('wallet_deposit', walletEvalCtx);
  const isWalletWithdrawEnabled =
    isWalletEnabled && isFeatureEnabled('wallet_withdraw', walletEvalCtx);
  const isWalletP2PEnabled =
    isWalletEnabled && isFeatureEnabled('wallet_p2p_transfer', walletEvalCtx);
  const isWalletGiftsRewardsEnabled =
    isWalletEnabled && isFeatureEnabled('wallet_gifts_rewards', walletEvalCtx);
  const isWalletSecurityLocksEnabled = isFeatureEnabled(
    'privacy_safety_locks',
    walletEvalCtx
  );

  const walletTransfers = useMemo(() => {
    const map = new Map<string, WalletTransfer>();
    [...incomingTransfers, ...outgoingTransfers].forEach((t) => map.set(t.id, t));
    return Array.from(map.values());
  }, [incomingTransfers, outgoingTransfers]);

  const ensureWalletInitialized = useCallback(async (): Promise<WalletAccount | null> => {
    if (!user || !user.emailVerified) return null;
    if (wallet) return wallet;
    const ref = doc(db, 'wallets', user.uid);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const existing = snap.data() as WalletAccount;
        setWallet(existing);
        return existing;
      }
      if (userPublic?.walletEnabled === false) {
        return null;
      }
      const walCurrency = homeCountry.currency || currency;
      const initialPayload: Record<string, unknown> = {
        uid: user.uid,
        balance: 0,
        currency: walCurrency,
        walletEnabled: true,
        frozen: false,
        totalTopUp: 0,
        totalSpent: 0,
        totalReceived: 0,
        totalWithdrawn: 0,
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, initialPayload);
      const created: WalletAccount = {
        uid: user.uid,
        balance: 0,
        currency: walCurrency,
        walletEnabled: true,
        frozen: false,
        totalTopUp: 0,
        totalSpent: 0,
        totalReceived: 0,
        totalWithdrawn: 0,
      };
      setWallet(created);
      return created;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `wallets/${user.uid}`);
      return null;
    }
  }, [user, wallet, userPublic?.walletEnabled, homeCountry.currency, currency]);

  const assertWalletPinIfRequired = useCallback(
    async (wal: WalletAccount, pin?: string): Promise<boolean> => {
      if (!wal.pinHash || wal.requirePinForSpend === false) return true;
      if (!pin || !pin.trim()) {
        showToast('Enter your 4-6 digit Wallet Security PIN to authorize.');
        return false;
      }
      const valid = await verifyWalletPin(pin, wal.pinHash);
      if (!valid) {
        showToast('Incorrect Wallet Security PIN.');
        return false;
      }
      return true;
    },
    [showToast]
  );

  const topUpWallet = useCallback(
    async (amount: number, note?: string, method?: string): Promise<boolean> => {
      if (!user || !user.emailVerified) {
        openAuthModal('login');
        return false;
      }
      if (!isWalletDepositEnabled) {
        showToast(walletDisabledReason || 'Wallet deposits are disabled for your account or region.');
        return false;
      }
      const cleanAmount = Math.round(amount * 100) / 100;
      if (!Number.isFinite(cleanAmount) || cleanAmount <= 0 || cleanAmount > 10000000) {
        showToast('Enter a valid positive deposit amount.');
        return false;
      }
      const activeWal = await ensureWalletInitialized();
      if (!activeWal) return false;
      if (activeWal.selfLocked) {
        showToast('Your Wallet is Self-Locked. Unlock it in Security & Privacy first.');
        return false;
      }

      const limits = getWalletLimits(
        userPublic?.verificationStatus,
        activeWal.currency,
        activeWal.dailyLimitUsd
      );
      const usdEq = convertCurrency(cleanAmount, activeWal.currency, 'USD');
      if (usdEq > limits.dailyDepositUsd) {
        showToast(
          `Deposit exceeds your ${limits.tierLabel} single/daily limit (${limits.depositDisplay.toLocaleString()} ${activeWal.currency}). Verify KYC to raise limits.`
        );
        return false;
      }

      const nextBalance = Math.round((activeWal.balance + cleanAmount) * 100) / 100;
      const nextTotalTopUp = Math.round((activeWal.totalTopUp + cleanAmount) * 100) / 100;
      const txId = `wtx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'wallets', user.uid), {
          balance: nextBalance,
          currency: activeWal.currency,
          totalTopUp: nextTotalTopUp,
          totalSpent: activeWal.totalSpent,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'walletTransactions', txId), {
          id: txId,
          userId: user.uid,
          type: 'topup',
          amount: cleanAmount,
          currency: activeWal.currency,
          balanceAfter: nextBalance,
          status: 'completed',
          method: (method || 'card').slice(0, 40),
          note: (note?.trim() || 'Wallet deposit').slice(0, 240),
          actorId: user.uid,
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast(`Deposited ${formatCurrency(cleanAmount, activeWal.currency, currency)} to Wallet`);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `wallets/${user.uid}`);
        return false;
      }
    },
    [
      user,
      isWalletDepositEnabled,
      walletDisabledReason,
      openAuthModal,
      showToast,
      ensureWalletInitialized,
      userPublic?.verificationStatus,
      currency,
    ]
  );

  const withdrawFromWallet = useCallback(
    async (
      amount: number,
      destinationNote: string,
      method?: string,
      pin?: string
    ): Promise<boolean> => {
      if (!user || !user.emailVerified) {
        openAuthModal('login');
        return false;
      }
      if (!isWalletWithdrawEnabled) {
        showToast(walletDisabledReason || 'Wallet withdrawals are disabled for your account or region.');
        return false;
      }
      const cleanAmount = Math.round(amount * 100) / 100;
      const activeWal = await ensureWalletInitialized();
      if (!activeWal) return false;
      if (activeWal.selfLocked) {
        showToast('Your Wallet is Self-Locked. Unlock it in Security & Privacy first.');
        return false;
      }
      if (!(await assertWalletPinIfRequired(activeWal, pin))) return false;
      if (!Number.isFinite(cleanAmount) || cleanAmount <= 0 || cleanAmount > activeWal.balance) {
        showToast('Enter a withdrawal amount within your available wallet balance.');
        return false;
      }

      const limits = getWalletLimits(
        userPublic?.verificationStatus,
        activeWal.currency,
        activeWal.dailyLimitUsd
      );
      const usdEq = convertCurrency(cleanAmount, activeWal.currency, 'USD');
      if (usdEq > limits.dailyWithdrawUsd) {
        showToast(
          `Withdrawal exceeds your ${limits.tierLabel} limit (${limits.withdrawDisplay.toLocaleString()} ${activeWal.currency}). Complete KYC to unlock higher payouts.`
        );
        return false;
      }

      const nextBalance = Math.round((activeWal.balance - cleanAmount) * 100) / 100;
      const nextTotalSpent = Math.round((activeWal.totalSpent + cleanAmount) * 100) / 100;
      const nextTotalWithdrawn =
        Math.round(((activeWal.totalWithdrawn ?? 0) + cleanAmount) * 100) / 100;
      const txId = `wtx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'wallets', user.uid), {
          balance: nextBalance,
          currency: activeWal.currency,
          totalTopUp: activeWal.totalTopUp,
          totalSpent: nextTotalSpent,
          totalWithdrawn: nextTotalWithdrawn,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'walletTransactions', txId), {
          id: txId,
          userId: user.uid,
          type: 'withdraw',
          amount: cleanAmount,
          currency: activeWal.currency,
          balanceAfter: nextBalance,
          status: 'completed',
          method: (method || 'bank_iban').slice(0, 40),
          note: (destinationNote.trim() || 'Wallet payout withdrawal').slice(0, 240),
          actorId: user.uid,
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast(`Withdrew ${formatCurrency(cleanAmount, activeWal.currency, currency)} from Wallet`);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `wallets/${user.uid}`);
        return false;
      }
    },
    [
      user,
      isWalletWithdrawEnabled,
      walletDisabledReason,
      openAuthModal,
      showToast,
      ensureWalletInitialized,
      assertWalletPinIfRequired,
      userPublic?.verificationStatus,
      currency,
    ]
  );

  const payWithWalletForOrder = useCallback(
    async (params: {
      amount: number;
      amountCurrency: CurrencyCode;
      orderId: string;
      note: string;
      pin?: string;
    }): Promise<boolean> => {
      if (!user || !user.emailVerified) {
        openAuthModal('login');
        return false;
      }
      if (!isWalletEnabled) {
        showToast(walletDisabledReason || 'Wallet is turned OFF by Admin.');
        return false;
      }
      const activeWal = await ensureWalletInitialized();
      if (!activeWal) return false;
      if (activeWal.selfLocked) {
        showToast('Your Wallet is Self-Locked. Unlock it in Security & Privacy first.');
        return false;
      }
      if (params.pin && !(await assertWalletPinIfRequired(activeWal, params.pin))) {
        return false;
      }

      const debitAmount =
        Math.round(convertCurrency(params.amount, params.amountCurrency, activeWal.currency) * 100) / 100;

      if (!Number.isFinite(debitAmount) || debitAmount <= 0) {
        showToast('Invalid order amount for Wallet checkout.');
        return false;
      }
      if (activeWal.balance < debitAmount) {
        showToast(
          `Insufficient Wallet balance (${formatCurrency(activeWal.balance, activeWal.currency, currency)}). Deposit in Wallet first.`
        );
        return false;
      }

      const nextBalance = Math.round((activeWal.balance - debitAmount) * 100) / 100;
      const nextTotalSpent = Math.round((activeWal.totalSpent + debitAmount) * 100) / 100;
      const txId = `wtx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'wallets', user.uid), {
          balance: nextBalance,
          currency: activeWal.currency,
          totalTopUp: activeWal.totalTopUp,
          totalSpent: nextTotalSpent,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'walletTransactions', txId), {
          id: txId,
          userId: user.uid,
          type: 'purchase',
          amount: debitAmount,
          currency: activeWal.currency,
          balanceAfter: nextBalance,
          status: 'completed',
          method: 'wallet_escrow',
          referenceId: params.orderId.slice(0, 128),
          note: (params.note.trim() || `Escrow payment for order ${params.orderId}`).slice(0, 240),
          actorId: user.uid,
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `wallets/${user.uid}`);
        return false;
      }
    },
    [
      user,
      isWalletEnabled,
      walletDisabledReason,
      openAuthModal,
      showToast,
      ensureWalletInitialized,
      assertWalletPinIfRequired,
      currency,
    ]
  );

  const searchWalletRecipients = useCallback(
    async (queryText: string): Promise<UserPublic[]> => {
      if (!user || !user.emailVerified) return [];
      const qClean = queryText.trim().toLowerCase().replace(/^@/, '');
      try {
        const snap = await getDocs(
          query(collection(db, 'usersPublic'), where('ratingCount', '>=', 0), limit(120))
        );
        const members = snap.docs
          .map((d) => d.data() as UserPublic)
          .filter((m) => m.uid !== user.uid && m.walletEnabled !== false);
        if (!qClean) return members.slice(0, 12);
        return members
          .filter((m) =>
            `${m.displayName} ${m.username || ''} ${m.city || ''} ${m.countryCode} ${m.uid}`
              .toLowerCase()
              .includes(qClean)
          )
          .slice(0, 16);
      } catch (err) {
        if (!isFirestoreOfflineError(err)) {
          handleFirestoreError(err, OperationType.LIST, 'usersPublic');
        }
        return [];
      }
    },
    [user]
  );

  const sendWalletTransfer = useCallback(
    async (params: {
      kind: 'p2p' | 'gift';
      recipient?: UserPublic | null;
      amount: number;
      note: string;
      isAnonymous?: boolean;
      shareableCodeOnly?: boolean;
      pin?: string;
    }): Promise<{ ok: boolean; claimCode?: string }> => {
      if (!user || !user.emailVerified) {
        openAuthModal('login');
        return { ok: false };
      }
      if (params.kind === 'p2p' && !isWalletP2PEnabled) {
        showToast(walletDisabledReason || 'P2P wallet transfers are disabled.');
        return { ok: false };
      }
      if (params.kind === 'gift' && !isWalletGiftsRewardsEnabled) {
        showToast(walletDisabledReason || 'Wallet gifts & vouchers are disabled.');
        return { ok: false };
      }
      const activeWal = await ensureWalletInitialized();
      if (!activeWal) return { ok: false };
      if (activeWal.selfLocked) {
        showToast('Your Wallet is Self-Locked. Unlock it in Security & Privacy first.');
        return { ok: false };
      }
      if (!(await assertWalletPinIfRequired(activeWal, params.pin))) {
        return { ok: false };
      }

      const cleanAmount = Math.round(params.amount * 100) / 100;
      if (!Number.isFinite(cleanAmount) || cleanAmount <= 0 || cleanAmount > activeWal.balance) {
        showToast('Enter a valid amount within your available wallet balance.');
        return { ok: false };
      }

      const limits = getWalletLimits(
        userPublic?.verificationStatus,
        activeWal.currency,
        activeWal.dailyLimitUsd
      );
      if (convertCurrency(cleanAmount, activeWal.currency, 'USD') > limits.dailyTransferUsd) {
        showToast(
          `Transfer exceeds your ${limits.tierLabel} limit (${limits.transferDisplay.toLocaleString()} ${activeWal.currency}).`
        );
        return { ok: false };
      }

      if (!params.shareableCodeOnly && !params.recipient) {
        showToast('Select a recipient member or choose a shareable Gift Code.');
        return { ok: false };
      }
      if (params.recipient && params.recipient.uid === user.uid) {
        showToast('Cannot send a transfer to your own wallet.');
        return { ok: false };
      }
      if (params.recipient && params.recipient.walletEnabled === false) {
        showToast('This member currently has Wallet disabled by Admin.');
        return { ok: false };
      }

      const isOpenGift = params.kind === 'gift' && Boolean(params.shareableCodeOnly);
      const claimCode = params.kind === 'gift' ? generateGiftVoucherCode() : undefined;
      const transferId = isOpenGift && claimCode
        ? giftTransferDocIdFromCode(claimCode)
        : `wtr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      const nextBalance = Math.round((activeWal.balance - cleanAmount) * 100) / 100;
      const nextTotalSpent = Math.round((activeWal.totalSpent + cleanAmount) * 100) / 100;
      const txId = `wtx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      const recipientId = isOpenGift ? 'OPEN_GIFT' : (params.recipient?.uid || 'OPEN_GIFT');
      const recipientLabel = isOpenGift
        ? `Gift Code ${claimCode}`
        : params.recipient?.username
        ? `@${params.recipient.username}`
        : params.recipient?.displayName || 'Member';

      const senderName = params.isAnonymous
        ? 'Anonymous Sender'
        : (userPublic?.displayName || user.displayName || 'Bikay Member').slice(0, 80);

      const transferPayload: Record<string, unknown> = {
        id: transferId,
        kind: params.kind,
        senderId: user.uid,
        senderName,
        recipientId,
        amount: cleanAmount,
        currency: activeWal.currency,
        note: (
          params.note.trim() ||
          (params.kind === 'gift' ? 'Marketplace Wallet Gift Voucher' : 'P2P Wallet Transfer')
        ).slice(0, 200),
        isAnonymous: Boolean(params.isAnonymous),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (!params.isAnonymous && userPublic?.username) {
        transferPayload.senderUsername = userPublic.username.slice(0, 40);
      }
      if (params.recipient?.displayName) {
        transferPayload.recipientName = params.recipient.displayName.slice(0, 80);
      }
      if (claimCode) {
        transferPayload.claimCode = claimCode;
      }

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'wallets', user.uid), {
          balance: nextBalance,
          currency: activeWal.currency,
          totalTopUp: activeWal.totalTopUp,
          totalSpent: nextTotalSpent,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'walletTransactions', txId), {
          id: txId,
          userId: user.uid,
          type: params.kind === 'gift' ? 'gift_sent' : 'transfer_out',
          amount: cleanAmount,
          currency: activeWal.currency,
          balanceAfter: nextBalance,
          status: 'completed',
          method: params.kind === 'gift' ? 'gift_voucher' : 'p2p_send',
          referenceId: transferId,
          counterpartyId: recipientId,
          counterpartyLabel: recipientLabel.slice(0, 80),
          note: (
            params.note.trim() ||
            (params.kind === 'gift' ? `Gift sent to ${recipientLabel}` : `Sent to ${recipientLabel}`)
          ).slice(0, 240),
          actorId: user.uid,
          createdAt: serverTimestamp(),
        });
        batch.set(doc(db, 'walletTransfers', transferId), transferPayload);
        await batch.commit();

        if (!isOpenGift && params.recipient) {
          const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          await setDoc(doc(db, 'notifications', notifId), {
            id: notifId,
            userId: params.recipient.uid,
            type: 'escrow_update',
            title: params.kind === 'gift' ? 'You received a Wallet Gift!' : 'Incoming Wallet Transfer',
            body: `${senderName} sent ${formatCurrency(cleanAmount, activeWal.currency, currency)}. Open Wallet to claim it.`,
            linkTarget: 'profile',
            read: false,
            createdAt: serverTimestamp(),
          });
        }

        showToast(
          isOpenGift
            ? `Gift Voucher ${claimCode} created (${formatCurrency(cleanAmount, activeWal.currency, currency)})`
            : `Sent ${formatCurrency(cleanAmount, activeWal.currency, currency)} to ${recipientLabel}`
        );
        return { ok: true, claimCode };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `walletTransfers/${transferId}`);
        return { ok: false };
      }
    },
    [
      user,
      isWalletP2PEnabled,
      isWalletGiftsRewardsEnabled,
      walletDisabledReason,
      openAuthModal,
      showToast,
      ensureWalletInitialized,
      assertWalletPinIfRequired,
      userPublic,
      currency,
    ]
  );

  const requestWalletPayment = useCallback(
    async (params: { payer: UserPublic; amount: number; note: string }): Promise<boolean> => {
      if (!user || !user.emailVerified) {
        openAuthModal('login');
        return false;
      }
      if (!isWalletP2PEnabled) {
        showToast(walletDisabledReason || 'P2P wallet requests are disabled.');
        return false;
      }
      if (params.payer.uid === user.uid) {
        showToast('Cannot request payment from yourself.');
        return false;
      }
      const activeWal = await ensureWalletInitialized();
      if (!activeWal) return false;
      const cleanAmount = Math.round(params.amount * 100) / 100;
      if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
        showToast('Enter a valid request amount.');
        return false;
      }

      const reqId = `wtr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const requesterName = (userPublic?.displayName || user.displayName || 'Member').slice(0, 80);
      const reqPayload: Record<string, unknown> = {
        id: reqId,
        kind: 'request',
        senderId: user.uid,
        senderName: requesterName,
        recipientId: params.payer.uid,
        recipientName: params.payer.displayName.slice(0, 80),
        amount: cleanAmount,
        currency: activeWal.currency,
        note: (params.note.trim() || 'Wallet payment request').slice(0, 200),
        isAnonymous: false,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (userPublic?.username) {
        reqPayload.senderUsername = userPublic.username.slice(0, 40);
      }

      try {
        await setDoc(doc(db, 'walletTransfers', reqId), reqPayload);
        const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        await setDoc(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: params.payer.uid,
          type: 'escrow_update',
          title: 'Wallet Payment Request',
          body: `${requesterName} requested ${formatCurrency(cleanAmount, activeWal.currency, currency)}. Open Wallet to review.`,
          linkTarget: 'profile',
          read: false,
          createdAt: serverTimestamp(),
        });
        showToast(`Payment request sent to ${params.payer.displayName}`);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `walletTransfers/${reqId}`);
        return false;
      }
    },
    [
      user,
      isWalletP2PEnabled,
      walletDisabledReason,
      openAuthModal,
      showToast,
      ensureWalletInitialized,
      userPublic,
      currency,
    ]
  );

  const claimWalletTransferOrGift = useCallback(
    async (transferOrCode: WalletTransfer | string, pin?: string): Promise<boolean> => {
      if (!user || !user.emailVerified) {
        openAuthModal('login');
        return false;
      }
      if (!isWalletEnabled) {
        showToast(walletDisabledReason || 'Wallet is disabled for your account.');
        return false;
      }
      const activeWal = await ensureWalletInitialized();
      if (!activeWal) return false;
      if (activeWal.selfLocked) {
        showToast('Your Wallet is Self-Locked. Unlock it in Security & Privacy first.');
        return false;
      }

      let transfer: WalletTransfer | null =
        typeof transferOrCode === 'string' ? null : transferOrCode;

      if (typeof transferOrCode === 'string') {
        const cleanCode = normalizeGiftVoucherCode(transferOrCode);
        if (cleanCode.length < 6) {
          showToast('Enter a valid Gift Voucher code (e.g. BKY-XXXX-XXXX).');
          return false;
        }
        try {
          const snap = await getDoc(doc(db, 'walletTransfers', giftTransferDocIdFromCode(cleanCode)));
          if (!snap.exists()) {
            showToast('No Gift Voucher found for that code.');
            return false;
          }
          transfer = snap.data() as WalletTransfer;
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, 'walletTransfers');
          return false;
        }
      }

      if (!transfer) return false;
      if (transfer.status !== 'pending') {
        showToast(`This ${transfer.kind} has already been ${transfer.status}.`);
        return false;
      }
      if (transfer.senderId === user.uid) {
        showToast('You cannot claim your own outgoing transfer or gift code.');
        return false;
      }

      if (transfer.kind === 'request') {
        if (!isWalletP2PEnabled) {
          showToast('P2P payments are currently disabled.');
          return false;
        }
        if (!(await assertWalletPinIfRequired(activeWal, pin))) return false;
        const payAmount =
          Math.round(convertCurrency(transfer.amount, transfer.currency, activeWal.currency) * 100) /
          100;
        if (activeWal.balance < payAmount) {
          showToast('Insufficient wallet balance to pay this request.');
          return false;
        }
        const nextBalance = Math.round((activeWal.balance - payAmount) * 100) / 100;
        const nextTotalSpent = Math.round((activeWal.totalSpent + payAmount) * 100) / 100;
        const txId = `wtx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const p2pId = `wtr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'walletTransfers', transfer.id), {
            status: 'claimed',
            claimedBy: user.uid,
            updatedAt: serverTimestamp(),
          });
          batch.update(doc(db, 'wallets', user.uid), {
            balance: nextBalance,
            currency: activeWal.currency,
            totalTopUp: activeWal.totalTopUp,
            totalSpent: nextTotalSpent,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'walletTransactions', txId), {
            id: txId,
            userId: user.uid,
            type: 'transfer_out',
            amount: payAmount,
            currency: activeWal.currency,
            balanceAfter: nextBalance,
            status: 'completed',
            method: 'request_payment',
            referenceId: transfer.id,
            counterpartyId: transfer.senderId,
            counterpartyLabel: transfer.senderName.slice(0, 80),
            note: `Paid request from ${transfer.senderName}: ${transfer.note}`.slice(0, 240),
            actorId: user.uid,
            createdAt: serverTimestamp(),
          });
          batch.set(doc(db, 'walletTransfers', p2pId), {
            id: p2pId,
            kind: 'p2p',
            senderId: user.uid,
            senderName: (userPublic?.displayName || user.displayName || 'Member').slice(0, 80),
            recipientId: transfer.senderId,
            recipientName: transfer.senderName.slice(0, 80),
            amount: payAmount,
            currency: activeWal.currency,
            note: `Payment for request: ${transfer.note}`.slice(0, 200),
            isAnonymous: false,
            status: 'pending',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
          showToast(
            `Paid ${formatCurrency(payAmount, activeWal.currency, currency)} to ${transfer.senderName}`
          );
          return true;
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `walletTransfers/${transfer.id}`);
          return false;
        }
      }

      // Claim P2P incoming or Gift Voucher
      const creditAmount =
        Math.round(convertCurrency(transfer.amount, transfer.currency, activeWal.currency) * 100) /
        100;
      const nextBalance = Math.round((activeWal.balance + creditAmount) * 100) / 100;
      const nextTotalTopUp = Math.round((activeWal.totalTopUp + creditAmount) * 100) / 100;
      const nextTotalReceived =
        Math.round(((activeWal.totalReceived ?? 0) + creditAmount) * 100) / 100;
      const txId = `wtx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'walletTransfers', transfer.id), {
          status: 'claimed',
          claimedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'wallets', user.uid), {
          balance: nextBalance,
          currency: activeWal.currency,
          totalTopUp: nextTotalTopUp,
          totalSpent: activeWal.totalSpent,
          totalReceived: nextTotalReceived,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'walletTransactions', txId), {
          id: txId,
          userId: user.uid,
          type: transfer.kind === 'gift' ? 'gift_received' : 'transfer_in',
          amount: creditAmount,
          currency: activeWal.currency,
          balanceAfter: nextBalance,
          status: 'completed',
          method: transfer.kind === 'gift' ? 'gift_voucher' : 'p2p_receive',
          referenceId: transfer.id,
          counterpartyId: transfer.isAnonymous ? 'anonymous' : transfer.senderId,
          counterpartyLabel: (transfer.isAnonymous
            ? 'Anonymous Sender'
            : transfer.senderName
          ).slice(0, 80),
          note: (transfer.note || (transfer.kind === 'gift' ? 'Gift redeemed' : 'Transfer received')).slice(0, 240),
          actorId: user.uid,
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast(
          `Added ${formatCurrency(creditAmount, activeWal.currency, currency)} to your Wallet!`
        );
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `walletTransfers/${transfer.id}`);
        return false;
      }
    },
    [
      user,
      isWalletEnabled,
      isWalletP2PEnabled,
      walletDisabledReason,
      openAuthModal,
      showToast,
      ensureWalletInitialized,
      assertWalletPinIfRequired,
      userPublic,
      currency,
    ]
  );

  const cancelOrDeclineWalletTransfer = useCallback(
    async (transfer: WalletTransfer): Promise<boolean> => {
      if (!user || !user.emailVerified) return false;
      const isSender = transfer.senderId === user.uid;
      const isRecipient = transfer.recipientId === user.uid;
      if (!isSender && !isRecipient) return false;

      if (isSender && (transfer.status === 'pending' || transfer.status === 'declined')) {
        const activeWal = await ensureWalletInitialized();
        if (!activeWal) return false;
        const batch = writeBatch(db);
        batch.update(doc(db, 'walletTransfers', transfer.id), {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
        if (transfer.kind !== 'request') {
          const refundAmount =
            Math.round(convertCurrency(transfer.amount, transfer.currency, activeWal.currency) * 100) /
            100;
          const nextBalance = Math.round((activeWal.balance + refundAmount) * 100) / 100;
          const txId = `wtx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          batch.update(doc(db, 'wallets', user.uid), {
            balance: nextBalance,
            currency: activeWal.currency,
            totalTopUp: activeWal.totalTopUp,
            totalSpent: activeWal.totalSpent,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'walletTransactions', txId), {
            id: txId,
            userId: user.uid,
            type: 'refund',
            amount: refundAmount,
            currency: activeWal.currency,
            balanceAfter: nextBalance,
            status: 'completed',
            method: 'transfer_reclaim',
            referenceId: transfer.id,
            note: `Reclaimed unclaimed ${transfer.kind}: ${transfer.note}`.slice(0, 240),
            actorId: user.uid,
            createdAt: serverTimestamp(),
          });
        }
        try {
          await batch.commit();
          showToast(
            transfer.kind === 'request'
              ? 'Payment request cancelled'
              : 'Transfer cancelled and refunded to your Wallet'
          );
          return true;
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `walletTransfers/${transfer.id}`);
          return false;
        }
      }

      if (isRecipient && transfer.status === 'pending') {
        try {
          await updateDoc(doc(db, 'walletTransfers', transfer.id), {
            status: 'declined',
            updatedAt: serverTimestamp(),
          });
          showToast('Transfer declined');
          return true;
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `walletTransfers/${transfer.id}`);
          return false;
        }
      }

      return false;
    },
    [user, ensureWalletInitialized, showToast]
  );

  const claimWalletReward = useCallback(
    async (rewardId: string): Promise<boolean> => {
      if (!user || !user.emailVerified) {
        openAuthModal('login');
        return false;
      }
      if (!isWalletGiftsRewardsEnabled) {
        showToast(walletDisabledReason || 'Wallet rewards are disabled.');
        return false;
      }
      const activeWal = await ensureWalletInitialized();
      if (!activeWal) return false;
      if (activeWal.selfLocked) {
        showToast('Your Wallet is Self-Locked. Unlock it in Security & Privacy first.');
        return false;
      }
      const reward = WALLET_REWARD_CATALOG.find((r) => r.id === rewardId);
      if (!reward) return false;
      const already = Array.isArray(activeWal.claimedRewardIds)
        ? activeWal.claimedRewardIds
        : [];
      if (already.includes(rewardId)) {
        showToast('You have already claimed this reward.');
        return false;
      }
      if (!reward.isEligible(userPublic, activeWal)) {
        showToast(`Complete requirement first: ${reward.requirementLabel}`);
        return false;
      }

      const creditAmount =
        Math.round(convertCurrency(reward.rewardUsd, 'USD', activeWal.currency) * 100) / 100;
      const nextBalance = Math.round((activeWal.balance + creditAmount) * 100) / 100;
      const nextTotalTopUp = Math.round((activeWal.totalTopUp + creditAmount) * 100) / 100;
      const nextTotalReceived =
        Math.round(((activeWal.totalReceived ?? 0) + creditAmount) * 100) / 100;
      const nextClaimed = [...already, rewardId].slice(0, 32);
      const txId = `wtx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'wallets', user.uid), {
          balance: nextBalance,
          currency: activeWal.currency,
          totalTopUp: nextTotalTopUp,
          totalSpent: activeWal.totalSpent,
          totalReceived: nextTotalReceived,
          claimedRewardIds: nextClaimed,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'walletTransactions', txId), {
          id: txId,
          userId: user.uid,
          type: 'reward',
          amount: creditAmount,
          currency: activeWal.currency,
          balanceAfter: nextBalance,
          status: 'completed',
          method: 'milestone_reward',
          referenceId: rewardId,
          note: `Reward claimed: ${reward.title}`.slice(0, 240),
          actorId: user.uid,
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        showToast(
          `Claimed ${reward.title}: +${formatCurrency(creditAmount, activeWal.currency, currency)}`
        );
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `wallets/${user.uid}`);
        return false;
      }
    },
    [
      user,
      isWalletGiftsRewardsEnabled,
      walletDisabledReason,
      openAuthModal,
      showToast,
      ensureWalletInitialized,
      userPublic,
      currency,
    ]
  );

  const updateWalletSecurityAndPrivacy = useCallback(
    async (params: {
      newPin?: string;
      currentPin?: string;
      removePin?: boolean;
      requirePinForSpend?: boolean;
      hideBalanceInHeader?: boolean;
      allowP2PRequests?: boolean;
      allowAnonymousGifts?: boolean;
      selfLocked?: boolean;
    }): Promise<boolean> => {
      if (!user || !user.emailVerified) {
        openAuthModal('login');
        return false;
      }
      if (!isWalletSecurityLocksEnabled) {
        showToast('Wallet security & privacy controls are disabled by Admin.');
        return false;
      }
      const activeWal = await ensureWalletInitialized();
      if (!activeWal) return false;

      const needsCurrentPin =
        Boolean(activeWal.pinHash) &&
        (Boolean(params.newPin) ||
          Boolean(params.removePin) ||
          params.requirePinForSpend === false ||
          (activeWal.selfLocked && params.selfLocked === false));

      if (needsCurrentPin) {
        if (!params.currentPin || !(await verifyWalletPin(params.currentPin, activeWal.pinHash))) {
          showToast('Current Wallet Security PIN is invalid.');
          return false;
        }
      }

      const patch: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };

      if (params.removePin) {
        patch.pinHash = '';
        patch.requirePinForSpend = false;
      } else if (params.newPin !== undefined) {
        const cleanPin = params.newPin.trim();
        if (!/^\d{4,6}$/.test(cleanPin)) {
          showToast('Security PIN must be 4 to 6 digits.');
          return false;
        }
        patch.pinHash = await hashWalletPin(cleanPin);
        patch.requirePinForSpend = params.requirePinForSpend ?? true;
      }

      if (typeof params.requirePinForSpend === 'boolean' && params.newPin === undefined && !params.removePin) {
        patch.requirePinForSpend = params.requirePinForSpend;
      }
      if (typeof params.hideBalanceInHeader === 'boolean') {
        patch.hideBalanceInHeader = params.hideBalanceInHeader;
      }
      if (typeof params.allowP2PRequests === 'boolean') {
        patch.allowP2PRequests = params.allowP2PRequests;
      }
      if (typeof params.allowAnonymousGifts === 'boolean') {
        patch.allowAnonymousGifts = params.allowAnonymousGifts;
      }
      if (typeof params.selfLocked === 'boolean') {
        patch.selfLocked = params.selfLocked;
      }

      try {
        await updateDoc(doc(db, 'wallets', user.uid), patch);
        showToast('Wallet security & privacy settings saved');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `wallets/${user.uid}`);
        return false;
      }
    },
    [
      user,
      isWalletSecurityLocksEnabled,
      openAuthModal,
      showToast,
      ensureWalletInitialized,
    ]
  );

  const buildPreservedWalletBase = (
    targetUid: string,
    targetCurrency: CurrencyCode,
    targetWal: WalletAccount | null
  ): Record<string, unknown> => {
    const out: Record<string, unknown> = {
      uid: targetUid,
      balance: targetWal?.balance ?? 0,
      currency: targetCurrency,
      walletEnabled: targetWal?.walletEnabled ?? true,
      frozen: targetWal?.frozen ?? false,
      totalTopUp: targetWal?.totalTopUp ?? 0,
      totalSpent: targetWal?.totalSpent ?? 0,
      updatedAt: serverTimestamp(),
    };
    if (typeof targetWal?.totalReceived === 'number') out.totalReceived = targetWal.totalReceived;
    if (typeof targetWal?.totalWithdrawn === 'number') out.totalWithdrawn = targetWal.totalWithdrawn;
    if (typeof targetWal?.pinHash === 'string') out.pinHash = targetWal.pinHash;
    if (typeof targetWal?.requirePinForSpend === 'boolean') {
      out.requirePinForSpend = targetWal.requirePinForSpend;
    }
    if (typeof targetWal?.hideBalanceInHeader === 'boolean') {
      out.hideBalanceInHeader = targetWal.hideBalanceInHeader;
    }
    if (typeof targetWal?.allowP2PRequests === 'boolean') {
      out.allowP2PRequests = targetWal.allowP2PRequests;
    }
    if (typeof targetWal?.allowAnonymousGifts === 'boolean') {
      out.allowAnonymousGifts = targetWal.allowAnonymousGifts;
    }
    if (typeof targetWal?.selfLocked === 'boolean') out.selfLocked = targetWal.selfLocked;
    if (typeof targetWal?.dailyLimitUsd === 'number') out.dailyLimitUsd = targetWal.dailyLimitUsd;
    if (Array.isArray(targetWal?.claimedRewardIds)) {
      out.claimedRewardIds = targetWal.claimedRewardIds;
    }
    if (typeof targetWal?.note === 'string') out.note = targetWal.note;
    return out;
  };

  const adminToggleUserWallet = useCallback(
    async (
      targetUid: string,
      enabled: boolean,
      options?: { frozen?: boolean; note?: string; targetUser?: UserPublic | null }
    ) => {
      if (!isSuperAdmin) {
        showToast('Only Super Admins can enable or disable user wallets.');
        return;
      }
      const targetUser = options?.targetUser || adminAllUsers.find((u) => u.uid === targetUid) || null;
      const targetWal = adminAllWallets.find((w) => w.uid === targetUid) || null;
      const targetCurrency =
        targetWal?.currency ||
        targetUser?.preferredCurrency ||
        getWorldCountry(targetUser?.countryCode || effectiveCountryCode).currency;

      const nextFrozen = typeof options?.frozen === 'boolean' ? options.frozen : Boolean(targetWal?.frozen);
      const statusNote =
        options?.note?.trim() ||
        (!enabled
          ? 'Wallet turned OFF by Admin'
          : nextFrozen
          ? 'Wallet frozen by Admin'
          : 'Wallet turned ON by Admin');

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'usersPublic', targetUid), {
          walletEnabled: enabled,
          updatedAt: serverTimestamp(),
        });
        const walDoc = buildPreservedWalletBase(targetUid, targetCurrency, targetWal);
        walDoc.walletEnabled = enabled;
        walDoc.frozen = nextFrozen;
        walDoc.note = statusNote.slice(0, 200);
        batch.set(doc(db, 'wallets', targetUid), walDoc);

        const ruleId = `user_${targetUid}_wallet_payments`;
        batch.set(doc(db, 'featureToggles', ruleId), {
          id: ruleId,
          featureKey: 'wallet_payments',
          scopeType: 'user',
          scopeValue: targetUid,
          countryCode: (targetUser?.countryCode || 'GLOBAL').toUpperCase(),
          enabled: enabled && !nextFrozen,
          note: statusNote.slice(0, 200),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();

        if (user) {
          const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          await setDoc(doc(db, 'notifications', notifId), {
            id: notifId,
            userId: targetUid,
            type: 'verification_update',
            title: enabled && !nextFrozen ? 'Wallet Activated' : 'Wallet Paused by Admin',
            body: statusNote.slice(0, 220),
            linkTarget: 'profile',
            read: false,
            createdAt: serverTimestamp(),
          });
        }
        showToast(
          `${targetUser?.displayName || 'Member'} wallet ${
            !enabled ? 'turned OFF' : nextFrozen ? 'frozen' : 'turned ON'
          }`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `wallets/${targetUid}`);
      }
    },
    [isSuperAdmin, adminAllUsers, adminAllWallets, effectiveCountryCode, user, showToast]
  );

  const adminAdjustUserWallet = useCallback(
    async (
      targetUid: string,
      deltaAmount: number,
      note: string,
      targetUser?: UserPublic | null
    ) => {
      if (!isSuperAdmin) {
        showToast('Only Super Admins can adjust member wallet balances.');
        return;
      }
      const cleanDelta = Math.round(deltaAmount * 100) / 100;
      if (!Number.isFinite(cleanDelta) || cleanDelta === 0) {
        showToast('Enter a non-zero credit (+) or debit (-) amount.');
        return;
      }
      const resolvedUser = targetUser || adminAllUsers.find((u) => u.uid === targetUid) || null;
      const targetWal = adminAllWallets.find((w) => w.uid === targetUid) || null;
      const targetCurrency =
        targetWal?.currency ||
        resolvedUser?.preferredCurrency ||
        getWorldCountry(resolvedUser?.countryCode || effectiveCountryCode).currency;

      const currentBalance = targetWal?.balance ?? 0;
      const nextBalance = Math.max(0, Math.round((currentBalance + cleanDelta) * 100) / 100);
      const txId = `wtx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      try {
        const batch = writeBatch(db);
        const walDoc = buildPreservedWalletBase(targetUid, targetCurrency, targetWal);
        walDoc.balance = nextBalance;
        walDoc.walletEnabled = targetWal?.walletEnabled ?? resolvedUser?.walletEnabled ?? true;
        walDoc.frozen = targetWal?.frozen ?? false;
        walDoc.totalTopUp =
          cleanDelta > 0
            ? Math.round(((targetWal?.totalTopUp ?? 0) + cleanDelta) * 100) / 100
            : targetWal?.totalTopUp ?? 0;
        walDoc.totalSpent =
          cleanDelta < 0
            ? Math.round(((targetWal?.totalSpent ?? 0) + Math.abs(cleanDelta)) * 100) / 100
            : targetWal?.totalSpent ?? 0;
        walDoc.note = (note.trim() || 'Admin balance adjustment').slice(0, 200);
        batch.set(doc(db, 'wallets', targetUid), walDoc);
        batch.set(doc(db, 'walletTransactions', txId), {
          id: txId,
          userId: targetUid,
          type: 'admin_adjustment',
          amount: Math.abs(cleanDelta),
          currency: targetCurrency,
          balanceAfter: nextBalance,
          status: 'completed',
          method: 'admin_console',
          note: (note.trim() || `Admin ${cleanDelta > 0 ? 'credit' : 'debit'}`).slice(0, 240),
          actorId: realUser?.uid || user?.uid || 'admin',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        void logAdminAction({
          action: 'wallet_adjust',
          targetType: 'wallet',
          targetId: targetUid,
          summary: `${cleanDelta > 0 ? 'Credited' : 'Debited'} ${Math.abs(cleanDelta)} ${targetCurrency} for ${resolvedUser?.displayName || targetUid}`,
          countryCode: resolvedUser?.countryCode,
        });
        showToast(
          `Updated ${resolvedUser?.displayName || 'member'} balance to ${nextBalance.toLocaleString()} ${targetCurrency}`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `wallets/${targetUid}`);
      }
    },
    [isSuperAdmin, adminAllUsers, adminAllWallets, effectiveCountryCode, realUser?.uid, user?.uid, logAdminAction, showToast]
  );

  const adminSetUserWalletLimit = useCallback(
    async (
      targetUid: string,
      dailyLimitUsd: number | null,
      targetUser?: UserPublic | null
    ) => {
      if (!isSuperAdmin) {
        showToast('Only Super Admins can set custom wallet limits.');
        return;
      }
      const resolvedUser = targetUser || adminAllUsers.find((u) => u.uid === targetUid) || null;
      const targetWal = adminAllWallets.find((w) => w.uid === targetUid) || null;
      const targetCurrency =
        targetWal?.currency ||
        resolvedUser?.preferredCurrency ||
        getWorldCountry(resolvedUser?.countryCode || effectiveCountryCode).currency;

      const walDoc = buildPreservedWalletBase(targetUid, targetCurrency, targetWal);
      if (dailyLimitUsd !== null && Number.isFinite(dailyLimitUsd) && dailyLimitUsd >= 0) {
        walDoc.dailyLimitUsd = Math.round(dailyLimitUsd);
      } else {
        delete walDoc.dailyLimitUsd;
      }
      walDoc.note =
        dailyLimitUsd !== null
          ? `Admin daily limit set to $${Math.round(dailyLimitUsd)} USD`
          : 'Restored default KYC wallet tier limits';

      try {
        await setDoc(doc(db, 'wallets', targetUid), walDoc);
        showToast(
          dailyLimitUsd !== null
            ? `Custom daily limit ($${Math.round(dailyLimitUsd)} USD) saved for ${resolvedUser?.displayName || 'member'}`
            : `Restored KYC tier limits for ${resolvedUser?.displayName || 'member'}`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `wallets/${targetUid}`);
      }
    },
    [isSuperAdmin, adminAllUsers, adminAllWallets, effectiveCountryCode, showToast]
  );

  const isFeatureEnabledForUser = useCallback(
    (featureKey: FeatureKey, targetUser?: UserPublic | null): boolean => {
      if (!targetUser) return isFeatureEnabled(featureKey);
      return isFeatureEnabled(featureKey, {
        countryCode: targetUser.countryCode,
        state: targetUser.state,
        city: targetUser.city,
        village: targetUser.village,
        island: targetUser.island,
        userId: targetUser.uid,
      });
    },
    [isFeatureEnabled]
  );

  const canManageControlForCountry = useCallback(
    (countryCode: string): boolean => {
      if (isSuperAdmin) return true;
      if (!isTeamMember || !hasTeamPermission('feature_controls')) return false;
      const cc = countryCode.trim().toUpperCase();
      if (!cc || cc === 'GLOBAL') return false;
      const assigned = currentAdminRecord?.assignedCountries;
      if (!assigned || assigned.length === 0 || assigned.includes('ALL')) return true;
      return assigned.includes(cc.slice(0, 2));
    },
    [isSuperAdmin, isTeamMember, hasTeamPermission, currentAdminRecord?.assignedCountries]
  );

  const setUserFeatureToggle = useCallback(
    async (
      targetUid: string,
      featureKey: FeatureKey,
      enabled: boolean,
      options?: { note?: string; targetUser?: UserPublic | null }
    ) => {
      const targetUser =
        options?.targetUser || adminAllUsers.find((u) => u.uid === targetUid) || null;
      const cc = (targetUser?.countryCode || effectiveCountryCode || '').toUpperCase();
      if (!isSuperAdmin && !canManageControlForCountry(cc)) {
        showToast('Requires feature switchboard permission for this member’s country scope.');
        return;
      }
      if (featureKey === 'wallet_payments' && isSuperAdmin) {
        await adminToggleUserWallet(targetUid, enabled, {
          frozen: false,
          note: options?.note,
          targetUser,
        });
        return;
      }
      const ruleId = `user_${targetUid}_${featureKey}`;
      try {
        await setDoc(doc(db, 'featureToggles', ruleId), {
          id: ruleId,
          featureKey,
          scopeType: 'user',
          scopeValue: targetUid,
          countryCode: cc || 'GLOBAL',
          enabled,
          note: (
            options?.note?.trim() ||
            `Admin per-user switch: ${featureKey.replace(/_/g, ' ')} ${enabled ? 'ON' : 'OFF'}`
          ).slice(0, 200),
          updatedAt: serverTimestamp(),
        });
        void logAdminAction({
          action: 'feature_toggle',
          targetType: 'setting',
          targetId: ruleId,
          countryCode: cc || undefined,
          summary: `${enabled ? 'Enabled' : 'Disabled'} ${featureKey} for user ${targetUser?.displayName || targetUid}`,
        });
        showToast(
          `${featureKey.replace(/_/g, ' ')} ${enabled ? 'enabled' : 'disabled'} for ${targetUser?.displayName || targetUid}`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `featureToggles/${ruleId}`);
      }
    },
    [
      isSuperAdmin,
      canManageControlForCountry,
      effectiveCountryCode,
      adminAllUsers,
      adminToggleUserWallet,
      logAdminAction,
      showToast,
    ]
  );

  const resetUserFeatureToggles = useCallback(
    async (targetUid: string) => {
      const targetUser = adminAllUsers.find((u) => u.uid === targetUid) || null;
      const cc = (targetUser?.countryCode || effectiveCountryCode || '').toUpperCase();
      if (!isSuperAdmin && !canManageControlForCountry(cc)) {
        showToast('Requires feature switchboard permission for this member’s country scope.');
        return;
      }
      const userRules = featureToggleRules.filter(
        (r) => r.scopeType === 'user' && r.scopeValue.trim() === targetUid
      );
      if (userRules.length === 0) {
        showToast('No per-user overrides stored for this member.');
        return;
      }
      try {
        const batch = writeBatch(db);
        userRules.forEach((r) => batch.delete(doc(db, 'featureToggles', r.id)));
        if (isSuperAdmin) {
          batch.update(doc(db, 'usersPublic', targetUid), {
            walletEnabled: true,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        void logAdminAction({
          action: 'feature_toggle',
          targetType: 'setting',
          targetId: `user_${targetUid}_reset`,
          countryCode: cc || undefined,
          summary: `Reset ${userRules.length} per-user feature override(s) for ${targetUser?.displayName || targetUid}`,
        });
        showToast(`Cleared ${userRules.length} per-user override(s)`);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, 'featureToggles');
      }
    },
    [
      isSuperAdmin,
      canManageControlForCountry,
      effectiveCountryCode,
      adminAllUsers,
      featureToggleRules,
      logAdminAction,
      showToast,
    ]
  );

  const applyUserPreset = useCallback(
    async (
      targetUid: string,
      preset: 'enable_all' | 'disable_all' | 'safe_restricted',
      targetUser?: UserPublic | null
    ) => {
      const resolved = targetUser || adminAllUsers.find((u) => u.uid === targetUid) || null;
      const cc = (resolved?.countryCode || effectiveCountryCode || 'GLOBAL').toUpperCase();
      if (!isSuperAdmin && !canManageControlForCountry(cc)) {
        showToast('Requires feature switchboard permission for this member’s country scope.');
        return;
      }
      const safeKeys = new Set<FeatureKey>([
        'platform_online_status',
        'page_explore',
        'support_help_center',
        'abuse_reporting',
        'dark_mode_switching',
        'currency_selector',
        'google_maps_view',
      ]);
      const batch = writeBatch(db);
      FEATURE_CATALOG.forEach((feat) => {
        const enabled =
          preset === 'enable_all'
            ? true
            : preset === 'disable_all'
            ? false
            : safeKeys.has(feat.key);
        const ruleId = `user_${targetUid}_${feat.key}`;
        batch.set(doc(db, 'featureToggles', ruleId), {
          id: ruleId,
          featureKey: feat.key,
          scopeType: 'user',
          scopeValue: targetUid,
          countryCode: cc,
          enabled,
          note: `Admin user preset (${preset.replace(/_/g, ' ')})`,
          updatedAt: serverTimestamp(),
        });
      });
      if (isSuperAdmin) {
        batch.update(doc(db, 'usersPublic', targetUid), {
          walletEnabled: preset === 'enable_all',
          updatedAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
        void logAdminAction({
          action: 'feature_toggle',
          targetType: 'setting',
          targetId: `user_${targetUid}_${preset}`,
          countryCode: cc !== 'GLOBAL' ? cc : undefined,
          summary: `Applied ${preset.replace(/_/g, ' ')} preset across ${FEATURE_CATALOG.length} controls for ${resolved?.displayName || targetUid}`,
        });
        showToast(
          `Applied ${preset.replace(/_/g, ' ')} across all ${FEATURE_CATALOG.length} controls for ${resolved?.displayName || 'member'}`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'featureToggles');
      }
    },
    [
      isSuperAdmin,
      canManageControlForCountry,
      effectiveCountryCode,
      adminAllUsers,
      logAdminAction,
      showToast,
    ]
  );

  const setCountryFeatureToggle = useCallback(
    async (countryCode: string, featureKey: FeatureKey, enabled: boolean, note?: string) => {
      const cc = countryCode.trim().toUpperCase() === 'GLOBAL' ? 'GLOBAL' : countryCode.trim().toUpperCase().slice(0, 2);
      if (!canManageControlForCountry(cc)) {
        showToast(
          cc === 'GLOBAL'
            ? 'Only Executive Super Admins can modify Global default rules.'
            : `You do not have switchboard permission for ${cc}.`
        );
        return;
      }
      const scopeType = cc === 'GLOBAL' ? 'global' : 'country';
      const ruleId = `country_${cc}_${featureKey}`;
      const payload: Record<string, unknown> = {
        id: ruleId,
        featureKey,
        scopeType,
        scopeValue: cc,
        countryCode: cc,
        enabled,
        note: (note?.trim() || `Switchboard: ${enabled ? 'ON' : 'OFF'} for ${cc}`).slice(0, 200),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'featureToggles', ruleId), payload);
        void logAdminAction({
          action: 'feature_toggle',
          targetType: 'setting',
          targetId: ruleId,
          countryCode: cc !== 'GLOBAL' ? cc : undefined,
          summary: `${enabled ? 'Turned ON' : 'Turned OFF'} ${featureKey} for ${cc}`,
        });
        showToast(`${featureKey.replace(/_/g, ' ')} ${enabled ? 'enabled' : 'disabled'} for ${cc}`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `featureToggles/${ruleId}`);
      }
    },
    [canManageControlForCountry, logAdminAction, showToast]
  );

  const applyCountryPreset = useCallback(
    async (countryCode: string, preset: CountryFeaturePreset) => {
      const cc = countryCode.trim().toUpperCase() === 'GLOBAL' ? 'GLOBAL' : countryCode.trim().toUpperCase().slice(0, 2);
      if (!canManageControlForCountry(cc)) {
        showToast(
          cc === 'GLOBAL'
            ? 'Only Executive Super Admins can apply Global presets.'
            : `You do not have switchboard permission for ${cc}.`
        );
        return;
      }
      const scopeType = cc === 'GLOBAL' ? 'global' : 'country';
      const batch = writeBatch(db);

      const targetKeys = getPresetKeysForProfile(preset);

      FEATURE_CATALOG.forEach((feat) => {
        const enabled = targetKeys.has(feat.key);

        const ruleId = `country_${cc}_${feat.key}`;
        batch.set(doc(db, 'featureToggles', ruleId), {
          id: ruleId,
          featureKey: feat.key,
          scopeType,
          scopeValue: cc,
          countryCode: cc,
          enabled,
          note: `Preset (${preset.replace(/_/g, ' ')}) applied for ${cc}`,
          updatedAt: serverTimestamp(),
        });
      });

      try {
        await batch.commit();
        void logAdminAction({
          action: 'feature_toggle',
          targetType: 'setting',
          targetId: `preset_${cc}_${preset}`,
          countryCode: cc !== 'GLOBAL' ? cc : undefined,
          summary: `Applied ${preset.replace(/_/g, ' ')} preset to ${cc}`,
        });
        showToast(`Applied ${preset.replace(/_/g, ' ')} profile to ${cc}`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'featureToggles');
      }
    },
    [canManageControlForCountry, logAdminAction, showToast]
  );

  const applyCountryPresetToMany = useCallback(
    async (countryCodes: string[], preset: CountryFeaturePreset) => {
      const uniqueCodes = Array.from(
        new Set(
          countryCodes
            .map((c) => c.trim().toUpperCase())
            .filter(Boolean)
            .map((c) => (c === 'GLOBAL' ? 'GLOBAL' : c.slice(0, 2)))
        )
      );
      if (uniqueCodes.length === 0) {
        showToast('Select at least one country first.');
        return;
      }
      const unauthorized = uniqueCodes.filter((cc) => !canManageControlForCountry(cc));
      if (unauthorized.length > 0) {
        showToast(`Missing switchboard access for: ${unauthorized.slice(0, 4).join(', ')}`);
        return;
      }
      const targetKeys = getPresetKeysForProfile(preset);
      const chunks: string[][] = [];
      for (let i = 0; i < uniqueCodes.length; i += 14) {
        chunks.push(uniqueCodes.slice(i, i + 14));
      }
      try {
        for (const group of chunks) {
          const batch = writeBatch(db);
          group.forEach((cc) => {
            const scopeType = cc === 'GLOBAL' ? 'global' : 'country';
            FEATURE_CATALOG.forEach((feat) => {
              const ruleId = `country_${cc}_${feat.key}`;
              batch.set(doc(db, 'featureToggles', ruleId), {
                id: ruleId,
                featureKey: feat.key,
                scopeType,
                scopeValue: cc,
                countryCode: cc,
                enabled: targetKeys.has(feat.key),
                note: `Bulk preset (${preset.replace(/_/g, ' ')}) applied for ${cc}`,
                updatedAt: serverTimestamp(),
              });
            });
          });
          await batch.commit();
        }
        void logAdminAction({
          action: 'feature_toggle',
          targetType: 'setting',
          targetId: `bulk_${preset}_${uniqueCodes.length}`,
          summary: `Bulk applied ${preset.replace(/_/g, ' ')} to ${uniqueCodes.join(', ')}`,
        });
        showToast(
          `Applied ${preset.replace(/_/g, ' ')} to ${uniqueCodes.length} market(s)`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'featureToggles');
      }
    },
    [canManageControlForCountry, logAdminAction, showToast]
  );

  const pendingModerationListings = useMemo(() => {
    return adminAllListings.filter((l) => l.status === 'pending_verification');
  }, [adminAllListings]);

  const conversations = useMemo(() => {
    const map = new Map<string, Conversation>();
    [...buyerConvos, ...sellerConvos].forEach((c) => map.set(c.id, c));
    return Array.from(map.values());
  }, [buyerConvos, sellerConvos]);

  const orders = useMemo(() => {
    const map = new Map<string, EscrowOrder>();
    [...buyerOrders, ...sellerOrders].forEach((o) => map.set(o.id, o));
    return Array.from(map.values());
  }, [buyerOrders, sellerOrders]);

  const savedListingIds = useMemo(
    () => (user && userPrivate ? userPrivate.savedListingIds : localSavedIds),
    [user, userPrivate, localSavedIds]
  );

  const favoriteListingIds = useMemo(
    () => (user && userPublic?.favoriteListingIds ? userPublic.favoriteListingIds : localFavoriteIds),
    [user, userPublic?.favoriteListingIds, localFavoriteIds]
  );

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      setAuthModalState((prev) => ({ ...prev, open: false }));
      showToast('Signed in to Bikay');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        showToast('Opening Google sign-in page...');
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        showToast('Google sign-in window closed — try again anytime');
        return;
      }
      throw err;
    }
  }, [showToast]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (cred.user.emailVerified) {
        setAuthModalState((prev) => ({ ...prev, open: false }));
        showToast('Welcome back to Bikay!');
      } else {
        showToast('Please verify your email address to activate your account.');
      }
    },
    [showToast]
  );

  const registerWithEmail = useCallback(
    async (fullName: string, email: string, password: string) => {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (fullName.trim()) {
        await updateProfile(cred.user, { displayName: fullName.trim().slice(0, 80) });
      }
      const actionSettings =
        typeof window !== 'undefined'
          ? { url: window.location.origin, handleCodeInApp: false }
          : undefined;
      try {
        await sendEmailVerification(cred.user, actionSettings);
      } catch {
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // user can click resend in modal
        }
      }
      showToast('Account created! Check your inbox to verify your email.');
    },
    [showToast]
  );

  const sendPasswordReset = useCallback(
    async (email: string) => {
      const actionSettings =
        typeof window !== 'undefined'
          ? { url: window.location.origin, handleCodeInApp: false }
          : undefined;
      try {
        await sendPasswordResetEmail(auth, email.trim(), actionSettings);
      } catch (err) {
        const code = (err as { code?: string })?.code || '';
        if (code === 'auth/unauthorized-continue-uri' || code === 'auth/invalid-continue-uri') {
          await sendPasswordResetEmail(auth, email.trim());
        } else {
          throw err;
        }
      }
      showToast('Password reset link sent to your email.');
    },
    [showToast]
  );

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    const actionSettings =
      typeof window !== 'undefined'
        ? { url: window.location.origin, handleCodeInApp: false }
        : undefined;
    try {
      await sendEmailVerification(auth.currentUser, actionSettings);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/unauthorized-continue-uri' || code === 'auth/invalid-continue-uri') {
        await sendEmailVerification(auth.currentUser);
      } else {
        throw err;
      }
    }
    showToast('Verification email sent! Check your inbox or spam folder.');
  }, [showToast]);

  const refreshCurrentUser = useCallback(async () => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    const refreshed = auth.currentUser;
    setRealUser(refreshed);
    if (refreshed?.emailVerified) {
      await refreshed.getIdToken(true);
      await bootstrapAuthenticatedProfile(refreshed);
      setAuthRevision((r) => r + 1);
      showToast('Email verified! Continuing account setup...');
      return true;
    }
    showToast('Email is not verified yet — open the link in your inbox first.');
    return false;
  }, [bootstrapAuthenticatedProfile, showToast]);

  const signOutUser = useCallback(async () => {
    const activeRealUid = realUser?.uid;
    if (activeRealUid && userPublic && activeRealUid === userPublic.uid && realUser?.emailVerified) {
      try {
        await updateDoc(doc(db, 'usersPublic', activeRealUid), {
          isOnline: false,
          lastActiveAt: Date.now(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Best-effort offline stamp on sign out
      }
    }
    try {
      sessionStorage.removeItem('bikay_impersonated_uid');
    } catch {
      // ignore
    }
    setImpersonatedUid(null);
    await signOut(auth);
    showToast('Signed out');
  }, [realUser?.uid, realUser?.emailVerified, userPublic, showToast]);

  const toggleDarkMode = useCallback(async () => {
    const next = !darkMode;
    setDarkMode(next);
    if (user && userPrivate) {
      try {
        await updateDoc(doc(db, 'usersPrivate', user.uid), {
          darkMode: next,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `usersPrivate/${user.uid}`);
      }
    }
  }, [darkMode, user, userPrivate]);

  const setLanguage = useCallback(
    async (lang: LanguageCode) => {
      setLanguageState(lang);
      try {
        localStorage.setItem('bikay_lang', lang);
      } catch {
        // ignore
      }
      if (user && userPublic) {
        try {
          await updateDoc(doc(db, 'usersPublic', user.uid), {
            preferredLanguage: lang,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `usersPublic/${user.uid}`);
        }
      }
    },
    [user, userPublic]
  );

  const setCurrency = useCallback(
    async (curr: CurrencyCode) => {
      setCurrencyState(curr);
      try {
        localStorage.setItem('bikay_currency', curr);
        if (curr === browseCountry.currency) {
          localStorage.removeItem('bikay_currency_manual');
        } else {
          localStorage.setItem('bikay_currency_manual', '1');
        }
      } catch {
        // ignore
      }
      if (user && userPublic) {
        try {
          await updateDoc(doc(db, 'usersPublic', user.uid), {
            preferredCurrency: curr,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `usersPublic/${user.uid}`);
        }
      }
    },
    [user, userPublic, browseCountry.currency]
  );

  const toggleSaveListing = useCallback(
    async (listingId: string) => {
      const exists = savedListingIds.includes(listingId);
      const next = exists
        ? savedListingIds.filter((id) => id !== listingId)
        : [listingId, ...savedListingIds].slice(0, 100);

      setLocalSavedIds(next);
      try {
        localStorage.setItem('bikay_saved', JSON.stringify(next));
      } catch {
        // ignore
      }

      if (user && userPrivate) {
        try {
          await updateDoc(doc(db, 'usersPrivate', user.uid), {
            savedListingIds: next,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `usersPrivate/${user.uid}`);
        }
      }
      if (user && userPublic && userPublic.privacySettings?.showSavedAndFavorites !== false) {
        try {
          await updateDoc(doc(db, 'usersPublic', user.uid), {
            publicSavedIds: next.slice(0, 60),
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Non-critical public saved mirror
        }
      }
      showToast(exists ? 'Removed from saved items' : 'Saved to your watchlist');
    },
    [savedListingIds, user, userPrivate, userPublic, showToast]
  );

  const toggleFavoriteListing = useCallback(
    async (listingId: string) => {
      const exists = favoriteListingIds.includes(listingId);
      const next = exists
        ? favoriteListingIds.filter((id) => id !== listingId)
        : [listingId, ...favoriteListingIds].slice(0, 60);

      setLocalFavoriteIds(next);
      try {
        localStorage.setItem('bikay_favorites', JSON.stringify(next));
      } catch {
        // ignore
      }

      if (user && userPublic) {
        try {
          await updateDoc(doc(db, 'usersPublic', user.uid), {
            favoriteListingIds: next,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `usersPublic/${user.uid}`);
        }
      }
      showToast(exists ? 'Removed from favorites' : 'Added to Favorites');
    },
    [favoriteListingIds, user, userPublic, showToast]
  );

  const reshareToWall = useCallback(
    async (listing: Listing, note?: string): Promise<boolean> => {
      if (!user) {
        openAuthModal('login');
        showToast('Sign in to share ads onto your profile Wall');
        return false;
      }
      const cleanId = `share_${user.uid}_${listing.id}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
      const cleanNote = (note || '').trim().slice(0, 240);
      try {
        const refDoc = doc(db, 'wallShares', cleanId);
        const existingShare = myWallShares.find((s) => s.id === cleanId || s.listingId === listing.id);
        if (existingShare) {
          await updateDoc(refDoc, { note: cleanNote });
          showToast('Updated your Wall share note');
        } else {
          await setDoc(refDoc, {
            id: cleanId,
            userId: user.uid,
            listingId: listing.id,
            listingTitle: listing.title.slice(0, 120),
            listingPrice: Math.max(0, Number(listing.price) || 0),
            listingCurrency: listing.currency,
            listingCategory: listing.category.slice(0, 64),
            listingCity: (listing.city || 'Local').slice(0, 80),
            listingCountryCode: listing.countryCode,
            ...(listing.imageUrls?.[0] ? { listingImageUrl: listing.imageUrls[0].slice(0, 500) } : {}),
            ...(listing.listingMode ? { listingMode: listing.listingMode } : {}),
            ...(listing.sellerId ? { originalSellerId: listing.sellerId.slice(0, 128) } : {}),
            ...(listing.sellerName ? { originalSellerName: listing.sellerName.slice(0, 80) } : {}),
            ...(cleanNote ? { note: cleanNote } : {}),
            createdAt: serverTimestamp(),
          });
          showToast('Shared onto your Profile Wall!');
        }
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `wallShares/${cleanId}`);
        showToast('Could not share to Wall — please make sure this listing is published');
        return false;
      }
    },
    [user, myWallShares, openAuthModal, showToast]
  );

  const removeWallReshare = useCallback(
    async (listingIdOrShareId: string) => {
      if (!user) return;
      const targetId = listingIdOrShareId.startsWith('share_')
        ? listingIdOrShareId
        : `share_${user.uid}_${listingIdOrShareId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
      try {
        await deleteDoc(doc(db, 'wallShares', targetId));
        showToast('Removed from your Profile Wall');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `wallShares/${targetId}`);
      }
    },
    [user, showToast]
  );

  const togglePinListing = useCallback(
    (listingId: string) => {
      setPinnedListingIds((prev) => {
        const exists = prev.includes(listingId);
        const next = exists
          ? prev.filter((id) => id !== listingId)
          : [listingId, ...prev].slice(0, 12);
        try {
          localStorage.setItem('bikay_pinned_listings', JSON.stringify(next));
        } catch {
          // ignore
        }
        showToast(exists ? 'Unpinned from quick pin bar' : 'Pinned to quick pin menu');
        return next;
      });
    },
    [showToast]
  );

  const togglePinFilter = useCallback(
    (preset: Omit<PinnedLocationFilter, 'id'>) => {
      const id = `${preset.vertical}_${preset.stateName}_${preset.cityName}_${preset.villageName}`;
      setPinnedFilters((prev) => {
        const exists = prev.some((p) => p.id === id);
        const next = exists
          ? prev.filter((p) => p.id !== id)
          : [{ ...preset, id }, ...prev].slice(0, 8);
        try {
          localStorage.setItem('bikay_pinned_filters', JSON.stringify(next));
        } catch {
          // ignore
        }
        showToast(exists ? 'Removed pinned location filter' : `Pinned "${preset.label}"`);
        return next;
      });
    },
    [showToast]
  );

  const clearPinnedShortcuts = useCallback(() => {
    setPinnedListingIds([]);
    setPinnedFilters([]);
    try {
      localStorage.removeItem('bikay_pinned_listings');
      localStorage.removeItem('bikay_pinned_filters');
    } catch {
      // ignore
    }
    showToast('Cleared all pinned areas and listings');
  }, [showToast]);

  const saveSearchPreset = useCallback(
    (preset: Omit<SavedSearchPreset, 'id' | 'createdAt'>) => {
      const id = `ss_${preset.vertical}_${preset.category}_${preset.condition}_${preset.stateName}_${preset.cityName}_${preset.query.trim().toLowerCase()}`
        .replace(/\s+/g, '_')
        .slice(0, 96);
      setSavedSearches((prev) => {
        const filtered = prev.filter((s) => s.id !== id);
        const next = [{ ...preset, id, createdAt: Date.now() }, ...filtered].slice(0, 12);
        try {
          localStorage.setItem('bikay_saved_searches', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      showToast(`Saved search alert "${preset.label}"`);
    },
    [showToast]
  );

  const removeSavedSearchPreset = useCallback(
    (id: string) => {
      setSavedSearches((prev) => {
        const next = prev.filter((s) => s.id !== id);
        try {
          localStorage.setItem('bikay_saved_searches', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      showToast('Removed saved search alert');
    },
    [showToast]
  );

  const recordSearchQuery = useCallback((q: string) => {
    const clean = q.trim().slice(0, 64);
    if (clean.length < 2) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
      try {
        localStorage.setItem('bikay_recent_searches', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    try {
      localStorage.removeItem('bikay_recent_searches');
    } catch {
      // ignore
    }
  }, []);

  const clearBrowsingHistory = useCallback(() => {
    setRecentSearches([]);
    setRecentlyViewedIds([]);
    try {
      localStorage.removeItem('bikay_recent_searches');
      localStorage.removeItem('bikay_recently_viewed');
      localStorage.removeItem('bikay_sell_draft_v1');
    } catch {
      // ignore
    }
    showToast('Cleared local searches, viewed history & unfinished draft');
  }, [showToast]);

  const recordListingView = useCallback((listingId: string) => {
    setRecentlyViewedIds((prev) => {
      const next = [listingId, ...prev.filter((id) => id !== listingId)].slice(0, 12);
      try {
        localStorage.setItem('bikay_recently_viewed', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    try {
      const current = Number(window.sessionStorage.getItem('bikay_browse_count') || '0');
      window.sessionStorage.setItem('bikay_browse_count', String((Number.isFinite(current) ? current : 0) + 1));
    } catch {
      // ignore
    }
  }, []);

  const toggleFollowSeller = useCallback(
    (sellerId: string, sellerName?: string) => {
      setFollowedSellerIds((prev) => {
        const exists = prev.includes(sellerId);
        const next = exists
          ? prev.filter((id) => id !== sellerId)
          : [sellerId, ...prev].slice(0, 50);
        try {
          localStorage.setItem('bikay_followed_sellers', JSON.stringify(next));
        } catch {
          // ignore
        }
        showToast(
          exists
            ? `Unfollowed ${sellerName || 'seller'}`
            : `Following ${sellerName || 'seller'} — their ads are highlighted`
        );
        return next;
      });
    },
    [showToast]
  );

  const reportListing = useCallback(
    (listingId: string, reason: string) => {
      setReportedListingIds((prev) => {
        if (prev.includes(listingId)) return prev;
        const next = [listingId, ...prev].slice(0, 100);
        try {
          localStorage.setItem('bikay_reported_listings', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      if (user && user.emailVerified) {
        const cleanTargetId = /^[a-zA-Z0-9_-]{1,128}$/.test(listingId)
          ? listingId
          : listingId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || 'listing_ref';
        const reportId = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const matched = activeDbListings.find((l) => l.id === listingId);
        void setDoc(doc(db, 'reports', reportId), {
          id: reportId,
          reporterId: user.uid,
          reporterName: (userPublic?.displayName || user.displayName || 'Member').slice(0, 80),
          targetType: 'listing',
          targetId: cleanTargetId,
          targetTitle: (matched?.title || `Listing ${cleanTargetId}`).slice(0, 120),
          ...(matched?.sellerId ? { targetOwnerId: matched.sellerId.slice(0, 128) } : {}),
          reason: (reason || 'User Flagged Ad').slice(0, 80),
          details: `Quick flagged from feed or listing detail: ${reason}`.slice(0, 1000),
          countryCode: effectiveCountryCode,
          status: 'open',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch(() => {
          // keep local hide working even offline
        });
      }
      showToast(`Ad flagged (${reason}) and hidden from your feed for safety review.`);
    },
    [showToast, user, userPublic?.displayName, activeDbListings, effectiveCountryCode]
  );

  const clearReportedListings = useCallback(() => {
    setReportedListingIds([]);
    try {
      localStorage.removeItem('bikay_reported_listings');
    } catch {
      // ignore
    }
    showToast('Restored previously hidden listings');
  }, [showToast]);

  const blockSellerLocally = useCallback(
    (sellerId: string, label?: string) => {
      if (!sellerId) return;
      setBlockedSellerIds((prev) => {
        if (prev.includes(sellerId)) return prev;
        const next = [sellerId, ...prev].slice(0, 100);
        try {
          localStorage.setItem('bikay_blocked_sellers', JSON.stringify(next));
        } catch {
          // ignore
        }
        if (user && userPrivate && !isImpersonating) {
          void updateDoc(doc(db, 'usersPrivate', user.uid), {
            blockedUserIds: next,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
        return next;
      });
      showToast(label ? `Hidden listings from ${label} on this device` : 'Hidden seller listings on this device');
    },
    [showToast, user, userPrivate, isImpersonating]
  );

  const unblockSellerLocally = useCallback(
    (sellerId: string) => {
      if (!sellerId) return;
      setBlockedSellerIds((prev) => {
        const next = prev.filter((id) => id !== sellerId);
        try {
          localStorage.setItem('bikay_blocked_sellers', JSON.stringify(next));
        } catch {
          // ignore
        }
        if (user && userPrivate && !isImpersonating) {
          void updateDoc(doc(db, 'usersPrivate', user.uid), {
            blockedUserIds: next,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
        return next;
      });
      showToast('Seller unblocked and listings restored');
    },
    [showToast, user, userPrivate, isImpersonating]
  );

  const clearBlockedSellers = useCallback(() => {
    setBlockedSellerIds([]);
    try {
      localStorage.removeItem('bikay_blocked_sellers');
    } catch {
      // ignore
    }
    if (user && userPrivate && !isImpersonating) {
      void updateDoc(doc(db, 'usersPrivate', user.uid), {
        blockedUserIds: [],
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
    showToast('Restored previously muted sellers and stores');
  }, [showToast, user, userPrivate, isImpersonating]);

  const hideAdLocally = useCallback(
    (adId: string) => {
      if (!adId) return;
      setHiddenAdIds((prev) => {
        if (prev.includes(adId)) return prev;
        const next = [adId, ...prev].slice(0, 150);
        try {
          localStorage.setItem('bikay_hidden_ads', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      showToast('Ad hidden from your feed. You can restore hidden ads anytime.');
    },
    [showToast]
  );

  const clearHiddenAds = useCallback(() => {
    setHiddenAdIds([]);
    try {
      localStorage.removeItem('bikay_hidden_ads');
    } catch {
      // ignore
    }
    showToast('Restored all previously hidden sponsored ads');
  }, [showToast]);

  const toggleShowAds = useCallback(() => {
    setShowAds((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('bikay_show_ads', String(next));
      } catch {
        // ignore
      }
      showToast(next ? 'Sponsored highlights enabled' : 'Sponsored highlights minimized');
      return next;
    });
  }, [showToast]);

  const toggleDataSaverMode = useCallback(() => {
    setDataSaverMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('bikay_data_saver', String(next));
      } catch {
        // ignore
      }
      showToast(
        next
          ? 'Data Saver Mode ON · Lowering image bandwidth for slow mobile connections'
          : 'Data Saver Mode OFF · Full-resolution images enabled'
      );
      return next;
    });
  }, [showToast]);

  const setWorkspaceRole = useCallback(
    (nextRole: WorkspaceRole) => {
      hasExplicitRoleRef.current = true;
      setWorkspaceRoleState(nextRole);
      try {
        localStorage.setItem('bikay_workspace_role', nextRole);
      } catch {
        // ignore
      }
      showToast(
        nextRole === 'seller'
          ? 'Switched to Seller Studio — Inventory, sales & ads active'
          : 'Switched to Buyer Dashboard — Purchases, alerts & watchlist active'
      );
    },
    [showToast]
  );

  // Auto-select Seller Mode on first session if user already operates a Store or listings
  useEffect(() => {
    if (hasExplicitRoleRef.current) return;
    if (userPublic?.hasStore || myListings.length > 0) {
      setWorkspaceRoleState('seller');
    }
  }, [userPublic?.hasStore, myListings.length]);

  const persistCart = useCallback((next: CartItem[]) => {
    try {
      localStorage.setItem('bikay_cart', JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const addToCart = useCallback(
    (listing: Listing, variant?: string, qty = 1) => {
      if (listing.stockQty === 0) {
        showToast(`"${listing.title.slice(0, 28)}" is currently out of stock.`);
        return;
      }
      const maxAllowed = Math.max(
        1,
        Math.min(20, typeof listing.stockQty === 'number' && listing.stockQty > 0 ? listing.stockQty : 20)
      );
      const cleanQty = Math.max(1, Math.min(maxAllowed, Math.round(qty)));
      const cleanVariant = variant?.trim() || undefined;
      let hitLimit = false;
      setCartItems((prev) => {
        const idx = prev.findIndex(
          (item) => item.listingId === listing.id && (item.variant || undefined) === cleanVariant
        );
        let next: CartItem[];
        if (idx >= 0) {
          const current = prev[idx];
          const itemCap = Math.min(20, current.maxStock || maxAllowed);
          if (current.qty >= itemCap) hitLimit = true;
          next = prev.map((item, i) =>
            i === idx
              ? { ...item, qty: Math.min(itemCap, item.qty + cleanQty), maxStock: itemCap }
              : item
          );
        } else {
          next = [
            {
              listingId: listing.id,
              sellerId: listing.sellerId,
              sellerName: listing.sellerName,
              storeName: listing.storeName,
              title: listing.title,
              price: listing.price,
              currency: listing.currency,
              imageUrl: listing.imageUrls[0],
              codAvailable: listing.codAvailable ?? true,
              qty: cleanQty,
              variant: cleanVariant,
              maxStock: typeof listing.stockQty === 'number' && listing.stockQty > 0 ? Math.min(20, listing.stockQty) : undefined,
            },
            ...prev,
          ].slice(0, 30);
        }
        persistCart(next);
        return next;
      });
      if (hitLimit) {
        showToast(`Maximum available stock (${maxAllowed}) is already in your Store Bag.`);
      } else {
        showToast(
          `Added "${listing.title.slice(0, 28)}"${cleanVariant ? ` (${cleanVariant})` : ''} to Store Cart`
        );
      }
    },
    [persistCart, showToast]
  );

  const updateCartQty = useCallback(
    (listingId: string, variant: string | undefined, qty: number) => {
      const cleanVariant = variant?.trim() || undefined;
      setCartItems((prev) => {
        const next =
          qty <= 0
            ? prev.filter(
                (i) => !(i.listingId === listingId && (i.variant || undefined) === cleanVariant)
              )
            : prev.map((i) =>
                i.listingId === listingId && (i.variant || undefined) === cleanVariant
                  ? {
                      ...i,
                      qty: Math.min(i.maxStock ? Math.min(20, i.maxStock) : 20, Math.max(1, Math.round(qty))),
                    }
                  : i
              );
        persistCart(next);
        return next;
      });
    },
    [persistCart]
  );

  const removeFromCart = useCallback(
    (listingId: string, variant?: string) => {
      const cleanVariant = variant?.trim() || undefined;
      setCartItems((prev) => {
        const next = prev.filter(
          (i) => !(i.listingId === listingId && (i.variant || undefined) === cleanVariant)
        );
        persistCart(next);
        return next;
      });
    },
    [persistCart]
  );

  const clearSellerCart = useCallback(
    (sellerId: string) => {
      setCartItems((prev) => {
        const next = prev.filter((i) => i.sellerId !== sellerId);
        persistCart(next);
        return next;
      });
    },
    [persistCart]
  );

  const clearCart = useCallback(() => {
    setCartItems([]);
    persistCart([]);
  }, [persistCart]);

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.qty, 0),
    [cartItems]
  );

  const getPublicProfile = useCallback(
    async (
      userId: string,
      fallback?: { displayName?: string; verified?: boolean; countryCode?: string }
    ): Promise<UserPublic> => {
      if (user && userId === user.uid && userPublic) {
        return userPublic;
      }
      const adminFound = adminAllUsers.find((u) => u.uid === userId);
      if (adminFound) return adminFound;
      if (publicProfilesCacheRef.current[userId]) {
        return publicProfilesCacheRef.current[userId];
      }

      if (/^[a-zA-Z0-9_-]{1,128}$/.test(userId) && !userId.startsWith('sample_seller_')) {
        try {
          const snap = await getDoc(doc(db, 'usersPublic', userId));
          if (snap.exists()) {
            const prof = snap.data() as UserPublic;
            publicProfilesCacheRef.current[userId] = prof;
            return prof;
          }
        } catch {
          // Fallback to catalog synthesis below
        }
      }

      const sellerListings = listings.filter((l) => l.sellerId === userId);
      const firstAd = sellerListings[0];
      const sellerReviews = reviews.filter((r) => r.sellerId === userId);
      const ratingAvg =
        sellerReviews.length > 0
          ? Math.round((sellerReviews.reduce((s, r) => s + r.rating, 0) / sellerReviews.length) * 10) / 10
          : firstAd?.sellerVerified || fallback?.verified
          ? 4.9
          : 0;
      const cc = firstAd?.countryCode || fallback?.countryCode || effectiveCountryCode;
      const country = getWorldCountry(cc);

      const storeListing = sellerListings.find((l) => l.listingMode === 'store_product' || Boolean(l.storeName));
      const synthesized: UserPublic = {
        uid: userId,
        displayName: firstAd?.sellerName || fallback?.displayName || 'Bikay Member',
        username: firstAd?.sellerUsername,
        bio: storeListing
          ? `Registered storefront in ${firstAd?.city || country.name} offering Cash on Delivery (COD) & local marketplace ads.`
          : `Active member on Bikay ${country.name} trading verified ${firstAd?.vertical === 'real_estate' ? 'real estate' : firstAd?.vertical === 'auto' ? 'vehicles' : 'local goods'}.`,
        countryCode: country.code,
        countryLocked: true,
        state: firstAd?.state || country.states[0]?.name || '',
        city: firstAd?.city || country.states[0]?.cities[0]?.name || '',
        village: firstAd?.village || '',
        island: '',
        preferredLanguage: 'en',
        preferredCurrency: country.currency,
        hasStore: Boolean(storeListing),
        storeName: storeListing?.storeName || '',
        storeTagline: storeListing ? `Verified ${country.name} Seller · Cash on Delivery Supported` : '',
        storeCodEnabled: Boolean(storeListing?.codAvailable),
        verificationStatus: firstAd?.sellerVerified || fallback?.verified ? 'verified' : 'unverified',
        subscriptionTier: firstAd?.sellerVerified ? 'pro' : 'free',
        grantedTicks: [
          ...(firstAd?.sellerVerified || fallback?.verified ? ['identity_tick'] : []),
          ...(storeListing ? ['store_tick'] : []),
        ],
        ratingAvg,
        ratingCount: sellerReviews.length,
        completedSales: sellerReviews.length > 0 ? sellerReviews.length + 2 : firstAd?.sellerVerified ? 4 : 0,
      };
      publicProfilesCacheRef.current[userId] = synthesized;
      return synthesized;
    },
    [user, userPublic, adminAllUsers, listings, reviews, effectiveCountryCode]
  );

  const subscribeToUserPresence = useCallback(
    (userId: string, onUpdate: (profile: UserPublic | null) => void): (() => void) => {
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(userId) || userId.startsWith('sample_seller_')) {
        onUpdate(null);
        return () => {};
      }
      const refDoc = doc(db, 'usersPublic', userId);
      const unsub = onSnapshot(
        refDoc,
        (snap) => {
          if (snap.exists()) {
            const prof = snap.data() as UserPublic;
            publicProfilesCacheRef.current[userId] = prof;
            onUpdate(prof);
          } else {
            onUpdate(null);
          }
        },
        () => {
          onUpdate(publicProfilesCacheRef.current[userId] || null);
        }
      );
      return unsub;
    },
    []
  );

  const subscribeUserWallShares = useCallback(
    (userId: string, onUpdate: (shares: WallShare[]) => void): (() => void) => {
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(userId) || userId.startsWith('sample_seller_')) {
        onUpdate([]);
        return () => {};
      }
      const q = query(
        collection(db, 'wallShares'),
        where('userId', '==', userId),
        where('listingPrice', '>=', 0),
        limit(60)
      );
      const unsub = onSnapshot(
        q,
        (snap) => {
          const items = snap.docs.map((d) => d.data() as WallShare);
          items.sort((a, b) => {
            const aSec = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
            const bSec = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
            return bSec - aSec;
          });
          onUpdate(items);
        },
        () => {
          onUpdate([]);
        }
      );
      return unsub;
    },
    []
  );

  // Live online / last-seen presence heartbeat (quota-friendly 90s interval, respecting user privacy)
  const presenceShowOnline = userPublic?.privacySettings?.showOnlineStatus !== false;
  useEffect(() => {
    if (!authReady || !realUser?.uid || !realUser.emailVerified || isImpersonating || !userPublic) {
      return;
    }
    const uid = realUser.uid;
    if (userPublic.uid !== uid) return;

    const writePresence = (online: boolean) => {
      const nextOnline = online && presenceShowOnline;
      void updateDoc(doc(db, 'usersPublic', uid), {
        isOnline: nextOnline,
        ...(presenceShowOnline ? { lastActiveAt: Date.now() } : {}),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    };

    writePresence(typeof document === 'undefined' ? true : document.visibilityState === 'visible');

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        writePresence(true);
      }
    }, 90_000);

    const onVisibility = () => {
      writePresence(document.visibilityState === 'visible');
    };
    const onPageHide = () => {
      writePresence(false);
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [authReady, realUser?.uid, realUser?.emailVerified, isImpersonating, userPublic?.uid, presenceShowOnline]);

  const createNotification = useCallback(
    async (params: {
      userId: string;
      type: NotificationType;
      title: string;
      body: string;
      linkTarget?: string;
    }) => {
      if (!user) return;
      const id = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      try {
        await setDoc(doc(db, 'notifications', id), {
          id,
          userId: params.userId,
          type: params.type,
          title: params.title.slice(0, 100),
          body: params.body.slice(0, 240),
          linkTarget: (params.linkTarget || 'activity').slice(0, 120),
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `notifications/${id}`);
      }
    },
    [user]
  );

  // Real-time Price-Drop Alerts for Saved Listings (deduplicated per listing & price)
  useEffect(() => {
    if (!user || savedListingIds.length === 0 || listings.length === 0) return;

    const DROPS_KEY = 'bikay_notified_drops_v1';
    let notifiedKeys: string[] = [];
    try {
      const raw = window.localStorage.getItem(DROPS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        notifiedKeys = parsed.filter((v): v is string => typeof v === 'string');
      }
    } catch {
      notifiedKeys = [];
    }

    const notifiedSet = new Set(notifiedKeys);
    const savedSet = new Set(savedListingIds);
    const newDrops = listings.filter(
      (item) =>
        savedSet.has(item.id) &&
        item.sellerId !== user.uid &&
        typeof item.previousPrice === 'number' &&
        item.previousPrice > item.price &&
        !notifiedSet.has(`${item.id}_${item.price}`)
    );

    if (newDrops.length === 0) return;

    const updatedKeys = [...notifiedKeys];
    newDrops.forEach((item) => {
      const key = `${item.id}_${item.price}`;
      updatedKeys.push(key);
    });
    try {
      window.localStorage.setItem(DROPS_KEY, JSON.stringify(updatedKeys.slice(-120)));
    } catch {
      // ignore storage quota errors
    }

    newDrops.forEach((item) => {
      const oldFormatted = formatCurrency(item.previousPrice as number, item.currency, currency);
      const newFormatted = formatCurrency(item.price, item.currency, currency);
      const body = `"${item.title.slice(0, 56)}" dropped from ${oldFormatted} to ${newFormatted}.`;
      showToast(`Price drop: ${body}`);
      void createNotification({
        userId: user.uid,
        type: 'price_drop',
        title: 'Saved listing price drop',
        body,
        linkTarget: `listing:${item.id}`,
      });
    });
  }, [user, savedListingIds, listings, currency, createNotification, showToast]);

  const markNotificationRead = useCallback(async (notificationId: string) => {
    try {
      await updateDoc(doc(db, 'notifications', notificationId), {
        read: true,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    try {
      const batch = writeBatch(db);
      unread.forEach((n) => {
        batch.update(doc(db, 'notifications', n.id), { read: true });
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'notifications');
    }
  }, [notifications]);

  const requestPushPermission = useCallback(async (): Promise<boolean> => {
    if (typeof Notification === 'undefined') {
      showToast('Browser notifications are not supported on this device');
      return false;
    }
    const result = await Notification.requestPermission();
    const granted = result === 'granted';
    if (user && userPrivate) {
      try {
        await updateDoc(doc(db, 'usersPrivate', user.uid), {
          pushEnabled: granted,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `usersPrivate/${user.uid}`);
      }
    }
    showToast(granted ? 'Real-time push alerts enabled' : 'Push permission dismissed');
    return granted;
  }, [user, userPrivate, showToast]);

  const seedCatalogToFirestore = useCallback(async (): Promise<number> => {
    if (!isAdmin) return 0;
    const showcase = buildHomeCountryShowcaseListings(effectiveCountryCode);
    const existingSnaps = await Promise.all(
      showcase.map((item) => getDoc(doc(db, 'listings', item.id)))
    );
    const batch = writeBatch(db);
    let count = 0;
    for (let i = 0; i < showcase.length; i += 1) {
      const item = showcase[i];
      const existingSnap = existingSnaps[i];
      const ref = doc(db, 'listings', item.id);
      const basePayload: Record<string, unknown> = {
        id: item.id.slice(0, 128),
        sellerId: item.sellerId.slice(0, 128),
        sellerName: item.sellerName.slice(0, 80),
        sellerVerified: Boolean(item.sellerVerified),
        vertical: item.vertical,
        title: item.title.slice(0, 120),
        description: item.description.slice(0, 1500),
        category: item.category,
        condition: item.condition,
        price: item.price,
        currency: item.currency,
        countryCode: item.countryCode,
        state: item.state.slice(0, 80),
        city: item.city.slice(0, 80),
        village: (item.village || '').slice(0, 80),
        lat: item.lat,
        lng: item.lng,
        imageUrls: (item.imageUrls || []).slice(0, 5),
        status: 'active',
        aiQualitySummary: (item.aiQualitySummary || '').slice(0, 240),
        seoKeywords: (item.seoKeywords || []).slice(0, 8).map((k) => k.slice(0, 40)),
        viewsCount: item.viewsCount || 0,
        updatedAt: serverTimestamp(),
      };
      if (item.listingMode) basePayload.listingMode = item.listingMode;
      if (typeof item.codAvailable === 'boolean') basePayload.codAvailable = item.codAvailable;
      if (item.storeName) basePayload.storeName = item.storeName.slice(0, 80);
      if (item.sellerUsername) basePayload.sellerUsername = item.sellerUsername.slice(0, 32);
      if (typeof item.stockQty === 'number') basePayload.stockQty = item.stockQty;
      if (item.listingIntent) basePayload.listingIntent = item.listingIntent;
      if (typeof item.bedrooms === 'number') basePayload.bedrooms = item.bedrooms;
      if (typeof item.areaSqFt === 'number') basePayload.areaSqFt = item.areaSqFt;
      if (item.makeModel) basePayload.makeModel = item.makeModel.slice(0, 80);
      if (typeof item.modelYear === 'number') basePayload.modelYear = item.modelYear;
      if (typeof item.mileageKm === 'number') basePayload.mileageKm = item.mileageKm;
      if (item.fuelType) basePayload.fuelType = item.fuelType;

      if (existingSnap.exists()) {
        batch.update(ref, basePayload);
      } else {
        batch.set(ref, {
          ...basePayload,
          createdAt: serverTimestamp(),
        });
      }
      count += 1;
    }
    try {
      await batch.commit();
      showToast(`Published ${count} ${homeCountry.name} verified listings across Products, Real Estate & Auto`);
      return count;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'listings');
    }
  }, [isAdmin, effectiveCountryCode, homeCountry.name, showToast]);

  const seedSampleAdsToFirestore = useCallback(async (): Promise<number> => {
    if (!isAdmin) return 0;
    const sampleAds = buildHomeCountryShowcaseAds(effectiveCountryCode);
    const existingSnaps = await Promise.all(
      sampleAds.map((ad) => getDoc(doc(db, 'advertisements', ad.id)))
    );
    const batch = writeBatch(db);
    let count = 0;
    for (let i = 0; i < sampleAds.length; i += 1) {
      const ad = sampleAds[i];
      const existingSnap = existingSnaps[i];
      const ref = doc(db, 'advertisements', ad.id);
      const basePayload: Record<string, unknown> = {
        id: ad.id.slice(0, 128),
        ownerId: (user?.uid || ad.ownerId).slice(0, 128),
        sponsorName: ad.sponsorName.slice(0, 80),
        title: ad.title.slice(0, 100),
        tagline: ad.tagline.slice(0, 220),
        ctaLabel: ad.ctaLabel.slice(0, 32),
        placement: ad.placement,
        targetVertical: ad.targetVertical,
        countryCode: ad.countryCode,
        priority: ad.priority,
        budgetTier: ad.budgetTier,
        status: 'active',
        updatedAt: serverTimestamp(),
      };
      if (ad.targetUrl) basePayload.targetUrl = ad.targetUrl.slice(0, 300);
      if (ad.linkedListingId) basePayload.linkedListingId = ad.linkedListingId.slice(0, 128);
      if (ad.imageUrl) basePayload.imageUrl = ad.imageUrl.slice(0, 500);
      if (ad.videoUrl) basePayload.videoUrl = ad.videoUrl.slice(0, 500);
      if (ad.adFormat) basePayload.adFormat = ad.adFormat;
      if (ad.adSize) basePayload.adSize = ad.adSize;
      if (ad.animationStyle) basePayload.animationStyle = ad.animationStyle;
      if (ad.textHighlights && ad.textHighlights.length > 0) {
        basePayload.textHighlights = ad.textHighlights.slice(0, 5).map((t) => t.slice(0, 80));
      }
      if (ad.accentColor) basePayload.accentColor = ad.accentColor.slice(0, 24);
      if (typeof ad.skipAfterSec === 'number') basePayload.skipAfterSec = ad.skipAfterSec;
      if (ad.spaceId) basePayload.spaceId = ad.spaceId.slice(0, 128);
      if (ad.locationLabel) basePayload.locationLabel = ad.locationLabel.slice(0, 80);

      if (existingSnap.exists()) {
        batch.update(ref, basePayload);
      } else {
        batch.set(ref, {
          ...basePayload,
          createdAt: serverTimestamp(),
        });
      }
      count += 1;
    }
    try {
      await batch.commit();
      showToast(`Published ${count} sponsored campaigns for ${homeCountry.name}`);
      return count;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'advertisements');
    }
  }, [isAdmin, user?.uid, effectiveCountryCode, homeCountry.name, showToast]);

  const seedDefaultAdSpacesToFirestore = useCallback(async (): Promise<number> => {
    if (!isAdmin) return 0;
    const existingSnaps = await Promise.all(
      DEFAULT_AD_SPACES.map((sp) => getDoc(doc(db, 'adSpaces', sp.id)))
    );
    const batch = writeBatch(db);
    let count = 0;
    for (let i = 0; i < DEFAULT_AD_SPACES.length; i += 1) {
      const sp = DEFAULT_AD_SPACES[i];
      const existingSnap = existingSnaps[i];
      const ref = doc(db, 'adSpaces', sp.id);
      const basePayload: Record<string, unknown> = {
        id: sp.id,
        name: sp.name.slice(0, 80),
        pageLocation: sp.pageLocation,
        placement: sp.placement,
        adSize: sp.adSize,
        allowedFormats: sp.allowedFormats.slice(0, 8),
        active: sp.active,
        skipAfterSec: sp.skipAfterSec,
        priority: sp.priority,
        countryCode: sp.countryCode,
        description: (sp.description || '').slice(0, 200),
        updatedAt: serverTimestamp(),
      };
      if (existingSnap.exists()) {
        batch.update(ref, basePayload);
      } else {
        batch.set(ref, { ...basePayload, createdAt: serverTimestamp() });
      }
      count += 1;
    }
    try {
      await batch.commit();
      showToast(`Synced ${count} standard Ad Spaces to Firestore`);
      return count;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'adSpaces');
    }
  }, [isAdmin, showToast]);

  const submitReport = useCallback(
    async (params: {
      targetType: ReportTargetType;
      targetId: string;
      targetTitle: string;
      targetOwnerId?: string;
      reason: string;
      details: string;
      evidenceUrl?: string;
      hideLocally?: boolean;
      blockSellerLocally?: boolean;
    }): Promise<string | null> => {
      if (!user || !user.emailVerified) {
        showToast('Please sign in with Google to submit a safety report');
        return null;
      }
      const cleanTargetId = params.targetId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
      if (!cleanTargetId) return null;
      const reportId = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const payload: Record<string, unknown> = {
        id: reportId,
        reporterId: user.uid,
        reporterName: (userPublic?.displayName || user.displayName || 'Member').slice(0, 80),
        targetType: params.targetType,
        targetId: cleanTargetId,
        targetTitle: params.targetTitle.trim().slice(0, 120) || 'Marketplace Item',
        reason: params.reason.trim().slice(0, 80),
        details: params.details.trim().slice(0, 1000),
        countryCode: effectiveCountryCode,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (params.targetOwnerId && /^[a-zA-Z0-9_-]{1,128}$/.test(params.targetOwnerId)) {
        payload.targetOwnerId = params.targetOwnerId;
      }
      if (params.evidenceUrl?.trim()) {
        payload.evidenceUrl = params.evidenceUrl.trim().slice(0, 500);
      }

      try {
        await setDoc(doc(db, 'reports', reportId), payload);
        if (params.targetType === 'listing' && params.hideLocally !== false) {
          setReportedListingIds((prev) => {
            if (prev.includes(params.targetId)) return prev;
            const next = [params.targetId, ...prev].slice(0, 100);
            try {
              localStorage.setItem('bikay_reported_listings', JSON.stringify(next));
            } catch {
              // ignore
            }
            return next;
          });
        }
        if (params.blockSellerLocally && params.targetOwnerId) {
          setBlockedSellerIds((prev) => {
            if (prev.includes(params.targetOwnerId!)) return prev;
            const next = [params.targetOwnerId!, ...prev].slice(0, 100);
            try {
              localStorage.setItem('bikay_blocked_sellers', JSON.stringify(next));
            } catch {
              // ignore
            }
            return next;
          });
        }
        showToast('Report submitted to Trust & Safety team');
        return reportId;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `reports/${reportId}`);
        return null;
      }
    },
    [user, userPublic?.displayName, effectiveCountryCode, showToast]
  );

  const submitSupportTicket = useCallback(
    async (params: {
      category: SupportCategory;
      subject: string;
      description: string;
      priority: SupportPriority;
      deviceDiagnostics?: string;
      screenshotUrl?: string;
      pageContext?: string;
      relatedId?: string;
    }): Promise<string | null> => {
      if (!user || !user.emailVerified) {
        showToast('Please sign in with Google to open a support ticket');
        return null;
      }
      const ticketId = `sup_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const payload: Record<string, unknown> = {
        id: ticketId,
        userId: user.uid,
        userName: (userPublic?.displayName || user.displayName || 'Member').slice(0, 80),
        category: params.category,
        subject: params.subject.trim().slice(0, 120),
        description: params.description.trim().slice(0, 1500),
        priority: params.priority,
        status: 'open',
        countryCode: effectiveCountryCode,
        lastReplyBy: 'user',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (params.deviceDiagnostics?.trim()) {
        payload.deviceDiagnostics = params.deviceDiagnostics.trim().slice(0, 600);
      }
      if (params.screenshotUrl?.trim()) {
        payload.screenshotUrl = params.screenshotUrl.trim().slice(0, 500);
      }
      if (params.pageContext?.trim()) {
        payload.pageContext = params.pageContext.trim().slice(0, 120);
      }
      if (params.relatedId?.trim()) {
        payload.relatedId = params.relatedId.trim().slice(0, 128);
      }

      try {
        await setDoc(doc(db, 'supportTickets', ticketId), payload);
        showToast(`Support ticket ${ticketId.slice(0, 10)} created — we will reply shortly`);
        return ticketId;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `supportTickets/${ticketId}`);
        return null;
      }
    },
    [user, userPublic?.displayName, effectiveCountryCode, showToast]
  );

  const addSupportReply = useCallback(
    async (params: {
      ticket: SupportTicket;
      message: string;
      screenshotUrl?: string;
    }): Promise<void> => {
      if (!user || !user.emailVerified) return;
      const cleanMsg = params.message.trim().slice(0, 1000);
      if (!cleanMsg) return;

      const replyId = `repmsg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const actingAsSupport = isAdmin && params.ticket.userId !== user.uid;
      const senderRole = actingAsSupport ? 'support' : 'user';
      const replyPayload: Record<string, unknown> = {
        id: replyId,
        ticketId: params.ticket.id,
        senderId: actingAsSupport ? (realUser?.uid || user.uid) : user.uid,
        senderName: actingAsSupport
          ? 'Bikay Support Team'
          : (userPublic?.displayName || user.displayName || 'Member').slice(0, 80),
        senderRole,
        message: cleanMsg,
        createdAt: serverTimestamp(),
      };
      if (params.screenshotUrl?.trim()) {
        replyPayload.screenshotUrl = params.screenshotUrl.trim().slice(0, 500);
      }

      try {
        await setDoc(doc(db, 'supportTickets', params.ticket.id, 'replies', replyId), replyPayload);
        const nextStatus: SupportTicketStatus = actingAsSupport
          ? params.ticket.status === 'resolved' || params.ticket.status === 'closed'
            ? params.ticket.status
            : 'waiting_on_user'
          : params.ticket.status === 'waiting_on_user' || params.ticket.status === 'resolved'
          ? 'in_progress'
          : params.ticket.status;

        await updateDoc(doc(db, 'supportTickets', params.ticket.id), {
          status: nextStatus,
          lastReplyBy: senderRole,
          updatedAt: serverTimestamp(),
        });

        if (actingAsSupport) {
          await createNotification({
            userId: params.ticket.userId,
            type: 'support_reply',
            title: `Support reply: ${params.ticket.subject.slice(0, 48)}`,
            body: cleanMsg.slice(0, 140),
            linkTarget: 'support',
          });
        }
        showToast(actingAsSupport ? 'Support reply sent to user' : 'Reply added to ticket');
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.CREATE,
          `supportTickets/${params.ticket.id}/replies/${replyId}`
        );
      }
    },
    [user, realUser?.uid, userPublic?.displayName, isAdmin, createNotification, showToast]
  );

  const updateSupportTicketStatus = useCallback(
    async (params: {
      ticket: SupportTicket;
      status: SupportTicketStatus;
      resolutionNote?: string;
    }): Promise<void> => {
      if (!user || !user.emailVerified) return;
      const actingAsAdmin = isAdmin;
      const updatePayload: Record<string, unknown> = {
        status: params.status,
        updatedAt: serverTimestamp(),
      };
      if (actingAsAdmin && params.resolutionNote !== undefined) {
        updatePayload.resolutionNote = params.resolutionNote.trim().slice(0, 400);
      }
      try {
        await updateDoc(doc(db, 'supportTickets', params.ticket.id), updatePayload);
        if (actingAsAdmin && params.ticket.userId !== user.uid) {
          await createNotification({
            userId: params.ticket.userId,
            type: 'support_reply',
            title: `Ticket ${params.status.replace(/_/g, ' ')}`,
            body: (
              params.resolutionNote?.trim() ||
              `Your support ticket "${params.ticket.subject}" is now ${params.status.replace(/_/g, ' ')}.`
            ).slice(0, 160),
            linkTarget: 'support',
          });
        }
        showToast(`Ticket marked ${params.status.replace(/_/g, ' ')}`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `supportTickets/${params.ticket.id}`);
      }
    },
    [user, isAdmin, createNotification, showToast]
  );

  const updateReportStatus = useCallback(
    async (params: {
      report: MarketplaceReport;
      status: ReportStatus;
      adminNote?: string;
      hideListingToo?: boolean;
    }): Promise<void> => {
      if (!isAdmin) return;
      try {
        const updatePayload: Record<string, unknown> = {
          status: params.status,
          updatedAt: serverTimestamp(),
        };
        if (params.adminNote !== undefined) {
          updatePayload.adminNote = params.adminNote.trim().slice(0, 300);
        }
        await updateDoc(doc(db, 'reports', params.report.id), updatePayload);

        if (params.hideListingToo && params.report.targetType === 'listing') {
          try {
            await updateDoc(doc(db, 'listings', params.report.targetId), {
              status: 'rejected',
              moderationNote: (
                params.adminNote?.trim() || `Removed following safety review (${params.report.reason})`
              ).slice(0, 300),
              updatedAt: serverTimestamp(),
            });
          } catch {
            // Listing may be a showcase sample not yet in Firestore
          }
        }

        await createNotification({
          userId: params.report.reporterId,
          type: 'report_update',
          title: `Report Update: ${params.report.targetTitle.slice(0, 44)}`,
          body: (
            params.adminNote?.trim() ||
            `Safety review status updated to ${params.status.replace(/_/g, ' ')}.`
          ).slice(0, 160),
          linkTarget: 'support',
        });
        showToast(`Report marked ${params.status.replace(/_/g, ' ')}`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `reports/${params.report.id}`);
      }
    },
    [isAdmin, createNotification, showToast]
  );

  const seedDefaultTicksToFirestore = useCallback(async (): Promise<number> => {
    if (!isAdmin) return 0;
    const batch = writeBatch(db);
    let count = 0;
    DEFAULT_TICK_DEFINITIONS.forEach((tk) => {
      batch.set(doc(db, 'tickDefinitions', tk.id), {
        ...tk,
        updatedAt: serverTimestamp(),
      });
      count += 1;
    });
    try {
      await batch.commit();
      showToast(`Synced ${count} verification ticks & team badges`);
      return count;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'tickDefinitions');
    }
  }, [isAdmin, showToast]);

  const seedDefaultPlansToFirestore = useCallback(async (): Promise<number> => {
    if (!isAdmin) return 0;
    const batch = writeBatch(db);
    let count = 0;
    DEFAULT_SUBSCRIPTION_PLANS.forEach((pl) => {
      batch.set(doc(db, 'subscriptionPlans', pl.id), {
        ...pl,
        updatedAt: serverTimestamp(),
      });
      count += 1;
    });
    try {
      await batch.commit();
      showToast(`Synced ${count} membership plans & quotas`);
      return count;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'subscriptionPlans');
    }
  }, [isAdmin, showToast]);

  const saveSiteTheme = useCallback(
    async (rawNext: SiteThemeConfig) => {
      if (!isAdmin) {
        showToast('Only administrators can publish global template changes');
        return;
      }
      const next = normalizeSiteTheme(rawNext);
      const validHex = (val: string, fallback: string) =>
        /^#[0-9A-Fa-f]{6}$/.test(val.trim()) ? val.trim() : fallback;

      const payload: Record<string, unknown> = {
        id: 'active_theme',
        templateId: next.templateId,
        templateName: (next.templateName || 'Custom Template').trim().slice(0, 60),
        brandName: (next.brandName || 'Bikay').trim().slice(0, 40) || 'Bikay',
        showHeroVisual: Boolean(next.showHeroVisual),
        primaryColor: validHex(next.primaryColor, '#0D4A47'),
        accentColor: validHex(next.accentColor, '#FF5A36'),
        canvasBgLight: validHex(next.canvasBgLight, '#F6F8F7'),
        surfaceBgLight: validHex(next.surfaceBgLight, '#FFFFFF'),
        canvasBgDark: validHex(next.canvasBgDark, '#091110'),
        surfaceBgDark: validHex(next.surfaceBgDark, '#121C1B'),
        fontPairing: next.fontPairing,
        radiusStyle: next.radiusStyle,
        surfaceStyle: next.surfaceStyle,
        heroLayout: next.heroLayout,
        cardStyle: next.cardStyle,
        gridDensity: next.gridDensity,
        deviceOptimization: next.deviceOptimization,
        fontScale: next.fontScale,
        motionLevel: next.motionLevel,
        iconPack: next.iconPack,
        navMenuStyle: next.navMenuStyle || 'clean_text',
        iconTileStyle: next.iconTileStyle || 'soft_tint',
        showCategoryIconBar: Boolean(next.showCategoryIconBar ?? true),
        rtlDirection: next.rtlDirection || 'auto',
        highContrastMode: Boolean(next.highContrastMode),
        iconMap: next.iconMap,
        tvSafeOverscan: Boolean(next.tvSafeOverscan),
        active: true,
        updatedAt: serverTimestamp(),
      };
      if (next.heroTitleOverride?.trim()) {
        payload.heroTitleOverride = next.heroTitleOverride.trim().slice(0, 120);
      }
      if (next.heroSubtitleOverride?.trim()) {
        payload.heroSubtitleOverride = next.heroSubtitleOverride.trim().slice(0, 240);
      }
      if (next.heroImageUrl?.trim()) {
        payload.heroImageUrl = next.heroImageUrl.trim().slice(0, 500);
      }
      if (realUser?.uid || user?.uid) {
        payload.updatedBy = (realUser?.uid || user?.uid || '').slice(0, 128);
      }

      try {
        await setDoc(doc(db, 'siteSettings', 'active_theme'), payload);
        setSiteTheme(next);
        showToast(`Published "${next.templateName}" template across all devices`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'siteSettings/active_theme');
      }
    },
    [isAdmin, realUser?.uid, user?.uid, showToast]
  );

  const resetSiteThemeToPreset = useCallback(
    async (templateId: SiteTemplateId) => {
      const preset = getSiteTemplatePreset(templateId);
      const next: SiteThemeConfig = {
        ...preset.config,
        id: 'active_theme',
        active: true,
      };
      await saveSiteTheme(next);
    },
    [saveSiteTheme]
  );

  const profileClaims = useMemo(
    () => (isAdmin ? adminProfileClaims : myProfileClaims),
    [isAdmin, adminProfileClaims, myProfileClaims]
  );

  const fetchFeedPreview = useCallback(
    async (params: {
      providerType: Exclude<FeedProviderType, 'csv_manual'>;
      feedUrl?: string;
      countryCode: string;
      state?: string;
      city?: string;
      defaultCurrency: CurrencyCode;
      targetVertical: MarketplaceVertical;
      defaultCategory: ListingCategory;
      maxItems?: number;
    }): Promise<{ items: FeedPreviewItem[]; sourceTitle?: string; totalFetched?: number }> => {
      if (!realUser || !realUser.emailVerified) {
        throw new Error('Please sign in with a verified Admin account.');
      }
      if (!isSuperAdmin && !hasTeamPermission('feed_import') && !hasTeamPermission('catalog')) {
        throw new Error('Feed Importer permission is required.');
      }
      const token = await realUser.getIdToken();
      const response = await fetch('/api/admin/feeds/fetch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(params),
      });
      const json = (await response.json().catch(() => ({}))) as {
        error?: string;
        items?: FeedPreviewItem[];
        sourceTitle?: string;
        totalFetched?: number;
      };
      if (!response.ok) {
        throw new Error(json.error || `Feed request failed (${response.status})`);
      }
      return {
        items: Array.isArray(json.items) ? json.items : [],
        sourceTitle: json.sourceTitle,
        totalFetched: json.totalFetched,
      };
    },
    [realUser, isSuperAdmin, hasTeamPermission]
  );

  const createUnclaimedDirectoryProfile = useCallback(
    async (params: {
      displayName: string;
      storeName?: string;
      storeTagline?: string;
      bio?: string;
      countryCode: string;
      state?: string;
      city?: string;
      sourceLabel?: string;
      sourceUrl?: string;
      contactHint?: string;
      hasStore?: boolean;
    }): Promise<UserPublic | null> => {
      if (!realUser || !realUser.emailVerified || (!isSuperAdmin && !hasTeamPermission('feed_import'))) {
        showToast('Feed Importer permission required to create directory profiles.');
        return null;
      }
      const cleanName = params.displayName.trim().slice(0, 80);
      if (cleanName.length < 2) {
        showToast('Profile / business name must be at least 2 characters.');
        return null;
      }
      const slug =
        cleanName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 36) || 'partner';
      const dirId = `dir_${slug}_${Math.random().toString(36).slice(2, 6)}`;
      const countryObj = getWorldCountry((params.countryCode || effectiveCountryCode).toUpperCase());
      const stateObj =
        countryObj.states.find((s) => s.name === params.state) || countryObj.states[0];
      const cityObj =
        stateObj.cities.find((c) => c.name === params.city) || stateObj.cities[0];

      const hasStore = Boolean(params.hasStore ?? (params.storeName?.trim() || cleanName));
      const cleanStoreName = hasStore ? (params.storeName?.trim() || cleanName).slice(0, 80) : '';
      const payload: Record<string, unknown> = {
        uid: dirId,
        displayName: cleanName,
        bio: (
          params.bio?.trim() ||
          `Directory listing imported from ${params.sourceLabel?.trim() || 'authorized partner feed'}. Business owner can claim this profile anytime.`
        ).slice(0, 320),
        countryCode: countryObj.code,
        countryLocked: true,
        state: (params.state?.trim() || stateObj.name).slice(0, 80),
        city: (params.city?.trim() || cityObj.name).slice(0, 80),
        preferredLanguage: language,
        preferredCurrency: countryObj.currency,
        hasStore,
        storeName: cleanStoreName,
        storeTagline: (
          params.storeTagline?.trim() ||
          `Official Partner Directory · Unclaimed Business Profile`
        ).slice(0, 160),
        storeCodEnabled: false,
        verificationStatus: 'unverified',
        isUnclaimedProfile: true,
        claimStatus: 'unclaimed',
        claimSourceLabel: (params.sourceLabel?.trim() || 'Authorized Partner Feed').slice(0, 80),
        addedByAdminUid: realUser.uid,
        ratingAvg: 0,
        ratingCount: 0,
        completedSales: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (params.sourceUrl?.trim()) {
        payload.claimSourceUrl = params.sourceUrl.trim().slice(0, 300);
      }
      if (params.contactHint?.trim()) {
        payload.claimContactHint = params.contactHint.trim().slice(0, 160);
      }
      try {
        await setDoc(doc(db, 'usersPublic', dirId), payload);
        void logAdminAction({
          action: 'feed_sync',
          targetType: 'user',
          targetId: dirId,
          countryCode: countryObj.code,
          summary: `Created unclaimed directory profile "${cleanName}" (${dirId})`,
        });
        showToast(`Created unclaimed directory profile "${cleanName}"`);
        return {
          ...(payload as unknown as UserPublic),
          uid: dirId,
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `usersPublic/${dirId}`);
        return null;
      }
    },
    [realUser, isSuperAdmin, hasTeamPermission, effectiveCountryCode, language, logAdminAction, showToast]
  );

  const saveFeedSource = useCallback(
    async (params: {
      id?: string;
      name: string;
      providerType: FeedProviderType;
      feedUrl: string;
      targetVertical: MarketplaceVertical;
      defaultCategory: ListingCategory;
      countryCode: string;
      state: string;
      city: string;
      defaultCurrency: CurrencyCode;
      targetSellerId: string;
      targetSellerName: string;
      syncIntervalHours: number;
      autoApprove: boolean;
      active: boolean;
    }): Promise<string | null> => {
      if (!realUser || !realUser.emailVerified || (!isSuperAdmin && !hasTeamPermission('feed_import'))) {
        showToast('Feed Importer permission required.');
        return null;
      }
      const cleanId =
        params.id && BLUEPRINT_LIMITS.ID_PATTERN.test(params.id)
          ? params.id
          : `feed_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const countryObj = getWorldCountry((params.countryCode || effectiveCountryCode).toUpperCase());
      const stateName = (params.state?.trim() || countryObj.states[0]?.name || 'Default').slice(0, 80);
      const cityName = (params.city?.trim() || countryObj.states[0]?.cities[0]?.name || 'Main').slice(0, 80);
      const validCurrency = CURRENCIES.includes(params.defaultCurrency)
        ? params.defaultCurrency
        : countryObj.currency;
      const validVertical: MarketplaceVertical =
        params.targetVertical === 'real_estate' || params.targetVertical === 'auto'
          ? params.targetVertical
          : 'products';
      const validCat = LISTING_CATEGORIES.includes(params.defaultCategory)
        ? params.defaultCategory
        : getCategoriesForVertical(validVertical)[0];

      const basePayload: Record<string, unknown> = {
        id: cleanId,
        name: (params.name.trim() || 'Authorized Feed').slice(0, 80),
        providerType: params.providerType,
        feedUrl: (params.feedUrl || '').trim().slice(0, 500),
        targetVertical: validVertical,
        defaultCategory: validCat,
        countryCode: countryObj.code,
        state: stateName,
        city: cityName,
        defaultCurrency: validCurrency,
        targetSellerId: params.targetSellerId.trim().slice(0, 128),
        targetSellerName: (params.targetSellerName.trim() || 'Bikay Directory').slice(0, 80),
        syncIntervalHours: Math.max(1, Math.min(720, Math.round(params.syncIntervalHours || 24))),
        autoApprove: Boolean(params.autoApprove),
        active: Boolean(params.active),
        createdByUid: realUser.uid,
        updatedAt: serverTimestamp(),
      };

      try {
        const ref = doc(db, 'feedSources', cleanId);
        const existingSnap = await getDoc(ref);
        if (existingSnap.exists()) {
          const existingData = existingSnap.data() as FeedSource;
          await updateDoc(ref, {
            ...basePayload,
            createdByUid: existingData.createdByUid || realUser.uid,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ...basePayload,
            createdAt: serverTimestamp(),
          });
        }
        showToast(`Saved feed connector "${String(basePayload.name)}"`);
        return cleanId;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `feedSources/${cleanId}`);
        return null;
      }
    },
    [realUser, isSuperAdmin, hasTeamPermission, effectiveCountryCode, showToast]
  );

  const deleteFeedSource = useCallback(
    async (feedId: string) => {
      if (!realUser || (!isSuperAdmin && !hasTeamPermission('feed_import'))) return;
      try {
        await deleteDoc(doc(db, 'feedSources', feedId));
        showToast('Removed feed source');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `feedSources/${feedId}`);
      }
    },
    [realUser, isSuperAdmin, hasTeamPermission, showToast]
  );

  const importFeedItemsToListings = useCallback(
    async (params: {
      feedId?: string;
      feedName: string;
      items: FeedPreviewItem[];
      targetSellerId: string;
      targetSellerName: string;
      targetSellerUsername?: string;
      targetSellerVerified?: boolean;
      autoApprove: boolean;
    }): Promise<{ createdCount: number; updatedCount: number; skippedCount: number }> => {
      if (!realUser || !realUser.emailVerified || (!isSuperAdmin && !hasTeamPermission('feed_import'))) {
        showToast('Feed Importer permission required.');
        return { createdCount: 0, updatedCount: 0, skippedCount: params.items.length };
      }
      if (!params.targetSellerId || !BLUEPRINT_LIMITS.ID_PATTERN.test(params.targetSellerId)) {
        showToast('Select or create a valid Target Seller / Unclaimed Directory Profile.');
        return { createdCount: 0, updatedCount: 0, skippedCount: params.items.length };
      }
      if (params.items.length === 0) {
        return { createdCount: 0, updatedCount: 0, skippedCount: 0 };
      }

      const cleanFeedName = (params.feedName.trim() || 'Authorized Feed').slice(0, 80);
      const feedSlug =
        (params.feedId || cleanFeedName)
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 28) || 'src';

      const makeDeterministicId = (extId: string, idx: number): string => {
        const cleanExt =
          extId
            .trim()
            .replace(/[^a-zA-Z0-9_-]+/g, '_')
            .replace(/^_+|_+$/g, '') || `item_${idx}`;
        const raw = `feed_${feedSlug}_${cleanExt}`;
        if (raw.length <= 120) return raw;
        let hash = 0;
        for (let i = 0; i < raw.length; i += 1) {
          hash = (hash * 31 + raw.charCodeAt(i)) | 0;
        }
        return `${raw.slice(0, 108)}_${Math.abs(hash).toString(36)}`;
      };

      const targetItems = params.items.slice(0, 150);
      const docIds = targetItems.map((it, idx) => makeDeterministicId(it.externalId, idx));
      const existingSnaps = await Promise.all(
        docIds.map((id) => getDoc(doc(db, 'listings', id)).catch(() => null))
      );

      const nowMs = Date.now();
      const expiresAtMs = nowMs + 30 * 24 * 60 * 60 * 1000;
      let createdCount = 0;
      let updatedCount = 0;
      let skippedCount = 0;

      const ops: {
        ref: DocumentReference;
        mode: 'set' | 'update';
        payload: Record<string, unknown>;
      }[] = [];

      for (let i = 0; i < targetItems.length; i += 1) {
        const item = targetItems[i];
        const listingId = docIds[i];
        const snap = existingSnaps[i];
        const existingData = snap?.exists() ? (snap.data() as Listing) : null;

        const cleanTitle = (item.title || '').trim().slice(0, 120);
        if (cleanTitle.length < 3) {
          skippedCount += 1;
          continue;
        }
        let cleanDesc = (item.description || '').trim().slice(0, 1500);
        if (cleanDesc.length < 10) {
          cleanDesc = `${cleanTitle} — verified listing via ${cleanFeedName}.`.slice(0, 1500);
        }

        const countryObj = getWorldCountry((item.countryCode || effectiveCountryCode).toUpperCase());
        const stateObj =
          countryObj.states.find((s) => s.name === item.state) || countryObj.states[0];
        const cityObj =
          stateObj.cities.find((c) => c.name === item.city) || stateObj.cities[0];

        const safeCategory: ListingCategory = LISTING_CATEGORIES.includes(item.category)
          ? item.category
          : getCategoriesForVertical(item.vertical || 'products')[0];
        const safeCurrency: CurrencyCode = CURRENCIES.includes(item.currency)
          ? item.currency
          : countryObj.currency;
        const safeCondition: ListingCondition = (
          ['New', 'Like New', 'Good', 'Fair'].includes(item.condition) ? item.condition : 'Good'
        ) as ListingCondition;
        const safeMode: ListingMode =
          item.listingMode === 'store_product' ? 'store_product' : 'classified_ad';
        const safePrice =
          typeof item.price === 'number' && Number.isFinite(item.price) && item.price > 0
            ? Math.min(100000000000, Math.round(item.price * 100) / 100)
            : 1;
        const safeImages = (Array.isArray(item.imageUrls) ? item.imageUrls : [])
          .filter((u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim()) && u.trim().length <= 500)
          .slice(0, 5);

        const latJitter = ((i % 7) - 3) * 0.008;
        const lngJitter = (((i * 3) % 7) - 3) * 0.008;
        const ref = doc(db, 'listings', listingId);

        if (existingData) {
          const updatePayload: Record<string, unknown> = {
            title: cleanTitle,
            description: cleanDesc,
            category: safeCategory,
            condition: safeCondition,
            price: safePrice,
            currency: safeCurrency,
            state: (item.state?.trim() || stateObj.name).slice(0, 80),
            city: (item.city?.trim() || cityObj.name).slice(0, 80),
            imageUrls: safeImages.length > 0 ? safeImages : existingData.imageUrls || [],
            status: params.autoApprove ? 'active' : existingData.status,
            lastSyncedAt: nowMs,
            expiresAt: expiresAtMs,
            sourceFeedName: cleanFeedName,
            updatedAt: serverTimestamp(),
          };
          if (item.sourceUrl?.trim()) {
            updatePayload.sourceUrl = item.sourceUrl.trim().slice(0, 300);
          }
          if (existingData.price > safePrice) {
            updatePayload.previousPrice = existingData.price;
          }
          if (item.makeModel?.trim()) {
            updatePayload.makeModel = item.makeModel.trim().slice(0, 80);
          }
          if (item.modelYear && item.modelYear >= 1900 && item.modelYear <= 2035) {
            updatePayload.modelYear = item.modelYear;
          }
          ops.push({ ref, mode: 'update', payload: updatePayload });
          updatedCount += 1;
        } else {
          const createPayload: Record<string, unknown> = {
            id: listingId,
            sellerId: params.targetSellerId,
            sellerName: (params.targetSellerName.trim() || 'Bikay Directory').slice(0, 80),
            sellerVerified: Boolean(params.targetSellerVerified),
            vertical: item.vertical || 'products',
            listingMode: safeMode,
            title: cleanTitle,
            description: cleanDesc,
            category: safeCategory,
            condition: safeCondition,
            price: safePrice,
            currency: safeCurrency,
            countryCode: countryObj.code,
            state: (item.state?.trim() || stateObj.name).slice(0, 80),
            city: (item.city?.trim() || cityObj.name).slice(0, 80),
            lat: Number((cityObj.lat + latJitter).toFixed(5)),
            lng: Number((cityObj.lng + lngJitter).toFixed(5)),
            imageUrls: safeImages,
            status: params.autoApprove ? 'active' : 'pending_verification',
            viewsCount: 0,
            sourceFeedName: cleanFeedName,
            externalSourceId: (item.externalId || listingId).slice(0, 128),
            lastSyncedAt: nowMs,
            expiresAt: expiresAtMs,
            addedByAdminUid: realUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (params.targetSellerUsername?.trim()) {
            createPayload.sellerUsername = params.targetSellerUsername.trim().slice(0, 32);
          }
          if (params.feedId) {
            createPayload.sourceFeedId = params.feedId.slice(0, 128);
          }
          if (item.sourceUrl?.trim()) {
            createPayload.sourceUrl = item.sourceUrl.trim().slice(0, 300);
          }
          if (item.subcategory?.trim()) {
            createPayload.subcategory = item.subcategory.trim().slice(0, 64);
          }
          if (item.listingIntent) {
            createPayload.listingIntent = item.listingIntent;
          }
          if (item.makeModel?.trim()) {
            createPayload.makeModel = item.makeModel.trim().slice(0, 80);
          }
          if (item.modelYear && item.modelYear >= 1900 && item.modelYear <= 2035) {
            createPayload.modelYear = item.modelYear;
          }
          ops.push({ ref, mode: 'set', payload: createPayload });
          createdCount += 1;
        }
      }

      try {
        const CHUNK_SIZE = 400;
        for (let offset = 0; offset < ops.length; offset += CHUNK_SIZE) {
          const chunk = ops.slice(offset, offset + CHUNK_SIZE);
          const batch = writeBatch(db);
          chunk.forEach((op) => {
            if (op.mode === 'set') {
              batch.set(op.ref, op.payload);
            } else {
              batch.update(op.ref, op.payload);
            }
          });
          await batch.commit();
        }

        if (params.feedId) {
          try {
            await updateDoc(doc(db, 'feedSources', params.feedId), {
              lastSyncedAt: nowMs,
              lastImportedCount: createdCount + updatedCount,
              lastStatusMessage: `Synced ${createdCount} new, ${updatedCount} refreshed`.slice(0, 240),
              updatedAt: serverTimestamp(),
            });
          } catch {
            // Feed might not be saved as a recurring source
          }
        }

        void logAdminAction({
          action: 'feed_sync',
          targetType: 'feed',
          targetId: params.feedId || cleanFeedName,
          summary: `Imported "${cleanFeedName}": ${createdCount} created, ${updatedCount} updated (${skippedCount} skipped)`,
        });
        showToast(`Synced feed "${cleanFeedName}": ${createdCount} added, ${updatedCount} updated`);
        return { createdCount, updatedCount, skippedCount };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'listings');
        return { createdCount: 0, updatedCount: 0, skippedCount: params.items.length };
      }
    },
    [realUser, isSuperAdmin, hasTeamPermission, effectiveCountryCode, logAdminAction, showToast]
  );

  const submitProfileClaim = useCallback(
    async (params: {
      targetProfile: UserPublic;
      businessPhone: string;
      websiteOrSocialProof?: string;
      note: string;
    }): Promise<string | null> => {
      if (!realUser || !realUser.emailVerified) {
        showToast('Please sign in with a verified email account to claim this profile.');
        return null;
      }
      if (!params.targetProfile.isUnclaimedProfile || params.targetProfile.claimStatus === 'claimed') {
        showToast('This profile has already been claimed.');
        return null;
      }
      if (params.targetProfile.uid === realUser.uid) {
        showToast('You already own this profile.');
        return null;
      }
      const cleanPhone = params.businessPhone.trim().slice(0, 32);
      const cleanNote = params.note.trim().slice(0, 400);
      if (cleanPhone.length < 4) {
        showToast('Please enter a valid business phone or WhatsApp number.');
        return null;
      }
      if (cleanNote.length < 4) {
        showToast('Please add brief verification details (min 4 characters).');
        return null;
      }
      const alreadyPending = myProfileClaims.some(
        (c) => c.targetProfileId === params.targetProfile.uid && c.status === 'pending'
      );
      if (alreadyPending) {
        showToast('Your claim request for this profile is already under admin review.');
        return null;
      }

      const claimId = `claim_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const payload: Record<string, unknown> = {
        id: claimId,
        targetProfileId: params.targetProfile.uid,
        targetProfileName: (params.targetProfile.storeName || params.targetProfile.displayName || 'Business Profile').slice(0, 80),
        claimantUid: realUser.uid,
        claimantName: (userPublic?.displayName || realUser.displayName || 'Bikay Member').slice(0, 80),
        claimantEmail: (realUser.email || 'member@bikay.app').slice(0, 160),
        businessPhone: cleanPhone,
        note: cleanNote,
        countryCode: (params.targetProfile.countryCode || effectiveCountryCode).toUpperCase().slice(0, 2),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (params.websiteOrSocialProof?.trim()) {
        payload.websiteOrSocialProof = params.websiteOrSocialProof.trim().slice(0, 300);
      }

      try {
        await setDoc(doc(db, 'profileClaims', claimId), payload);
        showToast('Ownership claim submitted! Admins will verify & transfer listings.');
        return claimId;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `profileClaims/${claimId}`);
        return null;
      }
    },
    [realUser, userPublic?.displayName, myProfileClaims, effectiveCountryCode, showToast]
  );

  const resolveProfileClaim = useCallback(
    async (params: {
      claim: ProfileClaimRequest;
      decision: 'approved' | 'rejected';
      reviewNote?: string;
    }): Promise<boolean> => {
      if (!realUser || !realUser.emailVerified || (!isSuperAdmin && !hasTeamPermission('feed_import'))) {
        showToast('Feed Importer & Claims permission required.');
        return false;
      }
      const { claim, decision } = params;
      const cleanReviewNote = (
        params.reviewNote?.trim() ||
        (decision === 'approved'
          ? 'Verified owner proof. Profile & listings transferred.'
          : 'Could not verify business ownership from provided details.')
      ).slice(0, 240);

      try {
        if (decision === 'rejected') {
          await updateDoc(doc(db, 'profileClaims', claim.id), {
            status: 'rejected',
            reviewedByUid: realUser.uid,
            reviewNote: cleanReviewNote,
            updatedAt: serverTimestamp(),
          });
          await createNotification({
            userId: claim.claimantUid,
            type: 'verification_update',
            title: 'Profile claim not approved',
            body: `${claim.targetProfileName}: ${cleanReviewNote}`.slice(0, 240),
          });
          void logAdminAction({
            action: 'profile_claim',
            targetType: 'claim',
            targetId: claim.id,
            countryCode: claim.countryCode,
            summary: `Rejected claim for ${claim.targetProfileName} by ${claim.claimantName}`,
          });
          showToast(`Rejected claim for ${claim.targetProfileName}`);
          return true;
        }

        // Approved: fetch target listings & claimant public profile
        const [listingsSnap, targetUserSnap, claimantUserSnap] = await Promise.all([
          getDocs(query(collection(db, 'listings'), where('sellerId', '==', claim.targetProfileId), limit(200))),
          getDoc(doc(db, 'usersPublic', claim.targetProfileId)),
          getDoc(doc(db, 'usersPublic', claim.claimantUid)),
        ]);

        const targetPub = targetUserSnap.exists() ? (targetUserSnap.data() as UserPublic) : null;
        const claimantPub = claimantUserSnap.exists() ? (claimantUserSnap.data() as UserPublic) : null;
        const claimantName = (claimantPub?.displayName || claim.claimantName || 'Verified Owner').slice(0, 80);
        const claimantUsername = claimantPub?.username?.trim().slice(0, 32) || '';
        const claimantVerified = claimantPub?.verificationStatus === 'verified';

        // Transfer all listings in batches (preserving isUnclaimedProfile == true during transfer)
        const listingDocs = listingsSnap.docs;
        const CHUNK_SIZE = 400;
        for (let offset = 0; offset < listingDocs.length; offset += CHUNK_SIZE) {
          const chunk = listingDocs.slice(offset, offset + CHUNK_SIZE);
          const batch = writeBatch(db);
          chunk.forEach((d) => {
            const patch: Record<string, unknown> = {
              sellerId: claim.claimantUid,
              sellerName: claimantName,
              sellerVerified: claimantVerified,
              updatedAt: serverTimestamp(),
            };
            if (claimantUsername) {
              patch.sellerUsername = claimantUsername;
            }
            batch.update(d.ref, patch);
          });
          await batch.commit();
        }

        // Mark directory stub claimed & update claim record
        const metaBatch = writeBatch(db);
        if (targetUserSnap.exists()) {
          metaBatch.update(doc(db, 'usersPublic', claim.targetProfileId), {
            claimStatus: 'claimed',
            claimedByUid: claim.claimantUid,
            updatedAt: serverTimestamp(),
          });
        }
        metaBatch.update(doc(db, 'profileClaims', claim.id), {
          status: 'approved',
          reviewedByUid: realUser.uid,
          reviewNote: cleanReviewNote,
          transferredListingCount: listingDocs.length,
          updatedAt: serverTimestamp(),
        });
        await metaBatch.commit();

        // Optionally copy store identity to claimant if they didn't have a store configured yet
        if (claimantUserSnap.exists() && targetPub?.hasStore && targetPub?.storeName && !claimantPub?.hasStore) {
          try {
            await updateDoc(doc(db, 'usersPublic', claim.claimantUid), {
              hasStore: true,
              storeName: targetPub.storeName.slice(0, 80),
              storeTagline: (targetPub.storeTagline || 'Official Storefront on Bikay').slice(0, 160),
              updatedAt: serverTimestamp(),
            });
          } catch {
            // Non-blocking if claimant is an admin doc
          }
        }

        await createNotification({
          userId: claim.claimantUid,
          type: 'verification_update',
          title: 'Profile & listings claimed!',
          body: `Your ownership claim for "${claim.targetProfileName}" was approved (${listingDocs.length} listing(s) transferred).`.slice(0, 240),
        });

        void logAdminAction({
          action: 'profile_claim',
          targetType: 'claim',
          targetId: claim.id,
          countryCode: claim.countryCode,
          summary: `Approved claim for ${claim.targetProfileName} -> transferred ${listingDocs.length} listing(s) to ${claimantName}`,
        });
        showToast(`Approved claim & transferred ${listingDocs.length} listing(s) to ${claimantName}`);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `profileClaims/${claim.id}`);
        return false;
      }
    },
    [realUser, isSuperAdmin, hasTeamPermission, createNotification, logAdminAction, showToast]
  );

  // Merge country-scoped shops & user's own shops
  const shops = useMemo<Shop[]>(() => {
    const map = new Map<string, Shop>();
    [...countryDbShops, ...myShops].forEach((s) => {
      if (s?.id) map.set(s.id, s);
    });
    return Array.from(map.values());
  }, [countryDbShops, myShops]);

  // Merge public bounded socialConnections & current user's live socialConnections
  const socialConnections = useMemo<SocialConnection[]>(() => {
    const map = new Map<string, SocialConnection>();
    dbSocialConnections.forEach((c) => {
      if (c?.id) map.set(c.id, c);
    });
    myDbSocialConnections.forEach((c) => {
      if (c?.id) map.set(c.id, c);
    });
    return Array.from(map.values());
  }, [dbSocialConnections, myDbSocialConnections]);

  const listingEngagements = useMemo<ListingEngagement[]>(() => {
    return dbListingEngagements;
  }, [dbListingEngagements]);

  const createOrUpdateShop = useCallback(
    async (input: {
      id?: string;
      shopName: string;
      shopUsername: string;
      tagline?: string;
      description?: string;
      category?: string;
      primaryCategoryId?: string;
      approvedCategoryIds?: string[];
      shopTypeId?: string;
      logoUrl?: string;
      coverUrl?: string;
      state?: string;
      city?: string;
      village?: string;
      codEnabled: boolean;
      localDeliveryFee?: number;
      nationalDeliveryFee?: number;
      buyLink?: string;
      whatsappOrPhone?: string;
      active?: boolean;
    }): Promise<Shop | null> => {
      if (!user || !user.emailVerified || !userPublic) {
        openAuthModal('login');
        showToast('Sign in to register or update a Shop');
        return null;
      }
      const isEditing = Boolean(input.id);
      if (!isEditing && !isAdmin && !isFeatureEnabled('shop_registration_multi')) {
        showToast('New Shop registration is currently disabled by Admin.');
        return null;
      }
      if (!isEditing && !usageQuota.canCreateShop) {
        showToast(
          `Your ${effectivePlan.name} plan allows up to ${usageQuota.maxShops} shop${
            usageQuota.maxShops === 1 ? '' : 's'
          }. Upgrade to Pro (5 shops) or Gold (10 shops)!`
        );
        return null;
      }

      const cleanName = input.shopName.trim().slice(0, 80);
      const cleanHandle = input.shopUsername
        .trim()
        .toLowerCase()
        .replace(/^@+/, '')
        .replace(/[^a-z0-9_]/g, '');

      if (cleanName.length < 2) {
        showToast('Shop Name must be at least 2 characters');
        return null;
      }
      if (!/^[a-z0-9_]{3,32}$/.test(cleanHandle)) {
        showToast('Shop username must be 3–32 lowercase letters, numbers, or underscores');
        return null;
      }

      const availability = await checkUsernameAvailabilityRemote(
        cleanHandle,
        user.uid,
        'shop',
        input.id
      );
      if (!availability.available) {
        showToast(availability.reason || `Shop @${cleanHandle} is not available`);
        return null;
      }

      const shopId =
        input.id || `shop_${user.uid.slice(0, 12)}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
      const existingShop = isEditing ? myShops.find((s) => s.id === shopId) : undefined;
      const cleanBuyLink = (input.buyLink || '').trim().slice(0, 500);
      if (cleanBuyLink && !/^https?:\/\//i.test(cleanBuyLink)) {
        showToast('Shop Buy Link must start with https:// or http://');
        return null;
      }

      const payload: Record<string, unknown> = {
        id: shopId,
        ownerId: existingShop?.ownerId || user.uid,
        ownerName: (userPublic.displayName || user.displayName || 'Bikay Merchant').slice(0, 80),
        shopName: cleanName,
        shopUsername: cleanHandle,
        countryCode: existingShop?.countryCode || userPublic.countryCode,
        codEnabled: Boolean(input.codEnabled),
        active: input.active !== undefined ? Boolean(input.active) : true,
        verified:
          existingShop?.verified ??
          (userPublic.verificationStatus === 'verified' && isAdmin ? true : false),
        updatedAt: serverTimestamp(),
      };
      if (!isEditing) {
        payload.createdAt = serverTimestamp();
      } else if (existingShop?.createdAt) {
        payload.createdAt = existingShop.createdAt;
      } else {
        payload.createdAt = serverTimestamp();
      }

      if (userPublic.username) payload.ownerUsername = userPublic.username.slice(0, 32);
      if (input.tagline?.trim()) payload.tagline = input.tagline.trim().slice(0, 160);
      if (input.description?.trim()) payload.description = input.description.trim().slice(0, 1500);
      if (input.category?.trim()) {
        payload.category = input.category.trim().slice(0, 64);
      }
      if (input.primaryCategoryId?.trim()) {
        payload.primaryCategoryId = input.primaryCategoryId.trim().slice(0, 64);
      } else if (existingShop?.primaryCategoryId) {
        payload.primaryCategoryId = existingShop.primaryCategoryId;
      }
      if (Array.isArray(input.approvedCategoryIds) && input.approvedCategoryIds.length > 0) {
        payload.approvedCategoryIds = input.approvedCategoryIds
          .map((id) => String(id).trim().slice(0, 64))
          .filter(Boolean)
          .slice(0, 12);
      }
      if (input.shopTypeId?.trim()) {
        payload.shopTypeId = input.shopTypeId.trim().slice(0, 48);
      }
      if (input.logoUrl?.trim()) payload.logoUrl = input.logoUrl.trim().slice(0, 500);
      if (input.coverUrl?.trim()) payload.coverUrl = input.coverUrl.trim().slice(0, 500);
      const st = (input.state ?? userPublic.state ?? '').trim();
      const ct = (input.city ?? userPublic.city ?? '').trim();
      const vl = (input.village ?? userPublic.village ?? '').trim();
      if (st) payload.state = st.slice(0, 80);
      if (ct) payload.city = ct.slice(0, 80);
      if (vl) payload.village = vl.slice(0, 80);
      if (typeof input.localDeliveryFee === 'number' && Number.isFinite(input.localDeliveryFee)) {
        payload.localDeliveryFee = Math.max(0, Math.min(100000, input.localDeliveryFee));
      }
      if (
        typeof input.nationalDeliveryFee === 'number' &&
        Number.isFinite(input.nationalDeliveryFee)
      ) {
        payload.nationalDeliveryFee = Math.max(0, Math.min(100000, input.nationalDeliveryFee));
      }
      if (cleanBuyLink) payload.buyLink = cleanBuyLink;
      if (input.whatsappOrPhone?.trim()) {
        payload.whatsappOrPhone = input.whatsappOrPhone.trim().slice(0, 32);
      }

      try {
        await setDoc(doc(db, 'shops', shopId), payload);
        const savedShop: Shop = {
          ...(payload as unknown as Shop),
          id: shopId,
          createdAt: existingShop?.createdAt || Date.now(),
          updatedAt: Date.now(),
        };
        setMyShops((prev) => [savedShop, ...prev.filter((s) => s.id !== shopId)]);
        setCountryDbShops((prev) => [savedShop, ...prev.filter((s) => s.id !== shopId)]);

        // Sync primary store fields onto userPublic if user hasn't set hasStore yet
        if (!userPublic.hasStore) {
          try {
            await updateDoc(doc(db, 'usersPublic', user.uid), {
              hasStore: true,
              storeName: cleanName,
              storeTagline: (input.tagline || 'Verified Seller Shop').trim().slice(0, 160),
              storeCodEnabled: Boolean(input.codEnabled),
              updatedAt: serverTimestamp(),
            });
          } catch {
            // Non-blocking legacy sync
          }
        }

        showToast(
          isEditing
            ? `Updated Shop "${cleanName}" (@${cleanHandle})`
            : `Shop "${cleanName}" (@${cleanHandle}) registered!`
        );
        return savedShop;
      } catch (err) {
        handleFirestoreError(err, isEditing ? OperationType.UPDATE : OperationType.CREATE, `shops/${shopId}`);
        showToast('Could not save shop — please verify @shopusername is unique');
        return null;
      }
    },
    [
      user,
      userPublic,
      isAdmin,
      myShops,
      usageQuota,
      effectivePlan.name,
      openAuthModal,
      checkUsernameAvailabilityRemote,
      showToast,
    ]
  );

  const deleteShop = useCallback(
    async (shopId: string): Promise<boolean> => {
      if (!user) return false;
      try {
        await deleteDoc(doc(db, 'shops', shopId));
        setMyShops((prev) => prev.filter((s) => s.id !== shopId));
        setCountryDbShops((prev) => prev.filter((s) => s.id !== shopId));
        showToast('Shop deleted');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `shops/${shopId}`);
        return false;
      }
    },
    [user, showToast]
  );

  const getTargetSocialStats = useCallback(
    (targetType: 'user' | 'shop', targetId: string) => {
      const matching = socialConnections.filter(
        (c) => c.targetType === targetType && c.targetId === targetId
      );
      const mine = user
        ? matching.find((c) => c.followerId === user.uid)
        : undefined;
      return {
        followersCount: matching.length,
        subscribersCount: matching.filter((c) => c.subscribed).length,
        isFollowing: Boolean(mine) || (targetType === 'user' && followedSellerIds.includes(targetId)),
        isSubscribed: Boolean(mine?.subscribed),
      };
    },
    [socialConnections, user, followedSellerIds]
  );

  const toggleFollowTarget = useCallback(
    async (
      targetType: 'user' | 'shop',
      targetId: string,
      meta: { targetName: string; targetUsername?: string; targetOwnerId?: string }
    ) => {
      if (!isAdmin && !isFeatureEnabled('social_follow_subscribe')) {
        showToast('Follow & subscribe updates are currently turned off by Admin.');
        return;
      }
      if (!user || !user.emailVerified) {
        openAuthModal('login');
        showToast('Sign in to follow users and shops');
        return;
      }
      if (targetType === 'user' && targetId === user.uid) {
        showToast('You cannot follow your own profile');
        return;
      }

      const connId = `${user.uid}_${targetType}_${targetId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
      const existing = socialConnections.find((c) => c.id === connId);

      try {
        if (existing) {
          await deleteDoc(doc(db, 'socialConnections', connId));
          setMyDbSocialConnections((prev) => prev.filter((c) => c.id !== connId));
          setDbSocialConnections((prev) => prev.filter((c) => c.id !== connId));
          if (targetType === 'user' && followedSellerIds.includes(targetId)) {
            toggleFollowSeller(targetId, meta.targetName);
          } else {
            showToast(`Unfollowed ${meta.targetName}`);
          }
        } else {
          const payload: Record<string, unknown> = {
            id: connId,
            followerId: user.uid,
            followerName: (userPublic?.displayName || user.displayName || 'Member').slice(0, 80),
            targetType,
            targetId: targetId.slice(0, 128),
            targetName: meta.targetName.slice(0, 80),
            subscribed: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (meta.targetOwnerId) payload.targetOwnerId = meta.targetOwnerId.slice(0, 128);
          if (meta.targetUsername) payload.targetUsername = meta.targetUsername.slice(0, 32);

          await setDoc(doc(db, 'socialConnections', connId), payload);
          const localConn: SocialConnection = {
            ...(payload as unknown as SocialConnection),
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
          setMyDbSocialConnections((prev) => [localConn, ...prev.filter((c) => c.id !== connId)]);
          setDbSocialConnections((prev) => [localConn, ...prev.filter((c) => c.id !== connId)]);
          if (targetType === 'user' && !followedSellerIds.includes(targetId)) {
            toggleFollowSeller(targetId, meta.targetName);
          } else {
            showToast(`Following ${meta.targetName}`);
          }

          const notifyUid = targetType === 'user' ? targetId : meta.targetOwnerId;
          if (notifyUid && notifyUid !== user.uid) {
            void createNotification({
              userId: notifyUid,
              type: 'social_update',
              title: targetType === 'shop' ? `New Follower on ${meta.targetName}` : 'New Profile Follower',
              body: `${userPublic?.displayName || user.displayName || 'A member'} started following ${
                targetType === 'shop' ? meta.targetName : 'your profile'
              }.`,
              linkTarget: targetType === 'shop' ? 'shops' : 'profile',
            });
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `socialConnections/${connId}`);
      }
    },
    [
      user,
      userPublic,
      socialConnections,
      followedSellerIds,
      toggleFollowSeller,
      openAuthModal,
      createNotification,
      showToast,
    ]
  );

  const toggleSubscribeTarget = useCallback(
    async (
      targetType: 'user' | 'shop',
      targetId: string,
      meta: { targetName: string; targetUsername?: string; targetOwnerId?: string }
    ) => {
      if (!isAdmin && !isFeatureEnabled('social_follow_subscribe')) {
        showToast('Follow & subscribe updates are currently turned off by Admin.');
        return;
      }
      if (!user || !user.emailVerified) {
        openAuthModal('login');
        showToast('Sign in to subscribe for updates');
        return;
      }
      if (targetType === 'user' && targetId === user.uid) {
        showToast('You already receive updates for your own posts');
        return;
      }
      const connId = `${user.uid}_${targetType}_${targetId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
      const existing = socialConnections.find((c) => c.id === connId);
      const nextSub = !(existing?.subscribed);

      try {
        if (existing) {
          await updateDoc(doc(db, 'socialConnections', connId), {
            subscribed: nextSub,
            updatedAt: serverTimestamp(),
          });
          setMyDbSocialConnections((prev) =>
            prev.map((c) => (c.id === connId ? { ...c, subscribed: nextSub } : c))
          );
          setDbSocialConnections((prev) =>
            prev.map((c) => (c.id === connId ? { ...c, subscribed: nextSub } : c))
          );
        } else {
          const payload: Record<string, unknown> = {
            id: connId,
            followerId: user.uid,
            followerName: (userPublic?.displayName || user.displayName || 'Member').slice(0, 80),
            targetType,
            targetId: targetId.slice(0, 128),
            targetName: meta.targetName.slice(0, 80),
            subscribed: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (meta.targetOwnerId) payload.targetOwnerId = meta.targetOwnerId.slice(0, 128);
          if (meta.targetUsername) payload.targetUsername = meta.targetUsername.slice(0, 32);

          await setDoc(doc(db, 'socialConnections', connId), payload);
          const localConn: SocialConnection = {
            ...(payload as unknown as SocialConnection),
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };
          setMyDbSocialConnections((prev) => [localConn, ...prev.filter((c) => c.id !== connId)]);
          setDbSocialConnections((prev) => [localConn, ...prev.filter((c) => c.id !== connId)]);
          if (targetType === 'user' && !followedSellerIds.includes(targetId)) {
            toggleFollowSeller(targetId, meta.targetName);
          }
        }
        showToast(
          nextSub
            ? `Subscribed! You'll get alerts when ${meta.targetName} posts updates`
            : `Paused update alerts for ${meta.targetName}`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `socialConnections/${connId}`);
      }
    },
    [
      user,
      userPublic,
      socialConnections,
      followedSellerIds,
      toggleFollowSeller,
      openAuthModal,
      showToast,
    ]
  );

  const getListingEngagementSummary = useCallback(
    (listingId: string): ListingEngagementSummary => {
      const rows = dbListingEngagements.filter((e) => e.listingId === listingId);
      const mine = user ? rows.find((e) => e.userId === user.uid) : undefined;
      return {
        likesCount: rows.filter((e) => e.liked).length,
        interestedCount: rows.filter((e) => e.interested).length,
        recommendedCount: rows.filter((e) => e.recommended).length,
        likedByMe: Boolean(mine?.liked) || favoriteListingIds.includes(listingId),
        interestedByMe: Boolean(mine?.interested),
        recommendedByMe: Boolean(mine?.recommended),
      };
    },
    [dbListingEngagements, user, favoriteListingIds]
  );

  const toggleListingEngagement = useCallback(
    async (
      listing: Listing,
      field: 'liked' | 'interested' | 'recommended',
      note?: string
    ) => {
      if (!user || !user.emailVerified) {
        openAuthModal('login');
        showToast('Sign in to like, recommend, or mark interest');
        return;
      }

      const engId = `${user.uid}_${listing.id}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
      const existing = dbListingEngagements.find((e) => e.id === engId);
      const nextLiked = field === 'liked' ? !(existing?.liked) : Boolean(existing?.liked);
      const nextInterested =
        field === 'interested' ? !(existing?.interested) : Boolean(existing?.interested);
      const nextRecommended =
        field === 'recommended' ? !(existing?.recommended) : Boolean(existing?.recommended);

      const cleanNote = note?.trim().slice(0, 200);
      const payload: Record<string, unknown> = {
        id: engId,
        userId: user.uid,
        userName: (userPublic?.displayName || user.displayName || 'Member').slice(0, 80),
        listingId: listing.id.slice(0, 128),
        sellerId: listing.sellerId.slice(0, 128),
        liked: nextLiked,
        interested: nextInterested,
        recommended: nextRecommended,
        createdAt: existing?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (listing.shopId) payload.shopId = listing.shopId.slice(0, 128);
      if (cleanNote) payload.recommendNote = cleanNote;
      else if (existing?.recommendNote) payload.recommendNote = existing.recommendNote;

      try {
        await setDoc(doc(db, 'listingEngagements', engId), payload);
        const localRow: ListingEngagement = {
          ...(payload as unknown as ListingEngagement),
          createdAt: existing?.createdAt || Date.now(),
          updatedAt: Date.now(),
        };
        setDbListingEngagements((prev) => [localRow, ...prev.filter((r) => r.id !== engId)]);

        if (field === 'liked') {
          const isFav = favoriteListingIds.includes(listing.id);
          if (nextLiked !== isFav) {
            await toggleFavoriteListing(listing.id);
          } else {
            showToast(nextLiked ? 'Liked!' : 'Removed like');
          }
        } else if (field === 'interested') {
          showToast(
            nextInterested
              ? 'Marked as Interested — seller notified!'
              : 'Removed interested status'
          );
          if (nextInterested && listing.sellerId !== user.uid) {
            void createNotification({
              userId: listing.sellerId,
              type: 'product_engagement',
              title: `Buyer Interested: ${listing.title.slice(0, 42)}`,
              body: `${userPublic?.displayName || user.displayName || 'A buyer'} marked interest in your ${
                listing.listingMode === 'store_product' ? 'shop product' : 'ad post'
              }.`,
              linkTarget: 'activity',
            });
          }
        } else {
          showToast(
            nextRecommended
              ? 'Recommended! Buyers will see your endorsement.'
              : 'Removed recommendation'
          );
          if (nextRecommended && listing.sellerId !== user.uid) {
            void createNotification({
              userId: listing.sellerId,
              type: 'product_engagement',
              title: `Product Recommended: ${listing.title.slice(0, 42)}`,
              body: `${userPublic?.displayName || user.displayName || 'A member'} recommended your listing!`,
              linkTarget: 'activity',
            });
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `listingEngagements/${engId}`);
      }
    },
    [
      user,
      userPublic,
      dbListingEngagements,
      favoriteListingIds,
      toggleFavoriteListing,
      openAuthModal,
      createNotification,
      showToast,
    ]
  );

  const startDirectMessage = useCallback(
    async (params: {
      targetUserId: string;
      targetName: string;
      shopId?: string;
      shopName?: string;
      listing?: Listing;
      initialMessage?: string;
    }): Promise<string | null> => {
      if (!user || !user.emailVerified) {
        openAuthModal('login');
        showToast('Sign in to send direct messages');
        return null;
      }
      if (params.targetUserId === user.uid) {
        showToast('This is your own account');
        return null;
      }
      if (blockedSellerIds.includes(params.targetUserId)) {
        showToast('Unblock this member in Profile → Privacy & Data to start a chat.');
        return null;
      }

      // Enforce recipient's direct-message privacy setting (`verified_only`)
      try {
        const targetProfile = await getPublicProfile(params.targetUserId);
        if (
          targetProfile?.privacySettings?.allowDirectMessages === 'verified_only' &&
          !user.emailVerified
        ) {
          showToast('This member only accepts messages from email-verified accounts.');
          return null;
        }
      } catch {
        // Proceed gracefully if public profile lookup fails transiently
      }

      const cleanListingId = params.listing
        ? params.listing.id
        : params.shopId
        ? `direct_shop_${params.shopId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128)
        : `direct_profile_${params.targetUserId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);

      const convId = `${cleanListingId}_${user.uid}`
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 128);

      const existing = conversations.find(
        (c) =>
          c.id === convId ||
          (!params.listing &&
            ((c.buyerId === user.uid && c.sellerId === params.targetUserId) ||
              (c.sellerId === user.uid && c.buyerId === params.targetUserId)))
      );
      if (existing) {
        return existing.id;
      }

      const senderName = (userPublic?.displayName || user.displayName || 'Bikay Member').slice(0, 80);
      const threadTitle = params.listing
        ? params.listing.title.slice(0, 120)
        : params.shopName
        ? `Shop Inquiry · ${params.shopName}`.slice(0, 120)
        : `Direct Message · ${params.targetName}`.slice(0, 120);
      const previewText = (
        params.initialMessage ||
        (params.listing
          ? `Hi, I'm interested in "${params.listing.title}"`
          : params.shopName
          ? `Hi ${params.shopName}, I have a question about your shop.`
          : `Hi ${params.targetName}!`)
      ).slice(0, 500);

      try {
        await setDoc(doc(db, 'conversations', convId), {
          id: convId,
          listingId: cleanListingId,
          listingTitle: threadTitle,
          listingPrice: params.listing ? Math.max(0, Number(params.listing.price) || 0) : 0,
          listingCurrency: params.listing?.currency || currency,
          buyerId: user.uid,
          buyerName: senderName,
          sellerId: params.targetUserId.slice(0, 128),
          sellerName: (params.shopName || params.targetName).slice(0, 80),
          lastMessage: previewText,
          buyerLastReadAt: Date.now(),
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const firstMsgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        await setDoc(doc(db, 'conversations', convId, 'messages', firstMsgId), {
          id: firstMsgId,
          conversationId: convId,
          senderId: user.uid,
          senderName,
          text: previewText,
          createdAt: serverTimestamp(),
        });

        void createNotification({
          userId: params.targetUserId,
          type: 'new_message',
          title: params.shopName ? `New Message for ${params.shopName}` : `New Direct Message`,
          body: `${senderName}: ${previewText.slice(0, 140)}`,
          linkTarget: 'messages',
        });

        return convId;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `conversations/${convId}`);
        showToast('Could not open direct chat — please retry');
        return null;
      }
    },
    [
      user,
      userPublic,
      conversations,
      blockedSellerIds,
      getPublicProfile,
      currency,
      openAuthModal,
      createNotification,
      showToast,
    ]
  );

  const notifySubscribersOnPublish = useCallback(
    async (listing: Listing) => {
      if (!user) return;
      const subscribers = socialConnections.filter(
        (c) =>
          c.subscribed &&
          c.followerId !== user.uid &&
          ((listing.shopId && c.targetType === 'shop' && c.targetId === listing.shopId) ||
            (c.targetType === 'user' && c.targetId === listing.sellerId))
      );
      if (subscribers.length === 0) return;

      const uniqueFollowerIds = Array.from(new Set(subscribers.map((s) => s.followerId))).slice(0, 15);
      const actorLabel =
        listing.listingMode === 'store_product' && listing.storeName
          ? `${listing.storeName}${listing.shopUsername ? ` (@${listing.shopUsername})` : ''}`
          : listing.sellerName;
      const what =
        listing.listingMode === 'store_product'
          ? listing.videoUrl
            ? 'uploaded a new product + short video'
            : 'added a new shop product'
          : 'posted a new classified ad';

      await Promise.allSettled(
        uniqueFollowerIds.map((followerUid) =>
          createNotification({
            userId: followerUid,
            type: 'social_update',
            title: `${actorLabel} · New Update`,
            body: `${actorLabel} ${what}: "${listing.title.slice(0, 80)}"`,
            linkTarget: listing.listingMode === 'store_product' ? 'shops' : 'explore',
          })
        )
      );
    },
    [user, socialConnections, createNotification]
  );

  const boostListingWithPackage = useCallback(
    async (params: {
      listing: Listing;
      tier: Exclude<BoostTier, 'none'> | 'free_48h';
      amountUsd: number;
      days: number;
      payWithWallet?: boolean;
      pin?: string;
    }): Promise<boolean> => {
      if (!user || !user.emailVerified) {
        openAuthModal('login');
        showToast('Sign in with a verified account to boost listings');
        return false;
      }
      if (!isAdmin && params.listing.sellerId !== user.uid) {
        showToast('You can only boost your own active listings');
        return false;
      }
      if (params.listing.status !== 'active' && !isAdmin) {
        showToast('Listing must be active before activating a Boost package');
        return false;
      }

      if (params.tier === 'free_48h') {
        if (userPublic?.freeFirstBoostUsed) {
          showToast('Your free 48h first boost has already been used');
          return false;
        }
        try {
          const expiresAt = Date.now() + 48 * 60 * 60 * 1000;
          await updateDoc(doc(db, 'listings', params.listing.id), {
            boostTier: 'urgent',
            boostExpiresAt: expiresAt,
            updatedAt: serverTimestamp(),
          });
          await updateDoc(doc(db, 'usersPublic', user.uid), {
            freeFirstBoostUsed: true,
            updatedAt: serverTimestamp(),
          });
          showToast('Free 48h Urgent Boost activated!');
          return true;
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `listings/${params.listing.id}`);
          return false;
        }
      }

      const resolvedTier: Exclude<BoostTier, 'none'> = params.tier;
      const baseNow =
        params.listing.boostExpiresAt &&
        params.listing.boostExpiresAt > Date.now() &&
        params.listing.boostTier === resolvedTier
          ? params.listing.boostExpiresAt
          : Date.now();
      const nextExpiresAt = baseNow + Math.max(1, params.days) * 24 * 60 * 60 * 1000;

      if (params.payWithWallet) {
        if (!isWalletEnabled) {
          showToast(walletDisabledReason || 'Wallet is currently paused.');
          return false;
        }
        const activeWal = await ensureWalletInitialized();
        if (!activeWal) return false;
        if (activeWal.selfLocked) {
          showToast('Your Wallet is Self-Locked. Unlock it before paying with Wallet.');
          return false;
        }
        if (params.pin && !(await assertWalletPinIfRequired(activeWal, params.pin))) {
          return false;
        }
        const debitAmount =
          Math.round(convertCurrency(params.amountUsd, 'USD', activeWal.currency) * 100) / 100;
        if (!Number.isFinite(debitAmount) || debitAmount <= 0) {
          showToast('Invalid boost amount');
          return false;
        }
        if (activeWal.balance < debitAmount) {
          showToast(
            `Wallet balance too low (${formatCurrency(activeWal.balance, activeWal.currency, currency)}). Add funds or use instant checkout.`
          );
          return false;
        }

        const nextBalance = Math.round((activeWal.balance - debitAmount) * 100) / 100;
        const nextTotalSpent = Math.round((activeWal.totalSpent + debitAmount) * 100) / 100;
        const txId = `wtx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'wallets', user.uid), {
            balance: nextBalance,
            currency: activeWal.currency,
            totalTopUp: activeWal.totalTopUp,
            totalSpent: nextTotalSpent,
            updatedAt: serverTimestamp(),
          });
          batch.set(doc(db, 'walletTransactions', txId), {
            id: txId,
            userId: user.uid,
            type: 'purchase',
            amount: debitAmount,
            currency: activeWal.currency,
            balanceAfter: nextBalance,
            status: 'completed',
            method: 'wallet_boost',
            referenceId: params.listing.id.slice(0, 128),
            note: `Boost (${resolvedTier.replace(/_/g, ' ')}) for "${params.listing.title.slice(0, 80)}"`.slice(0, 240),
            actorId: user.uid,
            createdAt: serverTimestamp(),
          });
          batch.update(doc(db, 'listings', params.listing.id), {
            boostTier: resolvedTier,
            boostExpiresAt: nextExpiresAt,
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
          showToast(
            `Boost activated via Wallet (${resolvedTier.replace(/_/g, ' ')}) for ${params.days}d!`
          );
          return true;
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `listings/${params.listing.id}`);
          return false;
        }
      }

      try {
        const intentRes = await apiFetch('/api/payments/create-checkout-intent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            itemType: 'boost',
            itemId: resolvedTier,
            amountUsd: params.amountUsd,
          }),
        });
        let refCode = '';
        if (intentRes.ok) {
          const data = (await intentRes.json()) as { reference?: string };
          refCode = data.reference || '';
        }
        await updateDoc(doc(db, 'listings', params.listing.id), {
          boostTier: resolvedTier,
          boostExpiresAt: nextExpiresAt,
          updatedAt: serverTimestamp(),
        });
        showToast(
          refCode
            ? `Boost activated (${resolvedTier.replace(/_/g, ' ')}) · Ref ${refCode}`
            : `Boost activated for ${params.days} days!`
        );
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `listings/${params.listing.id}`);
        return false;
      }
    },
    [
      user,
      isAdmin,
      userPublic?.freeFirstBoostUsed,
      isWalletEnabled,
      walletDisabledReason,
      currency,
      openAuthModal,
      showToast,
      ensureWalletInitialized,
      assertWalletPinIfRequired,
    ]
  );

  const clearListingBoost = useCallback(
    async (listingId: string): Promise<boolean> => {
      if (!user || !user.emailVerified) return false;
      try {
        await updateDoc(doc(db, 'listings', listingId), {
          boostTier: 'none',
          boostExpiresAt: 0,
          updatedAt: serverTimestamp(),
        });
        showToast('Boost stopped on listing');
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `listings/${listingId}`);
        return false;
      }
    },
    [user, showToast]
  );

  const extendAdvertisementCampaign = useCallback(
    async (ad: Advertisement, extraDays: number): Promise<boolean> => {
      if (!user || !user.emailVerified) {
        openAuthModal('login');
        return false;
      }
      if (!isAdmin && ad.ownerId !== user.uid) {
        showToast('You can only extend your own ad campaigns');
        return false;
      }
      const now = Date.now();
      const base = ad.endsAtMs && ad.endsAtMs > now ? ad.endsAtMs : now;
      const nextEndsAtMs = base + Math.max(1, extraDays) * 24 * 60 * 60 * 1000;
      const payload: Record<string, unknown> = {
        endsAtMs: nextEndsAtMs,
        updatedAt: serverTimestamp(),
      };
      if (isAdmin && ad.status === 'ended') {
        payload.status = 'active';
      }
      try {
        await updateDoc(doc(db, 'advertisements', ad.id), payload);
        showToast(
          `Campaign extended +${extraDays} days (until ${new Date(nextEndsAtMs).toLocaleDateString()})`
        );
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `advertisements/${ad.id}`);
        return false;
      }
    },
    [user, isAdmin, openAuthModal, showToast]
  );

  const value: BikayContextValue = {
    authReady,
    user,
    realUser,
    isImpersonating,
    impersonatedUid: activeImpersonatedUid,
    loginAsAccount,
    exitImpersonation,
    isAdmin,
    isSuperAdmin,
    isTeamMember,
    currentAdminRecord,
    hasTeamPermission,
    reservedUsernames,
    isUsernameReservedOrTaken,
    checkUsernameAvailabilityRemote,
    reserveUsername,
    releaseReservedUsername,
    adminCreateOrRegisterAccount,
    adminAuditLogs,
    logAdminAction,
    userPublic,
    userPrivate,
    needsLocationRegistration,
    pendingRegistrationCountry,
    completeRegistrationLocation,
    cancelLocationRegistration,
    runAutoLocationDetector,
    homeCountry,
    homeCountryLocked,
    browseCountryCode,
    browseCountry,
    setBrowseCountryCode,
    resetToHomeCountry,
    showLocationPicker,
    setShowLocationPicker,
    darkMode,
    toggleDarkMode,
    language,
    setLanguage,
    currency,
    setCurrency,
    userCoords,
    setUserCoords,
    selectedState,
    setSelectedState,
    selectedCity,
    setSelectedCity,
    selectedVillage,
    setSelectedVillage,
    selectedIsland,
    setSelectedIsland,
    radiusKm,
    setRadiusKm,
    wallet,
    walletTransactions,
    walletTransfers,
    adminAllWallets,
    isWalletEnabled,
    isWalletDepositEnabled,
    isWalletWithdrawEnabled,
    isWalletP2PEnabled,
    isWalletGiftsRewardsEnabled,
    isWalletSecurityLocksEnabled,
    walletDisabledReason,
    isWalletEnabledForUser,
    showWalletModal,
    setShowWalletModal,
    ensureWalletInitialized,
    topUpWallet,
    withdrawFromWallet,
    payWithWalletForOrder,
    searchWalletRecipients,
    sendWalletTransfer,
    requestWalletPayment,
    claimWalletTransferOrGift,
    cancelOrDeclineWalletTransfer,
    claimWalletReward,
    updateWalletSecurityAndPrivacy,
    adminToggleUserWallet,
    adminAdjustUserWallet,
    adminSetUserWalletLimit,
    t: getUIStrings(language),
    isRtl,
    listings,
    myListings,
    pendingModerationListings,
    adminAllListings,
    adminAllUsers,
    adminAllOrders,
    adminRecords,
    conversations,
    orders,
    reviews,
    notifications,
    unreadNotificationCount,
    verificationRequests,
    savedListingIds,
    toggleSaveListing,
    favoriteListingIds,
    toggleFavoriteListing,
    myWallShares,
    reshareToWall,
    removeWallReshare,
    subscribeUserWallShares,
    pinnedListingIds,
    togglePinListing,
    pinnedFilters,
    togglePinFilter,
    clearPinnedShortcuts,
    savedSearches,
    saveSearchPreset,
    removeSavedSearchPreset,
    recentSearches,
    recordSearchQuery,
    clearRecentSearches,
    recentlyViewedIds,
    recordListingView,
    clearBrowsingHistory,
    followedSellerIds,
    toggleFollowSeller,
    reportedListingIds,
    reportListing,
    clearReportedListings,
    blockedSellerIds,
    blockSellerLocally,
    unblockSellerLocally,
    clearBlockedSellers,
    hiddenAdIds,
    hideAdLocally,
    clearHiddenAds,
    showAds,
    toggleShowAds,
    dataSaverMode,
    toggleDataSaverMode,
    workspaceRole,
    setWorkspaceRole,
    cartItems,
    cartCount,
    showCartDrawer,
    setShowCartDrawer,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearSellerCart,
    clearCart,
    advertisements,
    myAds,
    adminAllAds,
    adSpaces,
    adminAllAdSpaces,
    adMetrics,
    refreshAdMetrics,
    trackAdEvent,
    boostListingWithPackage,
    clearListingBoost,
    extendAdvertisementCampaign,
    seedSampleAdsToFirestore,
    seedDefaultAdSpacesToFirestore,
    tickDefinitions,
    allTickDefinitions,
    subscriptionPlans,
    allSubscriptionPlans,
    featureToggleRules,
    adminCloudStorageProviders,
    adminServiceProviders,
    publicServiceRouting,
    effectivePlan,
    usageQuota,
    isFeatureEnabled,
    isFeatureEnabledForUser,
    setCountryFeatureToggle,
    applyCountryPreset,
    applyCountryPresetToMany,
    setUserFeatureToggle,
    resetUserFeatureToggles,
    applyUserPreset,
    seedDefaultTicksToFirestore,
    seedDefaultPlansToFirestore,
    getPublicProfile,
    subscribeToUserPresence,
    authModalState,
    openAuthModal,
    closeAuthModal,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    sendPasswordReset,
    resendVerificationEmail,
    refreshCurrentUser,
    signOutUser,
    createNotification,
    markNotificationRead,
    markAllNotificationsRead,
    requestPushPermission,
    seedCatalogToFirestore,
    myReports,
    adminAllReports,
    mySupportTickets,
    adminAllSupportTickets,
    reportModalTarget,
    openReportModal,
    closeReportModal,
    supportCenterState,
    openSupportCenter,
    closeSupportCenter,
    submitReport,
    submitSupportTicket,
    addSupportReply,
    updateSupportTicketStatus,
    updateReportStatus,
    siteTheme,
    saveSiteTheme,
    resetSiteThemeToPreset,
    feedSources,
    profileClaims,
    fetchFeedPreview,
    createUnclaimedDirectoryProfile,
    saveFeedSource,
    deleteFeedSource,
    importFeedItemsToListings,
    submitProfileClaim,
    resolveProfileClaim,
    shops,
    myShops,
    createOrUpdateShop,
    deleteShop,
    socialConnections,
    getTargetSocialStats,
    toggleFollowTarget,
    toggleSubscribeTarget,
    listingEngagements,
    getListingEngagementSummary,
    toggleListingEngagement,
    startDirectMessage,
    notifySubscribersOnPublish,
    toastMessage,
    showToast,
  };

  return <BikayContext.Provider value={value}>{children}</BikayContext.Provider>;
};

export function useBikay(): BikayContextValue {
  const ctx = useContext(BikayContext);
  if (!ctx) throw new Error('useBikay must be used inside BikayProvider');
  return ctx;
}
