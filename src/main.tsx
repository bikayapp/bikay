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
    rootEl.replaceChildren();
    const wrap = document.createElement('div');
    wrap.className = 'min-h-screen flex items-center justify-center p-6 bg-[#F8F9F8] text-slate-900';
    const card = document.createElement('div');
    card.className = 'max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 text-center shadow-sm';
    const heading = document.createElement('h1');
    heading.className = 'text-lg font-bold mb-2';
    heading.textContent = 'Unable to start Bikay';
    const msg = document.createElement('p');
    msg.className = 'text-sm text-slate-600 mb-4';
    msg.textContent = 'Please reload the page to refresh your session.';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bg-[#0D4A47] text-white rounded-xl px-4 py-2.5 text-sm font-semibold cursor-pointer';
    btn.textContent = 'Reload Bikay';
    btn.addEventListener('click', () => window.location.reload());
    card.append(heading, msg, btn);
    wrap.appendChild(card);
    rootEl.appendChild(wrap);
  }
}
