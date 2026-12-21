// "Open with Squish": an installed app can be chosen in the file manager for images (manifest `file_handlers`). The browser
// then hands the files to window.launchQueue; they go to Convert (pictures) or Optimize (SVG files), the same hand-off the
// tools use between each other. Nothing is read beyond the files the person picked.
import { isImageFile } from "./intake.js";
import { sendTo } from "./handoff.js";

const isSvg = (file) => file.type === "image/svg+xml" || /\.svg$/i.test(file.name || "");

/** Splits launched files into { raster, svg }, dropping anything that is not an image. */
export function splitLaunchFiles(files) {
  const images = files.filter(isImageFile);
  return { raster: images.filter((f) => !isSvg(f)), svg: images.filter(isSvg) };
}

/** Sends launched files where they belong. SVG goes first so a mixed launch ends on Convert, with the SVG files waiting in Optimize. */
export function routeLaunchFiles(files, send = sendTo) {
  const { raster, svg } = splitLaunchFiles(files);
  if (svg.length) send("svg", svg, "optimize");
  if (raster.length) send("convert", raster);
  return raster.length + svg.length;
}

/** Turns the file handles of a launch into File objects; a handle that cannot be read (moved, no permission) is skipped. */
export async function filesFromHandles(handles) {
  const files = await Promise.all(handles.map((h) => h.getFile().catch(() => null)));
  return files.filter(Boolean);
}

/** Registers the launch consumer once. A browser without launchQueue (most of them) does nothing here. */
export function initLaunch(queue = typeof window === "undefined" ? null : window.launchQueue, send = sendTo) {
  if (!queue?.setConsumer) return false;
  queue.setConsumer(async (params) => {
    if (!params?.files?.length) return;
    routeLaunchFiles(await filesFromHandles(params.files), send);
  });
  return true;
}
