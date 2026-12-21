// Icons used only by the SVG tool, on the same 24px grid as the shared set. Falls back to the shared icons by name.
import Icon, { Svg } from "../../ui/Icon.jsx";

const PATHS = {
  select: "M5 3l14 7-6 2-2 6L5 3Z",
  node: "M6 4l10 5-4.5 2L9.5 15.5 6 4Zm9 11h5v5h-5v-5Z",
  rect: "M4 6h16v12H4V6Z",
  ellipse: "M12 5a8 7 0 1 0 0 14 8 7 0 0 0 0-14Z",
  line: "M5 19 19 5",
  polygon: "M12 4l7.5 5.5-3 9h-9l-3-9L12 4Z",
  star: "M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8L12 3Z",
  pen: "M5 19l3-7 7-7 4 4-7 7-7 3Zm9-13 4 4M8 12l4 4",
  pencil: "M4 20l1-4L16 5a2.1 2.1 0 0 1 3 3L8 19l-4 1Z",
  text: "M5 6V4h14v2M12 4v16m-3 0h6",
  group: "M4 4h9v9H4V4Zm7 7h9v9h-9v-9Z",
  ungroup: "M4 4h7v7H4V4Zm9 9h7v7h-7v-7Z",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  eyeoff: "M3 3l18 18M10.6 5.1A9.8 9.8 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.6C3.8 8.4 2 12 2 12s4 7 10 7c1.7 0 3.2-.5 4.5-1.2",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6v-9Z",
  unlock: "M7 11V8a5 5 0 0 1 9.6-2M6 11h12v9H6v-9Z",
  undo: "M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
  redo: "m15 14 5-5-5-5m5 5H10a6 6 0 0 0 0 12h3",
  zoomin: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm9 16-4-4M8 11h6m-3-3v6",
  zoomout: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm9 16-4-4M8 11h6",
  fit: "M4 9V4h5m11 5V4h-5M4 15v5h5m11-5v5h-5",
  hand: "M8 12V5.5a1.5 1.5 0 0 1 3 0V11m0-.5V4a1.5 1.5 0 0 1 3 0v7m0-4.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.5a5 5 0 0 1-4-2l-3.2-4.3a1.5 1.5 0 0 1 2.4-1.8L8 14",
  alignleft: "M4 3v18M8 7h12v4H8V7Zm0 6h7v4H8v-4Z",
  alignhcenter: "M12 3v18M5 7h14v4H5V7Zm3 6h8v4H8v-4Z",
  alignright: "M20 3v18M4 7h12v4H4V7Zm5 6h7v4H9v-4Z",
  aligntop: "M3 4h18M7 8v12h4V8H7Zm6 0v7h4V8h-4Z",
  alignvcenter: "M3 12h18M7 5v14h4V5H7Zm6 3v8h4V8h-4Z",
  alignbottom: "M3 20h18M7 4v12h4V4H7Zm6 5v7h4V9h-4Z",
  disth: "M4 4v16M20 4v16M9 8h6v8H9V8Z",
  distv: "M4 4h16M4 20h16M8 9h8v6H8V9Z",
  flipx: "M12 3v18M8 7 3 12l5 5V7Zm8 0 5 5-5 5V7Z",
  flipy: "M3 12h18M7 8l5-5 5 5H7Zm0 8 5 5 5-5H7Z",
  front: "M12 20V8m0 0-5 5m5-5 5 5M6 4h12",
  forward: "M12 20V6m0 0-5 5m5-5 5 5",
  backward: "M12 4v14m0 0-5-5m5 5 5-5",
  back: "M12 4v12m0 0-5-5m5 5 5-5M6 20h12",
  more: "M5 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0-2 0M12 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0-2 0M19 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0-2 0",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-2.5-12a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17h.01",
  magnet: "M6 3v8a6 6 0 0 0 12 0V3h-4v8a2 2 0 0 1-4 0V3H6Z",
  file: "M6 3h8l4 4v14H6V3Zm8 0v4h4",
  sliders: "M4 8h10m4 0h2M4 16h2m4 0h10M14 6v4M6 14v4",
  layers: "M12 3 3 8l9 5 9-5-9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5",
  down: "m6 9 6 6 6-6",
  up: "m6 15 6-6 6 6",
  code: "m8 8-4 4 4 4m8-8 4 4-4 4M14 5l-4 14",
  send: "M5 12h14m0 0-5-5m5 5-5 5",
  grip: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",
  radius: "M5 19V9a4 4 0 0 1 4-4h10",
  palette: "M12 3a9 9 0 1 0 0 18c1.1 0 1.5-.8 1.2-1.6-.4-1 .3-2.4 1.8-2.4H17a4 4 0 0 0 4-4c0-5-4-10-9-10Zm-4 9h.01M9 8h.01m4 0h.01",
  bg: "M4 5h16v14H4V5Zm0 4h16M9 5v14",
  alert: "M12 4 3 20h18L12 4Zm0 6v4m0 3h.01",
};

export function Ico({ name, size = 20, ...rest }) {
  const d = PATHS[name];
  if (!d) return <Icon name={name} size={size} {...rest} />;
  return (
    <Svg size={size} {...rest}>
      <path d={d} />
    </Svg>
  );
}

export default Ico;
