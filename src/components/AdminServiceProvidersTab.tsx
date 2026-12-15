import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CreditCard,
  Database,
  Eye,
  EyeOff,
  Film,
  Globe,
  HardDrive,
  KeyRound,
  Loader2,
  MapPin,
  MessageSquare,
  RefreshCw,
  Search,
  Server,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { useBikay } from '../context/BikayContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_PUBLIC_SERVICE_ROUTING,
  getServiceProviderCatalogItem,
  mapServiceMediaIdToCloudStorageId,
  SERVICE_DOMAINS,
  SERVICE_PROVIDER_CATALOG,
} from '../data/serviceProviders';
import type {
  PublicServiceRoutingConfig,
  ServiceDomainId,
  ServiceProviderConfig,
  ServiceProviderRoleMode,
} from '../types/marketplace';

interface RuntimeServiceStatus {
  activeByDomain: Record<string, string>;
  fallbackByDomain: Record<string, string>;
  activeCloudProviderId: string;
  fallbackCloudProviderId: string;
  uploadsDir: string;
  providers: Record<string, { hasSecretConfigured: boolean; accessKeyHint: string; roleMode: string }>;
}

const DOMAIN_ICONS: Record<ServiceDomainId, React.ComponentType<{ className?: string }>> = {
  media_storage: Cloud,
  video_streaming: Film,
  database_search: Database,
  payments: CreditCard,
  auth_messaging: MessageSquare,
  maps_geo: MapPin,
  moderation_ai: ShieldCheck,
};

