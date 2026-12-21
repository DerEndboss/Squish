// Per-file failures as short codes. The UI turns a code into a translated sentence; nothing raw reaches the screen.

export class PrepareError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

/** "unreadable" | "memory" | "svg" | "heic" | "generic" from whatever a decoder or worker threw. */
export function errorCode(error) {
  if (error instanceof PrepareError) return error.code;
  const text = `${error?.name || ""} ${error?.message || error || ""}`;
  if (/out of memory|allocation|memory access|RangeError|too large|could not be allocated/i.test(text)) return "memory";
  if (/decode|source image|InvalidState|unsupported|not supported|corrupt|invalid|Unable to|could not be/i.test(text)) return "unreadable";
  return "generic";
}
