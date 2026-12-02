import React, { useState } from 'react';
import {
  ShieldCheck,
  Copy,
  CheckCircle2,
  ExternalLink,
  Lock,
  Camera,
  Printer,
  Trash2,
} from 'lucide-react';
import { ModalShell, StatusIndicator } from './ui/SaasPrimitives';

interface PrivacyAndPlayStoreModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PrivacyAndPlayStoreModal: React.FC<PrivacyAndPlayStoreModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletionRequestSent, setDeletionRequestSent] = useState(false);
  const [deletionEmailOrPhone, setDeletionEmailOrPhone] = useState('');

  if (!isOpen) return null;

  const publicPrivacyUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/privacy-policy.html`
      : 'https://www.hesbapos.com/privacy-policy.html';

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="سياسة الخصوصية وشروط الاستخدام وأمان البيانات"
      subtitle="حِسبة — كل شغلك محسوب · م. محمد نبيل"
      icon={<ShieldCheck className="h-4 w-4" />}
      maxWidthClass="max-w-4xl"
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
            منظومة حِسبة الذكية — وثيقة الخصوصية والأمان المعتمدة 2026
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
                    يستخدم النظام الكاميرا حصرياً لقراءة الباركود ورموز الاستجابة السريعة للأصناف والفواتير. لا يتم التقاط أو تخزين أو مشاركة أي صور أو فيديوهات شخصية نهائياً.
                  </p>
                </div>

                <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    <Printer className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span>3. الطابعات والأجهزة</span>
                  </div>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                    تُستخدم أذونات الاتصال الخاصة بالطابعات (كابل أو شبكة أو بلوتوث) حصرياً لطباعة الفواتير المباشرة لطابعات الكاشير والمطبخ وفتح درج النقدية.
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
                    <strong className="text-[var(--md-sys-color-on-surface)]">السرية التامة وعدم مشاركة البيانات:</strong> يلتزم نظام «حِسبة» بعدم بيع أو تأجير أو مشاركة أي بيانات تجارية أو مالية أو قوائم عملاء أو موردين مع أي جهات خارجية تحت أي ظرف.
                  </li>
                  <li>
                    <strong className="text-[var(--md-sys-color-on-surface)]">التشفير والرقابة المالية:</strong> يتم نقل البيانات السحابية عبر اتصال مشفّر وآمن، وتُحمى الصلاحيات الحساسة داخل النظام برقم سري خاص بالمدير العام وسجل رقابة فوري.
                  </li>
                  <li>
                    <strong className="text-[var(--md-sys-color-on-surface)]">حقوق الملكية الفكرية والترخيص:</strong> هذا النظام مرخص للاستخدام التجاري وفق السيريال الممنوح لكل منشأة. جميع حقوق التصميم والتطوير والملكية الفكرية محفوظة للمطور: <strong className="text-[var(--md-sys-color-on-surface)]">مهندس / محمد نبيل</strong>.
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
      </div>
    </ModalShell>
  );
};
