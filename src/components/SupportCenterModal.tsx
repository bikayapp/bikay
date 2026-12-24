import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bug,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Copy,
  Flag,
  HelpCircle,
  LifeBuoy,
  Loader2,
  LogIn,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { toSafeMediaUrl } from '../lib/urlSafety';
import { useBikay } from '../context/BikayContext';
import { compressAndUploadImage } from '../lib/imageUploader';
import {
  clearCapturedErrors,
  collectSupportDiagnostics,
  formatCopyableDiagnostics,
  getRecentCapturedErrors,
} from '../lib/supportDiagnostics';
import type {
  MarketplaceReport,
  SupportCategory,
  SupportPriority,
  SupportReply,
  SupportTicket,
} from '../types/marketplace';

interface TroubleshootingGuide {
  id: string;
  title: string;
  category: SupportCategory;
  summary: string;
  keywords: string[];
  steps: string[];
  quickFixType?: 'gps_location' | 'restore_hidden' | 'toggle_data_saver' | 'clear_pins' | 'clear_errors';
  quickFixLabel?: string;
}

const TROUBLESHOOTING_GUIDES: TroubleshootingGuide[] = [
  {
    id: 'escrow_cod',
    title: 'Escrow Payments, Handover Code & Cash on Delivery (COD)',
    category: 'order_escrow',
    summary: 'How protected payments, 6-digit handover verification, and COD store orders work.',
    keywords: ['escrow', 'cod', 'payment', 'refund', 'order', 'code', 'delivery', 'dispute'],
    steps: [
      'Open My Activity -> Orders to view your 6-digit Handover Verification Code.',
      'Only share your verification code with the seller or rider after inspecting the item in person.',
      'For COD store orders, confirm delivery address and total inside the order card before dispatch.',
      'If a seller is unresponsive or an item does not match, tap Open Dispute or Get Order Support on that order card.',
    ],
  },
  {
    id: 'media_upload',
    title: 'Photos, Walkaround Videos or Voice Notes Failing to Upload',
    category: 'bug_glitch',
    summary: 'Fix slow uploads, format errors, or large file rejections on mobile and desktop.',
    keywords: ['upload', 'photo', 'image', 'video', 'voice', 'audio', 'camera', 'slow'],
    steps: [
      'Photos are compressed automatically — make sure the file is JPG, PNG, or WebP.',
      'Walkaround videos must be 6 MB or smaller (around 10-20 seconds in MP4 or WebM).',
      'Voice notes in chat must be under 2 MB and microphone permission must be allowed in your browser.',
      'If on slow mobile data, turn Data Saver Mode on or retry on Wi-Fi.',
    ],
    quickFixType: 'toggle_data_saver',
    quickFixLabel: 'Toggle Data Saver Mode',
  },
  {
    id: 'location_gps',
    title: 'Wrong City, Country, or GPS Distance Readings',
    category: 'bug_glitch',
    summary: 'Refresh GPS coordinates or adjust State / City filters on the Explore page.',
    keywords: ['gps', 'location', 'city', 'country', 'map', 'wrong', 'distance', 'km'],
    steps: [
      'Allow Location / GPS permission in your browser site settings for Bikay.',
      'Run the 1-tap GPS location detector below to refresh your active coordinates.',
      'Use the State / City / Area dropdowns in the Explore filter drawer to widen or narrow nearby items.',
      'Note: Your registered Home Country stays locked for marketplace fraud protection.',
    ],
    quickFixType: 'gps_location',
    quickFixLabel: 'Re-detect GPS Location Now',
  },
  {
    id: 'hidden_or_missing_ads',
    title: 'Missing Ads, Hidden Feed Items, or Pinned Shortcut Clutter',
    category: 'other',
    summary: 'Restore ads you previously hid or reset quick-pinned location shortcuts.',
    keywords: ['hidden', 'missing', 'ad', 'listing', 'disappeared', 'pin', 'feed'],
    steps: [
      'If you accidentally hid a listing when flagging it, restore hidden ads with one click below.',
      'Check if a tight price cap, condition, or village filter is still active in Explore.',
      'Your own newly posted ads appear in My Activity -> My Ads while verification completes.',
    ],
    quickFixType: 'restore_hidden',
    quickFixLabel: 'Restore Hidden Ads on This Device',
  },
  {
    id: 'bug_glitch_errors',
    title: 'App Glitch, Blank Panel, Slow Screen or Error Message',
    category: 'bug_glitch',
    summary: 'Clear transient error memory, copy diagnostics, or open a bug report with auto-logs.',
    keywords: ['bug', 'glitch', 'error', 'crash', 'freeze', 'blank', 'broken', 'stuck'],
    steps: [
      'Try refreshing the page once to pick up the latest app bundle and reconnect real-time listeners.',
      'If you see an error banner or frozen screen, click Report Bug to Support below so diagnostics attach automatically.',
      'Attach a screenshot if possible — screenshots help our engineers fix visual glitches faster.',
    ],
    quickFixType: 'clear_errors',
    quickFixLabel: 'Clear Session Error Buffer',
  },
  {
    id: 'account_ticks_limits',
    title: 'Verification Ticks, Membership Limits & Seller Store Setup',
    category: 'account_kyc',
    summary: 'Understand free posting quotas, Store COD activation, and verification badge reviews.',
    keywords: ['verify', 'tick', 'badge', 'limit', 'quota', 'store', 'seller', 'plan'],
    steps: [
      'Go to Profile & Settings to switch Storefront Mode on/off and manage COD delivery fees.',
      'Check Membership & Quotas inside Profile or Seller Dashboard to see remaining Classified Ads vs Store Product slots.',
      'Submitted ID / Store verification ticks appear in Profile under Verification Applications.',
    ],
  },
  {
    id: 'safety_scam_reporting',
    title: 'Reporting Scams, Fake Profiles, or Unsafe Chat Messages',
    category: 'safety',
    summary: 'Stay protected from advance-fee scams and report suspicious users or listings immediately.',
    keywords: ['scam', 'fraud', 'fake', 'spam', 'abuse', 'harass', 'phishing', 'report'],
    steps: [
      'Never pay deposits via external bank transfer or gift cards before inspecting or using Bikay Escrow.',
      'Tap the Report icon on any Listing, Store, User Profile, Order, or Chat Thread to flag it directly.',
      'Every report gets a Trackable Reference ID visible in the My Tickets & Reports tab.',
    ],
  },
];

