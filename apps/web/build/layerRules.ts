// Serves the component library's layer rules as a style sheet of the build (ADR-033,
// decision 2). The library adds them to the page as a <style> element, which the
// site's policy refuses, unless the page already holds an element with their id. The
// rules are static, so the build writes them to a file and links it under that id.
import { pathToFileURL } from "node:url";
import type { Plugin } from "vite";

const RULES_MODULE = new URL(
  "../node_modules/@astryxdesign/core/dist/Layer/layerSlideRules.js",
  import.meta.url,
);
const FILE = "astryx-layer-rules.css";

/** The rules and the id the library looks for, read from the library itself. */
async function libraryRules(): Promise<{ id: string; css: string }> {
  const loaded: unknown = await import(
    pathToFileURL(RULES_MODULE.pathname).href
  );
  const read = (name: string): unknown =>
    typeof loaded === "object" && loaded !== null
      ? Reflect.get(loaded, name)
      : undefined;
  const id = read("SLIDE_RULES_ID");
  const make = read("slideRulesCss");
  const css: unknown = typeof make === "function" ? make() : undefined;
  if (typeof id !== "string" || typeof css !== "string" || css === "") {
    throw new Error(
      "the component library no longer exposes its layer rules; see build/layerRules.ts",
    );
  }
  return { id, css };
}

export function layerRules(): Plugin {
  let id = "";
  return {
    name: "gallants-layer-rules",
    apply: "build",
    async generateBundle() {
      const rules = await libraryRules();
      id = rules.id;
      this.emitFile({ type: "asset", fileName: FILE, source: rules.css });
    },
    transformIndexHtml: {
      order: "post",
      handler: () => [
        {
          tag: "link",
          attrs: { rel: "stylesheet", id, href: `/${FILE}` },
          injectTo: "head",
        },
      ],
    },
  };
}
