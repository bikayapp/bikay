/**
 * @fileoverview Core domain types and validation boundaries synchronized with firebase-blueprint.json.
 */

export type MarketplaceVertical = 'products' | 'real_estate' | 'auto';

export type WorkspaceRole = 'buyer' | 'seller';

export type ProductCategory =
  | 'Electronics'
  | 'Mobile Phones & Tablets'
  | 'Computers & Gaming'
  | 'Home & Living'
  | 'Cameras & Audio'
  | 'Fashion'
  | 'Health & Beauty'
  | 'Kids, Baby & Toys'
  | 'Sports'
  | 'Books & Media'
  | 'Musical Instruments'
  | 'Art & Collectibles'
  | 'Appliances'
  | 'Groceries & Fresh Food'
  | 'Pets & Animals'
  | 'Tools & Hardware'
  | 'Agriculture & Solar'
  | 'Business & Industrial'
  | 'Jobs & Freelance'
  | 'Services & Repairs';

export type RealEstateCategory =
  | 'Apartments & Flats'
  | 'Houses & Villas'
  | 'Land & Plots'
  | 'Commercial & Offices'
  | 'Rooms & Rentals'
  | 'Agricultural & Farm Land'
  | 'Warehouses & Industrial';

export type AutoCategory =
  | 'Cars & Sedans'
  | 'SUVs & Trucks'
  | 'Motorcycles & Scooters'
  | 'Electric Vehicles'
  | 'Bicycles & E-Bikes'
  | 'Auto Parts'
  | 'Commercial & Heavy Vehicles'
  | 'Tractors & Farm Machinery'
  | 'Boats & Marine';

export type ListingCategory = ProductCategory | RealEstateCategory | AutoCategory;

export type ListingCondition = 'New' | 'Like New' | 'Good' | 'Fair';

export type ListingStatus =
  | 'pending_verification'
  | 'active'
  | 'rejected'
  | 'sold'
  | 'archived';

export type CurrencyCode =
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'INR'
  | 'AED'
  | 'CAD'
  | 'JPY'
  | 'AUD'
  | 'BRL'
  | 'SGD'
  | 'CHF'
  | 'CNY'
  | 'KRW'
  | 'MXN'
  | 'SAR'
  | 'PKR'
  | 'BDT'
  | 'IDR'
  | 'TRY'
  | 'NGN'
  | 'ZAR'
  | 'MYR'
  | 'PHP'
  | 'THB'
  | 'VND'
  | 'EGP'
  | 'NPR'
  | 'LKR'
  | 'QAR'
  | 'KWD'
  | 'OMR'
  | 'BHD'
  | 'AFN'
  | 'PLN'
  | 'NZD'
  | 'ARS'
  | 'COP'
  | 'CLP'
  | 'PEN';

export type ListingMode = 'classified_ad' | 'store_product';

export type LanguageCode =
  | 'en'
  | 'es'
  | 'fr'
  | 'de'
  | 'hi'
  | 'ar'
  | 'pt'
  | 'zh'
  | 'ja'
  | 'ko'
  | 'ru'
  | 'it'
  | 'tr'
  | 'id'
  | 'bn'
  | 'ur'
  | 'vi'
  | 'th'
  | 'sw'
  | 'nl'
  | 'pl'
  | 'uk';

export type VerificationStatus = 'unverified' | 'pending' | 'verified';

export type PaymentMethod = 'card_escrow' | 'local_wallet' | 'cod_verified';

export type EscrowStatus =
  | 'held_in_escrow'
  | 'meetup_confirmed'
  | 'released'
  | 'refunded';

export type NotificationType =
  | 'listing_approved'
  | 'listing_rejected'
  | 'new_message'
  | 'order_update'
  | 'verification_update'
  | 'new_review'
  | 'price_drop'
  | 'dispute_update'
  | 'support_reply'
  | 'report_update'
  | 'social_update'
  | 'product_engagement';

export type BoostTier = 'none' | 'urgent' | 'featured_7d' | 'spotlight_30d';

export type DisputeStatus =
  | 'none'
  | 'open'
  | 'under_review'
  | 'resolved_buyer'
  | 'resolved_seller';

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Mobile Phones & Tablets',
  'Electronics',
  'Computers & Gaming',
  'Home & Living',
  'Appliances',
  'Fashion',
  'Health & Beauty',
  'Kids, Baby & Toys',
  'Cameras & Audio',
  'Sports',
  'Books & Media',
  'Musical Instruments',
  'Art & Collectibles',
  'Groceries & Fresh Food',
  'Pets & Animals',
  'Tools & Hardware',
  'Agriculture & Solar',
  'Business & Industrial',
  'Jobs & Freelance',
  'Services & Repairs',
];

export const REAL_ESTATE_CATEGORIES: RealEstateCategory[] = [
  'Apartments & Flats',
  'Houses & Villas',
  'Land & Plots',
  'Commercial & Offices',
  'Rooms & Rentals',
  'Agricultural & Farm Land',
  'Warehouses & Industrial',
];

export const AUTO_CATEGORIES: AutoCategory[] = [
  'Cars & Sedans',
  'SUVs & Trucks',
  'Motorcycles & Scooters',
  'Electric Vehicles',
  'Bicycles & E-Bikes',
  'Auto Parts',
  'Commercial & Heavy Vehicles',
  'Tractors & Farm Machinery',
  'Boats & Marine',
];

export const LISTING_CATEGORIES: ListingCategory[] = [
  ...PRODUCT_CATEGORIES,
  ...REAL_ESTATE_CATEGORIES,
  ...AUTO_CATEGORIES,
];

export function getCategoriesForVertical(vertical: MarketplaceVertical): ListingCategory[] {
  if (vertical === 'real_estate') return REAL_ESTATE_CATEGORIES;
  if (vertical === 'auto') return AUTO_CATEGORIES;
  return PRODUCT_CATEGORIES;
}

export const LISTING_CONDITIONS: ListingCondition[] = [
  'New',
  'Like New',
  'Good',
  'Fair',
];

/**
 * Validation constraints synchronized directly with firebase-blueprint.json & firestore.rules.
 */
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]{1,128}$/,
  USERNAME_PATTERN: /^[a-z0-9_]{3,32}$/,
  DISPLAY_NAME_MAX: 80,
  STORE_NAME_MAX: 80,
  STORE_TAGLINE_MAX: 160,
  BIO_MAX: 320,
  ABOUT_MIN_WORDS: 4,
  ABOUT_MAX_WORDS: 5000,
  ABOUT_MAX: 35000,
  STATE_MAX: 80,
  CITY_MAX: 80,
  VILLAGE_MAX: 80,
  PHONE_MAX: 32,
  ADDRESS_MAX: 200,
  TITLE_MIN: 3,
  TITLE_MAX: 120,
  DESCRIPTION_MIN: 10,
  DESCRIPTION_MAX: 1500,
  MAX_IMAGES: 5,
  MAX_HASHTAGS: 5,
  MAX_KEYWORDS: 8,
  SHOP_USERNAME_MIN: 3,
  SHOP_USERNAME_MAX: 32,
  MESSAGE_MAX: 1000,
  REVIEW_MIN: 4,
  REVIEW_MAX: 600,
  MODERATION_NOTE_MAX: 300,
} as const;

export type SocialPlatformId =
  | 'whatsapp'
  | 'threads'
  | 'pinterest'
  | 'youtube'
  | 'linkedin'
  | 'twitter'
  | 'tiktok'
  | 'instagram'
  | 'facebook'
  | 'telegram'
  | 'snapchat'
  | 'github'
  | 'website';

export type SocialLinksMap = Partial<Record<SocialPlatformId, string>>;

export type AvatarMotionStyle =
  | 'static'
  | 'animated_pulse'
  | 'animated_ring'
  | 'animated_float'
  | 'gif';

