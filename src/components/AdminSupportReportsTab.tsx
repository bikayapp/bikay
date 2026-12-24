import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bug,
  CheckCircle2,
  ExternalLink,
  Flag,
  LifeBuoy,
  Loader2,
  MessageSquare,
  Search,
  Send,
  ShieldAlert,
  User,
} from 'lucide-react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { toSafeMediaUrl } from '../lib/urlSafety';
import { useBikay } from '../context/BikayContext';
import type {
  Listing,
  MarketplaceReport,
  ReportStatus,
  ReportTargetType,
  SupportCategory,
  SupportPriority,
  SupportReply,
  SupportTicket,
  SupportTicketStatus,
} from '../types/marketplace';

interface AdminSupportReportsTabProps {
  onViewProfile?: (target: {
    userId: string;
    displayName?: string;
    verified?: boolean;
    countryCode?: string;
  }) => void;
  onSelectListing?: (listing: Listing) => void;
  restrictCountries?: string[];
}

const CANNED_SUPPORT_REPLIES = [
  'Thank you for reporting this. Our engineering team is checking your diagnostics right now.',
  'Could you please attach a quick screenshot of what appears on your screen so we can verify faster?',
  'Your Escrow / COD order has been flagged for priority specialist review.',
  'We have applied a fix for this issue. Please refresh Bikay once and let us know if it works smoothly.',
];

