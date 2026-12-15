import type {
  CloudStorageProviderId,
  PublicServiceRoutingConfig,
  ServiceDomainId,
  ServiceProviderConfig,
  ServiceProviderType,
} from '../types/marketplace';

export interface ServiceProviderFieldSpec {
  key:
    | 'accountOrProjectId'
    | 'bucketOrZone'
    | 'region'
    | 'endpointUrl'
    | 'publicCdnUrl'
    | 'unsignedPreset'
    | 'accessKey'
    | 'secretKey';
  label: string;
  placeholder: string;
  required: boolean;
  secret?: boolean;
  helperText?: string;
}

export interface ServiceProviderCatalogItem {
  id: string;
  shortName: string;
  name: string;
  serviceDomain: ServiceDomainId;
  providerType: ServiceProviderType;
  recommendationBadge?: 'Recommended Default' | 'Best for Global Scale' | 'Vercel Zero-Serverless' | 'Regional Partner';
  tagline: string;
  highlights: string[];
  vercelReady: boolean;
  supportsDirectUpload: boolean;
  defaultRegion?: string;
  defaultCountries: string[];
  linkedCloudStorageId?: CloudStorageProviderId;
  fields: ServiceProviderFieldSpec[];
}

export interface ServiceDomainMeta {
  id: ServiceDomainId;
  label: string;
  shortLabel: string;
  description: string;
  defaultRecommendation: string;
  globalScaleRecommendation: string;
}

export const SERVICE_DOMAINS: ServiceDomainMeta[] = [
  {
    id: 'media_storage',
    label: 'Pictures, Files & Media Storage',
    shortLabel: 'Pictures & Storage',
    description: 'Configure where listing photos, store banners, and chat files are uploaded and delivered globally.',
    defaultRecommendation: 'Firebase Cloud Storage or Cloudinary (Works out-of-the-box on bikay.vercel.app)',
    globalScaleRecommendation: 'Cloudflare R2 ($0 bandwidth fees) + Automatic Backup Fallback',
  },
  {
    id: 'video_streaming',
    label: 'Video Walkarounds & Video Ads',
    shortLabel: 'Videos & Streaming',
    description: 'Host and stream seller walkaround videos and sponsored video ads without lag.',
    defaultRecommendation: 'Direct MP4/WebM via Active Media Storage',
    globalScaleRecommendation: 'Bunny.net Stream or Cloudflare Stream (110+ edge PoPs)',
  },
  {
    id: 'database_search',
    label: 'Database, Search & Analytics',
    shortLabel: 'Data & Search',
    description: 'Real-time marketplace data, typo-tolerant global search, and accounting/analytics mirrors.',
    defaultRecommendation: 'Firebase Cloud Firestore (Real-time & offline PWA sync)',
    globalScaleRecommendation: 'Typesense or Algolia Search + PostgreSQL / Cloud SQL Mirror',
  },
  {
    id: 'payments',
    label: 'Payments, Boosts & Escrow Gateways',
    shortLabel: 'Payments & Gateways',
    description: 'Accept cards, wallets, and local mobile payments per country for boosts, ads, and orders.',
    defaultRecommendation: 'Bikay Wallet & Verified COD (Built-in Default)',
    globalScaleRecommendation: 'Stripe / Lemon Squeezy (Global) + Country Wallets (Safepay/JazzCash, Razorpay, PayTabs)',
  },
  {
    id: 'auth_messaging',
    label: 'Login, SMS OTP & Notifications',
    shortLabel: 'Auth, OTP & Email',
    description: 'Verify seller phone numbers, send order receipts, and deliver push alerts globally.',
    defaultRecommendation: 'Firebase Auth + Web Push (Built-in Default)',
    globalScaleRecommendation: 'WhatsApp Cloud API / Twilio OTP + Resend Email',
  },
  {
    id: 'maps_geo',
    label: 'Maps, Geolocation & Radius Search',
    shortLabel: 'Maps & Locations',
    description: 'Display listing pickup zones, country/province/island selectors, and nearby radius search.',
    defaultRecommendation: 'Built-in Global Country/City/Island Directory + OpenStreetMap',
    globalScaleRecommendation: 'Google Maps Platform or Mapbox Global',
  },
  {
    id: 'moderation_ai',
    label: 'Safety, Spam & AI Moderation',
    shortLabel: 'AI & Safety',
    description: 'Auto-screen listing photos, scam keywords, and ad policy compliance before publishing.',
    defaultRecommendation: 'Bikay Spam Guard + Gemini AI (Built-in Default)',
    globalScaleRecommendation: 'Google Cloud Vision SafeSearch or Sightengine Video Moderation',
  },
];

