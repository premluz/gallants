// Compiles the app's themes to style sheets when the app is built (ADR-033, decision
// 2). An unbuilt theme writes a <style> element at run time, which the site's policy
// refuses; a built one only sets an attribute. Development and tests keep the unbuilt
// themes, where no policy applies.
import { themeBuild } from "@astryxdesign/cli/api";
import type { Plugin } from "vite";

const APP_ROOT = decodeURIComponent(new URL("..", import.meta.url).pathname);
/** Inside the app's folder, as the compiler requires, and never committed. */
const OUT_DIR = "node_modules/.gallants-themes/";
const SOURCES = [
  "src/themes/gallants.ts",
  "src/themes/gallantsHighContrast.ts",
];

type Built = { css: string; js: string };

async function compile(source: string): Promise<Built> {
  const receipt = await themeBuild(source, { out: OUT_DIR }, { cwd: APP_ROOT });
  if (receipt === null || receipt.type !== "theme.build") {
    throw new Error(`the theme in ${source} compiled to no style sheet`);
  }
  const { warnings, outputs } = receipt.data;
  if (warnings.length > 0) {
    throw new Error(`the theme in ${source}: ${JSON.stringify(warnings)}`);
  }
  return {
    css: `${APP_ROOT}${outputs.css}`,
    js: `${APP_ROOT}${outputs.js}`,
  };
}

export function builtThemes(): Plugin {
  const built = new Map<string, Built>();
  return {
    name: "gallants-built-themes",
    apply: "build",
    async buildStart() {
      for (const source of SOURCES) {
        built.set(`${APP_ROOT}${source}`, await compile(source));
      }
    },
    load(id) {
      const theme = built.get(id);
      if (theme === undefined) return null;
      const from = JSON.stringify(theme.js);
      return `import ${JSON.stringify(theme.css)};\nexport * from ${from};\n`;
    },
  };
}
