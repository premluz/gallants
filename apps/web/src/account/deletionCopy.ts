// Interface text for account deletion (ADR-034), in the knightly vocabulary. It says
// what happens offline (PRIN-002).
export const DELETION_COPY = {
  heading: "Delete your account",
  intro:
    "Your coat of arms, your posts, comments and reactions, your own Reports and your answers to Summonses, Quests and Musters are erased from your Keep and from other members' devices when they next sync. You leave every Circle. What others signed about you, and Deeds, stay under a key that no longer leads to you.",
  offline:
    "Works offline. This device signs the erasure now and shows only that it is waiting until your Keep has accepted all of it; then it wipes itself.",
  open: "Delete my account",
  title: "Delete your account for good?",
  text: "This cannot be undone. Your recovery phrase and recovery bundle will no longer bring anything back.",
  action: "Delete everything of mine",
  failed: "This device could not start deleting your account",
  waitingHeading: "Deleting your account",
  waitingIntro:
    "This device has signed the erasure of everything you wrote. It keeps only what it still has to send and wipes itself once your Keep has accepted it. You can close the app; it goes on when you open it with a connection.",
  waiting: (count: number) =>
    count === 1
      ? "1 change is waiting for your Keep."
      : `${count} changes are waiting for your Keep.`,
  unreachable: "Your Keep could not be reached",
  retry: "Try now",
  trying: "Asking your Keep",
  done: "Your account is deleted. This device holds nothing of it.",
} as const;
