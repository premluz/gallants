import {
  circleScopeOf,
  EVENT,
  foundingKeyOf,
  generateRootSecret,
  membershipEntity,
  ORDER_SCOPE,
  type SignedEvent,
  verifyEvent,
} from "@gallants/protocol";
import {
  ALDA,
  CATO,
  entityId,
  makeEvent,
  ROOT,
  saltFor,
} from "@gallants/protocol/testing";
import { expect, test } from "vitest";
import { NOW, service } from "../account/testing/fakes.ts";
import { circleCode, circleEvent } from "./circleEvents.ts";
import { CircleCodeError } from "./circleService.ts";

type Device = ReturnType<typeof service>;

async function device(): Promise<Device> {
  const created = service();
  await created.accounts.create(generateRootSecret());
  return created;
}

/** What a sync through the Keep would carry between two devices, both ways. */
function exchange(a: Device, b: Device): void {
  const known = new Set(a.events.map((event) => event.id));
  const fromB = b.events.filter((event) => !known.has(event.id));
  const back = a.events.filter(
    (event) => !b.events.some((other) => other.id === event.id),
  );
  a.events.push(...fromB);
  b.events.push(...back);
}

/** The dev Order's Seneschal recognizes the Circle (ADR-020, decision 2). */
function recognition(scope: string): SignedEvent[] {
  const seneschal = makeEvent({
    type: EVENT.roleGranted,
    by: ROOT,
    entity: entityId("seneschal"),
    lamport: 1,
    scope: ORDER_SCOPE,
    fields: { grantee: ALDA.publicKey, role: "seneschal" },
  });
  const recognized = makeEvent({
    type: EVENT.circleRecognized,
    by: ALDA,
    entity: entityId("recognition"),
    lamport: 2,
    scope: ORDER_SCOPE,
    auth: seneschal,
    fields: { circle: foundingKeyOf(scope) ?? "", kind: "chapter" },
  });
  return [seneschal, recognized];
}

/** Cato, a co-founder on another device, signs by hand. */
function byCato(scope: string, type: string, payload: object, at: number) {
  const auth = type === EVENT.vouchGiven ? "gallant" : null;
  return (grants: { id: string; grantee: string; role: string }[]) =>
    circleEvent(
      CATO,
      scope,
      {
        type,
        auth:
          auth === null
            ? null
            : (grants.find(
                (g) => g.grantee === CATO.publicKey && g.role === auth,
              )?.id ?? null),
      },
      { ...payload },
      {
        now: NOW,
        lamport: at,
        entity:
          type === EVENT.membershipJoined
            ? membershipEntity(scope, CATO.publicKey)
            : entityId(`cato-${at}`),
        salt: saltFor(`cato-${at}`),
      },
    );
}

test("TEST-019 on devices: found, recognize, invite, vouch twice, Accolade, Marshal", async () => {
  const alda = await device();
  const scope = await alda.circles.found({
    kind: "chapter",
    name: "Chapter of Larkmere",
    description: "Invented Chapter",
    join: "request",
    coFounders: [CATO.publicKey],
  });
  expect((await alda.circles.list())[0]).toMatchObject({
    scope,
    kind: null,
    persona: "named",
    status: "member",
  });
  alda.events.push(...recognition(scope));
  expect((await alda.circles.list())[0]?.kind).toBe("chapter");

  // Cato asks to join; Alda admits.
  alda.events.push(
    byCato(scope, EVENT.membershipJoined, { visor: "named" }, 4)([]),
  );
  await alda.circles.admit(scope, CATO.publicKey);

  // Bran joins offline with an invite, before his device holds anything of the Circle.
  const bran = await device();
  const code = await alda.circles.invite(scope);
  expect(await bran.circles.join(code, "named")).toBe(scope);
  exchange(alda, bran);
  const branKey = (await bran.accounts.load())?.named.key ?? "";
  const member = async () =>
    (await alda.circles.view(scope)).members.find((m) => m.persona === branKey);
  expect(await member()).toMatchObject({ status: "member", visor: "named" });

  // Two vouches, then the Steward confirms the Accolade.
  await alda.circles.vouch(scope, branKey);
  const grants = (await alda.circles.view(scope)).grants;
  alda.events.push(
    byCato(scope, EVENT.vouchGiven, { member: branKey }, 20)(grants),
  );
  expect((await member())?.vouchers).toHaveLength(2);
  await alda.circles.grant(scope, branKey, "gallant");
  await alda.circles.grant(scope, branKey, "marshal");
  const holders = async () =>
    (await alda.circles.view(scope)).grants
      .filter((g) => g.grantee === branKey && g.isHeld)
      .map((g) => g.role)
      .sort();
  expect(await holders()).toEqual(["gallant", "marshal"]);

  const marshal = (await alda.circles.view(scope)).grants.find(
    (g) => g.grantee === branKey && g.role === "marshal",
  );
  await alda.circles.revoke(scope, marshal?.id ?? "");
  expect(await holders()).toEqual(["gallant"]);
  expect(alda.events.every((e) => verifyEvent(e).status === "valid")).toBe(
    true,
  );
});

test("a masked member may be granted Marshal but never holds it (REQ-122)", async () => {
  const alda = await device();
  const scope = await alda.circles.found({
    kind: "chapter",
    name: "Chapter of Fenwick",
    description: "Invented Chapter",
    join: "request",
    coFounders: [],
  });
  alda.events.push(...recognition(scope));
  const edda = await device();
  const foundingKey = foundingKeyOf(scope) ?? "";
  await edda.circles.join(circleCode("chapter", foundingKey), "masked");
  const masked = (await edda.accounts.load())?.masked.key ?? "";
  exchange(alda, edda);
  await alda.circles.admit(scope, masked);
  await alda.circles.grant(scope, masked, "marshal");
  const grant = (await alda.circles.view(scope)).grants.find(
    (g) => g.grantee === masked,
  );
  expect(grant).toMatchObject({ role: "marshal", isHeld: false });
  await expect(edda.circles.join("not a code", "named")).rejects.toThrow(
    CircleCodeError,
  );
  await expect(
    edda.circles.join(circleCode("chapter", foundingKey), "named"),
  ).rejects.toThrow(/other persona/);
  expect(circleScopeOf(foundingKey)).toBe(scope);
});

test("a sync after leaving still sends to the Circle and no longer reads it", async () => {
  const alda = await device();
  const scope = await alda.circles.found({
    kind: "chapter",
    name: "Chapter of Larkmere",
    description: "Invented Chapter",
    join: "request",
    coFounders: [],
  });
  alda.events.push(...recognition(scope));
  await alda.accounts.sync(false);
  expect(alda.syncs.at(-1)).toMatchObject({ circles: [scope], left: [] });
  await alda.roster.leave(scope);
  await alda.accounts.sync(false);
  // The Keep refuses a pull from one who left, and its hello predates the push.
  expect(alda.syncs.at(-1)).toMatchObject({ circles: [scope], left: [scope] });
});
