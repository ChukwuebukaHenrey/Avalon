// Catches render errors so a bug shows a message and a way back instead of a
// blank iframe (React unmounts the whole tree on an uncaught render error).
import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Avalon render error', error, info && info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="card stack" role="alert">
        <strong>This view hit an error and could not be shown.</strong>
        <span className="muted">{String(this.state.error.message || this.state.error)}</span>
        <div className="row">
          <button type="button" className="link-button" onClick={() => this.setState({ error: null })}>
            Try again
          </button>
          <button type="button" className="link-button" onClick={() => window.location.reload()}>
            Reload Avalon
          </button>
        </div>
      </div>
    );
  }
}
