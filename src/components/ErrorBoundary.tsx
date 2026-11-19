import React from 'react';
import { errorReporter, describeReport, type ErrorReport } from '../utils/errorReporter';

interface Props {
  children: React.ReactNode;
  /** A name for the screen, shown in the report. */
  screen?: string;
}

interface State {
  error: Error | null;
  report: ErrorReport | null;
}

/**
 * The error boundary.
 *
 * Without it, a single render error unmounts the whole React tree and the
 * user sees a blank screen with no explanation and no way out. With it, the
 * app shows what happened, keeps the error on the machine for the owner to
 * read later, and offers a way back.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null, report: null };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    const report = errorReporter.captureError(error, {
      componentStack: info.componentStack,
      screen: this.props.screen,
    });
    this.setState({ report });
  }

  private reload = () => {
    window.location.reload();
  };

  private copy = async () => {
    const text = this.state.report
      ? describeReport(this.state.report)
      : this.state.error?.message || '';
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // the clipboard may be blocked; the report is still on the machine
    }
  };

  render(): React.ReactNode {
    if (!this.state.error) return this.props.children;

    const { error, report } = this.state;
    const stored = errorReporter.storedReports();

    return (
      <div
        dir="rtl"
        className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6"
        role="alert"
      >
        <div className="w-full max-w-2xl bg-slate-900 border border-red-500/30 rounded-2xl p-6 sm:p-8 shadow-2xl">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center shrink-0">
              <svg
                viewBox="0 0 24 24"
                width="22"
                height="22"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-red-400"
                aria-hidden="true"
              >
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                <path d="M12 9v4" />
                <path d="M12 17h.01" />
              </svg>
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold m-0">حصل خطأ في البرنامج</h1>
              <p className="text-slate-400 text-sm m-0 mt-1">
                البيانات محفوظة. تقدر تكمل شغلك أو تبعتها لفريق الدعم.
              </p>
            </div>
          </div>

          <div className="mt-5 bg-slate-950/70 border border-slate-800 rounded-xl p-4">
            <div className="text-[11px] tracking-wide text-slate-500 mb-1">نص الخطأ</div>
            <div className="text-sm text-red-300 break-words" dir="auto">
              {error?.message || 'خطأ غير معروف'}
            </div>
            {report && (
              <div className="text-[11px] text-slate-500 mt-3 flex flex-wrap gap-x-4 gap-y-1">
                <span>البصمة: {report.fingerprint}</span>
                <span>التكرار: {report.count} مرة</span>
                <span>{new Date(report.at).toLocaleString('ar-EG')}</span>
              </div>
            )}
          </div>

          {stored.length > 0 && (
            <div className="mt-4 text-[11px] text-slate-500">
              محفوظ على الجهاز: {stored.length} خطأ — <span className="text-slate-400">خطأ الفهرس terakhir: {stored[0].message.slice(0, 60)}</span>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={this.reload}
              className="h-10 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
            >
              إعادة تحميل البرنامج
            </button>
            <button
              type="button"
              onClick={this.copy}
              className="h-10 px-5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-sm transition-colors cursor-pointer"
            >
              نسخ تفاصيل الخطأ
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
