import { pop } from "./motion.js";
import { currentTheme } from "./themes.js";
import { days } from "./model.js";
import {
  createIcons,
  Palette,
  ShieldCheck,
  Download,
  LockKeyhole,
  LayoutDashboard,
  ShoppingBasket,
  ChefHat,
  Search,
  Plus,
  Clock3,
  ArrowRight,
  ScanLine,
  Box,
  LogOut,
  ChevronLeft,
  ChevronRight,
  X,
  Refrigerator,
  Snowflake,
  Archive,
  Trash2,
  Pencil,
  ShoppingCart,
  Check,
  Minus,
  Leaf,
  PackageOpen,
} from "lucide";
const icons = {
  Palette,
  ShieldCheck,
  Download,
  LockKeyhole,
  LayoutDashboard,
  ShoppingBasket,
  ChefHat,
  Search,
  Plus,
  Clock3,
  ArrowRight,
  ScanLine,
  Box,
  LogOut,
  ChevronLeft,
  ChevronRight,
  X,
  Refrigerator,
  Snowflake,
  Archive,
  Trash2,
  Pencil,
  ShoppingCart,
  Check,
  Minus,
  Leaf,
  PackageOpen,
};
export const draw = () =>
  createIcons({ icons, attrs: { "stroke-width": 1.9 } });
