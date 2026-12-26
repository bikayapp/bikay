import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT_DIR = path.resolve(__dirname, '..', '..');

export const PORT = 3000;

export const SUPER_ADMIN_EMAIL = 'bikayapp@gmail.com';

export const ALL_ADMIN_PERMISSIONS = [
  'moderation',
  'support',
  'catalog',
  'ads',
  'users_kyc',
  'orders_disputes',
  'broadcast',
  'feed_import',
  'feature_controls',
] as const;

export const UPLOADS_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.resolve(ROOT_DIR, 'uploads');

// Ephemeral fallback avoids predictable static signing secrets if SESSION_SECRET is unset
const EPHEMERAL_OTP_KEY = crypto.randomBytes(32).toString('hex');
export const OTP_SIGNING_KEY = process.env.SESSION_SECRET?.trim() || EPHEMERAL_OTP_KEY;

export const VALID_CURRENCIES = new Set([
  'USD', 'EUR', 'GBP', 'INR', 'AED', 'CAD', 'JPY', 'AUD', 'BRL', 'SGD',
  'CHF', 'CNY', 'KRW', 'MXN', 'SAR', 'PKR', 'BDT', 'IDR', 'TRY', 'NGN', 'ZAR',
  'MYR', 'PHP', 'THB', 'VND', 'EGP', 'NPR', 'LKR', 'QAR', 'KWD', 'OMR', 'BHD',
  'AFN', 'PLN', 'NZD', 'ARS', 'COP', 'CLP', 'PEN',
]);

export const ALLOWED_CATEGORIES = [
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
  'Apartments & Flats',
  'Houses & Villas',
  'Land & Plots',
  'Commercial & Offices',
  'Rooms & Rentals',
  'Agricultural & Farm Land',
  'Warehouses & Industrial',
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

export const VALID_PAYMENT_METHODS = new Set(['card_escrow', 'local_wallet', 'cod_verified']);

export const VALID_CLOUD_PROVIDERS = new Set([
  'local',
  'cloudflare_r2',
  'google_cloud_storage',
  'aws_s3',
  'firebase_storage',
  'cloudinary',
  'azure_blob',
  'digitalocean_spaces',
  'backblaze_b2',
  'supabase_storage',
  'bunny_cdn',
  'custom_s3',
]);

export const VALID_SERVICE_DOMAINS = new Set([
  'media_storage',
  'video_streaming',
  'database_search',
  'payments',
  'auth_messaging',
  'maps_geo',
  'moderation_ai',
]);

export const MEDIA_SERVICE_TO_CLOUD: Record<string, string> = {
  media_local: 'local',
  media_firebase_storage: 'firebase_storage',
  media_cloudinary: 'cloudinary',
  media_cloudflare_r2: 'cloudflare_r2',
  media_bunny_cdn: 'bunny_cdn',
  media_supabase: 'supabase_storage',
  media_aws_s3: 'aws_s3',
  media_gcs: 'google_cloud_storage',
  media_custom_s3: 'custom_s3',
};

export const UPLOAD_MIME_BY_EXT: Record<string, string> = {
  webp: 'image/webp',
  jpg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  '3gp': 'video/3gpp',
  webm: 'video/webm',
  ogg: 'audio/ogg',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  wav: 'audio/wav',
};

export interface FirebaseAppletConfig {
  projectId?: string;
  apiKey?: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseAppletConfig(): FirebaseAppletConfig {
  try {
    const raw = fs.readFileSync(path.resolve(ROOT_DIR, 'firebase-applet-config.json'), 'utf8');
    return JSON.parse(raw) as FirebaseAppletConfig;
  } catch {
    return {};
  }
}

export const FIREBASE_CONFIG = loadFirebaseAppletConfig();
