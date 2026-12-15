import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

try {
  registerSW({ immediate: true });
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

createRoot(document.getElementById('root')!).render(<App />);
