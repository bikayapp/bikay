import type {
  CloudStorageProviderCategory,
  CloudStorageProviderConfig,
  CloudStorageProviderId,
} from '../types/marketplace';

export interface CloudProviderFieldSpec {
  key:
    | 'accountOrProjectId'
    | 'bucketOrZone'
    | 'region'
    | 'endpointUrl'
    | 'publicCdnUrl'
    | 'accessKey'
    | 'secretKey';
  label: string;
  placeholder: string;
  required: boolean;
  secret?: boolean;
  helperText?: string;
}

export interface CloudProviderCatalogItem {
  id: CloudStorageProviderId;
  name: string;
  shortName: string;
  category: CloudStorageProviderCategory;
  tagline: string;
  highlights: string[];
  supportsImages: boolean;
  supportsVideo: boolean;
  supportsAudio: boolean;
  defaultRegion?: string;
  fields: CloudProviderFieldSpec[];
}

export const CLOUD_STORAGE_PROVIDERS: CloudProviderCatalogItem[] = [
  {
    id: 'local',
    shortName: 'Local Disk',
    name: 'Local Server Storage (Default)',
    category: 'default',
    tagline: 'Built-in instant storage inside ./uploads — ideal for preview and local testing.',
    highlights: ['Zero credentials required', 'Instant preview uploads', 'Photos, videos & voice notes'],
    supportsImages: true,
    supportsVideo: true,
    supportsAudio: true,
    defaultRegion: 'server-local',
    fields: [],
  },
  {
    id: 'cloudflare_r2',
    shortName: 'Cloudflare R2',
    name: 'Cloudflare R2 Object Storage',
    category: 'object_storage',
    tagline: 'S3-compatible global object storage with zero egress fees for photos & listing videos.',
    highlights: ['Zero egress bandwidth fees', 'S3-compatible API', 'Global edge CDN caching'],
    supportsImages: true,
    supportsVideo: true,
    supportsAudio: true,
    defaultRegion: 'auto',
    fields: [
      {
        key: 'accountOrProjectId',
        label: 'Cloudflare Account ID',
        placeholder: 'e.g. 8a4f2d1c9b0e3a7f...',
        required: true,
      },
      {
        key: 'bucketOrZone',
        label: 'R2 Bucket Name',
        placeholder: 'e.g. bikay-marketplace-media',
        required: true,
      },
      {
        key: 'region',
        label: 'Region',
        placeholder: 'auto',
        required: false,
      },
      {
        key: 'publicCdnUrl',
        label: 'Public Custom Domain / R2.dev URL',
        placeholder: 'https://media.yourdomain.com',
        required: true,
      },
      {
        key: 'accessKey',
        label: 'R2 Access Key ID',
        placeholder: 'Enter R2 Access Key ID',
        required: true,
      },
      {
        key: 'secretKey',
        label: 'R2 Secret Access Key',
        placeholder: 'Enter R2 Secret Access Key',
        required: true,
        secret: true,
      },
    ],
  },
  {
    id: 'google_cloud_storage',
    shortName: 'Google Cloud Storage',
    name: 'Google Cloud Storage (GCS)',
    category: 'object_storage',
    tagline: 'Enterprise multi-region Google Cloud buckets seamlessly integrated with Cloud Run.',
    highlights: ['Multi-region durability', 'Cloud CDN support', 'Ideal for Cloud Run deployments'],
    supportsImages: true,
    supportsVideo: true,
    supportsAudio: true,
    defaultRegion: 'us-central1',
    fields: [
      {
        key: 'accountOrProjectId',
        label: 'GCP Project ID',
        placeholder: 'e.g. bikayapp',
        required: true,
      },
      {
        key: 'bucketOrZone',
        label: 'GCS Bucket Name',
        placeholder: 'e.g. bikay-media-prod',
        required: true,
      },
      {
        key: 'region',
        label: 'Bucket Location / Region',
        placeholder: 'us-central1 or asia-east1',
        required: true,
      },
      {
        key: 'publicCdnUrl',
        label: 'Public CDN / Storage URL',
        placeholder: 'https://storage.googleapis.com/bikay-media-prod',
        required: true,
      },
      {
        key: 'accessKey',
        label: 'HMAC Access Key / Service Email',
        placeholder: 'GOOG1E... or storage@project.iam.gserviceaccount.com',
        required: true,
      },
      {
        key: 'secretKey',
        label: 'HMAC Secret / Service Key',
        placeholder: 'Enter GCS HMAC Secret or private key',
        required: true,
        secret: true,
      },
    ],
  },
  {
    id: 'aws_s3',
    shortName: 'Amazon S3',
    name: 'Amazon S3 (AWS)',
    category: 'object_storage',
    tagline: 'Industry-standard AWS cloud object storage paired with CloudFront global delivery.',
    highlights: ['11-nines durability', 'CloudFront CDN ready', 'Lifecycle archival rules'],
    supportsImages: true,
    supportsVideo: true,
    supportsAudio: true,
    defaultRegion: 'us-east-1',
    fields: [
      {
        key: 'bucketOrZone',
        label: 'S3 Bucket Name',
        placeholder: 'e.g. bikay-assets-prod',
        required: true,
      },
      {
        key: 'region',
        label: 'AWS Region',
        placeholder: 'us-east-1',
        required: true,
      },
      {
        key: 'publicCdnUrl',
        label: 'CloudFront / S3 Public Base URL',
        placeholder: 'https://d1234abcd.cloudfront.net',
        required: true,
      },
      {
        key: 'accessKey',
        label: 'AWS Access Key ID',
        placeholder: 'AKIA...',
        required: true,
      },
      {
        key: 'secretKey',
        label: 'AWS Secret Access Key',
        placeholder: 'Enter AWS Secret Access Key',
        required: true,
        secret: true,
      },
    ],
  },
  {
    id: 'firebase_storage',
    shortName: 'Firebase Storage',
    name: 'Firebase Cloud Storage',
    category: 'baas_storage',
    tagline: 'Native Firebase Storage bucket linked with your Firebase project.',
    highlights: ['Direct Firebase bucket alignment', 'Google Cloud backed', 'Simple token setup'],
    supportsImages: true,
    supportsVideo: true,
    supportsAudio: true,
    defaultRegion: 'global',
    fields: [
      {
        key: 'accountOrProjectId',
        label: 'Firebase Project ID',
        placeholder: 'e.g. bikayapp',
        required: true,
      },
      {
        key: 'bucketOrZone',
        label: 'Storage Bucket',
        placeholder: 'bikayapp.firebasestorage.app',
        required: true,
      },
      {
        key: 'publicCdnUrl',
        label: 'Public Download / CDN URL (Optional)',
        placeholder: 'https://firebasestorage.googleapis.com/v0/b/bikayapp.firebasestorage.app',
        required: false,
      },
      {
        key: 'accessKey',
        label: 'Service Account Client Email / Key ID',
        placeholder: 'firebase-adminsdk@bikayapp.iam.gserviceaccount.com',
        required: true,
      },
      {
        key: 'secretKey',
        label: 'Service Account Key / Token',
        placeholder: 'Enter Firebase Storage secret or token',
        required: true,
        secret: true,
      },
    ],
  },
  {
    id: 'cloudinary',
    shortName: 'Cloudinary',
    name: 'Cloudinary Media & Video CDN',
    category: 'media_cdn',
    tagline: 'Automatic image WebP/AVIF resizing, thumbnails, and adaptive video streaming.',
    highlights: ['Auto image compression & WebP', 'Adaptive video streaming', 'Instant URL transforms'],
    supportsImages: true,
    supportsVideo: true,
    supportsAudio: true,
    defaultRegion: 'global-cdn',
    fields: [
      {
        key: 'bucketOrZone',
        label: 'Cloud Name',
        placeholder: 'e.g. bikay-media',
        required: true,
      },
      {
        key: 'accountOrProjectId',
        label: 'Upload Preset / Folder Prefix',
        placeholder: 'e.g. bikay_unsigned or listings',
        required: false,
      },
      {
        key: 'publicCdnUrl',
        label: 'Delivery CDN Domain (Optional)',
        placeholder: 'https://res.cloudinary.com/bikay-media',
        required: false,
      },
      {
        key: 'accessKey',
        label: 'Cloudinary API Key',
        placeholder: 'Enter API Key',
        required: true,
      },
      {
        key: 'secretKey',
        label: 'Cloudinary API Secret',
        placeholder: 'Enter API Secret',
        required: true,
        secret: true,
      },
    ],
  },
  {
    id: 'azure_blob',
    shortName: 'Azure Blob',
    name: 'Microsoft Azure Blob Storage',
    category: 'object_storage',
    tagline: 'Microsoft enterprise blob containers with Azure Front Door global acceleration.',
    highlights: ['Azure Front Door CDN', 'Hot & Cool storage tiers', 'Enterprise compliance'],
    supportsImages: true,
    supportsVideo: true,
    supportsAudio: true,
    defaultRegion: 'eastus',
    fields: [
      {
        key: 'accountOrProjectId',
        label: 'Azure Storage Account Name',
        placeholder: 'e.g. bikaymediastorage',
        required: true,
      },
      {
        key: 'bucketOrZone',
        label: 'Blob Container Name',
        placeholder: 'e.g. marketplace-uploads',
        required: true,
      },
      {
        key: 'region',
        label: 'Azure Region',
        placeholder: 'eastus or westeurope',
        required: false,
      },
      {
        key: 'publicCdnUrl',
        label: 'Blob Endpoint / Azure CDN URL',
        placeholder: 'https://bikaymediastorage.blob.core.windows.net/marketplace-uploads',
        required: true,
      },
      {
        key: 'accessKey',
        label: 'Storage Key Name / SAS Identifier',
        placeholder: 'key1',
        required: false,
      },
      {
        key: 'secretKey',
        label: 'Account Key or SAS Token',
        placeholder: 'Enter Azure Storage Account Key or SAS Token',
        required: true,
        secret: true,
      },
    ],
  },
  {
    id: 'digitalocean_spaces',
    shortName: 'DigitalOcean Spaces',
    name: 'DigitalOcean Spaces',
    category: 'object_storage',
    tagline: 'Simple S3-compatible object storage with a built-in global CDN included.',
    highlights: ['Predictable flat pricing', 'Built-in edge CDN', 'S3-compatible API'],
    supportsImages: true,
    supportsVideo: true,
    supportsAudio: true,
    defaultRegion: 'nyc3',
    fields: [
      {
        key: 'bucketOrZone',
        label: 'Space Name',
        placeholder: 'e.g. bikay-spaces',
        required: true,
      },
      {
        key: 'region',
        label: 'Spaces Region',
        placeholder: 'nyc3, sgp1, fra1, ams3',
        required: true,
      },
      {
        key: 'endpointUrl',
        label: 'Spaces Origin Endpoint',
        placeholder: 'https://nyc3.digitaloceanspaces.com',
        required: true,
      },
      {
        key: 'publicCdnUrl',
        label: 'Spaces CDN Endpoint',
        placeholder: 'https://bikay-spaces.nyc3.cdn.digitaloceanspaces.com',
        required: true,
      },
      {
        key: 'accessKey',
        label: 'Spaces Access Key',
        placeholder: 'Enter Spaces Key',
        required: true,
      },
      {
        key: 'secretKey',
        label: 'Spaces Secret Key',
        placeholder: 'Enter Spaces Secret',
        required: true,
        secret: true,
      },
    ],
  },
  {
    id: 'backblaze_b2',
    shortName: 'Backblaze B2',
    name: 'Backblaze B2 Cloud Storage',
    category: 'object_storage',
    tagline: 'High-value S3-compatible cloud storage ideal for large video & photo catalogs.',
    highlights: ['Low storage cost/GB', 'Free Cloudflare CDN pairing', 'S3-compatible API'],
    supportsImages: true,
    supportsVideo: true,
    supportsAudio: true,
    defaultRegion: 'us-west-004',
    fields: [
      {
        key: 'bucketOrZone',
        label: 'B2 Bucket Name',
        placeholder: 'e.g. bikay-media-b2',
        required: true,
      },
      {
        key: 'endpointUrl',
        label: 'S3-Compatible Endpoint',
        placeholder: 'https://s3.us-west-004.backblazeb2.com',
        required: true,
      },
      {
        key: 'publicCdnUrl',
        label: 'Friendly / CDN Public URL',
        placeholder: 'https://cdn.bikay.app',
        required: true,
      },
      {
        key: 'accessKey',
        label: 'Application Key ID',
        placeholder: 'Enter B2 keyID',
        required: true,
      },
      {
        key: 'secretKey',
        label: 'Application Key Secret',
        placeholder: 'Enter B2 applicationKey',
        required: true,
        secret: true,
      },
    ],
  },
  {
    id: 'supabase_storage',
    shortName: 'Supabase Storage',
    name: 'Supabase Storage',
    category: 'baas_storage',
    tagline: 'Open-source object storage with built-in CDN & image transformations.',
    highlights: ['Integrated image transforms', 'S3 protocol support', 'Smart CDN caching'],
    supportsImages: true,
    supportsVideo: true,
    supportsAudio: true,
    defaultRegion: 'global',
    fields: [
      {
        key: 'endpointUrl',
        label: 'Supabase Project URL',
        placeholder: 'https://xyzcompany.supabase.co',
        required: true,
      },
      {
        key: 'bucketOrZone',
        label: 'Storage Bucket Name',
        placeholder: 'e.g. public-media',
        required: true,
      },
      {
        key: 'publicCdnUrl',
        label: 'Public CDN URL (Optional)',
        placeholder: 'https://xyzcompany.supabase.co/storage/v1/object/public/public-media',
        required: false,
      },
      {
        key: 'accessKey',
        label: 'Project Ref / Public Key',
        placeholder: 'xyzcompany',
        required: false,
      },
      {
        key: 'secretKey',
        label: 'Service Role Key',
        placeholder: 'Enter Supabase service_role key',
        required: true,
        secret: true,
      },
    ],
  },
  {
    id: 'bunny_cdn',
    shortName: 'Bunny.net',
    name: 'Bunny.net Storage & Stream',
    category: 'media_cdn',
    tagline: 'Ultra-fast edge storage zones and video streaming across 110+ global PoPs.',
    highlights: ['110+ global PoP nodes', 'Fast video & voice delivery', 'Low-cost bandwidth'],
    supportsImages: true,
    supportsVideo: true,
    supportsAudio: true,
    defaultRegion: 'de',
    fields: [
      {
        key: 'bucketOrZone',
        label: 'Storage Zone Name',
        placeholder: 'e.g. bikay-storage',
        required: true,
      },
      {
        key: 'endpointUrl',
        label: 'Storage API Host',
        placeholder: 'https://storage.bunnycdn.com',
        required: true,
      },
      {
        key: 'publicCdnUrl',
        label: 'Pull Zone CDN URL',
        placeholder: 'https://bikay-media.b-cdn.net',
        required: true,
      },
      {
        key: 'secretKey',
        label: 'Storage Zone Password / API Key',
        placeholder: 'Enter Bunny Storage AccessKey',
        required: true,
        secret: true,
      },
    ],
  },
  {
    id: 'custom_s3',
    shortName: 'Custom S3 / MinIO',
    name: 'Custom S3-Compatible (MinIO / Wasabi / Vultr)',
    category: 'object_storage',
    tagline: 'Connect Wasabi, MinIO, Vultr Object Storage, Linode, or any private S3 endpoint.',
    highlights: ['Full S3 endpoint control', 'Self-hosted or Wasabi/Vultr', 'Custom CDN domain'],
    supportsImages: true,
    supportsVideo: true,
    supportsAudio: true,
    defaultRegion: 'us-east-1',
    fields: [
      {
        key: 'endpointUrl',
        label: 'S3 Endpoint URL',
        placeholder: 'https://s3.wasabisys.com',
        required: true,
      },
      {
        key: 'bucketOrZone',
        label: 'Bucket Name',
        placeholder: 'e.g. bikay-uploads',
        required: true,
      },
      {
        key: 'region',
        label: 'Region',
        placeholder: 'us-east-1',
        required: true,
      },
      {
        key: 'publicCdnUrl',
        label: 'Public Base / CDN URL',
        placeholder: 'https://media.yourdomain.com',
        required: true,
      },
      {
        key: 'accessKey',
        label: 'Access Key ID',
        placeholder: 'Enter Access Key ID',
        required: true,
      },
      {
        key: 'secretKey',
        label: 'Secret Access Key',
        placeholder: 'Enter Secret Access Key',
        required: true,
        secret: true,
      },
    ],
  },
];

export const DEFAULT_CLOUD_STORAGE_CONFIGS: CloudStorageProviderConfig[] =
  CLOUD_STORAGE_PROVIDERS.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    isActive: item.id === 'local',
    status: item.id === 'local' ? 'active' : 'not_configured',
    bucketOrZone: item.id === 'local' ? './uploads' : '',
    region: item.defaultRegion || '',
    endpointUrl: '',
    publicCdnUrl: item.id === 'local' ? '/uploads' : '',
    accountOrProjectId: '',
    accessKeyHint: item.id === 'local' ? 'built-in' : '',
    hasSecretConfigured: item.id === 'local',
    supportsImages: item.supportsImages,
    supportsVideo: item.supportsVideo,
    supportsAudio: item.supportsAudio,
    notes:
      item.id === 'local'
        ? 'Active local storage directory for preview and immediate testing.'
        : '',
  }));

export function getCloudProviderCatalogItem(
  id: CloudStorageProviderId
): CloudProviderCatalogItem {
  return (
    CLOUD_STORAGE_PROVIDERS.find((p) => p.id === id) || CLOUD_STORAGE_PROVIDERS[0]
  );
}
