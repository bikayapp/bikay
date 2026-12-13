import React from 'react';
import { AlertTriangle, Bug, Copy, RefreshCw } from 'lucide-react';
import {
  collectSupportDiagnostics,
  PENDING_CRASH_REPORT_KEY,
  type PendingCrashReport,
} from '../lib/supportDiagnostics';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  copied: boolean;
}

/**
 * Catches runtime and Firestore permission errors cleanly with a recovery action
 * and 1-click crash reporting into the Support Center.
 */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '', copied: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message;
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed.error) {
        readable = `${parsed.operationType ? `[${parsed.operationType}] ` : ''}${parsed.error}`;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message: readable, copied: false };
  }

  private buildDiagnostics(): string {
    const base = collectSupportDiagnostics({ activeView: 'error_boundary' });
    const msg = (this.state.message || 'Unknown error').slice(0, 180);
    return `${base} ; crash=${msg}`.slice(0, 580);
  }

  private handleCopyDiagnostics = async () => {
    try {
      await navigator.clipboard.writeText(this.buildDiagnostics());
      this.setState({ copied: true });
    } catch {
      // ignore clipboard errors
    }
  };

  private handleReportToSupport = () => {
    try {
      const crashPayload: PendingCrashReport = {
        subject: 'App screen interrupted by unexpected error',
        description: `Bikay encountered an unexpected screen interruption:\n\n${
          this.state.message || 'Unexpected runtime error'
        }\n\nPlease tell us what you clicked right before this appeared:`,
        category: 'bug_glitch',
        diagnostics: this.buildDiagnostics(),
      };
      window.sessionStorage.setItem(PENDING_CRASH_REPORT_KEY, JSON.stringify(crashPayload));
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bk-inset p-6">
          <div className="max-w-lg w-full rounded-2xl border border-slate-200 dark:border-slate-800 bk-surface p-8 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              Something interrupted your session
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 break-words">
              {this.state.message || 'An unexpected application error occurred.'}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={this.handleReportToSupport}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bk-btn-accent px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer"
              >
                <Bug className="h-4 w-4" />
                Report Error to Support
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bk-btn-primary px-5 py-2.5 text-sm font-semibold transition-colors cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
                Reload Bikay
              </button>
              <button
                type="button"
                onClick={() => void this.handleCopyDiagnostics()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <Copy className="h-4 w-4" />
                {this.state.copied ? 'Copied' : 'Copy Diagnostics'}
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
