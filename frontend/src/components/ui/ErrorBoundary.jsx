import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from './Primitives';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    if (import.meta.env.DEV) {
      console.error('ErrorBoundary caught error:', error, info);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-neutral-50 px-4 text-center">
          <h1 className="text-2xl font-bold text-neutral-900">Something went wrong</h1>
          <p className="mt-2 max-w-md text-sm text-neutral-600">
            An unexpected display error occurred. Please reload or return to the home page.
          </p>
          <div className="mt-5 flex gap-3">
            <Button onClick={() => window.location.reload()}>Reload page</Button>
            <Link to="/" onClick={() => this.setState({ hasError: false })}>
              <Button variant="secondary">Go Home</Button>
            </Link>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
