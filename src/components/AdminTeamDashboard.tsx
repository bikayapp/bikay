import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Database,
  Eye,
  Flame,
  Globe,
  History,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  Loader2,
  MapPin,
  Megaphone,
  Package,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Rss,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { deleteDoc, deleteField, doc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { apiFetch } from '../lib/apiClient';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatCurrency } from '../data/localization';
import { getWorldCountry } from '../data/worldLocations';
import { useBikay } from '../context/BikayContext';
import {
  ADMIN_TEAM_DEPARTMENTS,
  ADMIN_TEAM_PERMISSIONS,
  FEATURE_CATALOG,
  type AdStatus,
  type AdminTeamPermission,
  type Advertisement,
  type EscrowOrder,
  type Listing,
  type ListingStatus,
  type MarketplaceVertical,
  type NotificationType,
  type UserPublic,
  type VerificationRequest,
} from '../types/marketplace';
import { AdminCountryControlsTab } from './AdminCountryControlsTab';
import { AdminFeedSyndicationTab } from './AdminFeedSyndicationTab';
import { AdminSupportReportsTab } from './AdminSupportReportsTab';
import { ListingVisual } from './ListingVisual';
import { VerificationTicksBadge } from './VerificationTicksBadge';

type TeamTab =
  | 'triage'
  | 'moderation'
  | 'support'
  | 'kyc'
  | 'ads'
  | 'catalog'
  | 'feeds'
  | 'disputes'
  | 'controls'
  | 'notices';

interface AdminTeamDashboardProps {
  onSwitchToSuperAdmin?: () => void;
  onViewProfile?: (target: {
    userId: string;
    displayName?: string;
    verified?: boolean;
    countryCode?: string;
  }) => void;
  onSelectListing?: (listing: Listing) => void;
  onOpenCreateAd?: (
    listing?: Listing,
    editingAd?: Advertisement,
    duplicateFromAd?: Advertisement
  ) => void;
  onPreviewInterstitialAd?: (ad: Advertisement) => void;
}

const TEAM_POLICY_MACROS = [
  'Approved: verified photos, pricing & clear description.',
  'Please upload sharper photos showing actual item condition.',
  'Incomplete specification details — please update and resubmit.',
  'Duplicate classified submission removed.',
];

const TEAM_AD_MACROS = [
  'Approved · Meets ad guidelines.',
  'Image blurry — please upload sharper banner.',
  'Offer terms or link unclear.',
];

/**
 * Dedicated Operational Admin Team Dashboard:
 * Separated from Super Admin Executive controls. Tailored for moderators, support & trust specialists,
 * KYC reviewers, catalog curators, ad campaign reviewers, and regional country ops leads.
 */
