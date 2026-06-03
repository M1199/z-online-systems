import React, { ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends React.Component<Props, State> {
  public override state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('System Error caught by Global Boundary:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  public override render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const isRTL = document.documentElement.dir === 'rtl';

      return (
        <div className="min-h-[400px] flex items-center justify-center p-6 bg-white dark:bg-zinc-950 rounded-3xl border border-rose-500/15 shadow-xl max-w-2xl mx-auto my-8">
          <div className="text-center space-y-6 max-w-md">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-rose-500/10 text-rose-500">
              <AlertTriangle className="h-7 w-7" />
            </div>
            
            <div className="space-y-2">
              <h2 className="font-sans text-lg font-black text-gray-900 dark:text-white">
                {isRTL ? 'عذرًا، واجه النظام مشكلة تقنية' : 'Something went wrong'}
              </h2>
              <p className="font-sans text-xs text-gray-500 dark:text-zinc-400">
                {isRTL 
                  ? 'حدث خطأ غير متوقع أثناء معالجة عناصر الواجهة الحالية. تم إيقاف المكون المتضرر لمنع انهيار تطبيق سوق برو بالكامل.' 
                  : 'An unexpected runtime crash occurred. The affected feature was suspended to maintain whole workspace stability.'}
              </p>
            </div>

            {this.state.error && (
              <div className="rounded-xl bg-gray-50 dark:bg-zinc-900/60 p-3 text-left border border-gray-150 dark:border-zinc-800">
                <p className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 select-all break-all">
                  {this.state.error.toString()}
                </p>
              </div>
            )}

            <button
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 font-sans text-xs font-bold transition duration-200 cursor-pointer shadow-lg shadow-indigo-500/20"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{isRTL ? 'إعادة المحاولة وتحديث الصفحة' : 'Recover Workspace'}</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
