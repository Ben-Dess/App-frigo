import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  getDocs,
  getDoc,
  getDocFromServer,
  setDoc,
  deleteDoc,
  doc,
  collection,
  collectionGroup,
  Timestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";

const env = await initializeTestEnvironment({
  projectId: "demo-frigo",
  firestore: { rules: readFileSync("firestore.rules", "utf8") },
});
after(() => env.cleanup());

const user = (
  uid,
  provider = "google.com",
  verified = true,
  email = `${uid}@example.org`,
) =>
  env
    .authenticatedContext(uid, {
      email,
      email_verified: verified,
      firebase: { sign_in_provider: provider },
    })
    .firestore();
const anonymous = env.unauthenticatedContext().firestore();
const owner = user("alice"),
  guest = user("bob"),
  other = user("eve");
const id = "a".repeat(64);
const emailGrant = (uid) => `allowedEmails/${uid}@example.org`;
const household = (uid) => `households/${uid}`;
const membership = (uid) => `memberships/${uid}`;
const invitation = (code) => `invitations/${code}`;
const item = (uid, path) => `${household(uid)}/${path}/${id}`;
const empty = { guestUid: null, inviteCode: null };
const product = {
  name: "Lait",
  qty: 1,
  category: "Frais",
  code: "",
  photo: "",
  date: "",
  zone: "Frigo",
};
const course = { name: "Pain", done: false };
const receipt = { done: true };

async function seedAllowlist(...uids) {
  await env.withSecurityRulesDisabled(async (admin) => {
    const db = admin.firestore();
    const batch = writeBatch(db);
    for (const uid of uids)
      batch.set(doc(db, emailGrant(uid)), { enabled: true });
    await batch.commit();
  });
}

function invite(
  db,
  householdId,
  code,
  previous,
  expires = Date.now() + 60 * 60 * 1000,
) {
  const batch = writeBatch(db);
  if (previous) batch.delete(doc(db, invitation(previous)));
  batch.update(doc(db, household(householdId)), { inviteCode: code });
  batch.set(doc(db, invitation(code)), {
    householdId,
    expiresAt: Timestamp.fromMillis(expires),
  });
  return batch.commit();
}

function join(db, uid, householdId, code, alsoCreate = false) {
  const batch = writeBatch(db);
  if (alsoCreate) batch.set(doc(db, household(uid)), empty);
  batch.set(doc(db, membership(uid)), { householdId, inviteCode: code });
  batch.update(doc(db, household(householdId)), {
    guestUid: uid,
    inviteCode: null,
  });
  return batch.commit();
}

test("un foyer isole son stock, ses courses et ses imports", async () => {
  await env.clearFirestore();
  await seedAllowlist("alice", "bob", "eve");
  await assertSucceeds(getDoc(doc(owner, household("alice"))));
  await assertSucceeds(getDoc(doc(owner, membership("alice"))));
  await assertFails(getDoc(doc(guest, household("alice"))));
  await assertFails(setDoc(doc(guest, household("alice")), empty));
  await assertFails(
    setDoc(doc(owner, household("alice")), { ...empty, guestUid: "bob" }),
  );
  await assertFails(setDoc(doc(owner, item("alice", "stock")), product));
  await assertSucceeds(setDoc(doc(owner, household("alice")), empty));
  await assertSucceeds(setDoc(doc(other, household("eve")), empty));

  for (const [path, data] of [
    ["stock", product],
    ["courses", course],
    ["imports", receipt],
  ]) {
    await assertSucceeds(setDoc(doc(owner, item("alice", path)), data));
    await assertSucceeds(getDoc(doc(owner, item("alice", path))));
    for (const db of [
      anonymous,
      guest,
      other,
      user("alice", "password"),
      user("alice", "google.com", false),
    ]) {
      const ref = doc(db, item("alice", path));
      await assertFails(getDoc(ref));
      await assertFails(setDoc(ref, data));
      await assertFails(deleteDoc(ref));
    }
    await assertSucceeds(setDoc(doc(other, item("eve", path)), data));
  }
  await assertSucceeds(getDocs(collection(owner, "households/alice/stock")));
  await assertFails(getDocs(collection(other, "households/alice/stock")));
  await assertFails(getDocs(collection(owner, "households/alice/imports")));
  await assertFails(getDocs(collectionGroup(owner, "stock")));
  await assertFails(getDocs(collection(owner, "households")));
  await assertFails(getDocs(collection(guest, "memberships")));
  await assertFails(getDoc(doc(owner, "private/household")));
  await assertFails(setDoc(doc(owner, `stock/${id}`), product));

  const stock = doc(owner, item("alice", "stock"));
  for (const change of [
    { qty: 0 },
    { qty: 1.5 },
    { name: "  " },
    { zone: "Cave" },
    { extra: true },
    { photo: "https://example.org/a.jpg" },
  ])
    await assertFails(updateDoc(stock, change));
  await assertFails(
    updateDoc(doc(owner, item("alice", "courses")), { done: 1 }),
  );
  await assertFails(deleteDoc(doc(owner, item("alice", "imports"))));
  await assertSucceeds(deleteDoc(stock));
});

