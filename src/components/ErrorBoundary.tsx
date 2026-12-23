import React from 'react';
import { parseFriendlyError } from '../lib/firebase';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: parseFriendlyError(error) };
  }

  componentDidCatch(error: Error): void {
    console.error('Unhandled UI error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F7F3] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E6E2D8] rounded-xl p-8 space-y-4">
            <h2 className="text-xl font-semibold text-[#182420]">Terjadi Kendala Aplikasi</h2>
            <p className="text-sm text-[#4D5E57] leading-relaxed">{this.state.message}</p>
            <button
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-4 py-2 text-sm font-medium bg-[#0F5132] text-white rounded-lg hover:bg-[#0B3D26] transition-colors cursor-pointer"
            >
              Muat Ulang Tampilan
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
