import { Component, type ReactNode } from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-bg px-4">
          <div
            role="alert"
            className="w-full max-w-md rounded-panel-lg border border-border bg-surface p-8 text-center"
          >
            <AlertCircle className="mx-auto mb-4 h-10 w-10 text-accent" aria-hidden="true" />
            <h1 className="type-page-title text-text">Unable to render page</h1>
            <p className="type-body-sm mt-2 text-text-muted">{this.state.message}</p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={this.handleReset}
                className="type-button inline-flex items-center gap-2 rounded-control bg-accent px-4 py-2.5 text-on-accent"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Try again
              </button>
              <a
                href="/"
                className="type-button inline-flex items-center rounded-control border border-border bg-surface-2 px-4 py-2.5 text-text"
              >
                Go home
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
