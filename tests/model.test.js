import { test } from "node:test";
import assert from "node:assert/strict";
import { legacy, lot, meals } from "../web/src/model.js";

const p = { name: " Lait ", code: "", date: "", zone: "Frigo", qty: 2 };
test("migration et séparation des lots", () => {
  const rows = legacy(
    JSON.stringify([
      p,
      { ...p, name: "lait" },
      { ...p, date: "2030-01-01" },
      { ...p, zone: "Placard" },
    ]),
  );
  assert.deepEqual(
    rows.map((x) => x.qty),
    [4, 2, 2],
  );
  assert.throws(() => legacy("null"));
  assert.throws(() => legacy(JSON.stringify([{ ...p, qty: 0 }])));
});
test("un même code identifie les variantes du nom", () => {
  const prod = { ...p, code: "12345678" };
  assert.equal(lot(prod), lot({ ...prod, name: "Lait bio" }));
});
test("filtre végétarien, accents et dates dépassées", () => {
  const stock = ["Riz", "Poulet", "Œufs"].map((name) => ({ ...p, name }));
  stock.push({ ...p, name: "Tomates", date: "2001-01-01" });
  assert.deepEqual(
    meals(stock, true).map((m) => m.title),
    ["Omelette", "Riz aux légumes"],
  );
  assert.equal(
    meals(stock, false).find((m) => m.title === "Riz au poulet").score,
    1,
  );
});
