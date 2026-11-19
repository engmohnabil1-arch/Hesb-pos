import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import SoulLandingView, { type MarketingPageId } from './components/SoulLandingView';
import './index.css';
import ErrorBoundary from './components/ErrorBoundary.tsx';
import { configureErrorReporting } from './utils/errorReporter';

// Public website entrypoint contains ZERO imports of App.tsx, Owner Vault, or the ERP/POS packager.
//
// Service workers are registered and updated by vite-plugin-pwa
// (registerType: 'autoUpdate'). The app must NOT unregister them or wipe the
// caches on boot: doing so removed the offline shell on every visit, which
// broke the "100% offline" promise for the web build.

/**
 * The public site marker.
 *
 * The marketing site has its own dark design system. The POS daylight theme
 * rules in index.css are scoped to `.hesba-app-shell`, so the two systems
 * can no longer bleed into each other.
 */
function markPublicSite(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.add('hesba-public-site');
  document.documentElement.classList.remove('hesba-app-shell');
}

function resolveMarketingPage(): MarketingPageId {
  if (typeof window === 'undefined') return 'home';
  try {
    const htmlPage = document.documentElement.getAttribute('data-page');
    if (
      htmlPage &&
      ['home', 'sectors', 'try', 'features', 'gallery', 'video', 'pricing', 'story', 'faq'].includes(
        htmlPage
      )
    ) {
      return htmlPage as MarketingPageId;
    }
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab') || params.get('page');
    if (
      tab &&
      ['home', 'sectors', 'try', 'features', 'gallery', 'video', 'pricing', 'story', 'faq'].includes(
        tab
      )
    ) {
      return tab as MarketingPageId;
    }
  } catch {}
  return 'home';
}

function mountPublicShowcase() {
  markPublicSite();
  const rootEl = document.getElementById('root');
  if (!rootEl) return false;

  const initialPage = resolveMarketingPage();
  configureErrorReporting({});
  createRoot(rootEl).render(
    <StrictMode>
      <ErrorBoundary screen="الموقع العام">
        <SoulLandingView page={initialPage} />
      </ErrorBoundary>
    </StrictMode>
  );
  return true;
}

if (!mountPublicShowcase()) {
  window.addEventListener('DOMContentLoaded', () => {
    mountPublicShowcase();
  });
}
