import React from 'react';

interface State {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen p-6 bg-slate-50 flex flex-col items-center justify-center text-center gap-3">
          <h2 className="text-lg font-extrabold text-rose-600">AltumPaper hit a snag</h2>
          <pre className="text-xs text-left bg-white border border-rose-200 rounded-2xl p-3 max-w-md w-full overflow-x-auto text-slate-800 whitespace-pre-wrap">
            {this.state.error.message}
          </pre>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-5 py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-extrabold"
          >
            Reload App
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
