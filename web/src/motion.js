// Ne jouer les retours visuels qu'après la mise à jour des données.
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
function play(element, frames, duration) {
  if (reduce.matches || !element?.getClientRects().length) return;
  element.animate(frames, { duration, easing: "cubic-bezier(.25,.7,.25,1)" });
}
export function pop(element) {
  play(
    element,
    [
      { transform: "scale(.8)" },
      { transform: "scale(1.17)" },
      { transform: "scale(1)" },
    ],
    320,
  );
}
export function changeKitchen() {
  play(
    document.querySelector(".brand img"),
    [
      { transform: "translateY(-9px) rotate(-17deg) scale(.6)" },
      { transform: "translateY(2px) rotate(9deg) scale(1.14)" },
      { transform: "none" },
    ],
    440,
  );
  const scene = document.querySelector(".hero .kitchen");
  play(
    scene,
    [
      { transform: "scale(1.07)", opacity: 0.75 },
      { transform: "scale(1)", opacity: 1 },
    ],
    410,
  );
}

// Une courte signature propre au décor, sans boucle ni minuteur permanent.
export function sparkle(theme) {
  const scene = document.querySelector(".hero .kitchen");
  if (reduce.matches || !scene.getClientRects().length) return;
  const symbol = {
    famille: "✦",
    chef: "✧",
    tokyo: "✿",
    diner: "♥",
    pixel: "✦",
  }[theme];
  for (let i = 0; i < 5; i++) {
    const spark = document.createElement("span");
    spark.className = "spark";
    spark.textContent = symbol;
    scene.append(spark);
    const angle = i * 1.35;
    const dx = Math.cos(angle) * 60;
    const dy = Math.sin(angle) * 40;
    const animation = spark.animate(
      [
        { transform: "scale(0)", opacity: 0 },
        {
          transform:
            "translate(" + dx * 0.55 + "px," + dy * 0.55 + "px) scale(1)",
          opacity: 1,
          offset: 0.46,
        },
        {
          transform:
            "translate(" +
            dx +
            "px," +
            (dy - 19) +
            "px) scale(.45) rotate(35deg)",
          opacity: 0,
        },
      ],
      {
        duration: 680,
        delay: 35 * i,
        easing: theme === "pixel" ? "steps(8)" : "ease-out",
        fill: "backwards",
      },
    );
    animation.onfinish = animation.oncancel = () => spark.remove();
  }
}
