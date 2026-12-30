import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('=== ERRORBOUNDARY CAUGHT AN ERROR ===');
    console.error('Error:', error);
    console.error('ErrorInfo:', errorInfo);
    console.error('Error stack:', error.stack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          padding: 24,
          paddingTop: 'calc(24px + env(safe-area-inset-top, 0px))',
          paddingBottom: 'calc(24px + env(safe-area-inset-bottom, 0px))',
          textAlign: 'center',
          minHeight: '100vh',
          background: 'var(--brand-bg, #fafafa)',
          color: 'var(--brand-text, #1a1a1a)',
          fontFamily: 'var(--landing-font, "DM Sans", Helvetica, Arial, sans-serif)',
        }}>
          <h2 style={{ marginBottom: 8 }}>Something went wrong</h2>
          <p style={{ color: 'var(--brand-text-secondary, rgba(26, 71, 42, 0.72))', marginBottom: 20 }}>
            Reload the page to try again. If you are offline, reconnect and then reload.
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{
              border: 0,
              borderRadius: 999,
              padding: '10px 18px',
              background: '#ff6c26',
              color: '#111',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Reload
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
