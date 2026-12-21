import { useState } from "react";
import { tr } from "../../../i18n/core.js";
import { saveBlob } from "../../../shared/download.js";
import { copyText, svgBlob, svgToPng } from "./media.js";
import useFlash from "./useFlash.js";

/** The export actions of one SVG: download, copy the code, PNG at the chosen scale. `note` is the feedback line.
 *  `source` is the SVG text, or a function that makes it when an action runs (Draw serialises only on demand). */
export default function useExport(source, name) {
  const read = () => (typeof source === "function" ? source() : source);
  const [scale, setScale] = useState("2");
  const [busy, setBusy] = useState(false);
  const [note, flash] = useFlash();
  const download = () => saveBlob(svgBlob(read()), `${name}.svg`);
  const copy = async () => flash((await copyText(read())) ? tr("Copied the SVG code") : tr("Copy failed. Select the code and copy it by hand."));
  const png = async (size = scale) => {
    setBusy(true);
    try {
      saveBlob(await svgToPng(read(), Number(size)), `${name}.png`);
    } catch {
      flash(tr("The PNG could not be made."), 4000);
    } finally {
      setBusy(false);
    }
  };
  return { scale, setScale, busy, note, download, copy, png };
}
