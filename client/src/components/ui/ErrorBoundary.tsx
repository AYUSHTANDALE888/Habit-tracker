import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { Button } from './Button';
import { Panel } from './Panel';

interface ErrorBoundaryProps {
    children: ReactNode;
}

interface ErrorBoundaryState {
    hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
    state: ErrorBoundaryState = { hasError: false };

    static getDerivedStateFromError(): ErrorBoundaryState {
        return { hasError: true };
    }

    componentDidCatch(error: Error, info: ErrorInfo): void {
        console.error('Unhandled UI error:', error, info);
    }

    private handleReset = () => {
        this.setState({ hasError: false });
    };

    private handleReload = () => {
        window.location.assign('/');
    };

    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-screen flex items-center justify-center bg-page px-6 py-10 text-main">
                    <Panel surface="card" padding="lg" className="w-full max-w-md flex flex-col gap-4">
                        <div className="flex items-start gap-3">
                            <AlertCircle className="h-5 w-5 text-danger shrink-0 mt-0.5" aria-hidden="true" />
                            <div className="space-y-1">
                                <h1 className="font-display text-xl font-bold text-main">Something went wrong</h1>
                                <p className="text-sm text-secondary">
                                    An unexpected rendering error interrupted this view. Your saved ledger data is safe.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5 pt-1">
                            <Button size="sm" onClick={this.handleReset}>
                                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Try again</span>
                            </Button>
                            <Button variant="secondary" size="sm" onClick={this.handleReload}>
                                Return to dashboard
                            </Button>
                        </div>
                    </Panel>
                </div>
            );
        }

        return this.props.children;
    }
}
