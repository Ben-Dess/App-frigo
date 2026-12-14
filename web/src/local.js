import { clean, lot, legacy } from "./model.js";

const stockKey = "frigo-v1",
  buyKey = "frigo-courses-v1";
export function readLocal() {
  const raw = localStorage.getItem(stockKey);
  const products = legacy(raw);
  const courses = JSON.parse(localStorage.getItem(buyKey) || "[]");
  if (
    !Array.isArray(courses) ||
    courses.some(
      (p) => typeof p?.name !== "string" || typeof p.done !== "boolean",
    )
  )
    throw Error();
  return [products.map((p) => ({ ...p, id: lot(p) })), courses];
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
export function localStore(sample, notify) {
  let [stock, courses] = sample ? examples() : readLocal();
  notify(stock, courses);
  if (!sample)
    window.addEventListener("storage", (e) => {
      if ([stockKey, buyKey].includes(e.key)) location.reload();
    });
  function commit(next) {
    if (next.some((p) => p.qty > 999999)) throw Error();
    if (!sample) localStorage.setItem(stockKey, JSON.stringify(next));
    stock = next;
    notify(stock, courses);
  }
  return {
    save(p, old) {
      const id = lot(p);
      const next = stock.filter((v) => v.id !== old?.id);
      const match = next.find((v) => v.id === id);
      if (match && old) throw Error("conflict");
      if (match)
        commit(
          next.map((v) =>
            v === match
              ? { ...v, qty: v.qty + p.qty, photo: v.photo || p.photo }
              : v,
          ),
        );
      else commit([...next, { ...p, id }]);
    },
    change(item, delta) {
      commit(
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
      if (!sample) localStorage.setItem(buyKey, JSON.stringify(next));
      courses = next;
      notify(stock, courses);
    },
  };
}
