import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let message = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(message);
      if (parsed?.error) message = parsed.error;
    } catch {
      // plain message
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error): void {
    console.error('Tomasky UI Error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F7F5] px-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#F25C05]">Tomasky Gadgets</p>
          <h1 className="mt-3 text-2xl font-bold text-[#0A0A0A]">Something interrupted the storefront</h1>
          <p className="mt-2 max-w-md text-sm text-neutral-600">{this.state.message}</p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              window.location.hash = '#/';
            }}
            className="mt-6 rounded-lg bg-[#0A0A0A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#F25C05]"
          >
            Return to Homepage
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
