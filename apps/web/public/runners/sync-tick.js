// EXP-002 background sync tick (TASK-007). Runs in Capacitor Background Runner's headless
// JavaScript context, not in the web view: no DOM, no app modules, and only the runner's
// globals (addEventListener, CapacitorKV, console, fetch). It only counts ticks so the
// experiment can prove the OS wakes it; real sync work replaces it in TASK-009.
// The label and event must match apps/mobile/capacitor.config.json and Info.plist.
const TAG = "[exp002]";
const COUNT_KEY = "exp002-tick-count";
const RADIX = 10;

addEventListener("syncTick", (resolve, reject, args) => {
  try {
    const stored = CapacitorKV.get(COUNT_KEY);
    const previous =
      stored && typeof stored.value === "string"
        ? Number.parseInt(stored.value, RADIX)
        : 0;
    const n = previous + 1;
    CapacitorKV.set(COUNT_KEY, String(n));
    const source = args && typeof args.source === "string" ? args.source : "os";
    console.info(`${TAG} tick n=${n} source=${source}`);
    resolve({ n });
  } catch (error) {
    console.error(`${TAG} tick failed: ${error}`);
    reject(error);
  }
});