const SUPPORT_CATEGORIES: { id: SupportCategory; label: string; hint: string }[] = [
  { id: 'bug_glitch', label: 'Bug / Glitch / Error', hint: 'Broken button, crash, upload or UI error' },
  { id: 'order_escrow', label: 'Order / Escrow / COD', hint: 'Payment hold, handover code, delivery issue' },
  { id: 'report_abuse', label: 'Fraud / Abuse Escalation', hint: 'Urgent scam, fake store, or impersonation' },
  { id: 'seller_store', label: 'Seller Store & Ads', hint: 'Posting quota, ad moderation, store settings' },
  { id: 'account_kyc', label: 'Account & Verification', hint: 'Sign-in, profile location, verification ticks' },
  { id: 'safety', label: 'Trust & Safety Help', hint: 'Unsafe chat, phishing link, meetup safety' },
  { id: 'other', label: 'General Question', hint: 'Feature feedback or anything else' },
];

const PRIORITY_OPTIONS: { id: SupportPriority; label: string }[] = [
  { id: 'low', label: 'Low' },
  { id: 'normal', label: 'Normal' },
  { id: 'high', label: 'High' },
  { id: 'urgent', label: 'Urgent' },
];

function formatTicketStatus(status: string): { label: string; colorClass: string } {
  switch (status) {
    case 'open':
      return { label: 'Open', colorClass: 'text-amber-700 dark:text-amber-300' };
    case 'in_progress':
      return { label: 'In Progress', colorClass: 'text-sky-700 dark:text-sky-300' };
    case 'waiting_on_user':
      return { label: 'Waiting on You', colorClass: 'bk-accent-text' };
    case 'resolved':
      return { label: 'Resolved', colorClass: 'text-emerald-700 dark:text-emerald-300' };
    case 'closed':
      return { label: 'Closed', colorClass: 'text-slate-500 dark:text-slate-400' };
    case 'under_review':
      return { label: 'Under Review', colorClass: 'text-sky-700 dark:text-sky-300' };
    case 'action_taken':
      return { label: 'Action Taken', colorClass: 'text-emerald-700 dark:text-emerald-300' };
    case 'dismissed':
      return { label: 'Reviewed / Closed', colorClass: 'text-slate-500 dark:text-slate-400' };
    default:
      return { label: status.replace(/_/g, ' '), colorClass: 'text-slate-600 dark:text-slate-400' };
  }
}

