import React, { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import SoulLandingView, { type MarketingPageId } from './components/SoulLandingView';
import './index.css';

// Public website entrypoint contains ZERO imports of App.tsx or the real POS/ERP codebase.
// Only the authenticated Owner Vault (?vault=owner or /owner-vault) is lazy-loaded when requested.
const OwnerDistributionVault = React.lazy(() =>
  import('./components/OwnerDistributionVault').then((m) => ({
    default: m.OwnerDistributionVault,
  }))
);

/*
 * Service workers are registered and updated by vite-plugin-pwa
 * (registerType: 'autoUpdate'). The app must NOT unregister them or wipe the
 * caches on boot: doing so removed the offline shell on every visit, which
 * broke the "100% offline" promise for the web build.
 */

function isOwnerVaultRequested(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    return (
      params.get('vault') === 'owner' ||
      window.location.hash === '#owner-vault' ||
      path === '/owner-vault'
    );
  } catch {
    return false;
  }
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
  const rootEl = document.getElementById('root');
  if (!rootEl) return false;

  if (isOwnerVaultRequested()) {
    createRoot(rootEl).render(
      <StrictMode>
        <Suspense
          fallback={
            <div
              dir="rtl"
              className="min-h-screen bg-[#050C0A] text-white flex items-center justify-center p-6 text-sm font-bold"
            >
              جاري فتح خزنة التوزيع والترخيص الخاصة بالمالك...
            </div>
          }
        >
          <OwnerDistributionVault
            onExitVault={() => {
              window.location.href = '/';
            }}
          />
        </Suspense>
      </StrictMode>
    );
    return true;
  }

  const initialPage = resolveMarketingPage();
  createRoot(rootEl).render(
    <StrictMode>
      <SoulLandingView page={initialPage} />
    </StrictMode>
  );
  return true;
}

if (!mountPublicShowcase()) {
  window.addEventListener('DOMContentLoaded', () => {
    mountPublicShowcase();
  });
}
