import React, { useMemo, useState } from 'react';
import {
  Award,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Globe,
  LayoutDashboard,
  LifeBuoy,
  Loader2,
  MapPin,
  Megaphone,
  Package,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { deleteDoc, deleteField, doc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatCurrency } from '../data/localization';
import { getWorldCountry } from '../data/worldLocations';
import { useBikay } from '../context/BikayContext';
import {
  ADMIN_TEAM_DEPARTMENTS,
  ADMIN_TEAM_PERMISSIONS,
  type AdStatus,
  type AdminTeamPermission,
  type Advertisement,
  type EscrowOrder,
  type Listing,
  type ListingStatus,
  type NotificationType,
  type UserPublic,
  type VerificationRequest,
} from '../types/marketplace';
import { AdminSupportReportsTab } from './AdminSupportReportsTab';
import { VerificationTicksBadge } from './VerificationTicksBadge';

type TeamTab =
  | 'triage'
  | 'moderation'
  | 'support'
  | 'kyc'
  | 'ads'
  | 'catalog'
  | 'disputes'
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
}

const TEAM_POLICY_MACROS = [
  'Approved: verified photos, pricing & clear description.',
  'Please upload sharper photos showing actual item condition.',
  'Incomplete specification details — please update and resubmit.',
  'Duplicate classified submission removed.',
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
}) => {
  const {
    user,
    isTeamMember,
    isSuperAdmin,
    currentAdminRecord,
    hasTeamPermission,
    homeCountry,
    pendingModerationListings,
    adminAllListings,
    adminAllUsers,
    adminAllOrders,
    adminAllAds,
    adminAllReports,
    adminAllSupportTickets,
    verificationRequests,
    currency,
    createNotification,
    seedCatalogToFirestore,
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
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [adNoteById, setAdNoteById] = useState<Record<string, string>>({});
  const [disputeNoteById, setDisputeNoteById] = useState<Record<string, string>>({});
  const [aiCheckingId, setAiCheckingId] = useState<string | null>(null);
  const [bulkApproving, setBulkApproving] = useState(false);
  const [seedingCatalog, setSeedingCatalog] = useState(false);

  // Filters
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogStatus, setCatalogStatus] = useState<ListingStatus | 'all'>('all');
  const [adFilter, setAdFilter] = useState<AdStatus | 'all'>('pending_review');
  const [kycFilter, setKycFilter] = useState<'pending' | 'all'>('pending');

  // Team Notice Broadcast state
  const [noticeTarget, setNoticeTarget] = useState('ALL_SCOPED');
  const [noticeType, setNoticeType] = useState<NotificationType>('listing_approved');
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');
  const [sendingNotice, setSendingNotice] = useState(false);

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

  const scopedCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return adminAllListings.filter((l) => {
      if (!matchesCountryScope(l.countryCode)) return false;
      if (catalogStatus !== 'all' && l.status !== catalogStatus) return false;
      if (q) {
        const hay = `${l.title} ${l.sellerName} ${l.city} ${l.category} ${l.countryCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [adminAllListings, catalogSearch, catalogStatus, countryScope, assignedCountries]);

  const scopedAds = useMemo(() => {
    return adminAllAds.filter((a) => {
      if (!matchesCountryScope(a.countryCode) && a.countryCode !== 'GLOBAL') return false;
      if (adFilter !== 'all' && a.status !== adFilter) return false;
      return true;
    });
  }, [adminAllAds, adFilter, countryScope, assignedCountries]);

  const scopedUsers = useMemo(
    () => adminAllUsers.filter((u) => matchesCountryScope(u.countryCode)),
    [adminAllUsers, countryScope, assignedCountries]
  );

  const scopedVerifications = useMemo(() => {
    return verificationRequests.filter((v) => {
      if (!matchesCountryScope(v.countryCode)) return false;
      if (kycFilter === 'pending') return v.status === 'pending';
      return true;
    });
  }, [verificationRequests, kycFilter, countryScope, assignedCountries]);

  const scopedDisputes = useMemo(() => {
    return adminAllOrders.filter(
      (o) =>
        o.disputeStatus === 'open' ||
        o.disputeStatus === 'under_review' ||
        o.escrowStatus === 'held_in_escrow'
    );
  }, [adminAllOrders]);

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
    if (Array.isArray(currentAdminRecord?.permissions) && currentAdminRecord.permissions.length > 0) {
      return currentAdminRecord.permissions;
    }
    return departmentMeta.defaultPermissions;
  }, [isSuperAdmin, currentAdminRecord?.permissions, departmentMeta.defaultPermissions]);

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
      showToast(`Listing marked ${decision.replace('_', ' ')}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `listings/${listing.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleAiCheck = async (item: Listing) => {
    setAiCheckingId(item.id);
    try {
      const res = await fetch('/api/ai/verify-listing', {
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
    if (scopedPendingListings.length === 0) return;
    setBulkApproving(true);
    try {
      const batch = writeBatch(db);
      scopedPendingListings.forEach((item) => {
        batch.update(doc(db, 'listings', item.id), {
          status: 'active',
          moderationNote: 'Batch-approved by Bikay Operations Team.',
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      await Promise.all(
        scopedPendingListings.map((item) =>
          createNotification({
            userId: item.sellerId,
            type: 'listing_approved',
            title: 'Listing Verified & Live',
            body: `"${item.title.slice(0, 48)}" is now live on Bikay.`,
            linkTarget: 'activity',
          })
        )
      );
      showToast(`Approved ${scopedPendingListings.length} listing(s)`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'listings');
    } finally {
      setBulkApproving(false);
    }
  };

  const handleVerifyRequest = async (req: VerificationRequest, decision: 'approved' | 'rejected') => {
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
      showToast(`KYC request ${decision}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `verificationRequests/${req.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleModerateAd = async (ad: Advertisement, nextStatus: AdStatus) => {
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
      showToast(`Ad marked ${nextStatus.replace('_', ' ')}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `advertisements/${ad.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleResolveOrderDispute = async (order: EscrowOrder, nextStatus: 'released' | 'refunded') => {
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
      showToast(`Order ${order.verificationCode} finalized as ${nextStatus}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteListing = async (listingId: string) => {
    setBusyId(`del_${listingId}`);
    try {
      await deleteDoc(doc(db, 'listings', listingId));
      showToast('Listing removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `listings/${listingId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleSendTeamNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = noticeTitle.trim();
    const body = noticeBody.trim();
    if (!title || !body) {
      showToast('Enter announcement title and message');
      return;
    }
    const targetIds =
      noticeTarget === 'ALL_SCOPED' ? scopedUsers.map((u) => u.uid) : [noticeTarget];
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
      badge: adminAllAds.filter((a) => a.status === 'pending_review').length,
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
      id: 'disputes',
      label: 'Escrow Disputes',
      icon: Wallet,
      badge: scopedDisputes.filter((o) => o.disputeStatus === 'open' || o.disputeStatus === 'under_review').length,
      perm: 'orders_disputes',
    },
    {
      id: 'notices',
      label: 'Member Notices',
      icon: Bell,
      perm: 'broadcast',
    },
  ];

  const visibleTabs = tabs.filter((tb) => !tb.perm || hasTeamPermission(tb.perm));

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
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Signed in as{' '}
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {currentAdminRecord?.displayName || user?.displayName || user?.email}
              </span>{' '}
              · Country Scope:{' '}
              <span className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-200">
                {scopeLabel}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {assignedCountries.length === 0 && (
              <select
                value={countryScope}
                onChange={(e) => setCountryScope(e.target.value)}
                aria-label="Filter operations country"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer min-h-[42px]"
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

            {isSuperAdmin && onSwitchToSuperAdmin && (
              <button
                type="button"
                onClick={onSwitchToSuperAdmin}
                className="inline-flex items-center gap-1.5 rounded-xl bk-btn-primary px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[42px] cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                Open Super Admin Panel
              </button>
            )}
          </div>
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
            {adminAllAds.filter((a) => a.status === 'pending_review').length}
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
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[42px] ${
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

        <div className="lg:col-span-9 space-y-6">
          {/* TAB 1: SHIFT TRIAGE HOME */}
          {activeTab === 'triage' && (
            <section className="space-y-5">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Daily Operations Checklist
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {departmentMeta.description}
                </p>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {visibleTabs
                    .filter((t) => t.id !== 'triage')
                    .map((t) => {
                      const Icon = t.icon;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setActiveTab(t.id)}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset p-4 text-left bk-hover-primary cursor-pointer transition-colors"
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
                                Open operational queue
                              </p>
                            </div>
                          </div>
                          {typeof t.badge === 'number' && (
                            <span className="font-mono-tabular text-base font-bold bk-accent-text shrink-0">
                              {t.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                </div>
              </div>
            </section>
          )}

          {/* TAB 2: LISTING MODERATION QUEUE */}
          {activeTab === 'moderation' && hasTeamPermission('moderation') && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Moderation Queue ({scopedPendingListings.length})
                </h2>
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

              {scopedPendingListings.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-10 text-center">
                  <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-500" />
                  <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                    Queue is clean in your market scope
                  </p>
                </div>
              ) : (
                scopedPendingListings.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-5 space-y-4"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row">
                      <img
                        src={item.imageUrls[0]}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="h-28 w-full sm:w-40 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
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
                        <p className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <MapPin className="h-3.5 w-3.5 bk-accent-text" />
                          {item.city}, {item.state} ({item.countryCode}) · Seller: {item.sellerName}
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
            <AdminSupportReportsTab onSelectListing={onSelectListing} onViewProfile={onViewProfile} />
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
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {req.userName} ({req.countryCode})
                        </p>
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
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Verified &amp; Registered Members ({scopedUsers.length})
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {scopedUsers.slice(0, 12).map((u: UserPublic) => (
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
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {u.city}, {u.countryCode} · Tier: {u.subscriptionTier || 'free'}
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
                          className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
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
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Sponsored Ad Campaigns Review ({scopedAds.length})
                </h2>
                <select
                  value={adFilter}
                  onChange={(e) => setAdFilter(e.target.value as AdStatus | 'all')}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs font-semibold cursor-pointer"
                >
                  <option value="pending_review">Pending Review</option>
                  <option value="active">Live Active</option>
                  <option value="paused">Paused</option>
                  <option value="rejected">Rejected</option>
                  <option value="all">All Statuses</option>
                </select>
              </div>

              {scopedAds.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-10 text-center text-sm text-slate-500">
                  No ad campaigns match this filter.
                </div>
              ) : (
                scopedAds.map((ad) => (
                  <div
                    key={ad.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold bk-accent-text">
                          {ad.sponsorName} · {(ad.adFormat || 'picture').replace('_', ' ')} · {ad.countryCode}
                        </p>
                        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                          {ad.title}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-300">{ad.tagline}</p>
                      </div>
                      <span className="font-mono-tabular text-xs font-semibold uppercase text-slate-500">
                        {ad.status.replace('_', ' ')}
                      </span>
                    </div>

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
                        Approve Live
                      </button>
                    </div>
                  </div>
                ))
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
                    placeholder="Search title, seller, city..."
                    className="w-full bg-transparent px-2 py-1.5 text-xs focus:outline-none"
                  />
                </div>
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
                {scopedCatalog.slice(0, 40).map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-4"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <img
                        src={item.imageUrls[0]}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {item.title}
                        </p>
                        <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                          {formatCurrency(item.price, item.currency, currency)} · {item.city} ({item.countryCode}) ·{' '}
                          <span className="uppercase">{item.status}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {onSelectListing && (
                        <button
                          type="button"
                          onClick={() => onSelectListing(item)}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          View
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
                      <button
                        type="button"
                        disabled={busyId === `del_${item.id}`}
                        onClick={() => void handleDeleteListing(item.id)}
                        aria-label={`Delete ${item.title}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 dark:border-red-900 text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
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
                        <p className="font-mono-tabular text-xs font-semibold bk-accent-text">
                          Code: {ord.verificationCode} · Status: {ord.escrowStatus.replace('_', ' ')}
                          {ord.disputeStatus && ord.disputeStatus !== 'none'
                            ? ` · Dispute: ${ord.disputeStatus}`
                            : ''}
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

          {/* TAB 8: MEMBER NOTICES */}
          {activeTab === 'notices' && hasTeamPermission('broadcast') && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Send Market Notice ({scopedUsers.length} members in scope)
              </h2>
              <form onSubmit={(e) => void handleSendTeamNotice(e)} className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Audience
                    </label>
                    <select
                      value={noticeTarget}
                      onChange={(e) => setNoticeTarget(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs"
                    >
                      <option value="ALL_SCOPED">All Members in Scope ({scopedUsers.length})</option>
                      {scopedUsers.map((u) => (
                        <option key={u.uid} value={u.uid}>
                          {u.displayName} ({u.countryCode})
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
                      className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3 py-2 text-xs"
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
                  value={noticeTitle}
                  onChange={(e) => setNoticeTitle(e.target.value)}
                  placeholder="Announcement title"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2.5 text-sm"
                />
                <textarea
                  required
                  rows={3}
                  value={noticeBody}
                  onChange={(e) => setNoticeBody(e.target.value)}
                  placeholder="Write clear message for members..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bk-inset px-3.5 py-2.5 text-sm"
                />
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
