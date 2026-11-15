import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

/*
 * Service workers are registered and updated by vite-plugin-pwa
 * (registerType: 'autoUpdate'). The app must NOT unregister them or wipe the
 * caches on boot: doing so removed the offline shell on every visit, which
 * broke the "100% offline" promise for the web build. The Electron app and
 * the standalone single-file bundles carry their own runtime and are not
 * affected either way.
 */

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