export const SERVICE_PROVIDER_CATALOG: ServiceProviderCatalogItem[] = [
  // =========================================================================
  // 1. MEDIA STORAGE (PICTURES & FILES)
  // =========================================================================
  {
    id: 'media_local',
    shortName: 'Local Disk',
    name: 'Local Server Storage (Preview Default)',
    serviceDomain: 'media_storage',
    providerType: 'builtin_default',
    tagline: 'Instant local ./uploads folder for AI Studio preview & Node VPS testing (not persistent on Vercel).',
    highlights: ['Zero keys needed', 'Preview & local VPS only', 'Use Cloud Storage for Vercel'],
    vercelReady: false,
    supportsDirectUpload: false,
    defaultRegion: 'server-local',
    defaultCountries: ['GLOBAL'],
    linkedCloudStorageId: 'local',
    fields: [],
  },
  {
    id: 'media_firebase_storage',
    shortName: 'Firebase Storage',
    name: 'Firebase Cloud Storage (Vercel-Ready Default)',
    serviceDomain: 'media_storage',
    providerType: 'builtin_default',
    recommendationBadge: 'Recommended Default',
    tagline: 'Uploads straight from buyer/seller phones using your existing Firebase project — zero Vercel size limits.',
    highlights: ['Works on bikay.vercel.app immediately', 'Direct browser SDK upload', 'Backed by Google Cloud'],
    vercelReady: true,
    supportsDirectUpload: true,
    defaultRegion: 'global',
    defaultCountries: ['GLOBAL'],
    linkedCloudStorageId: 'firebase_storage',
    fields: [
      { key: 'accountOrProjectId', label: 'Firebase Project ID', placeholder: 'bikayapp', required: true },
      { key: 'bucketOrZone', label: 'Storage Bucket', placeholder: 'bikayapp.firebasestorage.app', required: true },
      { key: 'publicCdnUrl', label: 'Public Base URL (Optional)', placeholder: 'https://firebasestorage.googleapis.com/v0/b/bikayapp.firebasestorage.app', required: false },
      { key: 'accessKey', label: 'Service Account Email (Optional for server)', placeholder: 'firebase-adminsdk@bikayapp.iam.gserviceaccount.com', required: false },
      { key: 'secretKey', label: 'Service Token / Key (Optional for server)', placeholder: 'Leave blank for client Firebase SDK upload', required: false, secret: true },
    ],
  },
  {
    id: 'media_cloudinary',
    shortName: 'Cloudinary',
    name: 'Cloudinary Media CDN',
    serviceDomain: 'media_storage',
    providerType: 'cloud_partner',
    recommendationBadge: 'Vercel Zero-Serverless',
    tagline: 'Auto WebP/AVIF compression, thumbnails & direct browser uploads with generous free tier.',
    highlights: ['Direct unsigned or signed browser upload', 'Auto resize & WebP', 'Great for Vercel + Mobile'],
    vercelReady: true,
    supportsDirectUpload: true,
    defaultRegion: 'global-cdn',
    defaultCountries: ['GLOBAL'],
    linkedCloudStorageId: 'cloudinary',
    fields: [
      { key: 'bucketOrZone', label: 'Cloud Name', placeholder: 'e.g. bikay-media', required: true },
      { key: 'unsignedPreset', label: 'Unsigned Upload Preset (for direct Vercel uploads)', placeholder: 'e.g. bikay_unsigned', required: false },
      { key: 'accountOrProjectId', label: 'Folder Prefix', placeholder: 'e.g. bikay_uploads', required: false },
      { key: 'publicCdnUrl', label: 'Delivery CDN Domain (Optional)', placeholder: 'https://res.cloudinary.com/bikay-media', required: false },
      { key: 'accessKey', label: 'API Key (Optional if unsigned preset used)', placeholder: 'Enter Cloudinary API Key', required: false },
      { key: 'secretKey', label: 'API Secret (Optional if unsigned preset used)', placeholder: 'Enter Cloudinary API Secret', required: false, secret: true },
    ],
  },
  {
    id: 'media_cloudflare_r2',
    shortName: 'Cloudflare R2',
    name: 'Cloudflare R2 Object Storage',
    serviceDomain: 'media_storage',
    providerType: 'cloud_partner',
    recommendationBadge: 'Best for Global Scale',
    tagline: 'Zero egress bandwidth fees worldwide + presigned direct browser uploads for massive traffic.',
    highlights: ['$0 bandwidth fees globally', 'Presigned direct browser PUT', 'Saves 80-95% at scale'],
    vercelReady: true,
    supportsDirectUpload: true,
    defaultRegion: 'auto',
    defaultCountries: ['GLOBAL'],
    linkedCloudStorageId: 'cloudflare_r2',
    fields: [
      { key: 'accountOrProjectId', label: 'Cloudflare Account ID', placeholder: 'e.g. 8a4f2d1c9b0e3a7f...', required: true },
      { key: 'bucketOrZone', label: 'R2 Bucket Name', placeholder: 'e.g. bikay-marketplace-media', required: true },
      { key: 'region', label: 'Region', placeholder: 'auto', required: false },
      { key: 'publicCdnUrl', label: 'Public Custom Domain / R2.dev URL', placeholder: 'https://media.yourdomain.com', required: true },
      { key: 'accessKey', label: 'R2 Access Key ID', placeholder: 'Enter R2 Access Key ID', required: true },
      { key: 'secretKey', label: 'R2 Secret Access Key', placeholder: 'Enter R2 Secret Access Key', required: true, secret: true },
    ],
  },
  {
    id: 'media_bunny_cdn',
    shortName: 'Bunny.net',
    name: 'Bunny.net Edge Storage & CDN',
    serviceDomain: 'media_storage',
    providerType: 'cloud_partner',
    tagline: 'Ultra-low-cost global storage & CDN across 110+ PoPs in Asia, Middle East, Europe & Americas.',
    highlights: ['~$0.01/GB global delivery', '110+ edge servers', 'Great for South Asia & MENA'],
    vercelReady: true,
    supportsDirectUpload: false,
    defaultRegion: 'de',
    defaultCountries: ['GLOBAL'],
    linkedCloudStorageId: 'bunny_cdn',
    fields: [
      { key: 'bucketOrZone', label: 'Storage Zone Name', placeholder: 'e.g. bikay-storage', required: true },
      { key: 'endpointUrl', label: 'Storage API Host', placeholder: 'https://storage.bunnycdn.com', required: true },
      { key: 'publicCdnUrl', label: 'Pull Zone CDN URL', placeholder: 'https://bikay-media.b-cdn.net', required: true },
      { key: 'secretKey', label: 'Storage Zone AccessKey', placeholder: 'Enter Bunny Storage AccessKey', required: true, secret: true },
    ],
  },
  {
    id: 'media_supabase',
    shortName: 'Supabase Storage',
    name: 'Supabase Storage Bucket',
    serviceDomain: 'media_storage',
    providerType: 'cloud_partner',
    tagline: 'CDN-backed S3 object buckets with simple direct REST uploads.',
    highlights: ['Direct REST upload', 'Built-in image transforms', 'Simple bucket rules'],
    vercelReady: true,
    supportsDirectUpload: true,
    defaultRegion: 'global',
    defaultCountries: ['GLOBAL'],
    linkedCloudStorageId: 'supabase_storage',
    fields: [
      { key: 'endpointUrl', label: 'Supabase Project URL', placeholder: 'https://xyzcompany.supabase.co', required: true },
      { key: 'bucketOrZone', label: 'Public Bucket Name', placeholder: 'e.g. bikay-media', required: true },
      { key: 'publicCdnUrl', label: 'Public Bucket Base URL (Optional)', placeholder: 'https://xyzcompany.supabase.co/storage/v1/object/public/bikay-media', required: false },
      { key: 'accessKey', label: 'Public Anon Key (for direct client upload)', placeholder: 'eyJ...', required: false },
      { key: 'secretKey', label: 'Service Role Key (for server upload)', placeholder: 'Enter service_role key', required: false, secret: true },
    ],
  },
  {
    id: 'media_aws_s3',
    shortName: 'Amazon S3',
    name: 'Amazon S3 + CloudFront',
    serviceDomain: 'media_storage',
    providerType: 'cloud_partner',
    tagline: 'Enterprise AWS S3 bucket with presigned direct uploads and CloudFront CDN.',
    highlights: ['Presigned direct browser PUT', '11-nines durability', 'CloudFront CDN ready'],
    vercelReady: true,
    supportsDirectUpload: true,
    defaultRegion: 'us-east-1',
    defaultCountries: ['GLOBAL'],
    linkedCloudStorageId: 'aws_s3',
    fields: [
      { key: 'bucketOrZone', label: 'S3 Bucket Name', placeholder: 'e.g. bikay-assets-prod', required: true },
      { key: 'region', label: 'AWS Region', placeholder: 'us-east-1', required: true },
      { key: 'publicCdnUrl', label: 'CloudFront / S3 Base URL', placeholder: 'https://d1234abcd.cloudfront.net', required: true },
      { key: 'accessKey', label: 'AWS Access Key ID', placeholder: 'AKIA...', required: true },
      { key: 'secretKey', label: 'AWS Secret Access Key', placeholder: 'Enter AWS Secret Access Key', required: true, secret: true },
    ],
  },
  {
    id: 'media_gcs',
    shortName: 'Google Cloud Storage',
    name: 'Google Cloud Storage (GCS)',
    serviceDomain: 'media_storage',
    providerType: 'cloud_partner',
    tagline: 'Multi-region Google Cloud buckets with HMAC presigned direct uploads.',
    highlights: ['Presigned direct PUT', 'Cloud Run native', 'Multi-region redundancy'],
    vercelReady: true,
    supportsDirectUpload: true,
    defaultRegion: 'us-central1',
    defaultCountries: ['GLOBAL'],
    linkedCloudStorageId: 'google_cloud_storage',
    fields: [
      { key: 'accountOrProjectId', label: 'GCP Project ID', placeholder: 'bikayapp', required: true },
      { key: 'bucketOrZone', label: 'GCS Bucket Name', placeholder: 'bikay-media-prod', required: true },
      { key: 'region', label: 'Bucket Location', placeholder: 'us-central1', required: true },
      { key: 'publicCdnUrl', label: 'Public Storage / CDN URL', placeholder: 'https://storage.googleapis.com/bikay-media-prod', required: true },
      { key: 'accessKey', label: 'GCS HMAC Access Key', placeholder: 'GOOG1E...', required: true },
      { key: 'secretKey', label: 'GCS HMAC Secret Key', placeholder: 'Enter GCS HMAC Secret', required: true, secret: true },
    ],
  },
  {
    id: 'media_custom_s3',
    shortName: 'Custom S3 / Wasabi',
    name: 'Custom S3 / MinIO / Wasabi / Backblaze',
    serviceDomain: 'media_storage',
    providerType: 'cloud_partner',
    tagline: 'Connect any S3-compatible bucket (Wasabi, DigitalOcean, Backblaze B2, MinIO).',
    highlights: ['Presigned direct PUT', 'No vendor lock-in', 'Custom CDN domain'],
    vercelReady: true,
    supportsDirectUpload: true,
    defaultRegion: 'us-east-1',
    defaultCountries: ['GLOBAL'],
    linkedCloudStorageId: 'custom_s3',
    fields: [
      { key: 'endpointUrl', label: 'S3 Endpoint URL', placeholder: 'https://s3.wasabisys.com', required: true },
      { key: 'bucketOrZone', label: 'Bucket Name', placeholder: 'bikay-uploads', required: true },
      { key: 'region', label: 'Region', placeholder: 'us-east-1', required: true },
      { key: 'publicCdnUrl', label: 'Public Base / CDN URL', placeholder: 'https://media.yourdomain.com', required: true },
      { key: 'accessKey', label: 'Access Key ID', placeholder: 'Enter Access Key ID', required: true },
      { key: 'secretKey', label: 'Secret Access Key', placeholder: 'Enter Secret Access Key', required: true, secret: true },
    ],
  },

  // =========================================================================
  // 2. VIDEO STREAMING (WALKAROUNDS & VIDEO ADS)
  // =========================================================================
  {
    id: 'video_builtin_direct',
    shortName: 'Active Media Video',
    name: 'Direct MP4/WebM (Uses Active Media Storage)',
    serviceDomain: 'video_streaming',
    providerType: 'builtin_default',
    recommendationBadge: 'Recommended Default',
    tagline: 'Automatically routes walkaround and ad videos to your active Media Storage provider with zero extra cost.',
    highlights: ['Zero extra setup', 'Supports MP4 & WebM', 'Uses primary & fallback storage'],
    vercelReady: true,
    supportsDirectUpload: true,
    defaultCountries: ['GLOBAL'],
    fields: [],
  },
  {
    id: 'video_bunny_stream',
    shortName: 'Bunny Stream',
    name: 'Bunny.net Video Stream (HLS Adaptive)',
    serviceDomain: 'video_streaming',
    providerType: 'cloud_partner',
    recommendationBadge: 'Best for Global Scale',
    tagline: 'Auto-transcodes seller videos into smooth 360p/720p/1080p adaptive streams globally.',
    highlights: ['Smooth buffering on 3G/4G', 'Free encoding', '~$0.01/GB worldwide'],
    vercelReady: true,
    supportsDirectUpload: true,
    defaultCountries: ['GLOBAL'],
    fields: [
      { key: 'accountOrProjectId', label: 'Video Library ID', placeholder: 'e.g. 248910', required: true },
      { key: 'publicCdnUrl', label: 'CDN Hostname', placeholder: 'https://vz-123abc.b-cdn.net', required: true },
      { key: 'secretKey', label: 'Stream API Key', placeholder: 'Enter Bunny Stream API Key', required: true, secret: true },
    ],
  },
  {
    id: 'video_cloudflare_stream',
    shortName: 'Cloudflare Stream',
    name: 'Cloudflare Stream Global Video',
    serviceDomain: 'video_streaming',
    providerType: 'cloud_partner',
    tagline: 'Serverless video encoding and adaptive global playback with per-minute pricing.',
    highlights: ['Zero egress charges', 'Direct creator uploads', 'Auto thumbnails'],
    vercelReady: true,
    supportsDirectUpload: true,
    defaultCountries: ['GLOBAL'],
    fields: [
      { key: 'accountOrProjectId', label: 'Cloudflare Account ID', placeholder: 'e.g. 8a4f2d1c9b0e3a7f...', required: true },
      { key: 'publicCdnUrl', label: 'Customer Subdomain', placeholder: 'https://customer-xyz.cloudflarestream.com', required: true },
      { key: 'secretKey', label: 'Stream API Token', placeholder: 'Enter Cloudflare API Token', required: true, secret: true },
    ],
  },

  // =========================================================================
  // 3. DATABASE, SEARCH & ANALYTICS
  // =========================================================================
  {
    id: 'db_firestore_default',
    shortName: 'Cloud Firestore',
    name: 'Firebase Cloud Firestore (Built-in Default)',
    serviceDomain: 'database_search',
    providerType: 'builtin_default',
    recommendationBadge: 'Recommended Default',
    tagline: 'Active real-time marketplace database powering listings, chat, escrow, ads, and admin governance.',
    highlights: ['Live real-time sync', 'Offline PWA cache', 'Already active'],
    vercelReady: true,
    supportsDirectUpload: false,
    defaultCountries: ['GLOBAL'],
    fields: [],
  },
  {
    id: 'search_typesense',
    shortName: 'Typesense Search',
    name: 'Typesense Instant Search Cloud',
    serviceDomain: 'database_search',
    providerType: 'cloud_partner',
    recommendationBadge: 'Best for Global Scale',
    tagline: 'Sub-20ms typo-tolerant marketplace search, faceted price filters & geo-radius ranking.',
    highlights: ['Handles millions of listings', 'Typo tolerance', 'Low fixed monthly cost'],
    vercelReady: true,
    supportsDirectUpload: false,
    defaultCountries: ['GLOBAL'],
    fields: [
      { key: 'endpointUrl', label: 'Cluster Host URL', placeholder: 'https://xyz.a1.typesense.net', required: true },
      { key: 'bucketOrZone', label: 'Listings Collection Name', placeholder: 'bikay_listings', required: true },
      { key: 'accessKey', label: 'Search-Only Public Key', placeholder: 'Enter Search-Only Key', required: true },
      { key: 'secretKey', label: 'Admin Write API Key', placeholder: 'Enter Admin API Key', required: true, secret: true },
    ],
  },
  {
    id: 'search_algolia',
    shortName: 'Algolia Search',
    name: 'Algolia Enterprise Search',
    serviceDomain: 'database_search',
    providerType: 'cloud_partner',
    tagline: 'AI-powered global marketplace search, synonyms, and personalized ranking.',
    highlights: ['Global replica nodes', 'Instant autocomplete', 'Typo & synonym AI'],
    vercelReady: true,
    supportsDirectUpload: false,
    defaultCountries: ['GLOBAL'],
    fields: [
      { key: 'accountOrProjectId', label: 'Algolia Application ID', placeholder: 'e.g. X1Y2Z3A4B5', required: true },
      { key: 'bucketOrZone', label: 'Index Name', placeholder: 'bikay_listings_prod', required: true },
      { key: 'accessKey', label: 'Search-Only API Key', placeholder: 'Enter Search-Only Key', required: true },
      { key: 'secretKey', label: 'Admin Indexing Key', placeholder: 'Enter Admin Key', required: true, secret: true },
    ],
  },
  {
    id: 'db_cloudsql_postgres',
    shortName: 'Postgres / Cloud SQL',
    name: 'PostgreSQL / Supabase / Google Cloud SQL',
    serviceDomain: 'database_search',
    providerType: 'cloud_partner',
    tagline: 'Optional SQL ledger mirror for financial reconciliation, tax exports, and BI dashboards.',
    highlights: ['Relational SQL reporting', 'Escrow audit exports', 'Multi-region backups'],
    vercelReady: true,
    supportsDirectUpload: false,
    defaultCountries: ['GLOBAL'],
    fields: [
      { key: 'endpointUrl', label: 'Database Host / REST Endpoint', placeholder: 'https://your-db-endpoint.example.com', required: true },
      { key: 'bucketOrZone', label: 'Database / Schema Name', placeholder: 'bikay_ledger', required: true },
      { key: 'secretKey', label: 'Connection Secret / Service Key', placeholder: 'Enter server secret', required: true, secret: true },
    ],
  },

  // =========================================================================
  // 4. PAYMENTS & COUNTRY GATEWAYS
  // =========================================================================
  {
    id: 'pay_builtin_cod',
    shortName: 'Wallet & Verified COD',
    name: 'Bikay Wallet & Verified Cash on Delivery (Default)',
    serviceDomain: 'payments',
    providerType: 'builtin_default',
    recommendationBadge: 'Recommended Default',
    tagline: 'Built-in escrow wallet, P2P transfers, and verified Cash on Delivery requiring zero merchant KYC.',
    highlights: ['Active in all countries', 'Zero gateway fees', 'Instant boost & escrow testing'],
    vercelReady: true,
    supportsDirectUpload: false,
    defaultCountries: ['GLOBAL'],
    fields: [],
  },
  {
    id: 'pay_stripe',
    shortName: 'Stripe Global',
    name: 'Stripe (Cards, Apple Pay & Google Pay)',
    serviceDomain: 'payments',
    providerType: 'cloud_partner',
    recommendationBadge: 'Best for Global Scale',
    tagline: 'Accept Visa, Mastercard, Apple Pay & Google Pay across 45+ countries and 135+ currencies.',
    highlights: ['135+ currencies', 'Marketplace Connect payouts', 'Subscriptions & Boosts'],
    vercelReady: true,
    supportsDirectUpload: false,
    defaultCountries: ['US', 'GB', 'AE', 'CA', 'EU', 'AU', 'SG'],
    fields: [
      { key: 'accessKey', label: 'Publishable Key (pk_...)', placeholder: 'pk_live_...', required: true },
      { key: 'secretKey', label: 'Secret Key (sk_...)', placeholder: 'sk_live_...', required: true, secret: true },
      { key: 'endpointUrl', label: 'Webhook Endpoint (Optional)', placeholder: 'https://bikay.vercel.app/api/webhooks/stripe', required: false },
    ],
  },
  {
    id: 'pay_lemonsqueezy',
    shortName: 'Lemon Squeezy',
    name: 'Lemon Squeezy / Paddle (Global Merchant of Record)',
    serviceDomain: 'payments',
    providerType: 'cloud_partner',
    tagline: 'Handles global taxes and Stripe cards worldwide even if your business is outside Stripe regions.',
    highlights: ['Works from almost any country', 'Auto VAT/tax handling', 'Cards & PayPal built-in'],
    vercelReady: true,
    supportsDirectUpload: false,
    defaultCountries: ['GLOBAL'],
    fields: [
      { key: 'accountOrProjectId', label: 'Store ID', placeholder: 'e.g. 92410', required: true },
      { key: 'secretKey', label: 'API Key', placeholder: 'Enter Lemon Squeezy API Key', required: true, secret: true },
    ],
  },
  {
    id: 'pay_safepay_pk',
    shortName: 'Safepay / JazzCash PK',
    name: 'Safepay / PayFast / JazzCash & Easypaisa (Pakistan)',
    serviceDomain: 'payments',
    providerType: 'regional_partner',
    recommendationBadge: 'Regional Partner',
    tagline: 'Local PKR debit/credit cards, JazzCash, Easypaisa, and Raast wallet checkouts in Pakistan.',
    highlights: ['JazzCash & Easypaisa', 'PKR local cards', 'Fast PKR settlements'],
    vercelReady: true,
    supportsDirectUpload: false,
    defaultCountries: ['PK'],
    fields: [
      { key: 'endpointUrl', label: 'Gateway Environment URL', placeholder: 'https://api.getsafepay.com', required: true },
      { key: 'accessKey', label: 'Merchant Public / Tracker Key', placeholder: 'sec_...', required: true },
      { key: 'secretKey', label: 'Merchant Secret Key', placeholder: 'Enter merchant secret', required: true, secret: true },
    ],
  },
  {
    id: 'pay_razorpay_in',
    shortName: 'Razorpay India',
    name: 'Razorpay (UPI, NetBanking & RuPay)',
    serviceDomain: 'payments',
    providerType: 'regional_partner',
    recommendationBadge: 'Regional Partner',
    tagline: 'Instant UPI QR, PhonePe, Google Pay, NetBanking & RuPay support across India.',
    highlights: ['Instant UPI', 'INR settlements', 'Escrow Route splits'],
    vercelReady: true,
    supportsDirectUpload: false,
    defaultCountries: ['IN'],
    fields: [
      { key: 'accessKey', label: 'Key ID (rzp_...)', placeholder: 'rzp_live_...', required: true },
      { key: 'secretKey', label: 'Key Secret', placeholder: 'Enter Razorpay Secret', required: true, secret: true },
    ],
  },
  {
    id: 'pay_paytabs_mena',
    shortName: 'PayTabs MENA',
    name: 'PayTabs (Mada, Sadad & Gulf Cards)',
    serviceDomain: 'payments',
    providerType: 'regional_partner',
    recommendationBadge: 'Regional Partner',
    tagline: 'Local Gulf payment methods across UAE, Saudi Arabia, Qatar, Kuwait, Oman & Egypt.',
    highlights: ['Mada & KNET cards', 'AED / SAR / EGP', 'MENA local checkout'],
    vercelReady: true,
    supportsDirectUpload: false,
    defaultCountries: ['AE', 'SA', 'QA', 'KW', 'OM', 'BH', 'EG'],
    fields: [
      { key: 'accountOrProjectId', label: 'Profile ID', placeholder: 'e.g. 104822', required: true },
      { key: 'endpointUrl', label: 'Regional API Host', placeholder: 'https://secure.paytabs.com', required: true },
      { key: 'secretKey', label: 'Server Key', placeholder: 'Enter PayTabs Server Key', required: true, secret: true },
    ],
  },

  // =========================================================================
  // 5. AUTH, OTP & MESSAGING
  // =========================================================================
  {
    id: 'msg_firebase_default',
    shortName: 'Firebase Auth & Push',
    name: 'Firebase Auth & Web Push (Default)',
    serviceDomain: 'auth_messaging',
    providerType: 'builtin_default',
    recommendationBadge: 'Recommended Default',
    tagline: 'Google Sign-In, verified Email links, and in-app real-time notifications out of the box.',
    highlights: ['Google Sign-In active', 'Real-time inbox alerts', 'Zero SMS bill'],
    vercelReady: true,
    supportsDirectUpload: false,
    defaultCountries: ['GLOBAL'],
    fields: [],
  },
  {
    id: 'msg_whatsapp_otp',
    shortName: 'WhatsApp OTP',
    name: 'WhatsApp Business Cloud API (OTP & Order Alerts)',
    serviceDomain: 'auth_messaging',
    providerType: 'cloud_partner',
    recommendationBadge: 'Best for Global Scale',
    tagline: 'Verify seller phone numbers and deliver escrow codes on WhatsApp at up to 70% lower cost than SMS.',
    highlights: ['High delivery in Asia/MENA/LatAm', 'Trusted seller phone badge', 'Official Meta API'],
    vercelReady: true,
    supportsDirectUpload: false,
    defaultCountries: ['GLOBAL'],
    fields: [
      { key: 'accountOrProjectId', label: 'Phone Number ID', placeholder: 'e.g. 1092837465', required: true },
      { key: 'secretKey', label: 'Permanent Access Token', placeholder: 'Enter Meta Cloud Token', required: true, secret: true },
    ],
  },
  {
    id: 'msg_twilio_sms',
    shortName: 'Twilio SMS OTP',
    name: 'Twilio Verify (Global SMS OTP)',
    serviceDomain: 'auth_messaging',
    providerType: 'cloud_partner',
    tagline: 'Global carrier SMS OTP verification across 180+ countries.',
    highlights: ['180+ countries', 'Carrier fraud protection', 'Fallback voice OTP'],
    vercelReady: true,
    supportsDirectUpload: false,
    defaultCountries: ['GLOBAL'],
    fields: [
      { key: 'accountOrProjectId', label: 'Account SID', placeholder: 'AC...', required: true },
      { key: 'bucketOrZone', label: 'Verify Service SID', placeholder: 'VA...', required: true },
      { key: 'secretKey', label: 'Auth Token', placeholder: 'Enter Twilio Auth Token', required: true, secret: true },
    ],
  },
  {
    id: 'msg_resend_email',
    shortName: 'Resend Email',
    name: 'Resend Transactional Emails',
    serviceDomain: 'auth_messaging',
    providerType: 'cloud_partner',
    tagline: 'Send order receipts, verification approvals, and ad campaign alerts with clean deliverability.',
    highlights: ['3,000 free emails/mo', 'Custom bikay domain SPF/DKIM', 'Fast REST API'],
    vercelReady: true,
    supportsDirectUpload: false,
    defaultCountries: ['GLOBAL'],
    fields: [
      { key: 'accountOrProjectId', label: 'Verified Sender Email', placeholder: 'alerts@bikay.app', required: true },
      { key: 'secretKey', label: 'Resend API Key (re_...)', placeholder: 're_...', required: true, secret: true },
    ],
  },

  // =========================================================================
  // 6. MAPS & GEOLOCATION
  // =========================================================================
  {
    id: 'geo_osm_default',
    shortName: 'Global Directory + OSM',
    name: 'Built-in Global Country/City/Island Selector + OSM (Default)',
    serviceDomain: 'maps_geo',
    providerType: 'builtin_default',
    recommendationBadge: 'Recommended Default',
    tagline: 'Auto-detects country, province, city, village & island with zero API cost.',
    highlights: ['100% free', 'Auto language & currency sync', 'Island & village coverage'],
    vercelReady: true,
    supportsDirectUpload: false,
    defaultCountries: ['GLOBAL'],
    fields: [],
  },
  {
    id: 'geo_google_maps',
    shortName: 'Google Maps',
    name: 'Google Maps Platform (Places & Street Maps)',
    serviceDomain: 'maps_geo',
    providerType: 'cloud_partner',
    recommendationBadge: 'Best for Global Scale',
    tagline: 'Accurate worldwide street autocomplete, safe meetup zone pins, and distance calculation.',
    highlights: ['Global street accuracy', 'Places autocomplete', 'Safe-zone pins'],
    vercelReady: true,
    supportsDirectUpload: false,
    defaultCountries: ['GLOBAL'],
    fields: [
      { key: 'accessKey', label: 'Browser Maps Key (VITE_GOOGLE_MAPS_API_KEY)', placeholder: 'AIza...', required: true },
      { key: 'secretKey', label: 'Server Geocoding Key (Optional)', placeholder: 'Enter server key', required: false, secret: true },
    ],
  },
  {
    id: 'geo_mapbox',
    shortName: 'Mapbox Global',
    name: 'Mapbox Vector Maps & Geocoding',
    serviceDomain: 'maps_geo',
    providerType: 'cloud_partner',
    tagline: 'Lightweight customizable maps with 50,000 free monthly map loads.',
    highlights: ['50k free loads/mo', 'Custom dark/light styling', 'Fast mobile vectors'],
    vercelReady: true,
    supportsDirectUpload: false,
    defaultCountries: ['GLOBAL'],
    fields: [
      { key: 'accessKey', label: 'Public Access Token (pk....)', placeholder: 'pk.eyJ1...', required: true },
      { key: 'secretKey', label: 'Secret Token (Optional)', placeholder: 'sk.eyJ1...', required: false, secret: true },
    ],
  },

  // =========================================================================
  // 7. SAFETY & AI MODERATION
  // =========================================================================
  {
    id: 'ai_gemini_default',
    shortName: 'Spam Guard + Gemini',
    name: 'Bikay Spam Guard + Gemini AI (Default)',
    serviceDomain: 'moderation_ai',
    providerType: 'builtin_default',
    recommendationBadge: 'Recommended Default',
    tagline: 'Screens prohibited keywords, listing scams, and ad copy automatically with admin queue override.',
    highlights: ['Built-in keyword shield', 'Listing quality check', 'Instant moderation macros'],
    vercelReady: true,
    supportsDirectUpload: false,
    defaultCountries: ['GLOBAL'],
    fields: [],
  },
  {
    id: 'ai_sightengine',
    shortName: 'Sightengine Vision',
    name: 'Sightengine Auto Photo & Video Moderation',
    serviceDomain: 'moderation_ai',
    providerType: 'cloud_partner',
    recommendationBadge: 'Best for Global Scale',
    tagline: 'Automatically rejects NSFW, weapons, scam QR overlays, and counterfeit watermarks on upload.',
    highlights: ['Photo + video scan', 'Scam watermark detector', 'Real-time webhook'],
    vercelReady: true,
    supportsDirectUpload: false,
    defaultCountries: ['GLOBAL'],
    fields: [
      { key: 'accessKey', label: 'API User', placeholder: 'Enter Sightengine API User', required: true },
      { key: 'secretKey', label: 'API Secret', placeholder: 'Enter Sightengine Secret', required: true, secret: true },
    ],
  },
];

