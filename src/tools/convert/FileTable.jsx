import { useRef } from "react";
import { tr } from "../../i18n/core.js";
import FileRow from "./FileRow.jsx";
import useTier from "./useTier.js";

function Head() {
  return (
    <thead>
      <tr>
        <th scope="col">{tr("Name")}</th>
        <th scope="col">{tr("Format")}</th>
        <th scope="col" className="cv-th-num">
          {tr("Original")}
        </th>
        <th scope="col" className="cv-th-num">
          {tr("Result")}
        </th>
        <th scope="col">{tr("Saved")}</th>
        <th scope="col">
          <span className="visually-hidden">{tr("Actions")}</span>
        </th>
      </tr>
    </thead>
  );
}

/** The files as a dense table. It measures itself and picks one of three layouts (see useTier). */
export default function FileTable({ rows, actions }) {
  const box = useRef(null);
  const tier = useTier(box);
  return (
    <div className="cv-table-box" ref={box}>
      <table className="cv-table" data-tier={tier} aria-label={tr("Images")}>
        {tier === "wide" ? <Head /> : null}
        {rows.map((row) => (
          <FileRow key={row.id} row={row} tier={tier} actions={actions} />
        ))}
      </table>
    </div>
  );
}
