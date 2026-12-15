import { recipes } from "./recipes.js";
export const clean = (s) =>
  s.trim().normalize("NFC").toLowerCase().replace(/\s+/g, " ");
export async function hash(key) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(key),
  );
  return Array.from(new Uint8Array(bytes), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
export const lot = (p) =>
  JSON.stringify([p.code || clean(p.name), p.zone, p.date]);
export const days = (p) =>
  p.date
    ? Math.round(
        (Date.parse(p.date) -
          Date.parse(new Date().toLocaleDateString("sv-SE"))) /
          86400000,
      )
    : Infinity;
export function legacy(raw) {
  const groups = new Map();
  const items = JSON.parse(raw || "[]");
  if (!Array.isArray(items)) throw Error();
  for (const { name, code, qty, date, zone, photo, category } of items) {
    if (
      !name.trim() ||
      name.length > 120 ||
      !Number.isSafeInteger(qty) ||
      qty < 1 ||
      !["Frigo", "Congélateur", "Placard"].includes(zone) ||
      typeof date !== "string" ||
      (date && !/^\d{4}-\d\d-\d\d$/.test(date))
    )
      throw Error();
    const p = {
      name: name.trim(),
      code: /^\d{8,14}$/.test(code?.trim()) ? code.trim() : "",
      qty,
      date,
      zone,
      photo:
        typeof photo === "string" &&
        /^https:\/\/images\.openfoodfacts\.org\/images\/products\/[\w./-]+\.jpg$/.test(
          photo,
        )
          ? photo
          : "",
      category: [
        "Fruits et légumes",
        "Frais",
        "Épicerie",
        "Viande et poisson",
        "Boissons",
      ].includes(category)
        ? category
        : "Autre",
    };
    const key = lot(p);
    p.qty += groups.get(key)?.qty || 0;
    groups.set(key, p);
  }
  return [...groups.values()];
}
export function meals(stock, vegetarian, vegan = false, catalog = false) {
  const available = stock
    .filter((p) => days(p) >= 0)
    .sort((a, b) => days(a) - days(b));
  const names = available.map((p) =>
    clean(p.name).normalize("NFD").replace(/\p{M}/gu, "").replaceAll("œ", "oe"),
  );
  return recipes
    .filter((r) =>
      vegan ? r[5] === "Végan" : !vegetarian || r[5] !== "Classique",
    )
    .map(([title, keys, time, portions, method, diet]) => {
      const missing = [],
        urgent = new Set();
      const labels = {
        oeuf: "Œufs",
        "haricots? rouge": "Haricots rouges",
        "haricots? noir": "Haricots noirs",
        "haricots? blanc": "Haricots blancs",
        "lentilles? corail": "Lentilles corail",
        "flocons? d.avoine": "Flocons d’avoine",
        "sirop d.erable": "Sirop d’érable",
        tahin: "Tahini",
        aquafaba: "Aquafaba",
        pate: "Pâtes",
        creme: "Crème",
        "pommes? de terre": "Pommes de terre",
        legume: "Légumes",
      };
      for (const k of keys) {
        const matcher = new RegExp("(^|[^a-z])(" + k + ")s?([^a-z]|$)");
        const idx = names.findIndex((n) => {
          if (k === "pate" && /brisee|feuilletee|sablee/.test(n)) return false;
          if (
            diet === "Végan" &&
            /\b(oeufs?|lait|beurre|fromage|poulet|thon|miel|jambon)\b/.test(
              n,
            ) &&
            !/(lait de coco|beurre de cacahuete|sans oeufs?)/.test(n)
          )
            return false;
          if (
            (k.includes("banane") || k === "pomme") &&
            /\b(jus|nectar|compote|confiture|sirop|yaourt|boisson)\b|pommes? de terre/.test(
              n,
            )
          )
            return false;
          return matcher.test(n);
        });
        if (idx === -1) {
          const first = k.split("|")[0];
          missing.push(
            labels[first] || first[0].toUpperCase() + first.slice(1),
          );
        } else if (days(available[idx]) <= 3) urgent.add(available[idx].name);
      }
      if (!catalog && keys.length > 2 && keys.length - missing.length < 2)
        return null;
      return {
        title,
        method,
        time,
        portions,
        diet,
        missing,
        urgent: [...urgent],
        score: 1 - missing.length / keys.length,
      };
    })
    .filter((m) => m && (catalog || m.score > 0))
    .sort((a, b) => b.score - a.score || b.urgent.length - a.urgent.length);
}
