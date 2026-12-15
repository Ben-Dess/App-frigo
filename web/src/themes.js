import { changeKitchen, sparkle } from "./motion.js";
import famille from "./themes/famille.svg";
import chef from "./themes/chef.svg";
import tokyo from "./themes/tokyo.svg";
import diner from "./themes/diner.svg";
import pixel from "./themes/pixel.svg";

export const themes = [
  {
    id: "famille",
    name: "Cuisine de famille",
    icon: famille,
    enamel: 0xffe6c1,
    trim: 0xcac1b6,
    interior: 0xfff5dc,
  },
  {
    id: "chef",
    name: "Atelier du chef",
    icon: chef,
    enamel: 0x343135,
    trim: 0xfaad76,
    interior: 0xd8d4cd,
  },
  {
    id: "tokyo",
    name: "Tokyo Kitchen",
    icon: tokyo,
    enamel: 0xffacc1,
    trim: 0xf8ddd5,
    interior: 0xffeff2,
  },
  {
    id: "diner",
    name: "Diner rétro",
    icon: diner,
    enamel: 0x39ccca,
    trim: 0xd9e1eb,
    interior: 0xe9fffa,
  },
  {
    id: "pixel",
    name: "Pixel cuisine",
    icon: pixel,
    enamel: 0xad79ea,
    trim: 0x58ffdc,
    interior: 0xe0d5ff,
  },
];
export const currentTheme = () =>
  themes.find((t) => t.id === document.documentElement.dataset.theme) ??
  themes[0];

export function appearance($) {
  const panel = $("appearance");
  let key;
  function apply(theme) {
    document.documentElement.dataset.theme = theme.id;
    for (const img of document.querySelectorAll(".emblem"))
      img.src = theme.icon;
    for (const b of $("themeList").children)
      b.setAttribute("aria-pressed", b.dataset.theme === theme.id);
    document.querySelector('meta[name="theme-color"]').content =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--paper")
        .trim();
  }
  for (const theme of themes) {
    const button = document.createElement("button");
    button.dataset.theme = theme.id;
    const art = document.createElement("span");
    art.className = "kitchen";
    const label = document.createElement("strong");
    label.textContent = theme.name;
    button.append(art, label);
    button.onclick = () => {
      const changed = theme !== currentTheme();
      apply(theme);
      try {
        localStorage.setItem(key, theme.id);
        panel.close();
        if (changed) {
          changeKitchen();
          sparkle(theme.id);
        }
      } catch {
        $("themeNote").textContent =
          "Le navigateur empêche la mémorisation. Le thème reste actif pour cette session.";
      }
    };
    $("themeList").append(button);
  }
  for (const control of document.querySelectorAll("[data-appearance]")) {
    control.onclick = () => {
      panel.showModal();
      panel.querySelector('[aria-pressed="true"]').focus();
    };
  }
  $("closeTheme").onclick = () => panel.close();
  return function load(scope) {
    panel.close();
    key = "mon-frigo-theme-v1:" + scope;
    $("themeNote").textContent = scope.startsWith("user-")
      ? "Ton choix est enregistré pour ton compte sur cet appareil."
      : "Ton choix est enregistré dans ce navigateur.";
    let id;
    try {
      id = localStorage.getItem(key);
    } catch {
      /* Navigateur sans stockage local. */
    }
    apply(themes.find((t) => t.id === id) ?? themes[0]);
  };
}
