/** The Squish mark: a rounded square with three layers pressed together (the middle one squeezed). The same shapes are
 *  drawn by scripts/make-icons.mjs for the favicon and the app icons; change both together.
 *  Brand use (sidebar, top bar, About) is the red tile. `quiet` is the illustration variant for empty states, 40 to 64px:
 *  a flat tile in the pressed-paper colour with a muted glyph, so the screen keeps exactly one filled accent surface. */
export default function Mark({ size = 24, className = "brand-mark", quiet = false }) {
  const cls = quiet ? `${className} mark--quiet` : className;
  return (
    <svg className={cls} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect className="mark-tile" width="64" height="64" rx="14" />
      <g className="mark-glyph">
        <rect x="13" y="15" width="38" height="9" rx="4.5" />
        <rect x="20" y="28.5" width="24" height="7" rx="3.5" />
        <rect x="13" y="40" width="38" height="9" rx="4.5" />
      </g>
    </svg>
  );
}