test("invitation privée, temporaire et consommée une seule fois", async () => {
  await env.clearFirestore();
  await seedAllowlist("alice", "bob", "eve", "carol");
  const first = "a".repeat(32),
    second = "b".repeat(32),
    invalid = "c".repeat(32);
  const expiredCode = "d".repeat(32);
  await env.withSecurityRulesDisabled(async (admin) => {
    const db = admin.firestore();
    const batch = writeBatch(db);
    batch.set(doc(db, household("alice")), {
      ...empty,
      inviteCode: expiredCode,
    });
    batch.set(doc(db, invitation(expiredCode)), {
      householdId: "alice",
      expiresAt: Timestamp.fromMillis(0),
    });
    await batch.commit();
  });
  await assertSucceeds(setDoc(doc(other, household("eve")), empty));
  await assertFails(getDocFromServer(doc(guest, invitation(expiredCode))));
  await assertFails(join(guest, "bob", "alice", expiredCode));
  await assertFails(
    invite(owner, "alice", invalid, expiredCode, Date.now() - 1000),
  );
  await assertFails(
    invite(
      owner,
      "alice",
      invalid,
      expiredCode,
      Date.now() + 25 * 60 * 60 * 1000,
    ),
  );
  await assertFails(
    updateDoc(doc(owner, household("alice")), { inviteCode: first }),
  );
  await assertSucceeds(invite(owner, "alice", first, expiredCode));
  await assertSucceeds(getDoc(doc(guest, invitation(first))));
  await assertFails(getDoc(doc(anonymous, invitation(first))));
  await assertFails(getDocs(collection(guest, "invitations")));
  await assertFails(
    updateDoc(doc(owner, household("alice")), {
      guestUid: "bob",
      inviteCode: null,
    }),
  );
  await assertFails(
    setDoc(doc(guest, membership("bob")), {
      householdId: "alice",
      inviteCode: first,
    }),
  );

  await assertSucceeds(invite(owner, "alice", second, first));
  await assertFails(getDoc(doc(guest, invitation(first))));
  await assertFails(join(guest, "bob", "alice", first));
  await assertFails(join(other, "eve", "alice", second));
  await assertFails(join(guest, "bob", "alice", second, true));

  const outcomes = await Promise.allSettled([
    join(guest, "bob", "alice", second),
    join(user("carol"), "carol", "alice", second),
  ]);
  const [winner] = outcomes.flatMap((outcome, index) =>
    outcome.status === "fulfilled" ? [index === 0 ? "bob" : "carol"] : [],
  );
  if (outcomes.filter(({ status }) => status === "fulfilled").length !== 1) {
    throw new Error("Un seul invité doit pouvoir utiliser ce code.");
  }
  const member = user(winner);
  await assertSucceeds(getDoc(doc(member, household("alice"))));
  await assertSucceeds(getDoc(doc(member, membership(winner))));
  await assertFails(getDoc(doc(other, membership(winner))));
  await assertFails(getDoc(doc(guest, invitation(second))));
  await assertFails(getDocs(collection(member, "households/eve/stock")));
  await assertFails(setDoc(doc(member, household(winner)), empty));
  await assertSucceeds(setDoc(doc(member, item("alice", "stock")), product));
  await assertSucceeds(
    updateDoc(doc(owner, item("alice", "stock")), { qty: 2 }),
  );

  await assertFails(
    updateDoc(doc(owner, household("alice")), { guestUid: null }),
  );
  await assertFails(deleteDoc(doc(owner, membership(winner))));
  const removal = writeBatch(owner);
  removal.update(doc(owner, household("alice")), { guestUid: null });
  removal.delete(doc(owner, membership(winner)));
  await assertSucceeds(removal.commit());
  await assertFails(getDoc(doc(member, item("alice", "stock"))));
  await assertFails(join(member, winner, "alice", second));
  await assertSucceeds(setDoc(doc(member, household(winner)), empty));
});

test("seules les adresses Google explicitement autorisées peuvent utiliser Mon Frigo", async () => {
  await env.clearFirestore();
  await seedAllowlist("alice");
  const outsider = user("outsider");
  const mixedCaseOwner = user("alice", "google.com", true, "Alice@Example.ORG");
  assert(
    (await getDocFromServer(doc(mixedCaseOwner, emailGrant("alice")))).exists(),
  );
  assert(
    !(await getDocFromServer(doc(outsider, emailGrant("outsider")))).exists(),
  );
  await assertFails(getDocFromServer(doc(outsider, emailGrant("alice"))));
  await assertFails(getDocs(collection(owner, "allowedEmails")));
  await assertFails(getDocFromServer(doc(anonymous, emailGrant("alice"))));
  await assertFails(
    getDocFromServer(
      doc(user("alice", "google.com", false), emailGrant("alice")),
    ),
  );
  await assertFails(
    setDoc(doc(outsider, emailGrant("outsider")), { enabled: true }),
  );
  await assertFails(deleteDoc(doc(owner, emailGrant("alice"))));
  await assertFails(getDocFromServer(doc(outsider, household("outsider"))));
  await assertFails(getDocFromServer(doc(outsider, membership("outsider"))));
  await assertFails(setDoc(doc(outsider, household("outsider")), empty));
  await assertSucceeds(setDoc(doc(mixedCaseOwner, household("alice")), empty));
  await assertSucceeds(
    setDoc(doc(mixedCaseOwner, item("alice", "stock")), product),
  );
  const code = "f".repeat(32);
  await assertSucceeds(invite(owner, "alice", code));
  await assertFails(getDocFromServer(doc(outsider, invitation(code))));
  await assertFails(join(outsider, "outsider", "alice", code));
  await env.withSecurityRulesDisabled((admin) =>
    deleteDoc(doc(admin.firestore(), emailGrant("alice"))),
  );
  assert(
    !(
      await getDocFromServer(doc(mixedCaseOwner, emailGrant("alice")))
    ).exists(),
  );
  await assertFails(
    getDocFromServer(doc(mixedCaseOwner, item("alice", "stock"))),
  );
  await assertFails(
    updateDoc(doc(mixedCaseOwner, item("alice", "stock")), { qty: 3 }),
  );
});