export const DEFAULT_SERVICE_PROVIDERS: ServiceProviderConfig[] =
  SERVICE_PROVIDER_CATALOG.map((item) => {
    const isDefaultPrimary = item.recommendationBadge === 'Recommended Default';
    return {
      id: item.id,
      name: item.name,
      serviceDomain: item.serviceDomain,
      providerType: item.providerType,
      roleMode: isDefaultPrimary ? 'primary' : item.id === 'media_cloudinary' ? 'fallback' : 'standby',
      status: isDefaultPrimary ? 'active' : 'not_configured',
      enabledCountries: item.defaultCountries,
      bucketOrZone: item.id === 'media_local' ? './uploads' : item.id === 'media_firebase_storage' ? 'bikayapp.firebasestorage.app' : '',
      region: item.defaultRegion || '',
      endpointUrl: '',
      publicCdnUrl: item.id === 'media_local' ? '/uploads' : '',
      accountOrProjectId: item.id === 'media_firebase_storage' ? 'bikayapp' : '',
      unsignedPreset: '',
      directBrowserUpload: item.supportsDirectUpload,
      accessKeyHint: item.providerType === 'builtin_default' ? 'built-in' : '',
      hasSecretConfigured: item.providerType === 'builtin_default',
      notes: isDefaultPrimary ? 'Active built-in default provider.' : '',
    };
  });

