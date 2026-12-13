import React from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  Printer,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { formatCurrency } from '../data/localization';
import type { CurrencyCode, EscrowOrder } from '../types/marketplace';

interface OrderReceiptModalProps {
  order: EscrowOrder | null;
  perspective: 'buyer' | 'seller';
  displayCurrency: CurrencyCode;
  onClose: () => void;
  onCopyCode: (code: string) => void;
}

function formatOrderDate(value: unknown): string {
  let ms = 0;
  if (typeof value === 'number') {
    ms = value;
  } else if (typeof value === 'string') {
    ms = Date.parse(value) || 0;
  } else if (value && typeof value === 'object') {
    const ts = value as { toMillis?: () => number; seconds?: number };
    if (typeof ts.toMillis === 'function') ms = ts.toMillis();
    else if (typeof ts.seconds === 'number') ms = ts.seconds * 1000;
  }
  if (!ms || !Number.isFinite(ms)) return 'Recorded';
  return new Date(ms).toLocaleString();
}

export const OrderReceiptModal: React.FC<OrderReceiptModalProps> = ({
  order,
  perspective,
  displayCurrency,
  onClose,
  onCopyCode,
}) => {
  if (!order) return null;

  const subtotalFormatted = formatCurrency(order.amount, order.currency, displayCurrency);
  const feeFormatted = formatCurrency(order.protectionFee, order.currency, displayCurrency);
  const totalFormatted = formatCurrency(order.totalAmount, order.currency, displayCurrency);
  const statusLabel = order.escrowStatus.replace(/_/g, ' ');

  const handleDownloadReceipt = () => {
    const lines = [
      'BIKAY VERIFIED ESCROW & ORDER RECEIPT',
      '======================================',
      `Order ID:        ${order.id}`,
      `Handover Code:   ${order.verificationCode}`,
      `Status:          ${statusLabel.toUpperCase()}`,
      `Recorded At:     ${formatOrderDate(order.createdAt)}`,
      `Perspective:     ${perspective === 'buyer' ? 'Buyer Receipt' : 'Seller Payout Statement'}`,
      '',
      `Item / Order:    ${order.listingTitle}`,
      ...(order.itemsSummary ? [`Items Breakdown: ${order.itemsSummary}`] : []),
      `Buyer:           ${order.buyerName}`,
      `Seller:          ${order.sellerName}`,
      ...(order.deliveryAddress ? [`Delivery Addr:   ${order.deliveryAddress}`] : []),
      ...(order.courierName || order.trackingNumber
        ? [`Logistics:       ${order.courierName || 'Courier'} · ${order.trackingNumber || 'Pending'}`]
        : []),
      '',
      `Item Subtotal:   ${subtotalFormatted}`,
      `Escrow Fee:      ${feeFormatted}`,
      `Total Protected: ${totalFormatted}`,
      '',
      'Generated via Bikay Marketplace Escrow Ledger',
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bikay_receipt_${order.verificationCode || order.id.slice(0, 8)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Order receipt ${order.verificationCode}`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bk-surface w-full max-w-lg border border-slate-200 dark:border-slate-800 p-6 space-y-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold bk-primary-text">
              <ShieldCheck className="h-4 w-4" />
              Bikay Escrow &amp; Order Receipt
            </p>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {order.listingTitle}
            </h3>
            <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
              Ref #{order.id.slice(0, 14)} · {formatOrderDate(order.createdAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="bk-control inline-flex h-9 w-9 items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Handover Verification Block */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bk-inset px-4 py-3">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Handover Verification Code
            </p>
            <p className="font-mono-tabular text-lg font-bold tracking-wider bk-primary-text">
              {order.verificationCode}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onCopyCode(order.verificationCode)}
            className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 bk-surface px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[38px]"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Code
          </button>
        </div>

        {/* Parties & Fulfillment Summary */}
        <dl className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Buyer</dt>
            <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">{order.buyerName}</dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Seller / Store</dt>
            <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">{order.sellerName}</dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Escrow Status</dt>
            <dd className="mt-0.5 inline-flex items-center gap-1 font-semibold capitalize text-slate-900 dark:text-white">
              <CheckCircle2 className="h-3.5 w-3.5 bk-primary-text" />
              {statusLabel}
            </dd>
          </div>
          {(order.courierName || order.trackingNumber) && (
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Dispatch / Courier</dt>
              <dd className="mt-0.5 inline-flex items-center gap-1 font-mono-tabular font-semibold text-slate-900 dark:text-white">
                <Truck className="h-3.5 w-3.5 bk-accent-text" />
                {order.courierName || 'Courier'} · {order.trackingNumber || 'Pending'}
              </dd>
            </div>
          )}
          {order.deliveryAddress && (
            <div className="sm:col-span-2">
              <dt className="text-slate-500 dark:text-slate-400">Delivery Address</dt>
              <dd className="mt-0.5 text-slate-800 dark:text-slate-200">{order.deliveryAddress}</dd>
            </div>
          )}
          {order.itemsSummary && (
            <div className="sm:col-span-2">
              <dt className="text-slate-500 dark:text-slate-400">Order Items</dt>
              <dd className="mt-0.5 text-slate-800 dark:text-slate-200">{order.itemsSummary}</dd>
            </div>
          )}
        </dl>

        {/* Financial Breakdown */}
        <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-4 text-xs">
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
            <span>Item Subtotal</span>
            <span className="font-mono-tabular font-medium">{subtotalFormatted}</span>
          </div>
          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
            <span>Escrow Protection Fee</span>
            <span className="font-mono-tabular font-medium">{feeFormatted}</span>
          </div>
          <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 pt-2 text-sm font-bold text-slate-900 dark:text-white">
            <span>{perspective === 'seller' ? 'Order Total (Gross)' : 'Total Paid / Protected'}</span>
            <span className="font-mono-tabular bk-primary-text">{totalFormatted}</span>
          </div>
        </div>

        {/* Receipt Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-800 pt-4">
          <button
            type="button"
            onClick={() => window.print()}
            className="bk-control inline-flex items-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer min-h-[40px]"
          >
            <Printer className="h-3.5 w-3.5" />
            Print
          </button>
          <button
            type="button"
            onClick={handleDownloadReceipt}
            className="bk-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer min-h-[40px]"
          >
            <Download className="h-3.5 w-3.5" />
            Download Receipt
          </button>
        </div>
      </div>
    </div>
  );
};
