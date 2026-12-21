import ToolIcon from "./icons.jsx";

const ARIA_KEYS = { Ctrl: "Control", Shift: "Shift", Alt: "Alt" };
const ariaKeys = (keys) => keys?.split("+").map((k) => ARIA_KEYS[k] || k).join("+");

/** A 28px icon button for the editor's top bar: the kit's icon-btn look with an editor icon, a tooltip and the shortcut.
 *  `keys` is shown in the tooltip ("Ctrl+Z") and announced as aria-keyshortcuts. */
export default function EdButton({ icon, label, keys, pressed, className = "", children, ...rest }) {
  return (
    <button
      type="button"
      className={`icon-btn ${className}`.trim()}
      aria-label={label}
      aria-pressed={pressed}
      aria-keyshortcuts={ariaKeys(keys)}
      data-tip={label}
      data-key={keys}
      {...rest}
    >
      {children || <ToolIcon name={icon} size={18} />}
    </button>
  );
}
