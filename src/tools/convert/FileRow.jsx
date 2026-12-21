import { memo } from "react";
import { tr } from "../../i18n/core.js";
import { formatBytes, formatDimensions, formatTarget } from "../../engine/format.js";
import Icon from "../../ui/Icon.jsx";
import WeightBar from "../../ui/WeightBar.jsx";
import Mark from "./icons.jsx";
import RowActions from "./RowActions.jsx";
import { displayName, errorText, formatPath, progressText } from "./labels.js";

const TAIL = 12; // characters of a long file name that always stay visible (fewer on a phone, where the name has little room)
const TAIL_COMPACT = 8;

/** A file name that gives up its middle, not its end: the number and the extension are what tells files apart. */
function FileName({ name, tail }) {
  const split = name.length > tail * 2 ? name.length - tail : 0;
  return (
    <span className="row-name" title={name}>
      <span className="row-name-head">{split ? name.slice(0, split) : name}</span>
      {split ? <span className="row-name-tail">{name.slice(split)}</span> : null}
    </span>
  );
}

function Thumb({ row }) {
  return (
    <span className="cv-thumb" aria-hidden="true">
      {row.thumbUrl ? <img src={row.thumbUrl} alt="" decoding="async" /> : <Icon name="image" size={16} />}
    </span>
  );
}

/** What the person should know about this result beyond its size: [{ icon, tone, text }]. */
function notesOf(row) {
  const r = row.result;
  if (!r) return [];
  const list = [];
  if (r.targetMiss) {
    const text = tr("Could not reach {target}. The closest is {size}. A smaller longest side would get further.", { target: formatTarget(r.targetBytes), size: formatBytes(r.size) });
    list.push({ icon: "alert", tone: "warn", text });
  }
  if (r.animationLost) list.push({ icon: "alert", text: tr("Animation is not kept: only the first frame is converted.") });
  if (row.vector) list.push({ icon: "image", text: tr("This SVG was drawn to pixels. To keep it a vector, use the SVG tab.") });
  if (r.kept && !r.targetMiss) list.push({ icon: "lock", text: tr("Already compact: the original pixels are kept, location and camera details removed.") });
  return list;
}

/** The notes under a file, one per line, across the whole width of the table. */
function NoteRow({ notes, span }) {
  return (
    <tr className="cv-note-row">
      <td colSpan={span}>
        {notes.map((n) => (
          <p key={n.text} className="cv-note" data-tone={n.tone}>
            {n.icon === "alert" ? <Mark name="alert" size={14} /> : <Icon name={n.icon} size={14} />}
            <span>{n.text}</span>
          </p>
        ))}
      </td>
    </tr>
  );
}

function Dimensions({ result }) {
  if (!result) return null;
  const resized = result.outWidth !== result.width || result.outHeight !== result.height;
  return <span className="cv-dims num">{resized ? `${formatDimensions(result.width, result.height)} → ${formatDimensions(result.outWidth, result.outHeight)}` : formatDimensions(result.width, result.height)}</span>;
}

/** "PNG to WebP": the arrow is drawn, the word is for screen readers. */
function FormatPath({ row }) {
  const { from, to } = formatPath(row);
  return (
    <span className="cv-format">
      <span>{from}</span>
      {to ? (
        <>
          <span aria-hidden="true">→</span>
          <span className="visually-hidden">{tr("to")}</span>
          <strong>{to}</strong>
        </>
      ) : null}
    </span>
  );
}

/** Thumbnail, name, dimensions and notes; on narrower layouts the format path joins the line under the name. */
function NameCell({ row, tier }) {
  return (
    <td className="cv-cell-name">
      <div className="cv-name">
        <Thumb row={row} />
        <span className="cv-name-block">
          <FileName name={displayName(row)} tail={tier === "compact" ? TAIL_COMPACT : TAIL} />
          <span className="cv-sub">
            {tier === "wide" ? null : <FormatPath row={row} />}
            <Dimensions result={row.result} />
          </span>
        </span>
      </div>
    </td>
  );
}

/** A determinate bar during a target-size search, an indeterminate one otherwise. */
function Meter({ progress }) {
  const known = progress?.phase === "search";
  const props = known ? { "aria-valuemin": 0, "aria-valuemax": progress.steps, "aria-valuenow": progress.step } : { "data-indeterminate": true };
  return (
    <div className="cv-meter" role="progressbar" aria-label={tr("Progress")} {...props}>
      <i style={known ? { transform: `scaleX(${progress.step / progress.steps})` } : undefined} />
    </div>
  );
}

function Busy({ row }) {
  return (
    <span className="cv-busy">
      <span>{progressText(row)}</span>
      <Meter progress={row.progress} />
    </span>
  );
}

function SavedCell({ row }) {
  const busy = row.status !== "done";
  let content = null;
  if (busy) content = <Busy row={row} />;
  else if (!row.vector) content = <WeightBar size="sm" before={row.size} after={row.result.size} />;
  return <td className="cv-cell-saved">{content}</td>;
}

function FailedCell({ row, span }) {
  return (
    <td className="cv-cell-fail" colSpan={span}>
      <p className="cv-fail" role="alert">
        <Mark name="alert" size={16} />
        <span>{errorText(row.error)}</span>
      </p>
    </td>
  );
}

function Columns({ row, tier }) {
  const stale = row.status !== "done" && row.result ? true : undefined;
  if (tier !== "wide") return <SavedCell row={row} />;
  return (
    <>
      <td className="cv-cell-format" data-stale={stale}>
        <FormatPath row={row} />
      </td>
      <td className="cv-cell-num num" data-stale={stale}>
        {formatBytes(row.size)}
      </td>
      <td className="cv-cell-num num" data-stale={stale}>
        {row.result ? <strong>{formatBytes(row.result.size)}</strong> : <span aria-hidden="true">-</span>}
      </td>
      <SavedCell row={row} />
    </>
  );
}

/** One file is one tbody (its row and the notes under it). The `row` class and data-status are the hook the smoke and screenshot scripts wait on. */
function FileRow({ row, tier, actions }) {
  const failed = row.status === "error";
  const notes = notesOf(row);
  return (
    <tbody className="cv-file row" data-status={row.status}>
      <tr className="cv-row">
        <NameCell row={row} tier={tier} />
        {failed ? <FailedCell row={row} span={tier === "wide" ? 4 : 1} /> : <Columns row={row} tier={tier} />}
        <td className="cv-cell-actions">
          <RowActions row={row} a={actions} inline={tier === "wide"} />
        </td>
      </tr>
      {notes.length ? <NoteRow notes={notes} span={tier === "wide" ? 6 : 1} /> : null}
    </tbody>
  );
}

/** Rows are plain data that only change for the file that changed, so a progress tick re-renders one row, not fifty. */
export default memo(FileRow);
