import { tr } from "../../i18n/core.js";
import Button from "../../ui/Button.jsx";

/** The 32px band above the table: add and clear. How many files there are is said once, in the top bar. */
export default function Toolbar({ onAdd, onClear }) {
  return (
    <div className="cv-toolbar" role="toolbar" aria-label={tr("Actions")}>
      <Button size="sm" icon="plus" onClick={onAdd}>
        {tr("Add images")}
      </Button>
      <Button size="sm" variant="ghost" icon="trash" onClick={onClear}>
        {tr("Clear")}
      </Button>
    </div>
  );
}
