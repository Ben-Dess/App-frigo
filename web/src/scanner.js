import {
  capture,
  cameras,
  preferredCamera,
  savedCamera,
  rememberCamera,
} from "./camera.js";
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
    release();
    $("cameraLabel").hidden = $("zoomLabel").hidden = true;
    $("cameraZoom").oninput = null;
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
  let stream;
  function release() {
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
  }
  $("cameraChoice").onchange = () => start($("cameraChoice").value);
  $("scan").onclick = () => start();
  async function start(manual) {
    stop();
    feedback("");
    const token = version;
    const valid = () => version === token && dialog.open && !document.hidden;
    async function acquire(id) {
      const next = await capture(id);
      if (!valid()) {
        next.getTracks().forEach((t) => t.stop());
        return false;
      }
      stream = next;
      return true;
    }
    try {
      const { BrowserMultiFormatReader } = await import("@zxing/library");
      if (!valid()) return;
      $("stop").hidden = false;
      const saved = manual || savedCamera();
      let selected = saved;
      try {
        if (!(await acquire(selected))) return;
      } catch (error) {
        if (!valid() || !selected || error.name === "NotAllowedError")
          throw error;
        selected = null;
        if (!(await acquire())) return;
      }
      const devices = await cameras();
      if (!valid()) return;
      const main = preferredCamera(devices);
      if (
        !selected &&
        main &&
        main.deviceId !== stream.getVideoTracks()[0].getSettings().deviceId
      ) {
        release();
        try {
          if (!(await acquire(main.deviceId))) return;
        } catch (error) {
          if (!valid() || error.name === "NotAllowedError") throw error;
          if (!(await acquire())) return;
        }
      }
      const track = stream.getVideoTracks()[0];
      const id = track.getSettings().deviceId || selected;
      if (manual && id === manual) rememberCamera(id);
      if (manual && id !== manual)
        feedback("Objectif indisponible. Caméra par défaut utilisée.");
      const menu = $("cameraChoice");
      menu.replaceChildren(
        ...devices.map(
          (d, i) => new Option(d.label || "Caméra " + (i + 1), d.deviceId),
        ),
      );
      menu.value = id || "";
      $("cameraLabel").hidden = devices.length < 2;
      const caps = track.getCapabilities?.() ?? {};
      if (caps.focusMode?.includes("continuous"))
        await track
          .applyConstraints({ advanced: [{ focusMode: "continuous" }] })
          .catch(() => {});
      if (!valid()) return;
      if (caps.zoom?.max > caps.zoom?.min) {
        const zoom = $("cameraZoom");
        Object.assign(zoom, {
          min: caps.zoom.min,
          max: caps.zoom.max,
          step: caps.zoom.step || 0.1,
          value: track.getSettings().zoom ?? caps.zoom.min,
        });
        zoom.oninput = () =>
          track
            .applyConstraints({ advanced: [{ zoom: Number(zoom.value) }] })
            .catch(() => {});
        $("zoomLabel").hidden = false;
      }
      const camera = (reader = new BrowserMultiFormatReader());
      $("video").hidden = false;
      await camera.decodeFromStream(stream, "video", (r) => {
        if (r && valid() && reader === camera) {
          $("code").value = r.getText();
          photo = "";
          lookup();
        }
      });
    } catch {
      if (version === token) {
        stop();
        feedback("Caméra indisponible. Saisis le code manuellement.");
      }
    }
  }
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
