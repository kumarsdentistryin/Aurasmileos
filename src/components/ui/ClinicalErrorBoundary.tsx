import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
  moduleName?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ClinicalErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error(`[ClinicalErrorBoundary] Error in module "${this.props.moduleName ?? 'Operatory'}":`, error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 my-4 border border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 rounded-xl text-rose-950 dark:text-rose-100 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="p-2.5 bg-rose-200 dark:bg-rose-900/60 text-rose-700 dark:text-rose-200 rounded-lg shrink-0">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-2 flex-1">
              <h3 className="text-base font-bold font-mono tracking-wide uppercase text-rose-800 dark:text-rose-200">
                Clinical Module Fault: {this.props.moduleName ?? 'Operatory Section'}
              </h3>
              <p className="text-sm text-rose-900 dark:text-rose-300">
                An isolated component error occurred. Patient records and ongoing clinical session data remain protected in persistent storage.
              </p>
              {this.state.error?.message && (
                <div className="text-xs font-mono bg-rose-100 dark:bg-rose-900/40 p-2 rounded border border-rose-200 dark:border-rose-800/60 break-all select-text">
                  {this.state.error.message}
                </div>
              )}
              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={this.handleReset}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider bg-rose-700 hover:bg-rose-800 text-white rounded-md transition shadow-sm"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retry Module
                </button>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-300 hover:underline"
                >
                  Reload Workstation
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
