import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary.tsx';
import { configureErrorReporting } from './utils/errorReporter';
import './index.css';

/**
 * The standalone entry.
 *
 * This is the same application as the web build, mounted without the
 * server. It is what the offline bundle ships and what the owner can open
 * by double clicking a single HTML file.
 *
 * Nothing here is different from `erp-main.tsx` except that the shell is
 * marked before the first paint, so the daylight theme is applied from the
 * very first frame and never flashes.
 */
document.documentElement.classList.add('hesba-app-shell');
document.documentElement.classList.remove('hesba-public-site');

configureErrorReporting({});

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <ErrorBoundary screen="التطبيق">
        <App />
      </ErrorBoundary>
    </StrictMode>
  );
}
