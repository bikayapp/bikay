import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Award,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  Gift,
  KeyRound,
  Landmark,
  Loader2,
  Lock,
  QrCode,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Unlock,
  UserCheck,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { convertCurrency, formatCurrency } from '../data/localization';
import { getCountryMarketToolkit } from '../data/countryMarketPresets';
import { useBikay } from '../context/BikayContext';
import {
  getWalletLimits,
  WALLET_REWARD_CATALOG,
} from '../lib/walletSecurity';
import type { UserPublic, WalletTransactionType } from '../types/marketplace';
import { ToggleSwitch } from './ToggleSwitch';

type WalletTab =
  | 'overview'
  | 'deposit'
  | 'withdraw'
  | 'transfer'
  | 'gifts_rewards'
  | 'security';

const BASE_INTL_WIRE = {
  id: 'wire_intl',
  label: 'International Wire / SWIFT',
  placeholder: 'SWIFT / Account Number',
};

const TX_TYPE_LABELS: Record<WalletTransactionType, string> = {
  topup: 'Deposit',
  purchase: 'Escrow Pay',
  refund: 'Refund',
  withdraw: 'Withdrawal',
  transfer_out: 'Sent (P2P)',
  transfer_in: 'Received (P2P)',
  gift_sent: 'Gift Sent',
  gift_received: 'Gift Claimed',
  reward: 'Reward',
  admin_adjustment: 'Admin Adjustment',
};

const INFLOW_TYPES = new Set<WalletTransactionType>([
  'topup',
  'refund',
  'transfer_in',
  'gift_received',
  'reward',
]);

/**
 * Deterministic visual QR-style matrix generated from the user's Wallet ID.
 */
const WalletQrGraphic: React.FC<{ value: string }> = ({ value }) => {
  const size = 15;
  const cells = useMemo(() => {
    let seed = 2166136261;
    for (let i = 0; i < value.length; i += 1) {
      seed ^= value.charCodeAt(i);
      seed = Math.imul(seed, 16777619);
    }
    const grid: boolean[] = [];
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        const isTopLeft = r < 4 && c < 4;
        const isTopRight = r < 4 && c >= size - 4;
        const isBottomLeft = r >= size - 4 && c < 4;
        if (isTopLeft || isTopRight || isBottomLeft) {
          const lr = r < 4 ? r : r - (size - 4);
          const lc = c < 4 ? c : c - (size - 4);
          const border = lr === 0 || lr === 3 || lc === 0 || lc === 3;
          const center = lr >= 1 && lr <= 2 && lc >= 1 && lc <= 2;
          grid.push(border || center);
        } else {
          seed ^= (r * 31 + c * 17) & 0xff;
          seed = Math.imul(seed, 16777619);
          grid.push((seed >>> 0) % 2 === 0);
        }
      }
    }
    return grid;
  }, [value]);

  return (
    <div
      className="inline-grid gap-[2px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-3"
      style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
      aria-label="Wallet Receive QR Graphic"
    >
      {cells.map((filled, idx) => (
        <span
          key={idx}
          className={`h-2.5 w-2.5 rounded-[1px] ${filled ? 'bg-[#0B1211]' : 'bg-slate-100'}`}
        />
      ))}
    </div>
  );
};

