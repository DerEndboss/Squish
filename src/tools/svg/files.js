// Sorting what the user hands us: pictures to trace, SVG files to optimise or edit.
export function isSvgFile(file) {
  return file.type === "image/svg+xml" || /\.svg$/i.test(file.name || "");
}

export function splitFiles(files) {
  return { svg: files.filter(isSvgFile), raster: files.filter((f) => !isSvgFile(f)) };
}

export function looksLikeSvg(text) {
  return /<svg[\s>]/i.test(String(text || ""));
}

/** Where a drop, paste or hand-off goes: raster images to Trace, SVG files and code to the current mode (Draw) or Optimize. */
export function targetFor(kind, mode) {
  if (kind === "raster") return "trace";
  return mode === "draw" ? "draw" : "optimize";
}
