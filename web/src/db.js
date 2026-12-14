import { initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaV3Provider } from "firebase/app-check";
import {
  initializeAuth,
  browserLocalPersistence,
  connectAuthEmulator,
} from "firebase/auth";
import {
  getFirestore,
  connectFirestoreEmulator,
  collection,
  onSnapshot,
  doc,
  runTransaction,
} from "firebase/firestore";
import { lot, hash, clean } from "./model.js";

let db;
export function start() {
  const demo = import.meta.env.DEV && import.meta.env.VITE_DEMO === "true";
  const config = demo
    ? { apiKey: "demo", projectId: "demo-frigo", appId: "demo" }
    : JSON.parse(import.meta.env.VITE_FIREBASE_CONFIG);
  if (!config.apiKey || !config.projectId || !config.appId) throw Error();
  const app = initializeApp(config);
  if (!demo && import.meta.env.VITE_APP_CHECK_SITE_KEY)
    initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(
        import.meta.env.VITE_APP_CHECK_SITE_KEY,
      ),
      isTokenAutoRefreshEnabled: true,
    });
  const auth = initializeAuth(app, { persistence: browserLocalPersistence });
  db = getFirestore(app);
  if (demo) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", {
      disableWarnings: true,
    });
    connectFirestoreEmulator(db, "127.0.0.1", 18765);
  }
  return auth;
}
export function watch(path, render, fail) {
  return onSnapshot(
    collection(db, path),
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
export async function save(p, old, importing = false, purchase = null) {
  const bought = purchase ? doc(db, "courses", purchase.id) : null;
  const target = doc(db, "stock", await hash(lot(p)));
  const receipt = importing
    ? doc(db, "imports", await hash(JSON.stringify([lot(p), p.qty])))
    : null;
  return runTransaction(db, async (tx) => {
    if (importing && (await tx.get(receipt)).exists()) return "ignored";
    const current = (await tx.get(target)).data();
    if (old) {
      const source = doc(db, "stock", old.id);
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
export function change(item, delta) {
  const ref = doc(db, "stock", item.id);
  return runTransaction(db, async (tx) => {
    const s = await tx.get(ref);
    if (!s.exists()) conflict();
    if (delta === 0) unchanged(s, item);
    const qty = s.data().qty + delta;
    if (!delta || !qty) tx.delete(ref);
    else tx.update(ref, { qty });
  });
}
export async function shopping(
  name,
  done = false,
  remove = false,
  importing = false,
) {
  const ref = doc(db, "courses", await hash(clean(name)));
  return runTransaction(db, async (tx) => {
    const exists = (await tx.get(ref)).exists();
    if (importing && exists) return;
    if (remove) tx.delete(ref);
    else if (exists || !done) tx.set(ref, { name, done });
  });
}
