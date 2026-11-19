import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Menu,
  MessageCircle,
  Phone,
  Play,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { BusinessActivityMode } from '../types';
import {
  PHONE_DISPLAY,
  SECTORS,
  SUPPORT_EMAIL,
  waLink,
  type MarketingPageId,
  type SectorCategoryKey,
  type SectorItem,
  type TopNavDestination,
} from './website/websiteData';
import { WebsiteTryPage } from './website/WebsiteTryPage';
import {
  WebsiteFeaturesPage,
  WebsiteHomePage,
  WebsitePricingPage,
  WebsiteSectorsPage,
} from './website/WebsiteSections';

export { SECTORS };
export type { MarketingPageId, SectorCategoryKey, SectorItem, TopNavDestination };

export interface SoulLandingViewProps {
  page?: MarketingPageId;
  currentBusinessType?: BusinessActivityMode;
}

const NAV_ITEMS: { id: TopNavDestination; label: string }[] = [
  { id: 'home', label: 'الرئيسية' },
  { id: 'sectors', label: 'القطاعات الـ ١٢' },
  { id: 'try', label: 'جرّب المحاكي' },
  { id: 'features', label: 'الشاشات والفيديو' },
  { id: 'pricing', label: 'الأسعار والأسئلة' },
];

export const SoulLandingView: React.FC<SoulLandingViewProps> = ({
  page,
  currentBusinessType,
}) => {
  const resolveInitialPage = (): MarketingPageId => {
    if (page === 'download') return 'try';
    if (page) return page;
    try {
      if (typeof window !== 'undefined') {
        const sp = new URLSearchParams(window.location.search);
        const tab = sp.get('tab');
        if (tab === 'download') return 'try';
        if (
          tab &&
          [
            'home',
            'sectors',
            'try',
            'features',
            'gallery',
            'video',
            'pricing',
            'story',
            'faq',
          ].includes(tab)
        ) {
          return tab as MarketingPageId;
        }
      }
    } catch {}
    return 'home';
  };

  const [activePage, setActivePage] = useState<MarketingPageId>(resolveInitialPage);
  const [activeSectorIndex, setActiveSectorIndex] = useState<number>(() => {
    if (currentBusinessType) {
      const found = SECTORS.findIndex((s) => s.id === currentBusinessType);
      if (found >= 0) return found;
    }
    return 0;
  });
  const [trySectorId, setTrySectorId] = useState<BusinessActivityMode>(
    currentBusinessType && currentBusinessType !== 'general_commercial'
      ? currentBusinessType
      : 'restaurant_cafe'
  );
  const [mobileNav, setMobileNav] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    },
    []
  );

  // Public showcase remains 100% free of downloads, vaults, or hidden routes.

  const navigateToPage = useCallback((nextPage: MarketingPageId) => {
    const resolved = nextPage === 'download' ? 'try' : nextPage;
    setActivePage(resolved);
    setMobileNav(false);
    try {
      const url = new URL(window.location.href);
      if (resolved === 'home') url.searchParams.delete('tab');
      else url.searchParams.set('tab', resolved);
      window.history.replaceState({}, '', url.pathname + url.search);
    } catch {}
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {}
  }, []);

  const handleGoToSector = useCallback(
    (idx: number) => {
      setActiveSectorIndex(idx);
      const sec = SECTORS[idx];
      if (sec) setTrySectorId(sec.id);
      navigateToPage('sectors');
    },
    [navigateToPage]
  );

  const handleTrySector = useCallback(
    (sectorId: BusinessActivityMode) => {
      setTrySectorId(sectorId);
      const idx = SECTORS.findIndex((s) => s.id === sectorId);
      if (idx >= 0) setActiveSectorIndex(idx);
      navigateToPage('try');
    },
    [navigateToPage]
  );

  const activeTopNav: TopNavDestination =
    activePage === 'sectors'
      ? 'sectors'
      : activePage === 'try' || activePage === 'download'
        ? 'try'
        : activePage === 'features' || activePage === 'gallery' || activePage === 'video'
          ? 'features'
          : activePage === 'pricing' || activePage === 'story' || activePage === 'faq'
            ? 'pricing'
            : 'home';

  return (
    <div
      dir="rtl"
      className="hesba-website min-h-screen bg-[#F4F7F6] text-slate-900 flex flex-col overflow-x-clip selection:bg-emerald-500/20 selection:text-emerald-950"
    >
      <style>{`
        .hesba-website {
          font-family: 'IBM Plex Sans Arabic', 'Cairo', system-ui, -apple-system, sans-serif !important;
          color-scheme: light;
        }
        .hesba-website * {
          font-family: 'IBM Plex Sans Arabic', 'Cairo', system-ui, -apple-system, sans-serif !important;
        }
        .hesba-website h1,
        .hesba-website h2,
        .hesba-website .font-display {
          font-family: 'Cairo', 'IBM Plex Sans Arabic', system-ui, sans-serif !important;
        }
        .hesba-website .font-mono {
          font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace !important;
        }
        @media (prefers-reduced-motion: reduce) {
          .hesba-website * { scroll-behavior: auto !important; }
        }
      `}</style>

      {/* ---------------- CLEAN 3-ZONE TOP BAR ---------------- */}
      <header className="sticky top-0 z-40 h-16 bg-[#050C0A]/95 backdrop-blur-md border-b border-white/10 text-white">
        <div className="mx-auto max-w-[1180px] h-full px-4 sm:px-5 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark Only */}
          <button
            type="button"
            onClick={() => navigateToPage('home')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer whitespace-nowrap"
          >
            {!logoFailed ? (
              <img
                src="/icon.svg"
                alt="حِسبة"
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className="w-8 h-8 rounded-lg object-contain shrink-0"
                width={32}
                height={32}
              />
            ) : (
              <div className="w-8 h-8 rounded-lg bg-[#10B981] text-[#050C0A] font-black text-base flex items-center justify-center shrink-0">
                ح
              </div>
            )}
            <span className="font-display font-black text-[20px] tracking-tight text-white leading-none whitespace-nowrap">
              حِسبة
            </span>
          </button>

          {/* Zone 2: Concise Text Nav Links */}
          <nav
            aria-label="التنقل الرئيسي"
            className="hidden lg:flex items-center gap-6 text-[13.5px] font-semibold"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTopNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateToPage(item.id)}
                  className={`py-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 border-b-2 ${
                    isActive
                      ? 'text-[#10B981] border-[#10B981] font-bold'
                      : 'text-slate-300 border-transparent hover:text-white hover:border-white/30'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action + Mobile Drawer Toggle */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigateToPage('try')}
              className="h-9 px-4 rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#050C0A] text-[12.5px] font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play size={13} className="fill-current shrink-0" />
              <span>جرّب المحاكي الآن</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileNav((v) => !v)}
              className="lg:hidden w-9 h-9 rounded-lg border border-white/15 bg-white/5 flex items-center justify-center text-white cursor-pointer"
              aria-label={mobileNav ? 'إغلاق القائمة' : 'فتح القائمة'}
              aria-expanded={mobileNav}
            >
              {mobileNav ? <X size={17} /> : <Menu size={17} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileNav && (
          <div className="lg:hidden border-b border-white/10 bg-[#050C0A] px-4 py-4 space-y-2.5 shadow-xl">
            <div className="grid grid-cols-2 gap-2">
              {NAV_ITEMS.map((item) => {
                const isActive = activeTopNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateToPage(item.id)}
                    className={`px-3.5 py-2.5 rounded-xl text-right text-[13px] font-bold border cursor-pointer whitespace-nowrap truncate ${
                      isActive
                        ? 'bg-[#10B981] text-[#050C0A] border-[#10B981]'
                        : 'bg-[#0B1714] text-slate-200 border-white/10'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="pt-2 flex flex-wrap gap-2">
              <a
                href={waLink('مرحباً م. محمد نبيل، أود حجز استشارة وتجهيز منظومة حِسبة لنشاطي')}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 h-10 px-4 rounded-xl bg-[#25D366] text-white text-[12.5px] font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <MessageCircle size={14} />
                استشارة واتساب
              </a>
            </div>
          </div>
        )}
      </header>

      {/* ---------------- ACTIVE PAGE CONTENT ---------------- */}
      <main id="main-content" tabIndex={-1} className="flex-1">
        {activePage === 'home' && (
          <WebsiteHomePage
            onNavigate={(dest) => navigateToPage(dest)}
            onGoToSector={handleGoToSector}
            onTrySector={handleTrySector}
          />
        )}

        {activePage === 'sectors' && (
          <WebsiteSectorsPage
            activeSectorIndex={activeSectorIndex}
            onSelectSectorIndex={(idx) => setActiveSectorIndex(idx)}
            onTrySector={handleTrySector}
          />
        )}

        {(activePage === 'try' || activePage === 'download') && (
          <WebsiteTryPage
            selectedSectorId={trySectorId}
            onChangeSectorId={(id) => {
              setTrySectorId(id);
              const idx = SECTORS.findIndex((s) => s.id === id);
              if (idx >= 0) setActiveSectorIndex(idx);
            }}
            onToast={showToast}
          />
        )}

        {(activePage === 'features' ||
          activePage === 'gallery' ||
          activePage === 'video') && (
          <WebsiteFeaturesPage
            onNavigate={(dest) => navigateToPage(dest)}
            initialFocus={
              activePage === 'video'
                ? 'video'
                : activePage === 'gallery'
                  ? 'gallery'
                  : 'all'
            }
          />
        )}

        {(activePage === 'pricing' ||
          activePage === 'story' ||
          activePage === 'faq') && (
          <WebsitePricingPage
            onNavigate={(dest) => navigateToPage(dest)}
            initialFocus={
              activePage === 'story'
                ? 'story'
                : activePage === 'faq'
                  ? 'faq'
                  : 'all'
            }
          />
        )}
      </main>

      {/* ---------------- QUIET EXECUTIVE FOOTER ---------------- */}
      <footer className="border-t border-white/10 bg-[#050C0A] text-slate-300 mt-auto">
        <div className="mx-auto max-w-[1180px] px-4 sm:px-5 lg:px-8 py-12 grid md:grid-cols-[1.15fr_0.8fr_1fr] gap-8">
          <div className="space-y-3">
            <div className="font-display text-[22px] font-black text-white">
              حِسبة — كل شغلك محسوب
            </div>
            <p className="text-[13px] leading-7 text-slate-400 max-w-[46ch]">
              منظومة نقاط بيع وإدارة مخازن وحسابات تعمل محلياً ١٠٠٪ بدون إنترنت، مجهزة لـ ١٢ قطاعاً تجارياً مع حماية تراخيص Ed25519 وتوريد خاص مؤمّن لكل نشاط.
            </p>
            <div className="pt-2 flex items-center gap-2 text-[12.5px] font-bold text-[#10B981]">
              <ShieldCheck size={16} />
              <span>تصميم وهندسة وتنفيذ: م. محمد نبيل</span>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="text-[13px] font-extrabold text-white mb-2">
              صفحات الموقع
            </div>
            <div className="flex flex-col items-start gap-2 text-[13px] text-slate-300">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateToPage(item.id)}
                  className="hover:text-[#10B981] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => navigateToPage('story')}
                className="hover:text-[#10B981] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                رؤية وقصة المنظومة
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="text-[13px] font-extrabold text-white">
              طلب التجهيز والاستشارات المباشرة
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={waLink(
                  'مرحباً م. محمد نبيل، أود الاستفسار عن تجهيز وتفعيل منظومة حِسبة لنشاطي'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="h-10 px-4 rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#050C0A] text-[12.5px] font-extrabold inline-flex items-center gap-2 whitespace-nowrap"
              >
                <MessageCircle size={14} />
                واتساب مباشر
                <ArrowLeft size={13} />
              </a>
              <a
                href={`tel:${PHONE_DISPLAY}`}
                className="h-10 px-4 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-white text-[12.5px] font-bold font-mono inline-flex items-center gap-1.5 tabular-nums whitespace-nowrap"
                dir="ltr"
              >
                <Phone size={13} />
                {PHONE_DISPLAY}
              </a>
            </div>
            <div className="text-[12px] text-slate-400 space-y-1 pt-1">
              <div>
                البريد الرسمي:{' '}
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="text-emerald-400 underline"
                  dir="ltr"
                >
                  {SUPPORT_EMAIL}
                </a>
              </div>
              <div>القاهرة · جمهورية مصر العربية</div>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 bg-[#030706]">
          <div className="mx-auto max-w-[1180px] px-4 sm:px-5 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3 text-[12px] text-slate-400">
            <span>
              جميع الحقوق محفوظة م/ محمد نبيل © ٢٠٢٦
            </span>
            <div className="flex items-center gap-4">
              <a href="/privacy-policy.html" className="hover:text-white underline-offset-4 hover:underline">
                سياسة الخصوصية
              </a>
              <a href="/terms.html" className="hover:text-white underline-offset-4 hover:underline">
                شروط الاستخدام
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* ---------------- TOAST ---------------- */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] bg-[#050C0A] text-white px-5 py-3 rounded-xl text-[13px] font-bold shadow-2xl border border-[#10B981]/50 text-center max-w-[92vw]"
        >
          {toast}
        </div>
      )}

      {/* ---------------- DEV-ONLY OWNER WORKSPACE BAR (Stripped in dist/) ---------------- */}
      {import.meta.env.DEV && (
        <div
          dir="rtl"
          className="fixed bottom-4 left-4 z-50 flex flex-wrap items-center gap-2 rounded-2xl bg-[#050C0A]/95 text-white border border-emerald-500/40 px-3 py-2 shadow-2xl backdrop-blur-md"
        >
          <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-300 font-mono text-[10px] font-extrabold">
            DEV ONLY
          </span>
          <a
            href="/owner-drive-sync"
            className="h-8 px-3 rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#050C0A] text-[11.5px] font-extrabold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <span>رفع التحميلات إلى Google Drive</span>
          </a>
          <a
            href="/preview-erp"
            className="h-8 px-3 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[11.5px] font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <span>معاينة وتشغيل البرنامج (للمطور)</span>
          </a>
        </div>
      )}
    </div>
  );
};

export default SoulLandingView;
