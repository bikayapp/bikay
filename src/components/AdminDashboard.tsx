import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  AtSign,
  Award,
  BarChart3,
  Bell,
  Building2,
  Car,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  Crown,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Flame,
  Globe,
  HardDrive,
  History,
  KeyRound,
  LayoutDashboard,
  LayoutTemplate,
  LifeBuoy,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Megaphone,
  MoreVertical,
  Package,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Rss,
  Search,
  Server,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Truck,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  Wifi,
  XCircle,
} from 'lucide-react';
import {
  deleteDoc,
  deleteField,
  doc,
  getDocFromServer,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { apiFetch } from '../lib/apiClient';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { toSafeMediaUrl } from '../lib/urlSafety';
import {
  clearCapturedErrors,
  collectSupportDiagnostics,
  getRecentCapturedErrors,
} from '../lib/supportDiagnostics';
import { DEFAULT_AD_SPACES } from '../data/catalogSeed';
import {
  CLOUD_STORAGE_PROVIDERS,
  getCloudProviderCatalogItem,
} from '../data/cloudProviders';
import { convertCurrency, formatCurrency } from '../data/localization';
import { ALL_WORLD_COUNTRIES, getWorldCountry } from '../data/worldLocations';
import { useBikay } from '../context/BikayContext';
import { getWalletLimits } from '../lib/walletSecurity';
import {
  AD_FORMAT_OPTIONS,
  AD_PAGE_LOCATIONS,
  AD_STANDARD_SIZES,
  BUILTIN_RESERVED_USERNAMES,
  FEATURE_CATALOG,
  type AdFormat,
  type AdPageLocation,
  type AdPlacement,
  type AdSpace,
  type AdStandardSize,
  type AdStatus,
  type Advertisement,
  type CloudStorageProviderCategory,
  type CloudStorageProviderConfig,
  type CloudStorageProviderId,
  type EscrowOrder,
  type FeatureCatalogCategory,
  type FeatureKey,
  type Listing,
  type ListingStatus,
  type MarketplaceVertical,
  type NotificationType,
  type SubscriptionPlan,
  type TickDefinition,
  type TickIconName,
  type UserPublic,
  type VerificationRequest,
  type VerificationStatus,
} from '../types/marketplace';
import { AdminCountryControlsTab } from './AdminCountryControlsTab';
import { AdminFeedSyndicationTab } from './AdminFeedSyndicationTab';
import { AdminServiceProvidersTab } from './AdminServiceProvidersTab';
import { AdminSupportReportsTab } from './AdminSupportReportsTab';
import { AdminTaxonomyManager } from './AdminTaxonomyManager';
import { AdminTeamManagementTab } from './AdminTeamManagementTab';
import { AdminTemplatesTab } from './AdminTemplatesTab';
import { ListingVisual } from './ListingVisual';
import { ToggleSwitch } from './ToggleSwitch';
import { VerificationTicksBadge, renderTickIcon } from './VerificationTicksBadge';

type AdminTab =
  | 'overview'
  | 'health'
  | 'moderation'
  | 'support'
  | 'catalog'
  | 'taxonomy'
  | 'feeds'
  | 'ads'
  | 'users'
  | 'country_controls'
  | 'team'
  | 'governance'
  | 'templates'
  | 'service_providers'
  | 'cloud_storage'
  | 'orders'
  | 'tools';

interface HealthCheckItem {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
  latencyMs?: number;
}

interface PlatformHealthReport {
  ranAt: string;
  checks: HealthCheckItem[];
  serverMetrics?: {
    uploadsWritable: boolean;
    geminiConfigured: boolean;
    firebaseConfigured: boolean;
    activeCloudProviderId: string;
    fallbackCloudProviderId: string;
    configuredCloudVaultProviders: number;
    uptimeSec: number;
    memoryMb: number;
  };
}

interface AdminDashboardProps {
  onSwitchToTeamDashboard?: () => void;
  onViewProfile?: (target: {
    userId: string;
    displayName?: string;
    verified?: boolean;
    countryCode?: string;
  }) => void;
  onOpenCreateAd?: (
    listing?: Listing,
    editingAd?: Advertisement,
    duplicateFromAd?: Advertisement
  ) => void;
  onSelectListing?: (listing: Listing) => void;
  onPreviewInterstitialAd?: (ad: Advertisement) => void;
}

const QUICK_REJECTION_REASONS = [
  'Approved: verified photos, pricing & clear description.',
  'Please add clearer photos showing actual item condition.',
  'Price or category details appear incomplete.',
  'Duplicate classified submission.',
];

/**
 * Full-Featured Admin Moderation, Catalog, Ads, KYC, Escrow & Operations Console.
 */
export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onSwitchToTeamDashboard,
  onViewProfile,
  onOpenCreateAd,
  onSelectListing,
  onPreviewInterstitialAd,
}) => {
  const {
    isAdmin,
    isSuperAdmin,
    isTeamMember,
    user,
    realUser,
    isImpersonating,
    impersonatedUid,
    loginAsAccount,
    exitImpersonation,
    reservedUsernames,
    reserveUsername,
    releaseReservedUsername,
    adminCreateOrRegisterAccount,
    adminAuditLogs,
    logAdminAction,
    homeCountry,
    listings,
    pendingModerationListings,
    adminAllListings,
    adminAllUsers,
    adminAllOrders,
    adminAllAds,
    adminAllAdSpaces,
    adminAllReports,
    adminAllSupportTickets,
    adMetrics,
    adminRecords,
    verificationRequests,
    currency,
    createNotification,
    seedCatalogToFirestore,
    seedSampleAdsToFirestore,
    seedDefaultAdSpacesToFirestore,
    allTickDefinitions,
    allSubscriptionPlans,
    featureToggleRules,
    adminCloudStorageProviders,
    adminAllWallets,
    isWalletEnabledForUser,
    adminToggleUserWallet,
    adminAdjustUserWallet,
    adminSetUserWalletLimit,
    isFeatureEnabled,
    isFeatureEnabledForUser,
    setUserFeatureToggle,
    resetUserFeatureToggles,
    applyUserPreset,
    seedDefaultTicksToFirestore,
    seedDefaultPlansToFirestore,
    refreshAdMetrics,
    extendAdvertisementCampaign,
    profileClaims,
    showToast,
  } = useBikay();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [adminQuickJump, setAdminQuickJump] = useState('');
  const [quickFindOpen, setQuickFindOpen] = useState(false);
  const quickFindRef = useRef<HTMLInputElement>(null);
  const quickFindBoxRef = useRef<HTMLDivElement>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [seeding, setSeeding] = useState(false);
  const [seedingAds, setSeedingAds] = useState(false);
  const [bulkApproving, setBulkApproving] = useState(false);
  const [bulkApprovingAds, setBulkApprovingAds] = useState(false);
  const [aiCheckingId, setAiCheckingId] = useState<string | null>(null);

  // Catalog tab filters
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogVertical, setCatalogVertical] = useState<MarketplaceVertical | 'all'>('all');
  const [catalogStatus, setCatalogStatus] = useState<ListingStatus | 'all'>('all');
  const [catalogCountry, setCatalogCountry] = useState<string>('ALL');
  const [catalogVerifiedOnly, setCatalogVerifiedOnly] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Ads tab filters & Ad Spaces Manager state
  const [adSearch, setAdSearch] = useState('');
  const [adPlacementFilter, setAdPlacementFilter] = useState<AdPlacement | 'all'>('all');
  const [adStatusFilter, setAdStatusFilter] = useState<AdStatus | 'all'>('all');
  const [confirmDeleteAdId, setConfirmDeleteAdId] = useState<string | null>(null);
  const [adModNoteById, setAdModNoteById] = useState<Record<string, string>>({});
  const [seedingSpaces, setSeedingSpaces] = useState(false);
  const [showNewSpaceForm, setShowNewSpaceForm] = useState(false);
  const [editingSpaceId, setEditingSpaceId] = useState<string | null>(null);
  const [spaceName, setSpaceName] = useState('');
  const [spaceLocation, setSpaceLocation] = useState<AdPageLocation>('explore_mid_feed');
  const [spacePlacement, setSpacePlacement] = useState<AdPlacement>('feed_spotlight');
  const [spaceSize, setSpaceSize] = useState<AdStandardSize>('728x90');
  const [spaceSkipSec, setSpaceSkipSec] = useState(5);
  const [spaceCountry, setSpaceCountry] = useState('GLOBAL');
  const [spacePriority, setSpacePriority] = useState(80);
  const [spaceAllowedFormats, setSpaceAllowedFormats] = useState<AdFormat[]>([
    'picture',
    'video',
    'animation',
    'text_post',
    'product_ad',
    'classified_ad',
  ]);
  const [savingSpace, setSavingSpace] = useState(false);

  // Users tab filters & member governance editor
  const [userSearch, setUserSearch] = useState('');
  const [userCountry, setUserCountry] = useState<string>('ALL');
  const [userFilterVerified, setUserFilterVerified] = useState(false);
  const [userTypeFilter, setUserTypeFilter] = useState<
    'all' | 'verified' | 'stores' | 'team' | 'unclaimed'
  >('all');
  const [userSort, setUserSort] = useState<'default' | 'sales' | 'rating' | 'name'>('default');
  const [confirmRemoveModUid, setConfirmRemoveModUid] = useState<string | null>(null);
  const [confirmReleaseHandle, setConfirmReleaseHandle] = useState<string | null>(null);
  const [editingMemberUid, setEditingMemberUid] = useState<string | null>(null);
  const [memberTicksDraft, setMemberTicksDraft] = useState<string[]>([]);
  const [memberTeamRoleDraft, setMemberTeamRoleDraft] = useState('');
  const [memberPlanDraft, setMemberPlanDraft] = useState('free');
  const [memberMaxAdsDraft, setMemberMaxAdsDraft] = useState('');
  const [memberMaxStoreDraft, setMemberMaxStoreDraft] = useState('');
  const [memberMaxShopsDraft, setMemberMaxShopsDraft] = useState('');
  const [walletAdjustDelta, setWalletAdjustDelta] = useState('1000');
  const [walletAdjustNote, setWalletAdjustNote] = useState('');
  const [memberDailyLimitDraft, setMemberDailyLimitDraft] = useState('');
  const [memberFeatureSearch, setMemberFeatureSearch] = useState('');
  const [memberFeatureCategory, setMemberFeatureCategory] = useState<
    'ALL' | FeatureCatalogCategory
  >('ALL');

  // Super Admin Account Switcher, Arbitrary ID Registration & Reserved Usernames Vault
  const [quickLoginTarget, setQuickLoginTarget] = useState('');
  const [switchingAccount, setSwitchingAccount] = useState(false);
  const [showRegisterAccountForm, setShowRegisterAccountForm] = useState(false);
  const [regCustomUid, setRegCustomUid] = useState('');
  const [regDisplayName, setRegDisplayName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regCountryCode, setRegCountryCode] = useState(homeCountry.code || 'US');
  const [regHasStore, setRegHasStore] = useState(false);
  const [regStoreName, setRegStoreName] = useState('');
  const [regVerifyStatus, setRegVerifyStatus] = useState<VerificationStatus>('verified');
  const [regPlanId, setRegPlanId] = useState('free');
  const [regWalletBalance, setRegWalletBalance] = useState('0');
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [reserveHandleInput, setReserveHandleInput] = useState('');
  const [reserveReasonInput, setReserveReasonInput] = useState('');
  const [reserveAssignUidInput, setReserveAssignUidInput] = useState('');
  const [reservingHandle, setReservingHandle] = useState(false);
  const [showBuiltinHandles, setShowBuiltinHandles] = useState(false);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState<string>('ALL');

  // Governance tab: Ticks, Membership Plans & Geo Feature Controls
  const [seedingTicks, setSeedingTicks] = useState(false);
  const [showNewTickForm, setShowNewTickForm] = useState(false);
  const [newTickLabel, setNewTickLabel] = useState('');
  const [newTickShort, setNewTickShort] = useState('');
  const [newTickColor, setNewTickColor] = useState('#0D4A47');
  const [newTickIcon, setNewTickIcon] = useState<TickIconName>('check');
  const [newTickCat, setNewTickCat] = useState<'user' | 'team'>('user');
  const [newTickUserApplicable, setNewTickUserApplicable] = useState(true);
  const [newTickDesc, setNewTickDesc] = useState('');

  const [seedingPlans, setSeedingPlans] = useState(false);
  const [showNewPlanForm, setShowNewPlanForm] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planNameDraft, setPlanNameDraft] = useState('');
  const [planTaglineDraft, setPlanTaglineDraft] = useState('');
  const [planPriceDraft, setPlanPriceDraft] = useState('29');
  const [planColorDraft, setPlanColorDraft] = useState('#0D4A47');
  const [planMaxAdsDraft, setPlanMaxAdsDraft] = useState('50');
  const [planMaxStoreDraft, setPlanMaxStoreDraft] = useState('5000');
  const [planMaxShopsDraft, setPlanMaxShopsDraft] = useState('1');
  const [planTickDraft, setPlanTickDraft] = useState('');
  const [planFeaturesDraft, setPlanFeaturesDraft] = useState('');

  // Orders tab filters & dispute notes
  const [orderStatusFilter, setOrderStatusFilter] = useState<EscrowOrder['escrowStatus'] | 'all'>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [openDisputesOnly, setOpenDisputesOnly] = useState(false);
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});

  // Broadcast announcement state
  const [broadcastTarget, setBroadcastTarget] = useState<string>('ALL_USERS');
  const [broadcastType, setBroadcastType] = useState<NotificationType>('listing_approved');
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  // Live Platform Health & Self-Verification monitor
  const [healthRunning, setHealthRunning] = useState(false);
  const [healthReport, setHealthReport] = useState<PlatformHealthReport | null>(null);
  const [capturedErrors, setCapturedErrors] = useState<string[]>(() =>
    getRecentCapturedErrors()
  );

  const menuRootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (openMenuId && !(e.target as HTMLElement | null)?.closest(`[data-admin-menu="${openMenuId}"]`)) {
        setOpenMenuId(null);
      }
      if (quickFindBoxRef.current && !quickFindBoxRef.current.contains(target)) {
        setQuickFindOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        quickFindRef.current?.focus();
        setQuickFindOpen(true);
      } else if (e.key === 'Escape') {
        setQuickFindOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenuId]);

  const pendingUsers = useMemo(
    () => verificationRequests.filter((v) => v.status === 'pending'),
    [verificationRequests]
  );

  const processedVerifications = useMemo(
    () => verificationRequests.filter((v) => v.status !== 'pending').slice(0, 8),
    [verificationRequests]
  );

  const verticalBreakdown = useMemo(() => {
    const source = adminAllListings.length > 0 ? adminAllListings : listings;
    return {
      products: source.filter((l) => l.vertical === 'products').length,
      real_estate: source.filter((l) => l.vertical === 'real_estate').length,
      auto: source.filter((l) => l.vertical === 'auto').length,
    };
  }, [adminAllListings, listings]);

  const totalEscrowVolume = useMemo(() => {
    return adminAllOrders.reduce(
      (sum, o) => sum + convertCurrency(o.totalAmount, o.currency, currency),
      0
    );
  }, [adminAllOrders, currency]);

  const catalogCountries = useMemo(
    () =>
      Array.from(new Set(adminAllListings.map((l) => l.countryCode).filter(Boolean))).sort(),
    [adminAllListings]
  );

  const userCountries = useMemo(
    () => Array.from(new Set(adminAllUsers.map((u) => u.countryCode).filter(Boolean))).sort(),
    [adminAllUsers]
  );

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return adminAllListings.filter((item) => {
      if (catalogVertical !== 'all' && item.vertical !== catalogVertical) return false;
      if (catalogStatus !== 'all' && item.status !== catalogStatus) return false;
      if (catalogCountry !== 'ALL' && item.countryCode !== catalogCountry) return false;
      if (catalogVerifiedOnly && !item.sellerVerified) return false;
      if (q) {
        const hay = `${item.title} ${item.sellerName} ${item.city} ${item.state} ${item.countryCode} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [adminAllListings, catalogSearch, catalogVertical, catalogStatus, catalogCountry, catalogVerifiedOnly]);

  const pendingAds = useMemo(
    () => adminAllAds.filter((a) => a.status === 'pending_review'),
    [adminAllAds]
  );

  const adTotals = useMemo(() => {
    let impressions = 0;
    let clicks = 0;
    for (const ad of adminAllAds) {
      const m = adMetrics[ad.id];
      if (m) {
        impressions += m.impressions;
        clicks += m.clicks;
      }
    }
    const ctr = impressions > 0 ? ((clicks / impressions) * 100).toFixed(1) : '0.0';
    return {
      activeCount: adminAllAds.filter((a) => a.status === 'active').length,
      impressions,
      clicks,
      ctr,
    };
  }, [adminAllAds, adMetrics]);

  const filteredAdminAds = useMemo(() => {
    const q = adSearch.trim().toLowerCase();
    return adminAllAds.filter((ad) => {
      if (adPlacementFilter !== 'all' && ad.placement !== adPlacementFilter) return false;
      if (adStatusFilter !== 'all' && ad.status !== adStatusFilter) return false;
      if (q) {
        const hay = `${ad.sponsorName} ${ad.title} ${ad.tagline} ${ad.countryCode} ${ad.targetVertical}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [adminAllAds, adSearch, adPlacementFilter, adStatusFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase().replace(/^@/, '');
    const teamUidSet = new Set(adminRecords.map((r) => r.uid));
    const list = adminAllUsers.filter((u) => {
      if (userFilterVerified && u.verificationStatus !== 'verified') return false;
      if (userTypeFilter === 'verified' && u.verificationStatus !== 'verified') return false;
      if (userTypeFilter === 'stores' && !u.hasStore) return false;
      if (userTypeFilter === 'team' && !teamUidSet.has(u.uid)) return false;
      if (userTypeFilter === 'unclaimed' && !u.isUnclaimedProfile) return false;
      if (userCountry !== 'ALL' && u.countryCode !== userCountry) return false;
      if (q) {
        const hay = `${u.displayName} ${u.username || ''} ${u.storeName || ''} ${u.city || ''} ${u.state || ''} ${u.countryCode} ${u.uid}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (userSort === 'sales') {
      return [...list].sort((a, b) => (b.completedSales || 0) - (a.completedSales || 0));
    }
    if (userSort === 'rating') {
      return [...list].sort((a, b) => (b.ratingAvg || 0) - (a.ratingAvg || 0));
    }
    if (userSort === 'name') {
      return [...list].sort((a, b) => a.displayName.localeCompare(b.displayName));
    }
    return list;
  }, [adminAllUsers, adminRecords, userSearch, userCountry, userFilterVerified, userTypeFilter, userSort]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return adminAllOrders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.escrowStatus !== orderStatusFilter) return false;
      if (openDisputesOnly && o.disputeStatus !== 'open' && o.disputeStatus !== 'under_review') {
        return false;
      }
      if (q) {
        const hay = `${o.listingTitle} ${o.buyerName} ${o.sellerName} ${o.verificationCode} ${o.id} ${o.trackingNumber || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [adminAllOrders, orderStatusFilter, openDisputesOnly, orderSearch]);

  const openDisputesCount = useMemo(
    () =>
      adminAllOrders.filter(
        (o) => o.disputeStatus === 'open' || o.disputeStatus === 'under_review'
      ).length,
    [adminAllOrders]
  );

  const openSupportAndReportsCount = useMemo(
    () =>
      adminAllSupportTickets.filter(
        (t) => t.status === 'open' || t.status === 'in_progress' || t.status === 'waiting_on_user'
      ).length +
      adminAllReports.filter((r) => r.status === 'open' || r.status === 'under_review').length,
    [adminAllSupportTickets, adminAllReports]
  );

  const activeCatalogCount = useMemo(
    () => adminAllListings.filter((l) => l.status === 'active').length,
    [adminAllListings]
  );

  const topActiveCountries = useMemo(() => {
    const counts = new Map<string, { listings: number; users: number }>();
    for (const l of adminAllListings) {
      if (!l.countryCode) continue;
      const cur = counts.get(l.countryCode) || { listings: 0, users: 0 };
      cur.listings += 1;
      counts.set(l.countryCode, cur);
    }
    for (const u of adminAllUsers) {
      if (!u.countryCode) continue;
      const cur = counts.get(u.countryCode) || { listings: 0, users: 0 };
      cur.users += 1;
      counts.set(u.countryCode, cur);
    }
    return Array.from(counts.entries())
      .map(([code, stats]) => ({
        code,
        name: getWorldCountry(code)?.name || code,
        ...stats,
      }))
      .sort((a, b) => b.listings - a.listings || b.users - a.users)
      .slice(0, 6);
  }, [adminAllListings, adminAllUsers]);

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-10">
          <ShieldCheck className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-4 font-display text-xl font-bold text-slate-900 dark:text-white">
            Super Admin Access Required
          </h2>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Sign in with an authorized Bikay Super Admin account to manage country ON/OFF feature switches, team permissions, cloud storage providers, templates, and platform governance.
          </p>
        </div>
      </div>
    );
  }

  if (!isSuperAdmin && isTeamMember) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-10 space-y-4">
          <ShieldCheck className="mx-auto h-10 w-10 bk-primary-text" />
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Separated Admin Team Workspace Active
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Your account is scoped to the dedicated Admin Team Operations Dashboard. Super Admin architecture controls (Country ON/OFF Matrix, Team Permissions, Cloud Providers, and Templates Studio) remain restricted to Super Admins.
          </p>
          {onSwitchToTeamDashboard && (
            <button
              type="button"
              onClick={onSwitchToTeamDashboard}
              className="inline-flex items-center gap-2 rounded-xl bk-btn-primary px-5 py-2.5 text-sm font-semibold cursor-pointer"
            >
              <Users className="h-4 w-4" />
              Open Admin Team Dashboard
            </button>
          )}
        </div>
      </div>
    );
  }

  const handleModerateListing = async (listing: Listing, decision: ListingStatus) => {
    setBusyId(listing.id);
    const note =
      noteById[listing.id]?.trim() ||
      (decision === 'active'
        ? 'Verified by Bikay moderation team.'
        : decision === 'rejected'
        ? 'Listing did not meet clarity or policy requirements.'
        : `Listing status updated to ${decision}.`);

    try {
      await updateDoc(doc(db, 'listings', listing.id), {
        status: decision,
        moderationNote: note.slice(0, 300),
        updatedAt: serverTimestamp(),
      });

      if (decision === 'active' || decision === 'rejected') {
        await createNotification({
          userId: listing.sellerId,
          type: decision === 'active' ? 'listing_approved' : 'listing_rejected',
          title: decision === 'active' ? 'Listing Verified & Live' : 'Listing Needs Attention',
          body:
            decision === 'active'
              ? `"${listing.title.slice(0, 48)}" is now live on Bikay.`
              : `"${listing.title.slice(0, 48)}" was not approved: ${note.slice(0, 100)}`,
          linkTarget: 'activity',
        });
      }

      void logAdminAction({
        action: 'moderate_listing',
        targetType: 'listing',
        targetId: listing.id,
        summary: `Marked listing "${listing.title.slice(0, 48)}" as ${decision}`,
        countryCode: listing.countryCode,
      });
      showToast(
        decision === 'active'
          ? 'Listing approved and published live'
          : `Listing updated to ${decision.replace('_', ' ')}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
    } finally {
      setBusyId(null);
      setOpenMenuId(null);
    }
  };

  const handleBulkApprovePending = async () => {
    if (pendingModerationListings.length === 0) return;
    setBulkApproving(true);
    try {
      for (let i = 0; i < pendingModerationListings.length; i += 400) {
        const chunk = pendingModerationListings.slice(i, i + 400);
        const batch = writeBatch(db);
        for (const item of chunk) {
          batch.update(doc(db, 'listings', item.id), {
            status: 'active',
            moderationNote: 'Batch-verified by Bikay moderation team.',
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }

      await Promise.all(
        pendingModerationListings.slice(0, 50).map((item) =>
          createNotification({
            userId: item.sellerId,
            type: 'listing_approved',
            title: 'Listing Verified & Live',
            body: `"${item.title.slice(0, 48)}" is now live on Bikay.`,
            linkTarget: 'activity',
          })
        )
      );
      void logAdminAction({
        action: 'bulk_approve',
        targetType: 'listing',
        targetId: `${pendingModerationListings.length}_listings`,
        summary: `Batch-approved ${pendingModerationListings.length} pending listing(s)`,
      });
      showToast(`Approved ${pendingModerationListings.length} pending listings`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'listings');
    } finally {
      setBulkApproving(false);
    }
  };

  const handleRunAiReview = async (item: Listing) => {
    setAiCheckingId(item.id);
    try {
      const res = await apiFetch('/api/ai/verify-listing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: item.title,
          description: item.description,
          category: item.category,
          condition: item.condition,
          price: item.price,
          currency: item.currency,
        }),
      });
      if (!res.ok) {
        showToast('AI pre-check unavailable; inspect manually.');
        return;
      }
      const result = (await res.json()) as {
        policyPassed: boolean;
        clarityScore: number;
        qualitySummary: string;
        seoKeywords: string[];
        moderationNotes: string;
      };
      await updateDoc(doc(db, 'listings', item.id), {
        aiQualitySummary: result.qualitySummary.slice(0, 240),
        seoKeywords: (result.seoKeywords || []).slice(0, 8),
        moderationNote: `[AI Clarity ${result.clarityScore}/100 · ${result.policyPassed ? 'Policy OK' : 'Flagged'}] ${result.moderationNotes}`.slice(0, 300),
        updatedAt: serverTimestamp(),
      });
      showToast(`AI clarity score: ${result.clarityScore}/100`);
    } catch {
      showToast('AI safety check failed');
    } finally {
      setAiCheckingId(null);
    }
  };

  const handleToggleSellerVerified = async (item: Listing) => {
    setBusyId(item.id);
    try {
      await updateDoc(doc(db, 'listings', item.id), {
        sellerVerified: !item.sellerVerified,
        updatedAt: serverTimestamp(),
      });
      showToast(
        !item.sellerVerified ? 'Marked listing seller verified' : 'Removed seller verified flag'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${item.id}`);
    } finally {
      setBusyId(null);
      setOpenMenuId(null);
    }
  };

  const handleToggleListingBoost = async (item: Listing) => {
    setBusyId(item.id);
    const currentlyBoosted = Boolean(item.boostTier && item.boostTier !== 'none');
    try {
      await updateDoc(doc(db, 'listings', item.id), {
        boostTier: currentlyBoosted ? 'none' : 'featured_7d',
        boostExpiresAt: currentlyBoosted ? 0 : Date.now() + 7 * 24 * 60 * 60 * 1000,
        updatedAt: serverTimestamp(),
      });
      void logAdminAction({
        action: 'boost_listing',
        targetType: 'listing',
        targetId: item.id,
        summary: `${currentlyBoosted ? 'Removed boost from' : 'Boosted (7d)'} "${item.title.slice(0, 48)}"`,
        countryCode: item.countryCode,
      });
      showToast(
        currentlyBoosted
          ? 'Removed listing boost'
          : 'Listing boosted (Featured 7d)!'
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${item.id}`);
    } finally {
      setBusyId(null);
      setOpenMenuId(null);
    }
  };

  const handleBulkApprovePendingAds = async () => {
    if (pendingAds.length === 0) return;
    setBulkApprovingAds(true);
    try {
      for (let i = 0; i < pendingAds.length; i += 400) {
        const chunk = pendingAds.slice(i, i + 400);
        const batch = writeBatch(db);
        for (const ad of chunk) {
          batch.update(doc(db, 'advertisements', ad.id), {
            status: 'active',
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
      await Promise.all(
        pendingAds.slice(0, 50).map((ad) =>
          createNotification({
            userId: ad.ownerId,
            type: 'listing_approved',
            title: 'Sponsored Ad Approved Live',
            body: `"${ad.title.slice(0, 48)}" is now active across Bikay.`,
            linkTarget: 'activity',
          })
        )
      );
      void logAdminAction({
        action: 'moderate_ad',
        targetType: 'ad',
        targetId: `${pendingAds.length}_ads`,
        summary: `Batch-approved ${pendingAds.length} pending ad campaign(s)`,
      });
      showToast(`Approved ${pendingAds.length} pending ad campaign(s)!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'advertisements');
    } finally {
      setBulkApprovingAds(false);
    }
  };

  const handleDeleteListing = async (listingId: string) => {
    setBusyId(listingId);
    const target = adminAllListings.find((l) => l.id === listingId);
    try {
      await deleteDoc(doc(db, 'listings', listingId));
      setConfirmDeleteId(null);
      void logAdminAction({
        action: 'delete_listing',
        targetType: 'listing',
        targetId: listingId,
        summary: `Deleted listing "${target?.title?.slice(0, 48) || listingId}"`,
        countryCode: target?.countryCode,
      });
      showToast('Listing permanently removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `listings/${listingId}`);
    } finally {
      setBusyId(null);
      setOpenMenuId(null);
    }
  };

  const handleVerifyUser = async (
    req: VerificationRequest,
    decision: 'approved' | 'rejected'
  ) => {
    setBusyId(req.id);
    const isPlanUpgrade = req.requestKind === 'subscription_upgrade' && Boolean(req.requestedPlanId);
    try {
      await updateDoc(doc(db, 'verificationRequests', req.id), {
        status: decision,
        reviewNote:
          decision === 'approved'
            ? isPlanUpgrade
              ? `Plan upgrade (${req.requestedPlanId}) approved by admin.`
              : `Verification (${req.tickType || 'identity_tick'}) approved by admin.`
            : 'Request declined by administrator.',
        updatedAt: serverTimestamp(),
      });

      if (decision === 'approved') {
        const existingMember = adminAllUsers.find((u) => u.uid === req.userId);
        const currentTicks = Array.isArray(existingMember?.grantedTicks)
          ? [...existingMember.grantedTicks]
          : [];
        const updatePayload: Record<string, unknown> = {
          verificationStatus: 'verified',
          updatedAt: serverTimestamp(),
        };

        if (isPlanUpgrade && req.requestedPlanId) {
          updatePayload.subscriptionTier = req.requestedPlanId;
          const targetPlan = allSubscriptionPlans.find((p) => p.id === req.requestedPlanId);
          if (targetPlan?.grantedTickId && !currentTicks.includes(targetPlan.grantedTickId)) {
            currentTicks.push(targetPlan.grantedTickId);
          }
        } else {
          const requestedTick = req.tickType || 'identity_tick';
          if (!currentTicks.includes(requestedTick)) {
            currentTicks.push(requestedTick);
          }
        }
        if (currentTicks.length > 0) {
          updatePayload.grantedTicks = currentTicks.slice(0, 16);
        }

        await updateDoc(doc(db, 'usersPublic', req.userId), updatePayload);
      }

      await createNotification({
        userId: req.userId,
        type: 'verification_update',
        title:
          decision === 'approved'
            ? isPlanUpgrade
              ? 'Membership Plan Upgraded'
              : 'Verification Tick Granted'
            : 'Verification Update',
        body:
          decision === 'approved'
            ? isPlanUpgrade
              ? `Your ${req.requestedPlanId} membership plan and posting quotas are now active.`
              : `Your ${req.tickType || 'Verified'} tick is now active on your Bikay profile.`
            : 'Please review requirements and resubmit in Profile > KYC, Ticks & Plans.',
        linkTarget: 'profile',
      });

      showToast(`Request ${decision}`);
      void logAdminAction({
        action: 'kyc_decision',
        targetType: 'user',
        targetId: req.userId,
        summary: `${decision === 'approved' ? 'Approved' : 'Declined'} KYC/Plan request for ${req.userName}`,
        countryCode: req.countryCode,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `verificationRequests/${req.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleUserBadge = async (member: UserPublic) => {
    setBusyId(member.uid);
    const nextStatus = member.verificationStatus === 'verified' ? 'unverified' : 'verified';
    try {
      await updateDoc(doc(db, 'usersPublic', member.uid), {
        verificationStatus: nextStatus,
        updatedAt: serverTimestamp(),
      });
      await createNotification({
        userId: member.uid,
        type: 'verification_update',
        title: nextStatus === 'verified' ? 'Verified Seller Badge Granted' : 'Verification Updated',
        body:
          nextStatus === 'verified'
            ? 'An administrator has verified your Bikay seller profile.'
            : 'Your verification status was reset by an administrator.',
        linkTarget: 'profile',
      });
      void logAdminAction({
        action: 'kyc_decision',
        targetType: 'user',
        targetId: member.uid,
        summary: `Marked ${member.displayName} KYC status as ${nextStatus}`,
        countryCode: member.countryCode,
      });
      showToast(`${member.displayName} marked ${nextStatus}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `usersPublic/${member.uid}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleModeratorRole = async (member: UserPublic) => {
    const realActorUid = realUser?.uid || user?.uid;
    if (member.uid === realActorUid) {
      showToast('You cannot revoke your own active administrator session');
      return;
    }
    setBusyId(`role_${member.uid}`);
    const alreadyMod = adminRecords.some((r) => r.uid === member.uid);
    try {
      if (alreadyMod) {
        await deleteDoc(doc(db, 'admins', member.uid));
        setConfirmRemoveModUid(null);
        void logAdminAction({
          action: 'admin_role',
          targetType: 'admin',
          targetId: member.uid,
          summary: `Removed moderator access from ${member.displayName}`,
          countryCode: member.countryCode,
        });
        showToast(`Removed moderator role from ${member.displayName}`);
      } else {
        await setDoc(doc(db, 'admins', member.uid), {
          uid: member.uid,
          email: `${member.username || member.uid.slice(0, 12)}@bikay.app`,
          role: 'moderator',
          displayName: member.displayName || 'Team Moderator',
          teamDepartment: 'moderation',
          assignedCountries: member.countryCode ? [member.countryCode] : ['ALL'],
          permissions: ['moderation', 'catalog'],
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        void logAdminAction({
          action: 'admin_role',
          targetType: 'admin',
          targetId: member.uid,
          summary: `Granted moderator role (Moderation & Catalog, ${member.countryCode || 'ALL'}) to ${member.displayName}`,
          countryCode: member.countryCode,
        });
        showToast(`Granted moderator role to ${member.displayName}`);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `admins/${member.uid}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleAdminOrderAction = async (
    order: EscrowOrder,
    nextStatus: 'released' | 'refunded'
  ) => {
    setBusyId(order.id);
    const hasDispute = order.disputeStatus === 'open' || order.disputeStatus === 'under_review';
    const customNote = (resolutionNotes[order.id] || '').trim().slice(0, 300);
    try {
      const updates: Record<string, unknown> = {
        escrowStatus: nextStatus,
        updatedAt: serverTimestamp(),
      };
      if (hasDispute || customNote) {
        updates.disputeStatus = nextStatus === 'refunded' ? 'resolved_buyer' : 'resolved_seller';
        updates.disputeResolutionNote =
          customNote ||
          (nextStatus === 'refunded'
            ? 'Resolved by Admin in favor of buyer (escrow refunded).'
            : 'Resolved by Admin in favor of seller (payout released).');
      }
      await updateDoc(doc(db, 'orders', order.id), updates);
      const notifType: NotificationType = hasDispute ? 'dispute_update' : 'order_update';
      await Promise.all([
        createNotification({
          userId: order.buyerId,
          type: notifType,
          title: hasDispute
            ? 'Dispute Resolved'
            : nextStatus === 'released'
            ? 'Escrow Released'
            : 'Escrow Refunded',
          body: `Admin finalized "${order.listingTitle.slice(0, 40)}" (${nextStatus})${
            customNote ? `: ${customNote.slice(0, 80)}` : '.'
          }`,
          linkTarget: 'activity',
        }),
        createNotification({
          userId: order.sellerId,
          type: notifType,
          title: hasDispute
            ? 'Dispute Resolved'
            : nextStatus === 'released'
            ? 'Escrow Payout Released'
            : 'Escrow Refunded to Buyer',
          body: `Admin finalized "${order.listingTitle.slice(0, 40)}" (${nextStatus})${
            customNote ? `: ${customNote.slice(0, 80)}` : '.'
          }`,
          linkTarget: 'activity',
        }),
      ]);
      void logAdminAction({
        action: 'resolve_dispute',
        targetType: 'order',
        targetId: order.id,
        summary: `Finalized order ${order.verificationCode} (${nextStatus})`,
      });
      showToast(`Order ${order.verificationCode} marked ${nextStatus}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const copyAdminText = async (val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      showToast(`Copied ${label}`);
    } catch {
      showToast(`${label}: ${val}`);
    }
  };

  const handleExportCsv = (type: 'listings' | 'orders' | 'users' | 'audit') => {
    let rows: string[][] = [];
    const filename = `bikay_${type}_${new Date().toISOString().slice(0, 10)}.csv`;
    const esc = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;

    if (type === 'listings') {
      rows = [
        ['ID', 'Vertical', 'Title', 'Category', 'Price', 'Currency', 'Status', 'Country', 'City', 'Seller'],
        ...adminAllListings.map((l) => [
          l.id,
          l.vertical,
          l.title,
          l.category,
          String(l.price),
          l.currency,
          l.status,
          l.countryCode,
          l.city,
          l.sellerName,
        ]),
      ];
    } else if (type === 'orders') {
      rows = [
        ['Order ID', 'Listing', 'Buyer', 'Seller', 'Total Amount', 'Currency', 'Method', 'Escrow Status', 'Code'],
        ...adminAllOrders.map((o) => [
          o.id,
          o.listingTitle,
          o.buyerName,
          o.sellerName,
          String(o.totalAmount),
          o.currency,
          o.paymentMethod,
          o.escrowStatus,
          o.verificationCode,
        ]),
      ];
    } else if (type === 'audit') {
      rows = [
        ['Log ID', 'Actor UID', 'Actor Name', 'Actor Role', 'Action', 'Target Type', 'Target ID', 'Country', 'Summary'],
        ...adminAuditLogs.map((a) => [
          a.id,
          a.actorUid,
          a.actorName,
          a.actorRole,
          a.action,
          a.targetType,
          a.targetId,
          a.countryCode || '',
          a.summary,
        ]),
      ];
    } else {
      rows = [
        ['UID', 'Display Name', 'Username', 'Country', 'State', 'City', 'Verification', 'Plan', 'Rating Avg', 'Sales'],
        ...adminAllUsers.map((u) => [
          u.uid,
          u.displayName,
          u.username || '',
          u.countryCode,
          u.state || '',
          u.city || '',
          u.verificationStatus,
          u.subscriptionTier || 'free',
          String(u.ratingAvg),
          String(u.completedSales),
        ]),
      ];
    }

    const csvContent = rows.map((r) => r.map(esc).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${filename}`);
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = broadcastTitle.trim();
    const body = broadcastBody.trim();
    if (!title || !body) {
      showToast('Enter both announcement title and message');
      return;
    }

    const targetIds =
      broadcastTarget === 'ALL_USERS'
        ? adminAllUsers.map((u) => u.uid)
        : [broadcastTarget];

    if (targetIds.length === 0) {
      showToast('No registered users found yet to notify');
      return;
    }

    setSendingBroadcast(true);
    try {
      await Promise.all(
        targetIds.slice(0, 50).map((uid) =>
          createNotification({
            userId: uid,
            type: broadcastType,
            title,
            body,
            linkTarget: 'explore',
          })
        )
      );
      setBroadcastTitle('');
      setBroadcastBody('');
      showToast(`Sent alert to ${Math.min(targetIds.length, 50)} member(s)`);
    } finally {
      setSendingBroadcast(false);
    }
  };

  const handleUpdateAdStatus = async (ad: Advertisement, nextStatus: AdStatus) => {
    setBusyId(`ad_${ad.id}`);
    const draftNote = (adModNoteById[ad.id] || '').trim().slice(0, 240);
    try {
      const updatePayload: Record<string, unknown> = {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      };
      if (nextStatus === 'rejected') {
        updatePayload.moderationNote =
          draftNote || 'Please verify ad copy, image clarity, and targeting guidelines.';
      } else if (nextStatus === 'active' && ad.moderationNote) {
        updatePayload.moderationNote = deleteField();
      } else if (draftNote) {
        updatePayload.moderationNote = draftNote;
      }

      await updateDoc(doc(db, 'advertisements', ad.id), updatePayload);
      if (nextStatus === 'active' || nextStatus === 'rejected') {
        await createNotification({
          userId: ad.ownerId,
          type: nextStatus === 'active' ? 'listing_approved' : 'listing_rejected',
          title:
            nextStatus === 'active'
              ? 'Sponsored Ad Approved Live'
              : 'Sponsored Ad Campaign Declined',
          body:
            nextStatus === 'active'
              ? `"${ad.title.slice(0, 48)}" is now running on Bikay (${ad.placement.replace('_', ' ')}).`
              : (
                  draftNote || `"${ad.title.slice(0, 48)}" was not approved by moderation.`
                ).slice(0, 160),
          linkTarget: 'activity',
        });
      }
      setAdModNoteById((prev) => {
        if (!(ad.id in prev)) return prev;
        const copy = { ...prev };
        delete copy[ad.id];
        return copy;
      });
      void logAdminAction({
        action: 'moderate_ad',
        targetType: 'ad',
        targetId: ad.id,
        summary: `Updated ad "${ad.title.slice(0, 48)}" status to ${nextStatus}`,
        countryCode: ad.countryCode,
      });
      showToast(`Ad campaign marked ${nextStatus.replace('_', ' ')}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `advertisements/${ad.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteAd = async (adId: string) => {
    setBusyId(`ad_${adId}`);
    const foundAd = adminAllAds.find((a) => a.id === adId);
    try {
      await deleteDoc(doc(db, 'advertisements', adId));
      setConfirmDeleteAdId(null);
      void logAdminAction({
        action: 'moderate_ad',
        targetType: 'ad',
        targetId: adId,
        summary: `Deleted ad campaign "${foundAd?.title?.slice(0, 48) || adId}"`,
        countryCode: foundAd?.countryCode,
      });
      showToast('Ad campaign deleted');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `advertisements/${adId}`);
    } finally {
      setBusyId(null);
    }
  };

  const effectiveAdminSpaces = useMemo(() => {
    if (adminAllAdSpaces.length > 0) return adminAllAdSpaces;
    return DEFAULT_AD_SPACES;
  }, [adminAllAdSpaces]);

  const handleToggleAdSpace = async (space: AdSpace) => {
    setBusyId(`space_${space.id}`);
    const existsInDb = adminAllAdSpaces.some((s) => s.id === space.id);
    const nextActive = !space.active;
    try {
      if (existsInDb) {
        await updateDoc(doc(db, 'adSpaces', space.id), {
          active: nextActive,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'adSpaces', space.id), {
          id: space.id,
          name: space.name.slice(0, 80),
          pageLocation: space.pageLocation,
          placement: space.placement,
          adSize: space.adSize,
          allowedFormats: space.allowedFormats.slice(0, 8),
          active: nextActive,
          skipAfterSec: space.skipAfterSec,
          priority: space.priority,
          countryCode: space.countryCode,
          description: (space.description || '').slice(0, 200),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      showToast(`${space.name} ${nextActive ? 'activated' : 'paused'}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `adSpaces/${space.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const openEditAdSpace = (space: AdSpace) => {
    setEditingSpaceId(space.id);
    setSpaceName(space.name);
    setSpaceLocation(space.pageLocation);
    setSpacePlacement(space.placement);
    setSpaceSize(space.adSize);
    setSpaceSkipSec(space.skipAfterSec || 0);
    setSpaceCountry(space.countryCode);
    setSpacePriority(space.priority);
    setSpaceAllowedFormats(space.allowedFormats);
    setShowNewSpaceForm(true);
  };

  const resetSpaceForm = () => {
    setEditingSpaceId(null);
    setSpaceName('');
    setSpaceLocation('explore_mid_feed');
    setSpacePlacement('feed_spotlight');
    setSpaceSize('728x90');
    setSpaceSkipSec(5);
    setSpaceCountry('GLOBAL');
    setSpacePriority(80);
    setSpaceAllowedFormats([
      'picture',
      'video',
      'animation',
      'text_post',
      'product_ad',
      'classified_ad',
    ]);
    setShowNewSpaceForm(false);
  };

  const handleCreateAdSpace = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = spaceName.trim().slice(0, 80);
    if (cleanName.length < 2) {
      showToast('Enter an Ad Space name (at least 2 characters)');
      return;
    }
    const cleanFormats: AdFormat[] =
      spaceAllowedFormats.length > 0 ? spaceAllowedFormats.slice(0, 8) : ['picture'];
    const id = editingSpaceId || `space_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const existsInDb = adminAllAdSpaces.some((s) => s.id === id);
    const resolvedSkip =
      spaceLocation === 'popup_overlay' || spaceLocation === 'interstitial_skip'
        ? Math.max(0, Math.min(30, Number(spaceSkipSec) || 0))
        : 0;
    const resolvedPriority = Math.max(1, Math.min(100, Number(spacePriority) || 80));

    setSavingSpace(true);
    try {
      if (editingSpaceId && existsInDb) {
        await updateDoc(doc(db, 'adSpaces', id), {
          name: cleanName,
          pageLocation: spaceLocation,
          placement: spacePlacement,
          adSize: spaceSize,
          allowedFormats: cleanFormats,
          skipAfterSec: resolvedSkip,
          priority: resolvedPriority,
          countryCode: spaceCountry,
          description: `Admin-configured ${spaceSize} placement at ${spaceLocation}`,
          updatedAt: serverTimestamp(),
        });
        showToast(`Updated Ad Space "${cleanName}"`);
      } else {
        await setDoc(doc(db, 'adSpaces', id), {
          id,
          name: cleanName,
          pageLocation: spaceLocation,
          placement: spacePlacement,
          adSize: spaceSize,
          allowedFormats: cleanFormats,
          active: true,
          skipAfterSec: resolvedSkip,
          priority: resolvedPriority,
          countryCode: spaceCountry,
          description: `Admin-created ${spaceSize} placement at ${spaceLocation}`,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(`Created & activated Ad Space "${cleanName}"`);
      }
      resetSpaceForm();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `adSpaces/${id}`);
    } finally {
      setSavingSpace(false);
    }
  };

  const handleDeleteAdSpace = async (spaceId: string) => {
    setBusyId(`space_${spaceId}`);
    try {
      await deleteDoc(doc(db, 'adSpaces', spaceId));
      showToast('Ad Space removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `adSpaces/${spaceId}`);
    } finally {
      setBusyId(null);
    }
  };

  const openMemberGovernanceEditor = (member: UserPublic) => {
    if (editingMemberUid === member.uid) {
      setEditingMemberUid(null);
      return;
    }
    setEditingMemberUid(member.uid);
    const seedTicks = Array.isArray(member.grantedTicks)
      ? [...member.grantedTicks]
      : member.verificationStatus === 'verified'
      ? ['identity_tick']
      : [];
    setMemberTicksDraft(seedTicks);
    setMemberTeamRoleDraft(member.teamRoleTitle || '');
    setMemberPlanDraft(member.subscriptionTier || 'free');
    setMemberMaxAdsDraft(
      typeof member.customMaxAdPosts === 'number' ? String(member.customMaxAdPosts) : ''
    );
    setMemberMaxStoreDraft(
      typeof member.customMaxStoreProducts === 'number'
        ? String(member.customMaxStoreProducts)
        : ''
    );
    setMemberMaxShopsDraft(
      typeof member.customMaxShops === 'number' ? String(member.customMaxShops) : ''
    );
    const existingWal = adminAllWallets.find((w) => w.uid === member.uid);
    setMemberDailyLimitDraft(
      typeof existingWal?.dailyLimitUsd === 'number' ? String(existingWal.dailyLimitUsd) : ''
    );
  };

  const handleSaveMemberGovernance = async (member: UserPublic) => {
    setBusyId(`gov_${member.uid}`);
    const cleanTicks = memberTicksDraft.slice(0, 16);
    const cleanTeamRole = memberTeamRoleDraft.trim().slice(0, 60);
    const parsedMaxAds =
      memberMaxAdsDraft.trim() !== '' ? Number(memberMaxAdsDraft.trim()) : null;
    const parsedMaxStore =
      memberMaxStoreDraft.trim() !== '' ? Number(memberMaxStoreDraft.trim()) : null;
    const parsedMaxShops =
      memberMaxShopsDraft.trim() !== '' ? Number(memberMaxShopsDraft.trim()) : null;

    const payload: Record<string, unknown> = {
      grantedTicks: cleanTicks,
      teamRoleTitle: cleanTeamRole,
      subscriptionTier: memberPlanDraft || 'free',
      verificationStatus:
        cleanTicks.length > 0 || member.verificationStatus === 'verified'
          ? 'verified'
          : 'unverified',
      updatedAt: serverTimestamp(),
    };

    if (
      parsedMaxAds !== null &&
      Number.isFinite(parsedMaxAds) &&
      parsedMaxAds >= -1 &&
      parsedMaxAds <= 100000
    ) {
      payload.customMaxAdPosts = Math.round(parsedMaxAds);
    } else {
      payload.customMaxAdPosts = deleteField();
    }

    if (
      parsedMaxStore !== null &&
      Number.isFinite(parsedMaxStore) &&
      parsedMaxStore >= -1 &&
      parsedMaxStore <= 1000000
    ) {
      payload.customMaxStoreProducts = Math.round(parsedMaxStore);
    } else {
      payload.customMaxStoreProducts = deleteField();
    }

    if (
      parsedMaxShops !== null &&
      Number.isFinite(parsedMaxShops) &&
      parsedMaxShops >= -1 &&
      parsedMaxShops <= 1000
    ) {
      payload.customMaxShops = Math.round(parsedMaxShops);
    } else {
      payload.customMaxShops = deleteField();
    }

    try {
      await updateDoc(doc(db, 'usersPublic', member.uid), payload);
      await createNotification({
        userId: member.uid,
        type: 'verification_update',
        title: 'Profile Ticks & Membership Updated',
        body: `An admin updated your membership tier (${memberPlanDraft}) and verification ticks.`,
        linkTarget: 'profile',
      });
      setEditingMemberUid(null);
      showToast(`Saved ticks & quotas for ${member.displayName}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `usersPublic/${member.uid}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleTickEnabled = async (tick: TickDefinition) => {
    setBusyId(`tick_${tick.id}`);
    try {
      await setDoc(doc(db, 'tickDefinitions', tick.id), {
        id: tick.id,
        label: tick.label.slice(0, 60),
        shortLabel: tick.shortLabel.slice(0, 30),
        colorHex: tick.colorHex.slice(0, 16),
        iconName: tick.iconName,
        category: tick.category,
        description: (tick.description || '').slice(0, 200),
        userApplicable: Boolean(tick.userApplicable),
        enabled: !tick.enabled,
        sortOrder: tick.sortOrder,
        updatedAt: serverTimestamp(),
      });
      showToast(`${tick.label} ${!tick.enabled ? 'enabled' : 'disabled'}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `tickDefinitions/${tick.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleTickApplicable = async (tick: TickDefinition) => {
    setBusyId(`tick_app_${tick.id}`);
    try {
      await setDoc(doc(db, 'tickDefinitions', tick.id), {
        id: tick.id,
        label: tick.label.slice(0, 60),
        shortLabel: tick.shortLabel.slice(0, 30),
        colorHex: tick.colorHex.slice(0, 16),
        iconName: tick.iconName,
        category: tick.category,
        description: (tick.description || '').slice(0, 200),
        userApplicable: !tick.userApplicable,
        enabled: Boolean(tick.enabled),
        sortOrder: tick.sortOrder,
        updatedAt: serverTimestamp(),
      });
      showToast(
        `${tick.shortLabel} ${!tick.userApplicable ? 'open for user requests' : 'set to admin-only'}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `tickDefinitions/${tick.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateCustomTick = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLabel = newTickLabel.trim().slice(0, 60);
    const cleanShort = (newTickShort.trim() || cleanLabel).slice(0, 30);
    if (cleanLabel.length < 2) {
      showToast('Enter a tick label (at least 2 chars)');
      return;
    }
    const tickId = `tick_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setBusyId('new_tick');
    try {
      await setDoc(doc(db, 'tickDefinitions', tickId), {
        id: tickId,
        label: cleanLabel,
        shortLabel: cleanShort,
        colorHex: newTickColor.slice(0, 16),
        iconName: newTickIcon,
        category: newTickCat,
        description: newTickDesc.trim().slice(0, 200) || cleanLabel,
        userApplicable: newTickUserApplicable,
        enabled: true,
        sortOrder: allTickDefinitions.length + 1,
        updatedAt: serverTimestamp(),
      });
      setNewTickLabel('');
      setNewTickShort('');
      setNewTickDesc('');
      setShowNewTickForm(false);
      showToast(`Created verification tick "${cleanLabel}"`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `tickDefinitions/${tickId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteCustomTick = async (tickId: string) => {
    setBusyId(`tick_del_${tickId}`);
    try {
      await deleteDoc(doc(db, 'tickDefinitions', tickId));
      showToast('Tick removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `tickDefinitions/${tickId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenPlanEditor = (plan?: SubscriptionPlan) => {
    if (plan) {
      setEditingPlanId(plan.id);
      setPlanNameDraft(plan.name);
      setPlanTaglineDraft(plan.tagline);
      setPlanPriceDraft(String(plan.monthlyPriceUsd));
      setPlanColorDraft(plan.badgeColor || '#0D4A47');
      setPlanMaxAdsDraft(String(plan.maxAdPosts));
      setPlanMaxStoreDraft(String(plan.maxStoreProducts));
      setPlanMaxShopsDraft(String(typeof plan.maxShops === 'number' ? plan.maxShops : 1));
      setPlanTickDraft(plan.grantedTickId || '');
      setPlanFeaturesDraft((plan.features || []).join('\n'));
      setShowNewPlanForm(true);
    } else {
      setEditingPlanId(null);
      setPlanNameDraft('');
      setPlanTaglineDraft('');
      setPlanPriceDraft('29');
      setPlanColorDraft('#0D4A47');
      setPlanMaxAdsDraft('50');
      setPlanMaxStoreDraft('5000');
      setPlanMaxShopsDraft('5');
      setPlanTickDraft('');
      setPlanFeaturesDraft('Up to 50 Ads Posts\nUp to 5,000 COD Store Products\nUp to 5 Registered Shops');
      setShowNewPlanForm((v) => !v);
    }
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = planNameDraft.trim().slice(0, 60);
    if (cleanName.length < 2) {
      showToast('Plan name must be at least 2 characters');
      return;
    }
    const planId =
      editingPlanId ||
      `plan_${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 24) || Date.now()}`;
    const existingPlan = editingPlanId
      ? allSubscriptionPlans.find((p) => p.id === editingPlanId)
      : undefined;

    const maxAdNum = Math.max(-1, Math.min(100000, Math.round(Number(planMaxAdsDraft) || 0)));
    const maxStoreNum = Math.max(-1, Math.min(1000000, Math.round(Number(planMaxStoreDraft) || 0)));
    const maxShopsNum = Math.max(-1, Math.min(1000, Math.round(Number(planMaxShopsDraft) || 1)));
    const priceNum = Math.max(0, Math.min(100000, Number(planPriceDraft) || 0));
    const featuresArr = planFeaturesDraft
      .split('\n')
      .map((s) => s.trim().slice(0, 120))
      .filter(Boolean)
      .slice(0, 10);

    setBusyId(`plan_save_${planId}`);
    try {
      await setDoc(doc(db, 'subscriptionPlans', planId), {
        id: planId,
        name: cleanName,
        tagline: (planTaglineDraft.trim() || `${cleanName} marketplace plan`).slice(0, 160),
        monthlyPriceUsd: priceNum,
        badgeColor: planColorDraft.slice(0, 16) || '#0D4A47',
        maxAdPosts: maxAdNum,
        maxStoreProducts: maxStoreNum,
        maxShops: maxShopsNum,
        grantedTickId: planTickDraft.slice(0, 40),
        features: featuresArr,
        active: existingPlan ? existingPlan.active : true,
        sortOrder: existingPlan ? existingPlan.sortOrder : allSubscriptionPlans.length + 1,
        isDefault: Boolean(existingPlan?.isDefault),
        updatedAt: serverTimestamp(),
      });
      setShowNewPlanForm(false);
      setEditingPlanId(null);
      showToast(`Saved membership plan "${cleanName}"`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `subscriptionPlans/${planId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleTogglePlanActive = async (plan: SubscriptionPlan) => {
    setBusyId(`plan_toggle_${plan.id}`);
    try {
      await setDoc(doc(db, 'subscriptionPlans', plan.id), {
        id: plan.id,
        name: plan.name.slice(0, 60),
        tagline: (plan.tagline || '').slice(0, 160),
        monthlyPriceUsd: plan.monthlyPriceUsd,
        badgeColor: (plan.badgeColor || '#0D4A47').slice(0, 16),
        maxAdPosts: plan.maxAdPosts,
        maxStoreProducts: plan.maxStoreProducts,
        maxShops: typeof plan.maxShops === 'number' ? plan.maxShops : 1,
        grantedTickId: (plan.grantedTickId || '').slice(0, 40),
        features: (plan.features || []).slice(0, 10).map((f) => f.slice(0, 120)),
        active: !plan.active,
        sortOrder: plan.sortOrder,
        isDefault: Boolean(plan.isDefault),
        updatedAt: serverTimestamp(),
      });
      showToast(`${plan.name} ${!plan.active ? 'activated' : 'paused'}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `subscriptionPlans/${plan.id}`);
    } finally {
      setBusyId(null);
    }
  };

  // Cloud Storage & Media Providers state
  const [cloudSearch, setCloudSearch] = useState('');
  const [cloudCategoryFilter, setCloudCategoryFilter] = useState<'all' | CloudStorageProviderCategory>('all');
  const [editingCloudProviderId, setEditingCloudProviderId] = useState<CloudStorageProviderId | null>(null);
  const [cloudAccountId, setCloudAccountId] = useState('');
  const [cloudBucket, setCloudBucket] = useState('');
  const [cloudRegion, setCloudRegion] = useState('');
  const [cloudEndpoint, setCloudEndpoint] = useState('');
  const [cloudPublicCdn, setCloudPublicCdn] = useState('');
  const [cloudAccessKey, setCloudAccessKey] = useState('');
  const [cloudSecretKey, setCloudSecretKey] = useState('');
  const [cloudNotes, setCloudNotes] = useState('');
  const [showCloudSecret, setShowCloudSecret] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudTestResult, setCloudTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [cloudRuntimeStatus, setCloudRuntimeStatus] = useState<{
    activeProviderId: string;
    uploadsDir: string;
    providers: Record<string, { hasSecretConfigured: boolean; accessKeyHint: string }>;
  } | null>(null);

  const activeCloudProvider = useMemo(() => {
    return (
      adminCloudStorageProviders.find((p) => p.isActive) ||
      adminCloudStorageProviders[0]
    );
  }, [adminCloudStorageProviders]);

  const filteredCloudProviders = useMemo(() => {
    const q = cloudSearch.trim().toLowerCase();
    return CLOUD_STORAGE_PROVIDERS.filter((meta) => {
      if (cloudCategoryFilter !== 'all' && meta.category !== cloudCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return `${meta.name} ${meta.shortName} ${meta.tagline} ${meta.highlights.join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [cloudSearch, cloudCategoryFilter]);

  useEffect(() => {
    if (!isAdmin || !user || activeTab !== 'cloud_storage') return;
    let cancelled = false;
    (async () => {
      try {
        const idToken = await user.getIdToken();
        const res = await fetch('/api/admin/cloud-storage', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          activeProviderId: string;
          uploadsDir: string;
          providers: Record<string, { hasSecretConfigured: boolean; accessKeyHint: string }>;
        };
        if (!cancelled) setCloudRuntimeStatus(data);
      } catch {
        // ignore offline runtime query
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAdmin, user, activeTab]);

  const openCloudConfigEditor = (cfg: CloudStorageProviderConfig) => {
    const meta = getCloudProviderCatalogItem(cfg.id);
    setEditingCloudProviderId(cfg.id);
    setCloudAccountId(cfg.accountOrProjectId || '');
    setCloudBucket(cfg.bucketOrZone || '');
    setCloudRegion(cfg.region || meta.defaultRegion || '');
    setCloudEndpoint(cfg.endpointUrl || '');
    setCloudPublicCdn(cfg.publicCdnUrl || '');
    setCloudAccessKey('');
    setCloudSecretKey('');
    setCloudNotes(cfg.notes || '');
    setShowCloudSecret(false);
    setCloudTestResult(null);
  };

  const handleSaveCloudProvider = async (activateAfter: boolean) => {
    if (!editingCloudProviderId || !user) return;
    const meta = getCloudProviderCatalogItem(editingCloudProviderId);
    const existingCfg = adminCloudStorageProviders.find((p) => p.id === editingCloudProviderId);
    const runtimeEntry = cloudRuntimeStatus?.providers?.[editingCloudProviderId];
    const alreadyHasSecret = Boolean(existingCfg?.hasSecretConfigured || runtimeEntry?.hasSecretConfigured);

    if (editingCloudProviderId !== 'local') {
      const missingReq = meta.fields.find((f) => {
        if (!f.required) return false;
        if (f.key === 'accountOrProjectId') return !cloudAccountId.trim();
        if (f.key === 'bucketOrZone') return !cloudBucket.trim();
        if (f.key === 'region') return !cloudRegion.trim();
        if (f.key === 'endpointUrl') return !cloudEndpoint.trim();
        if (f.key === 'publicCdnUrl') return !cloudPublicCdn.trim();
        if (f.key === 'accessKey') return !cloudAccessKey.trim() && !alreadyHasSecret;
        if (f.key === 'secretKey') return !cloudSecretKey.trim() && !alreadyHasSecret;
        return false;
      });
      if (missingReq) {
        setCloudTestResult({
          ok: false,
          message: `Please enter ${missingReq.label} before saving.`,
        });
        return;
      }
    }

    setCloudBusy(true);
    setCloudTestResult(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/admin/cloud-storage/configure', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          providerId: editingCloudProviderId,
          accountOrProjectId: cloudAccountId.trim(),
          bucketOrZone: cloudBucket.trim(),
          region: cloudRegion.trim(),
          endpointUrl: cloudEndpoint.trim(),
          publicCdnUrl: cloudPublicCdn.trim(),
          accessKey: cloudAccessKey.trim(),
          secretKey: cloudSecretKey.trim(),
          activate: activateAfter,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        activeProviderId?: string;
        hasSecretConfigured?: boolean;
        accessKeyHint?: string;
      };
      if (!res.ok) {
        setCloudTestResult({
          ok: false,
          message: json.error || 'Unable to save provider configuration.',
        });
        return;
      }

      const batch = writeBatch(db);
      if (activateAfter) {
        adminCloudStorageProviders.forEach((p) => {
          if (p.id !== editingCloudProviderId && p.isActive) {
            batch.set(
              doc(db, 'cloudStorageProviders', p.id),
              {
                id: p.id,
                name: p.name,
                category: p.category,
                isActive: false,
                status: p.hasSecretConfigured ? 'configured' : 'not_configured',
                hasSecretConfigured: p.hasSecretConfigured,
                supportsImages: p.supportsImages,
                supportsVideo: p.supportsVideo,
                supportsAudio: p.supportsAudio,
                updatedAt: serverTimestamp(),
              },
              { merge: true }
            );
          }
        });
      }

      const hasSecretNow = Boolean(json.hasSecretConfigured ?? alreadyHasSecret);
      const isNowActive = activateAfter && (editingCloudProviderId === 'local' || hasSecretNow);

      batch.set(
        doc(db, 'cloudStorageProviders', editingCloudProviderId),
        {
          id: editingCloudProviderId,
          name: meta.name,
          category: meta.category,
          isActive: isNowActive,
          status: isNowActive ? 'active' : hasSecretNow ? 'configured' : 'not_configured',
          bucketOrZone: (cloudBucket.trim() || (editingCloudProviderId === 'local' ? './uploads' : '')).slice(0, 128),
          region: (cloudRegion.trim() || meta.defaultRegion || '').slice(0, 64),
          endpointUrl: cloudEndpoint.trim().slice(0, 300),
          publicCdnUrl: (cloudPublicCdn.trim() || (editingCloudProviderId === 'local' ? '/uploads' : '')).slice(0, 300),
          accountOrProjectId: cloudAccountId.trim().slice(0, 128),
          accessKeyHint: (json.accessKeyHint || existingCfg?.accessKeyHint || '').slice(0, 32),
          hasSecretConfigured: hasSecretNow,
          supportsImages: meta.supportsImages,
          supportsVideo: meta.supportsVideo,
          supportsAudio: meta.supportsAudio,
          notes: cloudNotes.trim().slice(0, 240),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      await batch.commit();

      setCloudRuntimeStatus((prev) => ({
        activeProviderId: json.activeProviderId || prev?.activeProviderId || 'local',
        uploadsDir: prev?.uploadsDir || './uploads',
        providers: {
          ...(prev?.providers || {}),
          [editingCloudProviderId]: {
            hasSecretConfigured: hasSecretNow,
            accessKeyHint: json.accessKeyHint || existingCfg?.accessKeyHint || '',
          },
        },
      }));

      setCloudAccessKey('');
      setCloudSecretKey('');
      setCloudTestResult({
        ok: true,
        message: isNowActive
          ? `${meta.shortName} is now active for Marketplace media uploads.`
          : `${meta.shortName} configuration saved securely.`,
      });
      showToast(
        isNowActive
          ? `${meta.shortName} activated for media storage`
          : `${meta.shortName} details saved`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `cloudStorageProviders/${editingCloudProviderId}`);
    } finally {
      setCloudBusy(false);
    }
  };

  const handleActivateCloudProvider = async (cfg: CloudStorageProviderConfig) => {
    if (!user) return;
    setCloudBusy(true);
    setCloudTestResult(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/admin/cloud-storage/activate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ providerId: cfg.id }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string; activeProviderId?: string };
      if (!res.ok) {
        showToast(json.error || 'Configure provider credentials first.');
        openCloudConfigEditor(cfg);
        return;
      }

      const batch = writeBatch(db);
      adminCloudStorageProviders.forEach((p) => {
        if (p.id !== cfg.id && p.isActive) {
          batch.set(
            doc(db, 'cloudStorageProviders', p.id),
            {
              id: p.id,
              name: p.name,
              category: p.category,
              isActive: false,
              status: p.hasSecretConfigured ? 'configured' : 'not_configured',
              hasSecretConfigured: p.hasSecretConfigured,
              supportsImages: p.supportsImages,
              supportsVideo: p.supportsVideo,
              supportsAudio: p.supportsAudio,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        }
      });

      batch.set(
        doc(db, 'cloudStorageProviders', cfg.id),
        {
          id: cfg.id,
          name: cfg.name,
          category: cfg.category,
          isActive: true,
          status: 'active',
          hasSecretConfigured: cfg.id === 'local' ? true : cfg.hasSecretConfigured,
          supportsImages: cfg.supportsImages,
          supportsVideo: cfg.supportsVideo,
          supportsAudio: cfg.supportsAudio,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      await batch.commit();
      setCloudRuntimeStatus((prev) =>
        prev ? { ...prev, activeProviderId: json.activeProviderId || cfg.id } : prev
      );
      showToast(`Active storage switched to ${cfg.name}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `cloudStorageProviders/${cfg.id}`);
    } finally {
      setCloudBusy(false);
    }
  };

  const handleTestCloudProvider = async () => {
    if (!editingCloudProviderId || !user) return;
    setCloudBusy(true);
    setCloudTestResult(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/admin/cloud-storage/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          providerId: editingCloudProviderId,
          bucketOrZone: cloudBucket.trim(),
          endpointUrl: cloudEndpoint.trim(),
          publicCdnUrl: cloudPublicCdn.trim(),
          secretKey: cloudSecretKey.trim(),
        }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      setCloudTestResult({
        ok: Boolean(json.ok),
        message: json.message || json.error || 'Connection test completed.',
      });
    } catch {
      setCloudTestResult({ ok: false, message: 'Network error while testing provider.' });
    } finally {
      setCloudBusy(false);
    }
  };

  const runPlatformHealthChecks = async () => {
    setHealthRunning(true);
    const checks: HealthCheckItem[] = [];
    let serverMetrics: PlatformHealthReport['serverMetrics'];
    const authAccount = realUser || user;

    // 1. Express API & Web Server health
    try {
      const t0 = performance.now();
      const res = await fetch('/api/health');
      const ms = Math.round(performance.now() - t0);
      if (res.ok) {
        const json = (await res.json()) as {
          status?: string;
          storageProvider?: string;
          fallbackStorageProvider?: string;
        };
        checks.push({
          id: 'web_api',
          label: 'Web Server & API Engine',
          status: json.status === 'ok' ? 'pass' : 'warn',
          latencyMs: ms,
          detail: `API reachable (${ms} ms). Storage: ${json.storageProvider || 'local'}, Backup: ${
            json.fallbackStorageProvider || 'local'
          }.`,
        });
      } else {
        checks.push({
          id: 'web_api',
          label: 'Web Server & API Engine',
          status: 'fail',
          latencyMs: ms,
          detail: `Server returned HTTP ${res.status}. Restart server if this persists.`,
        });
      }
    } catch {
      checks.push({
        id: 'web_api',
        label: 'Web Server & API Engine',
        status: 'fail',
        detail: 'Unable to reach /api/health endpoint.',
      });
    }

    // 2. Authenticated Server Storage, Gemini & Config Check
    try {
      const idToken = authAccount ? await authAccount.getIdToken() : '';
      if (!idToken) {
        checks.push({
          id: 'server_diag',
          label: 'Uploads Disk, AI Key & Server Config',
          status: 'warn',
          detail: 'Sign in with verified Admin account to inspect server diagnostics.',
        });
      } else {
        const t0 = performance.now();
        const res = await fetch('/api/admin/system-diagnostics', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        const ms = Math.round(performance.now() - t0);
        if (res.ok) {
          const json = (await res.json()) as {
            ok: boolean;
            uploadsWritable: boolean;
            geminiConfigured: boolean;
            firebaseConfigured: boolean;
            activeCloudProviderId: string;
            fallbackCloudProviderId: string;
            configuredCloudVaultProviders: number;
            uptimeSec: number;
            memoryMb: number;
          };
          serverMetrics = {
            uploadsWritable: json.uploadsWritable,
            geminiConfigured: json.geminiConfigured,
            firebaseConfigured: json.firebaseConfigured,
            activeCloudProviderId: json.activeCloudProviderId,
            fallbackCloudProviderId: json.fallbackCloudProviderId,
            configuredCloudVaultProviders: json.configuredCloudVaultProviders,
            uptimeSec: json.uptimeSec,
            memoryMb: json.memoryMb,
          };
          const status =
            !json.uploadsWritable || !json.firebaseConfigured
              ? 'fail'
              : !json.geminiConfigured
              ? 'warn'
              : 'pass';
          checks.push({
            id: 'server_diag',
            label: 'Uploads Disk, AI Key & Server Config',
            status,
            latencyMs: ms,
            detail: `Uploads disk: ${json.uploadsWritable ? 'Writable' : 'Blocked'} · Firebase config: ${
              json.firebaseConfigured ? 'Ready' : 'Missing'
            } · Gemini AI: ${json.geminiConfigured ? 'Configured' : 'Optional key missing'} · Memory: ${
              json.memoryMb
            } MB`,
          });
        } else {
          checks.push({
            id: 'server_diag',
            label: 'Uploads Disk, AI Key & Server Config',
            status: 'warn',
            latencyMs: ms,
            detail: `Diagnostics returned HTTP ${res.status}. Verify admin account email verification.`,
          });
        }
      }
    } catch {
      checks.push({
        id: 'server_diag',
        label: 'Uploads Disk, AI Key & Server Config',
        status: 'fail',
        detail: 'Failed to contact server diagnostics endpoint.',
      });
    }

    // 3. Live Cloud Firestore Backend Read
    try {
      const t0 = performance.now();
      await getDocFromServer(doc(db, 'siteSettings', 'active_theme'));
      const ms = Math.round(performance.now() - t0);
      checks.push({
        id: 'firestore_live',
        label: 'Cloud Firestore Live Database',
        status: ms > 4000 ? 'warn' : 'pass',
        latencyMs: ms,
        detail: `Live server read succeeded in ${ms} ms (${adminAllListings.length} listings, ${adminAllUsers.length} members synced).`,
      });
    } catch (err) {
      checks.push({
        id: 'firestore_live',
        label: 'Cloud Firestore Live Database',
        status: 'fail',
        detail:
          err instanceof Error
            ? `Firestore unreachable: ${err.message.slice(0, 120)}`
            : 'Could not reach Cloud Firestore server.',
      });
    }

    // 4. Firebase Auth & Admin Session
    try {
      if (authAccount && authAccount.emailVerified) {
        const token = await authAccount.getIdToken();
        checks.push({
          id: 'auth_session',
          label: 'Authentication & Admin Security',
          status: token ? 'pass' : 'warn',
          detail: `Verified session active (${authAccount.email || 'Admin'}) · ${
            isSuperAdmin ? 'Super Admin' : 'Team Role'
          } · ${reservedUsernames.length + BUILTIN_RESERVED_USERNAMES.length} reserved handles locked.`,
        });
      } else {
        checks.push({
          id: 'auth_session',
          label: 'Authentication & Admin Security',
          status: 'warn',
          detail: 'Active Google/Email session missing or unverified.',
        });
      }
    } catch {
      checks.push({
        id: 'auth_session',
        label: 'Authentication & Admin Security',
        status: 'fail',
        detail: 'Failed to refresh Firebase ID token.',
      });
    }

    // 5. Spam & Listing Safety Filter API
    try {
      const t0 = performance.now();
      const res = await apiFetch('/api/listings/check-spam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Honda CG 125 2025 Model',
          description: 'First owner bike with smart card and biometric ready in Lahore.',
          existingTitles: [],
        }),
      });
      const ms = Math.round(performance.now() - t0);
      const json = (await res.json()) as { allowed?: boolean };
      checks.push({
        id: 'spam_filter',
        label: 'Listing Safety & Spam Filter',
        status: res.ok && json.allowed ? 'pass' : 'warn',
        latencyMs: ms,
        detail:
          res.ok && json.allowed
            ? `Safety rules engine responding normally (${ms} ms).`
            : `Unexpected filter response (HTTP ${res.status}).`,
      });
    } catch {
      checks.push({
        id: 'spam_filter',
        label: 'Listing Safety & Spam Filter',
        status: 'fail',
        detail: 'Listing safety check endpoint failed to respond.',
      });
    }

    // 6. Browser, PWA & Offline Readiness
    let localStorageOk = false;
    try {
      const testKey = '__bikay_health_probe__';
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      localStorageOk = true;
    } catch {
      localStorageOk = false;
    }
    let swCount = 0;
    try {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        swCount = regs.length;
      }
    } catch {
      swCount = 0;
    }
    const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
    checks.push({
      id: 'client_pwa',
      label: 'Mobile, Browser & PWA Readiness',
      status: online && localStorageOk ? 'pass' : 'warn',
      detail: `Network: ${online ? 'Online' : 'Offline'} · Local cache: ${
        localStorageOk ? 'OK' : 'Restricted'
      } · Service Workers: ${swCount} · Viewport: ${window.innerWidth}×${window.innerHeight}px`,
    });

    // 7. Marketplace Operations & Error Capture Audit
    const freshErrors = getRecentCapturedErrors();
    setCapturedErrors(freshErrors);
    const attentionCount =
      pendingModerationListings.length +
      openDisputesCount +
      openSupportAndReportsCount +
      pendingUsers.length +
      pendingAds.length;
    checks.push({
      id: 'ops_audit',
      label: 'Marketplace Queues & Runtime Errors',
      status: freshErrors.length > 0 ? 'warn' : 'pass',
      detail:
        freshErrors.length > 0
          ? `${freshErrors.length} recent runtime warning(s) captured · ${attentionCount} queue item(s) waiting review.`
          : `Zero captured runtime errors · ${listings.length} public listings live · ${attentionCount} queue item(s) waiting review.`,
    });

    setHealthReport({
      ranAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      checks,
      serverMetrics,
    });
    setHealthRunning(false);
  };

  useEffect(() => {
    if (!healthReport && !healthRunning && (isAdmin || isTeamMember)) {
      void runPlatformHealthChecks();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, isTeamMember]);

  const tabs: {
    id: AdminTab;
    label: string;
    group: 'daily' | 'growth' | 'rules' | 'system';
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'overview', label: 'Executive Overview', group: 'daily', icon: LayoutDashboard },
    {
      id: 'health',
      label: 'System Health & Checks',
      group: 'daily',
      icon: Activity,
      badge:
        healthReport?.checks.filter((c) => c.status !== 'pass').length ||
        capturedErrors.length ||
        undefined,
    },
    {
      id: 'moderation',
      label: 'Moderation Queue',
      group: 'daily',
      icon: ShieldCheck,
      badge: pendingModerationListings.length,
    },
    {
      id: 'support',
      label: 'Support & Reports',
      group: 'daily',
      icon: LifeBuoy,
      badge: openSupportAndReportsCount,
    },
    {
      id: 'orders',
      label: 'Escrow & Orders',
      group: 'daily',
      icon: Wallet,
      badge: openDisputesCount > 0 ? openDisputesCount : adminAllOrders.length,
    },
    { id: 'catalog', label: 'Catalog Manager', group: 'growth', icon: Package, badge: adminAllListings.length },
    { id: 'taxonomy', label: 'Global Taxonomy & Countries', group: 'growth', icon: Globe },
    {
      id: 'feeds',
      label: 'Feed Importer & Claims',
      group: 'growth',
      icon: Rss,
      badge: profileClaims.filter((c) => c.status === 'pending').length || undefined,
    },
    {
      id: 'ads',
      label: 'Ads & Campaigns',
      group: 'growth',
      icon: Megaphone,
      badge: pendingAds.length > 0 ? pendingAds.length : adminAllAds.length,
    },
    { id: 'users', label: 'KYC, Ticks & Users', group: 'growth', icon: Users, badge: pendingUsers.length },
    {
      id: 'country_controls',
      label: 'Pages, Online/Offline & Switches',
      group: 'rules',
      icon: Globe,
      badge: FEATURE_CATALOG.filter((f) => !isFeatureEnabled(f.key)).length || featureToggleRules.length,
    },
    {
      id: 'team',
      label: 'Admin Team & Roles',
      group: 'rules',
      icon: UserCheck,
      badge: adminRecords.filter((r) => r.active !== false).length,
    },
    {
      id: 'governance',
      label: 'Ticks & Membership Plans',
      group: 'rules',
      icon: Sliders,
    },
    {
      id: 'templates',
      label: 'Templates & Design',
      group: 'system',
      icon: LayoutTemplate,
    },
    {
      id: 'service_providers',
      label: 'Service Providers Hub',
      group: 'system',
      icon: Server,
    },
    {
      id: 'cloud_storage',
      label: 'Cloud Storage Vault',
      group: 'system',
      icon: Cloud,
    },
    { id: 'tools', label: 'Tools & Broadcast', group: 'system', icon: Bell },
  ];

  const tabGroups: { id: 'daily' | 'growth' | 'rules' | 'system'; label: string }[] = [
    { id: 'daily', label: 'Daily Operations' },
    { id: 'growth', label: 'Catalog, Ads & Users' },
    { id: 'rules', label: 'Platform Controls' },
    { id: 'system', label: 'Design, Storage & Tools' },
  ];

  const filteredQuickTabs = useMemo(() => {
    const q = adminQuickJump.trim().toLowerCase();
    if (!q) return tabs;
    return tabs.filter((t) => t.label.toLowerCase().includes(q) || t.id.toLowerCase().includes(q));
  }, [adminQuickJump, pendingModerationListings.length, openSupportAndReportsCount, openDisputesCount, adminAllOrders.length, adminAllListings.length, profileClaims, pendingAds.length, adminAllAds.length, pendingUsers.length, featureToggleRules.length, adminRecords]);

  const totalVerticalCount = Math.max(
    1,
    verticalBreakdown.products + verticalBreakdown.real_estate + verticalBreakdown.auto
  );

  const quickFindKeywords: Record<AdminTab, string> = {
    overview: 'home today dashboard stats kpi summary',
    health: 'health check status monitor verify diagnostics database firestore server api errors working perfectly',
    moderation: 'approve pending listings review queue safety check',
    support: 'tickets help abuse reports spam bugs contact messages',
    orders: 'escrow payouts cod disputes refunds orders verification code',
    catalog: 'products real estate auto cars property items inventory search',
    taxonomy: 'taxonomy hubs categories subcategories product types countries schemas filters migration versions iso',
    feeds: 'import feed rss xml json shopify csv bulk directory unclaimed claim profile transfer',
    ads: 'sponsored banners interstitial ad spaces promote boost ctr',
    users: 'members kyc ticks verification badges wallet balance adjust login account switch impersonate register id reserve username handle',
    country_controls: 'switches toggles features functions tools options settings pages online offline maintenance country global pause enable wallet cod maps ai',
    team: 'moderators roles permissions staff invite access scopes',
    governance: 'ticks badges membership plans pricing limits free pro vip',
    templates: 'design theme branding logo colors fonts layout card style hero',
    service_providers: 'providers media hosting cloud database auth maps payments push email failover',
    cloud_storage: 's3 r2 cloudinary supabase firebase storage bucket cdn keys',
    tools: 'broadcast announcement notify csv export sample seed data audit log team activity history',
  };

  const quickFindMatches = useMemo(() => {
    const q = adminQuickJump.trim().toLowerCase();
    if (!q) return { tabs: [], users: [], listings: [] };
    const matchedTabs = tabs.filter((t) =>
      `${t.label} ${t.id} ${quickFindKeywords[t.id] || ''}`.toLowerCase().includes(q)
    );
    const matchedUsers = adminAllUsers
      .filter((u) =>
        `${u.displayName} ${u.username || ''} ${u.city || ''} ${u.countryCode} ${u.uid}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 3);
    const matchedListings = adminAllListings
      .filter((l) =>
        `${l.title} ${l.category} ${l.city} ${l.sellerName}`.toLowerCase().includes(q)
      )
      .slice(0, 3);
    return { tabs: matchedTabs.slice(0, 5), users: matchedUsers, listings: matchedListings };
  }, [
    adminQuickJump,
    adminAllUsers,
    adminAllListings,
    pendingModerationListings.length,
    openSupportAndReportsCount,
    openDisputesCount,
    adminAllOrders.length,
    pendingAds.length,
    adminAllAds.length,
    pendingUsers.length,
    featureToggleRules.length,
    adminRecords,
  ]);

  const urgentFocusTotal =
    openDisputesCount +
    openSupportAndReportsCount +
    pendingModerationListings.length +
    pendingAds.length +
    pendingUsers.length;

  return (
    <div ref={menuRootRef} className="mx-auto max-w-7xl px-4 py-6 pb-24 sm:px-6 lg:px-8 space-y-6">
      {/* Executive Header, Universal Quick-Find & Quick Actions */}
      <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider bk-primary-text">
              <ShieldCheck className="h-4 w-4 shrink-0 bk-accent-text" />
              <span>Admin Console</span>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
              <span className="text-slate-600 dark:text-slate-300 font-mono-tabular">
                {homeCountry.code}
              </span>
              {urgentFocusTotal > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 dark:bg-amber-900/40 px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-amber-800 dark:text-amber-200 normal-case">
                  {urgentFocusTotal} waiting
                </span>
              )}
            </div>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              Control Console
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {homeCountry.name} · Listings, shops, ads, KYC, escrow, switches &amp; cloud health in one place.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(() => {
              const siteOnlineNow = isFeatureEnabled('platform_online_status');
              const pausedNow = FEATURE_CATALOG.filter((f) => !isFeatureEnabled(f.key)).length;
              return (
                <button
                  type="button"
                  onClick={() => setActiveTab('country_controls')}
                  title="Manage site status & feature switches"
                  className={`bk-control inline-flex items-center gap-1.5 border px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer transition-colors ${
                    siteOnlineNow
                      ? 'border-emerald-300 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100/80'
                      : 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-200 hover:bg-rose-100'
                  }`}
                >
                  <Power className="h-3.5 w-3.5 shrink-0" />
                  <span>{siteOnlineNow ? 'Online' : 'Offline'}</span>
                  {pausedNow > 0 && (
                    <span className="font-mono-tabular opacity-85">· {pausedNow} OFF</span>
                  )}
                </button>
              );
            })()}
            {onSwitchToTeamDashboard && (
              <button
                type="button"
                onClick={onSwitchToTeamDashboard}
                title="Open Team Dashboard"
                className="bk-control bk-active-primary inline-flex items-center gap-1.5 border px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer transition-colors"
              >
                <Users className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Team</span>
              </button>
            )}
            {onOpenCreateAd && (
              <button
                type="button"
                onClick={() => onOpenCreateAd()}
                className="bk-btn-accent inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer transition-colors"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span>New Ad</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleExportCsv('listings')}
              aria-label="Export listings CSV"
              title="Export listings CSV"
              className="bk-control inline-flex h-[40px] w-[40px] items-center justify-center border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer transition-colors"
            >
              <Download className="h-4 w-4 shrink-0" />
            </button>
            <button
              type="button"
              disabled={seeding}
              onClick={async () => {
                setSeeding(true);
                try {
                  await seedCatalogToFirestore();
                } finally {
                  setSeeding(false);
                }
              }}
              aria-label={`Sync ${homeCountry.code} sample catalog`}
              title={`Sync ${homeCountry.code} sample catalog`}
              className="bk-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer transition-colors disabled:opacity-60"
            >
              {seeding ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
              ) : (
                <Database className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>Sync {homeCountry.code}</span>
            </button>
          </div>
        </div>

        {/* Universal Admin Quick-Find Bar (Works on Mobile + Desktop) */}
        <div ref={quickFindBoxRef} className="relative">
          <div className="bk-control bk-inset bk-focus-primary flex items-center gap-2 border border-slate-200 dark:border-slate-700 px-3.5 min-h-[44px]">
            <Search className="h-4 w-4 text-slate-400 shrink-0" />
            <input
              ref={quickFindRef}
              type="search"
              value={adminQuickJump}
              onFocus={() => setQuickFindOpen(true)}
              onChange={(e) => {
                setAdminQuickJump(e.target.value);
                setQuickFindOpen(true);
              }}
              placeholder="Quick-Find any setting, user, listing, ticket, cloud provider, or switch (Ctrl+K)..."
              aria-label="Quick-Find any admin tool, user, or listing"
              className="w-full bg-transparent py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
            {adminQuickJump && (
              <button
                type="button"
                onClick={() => {
                  setAdminQuickJump('');
                  setQuickFindOpen(false);
                }}
                className="text-xs font-medium text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {quickFindOpen && adminQuickJump.trim().length > 0 && (
            <div className="bk-surface absolute left-0 right-0 top-full z-40 mt-2 max-h-[380px] overflow-y-auto border border-slate-200 dark:border-slate-700 p-2 shadow-xl space-y-2">
              {quickFindMatches.tabs.length === 0 &&
              quickFindMatches.users.length === 0 &&
              quickFindMatches.listings.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-slate-500">
                  No matching admin tools, users, or listings found for “{adminQuickJump}”.
                </p>
              ) : (
                <>
                  {quickFindMatches.tabs.length > 0 && (
                    <div>
                      <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Admin Sections &amp; Controls
                      </p>
                      {quickFindMatches.tabs.map((tab) => {
                        const Icon = tab.icon;
                        return (
                          <button
                            key={`qf-tab-${tab.id}`}
                            type="button"
                            onClick={() => {
                              setActiveTab(tab.id);
                              setQuickFindOpen(false);
                              setAdminQuickJump('');
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <Icon className="h-4 w-4 bk-primary-text shrink-0" />
                              <span className="truncate">{tab.label}</span>
                            </span>
                            {typeof tab.badge === 'number' && tab.badge > 0 && (
                              <span className="font-mono-tabular text-xs font-bold bk-accent-text">
                                {tab.badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {quickFindMatches.users.length > 0 && (
                    <div className="border-t border-slate-100 dark:border-slate-800 pt-1.5">
                      <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Matching Members
                      </p>
                      {quickFindMatches.users.map((u) => (
                        <button
                          key={`qf-usr-${u.uid}`}
                          type="button"
                          onClick={() => {
                            setUserSearch(u.displayName || u.uid);
                            setActiveTab('users');
                            setQuickFindOpen(false);
                            setAdminQuickJump('');
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <span className="truncate font-semibold">
                            {u.displayName}{' '}
                            <span className="font-normal text-slate-500">
                              · {u.city || u.countryCode}
                            </span>
                          </span>
                          <span className="text-[11px] font-semibold bk-primary-text shrink-0">
                            Open Member →
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {quickFindMatches.listings.length > 0 && (
                    <div className="border-t border-slate-100 dark:border-slate-800 pt-1.5">
                      <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Matching Listings
                      </p>
                      {quickFindMatches.listings.map((l) => (
                        <button
                          key={`qf-lst-${l.id}`}
                          type="button"
                          onClick={() => {
                            setCatalogSearch(l.title.slice(0, 32));
                            setActiveTab('catalog');
                            setQuickFindOpen(false);
                            setAdminQuickJump('');
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <span className="truncate font-semibold">
                            {l.title}{' '}
                            <span className="font-normal text-slate-500">
                              · {l.category} · {l.city}
                            </span>
                          </span>
                          <span className="text-[11px] font-semibold bk-primary-text shrink-0">
                            Open Catalog →
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 4-Column Operational Scorecard */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab('moderation')}
          className="bk-surface bk-hover-accent text-left border border-slate-200 dark:border-slate-800 p-4 sm:p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Pending Queue
            </p>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-orange-50 dark:bg-orange-950/30 text-[#E8502A] shrink-0">
              <ShieldCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-1.5 font-mono-tabular text-2xl font-bold bk-accent-text">
            {pendingModerationListings.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Listings awaiting review
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            if (pendingAds.length > 0) setAdStatusFilter('pending_review');
            setActiveTab('ads');
          }}
          className="bk-surface bk-hover-primary text-left border border-slate-200 dark:border-slate-800 p-4 sm:p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Ads &amp; Boosts
            </p>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-950/30 bk-primary-text shrink-0">
              <Megaphone className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-1.5 font-mono-tabular text-2xl font-bold bk-primary-text">
            {adTotals.activeCount} live
            {pendingAds.length > 0 && (
              <span className="ml-2 text-sm font-semibold bk-accent-text">
                +{pendingAds.length}
              </span>
            )}
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
            {adTotals.impressions.toLocaleString()} views · {adTotals.ctr}% CTR
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className="bk-surface bk-hover-primary text-left border border-slate-200 dark:border-slate-800 p-4 sm:p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Members &amp; KYC
            </p>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 shrink-0">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-1.5 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
            {adminAllUsers.length}
            {pendingUsers.length > 0 && (
              <span className="ml-2 text-sm font-semibold bk-accent-text">
                +{pendingUsers.length}
              </span>
            )}
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
            {adminAllUsers.filter((u) => u.verificationStatus === 'verified').length} verified
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className="bk-surface bk-hover-primary text-left border border-slate-200 dark:border-slate-800 p-4 sm:p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Escrow Volume
            </p>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-1.5 font-mono-tabular text-xl sm:text-2xl font-bold text-slate-900 dark:text-white truncate">
            {formatCurrency(totalEscrowVolume, currency, currency)}
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
            {adminAllOrders.length} orders · {openDisputesCount} disputes
          </p>
        </button>
      </div>

      {/* 4-Pillar Master Navigation */}
      {(() => {
        const activeGroupId =
          tabs.find((t) => t.id === activeTab)?.group || 'daily';
        const pillars: {
          id: 'daily' | 'growth' | 'rules' | 'system';
          label: string;
          hint: string;
          icon: React.FC<{ className?: string }>;
          badge?: number;
        }[] = [
          {
            id: 'daily',
            label: 'Needs Action',
            hint: 'Overview, Approvals & Escrow',
            icon: Flame,
            badge: pendingModerationListings.length + openSupportAndReportsCount + openDisputesCount,
          },
          {
            id: 'growth',
            label: 'Market & Users',
            hint: 'Catalog, Ads & Member KYC',
            icon: Users,
            badge: pendingAds.length + pendingUsers.length,
          },
          {
            id: 'rules',
            label: 'Rules & Staff',
            hint: 'Switches, Plans & Team',
            icon: Sliders,
          },
          {
            id: 'system',
            label: 'Design & Cloud',
            hint: 'Themes, Storage & Health',
            icon: Cloud,
          },
        ];
        const activePillarTabs = tabs.filter((t) => t.group === activeGroupId);

        return (
          <div className="space-y-3">
            <div
              role="tablist"
              aria-label="Admin workspace pillars"
              className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            >
              {pillars.map((pillar) => {
                const PIcon = pillar.icon;
                const isActive = activeGroupId === pillar.id;
                const firstInPillar = tabs.find((t) => t.group === pillar.id)?.id || 'overview';
                return (
                  <button
                    key={pillar.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      if (!isActive) setActiveTab(firstInPillar);
                    }}
                    className={`bk-surface bk-control border px-3.5 py-2.5 text-start transition-all cursor-pointer min-h-[56px] ${
                      isActive
                        ? 'bk-border-primary ring-2 ring-[var(--bk-primary)]/15'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold truncate ${
                          isActive ? 'bk-primary-text' : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        <PIcon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{pillar.label}</span>
                      </span>
                      {typeof pillar.badge === 'number' && pillar.badge > 0 && (
                        <span className="font-mono-tabular text-xs font-bold bk-accent-text shrink-0">
                          {pillar.badge}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400 bk-short-hide">
                      {pillar.hint}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Mobile / Tablet Focused Sub-Tab Strip (Only shows the 3-4 tabs of active pillar) */}
            <div
              role="tablist"
              aria-label="Admin sub-sections"
              className="bk-surface flex lg:hidden items-center gap-1.5 overflow-x-auto no-scrollbar border border-slate-200 dark:border-slate-800 p-1.5"
            >
              {activePillarTabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`bk-control inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[44px] ${
                      active
                        ? 'bk-btn-primary'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{tab.label}</span>
                    {typeof tab.badge === 'number' && tab.badge > 0 && (
                      <span
                        className={`font-mono-tabular text-xs ${
                          active ? 'text-white/90' : 'bk-accent-text'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Responsive Desktop Sidebar Rail + Main Operations Viewport */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <aside className="hidden lg:block lg:col-span-3 sticky top-20 space-y-4">
          <div className="bk-surface border border-slate-200 dark:border-slate-800 p-2.5 space-y-3">
            {/* Quick Jump Filter */}
            <div className="relative">
              <Search className="pointer-events-none absolute start-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                value={adminQuickJump}
                onChange={(e) => setAdminQuickJump(e.target.value)}
                placeholder="Jump to tool or queue..."
                className="bk-control bk-inset w-full border border-slate-200 dark:border-slate-700 ps-8 pe-2.5 py-2 text-xs"
              />
            </div>

            <nav aria-label="Admin sidebar navigation" className="space-y-3">
              {tabGroups
                .filter((grp) => {
                  if (adminQuickJump.trim()) return true;
                  const activeGroupId = tabs.find((t) => t.id === activeTab)?.group || 'daily';
                  return grp.id === activeGroupId;
                })
                .map((grp) => {
                  const groupItems = filteredQuickTabs.filter((t) => t.group === grp.id);
                  if (groupItems.length === 0) return null;
                  return (
                    <div key={grp.id} className="space-y-1">
                      <p className="px-2.5 pt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        {grp.label}
                      </p>
                      {groupItems.map((tab) => {
                        const Icon = tab.icon;
                        const active = activeTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={`bk-control flex w-full items-center justify-between gap-2.5 px-3 py-2 text-xs font-semibold transition-colors cursor-pointer min-h-[40px] ${
                              active
                                ? 'bk-btn-primary'
                                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <Icon className="h-4 w-4 shrink-0" />
                              <span className="truncate">{tab.label}</span>
                            </span>
                            {typeof tab.badge === 'number' && tab.badge > 0 && (
                              <span
                                className={`font-mono-tabular text-xs shrink-0 ${
                                  active ? 'text-white/90' : 'bk-accent-text'
                                }`}
                              >
                                {tab.badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
            </nav>
          </div>

          {/* Compact Triage Summary */}
          <div className="bk-surface border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Attention Required
            </p>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-300">Listings Awaiting Review</span>
              <span className="font-mono-tabular font-bold bk-accent-text">
                {pendingModerationListings.length}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-300">Pending Ad Campaigns</span>
              <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                {pendingAds.length}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-300">Pending KYC Verification</span>
              <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                {pendingUsers.length}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-300">Open Escrow Disputes</span>
              <span className="font-mono-tabular font-bold bk-accent-text">
                {openDisputesCount}
              </span>
            </div>
          </div>
        </aside>

        <div className="lg:col-span-9 min-w-0 space-y-6">
          {/* TAB 0: EXECUTIVE OVERVIEW — TODAY'S FOCUS + PRIORITY QUEUES */}
          {activeTab === 'overview' && (
            <section className="space-y-6">
              {/* Live Platform Health Strip */}
              {(() => {
                const checks = healthReport?.checks || [];
                const failCount = checks.filter((c) => c.status === 'fail').length;
                const warnCount = checks.filter((c) => c.status === 'warn').length;
                const passCount = checks.filter((c) => c.status === 'pass').length;
                const allGood = checks.length > 0 && failCount === 0 && warnCount === 0;
                return (
                  <div
                    className={`bk-surface border p-4 flex flex-wrap items-center justify-between gap-3 ${
                      failCount > 0
                        ? 'border-red-300 dark:border-red-800 bg-red-50/50 dark:bg-red-950/20'
                        : warnCount > 0
                        ? 'border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/15'
                        : 'border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/40 dark:bg-emerald-950/15'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-xl shrink-0 ${
                          failCount > 0
                            ? 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300'
                            : warnCount > 0
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                        }`}
                      >
                        {healthRunning ? (
                          <Loader2 className="h-5 w-5 animate-spin" />
                        ) : (
                          <Activity className="h-5 w-5" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                          {healthRunning
                            ? 'Verifying website & app systems...'
                            : allGood
                            ? `All ${passCount} Platform Systems Verified & Running Smoothly`
                            : checks.length > 0
                            ? `${passCount}/${checks.length} Checks Healthy · ${failCount} Error(s), ${warnCount} Notice(s)`
                            : 'System Health Monitor Ready'}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                          {healthReport
                            ? `Last verified at ${healthReport.ranAt} · Live API, Firestore, Auth, Uploads & Spam Engine`
                            : 'Checks server reachability, Firestore read latency, uploads storage, and runtime errors.'}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={healthRunning}
                        onClick={() => void runPlatformHealthChecks()}
                        className="bk-control inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${healthRunning ? 'animate-spin' : ''}`} />
                        Verify Now
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('health')}
                        className="bk-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        Full Health Report →
                      </button>
                    </div>
                  </div>
                );
              })()}

              {/* Today's Focus Strip (Ordered by Urgency, or Calm All-Clear State) */}
              {urgentFocusTotal > 0 ? (
                <div className="bk-surface border border-amber-300/70 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/20 p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                        Today&apos;s Focus · {urgentFocusTotal} item{urgentFocusTotal === 1 ? '' : 's'} waiting
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Jump straight to what needs your review right now — ordered by priority.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {pendingModerationListings.length > 0 && (
                        <button
                          type="button"
                          disabled={bulkApproving}
                          onClick={() => void handleBulkApprovePending()}
                          className="bk-btn-primary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve {pendingModerationListings.length} Listings
                        </button>
                      )}
                      {pendingAds.length > 0 && (
                        <button
                          type="button"
                          disabled={bulkApprovingAds}
                          onClick={() => void handleBulkApprovePendingAds()}
                          className="bk-btn-accent inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          <Megaphone className="h-3.5 w-3.5" />
                          Approve {pendingAds.length} Ads
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {openDisputesCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpenDisputesOnly(true);
                          setActiveTab('orders');
                        }}
                        className="bk-control inline-flex items-center gap-1.5 border border-red-300 dark:border-red-800 bg-white dark:bg-[#121C1B] px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 cursor-pointer"
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
                        {openDisputesCount} Open Disputes →
                      </button>
                    )}
                    {openSupportAndReportsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('support')}
                        className="bk-control inline-flex items-center gap-1.5 border border-amber-300 dark:border-amber-700 bg-white dark:bg-[#121C1B] px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-200 cursor-pointer"
                      >
                        <LifeBuoy className="h-3.5 w-3.5" />
                        {openSupportAndReportsCount} Support &amp; Reports →
                      </button>
                    )}
                    {pendingModerationListings.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('moderation')}
                        className="bk-control inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                      >
                        <ShieldCheck className="h-3.5 w-3.5 bk-primary-text" />
                        {pendingModerationListings.length} Listings Waiting →
                      </button>
                    )}
                    {pendingAds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setAdStatusFilter('pending_review');
                          setActiveTab('ads');
                        }}
                        className="bk-control inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                      >
                        <Megaphone className="h-3.5 w-3.5 bk-accent-text" />
                        {pendingAds.length} Ads Waiting →
                      </button>
                    )}
                    {pendingUsers.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('users')}
                        className="bk-control inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                      >
                        <UserCheck className="h-3.5 w-3.5 bk-primary-text" />
                        {pendingUsers.length} KYC / Plan Requests →
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="bk-surface border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <div>
                      <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        All Caught Up Today
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Zero pending listings, ads, KYC requests, tickets, or disputes right now.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('service_providers')}
                      className="bk-control border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      Service Providers
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('country_controls')}
                      className="bk-control border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap min-h-[40px] cursor-pointer"
                    >
                      Pages &amp; Switches ({FEATURE_CATALOG.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('templates')}
                      className="bk-control border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      Design &amp; Theme
                    </button>
                  </div>
                </div>
              )}

              {/* Priority Action Queues */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Moderation Queue
                      </p>
                      <h2 className="mt-1 font-display text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white">
                        {pendingModerationListings.length} pending
                      </h2>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        New listings held before public search visibility.
                      </p>
                    </div>
                    <ShieldCheck className="h-5 w-5 bk-accent-text shrink-0" />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('moderation')}
                      className="bk-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Open Queue
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                    {pendingModerationListings.length > 0 && (
                      <button
                        type="button"
                        disabled={bulkApproving}
                        onClick={() => void handleBulkApprovePending()}
                        className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {bulkApproving ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        )}
                        Approve All
                      </button>
                    )}
                  </div>
                </div>

                <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Escrow & Disputes
                      </p>
                      <h2 className="mt-1 font-display text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white">
                        {openDisputesCount} disputes
                      </h2>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {adminAllOrders.length} total escrow & COD orders across markets.
                      </p>
                    </div>
                    <ShieldAlert className="h-5 w-5 bk-accent-text shrink-0" />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenDisputesOnly(openDisputesCount > 0);
                        setActiveTab('orders');
                      }}
                      className="bk-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {openDisputesCount > 0 ? 'Resolve Disputes' : 'Inspect Orders'}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        KYC & Trust Badges
                      </p>
                      <h2 className="mt-1 font-display text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white">
                        {pendingUsers.length} requests
                      </h2>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Manage identity verification, buyer/seller ticks & member quotas.
                      </p>
                    </div>
                    <UserCheck className="h-5 w-5 bk-primary-text shrink-0" />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('users')}
                      className="bk-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Verify Members
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('country_controls')}
                        className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
                      >
                        Pages &amp; Switches ({FEATURE_CATALOG.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('governance')}
                        className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Ticks &amp; Plans
                      </button>
                  </div>
                </div>

                <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Sponsored Ad Network
                      </p>
                      <h2 className="mt-1 font-display text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white">
                        {pendingAds.length} pending · {adTotals.activeCount} live
                      </h2>
                      <p className="mt-1 font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                        {adTotals.impressions.toLocaleString()} views · {adTotals.clicks.toLocaleString()} clicks ({adTotals.ctr}% CTR)
                      </p>
                    </div>
                    <Megaphone className="h-5 w-5 bk-accent-text shrink-0" />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (pendingAds.length > 0) setAdStatusFilter('pending_review');
                        setActiveTab('ads');
                      }}
                      className="bk-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Manage Ads & Slots ({adminAllAdSpaces.length})
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Vertical Distribution & Active Country Markets */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Catalog Vertical Distribution
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('catalog')}
                      className="text-xs font-semibold bk-primary-text hover:underline cursor-pointer"
                    >
                      Browse Catalog
                    </button>
                  </div>

                  <div className="space-y-3.5">
                    {[
                      {
                        label: 'Products & Goods',
                        count: verticalBreakdown.products,
                        icon: Package,
                        barColor: 'var(--bk-primary)',
                      },
                      {
                        label: 'Real Estate',
                        count: verticalBreakdown.real_estate,
                        icon: Building2,
                        barColor: 'var(--bk-accent)',
                      },
                      {
                        label: 'Auto & Vehicles',
                        count: verticalBreakdown.auto,
                        icon: Car,
                        barColor: '#64748b',
                      },
                    ].map((row) => {
                      const Icon = row.icon;
                      const pct = Math.round((row.count / totalVerticalCount) * 100);
                      return (
                        <div key={row.label} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="inline-flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                              <Icon className="h-3.5 w-3.5 text-slate-500" />
                              {row.label}
                            </span>
                            <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                              {row.count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{ width: `${pct}%`, backgroundColor: row.barColor }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Top Active Country Markets
                    </h3>
                    <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                      {catalogCountries.length} active
                    </span>
                  </div>

                  {topActiveCountries.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No regional catalog activity recorded yet.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {topActiveCountries.map((c) => (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => {
                            setCatalogCountry(c.code);
                            setActiveTab('catalog');
                          }}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset px-3.5 py-2.5 text-left bk-hover-primary cursor-pointer transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                              {c.name} ({c.code})
                            </p>
                            <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                              {c.users} members
                            </p>
                          </div>
                          <span className="font-mono-tabular text-xs font-bold bk-primary-text shrink-0">
                            {c.listings}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* 1-Click Data Exports & Broadcast Shortcuts */}
              <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Compliance Exports, Cloud Storage & Broadcast
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Active media engine: <span className="font-semibold bk-primary-text">{activeCloudProvider.name}</span> · Download CSV ledgers or dispatch live alerts.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('service_providers')}
                    className="bk-control bk-active-primary inline-flex items-center gap-1.5 border px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Server className="h-3.5 w-3.5" />
                    Service Providers Hub
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('cloud_storage')}
                    className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Cloud className="h-3.5 w-3.5" />
                    Media Engine ({getCloudProviderCatalogItem(activeCloudProvider.id).shortName})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportCsv('listings')}
                    className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Listings CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportCsv('orders')}
                    className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Orders CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportCsv('users')}
                    className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Users CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('tools')}
                    className="bk-btn-accent inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Bell className="h-3.5 w-3.5" />
                    Send Broadcast
                  </button>
                </div>
              </div>
            </section>
          )}

      {/* TAB 1: MODERATION QUEUE */}
      {activeTab === 'moderation' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Pending Listing Approvals ({pendingModerationListings.length})
            </h2>
            {pendingModerationListings.length > 1 && (
              <button
                type="button"
                disabled={bulkApproving}
                onClick={() => void handleBulkApprovePending()}
                className="bk-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                {bulkApproving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                Approve All Pending ({pendingModerationListings.length})
              </button>
            )}
          </div>

          {pendingModerationListings.length === 0 ? (
            <div className="bk-surface border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              All submitted listings have been reviewed. New seller submissions appear here automatically before going live.
            </div>
          ) : (
            <div className="space-y-4">
              {pendingModerationListings.map((item) => (
                <div
                  key={item.id}
                  className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <div className="h-20 w-24 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 shrink-0">
                        <ListingVisual
                          imageUrls={item.imageUrls}
                          title={item.title}
                          category={item.category}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="space-y-1 min-w-0 flex-1">
                        <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                          {item.vertical.replace('_', ' ')} · {item.category} · {item.condition} ·{' '}
                          {item.village ? `${item.village}, ` : ''}
                          {item.city}, {item.state} ({item.countryCode}) · Seller:{' '}
                          <button
                            type="button"
                            onClick={() =>
                              onViewProfile?.({
                                userId: item.sellerId,
                                displayName: item.sellerName,
                                verified: item.sellerVerified,
                                countryCode: item.countryCode,
                              })
                            }
                            className="font-semibold bk-primary-text hover:underline cursor-pointer"
                          >
                            {item.sellerName}
                          </button>
                        </p>
                        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                          {item.title}
                        </h3>
                        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 line-clamp-2">
                          {item.description}
                        </p>
                        {item.moderationNote && (
                          <p className="pt-1 text-xs font-medium bk-primary-text">
                            {item.moderationNote}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-1.5">
                      <p className="font-mono-tabular text-lg font-bold text-slate-900 dark:text-white">
                        {formatCurrency(item.price, item.currency, currency)}
                      </p>
                      <div className="flex flex-col items-end gap-1.5">
                        {onSelectListing && (
                          <button
                            type="button"
                            onClick={() => onSelectListing(item)}
                            className="bk-control inline-flex items-center gap-1 border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Eye className="h-3 w-3" />
                            Inspect Full Ad
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={aiCheckingId === item.id}
                          onClick={() => void handleRunAiReview(item)}
                          className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          {aiCheckingId === item.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Sparkles className="h-3 w-3 bk-accent-text" />
                          )}
                          Run AI Safety Check
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Quick Preset Moderation Notes */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {QUICK_REJECTION_REASONS.map((reason) => (
                      <button
                        key={reason}
                        type="button"
                        onClick={() =>
                          setNoteById((prev) => ({ ...prev, [item.id]: reason }))
                        }
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bk-inset px-2.5 py-1 text-[11px] text-slate-600 dark:text-slate-300 bk-hover-primary cursor-pointer"
                      >
                        {reason.slice(0, 42)}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-col gap-3 border-t border-slate-100 dark:border-slate-800 pt-4 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={noteById[item.id] || ''}
                      onChange={(e) =>
                        setNoteById((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder="Moderation feedback note sent to seller..."
                      className="bk-control bk-inset flex-1 border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleModerateListing(item, 'active')}
                        className="bk-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve Live
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleModerateListing(item, 'rejected')}
                        className="bk-control inline-flex items-center gap-1.5 border border-red-300 dark:border-red-800 px-4 py-2 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: FULL CATALOG MANAGER */}
      {activeTab === 'catalog' && (
        <section className="space-y-4">
          <div className="bk-surface grid grid-cols-1 gap-3 border border-slate-200 dark:border-slate-800 p-4 md:grid-cols-12 md:items-center">
            <div className="relative md:col-span-3">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Search title, seller, city..."
                className="bk-control bk-inset w-full border border-slate-300 dark:border-slate-700 pl-9 pr-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div className="md:col-span-2">
              <select
                value={catalogVertical}
                onChange={(e) => setCatalogVertical(e.target.value as MarketplaceVertical | 'all')}
                aria-label="Filter by vertical"
                className="bk-control bk-inset w-full border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium cursor-pointer"
              >
                <option value="all">All Verticals</option>
                <option value="products">Products & Goods</option>
                <option value="real_estate">Real Estate</option>
                <option value="auto">Auto & Vehicles</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={catalogStatus}
                onChange={(e) => setCatalogStatus(e.target.value as ListingStatus | 'all')}
                aria-label="Filter by listing status"
                className="bk-control bk-inset w-full border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium cursor-pointer"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Live</option>
                <option value="pending_verification">Pending Review</option>
                <option value="sold">Sold</option>
                <option value="archived">Archived</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={catalogCountry}
                onChange={(e) => setCatalogCountry(e.target.value)}
                aria-label="Filter catalog by country"
                className="bk-control bk-inset w-full border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium cursor-pointer"
              >
                <option value="ALL">All Countries</option>
                {catalogCountries.map((cc) => (
                  <option key={cc} value={cc}>
                    {cc}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <ToggleSwitch
                checked={catalogVerifiedOnly}
                onChange={() => setCatalogVerifiedOnly((v) => !v)}
                label="Verified Only"
                icon={<ShieldCheck className="h-4 w-4 bk-primary-text" />}
              />
            </div>
          </div>

          {filteredCatalog.length === 0 ? (
            <div className="bk-surface border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No Firestore catalog records match your current filters. Click &ldquo;Sync Sample Catalog&rdquo; above to seed live records.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredCatalog.map((item) => {
                const menuOpen = openMenuId === item.id;
                return (
                  <div
                    key={item.id}
                    className="bk-surface flex flex-wrap items-center justify-between gap-4 border border-slate-200 dark:border-slate-800 p-4"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="h-12 w-12 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 shrink-0">
                        <ListingVisual
                          imageUrls={item.imageUrls}
                          title={item.title}
                          category={item.category}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                          {item.status.replace('_', ' ')} · {item.vertical.replace('_', ' ')} · {item.category} · {item.city} ({item.countryCode}) · {item.viewsCount} views
                        </p>
                        <h3 className="truncate font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                          {item.title}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                          <span>
                            Seller:{' '}
                            <button
                              type="button"
                              onClick={() =>
                                onViewProfile?.({
                                  userId: item.sellerId,
                                  displayName: item.sellerName,
                                  verified: item.sellerVerified,
                                  countryCode: item.countryCode,
                                })
                              }
                              className="font-semibold bk-primary-text hover:underline cursor-pointer"
                            >
                              {item.sellerName}
                            </button>{' '}
                            {item.sellerVerified ? '· Verified' : '· Unverified'}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyAdminText(item.id, 'Listing ID')}
                            className="inline-flex items-center gap-0.5 font-mono-tabular text-[11px] hover:underline cursor-pointer"
                          >
                            · {item.id.slice(0, 8)}...
                            <Copy className="h-2.5 w-2.5" />
                          </button>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-white">
                        {formatCurrency(item.price, item.currency, currency)}
                      </span>

                      {confirmDeleteId === item.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => void handleDeleteListing(item.id)}
                            className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div data-admin-menu={item.id} className="relative">
                          <button
                            type="button"
                            onClick={() => setOpenMenuId((cur) => (cur === item.id ? null : item.id))}
                            aria-label="Listing moderation actions"
                            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>

                          {menuOpen && (
                            <div
                              role="menu"
                              className="bk-surface absolute right-0 top-11 z-30 w-56 rounded-xl border border-slate-200 dark:border-slate-700 p-1.5 shadow-xl"
                            >
                              {onSelectListing && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onSelectListing(item);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  Open Ad Preview
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void handleModerateListing(item, 'active')}
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium bk-primary-text hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Set Active (Live)
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleModerateListing(item, 'archived')}
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <ShieldAlert className="h-3.5 w-3.5" />
                                Archive Listing
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleToggleSellerVerified(item)}
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <Award className="h-3.5 w-3.5" />
                                {item.sellerVerified ? 'Remove Verified Tag' : 'Mark Seller Verified'}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleToggleListingBoost(item)}
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium bk-accent-text hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <Flame className="h-3.5 w-3.5" />
                                {item.boostTier && item.boostTier !== 'none'
                                  ? 'Remove Featured Boost'
                                  : 'Quick Boost (Featured 7d)'}
                              </button>
                              {onOpenCreateAd && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onOpenCreateAd(item);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium bk-accent-text hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <Megaphone className="h-3.5 w-3.5" />
                                  Sponsor / Promote Ad
                                </button>
                              )}
                              <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmDeleteId(item.id);
                                  setOpenMenuId(null);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete Permanently
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2B: SPONSORED ADVERTISEMENTS & PROMOTION CAMPAIGNS */}
      {activeTab === 'ads' && (
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                <Megaphone className="h-5 w-5 bk-accent-text" />
                Sponsored Advertisements & Campaigns ({adminAllAds.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Approve seller ad boosts, launch countrywide or global hero banners, and track real-time impressions & CTR%.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {pendingAds.length > 0 && (
                <button
                  type="button"
                  disabled={bulkApprovingAds}
                  onClick={() => void handleBulkApprovePendingAds()}
                  className="bk-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
                >
                  {bulkApprovingAds ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  Approve All Pending ({pendingAds.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => void refreshAdMetrics()}
                className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh Metrics
              </button>
              <button
                type="button"
                disabled={seedingAds}
                onClick={async () => {
                  setSeedingAds(true);
                  try {
                    await seedSampleAdsToFirestore();
                  } finally {
                    setSeedingAds(false);
                  }
                }}
                className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {seedingAds ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Database className="h-3.5 w-3.5" />
                )}
                Sync {homeCountry.code} Sample Ads
              </button>
              {onOpenCreateAd && (
                <button
                  type="button"
                  onClick={() => onOpenCreateAd()}
                  className="bk-btn-accent inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Campaign
                </button>
              )}
            </div>
          </div>

          {/* Ads KPI Strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="bk-surface border border-slate-200 dark:border-slate-800 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Active Live Ads</p>
              <p className="mt-1 font-mono-tabular text-xl font-bold bk-primary-text">
                {adTotals.activeCount}
              </p>
            </div>
            <div className="bk-surface border border-slate-200 dark:border-slate-800 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Pending Ad Approvals</p>
              <p className="mt-1 font-mono-tabular text-xl font-bold bk-accent-text">
                {pendingAds.length}
              </p>
            </div>
            <div className="bk-surface border border-slate-200 dark:border-slate-800 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Tracked Impressions</p>
              <p className="mt-1 font-mono-tabular text-xl font-bold text-slate-900 dark:text-white">
                {adTotals.impressions.toLocaleString()}
              </p>
            </div>
            <div className="bk-surface border border-slate-200 dark:border-slate-800 p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Clicks & Avg CTR</p>
              <p className="mt-1 font-mono-tabular text-xl font-bold text-slate-900 dark:text-white">
                {adTotals.clicks.toLocaleString()}{' '}
                <span className="text-xs font-semibold text-slate-500">({adTotals.ctr}%)</span>
              </p>
            </div>
          </div>

          {/* Quick Status Filter Tabs + Search */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {[
                { id: 'all' as const, label: 'All Campaigns', count: adminAllAds.length },
                { id: 'pending_review' as const, label: 'Pending Review', count: pendingAds.length },
                { id: 'active' as const, label: 'Active Live', count: adminAllAds.filter((a) => a.status === 'active').length },
                { id: 'paused' as const, label: 'Paused', count: adminAllAds.filter((a) => a.status === 'paused').length },
                { id: 'rejected' as const, label: 'Rejected', count: adminAllAds.filter((a) => a.status === 'rejected').length },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setAdStatusFilter(st.id)}
                  className={`bk-control border px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                    adStatusFilter === st.id
                      ? 'bk-btn-primary border-transparent'
                      : 'bk-surface border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {st.label} <span className="font-mono-tabular opacity-80">({st.count})</span>
                </button>
              ))}
            </div>

            <div className="bk-surface grid grid-cols-1 gap-3 border border-slate-200 dark:border-slate-800 p-4 md:grid-cols-12">
              <div className="relative md:col-span-8">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={adSearch}
                  onChange={(e) => setAdSearch(e.target.value)}
                  placeholder="Search sponsor, headline, country, vertical..."
                  className="bk-control bk-inset w-full border border-slate-300 dark:border-slate-700 pl-9 pr-3 py-2 text-xs sm:text-sm"
                />
              </div>
              <div className="md:col-span-4">
                <select
                  value={adPlacementFilter}
                  onChange={(e) => setAdPlacementFilter(e.target.value as AdPlacement | 'all')}
                  aria-label="Filter by placement"
                  className="bk-control bk-inset w-full border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium cursor-pointer"
                >
                  <option value="all">All Placements</option>
                  <option value="top_banner">Hero Top Banner</option>
                  <option value="feed_spotlight">Feed Spotlight</option>
                  <option value="in_feed_native">In-Feed Native</option>
                  <option value="detail_banner">Detail Page Banner</option>
                  <option value="detail_sidebar">Detail Sidebar</option>
                  <option value="footer_banner">Footer Banner</option>
                  <option value="popup_modal">Popup Modal</option>
                  <option value="full_page_interstitial">Full-Page Skip Interstitial</option>
                  <option value="custom_slot">Custom Ad Space</option>
                </select>
              </div>
            </div>
          </div>

          {filteredAdminAds.length === 0 ? (
            <div className="bk-surface border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No Firestore ad campaigns match your filters. Click &ldquo;New Campaign&rdquo; or &ldquo;Sync {homeCountry.code} Sample Ads&rdquo; above.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredAdminAds.map((ad) => {
                const stats = adMetrics[ad.id] || { impressions: 0, clicks: 0 };
                const ctr =
                  stats.impressions > 0
                    ? ((stats.clicks / stats.impressions) * 100).toFixed(1)
                    : '0.0';
                return (
                  <div
                    key={ad.id}
                    className="bk-surface border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        {ad.imageUrl && (
                          <img
                            src={ad.imageUrl}
                            alt={ad.title}
                            referrerPolicy="no-referrer"
                            className="hidden sm:block h-16 w-20 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                          />
                        )}
                        <div className="min-w-0 space-y-1">
                          <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                            {ad.status.replace('_', ' ')} · {(ad.adFormat || 'picture').replace('_', ' ')} ·{' '}
                            {ad.adSize || 'responsive'} · {ad.placement.replace('_', ' ')} ·{' '}
                            {ad.targetVertical === 'all'
                              ? 'All Verticals'
                              : ad.targetVertical.replace('_', ' ')}{' '}
                            · {ad.countryCode}
                            {ad.targetCity ? ` (${ad.targetCity})` : ''} · Tier:{' '}
                            {ad.budgetTier.replace('_', ' ')} (P{ad.priority})
                            {typeof ad.dailyBudgetUsd === 'number' && ad.dailyBudgetUsd > 0
                              ? ` · $${ad.dailyBudgetUsd}/day`
                              : ''}
                            {typeof ad.skipAfterSec === 'number' && ad.skipAfterSec > 0
                              ? ` · Skip ${ad.skipAfterSec}s`
                              : ''}
                          </p>
                          <h3 className="truncate font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                            {ad.title}
                          </h3>
                          <p className="line-clamp-1 text-xs text-slate-600 dark:text-slate-300">
                            {ad.tagline}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Sponsor:{' '}
                            <button
                              type="button"
                              onClick={() =>
                                onViewProfile?.({
                                  userId: ad.ownerId,
                                  displayName: ad.sponsorName,
                                  countryCode:
                                    ad.countryCode === 'GLOBAL' ? homeCountry.code : ad.countryCode,
                                })
                              }
                              className="font-semibold bk-primary-text hover:underline cursor-pointer"
                            >
                              {ad.sponsorName}
                            </button>{' '}
                            · CTA: &ldquo;{ad.ctaLabel}&rdquo;
                            {ad.promoBadge ? ` · Offer: ${ad.promoBadge}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bk-inset px-3 py-1.5 font-mono-tabular text-[11px] text-slate-600 dark:text-slate-300">
                          <span className="inline-flex items-center gap-1">
                            <Eye className="h-3 w-3" /> {stats.impressions}
                          </span>
                          <span className="mx-1.5">·</span>
                          <span className="inline-flex items-center gap-1">
                            <BarChart3 className="h-3 w-3" /> {stats.clicks} ({ctr}%)
                          </span>
                        </div>

                        {confirmDeleteAdId === ad.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busyId === `ad_${ad.id}`}
                              onClick={() => void handleDeleteAd(ad.id)}
                              className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAdId(null)}
                              className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {onPreviewInterstitialAd && (
                              <button
                                type="button"
                                onClick={() => onPreviewInterstitialAd(ad)}
                                title="Preview Popup / Full-Page Skip Ad"
                                className="bk-control inline-flex items-center gap-1 border bk-border-accent px-2.5 py-1.5 text-xs font-medium bk-accent-text hover:opacity-90 cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Preview Overlay
                              </button>
                            )}
                            {ad.status !== 'active' && (
                              <button
                                type="button"
                                disabled={busyId === `ad_${ad.id}`}
                                onClick={() => void handleUpdateAdStatus(ad, 'active')}
                                className="bk-btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                              >
                                <PlayCircle className="h-3.5 w-3.5" />
                                {ad.status === 'paused' ? 'Resume' : 'Approve Live'}
                              </button>
                            )}
                            {ad.status === 'active' && (
                              <button
                                type="button"
                                disabled={busyId === `ad_${ad.id}`}
                                onClick={() => void handleUpdateAdStatus(ad, 'paused')}
                                className="bk-control inline-flex items-center gap-1 border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <PauseCircle className="h-3.5 w-3.5" />
                                Pause
                              </button>
                            )}
                            {onOpenCreateAd && (
                              <>
                                <button
                                  type="button"
                                  disabled={busyId === `ad_${ad.id}`}
                                  onClick={async () => {
                                    setBusyId(`ad_${ad.id}`);
                                    try {
                                      await extendAdvertisementCampaign(ad, 7);
                                    } finally {
                                      setBusyId(null);
                                    }
                                  }}
                                  className="bk-control inline-flex items-center gap-1 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold bk-accent-text hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                                >
                                  <Clock className="h-3.5 w-3.5" />
                                  +7d Extend
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenCreateAd(undefined, ad)}
                                  aria-label="Edit ad campaign"
                                  className="bk-control inline-flex items-center gap-1 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenCreateAd(undefined, undefined, ad)}
                                  aria-label="Duplicate ad campaign"
                                  className="bk-control inline-flex items-center gap-1 border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                  Clone
                                </button>
                              </>
                            )}
                            {ad.status === 'pending_review' && (
                              <button
                                type="button"
                                disabled={busyId === `ad_${ad.id}`}
                                onClick={() => void handleUpdateAdStatus(ad, 'rejected')}
                                className="bk-control border border-red-300 dark:border-red-800 px-2.5 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 cursor-pointer"
                              >
                                Reject
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAdId(ad.id)}
                              aria-label="Delete ad campaign"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {ad.status === 'pending_review' && (
                      <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-2.5">
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            'Approved · Meets ad guidelines',
                            'Image blurry — upload sharper banner',
                            'Destination URL or offer unclear',
                          ].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() =>
                                setAdModNoteById((prev) => ({ ...prev, [ad.id]: preset }))
                              }
                              className="rounded-lg border border-slate-200 dark:border-slate-700 bk-inset px-2.5 py-1 text-[11px] text-slate-600 dark:text-slate-300 bk-hover-primary cursor-pointer"
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          maxLength={240}
                          value={adModNoteById[ad.id] || ''}
                          onChange={(e) =>
                            setAdModNoteById((prev) => ({ ...prev, [ad.id]: e.target.value }))
                          }
                          placeholder="Optional moderation note for seller (e.g. reason if declined)..."
                          className="bk-control bk-inset w-full border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs"
                        />
                      </div>
                    )}
                    {ad.moderationNote && ad.status !== 'pending_review' && (
                      <p className="border-t border-slate-100 dark:border-slate-800 pt-2 text-[11px] text-amber-700 dark:text-amber-300">
                        Moderation note: {ad.moderationNote}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Ad Spaces & Standard Placement Manager */}
          <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="inline-flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
                  <LayoutTemplate className="h-4 w-4 bk-primary-text" />
                  Ad Spaces & Standard Size Slots ({effectiveAdminSpaces.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Add, activate, or pause standard IAB desktop, mobile, popup, and full-page skip ad zones anywhere across Bikay.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={seedingSpaces}
                  onClick={async () => {
                    setSeedingSpaces(true);
                    try {
                      await seedDefaultAdSpacesToFirestore();
                    } finally {
                      setSeedingSpaces(false);
                    }
                  }}
                  className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {seedingSpaces ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Database className="h-3.5 w-3.5" />
                  )}
                  Sync Default Ad Spaces
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (showNewSpaceForm) resetSpaceForm();
                    else {
                      setEditingSpaceId(null);
                      setShowNewSpaceForm(true);
                    }
                  }}
                  className="bk-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {showNewSpaceForm ? 'Close Space Form' : 'Add Ad Space Anywhere'}
                </button>
              </div>
            </div>

            {showNewSpaceForm && (
              <form
                onSubmit={(e) => void handleCreateAdSpace(e)}
                className="bk-inset rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Ad Space Name
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={spaceName}
                      onChange={(e) => setSpaceName(e.target.value)}
                      placeholder="e.g. Profile Header 728x90"
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Page Location Zone
                    </label>
                    <select
                      value={spaceLocation}
                      onChange={(e) => {
                        const loc = e.target.value as AdPageLocation;
                        setSpaceLocation(loc);
                        const found = AD_PAGE_LOCATIONS.find((l) => l.id === loc);
                        if (found) setSpacePlacement(found.defaultPlacement);
                      }}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs"
                    >
                      {AD_PAGE_LOCATIONS.map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Standard Desktop / Mobile Size
                    </label>
                    <select
                      value={spaceSize}
                      onChange={(e) => setSpaceSize(e.target.value as AdStandardSize)}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs"
                    >
                      {AD_STANDARD_SIZES.map((sz) => (
                        <option key={sz.id} value={sz.id}>
                          {sz.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Target Country
                    </label>
                    <select
                      value={spaceCountry}
                      onChange={(e) => setSpaceCountry(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs"
                    >
                      <option value="GLOBAL">GLOBAL (All Markets)</option>
                      <option value={homeCountry.code}>
                        {homeCountry.name} ({homeCountry.code})
                      </option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Skip Countdown (s, Overlays)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={spaceSkipSec}
                      onChange={(e) => setSpaceSkipSec(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Priority (1–100)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={spacePriority}
                      onChange={(e) => setSpacePriority(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                    Allowed Ad Formats
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {AD_FORMAT_OPTIONS.map((fmt) => {
                      const checked = spaceAllowedFormats.includes(fmt.id);
                      return (
                        <button
                          key={fmt.id}
                          type="button"
                          onClick={() =>
                            setSpaceAllowedFormats((prev) =>
                              prev.includes(fmt.id)
                                ? prev.filter((x) => x !== fmt.id)
                                : [...prev, fmt.id]
                            )
                          }
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                            checked
                              ? 'bk-btn-primary border-transparent'
                              : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {fmt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={resetSpaceForm}
                    className="bk-control border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingSpace}
                    className="bk-btn-accent inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    {savingSpace && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {editingSpaceId ? 'Save Space Changes' : 'Create & Activate Space'}
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {effectiveAdminSpaces.map((sp) => {
                const persisted = adminAllAdSpaces.some((s) => s.id === sp.id);
                return (
                  <div
                    key={sp.id}
                    className="bk-inset flex items-start justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                        {sp.pageLocation} · {sp.adSize} · {sp.countryCode}
                        {sp.skipAfterSec > 0 ? ` · Skip ${sp.skipAfterSec}s` : ''}
                        {!persisted ? ' · Default' : ''}
                      </p>
                      <p className="truncate text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                        {sp.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        Formats: {sp.allowedFormats.join(', ')}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <ToggleSwitch
                        checked={sp.active}
                        onChange={() => void handleToggleAdSpace(sp)}
                        label={sp.active ? 'Active' : 'Paused'}
                      />
                      <button
                        type="button"
                        onClick={() => openEditAdSpace(sp)}
                        aria-label={`Edit space ${sp.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {persisted && (
                        <button
                          type="button"
                          disabled={busyId === `space_${sp.id}`}
                          onClick={() => void handleDeleteAdSpace(sp.id)}
                          aria-label={`Delete space ${sp.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: SUPER ADMIN ACCOUNT POWERS, RESERVED USERNAMES, KYC & MEMBER DIRECTORY */}
      {activeTab === 'users' && (
        <section className="space-y-8">
          {/* Super Admin Account Switching, Registration & Reserved Usernames Studio */}
          {isSuperAdmin && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Left: Instant Login Any Account / Register Any ID */}
              <div className="rounded-2xl border border-[#0D4A47]/25 dark:border-emerald-800/60 bk-surface p-5 space-y-4 lg:col-span-7">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bk-primary-text">
                      <KeyRound className="h-3.5 w-3.5 bk-accent-text" />
                      Super Admin Power Console
                    </p>
                    <h2 className="mt-0.5 font-display text-lg font-bold text-slate-900 dark:text-white">
                      Login or Register Any Account &amp; ID
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Sign directly into any user account by ID or @username, or create a brand-new account with any custom ID and handle.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowRegisterAccountForm((v) => !v)}
                    className="bk-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer min-h-[40px] shrink-0"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    {showRegisterAccountForm ? 'Close New Account Form' : 'Register New ID / Account'}
                  </button>
                </div>

                {isImpersonating && user && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/30 px-3.5 py-2.5">
                    <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                      Currently acting inside account:{' '}
                      <span className="font-mono-tabular">{impersonatedUid}</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => exitImpersonation()}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#FF5A36] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#E54826] cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Return to Super Admin
                    </button>
                  </div>
                )}

                {/* Quick Login by UID or @username */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!quickLoginTarget.trim()) return;
                    setSwitchingAccount(true);
                    try {
                      await loginAsAccount(quickLoginTarget.trim());
                    } finally {
                      setSwitchingAccount(false);
                    }
                  }}
                  className="flex flex-wrap items-center gap-2"
                >
                  <div className="relative flex-1 min-w-[200px]">
                    <LogIn className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={quickLoginTarget}
                      onChange={(e) => setQuickLoginTarget(e.target.value)}
                      placeholder="Enter Account ID (UID) or @username to login..."
                      className="bk-control bk-inset w-full border border-slate-300 dark:border-slate-700 pl-9 pr-3 py-2 text-xs sm:text-sm min-h-[42px]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={switchingAccount || !quickLoginTarget.trim()}
                    className="bk-btn-accent inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer min-h-[42px]"
                  >
                    {switchingAccount ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <LogIn className="h-3.5 w-3.5" />
                    )}
                    Login Into Account
                  </button>
                </form>

                {/* Register Arbitrary New Account / Custom ID */}
                {showRegisterAccountForm && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setCreatingAccount(true);
                      try {
                        const created = await adminCreateOrRegisterAccount({
                          customUid: regCustomUid.trim() || undefined,
                          displayName: regDisplayName,
                          username: regUsername,
                          email: regEmail,
                          countryCode: regCountryCode,
                          hasStore: regHasStore,
                          storeName: regStoreName,
                          verificationStatus: regVerifyStatus,
                          subscriptionTier: regPlanId,
                          initialWalletBalance: Number(regWalletBalance) || 0,
                          autoLoginAfter: true,
                        });
                        if (created) {
                          setRegCustomUid('');
                          setRegDisplayName('');
                          setRegUsername('');
                          setRegEmail('');
                          setRegStoreName('');
                          setRegWalletBalance('0');
                          setShowRegisterAccountForm(false);
                        }
                      } finally {
                        setCreatingAccount(false);
                      }
                    }}
                    className="bk-inset rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3"
                  >
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      Register Custom Account / Arbitrary ID (Can Use Reserved @Handles)
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          Custom Account ID (Optional — auto-generated if blank)
                        </label>
                        <input
                          type="text"
                          maxLength={128}
                          value={regCustomUid}
                          onChange={(e) => setRegCustomUid(e.target.value)}
                          placeholder="e.g. official_bikay_01"
                          className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 font-mono-tabular text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          Display Name *
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={80}
                          value={regDisplayName}
                          onChange={(e) => setRegDisplayName(e.target.value)}
                          placeholder="e.g. Bikay Official Store"
                          className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          Username (@handle)
                        </label>
                        <input
                          type="text"
                          maxLength={32}
                          value={regUsername}
                          onChange={(e) =>
                            setRegUsername(
                              e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_')
                            )
                          }
                          placeholder="e.g. bikay_official"
                          className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 font-mono-tabular text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          Contact Email (Private Record)
                        </label>
                        <input
                          type="email"
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          placeholder="account@bikay.app"
                          className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          Country Market
                        </label>
                        <select
                          value={regCountryCode}
                          onChange={(e) => setRegCountryCode(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs"
                        >
                          {ALL_WORLD_COUNTRIES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.name} ({c.code})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          Plan, KYC &amp; Starting Wallet
                        </label>
                        <div className="mt-1 grid grid-cols-3 gap-1.5">
                          <select
                            value={regVerifyStatus}
                            onChange={(e) =>
                              setRegVerifyStatus(e.target.value as VerificationStatus)
                            }
                            className="rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-2 py-2 text-[11px]"
                          >
                            <option value="verified">Verified</option>
                            <option value="unverified">Unverified</option>
                          </select>
                          <select
                            value={regPlanId}
                            onChange={(e) => setRegPlanId(e.target.value)}
                            className="rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-2 py-2 text-[11px]"
                          >
                            {allSubscriptionPlans.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={0}
                            value={regWalletBalance}
                            onChange={(e) => setRegWalletBalance(e.target.value)}
                            placeholder="Wallet"
                            title="Starting wallet balance"
                            className="rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-2 py-2 font-mono-tabular text-[11px]"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={regHasStore}
                          onChange={(e) => setRegHasStore(e.target.checked)}
                          className="h-4 w-4 accent-[#0D4A47]"
                        />
                        Enable COD Seller Storefront
                      </label>
                      {regHasStore && (
                        <input
                          type="text"
                          required={regHasStore}
                          value={regStoreName}
                          onChange={(e) => setRegStoreName(e.target.value)}
                          placeholder="Store Name..."
                          className="flex-1 min-w-[180px] rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-1.5 text-xs"
                        />
                      )}
                      <button
                        type="submit"
                        disabled={creatingAccount}
                        className="bk-btn-accent inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
                      >
                        {creatingAccount && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Create &amp; Login Now
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Right: Reserved Usernames Vault */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-5 space-y-3.5 lg:col-span-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <Lock className="h-3.5 w-3.5 bk-accent-text" />
                      Username Protection Vault
                    </p>
                    <h2 className="mt-0.5 font-display text-base font-bold text-slate-900 dark:text-white">
                      Reserved Usernames ({reservedUsernames.length + BUILTIN_RESERVED_USERNAMES.length})
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Block regular users from registering protected @handles. Only Super Admin can claim or assign them.
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!reserveHandleInput.trim()) return;
                    setReservingHandle(true);
                    try {
                      const ok = await reserveUsername({
                        username: reserveHandleInput,
                        reason: reserveReasonInput || 'Reserved by Super Admin',
                        assignedToUid: reserveAssignUidInput.trim() || undefined,
                      });
                      if (ok) {
                        setReserveHandleInput('');
                        setReserveReasonInput('');
                        setReserveAssignUidInput('');
                      }
                    } finally {
                      setReservingHandle(false);
                    }
                  }}
                  className="space-y-2"
                >
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <AtSign className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        maxLength={32}
                        value={reserveHandleInput}
                        onChange={(e) =>
                          setReserveHandleInput(
                            e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_')
                          )
                        }
                        placeholder="handle_to_reserve"
                        className="bk-control bk-inset w-full border border-slate-300 dark:border-slate-700 pl-8 pr-2.5 py-2 font-mono-tabular text-xs min-h-[38px]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={reservingHandle || !reserveHandleInput.trim()}
                      className="bk-btn-primary px-3 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      {reservingHandle ? 'Saving...' : 'Reserve'}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      maxLength={120}
                      value={reserveReasonInput}
                      onChange={(e) => setReserveReasonInput(e.target.value)}
                      placeholder="Reason (optional)"
                      className="bk-control bk-inset border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px]"
                    />
                    <input
                      type="text"
                      maxLength={128}
                      value={reserveAssignUidInput}
                      onChange={(e) => setReserveAssignUidInput(e.target.value)}
                      placeholder="Assign to UID (optional)"
                      className="bk-control bk-inset border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 font-mono-tabular text-[11px]"
                    />
                  </div>
                </form>

                {reservedUsernames.length > 0 && (
                  <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                    {reservedUsernames.map((item) => (
                      <div
                        key={item.username}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bk-inset px-2.5 py-1.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-mono-tabular font-bold text-slate-900 dark:text-white truncate">
                            @{item.username}
                          </p>
                          <p className="truncate text-[10px] text-slate-500">
                            {item.reason || 'Protected handle'}
                            {item.assignedToUid ? ` · Assigned: ${item.assignedToUid}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {item.assignedToUid && (
                            <button
                              type="button"
                              onClick={() => void loginAsAccount(item.assignedToUid!)}
                              className="rounded-md bg-[#0D4A47] px-2 py-1 text-[10px] font-semibold text-white cursor-pointer"
                            >
                              Login
                            </button>
                          )}
                          {confirmReleaseHandle === item.username ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  void releaseReservedUsername(item.username);
                                  setConfirmReleaseHandle(null);
                                }}
                                className="rounded-md bg-red-600 px-2 py-1 text-[10px] font-semibold text-white cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmReleaseHandle(null)}
                                className="rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 text-[10px] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmReleaseHandle(item.username)}
                              aria-label={`Release @${item.username}`}
                              className="rounded-md border border-red-200 dark:border-red-900 px-2 py-1 text-[10px] font-semibold text-red-600 dark:text-red-400 cursor-pointer"
                            >
                              Release
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="border-t border-slate-100 dark:border-slate-800 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowBuiltinHandles((v) => !v)}
                    className="text-[11px] font-semibold bk-primary-text hover:underline cursor-pointer"
                  >
                    {showBuiltinHandles
                      ? 'Hide built-in protected brand & staff handles'
                      : `View ${BUILTIN_RESERVED_USERNAMES.length} built-in system handles`}
                  </button>
                  {showBuiltinHandles && (
                    <p className="mt-1.5 text-[11px] leading-relaxed font-mono-tabular text-slate-500 dark:text-slate-400">
                      {BUILTIN_RESERVED_USERNAMES.map((h) => `@${h}`).join(' · ')}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Pending KYC Requests */}
          <div className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Pending Identity Verifications ({pendingUsers.length})
            </h2>

            {pendingUsers.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No pending seller KYC requests at the moment.
              </div>
            ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {pendingUsers.map((req) => (
                <div
                  key={req.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-5 flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onViewProfile?.({
                            userId: req.userId,
                            displayName: req.userName,
                            countryCode: req.countryCode,
                          })
                        }
                        className="flex items-center gap-1.5 text-sm font-semibold bk-primary-text hover:underline cursor-pointer"
                      >
                        <UserCheck className="h-4 w-4 bk-primary-text" />
                        {req.userName}
                      </button>
                      <span className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-200">
                        {req.requestKind === 'subscription_upgrade'
                          ? `Plan Upgrade: ${req.requestedPlanId || 'pro'}`
                          : `Tick: ${req.tickType || 'identity_tick'}`}
                      </span>
                    </div>
                    <p className="mt-1 font-mono-tabular text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                      <span>
                        {req.documentType.replace('_', ' ')} · ****{req.documentLast4} · {req.countryCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyAdminText(req.userId, 'Applicant UID')}
                        className="inline-flex items-center gap-0.5 hover:underline cursor-pointer"
                      >
                        · UID: {req.userId.slice(0, 10)}...
                        <Copy className="h-2.5 w-2.5" />
                      </button>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => void handleVerifyUser(req, 'approved')}
                      className="rounded-xl bk-btn-primary px-3.5 py-2 text-xs font-semibold cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => void handleVerifyUser(req, 'rejected')}
                      className="rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-red-600 dark:text-red-400 cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
            )}

            {processedVerifications.length > 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Recent KYC decisions: {processedVerifications.map((v) => `${v.userName} (${v.status})`).join(' · ')}
              </p>
            )}
          </div>

          {/* Registered Member Directory */}
          <div className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                <Users className="h-5 w-5 bk-primary-text" />
                Registered Marketplace Members ({filteredUsers.length})
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={userSort}
                  onChange={(e) => setUserSort(e.target.value as 'default' | 'sales' | 'rating' | 'name')}
                  aria-label="Sort marketplace members"
                  className="rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-1.5 text-xs font-medium cursor-pointer"
                >
                  <option value="default">Sort: Default</option>
                  <option value="sales">Most Completed Sales</option>
                  <option value="rating">Highest Rating</option>
                  <option value="name">Name (A–Z)</option>
                </select>
                <button
                  type="button"
                  onClick={() => handleExportCsv('users')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Users CSV
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all' as const, label: `All (${adminAllUsers.length})` },
                {
                  id: 'verified' as const,
                  label: `Verified (${adminAllUsers.filter((u) => u.verificationStatus === 'verified').length})`,
                },
                {
                  id: 'stores' as const,
                  label: `Stores (${adminAllUsers.filter((u) => u.hasStore).length})`,
                },
                {
                  id: 'team' as const,
                  label: `Admin Team (${adminRecords.length})`,
                },
                {
                  id: 'unclaimed' as const,
                  label: `Unclaimed Directory (${adminAllUsers.filter((u) => u.isUnclaimedProfile).length})`,
                },
              ].map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setUserTypeFilter(chip.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    userTypeFilter === chip.id
                      ? 'bk-active-primary'
                      : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="relative sm:col-span-5">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search member name, @handle, store, city, UID..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface pl-9 pr-3 py-2 text-xs sm:text-sm"
                />
              </div>
              <div className="sm:col-span-3">
                <select
                  value={userCountry}
                  onChange={(e) => setUserCountry(e.target.value)}
                  aria-label="Filter members by country"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs font-medium cursor-pointer"
                >
                  <option value="ALL">All Countries</option>
                  {userCountries.map((cc) => (
                    <option key={cc} value={cc}>
                      {cc}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-4">
                <ToggleSwitch
                  checked={userFilterVerified}
                  onChange={() => setUserFilterVerified((v) => !v)}
                  label="Verified Badges Only"
                  icon={<ShieldCheck className="h-4 w-4 bk-primary-text" />}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {filteredUsers.map((member) => {
                const isMod = adminRecords.some((r) => r.uid === member.uid);
                const isEditingGov = editingMemberUid === member.uid;
                const memberWal = adminAllWallets.find((w) => w.uid === member.uid) || null;
                const memberWalletEffectiveOn = isWalletEnabledForUser(
                  member.uid,
                  member,
                  memberWal
                );
                const memberWalletFlagOn =
                  member.walletEnabled !== false && memberWal?.walletEnabled !== false;
                const memberWalletFrozen = Boolean(memberWal?.frozen);
                const memberWalCurrency =
                  memberWal?.currency ||
                  member.preferredCurrency ||
                  getWorldCountry(member.countryCode).currency;

                return (
                  <div
                    key={member.uid}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-4 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onViewProfile?.({
                                userId: member.uid,
                                displayName: member.displayName,
                                verified: member.verificationStatus === 'verified',
                                countryCode: member.countryCode,
                              })
                            }
                            className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white bk-hover-primary hover:underline cursor-pointer"
                          >
                            <span className="truncate">{member.displayName}</span>
                          </button>
                          <VerificationTicksBadge
                            grantedTicks={member.grantedTicks}
                            legacyVerified={member.verificationStatus === 'verified'}
                            teamRoleTitle={member.teamRoleTitle}
                            subscriptionTier={member.subscriptionTier}
                            showLabels
                            maxVisible={5}
                          />
                        </div>
                        <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span>{member.username ? `@${member.username} · ` : ''}</span>
                          <button
                            type="button"
                            onClick={() => void copyAdminText(member.uid, 'User UID')}
                            title="Copy Full User UID"
                            className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                          >
                            ID: {member.uid.slice(0, 14)}
                            {member.uid.length > 14 ? '...' : ''}
                            <Copy className="h-2.5 w-2.5" />
                          </button>
                          <span>
                            · {member.countryCode} · {member.city || 'No city'}
                            {member.island ? ` · Island: ${member.island}` : ''} · Plan:{' '}
                            {member.subscriptionTier || 'free'} · Rating {member.ratingAvg.toFixed(1)} ·{' '}
                            {member.completedSales} sales {isMod ? '· Team Staff' : ''} · Wallet:{' '}
                            {(memberWal?.balance ?? 0).toLocaleString()} {memberWalCurrency} (
                            {memberWalletFrozen
                              ? 'Frozen'
                              : memberWalletEffectiveOn
                              ? 'ON'
                              : 'OFF'}
                            )
                            {typeof member.customMaxAdPosts === 'number'
                              ? ` · Custom Ads Cap: ${member.customMaxAdPosts < 0 ? 'Unlim' : member.customMaxAdPosts}`
                              : ''}
                            {typeof member.customMaxStoreProducts === 'number'
                              ? ` · Custom COD Cap: ${member.customMaxStoreProducts < 0 ? 'Unlim' : member.customMaxStoreProducts}`
                              : ''}
                            {typeof member.customMaxShops === 'number'
                              ? ` · Custom Shops Cap: ${member.customMaxShops < 0 ? 'Unlim' : member.customMaxShops}`
                              : ''}
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {isSuperAdmin && (
                          <button
                            type="button"
                            disabled={impersonatedUid === member.uid}
                            onClick={() => void loginAsAccount(member)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D4A47] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#093836] disabled:opacity-50 cursor-pointer"
                          >
                            <LogIn className="h-3.5 w-3.5" />
                            {impersonatedUid === member.uid ? 'Logged In' : 'Login Account'}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyId === `wal_${member.uid}`}
                          onClick={async () => {
                            setBusyId(`wal_${member.uid}`);
                            try {
                              await adminToggleUserWallet(member.uid, !memberWalletFlagOn, {
                                frozen: false,
                                targetUser: member,
                              });
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                            memberWalletFlagOn && !memberWalletFrozen
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                              : 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                          }`}
                        >
                          <Wallet className="h-3.5 w-3.5" />
                          {memberWalletFlagOn ? 'Wallet: ON' : 'Wallet: OFF'}
                        </button>
                        {onViewProfile && (
                          <button
                            type="button"
                            onClick={() =>
                              onViewProfile({
                                userId: member.uid,
                                displayName: member.displayName,
                                verified: member.verificationStatus === 'verified',
                                countryCode: member.countryCode,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium bk-primary-text hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Inspect
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openMemberGovernanceEditor(member)}
                          className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                            isEditingGov
                              ? 'bk-active-primary'
                              : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <Sliders className="h-3.5 w-3.5" />
                          {isEditingGov ? 'Close Controls' : 'Wallet, Ticks & Plan'}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === member.uid}
                          onClick={() => void handleToggleUserBadge(member)}
                          className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          {member.verificationStatus === 'verified' ? 'Revoke KYC' : 'Verify KYC'}
                        </button>
                        {isMod ? (
                          confirmRemoveModUid === member.uid ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={busyId === `role_${member.uid}`}
                                onClick={() => void handleToggleModeratorRole(member)}
                                className="rounded-xl bg-amber-600 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                              >
                                Confirm Revoke
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveModUid(null)}
                                className="rounded-xl border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setActiveTab('team')}
                                className="rounded-xl border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                Team Rules
                              </button>
                              <button
                                type="button"
                                disabled={busyId === `role_${member.uid}`}
                                onClick={() => setConfirmRemoveModUid(member.uid)}
                                className="rounded-xl border border-amber-300 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:border-amber-700 dark:text-amber-300 cursor-pointer"
                              >
                                Remove Mod
                              </button>
                            </div>
                          )
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === `role_${member.uid}`}
                            onClick={() => void handleToggleModeratorRole(member)}
                            className="rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer bk-primary-soft"
                          >
                            Make Mod
                          </button>
                        )}
                      </div>
                    </div>

                    {isEditingGov && (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-4 space-y-4">
                        <div className="space-y-2">
                          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                            Verification Ticks & Official Team Badges ({memberTicksDraft.length}/16)
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {allTickDefinitions.map((tk) => {
                              const active = memberTicksDraft.includes(tk.id);
                              return (
                                <button
                                  key={tk.id}
                                  type="button"
                                  onClick={() =>
                                    setMemberTicksDraft((prev) =>
                                      prev.includes(tk.id)
                                        ? prev.filter((id) => id !== tk.id)
                                        : [...prev, tk.id].slice(0, 16)
                                    )
                                  }
                                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                                    active
                                      ? 'bk-border-primary bk-surface text-slate-900 dark:text-white shadow-xs'
                                      : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 opacity-75'
                                  }`}
                                >
                                  {renderTickIcon(tk.iconName, 'h-3.5 w-3.5', tk.colorHex)}
                                  <span>{tk.shortLabel}</span>
                                  {tk.category === 'team' && (
                                    <span className="text-[10px] opacity-70">(Team)</span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              Official Team Title
                            </label>
                            <input
                              type="text"
                              maxLength={60}
                              value={memberTeamRoleDraft}
                              onChange={(e) => setMemberTeamRoleDraft(e.target.value)}
                              placeholder="e.g. Country Trust Lead"
                              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              Membership Plan
                            </label>
                            <select
                              value={memberPlanDraft}
                              onChange={(e) => setMemberPlanDraft(e.target.value)}
                              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs"
                            >
                              {allSubscriptionPlans.map((pl) => (
                                <option key={pl.id} value={pl.id}>
                                  {pl.name} (${pl.monthlyPriceUsd}/mo)
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              Custom Ads Cap (-1=Unlim, blank=plan)
                            </label>
                            <input
                              type="number"
                              min={-1}
                              max={100000}
                              value={memberMaxAdsDraft}
                              onChange={(e) => setMemberMaxAdsDraft(e.target.value)}
                              placeholder="Plan default"
                              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 font-mono-tabular text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              Custom COD Cap (-1=Unlim, blank=plan)
                            </label>
                            <input
                              type="number"
                              min={-1}
                              max={1000000}
                              value={memberMaxStoreDraft}
                              onChange={(e) => setMemberMaxStoreDraft(e.target.value)}
                              placeholder="Plan default"
                              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 font-mono-tabular text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              Custom Shops Cap (-1=Unlim, blank=plan)
                            </label>
                            <input
                              type="number"
                              min={-1}
                              max={1000}
                              value={memberMaxShopsDraft}
                              onChange={(e) => setMemberMaxShopsDraft(e.target.value)}
                              placeholder="Plan default"
                              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 font-mono-tabular text-xs"
                            />
                          </div>
                        </div>

                        {/* Admin Wallet Governance, Limits, Sub-Controls & Balance Adjustment */}
                        {(() => {
                          const memberLimits = getWalletLimits(
                            member.verificationStatus,
                            memberWalCurrency,
                            memberWal?.dailyLimitUsd
                          );
                          const walletSubControls: { key: FeatureKey; short: string }[] = [
                            { key: 'wallet_deposit', short: 'Deposit' },
                            { key: 'wallet_withdraw', short: 'Withdraw' },
                            { key: 'wallet_p2p_transfer', short: 'P2P Send/Recv' },
                            { key: 'wallet_gifts_rewards', short: 'Gifts & Rewards' },
                            { key: 'privacy_safety_locks', short: 'PIN & Privacy' },
                          ];
                          const userOverridesCount = featureToggleRules.filter(
                            (r) => r.scopeType === 'user' && r.scopeValue.trim() === member.uid
                          ).length;
                          const memberFeatureItems = FEATURE_CATALOG.filter((feat) => {
                            if (
                              memberFeatureCategory !== 'ALL' &&
                              feat.category !== memberFeatureCategory
                            ) {
                              return false;
                            }
                            const q = memberFeatureSearch.trim().toLowerCase();
                            if (!q) return true;
                            return `${feat.label} ${feat.description} ${feat.controlKind} ${feat.category} ${feat.key}`
                              .toLowerCase()
                              .includes(q);
                          });

                          return (
                            <>
                              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-surface p-3.5 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <p className="inline-flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                                      <Wallet className="h-3.5 w-3.5 bk-primary-text" />
                                      Member Wallet Control · Balance{' '}
                                      <span className="font-mono-tabular">
                                        {(memberWal?.balance ?? 0).toLocaleString()} {memberWalCurrency}
                                      </span>
                                    </p>
                                    <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                                      Tier: {memberLimits.tierLabel} · Daily Transfer Cap: $
                                      {memberLimits.dailyTransferUsd.toLocaleString()} USD
                                      {memberWal?.pinHash ? ' · PIN Active' : ' · No PIN'}
                                      {memberWal?.selfLocked ? ' · Member Self-Locked' : ''}
                                      {memberWal?.hideBalanceInHeader ? ' · Balance Hidden' : ''}
                                    </p>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={busyId === `wal_${member.uid}`}
                                      onClick={async () => {
                                        setBusyId(`wal_${member.uid}`);
                                        try {
                                          await adminToggleUserWallet(
                                            member.uid,
                                            !memberWalletFlagOn,
                                            {
                                              frozen: false,
                                              targetUser: member,
                                            }
                                          );
                                        } finally {
                                          setBusyId(null);
                                        }
                                      }}
                                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                                        memberWalletFlagOn
                                          ? 'border border-rose-300 text-rose-700 dark:border-rose-800 dark:text-rose-300'
                                          : 'bg-emerald-600 text-white'
                                      }`}
                                    >
                                      {memberWalletFlagOn ? 'Turn Wallet OFF' : 'Turn Wallet ON'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyId === `wal_freeze_${member.uid}`}
                                      onClick={async () => {
                                        setBusyId(`wal_freeze_${member.uid}`);
                                        try {
                                          await adminToggleUserWallet(member.uid, true, {
                                            frozen: !memberWalletFrozen,
                                            note: !memberWalletFrozen
                                              ? 'Wallet frozen for manual compliance check'
                                              : 'Wallet freeze lifted by Admin',
                                            targetUser: member,
                                          });
                                        } finally {
                                          setBusyId(null);
                                        }
                                      }}
                                      className="rounded-lg border border-amber-300 dark:border-amber-700 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 cursor-pointer"
                                    >
                                      {memberWalletFrozen ? 'Unfreeze Wallet' : 'Freeze Wallet'}
                                    </button>
                                  </div>
                                </div>

                                {/* Sub-controls for Wallet Capabilities */}
                                <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 dark:border-slate-800 pt-2.5">
                                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
                                    Wallet Functions:
                                  </span>
                                  {walletSubControls.map((sub) => {
                                    const on = isFeatureEnabledForUser(sub.key, member);
                                    const subBusy = busyId === `uf_${member.uid}_${sub.key}`;
                                    return (
                                      <button
                                        key={sub.key}
                                        type="button"
                                        disabled={subBusy}
                                        onClick={async () => {
                                          setBusyId(`uf_${member.uid}_${sub.key}`);
                                          try {
                                            await setUserFeatureToggle(member.uid, sub.key, !on, {
                                              targetUser: member,
                                            });
                                          } finally {
                                            setBusyId(null);
                                          }
                                        }}
                                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                                          on
                                            ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300'
                                            : 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-300'
                                        }`}
                                      >
                                        {on ? 'ON' : 'OFF'} · {sub.short}
                                      </button>
                                    );
                                  })}
                                </div>

                                {/* Custom Daily Limit USD + Balance Adjustment */}
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 border-t border-slate-100 dark:border-slate-800 pt-2.5">
                                  <input
                                    type="number"
                                    min={0}
                                    max={1000000}
                                    value={memberDailyLimitDraft}
                                    onChange={(e) => setMemberDailyLimitDraft(e.target.value)}
                                    placeholder={`Custom Daily USD Limit (now $${memberLimits.dailyTransferUsd})`}
                                    aria-label="Custom daily USD wallet limit"
                                    className="sm:col-span-6 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-1.5 font-mono-tabular text-xs"
                                  />
                                  <button
                                    type="button"
                                    disabled={busyId === `wal_lim_${member.uid}`}
                                    onClick={async () => {
                                      const parsed = Number(memberDailyLimitDraft);
                                      if (!Number.isFinite(parsed) || parsed < 0) return;
                                      setBusyId(`wal_lim_${member.uid}`);
                                      try {
                                        await adminSetUserWalletLimit(member.uid, parsed, member);
                                      } finally {
                                        setBusyId(null);
                                      }
                                    }}
                                    className="sm:col-span-3 inline-flex items-center justify-center gap-1 rounded-lg bk-btn-primary px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                                  >
                                    <Lock className="h-3 w-3" />
                                    Set Daily Cap
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyId === `wal_lim_${member.uid}`}
                                    onClick={async () => {
                                      setBusyId(`wal_lim_${member.uid}`);
                                      try {
                                        setMemberDailyLimitDraft('');
                                        await adminSetUserWalletLimit(member.uid, null, member);
                                      } finally {
                                        setBusyId(null);
                                      }
                                    }}
                                    className="sm:col-span-3 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                                  >
                                    <RotateCcw className="h-3 w-3" />
                                    Reset Tier Cap
                                  </button>
                                </div>

                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                                  <input
                                    type="number"
                                    step="any"
                                    value={walletAdjustDelta}
                                    onChange={(e) => setWalletAdjustDelta(e.target.value)}
                                    placeholder="Amount"
                                    aria-label="Wallet adjustment amount"
                                    className="sm:col-span-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-1.5 font-mono-tabular text-xs"
                                  />
                                  <input
                                    type="text"
                                    maxLength={140}
                                    value={walletAdjustNote}
                                    onChange={(e) => setWalletAdjustNote(e.target.value)}
                                    placeholder="Reason note (e.g. Refund bonus / Fee reversal)"
                                    aria-label="Wallet adjustment reason"
                                    className="sm:col-span-5 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-1.5 text-xs"
                                  />
                                  <div className="sm:col-span-4 flex gap-1.5">
                                    <button
                                      type="button"
                                      disabled={busyId === `wal_adj_${member.uid}`}
                                      onClick={async () => {
                                        const val = Math.abs(Number(walletAdjustDelta));
                                        if (!Number.isFinite(val) || val <= 0) return;
                                        setBusyId(`wal_adj_${member.uid}`);
                                        try {
                                          await adminAdjustUserWallet(
                                            member.uid,
                                            val,
                                            walletAdjustNote || 'Admin wallet credit',
                                            member
                                          );
                                        } finally {
                                          setBusyId(null);
                                        }
                                      }}
                                      className="flex-1 rounded-lg bk-btn-primary px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                                    >
                                      + Credit
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyId === `wal_adj_${member.uid}`}
                                      onClick={async () => {
                                        const val = Math.abs(Number(walletAdjustDelta));
                                        if (!Number.isFinite(val) || val <= 0) return;
                                        setBusyId(`wal_adj_${member.uid}`);
                                        try {
                                          await adminAdjustUserWallet(
                                            member.uid,
                                            -val,
                                            walletAdjustNote || 'Admin wallet debit',
                                            member
                                          );
                                        } finally {
                                          setBusyId(null);
                                        }
                                      }}
                                      className="flex-1 rounded-lg border border-rose-300 dark:border-rose-800 px-2.5 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 cursor-pointer"
                                    >
                                      - Debit
                                    </button>
                                  </div>
                                </div>
                              </div>

                              {/* Per-User Universal Switchboard */}
                              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-surface p-3.5 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                                      <Sliders className="h-3.5 w-3.5 bk-accent-text" />
                                      Per-User Page, Feature, Function, Tool &amp; Setting Controls (
                                      {FEATURE_CATALOG.length} Switches)
                                    </p>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                      Turn any page, feature, or setting ON or OFF strictly for {member.displayName}.{' '}
                                      <span className="font-mono-tabular font-semibold">
                                        {userOverridesCount} user override(s) active
                                      </span>
                                      .
                                    </p>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={busyId === `upreset_${member.uid}`}
                                      onClick={async () => {
                                        setBusyId(`upreset_${member.uid}`);
                                        try {
                                          await applyUserPreset(member.uid, 'enable_all', member);
                                        } finally {
                                          setBusyId(null);
                                        }
                                      }}
                                      className="inline-flex items-center gap-1 rounded-lg bk-btn-primary px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer min-h-[36px]"
                                    >
                                      <Power className="h-3 w-3" />
                                      Enable All
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyId === `upreset_${member.uid}`}
                                      onClick={async () => {
                                        setBusyId(`upreset_${member.uid}`);
                                        try {
                                          await applyUserPreset(
                                            member.uid,
                                            'safe_restricted',
                                            member
                                          );
                                        } finally {
                                          setBusyId(null);
                                        }
                                      }}
                                      className="rounded-lg border border-amber-300 dark:border-amber-800 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300 cursor-pointer min-h-[36px]"
                                    >
                                      Safe Read-Only
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyId === `upreset_${member.uid}`}
                                      onClick={async () => {
                                        setBusyId(`upreset_${member.uid}`);
                                        try {
                                          await applyUserPreset(member.uid, 'disable_all', member);
                                        } finally {
                                          setBusyId(null);
                                        }
                                      }}
                                      className="rounded-lg border border-rose-300 dark:border-rose-800 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300 cursor-pointer min-h-[36px]"
                                    >
                                      Disable All
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyId === `upreset_${member.uid}`}
                                      onClick={async () => {
                                        setBusyId(`upreset_${member.uid}`);
                                        try {
                                          await resetUserFeatureToggles(member.uid);
                                        } finally {
                                          setBusyId(null);
                                        }
                                      }}
                                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer min-h-[36px]"
                                    >
                                      <RotateCcw className="h-3 w-3" />
                                      Reset
                                    </button>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar">
                                    {(
                                      [
                                        'ALL',
                                        'Pages & Site Status',
                                        'Commerce & Verticals',
                                        'Payments & Wallet',
                                        'Ads & Media',
                                        'Trust, Security & Privacy',
                                        'Support, UI & Tools',
                                      ] as ('ALL' | FeatureCatalogCategory)[]
                                    ).map((cat) => (
                                      <button
                                        key={cat}
                                        type="button"
                                        onClick={() => setMemberFeatureCategory(cat)}
                                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                                            memberFeatureCategory === cat
                                              ? 'bk-active-primary'
                                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                          }`}
                                        >
                                          {cat === 'ALL' ? `All (${FEATURE_CATALOG.length})` : cat}
                                        </button>
                                      ))}
                                  </div>
                                  <input
                                    type="search"
                                    value={memberFeatureSearch}
                                    onChange={(e) => setMemberFeatureSearch(e.target.value)}
                                    placeholder="Filter switches..."
                                    className="w-full sm:w-48 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1 text-xs"
                                  />
                                </div>

                                <div className="grid grid-cols-1 gap-2 md:grid-cols-2 max-h-64 overflow-y-auto pr-1">
                                  {memberFeatureItems.map((feat) => {
                                    const enabled = isFeatureEnabledForUser(feat.key, member);
                                    const hasUserRule = featureToggleRules.some(
                                      (r) =>
                                        r.featureKey === feat.key &&
                                        r.scopeType === 'user' &&
                                        r.scopeValue.trim() === member.uid
                                    );
                                    const fBusy = busyId === `uf_${member.uid}_${feat.key}`;
                                    return (
                                      <div
                                        key={feat.key}
                                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
                                          enabled
                                            ? 'border-slate-200 dark:border-slate-800 bk-inset'
                                            : 'border-amber-200 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/15'
                                        }`}
                                      >
                                        <div className="min-w-0">
                                          <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                                            {feat.label}
                                          </p>
                                          <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                                            {feat.controlKind} ·{' '}
                                            {hasUserRule
                                              ? 'User Override'
                                              : `Default (${member.countryCode})`}
                                          </p>
                                        </div>
                                        <button
                                          type="button"
                                          disabled={fBusy}
                                          onClick={async () => {
                                            setBusyId(`uf_${member.uid}_${feat.key}`);
                                            try {
                                              await setUserFeatureToggle(
                                                member.uid,
                                                feat.key,
                                                !enabled,
                                                { targetUser: member }
                                              );
                                            } finally {
                                              setBusyId(null);
                                            }
                                          }}
                                          className={`inline-flex items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] min-w-[64px] ${
                                            enabled
                                              ? 'bk-active-primary'
                                              : 'border border-rose-300 dark:border-rose-800 bk-surface text-rose-700 dark:text-rose-300'
                                          }`}
                                        >
                                          {fBusy ? (
                                            <Loader2 className="h-3 w-3 animate-spin" />
                                          ) : enabled ? (
                                            <CheckCircle2 className="h-3 w-3" />
                                          ) : (
                                            <XCircle className="h-3 w-3" />
                                          )}
                                          {enabled ? 'ON' : 'OFF'}
                                        </button>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            </>
                          );
                        })()}

                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingMemberUid(null)}
                            className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={busyId === `gov_${member.uid}`}
                            onClick={() => void handleSaveMemberGovernance(member)}
                            className="inline-flex items-center gap-1.5 rounded-xl bk-btn-primary px-4 py-1.5 text-xs font-semibold cursor-pointer"
                          >
                            {busyId === `gov_${member.uid}` && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            )}
                            Save Member Ticks & Quotas
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* TAB 3B: TICKS, TEAM BADGES, PLANS & GEO-TARGETED FEATURE GOVERNANCE */}
      {activeTab === 'governance' && (
        <section className="space-y-8">
          {/* A. Verification Ticks & Team Badges Studio */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  <Award className="h-5 w-5 bk-accent-text" />
                  Verification Ticks & Official Team Badges ({allTickDefinitions.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enable, customize colors & icons, or add new verification ticks and official Bikay team badges.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={seedingTicks}
                  onClick={async () => {
                    setSeedingTicks(true);
                    try {
                      await seedDefaultTicksToFirestore();
                    } finally {
                      setSeedingTicks(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {seedingTicks ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Database className="h-3.5 w-3.5" />
                  )}
                  Sync Default Ticks
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewTickForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-xl bk-btn-primary px-3.5 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {showNewTickForm ? 'Close Form' : 'Add Custom Tick / Badge'}
                </button>
              </div>
            </div>

            {showNewTickForm && (
              <form
                onSubmit={(e) => void handleCreateCustomTick(e)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bk-inset p-4 space-y-3"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Full Label
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={60}
                      value={newTickLabel}
                      onChange={(e) => setNewTickLabel(e.target.value)}
                      placeholder="e.g. Verified Auto Dealer"
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Short Badge Label
                    </label>
                    <input
                      type="text"
                      maxLength={30}
                      value={newTickShort}
                      onChange={(e) => setNewTickShort(e.target.value)}
                      placeholder="e.g. Auto Dealer"
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Icon
                    </label>
                    <select
                      value={newTickIcon}
                      onChange={(e) => setNewTickIcon(e.target.value as TickIconName)}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs"
                    >
                      <option value="check">Check Circle</option>
                      <option value="shield">Shield Check</option>
                      <option value="store">Store</option>
                      <option value="megaphone">Megaphone</option>
                      <option value="shopping_bag">Shopping Bag</option>
                      <option value="award">Award</option>
                      <option value="crown">Crown</option>
                      <option value="star">Star</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Badge Color
                    </label>
                    <div className="mt-1 flex items-center gap-2">
                      <input
                        type="color"
                        value={newTickColor}
                        onChange={(e) => setNewTickColor(e.target.value)}
                        className="h-9 w-12 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
                      />
                      <input
                        type="text"
                        maxLength={16}
                        value={newTickColor}
                        onChange={(e) => setNewTickColor(e.target.value)}
                        className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-2.5 py-2 font-mono-tabular text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Category
                    </label>
                    <select
                      value={newTickCat}
                      onChange={(e) => setNewTickCat(e.target.value as 'user' | 'team')}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs"
                    >
                      <option value="user">User / Seller Tick</option>
                      <option value="team">Official Team Badge</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Description
                    </label>
                    <input
                      type="text"
                      maxLength={200}
                      value={newTickDesc}
                      onChange={(e) => setNewTickDesc(e.target.value)}
                      placeholder="Short guidance shown on profile KYC & tick application page"
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <ToggleSwitch
                    checked={newTickUserApplicable}
                    onChange={() => setNewTickUserApplicable((v) => !v)}
                    label="Users can apply for this tick in Profile"
                  />
                  <button
                    type="submit"
                    disabled={busyId === 'new_tick'}
                    className="inline-flex items-center gap-1.5 rounded-xl bk-btn-accent px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    Create Tick Definition
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {allTickDefinitions.map((tk) => (
                <div
                  key={tk.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-3.5"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bk-surface"
                    >
                      {renderTickIcon(tk.iconName, 'h-4 w-4', tk.colorHex)}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="truncate text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                        {tk.label}
                      </p>
                      <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                        {tk.category === 'team' ? 'Official Team' : 'User Tick'} · {tk.shortLabel} ·{' '}
                        {tk.userApplicable ? 'User-Applicable' : 'Admin Assigned'}
                      </p>
                      <p className="line-clamp-1 text-[11px] text-slate-500 dark:text-slate-400">
                        {tk.description}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyId === `tick_${tk.id}`}
                        onClick={() => void handleToggleTickEnabled(tk)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                          tk.enabled
                            ? 'bk-active-primary'
                            : 'border border-slate-300 dark:border-slate-700 text-slate-500'
                        }`}
                      >
                        {tk.enabled ? 'Enabled' : 'Disabled'}
                      </button>
                      {tk.id.startsWith('tick_') && (
                        <button
                          type="button"
                          disabled={busyId === `tick_del_${tk.id}`}
                          onClick={() => void handleDeleteCustomTick(tk.id)}
                          aria-label={`Delete tick ${tk.label}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-red-200 dark:border-red-900 text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={busyId === `tick_app_${tk.id}`}
                      onClick={() => void handleToggleTickApplicable(tk)}
                      className="text-[10px] font-medium bk-primary-text hover:underline cursor-pointer"
                    >
                      {tk.userApplicable ? 'Make Admin-Only' : 'Allow User Apply'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* B. Membership Plans & Quotas Manager */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  <Crown className="h-5 w-5 text-[#D97706]" />
                  Membership Plans & Posting Quotas ({allSubscriptionPlans.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Configure Free, Pro, Premium, Gold, or custom seller tiers with Ads Post & COD Store limits (-1 = Unlimited).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={seedingPlans}
                  onClick={async () => {
                    setSeedingPlans(true);
                    try {
                      await seedDefaultPlansToFirestore();
                    } finally {
                      setSeedingPlans(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {seedingPlans ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Database className="h-3.5 w-3.5" />
                  )}
                  Sync Default Plans
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenPlanEditor()}
                  className="inline-flex items-center gap-1.5 rounded-xl bk-btn-primary px-3.5 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {showNewPlanForm && !editingPlanId ? 'Close Form' : 'Create Custom Plan'}
                </button>
              </div>
            </div>

            {showNewPlanForm && (
              <form
                onSubmit={(e) => void handleSavePlan(e)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bk-inset p-4 space-y-3"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Plan Name {editingPlanId ? `(${editingPlanId})` : ''}
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={60}
                      value={planNameDraft}
                      onChange={(e) => setPlanNameDraft(e.target.value)}
                      placeholder="e.g. Platinum Enterprise"
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Monthly Price (USD)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      step="any"
                      value={planPriceDraft}
                      onChange={(e) => setPlanPriceDraft(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 font-mono-tabular text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Max Ads Posts (-1 = Unlimited)
                    </label>
                    <input
                      type="number"
                      min={-1}
                      max={100000}
                      value={planMaxAdsDraft}
                      onChange={(e) => setPlanMaxAdsDraft(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 font-mono-tabular text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Max COD Products (-1 = Unlimited)
                    </label>
                    <input
                      type="number"
                      min={-1}
                      max={1000000}
                      value={planMaxStoreDraft}
                      onChange={(e) => setPlanMaxStoreDraft(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 font-mono-tabular text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Max Registered Shops (-1 = Unlim)
                    </label>
                    <input
                      type="number"
                      min={-1}
                      max={1000}
                      value={planMaxShopsDraft}
                      onChange={(e) => setPlanMaxShopsDraft(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 font-mono-tabular text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Included Tick
                    </label>
                    <select
                      value={planTickDraft}
                      onChange={(e) => setPlanTickDraft(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs"
                    >
                      <option value="">None</option>
                      {allTickDefinitions.map((tk) => (
                        <option key={tk.id} value={tk.id}>
                          {tk.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Badge Color
                    </label>
                    <input
                      type="text"
                      maxLength={16}
                      value={planColorDraft}
                      onChange={(e) => setPlanColorDraft(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 font-mono-tabular text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Tagline
                    </label>
                    <input
                      type="text"
                      maxLength={160}
                      value={planTaglineDraft}
                      onChange={(e) => setPlanTaglineDraft(e.target.value)}
                      placeholder="Short plan summary"
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Plan Features (one per line)
                  </label>
                  <textarea
                    rows={2}
                    value={planFeaturesDraft}
                    onChange={(e) => setPlanFeaturesDraft(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewPlanForm(false);
                      setEditingPlanId(null);
                    }}
                    className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bk-btn-accent px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    {editingPlanId ? 'Update Membership Plan' : 'Save New Plan'}
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {allSubscriptionPlans.map((pl) => (
                <div
                  key={pl.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-4 space-y-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {pl.name}
                      </h3>
                      <span className="font-mono-tabular text-xs font-bold" style={{ color: pl.badgeColor }}>
                        {pl.monthlyPriceUsd === 0 ? 'Free' : `$${pl.monthlyPriceUsd}/mo`}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{pl.tagline}</p>
                    <p className="font-mono-tabular text-[11px] font-semibold text-slate-800 dark:text-slate-200 pt-1">
                      Shops: {typeof pl.maxShops === 'number' ? (pl.maxShops < 0 ? 'Unlim' : pl.maxShops) : 1} · Ads:{' '}
                      {pl.maxAdPosts < 0 ? 'Unlim' : pl.maxAdPosts} · COD:{' '}
                      {pl.maxStoreProducts < 0 ? 'Unlim' : pl.maxStoreProducts.toLocaleString()}
                    </p>
                    {pl.grantedTickId && (
                      <p className="text-[11px] bk-primary-text">
                        Grants: {pl.grantedTickId}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleOpenPlanEditor(pl)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={busyId === `plan_toggle_${pl.id}`}
                      onClick={() => void handleTogglePlanActive(pl)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                        pl.active
                          ? 'bk-active-primary'
                          : 'border border-slate-300 dark:border-slate-700 text-slate-500'
                      }`}
                    >
                      {pl.active ? 'Active' : 'Paused'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* TAB: COUNTRY-WISE MASTER ON/OFF SWITCHBOARD */}
      {activeTab === 'country_controls' && <AdminCountryControlsTab />}

      {/* TAB: GLOBAL TAXONOMY, HUBS, 193 COUNTRIES & SCHEMAS */}
      {activeTab === 'taxonomy' && <AdminTaxonomyManager />}

      {/* TAB: ADMIN TEAM ROSTER, DEPARTMENTS & PERMISSIONS */}
      {activeTab === 'team' && (
        <AdminTeamManagementTab onOpenTeamDashboard={onSwitchToTeamDashboard} />
      )}

      {/* TAB 4: ESCROW & ORDERS OVERSIGHT */}
      {activeTab === 'orders' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
              <Wallet className="h-5 w-5 bk-accent-text" />
              Escrow Orders & Dispute Resolution ({filteredOrders.length})
            </h2>
            <button
              type="button"
              onClick={() => handleExportCsv('orders')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export Orders CSV
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="relative sm:col-span-5">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search listing, buyer, seller, or handover code..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface pl-9 pr-3 py-2 text-xs sm:text-sm"
              />
            </div>
            <div className="sm:col-span-4">
              <select
                value={orderStatusFilter}
                onChange={(e) =>
                  setOrderStatusFilter(e.target.value as EscrowOrder['escrowStatus'] | 'all')
                }
                aria-label="Filter escrow status"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs font-medium cursor-pointer"
              >
                <option value="all">All Escrow States</option>
                <option value="held_in_escrow">Held in Escrow</option>
                <option value="meetup_confirmed">Meetup Confirmed</option>
                <option value="released">Released</option>
                <option value="refunded">Refunded</option>
              </select>
            </div>
            <div className="sm:col-span-3">
              <button
                type="button"
                onClick={() => setOpenDisputesOnly((v) => !v)}
                className={`w-full rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                  openDisputesOnly
                    ? 'bk-border-accent bk-active-accent'
                    : 'border-slate-300 dark:border-slate-700 bk-surface text-slate-700 dark:text-slate-200'
                }`}
              >
                Open Disputes Only (
                {
                  adminAllOrders.filter(
                    (o) => o.disputeStatus === 'open' || o.disputeStatus === 'under_review'
                  ).length
                }
                )
              </button>
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No matching escrow orders found.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((order) => {
                const isOpenDispute =
                  order.disputeStatus === 'open' || order.disputeStatus === 'under_review';
                return (
                <div
                  key={order.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                      {order.escrowStatus.replace('_', ' ')} · Code {order.verificationCode} · {order.paymentMethod.replace('_', ' ')}
                      {order.disputeStatus && order.disputeStatus !== 'none'
                        ? ` · Dispute: ${order.disputeStatus.replace(/_/g, ' ')}`
                        : ''}
                    </p>
                    <h3 className="font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                      {order.listingTitle}
                    </h3>
                    {order.itemsSummary && (
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Items: {order.itemsSummary}
                      </p>
                    )}
                    {order.deliveryAddress && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Delivery: {order.deliveryAddress}
                      </p>
                    )}
                    {(order.courierName || order.trackingNumber) && (
                      <p className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-medium bk-primary-text">
                        <Truck className="h-3.5 w-3.5" />
                        {order.courierName || 'Courier'} · {order.trackingNumber || 'No waybill'}
                      </p>
                    )}
                    {toSafeMediaUrl(order.handoverPhotoUrl) && (
                      <a
                        href={toSafeMediaUrl(order.handoverPhotoUrl)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bk-inset p-1.5 pr-3 text-xs font-medium bk-primary-text hover:underline"
                      >
                        <img
                          src={toSafeMediaUrl(order.handoverPhotoUrl)!}
                          alt="Escrow handover proof"
                          referrerPolicy="no-referrer"
                          className="h-10 w-10 rounded-lg object-cover"
                        />
                        <span>Inspect Handover Proof Photo</span>
                      </a>
                    )}
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Buyer:{' '}
                      <button
                        type="button"
                        onClick={() =>
                          onViewProfile?.({
                            userId: order.buyerId,
                            displayName: order.buyerName,
                          })
                        }
                        className="font-semibold bk-primary-text hover:underline cursor-pointer"
                      >
                        {order.buyerName}
                      </button>{' '}
                      · Seller:{' '}
                      <button
                        type="button"
                        onClick={() =>
                          onViewProfile?.({
                            userId: order.sellerId,
                            displayName: order.sellerName,
                          })
                        }
                        className="font-semibold bk-primary-text hover:underline cursor-pointer"
                      >
                        {order.sellerName}
                      </button>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white">
                      {formatCurrency(order.totalAmount, order.currency, currency)}
                    </span>

                    {(order.escrowStatus === 'held_in_escrow' ||
                      order.escrowStatus === 'meetup_confirmed') && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => void handleAdminOrderAction(order, 'released')}
                          className="rounded-xl bk-btn-primary px-3 py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          {isOpenDispute ? 'Resolve & Release Seller' : 'Release Payout'}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => void handleAdminOrderAction(order, 'refunded')}
                          className="rounded-xl border border-red-300 dark:border-red-800 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 cursor-pointer"
                        >
                          {isOpenDispute ? 'Resolve & Refund Buyer' : 'Refund Buyer'}
                        </button>
                      </div>
                    )}
                  </div>
                  </div>

                  {order.disputeStatus && order.disputeStatus !== 'none' && (
                    <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 p-3 space-y-2 text-xs">
                      <p className="font-semibold text-amber-800 dark:text-amber-300">
                        Dispute Reason: {order.disputeReason || 'Reported by participant'}
                      </p>
                      {order.disputeResolutionNote && (
                        <p className="text-slate-700 dark:text-slate-200">
                          Resolution Note: {order.disputeResolutionNote}
                        </p>
                      )}
                      {isOpenDispute && (
                        <input
                          type="text"
                          maxLength={300}
                          value={resolutionNotes[order.id] || ''}
                          onChange={(e) =>
                            setResolutionNotes((prev) => ({ ...prev, [order.id]: e.target.value }))
                          }
                          placeholder="Optional Admin resolution note for buyer & seller..."
                          className="w-full rounded-lg border border-amber-300 dark:border-amber-800 bk-inset px-3 py-1.5 text-xs"
                        />
                      )}
                    </div>
                  )}
                </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB: UNIFIED SERVICE PROVIDERS HUB */}
      {activeTab === 'service_providers' && <AdminServiceProvidersTab />}

      {/* TAB: CLOUD STORAGE & MEDIA PROVIDERS */}
      {activeTab === 'cloud_storage' && (
        <section className="space-y-6">
          {/* Active Storage Engine Banner */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider bk-primary-text">
                  <Server className="h-4 w-4 shrink-0 bk-accent-text" />
                  <span>Active Media Storage Engine</span>
                </div>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {activeCloudProvider.name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {activeCloudProvider.id === 'local'
                    ? `Photos, walkaround videos & voice notes are stored in ${cloudRuntimeStatus?.uploadsDir || './uploads'}. Add any third-party cloud provider below whenever you are ready to scale.`
                    : `Bucket / Zone: ${activeCloudProvider.bucketOrZone || 'Configured'} · Region: ${activeCloudProvider.region || 'Global'} · Public URL: ${activeCloudProvider.publicCdnUrl || activeCloudProvider.endpointUrl || 'Configured'}`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeCloudProvider.id !== 'local' && (
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={() => {
                      const localCfg = adminCloudStorageProviders.find((p) => p.id === 'local');
                      if (localCfg) void handleActivateCloudProvider(localCfg);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <HardDrive className="h-3.5 w-3.5" />
                    Switch to Local Default
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-slate-100 dark:border-slate-800 pt-4 sm:grid-cols-3 text-xs">
              <div className="rounded-xl bk-inset p-3">
                <p className="text-slate-500 dark:text-slate-400">Listing & Ad Photos</p>
                <p className="mt-0.5 font-mono-tabular font-semibold text-slate-900 dark:text-white">
                  WebP / JPEG / PNG · Max 2 MB
                </p>
              </div>
              <div className="rounded-xl bk-inset p-3">
                <p className="text-slate-500 dark:text-slate-400">Walkaround Videos</p>
                <p className="mt-0.5 font-mono-tabular font-semibold text-slate-900 dark:text-white">
                  MP4 / WebM · Max 6 MB
                </p>
              </div>
              <div className="rounded-xl bk-inset p-3">
                <p className="text-slate-500 dark:text-slate-400">Credential Security</p>
                <p className="mt-0.5 font-semibold bk-primary-text">
                  Secrets masked & server-isolated
                </p>
              </div>
            </div>
          </div>

          {/* Inline Provider Configuration Editor */}
          {editingCloudProviderId && (() => {
            const meta = getCloudProviderCatalogItem(editingCloudProviderId);
            const existingCfg = adminCloudStorageProviders.find((p) => p.id === editingCloudProviderId);
            const runtimeEntry = cloudRuntimeStatus?.providers?.[editingCloudProviderId];
            const hasSavedSecret = Boolean(existingCfg?.hasSecretConfigured || runtimeEntry?.hasSecretConfigured);

            return (
              <div className="rounded-2xl border-2 bk-border-primary bk-surface p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold bk-primary-text">
                      <KeyRound className="h-4 w-4 bk-accent-text" />
                      <span>Configure {meta.name}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {meta.tagline}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCloudProviderId(null);
                      setCloudTestResult(null);
                    }}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                {meta.fields.length === 0 ? (
                  <p className="rounded-xl bk-inset p-4 text-xs text-slate-600 dark:text-slate-300">
                    Local Server Storage requires no API keys or external bucket setup. All uploads are served safely from <span className="font-mono-tabular font-semibold">{cloudRuntimeStatus?.uploadsDir || './uploads'}</span>.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {meta.fields.map((field) => {
                      const valMap = {
                        accountOrProjectId: cloudAccountId,
                        bucketOrZone: cloudBucket,
                        region: cloudRegion,
                        endpointUrl: cloudEndpoint,
                        publicCdnUrl: cloudPublicCdn,
                        accessKey: cloudAccessKey,
                        secretKey: cloudSecretKey,
                      };
                      const setterMap = {
                        accountOrProjectId: setCloudAccountId,
                        bucketOrZone: setCloudBucket,
                        region: setCloudRegion,
                        endpointUrl: setCloudEndpoint,
                        publicCdnUrl: setCloudPublicCdn,
                        accessKey: setCloudAccessKey,
                        secretKey: setCloudSecretKey,
                      };
                      const isSecretField = Boolean(field.secret);
                      const hint = existingCfg?.accessKeyHint || runtimeEntry?.accessKeyHint;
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
                              type={isSecretField && !showCloudSecret ? 'password' : 'text'}
                              value={valMap[field.key]}
                              onChange={(e) => setterMap[field.key](e.target.value)}
                              placeholder={placeholder}
                              autoComplete="off"
                              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2.5 text-xs font-medium text-slate-900 dark:text-white pr-10"
                            />
                            {isSecretField && (
                              <button
                                type="button"
                                onClick={() => setShowCloudSecret((s) => !s)}
                                aria-label={showCloudSecret ? 'Hide secret' : 'Show secret'}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                              >
                                {showCloudSecret ? (
                                  <EyeOff className="h-4 w-4" />
                                ) : (
                                  <Eye className="h-4 w-4" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Admin Deployment Notes (Optional)
                      </label>
                      <input
                        type="text"
                        maxLength={240}
                        value={cloudNotes}
                        onChange={(e) => setCloudNotes(e.target.value)}
                        placeholder="e.g. Primary media bucket for Asia-East & EU CDN"
                        className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2.5 text-xs font-medium text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                )}

                {cloudTestResult && (
                  <div
                    className={`rounded-xl border px-4 py-3 text-xs font-medium ${
                      cloudTestResult.ok
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200'
                        : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'
                    }`}
                  >
                    {cloudTestResult.message}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Raw secret keys remain in server memory only and are never written to browser storage or Firestore.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={cloudBusy}
                      onClick={() => void handleTestCloudProvider()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {cloudBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                      Test Connection
                    </button>
                    {editingCloudProviderId !== 'local' && (
                      <button
                        type="button"
                        disabled={cloudBusy}
                        onClick={() => void handleSaveCloudProvider(false)}
                        className="inline-flex items-center gap-1.5 rounded-xl border bk-border-primary px-3.5 py-2 text-xs font-semibold bk-primary-text hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Save Details
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={cloudBusy}
                      onClick={() => void handleSaveCloudProvider(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bk-btn-primary px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {editingCloudProviderId === 'local' ? 'Activate Local Storage' : 'Save & Activate Provider'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Search & Category Filter */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={cloudSearch}
                onChange={(e) => setCloudSearch(e.target.value)}
                placeholder="Search Cloudflare R2, S3, GCS, Cloudinary, Azure, Bunny..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bk-surface pl-9 pr-3 py-2.5 text-xs font-medium text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {[
                { id: 'all' as const, label: 'All Providers' },
                { id: 'object_storage' as const, label: 'Object Storage / S3' },
                { id: 'media_cdn' as const, label: 'Media & Video CDN' },
                { id: 'baas_storage' as const, label: 'Cloud / BaaS' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCloudCategoryFilter(cat.id)}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    cloudCategoryFilter === cat.id
                      ? 'bk-active-primary'
                      : 'border border-slate-200 dark:border-slate-800 bk-surface text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Providers Directory Grid */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredCloudProviders.map((meta) => {
              const cfg =
                adminCloudStorageProviders.find((p) => p.id === meta.id) ||
                adminCloudStorageProviders[0];
              const runtimeEntry = cloudRuntimeStatus?.providers?.[meta.id];
              const isConfigured = Boolean(
                cfg.hasSecretConfigured || runtimeEntry?.hasSecretConfigured
              );
              const isActive =
                cloudRuntimeStatus?.activeProviderId
                  ? cloudRuntimeStatus.activeProviderId === meta.id
                  : cfg.isActive;
              const keyHint = cfg.accessKeyHint || runtimeEntry?.accessKeyHint;

              return (
                <div
                  key={meta.id}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors bk-surface ${
                    isActive
                      ? 'bk-border-primary'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                          {meta.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {meta.tagline}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                          isActive
                            ? 'bk-primary-text'
                            : isConfigured
                            ? 'text-slate-700 dark:text-slate-200'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {isActive ? 'Active Now' : isConfigured ? 'Configured' : 'Not Configured'}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {meta.highlights.map((h) => (
                        <span key={h}>· {h}</span>
                      ))}
                    </div>

                    {(cfg.bucketOrZone || keyHint) && meta.id !== 'local' && (
                      <div className="rounded-xl bk-inset px-3 py-2 text-[11px] font-mono-tabular text-slate-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2">
                        <span className="truncate">
                          Bucket/Zone: {cfg.bucketOrZone || '—'}
                        </span>
                        {keyHint && <span>Key: {keyHint}</span>}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Photos · Video · Voice
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openCloudConfigEditor(cfg)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Settings className="h-3.5 w-3.5" />
                        {meta.id === 'local' ? 'Details' : isConfigured ? 'Edit Config' : 'Configure'}
                      </button>
                      {!isActive && (
                        <button
                          type="button"
                          disabled={cloudBusy}
                          onClick={() => {
                            if (meta.id === 'local' || isConfigured) {
                              void handleActivateCloudProvider(cfg);
                            } else {
                              openCloudConfigEditor(cfg);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl bk-btn-primary px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {meta.id === 'local' || isConfigured ? 'Activate' : 'Setup & Activate'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB: TEMPLATES & DESIGN STUDIO */}
      {activeTab === 'templates' && <AdminTemplatesTab />}

      {/* TAB: SUPPORT TICKETS & SAFETY REPORTS */}
      {activeTab === 'support' && (
        <AdminSupportReportsTab
          onViewProfile={onViewProfile}
          onSelectListing={onSelectListing}
        />
      )}

      {/* TAB 5: ANNOUNCEMENTS, EXPORTS & PLATFORM SETTINGS */}
      {activeTab === 'tools' && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={(e) => void handleSendBroadcast(e)}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-6 space-y-4 lg:col-span-7"
          >
            <div className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 bk-accent-text" />
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Send Real-Time Member Notification
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Dispatch an instant alert to a specific seller/buyer or broadcast across registered accounts.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Target Audience
                </label>
                <select
                  value={broadcastTarget}
                  onChange={(e) => setBroadcastTarget(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs font-medium"
                >
                  <option value="ALL_USERS">
                    All Registered Members ({adminAllUsers.length})
                  </option>
                  {adminAllUsers.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.displayName} ({u.countryCode})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Alert Category
                </label>
                <select
                  value={broadcastType}
                  onChange={(e) => setBroadcastType(e.target.value as NotificationType)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs font-medium"
                >
                  <option value="listing_approved">Marketplace Update</option>
                  <option value="verification_update">Verification Notice</option>
                  <option value="order_update">Escrow Notice</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Notification Title
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={broadcastTitle}
                onChange={(e) => setBroadcastTitle(e.target.value)}
                placeholder="e.g. Zero Escrow Fees This Weekend"
                className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Message Body
              </label>
              <textarea
                rows={3}
                required
                maxLength={240}
                value={broadcastBody}
                onChange={(e) => setBroadcastBody(e.target.value)}
                placeholder="Write concise guidance or marketplace updates..."
                className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={sendingBroadcast}
              className="inline-flex items-center gap-2 rounded-xl bk-btn-accent px-5 py-2.5 text-xs font-semibold cursor-pointer"
            >
              {sendingBroadcast ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />}
              Dispatch Live Alert
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-6 space-y-5 lg:col-span-5">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Data Exports & Governance Rules
            </h2>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => handleExportCsv('listings')}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <span>Download Listings Catalog CSV ({adminAllListings.length})</span>
                <Download className="h-4 w-4 bk-primary-text" />
              </button>
              <button
                type="button"
                onClick={() => handleExportCsv('users')}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <span>Download Registered Users CSV ({adminAllUsers.length})</span>
                <Download className="h-4 w-4 bk-primary-text" />
              </button>
              <button
                type="button"
                onClick={() => handleExportCsv('orders')}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <span>Download Escrow Orders CSV ({adminAllOrders.length})</span>
                <Download className="h-4 w-4 bk-primary-text" />
              </button>
              <button
                type="button"
                onClick={() => handleExportCsv('audit')}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <span>Download Admin Audit Log CSV ({adminAuditLogs.length})</span>
                <Download className="h-4 w-4 bk-primary-text" />
              </button>
            </div>

            <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-2 text-xs text-slate-500 dark:text-slate-400">
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                Active Marketplace Safeguards
              </p>
              <p>Pre-listing moderation gate: Every new submission starts as pending_verification.</p>
              <p>Country-scoped local market: Each user operates within their registered country market.</p>
              <p>Reserved username lock: Protected handles stay blocked for everyone except Super Admin.</p>
              <p>Team safeguard: Moderators only see assigned tabs &amp; countries and every action is logged below.</p>
            </div>
          </div>

          {/* Live Team & Super Admin Activity Audit Log */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-6 space-y-4 lg:col-span-12">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  <History className="h-5 w-5 bk-primary-text" />
                  Team &amp; Admin Activity Audit Log ({adminAuditLogs.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tamper-proof ledger of every moderator approval, KYC change, ad review, dispute action, account login, and username reservation.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={auditActionFilter}
                  onChange={(e) => setAuditActionFilter(e.target.value)}
                  aria-label="Filter audit log by action type"
                  className="bk-control bk-inset border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium cursor-pointer"
                >
                  <option value="ALL">All Action Types</option>
                  <option value="moderate_listing">Listing Moderation</option>
                  <option value="bulk_approve">Bulk Approvals</option>
                  <option value="delete_listing">Listing Deletions</option>
                  <option value="kyc_decision">KYC &amp; Verifications</option>
                  <option value="moderate_ad">Ad Reviews</option>
                  <option value="boost_listing">Boost Toggles</option>
                  <option value="resolve_dispute">Escrow &amp; Disputes</option>
                  <option value="admin_role">Admin Team &amp; Roles</option>
                  <option value="account_impersonation">Account Login</option>
                  <option value="account_create">Account Created</option>
                  <option value="username_reserve">Reserved Handles</option>
                  <option value="wallet_adjust">Wallet Adjustments</option>
                  <option value="team_notice">Notices &amp; Broadcasts</option>
                </select>
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="search"
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    placeholder="Filter by staff, action, ID..."
                    className="bk-control bk-inset w-full border border-slate-300 dark:border-slate-700 pl-8 pr-3 py-1.5 text-xs"
                  />
                </div>
              </div>
            </div>

            {(() => {
              const q = auditSearch.trim().toLowerCase();
              const filteredLogs = adminAuditLogs.filter((entry) => {
                if (auditActionFilter !== 'ALL' && entry.action !== auditActionFilter) return false;
                if (!q) return true;
                return `${entry.actorName} ${entry.actorRole} ${entry.action} ${entry.summary} ${entry.targetId} ${entry.countryCode || ''}`
                  .toLowerCase()
                  .includes(q);
              });
              if (filteredLogs.length === 0) {
                return (
                  <p className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center text-xs text-slate-500">
                    No activity events match your filter yet. Actions taken by Team Members and Super Admin appear here automatically.
                  </p>
                );
              }
              return (
                <div className="max-h-96 overflow-y-auto space-y-2 pr-1">
                  {filteredLogs.slice(0, 60).map((entry) => (
                    <div
                      key={entry.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {entry.summary}
                        </p>
                        <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                          {entry.actorName} ({entry.actorRole === 'super_admin' ? 'Super Admin' : 'Team Member'}) ·{' '}
                          {entry.action.replace('_', ' ')} · Target: {entry.targetId}
                          {entry.countryCode ? ` · ${entry.countryCode}` : ''}
                        </p>
                      </div>
                      <span className="font-mono-tabular text-[11px] text-slate-400 shrink-0">
                        {(entry.createdAt as { toDate?: () => Date })?.toDate
                          ? (entry.createdAt as { toDate: () => Date }).toDate().toLocaleString()
                          : 'Just now'}
                      </span>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        </section>
      )}

      {/* TAB: FEED IMPORTER & PROFILE CLAIMS */}
      {activeTab === 'feeds' && (
        <section>
          <AdminFeedSyndicationTab onViewProfile={onViewProfile} />
        </section>
      )}

      {/* TAB: LIVE PLATFORM HEALTH & SELF-VERIFICATION */}
      {activeTab === 'health' && (
        <section className="space-y-6">
          {(() => {
            const checks = healthReport?.checks || [];
            const passCount = checks.filter((c) => c.status === 'pass').length;
            const warnCount = checks.filter((c) => c.status === 'warn').length;
            const failCount = checks.filter((c) => c.status === 'fail').length;
            const overallHealthy = checks.length > 0 && failCount === 0 && warnCount === 0;

            return (
              <>
                <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl shrink-0 ${
                        failCount > 0
                          ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                          : warnCount > 0
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
                          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                      }`}
                    >
                      {healthRunning ? (
                        <Loader2 className="h-6 w-6 animate-spin" />
                      ) : overallHealthy ? (
                        <CheckCircle2 className="h-6 w-6" />
                      ) : (
                        <Activity className="h-6 w-6" />
                      )}
                    </div>
                    <div>
                      <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                        {healthRunning
                          ? 'Running Live Website & App Checks...'
                          : overallHealthy
                          ? 'Everything Working Properly'
                          : failCount > 0
                          ? `${failCount} System Issue(s) Need Attention`
                          : `${passCount}/${checks.length} Systems Passed (${warnCount} Notice)`}
                      </h2>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                        Live real-time test of web server, Cloud Firestore database, Firebase Auth, file uploads, spam filter, and mobile PWA readiness.
                        {healthReport ? ` Last checked at ${healthReport.ranAt}.` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={healthRunning}
                      onClick={() => void runPlatformHealthChecks()}
                      className="bk-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
                    >
                      {healthRunning ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="h-4 w-4" />
                      )}
                      Run Live Verification Suite
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const diag = collectSupportDiagnostics({
                          activeView: 'admin_health',
                          countryCode: homeCountry.code,
                          role: isSuperAdmin ? 'super_admin' : 'team_member',
                          currency,
                        });
                        const lines = [
                          `Bikay Live Health Report (${healthReport?.ranAt || 'pending'})`,
                          ...checks.map(
                            (c) =>
                              `[${c.status.toUpperCase()}] ${c.label}${
                                c.latencyMs !== undefined ? ` (${c.latencyMs}ms)` : ''
                              }: ${c.detail}`
                          ),
                          `Diagnostics: ${diag}`,
                        ].join('\n');
                        try {
                          await navigator.clipboard.writeText(lines);
                          showToast('Live health report copied to clipboard.');
                        } catch {
                          showToast('Unable to copy automatically in this browser.');
                        }
                      }}
                      className="bk-control inline-flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121C1B] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer min-h-[40px]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copy Health Report
                    </button>
                  </div>
                </div>

                {/* Live Probe Cards */}
                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                  {checks.map((item) => (
                    <div
                      key={item.id}
                      className={`bk-surface border p-4 space-y-2 ${
                        item.status === 'fail'
                          ? 'border-red-300 dark:border-red-800/80'
                          : item.status === 'warn'
                          ? 'border-amber-300 dark:border-amber-800/80'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {item.status === 'pass' ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          ) : item.status === 'warn' ? (
                            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                          ) : (
                            <XCircle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0" />
                          )}
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {item.label}
                          </h3>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {item.latencyMs !== undefined && (
                            <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                              {item.latencyMs}ms
                            </span>
                          )}
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                              item.status === 'pass'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : item.status === 'warn'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                            }`}
                          >
                            {item.status === 'pass'
                              ? 'Working'
                              : item.status === 'warn'
                              ? 'Notice'
                              : 'Issue'}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.detail}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Live Server Telemetry + Operations Queues */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-3 lg:col-span-5">
                    <h3 className="inline-flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
                      <Wifi className="h-4 w-4 bk-primary-text" />
                      Server &amp; Cloud Telemetry
                    </h3>
                    {healthReport?.serverMetrics ? (
                      <div className="space-y-2 text-xs">
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1.5">
                          <span className="text-slate-500 dark:text-slate-400">Primary Storage</span>
                          <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                            {healthReport.serverMetrics.activeCloudProviderId}
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1.5">
                          <span className="text-slate-500 dark:text-slate-400">Failover Storage</span>
                          <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                            {healthReport.serverMetrics.fallbackCloudProviderId}
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1.5">
                          <span className="text-slate-500 dark:text-slate-400">Uploads Directory</span>
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            {healthReport.serverMetrics.uploadsWritable ? 'Writable' : 'Read-only / Error'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1.5">
                          <span className="text-slate-500 dark:text-slate-400">Gemini AI Assist</span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {healthReport.serverMetrics.geminiConfigured ? 'Active' : 'Key not set'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500 dark:text-slate-400">Server Uptime &amp; RAM</span>
                          <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                            {Math.floor(healthReport.serverMetrics.uptimeSec / 60)}m ·{' '}
                            {healthReport.serverMetrics.memoryMb} MB
                          </span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Run live verification above as verified Admin to view server memory, disk writeability, and cloud failover telemetry.
                      </p>
                    )}
                  </div>

                  <div className="bk-surface border border-slate-200 dark:border-slate-800 p-5 space-y-3 lg:col-span-7">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="inline-flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
                        <ShieldAlert className="h-4 w-4 bk-accent-text" />
                        Captured Runtime Warnings ({capturedErrors.length})
                      </h3>
                      {capturedErrors.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            clearCapturedErrors();
                            setCapturedErrors([]);
                            showToast('Cleared captured error log.');
                          }}
                          className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                        >
                          Clear Log
                        </button>
                      )}
                    </div>
                    {capturedErrors.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-emerald-300/70 dark:border-emerald-800/60 bg-emerald-50/30 dark:bg-emerald-950/15 p-4 text-xs text-emerald-800 dark:text-emerald-300">
                        No JavaScript exceptions, unhandled promise rejections, or failed API calls recorded in this session.
                      </div>
                    ) : (
                      <div className="max-h-44 overflow-y-auto space-y-1.5">
                        {capturedErrors.map((errLine, idx) => (
                          <div
                            key={`${idx}-${errLine.slice(0, 20)}`}
                            className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 px-3 py-2 font-mono-tabular text-[11px] text-amber-900 dark:text-amber-200"
                          >
                            {errLine}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </>
            );
          })()}
        </section>
      )}
        </div>
      </div>
    </div>
  );
};
