import { pop } from "./motion.js";
import "@fontsource-variable/manrope/index.css";
import { dashboard, draw, badge, foodIcon } from "./dashboard.js";
import { lockScreen } from "./lock.js";
import { currentVault, downloadBackup, makeBackup } from "./vault.js";
import {
  localStore,
  readLocal,
  readImport,
  readBackupImport,
} from "./local.js";
const sample = new URLSearchParams(location.search).has("demo");
const local =
  sample ||
  (import.meta.env.VITE_LOCAL_ONLY === "true" &&
    import.meta.env.VITE_DEMO !== "true" &&
    !import.meta.env.VITE_FIREBASE_CONFIG);
let store, firebaseStore;
import { appearance } from "./themes.js";
import { clean, days, meals, hash } from "./model.js";
import { editor } from "./scanner.js";

const $ = (id) => document.getElementById(id);
const node = (tag, text) =>
  Object.assign(document.createElement(tag), { textContent: text });
function button(label, fn) {
  const b = node("button", label);
  b.onclick = fn;
  b.className = "light";
  return b;
}
let auth,
  stock = [],
  courses = [],
  subscriptions = [],
  pending = false,
  session = 0;
const msg = (text) => ($("msg").textContent = text);
async function write(fn) {
  if (pending) return;
  const token = session;
  pending = true;
  const status = $("editor").open ? $("feedback") : $("msg");
  status.textContent = "Enregistrement…";
  try {
    if (!local && !navigator.onLine) throw Error();
    await fn();
    if (token === session) status.textContent = "";
  } catch (e) {
    status.textContent =
      e.message === "conflict"
        ? "Lot déjà présent ou modifié. Vérifie le stock puis réessaie."
        : "Enregistrement impossible. Vérifie la connexion et les valeurs puis réessaie.";
  } finally {
    pending = false;
  }
}
const open = editor(
  $,
  () => stock,
  write,
  () => store,
);
const loadTheme = appearance($);
loadTheme(sample ? "demo" : local ? "local" : "guest");
const dash = dashboard($, node, button, open, render);
if (local && !sample)
  $("logout").firstElementChild.dataset.lucide = "lock-keyhole";
draw();
$("quickScan").onclick = () => {
  open();
  $("scan").click();
};
$("add").onclick = () => open();
$("remove").onclick = () => open(null, true);
function tab(id) {
  $("pageTitle").textContent = {
    inventory: "Mon stock",
    shopping: "Mes courses",
    recipes: "Idées de repas",
  }[id];
  document.querySelector("nav").hidden = false;
  window.scrollTo(0, 0);
  for (const b of document.querySelectorAll("nav [data-tab]")) {
    const active = b.dataset.tab === id;
    b.setAttribute("aria-pressed", active);
    $(b.dataset.tab).hidden = !active;
    b.onclick = () => tab(b.dataset.tab);
  }
}
let quantities = new Map(),
  bought = new Set();
