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
  update: {
    ready: "An update is ready",
    detail:
      "It is already on this device, so it works offline. Nothing you have written is lost.",
    now: "Update now",
  },
  chronicle: { heading: "The Chronicle", postedBy: "Posted by" },
  profile: {
    loading: "Opening your coat of arms",
    failedTitle: "This device could not open your account",
    crafts: "Crafts",
    area: "Area",
    visor: "Visor",
    visorDown: "Down: masked",
    visorUp: "Up: named",
    unconfirmed: "unconfirmed",
    keptHere:
      "Kept on this device, and it works offline. Your Circle will see it after you join one.",
    unfinishedHeading: "Finish your coat of arms",
    unfinishedIntro:
      "Your keys are on this device, but it holds no coat of arms. If you restored from your recovery phrase, your history returns when this device can reach your Keep. Until then you can fill it in again.",
    save: "Save my coat of arms",
  },
  visor: {
    label: "Which coat of arms to show",
    down: "Visor down",
    up: "Visor up",
    raiseHeading: "Raise your visor",
    raiseIntro:
      "With your visor up you act under your real name, which sensitive Calls for Aid require. It is a second, separate coat of arms: nothing shows other Gallants that it and your alias belong to one person. Picking the same unusual crafts and area on both could still let someone guess.",
    save: "Save my named coat of arms",
  },
  editor: {
    open: "Edit coat of arms",
    heading: "Edit your coat of arms",
    addCraft: "Add a craft",
    remove: "Remove",
    noCrafts: "Keep at least one craft.",
    save: "Save changes",
    cancel: "Cancel",
  },
  reach: {
    languages: "Languages you speak",
    languagesHint:
      "Language codes separated by spaces, such as pl en. Your Circle sees them.",
    radius: "How far you travel to help",
    radiusHint:
      "Only the Marshals of your Circle see this. Without it you are matched close to your area.",
    km: (km: number) => `Up to ${km} km`,
    spoken: "Languages",
    travels: "Travels",
  },
  availability: {
    heading: "Availability",
    seenBy:
      "Only the Marshals of your Circle will see this, to match you with Calls for Aid. It works offline.",
    now: "Available now",
    nowDescription: "Switch it on when you can help right away.",
    away: "Away until",
    awayDescription: "The day you are back. Clear it when you return early.",
    week: "Weekly pattern",
    noWeek: "No weekly pattern yet.",
    editWeek: "Edit weekly pattern",
    weekHeading: "Edit your weekly pattern",
    weekIntro: "Pick the parts of each day when you can usually help.",
    notAvailable: "Not available",
    save: "Save pattern",
    cancel: "Cancel",
    days: {
      mon: "Monday",
      tue: "Tuesday",
      wed: "Wednesday",
      thu: "Thursday",
      fri: "Friday",
      sat: "Saturday",
      sun: "Sunday",
    },
    parts: { morning: "Morning", afternoon: "Afternoon", evening: "Evening" },
  },
  sync: {
    syncing: "Reaching your Keep",
    done: "Up to date with your Keep.",
    waiting: "Changes on this device are waiting to be sent to your Keep.",
    failed:
      "Could not reach your Keep. Everything is kept on this device and sent when it can be.",
    now: "Sync now",
  },
  register: {
    heading: "Join the Order",
    intro:
      "You need only an alias. Everything here works offline and stays on this device until you join a Circle.",
    alias: "Alias",
    aliasDescription:
      "The name other Gallants see while your visor is down. It need not be your real name.",
    aliasEmpty: "Choose an alias.",
    aliasTooLong: "Use 40 characters or fewer.",
    name: "Real name",
    nameDescription: "The name other Gallants see while your visor is up.",
    nameEmpty: "Enter your name.",
    craft: "Your first craft",
    craftMissing: "Pick a craft.",
    level: "How well you know it",
    levelMissing: "Pick a level.",
    levels: { learning: "Learning", capable: "Capable", expert: "Expert" },
    place: "Your area",
    placeDescription:
      "Only a coarse area a few kilometres wide is stored, never the place you pick.",
    placeMissing: "Pick an area.",
    next: "Continue to the recovery phrase",
    haveAccount: "I already have an account",
  },
  restore: {
    heading: "Restore your account",
    intro:
      "Type the 24 words you wrote down when you joined. This works offline: the words never leave this device.",
    phrase: "Recovery phrase",
    phraseDescription: "24 words in order, separated by spaces or new lines.",
    refused:
      "These are not a recovery phrase. Check each word, the order, and that there are 24.",
    restore: "Restore my account",
    back: "Back",
    method: "Restore with",
    byPhrase: "Recovery phrase",
    byBundle: "Recovery bundle",
    bundleIntro:
      "Type the recovery name and passphrase you chose when you stored a recovery bundle. This needs a connection to your Keep.",
    unsealing: "Unsealing your keys",
    notFound:
      "Your Keep holds no bundle for this recovery name and passphrase. Check both, including the spaces in the passphrase.",
    unreachable:
      "Your Keep could not be reached. A recovery bundle needs a connection; the recovery phrase works offline.",
    neither:
      "Without the recovery phrase or a recovery bundle the account cannot be restored. Nobody holds another way back in, not even your Keep.",
  },
  bundle: {
    heading: "Recovery bundle",
    intro:
      "Store a sealed copy of your keys on your Keep. With the recovery name and passphrase, any device can restore your account and both coats of arms, even without your 24 words. Storing needs a connection.",
    name: "Recovery name",
    nameDescription:
      "Any name you will not forget, such as your alias. It is not secret and never leaves this device.",
    nameMissing: "Give a recovery name.",
    passphrase: "Passphrase",
    passphraseDescription:
      "At least 12 characters. Several unrelated words are easy to remember and hard to guess.",
    passphraseShort: "Use at least 12 characters.",
    warningTitle: "Only the passphrase protects the copy",
    warning:
      "Whoever runs your Keep can try to guess it. A short or common passphrase can be guessed, and then your account is theirs.",
    store: "Store on my Keep",
    sealing: "Sealing your keys",
    stored:
      "Stored on your Keep. Keep the recovery name and passphrase somewhere safe.",
    retiredLeft:
      "The bundle it replaces could not be deleted yet, because your Keep was out of reach. It will be deleted the next time this device syncs with your Keep.",
    unreachable:
      "Your Keep could not be reached, so nothing was stored. Try again when this device is online.",
  },
  phrase: {
    heading: "Write down your recovery phrase",
    warningTitle: "These 24 words are your account",
    warning:
      "They are shown once and stored nowhere. Anyone who has them can act as you. If you lose this device and the words, and have stored no recovery bundle, the account cannot be restored.",
    listLabel: "Recovery phrase",
    confirm: "I have written the 24 words down, in order",
    finish: "Create my coat of arms",
    back: "Back",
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
