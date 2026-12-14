import { days } from "./model.js";

export function editor($, stock, write, store) {
  let reader,
    removing,
    old,
    purchase,
    photo,
    version = 0;
  const dialog = $("editor");
  const feedback = (t) => ($("feedback").textContent = t);
  function stop() {
    version++;
    reader?.reset();
    reader = null;
    $("video").hidden = $("stop").hidden = true;
  }
  $("stop").onclick = stop;
  $("close").onclick = () => dialog.close();
  dialog.onclose = () => {
    stop();
    $("form").reset();
    old = null;
    purchase = null;
    photo = "";
    feedback("");
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  $("code").oninput = () => {
    stop();
    photo = "";
    feedback("");
  };
  async function lookup() {
    stop();
    const token = version;
    const code = $("code").value.trim();
    if (!/^\d{8,14}$/.test(code)) return feedback("Code-barres invalide");
    if (removing) {
      const p = stock()
        .filter((p) => p.code === code)
        .sort((a, b) => days(a) - days(b))[0];
      if (!p) return feedback("Ce code est absent du stock.");
      if (
        confirm(
          "Retirer une unité de " +
            p.name +
            " · " +
            p.zone +
            " · " +
            (p.date || "sans date") +
            " ?",
        )
      )
        write(async () => {
          await store().change(p, -1);
          dialog.close();
        });
      return;
    }
    const local = stock().find((p) => p.code === code);
    if (local) {
      for (const k of ["name", "category"]) $(k).value = local[k];
      photo = local.photo;
      if (photo) return feedback("Produit déjà en stock");
    }
    feedback("Recherche…");
    try {
      const r = await fetch(
        "https://world.openfoodfacts.org/api/v2/product/" +
          code +
          ".json?fields=product_name,product_name_fr,image_front_small_url",
        { referrerPolicy: "no-referrer", signal: AbortSignal.timeout(9000) },
      );
      const { product: p } = await r.json();
      if (token !== version) return;
      const name = p?.product_name_fr || p?.product_name;
      if (!name) return feedback("Produit inconnu, vérifie le nom.");
      $("name").value = name.slice(0, 120);
      const url = p.image_front_small_url || "";
      photo =
        /^https:\/\/images\.openfoodfacts\.org\/images\/products\/[\w./-]+\.jpg$/.test(
          url,
        )
          ? url
          : "";
      feedback("Produit identifié");
    } catch {
      if (token === version)
        feedback("Recherche indisponible, vérifie le nom.");
    }
  }
  $("lookup").onclick = lookup;
  $("scan").onclick = async () => {
    stop();
    const token = version;
    try {
      const { BrowserMultiFormatReader } = await import("@zxing/library");
      if (version !== token) return;
      const camera = (reader = new BrowserMultiFormatReader());
      $("video").hidden = $("stop").hidden = false;
      await camera.decodeFromConstraints(
        { video: { facingMode: { ideal: "environment" } }, audio: false },
        "video",
        (r) => {
          if (r && reader === camera) {
            $("code").value = r.getText();
            photo = "";
            lookup();
          }
        },
      );
      if (reader !== camera) camera.reset();
    } catch {
      if (version === token) {
        stop();
        feedback("Caméra indisponible. Saisis le code manuellement.");
      }
    }
  };
  const fields = ["name", "date", "zone", "code", "category", "qty"];
  $("form").onsubmit = (e) => {
    e.preventDefault();
    if (removing) return lookup();
    const p = Object.fromEntries(fields.map((k) => [k, $(k).value.trim()]));
    p.qty = Number(p.qty);
    p.photo = photo;
    write(async () => {
      await store().save(p, old, false, purchase);
      dialog.close();
    });
  };
  return (item = null, remove = false, course = null) => {
    purchase = course;
    old = item;
    photo = item?.photo || "";
    removing = remove;
    $("form").reset();
    if (purchase) $("name").value = purchase.name;
    if (old) for (const k of fields) $(k).value = old[k];
    $("title").textContent = purchase
      ? "Ranger mon achat"
      : remove
        ? "Retirer une unité"
        : old
          ? "Modifier le lot"
          : "Ajouter un produit";
    $("lookup").textContent = remove ? "Retirer" : "Identifier";
    $("fields").disabled = $("fields").hidden = remove;
    dialog.showModal();
    if (remove) $("scan").click();
  };
}