export const WalletModal: React.FC = () => {
  const {
    user,
    userPublic,
    homeCountry,
    currency,
    wallet,
    walletTransactions,
    walletTransfers,
    isWalletEnabled,
    isWalletDepositEnabled,
    isWalletWithdrawEnabled,
    isWalletP2PEnabled,
    isWalletGiftsRewardsEnabled,
    isWalletSecurityLocksEnabled,
    walletDisabledReason,
    showWalletModal,
    setShowWalletModal,
    ensureWalletInitialized,
    topUpWallet,
    withdrawFromWallet,
    searchWalletRecipients,
    sendWalletTransfer,
    requestWalletPayment,
    claimWalletTransferOrGift,
    cancelOrDeclineWalletTransfer,
    claimWalletReward,
    updateWalletSecurityAndPrivacy,
    openAuthModal,
    showToast,
  } = useBikay();

  const [tab, setTab] = useState<WalletTab>('overview');
  const [busy, setBusy] = useState(false);

  // Deposit state
  const [depositMethod, setDepositMethod] = useState<string>('card');
  const [depositAmount, setDepositAmount] = useState('2500');
  const [depositNote, setDepositNote] = useState('');

  // Withdraw state
  const [withdrawMethod, setWithdrawMethod] = useState<string>('bank_iban');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawDest, setWithdrawDest] = useState('');
  const [withdrawPin, setWithdrawPin] = useState('');

  // Send / Receive P2P state
  const [p2pSubTab, setP2pSubTab] = useState<'send' | 'receive' | 'request'>('send');
  const [recipientQuery, setRecipientQuery] = useState('');
  const [recipientResults, setRecipientResults] = useState<UserPublic[]>([]);
  const [searchingRecipients, setSearchingRecipients] = useState(false);
  const [selectedRecipient, setSelectedRecipient] = useState<UserPublic | null>(null);
  const [p2pAmount, setP2pAmount] = useState('');
  const [p2pNote, setP2pNote] = useState('');
  const [p2pPin, setP2pPin] = useState('');

  // Gifts & Rewards state
  const [giftMode, setGiftMode] = useState<'code' | 'direct'>('code');
  const [giftRecipient, setGiftRecipient] = useState<UserPublic | null>(null);
  const [giftQuery, setGiftQuery] = useState('');
  const [giftSearchResults, setGiftSearchResults] = useState<UserPublic[]>([]);
  const [giftAmount, setGiftAmount] = useState('500');
  const [giftMessage, setGiftMessage] = useState('');
  const [giftAnonymous, setGiftAnonymous] = useState(false);
  const [giftPin, setGiftPin] = useState('');
  const [lastCreatedGiftCode, setLastCreatedGiftCode] = useState<string | null>(null);
  const [redeemCodeInput, setRedeemCodeInput] = useState('');

  // Security & Privacy state
  const [currentPinInput, setCurrentPinInput] = useState('');
  const [newPinInput, setNewPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Ledger filter
  const [ledgerFilter, setLedgerFilter] = useState<'all' | 'inflow' | 'outflow' | 'gifts_rewards'>('all');

  const walletCurrency = wallet?.currency || userPublic?.preferredCurrency || homeCountry.currency;
  const activeCountryCode = userPublic?.countryCode || homeCountry.code;
  const countryToolkit = useMemo(
    () => getCountryMarketToolkit(activeCountryCode),
    [activeCountryCode]
  );

  const depositMethods = useMemo(() => {
    const mapped = countryToolkit.paymentRails
      .filter((r) => r.kind !== 'cod')
      .map((r) => ({
        id: r.id,
        label: r.label,
        hint: r.hint,
        icon:
          r.kind === 'wallet'
            ? Smartphone
            : r.kind === 'bank'
            ? Landmark
            : CreditCard,
      }));
    if (mapped.length > 0) return mapped;
    return [
      { id: 'card', label: 'Debit / Credit Card', icon: CreditCard, hint: 'Visa / Mastercard' },
      { id: 'bank_iban', label: 'Bank Transfer / IBAN', icon: Landmark, hint: countryToolkit.ibanOrBankHint },
    ];
  }, [countryToolkit]);

  const withdrawMethods = useMemo(() => {
    const payoutRails = countryToolkit.paymentRails
      .filter((r) => r.kind === 'bank' || r.kind === 'wallet')
      .map((r) => ({
        id: r.id,
        label: r.label,
        placeholder: r.withdrawPlaceholder || countryToolkit.ibanOrBankHint,
      }));
    const list =
      payoutRails.length > 0
        ? payoutRails
        : [{ id: 'bank_iban', label: 'Bank Account / IBAN', placeholder: countryToolkit.ibanOrBankHint }];
    return [...list, BASE_INTL_WIRE];
  }, [countryToolkit]);

  useEffect(() => {
    if (!depositMethods.some((m) => m.id === depositMethod) && depositMethods[0]) {
      setDepositMethod(depositMethods[0].id);
    }
  }, [depositMethods, depositMethod]);

  useEffect(() => {
    if (!withdrawMethods.some((m) => m.id === withdrawMethod) && withdrawMethods[0]) {
      setWithdrawMethod(withdrawMethods[0].id);
    }
  }, [withdrawMethods, withdrawMethod]);

  const balance = wallet?.balance ?? 0;
  const hideBalance = Boolean(wallet?.hideBalanceInHeader);
  const hasPinSet = Boolean(wallet?.pinHash && wallet.pinHash.length > 10);
  const pinRequiredForSpend = hasPinSet && wallet?.requirePinForSpend !== false;

  const limits = useMemo(
    () => getWalletLimits(userPublic?.verificationStatus, walletCurrency, wallet?.dailyLimitUsd),
    [userPublic?.verificationStatus, walletCurrency, wallet?.dailyLimitUsd]
  );

  useEffect(() => {
    if (showWalletModal && user?.emailVerified && isWalletEnabled && !wallet) {
      void ensureWalletInitialized();
    }
  }, [showWalletModal, user?.emailVerified, isWalletEnabled, wallet, ensureWalletInitialized]);

  useEffect(() => {
    if (!showWalletModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowWalletModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showWalletModal, setShowWalletModal]);

  useEffect(() => {
    if (!showWalletModal || (tab !== 'transfer' && tab !== 'gifts_rewards')) return;
    let active = true;
    const q = tab === 'transfer' ? recipientQuery : giftQuery;
    const timer = window.setTimeout(async () => {
      setSearchingRecipients(true);
      const list = await searchWalletRecipients(q);
      if (!active) return;
      if (tab === 'transfer') setRecipientResults(list);
      else setGiftSearchResults(list);
      setSearchingRecipients(false);
    }, 220);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [showWalletModal, tab, recipientQuery, giftQuery, searchWalletRecipients]);

  const sortedTx = useMemo(() => {
    const getSec = (val: unknown) => {
      if (val && typeof val === 'object' && 'seconds' in val) {
        return Number((val as { seconds?: number }).seconds) || 0;
      }
      return 0;
    };
    return [...walletTransactions]
      .filter((tx) => {
        if (ledgerFilter === 'inflow') return INFLOW_TYPES.has(tx.type);
        if (ledgerFilter === 'outflow') return !INFLOW_TYPES.has(tx.type) && tx.type !== 'admin_adjustment';
        if (ledgerFilter === 'gifts_rewards') {
          return tx.type === 'gift_sent' || tx.type === 'gift_received' || tx.type === 'reward';
        }
        return true;
      })
      .sort((a, b) => getSec(b.createdAt) - getSec(a.createdAt));
  }, [walletTransactions, ledgerFilter]);

  const incomingPendingTransfers = useMemo(
    () =>
      walletTransfers.filter(
        (tr) => tr.recipientId === user?.uid && tr.status === 'pending'
      ),
    [walletTransfers, user?.uid]
  );

  const outgoingPendingTransfers = useMemo(
    () =>
      walletTransfers.filter(
        (tr) =>
          tr.senderId === user?.uid &&
          (tr.status === 'pending' || tr.status === 'declined')
      ),
    [walletTransfers, user?.uid]
  );

  const presets = useMemo(() => {
    const baseUsd = [25, 100, 250, 500];
    return baseUsd.map((usd) => {
      const val = Math.round(convertCurrency(usd, 'USD', walletCurrency));
      return Math.max(1, val);
    });
  }, [walletCurrency]);

  const copyText = (val: string, label: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedId(label);
    showToast(`Copied ${label}`);
    window.setTimeout(() => setCopiedId(null), 1800);
  };

  const handleExportCsv = () => {
    const headers = ['ID', 'Type', 'Amount', 'Currency', 'Balance After', 'Method', 'Counterparty', 'Note', 'Status'];
    const rows = sortedTx.map((tx) => [
      tx.id,
      TX_TYPE_LABELS[tx.type] || tx.type,
      String(tx.amount),
      tx.currency,
      String(tx.balanceAfter),
      tx.method || '',
      tx.counterpartyLabel || '',
      `"${(tx.note || '').replace(/"/g, '""')}"`,
      tx.status,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bikay-wallet-statement-${user?.uid?.slice(0, 6) || 'user'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded wallet CSV statement');
  };

  if (!showWalletModal) return null;

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(depositAmount);
    if (!Number.isFinite(val) || val <= 0) return;
    setBusy(true);
    try {
      const methodLabel =
        depositMethods.find((m) => m.id === depositMethod)?.label || depositMethod;
      const ok = await topUpWallet(
        val,
        depositNote.trim() || `Deposit via ${methodLabel}`,
        depositMethod
      );
      if (ok) {
        setDepositNote('');
        setTab('overview');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(withdrawAmount);
    if (!Number.isFinite(val) || val <= 0 || !withdrawDest.trim()) return;
    setBusy(true);
    try {
      const methodLabel =
        withdrawMethods.find((m) => m.id === withdrawMethod)?.label || withdrawMethod;
      const ok = await withdrawFromWallet(
        val,
        `${methodLabel}: ${withdrawDest.trim()}`,
        withdrawMethod,
        withdrawPin
      );
      if (ok) {
        setWithdrawAmount('');
        setWithdrawDest('');
        setWithdrawPin('');
        setTab('overview');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSendP2P = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(p2pAmount);
    if (!Number.isFinite(val) || val <= 0 || !selectedRecipient) return;
    setBusy(true);
    try {
      if (p2pSubTab === 'request') {
        const ok = await requestWalletPayment({
          payer: selectedRecipient,
          amount: val,
          note: p2pNote || 'Payment request',
        });
        if (ok) {
          setP2pAmount('');
          setP2pNote('');
        }
      } else {
        const res = await sendWalletTransfer({
          kind: 'p2p',
          recipient: selectedRecipient,
          amount: val,
          note: p2pNote || 'Wallet P2P transfer',
          pin: p2pPin,
        });
        if (res.ok) {
          setP2pAmount('');
          setP2pNote('');
          setP2pPin('');
          setTab('overview');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSendGift = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(giftAmount);
    if (!Number.isFinite(val) || val <= 0) return;
    setBusy(true);
    try {
      const res = await sendWalletTransfer({
        kind: 'gift',
        recipient: giftMode === 'direct' ? giftRecipient : null,
        shareableCodeOnly: giftMode === 'code',
        amount: val,
        note: giftMessage || 'Best wishes from Bikay Wallet!',
        isAnonymous: giftAnonymous,
        pin: giftPin,
      });
      if (res.ok) {
        setGiftMessage('');
        setGiftPin('');
        if (res.claimCode) {
          setLastCreatedGiftCode(res.claimCode);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRedeemCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!redeemCodeInput.trim()) return;
    setBusy(true);
    try {
      const ok = await claimWalletTransferOrGift(redeemCodeInput.trim());
      if (ok) {
        setRedeemCodeInput('');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPinInput !== confirmPinInput) {
      showToast('New PIN and confirmation do not match.');
      return;
    }
    setBusy(true);
    try {
      const ok = await updateWalletSecurityAndPrivacy({
        currentPin: currentPinInput,
        newPin: newPinInput,
        requirePinForSpend: true,
      });
      if (ok) {
        setCurrentPinInput('');
        setNewPinInput('');
        setConfirmPinInput('');
      }
    } finally {
      setBusy(false);
    }
  };

  const TABS: { id: WalletTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: Wallet, badge: incomingPendingTransfers.length || undefined },
    { id: 'deposit', label: 'Deposit', icon: ArrowDownLeft },
    { id: 'withdraw', label: 'Withdraw', icon: ArrowUpRight },
    { id: 'transfer', label: 'Send & Receive', icon: Send },
    { id: 'gifts_rewards', label: 'Gifts & Rewards', icon: Gift },
    { id: 'security', label: 'Security & Privacy', icon: KeyRound },
  ];

  const maskedBalanceText = '••••••';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-xs p-0 sm:p-4"
      onClick={() => setShowWalletModal(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Marketplace Wallet"
    >
      <div
        className="bk-surface w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 sm:px-6 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="bk-btn-primary flex h-10 w-10 items-center justify-center shrink-0">
              <Wallet className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Marketplace Wallet
              </h2>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {userPublic?.username ? `@${userPublic.username} · ` : ''}
                {limits.tierLabel} · Escrow, P2P, Gifts &amp; Rewards
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowWalletModal(false)}
            aria-label="Close Wallet"
            className="bk-control inline-flex h-11 w-11 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs Bar */}
        {user && user.emailVerified && (
          <div className="bk-inset flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-slate-200 dark:border-slate-800 rounded-none px-4 sm:px-6 py-2.5">
            {TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`bk-control inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[42px] cursor-pointer transition-colors ${
                    active
                      ? 'bk-btn-primary'
                      : 'border border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.label}</span>
                  {item.badge ? (
                    <span
                      className={`font-mono-tabular text-[11px] font-bold ${
                        active ? 'text-amber-200' : 'bk-accent-text'
                      }`}
                    >
                      ({item.badge})
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {!user ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-inset p-6 text-center space-y-3">
              <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                Sign in to access your Marketplace Wallet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Deposit, pay with escrow protection, send P2P transfers, claim gifts &amp; rewards, and manage PIN privacy.
              </p>
              <button
                type="button"
                onClick={() => {
                  setShowWalletModal(false);
                  openAuthModal('login');
                }}
                className="bk-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold cursor-pointer min-h-[44px]"
              >
                Sign In / Register
              </button>
            </div>
          ) : (
            <>
              {/* Admin Off / Freeze Warning Banner */}
              {!isWalletEnabled && (
                <div className="rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-4 flex items-start gap-3">
                  <ShieldAlert className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs">
                    <p className="font-semibold text-rose-800 dark:text-rose-200">
                      Wallet Access Turned OFF by Admin
                    </p>
                    <p className="text-rose-700 dark:text-rose-300">
                      {walletDisabledReason || 'Your wallet is currently disabled or frozen by Admin. You may still browse and use Cash on Delivery (COD).'}
                    </p>
                  </div>
                </div>
              )}

              {/* User Self-Lock Banner */}
              {isWalletEnabled && wallet?.selfLocked && (
                <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs">
                    <Lock className="h-4 w-4 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-amber-900 dark:text-amber-200">
                        Wallet Self-Lock Active
                      </p>
                      <p className="text-amber-800 dark:text-amber-300">
                        All deposits, withdrawals, sends, gifts, and wallet payments are paused by your security lock.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('security')}
                    className="rounded-xl bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Unlock in Security
                  </button>
                </div>
              )}

              {/* Balance Card */}
              <div
                className="rounded-2xl border border-white/15 text-white p-5 sm:p-6 space-y-4"
                style={{ backgroundColor: 'var(--bk-primary)' }}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-medium text-emerald-100/80 uppercase tracking-wider">
                        Available Balance ({walletCurrency})
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          void updateWalletSecurityAndPrivacy({
                            hideBalanceInHeader: !hideBalance,
                          })
                        }
                        aria-label={hideBalance ? 'Show wallet balance' : 'Hide wallet balance'}
                        className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-0.5 text-[11px] font-medium text-emerald-100 hover:bg-white/20 cursor-pointer"
                      >
                        {hideBalance ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                        {hideBalance ? 'Show' : 'Mask'}
                      </button>
                    </div>
                    <p className="mt-1 font-mono-tabular text-3xl sm:text-4xl font-bold tracking-tight">
                      {hideBalance
                        ? `${maskedBalanceText} ${walletCurrency}`
                        : formatCurrency(balance, walletCurrency, walletCurrency)}
                    </p>
                    {!hideBalance && currency !== walletCurrency && (
                      <p className="mt-0.5 font-mono-tabular text-xs text-emerald-100/80">
                        ≈ {formatCurrency(balance, walletCurrency, currency)} in {currency}
                      </p>
                    )}
                  </div>

                  <div className="text-right space-y-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-100">
                      {!isWalletEnabled ? (
                        <>
                          <XCircle className="h-3.5 w-3.5 text-rose-300" />
                          <span>Admin Paused</span>
                        </>
                      ) : wallet?.selfLocked ? (
                        <>
                          <Lock className="h-3.5 w-3.5 text-amber-300" />
                          <span>Self-Locked</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                          <span>Active · {hasPinSet ? 'PIN Protected' : 'Standard'}</span>
                        </>
                      )}
                    </span>
                    <p className="text-[11px] text-emerald-100/75">
                      {userPublic?.verificationStatus === 'verified' ? 'KYC Verified' : 'Unverified KYC'} · Daily Transfer Cap{' '}
                      <span className="font-mono-tabular">
                        {limits.transferDisplay.toLocaleString()} {walletCurrency}
                      </span>
                    </p>
                  </div>
                </div>

                {/* 4-Stat Ledger Summary Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-white/15 text-xs">
                  <div>
                    <span className="block text-[11px] text-emerald-100/70">Deposited</span>
                    <span className="font-mono-tabular font-semibold">
                      {hideBalance ? '••••' : `${(wallet?.totalTopUp ?? 0).toLocaleString()} ${walletCurrency}`}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-emerald-100/70">Received</span>
                    <span className="font-mono-tabular font-semibold">
                      {hideBalance ? '••••' : `${(wallet?.totalReceived ?? 0).toLocaleString()} ${walletCurrency}`}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-emerald-100/70">Spent / Sent</span>
                    <span className="font-mono-tabular font-semibold">
                      {hideBalance ? '••••' : `${(wallet?.totalSpent ?? 0).toLocaleString()} ${walletCurrency}`}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-emerald-100/70">Withdrawn</span>
                    <span className="font-mono-tabular font-semibold">
                      {hideBalance ? '••••' : `${(wallet?.totalWithdrawn ?? 0).toLocaleString()} ${walletCurrency}`}
                    </span>
                  </div>
                </div>
              </div>

              {/* TAB 1: OVERVIEW & LEDGER */}
              {tab === 'overview' && (
                <div className="space-y-5">
                  {/* Pending Incoming Transfers / Gifts / Payment Requests */}
                  {incomingPendingTransfers.length > 0 && (
                    <div className="rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/25 p-4 space-y-3">
                      <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                        <Sparkles className="h-3.5 w-3.5" />
                        Action Required ({incomingPendingTransfers.length} incoming)
                      </p>
                      <div className="space-y-2">
                        {incomingPendingTransfers.map((tr) => (
                          <div
                            key={tr.id}
                            className="bk-surface flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 dark:border-emerald-900 px-3.5 py-2.5"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-white">
                                {tr.kind === 'gift'
                                  ? `Gift from ${tr.senderName}`
                                  : tr.kind === 'request'
                                  ? `Payment Request from ${tr.senderName}`
                                  : `Transfer from ${tr.senderName}`}{' '}
                                ·{' '}
                                <span className="font-mono-tabular bk-primary-text">
                                  {formatCurrency(tr.amount, tr.currency, walletCurrency)}
                                </span>
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {tr.note}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={async () => {
                                  let pinArg: string | undefined;
                                  if (tr.kind === 'request' && pinRequiredForSpend) {
                                    setTab('transfer');
                                    setP2pSubTab('receive');
                                    showToast('Enter your Wallet Security PIN in Receive to authorize payment requests.');
                                    return;
                                  }
                                  setBusy(true);
                                  await claimWalletTransferOrGift(tr, pinArg);
                                  setBusy(false);
                                }}
                                className="bk-btn-primary px-3 py-1.5 text-xs font-semibold cursor-pointer"
                              >
                                {tr.kind === 'request' ? 'Review & Pay' : 'Accept to Wallet'}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={async () => {
                                  setBusy(true);
                                  await cancelOrDeclineWalletTransfer(tr);
                                  setBusy(false);
                                }}
                                className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
                              >
                                Decline
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Quick Actions Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setTab('deposit')}
                      className="bk-inset bk-hover-primary flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-left cursor-pointer min-h-[54px]"
                    >
                      <ArrowDownLeft className="h-4 w-4 text-emerald-600 shrink-0" />
                      <div>
                        <span className="block text-xs font-semibold text-slate-900 dark:text-white">Deposit</span>
                        <span className="block text-[11px] text-slate-500">Card, Bank, Mobile</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('withdraw')}
                      className="bk-inset bk-hover-primary flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-left cursor-pointer min-h-[54px]"
                    >
                      <ArrowUpRight className="h-4 w-4 bk-accent-text shrink-0" />
                      <div>
                        <span className="block text-xs font-semibold text-slate-900 dark:text-white">Withdraw</span>
                        <span className="block text-[11px] text-slate-500">IBAN &amp; Mobile Payout</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTab('transfer');
                        setP2pSubTab('send');
                      }}
                      className="bk-inset bk-hover-primary flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-left cursor-pointer min-h-[54px]"
                    >
                      <Send className="h-4 w-4 bk-primary-text shrink-0" />
                      <div>
                        <span className="block text-xs font-semibold text-slate-900 dark:text-white">Send Money</span>
                        <span className="block text-[11px] text-slate-500">Pay @username</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTab('transfer');
                        setP2pSubTab('receive');
                      }}
                      className="bk-inset bk-hover-primary flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-left cursor-pointer min-h-[54px]"
                    >
                      <QrCode className="h-4 w-4 bk-primary-text shrink-0" />
                      <div>
                        <span className="block text-xs font-semibold text-slate-900 dark:text-white">Receive &amp; QR</span>
                        <span className="block text-[11px] text-slate-500">Wallet ID &amp; Requests</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('gifts_rewards')}
                      className="bk-inset bk-hover-primary flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-left cursor-pointer min-h-[54px]"
                    >
                      <Gift className="h-4 w-4 bk-accent-text shrink-0" />
                      <div>
                        <span className="block text-xs font-semibold text-slate-900 dark:text-white">Gifts &amp; Rewards</span>
                        <span className="block text-[11px] text-slate-500">Vouchers &amp; Bonuses</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('security')}
                      className="bk-inset bk-hover-primary flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-left cursor-pointer min-h-[54px]"
                    >
                      <KeyRound className="h-4 w-4 text-slate-600 dark:text-slate-300 shrink-0" />
                      <div>
                        <span className="block text-xs font-semibold text-slate-900 dark:text-white">Security &amp; PIN</span>
                        <span className="block text-[11px] text-slate-500">Limits &amp; Privacy</span>
                      </div>
                    </button>
                  </div>

                  {/* Ledger Activity */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        Wallet Activity ({sortedTx.length})
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(['all', 'inflow', 'outflow', 'gifts_rewards'] as const).map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setLedgerFilter(f)}
                            className={`bk-control px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                              ledgerFilter === f
                                ? 'bk-btn-primary'
                                : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {f === 'all'
                              ? 'All'
                              : f === 'inflow'
                              ? 'Money In'
                              : f === 'outflow'
                              ? 'Money Out'
                              : 'Gifts & Rewards'}
                          </button>
                        ))}
                        {sortedTx.length > 0 && (
                          <button
                            type="button"
                            onClick={handleExportCsv}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Download className="h-3 w-3" />
                            CSV
                          </button>
                        )}
                      </div>
                    </div>

                    {sortedTx.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                        No wallet transactions match this filter yet.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {sortedTx.map((tx) => {
                          const isCredit = INFLOW_TYPES.has(tx.type);
                          return (
                            <div
                              key={tx.id}
                              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset px-4 py-3"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                  {TX_TYPE_LABELS[tx.type] || tx.type}
                                  {tx.counterpartyLabel ? ` · ${tx.counterpartyLabel}` : ''}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                  {tx.note}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <p
                                  className={`font-mono-tabular text-sm font-bold ${
                                    isCredit
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-slate-900 dark:text-white'
                                  }`}
                                >
                                  {hideBalance
                                    ? '••••'
                                    : `${isCredit ? '+' : '-'}${tx.amount.toLocaleString()} ${tx.currency}`}
                                </p>
                                <p className="font-mono-tabular text-[11px] text-slate-400">
                                  Bal: {hideBalance ? '••••' : `${tx.balanceAfter.toLocaleString()} ${tx.currency}`}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: DEPOSIT */}
              {tab === 'deposit' && (
                <form onSubmit={(e) => void handleDeposit(e)} className="space-y-4">
                  {!isWalletDepositEnabled ? (
                    <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-4 text-xs text-rose-700 dark:text-rose-300">
                      Wallet deposits are currently disabled by Admin for your account or region.
                    </div>
                  ) : (
                    <>
                      <div className="space-y-2">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Choose Deposit Channel ({countryToolkit.countryName || activeCountryCode})
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {depositMethods.map((m) => {
                            const Icon = m.icon;
                            const active = depositMethod === m.id;
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => setDepositMethod(m.id)}
                                className={`bk-control flex items-center gap-3 border p-3 text-left cursor-pointer transition-colors ${
                                  active
                                    ? 'bk-active-primary'
                                    : 'bk-inset border-slate-200 dark:border-slate-800'
                                }`}
                              >
                                <Icon className="h-4 w-4 bk-primary-text shrink-0" />
                                <div className="min-w-0">
                                  <span className="block text-xs font-semibold text-slate-900 dark:text-white truncate">
                                    {m.label}
                                  </span>
                                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {m.hint}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            Quick Amounts ({walletCurrency})
                          </span>
                          <span className="font-mono-tabular text-[11px] text-slate-500">
                            Max cap: {limits.depositDisplay.toLocaleString()} {walletCurrency}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {presets.map((val) => (
                            <button
                              key={val}
                              type="button"
                              onClick={() => setDepositAmount(String(val))}
                              className={`bk-control border px-3.5 py-2 font-mono-tabular text-xs font-semibold cursor-pointer min-h-[40px] ${
                                Number(depositAmount) === val
                                  ? 'bk-btn-primary border-transparent'
                                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              +{val.toLocaleString()} {walletCurrency}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                            Deposit Amount ({walletCurrency})
                          </label>
                          <input
                            type="number"
                            min={1}
                            step="any"
                            required
                            value={depositAmount}
                            onChange={(e) => setDepositAmount(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 font-mono-tabular text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                            Reference Note (optional)
                          </label>
                          <input
                            type="text"
                            maxLength={140}
                            value={depositNote}
                            onChange={(e) => setDepositNote(e.target.value)}
                            placeholder="e.g. Monthly marketplace wallet fund"
                            className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={busy || Boolean(wallet?.selfLocked)}
                        className="bk-btn-primary inline-flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold cursor-pointer disabled:opacity-50 min-h-[46px]"
                      >
                        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowDownLeft className="h-4 w-4" />}
                        Deposit Into Wallet
                      </button>
                    </>
                  )}
                </form>
              )}

              {/* TAB 3: WITHDRAW */}
              {tab === 'withdraw' && (
                <form onSubmit={(e) => void handleWithdraw(e)} className="space-y-4">
                  {!isWalletWithdrawEnabled ? (
                    <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-4 text-xs text-rose-700 dark:text-rose-300">
                      Wallet withdrawals are currently disabled by Admin for your account or region.
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset px-4 py-3 text-xs">
                        <span className="text-slate-600 dark:text-slate-300">
                          {limits.tierLabel} Withdrawal Limit:
                        </span>
                        <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                          {limits.withdrawDisplay.toLocaleString()} {walletCurrency} / day
                        </span>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Payout Destination Channel ({countryToolkit.countryName || activeCountryCode})
                        </label>
                        <div className="mt-1.5 grid grid-cols-2 gap-2">
                          {withdrawMethods.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => setWithdrawMethod(m.id)}
                              className={`bk-control border px-3 py-2.5 text-left text-xs font-semibold cursor-pointer min-h-[42px] ${
                                withdrawMethod === m.id
                                  ? 'bk-btn-primary border-transparent'
                                  : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                            Withdraw Amount ({walletCurrency})
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={balance}
                            step="any"
                            required
                            value={withdrawAmount}
                            onChange={(e) => setWithdrawAmount(e.target.value)}
                            placeholder={`Max ${balance.toLocaleString()}`}
                            className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 font-mono-tabular text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                            Account / IBAN / Mobile Number
                          </label>
                          <input
                            type="text"
                            required
                            maxLength={140}
                            value={withdrawDest}
                            onChange={(e) => setWithdrawDest(e.target.value)}
                            placeholder={
                              withdrawMethods.find((m) => m.id === withdrawMethod)?.placeholder ||
                              countryToolkit.ibanOrBankHint
                            }
                            className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm"
                          />
                        </div>
                      </div>

                      {pinRequiredForSpend && (
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                            Wallet Security PIN Required
                          </label>
                          <input
                            type="password"
                            inputMode="numeric"
                            required
                            maxLength={6}
                            value={withdrawPin}
                            onChange={(e) => setWithdrawPin(e.target.value)}
                            placeholder="Enter 4-6 digit Security PIN"
                            className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 font-mono-tabular text-sm"
                          />
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={busy || balance <= 0 || Boolean(wallet?.selfLocked)}
                        className="bk-btn-accent inline-flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold cursor-pointer disabled:opacity-50 min-h-[46px]"
                      >
                        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUpRight className="h-4 w-4" />}
                        Confirm Payout Withdrawal
                      </button>
                    </>
                  )}
                </form>
              )}

              {/* TAB 4: SEND & RECEIVE (P2P) */}
              {tab === 'transfer' && (
                <div className="space-y-4">
                  {!isWalletP2PEnabled ? (
                    <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-4 text-xs text-rose-700 dark:text-rose-300">
                      Wallet P2P Send &amp; Receive transfers are currently turned OFF by Admin.
                    </div>
                  ) : (
                    <>
                      <div className="bk-inset grid grid-cols-3 gap-2 rounded-xl border border-slate-200 dark:border-slate-800 p-1">
                        {[
                          { id: 'send', label: 'Send Money' },
                          { id: 'receive', label: `Receive (${incomingPendingTransfers.length})` },
                          { id: 'request', label: 'Request Pay' },
                        ].map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => setP2pSubTab(sub.id as typeof p2pSubTab)}
                            className={`bk-control py-2 text-xs font-semibold cursor-pointer min-h-[38px] ${
                              p2pSubTab === sub.id
                                ? 'bk-btn-primary'
                                : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {sub.label}
                          </button>
                        ))}
                      </div>

                      {(p2pSubTab === 'send' || p2pSubTab === 'request') && (
                        <form onSubmit={(e) => void handleSendP2P(e)} className="space-y-4">
                          <div className="space-y-2">
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                              {p2pSubTab === 'send'
                                ? 'Find Recipient (@username, Name, or UID)'
                                : 'Request Payment From Member'}
                            </label>
                            <div className="bk-inset flex items-center rounded-xl border border-slate-300 dark:border-slate-700 px-3 min-h-[44px]">
                              <Search className="h-4 w-4 text-slate-400 shrink-0" />
                              <input
                                type="search"
                                value={recipientQuery}
                                onChange={(e) => setRecipientQuery(e.target.value)}
                                placeholder="Search member by @username, name, city..."
                                className="w-full bg-transparent px-2.5 py-2.5 text-xs sm:text-sm focus:outline-none"
                              />
                              {searchingRecipients && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />}
                            </div>

                            {selectedRecipient && (
                              <div className="bk-primary-soft flex items-center justify-between rounded-xl border px-3.5 py-2.5">
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                    {selectedRecipient.displayName}
                                    {selectedRecipient.username ? ` · @${selectedRecipient.username}` : ''}
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {selectedRecipient.city || selectedRecipient.countryCode} ·{' '}
                                    {selectedRecipient.verificationStatus === 'verified' ? 'KYC Verified' : 'Member'}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setSelectedRecipient(null)}
                                  className="text-xs font-semibold text-rose-600 cursor-pointer"
                                >
                                  Change
                                </button>
                              </div>
                            )}

                            {!selectedRecipient && recipientResults.length > 0 && (
                              <div className="max-h-44 overflow-y-auto space-y-1.5 rounded-xl border border-slate-200 dark:border-slate-800 p-2">
                                {recipientResults.map((m) => (
                                  <button
                                    key={m.uid}
                                    type="button"
                                    onClick={() => setSelectedRecipient(m)}
                                    className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                  >
                                    <div className="min-w-0">
                                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                                        {m.displayName}
                                        {m.username ? (
                                          <span className="ml-1.5 font-mono-tabular bk-primary-text">
                                            @{m.username}
                                          </span>
                                        ) : null}
                                      </p>
                                      <p className="text-[11px] text-slate-500">
                                        {m.city ? `${m.city}, ` : ''}
                                        {m.countryCode}
                                      </p>
                                    </div>
                                    <span className="text-[11px] font-semibold bk-primary-text shrink-0">
                                      Select
                                    </span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                                Amount ({walletCurrency})
                              </label>
                              <input
                                type="number"
                                min={1}
                                step="any"
                                required
                                value={p2pAmount}
                                onChange={(e) => setP2pAmount(e.target.value)}
                                placeholder="e.g. 1500"
                                className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 font-mono-tabular text-sm"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                                Purpose / Note
                              </label>
                              <input
                                type="text"
                                maxLength={160}
                                value={p2pNote}
                                onChange={(e) => setP2pNote(e.target.value)}
                                placeholder="e.g. Item deposit / meetup share"
                                className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm"
                              />
                            </div>
                          </div>

                          {p2pSubTab === 'send' && pinRequiredForSpend && (
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                                Wallet Security PIN
                              </label>
                              <input
                                type="password"
                                inputMode="numeric"
                                required
                                maxLength={6}
                                value={p2pPin}
                                onChange={(e) => setP2pPin(e.target.value)}
                                placeholder="Enter 4-6 digit Security PIN"
                                className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2.5 font-mono-tabular text-sm"
                              />
                            </div>
                          )}

                          <button
                            type="submit"
                            disabled={busy || !selectedRecipient || Boolean(wallet?.selfLocked)}
                            className="bk-btn-primary inline-flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold cursor-pointer disabled:opacity-50 min-h-[46px]"
                          >
                            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                            {p2pSubTab === 'send' ? 'Send Money Now' : 'Send Payment Request'}
                          </button>
                        </form>
                      )}

                      {p2pSubTab === 'receive' && (
                        <div className="space-y-4">
                          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bk-inset p-4 flex flex-col sm:flex-row items-center gap-5">
                            <WalletQrGraphic value={`bikay://pay/${user.uid}`} />
                            <div className="flex-1 min-w-0 space-y-2 text-center sm:text-left">
                              <p className="text-xs font-bold text-slate-900 dark:text-white">
                                Your Receive Wallet Credentials
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                Share your handle or Wallet UID so buyers or friends can pay you instantly with zero card fees.
                              </p>
                              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                                {userPublic?.username && (
                                  <button
                                    type="button"
                                    onClick={() => copyText(`@${userPublic.username}`, 'Handle')}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bk-surface px-3 py-1.5 font-mono-tabular text-xs font-semibold cursor-pointer"
                                  >
                                    {copiedId === 'Handle' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                                    @{userPublic.username}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => copyText(user.uid, 'Wallet UID')}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bk-surface px-3 py-1.5 font-mono-tabular text-xs cursor-pointer"
                                >
                                  {copiedId === 'Wallet UID' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                                  UID: {user.uid.slice(0, 12)}…
                                </button>
                              </div>
                            </div>
                          </div>

                          {pinRequiredForSpend && incomingPendingTransfers.some((t) => t.kind === 'request') && (
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                                Enter Security PIN to Pay Incoming Requests
                              </label>
                              <input
                                type="password"
                                inputMode="numeric"
                                maxLength={6}
                                value={p2pPin}
                                onChange={(e) => setP2pPin(e.target.value)}
                                placeholder="4-6 digit Wallet Security PIN"
                                className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3.5 py-2 font-mono-tabular text-xs"
                              />
                            </div>
                          )}

                          <div className="space-y-2">
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                              Incoming Pending ({incomingPendingTransfers.length})
                            </p>
                            {incomingPendingTransfers.length === 0 ? (
                              <p className="text-xs text-slate-500">No pending incoming transfers or requests right now.</p>
                            ) : (
                              incomingPendingTransfers.map((tr) => (
                                <div
                                  key={tr.id}
                                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3"
                                >
                                  <div>
                                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                                      {tr.kind === 'request' ? 'Request from' : 'From'} {tr.senderName} ·{' '}
                                      <span className="font-mono-tabular">
                                        {formatCurrency(tr.amount, tr.currency, walletCurrency)}
                                      </span>
                                    </p>
                                    <p className="text-[11px] text-slate-500">{tr.note}</p>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={async () => {
                                        setBusy(true);
                                        await claimWalletTransferOrGift(tr, p2pPin);
                                        setBusy(false);
                                      }}
                                      className="bk-btn-primary px-3 py-1.5 text-xs font-semibold cursor-pointer"
                                    >
                                      {tr.kind === 'request' ? 'Pay Now' : 'Accept'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={async () => {
                                        setBusy(true);
                                        await cancelOrDeclineWalletTransfer(tr);
                                        setBusy(false);
                                      }}
                                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs cursor-pointer"
                                    >
                                      Decline
                                    </button>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>

                          {outgoingPendingTransfers.length > 0 && (
                            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                Your Unclaimed Outgoing Sends &amp; Gifts ({outgoingPendingTransfers.length})
                              </p>
                              {outgoingPendingTransfers.map((tr) => (
                                <div
                                  key={tr.id}
                                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3"
                                >
                                  <div>
                                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                                      {tr.kind === 'gift' && tr.claimCode
                                        ? `Gift Code ${tr.claimCode}`
                                        : `To ${tr.recipientName || tr.recipientId}`}{' '}
                                      · <span className="font-mono-tabular">{tr.amount.toLocaleString()} {tr.currency}</span>
                                    </p>
                                    <p className="text-[11px] text-slate-500">Status: {tr.status}</p>
                                  </div>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={async () => {
                                      setBusy(true);
                                      await cancelOrDeclineWalletTransfer(tr);
                                      setBusy(false);
                                    }}
                                    className="rounded-lg border border-amber-300 dark:border-amber-700 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 cursor-pointer"
                                  >
                                    {tr.kind === 'request' ? 'Cancel Request' : 'Cancel & Refund'}
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* TAB 5: GIFTS & REWARDS */}
              {tab === 'gifts_rewards' && (
                <div className="space-y-5">
                  {!isWalletGiftsRewardsEnabled ? (
                    <div className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-4 text-xs text-rose-700 dark:text-rose-300">
                      Wallet Gifts, Vouchers &amp; Rewards are currently turned OFF by Admin.
                    </div>
                  ) : (
                    <>
                      {/* Redeem Gift Code */}
                      <form
                        onSubmit={(e) => void handleRedeemCode(e)}
                        className="bk-inset rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
                      >
                        <p className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                          <Gift className="h-4 w-4 bk-accent-text" />
                          Redeem a Gift Voucher Code
                        </p>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={redeemCodeInput}
                            onChange={(e) => setRedeemCodeInput(e.target.value.toUpperCase())}
                            placeholder="Paste code e.g. BKY-7K9M-2P4X"
                            className="bk-surface flex-1 rounded-xl border border-slate-300 dark:border-slate-700 px-3.5 py-2.5 font-mono-tabular text-sm uppercase"
                          />
                          <button
                            type="submit"
                            disabled={busy || !redeemCodeInput.trim()}
                            className="bk-btn-primary px-5 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                          >
                            Claim Gift Code
                          </button>
                        </div>
                      </form>

                      {/* Create / Send a Gift */}
                      <form
                        onSubmit={(e) => void handleSendGift(e)}
                        className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            Send Wallet Gift or Shareable Gift Card
                          </p>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => setGiftMode('code')}
                              className={`bk-control px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                                giftMode === 'code' ? 'bk-btn-primary' : 'border border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              Shareable Code
                            </button>
                            <button
                              type="button"
                              onClick={() => setGiftMode('direct')}
                              className={`bk-control px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                                giftMode === 'direct' ? 'bk-btn-primary' : 'border border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              Direct to Member
                            </button>
                          </div>
                        </div>

                        {giftMode === 'direct' && (
                          <div className="space-y-2">
                            <input
                              type="search"
                              value={giftQuery}
                              onChange={(e) => setGiftQuery(e.target.value)}
                              placeholder="Search member by @username or name..."
                              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-xs"
                            />
                            {giftRecipient ? (
                              <div className="bk-active-primary flex items-center justify-between rounded-xl border px-3 py-2 text-xs">
                                <span className="font-semibold">
                                  Gift for: {giftRecipient.displayName}
                                  {giftRecipient.username ? ` (@${giftRecipient.username})` : ''}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setGiftRecipient(null)}
                                  className="text-rose-600 font-semibold cursor-pointer"
                                >
                                  Clear
                                </button>
                              </div>
                            ) : (
                              <div className="max-h-32 overflow-y-auto space-y-1">
                                {giftSearchResults.slice(0, 6).map((m) => (
                                  <button
                                    key={m.uid}
                                    type="button"
                                    onClick={() => setGiftRecipient(m)}
                                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                  >
                                    <span>{m.displayName} {m.username ? `@${m.username}` : ''}</span>
                                    <span className="bk-primary-text font-semibold">Pick</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                              Gift Value ({walletCurrency})
                            </label>
                            <input
                              type="number"
                              min={1}
                              step="any"
                              required
                              value={giftAmount}
                              onChange={(e) => setGiftAmount(e.target.value)}
                              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 font-mono-tabular text-sm"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                              Gift Greeting Message
                            </label>
                            <input
                              type="text"
                              maxLength={160}
                              value={giftMessage}
                              onChange={(e) => setGiftMessage(e.target.value)}
                              placeholder="Eid / Birthday / Thank you gift!"
                              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <ToggleSwitch
                            checked={giftAnonymous}
                            onChange={() => setGiftAnonymous((v) => !v)}
                            label="Send as Anonymous Gift (hide my name)"
                          />
                          {pinRequiredForSpend && (
                            <input
                              type="password"
                              inputMode="numeric"
                              required
                              maxLength={6}
                              value={giftPin}
                              onChange={(e) => setGiftPin(e.target.value)}
                              placeholder="Wallet PIN"
                              className="w-32 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-1.5 font-mono-tabular text-xs"
                            />
                          )}
                        </div>

                        <button
                          type="submit"
                          disabled={busy || Boolean(wallet?.selfLocked) || (giftMode === 'direct' && !giftRecipient)}
                          className="bk-btn-accent inline-flex w-full items-center justify-center gap-2 py-2.5 text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <Gift className="h-4 w-4" />
                          {giftMode === 'code' ? 'Generate Gift Voucher Code' : 'Send Gift to Member'}
                        </button>

                        {lastCreatedGiftCode && (
                          <div className="flex items-center justify-between rounded-xl border border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30 px-3.5 py-2.5 text-xs">
                            <span className="font-semibold text-emerald-900 dark:text-emerald-200">
                              Gift Code Ready: <span className="font-mono-tabular font-bold">{lastCreatedGiftCode}</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => copyText(lastCreatedGiftCode, 'Gift Code')}
                              className="bk-btn-primary inline-flex items-center gap-1 px-2.5 py-1 font-semibold cursor-pointer"
                            >
                              <Copy className="h-3 w-3" />
                              Copy
                            </button>
                          </div>
                        )}
                      </form>

                      {/* Marketplace Rewards */}
                      <div className="space-y-2.5">
                        <h3 className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
                          <Award className="h-4 w-4 bk-primary-text" />
                          Marketplace Rewards &amp; Milestone Bonuses
                        </h3>
                        <div className="grid grid-cols-1 gap-2.5">
                          {WALLET_REWARD_CATALOG.map((rw) => {
                            const claimed = (wallet?.claimedRewardIds || []).includes(rw.id);
                            const eligible = rw.isEligible(userPublic, wallet);
                            const amountInCurr = Math.round(convertCurrency(rw.rewardUsd, 'USD', walletCurrency));
                            return (
                              <div
                                key={rw.id}
                                className="bk-inset flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5"
                              >
                                <div className="min-w-0 space-y-0.5">
                                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                                    {rw.title} ·{' '}
                                    <span className="font-mono-tabular text-emerald-700 dark:text-emerald-400">
                                      +{amountInCurr.toLocaleString()} {walletCurrency}
                                    </span>
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {rw.description} ({rw.requirementLabel})
                                  </p>
                                </div>
                                {claimed ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Claimed
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={busy || !eligible}
                                    onClick={async () => {
                                      setBusy(true);
                                      await claimWalletReward(rw.id);
                                      setBusy(false);
                                    }}
                                    className={`bk-control px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                                      eligible
                                        ? 'bk-btn-primary'
                                        : 'border border-slate-300 dark:border-slate-700 text-slate-400 cursor-not-allowed'
                                    }`}
                                  >
                                    {eligible ? 'Claim Bonus' : 'Locked'}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* TAB 6: SECURITY, VERIFICATION & PRIVACY */}
              {tab === 'security' && (
                <div className="space-y-5">
                  {/* Verification & Daily Limits Overview */}
                  <div className="bk-inset rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                        <UserCheck className="h-4 w-4 bk-primary-text" />
                        Verification Status &amp; Daily Wallet Limits
                      </p>
                      <span className="font-mono-tabular text-xs font-semibold bk-primary-text">
                        {limits.tierLabel}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="bk-surface rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                        <span className="block text-[11px] text-slate-500">Daily Deposit</span>
                        <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                          {limits.depositDisplay.toLocaleString()} {walletCurrency}
                        </span>
                      </div>
                      <div className="bk-surface rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                        <span className="block text-[11px] text-slate-500">P2P &amp; Gifts</span>
                        <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                          {limits.transferDisplay.toLocaleString()} {walletCurrency}
                        </span>
                      </div>
                      <div className="bk-surface rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                        <span className="block text-[11px] text-slate-500">Withdrawal</span>
                        <span className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                          {limits.withdrawDisplay.toLocaleString()} {walletCurrency}
                        </span>
                      </div>
                    </div>
                  </div>

                  {!isWalletSecurityLocksEnabled ? (
                    <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs text-amber-800 dark:text-amber-300">
                      Wallet PIN and self-lock settings are currently locked by Admin policy.
                    </div>
                  ) : (
                    <>
                      {/* Security PIN Configuration */}
                      <form
                        onSubmit={(e) => void handleSavePin(e)}
                        className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                            <ShieldCheck className="h-4 w-4 bk-primary-text" />
                            Wallet Security PIN ({hasPinSet ? 'Active · Salted SHA-256' : 'Not Configured'})
                          </p>
                          {hasPinSet && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                setBusy(true);
                                await updateWalletSecurityAndPrivacy({
                                  currentPin: currentPinInput,
                                  removePin: true,
                                });
                                setCurrentPinInput('');
                                setBusy(false);
                              }}
                              className="text-xs font-semibold text-rose-600 cursor-pointer"
                            >
                              Remove PIN
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          {hasPinSet && (
                            <input
                              type="password"
                              inputMode="numeric"
                              maxLength={6}
                              required
                              value={currentPinInput}
                              onChange={(e) => setCurrentPinInput(e.target.value)}
                              placeholder="Current PIN"
                              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 font-mono-tabular text-xs"
                            />
                          )}
                          <input
                            type="password"
                            inputMode="numeric"
                            minLength={4}
                            maxLength={6}
                            required
                            value={newPinInput}
                            onChange={(e) => setNewPinInput(e.target.value)}
                            placeholder="New 4-6 digit PIN"
                            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 font-mono-tabular text-xs"
                          />
                          <input
                            type="password"
                            inputMode="numeric"
                            minLength={4}
                            maxLength={6}
                            required
                            value={confirmPinInput}
                            onChange={(e) => setConfirmPinInput(e.target.value)}
                            placeholder="Confirm New PIN"
                            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 font-mono-tabular text-xs"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={busy}
                          className="bk-btn-primary px-4 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
                        >
                          {hasPinSet ? 'Update Wallet PIN' : 'Set Security PIN (+$5 Reward)'}
                        </button>
                      </form>

                      {/* Privacy & Emergency Self-Lock Toggles */}
                      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          Wallet Privacy &amp; Safety Controls
                        </p>
                        {hasPinSet && (
                          <ToggleSwitch
                            checked={wallet?.requirePinForSpend !== false}
                            onChange={() =>
                              void updateWalletSecurityAndPrivacy({
                                currentPin: currentPinInput,
                                requirePinForSpend: wallet?.requirePinForSpend === false,
                              })
                            }
                            label="Require Security PIN for Withdrawals, P2P Sends & Gifts"
                          />
                        )}
                        <ToggleSwitch
                          checked={Boolean(wallet?.hideBalanceInHeader)}
                          onChange={() =>
                            void updateWalletSecurityAndPrivacy({
                              hideBalanceInHeader: !wallet?.hideBalanceInHeader,
                            })
                          }
                          label="Privacy Mode: Mask Wallet Balance Everywhere (••••)"
                        />
                        <ToggleSwitch
                          checked={wallet?.allowP2PRequests !== false}
                          onChange={() =>
                            void updateWalletSecurityAndPrivacy({
                              allowP2PRequests: wallet?.allowP2PRequests === false,
                            })
                          }
                          label="Allow Members to Send P2P Transfers & Requests by @username"
                        />
                        <ToggleSwitch
                          checked={wallet?.allowAnonymousGifts !== false}
                          onChange={() =>
                            void updateWalletSecurityAndPrivacy({
                              allowAnonymousGifts: wallet?.allowAnonymousGifts === false,
                            })
                          }
                          label="Allow Anonymous Gift Vouchers"
                        />

                        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                          <div className="text-xs">
                            <p className="font-semibold text-slate-900 dark:text-white">
                              Emergency Self-Lock
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Instantly freeze all outgoing wallet activity if your device is lost or shared.
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              setBusy(true);
                              await updateWalletSecurityAndPrivacy({
                                currentPin: currentPinInput,
                                selfLocked: !wallet?.selfLocked,
                              });
                              setBusy(false);
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer ${
                              wallet?.selfLocked
                                ? 'bg-emerald-600 text-white'
                                : 'border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {wallet?.selfLocked ? (
                              <>
                                <Unlock className="h-3.5 w-3.5" />
                                Unlock Wallet
                              </>
                            ) : (
                              <>
                                <Lock className="h-3.5 w-3.5" />
                                Lock Wallet Now
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
