import { initializeApp } from "firebase/app";
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
} from "firebase/app-check";
import {
  initializeAuth,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  connectAuthEmulator,
} from "firebase/auth";
import {
  getFirestore,
  connectFirestoreEmulator,
  collection,
  onSnapshot,
  doc,
  Timestamp,
  getDocFromServer,
  setDoc,
  runTransaction,
} from "firebase/firestore";
import { lot, hash, clean } from "./model.js";

let db;
export function start() {
  const demo = import.meta.env.DEV && import.meta.env.VITE_DEMO === "true";
  const config = demo
    ? {
        apiKey: "demo",
        authDomain: "demo-frigo.firebaseapp.com",
        projectId: "demo-frigo",
        appId: "demo",
      }
    : JSON.parse(import.meta.env.VITE_FIREBASE_CONFIG);
  if (!config.apiKey || !config.projectId || !config.appId) throw Error();
  const app = initializeApp(config);
  if (!demo && import.meta.env.VITE_APP_CHECK_SITE_KEY)
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(
        import.meta.env.VITE_APP_CHECK_SITE_KEY,
      ),
      isTokenAutoRefreshEnabled: true,
    });
  const auth = initializeAuth(app, {
    persistence: browserLocalPersistence,
    popupRedirectResolver: browserPopupRedirectResolver,
  });
  db = getFirestore(app);
  if (demo) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", {
      disableWarnings: true,
    });
    connectFirestoreEmulator(db, "127.0.0.1", 18765);
  }
  return auth;
}
const householdRef = (id) => doc(db, "households", id);
const membershipRef = (uid) => doc(db, "memberships", uid);
const invitationRef = (code) => doc(db, "invitations", code);

export async function findHousehold(uid, email) {
  const allowed =
    email &&
    (
      await getDocFromServer(doc(db, "allowedEmails", email.toLowerCase()))
    ).exists();
  if (!allowed) throw Error("not-authorized");
  const [own, membership] = await Promise.all([
    getDocFromServer(householdRef(uid)),
    getDocFromServer(membershipRef(uid)),
  ]);
  if (own.exists()) return { id: uid, owner: true };
  if (membership.exists())
    return { id: membership.data().householdId, owner: false };
  return null;
}

export function createHousehold(uid) {
  return setDoc(householdRef(uid), { guestUid: null, inviteCode: null });
}

export async function joinHousehold(uid, code) {
  const normalized = code.trim().toLowerCase();
  if (!/^[a-f0-9]{32}$/.test(normalized)) throw Error("invitation");
  return runTransaction(db, async (tx) => {
    const ref = invitationRef(normalized);
    const invite = await tx.get(ref);
    if (!invite.exists()) throw Error("invitation");
    const { householdId } = invite.data();
    tx.set(membershipRef(uid), { householdId, inviteCode: normalized });
    tx.update(householdRef(householdId), { guestUid: uid, inviteCode: null });
  });
}

export function watchHousehold(uid, render, fail) {
  return onSnapshot(
    householdRef(uid),
    { includeMetadataChanges: true },
    (snap) => {
      if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites)
        render(snap.data());
    },
    fail,
  );
}

export function createInvitation(uid) {
  const household = householdRef(uid);
  const code = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return runTransaction(db, async (tx) => {
    const state = (await tx.get(household)).data();
    if (!state || state.guestUid) throw Error("invitation");
    if (state.inviteCode) tx.delete(invitationRef(state.inviteCode));
    tx.update(household, { inviteCode: code });
    tx.set(invitationRef(code), {
      householdId: uid,
      expiresAt: Timestamp.fromMillis(Date.now() + 23 * 60 * 60 * 1000),
    });
  });
}

export function removeGuest(uid) {
  const household = householdRef(uid);
  return runTransaction(db, async (tx) => {
    const { guestUid } = (await tx.get(household)).data();
    if (!guestUid) return;
    tx.update(household, { guestUid: null });
    tx.delete(membershipRef(guestUid));
  });
}

export function inventoryStore(householdId) {
  const scopedDoc = (path, id) => doc(db, "households", householdId, path, id);
  function watch(path, render, fail) {
    return onSnapshot(
      collection(db, "households", householdId, path),
      { includeMetadataChanges: true },
      (s) => {
        render(
          s.docs.map((d) => ({ ...d.data(), id: d.id })),
          s.metadata.fromCache || s.metadata.hasPendingWrites,
        );
      },
      fail,
    );
  }
  const conflict = () => {
    throw Error("conflict");
  };
  function unchanged(snapshot, item) {
    const current = snapshot.data();
    if (
      !current ||
      Object.keys(current).some((key) => current[key] !== item[key])
    )
      conflict();
  }
  async function save(p, old, importing = false, purchase = null) {
    const bought = purchase ? scopedDoc("courses", purchase.id) : null;
    const target = scopedDoc("stock", await hash(lot(p)));
    const receipt = importing
      ? scopedDoc("imports", await hash(JSON.stringify([lot(p), p.qty])))
      : null;
    return runTransaction(db, async (tx) => {
      if (importing && (await tx.get(receipt)).exists()) return "ignored";
      const current = (await tx.get(target)).data();
      if (old) {
        const source = scopedDoc("stock", old.id);
        unchanged(await tx.get(source), old);
        if (source.id !== target.id) {
          if (current) conflict();
          tx.delete(source);
        }
      }
      if (bought) {
        const s = await tx.get(bought);
        unchanged(s, purchase);
        if (!s.data().done) conflict();
        tx.delete(bought);
      }
      if (importing) tx.set(receipt, { done: true });
      if (current && !old) {
        if (importing && current.qty >= p.qty) return "ignored";
        tx.set(target, {
          ...current,
          qty: importing ? p.qty : current.qty + p.qty,
          photo: current.photo || p.photo,
        });
      } else tx.set(target, p);
      return "saved";
    });
  }
  function change(item, delta) {
    const ref = scopedDoc("stock", item.id);
    return runTransaction(db, async (tx) => {
      const s = await tx.get(ref);
      if (!s.exists()) conflict();
      if (delta === 0) unchanged(s, item);
      const qty = s.data().qty + delta;
      if (!delta || !qty) tx.delete(ref);
      else tx.update(ref, { qty });
    });
  }
  async function shopping(
    name,
    done = false,
    remove = false,
    importing = false,
  ) {
    const normalized = clean(name);
    const ref = scopedDoc("courses", await hash(normalized));
    const receipt = importing
      ? scopedDoc(
          "imports",
          await hash(JSON.stringify(["courses", normalized])),
        )
      : null;
    return runTransaction(db, async (tx) => {
      if (receipt && (await tx.get(receipt)).exists()) return;
      const exists = (await tx.get(ref)).exists();
      if (receipt) tx.set(receipt, { done: true });
      if (importing && exists) return;
      if (remove) tx.delete(ref);
      else if (importing || exists || !done) tx.set(ref, { name, done });
    });
  }
  return { watch, save, change, shopping };
}
