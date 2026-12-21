/** Pointer and key handlers for a "hold to compare" control: the original image shows while the control is held. */
export default function useHoldCompare(ed) {
  const on = () => ed.setComparing(true);
  const off = () => ed.setComparing(false);
  return {
    onPointerDown: on,
    onPointerUp: off,
    onPointerLeave: off,
    onPointerCancel: off,
    onKeyDown: (e) => (e.key === " " || e.key === "Enter") && on(),
    onKeyUp: off,
    onBlur: off,
  };
}
