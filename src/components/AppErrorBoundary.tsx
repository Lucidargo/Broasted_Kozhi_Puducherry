import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export default class AppErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected application error.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('POS ErrorBoundary caught:', error, info);
  }

  handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-screen bg-[#fff8ee] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-3xl border border-bk-gold/40 shadow-xl p-6 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-red-50 border border-red-200 text-bk-red flex items-center justify-center mx-auto">
              <AlertTriangle size={28} />
            </div>
            <div>
              <h2 className="text-lg font-black text-bk-charcoal">Display Recovery Needed</h2>
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                {this.state.errorMessage}
              </p>
            </div>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-bk-red to-bk-red-dark text-white font-extrabold text-xs shadow-md hover:opacity-95 transition cursor-pointer"
            >
              <RotateCcw size={14} />
              <span>Reload Broasted Kozhi POS</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

