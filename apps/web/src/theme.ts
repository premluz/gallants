import { defineTheme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral";
import { BRAND } from "./brand.ts";

const accent: [light: string, dark: string] = [
  BRAND.accentLight,
  BRAND.accentDark,
];

export const gallantsTheme = defineTheme({
  name: "gallants",
  extends: neutralTheme,
  color: { accent, neutralStyle: "cool", contrast: "standard" },
});

// A sibling rather than a media-query adaptation, so a reader can choose it in the app
// as well as receive it from the operating system's contrast preference.
export const gallantsHighContrastTheme = defineTheme({
  name: "gallants-high-contrast",
  extends: neutralTheme,
  color: { accent, neutralStyle: "cool", contrast: "high" },
});
