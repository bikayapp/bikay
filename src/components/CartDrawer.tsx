import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  LifeBuoy,
  Loader2,
  MapPin,
  Minus,
  Phone,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { apiFetch } from '../lib/apiClient';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatCurrency } from '../data/localization';
import { recordSupportBreadcrumb } from '../lib/supportDiagnostics';
import { useBikay } from '../context/BikayContext';
import type { CartItem, PaymentMethod, UserPublic } from '../types/marketplace';

interface CartDrawerProps {
  onOpenShops?: () => void;
  onOpenOrders?: () => void;
  onViewProfile?: (target: { userId: string; displayName?: string; countryCode?: string }) => void;
}

interface PlacedOrderNotice {
  orderId: string;
  storeTitle: string;
  totalAmount: number;
  currency: CartItem['currency'];
  verificationCode: string;
  paymentMethod: PaymentMethod;
}

interface SellerGroup {
  sellerId: string;
  storeTitle: string;
  sellerName: string;
  items: CartItem[];
  totalAmount: number;
  currency: CartItem['currency'];
  codEligible: boolean;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  onOpenShops,
  onOpenOrders,
  onViewProfile,
}) => {
  const {
    user,
    userPublic,
    userPrivate,
    homeCountry,
    currency: displayCurrency,
    cartItems,
    cartCount,
    showCartDrawer,
    setShowCartDrawer,
    updateCartQty,
    removeFromCart,
    clearSellerCart,
    clearCart,
    openAuthModal,
    createNotification,
    getPublicProfile,
    openSupportCenter,
    isFeatureEnabled,
    wallet,
    isWalletEnabled,
    payWithWalletForOrder,
    setShowWalletModal,
    showToast,
  } = useBikay();

  const escrowEnabled = isFeatureEnabled('escrow_payments');
  const codEnabled = isFeatureEnabled('storefront_cod');
  const supportEnabled = isFeatureEnabled('support_help_center');

  const [receiverName, setReceiverName] = useState(
    userPublic?.displayName || user?.displayName || ''
  );
  const [deliveryAddress, setDeliveryAddress] = useState(
    userPrivate?.address ||
      `${userPublic?.village ? `${userPublic.village}, ` : ''}${userPublic?.city || ''}, ${userPublic?.state || ''}`
        .replace(/^,\s*/, '')
        .trim()
  );
  const [contactPhone, setContactPhone] = useState(userPrivate?.phone || '');
  const [deliveryNote, setDeliveryNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() =>
    codEnabled ? 'cod_verified' : 'card_escrow'
  );
  const [checkingOutSellerId, setCheckingOutSellerId] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [placedOrders, setPlacedOrders] = useState<PlacedOrderNotice[]>([]);
  const [sellerProfiles, setSellerProfiles] = useState<Record<string, UserPublic>>({});
  const [deliveryTierBySeller, setDeliveryTierBySeller] = useState<
    Record<string, 'local' | 'national'>
  >({});

  useEffect(() => {
    if (!codEnabled && paymentMethod === 'cod_verified') {
      setPaymentMethod('card_escrow');
    }
  }, [codEnabled, paymentMethod]);

  const hasAutofilledRef = useRef(false);

  useEffect(() => {
    if (hasAutofilledRef.current) return;
    const nextName = userPublic?.displayName || user?.displayName || '';
    const nextAddress =
      userPrivate?.address ||
      `${userPublic?.village ? `${userPublic.village}, ` : ''}${userPublic?.city || ''}, ${userPublic?.state || ''}`
        .replace(/^,\s*/, '')
        .trim();
    const nextPhone = userPrivate?.phone || '';
    if (nextName || nextAddress || nextPhone) {
      if (!receiverName && nextName) setReceiverName(nextName);
      if (!deliveryAddress && nextAddress) setDeliveryAddress(nextAddress);
      if (!contactPhone && nextPhone) setContactPhone(nextPhone);
      if (userPrivate?.address || userPrivate?.phone) {
        hasAutofilledRef.current = true;
      }
    }
  }, [userPublic?.displayName, userPublic?.village, userPublic?.city, userPublic?.state, user?.displayName, userPrivate?.address, userPrivate?.phone, receiverName, deliveryAddress, contactPhone]);

  const handleUseProfileAddress = () => {
    const nextName = userPublic?.displayName || user?.displayName || '';
    const nextAddress =
      userPrivate?.address ||
      `${userPublic?.village ? `${userPublic.village}, ` : ''}${userPublic?.city || ''}, ${userPublic?.state || ''}`
        .replace(/^,\s*/, '')
        .trim();
    const nextPhone = userPrivate?.phone || '';
    if (nextName) setReceiverName(nextName);
    if (nextAddress) setDeliveryAddress(nextAddress);
    if (nextPhone) setContactPhone(nextPhone);
    showToast(nextAddress ? 'Filled delivery details from your profile' : 'Save a delivery address in Profile Settings first');
  };

  const sellerGroups = useMemo<SellerGroup[]>(() => {
    const map = new Map<string, SellerGroup>();
    for (const item of cartItems) {
      const existing = map.get(item.sellerId);
      if (existing) {
        existing.items.push(item);
        existing.totalAmount += item.price * item.qty;
        existing.codEligible = existing.codEligible && item.codAvailable;
      } else {
        map.set(item.sellerId, {
          sellerId: item.sellerId,
          storeTitle: item.storeName || item.sellerName,
          sellerName: item.sellerName,
          items: [item],
          totalAmount: item.price * item.qty,
          currency: item.currency,
          codEligible: item.codAvailable,
        });
      }
    }
    return Array.from(map.values());
  }, [cartItems]);

  useEffect(() => {
    if (!showCartDrawer || sellerGroups.length === 0) return;
    let active = true;
    void Promise.all(
      sellerGroups.map((g) =>
        getPublicProfile(g.sellerId, { displayName: g.sellerName })
          .then((prof) => ({
            id: g.sellerId,
            prof,
          }))
          .catch(() => null)
      )
    ).then((entries) => {
      if (!active) return;
      const nextMap: Record<string, UserPublic> = {};
      entries.forEach((e) => {
        if (e) nextMap[e.id] = e.prof;
      });
      if (Object.keys(nextMap).length > 0) {
        setSellerProfiles((prev) => ({ ...prev, ...nextMap }));
      }
    });
    return () => {
      active = false;
    };
  }, [showCartDrawer, sellerGroups, getPublicProfile]);

  if (!showCartDrawer) return null;

  const handleCheckoutGroup = async (group: SellerGroup) => {
    if (!user) {
      openAuthModal('login');
      return;
    }
    if (group.sellerId === user.uid) {
      showToast('You cannot order items from your own storefront.');
      return;
    }
    const cleanReceiver = receiverName.trim().slice(0, 60);
    const cleanAddress = deliveryAddress.trim().slice(0, 140);
    const cleanPhone = contactPhone.trim().slice(0, 32);
    const cleanNote = deliveryNote.trim().slice(0, 60);
    if (cleanAddress.length < 5) {
      showToast('Enter a complete delivery address (at least 5 characters).');
      return;
    }

    const chosenMethod: PaymentMethod =
      paymentMethod === 'cod_verified' && (!group.codEligible || !codEnabled)
        ? 'card_escrow'
        : paymentMethod;
    const sellerProf = sellerProfiles[group.sellerId];
    const deliveryTier = deliveryTierBySeller[group.sellerId] || 'local';
    const localFee = sellerProf?.localDeliveryFee ?? 0;
    const nationalFee = sellerProf?.nationalDeliveryFee ?? 0;
    const deliveryFee = deliveryTier === 'national' ? nationalFee : localFee;
    const checkoutSubtotal = Math.round((group.totalAmount + deliveryFee) * 100) / 100;

    const primaryItem = group.items[0];
    const baseItemsText = group.items
      .map((i) => `${i.qty}x ${i.title}${i.variant ? ` (${i.variant})` : ''}`)
      .join(', ');
    const summaryText = (
      deliveryFee > 0
        ? `${baseItemsText} · ${deliveryTier === 'national' ? 'Nationwide' : 'Local'} Delivery (${formatCurrency(deliveryFee, group.currency, displayCurrency)})`
        : baseItemsText
    ).slice(0, 300);

    setCheckoutError(null);
    setCheckingOutSellerId(group.sellerId);
    const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      const listingSnap = await getDoc(doc(db, 'listings', primaryItem.listingId));
      if (!listingSnap.exists()) {
        showToast('Please sync sample catalog in Admin Console before placing an order on this item.');
        return;
      }

      if (chosenMethod === 'local_wallet') {
        if (!isWalletEnabled) {
          showToast('Wallet payments are currently disabled for your account.');
          return;
        }
        const paid = await payWithWalletForOrder({
          amount: checkoutSubtotal,
          amountCurrency: group.currency,
          orderId,
          note: `Store Cart order (${summaryText.slice(0, 80)})`,
        });
        if (!paid) return;
      }

      const intentRes = await apiFetch('/api/payments/create-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listingId: primaryItem.listingId,
          price: checkoutSubtotal,
          currency: group.currency,
          paymentMethod: chosenMethod,
        }),
      });
      const intentData = (await intentRes.json()) as {
        intentId?: string;
        amount?: number;
        protectionFee?: number;
        totalAmount?: number;
        currency?: CartItem['currency'];
        paymentMethod?: PaymentMethod;
        verificationCode?: string;
        error?: string;
      };
      if (!intentRes.ok || !intentData.verificationCode) {
        throw new Error(intentData.error || 'Checkout payment initialization failed');
      }

      await setDoc(doc(db, 'orders', orderId), {
        id: orderId,
        listingId: primaryItem.listingId,
        listingTitle:
          group.items.length > 1
            ? `${group.storeTitle} (${group.items.length} items)`.slice(0, 120)
            : primaryItem.title.slice(0, 120),
        buyerId: user.uid,
        buyerName: (userPublic?.displayName || user.displayName || 'Buyer').slice(0, 80),
        sellerId: group.sellerId,
        sellerName: group.sellerName.slice(0, 80),
        amount: intentData.amount ?? checkoutSubtotal,
        protectionFee: intentData.protectionFee ?? 0,
        totalAmount: intentData.totalAmount ?? checkoutSubtotal,
        currency: intentData.currency || group.currency,
        paymentMethod: intentData.paymentMethod || chosenMethod,
        escrowStatus: 'held_in_escrow',
        verificationCode: intentData.verificationCode,
        itemsSummary: summaryText,
        deliveryAddress: [
          cleanReceiver ? `To: ${cleanReceiver}` : '',
          cleanAddress,
          cleanPhone ? `Tel: ${cleanPhone}` : '',
          cleanNote ? `Note: ${cleanNote}` : '',
        ]
          .filter(Boolean)
          .join(' · ')
          .slice(0, 220),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await createNotification({
        userId: group.sellerId,
        type: 'order_update',
        title: `New Store Order (${group.items.length} item${group.items.length > 1 ? 's' : ''})`,
        body: `${cleanReceiver || userPublic?.displayName || 'Buyer'} ordered ${summaryText.slice(0, 120)} · ${formatCurrency(checkoutSubtotal, group.currency, displayCurrency)}`,
        linkTarget: 'activity',
      });

      setPlacedOrders((prev) => [
        {
          orderId,
          storeTitle: group.storeTitle,
          totalAmount: intentData.totalAmount ?? checkoutSubtotal,
          currency: intentData.currency || group.currency,
          verificationCode: intentData.verificationCode!,
          paymentMethod: intentData.paymentMethod || chosenMethod,
        },
        ...prev,
      ]);
      clearSellerCart(group.sellerId);
      showToast(
        chosenMethod === 'cod_verified'
          ? `COD Store order placed! Handover code: ${intentData.verificationCode}`
          : `Escrow Store order funded! Handover code: ${intentData.verificationCode}`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Order placement failed';
      recordSupportBreadcrumb('cart_checkout', msg);
      setCheckoutError(msg);
      if (err instanceof Error && err.message.includes('Checkout')) {
        showToast(err.message);
      } else {
        handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
      }
    } finally {
      setCheckingOutSellerId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Store Shopping Cart"
      onClick={() => setShowCartDrawer(false)}
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bk-surface flex h-full w-full max-w-md flex-col border-l border-slate-200 dark:border-slate-800 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowCartDrawer(false)}
              aria-label="Close cart"
              className="bk-control flex h-9 w-9 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 sm:hidden cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <ShoppingBag className="h-5 w-5 bk-accent-text" />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Store Cart ({cartCount})
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Grouped by Store · Cash on Delivery & Escrow Protection
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {cartItems.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="rounded-lg px-2 py-1 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowCartDrawer(false)}
              aria-label="Close cart"
              className="hidden sm:flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {checkoutError && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{checkoutError}</span>
              </div>
              {supportEnabled && (
                <button
                  type="button"
                  onClick={() => {
                    setShowCartDrawer(false);
                    openSupportCenter({
                      initialTab: 'contact',
                      initialCategory: 'order_escrow',
                      prefillSubject: 'Store Cart checkout error',
                      prefillDescription: `I encountered this error during checkout:\n${checkoutError}`,
                      pageContext: 'cart_drawer',
                    });
                  }}
                  className="inline-flex items-center gap-1 font-semibold underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LifeBuoy className="h-3.5 w-3.5" />
                  Report Error
                </button>
              )}
            </div>
          )}
          {placedOrders.length > 0 && (
            <div className="space-y-2">
              {placedOrders.map((ord) => (
                <div
                  key={ord.orderId}
                  className="bk-inset border border-emerald-300 dark:border-emerald-800 rounded-xl p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      Order Placed · {ord.storeTitle}
                    </span>
                    <span className="font-mono-tabular text-xs font-bold text-slate-900 dark:text-white">
                      {formatCurrency(ord.totalAmount, ord.currency, displayCurrency)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                    <span>
                      Handover PIN:{' '}
                      <strong className="font-mono-tabular text-slate-900 dark:text-white">
                        {ord.verificationCode}
                      </strong>{' '}
                      ·{' '}
                      {ord.paymentMethod === 'cod_verified' ? 'Cash on Delivery' : 'Escrow Protected'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(ord.verificationCode).then(
                          () => showToast(`Copied handover PIN ${ord.verificationCode}`),
                          () => showToast(`PIN: ${ord.verificationCode}`)
                        );
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-300 dark:border-emerald-700 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 cursor-pointer"
                    >
                      <Copy className="h-3 w-3" />
                      Copy PIN
                    </button>
                  </div>
                  <div className="flex items-center gap-3">
                    {onOpenOrders && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowCartDrawer(false);
                          onOpenOrders();
                        }}
                        className="text-[11px] font-semibold bk-primary-text hover:underline cursor-pointer"
                      >
                        Track in Orders →
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setPlacedOrders((prev) => prev.filter((o) => o.orderId !== ord.orderId))
                      }
                      className="text-[11px] text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {cartItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-3">
              <ShoppingBag className="mx-auto h-9 w-9 text-slate-300 dark:text-slate-600" />
              <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Your store bag is empty
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Add COD store products or multi-variant items from any storefront or listing page to bundle delivery per store.
              </p>
              {onOpenShops && (
                <button
                  type="button"
                  onClick={() => {
                    setShowCartDrawer(false);
                    onOpenShops();
                  }}
                  className="bk-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Store className="h-3.5 w-3.5" />
                  <span>Browse COD Shops</span>
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Shared Delivery Destination & Payment Preference */}
              <div className="bk-surface border border-slate-200 dark:border-slate-800 bk-inset p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 bk-accent-text" />
                    Delivery Details ({homeCountry.name})
                  </p>
                  {(userPrivate?.address || userPublic?.city) && (
                    <button
                      type="button"
                      onClick={handleUseProfileAddress}
                      className="text-[11px] font-semibold bk-primary-text hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Use Profile Address
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    maxLength={60}
                    value={receiverName}
                    onChange={(e) => setReceiverName(e.target.value)}
                    placeholder="Receiver full name"
                    className="bk-control w-full border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <div className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <input
                      type="tel"
                      maxLength={32}
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="Courier phone"
                      className="bk-control w-full border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  maxLength={140}
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="House / Street / Landmark / City"
                  className="bk-control w-full border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  maxLength={60}
                  value={deliveryNote}
                  onChange={(e) => setDeliveryNote(e.target.value)}
                  placeholder="Optional courier note (gate code, call on arrival...)"
                  className="bk-control w-full border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  {[
                    { id: 'cod_verified' as PaymentMethod, label: codEnabled ? 'COD' : 'COD Paused', disabled: !codEnabled },
                    { id: 'card_escrow' as PaymentMethod, label: 'Escrow Card', disabled: false },
                    {
                      id: 'local_wallet' as PaymentMethod,
                      label: !isWalletEnabled
                        ? 'Wallet Off'
                        : wallet?.hideBalanceInHeader
                        ? `Wallet (•••• ${wallet?.currency || homeCountry.currency})`
                        : `Wallet (${formatCurrency(wallet?.balance ?? 0, wallet?.currency || homeCountry.currency, displayCurrency)})`,
                      disabled: !isWalletEnabled,
                    },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      disabled={m.disabled}
                      onClick={() => setPaymentMethod(m.id)}
                      className={`bk-control border px-1.5 py-1.5 text-[11px] font-semibold cursor-pointer truncate disabled:opacity-45 disabled:cursor-not-allowed ${
                        paymentMethod === m.id
                          ? 'bk-active-primary'
                          : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                {isWalletEnabled && (
                  <button
                    type="button"
                    onClick={() => setShowWalletModal(true)}
                    className="text-[11px] font-semibold bk-primary-text hover:underline cursor-pointer"
                  >
                    + Top Up / Manage Wallet
                  </button>
                )}
              </div>

              {/* Per-Store Groups */}
              <div className="space-y-4">
                {sellerGroups.map((group) => {
                  const sellerProf = sellerProfiles[group.sellerId];
                  const localFee = sellerProf?.localDeliveryFee ?? 0;
                  const nationalFee = sellerProf?.nationalDeliveryFee ?? 0;
                  const deliveryTier = deliveryTierBySeller[group.sellerId] || 'local';
                  const activeFee = deliveryTier === 'national' ? nationalFee : localFee;
                  const groupFinalTotal = Math.round((group.totalAmount + activeFee) * 100) / 100;
                  const effectiveIsCod =
                    paymentMethod === 'cod_verified' && group.codEligible && codEnabled;

                  return (
                  <div
                    key={group.sellerId}
                    className="bk-surface border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (!onViewProfile) return;
                          setShowCartDrawer(false);
                          onViewProfile({
                            userId: group.sellerId,
                            displayName: group.storeTitle,
                          });
                        }}
                        className={`min-w-0 text-left ${onViewProfile ? 'cursor-pointer hover:underline' : ''}`}
                      >
                        <p className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white truncate">
                          <Store className="h-3.5 w-3.5 bk-primary-text shrink-0" />
                          {group.storeTitle}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {group.codEligible && codEnabled
                            ? 'Cash on Delivery Supported'
                            : 'Escrow / Wallet Checkout'}
                        </p>
                      </button>
                      <span className="font-mono-tabular text-sm font-bold bk-primary-text">
                        {formatCurrency(groupFinalTotal, group.currency, displayCurrency)}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {group.items.map((item) => (
                        <div
                          key={`${item.listingId}_${item.variant || 'default'}`}
                          className="flex items-center gap-3"
                        >
                          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
                            {item.imageUrl ? (
                              <img
                                src={item.imageUrl}
                                alt={item.title}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-slate-400">
                                <ShoppingBag className="h-4 w-4" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                              {item.title}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {formatCurrency(item.price, item.currency, displayCurrency)}
                              {item.variant ? ` · ${item.variant}` : ''}
                            </p>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              onClick={() =>
                                updateCartQty(item.listingId, item.variant, item.qty - 1)
                              }
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-6 text-center font-mono-tabular text-xs font-semibold text-slate-900 dark:text-white">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              disabled={item.qty >= (item.maxStock ? Math.min(20, item.maxStock) : 20)}
                              onClick={() =>
                                updateCartQty(item.listingId, item.variant, item.qty + 1)
                              }
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              aria-label="Remove item"
                              onClick={() => removeFromCart(item.listingId, item.variant)}
                              className="ml-1 flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:text-red-500 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {(localFee > 0 || nationalFee > 0) && (
                      <div className="bk-control space-y-1.5 border border-slate-200 dark:border-slate-800 bk-inset p-2.5">
                        <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          Store Shipping Rate
                        </p>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setDeliveryTierBySeller((prev) => ({ ...prev, [group.sellerId]: 'local' }))
                            }
                            className={`bk-control border px-2 py-1.5 text-[11px] font-semibold cursor-pointer ${
                              deliveryTier === 'local'
                                ? 'bk-active-primary'
                                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            Local City ·{' '}
                            {localFee > 0
                              ? formatCurrency(localFee, group.currency, displayCurrency)
                              : 'Free'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDeliveryTierBySeller((prev) => ({
                                ...prev,
                                [group.sellerId]: 'national',
                              }))
                            }
                            className={`bk-control border px-2 py-1.5 text-[11px] font-semibold cursor-pointer ${
                              deliveryTier === 'national'
                                ? 'bk-active-primary'
                                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            Nationwide ·{' '}
                            {nationalFee > 0
                              ? formatCurrency(nationalFee, group.currency, displayCurrency)
                              : 'Free'}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="space-y-1 border-t border-slate-100 dark:border-slate-800 pt-2.5 text-[11px] text-slate-600 dark:text-slate-300">
                      <div className="flex items-center justify-between">
                        <span>Items Subtotal</span>
                        <span className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-100">
                          {formatCurrency(group.totalAmount, group.currency, displayCurrency)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Shipping ({deliveryTier === 'national' ? 'Nationwide' : 'Local City'})</span>
                        <span className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-100">
                          {activeFee > 0
                            ? formatCurrency(activeFee, group.currency, displayCurrency)
                            : 'Free'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white pt-0.5">
                        <span>Store Total</span>
                        <span className="font-mono-tabular bk-primary-text">
                          {formatCurrency(groupFinalTotal, group.currency, displayCurrency)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={checkingOutSellerId === group.sellerId || !escrowEnabled}
                      onClick={() => void handleCheckoutGroup(group)}
                      className="bk-btn-accent inline-flex w-full items-center justify-center gap-2 py-2.5 text-xs font-semibold disabled:opacity-60 cursor-pointer"
                    >
                      {checkingOutSellerId === group.sellerId ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : effectiveIsCod ? (
                        <Truck className="h-3.5 w-3.5" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      {!escrowEnabled
                        ? 'Escrow Checkout Paused in Area'
                        : effectiveIsCod
                        ? `Place COD Order (${formatCurrency(groupFinalTotal, group.currency, displayCurrency)})`
                        : `Pay via Escrow (${formatCurrency(groupFinalTotal, group.currency, displayCurrency)})`}
                    </button>
                  </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="border-t border-slate-200 dark:border-slate-800 px-5 py-3 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <ShieldCheck className="h-4 w-4 bk-primary-text shrink-0" />
            <span className="truncate">6-digit handover verification &amp; buyer protection</span>
          </div>
          {supportEnabled && (
            <button
              type="button"
              onClick={() => {
                setShowCartDrawer(false);
                openSupportCenter({
                  initialTab: 'solutions',
                  initialCategory: 'order_escrow',
                  pageContext: 'cart_drawer',
                });
              }}
              className="inline-flex items-center gap-1 font-semibold bk-primary-text hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LifeBuoy className="h-3.5 w-3.5" />
              Order Help
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