export const AdminTeamDashboard: React.FC<AdminTeamDashboardProps> = ({
  onSwitchToSuperAdmin,
  onViewProfile,
  onSelectListing,
  onOpenCreateAd,
  onPreviewInterstitialAd,
}) => {
  const {
    user,
    realUser,
    isTeamMember,
    isSuperAdmin,
    currentAdminRecord,
    adminRecords,
    adminAuditLogs,
    hasTeamPermission,
    logAdminAction,
    homeCountry,
    pendingModerationListings,
    adminAllListings,
    adminAllUsers,
    adminAllOrders,
    adminAllAds,
    adMetrics,
    adminAllReports,
    adminAllSupportTickets,
    verificationRequests,
    currency,
    createNotification,
    seedCatalogToFirestore,
    profileClaims,
    featureToggleRules,
    isFeatureEnabled,
    showToast,
  } = useBikay();

  const assignedCountries = useMemo(() => {
    const raw = currentAdminRecord?.assignedCountries;
    if (!Array.isArray(raw) || raw.length === 0 || raw.includes('ALL')) {
      return [] as string[];
    }
    return raw.map((c) => c.toUpperCase());
  }, [currentAdminRecord?.assignedCountries]);

  const [countryScope, setCountryScope] = useState<string>('ASSIGNED');
  const [activeTab, setActiveTab] = useState<TeamTab>('triage');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteListingId, setConfirmDeleteListingId] = useState<string | null>(null);
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [adNoteById, setAdNoteById] = useState<Record<string, string>>({});
  const [disputeNoteById, setDisputeNoteById] = useState<Record<string, string>>({});
  const [aiCheckingId, setAiCheckingId] = useState<string | null>(null);
  const [bulkApproving, setBulkApproving] = useState(false);
  const [bulkApprovingAds, setBulkApprovingAds] = useState(false);
  const [seedingCatalog, setSeedingCatalog] = useState(false);

  // Filters & Quick-Find
  const [teamQuickFind, setTeamQuickFind] = useState('');
  const [teamQuickOpen, setTeamQuickOpen] = useState(false);
  const teamQuickBoxRef = useRef<HTMLDivElement>(null);
  const [modSearch, setModSearch] = useState('');
  const [modVertical, setModVertical] = useState<MarketplaceVertical | 'all'>('all');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogVertical, setCatalogVertical] = useState<MarketplaceVertical | 'all'>('all');
  const [catalogStatus, setCatalogStatus] = useState<ListingStatus | 'all'>('all');
  const [adFilter, setAdFilter] = useState<AdStatus | 'all'>('pending_review');
  const [adSearch, setAdSearch] = useState('');
  const [kycFilter, setKycFilter] = useState<'pending' | 'all'>('pending');
  const [memberDirSearch, setMemberDirSearch] = useState('');

  // Team Notice Broadcast state
  const [noticeTarget, setNoticeTarget] = useState('ALL_SCOPED');
  const [noticeMemberFilter, setNoticeMemberFilter] = useState('');
  const [noticeType, setNoticeType] = useState<NotificationType>('listing_approved');
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [sendingNotice, setSendingNotice] = useState(false);

  const copyText = async (val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      showToast(`Copied ${label}`);
    } catch {
      showToast(`${label}: ${val}`);
    }
  };

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (teamQuickBoxRef.current && !teamQuickBoxRef.current.contains(e.target as Node)) {
        setTeamQuickOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const matchesCountryScope = (countryCode?: string) => {
    const cc = (countryCode || '').toUpperCase();
    if (countryScope !== 'ASSIGNED' && countryScope !== 'ALL') {
      return cc === countryScope;
    }
    if (assignedCountries.length > 0) {
      return assignedCountries.includes(cc);
    }
    return true;
  };

  const scopedPendingListings = useMemo(
    () => pendingModerationListings.filter((l) => matchesCountryScope(l.countryCode)),
    [pendingModerationListings, countryScope, assignedCountries]
  );

  const filteredPendingListings = useMemo(() => {
    const q = modSearch.trim().toLowerCase();
    return scopedPendingListings.filter((l) => {
      if (modVertical !== 'all' && l.vertical !== modVertical) return false;
      if (!q) return true;
      return `${l.title} ${l.sellerName} ${l.city} ${l.category} ${l.countryCode} ${l.id}`
        .toLowerCase()
        .includes(q);
    });
  }, [scopedPendingListings, modSearch, modVertical]);

  const scopedCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return adminAllListings.filter((l) => {
      if (!matchesCountryScope(l.countryCode)) return false;
      if (catalogVertical !== 'all' && l.vertical !== catalogVertical) return false;
      if (catalogStatus !== 'all' && l.status !== catalogStatus) return false;
      if (q) {
        const hay = `${l.title} ${l.sellerName} ${l.city} ${l.category} ${l.countryCode} ${l.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [adminAllListings, catalogSearch, catalogVertical, catalogStatus, countryScope, assignedCountries]);

  const scopedAllAds = useMemo(
    () =>
      adminAllAds.filter((a) => {
        if (a.countryCode === 'GLOBAL') {
          return isSuperAdmin || assignedCountries.length === 0;
        }
        return matchesCountryScope(a.countryCode);
      }),
    [adminAllAds, countryScope, assignedCountries, isSuperAdmin]
  );

  const scopedPendingAds = useMemo(
    () => scopedAllAds.filter((a) => a.status === 'pending_review'),
    [scopedAllAds]
  );

  const scopedAds = useMemo(() => {
    const q = adSearch.trim().toLowerCase();
    return scopedAllAds.filter((a) => {
      if (adFilter !== 'all' && a.status !== adFilter) return false;
      if (q) {
        const hay = `${a.title} ${a.sponsorName} ${a.tagline} ${a.targetCity || ''} ${a.countryCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedAllAds, adFilter, adSearch]);

  const scopedUsers = useMemo(
    () => adminAllUsers.filter((u) => matchesCountryScope(u.countryCode)),
    [adminAllUsers, countryScope, assignedCountries]
  );

  const filteredMemberDirectory = useMemo(() => {
    const q = memberDirSearch.trim().toLowerCase();
    if (!q) return scopedUsers.slice(0, 18);
    return scopedUsers
      .filter((u) => `${u.displayName} ${u.username || ''} ${u.city || ''} ${u.countryCode} ${u.uid}`.toLowerCase().includes(q))
      .slice(0, 24);
  }, [scopedUsers, memberDirSearch]);

  const scopedVerifications = useMemo(() => {
    return verificationRequests.filter((v) => {
      if (!matchesCountryScope(v.countryCode)) return false;
      if (kycFilter === 'pending') return v.status === 'pending';
      return true;
    });
  }, [verificationRequests, kycFilter, countryScope, assignedCountries]);

  const getOrderCountryCode = (order: EscrowOrder): string | undefined => {
    const listing = adminAllListings.find((l) => l.id === order.listingId);
    if (listing?.countryCode) return listing.countryCode;
    const seller = adminAllUsers.find((u) => u.uid === order.sellerId);
    if (seller?.countryCode) return seller.countryCode;
    const buyer = adminAllUsers.find((u) => u.uid === order.buyerId);
    return buyer?.countryCode;
  };

  const scopedDisputes = useMemo(() => {
    return adminAllOrders.filter((o) => {
      const relevant =
        o.disputeStatus === 'open' ||
        o.disputeStatus === 'under_review' ||
        o.escrowStatus === 'held_in_escrow';
      if (!relevant) return false;
      if (isSuperAdmin && assignedCountries.length === 0 && countryScope === 'ASSIGNED') {
        return true;
      }
      const orderCountry = getOrderCountryCode(o);
      if (!orderCountry) return assignedCountries.length === 0;
      return matchesCountryScope(orderCountry);
    });
  }, [adminAllOrders, adminAllListings, adminAllUsers, isSuperAdmin, assignedCountries, countryScope]);

  const openSupportCount = useMemo(
    () =>
      adminAllSupportTickets.filter(
        (tk) =>
          matchesCountryScope(tk.countryCode) &&
          (tk.status === 'open' || tk.status === 'in_progress' || tk.status === 'waiting_on_user')
      ).length +
      adminAllReports.filter(
        (r) =>
          matchesCountryScope(r.countryCode) &&
          (r.status === 'open' || r.status === 'under_review')
      ).length,
    [adminAllSupportTickets, adminAllReports, countryScope, assignedCountries]
  );

  const departmentMeta = useMemo(() => {
    const depId = isSuperAdmin
      ? 'super_admin'
      : currentAdminRecord?.teamDepartment || 'moderation';
    return ADMIN_TEAM_DEPARTMENTS.find((d) => d.id === depId) || ADMIN_TEAM_DEPARTMENTS[0];
  }, [isSuperAdmin, currentAdminRecord?.teamDepartment]);

  const activePermissions: AdminTeamPermission[] = useMemo(() => {
    if (isSuperAdmin) return ADMIN_TEAM_PERMISSIONS.map((p) => p.id);
    if (Array.isArray(currentAdminRecord?.permissions)) {
      return currentAdminRecord.permissions;
    }
    return departmentMeta.defaultPermissions;
  }, [isSuperAdmin, currentAdminRecord?.permissions, departmentMeta.defaultPermissions]);

  const teamEvalCountryCode = useMemo(() => {
    if (countryScope !== 'ASSIGNED' && countryScope !== 'ALL') return countryScope;
    if (assignedCountries.length === 1) return assignedCountries[0];
    return homeCountry.code || 'GLOBAL';
  }, [countryScope, assignedCountries, homeCountry.code]);

  const siteOnlineInScope = isFeatureEnabled('platform_online_status', {
    countryCode: teamEvalCountryCode,
  });

  const pausedControlsInScope = useMemo(
    () =>
      FEATURE_CATALOG.filter(
        (f) => !isFeatureEnabled(f.key, { countryCode: teamEvalCountryCode })
      ),
    [isFeatureEnabled, teamEvalCountryCode, featureToggleRules]
  );

  const ownAuditLogs = useMemo(() => {
    const myUid = realUser?.uid || user?.uid;
    if (!myUid) return [];
    if (isSuperAdmin) return adminAuditLogs.slice(0, 12);
    return adminAuditLogs.filter((l) => l.actorUid === myUid).slice(0, 12);
  }, [adminAuditLogs, isSuperAdmin, realUser?.uid, user?.uid]);

  const teamQuickListings = useMemo(() => {
    const q = teamQuickFind.trim().toLowerCase();
    if (!q) return [];
    return adminAllListings
      .filter(
        (l) =>
          matchesCountryScope(l.countryCode) &&
          `${l.title} ${l.category} ${l.city} ${l.sellerName}`.toLowerCase().includes(q)
      )
      .slice(0, 3);
  }, [teamQuickFind, adminAllListings, countryScope, assignedCountries]);

  const teamQuickMembers = useMemo(() => {
    const q = teamQuickFind.trim().toLowerCase();
    if (!q) return [];
    return scopedUsers
      .filter((u) =>
        `${u.displayName} ${u.city || ''} ${u.countryCode} ${u.uid}`.toLowerCase().includes(q)
      )
      .slice(0, 3);
  }, [teamQuickFind, scopedUsers]);

  if (!isTeamMember) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-10">
          <Users className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-4 font-display text-xl font-bold text-slate-900 dark:text-white">
            Admin Team Access Required
          </h2>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            This operational workspace is reserved for active Bikay Admin Team staff assigned by a Super Admin.
          </p>
        </div>
      </div>
    );
  }

  const handleModerateListing = async (listing: Listing, decision: ListingStatus) => {
    if (!hasTeamPermission('moderation') && !hasTeamPermission('catalog')) {
      showToast('Permission required: Listing Moderation or Catalog');
      return;
    }
    if (!matchesCountryScope(listing.countryCode)) {
      showToast(`Restricted: Listing belongs to ${listing.countryCode} outside your assigned countries.`);
      return;
    }
    setBusyId(listing.id);
    const note =
      noteById[listing.id]?.trim() ||
      (decision === 'active'
        ? 'Approved by Bikay Admin Team.'
        : 'Did not meet clarity or policy guidelines.');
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
          title: decision === 'active' ? 'Listing Approved & Live' : 'Listing Needs Update',
          body:
            decision === 'active'
              ? `"${listing.title.slice(0, 48)}" is now published.`
              : `"${listing.title.slice(0, 48)}": ${note.slice(0, 100)}`,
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
      showToast(`Listing marked ${decision.replace('_', ' ')}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleAiCheck = async (item: Listing) => {
    if (!hasTeamPermission('moderation') || !matchesCountryScope(item.countryCode)) {
      showToast('Not permitted to run AI check outside your assigned moderation scope.');
      return;
    }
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
        showToast('AI pre-check unavailable right now.');
        return;
      }
      const data = (await res.json()) as {
        policyPassed: boolean;
        clarityScore: number;
        qualitySummary: string;
        seoKeywords: string[];
        moderationNotes: string;
      };
      await updateDoc(doc(db, 'listings', item.id), {
        aiQualitySummary: data.qualitySummary.slice(0, 240),
        seoKeywords: (data.seoKeywords || []).slice(0, 8),
        moderationNote: `[AI Clarity ${data.clarityScore}/100 · ${data.policyPassed ? 'OK' : 'Flagged'}] ${data.moderationNotes}`.slice(0, 300),
        updatedAt: serverTimestamp(),
      });
      showToast(`AI Score: ${data.clarityScore}/100`);
    } catch {
      showToast('AI review error');
    } finally {
      setAiCheckingId(null);
    }
  };

  const handleBulkApprovePending = async () => {
    if (!hasTeamPermission('moderation')) {
      showToast('Permission required: Listing Moderation');
      return;
    }
    if (scopedPendingListings.length === 0) return;
    setBulkApproving(true);
    try {
      for (let i = 0; i < scopedPendingListings.length; i += 400) {
        const chunk = scopedPendingListings.slice(i, i + 400);
        const batch = writeBatch(db);
        chunk.forEach((item) => {
          batch.update(doc(db, 'listings', item.id), {
            status: 'active',
            moderationNote: 'Batch-approved by Bikay Operations Team.',
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      }
      await Promise.all(
        scopedPendingListings.slice(0, 50).map((item) =>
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
        targetId: `${scopedPendingListings.length}_listings`,
        summary: `Batch-approved ${scopedPendingListings.length} listing(s) in assigned scope`,
        countryCode: assignedCountries.length === 1 ? assignedCountries[0] : undefined,
      });
      showToast(`Approved ${scopedPendingListings.length} listing(s)`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'listings');
    } finally {
      setBulkApproving(false);
    }
  };

  const handleVerifyRequest = async (req: VerificationRequest, decision: 'approved' | 'rejected') => {
    if (!hasTeamPermission('users_kyc')) {
      showToast('Permission required: KYC & User Ticks');
      return;
    }
    if (!matchesCountryScope(req.countryCode)) {
      showToast(`Restricted: Member belongs to ${req.countryCode} outside your assigned countries.`);
      return;
    }
    const targetAdminRec = adminRecords.find((r) => r.uid === req.userId);
    if (!isSuperAdmin && targetAdminRec?.role === 'admin') {
      showToast('Protected: Only Super Admin can modify another Super Admin account.');
      return;
    }
    if (!isSuperAdmin && req.tickType && req.tickType.startsWith('team_')) {
      showToast('Protected: Only Super Admin can grant official staff/team ticks.');
      return;
    }

    setBusyId(`kyc_${req.id}`);
    const isPlan = req.requestKind === 'subscription_upgrade' && Boolean(req.requestedPlanId);
    try {
      await updateDoc(doc(db, 'verificationRequests', req.id), {
        status: decision,
        reviewNote:
          decision === 'approved'
            ? `Reviewed & approved by ${currentAdminRecord?.displayName || 'Admin Team'}.`
            : 'Declined by review team — please resubmit clearer details.',
        updatedAt: serverTimestamp(),
      });

      if (decision === 'approved') {
        const member = adminAllUsers.find((u) => u.uid === req.userId);
        const ticks = Array.isArray(member?.grantedTicks) ? [...member.grantedTicks] : [];
        const payload: Record<string, unknown> = {
          verificationStatus: 'verified',
          updatedAt: serverTimestamp(),
        };
        if (isPlan && req.requestedPlanId) {
          payload.subscriptionTier = req.requestedPlanId;
        } else {
          const tick = req.tickType || 'identity_tick';
          if (!ticks.includes(tick)) ticks.push(tick);
        }
        if (ticks.length > 0) payload.grantedTicks = ticks.slice(0, 16);
        await updateDoc(doc(db, 'usersPublic', req.userId), payload);
      }

      await createNotification({
        userId: req.userId,
        type: 'verification_update',
        title: decision === 'approved' ? 'Verification Approved' : 'Verification Needs Attention',
        body:
          decision === 'approved'
            ? 'Your verification request was approved by our Trust & KYC Team.'
            : 'Please review your verification submission in Profile.',
        linkTarget: 'profile',
      });
      void logAdminAction({
        action: 'kyc_decision',
        targetType: 'user',
        targetId: req.userId,
        summary: `${decision === 'approved' ? 'Approved' : 'Declined'} KYC/tick (${req.tickType || req.requestedPlanId || 'identity'}) for ${req.userName}`,
        countryCode: req.countryCode,
      });
      showToast(`KYC request ${decision}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `verificationRequests/${req.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleModerateAd = async (ad: Advertisement, nextStatus: AdStatus) => {
    if (!hasTeamPermission('ads')) {
      showToast('Permission required: Ad Review');
      return;
    }
    const allowedAdCountry =
      ad.countryCode === 'GLOBAL'
        ? isSuperAdmin || assignedCountries.length === 0
        : matchesCountryScope(ad.countryCode);
    if (!allowedAdCountry) {
      showToast(`Restricted: Ad targets ${ad.countryCode} outside your assigned countries.`);
      return;
    }

    setBusyId(`ad_${ad.id}`);
    const note = (adNoteById[ad.id] || '').trim().slice(0, 240);
    try {
      const payload: Record<string, unknown> = {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      };
      if (nextStatus === 'rejected') {
        payload.moderationNote = note || 'Ad copy or targeting did not pass team review.';
      } else if (nextStatus === 'active' && ad.moderationNote) {
        payload.moderationNote = deleteField();
      }
      await updateDoc(doc(db, 'advertisements', ad.id), payload);
      if (nextStatus === 'active' || nextStatus === 'rejected') {
        await createNotification({
          userId: ad.ownerId,
          type: nextStatus === 'active' ? 'listing_approved' : 'listing_rejected',
          title: nextStatus === 'active' ? 'Ad Campaign Approved' : 'Ad Campaign Declined',
          body:
            nextStatus === 'active'
              ? `"${ad.title.slice(0, 48)}" is now active.`
              : note || `"${ad.title.slice(0, 48)}" declined by review team.`,
          linkTarget: 'activity',
        });
      }
      void logAdminAction({
        action: 'moderate_ad',
        targetType: 'ad',
        targetId: ad.id,
        summary: `Set ad "${ad.title.slice(0, 48)}" to ${nextStatus}`,
        countryCode: ad.countryCode,
      });
      showToast(`Ad marked ${nextStatus.replace('_', ' ')}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `advertisements/${ad.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleBulkApproveScopedAds = async () => {
    if (!hasTeamPermission('ads')) {
      showToast('Permission required: Ad Review');
      return;
    }
    if (scopedPendingAds.length === 0) return;
    setBulkApprovingAds(true);
    try {
      for (let i = 0; i < scopedPendingAds.length; i += 400) {
        const chunk = scopedPendingAds.slice(i, i + 400);
        const batch = writeBatch(db);
        chunk.forEach((ad) => {
          batch.update(doc(db, 'advertisements', ad.id), {
            status: 'active',
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      }
      await Promise.all(
        scopedPendingAds.slice(0, 50).map((ad) =>
          createNotification({
            userId: ad.ownerId,
            type: 'listing_approved',
            title: 'Ad Campaign Approved',
            body: `"${ad.title.slice(0, 48)}" is now active on Bikay.`,
            linkTarget: 'activity',
          })
        )
      );
      void logAdminAction({
        action: 'moderate_ad',
        targetType: 'ad',
        targetId: `${scopedPendingAds.length}_ads`,
        summary: `Batch-approved ${scopedPendingAds.length} ad campaign(s)`,
      });
      showToast(`Approved ${scopedPendingAds.length} ad campaign(s)!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'advertisements');
    } finally {
      setBulkApprovingAds(false);
    }
  };

  const handleToggleListingBoost = async (item: Listing) => {
    if (!hasTeamPermission('ads')) {
      showToast('Permission required: Ad & Boost Review');
      return;
    }
    if (!matchesCountryScope(item.countryCode)) {
      showToast(`Restricted: Listing belongs to ${item.countryCode}.`);
      return;
    }
    setBusyId(`boost_${item.id}`);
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
        summary: `${currentlyBoosted ? 'Removed boost from' : 'Boosted'} "${item.title.slice(0, 48)}"`,
        countryCode: item.countryCode,
      });
      showToast(currentlyBoosted ? 'Boost removed' : 'Listing boosted (Featured 7d)!');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${item.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleResolveOrderDispute = async (order: EscrowOrder, nextStatus: 'released' | 'refunded') => {
    if (!hasTeamPermission('orders_disputes')) {
      showToast('Permission required: Escrow Disputes');
      return;
    }
    const orderCountry = getOrderCountryCode(order);
    if (orderCountry && !matchesCountryScope(orderCountry)) {
      showToast(`Restricted: Order belongs to ${orderCountry} outside your assigned countries.`);
      return;
    }
    setBusyId(`ord_${order.id}`);
    const note =
      (disputeNoteById[order.id] || '').trim().slice(0, 300) ||
      (nextStatus === 'refunded'
        ? 'Resolved by Operations Team in favor of buyer (escrow refunded).'
        : 'Resolved by Operations Team in favor of seller (payout released).');
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        escrowStatus: nextStatus,
        disputeStatus: nextStatus === 'refunded' ? 'resolved_buyer' : 'resolved_seller',
        disputeResolutionNote: note,
        updatedAt: serverTimestamp(),
      });
      await Promise.all([
        createNotification({
          userId: order.buyerId,
          type: 'dispute_update',
          title: 'Escrow Order Updated',
          body: `"${order.listingTitle.slice(0, 40)}" resolved (${nextStatus}).`,
          linkTarget: 'activity',
        }),
        createNotification({
          userId: order.sellerId,
          type: 'dispute_update',
          title: 'Escrow Order Updated',
          body: `"${order.listingTitle.slice(0, 40)}" resolved (${nextStatus}).`,
          linkTarget: 'activity',
        }),
      ]);
      void logAdminAction({
        action: 'resolve_dispute',
        targetType: 'order',
        targetId: order.id,
        summary: `Resolved dispute on order ${order.verificationCode} (${nextStatus})`,
        countryCode: orderCountry,
      });
      showToast(`Order ${order.verificationCode} finalized as ${nextStatus}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteListing = async (listingId: string) => {
    if (!hasTeamPermission('catalog') && !hasTeamPermission('moderation')) {
      showToast('Permission required: Catalog Curation or Moderation');
      return;
    }
    const found = adminAllListings.find((l) => l.id === listingId);
    if (found && !matchesCountryScope(found.countryCode)) {
      showToast(`Restricted: Listing belongs to ${found.countryCode} outside your assigned countries.`);
      return;
    }
    setBusyId(`del_${listingId}`);
    try {
      await deleteDoc(doc(db, 'listings', listingId));
      setConfirmDeleteListingId(null);
      void logAdminAction({
        action: 'delete_listing',
        targetType: 'listing',
        targetId: listingId,
        summary: `Deleted listing "${found?.title?.slice(0, 48) || listingId}"`,
        countryCode: found?.countryCode,
      });
      showToast('Listing removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `listings/${listingId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleSendTeamNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasTeamPermission('broadcast')) {
      showToast('Permission required: Member Notices');
      return;
    }
    const title = noticeTitle.trim();
    const body = noticeBody.trim();
    if (!title || !body) {
      showToast('Enter announcement title and message');
      return;
    }
    const targetIds =
      noticeTarget === 'ALL_SCOPED'
        ? scopedUsers.map((u) => u.uid)
        : scopedUsers.some((u) => u.uid === noticeTarget)
        ? [noticeTarget]
        : [];
    if (targetIds.length === 0) {
      showToast('No members in active market scope');
      return;
    }
    setSendingNotice(true);
    try {
      await Promise.all(
        targetIds.slice(0, 50).map((uid) =>
          createNotification({
            userId: uid,
            type: noticeType,
            title,
            body,
            linkTarget: 'explore',
          })
        )
      );
      void logAdminAction({
        action: 'team_notice',
        targetType: 'system',
        targetId: noticeTarget,
        summary: `Sent notice "${title.slice(0, 48)}" to ${Math.min(targetIds.length, 50)} member(s)`,
        countryCode: assignedCountries.length === 1 ? assignedCountries[0] : undefined,
      });
      setNoticeTitle('');
      setNoticeBody('');
      showToast(`Notice sent to ${Math.min(targetIds.length, 50)} member(s)`);
    } finally {
      setSendingNotice(false);
    }
  };

  const tabs: {
    id: TeamTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    perm?: AdminTeamPermission;
  }[] = [
    { id: 'triage', label: 'Shift Triage Home', icon: LayoutDashboard },
    {
      id: 'moderation',
      label: 'Moderation Queue',
      icon: ClipboardCheck,
      badge: scopedPendingListings.length,
      perm: 'moderation',
    },
    {
      id: 'support',
      label: 'Support & Abuse Reports',
      icon: LifeBuoy,
      badge: openSupportCount,
      perm: 'support',
    },
    {
      id: 'kyc',
      label: 'KYC & User Ticks',
      icon: UserCheck,
      badge: scopedVerifications.filter((v) => v.status === 'pending').length,
      perm: 'users_kyc',
    },
    {
      id: 'ads',
      label: 'Ad Review Queue',
      icon: Megaphone,
      badge: scopedPendingAds.length,
      perm: 'ads',
    },
    {
      id: 'catalog',
      label: 'Catalog Curation',
      icon: Package,
      badge: scopedCatalog.length,
      perm: 'catalog',
    },
    {
      id: 'feeds',
      label: 'Feed Importer & Claims',
      icon: Rss,
      badge: profileClaims.filter((c) => c.status === 'pending').length || undefined,
      perm: 'feed_import',
    },
    {
      id: 'disputes',
      label: 'Escrow Disputes',
      icon: Wallet,
      badge: scopedDisputes.filter((o) => o.disputeStatus === 'open' || o.disputeStatus === 'under_review').length,
      perm: 'orders_disputes',
    },
    {
      id: 'controls',
      label: 'Pages & Switches',
      icon: Sliders,
      badge: pausedControlsInScope.length > 0 ? pausedControlsInScope.length : undefined,
      perm: 'feature_controls',
    },
    {
      id: 'notices',
      label: 'Member Notices',
      icon: Bell,
      perm: 'broadcast',
    },
  ];

  const visibleTabs = tabs.filter((tb) => !tb.perm || hasTeamPermission(tb.perm));

  useEffect(() => {
    if (!visibleTabs.some((t) => t.id === activeTab)) {
      setActiveTab(visibleTabs[0]?.id || 'triage');
    }
  }, [activeTab, visibleTabs]);

  const scopeLabel =
    assignedCountries.length > 0
      ? assignedCountries.join(', ')
      : 'All Global Markets';

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 pb-24 sm:px-6 lg:px-8 space-y-6">
      {/* Team Operations Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider bk-primary-text">
              <Users className="h-4 w-4 bk-accent-text shrink-0" />
              <span>Bikay Admin Team Workspace · {departmentMeta.label}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              Team Operations Dashboard
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>
                Signed in as{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {currentAdminRecord?.displayName || realUser?.displayName || user?.displayName || realUser?.email || user?.email}
                </span>
              </span>
              {(realUser?.uid || user?.uid) && (
                <button
                  type="button"
                  onClick={() => void copyText(realUser?.uid || user?.uid || '', 'Your Admin UID')}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2 py-0.5 font-mono-tabular text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <KeyRound className="h-3 w-3" />
                  UID: {(realUser?.uid || user?.uid || '').slice(0, 10)}...
                  <Copy className="h-2.5 w-2.5" />
                </button>
              )}
              <span>
                · Country Scope:{' '}
                <span className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-200">
                  {scopeLabel}
                </span>
              </span>
              <span>
                · Queues ({activePermissions.length}/{ADMIN_TEAM_PERMISSIONS.length})
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {assignedCountries.length === 0 && (
              <select
                value={countryScope}
                onChange={(e) => setCountryScope(e.target.value)}
                aria-label="Filter operations country"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer min-h-[44px]"
              >
                <option value="ASSIGNED">All Markets (Global)</option>
                <option value={homeCountry.code}>
                  Current Market ({homeCountry.name})
                </option>
                {Array.from(new Set(adminAllListings.map((l) => l.countryCode))).map((cc) => (
                  <option key={cc} value={cc}>
                    {getWorldCountry(cc).name} ({cc})
                  </option>
                ))}
              </select>
            )}

            {hasTeamPermission('feature_controls') && (
              <button
                type="button"
                onClick={() => setActiveTab('controls')}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer transition-colors ${
                  siteOnlineInScope
                    ? 'border-emerald-300 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                    : 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-200'
                }`}
              >
                <Power className="h-3.5 w-3.5 shrink-0" />
                <span>{siteOnlineInScope ? 'Site Online' : 'Site Offline'}</span>
                {pausedControlsInScope.length > 0 && (
                  <span className="font-mono-tabular opacity-85">
                    · {pausedControlsInScope.length} OFF
                  </span>
                )}
              </button>
            )}

            {isSuperAdmin && onSwitchToSuperAdmin && (
              <button
                type="button"
                onClick={onSwitchToSuperAdmin}
                className="inline-flex items-center gap-1.5 rounded-xl bk-btn-primary px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                Open Super Admin Panel
              </button>
            )}
          </div>
        </div>

        {/* Team Quick-Find Bar */}
        <div ref={teamQuickBoxRef} className="relative mt-4">
          <div className="bk-inset flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 min-h-[42px]">
            <Search className="h-4 w-4 text-slate-400 shrink-0" />
            <input
              type="search"
              value={teamQuickFind}
              onFocus={() => setTeamQuickOpen(true)}
              onChange={(e) => {
                setTeamQuickFind(e.target.value);
                setTeamQuickOpen(true);
              }}
              placeholder="Quick-Find queue, listing, seller, city, or ticket..."
              aria-label="Team Quick-Find"
              className="w-full bg-transparent py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
            {teamQuickFind && (
              <button
                type="button"
                onClick={() => {
                  setTeamQuickFind('');
                  setTeamQuickOpen(false);
                }}
                className="text-xs font-medium text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {teamQuickOpen && teamQuickFind.trim().length > 0 && (
            <div className="bk-surface absolute left-0 right-0 top-full z-40 mt-2 max-h-[340px] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 p-2 shadow-xl space-y-2">
              {visibleTabs
                .filter((t) => t.label.toLowerCase().includes(teamQuickFind.trim().toLowerCase()))
                .map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={`tqf-${t.id}`}
                      type="button"
                      onClick={() => {
                        setActiveTab(t.id);
                        setTeamQuickFind('');
                        setTeamQuickOpen(false);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Icon className="h-4 w-4 bk-primary-text shrink-0" />
                        <span className="truncate">{t.label}</span>
                      </span>
                      {typeof t.badge === 'number' && t.badge > 0 && (
                        <span className="font-mono-tabular font-bold bk-accent-text">
                          {t.badge}
                        </span>
                      )}
                    </button>
                  );
                })}

              {teamQuickListings.length > 0 && hasTeamPermission('catalog') && (
                <div className="border-t border-slate-100 dark:border-slate-800 pt-1.5">
                  <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Matching Scoped Listings
                  </p>
                  {teamQuickListings.map((l) => (
                    <button
                      key={`tql-${l.id}`}
                      type="button"
                      onClick={() => {
                        setCatalogSearch(l.title.slice(0, 32));
                        setActiveTab('catalog');
                        setTeamQuickFind('');
                        setTeamQuickOpen(false);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <span className="truncate font-semibold">
                        {l.title} <span className="font-normal text-slate-500">· {l.city}</span>
                      </span>
                      <span className="text-[11px] font-semibold bk-primary-text shrink-0">
                        Open →
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {teamQuickMembers.length > 0 && (
                <div className="border-t border-slate-100 dark:border-slate-800 pt-1.5">
                  <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Matching Members
                  </p>
                  {teamQuickMembers.map((u) => (
                    <button
                      key={`tqm-${u.uid}`}
                      type="button"
                      onClick={() => {
                        if (hasTeamPermission('broadcast')) {
                          setNoticeTarget(u.uid);
                          setActiveTab('notices');
                        } else if (onViewProfile) {
                          onViewProfile({
                            userId: u.uid,
                            displayName: u.displayName,
                            verified: u.verificationStatus === 'verified',
                            countryCode: u.countryCode,
                          });
                        }
                        setTeamQuickFind('');
                        setTeamQuickOpen(false);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <span className="truncate font-semibold">
                        {u.displayName}{' '}
                        <span className="font-normal text-slate-500">· {u.city || u.countryCode}</span>
                      </span>
                      <span className="text-[11px] font-semibold bk-primary-text shrink-0">
                        View →
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Active Permissions Strip */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Active Team Permissions:
          </span>
          {activePermissions.map((p) => {
            const meta = ADMIN_TEAM_PERMISSIONS.find((item) => item.id === p);
            return (
              <span
                key={p}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bk-inset px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200"
              >
                {meta?.label || p}
              </span>
            );
          })}
        </div>
      </div>

      {/* Team Shift KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <button
          type="button"
          onClick={() => hasTeamPermission('moderation') && setActiveTab('moderation')}
          className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-4 bk-hover-accent transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Listings to Review</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold bk-accent-text">
            {scopedPendingListings.length}
          </p>
        </button>

        <button
          type="button"
          onClick={() => hasTeamPermission('support') && setActiveTab('support')}
          className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-4 bk-hover-primary transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Support &amp; Reports</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold bk-primary-text">
            {openSupportCount}
          </p>
        </button>

        <button
          type="button"
          onClick={() => hasTeamPermission('users_kyc') && setActiveTab('kyc')}
          className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-4 bk-hover-primary transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending KYC &amp; Ticks</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
            {verificationRequests.filter((v) => v.status === 'pending' && matchesCountryScope(v.countryCode)).length}
          </p>
        </button>

        <button
          type="button"
          onClick={() => hasTeamPermission('ads') && setActiveTab('ads')}
          className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-4 bk-hover-primary transition-colors cursor-pointer"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Pending Ads</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
            {scopedPendingAds.length}
          </p>
        </button>

        <button
          type="button"
          onClick={() => hasTeamPermission('orders_disputes') && setActiveTab('disputes')}
          className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-4 bk-hover-primary transition-colors cursor-pointer col-span-2 lg:col-span-1"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Open Disputes</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-amber-600 dark:text-amber-400">
            {scopedDisputes.filter((o) => o.disputeStatus === 'open' || o.disputeStatus === 'under_review').length}
          </p>
        </button>
      </div>

      {/* Mobile Horizontal Tabs */}
      <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto no-scrollbar rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-1.5">
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[44px] ${
                active
                  ? 'bk-active-primary'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
              {typeof tab.badge === 'number' && tab.badge > 0 && (
                <span className="font-mono-tabular text-xs font-bold">{tab.badge}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Desktop Sidebar Icons Menu + Operations Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <aside className="hidden lg:block lg:col-span-3 sticky top-20">
          <nav
            aria-label="Admin team navigation"
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-2 space-y-1"
          >
            {visibleTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer min-h-[42px] ${
                    active
                      ? 'bk-active-primary'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </span>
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
          </nav>
        </aside>

        <div className="lg:col-span-9 min-w-0 space-y-6">
          {/* TAB 1: SHIFT TRIAGE HOME */}
          {activeTab === 'triage' && (
            <section className="space-y-5">
              {/* Live Platform & Pages Status Strip */}
              <div
                className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
                  siteOnlineInScope
                    ? 'border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/40 dark:bg-emerald-950/15'
                    : 'border-rose-300 dark:border-rose-800 bg-rose-50/60 dark:bg-rose-950/25'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl shrink-0 ${
                      siteOnlineInScope
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                        : 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300'
                    }`}
                  >
                    <Power className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {siteOnlineInScope
                        ? `Platform Online (${teamEvalCountryCode})`
                        : `Platform Offline / Maintenance Mode (${teamEvalCountryCode})`}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {pausedControlsInScope.length === 0
                        ? `All ${FEATURE_CATALOG.length} pages, features, functions, tools & settings active`
                        : `${pausedControlsInScope.length} switch(es) OFF in ${teamEvalCountryCode}: ${pausedControlsInScope
                            .slice(0, 3)
                            .map((f) => f.label)
                            .join(', ')}${pausedControlsInScope.length > 3 ? '…' : ''}`}
                    </p>
                  </div>
                </div>
                {hasTeamPermission('feature_controls') && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('controls')}
                    className="bk-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
                  >
                    <Sliders className="h-3.5 w-3.5 shrink-0" />
                    Manage Switches →
                  </button>
                )}
              </div>

              {/* Instant Shift Triage Strip */}
              {((hasTeamPermission('moderation') && scopedPendingListings.length > 0) ||
                (hasTeamPermission('ads') && scopedPendingAds.length > 0)) && (
                <div className="rounded-2xl border bk-active-accent p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Instant Shift Triage
                    </p>
                    <p className="font-mono-tabular text-xs text-slate-600 dark:text-slate-300">
                      {scopedPendingListings.length} listings · {scopedPendingAds.length} ads ready for 1-click approval
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {hasTeamPermission('moderation') && scopedPendingListings.length > 0 && (
                      <button
                        type="button"
                        disabled={bulkApproving}
                        onClick={() => void handleBulkApprovePending()}
                        className="inline-flex items-center gap-1.5 rounded-xl bk-btn-primary px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap min-h-[44px]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve {scopedPendingListings.length} Listings
                      </button>
                    )}
                    {hasTeamPermission('ads') && scopedPendingAds.length > 0 && (
                      <button
                        type="button"
                        disabled={bulkApprovingAds}
                        onClick={() => void handleBulkApproveScopedAds()}
                        className="inline-flex items-center gap-1.5 rounded-xl bk-btn-accent px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap min-h-[44px]"
                      >
                        <Megaphone className="h-3.5 w-3.5" />
                        Approve {scopedPendingAds.length} Ads
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      Today&apos;s Operations Checklist (Sorted by Urgent Queue Count)
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {departmentMeta.description}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[...visibleTabs]
                    .filter((t) => t.id !== 'triage')
                    .sort((a, b) => (b.badge ?? 0) - (a.badge ?? 0))
                    .map((t) => {
                      const Icon = t.icon;
                      const count = t.badge ?? 0;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setActiveTab(t.id)}
                          className={`flex items-center justify-between gap-3 rounded-xl border p-4 text-left bk-hover-primary cursor-pointer transition-colors ${
                            count > 0 && t.id !== 'catalog'
                              ? 'border-amber-300/80 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/15'
                              : 'border-slate-200 dark:border-slate-800 bk-inset'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bk-primary-soft bk-primary-text">
                              <Icon className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                {t.label}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {count > 0 && t.id !== 'catalog' ? 'Needs shift attention' : 'Queue clean / Ready'}
                              </p>
                            </div>
                          </div>
                          {typeof t.badge === 'number' && (
                            <span
                              className={`font-mono-tabular text-base font-bold shrink-0 ${
                                count > 0 ? 'bk-accent-text' : 'text-slate-400'
                              }`}
                            >
                              {t.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                </div>

                {!isSuperAdmin && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-4 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <p className="inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                      <ShieldAlert className="h-4 w-4 bk-accent-text" />
                      Role Boundary &amp; Misuse Safeguards Active
                    </p>
                    <p>
                      You only have access to your assigned queues and country scope ({scopeLabel}). Member wallets, reserved usernames, team roster, global platform defaults, and system billing stay restricted to Super Admin, and every team action is recorded in the Audit Log.
                    </p>
                  </div>
                )}
              </div>

              {/* My Recent Shift Activity */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-6 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="inline-flex items-center gap-2 font-display text-base font-bold text-slate-900 dark:text-white">
                    <History className="h-4 w-4 bk-primary-text" />
                    Recent Logged Shift Activity ({ownAuditLogs.length})
                  </h3>
                  <span className="font-mono-tabular text-[11px] text-slate-400">
                    Real-time verified audit trail
                  </span>
                </div>
                {ownAuditLogs.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-5 text-center text-xs text-slate-500">
                    Actions you perform across moderation, KYC, ads, disputes, and notices appear here immediately.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {ownAuditLogs.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 dark:text-white truncate">
                            {entry.summary}
                          </p>
                          <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                            {entry.action.replace(/_/g, ' ')} · Target: {entry.targetId}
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
                )}
              </div>
            </section>
          )}

          {/* TAB 2: LISTING MODERATION QUEUE */}
          {activeTab === 'moderation' && hasTeamPermission('moderation') && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Moderation Queue ({filteredPendingListings.length})
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  {scopedPendingListings.length > 0 && (
                    <>
                      <select
                        value={modVertical}
                        onChange={(e) => setModVertical(e.target.value as MarketplaceVertical | 'all')}
                        aria-label="Filter moderation queue by vertical"
                        className="rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs font-semibold cursor-pointer"
                      >
                        <option value="all">All Verticals</option>
                        <option value="products">Products</option>
                        <option value="real_estate">Real Estate</option>
                        <option value="auto">Auto</option>
                      </select>
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                        <input
                          type="search"
                          value={modSearch}
                          onChange={(e) => setModSearch(e.target.value)}
                          placeholder="Filter queue..."
                          className="rounded-xl border border-slate-300 dark:border-slate-700 bk-surface pl-8 pr-3 py-2 text-xs"
                        />
                      </div>
                    </>
                  )}
                  {scopedPendingListings.length > 0 && (
                    <button
                      type="button"
                      disabled={bulkApproving}
                      onClick={() => void handleBulkApprovePending()}
                      className="inline-flex items-center gap-1.5 rounded-xl bk-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer"
                    >
                      {bulkApproving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      Approve All Pending ({scopedPendingListings.length})
                    </button>
                  )}
                </div>
              </div>

              {filteredPendingListings.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-10 text-center">
                  <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-500" />
                  <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                    Queue is clean in your market scope
                  </p>
                </div>
              ) : (
                filteredPendingListings.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-5 space-y-4"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row">
                      <div className="h-28 w-full sm:w-40 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 shrink-0">
                        <ListingVisual
                          imageUrls={item.imageUrls}
                          title={item.title}
                          category={item.category}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold uppercase tracking-wide bk-primary-text">
                            {item.vertical.replace('_', ' ')} · {item.category}
                          </span>
                          <span className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white">
                            {formatCurrency(item.price, item.currency, currency)}
                          </span>
                        </div>
                        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                          {item.title}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                          {item.description}
                        </p>
                        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 bk-accent-text" />
                            {item.city}, {item.state} ({item.countryCode}) · Seller: {item.sellerName}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyText(item.id, 'Listing ID')}
                            className="inline-flex items-center gap-1 font-mono-tabular text-[11px] hover:underline cursor-pointer"
                          >
                            <Copy className="h-3 w-3" />
                            ID: {item.id.slice(0, 10)}...
                          </button>
                        </p>
                        {item.aiQualitySummary && (
                          <p className="text-xs text-emerald-700 dark:text-emerald-300">
                            AI Summary: {item.aiQualitySummary}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {TEAM_POLICY_MACROS.map((macro) => (
                        <button
                          key={macro}
                          type="button"
                          onClick={() => setNoteById((prev) => ({ ...prev, [item.id]: macro }))}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 bk-inset px-2.5 py-1 text-[11px] text-slate-600 dark:text-slate-300 bk-hover-primary cursor-pointer"
                        >
                          {macro}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                      <input
                        type="text"
                        value={noteById[item.id] ?? ''}
                        onChange={(e) => setNoteById((prev) => ({ ...prev, [item.id]: e.target.value }))}
                        placeholder="Optional moderation note..."
                        className="flex-1 min-w-[200px] rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs"
                      />
                      {onSelectListing && (
                        <button
                          type="button"
                          onClick={() => onSelectListing(item)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={aiCheckingId === item.id}
                        onClick={() => void handleAiCheck(item)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {aiCheckingId === item.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5 bk-accent-text" />
                        )}
                        AI Check
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleModerateListing(item, 'rejected')}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-300 dark:border-red-800 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleModerateListing(item, 'active')}
                        className="inline-flex items-center gap-1 rounded-xl bk-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve Live
                      </button>
                    </div>
                  </div>
                ))
              )}
            </section>
          )}

          {/* TAB 3: SUPPORT TICKETS & ABUSE REPORTS */}
          {activeTab === 'support' && hasTeamPermission('support') && (
            <AdminSupportReportsTab
              onSelectListing={onSelectListing}
              onViewProfile={onViewProfile}
              restrictCountries={!isSuperAdmin && assignedCountries.length > 0 ? assignedCountries : undefined}
            />
          )}

          {/* TAB 4: KYC & USER TICKS */}
          {activeTab === 'kyc' && hasTeamPermission('users_kyc') && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  KYC &amp; Tick Applications ({scopedVerifications.length})
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setKycFilter('pending')}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      kycFilter === 'pending'
                        ? 'bk-active-primary'
                        : 'border border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    Pending Only
                  </button>
                  <button
                    type="button"
                    onClick={() => setKycFilter('all')}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      kycFilter === 'all'
                        ? 'bk-active-primary'
                        : 'border border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    All History
                  </button>
                </div>
              </div>

              {scopedVerifications.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-10 text-center text-sm text-slate-500">
                  No KYC or tick applications matching filter.
                </div>
              ) : (
                <div className="space-y-3">
                  {scopedVerifications.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-5 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold text-slate-900 dark:text-white">
                            {req.userName} ({req.countryCode})
                          </p>
                          <button
                            type="button"
                            onClick={() => void copyText(req.userId, 'Member UID')}
                            className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-slate-500 hover:underline cursor-pointer"
                          >
                            <Copy className="h-3 w-3" />
                            UID: {req.userId.slice(0, 12)}...
                          </button>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {req.requestKind === 'subscription_upgrade'
                            ? `Plan Upgrade Request: ${req.requestedPlanId}`
                            : `Tick Request: ${req.tickType || 'identity_tick'} · ${req.documentType}`}
                        </p>
                        {(req.documentLast4 || req.reviewNote) && (
                          <p className="text-xs text-slate-600 dark:text-slate-300">
                            {req.documentLast4 ? `ID ends in ${req.documentLast4}` : ''}
                            {req.documentLast4 && req.reviewNote ? ' · ' : ''}
                            {req.reviewNote || ''}
                          </p>
                        )}
                      </div>
                      {req.status === 'pending' ? (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={busyId === `kyc_${req.id}`}
                            onClick={() => void handleVerifyRequest(req, 'rejected')}
                            className="rounded-xl border border-red-300 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            Decline
                          </button>
                          <button
                            type="button"
                            disabled={busyId === `kyc_${req.id}`}
                            onClick={() => void handleVerifyRequest(req, 'approved')}
                            className="rounded-xl bk-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer"
                          >
                            Approve Tick
                          </button>
                        </div>
                      ) : (
                        <span className="font-mono-tabular text-xs font-semibold uppercase text-slate-500">
                          {req.status}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Quick Member Directory inside Team View */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Verified &amp; Registered Members ({scopedUsers.length})
                  </h3>
                  <div className="relative w-full sm:w-64">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="search"
                      value={memberDirSearch}
                      onChange={(e) => setMemberDirSearch(e.target.value)}
                      placeholder="Search name, @handle, UID, city..."
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset pl-8 pr-3 py-1.5 text-xs"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {filteredMemberDirectory.map((u: UserPublic) => (
                    <div
                      key={u.uid}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="inline-flex items-center gap-1.5 truncate text-xs font-semibold text-slate-900 dark:text-white">
                          {u.displayName}
                          <VerificationTicksBadge
                            grantedTicks={u.grantedTicks}
                            legacyVerified={u.verificationStatus === 'verified'}
                            teamRoleTitle={u.teamRoleTitle}
                            subscriptionTier={u.subscriptionTier}
                            compact
                          />
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                          <span>
                            {u.username ? `@${u.username} · ` : ''}
                            {u.city}, {u.countryCode} · Tier: {u.subscriptionTier || 'free'}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyText(u.uid, 'User UID')}
                            className="inline-flex items-center gap-0.5 font-mono-tabular hover:underline cursor-pointer"
                          >
                            · {u.uid.slice(0, 8)}...
                            <Copy className="h-2.5 w-2.5" />
                          </button>
                        </p>
                      </div>
                      {onViewProfile && (
                        <button
                          type="button"
                          onClick={() =>
                            onViewProfile({
                              userId: u.uid,
                              displayName: u.displayName,
                              verified: u.verificationStatus === 'verified',
                              countryCode: u.countryCode,
                            })
                          }
                          className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                        >
                          Profile
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* TAB 5: AD CAMPAIGNS REVIEW */}
          {activeTab === 'ads' && hasTeamPermission('ads') && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Sponsored Ad Campaigns Review ({scopedAds.length})
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Review headlines, banners, placement &amp; metrics across your assigned markets.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {scopedPendingAds.length > 0 && (
                    <button
                      type="button"
                      disabled={bulkApprovingAds}
                      onClick={() => void handleBulkApproveScopedAds()}
                      className="inline-flex items-center gap-1.5 rounded-xl bk-btn-primary px-3.5 py-2 text-xs font-semibold cursor-pointer"
                    >
                      {bulkApprovingAds ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      Approve All Pending ({scopedPendingAds.length})
                    </button>
                  )}
                  {onOpenCreateAd && (
                    <button
                      type="button"
                      onClick={() => onOpenCreateAd()}
                      className="inline-flex items-center gap-1.5 rounded-xl bk-btn-accent px-3.5 py-2 text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      New Ad Campaign
                    </button>
                  )}
                </div>
              </div>

              {/* Quick Status Filter Pills + Search */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {[
                    { id: 'pending_review' as const, label: 'Pending Review', count: scopedPendingAds.length },
                    { id: 'active' as const, label: 'Live Active', count: scopedAllAds.filter((a) => a.status === 'active').length },
                    { id: 'paused' as const, label: 'Paused', count: scopedAllAds.filter((a) => a.status === 'paused').length },
                    { id: 'rejected' as const, label: 'Rejected', count: scopedAllAds.filter((a) => a.status === 'rejected').length },
                    { id: 'all' as const, label: 'All', count: scopedAllAds.length },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setAdFilter(tab.id)}
                      className={`border px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[38px] ${
                        adFilter === tab.id
                          ? 'bk-btn-primary border-transparent'
                          : 'bk-surface border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {tab.label} <span className="font-mono-tabular opacity-80">({tab.count})</span>
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="search"
                    value={adSearch}
                    onChange={(e) => setAdSearch(e.target.value)}
                    placeholder="Search campaign title, sponsor, city..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-surface pl-9 pr-3 py-2 text-xs sm:text-sm"
                  />
                </div>
              </div>

              {scopedAds.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-10 text-center text-sm text-slate-500">
                  No ad campaigns match this filter.
                </div>
              ) : (
                scopedAds.map((ad) => {
                  const stats = adMetrics[ad.id] || { impressions: 0, clicks: 0 };
                  const ctr =
                    stats.impressions > 0
                      ? ((stats.clicks / stats.impressions) * 100).toFixed(1)
                      : '0.0';
                  return (
                    <div
                      key={ad.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          {ad.imageUrl && (
                            <img
                              src={ad.imageUrl}
                              alt={ad.title}
                              referrerPolicy="no-referrer"
                              className="h-16 w-20 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                            />
                          )}
                          <div className="space-y-1 min-w-0 flex-1">
                            <p className="font-mono-tabular text-xs font-semibold bk-accent-text">
                              {ad.sponsorName} · {(ad.adFormat || 'picture').replace('_', ' ')} ·{' '}
                              {ad.placement.replace('_', ' ')} · {ad.countryCode}
                              {ad.targetCity ? ` (${ad.targetCity})` : ''}
                            </p>
                            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                              {ad.title}
                            </h3>
                            <p className="text-xs text-slate-600 dark:text-slate-300">{ad.tagline}</p>
                            <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                              {stats.impressions.toLocaleString()} views · {stats.clicks.toLocaleString()} clicks ({ctr}% CTR)
                              {typeof ad.dailyBudgetUsd === 'number' && ad.dailyBudgetUsd > 0
                                ? ` · $${ad.dailyBudgetUsd}/day`
                                : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <span className="font-mono-tabular text-xs font-semibold uppercase text-slate-500">
                            {ad.status.replace('_', ' ')}
                          </span>
                          {onPreviewInterstitialAd && (
                            <button
                              type="button"
                              onClick={() => onPreviewInterstitialAd(ad)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Preview
                            </button>
                          )}
                          {onOpenCreateAd && (
                            <button
                              type="button"
                              onClick={() => onOpenCreateAd(undefined, ad)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </button>
                          )}
                        </div>
                      </div>

                      {ad.status === 'pending_review' && (
                        <div className="flex flex-wrap gap-1.5">
                          {TEAM_AD_MACROS.map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() =>
                                setAdNoteById((prev) => ({ ...prev, [ad.id]: preset }))
                              }
                              className="rounded-lg border border-slate-200 dark:border-slate-700 bk-inset px-2.5 py-1 text-[11px] text-slate-600 dark:text-slate-300 bk-hover-primary cursor-pointer"
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <input
                          type="text"
                          value={adNoteById[ad.id] ?? ''}
                          onChange={(e) => setAdNoteById((prev) => ({ ...prev, [ad.id]: e.target.value }))}
                          placeholder="Optional review note..."
                          className="flex-1 min-w-[200px] rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs"
                        />
                        <button
                          type="button"
                          disabled={busyId === `ad_${ad.id}`}
                          onClick={() => void handleModerateAd(ad, 'rejected')}
                          className="rounded-xl border border-red-300 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          disabled={busyId === `ad_${ad.id}`}
                          onClick={() => void handleModerateAd(ad, 'paused')}
                          className="rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer"
                        >
                          Pause
                        </button>
                        <button
                          type="button"
                          disabled={busyId === `ad_${ad.id}`}
                          onClick={() => void handleModerateAd(ad, 'active')}
                          className="rounded-xl bk-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer"
                        >
                          {ad.status === 'active' ? 'Live' : 'Approve Live'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </section>
          )}

          {/* TAB 6: CATALOG CURATION */}
          {activeTab === 'catalog' && hasTeamPermission('catalog') && (
            <section className="space-y-4">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 min-h-[40px] flex-1 min-w-[200px]">
                  <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <input
                    type="search"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Search title, seller, city, or listing ID..."
                    className="w-full bg-transparent px-2 py-1.5 text-xs focus:outline-none"
                  />
                </div>
                <select
                  value={catalogVertical}
                  onChange={(e) => setCatalogVertical(e.target.value as MarketplaceVertical | 'all')}
                  aria-label="Filter catalog by vertical"
                  className="rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
                >
                  <option value="all">All Verticals</option>
                  <option value="products">Products</option>
                  <option value="real_estate">Real Estate</option>
                  <option value="auto">Auto</option>
                </select>
                <select
                  value={catalogStatus}
                  onChange={(e) => setCatalogStatus(e.target.value as ListingStatus | 'all')}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="pending_verification">Pending</option>
                  <option value="rejected">Rejected</option>
                  <option value="sold">Sold</option>
                </select>
                <button
                  type="button"
                  disabled={seedingCatalog}
                  onClick={async () => {
                    setSeedingCatalog(true);
                    try {
                      await seedCatalogToFirestore();
                    } finally {
                      setSeedingCatalog(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[40px]"
                >
                  {seedingCatalog ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Database className="h-3.5 w-3.5" />}
                  Sync {homeCountry.code} Samples
                </button>
              </div>

              <div className="space-y-2.5">
                {scopedCatalog.slice(0, 40).map((item) => {
                  const boosted = Boolean(item.boostTier && item.boostTier !== 'none');
                  return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-4"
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
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {item.title}
                        </p>
                        <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                          <span>
                            {formatCurrency(item.price, item.currency, currency)} · {item.city} ({item.countryCode}) ·{' '}
                            <span className="uppercase">{item.status}</span>
                            {boosted ? ` · ${item.boostTier?.replace(/_/g, ' ')}` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyText(item.id, 'Listing ID')}
                            className="inline-flex items-center gap-0.5 hover:underline cursor-pointer"
                          >
                            · {item.id.slice(0, 8)}...
                            <Copy className="h-2.5 w-2.5" />
                          </button>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {onSelectListing && (
                        <button
                          type="button"
                          onClick={() => onSelectListing(item)}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          View
                        </button>
                      )}
                      {hasTeamPermission('ads') && (
                        <button
                          type="button"
                          disabled={busyId === `boost_${item.id}`}
                          onClick={() => void handleToggleListingBoost(item)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                            boosted
                              ? 'bk-active-accent'
                              : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <Flame className="h-3 w-3 bk-accent-text" />
                          {boosted ? 'Unboost' : 'Boost 7d'}
                        </button>
                      )}
                      {hasTeamPermission('ads') && onOpenCreateAd && (
                        <button
                          type="button"
                          onClick={() => onOpenCreateAd(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold bk-accent-text hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Megaphone className="h-3 w-3" />
                          Ad
                        </button>
                      )}
                      {item.status !== 'active' && (
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handleModerateListing(item, 'active')}
                          className="rounded-lg bk-btn-primary px-3 py-1.5 text-xs font-semibold cursor-pointer"
                        >
                          Publish
                        </button>
                      )}
                      {confirmDeleteListingId === item.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busyId === `del_${item.id}`}
                            onClick={() => void handleDeleteListing(item.id)}
                            className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
                          >
                            {busyId === `del_${item.id}` ? 'Deleting...' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteListingId(null)}
                            className="rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-1.5 text-xs cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteListingId(item.id)}
                          aria-label={`Delete ${item.title}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 dark:border-red-900 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* TAB: FEED IMPORTER & CLAIMS */}
          {activeTab === 'feeds' && hasTeamPermission('feed_import') && (
            <section>
              <AdminFeedSyndicationTab
                onViewProfile={onViewProfile}
                restrictCountries={!isSuperAdmin && assignedCountries.length > 0 ? assignedCountries : undefined}
              />
            </section>
          )}

          {/* TAB 7: ESCROW DISPUTES */}
          {activeTab === 'disputes' && hasTeamPermission('orders_disputes') && (
            <section className="space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Escrow Holds &amp; Disputes ({scopedDisputes.length})
              </h2>
              {scopedDisputes.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-10 text-center text-sm text-slate-500">
                  No open disputes or escrow holds right now.
                </div>
              ) : (
                scopedDisputes.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-mono-tabular text-xs font-semibold bk-accent-text flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void copyText(ord.verificationCode, 'Order Verification Code')}
                            className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                          >
                            Code: {ord.verificationCode}
                            <Copy className="h-3 w-3" />
                          </button>
                          <span>
                            · Status: {ord.escrowStatus.replace('_', ' ')}
                            {ord.disputeStatus && ord.disputeStatus !== 'none'
                              ? ` · Dispute: ${ord.disputeStatus}`
                              : ''}
                          </span>
                        </p>
                        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                          {ord.listingTitle}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Buyer: {ord.buyerName} · Seller: {ord.sellerName}
                        </p>
                        {ord.disputeReason && (
                          <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                            Dispute Reason: {ord.disputeReason}
                          </p>
                        )}
                      </div>
                      <span className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white">
                        {formatCurrency(ord.totalAmount, ord.currency, currency)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <input
                        type="text"
                        value={disputeNoteById[ord.id] ?? ''}
                        onChange={(e) =>
                          setDisputeNoteById((prev) => ({ ...prev, [ord.id]: e.target.value }))
                        }
                        placeholder="Resolution note for buyer & seller..."
                        className="flex-1 min-w-[200px] rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs"
                      />
                      <button
                        type="button"
                        disabled={busyId === `ord_${ord.id}`}
                        onClick={() => void handleResolveOrderDispute(ord, 'refunded')}
                        className="rounded-xl border border-red-300 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        Refund Buyer
                      </button>
                      <button
                        type="button"
                        disabled={busyId === `ord_${ord.id}`}
                        onClick={() => void handleResolveOrderDispute(ord, 'released')}
                        className="rounded-xl bk-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer"
                      >
                        Release to Seller
                      </button>
                    </div>
                  </div>
                ))
              )}
            </section>
          )}

          {/* TAB: SCOPED PAGES, ONLINE/OFFLINE & FEATURE SWITCHES */}
          {activeTab === 'controls' && hasTeamPermission('feature_controls') && (
            <AdminCountryControlsTab workspaceMode="team" />
          )}

          {/* TAB 8: MEMBER NOTICES */}
          {activeTab === 'notices' && hasTeamPermission('broadcast') && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Send Market Notice ({scopedUsers.length} members in scope)
                </h2>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    {
                      label: 'Verification Reminder',
                      type: 'verification_update' as NotificationType,
                      title: 'Complete Profile Verification',
                      body: 'Verify your identity in Profile > KYC, Ticks & Plans to unlock priority trust badges and higher limits.',
                    },
                    {
                      label: 'Escrow Safety Tip',
                      type: 'order_update' as NotificationType,
                      title: 'Protected Escrow Trading Tip',
                      body: 'Always complete orders inside Bikay Escrow so funds stay protected until verified handoff.',
                    },
                  ].map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => {
                        setNoticeType(tpl.type);
                        setNoticeTitle(tpl.title);
                        setNoticeBody(tpl.body);
                      }}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              </div>
              <form onSubmit={(e) => void handleSendTeamNotice(e)} className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Audience
                      </label>
                      <input
                        type="search"
                        value={noticeMemberFilter}
                        onChange={(e) => setNoticeMemberFilter(e.target.value)}
                        placeholder="Filter member..."
                        className="w-36 rounded-lg border border-slate-300 dark:border-slate-700 bk-inset px-2 py-0.5 text-[11px]"
                      />
                    </div>
                    <select
                      value={noticeTarget}
                      onChange={(e) => setNoticeTarget(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs"
                    >
                      <option value="ALL_SCOPED">All Members in Scope ({scopedUsers.length})</option>
                      {scopedUsers
                        .filter((u) => {
                          const q = noticeMemberFilter.trim().toLowerCase();
                          if (!q) return true;
                          return `${u.displayName} ${u.username || ''} ${u.uid}`
                            .toLowerCase()
                            .includes(q);
                        })
                        .slice(0, 60)
                        .map((u) => (
                          <option key={u.uid} value={u.uid}>
                            {u.displayName} ({u.countryCode}) — {u.uid.slice(0, 8)}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Notice Category
                    </label>
                    <select
                      value={noticeType}
                      onChange={(e) => setNoticeType(e.target.value as NotificationType)}
                      className="mt-2 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs"
                    >
                      <option value="listing_approved">Marketplace Announcement</option>
                      <option value="verification_update">Verification &amp; Policy Notice</option>
                      <option value="order_update">Escrow &amp; Safety Reminder</option>
                    </select>
                  </div>
                </div>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={noticeTitle}
                  onChange={(e) => setNoticeTitle(e.target.value)}
                  placeholder="Announcement title"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2.5 text-sm"
                />
                <div>
                  <textarea
                    required
                    rows={3}
                    maxLength={240}
                    value={noticeBody}
                    onChange={(e) => setNoticeBody(e.target.value)}
                    placeholder="Write clear message for members..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2.5 text-sm"
                  />
                  <p className="mt-1 text-right font-mono-tabular text-[11px] text-slate-400">
                    {noticeBody.length}/240 characters
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={sendingNotice}
                  className="inline-flex items-center gap-2 rounded-xl bk-btn-primary px-5 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  {sendingNotice ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />}
                  Send Notice
                </button>
              </form>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
