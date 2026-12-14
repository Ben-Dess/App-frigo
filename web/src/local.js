import { openVault, currentVault, readBackup } from "./vault.js";
import { clean, lot, legacy } from "./model.js";

const stockKey = "frigo-v1",
  buyKey = "frigo-courses-v1";

function validate([rows, courses]) {
  const raw = JSON.stringify(rows);
  const products = legacy(raw);

  if (
    !Array.isArray(courses) ||
    courses.some(
      (p) =>
        typeof p?.name !== "string" ||
        !p.name.trim() ||
        p.name.length > 120 ||
        typeof p.done !== "boolean",
    )
  )
    throw Error();
  return [products.map((p) => ({ ...p, id: lot(p) })), courses];
}
export function readLocal() {
  return validate([
    JSON.parse(localStorage.getItem(stockKey) ?? "[]"),
    JSON.parse(localStorage.getItem(buyKey) ?? "[]"),
  ]);
}
export const hasLegacy = () =>
  !!(localStorage.getItem(stockKey) || localStorage.getItem(buyKey));
export async function unlock(secret, backup) {
  const create = currentVault() === null;
  const before = [stockKey, buyKey].map((k) => localStorage.getItem(k));
  if (backup !== null && hasLegacy()) throw Error("conflict");
  const vault = await openVault(secret, create ? readLocal() : null, backup);
  const data = validate(vault.data);
  if (create) {
    if (!backup && secret.trim().length < 12) throw Error();
    await vault.initialize();
    // Les clés en clair sont supprimées après vérification de la copie chiffrée.
    for (const [i, name] of [stockKey, buyKey].entries()) {
      if (before[i] !== null && localStorage.getItem(name) === before[i])
        localStorage.removeItem(name);
    }
  }
  return { data, save: vault.save };
}
export async function readImport(secret) {
  if (currentVault() === null) return readLocal();
  const vault = await openVault(secret, null);
  return validate(vault.data);
}
export async function readBackupImport(secret, file) {
  return validate(await readBackup(secret, await file.text()));
}
function examples() {
  const date = (d) => {
    const t = new Date();
    t.setDate(t.getDate() + d);
    return t.toLocaleDateString("sv-SE");
  };
  const items = [
    ["Tomates cerises", 4, 0, 0, "Fruits et légumes"],
    ["Lait demi-écrémé", 1, 1, 0, "Boissons"],
    ["Yaourt nature", 3, 2, 0, "Frais"],
    ["Comté", 1, 12, 0, "Frais"],
    ["Œufs", 6, 10, 0, "Frais"],
    ["Courgettes", 2, 5, 0, "Fruits et légumes"],
    ["Poulet", 2, 40, 1, "Viande et poisson"],
    ["Petits pois", 1, 90, 1, "Fruits et légumes"],
    ["Saumon", 2, 58, 1, "Viande et poisson"],
    ["Riz", 2, 0, 2, "Épicerie"],
    ["Pâtes", 3, 0, 2, "Épicerie"],
    ["Jus de pomme", 2, 30, 2, "Boissons"],
  ];
  return [
    items.map(([name, qty, d, i, category]) => {
      const p = {
        name,
        qty,
        zone: ["Frigo", "Congélateur", "Placard"][i],
        date: i === 2 ? "" : date(d),
        category,
        code: "",
        photo: "",
      };
      return { ...p, id: lot(p) };
    }),
    ["Pain", "Fraises", "Beurre"].map((name) => ({ name, done: false })),
  ];
}
export function localStore(vault, notify) {
  let [stock, courses] = vault ? vault.data : examples();
  notify(stock, courses);
  async function commit(next, buy = courses) {
    if (next.some((p) => p.qty > 999999)) throw Error();
    if (vault) await vault.save([next, buy]);
    stock = next;
    courses = buy;
    notify(stock, courses);
  }
  return {
    save(p, old, importing = false, purchase = null) {
      if (purchase && (!purchase.done || !courses.includes(purchase)))
        throw Error("conflict");
      const buy = purchase ? courses.filter((c) => c !== purchase) : courses;
      const id = lot(p);
      const next = stock.filter((v) => v.id !== old?.id);
      const match = next.find((v) => v.id === id);
      if (match && old) throw Error("conflict");
      if (match)
        return commit(
          next.map((v) =>
            v === match
              ? { ...v, qty: v.qty + p.qty, photo: v.photo || p.photo }
              : v,
          ),
          buy,
        );
      else return commit([...next, { ...p, id }], buy);
    },
    change(item, delta) {
      return commit(
        stock.flatMap((v) =>
          v.id !== item.id
            ? [v]
            : !delta || !v.qty || v.qty + delta < 1
              ? []
              : [{ ...v, qty: v.qty + delta }],
        ),
      );
    },
    shopping(name, done = false, remove = false) {
      const next = courses.filter((v) => clean(v.name) !== clean(name));
      if (!remove) next.push({ name, done });
      return commit(stock, next);
    },
  };
}