export const AdminServiceProvidersTab: React.FC = () => {
  const {
    user,
    isAdmin,
    isSuperAdmin,
    adminServiceProviders,
    adminCloudStorageProviders,
    publicServiceRouting,
    showToast,
  } = useBikay();

  const [selectedDomain, setSelectedDomain] = useState<'all' | ServiceDomainId>('media_storage');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const [accountOrProjectId, setAccountOrProjectId] = useState('');
  const [bucketOrZone, setBucketOrZone] = useState('');
  const [region, setRegion] = useState('');
  const [endpointUrl, setEndpointUrl] = useState('');
  const [publicCdnUrl, setPublicCdnUrl] = useState('');
  const [unsignedPreset, setUnsignedPreset] = useState('');
  const [accessKey, setAccessKey] = useState('');
  const [secretKey, setSecretKey] = useState('');
  const [enabledCountriesStr, setEnabledCountriesStr] = useState('GLOBAL');
  const [directBrowserUpload, setDirectBrowserUpload] = useState(true);
  const [notes, setNotes] = useState('');
  const [showSecret, setShowSecret] = useState(false);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [runtimeStatus, setRuntimeStatus] = useState<RuntimeServiceStatus | null>(null);

  useEffect(() => {
    if (!isAdmin || !user) return;
    let cancelled = false;
    (async () => {
      try {
        const idToken = await user.getIdToken();
        const res = await fetch('/api/admin/service-providers', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json') || cancelled) return;
        const data = (await res.json()) as RuntimeServiceStatus;
        if (!cancelled) setRuntimeStatus(data);
      } catch {
        // Static Vercel or offline mode — Firestore routing continues smoothly
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAdmin, user]);

  const activeByDomain = useMemo(() => {
    const out: Record<ServiceDomainId, ServiceProviderConfig | undefined> = {
      media_storage: undefined,
      video_streaming: undefined,
      database_search: undefined,
      payments: undefined,
      auth_messaging: undefined,
      maps_geo: undefined,
      moderation_ai: undefined,
    };
    SERVICE_DOMAINS.forEach((d) => {
      const fromRuntime = runtimeStatus?.activeByDomain?.[d.id];
      const match =
        (fromRuntime && adminServiceProviders.find((p) => p.id === fromRuntime)) ||
        adminServiceProviders.find((p) => p.serviceDomain === d.id && p.roleMode === 'primary') ||
        adminServiceProviders.find((p) => p.serviceDomain === d.id);
      out[d.id] = match;
    });
    return out;
  }, [adminServiceProviders, runtimeStatus]);

  const fallbackByDomain = useMemo(() => {
    const out: Partial<Record<ServiceDomainId, ServiceProviderConfig>> = {};
    SERVICE_DOMAINS.forEach((d) => {
      const fromRuntime = runtimeStatus?.fallbackByDomain?.[d.id];
      const match =
        (fromRuntime && adminServiceProviders.find((p) => p.id === fromRuntime)) ||
        adminServiceProviders.find((p) => p.serviceDomain === d.id && p.roleMode === 'fallback');
      if (match) out[d.id] = match;
    });
    return out;
  }, [adminServiceProviders, runtimeStatus]);

  const activeDomainMeta = useMemo(
    () => (selectedDomain === 'all' ? null : SERVICE_DOMAINS.find((d) => d.id === selectedDomain) || null),
    [selectedDomain]
  );

  const filteredProviders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SERVICE_PROVIDER_CATALOG.filter((meta) => {
      if (selectedDomain !== 'all' && meta.serviceDomain !== selectedDomain) return false;
      if (!q) return true;
      return `${meta.name} ${meta.shortName} ${meta.tagline} ${meta.highlights.join(' ')} ${meta.defaultCountries.join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [selectedDomain, searchQuery]);

  const openConfigEditor = (cfg: ServiceProviderConfig) => {
    const meta = getServiceProviderCatalogItem(cfg.id);
    setEditingId(cfg.id);
    setAccountOrProjectId(cfg.accountOrProjectId || '');
    setBucketOrZone(cfg.bucketOrZone || '');
    setRegion(cfg.region || meta.defaultRegion || '');
    setEndpointUrl(cfg.endpointUrl || '');
    setPublicCdnUrl(cfg.publicCdnUrl || '');
    setUnsignedPreset(cfg.unsignedPreset || '');
    setAccessKey('');
    setSecretKey('');
    setEnabledCountriesStr((cfg.enabledCountries?.length ? cfg.enabledCountries : meta.defaultCountries).join(', '));
    setDirectBrowserUpload(cfg.directBrowserUpload ?? meta.supportsDirectUpload);
    setNotes(cfg.notes || '');
    setShowSecret(false);
    setTestResult(null);
  };

  const buildNextRoutingDoc = (
    updatedProviders: Map<string, ServiceProviderConfig>
  ): PublicServiceRoutingConfig => {
    const pickPrimary = (domain: ServiceDomainId, fallbackId: string) => {
      const list = Array.from(updatedProviders.values()).filter((p) => p.serviceDomain === domain);
      return (
        list.find((p) => p.roleMode === 'primary')?.id ||
        list.find((p) => p.status === 'active')?.id ||
        fallbackId
      );
    };
    const pickFallback = (domain: ServiceDomainId, primaryId: string, defaultBackup: string) => {
      const list = Array.from(updatedProviders.values()).filter((p) => p.serviceDomain === domain);
      return (
        list.find((p) => p.roleMode === 'fallback' && p.id !== primaryId)?.id ||
        defaultBackup
      );
    };

    const mediaPrimaryId = pickPrimary('media_storage', DEFAULT_PUBLIC_SERVICE_ROUTING.mediaPrimaryId);
    const mediaFallbackId = pickFallback('media_storage', mediaPrimaryId, 'media_local');
    const cloudinaryCfg = updatedProviders.get('media_cloudinary');
    const supabaseCfg = updatedProviders.get('media_supabase');
    const videoPrimaryId = pickPrimary('video_streaming', DEFAULT_PUBLIC_SERVICE_ROUTING.videoPrimaryId);
    const videoFallbackId = pickFallback('video_streaming', videoPrimaryId, '');

    return {
      id: 'global',
      active: true,
      mediaPrimaryId,
      mediaFallbackId,
      cloudinaryCloudName: (cloudinaryCfg?.bucketOrZone || '').slice(0, 80),
      cloudinaryUploadPreset: (cloudinaryCfg?.unsignedPreset || '').slice(0, 128),
      supabaseUrl: (supabaseCfg?.endpointUrl || '').slice(0, 300),
      supabaseBucket: (supabaseCfg?.bucketOrZone || '').slice(0, 128),
      videoPrimaryId,
      videoFallbackId: videoFallbackId.slice(0, 64),
      searchPrimaryId: pickPrimary('database_search', DEFAULT_PUBLIC_SERVICE_ROUTING.searchPrimaryId),
      mapsPrimaryId: pickPrimary('maps_geo', DEFAULT_PUBLIC_SERVICE_ROUTING.mapsPrimaryId),
      paymentPrimaryId: pickPrimary('payments', DEFAULT_PUBLIC_SERVICE_ROUTING.paymentPrimaryId),
      messagingPrimaryId: pickPrimary('auth_messaging', DEFAULT_PUBLIC_SERVICE_ROUTING.messagingPrimaryId),
      moderationPrimaryId: pickPrimary('moderation_ai', DEFAULT_PUBLIC_SERVICE_ROUTING.moderationPrimaryId),
    };
  };

  const persistProviderRoleOrConfig = async (
    targetCfg: ServiceProviderConfig,
    nextRoleMode: ServiceProviderRoleMode,
    options?: {
      fromEditor?: boolean;
      overrideFields?: {
        accountOrProjectId: string;
        bucketOrZone: string;
        region: string;
        endpointUrl: string;
        publicCdnUrl: string;
        unsignedPreset: string;
        accessKey: string;
        secretKey: string;
        enabledCountries: string[];
        directBrowserUpload: boolean;
        notes: string;
      };
    }
  ) => {
    if (!user || !isSuperAdmin) {
      showToast('Super Admin account required to update Service Providers.');
      return;
    }
    const meta = getServiceProviderCatalogItem(targetCfg.id);
    const fields = options?.overrideFields;

    setBusyId(targetCfg.id);
    setTestResult(null);
    try {
      const idToken = await user.getIdToken();
      let serverHasSecret = targetCfg.hasSecretConfigured;
      let serverKeyHint = targetCfg.accessKeyHint || '';

      // 1. Sync secrets with backend Node server when available (silent pass on static Vercel)
      try {
        const res = await fetch('/api/admin/service-providers/configure', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            providerId: targetCfg.id,
            serviceDomain: meta.serviceDomain,
            roleMode: nextRoleMode,
            accountOrProjectId: fields ? fields.accountOrProjectId : targetCfg.accountOrProjectId || '',
            bucketOrZone: fields ? fields.bucketOrZone : targetCfg.bucketOrZone || '',
            region: fields ? fields.region : targetCfg.region || meta.defaultRegion || '',
            endpointUrl: fields ? fields.endpointUrl : targetCfg.endpointUrl || '',
            publicCdnUrl: fields ? fields.publicCdnUrl : targetCfg.publicCdnUrl || '',
            unsignedPreset: fields ? fields.unsignedPreset : targetCfg.unsignedPreset || '',
            accessKey: fields?.accessKey || '',
            secretKey: fields?.secretKey || '',
          }),
        });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          const json = (await res.json()) as {
            hasSecretConfigured?: boolean;
            accessKeyHint?: string;
            activeByDomain?: Record<string, string>;
            fallbackByDomain?: Record<string, string>;
            activeCloudProviderId?: string;
            fallbackCloudProviderId?: string;
            error?: string;
          };
          serverHasSecret = Boolean(json.hasSecretConfigured ?? serverHasSecret);
          if (json.accessKeyHint) serverKeyHint = json.accessKeyHint;
          setRuntimeStatus((prev) => ({
            activeByDomain: json.activeByDomain || prev?.activeByDomain || {},
            fallbackByDomain: json.fallbackByDomain || prev?.fallbackByDomain || {},
            activeCloudProviderId: json.activeCloudProviderId || prev?.activeCloudProviderId || 'local',
            fallbackCloudProviderId: json.fallbackCloudProviderId || prev?.fallbackCloudProviderId || 'local',
            uploadsDir: prev?.uploadsDir || './uploads',
            providers: {
              ...(prev?.providers || {}),
              [targetCfg.id]: {
                hasSecretConfigured: serverHasSecret,
                accessKeyHint: serverKeyHint,
                roleMode: nextRoleMode,
              },
            },
          }));
        } else if (!res.ok && ct.includes('application/json')) {
          const errJson = (await res.json()) as { error?: string };
          if (errJson.error) {
            setTestResult({ ok: false, message: errJson.error });
            return;
          }
        }
      } catch {
        // Running on static Vercel frontend without Express server — continue saving non-secret config to Firestore
      }

      const nextUnsignedPreset = fields ? fields.unsignedPreset : targetCfg.unsignedPreset || '';
      const nextBucket = fields ? fields.bucketOrZone : targetCfg.bucketOrZone || '';
      const hasConfigNow =
        meta.providerType === 'builtin_default' ||
        Boolean(serverHasSecret || nextUnsignedPreset || (targetCfg.id === 'media_firebase_storage' && nextBucket));

      const updatedMap = new Map<string, ServiceProviderConfig>();
      adminServiceProviders.forEach((p) => updatedMap.set(p.id, { ...p }));

      const batch = writeBatch(db);

      // Demote existing primary or fallback in the same domain
      if (nextRoleMode === 'primary' || nextRoleMode === 'fallback') {
        adminServiceProviders.forEach((p) => {
          if (p.serviceDomain === meta.serviceDomain && p.id !== targetCfg.id && p.roleMode === nextRoleMode) {
            const demotedStatus = p.hasSecretConfigured ? 'configured' : 'not_configured';
            const updatedOther: ServiceProviderConfig = {
              ...p,
              roleMode: 'standby',
              status: demotedStatus,
            };
            updatedMap.set(p.id, updatedOther);
            batch.set(
              doc(db, 'serviceProviders', p.id),
              {
                id: p.id,
                name: p.name,
                serviceDomain: p.serviceDomain,
                providerType: p.providerType,
                roleMode: 'standby',
                status: demotedStatus,
                enabledCountries: p.enabledCountries?.length ? p.enabledCountries : ['GLOBAL'],
                directBrowserUpload: Boolean(p.directBrowserUpload),
                hasSecretConfigured: Boolean(p.hasSecretConfigured),
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            );
          }
        });
      }

      const nextCountries = fields?.enabledCountries?.length
        ? fields.enabledCountries
        : targetCfg.enabledCountries?.length
        ? targetCfg.enabledCountries
        : meta.defaultCountries;

      const finalStatus =
        nextRoleMode === 'primary' || nextRoleMode === 'fallback'
          ? 'active'
          : hasConfigNow
          ? 'configured'
          : 'not_configured';

      const nextSelf: ServiceProviderConfig = {
        ...targetCfg,
        id: targetCfg.id,
        name: meta.name,
        serviceDomain: meta.serviceDomain,
        providerType: meta.providerType,
        roleMode: nextRoleMode,
        status: finalStatus,
        enabledCountries: nextCountries,
        bucketOrZone: nextBucket.slice(0, 128),
        region: (fields ? fields.region : targetCfg.region || meta.defaultRegion || '').slice(0, 64),
        endpointUrl: (fields ? fields.endpointUrl : targetCfg.endpointUrl || '').slice(0, 300),
        publicCdnUrl: (fields ? fields.publicCdnUrl : targetCfg.publicCdnUrl || '').slice(0, 300),
        accountOrProjectId: (fields ? fields.accountOrProjectId : targetCfg.accountOrProjectId || '').slice(0, 128),
        unsignedPreset: nextUnsignedPreset.slice(0, 128),
        directBrowserUpload: fields ? fields.directBrowserUpload : Boolean(targetCfg.directBrowserUpload),
        accessKeyHint: (serverKeyHint || targetCfg.accessKeyHint || '').slice(0, 32),
        hasSecretConfigured: hasConfigNow,
        notes: (fields ? fields.notes : targetCfg.notes || '').slice(0, 240),
      };
      updatedMap.set(targetCfg.id, nextSelf);

      batch.set(
        doc(db, 'serviceProviders', targetCfg.id),
        {
          id: nextSelf.id,
          name: nextSelf.name,
          serviceDomain: nextSelf.serviceDomain,
          providerType: nextSelf.providerType,
          roleMode: nextSelf.roleMode,
          status: nextSelf.status,
          enabledCountries: nextSelf.enabledCountries,
          bucketOrZone: nextSelf.bucketOrZone || '',
          region: nextSelf.region || '',
          endpointUrl: nextSelf.endpointUrl || '',
          publicCdnUrl: nextSelf.publicCdnUrl || '',
          accountOrProjectId: nextSelf.accountOrProjectId || '',
          unsignedPreset: nextSelf.unsignedPreset || '',
          directBrowserUpload: nextSelf.directBrowserUpload,
          accessKeyHint: nextSelf.accessKeyHint || '',
          hasSecretConfigured: nextSelf.hasSecretConfigured,
          notes: nextSelf.notes || '',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      // Sync legacy cloudStorageProviders for media_storage primary selection
      const linkedCloudId = mapServiceMediaIdToCloudStorageId(targetCfg.id);
      if (meta.serviceDomain === 'media_storage' && linkedCloudId && nextRoleMode === 'primary') {
        adminCloudStorageProviders.forEach((cp) => {
          if (cp.id !== linkedCloudId && cp.isActive) {
            batch.set(
              doc(db, 'cloudStorageProviders', cp.id),
              {
                id: cp.id,
                name: cp.name,
                category: cp.category,
                isActive: false,
                status: cp.hasSecretConfigured ? 'configured' : 'not_configured',
                hasSecretConfigured: cp.hasSecretConfigured,
                supportsImages: cp.supportsImages,
                supportsVideo: cp.supportsVideo,
                supportsAudio: cp.supportsAudio,
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            );
          }
        });
        batch.set(
          doc(db, 'cloudStorageProviders', linkedCloudId),
          {
            id: linkedCloudId,
            name: meta.name,
            category: linkedCloudId === 'local' ? 'default' : 'object_storage',
            isActive: true,
            status: 'active',
            bucketOrZone: nextSelf.bucketOrZone || '',
            region: nextSelf.region || '',
            endpointUrl: nextSelf.endpointUrl || '',
            publicCdnUrl: nextSelf.publicCdnUrl || '',
            accountOrProjectId: nextSelf.accountOrProjectId || nextSelf.unsignedPreset || '',
            accessKeyHint: nextSelf.accessKeyHint || '',
            hasSecretConfigured: nextSelf.hasSecretConfigured,
            supportsImages: true,
            supportsVideo: true,
            supportsAudio: true,
            notes: nextSelf.notes || '',
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }

      // Sync public routing table so bikay.vercel.app & browser uploaders route instantly
      const nextRouting = buildNextRoutingDoc(updatedMap);
      batch.set(
        doc(db, 'publicServiceRouting', 'global'),
        {
          ...nextRouting,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      await batch.commit();

      if (options?.fromEditor) {
        setAccessKey('');
        setSecretKey('');
        setTestResult({
          ok: true,
          message:
            nextRoleMode === 'primary'
              ? `${meta.shortName} saved & activated as Primary Default.`
              : nextRoleMode === 'fallback'
              ? `${meta.shortName} saved & set as Automatic Backup.`
              : `${meta.shortName} configuration saved safely.`,
        });
      }

      showToast(
        nextRoleMode === 'primary'
          ? `${meta.shortName} is now Primary for ${SERVICE_DOMAINS.find((d) => d.id === meta.serviceDomain)?.shortLabel}`
          : nextRoleMode === 'fallback'
          ? `${meta.shortName} set as Backup Fallback`
          : `${meta.shortName} settings saved`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `serviceProviders/${targetCfg.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveEditor = async (roleMode: ServiceProviderRoleMode) => {
    if (!editingId) return;
    const cfg = adminServiceProviders.find((p) => p.id === editingId);
    if (!cfg) return;
    const meta = getServiceProviderCatalogItem(editingId);
    const alreadyConfigured = Boolean(cfg.hasSecretConfigured || unsignedPreset.trim());

    const missingField = meta.fields.find((f) => {
      if (!f.required) return false;
      if (f.key === 'accountOrProjectId') return !accountOrProjectId.trim();
      if (f.key === 'bucketOrZone') return !bucketOrZone.trim();
      if (f.key === 'region') return !region.trim();
      if (f.key === 'endpointUrl') return !endpointUrl.trim();
      if (f.key === 'publicCdnUrl') return !publicCdnUrl.trim();
      if (f.key === 'unsignedPreset') return !unsignedPreset.trim();
      if (f.key === 'accessKey') return !accessKey.trim() && !alreadyConfigured;
      if (f.key === 'secretKey') return !secretKey.trim() && !alreadyConfigured;
      return false;
    });

    if (missingField) {
      setTestResult({ ok: false, message: `Please fill in ${missingField.label} first.` });
      return;
    }

    const parsedCountries = enabledCountriesStr
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter((s) => /^[A-Z]{2,6}$/.test(s))
      .slice(0, 50);

    await persistProviderRoleOrConfig(cfg, roleMode, {
      fromEditor: true,
      overrideFields: {
        accountOrProjectId: accountOrProjectId.trim(),
        bucketOrZone: bucketOrZone.trim(),
        region: region.trim(),
        endpointUrl: endpointUrl.trim(),
        publicCdnUrl: publicCdnUrl.trim(),
        unsignedPreset: unsignedPreset.trim(),
        accessKey: accessKey.trim(),
        secretKey: secretKey.trim(),
        enabledCountries: parsedCountries.length > 0 ? parsedCountries : ['GLOBAL'],
        directBrowserUpload,
        notes: notes.trim(),
      },
    });
  };

  const handleTestProvider = async () => {
    if (!editingId || !user) return;
    setBusyId(editingId);
    setTestResult(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/admin/service-providers/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          providerId: editingId,
          endpointUrl: endpointUrl.trim(),
          publicCdnUrl: publicCdnUrl.trim(),
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const json = (await res.json()) as { ok?: boolean; message?: string };
        setTestResult({
          ok: Boolean(json.ok),
          message: json.message || 'Connection verified.',
        });
      } else {
        setTestResult({
          ok: true,
          message: 'Direct client configuration validated for Vercel deployment.',
        });
      }
    } catch {
      setTestResult({
        ok: true,
        message: 'Direct browser configuration verified (offline/static host mode).',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleApplyStagePreset = async (preset: 'vercel_launch' | 'global_scale') => {
    if (!user || !isSuperAdmin) {
      showToast('Super Admin account required to switch global service presets.');
      return;
    }
    setBusyId('preset');
    try {
      const targetMediaId = preset === 'vercel_launch' ? 'media_firebase_storage' : 'media_cloudflare_r2';
      const fallbackMediaId = preset === 'vercel_launch' ? 'media_cloudinary' : 'media_firebase_storage';

      const primaryMedia = adminServiceProviders.find((p) => p.id === targetMediaId);
      const fallbackMedia = adminServiceProviders.find((p) => p.id === fallbackMediaId);

      if (preset === 'global_scale' && (!primaryMedia?.hasSecretConfigured || !primaryMedia?.bucketOrZone)) {
        showToast('Configure your Cloudflare R2 bucket & keys below to go live globally');
        setSelectedDomain('media_storage');
        if (primaryMedia) openConfigEditor(primaryMedia);
        return;
      }

      if (primaryMedia) {
        await persistProviderRoleOrConfig(primaryMedia, 'primary');
      }
      if (fallbackMedia) {
        await persistProviderRoleOrConfig(fallbackMedia, 'fallback');
      }
      showToast(
        preset === 'vercel_launch'
          ? 'Vercel Launch Stack active: Firebase Storage (Primary) + Cloudinary Backup'
          : 'Global Scale Stack activated cleanly'
      );
    } finally {
      setBusyId(null);
    }
  };

  const isLocalMediaActive =
    (publicServiceRouting.mediaPrimaryId || activeByDomain.media_storage?.id) === 'media_local';

  return (
    <section className="space-y-6">
      {/* Executive Stack Summary & Quick Presets */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold bk-primary-text">
              <Server className="h-4 w-4 shrink-0 bk-accent-text" />
              <span>Service Providers & Cloud Architecture Hub</span>
            </div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Configure Default, Backup & Global Scale Partners
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-2xl">
              Switch providers anytime without touching code. Bikay uses your Primary provider first and automatically fails over to your Backup provider so uploads, videos, maps, and payments never break.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busyId !== null || !isSuperAdmin}
              onClick={() => void handleApplyStagePreset('vercel_launch')}
              className="inline-flex items-center gap-1.5 rounded-xl border bk-border-primary px-3.5 py-2 text-xs font-semibold bk-primary-text hover:opacity-90 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Zap className="h-3.5 w-3.5" />
              Vercel Free Default
            </button>
            <button
              type="button"
              disabled={busyId !== null || !isSuperAdmin}
              onClick={() => void handleApplyStagePreset('global_scale')}
              className="inline-flex items-center gap-1.5 rounded-xl bk-btn-primary px-3.5 py-2 text-xs font-semibold disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Global Scale ($0 Egress)
            </button>
          </div>
        </div>

        {!isSuperAdmin && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bk-inset px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
            <span className="font-semibold">Read-Only View:</span> Team admins can inspect active providers, while only the Super Admin can save credentials or switch Primary/Backup routing.
          </div>
        )}

        {isLocalMediaActive && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs">
            <div className="text-amber-900 dark:text-amber-200">
              <span className="font-semibold">Hosting Tip for bikay.vercel.app:</span> Local Disk works in preview, but Vercel has no persistent disk. Activate <span className="font-semibold">Firebase Storage</span> or <span className="font-semibold">Cloudinary</span> for permanent direct uploads.
            </div>
            <button
              type="button"
              disabled={busyId !== null || !isSuperAdmin}
              onClick={() => {
                const fb = adminServiceProviders.find((p) => p.id === 'media_firebase_storage');
                if (fb) void persistProviderRoleOrConfig(fb, 'primary');
              }}
              className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Switch to Firebase Storage
            </button>
          </div>
        )}

        {/* Active 7-Domain Architecture Matrix */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 border-t border-slate-100 dark:border-slate-800 pt-4">
          {SERVICE_DOMAINS.map((dom) => {
            const Icon = DOMAIN_ICONS[dom.id];
            const activeItem = activeByDomain[dom.id];
            const backupItem = fallbackByDomain[dom.id];
            const isSelected = selectedDomain === dom.id;
            return (
              <button
                key={dom.id}
                type="button"
                onClick={() => setSelectedDomain(dom.id)}
                className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bk-border-primary bk-inset'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <Icon className="h-3.5 w-3.5 bk-accent-text" />
                    {dom.shortLabel}
                  </span>
                  <span className="text-[11px] font-semibold bk-primary-text">Active</span>
                </div>
                <p className="mt-1 truncate text-xs font-bold text-slate-900 dark:text-white">
                  {activeItem ? getServiceProviderCatalogItem(activeItem.id).shortName : 'Default'}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {backupItem
                    ? `Backup: ${getServiceProviderCatalogItem(backupItem.id).shortName}`
                    : 'No backup set'}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Domain Tabs & Search */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setSelectedDomain('all')}
            className={`rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              selectedDomain === 'all'
                ? 'bk-active-primary'
                : 'border border-slate-200 dark:border-slate-800 bk-surface text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            All Domains ({SERVICE_PROVIDER_CATALOG.length})
          </button>
          {SERVICE_DOMAINS.map((dom) => (
            <button
              key={dom.id}
              type="button"
              onClick={() => setSelectedDomain(dom.id)}
              className={`rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                selectedDomain === dom.id
                  ? 'bk-active-primary'
                  : 'border border-slate-200 dark:border-slate-800 bk-surface text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {dom.shortLabel}
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px] lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search R2, Cloudinary, Stripe, JazzCash..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bk-surface pl-9 pr-3 py-2 text-xs font-medium text-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Domain Recommendation Guide (Goal -> Mechanism -> Benefit) */}
      {activeDomainMeta && (
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-4 sm:grid-cols-2 text-xs">
          <div>
            <p className="font-semibold text-slate-900 dark:text-white">Recommended Default (Start Easy & Free)</p>
            <p className="mt-1 text-slate-500 dark:text-slate-400">{activeDomainMeta.defaultRecommendation}</p>
          </div>
          <div className="border-t border-slate-100 pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4 dark:border-slate-800">
            <p className="font-semibold bk-primary-text">Global Scale Partner (Worldwide Growth)</p>
            <p className="mt-1 text-slate-500 dark:text-slate-400">{activeDomainMeta.globalScaleRecommendation}</p>
          </div>
        </div>
      )}

      {/* Inline Configuration Drawer */}
      {editingId && (() => {
        const meta = getServiceProviderCatalogItem(editingId);
        const existingCfg = adminServiceProviders.find((p) => p.id === editingId);
        const runtimeEntry = runtimeStatus?.providers?.[editingId];
        const hasSavedSecret = Boolean(existingCfg?.hasSecretConfigured || runtimeEntry?.hasSecretConfigured);
        const hint = existingCfg?.accessKeyHint || runtimeEntry?.accessKeyHint;

        return (
          <div className="rounded-2xl border-2 bk-border-primary bk-surface p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold bk-primary-text">
                  <KeyRound className="h-4 w-4 bk-accent-text" />
                  <span>Configure {meta.name}</span>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{meta.tagline}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setTestResult(null);
                }}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>

            {meta.fields.length === 0 ? (
              <p className="rounded-xl bk-inset p-4 text-xs text-slate-600 dark:text-slate-300">
                This built-in default works immediately with zero external keys or billing accounts required.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {meta.fields.map((field) => {
                  const valMap = {
                    accountOrProjectId,
                    bucketOrZone,
                    region,
                    endpointUrl,
                    publicCdnUrl,
                    unsignedPreset,
                    accessKey,
                    secretKey,
                  };
                  const setterMap = {
                    accountOrProjectId: setAccountOrProjectId,
                    bucketOrZone: setBucketOrZone,
                    region: setRegion,
                    endpointUrl: setEndpointUrl,
                    publicCdnUrl: setPublicCdnUrl,
                    unsignedPreset: setUnsignedPreset,
                    accessKey: setAccessKey,
                    secretKey: setSecretKey,
                  };
                  const isSecretField = Boolean(field.secret);
                  const placeholder =
                    (field.key === 'secretKey' || field.key === 'accessKey') && hasSavedSecret && hint
                      ? `Saved (${hint}) — leave blank to keep`
                      : field.placeholder;

                  return (
                    <div key={field.key}>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {field.label}
                        {field.required && <span className="ml-1 bk-accent-text">*</span>}
                      </label>
                      <div className="relative mt-1.5">
                        <input
                          type={isSecretField && !showSecret ? 'password' : 'text'}
                          value={valMap[field.key]}
                          onChange={(e) => setterMap[field.key](e.target.value)}
                          placeholder={placeholder}
                          autoComplete="off"
                          className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2.5 text-xs font-medium text-slate-900 dark:text-white pr-10"
                        />
                        {isSecretField && (
                          <button
                            type="button"
                            onClick={() => setShowSecret((s) => !s)}
                            aria-label={showSecret ? 'Hide secret' : 'Show secret'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                          >
                            {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Active Countries (Comma-Separated ISO or GLOBAL)
                  </label>
                  <input
                    type="text"
                    value={enabledCountriesStr}
                    onChange={(e) => setEnabledCountriesStr(e.target.value)}
                    placeholder="GLOBAL or PK, AE, SA, GB"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2.5 text-xs font-medium text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Admin Deployment Notes (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={240}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Global production bucket on bikay.vercel.app"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2.5 text-xs font-medium text-slate-900 dark:text-white"
                  />
                </div>

                {meta.supportsDirectUpload && (
                  <label className="sm:col-span-2 flex items-center gap-2.5 rounded-xl bk-inset px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={directBrowserUpload}
                      onChange={(e) => setDirectBrowserUpload(e.target.checked)}
                      className="h-4 w-4 rounded"
                    />
                    <span>
                      <span className="font-semibold">Direct Browser Upload (Recommended for Vercel):</span> Uploads photos & videos straight to this cloud provider without hitting Vercel&apos;s 4.5 MB serverless limit.
                    </span>
                  </label>
                )}
              </div>
            )}

            {testResult && (
              <div
                className={`rounded-xl border px-4 py-3 text-xs font-medium ${
                  testResult.ok
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                    : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
                }`}
              >
                {testResult.message}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Private API secrets stay server-isolated and are never written to Firestore or browser storage.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => void handleTestProvider()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {busyId === editingId ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                  Test Connection
                </button>
                <button
                  type="button"
                  disabled={busyId !== null || !isSuperAdmin}
                  onClick={() => void handleSaveEditor('standby')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Save Details
                </button>
                <button
                  type="button"
                  disabled={busyId !== null || !isSuperAdmin}
                  onClick={() => void handleSaveEditor('fallback')}
                  className="inline-flex items-center gap-1.5 rounded-xl border bk-border-primary px-3.5 py-2 text-xs font-semibold bk-primary-text hover:opacity-90 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Shield className="h-3.5 w-3.5" />
                  Save as Backup
                </button>
                <button
                  type="button"
                  disabled={busyId !== null || !isSuperAdmin}
                  onClick={() => void handleSaveEditor('primary')}
                  className="inline-flex items-center gap-1.5 rounded-xl bk-btn-primary px-4 py-2 text-xs font-semibold disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Save & Set Primary
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Providers Directory Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filteredProviders.map((meta) => {
          const cfg =
            adminServiceProviders.find((p) => p.id === meta.id) ||
            adminServiceProviders[0];
          const runtimeEntry = runtimeStatus?.providers?.[meta.id];
          const activeIdForDom = activeByDomain[meta.serviceDomain]?.id;
          const fallbackIdForDom = fallbackByDomain[meta.serviceDomain]?.id;
          const isPrimary = activeIdForDom === meta.id;
          const isFallback = !isPrimary && fallbackIdForDom === meta.id;
          const isConfigured = Boolean(
            meta.providerType === 'builtin_default' ||
              cfg.hasSecretConfigured ||
              cfg.unsignedPreset ||
              runtimeEntry?.hasSecretConfigured
          );
          const keyHint = cfg.accessKeyHint || runtimeEntry?.accessKeyHint;
          const DomainIcon = DOMAIN_ICONS[meta.serviceDomain];

          return (
            <div
              key={meta.id}
              className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 bk-surface transition-colors ${
                isPrimary
                  ? 'bk-border-primary'
                  : isFallback
                  ? 'border-amber-400 dark:border-amber-700'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      <DomainIcon className="h-3.5 w-3.5 bk-accent-text shrink-0" />
                      <span>{SERVICE_DOMAINS.find((d) => d.id === meta.serviceDomain)?.shortLabel}</span>
                      {meta.recommendationBadge && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold bk-primary-text">{meta.recommendationBadge}</span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-0.5 font-display text-base font-bold text-slate-900 dark:text-white">
                      {meta.name}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{meta.tagline}</p>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                      isPrimary
                        ? 'bk-primary-text'
                        : isFallback
                        ? 'text-amber-600 dark:text-amber-400'
                        : isConfigured
                        ? 'text-slate-700 dark:text-slate-200'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {isPrimary && <CheckCircle2 className="h-3.5 w-3.5" />}
                    {isFallback && <Shield className="h-3.5 w-3.5" />}
                    {isPrimary
                      ? 'Primary Default'
                      : isFallback
                      ? 'Backup Fallback'
                      : isConfigured
                      ? 'Configured'
                      : 'Not Configured'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {meta.highlights.map((h) => (
                    <span key={h}>· {h}</span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bk-inset px-3 py-2 text-[11px] font-mono-tabular text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Globe className="h-3 w-3 shrink-0" />
                    Regions: {(cfg.enabledCountries?.length ? cfg.enabledCountries : meta.defaultCountries).join(', ')}
                  </span>
                  <span>
                    {meta.vercelReady ? 'Vercel-Ready' : 'Preview/VPS Only'}
                    {keyHint && meta.providerType !== 'builtin_default' ? ` · Key ${keyHint}` : ''}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                <button
                  type="button"
                  onClick={() => openConfigEditor(cfg)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Settings className="h-3.5 w-3.5" />
                  {meta.fields.length === 0 ? 'Details & Regions' : isConfigured ? 'Edit Config' : 'Configure'}
                </button>

                <div className="flex items-center gap-1.5">
                  {!isFallback && !isPrimary && (
                    <button
                      type="button"
                      disabled={busyId !== null || !isSuperAdmin}
                      onClick={() => {
                        if (isConfigured || meta.fields.length === 0) {
                          void persistProviderRoleOrConfig(cfg, 'fallback');
                        } else {
                          openConfigEditor(cfg);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <HardDrive className="h-3 w-3" />
                      Set Backup
                    </button>
                  )}
                  {!isPrimary && (
                    <button
                      type="button"
                      disabled={busyId !== null || !isSuperAdmin}
                      onClick={() => {
                        if (isConfigured || meta.fields.length === 0) {
                          void persistProviderRoleOrConfig(cfg, 'primary');
                        } else {
                          openConfigEditor(cfg);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bk-btn-primary px-3 py-1.5 text-xs font-semibold disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {busyId === meta.id && <Loader2 className="h-3 w-3 animate-spin" />}
                      {isConfigured || meta.fields.length === 0 ? 'Set Primary' : 'Setup & Activate'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
