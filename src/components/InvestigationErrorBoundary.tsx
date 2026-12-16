import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, ArrowLeft, RotateCcw } from 'lucide-react';

interface InvestigationErrorBoundaryProps {
  children: ReactNode;
  externalError?: string | null;
  onRetry: () => void;
  onReturnToLab: () => void;
}

interface InvestigationErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class InvestigationErrorBoundary extends Component<
  InvestigationErrorBoundaryProps,
  InvestigationErrorBoundaryState
> {
  state: InvestigationErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): InvestigationErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Unable to initialize the investigation workspace.',
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Handled cleanly via enterprise recovery UI
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: '' });
    this.props.onRetry();
  };

  render() {
    const errorMsg = this.state.hasError ? this.state.message : this.props.externalError;

    if (errorMsg) {
      return (
        <section
          role="alert"
          aria-label="Investigation Workspace Recovery"
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#F7F7F4] px-6 pt-14 text-[#202521]"
        >
          <div className="w-full max-w-lg rounded-[4px] border border-[#DDE1DC] bg-[#FFFFFF] p-7">
            <div className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#A96C20]">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <span>Workspace Recovery · INV-044</span>
            </div>

            <h2 className="font-display mt-3 text-xl font-semibold text-[#202521]">
              Investigation view could not finish loading
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-[#515A55]">
              {errorMsg} You can retry initializing the CAL-014 investigation dossier or step back
              into the 3D metrology laboratory.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#DDE1DC] pt-5">
              <button
                type="button"
                onClick={this.handleRetry}
                className="inline-flex items-center gap-2 rounded-[4px] bg-[#315B72] px-4 py-2 text-xs font-semibold text-white cursor-pointer transition-colors hover:bg-[#254759] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315B72]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry workspace</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  this.props.onReturnToLab();
                }}
                className="inline-flex items-center gap-2 rounded-[4px] border border-[#C7CEC8] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#202521] cursor-pointer transition-colors hover:border-[#315B72] hover:bg-[#EAF1F4] hover:text-[#315B72] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315B72]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Return to 3D lab</span>
              </button>
            </div>
          </div>
        </section>
      );
    }

    return this.props.children;
  }
}
