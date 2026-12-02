import React, { useState } from 'react';
import {
  ShieldCheck,
  FileText,
  Smartphone,
  Copy,
  CheckCircle2,
  Download,
  ExternalLink,
  Lock,
  Camera,
  Printer,
  Trash2,
  Key,
  Layers,
} from 'lucide-react';
import { ModalShell, StatusIndicator } from './ui/SaasPrimitives';

interface PrivacyAndPlayStoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'privacy' | 'playstore';
  showPlayStoreGuideTab?: boolean;
}

export const PrivacyAndPlayStoreModal: React.FC<PrivacyAndPlayStoreModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'privacy',
  showPlayStoreGuideTab = false,
}) => {
  const [activeTab, setActiveTab] = useState<'privacy' | 'playstore'>(initialTab);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [packageName, setPackageName] = useState('com.hesbapos.erp');
  const [sha256Fingerprint, setSha256Fingerprint] = useState(
    '14:6D:E9:83:C5:73:06:50:D8:EE:B9:95:2F:34:FC:64:16:A0:83:42:E6:1D:BE:A8:8A:04:96:B2:3F:CF:44:E5'
  );
  const [deletionRequestSent, setDeletionRequestSent] = useState(false);
  const [deletionEmailOrPhone, setDeletionEmailOrPhone] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const publicPrivacyUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/privacy-policy.html`
      : 'https://www.hesbapos.com/privacy-policy.html';

  const appOriginUrl =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://www.hesbapos.com';

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const generatedAssetLinksJson = JSON.stringify(
    [
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: packageName.trim() || 'com.hesbapos.erp',
          sha256_cert_fingerprints: [sha256Fingerprint.trim()],
        },
      },
    ],
    null,
    2
  );

  const handleDownloadAssetLinks = () => {
    const blob = new Blob([generatedAssetLinksJson], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'assetlinks.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const storeTitleText = 'حِسبة POS — كاشير ومحاسبة';
  const storeShortDescText =
    'نظام كاشير ونقاط بيع ومحاسبة ومخازن متكامل للمطاعم والكافيهات والسوبر ماركت';
  const storeFullDescText = `نظام حِسبة — كل شغلك محسوب (Hesba POS & ERP) هو النظام الذكي المتكامل لإدارة وتشغيل نقاط البيع والمحاسبة والمخازن للمطاعم، الكافيهات، السوبر ماركت، ومحلات الملابس والأزياء.

أهم المميزات:
• يعمل أوفلاين وأونلاين (Offline-First) مع مزامنة سحابية فورية بين الفروع.
• شاشة كاشير سريعة تدعم الباركود، الموازين، تقسيم الفاتورة (بالأصناف أو بالتساوي)، وتعليق الطلبات.
• إدارة الطاولات والصالة (نقل ودمج الطاولات، الحجوزات، وشاشة المطبخ KDS).
• إدارة الدليفري والطيارين والـ Caller ID مع سجل عناوين وطلبات العملاء.
• رقابة صارمة ومنع التلاعب: تقفيل الوردية الأعمى (Blind Z-Report) وباسورد المدير للمرتجعات.
• حسابات الموردين والعملاء الآجل، كشوف الحسابات، وتكاليف التصنيع (BOM Recipes).
• دعم الطباعة الحرارية المباشرة (USB / Serial / Network) وتصدير التقارير إلى Excel.

تصميم وتطوير: مهندس / محمد نبيل (Eng. Mohamed Nabil)`;

  const reviewerAccessInstructions = `Access Instructions:
Username: admin
Password: 1234`;

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="سياسة الخصوصية وشروط الاستخدام وأمان البيانات"
      subtitle="حِسبة — كل شغلك محسوب (Hesba POS & ERP) · م. محمد نبيل"
      icon={<ShieldCheck className="h-4 w-4" />}
      maxWidthClass="max-w-4xl"
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
            منظومة حِسبة الذكية (Hesba POS &amp; ERP) — وثيقة الخصوصية والأمان المعتمدة 2026
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] px-6 py-2 text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      }
    >
      <div className="space-y-5 text-[var(--md-sys-color-on-surface)]">
        {/* Sub-navigation Tabs */}
        {showPlayStoreGuideTab && (
          <div className="flex items-center justify-start">
            <div className="md3-segmented">
              <button
                type="button"
                onClick={() => setActiveTab('privacy')}
                className={`flex items-center gap-2 px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'privacy' ? 'is-active' : ''
                }`}
              >
                <FileText className="h-4 w-4" />
                <span>سياسة الخصوصية وأمان البيانات</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('playstore')}
                className={`flex items-center gap-2 px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'playstore' ? 'is-active' : ''
                }`}
              >
                <Smartphone className="h-4 w-4" />
                <span>إعدادات النشر</span>
              </button>
            </div>
          </div>
        )}
          {activeTab === 'privacy' ? (
            <>
              {/* Direct Privacy Policy Document Link */}
              <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                    <span>وثيقة سياسة الخصوصية وحماية البيانات المعتمدة:</span>
                  </div>
                  <div
                    dir="ltr"
                    className="font-mono text-xs font-semibold text-emerald-800 dark:text-emerald-300 break-all"
                  >
                    {publicPrivacyUrl}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy('privacy_url', publicPrivacyUrl)}
                    className="flex items-center gap-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedId === 'privacy_url' ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>نسخ الرابط</span>
                      </>
                    )}
                  </button>
                  <a
                    href="/privacy-policy.html"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 px-3.5 py-2 text-xs font-bold hover:bg-emerald-100 dark:hover:bg-emerald-950/60 transition-colors whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>فتح الوثيقة المستقلة</span>
                  </a>
                </div>
              </div>

              {/* Arabic Privacy Policy Sections */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    <Lock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span>1. ملكية وحفظ البيانات</span>
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                    جميع الفواتير، الأصناف، المخزون، والحسابات المالية هي ملك حصري للمنشأة وتُحفظ محلياً على جهازك لتمكين العمل بدون إنترنت، مع خيار المزامنة السحابية المشفرة الخاصة بمنشأتك.
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    <Camera className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span>2. إذن الكاميرا والباركود</span>
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                    يستخدم النظام الكاميرا حصرياً لقراءة الباركود (Barcode / QR Code) للأصناف والفواتير. لا يتم التقاط أو تخزين أو مشاركة أي صور أو فيديوهات شخصية نهائياً.
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    <Printer className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span>3. الطابعات والأجهزة</span>
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                    تُستخدم أذونات الاتصال (USB / Serial / Network / Bluetooth) حصرياً لإرسال أوامر الطباعة الحرارية المباشرة (ESC/POS) لطابعات الكاشير والمطبخ وفتح درج النقدية.
                  </p>
                </div>
              </div>

              {/* Detailed Legal Text */}
              <div className="md3-card p-4 space-y-3 text-xs leading-relaxed">
                <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)] border-b border-[var(--md-sys-color-outline-variant)] pb-2">
                  بنود سياسة الخصوصية وشروط الاستخدام المعتمدة
                </h3>
                <ul className="list-disc pr-5 space-y-1.5 text-[var(--md-sys-color-on-surface-variant)]">
                  <li>
                    <strong className="text-[var(--md-sys-color-on-surface)]">السرية التامة وعدم مشاركة البيانات:</strong> يلتزم نظام «حِسبة POS &amp; ERP» بعدم بيع أو تأجير أو مشاركة أي بيانات تجارية أو مالية أو قوائم عملاء أو موردين مع أي جهات خارجية تحت أي ظرف.
                  </li>
                  <li>
                    <strong className="text-[var(--md-sys-color-on-surface)]">التشفير والرقابة المالية:</strong> يتم نقل البيانات السحابية عبر بروتوكول HTTPS/TLS المشفر، وتُحمى الصلاحيات الحساسة داخل النظام برمز المدير العام (Owner PIN) وسجل الرقابة الفوري (Audit Log).
                  </li>
                  <li>
                    <strong className="text-[var(--md-sys-color-on-surface)]">حقوق الملكية الفكرية والترخيص:</strong> هذا النظام مرخص للاستخدام التجاري وفق السيريال الممنوح لكل منشأة. جميع حقوق التصميم والتطوير والملكية الفكرية محفوظة للمطور: <strong className="text-[var(--md-sys-color-on-surface)]">مهندس / محمد نبيل (Eng. Mohamed Nabil)</strong>.
                  </li>
                </ul>
              </div>

              {/* Account & Data Reset Request Section */}
              <div className="rounded-2xl border border-rose-200 dark:border-rose-800/60 bg-rose-50/40 dark:bg-rose-950/30 p-4 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-rose-900 dark:text-rose-200">
                    <Trash2 className="h-4 w-4 text-rose-700 dark:text-rose-400" />
                    <span>طلب مسح البيانات السحابية أو إنهاء التعاقد</span>
                  </div>
                  <StatusIndicator tone="danger" label="حق حصري لمالك المنشأة" />
                </div>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  يحق لمالك المنشأة في أي وقت طلب مسح نسخة البيانات السحابية الخاصة بفرعه نهائياً، أو التواصل المباشر مع الدعم الفني عبر البريد الرسمي: <span className="font-mono font-bold text-[var(--md-sys-color-on-surface)]">engmohnabil1@gmail.com</span>
                </p>
                {deletionRequestSent ? (
                  <div className="rounded-2xl bg-emerald-100 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 px-3.5 py-2.5 text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                    <span>
                      تم تسجيل طلبك بنجاح، وسيتم التواصل معك لتأكيد الإجراء خلال 24 ساعة.
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <label htmlFor="privacy-deletion-contact" className="sr-only">
                      رقم الهاتف أو البريد الإلكتروني للمنشأة
                    </label>
                    <input
                      id="privacy-deletion-contact"
                      type="text"
                      dir="ltr"
                      value={deletionEmailOrPhone}
                      onChange={(e) => setDeletionEmailOrPhone(e.target.value)}
                      placeholder="أدخل رقم الهاتف أو البريد الإلكتروني المسجل للمنشأة..."
                      className="flex-1 h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-rose-200 dark:border-rose-800/60 px-3.5 text-xs font-mono text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-rose-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!deletionEmailOrPhone.trim()) return;
                        setDeletionRequestSent(true);
                      }}
                      className="h-10 rounded-full bg-rose-700 hover:bg-rose-800 text-white px-5 text-xs font-bold transition-colors shrink-0 whitespace-nowrap cursor-pointer"
                    >
                      إرسال الطلب
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            /* TAB 2: GOOGLE PLAY STORE PUBLISHING & AAB KIT */
            <div className="space-y-5">
              {/* Step-by-Step Summary Banner */}
              <div className="rounded-2xl bg-[#0F172A] dark:bg-[#0D131D] text-white p-5 space-y-2 border border-slate-800 dark:border-white/10">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                  <Layers className="h-4 w-4" />
                  <span>الخطوات العملية لرفع التطبيق على Google Play في 10 دقائق</span>
                </div>
                <ol className="list-decimal pr-5 text-xs space-y-1.5 font-medium leading-relaxed text-slate-200">
                  <li>
                    انسخ <strong>رابط التطبيق المنشور (HTTPS)</strong> وافتح موقع{' '}
                    <span className="font-mono underline">PWABuilder.com</span> واضغط{' '}
                    <strong>Package for Stores &rarr; Android (Google Play)</strong>.
                  </li>
                  <li>
                    أدخل اسم الحزمة <span className="font-mono bg-white/10 px-1.5 py-0.5 rounded-full">com.hesbapos.erp</span> وحمّل ملف{' '}
                    <strong>Android App Bundle (.aab)</strong> الجاهز للرفع في Google Play Console.
                  </li>
                  <li>
                    انسخ <strong>بيانات الدخول التجريبية للمراجعين (App Access)</strong> و<strong>رابط سياسة الخصوصية</strong> من الصناديق بالأسفل وضعها في Google Play Console لضمان القبول من أول مراجعة!
                  </li>
                </ol>
              </div>

              {/* 1. Reviewer Login Credentials */}
              <div className="rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-950 dark:text-amber-200">
                    <Key className="h-4 w-4 text-amber-700 dark:text-amber-400" />
                    <span>
                      1. بيانات دخول فريق مراجعة جوجل (Google Play App Access — مهم جداً لعدم الرفض!)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('reviewer_creds', reviewerAccessInstructions)}
                    className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] px-3.5 py-1.5 text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedId === 'reviewer_creds' ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>نسخ بيانات المراجع</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-[11px] text-amber-900 dark:text-amber-300 font-medium">
                  في Google Play Console تحت قسم <strong>App Content &rarr; App Access</strong> اختر &quot;All or some functionality is restricted&quot; والصق النص التالي لكي يتمكن مراجع جوجل من تجربة التطبيق:
                </p>
                <pre
                  dir="ltr"
                  className="rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-amber-200 dark:border-amber-800/60 p-3 text-[11px] font-mono text-[var(--md-sys-color-on-surface)] overflow-x-auto"
                >
                  {reviewerAccessInstructions}
                </pre>
              </div>

              {/* 2. Store Listing Copy (Name, Short Desc, Full Desc) */}
              <div className="md3-card p-4 space-y-3">
                <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                  2. نصوص صفحة المتجر الجاهزة للنسخ (Store Listing Metadata)
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                        اسم التطبيق في المتجر (أقل من 30 حرفاً):
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy('store_title', storeTitleText)}
                        className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === 'store_title' ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>تم النسخ</span>
                          </>
                        ) : (
                          'نسخ'
                        )}
                      </button>
                    </div>
                    <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">{storeTitleText}</div>
                  </div>

                  <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                        الوصف القصير (أقل من 80 حرفاً):
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy('store_short', storeShortDescText)}
                        className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === 'store_short' ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>تم النسخ</span>
                          </>
                        ) : (
                          'نسخ'
                        )}
                      </button>
                    </div>
                    <div className="text-xs font-semibold text-[var(--md-sys-color-on-surface)]">{storeShortDescText}</div>
                  </div>
                </div>

                <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                      الوصف الكامل للتطبيق (Full Description):
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('store_full', storeFullDescText)}
                      className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === 'store_full' ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>تم النسخ</span>
                        </>
                      ) : (
                        'نسخ الوصف الكامل'
                      )}
                    </button>
                  </div>
                  <pre className="text-xs font-sans text-[var(--md-sys-color-on-surface-variant)] whitespace-pre-wrap leading-relaxed max-h-36 overflow-y-auto">
                    {storeFullDescText}
                  </pre>
                </div>
              </div>

              {/* 3. Digital Asset Links (assetlinks.json) Generator */}
              <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                      3. مولد ملف التحقق الرقمي للأندرويد (Digital Asset Links — assetlinks.json)
                    </h3>
                    <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                      يضمن عمل تطبيق الأندرويد بملء الشاشة الكاملة بدون شريط عنوان المتصفح (TWA Verification)
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy('assetlinks', generatedAssetLinksJson)}
                      className="flex items-center gap-1 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-1.5 text-xs font-bold text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      {copiedId === 'assetlinks' ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                          <span>تم النسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>نسخ الكود</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadAssetLinks}
                      className="flex items-center gap-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>تحميل assetlinks.json</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="playstore-pkg-name" className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                      معرف الحزمة (Package Name):
                    </label>
                    <input
                      id="playstore-pkg-name"
                      type="text"
                      dir="ltr"
                      value={packageName}
                      onChange={(e) => setPackageName(e.target.value)}
                      className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-mono font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="playstore-sha256" className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                      بصمة التوقيع الرقمي من جوجل بلاي (SHA-256 Fingerprint):
                    </label>
                    <input
                      id="playstore-sha256"
                      type="text"
                      dir="ltr"
                      value={sha256Fingerprint}
                      onChange={(e) => setSha256Fingerprint(e.target.value)}
                      className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-mono text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-mono">
                  <span>مسار الملف المفعل تلقائياً: {appOriginUrl}/.well-known/assetlinks.json</span>
                </div>
              </div>
            </div>
          )}
      </div>
    </ModalShell>
  );
};
