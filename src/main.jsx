import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./fonts.css";
import "./styles.css";
import App from "./app/App.jsx";
import { initLang } from "./i18n/index.js";
import { initTheme } from "./shared/theme.js";

initTheme();
initLang().finally(() => {
  createRoot(document.getElementById("root")).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
