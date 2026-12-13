import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Copy,
  ExternalLink,
  Flag,
  Loader2,
  LogIn,
  ShieldAlert,
  Store,
  UserX,
  X,
} from 'lucide-react';
import { useBikay } from '../context/BikayContext';
import { compressAndUploadImage } from '../lib/imageUploader';
import { recordSupportBreadcrumb } from '../lib/supportDiagnostics';
import type { ReportTargetType } from '../types/marketplace';

const REASONS_BY_TARGET: Record<ReportTargetType, string[]> = {
  listing: [
    'Suspicious / Potential Fraud',
    'Item Already Sold',
    'Fake / Counterfeit Product',
    'Wrong Category or Misleading',
    'Prohibited Item',
    'Duplicate or Spam Ad',
  ],
  service: [
    'Store / Service Fraud or Non-Delivery',
    'Refused Agreed COD Terms',
    'Misleading Store Info',
    'Impersonation or Fake Shop',
    'Harassment or Abuse',
  ],
  profile: [
    'Scam / Phishing Behavior',
    'Harassment or Abusive Language',
    'Fake Account / Impersonation',
    'Off-Platform Advance Deposit Scam',
    'Spam / Unsolicited Links',
  ],
  order: [
    'Escrow Handover Issue',
    'Damaged or Wrong Item',
    'Seller / Buyer Unresponsive',
    'Courier / COD Problem',
  ],
  message: [
    'Scam Link / Phishing Attempt',
    'Abusive or Threatening Chat',
    'Off-Platform Payment Pressure',
    'Spam Messages',
  ],
};

const QUICK_DETAILS_BY_TARGET: Record<ReportTargetType, string[]> = {
  listing: [
    'Requested advance deposit or payment outside Bikay Escrow.',
    'Photos, price, or condition do not match the actual item.',
    'Item is already sold or seller is unresponsive.',
  ],
  service: [
    'Store refused agreed Cash on Delivery or advertised price.',
    'Store details, location, or stock availability are misleading.',
    'Received abusive or unsafe communication from this store.',
  ],
  profile: [
    'Account asked to move chat or send money off-platform.',
    'Profile is impersonating a business or posting scam ads.',
    'User sent abusive, threatening, or spam messages.',
  ],
  order: [
    'Item arrived damaged, incomplete, or different from listing.',
    'Courier or seller did not follow agreed handover verification.',
    'Other party stopped responding after order confirmation.',
  ],
  message: [
    'Message contains suspicious external link or phishing ask.',
    'User pressured me to pay an advance deposit outside Escrow.',
    'Message contains harassment, threats, or unwanted spam.',
  ],
};

const TARGET_LABEL: Record<ReportTargetType, string> = {
  listing: 'Product / Ad',
  service: 'Store / Service',
  profile: 'User Profile',
  order: 'Order / Escrow',
  message: 'Chat / Message',
};

