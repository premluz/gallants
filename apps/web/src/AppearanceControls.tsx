import { HStack } from "@astryxdesign/core/HStack";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Switch } from "@astryxdesign/core/Switch";
import { COPY } from "./copy.ts";

export const COLOR_MODES = ["light", "dark", "system"] as const;
export type ColorMode = (typeof COLOR_MODES)[number];

export function isColorMode(value: string): value is ColorMode {
  return (COLOR_MODES as readonly string[]).includes(value);
}

interface AppearanceControlsProps {
  mode: ColorMode;
  onModeChange: (mode: ColorMode) => void;
  isHighContrast: boolean;
  onHighContrastChange: (isHighContrast: boolean) => void;
}

export function AppearanceControls({
  mode,
  onModeChange,
  isHighContrast,
  onHighContrastChange,
}: AppearanceControlsProps) {
  const copy = COPY.appearance;
  const handleMode = (value: string) => {
    if (!isColorMode(value)) {
      throw new Error(`Unknown color mode from SegmentedControl: ${value}`);
    }
    onModeChange(value);
  };
  return (
    <HStack gap={3} vAlign="center" wrap="wrap">
      <SegmentedControl
        label={copy.modeLabel}
        value={mode}
        onChange={handleMode}
        size="sm"
      >
        {COLOR_MODES.map((value) => (
          <SegmentedControlItem key={value} value={value} label={copy[value]} />
        ))}
      </SegmentedControl>
      <Switch
        label={copy.highContrast}
        value={isHighContrast}
        onChange={onHighContrastChange}
        size="sm"
      />
    </HStack>
  );
}