export const AdminSupportReportsTab: React.FC<AdminSupportReportsTabProps> = ({
  onViewProfile,
  onSelectListing,
  restrictCountries,
}) => {
  const {
    adminAllSupportTickets,
    adminAllReports,
    adminAllListings,
    listings,
    addSupportReply,
    updateSupportTicketStatus,
    updateReportStatus,
    logAdminAction,
    showToast,
  } = useBikay();

  const [subview, setSubview] = useState<'tickets' | 'reports'>('tickets');

  // Tickets filter & thread state
  const [ticketSearch, setTicketSearch] = useState('');
  const [ticketStatusFilter, setTicketStatusFilter] = useState<SupportTicketStatus | 'all'>('all');
  const [ticketCategoryFilter, setTicketCategoryFilter] = useState<SupportCategory | 'all'>('all');
  const [ticketPriorityFilter, setTicketPriorityFilter] = useState<SupportPriority | 'all'>('all');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [replies, setReplies] = useState<SupportReply[]>([]);
  const [replyDraft, setReplyDraft] = useState('');
  const [resolutionDraft, setResolutionDraft] = useState('');
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);

  // Reports filter & action state
  const [reportSearch, setReportSearch] = useState('');
  const [reportStatusFilter, setReportStatusFilter] = useState<ReportStatus | 'all'>('all');
  const [reportTargetFilter, setReportTargetFilter] = useState<ReportTargetType | 'all'>('all');
  const [reportNoteById, setReportNoteById] = useState<Record<string, string>>({});
  const [busyReportId, setBusyReportId] = useState<string | null>(null);

  const matchesAllowedCountry = (cc?: string) => {
    if (!restrictCountries || restrictCountries.length === 0) return true;
    return restrictCountries.includes((cc || '').toUpperCase());
  };

  const openTicketCount = useMemo(
    () =>
      adminAllSupportTickets.filter(
        (t) =>
          matchesAllowedCountry(t.countryCode) &&
          (t.status === 'open' || t.status === 'in_progress' || t.status === 'waiting_on_user')
      ).length,
    [adminAllSupportTickets, restrictCountries]
  );

  const openReportCount = useMemo(
    () =>
      adminAllReports.filter(
        (r) =>
          matchesAllowedCountry(r.countryCode) &&
          (r.status === 'open' || r.status === 'under_review')
      ).length,
    [adminAllReports, restrictCountries]
  );

  const filteredTickets = useMemo(() => {
    const q = ticketSearch.trim().toLowerCase();
    return [...adminAllSupportTickets]
      .filter((t) => {
        if (!matchesAllowedCountry(t.countryCode)) return false;
        if (ticketStatusFilter !== 'all' && t.status !== ticketStatusFilter) return false;
        if (ticketCategoryFilter !== 'all' && t.category !== ticketCategoryFilter) return false;
        if (ticketPriorityFilter !== 'all' && t.priority !== ticketPriorityFilter) return false;
        if (q) {
          const hay = `${t.id} ${t.subject} ${t.description} ${t.userName} ${t.userId} ${t.relatedId || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aSec = (a.updatedAt as { seconds?: number } | undefined)?.seconds || 0;
        const bSec = (b.updatedAt as { seconds?: number } | undefined)?.seconds || 0;
        return bSec - aSec;
      });
  }, [
    adminAllSupportTickets,
    restrictCountries,
    ticketSearch,
    ticketStatusFilter,
    ticketCategoryFilter,
    ticketPriorityFilter,
  ]);

  const activeTicket: SupportTicket | null = useMemo(
    () => filteredTickets.find((t) => t.id === selectedTicketId) || filteredTickets[0] || null,
    [filteredTickets, selectedTicketId]
  );

  useEffect(() => {
    if (!activeTicket) return;
    setResolutionDraft(activeTicket.resolutionNote || '');
  }, [activeTicket?.id]);

  useEffect(() => {
    if (subview !== 'tickets' || !activeTicket?.id) {
      setReplies([]);
      return;
    }
    const qReplies = query(
      collection(db, 'supportTickets', activeTicket.id, 'replies'),
      orderBy('createdAt', 'asc')
    );
    const unsub = onSnapshot(
      qReplies,
      (snap) => setReplies(snap.docs.map((d) => d.data() as SupportReply)),
      () => setReplies([])
    );
    return () => unsub();
  }, [subview, activeTicket?.id]);

  const filteredReports = useMemo(() => {
    const q = reportSearch.trim().toLowerCase();
    return [...adminAllReports]
      .filter((r) => {
        if (!matchesAllowedCountry(r.countryCode)) return false;
        if (reportStatusFilter !== 'all' && r.status !== reportStatusFilter) return false;
        if (reportTargetFilter !== 'all' && r.targetType !== reportTargetFilter) return false;
        if (q) {
          const hay = `${r.id} ${r.targetTitle} ${r.reason} ${r.details} ${r.reporterName} ${r.targetId}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aSec = (a.updatedAt as { seconds?: number } | undefined)?.seconds || 0;
        const bSec = (b.updatedAt as { seconds?: number } | undefined)?.seconds || 0;
        return bSec - aSec;
      });
  }, [adminAllReports, restrictCountries, reportSearch, reportStatusFilter, reportTargetFilter]);

  const handleAdminSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !replyDraft.trim()) return;
    setBusyTicketId(activeTicket.id);
    try {
      await addSupportReply({
        ticket: activeTicket,
        message: replyDraft.trim(),
      });
      void logAdminAction({
        action: 'support_reply',
        targetType: 'ticket',
        targetId: activeTicket.id,
        summary: `Replied to support ticket "${activeTicket.subject.slice(0, 48)}"`,
        countryCode: activeTicket.countryCode,
      });
      setReplyDraft('');
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleSetTicketStatus = async (ticket: SupportTicket, status: SupportTicketStatus) => {
    setBusyTicketId(ticket.id);
    try {
      await updateSupportTicketStatus({
        ticket,
        status,
        resolutionNote: resolutionDraft.trim() || undefined,
      });
      void logAdminAction({
        action: 'support_reply',
        targetType: 'ticket',
        targetId: ticket.id,
        summary: `Set support ticket "${ticket.subject.slice(0, 48)}" status to ${status}`,
        countryCode: ticket.countryCode,
      });
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleResolveReport = async (
    report: MarketplaceReport,
    status: ReportStatus,
    hideListingToo = false
  ) => {
    setBusyReportId(report.id);
    try {
      await updateReportStatus({
        report,
        status,
        adminNote: (reportNoteById[report.id] || '').trim() || undefined,
        hideListingToo,
      });
      void logAdminAction({
        action: 'report_decision',
        targetType: 'report',
        targetId: report.id,
        summary: `Set report on "${report.targetTitle.slice(0, 48)}" to ${status}${hideListingToo ? ' (listing hidden)' : ''}`,
        countryCode: report.countryCode,
      });
    } finally {
      setBusyReportId(null);
    }
  };

  const handleInspectReportedListing = (targetId: string) => {
    const found =
      adminAllListings.find((l) => l.id === targetId) ||
      listings.find((l) => l.id === targetId);
    if (found && onSelectListing) {
      onSelectListing(found);
    } else {
      showToast('Reported listing is no longer active in local feed');
    }
  };

  return (
    <section className="space-y-5">
      {/* Header & Subview Switcher */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B19] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <LifeBuoy className="h-5 w-5 text-[#FF5A36]" />
            Member Support Tickets &amp; Safety Reports
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Resolve bugs, glitches, escrow help requests, and reported ads, stores, or profiles in real time.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0B1211] border border-slate-200 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => setSubview('tickets')}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subview === 'tickets'
                ? 'bg-[#0D4A47] text-white dark:bg-emerald-700'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Bug className="h-3.5 w-3.5" />
            Support Tickets
            <span className="font-mono-tabular">({openTicketCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubview('reports')}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subview === 'reports'
                ? 'bg-[#0D4A47] text-white dark:bg-emerald-700'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Flag className="h-3.5 w-3.5" />
            Abuse &amp; Safety Reports
            <span className="font-mono-tabular">({openReportCount})</span>
          </button>
        </div>
      </div>

      {subview === 'tickets' ? (
        <div className="space-y-4">
          {/* Ticket Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={ticketSearch}
                onChange={(e) => setTicketSearch(e.target.value)}
                placeholder="Search tickets, user, or ID..."
                className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B19] text-xs font-medium text-slate-900 dark:text-white"
              />
            </div>

            <select
              value={ticketStatusFilter}
              onChange={(e) => setTicketStatusFilter(e.target.value as SupportTicketStatus | 'all')}
              className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B19] text-xs font-medium text-slate-900 dark:text-white"
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="waiting_on_user">Waiting on User</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>

            <select
              value={ticketCategoryFilter}
              onChange={(e) => setTicketCategoryFilter(e.target.value as SupportCategory | 'all')}
              className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B19] text-xs font-medium text-slate-900 dark:text-white"
            >
              <option value="all">All Categories</option>
              <option value="bug_glitch">Bug / Glitch / Error</option>
              <option value="order_escrow">Order / Escrow / COD</option>
              <option value="report_abuse">Fraud / Abuse</option>
              <option value="seller_store">Seller Store &amp; Ads</option>
              <option value="account_kyc">Account &amp; KYC</option>
              <option value="safety">Safety</option>
              <option value="other">Other</option>
            </select>

            <select
              value={ticketPriorityFilter}
              onChange={(e) => setTicketPriorityFilter(e.target.value as SupportPriority | 'all')}
              className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B19] text-xs font-medium text-slate-900 dark:text-white"
            >
              <option value="all">All Priorities</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="normal">Normal</option>
              <option value="low">Low</option>
            </select>
          </div>

          {filteredTickets.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B19] p-10 text-center space-y-2">
              <MessageSquare className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                No support tickets match your filters
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Ticket Queue List */}
              <div className="lg:col-span-5 space-y-2">
                {filteredTickets.map((ticket) => {
                  const active = activeTicket?.id === ticket.id;
                  return (
                    <button
                      key={ticket.id}
                      type="button"
                      onClick={() => setSelectedTicketId(ticket.id)}
                      className={`w-full p-4 rounded-2xl border text-left transition-colors space-y-1.5 cursor-pointer ${
                        active
                          ? 'border-[#0D4A47] bg-[#0D4A47]/6 dark:border-emerald-500 dark:bg-emerald-950/35'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B19] hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span
                          className={`font-semibold capitalize ${
                            ticket.priority === 'urgent' || ticket.priority === 'high'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-[#0D4A47] dark:text-emerald-300'
                          }`}
                        >
                          {ticket.status.replace(/_/g, ' ')} · {ticket.priority}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-slate-400">
                          {ticket.countryCode} · {ticket.id.slice(0, 10)}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-1">
                        {ticket.subject}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {ticket.userName} · {ticket.category.replace(/_/g, ' ')}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Ticket Detail & Reply Workspace */}
              {activeTicket && (
                <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B19] overflow-hidden">
                  <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                          {activeTicket.subject}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          From <span className="font-semibold text-slate-700 dark:text-slate-200">{activeTicket.userName}</span> ·{' '}
                          <span className="font-mono-tabular">{activeTicket.id}</span> ·{' '}
                          {activeTicket.category.replace(/_/g, ' ')}
                        </p>
                      </div>
                      {onViewProfile && (
                        <button
                          type="button"
                          onClick={() =>
                            onViewProfile({
                              userId: activeTicket.userId,
                              displayName: activeTicket.userName,
                              countryCode: activeTicket.countryCode,
                            })
                          }
                          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                        >
                          <User className="w-3.5 h-3.5" />
                          Inspect Member
                        </button>
                      )}
                    </div>

                    <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                      {activeTicket.description}
                    </p>

                    {(activeTicket.relatedId || activeTicket.pageContext) && (
                      <p className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                        {activeTicket.pageContext ? `Context: ${activeTicket.pageContext}` : ''}
                        {activeTicket.pageContext && activeTicket.relatedId ? ' · ' : ''}
                        {activeTicket.relatedId ? `Related ID: ${activeTicket.relatedId}` : ''}
                      </p>
                    )}

                    {toSafeMediaUrl(activeTicket.screenshotUrl) && (
                      <a
                        href={toSafeMediaUrl(activeTicket.screenshotUrl)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block"
                      >
                        <img
                          src={toSafeMediaUrl(activeTicket.screenshotUrl)!}
                          alt="User uploaded screenshot"
                          referrerPolicy="no-referrer"
                          className="max-h-44 rounded-xl border border-slate-200 dark:border-slate-700 object-cover"
                        />
                      </a>
                    )}

                    {activeTicket.deviceDiagnostics && (
                      <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8F9F8] dark:bg-[#0B1211]">
                        <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                          Captured Redacted Diagnostics
                        </p>
                        <p className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 break-all">
                          {activeTicket.deviceDiagnostics}
                        </p>
                      </div>
                    )}

                    {/* Status & Resolution Controls */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                      <input
                        type="text"
                        maxLength={400}
                        value={resolutionDraft}
                        onChange={(e) => setResolutionDraft(e.target.value)}
                        placeholder="Optional resolution summary visible to the user..."
                        className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8F9F8] dark:bg-[#0B1211] px-3 text-xs text-slate-900 dark:text-white"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        {(
                          [
                            { id: 'in_progress', label: 'Mark In Progress' },
                            { id: 'waiting_on_user', label: 'Waiting on User' },
                            { id: 'resolved', label: 'Mark Resolved' },
                            { id: 'closed', label: 'Close Ticket' },
                          ] as { id: SupportTicketStatus; label: string }[]
                        ).map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            disabled={busyTicketId === activeTicket.id || activeTicket.status === st.id}
                            onClick={() => void handleSetTicketStatus(activeTicket, st.id)}
                            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 ${
                              st.id === 'resolved'
                                ? 'border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Replies Thread */}
                  <div className="p-5 space-y-3 max-h-64 overflow-y-auto bg-slate-50/60 dark:bg-[#0B1211]/60">
                    {replies.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        No replies yet. Send a helpful response below to notify {activeTicket.userName}.
                      </p>
                    ) : (
                      replies.map((rep) => (
                        <div
                          key={rep.id}
                          className={`p-3 rounded-xl border text-xs sm:text-sm space-y-1 ${
                            rep.senderRole === 'support'
                              ? 'border-[#0D4A47]/30 bg-white dark:bg-[#101B19]'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#14201E]'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {rep.senderName}
                            </span>
                            <span className="text-slate-400">
                              {rep.senderRole === 'support' ? 'Support Team' : 'Member'}
                            </span>
                          </div>
                          <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                            {rep.message}
                          </p>
                          {rep.screenshotUrl && (
                            <img
                              src={rep.screenshotUrl}
                              alt="Attachment"
                              referrerPolicy="no-referrer"
                              className="max-h-32 rounded-lg border border-slate-200 dark:border-slate-700 object-cover"
                            />
                          )}
                        </div>
                      ))
                    )}
                  </div>

                  {/* Quick Canned Replies & Input */}
                  <form
                    onSubmit={handleAdminSendReply}
                    className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5"
                  >
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      {CANNED_SUPPORT_REPLIES.map((snippet, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setReplyDraft(snippet)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {snippet.slice(0, 42)}…
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={1000}
                        value={replyDraft}
                        onChange={(e) => setReplyDraft(e.target.value)}
                        placeholder={`Reply to ${activeTicket.userName}...`}
                        className="flex-1 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8F9F8] dark:bg-[#0B1211] px-3.5 text-sm text-slate-900 dark:text-white"
                      />
                      <button
                        type="submit"
                        disabled={busyTicketId === activeTicket.id || !replyDraft.trim()}
                        className="min-h-[42px] px-4 rounded-xl bg-[#0D4A47] hover:bg-[#093836] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {busyTicketId === activeTicket.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                        Send Reply
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Reports Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={reportSearch}
                onChange={(e) => setReportSearch(e.target.value)}
                placeholder="Search reported listing, store, user..."
                className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B19] text-xs font-medium text-slate-900 dark:text-white"
              />
            </div>

            <select
              value={reportStatusFilter}
              onChange={(e) => setReportStatusFilter(e.target.value as ReportStatus | 'all')}
              className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B19] text-xs font-medium text-slate-900 dark:text-white"
            >
              <option value="all">All Review Statuses</option>
              <option value="open">Open</option>
              <option value="under_review">Under Review</option>
              <option value="action_taken">Action Taken</option>
              <option value="dismissed">Dismissed</option>
            </select>

            <select
              value={reportTargetFilter}
              onChange={(e) => setReportTargetFilter(e.target.value as ReportTargetType | 'all')}
              className="min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B19] text-xs font-medium text-slate-900 dark:text-white"
            >
              <option value="all">All Target Types</option>
              <option value="listing">Products / Ads</option>
              <option value="service">Stores / Services</option>
              <option value="profile">User Profiles</option>
              <option value="order">Orders</option>
              <option value="message">Chat Messages</option>
            </select>
          </div>

          {filteredReports.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B19] p-10 text-center space-y-2">
              <ShieldAlert className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                No safety reports match your filters
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredReports.map((report) => (
                <div
                  key={report.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B19] p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-rose-600 dark:text-rose-400 uppercase">
                          {report.targetType}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 capitalize">
                          {report.status.replace(/_/g, ' ')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          {report.countryCode} · {report.id.slice(0, 12)}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        {report.targetTitle}
                      </h3>
                      <p className="text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        Reason: {report.reason} · Reported by {report.reporterName}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {report.targetType === 'listing' && (
                        <button
                          type="button"
                          onClick={() => handleInspectReportedListing(report.targetId)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          View Ad
                        </button>
                      )}
                      {report.targetOwnerId && onViewProfile && (
                        <button
                          type="button"
                          onClick={() =>
                            onViewProfile({
                              userId: report.targetOwnerId as string,
                              countryCode: report.countryCode,
                            })
                          }
                          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <User className="w-3.5 h-3.5" />
                          Inspect Owner
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                    {report.details}
                  </p>

                  {toSafeMediaUrl(report.evidenceUrl) && (
                    <a
                      href={toSafeMediaUrl(report.evidenceUrl)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block"
                    >
                      <img
                        src={toSafeMediaUrl(report.evidenceUrl)!}
                        alt="Report screenshot evidence"
                        referrerPolicy="no-referrer"
                        className="max-h-36 rounded-xl border border-slate-200 dark:border-slate-700 object-cover"
                      />
                    </a>
                  )}

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <input
                      type="text"
                      maxLength={300}
                      value={reportNoteById[report.id] ?? report.adminNote ?? ''}
                      onChange={(e) =>
                        setReportNoteById((prev) => ({ ...prev, [report.id]: e.target.value }))
                      }
                      placeholder="Optional moderator note sent to reporter..."
                      className="flex-1 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F8F9F8] dark:bg-[#0B1211] px-3 text-xs text-slate-900 dark:text-white"
                    />
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyReportId === report.id}
                        onClick={() => void handleResolveReport(report, 'under_review')}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Under Review
                      </button>
                      {report.targetType === 'listing' && (
                        <button
                          type="button"
                          disabled={busyReportId === report.id}
                          onClick={() => void handleResolveReport(report, 'action_taken', true)}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Remove Ad &amp; Resolve
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyReportId === report.id}
                        onClick={() => void handleResolveReport(report, 'action_taken', false)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0D4A47] hover:bg-[#093836] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Action Taken
                      </button>
                      <button
                        type="button"
                        disabled={busyReportId === report.id}
                        onClick={() => void handleResolveReport(report, 'dismissed')}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
