// Interface text for Circles, kept beside COPY until REQ-141 moves both into
// translation files. Every flow says what happens offline (PRIN-002).
export const CIRCLE_COPY = {
  tab: "Circles",
  heading: "Your Circles",
  loading: "Opening your Circles",
  failedTitle: "Something went wrong with your Circles",
  needAccount:
    "Join the Order on the Coat of arms tab first. Your Circles live on the same device.",
  none: "You have not joined a Circle yet.",
  unnamed: "A Circle this device has not synced yet",
  kinds: { chapter: "Chapter", fellowship: "Fellowship" },
  unrecognized: "Waiting for a Seneschal",
  status: { member: "Member", requested: "Asked to join", gone: "Left" },
  persona: { named: "Visor up", masked: "Visor down" },
  sync: "Sync now",
  syncing: "Reaching your Keep",
  syncFailed:
    "Could not reach your Keep. Everything is kept on this device and sent when it can be.",
  synced: "Up to date with your Keep.",
  found: {
    heading: "Found a Circle",
    intro:
      "Works offline. You found it with your visor up and become its first Steward. Nothing leaves this device until a Seneschal has recognized the Circle.",
    kind: "Kind",
    name: "Name",
    nameMissing: "Give the Circle a name.",
    description: "What the Circle is for",
    join: "Who may join",
    joinModes: {
      open: "Anyone in the Order",
      request: "Those a Steward admits",
      invite: "Only with an invite",
    },
    coFounders: "Co-founding Stewards",
    coFoundersDescription:
      "Optional. The persona codes of other Gallants who found it with you, one per line. A new Circle needs two Gallants before it can vouch anyone in.",
    coFoundersBad: "Each line must be a persona code of 64 characters.",
    submit: "Found the Circle",
  },
  join: {
    heading: "Join with a code",
    intro:
      "Paste an invite code from a Steward, or a Circle code to ask to join. Works offline: the Circle hears of it when this device next reaches your Keep.",
    code: "Invite or Circle code",
    bad: "This is neither an invite code nor a Circle code.",
    as: "Join as",
    submit: "Join",
  },
  page: {
    back: "All Circles",
    recognitionText:
      "Give a Seneschal of the Order this code. Until they recognize the Circle, everything you do in it stays on this device.",
    recognitionCode: "Recognition code",
    joinMode: "Who may join",
    members: "Members",
    holders: "Role holders",
    noHolders: "Nobody holds a role yet.",
    you: "you",
    vouchers: "vouches",
    yourCode: "Your persona code",
    yourCodeText:
      "Give it to a Steward who founds a Circle with you, or to check who is who.",
    invite: "Create an invite code",
    inviteCode: "Invite code",
    inviteText:
      "Admits one person, for seven days. It works offline: they can join on the spot and the Keep checks it when either device syncs.",
    actions: {
      admit: "Admit",
      vouch: "Vouch",
      accolade: "Confirm the Accolade",
      marshal: "Make Marshal",
    },
    revoke: "Revoke",
    offline:
      "Changes here are kept on this device at once and reach the Circle when it syncs.",
  },
  roster: {
    heading: "Roster",
    intro:
      "Members with what their cards say. The filters work offline, on what this device holds.",
    craft: "Craft",
    language: "Language",
    area: "Area",
    noMatch: "No member matches these filters.",
    noCard: "No card yet",
    gallant: "Gallant",
    squire: "Squire",
    deeds: "Deeds",
    speaks: "Speaks",
    confirmed: "confirmed",
    confirm: (craft: string) => `Confirm ${craft}`,
    withdraw: (craft: string) => `Withdraw ${craft}`,
  },
  leave: {
    open: "Leave this Circle",
    title: "Leave this Circle?",
    text: "Your card here is emptied and your membership ends. It works offline: the Circle hears of it at the next sync. To return you join again.",
    action: "Leave",
  },
  roles: {
    visitor: "Visitor",
    squire: "Squire",
    gallant: "Gallant",
    herald: "Herald",
    warden: "Warden",
    marshal: "Marshal",
    steward: "Steward",
    seneschal: "Seneschal",
  },
} as const;
