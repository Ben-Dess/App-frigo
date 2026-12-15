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

import { Group, Vector3 } from "three";
import { poseDoor } from "../web/src/fridge.js";
test("la porte droite reste devant le meuble à l’aller et au retour", () => {
  const door = new Group();
  for (let n = 0; n <= 200; n++) {
    const t = 1 - Math.abs(100 - n) / 100;
    poseDoor(door, t);
    const edge = new Vector3(-2.5, 0, 0).applyQuaternion(door.quaternion);
    assert.ok(edge.z >= 0);
    if (t === 1) assert.ok(edge.x > 1 && edge.z > 1);
    if (t === 0) assert.equal(edge.x, -2.5);
  }
});
test("anti-gaspi : fruits entiers, priorité et exclusion des dates dépassées", () => {
  const today = new Date().toLocaleDateString("sv-SE");
  const rows = ["Yaourt nature", "Jus de pomme", "Pommes de terre"].map(
    (name) => ({ ...p, name, date: today }),
  );
  rows.push({ ...p, name: "Fraises", date: "2001-01-01" });
  const smoothie = meals(rows, true).find((m) => m.title === "Smoothie fruité");
  assert.deepEqual(smoothie.urgent, ["Yaourt nature"]);
  assert.deepEqual(smoothie.missing, ["Banane"]);
});
test("catalogue pour deux et filtre végan", () => {
  const all = meals([], false, false, true);
  assert.equal(new Set(all.map((m) => m.title)).size, 57);
  assert.equal(all.filter((m) => m.diet === "Classique").length, 18);
  assert.equal(meals([], true, false, true).length, 39);
  assert(
    all.every(
      (m) =>
        m.time > 0 &&
        m.portions &&
        m.method &&
        !m.missing.some((i) => i.includes("?")),
    ),
  );
  const plant = meals(
    [{ ...p, name: "Pâtes aux œufs", date: "" }],
    false,
    true,
    true,
  );
  assert.equal(plant.length, 25);
  assert(plant.every((m) => m.diet === "Végan" && m.score === 0));
});
import { preferredCamera } from "../web/src/camera.js";
test("objectif principal devant ultra grand-angle, frontal et téléobjectif", () => {
  const list = [
    "Caméra avant",
    "Caméra arrière ultra grand-angle",
    "Back Telephoto Camera",
    "Back Camera",
    "Caméra arrière principale",
  ].map((label) => ({ label }));
  assert.equal(preferredCamera(list), list[4]);
  assert.equal(preferredCamera(list.slice(0, 4)), list[3]);
  assert.equal(preferredCamera(list.slice(0, 3)), undefined);
});
