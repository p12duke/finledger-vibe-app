import React from 'react';
import { formatFirestoreMessage } from '../lib/firebase';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: formatFirestoreMessage(error),
    };
  }

  componentDidCatch(error: Error) {
    console.error('FinLedger runtime error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F6F7F9] p-6 dark:bg-[#0B0F17]">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#131926]">
            <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Something interrupted the view
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-emerald-700 px-4 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
            >
              Reload FinLedger
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
