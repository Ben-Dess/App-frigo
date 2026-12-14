import "@fontsource-variable/manrope/index.css";
import { dashboard, draw, badge, foodIcon } from "./dashboard.js";
import { lockScreen } from "./lock.js";
import { currentVault } from "./vault.js";
import { localStore, readLocal, readImport } from "./local.js";
const sample = new URLSearchParams(location.search).has("demo");
const local =
  sample ||
  (import.meta.env.VITE_LOCAL_ONLY === "true" &&
    import.meta.env.VITE_DEMO !== "true" &&
    !import.meta.env.VITE_FIREBASE_CONFIG);
let store;
import { clean, days, meals } from "./model.js";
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
const dash = dashboard($, node, button, open, render);
if (local && !sample)
  $("logout").firstElementChild.dataset.lucide = "lock-keyhole";
draw();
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
  for (const b of document.querySelectorAll("nav button")) {
    const active = b.dataset.tab === id;
    b.setAttribute("aria-pressed", active);
    $(b.dataset.tab).hidden = !active;
    b.onclick = () => tab(b.dataset.tab);
  }
}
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
  for (const m of meals(stock, $("veggie").checked)) {
    if ($("rescue").checked && !m.urgent.length) continue;
    const a = node("article", "");
    a.append(
      node("strong", m.title),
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
    a.append(explanation);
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
  if (!$("ideas").children.length)
    $("ideas").append(node("p", "Aucune suggestion pour ce stock."));
  $("items").replaceChildren();
  for (const c of courses.sort(
    (a, b) => Number(a.done) - Number(b.done) || a.name.localeCompare(b.name),
  )) {
    const a = node("article", "");
    a.className = "row";
    a.append(
      button((c.done ? "☑ " : "☐ ") + c.name, () =>
        write(() => store.shopping(c.name, !c.done)),
      ),
      button("Retirer", () => write(() => store.shopping(c.name, false, true))),
    );
    if (c.done) {
      const pack = button("Ranger", () => open(null, false, c));
      pack.className = "pack";
      a.insertBefore(pack, a.lastChild);
    }
    $("items").append(a);
  }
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
$("cook").onclick = () => {
  $("rescue").checked = stock.some((p) => days(p) >= 0 && days(p) <= 3);
  tab("recipes");
  render();
};
for (const id of ["search", "veggie", "rescue"]) $(id).oninput = render;
function migration() {
  const key = "imported-" + auth.app.options.projectId;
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
        const [products, localCourses] = await readImport(password);
        for (const p of products) {
          if (token !== session) return;
          const { id, ...product } = p;
          await store.save(product, null, true);
        }
        for (const c of localCourses) {
          if (token !== session) return;
          await store.shopping(c.name, c.done, false, true);
        }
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
  document.querySelector("nav").hidden = true;
  $("sync").textContent = "";
  subscriptions.forEach((stop) => stop());
  subscriptions = [];
  stock = [];
  courses = [];
  $("editor").close();
  $("home").hidden = $("migration").hidden = true;
  $("search").value = "";
  $("rescue").checked = $("veggie").checked = false;
  $("migrate").onclick = null;
  $("importSecret").value = "";
  $("details").textContent = "";
  $("buy").reset();
  $("login").reset();
  render();
}
function connect(user, signOut) {
  reset();
  $("login").hidden = !!user;
  $("logout").hidden = !user;
  if (!user) return;
  msg("Vérification de l’accès…");
  const token = session;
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
          $("sync").textContent = "Connexion en attente";
          return;
        } else ready.add(path);
        if (path === "stock") stock = rows;
        else courses = rows;
        if (ready.size === 2) {
          if (!shown) {
            shown = true;
            msg("");
            tab("inventory");
            migration();
            $("home").hidden = false;
          }
          if (!cached) $("sync").textContent = "Stock partagé · synchronisé";
          render();
        }
      },
      fail,
    ),
  );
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
    const { onAuthStateChanged, signInWithEmailAndPassword, signOut } =
      await import("firebase/auth");
    store = await import("./db.js");
    auth = store.start();
    onAuthStateChanged(auth, (user) => connect(user, signOut));
    $("login").onsubmit = async (e) => {
      e.preventDefault();
      msg("Connexion…");
      try {
        await signInWithEmailAndPassword(
          auth,
          $("email").value.trim(),
          $("password").value,
        );
      } catch {
        msg("Connexion impossible. Vérifie tes identifiants et le réseau.");
      } finally {
        $("password").value = "";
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
