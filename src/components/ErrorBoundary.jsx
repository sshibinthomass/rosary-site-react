import { Component } from 'react';
import Icon from './Icon';
import {
  clearResilienceGuards,
  getBoundaryFailureCount,
  isChunkLoadError,
  recordBoundaryFailure,
  unregisterServiceWorkersAndClearCaches,
} from '../utils/navResilience';

function getSessionStorage() {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function getCurrentUrl() {
  return typeof window !== 'undefined' ? window.location.href : '';
}

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      failureCount: 0,
      clearingCache: false,
    };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    const failureCount = recordBoundaryFailure({
      storage: getSessionStorage(),
      url: getCurrentUrl(),
    });
    this.setState({ failureCount });
  }

  componentDidUpdate(prevProps) {
    if (
      this.state.hasError &&
      this.props.resetKey !== undefined &&
      prevProps.resetKey !== this.props.resetKey
    ) {
      this.setState({
        hasError: false,
        error: null,
        clearingCache: false,
      });
    }
  }

  handleReloadSameUrl = () => {
    this.setState({ hasError: false, error: null, clearingCache: false });
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  handleClearCacheAndReload = async () => {
    this.setState({ clearingCache: true });
    try {
      await unregisterServiceWorkersAndClearCaches();
      clearResilienceGuards(getSessionStorage());
    } finally {
      if (typeof window !== 'undefined') {
        window.location.reload();
      }
    }
  };

  handleGoHome = () => {
    clearResilienceGuards(getSessionStorage());
    this.setState({ hasError: false, error: null, clearingCache: false });
    if (typeof this.props.onReset === 'function') {
      this.props.onReset();
    }
    if (typeof window !== 'undefined') {
      window.location.href = '/';
    }
  };

  handleDismissModal = () => {
    this.setState({ hasError: false, error: null, clearingCache: false });
    if (typeof this.props.onReset === 'function') {
      this.props.onReset();
    } else if (typeof window !== 'undefined' && window.history.length > 1) {
      window.history.back();
    } else if (typeof window !== 'undefined') {
      window.location.href = '/';
    }
  };

  render() {
    if (this.state.hasError) {
      const { scope = 'root' } = this.props;
      const chunkError = isChunkLoadError(this.state.error);
      const failureCount =
        this.state.failureCount ||
        getBoundaryFailureCount({
          storage: getSessionStorage(),
          url: getCurrentUrl(),
        });
      const showCacheReset = chunkError || failureCount >= 2;
      const wrapperClass =
        scope === 'modal'
          ? 'fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm px-4'
          : scope === 'route'
            ? 'min-h-[55vh] flex items-center justify-center px-4 py-12'
            : 'min-h-screen flex items-center justify-center bg-[var(--bg-primary)] px-4';

      const cardClass =
        scope === 'modal'
          ? 'text-center max-w-md w-full rounded-[28px] bg-[var(--bg-primary)] p-6 shadow-[var(--shadow-lifted)]'
          : 'text-center max-w-md';

      return (
        <div className={wrapperClass} role="alert">
          <div className={cardClass}>
            <span className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-[var(--color-sage-200)] text-[var(--color-sage-800)]">
              <Icon name="sprout" className="h-10 w-10" strokeWidth={2} />
            </span>
            <h1 className="font-display text-[25px] text-[var(--text-primary)] mb-2">
              {chunkError ? 'New version available' : 'Oops! Something went wrong'}
            </h1>
            <p className="text-[var(--text-secondary)] mb-6">
              {chunkError
                ? 'This page could not load after a recent update. Reload to fetch the latest version.'
                : "We're sorry for the inconvenience. This page encountered an unexpected error."}
            </p>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:justify-center">
              <button
                type="button"
                onClick={showCacheReset && failureCount >= 2 ? this.handleClearCacheAndReload : this.handleReloadSameUrl}
                disabled={this.state.clearingCache}
                className="btn btn-primary"
              >
                {this.state.clearingCache
                  ? 'Clearing cache…'
                  : showCacheReset && failureCount >= 2
                    ? 'Clear cache & reload'
                    : 'Reload page'}
              </button>

              {showCacheReset && failureCount < 2 && (
                <button
                  type="button"
                  onClick={this.handleClearCacheAndReload}
                  disabled={this.state.clearingCache}
                  className="btn btn-secondary"
                >
                  {this.state.clearingCache ? 'Clearing cache…' : 'Clear cache & reload'}
                </button>
              )}

              {scope === 'modal' ? (
                <button
                  type="button"
                  onClick={this.handleDismissModal}
                  className="btn btn-secondary"
                >
                  Close
                </button>
              ) : (
                <button
                  type="button"
                  onClick={this.handleGoHome}
                  className="btn btn-secondary"
                >
                  Go to Home Page
                </button>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
