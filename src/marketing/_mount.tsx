import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import SoulLandingView, { type MarketingPageId } from '../components/SoulLandingView';

// كل صفحة ليها مدخل صغير خاص بيها — كده كل HTML بيتحمّل التشّنك بتاعه مش التشّنك المشترك
export function mountMarketingPage(page: MarketingPageId) {
  const rootEl = document.getElementById('root');
  if (!rootEl) return false;
  createRoot(rootEl).render(
    <StrictMode>
      <SoulLandingView page={page} />
    </StrictMode>
  );
  return true;
}
