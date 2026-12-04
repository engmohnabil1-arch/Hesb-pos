import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message ? String(error.message).slice(0, 240) : '',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    if (typeof console !== 'undefined' && typeof console.error === 'function') {
      console.error('Hesba UI ErrorBoundary caught error:', error, errorInfo);
    }
  }

  private handleReload = (): void => {
    try {
      window.location.reload();
    } catch {
      this.setState({ hasError: false, errorMessage: '' });
    }
  };

  private handleReturnHome = (): void => {
    try {
      const targetPath = window.location.pathname || '/';
      window.location.assign(targetPath);
    } catch {
      this.setState({ hasError: false, errorMessage: '' });
    }
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        dir="rtl"
        className="min-h-screen flex items-center justify-center bg-[#F8FAFD] dark:bg-[#111418] text-[#191C20] dark:text-[#E3E5EA] p-6"
      >
        <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#1A1E24] border border-slate-200 dark:border-slate-800 shadow-xl p-6 sm:p-8 text-center space-y-5">
          <div className="h-14 w-14 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 text-amber-700 dark:text-amber-300 flex items-center justify-center mx-auto">
            <AlertTriangle className="h-7 w-7" />
          </div>

          <div className="space-y-2">
            <h1 className="text-lg font-extrabold text-[#191C20] dark:text-[#E3E5EA]">
              حدث عطل غير متوقع في عرض الشاشة
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              تم تأمين بياناتك ومحفوظات الفواتير تلقائياً. يمكنك إعادة تحميل الصفحة الآن للمتابعة من حيث توقفت.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="h-11 px-5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4 shrink-0" />
              <span>إعادة تحميل التطبيق</span>
            </button>

            <button
              type="button"
              onClick={this.handleReturnHome}
              className="h-11 px-5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[#191C20] dark:text-[#E3E5EA] font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Home className="h-4 w-4 shrink-0" />
              <span>العودة للشاشة الرئيسية</span>
            </button>
          </div>

          {this.state.errorMessage && (
            <details className="text-right rounded-2xl bg-slate-50 dark:bg-[#111418] border border-slate-200 dark:border-slate-800 p-3 text-[11px] text-slate-500 dark:text-slate-400">
              <summary className="cursor-pointer font-semibold select-none">
                تفاصيل إضافية للدعم الفني
              </summary>
              <p dir="ltr" className="mt-2 font-mono break-all text-left">
                {this.state.errorMessage}
              </p>
            </details>
          )}
        </div>
      </div>
    );
  }
}