export const DEFAULT_PUBLIC_SERVICE_ROUTING: PublicServiceRoutingConfig = {
  id: 'global',
  active: true,
  mediaPrimaryId: 'media_firebase_storage',
  mediaFallbackId: 'media_local',
  cloudinaryCloudName: '',
  cloudinaryUploadPreset: '',
  supabaseUrl: '',
  supabaseBucket: '',
  videoPrimaryId: 'video_builtin_direct',
  videoFallbackId: '',
  searchPrimaryId: 'db_firestore_default',
  mapsPrimaryId: 'geo_osm_default',
  paymentPrimaryId: 'pay_builtin_cod',
  messagingPrimaryId: 'msg_firebase_default',
  moderationPrimaryId: 'ai_gemini_default',
};

export function getServiceProviderCatalogItem(id: string): ServiceProviderCatalogItem {
  return (
    SERVICE_PROVIDER_CATALOG.find((p) => p.id === id) || SERVICE_PROVIDER_CATALOG[0]
  );
}

export function mapServiceMediaIdToCloudStorageId(
  serviceProviderId: string
): CloudStorageProviderId | null {
  const item = SERVICE_PROVIDER_CATALOG.find((p) => p.id === serviceProviderId);
  return item?.linkedCloudStorageId || null;
}

export function mapCloudStorageIdToServiceMediaId(
  cloudStorageId: CloudStorageProviderId
): string {
  const found = SERVICE_PROVIDER_CATALOG.find(
    (p) => p.linkedCloudStorageId === cloudStorageId
  );
  return found?.id || 'media_local';
}
