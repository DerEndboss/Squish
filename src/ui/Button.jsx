import Icon from "./Icon.jsx";

/** variant: "primary" (accent fill, one per screen: the top bar's action), "secondary", "ghost". size: "sm" | "md" | "lg".
 *  Pass `href` (and `download`) for a link. An icon-only button needs an aria-label: prefer <IconButton>. */
export default function Button({ variant = "secondary", icon, size = "md", children, className = "", href, ...rest }) {
  const cls = `btn btn-${variant} btn-${size} ${className}`.trim();
  const inner = (
    <>
      {icon ? <Icon name={icon} size={size === "sm" ? 14 : 16} /> : null}
      {children ? <span>{children}</span> : null}
    </>
  );
  if (href) {
    return (
      <a className={cls} href={href} {...rest}>
        {inner}
      </a>
    );
  }
  return (
    <button type="button" className={cls} {...rest}>
      {inner}
    </button>
  );
}

/** A 28px square button with an icon. `label` is the accessible name and the tooltip; `shortcut` shows in the tooltip.
 *  `pressed` makes it a toggle (aria-pressed). */
export function IconButton({ icon, label, shortcut, pressed, size = 18, className = "", ...rest }) {
  return (
    <button
      type="button"
      className={`icon-btn ${className}`.trim()}
      aria-label={label}
      aria-pressed={pressed}
      data-tip={label}
      data-key={shortcut}
      {...rest}
    >
      <Icon name={icon} size={size} />
    </button>
  );
}
