// Order matters: it maps to Astryx's cascade layers (reset, base, then fonts the theme
// ships locally so an offline start needs no network).
import "@astryxdesign/theme-neutral/fonts.css";
import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";

const ROOT_ID = "root";
const container = document.getElementById(ROOT_ID);
if (container === null) {
  throw new Error(`index.html has no element with id "${ROOT_ID}"`);
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// A build-time constant: ordinary builds drop the self-check and its plugins entirely.
if (import.meta.env.VITE_SHELL_SELFCHECK === "1") {
  import("./platform/shellSelfCheck.ts")
    .then(({ runShellSelfCheck }) => runShellSelfCheck())
    .catch((error: unknown) => {
      console.error("[exp002] self-check failed", error);
      throw error;
    });
}
