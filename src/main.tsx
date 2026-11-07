import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Unregister any stale Service Workers & clear old Workbox caches so updates always appear immediately
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        let hadSW = false;
        for (const registration of registrations) {
          registration.unregister();
          hadSW = true;
        }
        if ('caches' in window) {
          caches.keys().then((keys) => {
            for (const key of keys) {
              caches.delete(key);
            }
          }).catch(() => {});
        }
        try {
          if (hadSW && !sessionStorage.getItem('sw_purged_v2')) {
            sessionStorage.setItem('sw_purged_v2', '1');
            window.location.reload();
          }
        } catch (_eStorage) {}
      })
      .catch(() => {
        // ignore
      });
  } catch (_eSW) {}
}

function mountHesbaApp() {
  const rootEl = document.getElementById('root');
  if (!rootEl) return false;
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
  return true;
}

if (!mountHesbaApp()) {
  window.addEventListener('DOMContentLoaded', () => {
    mountHesbaApp();
  });
}

