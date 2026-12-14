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
export function meals(stock, vegetarian) {
  const names = stock
    .filter((p) => days(p) >= 0)
    .map((p) =>
      clean(p.name)
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replaceAll("œ", "oe"),
    );
  const methods = {
    Omelette:
      "Bats les œufs avec une pincée de sel. Verse dans une poêle huilée et replie une fois les œufs cuits.",
    "Pâtes au fromage":
      "Fais cuire les pâtes. Mélange le fromage râpé avec un peu d’eau de cuisson, puis incorpore les pâtes.",
    "Salade de tomates":
      "Coupe les tomates, sale légèrement et ajoute un filet d’huile et de vinaigre.",
    "Riz aux légumes":
      "Fais revenir les légumes en dés dans une poêle. Ajoute le riz cuit et mélange à feu vif.",
    Ratatouille:
      "Fais dorer les aubergines puis les courgettes en dés. Ajoute les tomates et laisse mijoter 25 minutes.",
    "Gratin dauphinois":
      "Coupe les pommes de terre en fines rondelles. Couvre de lait et de crème assaisonnés, puis enfourne à 180 °C environ une heure.",
    "Riz au poulet":
      "Fais dorer les morceaux de poulet. Poursuis la cuisson à cœur à 74 °C, puis sers avec le riz cuit.",
    "Quiche lorraine":
      "Fais revenir les lardons. Répartis-les sur la pâte, ajoute les œufs battus avec la crème et cuis à 180 °C jusqu’à ce que le centre soit pris.",
  };
  return [
    ["Omelette", ["oeuf"]],
    ["Pâtes au fromage", ["pate", "fromage"]],
    ["Salade de tomates", ["tomate"]],
    ["Riz aux légumes", ["riz", "legume|carotte|courgette|poivron"]],
    ["Ratatouille", ["tomate", "courgette", "aubergine"]],
    ["Gratin dauphinois", ["pomme de terre", "creme", "lait"]],
    ["Riz au poulet", ["riz", "poulet"], true],
    ["Quiche lorraine", ["oeuf", "lardon", "creme", "pate"], true],
  ]
    .filter(([, , meat]) => !vegetarian || !meat)
    .map(([title, keys]) => {
      const missing = keys.filter(
        (k) =>
          !names.some((n) => new RegExp("(^| )(" + k + ")s?( |$)").test(n)),
      );
      return {
        title,
        method: methods[title],
        missing,
        score: 1 - missing.length / keys.length,
      };
    })
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score);
}
