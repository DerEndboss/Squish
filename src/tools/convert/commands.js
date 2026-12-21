// Convert's actions as a plain list for the command palette: [{ id, label, run, keys }].
// `ctx` is what the mounted tool knows: { choose(), download(), clear(), hasRows, canDownload, single, lang }. `lang` only tells the caller's memo to rebuild the list (the labels are translated here).
// The id "open" replaces the shell's built-in "Open files", so the palette shows one entry that opens Convert's own picker.
import { tr } from "../../i18n/core.js";

export function convertCommands(ctx) {
  const keywords = ["add", "import", "upload", "image", "file"];
  const list = [{ id: "open", label: tr("Add images"), icon: "upload", keys: "Mod+O", keywords, run: ctx.choose }];
  if (ctx.canDownload) list.push({ id: "convert.download", label: ctx.single ? tr("Download") : tr("Download all (.zip)"), icon: "download", keys: "Mod+S", keywords: ["save", "export", "zip"], run: ctx.download });
  if (ctx.hasRows) list.push({ id: "convert.clear", label: tr("Clear"), keywords: ["remove", "empty", "reset"], run: ctx.clear });
  return list;
}
