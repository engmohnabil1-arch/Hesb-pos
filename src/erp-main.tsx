import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Unregister any stale Service Workers when running standalone or packaged client build
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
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

function mountPrivateErpApp() {
  const rootEl = document.getElementById('root');
  if (!rootEl) return false;
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
  return true;
}

if (!mountPrivateErpApp()) {
  window.addEventListener('DOMContentLoaded', () => {
    mountPrivateErpApp();
  });
}
