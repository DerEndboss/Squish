import ToolIcon from "./icons.jsx";

/** A kit secondary button (28px) with one of the editor's icons inline to the left of the label. */
export default function ToolButton({ icon, children, className = "", ...rest }) {
  return (
    <button type="button" className={`btn btn-secondary ${className}`.trim()} {...rest}>
      <ToolIcon name={icon} size={16} />
      <span>{children}</span>
    </button>
  );
}
