// Icons for the editor, drawn on the shared 24px grid. Names that exist in the shared set are reused through <Icon>.
import Icon, { Svg } from "../../../ui/Icon.jsx";

const SHARED = new Set(["undo", "redo", "crop", "text", "download", "copy", "x", "check", "plus", "upload", "image", "trash", "sparkle", "compare", "rotate", "flip", "svg", "convert"]);

const DRAW = {
  move: <path d="M12 3v18M3 12h18M12 3 9 6m3-3 3 3M12 21l-3-3m3 3 3-3M3 12l3-3m-3 3 3 3m15-3-3-3m3 3-3 3" />,
  resize: <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />,
  adjust: (
    <>
      <path d="M4 8h9m4 0h3M4 16h3m4 0h9" />
      <circle cx="15" cy="8" r="2" />
      <circle cx="9" cy="16" r="2" />
    </>
  ),
  filters: (
    <>
      <circle cx="9" cy="10" r="5" />
      <circle cx="15" cy="10" r="5" />
      <circle cx="12" cy="15" r="5" />
    </>
  ),
  blur: <path d="M12 3.5s6 6.1 6 10.5a6 6 0 0 1-12 0c0-4.4 6-10.5 6-10.5ZM9.5 14.5a2.6 2.6 0 0 0 2 2.2" />,
  redact: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="2.5" />
      <path d="M4 12h16M12 4v16M8 8h.01M16 16h.01" />
    </>
  ),
  brush: <path d="M18.5 3.5a2.1 2.1 0 0 1 3 3L12 16l-3-3 9.5-9.5ZM9 13c-2.5 0-4 1.6-4 3.5 0 1.3-.7 2.2-2 3 3.4.5 7-.5 7-3.5" />,
  eraser: <path d="M8 20h12M5.2 13.8l8.1-8.1a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L11.5 19H8l-2.8-2.4a2 2 0 0 1 0-2.8Z" />,
  shapes: (
    <>
      <rect x="3.5" y="11" width="9" height="9" rx="1.5" />
      <circle cx="15" cy="9" r="5.5" />
    </>
  ),
  picker: <path d="M14 7l3 3M16.5 3.5a2.1 2.1 0 0 1 3 3L17 9l-3-3 2.5-2.5ZM14 7 5 16v3h3l9-9" />,
  zoomIn: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.4-4.4M8.5 11h5M11 8.5v5" />
    </>
  ),
  zoomOut: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.4-4.4M8.5 11h5" />
    </>
  ),
  fit: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.6 9.4a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.2 1-1.2 1.9M12 17h.01" />
    </>
  ),
  rotateLeft: <path d="M4 11a8 8 0 1 1 2.3 5.7M4 4v7h7" />,
  rotateRight: <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />,
  flipH: <path d="M12 3v18M8 7 3 12l5 5V7Zm8 0 5 5-5 5V7Z" />,
  flipV: <path d="M3 12h18M7 8l5-5 5 5H7Zm0 8 5 5 5-5H7Z" />,
  rect: <rect x="4" y="6" width="16" height="12" rx="2" />,
  ellipse: <ellipse cx="12" cy="12" rx="8.5" ry="6" />,
  line: <path d="M5 19 19 5" />,
  arrow: <path d="M5 19 19 5M9 5h10v10" />,
  bold: <path d="M7 4h6a3.5 3.5 0 0 1 0 7H7V4Zm0 7h7a3.5 3.5 0 0 1 0 7H7v-7Z" />,
  italic: <path d="M14 4h-4m4 0-4 16m0 0H6m4 0h4" />,
  open: <path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7.5Z" />,
  alert: <path d="M12 4 3 20h18L12 4Zm0 6v4.5m0 3h.01" />,
  swap: <path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4m4 4H7" />,
};

export default function ToolIcon({ name, size = 22, ...rest }) {
  if (SHARED.has(name)) return <Icon name={name} size={size} {...rest} />;
  return (
    <Svg size={size} {...rest}>
      {DRAW[name] || <circle cx="12" cy="12" r="3" />}
    </Svg>
  );
}
