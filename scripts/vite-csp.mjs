// Vite plugin: adds a Content-Security-Policy <meta> to the built index.html. The app needs no network at all, so the
// policy is tight: only its own files, blob: and data: for images it creates, WebAssembly, and the one inline script
// that applies the stored theme before first paint (allowed by its hash, computed here so it can never drift).
// A <meta> cannot carry frame-ancestors; the host should also send that header.
import { createHash } from "node:crypto";

export const POLICY = {
  "default-src": ["'self'"],
  "script-src": ["'self'", "'wasm-unsafe-eval'"],
  "style-src": ["'self'", "'unsafe-inline'"],
  "img-src": ["'self'", "blob:", "data:"],
  "font-src": ["'self'", "data:"],
  "connect-src": ["'self'", "blob:", "data:"],
  "worker-src": ["'self'", "blob:"],
  "manifest-src": ["'self'"],
  "object-src": ["'none'"],
  "base-uri": ["'none'"],
  "form-action": ["'self'"],
};

const INLINE_SCRIPT = /<script(?![^>]*\b(?:src|type)=)[^>]*>([\s\S]*?)<\/script>/g;

export function scriptHashes(html) {
  return [...html.matchAll(INLINE_SCRIPT)].map((m) => `'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`);
}

export function withCsp(html) {
  const policy = { ...POLICY, "script-src": [...POLICY["script-src"], ...scriptHashes(html)] };
  const content = Object.entries(policy).map(([name, values]) => `${name} ${values.join(" ")}`).join("; ");
  return html.replace("<head>", `<head>\n    <meta http-equiv="Content-Security-Policy" content="${content}" />`);
}

export default function contentSecurityPolicy() {
  return { name: "squish-csp", apply: "build", transformIndexHtml: { order: "post", handler: withCsp } };
}
