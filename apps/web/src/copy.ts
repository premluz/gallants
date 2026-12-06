// Interface text for the EXP-001 shell. REQ-141 moves this into translation files in
// phase r1; until then it stays in one module so nothing is scattered through screens.
export const COPY = {
  appName: "Gallants",
  navLabel: "Sections",
  screens: {
    chronicle: "Chronicle",
    profile: "Coat of arms",
    calls: "Calls for Aid",
  },
  appearance: {
    modeLabel: "Color mode",
    light: "Light",
    dark: "Dark",
    system: "System",
    highContrast: "High contrast",
  },
  chronicle: { heading: "The Chronicle", postedBy: "Posted by" },
  profile: {
    crafts: "Crafts",
    chapter: "Chapter",
    fellowships: "Fellowships",
    availability: "Availability",
    deeds: "Deeds recorded",
    visor: "Visor",
    visorUp: "Up: named",
    visorDown: "Down: masked",
  },
  calls: {
    heading: "Open Calls for Aid",
    answer: "Answer the Call",
    offered: "You offered to help",
    withdraw: "Withdraw offer",
    offeredNote:
      "Saved on this device only, and it works offline. Marshals will see offers once Summons arrive; the address is shared only after a Summons is accepted.",
    needs: "Needs",
    where: "Where",
    when: "Posted",
    urgency: { urgent: "Urgent", soon: "This week", flexible: "Flexible" },
  },
} as const;