export const ReportTargetModal: React.FC = () => {
  const {
    user,
    openAuthModal,
    reportModalTarget,
    closeReportModal,
    submitReport,
    reportListing,
    blockSellerLocally,
    openSupportCenter,
    showToast,
  } = useBikay();

  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [hideLocally, setHideLocally] = useState(true);
  const [muteSellerLocally, setMuteSellerLocally] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedReportId, setSubmittedReportId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const reasons = useMemo(
    () => (reportModalTarget ? REASONS_BY_TARGET[reportModalTarget.targetType] : []),
    [reportModalTarget]
  );

  const quickDetails = useMemo(
    () => (reportModalTarget ? QUICK_DETAILS_BY_TARGET[reportModalTarget.targetType] : []),
    [reportModalTarget]
  );

  useEffect(() => {
    if (!reportModalTarget) return;
    const defaultReasons = REASONS_BY_TARGET[reportModalTarget.targetType] || [];
    setReason(reportModalTarget.prefillReason || defaultReasons[0] || '');
    setDetails(reportModalTarget.prefillDetails || '');
    setEvidenceUrl('');
    setHideLocally(reportModalTarget.targetType === 'listing');
    setMuteSellerLocally(
      reportModalTarget.targetType === 'profile' || reportModalTarget.targetType === 'service'
    );
    setSubmittedReportId(null);
    setErrorMsg(null);
  }, [reportModalTarget]);

  useEffect(() => {
    if (!reportModalTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeReportModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reportModalTarget, closeReportModal]);

  if (!reportModalTarget) return null;

  const targetType = reportModalTarget.targetType;
  const hasOwnerToMute = Boolean(
    reportModalTarget.targetOwnerId && reportModalTarget.targetOwnerId !== user?.uid
  );

  const handleUploadEvidence = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingImage(true);
    setErrorMsg(null);
    try {
      const url = await compressAndUploadImage(file);
      setEvidenceUrl(url);
      showToast('Screenshot attached to report');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not upload screenshot.';
      recordSupportBreadcrumb('report_evidence', msg);
      setErrorMsg(msg);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!reason.trim()) {
      setErrorMsg('Please select a reason for your report.');
      return;
    }
    if (details.trim().length < 5) {
      setErrorMsg('Please write at least 5 characters or tap a quick summary below.');
      return;
    }

    setSubmitting(true);
    try {
      const reportId = await submitReport({
        targetType,
        targetId: reportModalTarget.targetId,
        targetTitle: reportModalTarget.targetTitle,
        targetOwnerId: reportModalTarget.targetOwnerId,
        reason,
        details: details.trim(),
        evidenceUrl: evidenceUrl || undefined,
        hideLocally,
        blockSellerLocally: hasOwnerToMute ? muteSellerLocally : false,
      });
      if (reportId) {
        setSubmittedReportId(reportId);
      } else {
        setErrorMsg('Please sign in or register to send a verified safety report.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuestLocalAction = () => {
    if (targetType === 'listing') {
      reportListing(reportModalTarget.targetId, reason || 'Hidden by viewer');
    } else if (hasOwnerToMute && reportModalTarget.targetOwnerId) {
      blockSellerLocally(reportModalTarget.targetOwnerId, reportModalTarget.targetTitle);
    }
    closeReportModal();
  };

  const handleCopyReportId = async () => {
    if (!submittedReportId) return;
    try {
      await navigator.clipboard.writeText(submittedReportId);
      showToast('Report Reference ID copied');
    } catch {
      showToast('Could not copy Reference ID');
    }
  };

  const TargetIcon =
    targetType === 'service'
      ? Store
      : targetType === 'profile'
      ? UserX
      : targetType === 'message' || targetType === 'order'
      ? ShieldAlert
      : Flag;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-target-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeReportModal();
      }}
    >
      <div className="bk-surface w-full sm:max-w-xl border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="bk-control w-10 h-10 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 flex items-center justify-center shrink-0">
              <TargetIcon className="w-5 h-5 text-rose-600 dark:text-rose-400" />
            </div>
            <div className="min-w-0">
              <h2
                id="report-target-modal-title"
                className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 truncate"
              >
                Report {TARGET_LABEL[targetType]}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {reportModalTarget.targetTitle}
                {reportModalTarget.subtitle ? ` · ${reportModalTarget.subtitle}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeReportModal}
            aria-label="Close report dialog"
            className="bk-control min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {submittedReportId ? (
            <div className="py-4 space-y-4">
              <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 space-y-2.5">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold text-sm">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  Report Received by Trust &amp; Safety
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  Thank you for helping keep Bikay safe. Our moderation team reviews every report and updates you in your notifications.
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                  <span>Reference ID:</span>
                  <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                    {submittedReportId}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyReportId()}
                    className="bk-control bk-hover-primary inline-flex items-center gap-1 border border-slate-300 dark:border-slate-700 bk-surface px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    Copy ID
                  </button>
                  <span aria-hidden="true">·</span>
                  <span>Status: Open</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    closeReportModal();
                    openSupportCenter({ initialTab: 'tickets' });
                  }}
                  className="bk-control min-h-[44px] px-4 py-2 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ExternalLink className="w-4 h-4" />
                  Track in Support Center
                </button>
                <button
                  type="button"
                  onClick={closeReportModal}
                  className="bk-btn-primary min-h-[44px] px-5 py-2 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : !user || !user.emailVerified ? (
            <div className="space-y-4">
              <div className="bk-control p-4 border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 space-y-2">
                <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-semibold text-sm">
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  Sign in to submit an official safety report
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  Verified sign-in prevents spam reports and lets you track our Trust &amp; Safety decision in real time.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="bk-btn-primary min-h-[44px] px-5 py-2.5 text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('register')}
                  className="bk-btn-accent min-h-[44px] px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Register Free
                </button>
                {(targetType === 'listing' || hasOwnerToMute) && (
                  <button
                    type="button"
                    onClick={handleGuestLocalAction}
                    className="bk-control min-h-[44px] px-4 py-2.5 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {targetType === 'listing'
                      ? 'Hide Ad on This Device Only'
                      : 'Hide Listings From Seller Locally'}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <form id="report-target-form" onSubmit={handleSubmit} className="space-y-4">
              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Select a reason
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {reasons.map((item) => {
                    const selected = reason === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setReason(item)}
                        className={`bk-control min-h-[44px] px-3.5 py-2.5 border text-left text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                          selected
                            ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
                            : 'border-slate-200 dark:border-slate-800 bk-surface text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="report-details-input"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    What happened?
                  </label>
                  <span className="text-xs font-mono-tabular text-slate-400">
                    {details.length}/1000
                  </span>
                </div>
                <textarea
                  id="report-details-input"
                  rows={4}
                  maxLength={1000}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Share specific details or tap a quick summary below..."
                  className="bk-control w-full border border-slate-200 dark:border-slate-700 bk-surface px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {quickDetails.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        setDetails((prev) =>
                          prev.trim()
                            ? prev.includes(preset)
                              ? prev
                              : `${prev.trim()}\n${preset}`.slice(0, 1000)
                            : preset
                        )
                      }
                      className="bk-control bk-hover-primary border border-slate-200 dark:border-slate-700 bk-inset px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300 text-left cursor-pointer"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Screenshot evidence */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Screenshot or evidence (optional)
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadEvidence}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
                  >
                    {uploadingImage ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Camera className="w-3.5 h-3.5" />
                    )}
                    {evidenceUrl ? 'Replace Screenshot' : 'Attach Screenshot'}
                  </button>
                </div>

                {evidenceUrl && (
                  <div className="flex items-center gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset">
                    <img
                      src={evidenceUrl}
                      alt="Uploaded report evidence"
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                        Screenshot attached
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Only visible to Trust &amp; Safety reviewers
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEvidenceUrl('')}
                      className="min-h-[36px] px-2.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              {(targetType === 'listing' || hasOwnerToMute) && (
                <div className="space-y-1.5 pt-1 border-t border-slate-100 dark:border-slate-800/70">
                  {targetType === 'listing' && (
                    <label className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 cursor-pointer select-none min-h-[36px]">
                      <input
                        type="checkbox"
                        checked={hideLocally}
                        onChange={(e) => setHideLocally(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 accent-[var(--bk-primary)]"
                      />
                      <span>Also hide this listing from my feed right away</span>
                    </label>
                  )}
                  {hasOwnerToMute && (
                    <label className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 cursor-pointer select-none min-h-[36px]">
                      <input
                        type="checkbox"
                        checked={muteSellerLocally}
                        onChange={(e) => setMuteSellerLocally(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 accent-[var(--bk-primary)]"
                      />
                      <span>Hide all listings from this seller / store on my device</span>
                    </label>
                  )}
                </div>
              )}

              {errorMsg && (
                <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-xs sm:text-sm text-rose-700 dark:text-rose-300 space-y-1.5">
                  <p>{errorMsg}</p>
                </div>
              )}
            </form>
          )}
        </div>

        {/* Footer */}
        {!submittedReportId && user && user.emailVerified && (
          <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-[#091110]/70">
            <button
              type="button"
              onClick={() => {
                const refId = reportModalTarget.targetId;
                const title = reportModalTarget.targetTitle;
                closeReportModal();
                openSupportCenter({
                  initialTab: 'contact',
                  initialCategory: 'report_abuse',
                  prefillSubject: `Urgent issue with ${TARGET_LABEL[targetType]}: ${title.slice(0, 60)}`,
                  relatedId: refId,
                });
              }}
              className="bk-primary-text min-h-[44px] text-xs font-medium hover:underline underline-offset-2 text-left cursor-pointer"
            >
              Need 2-way support chat instead?
            </button>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={closeReportModal}
                className="bk-control min-h-[44px] px-4 py-2 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800/60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="report-target-form"
                disabled={submitting || uploadingImage}
                className="bk-control min-h-[44px] px-5 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Submit Report
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
