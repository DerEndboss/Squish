import { tr } from "../../../../i18n/core.js";
import Button from "../../../../ui/Button.jsx";
import { InspectorFooter, InspectorSection } from "../../../../ui/InspectorSection.jsx";
import ToolIcon from "../icons.jsx";
import useHoldCompare from "../useHoldCompare.js";

/** The common frame of every tool's options: one inspector section titled with the tool's name (hint line, controls),
 *  optional extra sections after it, and the actions pinned to the bottom of the inspector. */
export default function PanelShell({ title, hint, children, after, actions }) {
  return (
    <>
      <InspectorSection title={title}>
        {hint ? <p className="ed-hint">{hint}</p> : null}
        {children}
      </InspectorSection>
      {after}
      {actions ? <InspectorFooter>{actions}</InspectorFooter> : null}
    </>
  );
}

/** Apply and a quiet reset. The one filled accent button of a screen is the top bar's, so Apply is a secondary button. */
export function ApplyBar({ onApply, onReset, canApply, applyLabel }) {
  return (
    <>
      <Button variant="secondary" icon="check" disabled={!canApply} onClick={onApply}>
        {applyLabel || tr("Apply")}
      </Button>
      {onReset ? (
        <Button variant="ghost" disabled={!canApply} onClick={onReset}>
          {tr("Reset")}
        </Button>
      ) : null}
    </>
  );
}

/** Hold to see the original image while a preview is showing (the same control as in the top bar, within reach of the
 *  sliders and on touch screens). */
export function CompareButton({ ed, disabled }) {
  const hold = useHoldCompare(ed);
  return (
    <button type="button" className="btn btn-secondary btn-sm ed-compare" disabled={disabled} {...hold}>
      {tr("Hold to compare")}
    </button>
  );
}

/** A quiet problem line: danger text with an icon (never the accent colour). */
export function Notice({ children, ...rest }) {
  return (
    <p className="ed-notice" {...rest}>
      <ToolIcon name="alert" size={16} />
      <span>{children}</span>
    </p>
  );
}
