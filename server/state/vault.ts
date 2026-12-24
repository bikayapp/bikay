import { VALID_CLOUD_PROVIDERS } from '../config/constants.ts';

export interface CloudProviderVaultRecord {
  providerId: string;
  accountOrProjectId: string;
  bucketOrZone: string;
  region: string;
  endpointUrl: string;
  publicCdnUrl: string;
  accessKey: string;
  secretKey: string;
  accessKeyHint: string;
  updatedAt: string;
}

export interface ServiceProviderVaultRecord extends CloudProviderVaultRecord {
  serviceDomain: string;
  unsignedPreset: string;
  roleMode: 'primary' | 'fallback' | 'standby';
}

const initialEnvProvider =
  typeof process.env.CLOUD_STORAGE_PROVIDER === 'string' &&
  VALID_CLOUD_PROVIDERS.has(process.env.CLOUD_STORAGE_PROVIDER)
    ? process.env.CLOUD_STORAGE_PROVIDER
    : 'local';

const initialFallbackProvider =
  typeof process.env.CLOUD_STORAGE_FALLBACK === 'string' &&
  VALID_CLOUD_PROVIDERS.has(process.env.CLOUD_STORAGE_FALLBACK)
    ? process.env.CLOUD_STORAGE_FALLBACK
    : 'local';

let activeCloudProviderId = initialEnvProvider;
let fallbackCloudProviderId = initialFallbackProvider;

export const cloudProviderVault = new Map<string, CloudProviderVaultRecord>();
export const serviceProviderVault = new Map<string, ServiceProviderVaultRecord>();

export const activeDomainProviders = new Map<string, string>([
  ['media_storage', 'media_firebase_storage'],
  ['video_streaming', 'video_builtin_direct'],
  ['database_search', 'db_firestore_default'],
  ['payments', 'pay_builtin_cod'],
  ['auth_messaging', 'msg_firebase_default'],
  ['maps_geo', 'geo_osm_default'],
  ['moderation_ai', 'ai_gemini_default'],
]);

export const fallbackDomainProviders = new Map<string, string>([
  ['media_storage', 'media_local'],
]);

export function getActiveCloudProviderId(): string {
  return activeCloudProviderId;
}

export function setActiveCloudProviderId(nextId: string): void {
  activeCloudProviderId = nextId;
}

export function getFallbackCloudProviderId(): string {
  return fallbackCloudProviderId;
}

export function setFallbackCloudProviderId(nextId: string): void {
  fallbackCloudProviderId = nextId;
}

export function maskKeyHint(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 4) return '••••';
  return `••••${trimmed.slice(-4)}`;
}
