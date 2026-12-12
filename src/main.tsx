import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './fonts.css';
import './index.css';

// Unregister stale Service Workers in dev mode or inside Electron/file:// wrapper; keep active in production https/http PWA
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const shouldUnregisterSw =
    import.meta.env.DEV ||
    window.location.protocol === 'file:' ||
    Boolean((window as unknown as { electronAPI?: { isElectron?: boolean } }).electronAPI?.isElectron);
  if (shouldUnregisterSw) {
    try {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => {
          for (const registration of registrations) {
            registration.unregister().catch(() => {});
          }
        })
        .catch(() => {});
    } catch (_eSW) {}
  }
}

function mountHesbaErp() {
  const rootEl = document.getElementById('root');
  if (!rootEl) return false;
  createRoot(rootEl).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>
  );
  return true;
}

if (!mountHesbaErp()) {
  window.addEventListener('DOMContentLoaded', () => {
    mountHesbaErp();
  });
}
