import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Laptop,
  Monitor,
  Smartphone,
  Tablet,
  Tv,
  X,
} from 'lucide-react';
import { useBikay } from '../context/BikayContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

type DeviceKind =
  | 'ios_mobile'
  | 'ipados'
  | 'mac_safari'
  | 'android'
  | 'chromeos'
  | 'smart_tv'
  | 'desktop';

function detectDeviceKind(isIOS: boolean): DeviceKind {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent.toLowerCase();
  if (/smart-tv|smarttv|googletv|appletv|tizen|webos|hbbtv|netcast|crkey/.test(ua)) {
    return 'smart_tv';
  }
  const isIPad =
    /ipad/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIPad) return 'ipados';
  if (isIOS) return 'ios_mobile';
  if (/android/.test(ua)) return 'android';
  if (/cros/.test(ua)) return 'chromeos';
  if (/macintosh/.test(ua) && /safari/.test(ua) && !/chrome|crios|edg/.test(ua)) {
    return 'mac_safari';
  }
  return 'desktop';
}

interface PWAInstallButtonProps {
  compact?: boolean;
  fullWidth?: boolean;
}

/**
 * Cross-device PWA installation button with 1-click native prompt support and tailored guides
 * for iPhone, iPad, Android, macOS, Windows, Chromebook, and Smart TV / Internet displays.
 */
export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  fullWidth = false,
}) => {
  const { isFeatureEnabled, siteTheme, showToast } = useBikay();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const deviceKind = useMemo(() => detectDeviceKind(isIOS), [isIOS]);
  const brandName = siteTheme.brandName || 'Bikay';

  if (isInstalled || !isFeatureEnabled('pwa_install_prompt')) {
    return null;
  }

  const buttonClasses = `bk-control inline-flex items-center justify-center gap-2 border px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors min-h-[44px] ${
    fullWidth ? 'w-full' : ''
  }`;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`${buttonClasses} bk-primary-soft bk-hover-primary`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>{compact ? 'Install App' : `Install ${brandName} App`}</span>
      </button>
    );
  }

  const DeviceIcon =
    deviceKind === 'ipados'
      ? Tablet
      : deviceKind === 'ios_mobile' || deviceKind === 'android'
      ? Smartphone
      : deviceKind === 'smart_tv'
      ? Tv
      : deviceKind === 'desktop'
      ? Monitor
      : Laptop;

  const buttonLabel = compact
    ? 'Install App'
    : deviceKind === 'ipados'
    ? 'Install iPad App'
    : deviceKind === 'ios_mobile'
    ? 'Install iPhone App'
    : deviceKind === 'android'
    ? 'Install Android App'
    : deviceKind === 'smart_tv'
    ? 'Pin TV Web App'
    : `Install ${brandName} App`;

  const guideContent = (() => {
    if (deviceKind === 'ipados') {
      return {
        title: `Install ${brandName} on iPad`,
        subtitle: 'Runs full-screen with home screen icon, split-view ready & offline catalog.',
        steps: [
          'Open this link directly in Safari on your iPad.',
          'Tap the Share icon (square with upward arrow) in the top Safari bar.',
          'Tap Add to Home Screen, then tap Add in the top right.',
        ],
      };
    }
    if (deviceKind === 'ios_mobile') {
      return {
        title: `Install ${brandName} on iPhone`,
        subtitle: 'One-tap home screen launch with full-screen mobile navigation.',
        steps: [
          'Open this link directly in Safari on your iPhone.',
          'Tap the Share icon in the Safari bottom toolbar.',
          'Scroll down, choose Add to Home Screen, and tap Add.',
        ],
      };
    }
    if (deviceKind === 'mac_safari') {
      return {
        title: `Add ${brandName} to Mac Dock`,
        subtitle: 'Launch in its own standalone macOS app window with Cmd+Tab support.',
        steps: [
          'Open this link in Safari (macOS Sonoma or newer).',
          'Click File in the top Mac menu bar and select Add to Dock…',
          `Click Add to pin ${brandName} to your Dock and Applications folder.`,
        ],
      };
    }
    if (deviceKind === 'android') {
      return {
        title: `Install ${brandName} on Android`,
        subtitle: 'Installs cleanly in your Android app drawer with offline support.',
        steps: [
          'Open this link in Google Chrome, Samsung Internet, or Microsoft Edge.',
          'Tap the browser menu (three dots ⋮) in the corner.',
          'Tap Install app (or Add to Home screen) and confirm Install.',
        ],
      };
    }
    if (deviceKind === 'chromeos') {
      return {
        title: `Install ${brandName} on Chromebook`,
        subtitle: 'Runs in a dedicated ChromeOS shelf window alongside native apps.',
        steps: [
          'Open this link in Chromebook Chrome.',
          'Click the Install app icon on the right side of the address bar.',
          'Click Install to pin it to your Chromebook Launcher & Shelf.',
        ],
      };
    }
    if (deviceKind === 'smart_tv') {
      return {
        title: `Pin ${brandName} on Smart TV & Display`,
        subtitle: 'Full 10-foot TV layout with D-pad navigation & high-visibility text.',
        steps: [
          'Open your Smart TV browser Menu or Bookmarks bar.',
          `Select Bookmark or Add ${brandName} to Home / Quick Access.`,
          'Tip: Super Admin can switch to Horizon Spatial & TV template for 4K TV optimization.',
        ],
      };
    }
    return {
      title: `Install ${brandName} Desktop App`,
      subtitle: 'Works natively on Windows, Mac, Linux, Chromebook & Tablets.',
      steps: [
        'Open this site directly in Chrome, Edge, or Brave browser.',
        'Click the Install icon in the right side of the address bar (or open Browser Menu ⋮ -> Cast, save, and share -> Install).',
        `Confirm Install ${brandName} for an instant standalone desktop window.`,
      ],
    };
  })();

  const handleCopyAppLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedUrl(true);
      showToast('App URL copied — open in your main browser to install');
      window.setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      showToast('Copy the address bar URL to open in your device browser');
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`${buttonClasses} border-slate-300 dark:border-slate-700 bk-surface text-slate-800 dark:text-slate-100 bk-hover-primary`}
      >
        <DeviceIcon className="h-4 w-4 bk-primary-text shrink-0" />
        <span>{buttonLabel}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label={guideContent.title}
          onClick={() => setShowGuide(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bk-surface w-full max-w-md border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="bk-icon-tile inline-flex h-11 w-11 items-center justify-center border border-slate-200 dark:border-slate-700 shrink-0">
                  <DeviceIcon className="h-5 w-5 bk-primary-text" />
                </span>
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                    {guideContent.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {guideContent.subtitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="bk-control inline-flex h-10 w-10 items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer shrink-0"
                aria-label="Close install guide"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ol className="bk-inset border border-slate-200 dark:border-slate-800 p-4 space-y-2.5 text-sm text-slate-700 dark:text-slate-200 list-decimal list-inside">
              {guideContent.steps.map((step, idx) => (
                <li key={idx} className="leading-relaxed">
                  {step}
                </li>
              ))}
            </ol>

            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                Works offline · Synced across Phone, iPad &amp; Desktop
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => void handleCopyAppLink()}
                className="bk-control inline-flex min-h-[44px] items-center justify-center gap-1.5 border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {copiedUrl ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedUrl ? 'App Link Copied' : 'Copy App URL'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="bk-btn-primary min-h-[44px] py-2 text-sm font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
