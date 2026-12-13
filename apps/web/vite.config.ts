import { defineConfig, type Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { builtThemes } from "./build/builtThemes.ts";
import { layerRules } from "./build/layerRules.ts";
import { orderKey } from "./build/orderKey.ts";
import { PUSH_WORKER_FILE, pushWorker } from "./build/pushWorker.ts";
import { BRAND } from "./src/brand.ts";

const ICON_FILE = "icon.svg";
// Every file the shell needs to start offline: the theme's local fonts and the SQLite
// WebAssembly build the local store runs on.
const PRECACHE_GLOB = "**/*.{js,css,html,svg,woff,woff2,wasm}";
const SQLITE_WASM = "@sqlite.org/sqlite-wasm";

// The icon is generated from the brand constants so its colors cannot drift from the
// theme. A shield, as a plain SVG that browsers accept as an installable icon.
function brandIcon(): Plugin {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${BRAND.surfaceLight}"/><path d="M32 6 54 14v16c0 14-9.5 23.5-22 28C19.5 53.5 10 44 10 30V14z" fill="${BRAND.accentLight}"/></svg>`;
  return {
    name: "gallants-brand-icon",
    configureServer(server) {
      server.middlewares.use(`/${ICON_FILE}`, (_req, res) => {
        res.setHeader("content-type", "image/svg+xml");
        res.end(svg);
      });
    },
    generateBundle() {
      this.emitFile({ type: "asset", fileName: ICON_FILE, source: svg });
    },
  };
}

export default defineConfig({
  // SQLite's WebAssembly build must not be pre-bundled (its README), and the store
  // worker imports modules, which the default worker format cannot.
  optimizeDeps: { exclude: [SQLITE_WASM] },
  worker: { format: "es" },
  oxc: { jsx: { runtime: "automatic" } },
  plugins: [
    orderKey(),
    builtThemes(),
    layerRules(),
    brandIcon(),
    pushWorker(),
    VitePWA({
      registerType: "prompt",
      injectRegister: "script",
      manifest: {
        name: BRAND.name,
        short_name: BRAND.name,
        start_url: "/",
        display: "standalone",
        theme_color: BRAND.accentLight,
        background_color: BRAND.surfaceLight,
        icons: [
          {
            src: `/${ICON_FILE}`,
            sizes: "any",
            type: "image/svg+xml",
            purpose: "any",
          },
        ],
      },
      // clientsClaim lets the first visit be served offline next time without a second
      // online reload. A later version waits for the member (ADR-033, decision 5): the
      // worker is built to wait, and src/platform/appUpdate.ts tells it when.
      // The push handler (ADR-029, decision 7) runs inside the generated worker.
      workbox: {
        globPatterns: [PRECACHE_GLOB],
        clientsClaim: true,
        importScripts: [PUSH_WORKER_FILE],
      },
    }),
  ],
});