function render() {
  stock.sort((a, b) => days(a) - days(b) || a.name.localeCompare(b.name));
  dash.update(stock, courses);
  const q = clean($("search").value);
  const list = $("list");
  list.replaceChildren();
  for (const p of stock.filter(
    (p) =>
      dash.match(p) &&
      clean([p.name, p.zone, p.category, p.code].join(" ")).includes(q),
  )) {
    const a = node("article", "");
    const adjust = (delta) => write(() => store.change(p, delta));
    const info = button("", () => open(p));
    info.className = "info";
    const text = node("div", "");
    text.append(
      node("strong", p.name),
      node(
        "small",
        [
          p.zone,
          p.category === "Autre" ? "" : p.category,
          p.date ? p.date.split("-").reverse().join("/") : "",
        ]
          .filter(Boolean)
          .join(" · "),
      ),
    );
    info.append(foodIcon(p), text);
    const step = node("div", "");
    step.className = "step";
    step.append(
      button("−", () => adjust(-1)),
      node("b", p.qty),
      button("+", () => adjust(1)),
    );
    if (quantities.has(p.id) && quantities.get(p.id) !== p.qty)
      step.classList.add("changed");
    const actions = node("div", "");
    actions.className = "mini";
    function control(icon, label, fn) {
      const b = button("", fn);
      b.title = label;
      b.setAttribute("aria-label", label);
      const i = node("i", "");
      i.dataset.lucide = icon;
      b.append(i);
      return b;
    }
    actions.append(
      control("shopping-cart", "Ajouter aux courses", () =>
        write(() => store.shopping(p.name)),
      ),
      control("pencil", "Modifier", () => open(p)),
      control("trash-2", "Supprimer", () => {
        if (confirm("Supprimer ce lot ?")) adjust(0);
      }),
    );
    a.append(info, badge(p, node), step, actions);
    list.append(a);
  }
  for (const count of list.querySelectorAll(".changed b")) pop(count);
  quantities = new Map(stock.map((p) => [p.id, p.qty]));
  $("numLots").textContent = list.children.length;
  if (!list.children.length) {
    const empty = node("div", "");
    empty.className = "clear card";
    const i = node("i", "");
    i.dataset.lucide = "package-open";
    empty.append(
      i,
      node("strong", stock.length ? "Aucun résultat" : "Ton stock est vide"),
      node(
        "small",
        stock.length
          ? "Essaie une autre recherche."
          : "Scanne un code-barres ou ajoute ton premier produit.",
      ),
    );
    if (!stock.length) {
      empty.append(button("Ajouter un produit", () => open()));
      if (local && !sample) {
        const demo = node("a", "Explorer un stock d’exemple");
        demo.href = "?demo";
        empty.append(demo);
      }
    }
    list.append(empty);
  }
  $("ideas").replaceChildren();
  const normalize = (t) =>
    clean(t).normalize("NFD").replace(/\p{M}/gu, "").replaceAll("œ", "oe");
  const query = normalize($("recipeQuery").value);
  for (const m of meals(stock, $("veggie").checked, $("vegan").checked, true)) {
    if (!normalize(m.title + " " + m.portions).includes(query)) continue;
    if ($("rescue").checked && !m.urgent.length) continue;
    const a = node("article", "");
    a.append(
      node("strong", m.title),
      node("small", m.time + " min · " + m.diet),
      node(
        "p",
        m.missing.length
          ? "À prévoir · " +
              m.missing.map((k) => k.replaceAll("|", " ou ")).join(", ")
          : "Ingrédients principaux disponibles",
      ),
    );
    const explanation = node("small", m.method);
    if (m.urgent.length) {
      const tip = node(
        "span",
        "À utiliser en priorité · " + m.urgent.join(", "),
      );
      tip.className = "priority";
      a.append(tip);
    }
    a.append(node("div", m.portions), explanation);
    for (const ingredient of m.missing) {
      const exists = courses.some(
        (c) => clean(c.name) === clean(ingredient) && !c.done,
      );
      const add = button(
        exists
          ? "✓ " + ingredient + " sur la liste"
          : "+ " + ingredient + " aux courses",
        () => write(() => store.shopping(ingredient)),
      );
      add.disabled = exists;
      a.append(add);
    }
    $("ideas").append(a);
  }
  $("matches").textContent =
    $("ideas").children.length +
    ($("ideas").children.length === 1 ? " recette" : " recettes");
  $("mealTitle").textContent =
    $("ideas").querySelector("article strong")?.textContent ?? "";
  $("tonight").hidden = !$("mealTitle").textContent;
  if (!$("ideas").children.length)
    $("ideas").append(
      node("p", "Aucun résultat. Essaie de retirer un filtre."),
    );
  $("items").replaceChildren();
  for (const c of courses.sort(
    (a, b) => Number(a.done) - Number(b.done) || a.name.localeCompare(b.name),
  )) {
    const a = node("article", "");
    a.className = "row";
    const check = button("", () =>
      write(() => store.shopping(c.name, !c.done)),
    );
    const tick = node("span", c.done ? "✓" : "");
    tick.className = "tick";
    tick.setAttribute("aria-hidden", "true");
    check.setAttribute("aria-pressed", c.done);
    check.append(tick, node("span", c.name));
    a.append(
      check,
      button("Retirer", () => write(() => store.shopping(c.name, false, true))),
    );
    if (c.done) {
      const pack = button("Ranger", () => open(null, false, c));
      pack.className = "pack";
      a.insertBefore(pack, a.lastChild);
    }
    $("items").append(a);
    if (c.done && !bought.has(c.name)) pop(tick);
  }
  bought = new Set(courses.filter((c) => c.done).map((c) => c.name));
  draw();
  if (!courses.length) $("items").append(node("p", "Liste vide"));
}
$("buy").onsubmit = (e) => {
  e.preventDefault();
  const name = $("item").value.trim();
  if (name)
    write(async () => {
      await store.shopping(name);
      $("buy").reset();
    });
};
$("tonight").onclick = () => tab("recipes");
$("cook").onclick = () => {
  $("rescue").checked = stock.some((p) => days(p) >= 0 && days(p) <= 3);
  tab("recipes");
  render();
};
for (const id of ["search", "veggie", "vegan", "recipeQuery", "rescue"])
  $(id).oninput = render;
