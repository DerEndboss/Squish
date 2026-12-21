// Catches a crash inside one mode of the SVG tool (a render error, a chunk that failed to load) so the rest of the page stays
// usable. Drawings are autosaved, so Draw also offers to discard the saved one: a bad drawing would otherwise crash again
// on every reload.
import { Component } from "react";
import { tr } from "../../i18n/core.js";
import Button from "../../ui/Button.jsx";

export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error(error);
  }

  retry = () => this.setState({ failed: false });

  discard = () => {
    this.props.onDiscard?.();
    this.retry();
  };

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="svg-error card" role="alert">
        <h2>{tr("Something went wrong")}</h2>
        <p>{tr("This part of the tool stopped. Your files stay on your device and nothing was uploaded.")}</p>
        <div className="svg-error-actions">
          <Button variant="primary" onClick={this.retry}>
            {tr("Try again")}
          </Button>
          <Button onClick={() => location.reload()}>{tr("Reload")}</Button>
          {this.props.onDiscard ? <Button onClick={this.discard}>{tr("Start a new drawing")}</Button> : null}
        </div>
      </div>
    );
  }
}
