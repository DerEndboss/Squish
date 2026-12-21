import { useEffect, useState } from "react";

/** Whether a media query matches, kept up to date. False where matchMedia does not exist (tests). */
export default function useMedia(query) {
  const [on, setOn] = useState(() => (typeof matchMedia === "function" ? matchMedia(query).matches : false));
  useEffect(() => {
    if (typeof matchMedia !== "function") return undefined;
    const mq = matchMedia(query);
    const update = () => setOn(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [query]);
  return on;
}