export const SupportCenterModal: React.FC = () => {
  const {
    user,
    openAuthModal,
    supportCenterState,
    closeSupportCenter,
    mySupportTickets,
    myReports,
    submitSupportTicket,
    addSupportReply,
    updateSupportTicketStatus,
    runAutoLocationDetector,
    reportedListingIds,
    clearReportedListings,
    blockedSellerIds,
    clearBlockedSellers,
    clearPinnedShortcuts,
    dataSaverMode,
    toggleDataSaverMode,
    homeCountry,
    workspaceRole,
    language,
    currency,
    showToast,
  } = useBikay();

  const [activeTab, setActiveTab] = useState<'solutions' | 'contact' | 'tickets'>('solutions');
  const [guideSearch, setGuideSearch] = useState('');
  const [expandedGuideId, setExpandedGuideId] = useState<string>('escrow_cod');
  const [runningFixId, setRunningFixId] = useState<string | null>(null);

  // Contact / Bug Form state
  const [category, setCategory] = useState<SupportCategory>('bug_glitch');
  const [priority, setPriority] = useState<SupportPriority>('normal');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [relatedId, setRelatedId] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true);
  const [showDiagPreview, setShowDiagPreview] = useState(false);
  const [customDiagnostics, setCustomDiagnostics] = useState<string | undefined>(undefined);
  const [uploadingScreenshot, setUploadingScreenshot] = useState(false);
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Ticket thread state
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [ticketReplies, setTicketReplies] = useState<SupportReply[]>([]);
  const [replyText, setReplyText] = useState('');
  const [replyScreenshotUrl, setReplyScreenshotUrl] = useState('');
  const [uploadingReplyImage, setUploadingReplyImage] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);

  const ticketFileRef = useRef<HTMLInputElement | null>(null);
  const replyFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!supportCenterState.open) return;
    const opts = supportCenterState.options;
    setActiveTab(opts?.initialTab || 'solutions');
    if (opts?.initialCategory) setCategory(opts.initialCategory);
    if (opts?.prefillSubject !== undefined) setSubject(opts.prefillSubject);
    if (opts?.prefillDescription !== undefined) setDescription(opts.prefillDescription);
    if (opts?.relatedId !== undefined) setRelatedId(opts.relatedId);
    setCustomDiagnostics(opts?.prefillDiagnostics);
    setFormError(null);
  }, [supportCenterState]);

  useEffect(() => {
    if (!supportCenterState.open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeSupportCenter();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [supportCenterState.open, closeSupportCenter]);

  const sortedTickets = useMemo(() => {
    return [...mySupportTickets].sort((a, b) => {
      const aTime = (a.updatedAt as { seconds?: number } | undefined)?.seconds || 0;
      const bTime = (b.updatedAt as { seconds?: number } | undefined)?.seconds || 0;
      return bTime - aTime;
    });
  }, [mySupportTickets]);

  const sortedReports = useMemo(() => {
    return [...myReports].sort((a, b) => {
      const aTime = (a.updatedAt as { seconds?: number } | undefined)?.seconds || 0;
      const bTime = (b.updatedAt as { seconds?: number } | undefined)?.seconds || 0;
      return bTime - aTime;
    });
  }, [myReports]);

  const activeTicket: SupportTicket | null = useMemo(
    () => sortedTickets.find((t) => t.id === selectedTicketId) || sortedTickets[0] || null,
    [sortedTickets, selectedTicketId]
  );

  // Subscribe to replies for currently viewed ticket only (minimizes Firestore reads)
  useEffect(() => {
    if (!supportCenterState.open || activeTab !== 'tickets' || !activeTicket?.id || !user) {
      setTicketReplies([]);
      return;
    }
    const qReplies = query(
      collection(db, 'supportTickets', activeTicket.id, 'replies'),
      orderBy('createdAt', 'asc')
    );
    const unsub = onSnapshot(
      qReplies,
      (snap) => {
        setTicketReplies(snap.docs.map((d) => d.data() as SupportReply));
      },
      () => {
        setTicketReplies([]);
      }
    );
    return () => unsub();
  }, [supportCenterState.open, activeTab, activeTicket?.id, user]);

  const liveDiagnostics = useMemo(() => {
    if (customDiagnostics) return customDiagnostics;
    return collectSupportDiagnostics({
      activeView: supportCenterState.options?.pageContext || 'app',
      countryCode: homeCountry.code,
      role: workspaceRole,
      language,
      currency,
    });
  }, [customDiagnostics, supportCenterState.options?.pageContext, homeCountry.code, workspaceRole, language, currency]);

  const filteredGuides = useMemo(() => {
    const q = guideSearch.trim().toLowerCase();
    if (!q) return TROUBLESHOOTING_GUIDES;
    return TROUBLESHOOTING_GUIDES.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.summary.toLowerCase().includes(q) ||
        g.keywords.some((k) => k.includes(q)) ||
        g.steps.some((s) => s.toLowerCase().includes(q))
    );
  }, [guideSearch]);

  const recentErrors = getRecentCapturedErrors();

  const openAttentionCount = useMemo(() => {
    const ticketCount = mySupportTickets.filter(
      (t) => t.status === 'open' || t.status === 'in_progress' || t.status === 'waiting_on_user'
    ).length;
    const reportCount = myReports.filter(
      (r) => r.status === 'open' || r.status === 'under_review'
    ).length;
    return ticketCount + reportCount;
  }, [mySupportTickets, myReports]);

  if (!supportCenterState.open) return null;

  const handleRunQuickFix = async (guide: TroubleshootingGuide) => {
    if (!guide.quickFixType) return;
    setRunningFixId(guide.id);
    try {
      if (guide.quickFixType === 'gps_location') {
        const detected = await runAutoLocationDetector(true);
        showToast(`Location refreshed: ${detected.cityName}, ${detected.countryName}`);
      } else if (guide.quickFixType === 'restore_hidden') {
        clearReportedListings();
      } else if (guide.quickFixType === 'toggle_data_saver') {
        toggleDataSaverMode();
      } else if (guide.quickFixType === 'clear_pins') {
        clearPinnedShortcuts();
      } else if (guide.quickFixType === 'clear_errors') {
        clearCapturedErrors();
        showToast('Session error log cleared');
      }
    } finally {
      setRunningFixId(null);
    }
  };

  const handleUploadTicketScreenshot = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingScreenshot(true);
    setFormError(null);
    try {
      const url = await compressAndUploadImage(file);
      setScreenshotUrl(url);
      showToast('Screenshot attached');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Screenshot upload failed.');
    } finally {
      setUploadingScreenshot(false);
    }
  };

  const handleUploadReplyScreenshot = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingReplyImage(true);
    try {
      const url = await compressAndUploadImage(file);
      setReplyScreenshotUrl(url);
      showToast('Image attached to reply');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploadingReplyImage(false);
    }
  };

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (subject.trim().length < 3) {
      setFormError('Please enter a short summary subject (at least 3 characters).');
      return;
    }
    if (description.trim().length < 10) {
      setFormError('Please describe the issue or error in at least 10 characters.');
      return;
    }

    setSubmittingTicket(true);
    try {
      const id = await submitSupportTicket({
        category,
        subject: subject.trim(),
        description: description.trim(),
        priority,
        deviceDiagnostics: includeDiagnostics ? liveDiagnostics : undefined,
        screenshotUrl: screenshotUrl || undefined,
        pageContext: supportCenterState.options?.pageContext || 'support_center',
        relatedId: relatedId.trim() || undefined,
      });
      if (id) {
        setSubject('');
        setDescription('');
        setRelatedId('');
        setScreenshotUrl('');
        setCustomDiagnostics(undefined);
        setSelectedTicketId(id);
        setActiveTab('tickets');
      } else {
        setFormError('Please sign in with Google to submit a support ticket.');
      }
    } finally {
      setSubmittingTicket(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || (!replyText.trim() && !replyScreenshotUrl)) return;
    const msg = replyText.trim() || 'Attached a screenshot for support review.';
    setSendingReply(true);
    try {
      await addSupportReply({
        ticket: activeTicket,
        message: msg,
        screenshotUrl: replyScreenshotUrl || undefined,
      });
      setReplyText('');
      setReplyScreenshotUrl('');
    } finally {
      setSendingReply(false);
    }
  };

  const handleCopyDiagnostics = async () => {
    const text = formatCopyableDiagnostics({
      activeView: supportCenterState.options?.pageContext || 'app',
      countryCode: homeCountry.code,
      role: workspaceRole,
      language,
      currency,
    });
    try {
      await navigator.clipboard.writeText(text);
      showToast('Diagnostics copied to clipboard');
    } catch {
      showToast('Could not copy diagnostics automatically');
    }
  };

  const handleCopyId = async (id: string, label: string) => {
    try {
      await navigator.clipboard.writeText(id);
      showToast(`${label} copied`);
    } catch {
      showToast(`Could not copy ${label}`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-center-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeSupportCenter();
      }}
    >
      <div className="bk-surface w-full sm:max-w-4xl border border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-2xl shadow-2xl h-[92vh] sm:h-[85vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bk-primary-soft border flex items-center justify-center shrink-0">
              <LifeBuoy className="w-5 h-5 bk-primary-text" />
            </div>
            <div className="min-w-0">
              <h2
                id="support-center-title"
                className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 truncate"
              >
                Help, Bug Reports &amp; Support Center
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Self-help troubleshooter · Report glitches or errors · Live ticket tracking
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeSupportCenter}
            aria-label="Close support center"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="bk-inset px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 overflow-x-auto no-scrollbar">
          <div className="bk-surface inline-flex items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-slate-800 min-w-max">
            <button
              type="button"
              onClick={() => setActiveTab('solutions')}
              className={`bk-control min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'solutions'
                  ? 'bk-btn-primary shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Wrench className="w-4 h-4" />
              Guided Help &amp; Fixes
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('contact')}
              className={`bk-control min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'contact'
                  ? 'bk-btn-primary shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Bug className="w-4 h-4" />
              Report Bug / Contact Support
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('tickets')}
              className={`bk-control min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'tickets'
                  ? 'bk-btn-primary shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              My Tickets &amp; Reports
              {openAttentionCount > 0 && (
                <span className="font-mono-tabular text-xs font-semibold bk-accent-text">
                  ({openAttentionCount})
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Main Viewport */}
        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === 'solutions' && (
            <div className="space-y-5">
              {/* Search & Quick Action Banner */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch">
                <div className="lg:col-span-2 relative flex items-center">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                  <input
                    type="text"
                    value={guideSearch}
                    onChange={(e) => setGuideSearch(e.target.value)}
                    placeholder="Search issues (e.g., escrow code, GPS, upload failed, scam, quota)..."
                    className="bk-surface bk-focus-primary w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCategory('bug_glitch');
                    setActiveTab('contact');
                  }}
                  className="bk-btn-accent min-h-[46px] px-4 py-2.5 text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Bug className="w-4 h-4" />
                  Report a Glitch or Error
                </button>
              </div>

              {/* Recent captured errors alert if any */}
              {recentErrors.length > 0 && (
                <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <p className="text-sm font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      Captured {recentErrors.length} recent app error{recentErrors.length > 1 ? 's' : ''}
                    </p>
                    <p className="text-xs font-mono-tabular text-amber-800/90 dark:text-amber-300/90 truncate">
                      {recentErrors[0]}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCategory('bug_glitch');
                      setSubject('Unexpected app error encountered');
                      setDescription(
                        `I noticed an app glitch while using Bikay.\n\nCaptured diagnostic: ${recentErrors[0]}`
                      );
                      setIncludeDiagnostics(true);
                      setActiveTab('contact');
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-900 dark:bg-amber-600 text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0"
                  >
                    Send Error Report
                  </button>
                </div>
              )}

              {/* Live System Readiness Strip (inline metadata, zero clutter) */}
              <div className="bk-surface px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                <span className="font-semibold bk-primary-text">
                  Live Health:
                </span>
                <span>
                  {typeof navigator !== 'undefined' && navigator.onLine ? 'Online' : 'Offline'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Account: {user?.emailVerified ? 'Verified' : 'Guest'}
                </span>
                <span aria-hidden="true">·</span>
                <span>Data Saver: {dataSaverMode ? 'On' : 'Off'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  Hidden Ads: {reportedListingIds.length}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  Muted Sellers: {blockedSellerIds.length}
                </span>
                <span aria-hidden="true">·</span>
                <span
                  className={`font-mono-tabular ${
                    recentErrors.length > 0
                      ? 'font-semibold text-amber-700 dark:text-amber-300'
                      : ''
                  }`}
                >
                  Errors Captured: {recentErrors.length}
                </span>
              </div>

              {/* 1-Tap Quick Problem Finder */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { label: 'Photo / Video Upload Failed', guideId: 'media_upload' },
                  { label: 'Escrow / COD / Order Help', guideId: 'escrow_cod' },
                  { label: 'Wrong City or GPS Distance', guideId: 'location_gps' },
                  { label: 'Missing / Hidden Ads', guideId: 'hidden_or_missing_ads' },
                  { label: 'Scam or Unsafe Profile', guideId: 'safety_scam_reporting' },
                  { label: 'App Glitch or Error Screen', guideId: 'bug_glitch_errors' },
                ].map((sc) => (
                  <button
                    key={sc.guideId}
                    type="button"
                    onClick={() => setExpandedGuideId(sc.guideId)}
                    className={`bk-control min-h-[44px] px-3 py-2 border text-left text-xs font-medium transition-colors cursor-pointer ${
                      expandedGuideId === sc.guideId
                        ? 'bk-active-primary'
                        : 'bk-surface bk-hover-primary border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>

              {/* Quick 1-Tap Self Repair Strip */}
              <div className="bk-inset p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Quick Self-Repair Tools
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Instant browser &amp; feed fixes
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    disabled={runningFixId === 'quick_gps'}
                    onClick={async () => {
                      setRunningFixId('quick_gps');
                      try {
                        const loc = await runAutoLocationDetector(true);
                        showToast(`GPS synced: ${loc.cityName}, ${loc.countryName}`);
                      } finally {
                        setRunningFixId(null);
                      }
                    }}
                    className="bk-surface bk-hover-primary min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-left text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Compass className="w-4 h-4 bk-primary-text shrink-0" />
                    <span className="truncate">Re-detect GPS</span>
                  </button>

                  <button
                    type="button"
                    onClick={clearReportedListings}
                    className="bk-surface bk-hover-primary min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-left text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4 bk-primary-text shrink-0" />
                    <span className="truncate">
                      Restore Hidden Ads ({reportedListingIds.length})
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={clearBlockedSellers}
                    className="bk-surface bk-hover-primary min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-left text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4 bk-primary-text shrink-0" />
                    <span className="truncate">
                      Unmute Sellers ({blockedSellerIds.length})
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={toggleDataSaverMode}
                    className="bk-surface bk-hover-primary min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-left text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 bk-primary-text shrink-0" />
                    <span className="truncate">
                      Data Saver: {dataSaverMode ? 'On' : 'Off'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyDiagnostics}
                    className="bk-surface bk-hover-primary min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-left text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Copy className="w-4 h-4 bk-primary-text shrink-0" />
                    <span className="truncate">Copy Diagnostics</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="bk-surface bk-hover-primary min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-left text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4 bk-primary-text shrink-0" />
                    <span className="truncate">Reload App (Keep Login)</span>
                  </button>
                </div>
              </div>

              {/* Interactive Troubleshooting Accordion */}
              <div className="space-y-2.5">
                {filteredGuides.length === 0 ? (
                  <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 text-center space-y-3">
                    <HelpCircle className="w-8 h-8 text-slate-400 mx-auto" />
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      No guide matched &ldquo;{guideSearch}&rdquo;.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSubject(guideSearch.slice(0, 100));
                        setActiveTab('contact');
                      }}
                      className="bk-btn-primary min-h-[44px] px-4 py-2 text-sm font-semibold cursor-pointer"
                    >
                      Ask Support Directly
                    </button>
                  </div>
                ) : (
                  filteredGuides.map((guide) => {
                    const isExpanded = expandedGuideId === guide.id;
                    return (
                      <div
                        key={guide.id}
                        className="bk-surface rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedGuideId((prev) => (prev === guide.id ? '' : guide.id))
                          }
                          className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {guide.title}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              {guide.summary}
                            </p>
                          </div>
                          <ChevronRight
                            className={`w-4 h-4 shrink-0 transition-transform ${
                              isExpanded ? 'rotate-90 bk-primary-text' : 'text-slate-400'
                            }`}
                          />
                        </button>

                        {isExpanded && (
                          <div className="px-4 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
                            <ol className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-decimal pl-5">
                              {guide.steps.map((step, idx) => (
                                <li key={idx}>{step}</li>
                              ))}
                            </ol>
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              {guide.quickFixType && guide.quickFixLabel && (
                                <button
                                  type="button"
                                  disabled={runningFixId === guide.id}
                                  onClick={() => void handleRunQuickFix(guide)}
                                  className="bk-primary-soft min-h-[40px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  {runningFixId === guide.id ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <RefreshCw className="w-3.5 h-3.5" />
                                  )}
                                  {guide.quickFixLabel}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setCategory(guide.category);
                                  setSubject(`Need help with: ${guide.title.slice(0, 72)}`);
                                  setActiveTab('contact');
                                }}
                                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                Still stuck? Contact Support
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {activeTab === 'contact' && (
            <div className="max-w-2xl mx-auto space-y-4">
              {!user || !user.emailVerified ? (
                <div className="p-5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 space-y-3">
                  <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                    Sign in to open a trackable Support Ticket
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-300">
                    Signing in lets our support specialists reply directly to you and notify you as soon as your issue is solved.
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => openAuthModal('login')}
                      className="bk-btn-primary min-h-[44px] px-5 py-2.5 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => openAuthModal('register')}
                      className="bk-btn-accent min-h-[44px] px-4 py-2.5 text-sm font-semibold cursor-pointer"
                    >
                      Register Free
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitTicket} className="space-y-4">
                  <div>
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      1-Tap Issue Templates (optional)
                    </p>
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {[
                        {
                          label: 'Photo / Video upload glitch',
                          category: 'bug_glitch' as SupportCategory,
                          subject: 'Media upload failed while posting',
                          description:
                            'I tried uploading a photo/video on my device and encountered an error.',
                        },
                        {
                          label: 'Escrow / COD handover help',
                          category: 'order_escrow' as SupportCategory,
                          subject: 'Need help with order handover / payment',
                          description:
                            'I need assistance with a Cash on Delivery or Escrow order status/verification code.',
                        },
                        {
                          label: 'Button / screen not responding',
                          category: 'bug_glitch' as SupportCategory,
                          subject: 'Screen or button froze during use',
                          description:
                            'A panel or button failed to respond properly while browsing or posting.',
                        },
                        {
                          label: 'Listing or store quota question',
                          category: 'seller_store' as SupportCategory,
                          subject: 'Seller store / ad posting limit question',
                          description:
                            'I have a question about my listing approval, store mode, or plan limits.',
                        },
                      ].map((tpl) => (
                        <button
                          key={tpl.label}
                          type="button"
                          onClick={() => {
                            setCategory(tpl.category);
                            setSubject(tpl.subject);
                            setDescription(tpl.description);
                          }}
                          className="bk-surface bk-hover-primary rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                        >
                          + {tpl.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Issue Type
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {SUPPORT_CATEGORIES.map((cat) => {
                        const active = category === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setCategory(cat.id)}
                            className={`bk-control min-h-[52px] px-3.5 py-2.5 border text-left transition-colors cursor-pointer ${
                              active
                                ? 'bk-active-primary'
                                : 'bk-surface border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <p className="text-xs sm:text-sm font-semibold">{cat.label}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {cat.hint}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="support-subject"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                      >
                        Short Summary
                      </label>
                      <input
                        id="support-subject"
                        type="text"
                        maxLength={120}
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder="e.g., Video upload failed on Android Chrome / Escrow code issue"
                        className="bk-surface bk-focus-primary w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="support-priority"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                      >
                        Urgency
                      </label>
                      <select
                        id="support-priority"
                        value={priority}
                        onChange={(e) => setPriority(e.target.value as SupportPriority)}
                        className="bk-surface bk-focus-primary w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100"
                      >
                        {PRIORITY_OPTIONS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="support-description"
                        className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        Full Details (steps, error text, or order info)
                      </label>
                      <span className="text-xs font-mono-tabular text-slate-400">
                        {description.length}/1500
                      </span>
                    </div>
                    <textarea
                      id="support-description"
                      rows={5}
                      maxLength={1500}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Tell us what you clicked, what you expected to happen, and what went wrong..."
                      className="bk-surface bk-focus-primary w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="support-related-id"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                      >
                        Related Order / Listing / Chat ID (optional)
                      </label>
                      <input
                        id="support-related-id"
                        type="text"
                        maxLength={128}
                        value={relatedId}
                        onChange={(e) => setRelatedId(e.target.value)}
                        placeholder="e.g., ord_12345 or list_6789"
                        className="bk-surface bk-focus-primary w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 text-sm font-mono-tabular text-slate-900 dark:text-slate-100"
                      />
                    </div>

                    <div>
                      <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Screenshot of Glitch or Error (optional)
                      </span>
                      <input
                        ref={ticketFileRef}
                        type="file"
                        accept="image/*"
                        onChange={handleUploadTicketScreenshot}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={uploadingScreenshot}
                        onClick={() => ticketFileRef.current?.click()}
                        className="bk-surface w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50 flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {uploadingScreenshot ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Camera className="w-4 h-4" />
                        )}
                        {screenshotUrl ? 'Change Screenshot' : 'Upload Screenshot'}
                      </button>
                    </div>
                  </div>

                  {screenshotUrl && (
                    <div className="bk-inset flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                      <img
                        src={screenshotUrl}
                        alt="Support attachment preview"
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                          Screenshot ready to submit
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setScreenshotUrl('')}
                        className="min-h-[36px] px-2.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  )}

                  {/* Privacy-safe diagnostics opt-in */}
                  <div className="bk-inset p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeDiagnostics}
                          onChange={(e) => setIncludeDiagnostics(e.target.checked)}
                          className="w-4 h-4 rounded border-slate-300"
                        />
                        <span>Include redacted device &amp; error diagnostics</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowDiagPreview((v) => !v)}
                        className="text-xs font-medium bk-primary-text hover:underline cursor-pointer"
                      >
                        {showDiagPreview ? 'Hide preview' : 'Preview data'}
                      </button>
                    </div>
                    {showDiagPreview && (
                      <p className="bk-surface text-[11px] font-mono-tabular text-slate-600 dark:text-slate-400 break-all p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                        {liveDiagnostics}
                      </p>
                    )}
                  </div>

                  {formError && (
                    <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-xs sm:text-sm text-rose-700 dark:text-rose-300">
                      {formError}
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('solutions')}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Back to Guides
                    </button>
                    <button
                      type="submit"
                      disabled={submittingTicket || uploadingScreenshot}
                      className="bk-btn-primary min-h-[44px] px-5 py-2 disabled:opacity-60 text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {submittingTicket ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      Submit Support Ticket
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {activeTab === 'tickets' && (
            <div className="space-y-6">
              {!user || !user.emailVerified ? (
                <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 text-center space-y-3">
                  <ShieldCheck className="w-8 h-8 bk-primary-text mx-auto" />
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                    Sign in to view your support tickets and safety reports.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => openAuthModal('login')}
                      className="bk-btn-primary min-h-[44px] px-5 py-2.5 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => openAuthModal('register')}
                      className="bk-btn-accent min-h-[44px] px-4 py-2.5 text-sm font-semibold cursor-pointer"
                    >
                      Register Free
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Support Tickets Split View */}
                  <section className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Support &amp; Bug Tickets ({sortedTickets.length})
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab('contact')}
                        className="bk-btn-primary min-h-[38px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        New Ticket
                      </button>
                    </div>

                    {sortedTickets.length === 0 ? (
                      <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 text-center space-y-2">
                        <p className="text-sm text-slate-600 dark:text-slate-400">
                          You have not submitted any support tickets yet.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                        {/* List */}
                        <div className="lg:col-span-5 space-y-2">
                          {sortedTickets.map((ticket) => {
                            const selected = activeTicket?.id === ticket.id;
                            const statusMeta = formatTicketStatus(ticket.status);
                            return (
                              <button
                                key={ticket.id}
                                type="button"
                                onClick={() => setSelectedTicketId(ticket.id)}
                                className={`w-full p-3.5 rounded-xl border text-left transition-colors space-y-1.5 cursor-pointer ${
                                  selected
                                    ? 'bk-active-primary'
                                    : 'bk-surface border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className={`text-xs font-semibold ${statusMeta.colorClass}`}>
                                    {statusMeta.label}
                                  </span>
                                  <span className="text-[11px] font-mono-tabular text-slate-400">
                                    {ticket.id.slice(0, 12)}
                                  </span>
                                </div>
                                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                                  {ticket.subject}
                                </p>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  {ticket.category.replace(/_/g, ' ')} · Priority: {ticket.priority}
                                </p>
                              </button>
                            );
                          })}
                        </div>

                        {/* Selected Ticket Thread */}
                        {activeTicket && (
                          <div className="bk-surface lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
                            <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-2">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <h4 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
                                    {activeTicket.subject}
                                  </h4>
                                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                                    <span>ID:</span>
                                    <span className="font-mono-tabular">{activeTicket.id}</span>
                                    <button
                                      type="button"
                                      onClick={() => void handleCopyId(activeTicket.id, 'Ticket ID')}
                                      className="bk-hover-primary inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer"
                                    >
                                      <Copy className="w-2.5 h-2.5" />
                                      Copy
                                    </button>
                                    <span aria-hidden="true">·</span>
                                    <span className={formatTicketStatus(activeTicket.status).colorClass}>
                                      {formatTicketStatus(activeTicket.status).label}
                                    </span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  {activeTicket.status !== 'resolved' && activeTicket.status !== 'closed' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void updateSupportTicketStatus({
                                          ticket: activeTicket,
                                          status: 'resolved',
                                        })
                                      }
                                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-emerald-300 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      Mark Issue Solved
                                    </button>
                                  )}
                                  {activeTicket.status === 'resolved' && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void updateSupportTicketStatus({
                                          ticket: activeTicket,
                                          status: 'open',
                                        })
                                      }
                                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
                                    >
                                      Reopen Issue
                                    </button>
                                  )}
                                </div>
                              </div>

                              <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                                {activeTicket.description}
                              </p>

                              {toSafeMediaUrl(activeTicket.screenshotUrl) && (
                                <a
                                  href={toSafeMediaUrl(activeTicket.screenshotUrl)!}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-block"
                                >
                                  <img
                                    src={toSafeMediaUrl(activeTicket.screenshotUrl)!}
                                    alt="Ticket screenshot"
                                    referrerPolicy="no-referrer"
                                    className="max-h-40 rounded-lg border border-slate-200 dark:border-slate-700 object-cover"
                                  />
                                </a>
                              )}

                              {activeTicket.resolutionNote && (
                                <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-900 dark:text-emerald-200">
                                  <span className="font-semibold">Resolution note: </span>
                                  {activeTicket.resolutionNote}
                                </div>
                              )}
                            </div>

                            {/* Conversation replies */}
                            <div className="bk-inset p-4 space-y-3 max-h-72 overflow-y-auto">
                              {ticketReplies.length === 0 ? (
                                <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                                  <Clock className="w-3.5 h-3.5" />
                                  Waiting for support specialist response. You can add extra details below anytime.
                                </p>
                              ) : (
                                ticketReplies.map((rep) => {
                                  const isSupport = rep.senderRole === 'support';
                                  return (
                                    <div
                                      key={rep.id}
                                      className={`p-3 rounded-xl border text-sm space-y-1.5 ${
                                        isSupport
                                          ? 'bk-primary-soft border'
                                          : 'bk-surface border-slate-200 dark:border-slate-800'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-2 text-xs">
                                        <span
                                          className={`font-semibold ${
                                            isSupport
                                              ? 'bk-primary-text'
                                              : 'text-slate-700 dark:text-slate-200'
                                          }`}
                                        >
                                          {rep.senderName}
                                        </span>
                                        <span className="text-slate-400">
                                          {isSupport ? 'Official Support' : 'You'}
                                        </span>
                                      </div>
                                      <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                                        {rep.message}
                                      </p>
                                      {rep.screenshotUrl && (
                                        <img
                                          src={rep.screenshotUrl}
                                          alt="Reply attachment"
                                          referrerPolicy="no-referrer"
                                          className="max-h-36 rounded-lg border border-slate-200 dark:border-slate-700 object-cover"
                                        />
                                      )}
                                    </div>
                                  );
                                })
                              )}
                            </div>

                            {activeTicket.status !== 'closed' ? (
                              <form
                                onSubmit={handleSendReply}
                                className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2"
                              >
                                {replyScreenshotUrl && (
                                  <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                                    <img
                                      src={replyScreenshotUrl}
                                      alt="Pending reply attachment"
                                      referrerPolicy="no-referrer"
                                      className="w-10 h-10 rounded object-cover border border-slate-200 dark:border-slate-700"
                                    />
                                    <span>Image ready</span>
                                    <button
                                      type="button"
                                      onClick={() => setReplyScreenshotUrl('')}
                                      className="text-rose-600 hover:underline cursor-pointer"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                )}
                                <div className="flex items-center gap-2">
                                  <input
                                    ref={replyFileRef}
                                    type="file"
                                    accept="image/*"
                                    onChange={handleUploadReplyScreenshot}
                                    className="hidden"
                                  />
                                  <button
                                    type="button"
                                    disabled={uploadingReplyImage}
                                    onClick={() => replyFileRef.current?.click()}
                                    aria-label="Attach screenshot to reply"
                                    className="min-h-[42px] min-w-[42px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50 shrink-0 cursor-pointer"
                                  >
                                    {uploadingReplyImage ? (
                                      <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                      <Camera className="w-4 h-4" />
                                    )}
                                  </button>
                                  <input
                                    type="text"
                                    maxLength={1000}
                                    value={replyText}
                                    onChange={(e) => setReplyText(e.target.value)}
                                    placeholder="Write a follow-up message to support..."
                                    className="bk-inset bk-focus-primary flex-1 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-sm text-slate-900 dark:text-slate-100"
                                  />
                                  <button
                                    type="submit"
                                    disabled={sendingReply || (!replyText.trim() && !replyScreenshotUrl)}
                                    className="bk-btn-primary min-h-[42px] px-4 disabled:opacity-50 text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    {sendingReply ? (
                                      <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                      <Send className="w-4 h-4" />
                                    )}
                                    Send
                                  </button>
                                </div>
                              </form>
                            ) : (
                              <div className="p-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                                This ticket is closed. Open a new ticket if you need further assistance.
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </section>

                  {/* Submitted Safety Reports */}
                  <section className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Submitted Product, Store &amp; Profile Reports ({sortedReports.length})
                      </h3>
                    </div>

                    {sortedReports.length === 0 ? (
                      <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                        Reports you file on ads, stores, profiles, orders, or chats appear here with live review status.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {sortedReports.map((rep: MarketplaceReport) => {
                          const st = formatTicketStatus(rep.status);
                          return (
                            <div
                              key={rep.id}
                              className="bk-surface p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className={`font-semibold ${st.colorClass}`}>{st.label}</span>
                                <button
                                  type="button"
                                  onClick={() => void handleCopyId(rep.id, 'Report ID')}
                                  className="inline-flex items-center gap-1 font-mono-tabular text-slate-400 hover:underline cursor-pointer"
                                  title="Copy full Report Reference ID"
                                >
                                  <span>{rep.id.slice(0, 12)}</span>
                                  <Copy className="w-3 h-3" />
                                </button>
                              </div>
                              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate flex items-center gap-1.5">
                                <Flag className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                                {rep.targetTitle}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                {rep.targetType} · {rep.reason}
                              </p>
                              {rep.adminNote && (
                                <p className="text-xs text-slate-700 dark:text-slate-300 pt-1 border-t border-slate-100 dark:border-slate-800">
                                  Reviewer note: {rep.adminNote}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