const zones = ["Frigo", "Congélateur", "Placard"];
const zoneIcons = ["refrigerator", "snowflake", "archive"];
export function foodIcon(p) {
  const el = document.createElement("span");
  el.className = "food";
  const symbols = [
    [/lait|crème/i, "🥛"],
    [/beurre/i, "🧈"],
    [/fromage|comté|emmental/i, "🧀"],
    [/[œo]eu?f|œuf/i, "🥚"],
    [/poulet/i, "🍗"],
    [/viande|steak/i, "🥩"],
    [/carotte/i, "🥕"],
    [/tomate/i, "🍅"],
    [/concombre|courgette/i, "🥒"],
    [/citron/i, "🍋"],
    [/salade/i, "🥬"],
    [/orange/i, "🍊"],
    [/pomme/i, "🍎"],
    [/banane/i, "🍌"],
    [/pain/i, "🥖"],
    [/riz/i, "🍚"],
    [/p[âa]te/i, "🍝"],
    [/saumon|poisson/i, "🐟"],
    [/yaourt/i, "🥣"],
    [/fraise/i, "🍓"],
    [/jus/i, "🧃"],
  ];
  el.textContent =
    symbols.find(([r]) => r.test(p.name))?.[1] ||
    {
      "Fruits et légumes": "🥦",
      Frais: "🥛",
      "Viande et poisson": "🥩",
      Épicerie: "🥫",
      Boissons: "🧃",
    }[p.category] ||
    "🛒";
  if (p.photo) {
    const img = new Image();
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    img.onload = () => el.replaceChildren(img);
    img.src = p.photo;
  }
  return el;
}
export function badge(p, node) {
  const d = days(p);
  const el = node(
    "span",
    d < 0
      ? "Dépassée"
      : d === 0
        ? "Aujourd’hui"
        : d === 1
          ? "Demain"
          : d <= 3
            ? "Dans " + d + " j"
            : p.date
              ? p.date.split("-").reverse().join("/")
              : "Sans date",
  );
  el.className = "badge " + (d <= 0 ? "red" : d <= 3 ? "orange" : "");
  return el;
}
export function dashboard($, node, button, edit, render) {
  const filters = ["Tout", ...zones, "À surveiller"];
  let selected = 0,
    frigo = [],
    model = null,
    offset = 0,
    opened = true,
    loading = false;
  const box = $("model"),
    viewer = $("viewer");
  const select = (p) => {
    viewer.close();
    edit(p);
  };
  function update3d() {
    const expanded = viewer.open;
    if (!expanded) return;
    const products = frigo.slice(offset, offset + 12);
    if (model) model.update(products, opened, currentTheme());
    else if (!loading && !box.classList.contains("fallback")) {
      loading = true;
      import("./fridge.js")
        .then(({ fridge }) => {
          model = fridge(box, select, () => expandedView());
          if (viewer.open)
            model.update(
              frigo.slice(offset, offset + 12),
              opened,
              currentTheme(),
            );
        })
        .catch(() => {
          box.replaceChildren();
          box.classList.add("kitchen", "fallback");
          $("hint").textContent =
            "3D indisponible sur cet appareil. Sélectionne un produit ci-dessous.";
          $("door").hidden = true;
          $("expand").lastChild.textContent = "Voir le frigo";
        })
        .finally(() => {
          loading = false;
        });
    }
    $("door").textContent = opened ? "Fermer la porte" : "Ouvrir la porte";
    $("previous").disabled = offset === 0;
    $("next").disabled = offset + 12 >= frigo.length;
    $("page").textContent = products.length
      ? "Lots " +
        (offset + 1) +
        " à " +
        (offset + products.length) +
        " sur " +
        frigo.length +
        " · par date de péremption"
      : "Le frigo est vide.";
    $("shelves").replaceChildren(
      ...products.map((p) => button(p.name + " × " + p.qty, () => select(p))),
    );
  }
  function expandedView() {
    if (viewer.open) {
      opened = !opened;
    } else {
      viewer.showModal();
      opened = true;
    }
    update3d();
  }
  $("expand").onclick = expandedView;
  $("door").onclick = expandedView;
  $("close3d").onclick = () => viewer.close();
  viewer.onclose = () => {
    offset = 0;
    model?.update([], false);
    $("shelves").replaceChildren();
    update3d();
  };
  $("previous").onclick = () => {
    offset -= 12;
    update3d();
  };
  $("next").onclick = () => {
    offset += 12;
    update3d();
  };
  function filter(i, scroll) {
    selected = i;
    if (scroll) $("search").value = "";
    render();
    if (scroll)
      document.querySelector(".tools").scrollIntoView({ block: "start" });
  }
  $("filterDate").onclick = () => filter(4, true);
  return {
    reset() {
      selected = 0;
      viewer.close();
    },
    match: (p) =>
      !selected ||
      (selected >= 5
        ? days(p) === selected - 5
        : selected === 4
          ? days(p) <= 3
          : p.zone === zones[selected - 1]),
    update(stock, courses) {
      $("today").textContent = new Date().toLocaleDateString("fr-FR", {
        weekday: "long",
        day: "numeric",
        month: "long",
      });
      const sum = (a) => a.reduce((s, p) => s + p.qty, 0);
      const total = sum(stock);
      const changed = $("count").textContent !== String(total);
      $("count").textContent = total;
      if (changed) pop($("count"));
      $("count").classList.toggle("large", total >= 100);
      $("units").textContent = total > 1 ? "articles" : "article";

      $("zones").replaceChildren(
        ...zones.map((zone, i) => {
          const n = sum(stock.filter((p) => p.zone === zone));
          const bar = $("distribution").children[i] ?? node("span", "");
          bar.className = "zone" + i;
          bar.style.width = (total ? (100 * n) / total : 0) + "%";
          if (!bar.isConnected) $("distribution").append(bar);
          const btn = button("", () => filter(i + 1, true));
          const icon = node("i", "");
          icon.dataset.lucide = zoneIcons[i];
          btn.append(icon, node("span", zone), node("b", n));
          return btn;
        }),
      );
      $("filters").replaceChildren(
        ...filters.map((name, i) => {
          const btn = button(name, () => filter(i, false));
          btn.setAttribute("aria-pressed", selected === i);
          return btn;
        }),
      );
      const week = Array.from({ length: 7 }, () => 0);
      for (const p of stock) {
        const d = days(p);
        if (d >= 0 && d < 7) week[d] += p.qty;
      }
      const totalWeek = week.reduce((a, b) => a + b, 0);
      $("week").hidden = !totalWeek;
      $("weekSummary").textContent =
        totalWeek +
        " article" +
        (totalWeek > 1 ? "s" : "") +
        " à surveiller cette semaine";
      const peak = Math.max(1, ...week);
      $("calendar").replaceChildren(
        ...week.map((qty, i) => {
          const date = new Date();
          date.setDate(date.getDate() + i);
          const label = date
            .toLocaleDateString("fr-FR", { weekday: "short" })
            .replace(".", "");
          const btn = button("", () =>
            filter(selected === 5 + i ? 0 : 5 + i, true),
          );
          btn.disabled = !qty;
          btn.setAttribute("aria-pressed", selected === 5 + i);
          btn.setAttribute(
            "aria-label",
            date.toLocaleDateString("fr-FR", {
              weekday: "long",
              day: "numeric",
              month: "long",
            }) +
              ", " +
              qty +
              " articles",
          );
          const bar = node("span", "");
          bar.style.height = Math.round((qty / peak) * 30 + 3) + "px";
          btn.append(
            node("b", qty || "–"),
            bar,
            node("small", label + " " + date.getDate()),
          );
          return btn;
        }),
      );
      if (selected >= 5) {
        const date = new Date();
        date.setDate(date.getDate() + selected - 5);
        const clear = button(
          date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) +
            " ×",
          () => filter(0, false),
        );
        clear.setAttribute("aria-pressed", true);
        $("filters").prepend(clear);
      }
      const soon = stock.filter((p) => days(p) <= 3);
      $("urgent").textContent = soon.length;
      $("filterDate").hidden = !soon.length;
      $("expiring").replaceChildren(
        ...soon.slice(0, 3).map((p) => {
          const b = button("", () => edit(p));
          b.append(foodIcon(p), node("strong", p.name), badge(p, node));
          return b;
        }),
      );
      if (!soon.length) {
        const el = node("div", "");
        el.className = "clear";
        const icon = node("i", "");
        icon.dataset.lucide = "leaf";
        el.append(
          icon,
          node("strong", stock.length ? "Aucune urgence" : "Rien à surveiller"),
          node(
            "small",
            "Les dates dépassées ou à trois jours et moins apparaîtront ici.",
          ),
        );
        $("expiring").append(el);
      }
      const remaining = courses.filter((c) => !c.done).length;
      const newTask = remaining > Number($("todo").textContent);
      $("todo").textContent = remaining || "";
      if (newTask) pop($("todo"));
      $("checked").max = courses.length || 1;
      $("checked").value = courses.length - remaining;
      $("progress").textContent =
        remaining + " à acheter sur " + courses.length;
      frigo = stock.filter((p) => p.zone === "Frigo");
      if (offset >= frigo.length) offset = 0;
      if (viewer.open) update3d();
    },
  };
}