async function importRows([products, localCourses], token) {
  for (const { id, ...product } of products) {
    if (token !== session) return false;
    await store.save(product, null, true);
  }
  for (const { name, done } of localCourses) {
    if (token !== session) return false;
    await store.shopping(name, done, false, true);
  }
  return token === session;
}
function enableBackupImport() {
  $("backupImport").hidden = false;
  $("cloudRestore").onsubmit = (event) => {
    event.preventDefault();
    write(async () => {
      const token = session;
      const status = $("cloudBackupStatus");
      const secret = $("cloudBackupSecret").value;
      const file = $("cloudBackupFile").files[0];
      status.textContent = "";
      let data;
      try {
        data = await readBackupImport(secret, file);
      } catch {
        if (token === session)
          status.textContent =
            "Sauvegarde illisible. Vérifie le fichier et sa phrase secrète.";
        return;
      } finally {
        if (token === session) $("cloudBackupSecret").value = "";
      }
      if (await importRows(data, token)) {
        $("cloudRestore").reset();
        status.textContent = "Sauvegarde importée dans le stock partagé.";
      }
    });
  };
}
function enableBackupExport() {
  $("backupExport").hidden = false;
  $("cloudExport").onsubmit = async (event) => {
    event.preventDefault();
    const token = session;
    const field = $("cloudExportSecret");
    const status = $("cloudExportStatus");
    const submit = $("cloudExport").querySelector("button");
    const secret = field.value;
    if (secret.trim().length < 12) {
      status.textContent =
        "Choisis une phrase secrète de 12 caractères minimum.";
      return;
    }
    field.value = "";
    submit.disabled = true;
    status.textContent = "Chiffrement de la sauvegarde…";
    try {
      const payload = await makeBackup(secret, [stock, courses]);
      if (token !== session) return;
      downloadBackup(payload);
      status.textContent =
        "Sauvegarde téléchargée. Conserve sa phrase secrète séparément.";
    } catch {
      if (token === session)
        status.textContent = "Sauvegarde impossible. Réessaie.";
    } finally {
      if (token === session) submit.disabled = false;
    }
  };
}
function migration(householdId) {
  const key = "imported-" + auth.app.options.projectId + "-" + householdId;
  try {
    const locked = currentVault() !== null;
    if (
      localStorage.getItem(key) ||
      (!locked && !readLocal().some((rows) => rows.length))
    )
      return;
    $("importLabel").hidden = !locked;
    $("details").textContent =
      "Pour un même produit, emplacement et date, seule la plus grande quantité sera conservée au premier import. Vérifie ensuite les quantités. La copie locale sera conservée.";
    $("migration").hidden = false;
    $("migrate").onclick = () =>
      write(async () => {
        const token = session;
        const password = $("importSecret").value;
        $("importSecret").value = "";
        if (!(await importRows(await readImport(password), token))) return;
        localStorage.setItem(key, "1");
        $("migration").hidden = true;
      });
  } catch {
    msg("Ancien stock illisible. La copie locale reste intacte.");
  }
}
function reset() {
  session++;
  dash.reset();
  loadTheme("guest");
  document.querySelector("nav").hidden = true;
  $("sync").textContent = "";
  subscriptions.forEach((stop) => stop());
  subscriptions = [];
  stock = [];
  courses = [];
  $("editor").close();
  $("home").hidden = $("migration").hidden = true;
  $("search").value = "";
  $("recipeQuery").value = "";
  $("rescue").checked = $("vegan").checked = $("veggie").checked = false;
  $("migrate").onclick = null;
  $("backupImport").hidden = true;
  $("backupImport").open = false;
  $("cloudRestore").onsubmit = null;
  $("cloudRestore").reset();
  $("cloudBackupStatus").textContent = "";
  $("backupExport").hidden = true;
  $("backupExport").open = false;
  $("cloudExport").onsubmit = null;
  $("cloudExport").reset();
  $("cloudExport").querySelector("button").disabled = false;
  $("cloudExportStatus").textContent = "";
  $("importSecret").value = "";
  $("details").textContent = "";
  $("buy").reset();
  $("householdSetup").hidden = true;
  $("joinHousehold").reset();
  $("joinHousehold").onsubmit = null;
  $("createHousehold").onclick = null;
  $("sharing").hidden = true;
  $("sharing").open = false;
  $("sharingStatus").textContent = "";
  $("inviteCode").value = "";
  $("createInvite").onclick =
    $("copyInvite").onclick =
    $("removeGuest").onclick =
      null;
  render();
}
async function connect(user, signOut) {
  reset();
  $("login").hidden = !!user;
  $("logout").hidden = !user;
  if (!user) return;
  msg("Vérification de l’accès…");
  const token = session;
  let household;
  try {
    const scope = await hash(user.uid);
    if (token !== session) return;
    loadTheme("user-" + scope);
    household = await firebaseStore.findHousehold(user.uid, user.email);
  } catch (error) {
    if (token === session)
      msg(
        error.message === "not-authorized" || error.code === "permission-denied"
          ? "Cette adresse e-mail n’est pas autorisée à utiliser Mon Frigo. Demande à la personne qui t’a invité de l’ajouter."
          : "Impossible de retrouver ton frigo. Vérifie la connexion puis recharge la page.",
      );
    return;
  }
  if (token !== session) return;
  if (!household) {
    msg("");
    $("householdSetup").hidden = false;
    let choosing = false;
    const choose = async (action, failure) => {
      if (choosing) return;
      choosing = true;
      msg("Connexion au frigo…");
      try {
        await action();
        if (token === session) await connect(user, signOut);
      } catch {
        if (token === session) msg(failure);
      } finally {
        choosing = false;
      }
    };
    $("createHousehold").onclick = () =>
      choose(
        () => firebaseStore.createHousehold(user.uid),
        "Impossible de créer le frigo. Vérifie la connexion puis recharge la page.",
      );
    $("joinHousehold").onsubmit = (event) => {
      event.preventDefault();
      const code = $("inviteInput").value;
      choose(
        () => firebaseStore.joinHousehold(user.uid, code),
        "Invitation invalide, utilisée ou expirée. Vérifie le code et la connexion.",
      );
    };
    return;
  }
  store = firebaseStore.inventoryStore(household.id);
  const ready = new Set();
  let shown = false;
  function fail(e) {
    if (token !== session) return;
    reset();
    msg(
      e.code === "permission-denied"
        ? "Accès refusé. Vérifie les comptes autorisés et les règles."
        : "Synchronisation interrompue. Recharge la page.",
    );
    if (e.code === "permission-denied") signOut(auth);
  }
  subscriptions = ["stock", "courses"].map((path) =>
    store.watch(
      path,
      (rows, cached) => {
        if (token !== session) return;
        if (cached) {
          ready.delete(path);
          $("sync").textContent = navigator.onLine
            ? "Connexion en attente"
            : "Hors ligne · lecture seule";
          return;
        }
        ready.add(path);
        if (path === "stock") stock = rows;
        else courses = rows;
        if (ready.size === 2) {
          if (!shown) {
            shown = true;
            msg("");
            tab("inventory");
            migration(household.id);
            enableBackupImport();
            enableBackupExport();
            $("home").hidden = false;
          }
          $("sync").textContent = "Stock partagé · synchronisé";
        }
        if (shown) render();
      },
      fail,
    ),
  );
  if (household.owner) {
    $("sharing").hidden = false;
    subscriptions.push(
      firebaseStore.watchHousehold(
        user.uid,
        (state) => {
          if (token !== session || !state) return;
          $("sharingStatus").textContent = state.guestUid
            ? "Ton frigo est partagé avec un membre."
            : "Envoie le code à la personne que tu veux inviter. Il est valable 23 heures et utilisable une seule fois.";
          $("inviteCode").value = state.inviteCode || "";
          $("inviteLabel").hidden = $("copyInvite").hidden = !state.inviteCode;
          $("createInvite").hidden = !!state.guestUid;
          $("createInvite").textContent = state.inviteCode
            ? "Générer un nouveau code"
            : "Générer un code";
          $("removeGuest").hidden = !state.guestUid;
        },
        fail,
      ),
    );
    $("createInvite").onclick = () =>
      write(() => firebaseStore.createInvitation(user.uid));
    $("copyInvite").onclick = async () => {
      try {
        await navigator.clipboard.writeText($("inviteCode").value);
        if (token === session) $("sharingStatus").textContent = "Code copié.";
      } catch {
        if (token === session) $("inviteCode").select();
      }
    };
    $("removeGuest").onclick = () => {
      if (confirm("Retirer l’accès de l’autre membre à ce frigo ?"))
        write(() => firebaseStore.removeGuest(user.uid));
    };
  }
}
window.addEventListener("offline", () => {
  if (local) return;
  $("sync").textContent = "Hors ligne · lecture seule";
  if ($("home").hidden) msg("Connexion nécessaire");
});
window.addEventListener("pageshow", render);
if (self !== top) {
  document.body.replaceChildren();
  throw Error("Ouverture directe requise");
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) render();
});
async function boot() {
  try {
    if (local) {
      $("sample").hidden = !sample;
      $("sync").textContent = sample ? "Exemple" : "Sur cet appareil";
      const begin = (vault) => {
        store = localStore(vault, (items, buy) => {
          stock = items;
          courses = buy;
          $("home").hidden = false;
          if (document.querySelector("nav").hidden) tab("inventory");
          render();
        });
      };
      if (sample) begin(null);
      else lockScreen($, begin);
      return;
    }
    const { onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut } =
      await import("firebase/auth");
    firebaseStore = await import("./db.js");
    auth = firebaseStore.start();
    onAuthStateChanged(auth, (user) => connect(user, signOut));
    $("googleLogin").onclick = async () => {
      const button = $("googleLogin");
      button.disabled = true;
      msg("Connexion…");
      try {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        await signInWithPopup(auth, provider);
      } catch (error) {
        msg(
          error.code === "auth/popup-blocked"
            ? "Autorise les fenêtres de connexion pour ce site, puis réessaie."
            : "Connexion Google interrompue. Réessaie depuis ton navigateur.",
        );
      } finally {
        button.disabled = false;
      }
    };
    $("logout").onclick = async () => {
      reset();
      await signOut(auth);
      msg("Déconnexion réussie.");
    };
  } catch {
    msg(
      local
        ? "Stockage local inaccessible ou données invalides. Tes données restent intactes."
        : "Configuration Firebase indisponible. Recharge la page.",
    );
  }
}
boot();
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js").catch(() => {});
