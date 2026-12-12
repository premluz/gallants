// A flag through to a reviewed appeal in browsers (TEST-021): a Steward flags a post,
// another Steward sanctions its author, the author appeals, and the first Steward,
// who did not impose it, lifts the sanction. Each step reaches the others by sync.
import type { Page } from "playwright";
import { screenWith, tab, textbox } from "./adminPages.ts";
import { chronicleWith, postOf, shown, write } from "./chroniclePages.ts";
import { button } from "./dispatchPages.ts";
import { syncOnce } from "./memberReportFlows.ts";
import { choose } from "./reportFlows.ts";

export const WORDS = {
  post: "Invented post that another member flags",
  sanction: "Invented reason: the post was unkind",
  appeal: "Invented appeal: I meant no harm by it",
  review: "Invented review: lifted after hearing the appeal",
} as const;
const MODERATION = "Moderation";

async function synced(page: Page) {
  await tab(page, "Circles").click();
  await syncOnce(page);
}

export async function post(page: Page) {
  await tab(page, "Chronicle").click();
  await write(page, WORDS.post);
  await synced(page);
}

export async function flagPost(page: Page) {
  await chronicleWith(page, shown(page, WORDS.post));
  await button(postOf(page, WORDS.post), "Flag").click();
  await choose(page, "Why", "Harmful or abusive");
  await button(page, "Send flag").click();
  await synced(page);
}

export async function impose(page: Page) {
  const sanction = button(page, "Sanction the author");
  await screenWith(page, MODERATION, sanction);
  await sanction.click();
  await textbox(page, "Reason, read by the member").fill(WORDS.sanction);
  await button(page, "Impose").click();
  await synced(page);
}

export async function appeal(page: Page) {
  await screenWith(page, MODERATION, button(page, "Send appeal"));
  await textbox(page, "Your case, read by the Circle's Stewards").fill(
    WORDS.appeal,
  );
  await button(page, "Send appeal").click();
  await synced(page);
}

export async function lift(page: Page) {
  await screenWith(page, MODERATION, button(page, "Lift"));
  await textbox(page, "Reason for the decision, read by the member").fill(
    WORDS.review,
  );
  await button(page, "Lift").click();
  await synced(page);
}

/** Whether the author's device shows the sanction lifted, with the reason. */
export async function seesLifted(page: Page): Promise<number> {
  const lifted = page.getByText(`Lifted: ${WORDS.review}`, { exact: true });
  await screenWith(page, MODERATION, lifted);
  return lifted.count();
}
