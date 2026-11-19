import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary.tsx';
import { configureErrorReporting } from './utils/errorReporter';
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

/**
 * The application shell marker.
 *
 * The daylight theme rules in index.css are scoped to `.hesba-app-shell` so
 * they cannot leak into the public marketing site, which has its own dark
 * design system.
 */
function markApplicationShell(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.add('hesba-app-shell');
  document.documentElement.classList.remove('hesba-public-site');
}

function mountPrivateErpApp() {
  markApplicationShell();
  const rootEl = document.getElementById('root');
  if (!rootEl) return false;
  configureErrorReporting({});
  createRoot(rootEl).render(
    <StrictMode>
      <ErrorBoundary screen="التطبيق">
        <App />
      </ErrorBoundary>
    </StrictMode>
  );
  return true;
}

if (!mountPrivateErpApp()) {
  window.addEventListener('DOMContentLoaded', () => {
    mountPrivateErpApp();
  });
}
