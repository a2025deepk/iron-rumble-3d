import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('App ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#060913] p-6 text-center">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-[#0b1224] p-6">
            <h1 className="font-display text-2xl font-bold text-white">ARENA RECOVERY</h1>
            <p className="mt-2 text-xs text-slate-300">
              Something interrupted the match engine. Click below to restart cleanly.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="mt-5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-2.5 text-sm font-bold text-white"
            >
              Reload IRON RUMBLE 3D
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
