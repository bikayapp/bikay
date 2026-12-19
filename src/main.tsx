import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

try {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    try {
      const key = 'bikay_preload_reloaded';
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, '1');
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  });
} catch {
  // Ignore if sessionStorage/window event unavailable
}

try {
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      void updateSW(true);
    },
    onRegisterError() {
      // Ignore SW registration failure in restricted iframe contexts
    },
  });
} catch {
  // Ignore SW registration failure in restricted iframe contexts
}

// Demo Key Defense: detect Google Maps SDK auth/quota failure and notify App shell
const notifyMapsQuotaExceeded = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

try {
  (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
    notifyMapsQuotaExceeded();
  };
} catch {
  // ignore if window property is non-writable
}

try {
  const origConsoleError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    origConsoleError(...args);
    const text = args
      .map((a) => (typeof a === 'string' ? a : a instanceof Error ? a.message : ''))
      .join(' ');
    if (
      text.includes('OverQuotaMapError') ||
      text.includes('QuotaExceededError') ||
      text.includes('ApiProjectMapError') ||
      text.includes('BillingNotEnabledMapError')
    ) {
      notifyMapsQuotaExceeded();
    }
  };
} catch {
  // ignore if console.error is read-only
}

const rootEl = document.getElementById('root');
if (rootEl) {
  try {
    createRoot(rootEl).render(<App />);
    window.setTimeout(() => {
      try {
        sessionStorage.removeItem('bikay_preload_reloaded');
      } catch {
        // ignore
      }
    }, 8000);
  } catch (mountErr) {
    console.error('Failed to mount Bikay root:', mountErr);
    rootEl.innerHTML =
      '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:system-ui,sans-serif;background:#F8F9F8;color:#0f172a;"><div style="max-width:420px;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:24px;text-align:center;"><h1 style="font-size:18px;font-weight:700;margin:0 0 8px;">Unable to start Bikay</h1><p style="font-size:14px;color:#475569;margin:0 0 16px;">Please reload the page to refresh your session.</p><button onclick="window.location.reload()" style="background:#0D4A47;color:#fff;border:none;border-radius:10px;padding:10px 18px;font-size:14px;font-weight:600;cursor:pointer;">Reload Bikay</button></div></div>';
  }
}
