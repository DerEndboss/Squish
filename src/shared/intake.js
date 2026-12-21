// Getting files in: drop (files and whole folders), paste, file picker. One place, so every tool behaves the same.
import { useEffect } from "react";

const IMAGE_EXT = /\.(jpe?g|png|webp|avif|gif|bmp|svg|heic|heif|ico|tiff?)$/i;

export function isImageFile(file) {
  return Boolean(file) && (file.type.startsWith("image/") || IMAGE_EXT.test(file.name || ""));
}

function readEntries(reader) {
  return new Promise((resolve, reject) => reader.readEntries(resolve, reject));
}

async function walkEntry(entry, out) {
  if (entry.isFile) {
    out.push(await new Promise((resolve, reject) => entry.file(resolve, reject)));
    return;
  }
  const reader = entry.createReader();
  for (let batch = await readEntries(reader); batch.length; batch = await readEntries(reader)) {
    for (const child of batch) await walkEntry(child, out);
  }
}

/** Files from a drop or paste event's DataTransfer, including the contents of dropped folders. */
export async function filesFromTransfer(transfer) {
  const items = [...(transfer?.items || [])].filter((item) => item.kind === "file");
  const entries = items.map((item) => item.webkitGetAsEntry?.()).filter(Boolean);
  let files = [];
  if (entries.length) {
    for (const entry of entries) await walkEntry(entry, files);
  } else {
    files = [...(transfer?.files || [])];
  }
  return files.filter(isImageFile);
}

/** Window-wide drop and paste. onFiles gets the images; onDragChange(true/false) drives a drop overlay. */
export function useGlobalIntake({ enabled = true, onFiles, onDragChange }) {
  useEffect(() => {
    if (!enabled) return undefined;
    let depth = 0;
    const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes("Files");
    const enter = (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth += 1;
      onDragChange?.(true);
    };
    const over = (e) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const leave = (e) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) onDragChange?.(false);
    };
    const drop = async (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      onDragChange?.(false);
      const files = await filesFromTransfer(e.dataTransfer);
      if (files.length) onFiles(files);
    };
    const paste = (e) => {
      if (/^(input|textarea)$/i.test(e.target?.tagName || "")) return;
      const files = [...(e.clipboardData?.files || [])].filter(isImageFile);
      if (files.length) {
        e.preventDefault();
        onFiles(files);
      }
    };
    addEventListener("dragenter", enter);
    addEventListener("dragover", over);
    addEventListener("dragleave", leave);
    addEventListener("drop", drop);
    addEventListener("paste", paste);
    return () => {
      removeEventListener("dragenter", enter);
      removeEventListener("dragover", over);
      removeEventListener("dragleave", leave);
      removeEventListener("drop", drop);
      removeEventListener("paste", paste);
    };
  }, [enabled, onFiles, onDragChange]);
}
