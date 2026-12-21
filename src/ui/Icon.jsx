// One icon component, 24px grid, 1.75 stroke, currentColor. Add names here only for shared chrome; a tool that needs
// extra icons keeps them in its own folder using <Svg>.
const TRACE = "M4 16h4v4H4v-4ZM16 4h4v4h-4V4ZM6 16c0-6 4-10 10-10";
const PATHS = {
  convert: "M4 8h13m0 0-3.5-3.5M17 8l-3.5 3.5M20 16H7m0 0 3.5-3.5M7 16l3.5 3.5",
  edit: "M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3Zm9-13 4 4",
  svg: TRACE,
  trace: TRACE,
  optimize: "M4 8h9m4 0h3M4 16h3m4 0h9M15 5v6M9 13v6",
  draw: "M12 3l6 8-6 3-6-3 6-8Zm0 11v4m-3 3h6m-3-3v3",
  about: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-10v5m0-8h.01",
  panel: "M4 5h16v14H4V5Zm11 0v14",
  inspector: "M4 5h16v14H4V5Zm11 0v14",
  menu: "M4 7h16M4 12h16M4 17h16",
  chevron: "m6 9 6 6 6-6",
  sun: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0-13v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4",
  moon: "M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z",
  auto: "M4 5h16v11H4V5Zm5 14h6m-3-3v3",
  download: "M12 4v11m0 0-4-4m4 4 4-4M5 20h14",
  upload: "M12 16V5m0 0-4 4m4-4 4 4M5 20h14",
  trash: "M5 7h14M10 7V4h4v3m-7 0 1 13h8l1-13M10 11v6m4-6v6",
  plus: "M12 5v14M5 12h14",
  check: "m5 12.5 4.5 4.5L19 7.5",
  x: "m6 6 12 12M18 6 6 18",
  compare: "M12 4v16M8 8l-4 4 4 4m8-8 4 4-4 4",
  zip: "M5 4h9l5 5v11H5V4Zm9 0v5h5M10 10h2m-2 3h2m-2 3h2",
  undo: "M9 7 4 12l5 5m-5-5h10a6 6 0 0 1 0 12h-2",
  redo: "m15 7 5 5-5 5m5-5H10a6 6 0 0 0 0 12h2",
  crop: "M7 3v14h14M3 7h14v14",
  rotate: "M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7",
  flip: "M12 3v18M8 7 3 12l5 5V7Zm8 0 5 5-5 5V7Z",
  text: "M5 6V4h14v2M12 4v16m-3 0h6",
  pen: "M4 20l1-4L16 5a2.1 2.1 0 0 1 3 3L8 19l-4 1Z",
  image: "M4 5h16v14H4V5Zm0 11 4.5-4.5 3.5 3.5 3-3L20 16M15.5 9.5h.01",
  install: "M12 3v12m0 0-4-4m4 4 4-4M4 17v3h16v-3",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-18c2.5 2.4 3.8 5.4 3.8 9s-1.3 6.6-3.8 9c-2.5-2.4-3.8-5.4-3.8-9S9.5 5.4 12 3ZM3 12h18",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6v-9Z",
  sparkle: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z",
  copy: "M8 8h11v12H8V8Zm-3 8V4h11",
  code: "m8 8-4 4 4 4m8-8 4 4-4 4m-6-9-2 10",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm9 16-4.5-4.5",
  keyboard: "M3 7h18v11H3V7Zm4 4h.01M11 11h.01M15 11h.01M19 11h.01M7 15h10",
  grid: "M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z",
};

export function Svg({ children, size = 20, className, title, ...rest }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      {...rest}
    >
      {children}
    </svg>
  );
}

export default function Icon({ name, ...rest }) {
  return (
    <Svg {...rest}>
      <path d={PATHS[name] || PATHS.image} />
    </Svg>
  );
}
