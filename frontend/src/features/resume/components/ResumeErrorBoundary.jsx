import { Component } from "react";

/**
 * Keeps a broken resume (bad stored data, unexpected text) from blanking the
 * whole workspace. Offers a retry and a "reset workspace" recovery.
 */
export class ResumeErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("[resume] workspace crashed", error, info?.componentStack);
  }

  componentDidUpdate(previousProps) {
    if (this.state.error && previousProps.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <section className="rs-card rs-crash" role="alert">
        <h2>Something went wrong showing this page</h2>
        <p>Your saved resume data may be in a format this page can't read. Try again first. If it keeps happening, reset the resume workspace — this clears the current resume text and builder details in this browser. Saved versions are kept.</p>
        <div className="rs-actions">
          <button type="button" className="secondary-button" onClick={() => this.setState({ error: null })}>Try again</button>
          <button
            type="button"
            className="primary-button"
            onClick={() => {
              if (!window.confirm("Reset the resume workspace? The current resume text and builder details in this browser will be cleared.")) return;
              this.props.onReset?.();
              this.setState({ error: null });
            }}
          >
            Reset workspace
          </button>
        </div>
      </section>
    );
  }
}
