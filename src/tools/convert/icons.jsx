// Icons this tool needs on top of the shared set (src/ui/Icon.jsx). Same 24px grid, 1.75 stroke, currentColor.
import { Svg } from "../../ui/Icon.jsx";

const PATHS = {
  alert: "M12 4 3 20h18L12 4Zm0 6v4m0 3h.01",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  folder: "M3 6h6l2 2h10v11H3V6Z",
};

export default function Mark({ name, ...rest }) {
  return (
    <Svg {...rest}>
      <path d={PATHS[name]} />
    </Svg>
  );
}
