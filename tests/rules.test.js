import { test, after } from "node:test";
import { readFileSync } from "node:fs";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  getDocs,
  getDoc,
  setDoc,
  deleteDoc,
  doc,
  collection,
  updateDoc,
} from "firebase/firestore";
const env = await initializeTestEnvironment({
  projectId: "demo-frigo",
  firestore: { rules: readFileSync("firestore.rules", "utf8") },
});
after(() => env.cleanup());
const user = (uid, provider = "password") =>
  env
    .authenticatedContext(uid, { firebase: { sign_in_provider: provider } })
    .firestore();
const a = user("alice"),
  b = user("bob");
const id = "a".repeat(64),
  path = "stock/" + id;
const p = {
  name: "Lait",
  qty: 1,
  category: "Frais",
  code: "",
  photo: "",
  date: "",
  zone: "Frigo",
};
const members = "private/household";
const setup = (uids) =>
  env.withSecurityRulesDisabled((ctx) =>
    setDoc(doc(ctx.firestore(), members), { uids }),
  );
test("deux UID uniquement", async () => {
  for (const ids of [["alice", ""], ["alice", "alice"], ["alice"], []]) {
    await setup(ids);
    await assertFails(getDoc(doc(a, path)));
  }
  await setup(["alice", "bob", "eve"]);
  await assertFails(getDoc(doc(a, path)));
  await setup(["alice", "bob"]);
  for (const db of [
    env.unauthenticatedContext().firestore(),
    user("eve"),
    user("alice", "anonymous"),
  ]) {
    for (const key of ["stock", "courses", "imports"]) {
      const ref = doc(db, key, id);
      await assertFails(getDoc(ref));
      await assertFails(getDocs(collection(db, key)));
      await assertFails(
        setDoc(
          ref,
          key === "stock"
            ? p
            : key === "courses"
              ? { name: "Pain", done: false }
              : { done: true },
        ),
      );
      await assertFails(deleteDoc(ref));
    }
  }
  await assertFails(setDoc(doc(a, members), { uids: ["alice", "eve"] }));
  await assertFails(getDoc(doc(a, members)));
  await assertFails(getDoc(doc(a, "other/x")));
  await assertSucceeds(setDoc(doc(a, path), p));
  await assertSucceeds(getDocs(collection(b, "stock")));
  await assertSucceeds(updateDoc(doc(b, path), { qty: 2 }));
  for (const patch of [
    { qty: 0 },
    { qty: 1.5 },
    { name: "  " },
    { zone: "Cave" },
    { extra: true },
    { photo: "https://example.org/a.jpg" },
  ])
    await assertFails(updateDoc(doc(a, path), patch));
  await assertSucceeds(deleteDoc(doc(a, path)));
  await assertSucceeds(
    setDoc(doc(a, "courses", id), { name: "Pain", done: false }),
  );
  await assertSucceeds(getDocs(collection(b, "courses")));
  await assertFails(updateDoc(doc(b, "courses", id), { done: 1 }));
  await assertSucceeds(deleteDoc(doc(b, "courses", id)));
  await assertSucceeds(setDoc(doc(a, "imports", id), { done: true }));
  await assertFails(deleteDoc(doc(a, "imports", id)));
});
