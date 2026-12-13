import { defineTheme } from "@astryxdesign/core/theme";
import { neutralTheme } from "@astryxdesign/theme-neutral";
import { BRAND } from "../brand.ts";

export const gallantsTheme = defineTheme({
  name: "gallants",
  extends: neutralTheme,
  color: {
    accent: [BRAND.accentLight, BRAND.accentDark],
    neutralStyle: "cool",
    contrast: "standard",
  },
});
