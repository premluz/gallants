import { defineTheme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral";
import { BRAND } from "../brand.ts";

// A sibling rather than a media-query adaptation, so a reader can choose it in the app
// as well as receive it from the operating system's contrast preference.
export const gallantsHighContrastTheme = defineTheme({
  name: "gallants-high-contrast",
  extends: neutralTheme,
  color: {
    accent: [BRAND.accentLight, BRAND.accentDark],
    neutralStyle: "cool",
    contrast: "high",
  },
});
