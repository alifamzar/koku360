import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

/**
 * ErrorBoundary React — menghalang ralat luar jangka pada mana-mana modul
 * daripada meruntuhkan keseluruhan portal menjadi skrin putih kosong.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Ralat paparan luar jangka telah berlaku.',
    };
  }

  componentDidCatch(error, info) {
    console.error('Koku360 ErrorBoundary:', error, info);
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
    if (this.props.onReset) {
      this.props.onReset();
    } else if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="py-16 px-4 max-w-md mx-auto text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-[#a91d26] flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-display font-bold text-base text-slate-950">
            {this.props.title || 'Gangguan Paparan Halaman'}
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            {this.state.errorMessage}
          </p>
        </div>
        <button
          type="button"
          onClick={this.handleReset}
          className="k-btn-primary text-xs py-2.5 px-4"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{this.props.resetLabel || 'Muat Semula Halaman'}</span>
        </button>
      </div>
    );
  }
}