export type AvatarFitMode = 'cover' | 'contain' | 'top' | 'center';

export type CoverFocusMode = 'auto' | 'center' | 'top' | 'bottom';

export type CoverAnimationMode =
  | 'none'
  | 'aurora'
  | 'mesh_shift'
  | 'shimmer'
  | 'pan_zoom'
  | 'gif';

export interface ProfilePrivacySettings {
  showOnlineStatus?: boolean;
  showLocationLevel?: 'full' | 'city_only' | 'country_only';
  allowDirectMessages?: 'everyone' | 'verified_only';
  showSocialLinks?: boolean;
  showSavedAndFavorites?: boolean;
  showPhoneNumber?: boolean;
  hideFromSearch?: boolean;
}

export interface UserPublic {
  uid: string;
  displayName: string;
  username?: string;
  usernameChangeCount?: number;
  avatarUrl?: string;
  avatarStyle?: AvatarMotionStyle;
  avatarFit?: AvatarFitMode;
  coverUrl?: string;
  coverFocus?: CoverFocusMode;
  coverAnimation?: CoverAnimationMode;
  profileVideoUrl?: string;
  bio?: string;
  about?: string;
  socialLinks?: SocialLinksMap;
  publicSavedIds?: string[];
  favoriteListingIds?: string[];
  isOnline?: boolean;
  lastActiveAt?: number;
  privacySettings?: ProfilePrivacySettings;
  countryCode: string;
  countryLocked: boolean;
  state?: string;
  city?: string;
  village?: string;
  island?: string;
  preferredLanguage: LanguageCode;
  preferredCurrency: CurrencyCode;
  hasStore?: boolean;
  storeName?: string;
  storeTagline?: string;
  storeCodEnabled?: boolean;
  localDeliveryFee?: number;
  nationalDeliveryFee?: number;
  avgResponseMinutes?: number;
  freeFirstBoostUsed?: boolean;
  verificationStatus: VerificationStatus;
  subscriptionTier?: string;
  grantedTicks?: string[];
  teamRoleTitle?: string;
  phoneVerified?: boolean;
  customMaxAdPosts?: number;
  customMaxStoreProducts?: number;
  customMaxShops?: number;
  walletEnabled?: boolean;
  isUnclaimedProfile?: boolean;
  claimStatus?: 'unclaimed' | 'claim_pending' | 'claimed';
  claimedByUid?: string;
  claimSourceLabel?: string;
  claimSourceUrl?: string;
  claimContactHint?: string;
  addedByAdminUid?: string;
  ratingAvg: number;
  ratingCount: number;
  completedSales: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivate {
  uid: string;
  email: string;
  phone?: string;
  address?: string;
  pushEnabled: boolean;
  emailAlerts: boolean;
  darkMode: boolean;
  savedListingIds: string[];
  loginAlerts?: boolean;
  twoStepEmailLock?: boolean;
  requireMeetupPin?: boolean;
  blockedUserIds?: string[];
  updatedAt?: unknown;
}

export type AdminTeamDepartment =
  | 'super_admin'
  | 'moderation'
  | 'support_trust'
  | 'catalog_ops'
  | 'ads_revenue'
  | 'regional_ops';

export type AdminTeamPermission =
  | 'moderation'
  | 'support'
  | 'catalog'
  | 'ads'
  | 'users_kyc'
  | 'orders_disputes'
  | 'broadcast'
  | 'feed_import'
  | 'feature_controls';

export const ADMIN_TEAM_DEPARTMENTS: {
  id: AdminTeamDepartment;
  label: string;
  description: string;
  defaultPermissions: AdminTeamPermission[];
}[] = [
  {
    id: 'moderation',
    label: 'Listings Moderation Team',
    description: 'Review pending classifieds, Real Estate & Auto posts and enforce clarity rules.',
    defaultPermissions: ['moderation', 'catalog'],
  },
  {
    id: 'support_trust',
    label: 'Support, Abuse & Trust Team',
    description: 'Resolve user support tickets, bug glitches, abuse reports & KYC tick requests.',
    defaultPermissions: ['support', 'users_kyc'],
  },
  {
    id: 'catalog_ops',
    label: 'Catalog & Quality Ops',
    description: 'Curate live marketplace inventory, import partner feeds, verify listings & review claims.',
    defaultPermissions: ['catalog', 'moderation', 'feed_import'],
  },
  {
    id: 'ads_revenue',
    label: 'Ad Campaigns Operations',
    description: 'Moderate sponsored banner, video & boost campaigns submitted by sellers.',
    defaultPermissions: ['ads', 'moderation'],
  },
  {
    id: 'regional_ops',
    label: 'Regional Country Ops Lead',
    description: 'Full day-to-day operations across assigned country markets including feed syncs, claims & feature switches.',
    defaultPermissions: ['moderation', 'support', 'catalog', 'ads', 'users_kyc', 'orders_disputes', 'broadcast', 'feed_import', 'feature_controls'],
  },
  {
    id: 'super_admin',
    label: 'Executive Super Admin',
    description: 'Full platform governance: templates, cloud storage, country toggles & team access.',
    defaultPermissions: ['moderation', 'support', 'catalog', 'ads', 'users_kyc', 'orders_disputes', 'broadcast', 'feed_import', 'feature_controls'],
  },
];

export const ADMIN_TEAM_PERMISSIONS: {
  id: AdminTeamPermission;
  label: string;
  description: string;
}[] = [
  {
    id: 'moderation',
    label: 'Listing Moderation',
    description: 'Approve, reject, or AI-review pending classifieds and store items.',
  },
  {
    id: 'support',
    label: 'Support & Abuse Reports',
    description: 'Reply to support tickets, resolve bugs/glitches & review abuse reports.',
  },
  {
    id: 'catalog',
    label: 'Catalog Management',
    description: 'Edit, verify, archive, or remove live listings across markets.',
  },
  {
    id: 'ads',
    label: 'Sponsored Ad Review',
    description: 'Approve, pause, or reject sponsored ad campaigns.',
  },
  {
    id: 'users_kyc',
    label: 'KYC, Ticks & Members',
    description: 'Approve ID/store/buyer tick applications and update member verification.',
  },
  {
    id: 'orders_disputes',
    label: 'Escrow & Disputes',
    description: 'Resolve buyer-seller escrow disputes and release or refund held orders.',
  },
  {
    id: 'broadcast',
    label: 'Team Alerts & Broadcasts',
    description: 'Send marketplace announcements and member notifications.',
  },
  {
    id: 'feed_import',
    label: 'Feed Importer & Claims',
    description: 'Sync authorized partner feeds, upload CSV catalogs, create unclaimed stores & approve claims.',
  },
  {
    id: 'feature_controls',
    label: 'Pages, Online/Offline & Switches',
    description: 'Turn pages, features, functions, tools, options & settings ON/OFF or Online/Offline in assigned markets.',
  },
];

export interface AdminRecord {
  uid: string;
  email: string;
  role: 'admin' | 'moderator';
  displayName?: string;
  teamDepartment?: AdminTeamDepartment;
  assignedCountries?: string[];
  permissions?: AdminTeamPermission[];
  active?: boolean;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Listing {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerUsername?: string;
  sellerVerified: boolean;
  vertical: MarketplaceVertical;
  listingMode?: ListingMode;
  codAvailable?: boolean;
  storeName?: string;
  shopId?: string;
  shopUsername?: string;
  buyLink?: string;
  hashtags?: string[];
  stockQty?: number;
  variants?: string[];
  boostTier?: BoostTier;
  boostExpiresAt?: number;
  autoRelist?: boolean;
  previousPrice?: number;
  safeZoneLabel?: string;
  title: string;
  description: string;
  category: ListingCategory;
  subcategory?: string;
  // Global Taxonomy v4 permanent IDs & structured dynamic attributes (optional for full legacy compatibility)
  hubId?: import('./taxonomy').GlobalHubId;
  categoryId?: string;
  subcategoryId?: string;
  productTypeId?: string;
  dynamicAttributes?: Record<string, string | number | boolean>;
  areaValue?: number;
  areaUnit?: import('./taxonomy').MeasurementUnitId;
  schemaVersion?: string;
  condition: ListingCondition;
  price: number;
  currency: CurrencyCode;
  countryCode: string;
  state: string;
  city: string;
  village?: string;
  lat: number;
  lng: number;
  imageUrls: string[];
  videoUrl?: string;
  status: ListingStatus;
  moderationNote?: string;
  aiQualitySummary?: string;
  seoKeywords?: string[];
  // Vertical-specific attributes
  listingIntent?: 'For Sale' | 'For Rent';
  bedrooms?: number;
  areaSqFt?: number;
  makeModel?: string;
  modelYear?: number;
  mileageKm?: number;
  fuelType?: 'Petrol' | 'Diesel' | 'Electric' | 'Hybrid';
  viewsCount: number;
  sourceFeedId?: string;
  sourceFeedName?: string;
  externalSourceId?: string;
  sourceUrl?: string;
  lastSyncedAt?: number;
  expiresAt?: number;
  addedByAdminUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  isCatalogSample?: boolean;
}

export interface WallShare {
  id: string;
  userId: string;
  listingId: string;
  listingTitle: string;
  listingPrice: number;
  listingCurrency: CurrencyCode;
  listingCategory: string;
  listingCity: string;
  listingCountryCode: string;
  listingImageUrl?: string;
  listingMode?: ListingMode;
  originalSellerId: string;
  originalSellerName: string;
  note?: string;
  createdAt?: unknown;
}

export interface Conversation {
  id: string;
  listingId: string;
  listingTitle: string;
  listingPrice: number;
  listingCurrency: CurrencyCode;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  lastMessage: string;
  status: 'active' | 'closed';
  buyerTypingAt?: number;
  sellerTypingAt?: number;
  buyerLastReadAt?: number;
  sellerLastReadAt?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  text: string;
  offerPrice?: number;
  audioUrl?: string;
  audioDurationSec?: number;
  imageUrl?: string;
  replyToId?: string;
  replyToText?: string;
  buyerReaction?: string;
  sellerReaction?: string;
  createdAt?: unknown;
}

export interface EscrowOrder {
  id: string;
  listingId: string;
  listingTitle: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  amount: number;
  protectionFee: number;
  totalAmount: number;
  currency: CurrencyCode;
  paymentMethod: PaymentMethod;
  escrowStatus: EscrowStatus;
  verificationCode: string;
  itemsSummary?: string;
  deliveryAddress?: string;
  courierName?: string;
  trackingNumber?: string;
  handoverPhotoUrl?: string;
  disputeStatus?: DisputeStatus;
  disputeReason?: string;
  disputeResolutionNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type WalletTransactionType =
  | 'topup'
  | 'purchase'
  | 'refund'
  | 'withdraw'
  | 'transfer_out'
  | 'transfer_in'
  | 'gift_sent'
  | 'gift_received'
  | 'reward'
  | 'admin_adjustment';

export type WalletTransactionStatus = 'completed' | 'pending' | 'declined';

export interface WalletAccount {
  uid: string;
  balance: number;
  currency: CurrencyCode;
  walletEnabled: boolean;
  frozen: boolean;
  totalTopUp: number;
  totalSpent: number;
  totalReceived?: number;
  totalWithdrawn?: number;
  pinHash?: string;
  requirePinForSpend?: boolean;
  hideBalanceInHeader?: boolean;
  allowP2PRequests?: boolean;
  allowAnonymousGifts?: boolean;
  selfLocked?: boolean;
  dailyLimitUsd?: number;
  claimedRewardIds?: string[];
  note?: string;
  updatedAt?: unknown;
}

export interface WalletTransaction {
  id: string;
  userId: string;
  type: WalletTransactionType;
  amount: number;
  currency: CurrencyCode;
  balanceAfter: number;
  status: WalletTransactionStatus;
  referenceId?: string;
  counterpartyId?: string;
  counterpartyLabel?: string;
  method?: string;
  note: string;
  actorId?: string;
  createdAt?: unknown;
}

export type WalletTransferKind = 'p2p' | 'gift' | 'request';
export type WalletTransferStatus = 'pending' | 'claimed' | 'cancelled' | 'declined';

export interface WalletTransfer {
  id: string;
  kind: WalletTransferKind;
  senderId: string;
  senderName: string;
  senderUsername?: string;
  recipientId: string;
  recipientName?: string;
  claimCode?: string;
  amount: number;
  currency: CurrencyCode;
  note: string;
  isAnonymous?: boolean;
  status: WalletTransferStatus;
  claimedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CartItem {
  listingId: string;
  sellerId: string;
  sellerName: string;
  storeName?: string;
  title: string;
  price: number;
  currency: CurrencyCode;
  imageUrl?: string;
  codAvailable: boolean;
  qty: number;
  variant?: string;
  maxStock?: number;
}

export interface Review {
  id: string;
  orderId: string;
  listingId: string;
  reviewerId: string;
  reviewerName: string;
  sellerId: string;
  rating: number;
  comment: string;
  createdAt?: unknown;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  linkTarget?: string;
  read: boolean;
  createdAt?: unknown;
}

export interface VerificationRequest {
  id: string;
  userId: string;
  userName: string;
  countryCode: string;
  requestKind?: 'tick_verification' | 'subscription_upgrade';
  tickType?: string;
  requestedPlanId?: string;
  documentType: 'national_id' | 'passport' | 'driver_license';
  documentLast4: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AISearchAssistResult {
  correctedQuery: string;
  didYouMean: boolean;
  autocompleteSuggestions: string[];
  inferredCategory: string;
  maxPriceHint: number | null;
  keywords: string[];
}

export type AdPlacement =
  | 'top_banner'
  | 'feed_spotlight'
  | 'in_feed_native'
  | 'detail_banner'
  | 'detail_sidebar'
  | 'footer_banner'
  | 'popup_modal'
  | 'full_page_interstitial'
  | 'custom_slot';

export type AdFormat =
  | 'picture'
  | 'video'
  | 'animation'
  | 'text_post'
  | 'product_ad'
  | 'classified_ad'
  | 'future_interactive';

export type AdStandardSize =
  | 'responsive'
  | '728x90'
  | '970x250'
  | '300x250'
  | '336x280'
  | '320x50'
  | '320x100'
  | '300x600'
  | '160x600'
  | 'popup_card'
  | 'full_page_interstitial';

export type AdAnimationStyle =
  | 'pulse_glow'
  | 'slide_marquee'
  | 'gradient_wave'
  | 'spotlight_zoom'
  | 'neon_border';

export type AdPageLocation =
  | 'explore_top'
  | 'explore_mid_feed'
  | 'explore_bottom'
  | 'detail_above_map'
  | 'detail_sidebar'
  | 'detail_bottom'
  | 'profile_top'
  | 'activity_top'
  | 'messages_top'
  | 'popup_overlay'
  | 'interstitial_skip';

export type AdVerticalScope = 'all' | MarketplaceVertical;
export type AdBudgetTier = 'starter_boost' | 'city_spotlight' | 'national_banner';
export type AdStatus = 'pending_review' | 'active' | 'paused' | 'rejected' | 'ended';

export const AD_FORMAT_OPTIONS: { id: AdFormat; label: string; description: string }[] = [
  { id: 'picture', label: 'Picture Ad', description: 'Crisp high-resolution visual banner or card' },
  { id: 'video', label: 'Video Ad', description: 'MP4 / WebM autoplay or playable showcase clip' },
  { id: 'animation', label: 'Animation Ad', description: 'Kinetic motion & gradient animated spotlight' },
  { id: 'text_post', label: 'Text Post Ad', description: 'Editorial headline + bulleted promotional highlights' },
  { id: 'product_ad', label: 'Product / Store Ad', description: 'Promote storefront items & Cash on Delivery' },
  { id: 'classified_ad', label: 'Classified Post Ad', description: 'Boost Real Estate, Auto, or local used goods ads' },
  { id: 'future_interactive', label: 'Future Interactive Ad', description: 'Next-gen dynamic card for rich & future campaigns' },
];

export const AD_STANDARD_SIZES: { id: AdStandardSize; label: string; category: string }[] = [
  { id: 'responsive', label: 'Responsive Adaptive (Desktop & Mobile)', category: 'Universal' },
  { id: '728x90', label: '728×90 Leaderboard (IAB Standard)', category: 'Desktop' },
  { id: '970x250', label: '970×250 Billboard Hero (IAB Standard)', category: 'Desktop' },
  { id: '300x250', label: '300×250 Medium Rectangle (IAB Standard)', category: 'Universal' },
  { id: '336x280', label: '336×280 Large Rectangle (IAB Standard)', category: 'Desktop' },
  { id: '320x50', label: '320×50 Mobile Leaderboard (IAB Mobile)', category: 'Mobile' },
  { id: '320x100', label: '320×100 Large Mobile Banner (IAB Mobile)', category: 'Mobile' },
  { id: '300x600', label: '300×600 Half-Page Rail (IAB Standard)', category: 'Desktop' },
  { id: '160x600', label: '160×600 Wide Skyscraper (IAB Standard)', category: 'Desktop' },
  { id: 'popup_card', label: 'Popup Overlay Card (Timed / Skip)', category: 'Overlay' },
  { id: 'full_page_interstitial', label: 'Full-Page Interstitial (With Skip Timer)', category: 'Full-Page' },
];

export const AD_PAGE_LOCATIONS: { id: AdPageLocation; label: string; defaultPlacement: AdPlacement }[] = [
  { id: 'explore_top', label: 'Explore Storefront · Top Zone', defaultPlacement: 'top_banner' },
  { id: 'explore_mid_feed', label: 'Explore Storefront · Mid-Feed', defaultPlacement: 'feed_spotlight' },
  { id: 'explore_bottom', label: 'Explore Storefront · Footer Zone', defaultPlacement: 'footer_banner' },
  { id: 'detail_above_map', label: 'Full-Page Detail · Above Location Map', defaultPlacement: 'detail_banner' },
  { id: 'detail_sidebar', label: 'Full-Page Detail · Trust Sidebar', defaultPlacement: 'detail_sidebar' },
  { id: 'detail_bottom', label: 'Full-Page Detail · Below Similar Ads', defaultPlacement: 'detail_banner' },
  { id: 'profile_top', label: 'Profile & Storefront · Header Space', defaultPlacement: 'custom_slot' },
  { id: 'activity_top', label: 'Activity & Orders · Header Space', defaultPlacement: 'custom_slot' },
  { id: 'messages_top', label: 'Messages & Chat · Top Space', defaultPlacement: 'custom_slot' },
  { id: 'popup_overlay', label: 'Popup Overlay · Timed Floating Card', defaultPlacement: 'popup_modal' },
  { id: 'interstitial_skip', label: 'Full-Page Interstitial · With Skip Countdown', defaultPlacement: 'full_page_interstitial' },
];

export interface AdSpace {
  id: string;
  name: string;
  pageLocation: AdPageLocation;
  placement: AdPlacement;
  adSize: AdStandardSize;
  allowedFormats: AdFormat[];
  active: boolean;
  skipAfterSec: number;
  priority: number;
  countryCode: string;
  description?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Advertisement {
  id: string;
  ownerId: string;
  sponsorName: string;
  title: string;
  tagline: string;
  ctaLabel: string;
  targetUrl?: string;
  linkedListingId?: string;
  imageUrl?: string;
  videoUrl?: string;
  adFormat?: AdFormat;
  adSize?: AdStandardSize;
  animationStyle?: AdAnimationStyle;
  textHighlights?: string[];
  accentColor?: string;
  skipAfterSec?: number;
  spaceId?: string;
  locationLabel?: string;
  promoBadge?: string;
  targetCity?: string;
  startsAtMs?: number;
  endsAtMs?: number;
  dailyBudgetUsd?: number;
  moderationNote?: string;
  placement: AdPlacement;
  targetVertical: AdVerticalScope;
  countryCode: string;
  priority: number;
  budgetTier: AdBudgetTier;
  status: AdStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
  isSampleAd?: boolean;
}

export interface AdMetrics {
  impressions: number;
  clicks: number;
  lastEventAt?: number;
}

// =========================================================================
// Verification Ticks, Membership Subscriptions & Geo Feature Governance
// =========================================================================

export type TickIconName =
  | 'check'
  | 'store'
  | 'megaphone'
  | 'shopping_bag'
  | 'crown'
  | 'shield'
  | 'award'
  | 'star';

export interface TickDefinition {
  id: string;
  label: string;
  shortLabel: string;
  colorHex: string;
  iconName: TickIconName;
  category: 'user' | 'team';
  description: string;
  userApplicable: boolean;
  enabled: boolean;
  sortOrder: number;
  updatedAt?: unknown;
}

export const DEFAULT_TICK_DEFINITIONS: TickDefinition[] = [
  {
    id: 'identity_tick',
    label: 'Identity Verified Tick',
    shortLabel: 'ID Verified',
    colorHex: '#2563EB',
    iconName: 'shield',
    category: 'user',
    description: 'Government ID confirmed identity verification tick.',
    userApplicable: true,
    enabled: true,
    sortOrder: 1,
  },
  {
    id: 'ads_posting_tick',
    label: 'Verified Ads Poster Tick',
    shortLabel: 'Verified Poster',
    colorHex: '#0D4A47',
    iconName: 'megaphone',
    category: 'user',
    description: 'Trusted classifieds, real estate & auto seller verification tick.',
    userApplicable: true,
    enabled: true,
    sortOrder: 2,
  },
  {
    id: 'store_tick',
    label: 'Verified COD Store Tick',
    shortLabel: 'Verified Store',
    colorHex: '#FF5A36',
    iconName: 'store',
    category: 'user',
    description: 'Authorized retail storefront supporting Cash on Delivery (COD).',
    userApplicable: true,
    enabled: true,
    sortOrder: 3,
  },
  {
    id: 'buyer_tick',
    label: 'Verified Buyer Tick',
    shortLabel: 'Trusted Buyer',
    colorHex: '#4F46E5',
    iconName: 'shopping_bag',
    category: 'user',
    description: 'Verified high-trust local marketplace buyer.',
    userApplicable: true,
    enabled: true,
    sortOrder: 4,
  },
  {
    id: 'pro_tick',
    label: 'Pro Verified Tick',
    shortLabel: 'Pro Verified',
    colorHex: '#7C3AED',
    iconName: 'award',
    category: 'user',
    description: 'Included with Pro & Premium merchant memberships.',
    userApplicable: false,
    enabled: true,
    sortOrder: 5,
  },
  {
    id: 'gold_tick',
    label: 'Gold Verified Tick',
    shortLabel: 'Gold Verified',
    colorHex: '#D97706',
    iconName: 'crown',
    category: 'user',
    description: 'Premier Gold tier verification with unlimited COD store privileges.',
    userApplicable: false,
    enabled: true,
    sortOrder: 6,
  },
  {
    id: 'team_admin',
    label: 'Official Admin Team',
    shortLabel: 'Admin Team',
    colorHex: '#DC2626',
    iconName: 'crown',
    category: 'team',
    description: 'Platform operations & executive governance administrator.',
    userApplicable: false,
    enabled: true,
    sortOrder: 7,
  },
  {
    id: 'team_moderator',
    label: 'Moderation Team',
    shortLabel: 'Moderator',
    colorHex: '#0891B2',
    iconName: 'shield',
    category: 'team',
    description: 'Verified listing & marketplace policy reviewer.',
    userApplicable: false,
    enabled: true,
    sortOrder: 8,
  },
  {
    id: 'team_support',
    label: 'Support Specialist',
    shortLabel: 'Support Team',
    colorHex: '#0D9488',
    iconName: 'check',
    category: 'team',
    description: 'Official Bikay member assistance & dispute helper.',
    userApplicable: false,
    enabled: true,
    sortOrder: 9,
  },
  {
    id: 'team_trust',
    label: 'Trust & Safety Team',
    shortLabel: 'Trust Team',
    colorHex: '#6D28D9',
    iconName: 'star',
    category: 'team',
    description: 'Escrow security & verification enforcement specialist.',
    userApplicable: false,
    enabled: true,
    sortOrder: 10,
  },
];

export interface SubscriptionPlan {
  id: string;
  name: string;
  tagline: string;
  monthlyPriceUsd: number;
  badgeColor: string;
  maxAdPosts: number; // -1 = unlimited
  maxStoreProducts: number; // -1 = unlimited
  maxShops?: number; // -1 = unlimited (default: Free=1, Pro=5, Gold=10)
  grantedTickId?: string;
  features: string[];
  active: boolean;
  sortOrder: number;
  isDefault?: boolean;
  updatedAt?: unknown;
}

export const DEFAULT_SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'free',
    name: 'Free Starter',
    tagline: '1 personal profile (Ads Posts) + 1 Free Shop (@shopusername)',
    monthlyPriceUsd: 0,
    badgeColor: '#475569',
    maxAdPosts: 3,
    maxStoreProducts: 500,
    maxShops: 1,
    grantedTickId: '',
    features: [
      'Register 1 Free Shop with its own @shopusername',
      'Up to 3 active classified Ads Posts on personal profile',
      'Up to 500 Shop products + short product video + Buy link',
    ],
    active: true,
    sortOrder: 1,
    isDefault: true,
  },
  {
    id: 'pro',
    name: 'Pro Member',
    tagline: 'Expand to 5 registered Shops & verified merchant storefront',
    monthlyPriceUsd: 9,
    badgeColor: '#0D4A47',
    maxAdPosts: 9,
    maxStoreProducts: 1000,
    maxShops: 5,
    grantedTickId: 'store_tick',
    features: [
      'Register up to 5 separate Shops with unique @shopusernames',
      'Up to 9 active classified Ads Posts on personal profile',
      'Up to 1,000 Shop products + Verified Store Tick badge',
      'Real-time Profile Visit Alerts (see who viewed you)',
    ],
    active: true,
    sortOrder: 2,
    isDefault: false,
  },
  {
    id: 'premium',
    name: 'Premium Member',
    tagline: 'High-volume multi-shop seller & showroom visibility',
    monthlyPriceUsd: 19,
    badgeColor: '#7C3AED',
    maxAdPosts: 20,
    maxStoreProducts: 2500,
    maxShops: 5,
    grantedTickId: 'pro_tick',
    features: [
      'Register up to 5 separate Shops with unique @shopusernames',
      'Up to 20 active classified Ads Posts on personal profile',
      'Up to 2,500 Shop products + Pro Verified Tick',
      'Real-time Profile Visit Alerts (see who viewed you)',
    ],
    active: true,
    sortOrder: 3,
    isDefault: false,
  },
  {
    id: 'gold',
    name: 'Gold Enterprise',
    tagline: 'Flagship multi-brand seller — up to 10 Shops & unlimited products',
    monthlyPriceUsd: 49,
    badgeColor: '#D97706',
    maxAdPosts: 300,
    maxStoreProducts: -1,
    maxShops: 10,
    grantedTickId: 'gold_tick',
    features: [
      'Register up to 10 separate Shops with unique @shopusernames',
      'Up to 300 active classified Ads Posts + Unlimited Shop products',
      'Includes Gold Verified Tick across all shops, ads & chats',
      'Real-time Profile Visit Alerts (see who viewed you)',
    ],
    active: true,
    sortOrder: 4,
    isDefault: false,
  },
];

export type FeatureKey =
  | 'platform_online_status'
  | 'page_explore'
  | 'page_shops_directory'
  | 'page_sell_post'
  | 'page_messages'
  | 'page_activity_hub'
  | 'page_profile_settings'
  | 'classified_ads_posting'
  | 'storefront_cod'
  | 'shop_registration_multi'
  | 'real_estate_hub'
  | 'auto_vehicles_hub'
  | 'escrow_payments'
  | 'wallet_payments'
  | 'wallet_deposit'
  | 'wallet_withdraw'
  | 'wallet_p2p_transfer'
  | 'wallet_gifts_rewards'
  | 'chat_offers'
  | 'voice_chat_notes'
  | 'video_media_uploads'
  | 'short_video_reels'
  | 'sponsored_ads'
  | 'popup_interstitial_ads'
  | 'self_serve_ad_campaigns'
  | 'google_maps_view'
  | 'ai_search_verify'
  | 'tick_applications'
  | 'subscription_upgrades'
  | 'saved_alerts_pins'
  | 'seller_reviews'
  | 'social_follow_subscribe'
  | 'support_help_center'
  | 'abuse_reporting'
  | 'dark_mode_switching'
  | 'currency_selector'
  | 'pwa_install_prompt'
  | 'public_profile_discovery'
  | 'privacy_safety_locks';

export type GeoScopeType =
  | 'global'
  | 'country'
  | 'region_area'
  | 'state'
  | 'city'
  | 'village'
  | 'island'
  | 'user';

export interface FeatureToggleRule {
  id: string;
  featureKey: FeatureKey;
  scopeType: GeoScopeType;
  scopeValue: string;
  countryCode: string;
  enabled: boolean;
  note?: string;
  updatedAt?: unknown;
}

export type FeatureCatalogCategory =
  | 'Pages & Site Status'
  | 'Commerce & Verticals'
  | 'Payments & Wallet'
  | 'Ads & Media'
  | 'Trust, Security & Privacy'
  | 'Support, UI & Tools';

export type FeatureControlKind =
  | 'Online / Offline'
  | 'Page'
  | 'Feature'
  | 'Function'
  | 'Tool'
  | 'Option'
  | 'Setting';

export const FEATURE_CATALOG: {
  key: FeatureKey;
  label: string;
  category: FeatureCatalogCategory;
  controlKind: FeatureControlKind;
  description: string;
}[] = [
  {
    key: 'platform_online_status',
    label: 'Platform Live Status (Online / Offline)',
    category: 'Pages & Site Status',
    controlKind: 'Online / Offline',
    description: 'Master ON/OFF maintenance switch. Turn OFF to put the site/country Offline for visitors while keeping Admin & Team consoles open.',
  },
  {
    key: 'page_explore',
    label: 'Explore Marketplace Home Page',
    category: 'Pages & Site Status',
    controlKind: 'Page',
    description: 'Bring the main Explore discovery feed, search bar, and category browser Online or Offline.',
  },
  {
    key: 'page_shops_directory',
    label: 'Shops & COD Storefronts Page',
    category: 'Pages & Site Status',
    controlKind: 'Page',
    description: 'Turn the dedicated Shops directory and public @shopusername storefronts Online or Offline.',
  },
  {
    key: 'page_sell_post',
    label: 'Sell & Post Ad Studio Page',
    category: 'Pages & Site Status',
    controlKind: 'Page',
    description: 'Turn the Sell / Post Ad creation page and listing submission workflow Online or Offline.',
  },
  {
    key: 'page_messages',
    label: 'Messages & Live Chat Page',
    category: 'Pages & Site Status',
    controlKind: 'Page',
    description: 'Turn the real-time buyer & seller Messages inbox page Online or Offline.',
  },
  {
    key: 'page_activity_hub',
    label: 'Activity, My Ads & Orders Page',
    category: 'Pages & Site Status',
    controlKind: 'Page',
    description: 'Turn the Activity dashboard (My Ads, Orders, Saved & Notifications) Online or Offline.',
  },
  {
    key: 'page_profile_settings',
    label: 'Profile, Account & Settings Page',
    category: 'Pages & Site Status',
    controlKind: 'Page',
    description: 'Turn the user Profile, KYC, Store settings, and Preferences page Online or Offline.',
  },
  {
    key: 'classified_ads_posting',
    label: 'Classified Ads Posting',
    category: 'Commerce & Verticals',
    controlKind: 'Feature',
    description: 'Allow users in this market to publish personal classified ads.',
  },
  {
    key: 'storefront_cod',
    label: 'Seller Stores & COD Checkout',
    category: 'Commerce & Verticals',
    controlKind: 'Feature',
    description: 'Enable seller storefronts, store carts, and Cash on Delivery checkout.',
  },
  {
    key: 'shop_registration_multi',
    label: 'Shop Registration & Multi-Shop Profiles',
    category: 'Commerce & Verticals',
    controlKind: 'Function',
    description: 'Allow users to register separate @shopusername storefronts according to their plan limits.',
  },
  {
    key: 'real_estate_hub',
    label: 'Real Estate & Property Hub',
    category: 'Commerce & Verticals',
    controlKind: 'Feature',
    description: 'Show Real Estate marketplace hub, apartments, villas, land & rentals.',
  },
  {
    key: 'auto_vehicles_hub',
    label: 'Auto, Bikes & Vehicles Hub',
    category: 'Commerce & Verticals',
    controlKind: 'Feature',
    description: 'Show Auto & Vehicles hub for cars, SUVs, motorcycles & EVs.',
  },
  {
    key: 'chat_offers',
    label: 'Direct Chat & Make Offer',
    category: 'Commerce & Verticals',
    controlKind: 'Function',
    description: 'Real-time buyer-seller messaging threads and price negotiation offers.',
  },
  {
    key: 'escrow_payments',
    label: 'Escrow Checkout & Payments',
    category: 'Payments & Wallet',
    controlKind: 'Feature',
    description: 'Protected card, wallet escrow holds, and handover verification codes.',
  },
  {
    key: 'wallet_payments',
    label: 'User Wallet (Master Access)',
    category: 'Payments & Wallet',
    controlKind: 'Feature',
    description: 'Master ON/OFF switch for user wallet balance, escrow pay, and all wallet sub-tools.',
  },
  {
    key: 'wallet_deposit',
    label: 'Wallet Deposit & Top-Up',
    category: 'Payments & Wallet',
    controlKind: 'Function',
    description: 'Allow adding funds via Card, Bank IBAN, JazzCash, EasyPaisa, SadaPay & mobile pay.',
  },
  {
    key: 'wallet_withdraw',
    label: 'Wallet Withdrawals & Payouts',
    category: 'Payments & Wallet',
    controlKind: 'Function',
    description: 'Allow withdrawing wallet balance to verified Bank IBAN or mobile wallet accounts.',
  },
  {
    key: 'wallet_p2p_transfer',
    label: 'Wallet Send & Receive (P2P)',
    category: 'Payments & Wallet',
    controlKind: 'Function',
    description: 'Enable member-to-member @username transfers, QR/ID receive, and payment requests.',
  },
  {
    key: 'wallet_gifts_rewards',
    label: 'Wallet Gifts, Vouchers & Rewards',
    category: 'Payments & Wallet',
    controlKind: 'Option',
    description: 'Allow sending/claiming gift voucher codes and claiming verified marketplace rewards.',
  },
  {
    key: 'tick_applications',
    label: 'Verification Tick Applications',
    category: 'Trust, Security & Privacy',
    controlKind: 'Function',
    description: 'Allow members to apply for Identity, Ads, Store, and Buyer verification ticks.',
  },
  {
    key: 'subscription_upgrades',
    label: 'Membership Plan Upgrades',
    category: 'Commerce & Verticals',
    controlKind: 'Option',
    description: 'Allow upgrading between Free, Pro, Premium, and Gold membership plans.',
  },
  {
    key: 'seller_reviews',
    label: 'Buyer Ratings & Seller Reviews',
    category: 'Trust, Security & Privacy',
    controlKind: 'Function',
    description: 'Display and submit verified buyer ratings & reviews on listings and profiles.',
  },
  {
    key: 'social_follow_subscribe',
    label: 'Follow, Subscribe & Likes',
    category: 'Trust, Security & Privacy',
    controlKind: 'Function',
    description: 'Enable profile & shop Follow/Subscribe updates, Likes, Interested, and Recommendations.',
  },
  {
    key: 'abuse_reporting',
    label: 'Product, Service & Profile Reporting',
    category: 'Trust, Security & Privacy',
    controlKind: 'Tool',
    description: 'Allow users to file safety & fraud reports on items, services, profiles & messages.',
  },
  {
    key: 'privacy_safety_locks',
    label: 'Wallet PIN, Balance Mask & Self-Lock',
    category: 'Trust, Security & Privacy',
    controlKind: 'Setting',
    description: 'Allow users to manage 4-6 digit Wallet PIN, hide balances, and self-lock wallets.',
  },
  {
    key: 'public_profile_discovery',
    label: 'Public Profiles & Member Lookup',
    category: 'Trust, Security & Privacy',
    controlKind: 'Option',
    description: 'Allow viewing member storefronts, public trust cards, and @username lookup.',
  },
  {
    key: 'video_media_uploads',
    label: 'Walkaround Video Uploads',
    category: 'Ads & Media',
    controlKind: 'Function',
    description: 'Allow attaching MP4/WebM walkaround videos when posting ads or products.',
  },
  {
    key: 'short_video_reels',
    label: 'Short Video Showcase & Product Reels',
    category: 'Ads & Media',
    controlKind: 'Feature',
    description: 'Display short-form product video reels and playable walkaround previews across feeds & shops.',
  },
  {
    key: 'voice_chat_notes',
    label: 'Voice Notes in Chat',
    category: 'Ads & Media',
    controlKind: 'Function',
    description: 'Enable microphone voice note recording inside buyer-seller chat threads.',
  },
  {
    key: 'sponsored_ads',
    label: 'Banner & In-Feed Sponsored Ads',
    category: 'Ads & Media',
    controlKind: 'Feature',
    description: 'Display promoted picture, video, animated & text ad slots across pages.',
  },
  {
    key: 'popup_interstitial_ads',
    label: 'Popup & Full-Page Skip Ads',
    category: 'Ads & Media',
    controlKind: 'Option',
    description: 'Enable timed popup overlays and skippable full-page showcase ads.',
  },
  {
    key: 'self_serve_ad_campaigns',
    label: 'Self-Serve Campaign Creator & Boosts',
    category: 'Ads & Media',
    controlKind: 'Tool',
    description: 'Allow sellers to boost listings and launch their own sponsored advertisement campaigns.',
  },
  {
    key: 'google_maps_view',
    label: 'Interactive Maps & GPS Picker',
    category: 'Support, UI & Tools',
    controlKind: 'Tool',
    description: 'Interactive Google Map explorer, cluster pins & GPS listing location picker.',
  },
  {
    key: 'ai_search_verify',
    label: 'AI Search Assist & Pre-Check',
    category: 'Support, UI & Tools',
    controlKind: 'Tool',
    description: 'Smart search suggestions, typo correction & AI listing clarity check.',
  },
  {
    key: 'saved_alerts_pins',
    label: 'Pin Menu & Saved Search Alerts',
    category: 'Support, UI & Tools',
    controlKind: 'Tool',
    description: 'Quick area pin shortcuts, pinned items & saved filter alerts.',
  },
  {
    key: 'support_help_center',
    label: 'Help & Support Ticket Center',
    category: 'Support, UI & Tools',
    controlKind: 'Tool',
    description: 'Self-help troubleshooting guide, bug reporter & live support ticket replies.',
  },
  {
    key: 'dark_mode_switching',
    label: 'Dark / Light Theme Switcher',
    category: 'Support, UI & Tools',
    controlKind: 'Setting',
    description: 'Show theme mode toggle across navigation, drawers, and profile settings.',
  },
  {
    key: 'currency_selector',
    label: 'Multi-Currency Switcher',
    category: 'Support, UI & Tools',
    controlKind: 'Setting',
    description: 'Allow visitors to convert and browse prices across world currencies.',
  },
  {
    key: 'pwa_install_prompt',
    label: 'Install App (PWA) Prompt',
    category: 'Support, UI & Tools',
    controlKind: 'Setting',
    description: 'Show mobile/desktop Install Bikay App button in hero & settings.',
  },
];

export type CloudStorageProviderId =
  | 'local'
  | 'cloudflare_r2'
  | 'google_cloud_storage'
  | 'aws_s3'
  | 'firebase_storage'
  | 'cloudinary'
  | 'azure_blob'
  | 'digitalocean_spaces'
  | 'backblaze_b2'
  | 'supabase_storage'
  | 'bunny_cdn'
  | 'custom_s3';

export type CloudStorageProviderCategory =
  | 'default'
  | 'object_storage'
  | 'media_cdn'
  | 'baas_storage';

export type CloudStorageProviderStatus = 'active' | 'configured' | 'not_configured';

export interface CloudStorageProviderConfig {
  id: CloudStorageProviderId;
  name: string;
  category: CloudStorageProviderCategory;
  isActive: boolean;
  status: CloudStorageProviderStatus;
  bucketOrZone?: string;
  region?: string;
  endpointUrl?: string;
  publicCdnUrl?: string;
  accountOrProjectId?: string;
  accessKeyHint?: string;
  hasSecretConfigured: boolean;
  supportsImages: boolean;
  supportsVideo: boolean;
  supportsAudio: boolean;
  notes?: string;
  updatedAt?: unknown;
}

// =========================================================================
// Universal Reporting & Member Support Center
// =========================================================================

export type ReportTargetType = 'listing' | 'service' | 'profile' | 'order' | 'message';
export type ReportStatus = 'open' | 'under_review' | 'action_taken' | 'dismissed';

export interface MarketplaceReport {
  id: string;
  reporterId: string;
  reporterName: string;
  targetType: ReportTargetType;
  targetId: string;
  targetTitle: string;
  targetOwnerId?: string;
  reason: string;
  details: string;
  evidenceUrl?: string;
  countryCode: string;
  status: ReportStatus;
  adminNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type SupportCategory =
  | 'bug_glitch'
  | 'order_escrow'
  | 'report_abuse'
  | 'account_kyc'
  | 'seller_store'
  | 'safety'
  | 'other';

export type SupportPriority = 'low' | 'normal' | 'high' | 'urgent';

export type SupportTicketStatus =
  | 'open'
  | 'in_progress'
  | 'waiting_on_user'
  | 'resolved'
  | 'closed';

export interface SupportTicket {
  id: string;
  userId: string;
  userName: string;
  category: SupportCategory;
  subject: string;
  description: string;
  priority: SupportPriority;
  status: SupportTicketStatus;
  deviceDiagnostics?: string;
  screenshotUrl?: string;
  pageContext?: string;
  relatedId?: string;
  countryCode: string;
  resolutionNote?: string;
  lastReplyBy?: 'user' | 'support';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SupportReply {
  id: string;
  ticketId: string;
  senderId: string;
  senderName: string;
  senderRole: 'user' | 'support';
  message: string;
  screenshotUrl?: string;
  createdAt?: unknown;
}

// =========================================================================
// Global Templates, Adaptive Multi-Device, Smart TV & Icons Menu Config
// =========================================================================

export type SiteTemplateId =
  | 'classic'
  | 'nordic_minimal'
  | 'metro_bazaar'
  | 'horizon_glass'
  | 'atelier_noir'
  | 'atlas_terracotta'
  | 'pacific_daylight'
  | 'tokyo_grid';

export type ThemeFontPairing =
  | 'outfit_jakarta'
  | 'cormorant_dm'
  | 'bricolage_manrope'
  | 'playfair_jakarta'
  | 'archivo_public'
  | 'fraunces_source'
  | 'barlow_ibm';

export type ThemeRadiusStyle = 'sharp' | 'balanced' | 'rounded' | 'soft';
export type ThemeSurfaceStyle = 'hairline' | 'elevated' | 'glass' | 'flat';
export type ThemeHeroLayout = 'split_card' | 'editorial_banner' | 'compact_bar';
export type ThemeCardStyle = 'standard' | 'editorial' | 'compact_spec';
export type ThemeGridDensity = 'auto' | 'comfortable_3' | 'dense_4' | 'tv_5';
export type ThemeDeviceOptimization = 'adaptive_all' | 'mobile_thumb' | 'tv_cinema_focus';
export type ThemeFontScale = 'compact' | 'standard' | 'large_accessible';
export type ThemeMotionLevel = 'smooth' | 'minimal' | 'none';
export type ThemeIconPack = 'lucide_clean' | 'bold_solid' | 'fine_editorial' | 'duotone_tile';
export type ThemeNavMenuStyle = 'clean_text' | 'icons_and_labels' | 'mobile_thumb_dock';
export type ThemeIconTileStyle = 'bare' | 'soft_tint' | 'bordered_tile';
export type ThemeRtlDirection = 'auto' | 'ltr' | 'rtl';

export type ThemeIconSlot =
  | 'explore'
  | 'sell'
  | 'products'
  | 'real_estate'
  | 'auto'
  | 'messages'
  | 'activity'
  | 'profile'
  | 'support'
  | 'search'
  | 'filters'
  | 'location'
  | 'cart'
  | 'menu';

export type ThemeIconChoice =
  | 'compass'
  | 'globe'
  | 'sparkles'
  | 'layout_grid'
  | 'search'
  | 'scan_search'
  | 'plus'
  | 'tag'
  | 'megaphone'
  | 'camera'
  | 'zap'
  | 'flame'
  | 'gem'
  | 'package'
  | 'shopping_bag'
  | 'shopping_cart'
  | 'store'
  | 'box'
  | 'layers'
  | 'sofa'
  | 'watch'
  | 'smartphone'
  | 'cpu'
  | 'wrench'
  | 'briefcase'
  | 'building'
  | 'home'
  | 'landmark'
  | 'map_pin'
  | 'locate_fixed'
  | 'map'
  | 'radar'
  | 'key'
  | 'car'
  | 'gauge'
  | 'bike'
  | 'truck'
  | 'navigation'
  | 'message_square'
  | 'mail'
  | 'send'
  | 'messages_square'
  | 'activity'
  | 'bell'
  | 'bookmark'
  | 'bar_chart'
  | 'user'
  | 'shield_check'
  | 'award'
  | 'crown'
  | 'wallet'
  | 'credit_card'
  | 'life_buoy'
  | 'headphones'
  | 'shield'
  | 'help_circle'
  | 'sliders'
  | 'filter'
  | 'menu'
  | 'panel_left'
  | 'more_horizontal'
  | 'baby'
  | 'heart'
  | 'laptop'
  | 'music'
  | 'palette'
  | 'paw_print'
  | 'sprout'
  | 'utensils'
  | 'anchor'
  | 'tractor'
  | 'warehouse';

export interface SiteThemeConfig {
  id: string;
  templateId: SiteTemplateId;
  templateName: string;
  brandName: string;
  heroTitleOverride?: string;
  heroSubtitleOverride?: string;
  heroImageUrl?: string;
  showHeroVisual: boolean;
  primaryColor: string;
  accentColor: string;
  canvasBgLight: string;
  surfaceBgLight: string;
  canvasBgDark: string;
  surfaceBgDark: string;
  fontPairing: ThemeFontPairing;
  radiusStyle: ThemeRadiusStyle;
  surfaceStyle: ThemeSurfaceStyle;
  heroLayout: ThemeHeroLayout;
  cardStyle: ThemeCardStyle;
  gridDensity: ThemeGridDensity;
  deviceOptimization: ThemeDeviceOptimization;
  fontScale: ThemeFontScale;
  motionLevel: ThemeMotionLevel;
  iconPack: ThemeIconPack;
  navMenuStyle?: ThemeNavMenuStyle;
  iconTileStyle?: ThemeIconTileStyle;
  showCategoryIconBar?: boolean;
  rtlDirection?: ThemeRtlDirection;
  highContrastMode?: boolean;
  iconMap: Record<ThemeIconSlot, ThemeIconChoice>;
  tvSafeOverscan: boolean;
  active: boolean;
  updatedBy?: string;
  updatedAt?: unknown;
}

// =========================================================================
// Unified Multi-Domain Service Providers & Vercel-Ready Routing
// =========================================================================

export type ServiceDomainId =
  | 'media_storage'
  | 'video_streaming'
  | 'database_search'
  | 'payments'
  | 'auth_messaging'
  | 'maps_geo'
  | 'moderation_ai';

export type ServiceProviderRoleMode = 'primary' | 'fallback' | 'standby';

export type ServiceProviderType =
  | 'builtin_default'
  | 'cloud_partner'
  | 'regional_partner';

export type ServiceProviderStatus = 'active' | 'configured' | 'not_configured';

export interface ServiceProviderConfig {
  id: string;
  name: string;
  serviceDomain: ServiceDomainId;
  providerType: ServiceProviderType;
  roleMode: ServiceProviderRoleMode;
  status: ServiceProviderStatus;
  enabledCountries: string[];
  bucketOrZone?: string;
  region?: string;
  endpointUrl?: string;
  publicCdnUrl?: string;
  accountOrProjectId?: string;
  unsignedPreset?: string;
  directBrowserUpload: boolean;
  accessKeyHint?: string;
  hasSecretConfigured: boolean;
  notes?: string;
  updatedAt?: unknown;
}

export interface PublicServiceRoutingConfig {
  id: string;
  active: boolean;
  mediaPrimaryId: string;
  mediaFallbackId: string;
  cloudinaryCloudName?: string;
  cloudinaryUploadPreset?: string;
  supabaseUrl?: string;
  supabaseBucket?: string;
  videoPrimaryId: string;
  videoFallbackId?: string;
  searchPrimaryId: string;
  mapsPrimaryId: string;
  paymentPrimaryId: string;
  messagingPrimaryId: string;
  moderationPrimaryId: string;
  updatedAt?: unknown;
}

// =========================================================================
// Super Admin Reserved Usernames & Immutable Audit Logs
// =========================================================================

export const BUILTIN_RESERVED_USERNAMES: readonly string[] = [
  'admin',
  'administrator',
  'bikay',
  'bikayapp',
  'support',
  'help',
  'helpdesk',
  'official',
  'verified',
  'staff',
  'moderator',
  'security',
  'system',
  'root',
  'ceo',
  'founder',
  'owner',
  'superadmin',
  'escrow',
  'wallet',
  'payments',
  'safety',
  'trust',
];

export interface ReservedUsernameRecord {
  username: string;
  reason: string;
  reservedByUid: string;
  assignedToUid?: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AdminAuditAction =
  | 'login_as_account'
  | 'create_account'
  | 'reserve_username'
  | 'release_username'
  | 'assign_username'
  | 'listing_moderation'
  | 'moderate_listing'
  | 'bulk_approve'
  | 'listing_boost'
  | 'boost_listing'
  | 'listing_delete'
  | 'delete_listing'
  | 'ad_moderation'
  | 'moderate_ad'
  | 'kyc_decision'
  | 'order_dispute'
  | 'resolve_dispute'
  | 'wallet_control'
  | 'wallet_adjust'
  | 'feature_toggle'
  | 'team_role_change'
  | 'admin_role'
  | 'broadcast_notice'
  | 'team_notice'
  | 'support_reply'
  | 'report_decision'
  | 'admin_setting'
  | 'feed_sync'
  | 'profile_claim';

export interface AdminAuditLog {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: 'super_admin' | 'team_member';
  action: AdminAuditAction;
  targetType:
    | 'user'
    | 'listing'
    | 'ad'
    | 'order'
    | 'username'
    | 'team'
    | 'admin'
    | 'setting'
    | 'broadcast'
    | 'ticket'
    | 'report'
    | 'system'
    | 'wallet'
    | 'feed'
    | 'claim';
  targetId: string;
  countryCode?: string;
  summary: string;
  createdAt?: unknown;
}

export type FeedProviderType =
  | 'remotive_jobs'
  | 'arbeitnow_jobs'
  | 'shopify_json'
  | 'rss_atom_xml'
  | 'json_feed'
  | 'csv_manual';

export interface FeedSource {
  id: string;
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
  lastSyncedAt?: number;
  lastImportedCount?: number;
  lastStatusMessage?: string;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FeedPreviewItem {
  externalId: string;
  title: string;
  description: string;
  price: number;
  currency: CurrencyCode;
  category: ListingCategory;
  subcategory?: string;
  vertical: MarketplaceVertical;
  listingMode: ListingMode;
  condition: ListingCondition;
  countryCode: string;
  state: string;
  city: string;
  imageUrls: string[];
  sourceUrl?: string;
  sellerNameHint?: string;
  makeModel?: string;
  modelYear?: number;
  listingIntent?: 'For Sale' | 'For Rent';
}

export interface ProfileClaimRequest {
  id: string;
  targetProfileId: string;
  targetProfileName: string;
  claimantUid: string;
  claimantName: string;
  claimantEmail: string;
  businessPhone: string;
  websiteOrSocialProof?: string;
  note: string;
  countryCode: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedByUid?: string;
  reviewNote?: string;
  transferredListingCount?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// =========================================================================
// Multi-Shop Directory, Social Follow/Subscribe Graph & Product Engagements
// =========================================================================

export interface Shop {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerUsername?: string;
  shopName: string;
  shopUsername: string; // separate handle from profile @username
  tagline?: string;
  description?: string;
  category?: string;
  // Global Taxonomy v4 shop-category mapping
  primaryCategoryId?: string;
  approvedCategoryIds?: string[];
  shopTypeId?: string;
  businessVerificationStatus?: 'unverified' | 'pending' | 'verified' | 'rejected';
  logoUrl?: string;
  coverUrl?: string;
  countryCode: string;
  state?: string;
  city?: string;
  village?: string;
  codEnabled: boolean;
  localDeliveryFee?: number;
  nationalDeliveryFee?: number;
  buyLink?: string;
  whatsappOrPhone?: string;
  active: boolean;
  verified: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SocialConnection {
  id: string; // `${followerId}_${targetType}_${targetId}`
  followerId: string;
  followerName: string;
  targetType: 'user' | 'shop';
  targetId: string;
  targetOwnerId?: string;
  targetName: string;
  targetUsername?: string;
  subscribed: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ListingEngagement {
  id: string; // `${userId}_${listingId}`
  userId: string;
  userName: string;
  listingId: string;
  sellerId: string;
  shopId?: string;
  liked: boolean;
  interested: boolean;
  recommended: boolean;
  recommendNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

