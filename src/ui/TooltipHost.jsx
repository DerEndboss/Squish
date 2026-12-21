import { useEffect, useLayoutEffect, useRef, useState } from "react";
import placeTip from "./placeTip.js";

const DELAY = 400;

/** A label that is visible next to the control already (the expanded sidebar) needs no bubble. */
function labelIsShown(el) {
  const label = el.querySelector(".nav-label");
  return Boolean(label) && label.getBoundingClientRect().width > 2;
}

function focusIsVisible(el) {
  try {
    return el.matches(":focus-visible");
  } catch {
    return true;
  }
}

/** The one tooltip of the app. Any element with `data-tip="Label"` (and `data-key="Ctrl+Z"` for its shortcut, `data-tip-pos`
 *  for the side) gets a bubble on hover (after 400ms, mouse and pen) and on keyboard focus. One shared bubble, not a
 *  pseudo-element per control, so it is never clipped by a scrolling strip and it sits above dialogs (popover layer).
 *  Mounted once, by the frame. */
export default function TooltipHost() {
  const [tip, setTip] = useState(null);
  const [at, setAt] = useState(null);
  const bubble = useRef(null);
  useEffect(() => {
    let timer = 0;
    const hide = () => {
      clearTimeout(timer);
      setTip(null);
      setAt(null);
    };
    const show = (el) => {
      if (el.matches(":disabled") || labelIsShown(el)) return;
      setAt(null);
      setTip({ el, text: el.dataset.tip, key: el.dataset.key, pos: el.dataset.tipPos });
    };
    const target = (e) => e.target.closest?.("[data-tip]");
    const over = (e) => {
      const el = target(e);
      if (!el || e.pointerType === "touch" || el.contains(e.relatedTarget)) return;
      clearTimeout(timer);
      timer = setTimeout(() => show(el), DELAY);
    };
    const out = (e) => {
      const el = target(e);
      if (el && !el.contains(e.relatedTarget)) hide();
    };
    const focus = (e) => {
      const el = target(e);
      if (el && focusIsVisible(el)) show(el);
    };
    const key = (e) => e.key === "Escape" && hide();
    document.addEventListener("pointerover", over);
    document.addEventListener("pointerout", out);
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", hide);
    document.addEventListener("pointerdown", hide);
    document.addEventListener("keydown", key, true);
    addEventListener("scroll", hide, true);
    addEventListener("blur", hide);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("pointerover", over);
      document.removeEventListener("pointerout", out);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", hide);
      document.removeEventListener("pointerdown", hide);
      document.removeEventListener("keydown", key, true);
      removeEventListener("scroll", hide, true);
      removeEventListener("blur", hide);
    };
  }, []);
  useLayoutEffect(() => {
    const el = bubble.current;
    if (!tip || !el) return;
    if (typeof el.showPopover === "function" && !el.matches(":popover-open")) el.showPopover();
    const size = { width: el.offsetWidth, height: el.offsetHeight };
    setAt(placeTip(tip.el.getBoundingClientRect(), size, { width: innerWidth, height: innerHeight }, tip.pos));
  }, [tip]);
  if (!tip) return null;
  return (
    <div ref={bubble} className="tooltip" role="tooltip" popover="manual" style={at ? { left: at.left, top: at.top } : { left: 0, top: 0, visibility: "hidden" }}>
      {tip.text}
      {tip.key ? <span className="tooltip-key">{tip.key}</span> : null}
    </div>
  );
}
