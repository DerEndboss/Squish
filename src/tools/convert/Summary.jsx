import { trn, tr } from "../../i18n/core.js";
import { formatBytes } from "../../engine/format.js";
import WeightBar from "../../ui/WeightBar.jsx";
import Mark from "./icons.jsx";
import { summaryModel } from "./summary.js";

function Progress({ done, total }) {
  return (
    <div className="cv-meter" role="progressbar" aria-label={tr("Progress")} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
      <i style={{ transform: `scaleX(${total ? done / total : 0})` }} />
    </div>
  );
}

/** The sentence at the left of the strip: how far the work is, or how it ended. */
function Headline({ model, total }) {
  const { t } = model;
  if (!model.idle) return <span>{tr("{done} of {total} done", { done: model.finished, total })}</span>;
  // once the work is done the live region below says the same thing, so the visible line is hidden from screen readers
  if (model.nothing) return <strong aria-hidden="true">{tr("Nothing could be converted")}</strong>;
  return <span aria-hidden="true">{trn(t.done, "{n} image is ready.", "{n} images are ready.", { n: t.done })}</span>;
}

function Failed({ count }) {
  if (!count) return null;
  return (
    <span className="cv-danger">
      <Mark name="alert" size={14} />
      {trn(count, "{n} file could not be converted", "{n} files could not be converted", { n: count })}
    </span>
  );
}

/** The batch's weight: before and after for everything measured so far; only the output size when nothing can be compared (SVG). */
function Weight({ model }) {
  if (model.compare) return <WeightBar size="md" before={model.compare.before} after={model.compare.after} label={tr("All images")} />;
  if (model.t.afterAll > 0 && model.idle) return <span className="num">{formatBytes(model.t.afterAll)}</span>;
  return null;
}

/** One line above the table: progress or outcome, failures, and the whole batch as one weight bar. */
export default function Summary({ rows }) {
  const model = summaryModel(rows);
  return (
    <section className="cv-summary" aria-label={tr("Summary")} data-grew={model.grew || undefined}>
      <div className="cv-summary-text">
        <Headline model={model} total={rows.length} />
        <Failed count={model.t.failed} />
      </div>
      <div className="cv-summary-weight">
        <Weight model={model} />
      </div>
      {model.idle ? null : <Progress done={model.finished} total={rows.length} />}
      <p className="visually-hidden" role="status">
        {model.idle ? (model.nothing ? tr("Nothing could be converted") : trn(model.t.done, "{n} image is ready.", "{n} images are ready.", { n: model.t.done })) : ""}
      </p>
    </section>
  );
}
