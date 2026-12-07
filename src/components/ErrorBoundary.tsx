import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'حدث خطأ غير متوقع في التطبيق.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-[#FAF9F7] text-[#1C1917] flex items-center justify-center p-6"
        >
          <div className="max-w-lg w-full bg-white border border-[#E7E5E4] rounded-xl p-8 text-center">
            <h2 className="text-xl font-bold mb-3">تعذر تحميل الصفحة</h2>
            <p className="text-sm text-[#57534E] mb-6 leading-relaxed">
              حدث خلل تقني أثناء الاتصال بقاعدة البيانات أو عرض المحتوى. يمكنك إعادة المحاولة الآن.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#1C1917] text-white text-sm font-medium rounded-lg hover:bg-[#292524] transition-colors cursor-pointer"
            >
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
