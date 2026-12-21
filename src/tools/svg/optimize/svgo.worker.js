// svgo runs here: it can take a while on big files and must not block the page.
import { optimize } from "svgo/browser";

self.onmessage = (event) => {
  const { id, text, config } = event.data;
  try {
    const out = optimize(text, { ...config, path: "image.svg" });
    self.postMessage({ id, ok: true, data: out.data });
  } catch (error) {
    self.postMessage({ id, ok: false, error: String(error?.message || error) });
  }
};
