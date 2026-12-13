import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Printer,
  QrCode,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';

interface StoreQrModalProps {
  isOpen: boolean;
  onClose: () => void;
  storeName: string;
  username?: string;
  sellerUid: string;
  verified?: boolean;
  tagline?: string;
}

export const StoreQrModal: React.FC<StoreQrModalProps> = ({
  isOpen,
  onClose,
  storeName,
  username,
  sellerUid,
  verified = false,
  tagline,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const storeUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const param = username
      ? `store=${encodeURIComponent(username)}`
      : `seller=${encodeURIComponent(sellerUid)}`;
    return `${window.location.origin}/?${param}`;
  }, [username, sellerUid]);

  const whatsappHref = useMemo(() => {
    const label = storeName || 'Bikay Storefront';
    const message = `Browse ${label} on Bikay Marketplace: ${storeUrl}`;
    return `https://wa.me/?text=${encodeURIComponent(message)}`;
  }, [storeName, storeUrl]);

  useEffect(() => {
    if (!isOpen || !storeUrl) return;
    let active = true;
    QRCode.toDataURL(storeUrl, {
      width: 360,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err) => {
        console.error('QR code generation failed:', err);
      });
    return () => {
      active = false;
    };
  }, [isOpen, storeUrl]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    if (!storeUrl) return;
    try {
      await navigator.clipboard.writeText(storeUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in frame fallback ignored cleanly
    }
  };

  const safeSlug = (username || storeName || 'bikay-store')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'bikay-store';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Printable Storefront QR Flyer"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <QrCode className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Store QR Flyer
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Scan to open shop directly on Bikay
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Store QR modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          {/* Printable Flyer Card */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center dark:border-slate-800 dark:bg-slate-950">
            <div className="mx-auto mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              <Store className="h-3.5 w-3.5" />
              <span>Bikay Official Storefront</span>
              {verified && (
                <>
                  <span aria-hidden="true">·</span>
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-emerald-700 dark:text-emerald-400">Verified</span>
                </>
              )}
            </div>

            <h3 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
              {storeName || 'Bikay Seller Store'}
            </h3>
            {username && (
              <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                @{username}
              </p>
            )}
            {tagline && (
              <p className="mt-1.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                {tagline}
              </p>
            )}

            <div className="mx-auto mt-4 flex h-56 w-56 items-center justify-center rounded-xl border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-700">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR code for ${storeName}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-slate-400">
                  <QrCode className="h-8 w-8" />
                  <span className="text-xs">Generating QR...</span>
                </div>
              )}
            </div>

            <p className="mt-3 truncate rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              {storeUrl}
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Link Copied' : 'Copy Store Link'}</span>
            </button>

            {qrDataUrl ? (
              <a
                href={qrDataUrl}
                download={`${safeSlug}-qr-flyer.png`}
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download PNG</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-xs font-semibold text-slate-400"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download PNG</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print Flyer</span>
            </button>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-600 px-3.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Share WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
