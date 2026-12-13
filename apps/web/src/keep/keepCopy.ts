// The Keep console's words (ADR-028, decision 13), in the knightly convention.
export const KEEP_COPY = {
  tab: "Keep",
  heading: "The Keep",
  intro:
    "For a Seneschal: the Circles this Keep hosts, its health, founding approvals and the Order's skill list. Approvals and skill entries work offline and are sent on the next sync; the Keep's status needs a connection.",
  loading: "Opening the Keep console",
  failed: "This device could not open the Keep console",
  noAccount: "Make your coat of arms to use the Keep console.",
  none: "Only a Seneschal of the Order uses the Keep console.",
  yourCode: "Your persona code",
  yourCodeText:
    "Whoever holds the Order's founding key needs this code to make you a Seneschal. It is read from this device, so it shows offline too.",
  waiting: (count: number) =>
    count === 1
      ? "1 change of yours waits for the Keep. It is sent on the next sync."
      : `${count} changes of yours wait for the Keep. They are sent on the next sync.`,
  status: {
    heading: "Status",
    read: "Read the Keep's status",
    offline:
      "Read from the Keep, so it needs a connection. Offline, the rest of this page still works.",
    version: "Software version",
    unknownVersion: "Not reported",
    lastBackup: "Last backup",
    unknownBackup: "Unknown: the backup job recorded none",
    sessions: "Sync sessions open",
    refusals: "Pushed events refused",
    circles: "Hosted Circles",
    noCircles: "This Keep hosts no Circle yet.",
    circle: (events: number, bytes: number) =>
      `${events} events, ${bytes} bytes`,
    waitingCircle: "Waiting for a Seneschal",
  },
  recognize: {
    heading: "Approve a founding",
    hint: "Paste the recognition code a founder gave you. Their Circle starts syncing once the approval reaches the Keep.",
    code: "Recognition code",
    approve: "Approve the founding",
    recognized: "Recognized Circles",
    none: "No Circle recognized yet.",
  },
  skills: {
    heading: "The skill list",
    hint: "Entries here extend and override the list bundled with the app. An entry with no group is a group.",
    key: "Key",
    keyHint: "Lower case words joined by hyphens, never changed once used",
    label: "Label",
    group: "Group key",
    regulated: "Needs a credential",
    retired: "No longer offered",
    save: "Save the entry",
    none: "The Order has added no entry yet.",
    groupOf: (group: string) => (group === "" ? "A group" : `In ${group}`),
  },
} as const;
