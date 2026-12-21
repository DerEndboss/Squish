import { Component } from "react";
import { tr } from "../i18n/core.js";

/** Catches a tool that fails to load (typically a stale tab after an update) and offers a reload instead of a white page. */
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(prev) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="load-failed" role="alert">
        <p>{tr("This tool could not be loaded. Reload to get the latest version.")}</p>
        <button type="button" className="btn btn-primary" onClick={() => location.reload()}>
          {tr("Reload")}
        </button>
      </div>
    );
  }
}
