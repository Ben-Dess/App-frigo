import {
  WebGLRenderer,
  MeshBasicMaterial,
  PlaneGeometry,
  TextureLoader,
  SRGBColorSpace,
  Scene,
  OrthographicCamera,
  Group,
  Mesh,
  MeshStandardMaterial,
  HemisphereLight,
  DirectionalLight,
  SphereGeometry,
  CylinderGeometry,
  TorusGeometry,
  Raycaster,
  Vector2,
  MathUtils,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { days } from "./model.js";

// La charnière est à droite. En coordonnées du meuble, la façade regarde vers +Z.
export const openAngle = MathUtils.degToRad(137);
export function poseDoor(door, openness) {
  door.rotation.y = MathUtils.clamp(openness, 0, 1) * openAngle;
}
export function fridge(container, select, toggle) {
  const renderer = new WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "low-power",
  });
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  container.append(canvas);
  const scene = new Scene(),
    camera = new OrthographicCamera(-3, 3, 3, -3, 0.1, 80);
  camera.position.set(0, 0, 20);
  const shell = new Group();
  scene.add(shell);
  const sky = new HemisphereLight(0xfffaff, 0xadc4ce, 1.96);
  const sun = new DirectionalLight(0xfff7e1, 2.4);
  sun.position.set(-5, 8, 7);
  const edge = new DirectionalLight(0xffffff, 1.3);
  edge.position.set(4, 3, -5);
  scene.add(sky, sun, edge);
  const materials = new Map();
  function part(parent, geo, color, x, y, z) {
    if (!materials.has(color))
      materials.set(
        color,
        new MeshStandardMaterial({
          color,
          roughness: 0.48,
          metalness: color === chrome ? 0.36 : 0,
        }),
      );
    const m = new Mesh(geo, materials.get(color));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  const box = (parent, color, x, y, z, w, h, d, r = 0.055) =>
    part(parent, new RoundedBoxGeometry(w, h, d, 2, r), color, x, y, z);
  function ball(g, c, x, y, z, s, h = s, d = s) {
    const m = part(g, new SphereGeometry(1, 20, 14), c, x, y, z);
    m.scale.set(s, h, d);
    return m;
  }
  const tube = (g, c, x, y, z, r, h, b = r) =>
    part(g, new CylinderGeometry(r, b, h, 24), c, x, y, z);
  const mint = 0x65c9af,
    foam = 0xedfff9,
    chrome = 0xc6d8d6,
    dark = 0x135147;
  for (const x of [-0.85, 0.85])
    for (const z of [-0.59, 0.59]) tube(shell, dark, x, -2.14, z, 0.13, 0.25);
  box(shell, mint, 0, 0, -0.8, 2.55, 4.23, 0.36, 0.17);
  for (const x of [-1.17, 1.17]) {
    box(shell, mint, x, 0, -0.025, 0.23, 4.18, 1.82, 0.11);
    box(shell, foam, x * 0.91, 0, 0.03, 0.095, 3.98, 1.66);
  }
  for (const y of [-2, 2]) box(shell, mint, 0, y, 0, 2.48, 0.24, 1.78, 0.11);
  box(shell, 0xc1ddd9, 0, 0, -0.615, 2.15, 3.96, 0.14);
  for (const y of [-1.84, -0.9, 0.04, 0.98, 1.88]) {
    box(shell, foam, 0, y, -0.07, 2.17, 0.094, 1.17);
    box(shell, 0x9bd6d0, 0, y, 0.51, 2.13, 0.098, 0.08);
  }
  box(shell, 0xfffee1, 0, 1.8, 0.22, 0.85, 0.07, 0.45);
  const door = new Group();
  shell.add(door);
  door.position.set(1.235, 0, 1.07);
  box(door, dark, -1.23, 0, 0, 2.39, 4.05, 0.08);
  box(door, mint, -1.235, 0, 0.2, 2.55, 4.22, 0.42, 0.18);
  box(door, foam, -1.23, 0, -0.07, 2.26, 3.92, 0.17, 0.08);
  for (const y of [-1.55, -0.35, 0.86]) {
    box(door, 0xb7e6dc, -1.24, y, -0.28, 1.98, 0.1, 0.31);
    box(door, 0xc9f1e7, -1.24, y + 0.12, -0.44, 1.98, 0.25, 0.08);
    for (const x of [-2.18, -0.3])
      box(door, foam, x, y + 0.13, -0.28, 0.1, 0.33, 0.32);
  }
  const sideHandle = new Group();
  door.add(sideHandle);
  for (const y of [0.24, 1.29])
    box(sideHandle, chrome, -2.18, y, 0.48, 0.14, 0.12, 0.25);
  box(sideHandle, chrome, -2.18, 0.76, 0.61, 0.16, 1.25, 0.17, 0.07);

  const doubleDoor = new Group();
  door.add(doubleDoor);
  box(doubleDoor, 0x151115, -1.23, 0.54, 0.42, 0.025, 3, 0.02);
  for (const x of [-1.4, -1.06])
    box(doubleDoor, chrome, x, 0.54, 0.53, 0.084, 1.98, 0.16);
  box(doubleDoor, 0x151115, -1.23, -0.95, 0.42, 2.4, 0.039, 0.022);
  const magnet = new Mesh(
    new PlaneGeometry(0.86, 0.86),
    new MeshBasicMaterial({ transparent: true }),
  );
  magnet.position.set(-0.65, 1.18, 0.43);
  door.add(magnet);
  const magnets = new Map();
  let selectedTheme;
  function style(theme) {
    if (!theme || theme === selectedTheme) return;
    selectedTheme = theme;
    materials.get(mint).color.setHex(theme.enamel);
    materials.get(foam).color.setHex(theme.interior);
    materials.get(chrome).color.setHex(theme.trim);
    for (const c of [0xb7e6dc, 0xc9f1e7, 0xc1ddd9, 0x9bd6d0]) {
      materials
        .get(c)
        .color.copy(materials.get(foam).color)
        .lerp(materials.get(mint).color, c === 0x9bd6d0 ? 0.7 : 0.32);
    }
    doubleDoor.visible = theme.id === "chef";
    sideHandle.visible = !doubleDoor.visible;
    if (!magnets.has(theme.icon)) {
      const map = new TextureLoader().load(theme.icon, paint);
      map.colorSpace = SRGBColorSpace;
      magnets.set(theme.icon, map);
    }
    magnet.material.map = magnets.get(theme.icon);
    magnet.material.needsUpdate = true;
  }
  const contents = new Group();
  shell.add(contents);
  let signature = "",
    isOpen = false,
    turn = 0,
    target = 0,
    openness = 0,
    previousFrame = 0,
    raf = 0;
  function food(p, i) {
    const g = new Group();
    contents.add(g);
    g.userData.product = p;
    g.position.set(
      ((i % 3) - 1) * 0.674,
      1.026 - Math.floor(i / 3) * 0.94,
      0.155,
    );
    const name = p.name.toLowerCase(),
      color = [0xfd8b3c, 0x307bd1, 0xfbc64c, 0xfd756c, 0x789dd4][i % 5];
    if (/courgette|concombre|carotte/.test(name)) {
      for (const x of [-0.115, 0.115]) {
        ball(
          g,
          /carotte/.test(name) ? 0xf88427 : 0x478736,
          x,
          0.296,
          0,
          0.107,
          0.296,
          0.107,
        ).rotation.z = x;
        ball(g, 0x71a348, x * 0.71, 0.585, 0, 0.063, 0.078, 0.064);
      }
    } else if (/œuf|oeuf/.test(name)) {
      box(g, 0xb7af8e, 0, 0.115, 0, 0.59, 0.22, 0.46);
      for (const x of [-0.13, 0.13])
        for (const z of [-0.1, 0.1])
          ball(g, 0xffe6c1, x, 0.266, z, 0.115, 0.159, 0.108);
    } else if (
      /lait|eau|jus|bière|limonade/.test(name) ||
      p.category === "Boissons"
    ) {
      tube(g, foam, 0, 0.26, 0, 0.18, 0.5);
      tube(g, foam, 0, 0.58, 0, 0.092, 0.16, 0.18);
      tube(g, color, 0, 0.71, 0, 0.103, 0.112);
      tube(g, color, 0, 0.288, 0, 0.184, 0.236);
    } else if (
      /pomme|tomate|orange|citron|salade/.test(name) ||
      p.category === "Fruits et légumes"
    ) {
      ball(
        g,
        /salade|vert|poire/.test(name)
          ? 0x80be3c
          : /orange|citron/.test(name)
            ? 0xffb225
            : 0xf65732,
        0,
        0.266,
        0,
        0.295,
        0.259,
      );
      ball(g, 0x388644, 0.086, 0.546, 0, 0.135, 0.064, 0.05).rotation.z = 0.57;
    } else if (/fromage|beurre|comté/.test(name)) {
      box(g, 0xffc749, 0, 0.18, 0, 0.56, 0.35, 0.49);
      for (const x of [-0.13, 0.11])
        ball(g, 0xf09329, x, 0.17 + x / 2, 0.244, 0.065, 0.065, 0.012);
    } else if (/yaourt|crème/.test(name) || p.category === "Frais") {
      tube(g, foam, 0, 0.22, 0, 0.255, 0.411, 0.19);
      tube(g, color, 0, 0.447, 0, 0.273, 0.06);
      tube(g, color, 0, 0.219, 0, 0.234, 0.138, 0.212);
    } else {
      box(g, color, 0, 0.32, 0, 0.486, 0.62, 0.47);
      box(g, 0xfff4da, 0, 0.334, 0.235, 0.355, 0.254, 0.026);
      box(g, 0xfff4da, 0, 0.64, 0, 0.475, 0.065, 0.454);
    }
    if (days(p) <= 3)
      part(
        g,
        new TorusGeometry(0.276, 0.026, 8, 24),
        0xff4728,
        0,
        0.04,
        0,
      ).rotation.x = Math.PI / 2;
  }
  function paint() {
    const w = container.clientWidth,
      h = container.clientHeight;
    if (!w || !h) return;

    const ratio = Math.min(window.devicePixelRatio, 2);
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    if (
      canvas.width !== Math.floor(w * ratio) ||
      canvas.height !== Math.floor(h * ratio)
    )
      renderer.setSize(w, h);

    const angleProgress = MathUtils.smoothstep(openness, 0, 1);
    const size = Math.max(5.25, ((3.83 + angleProgress * 1.77) * h) / w);
    camera.top = size / 2;
    camera.bottom = -size / 2;
    camera.right = (size * w) / h / 2;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    shell.rotation.set(0.16, -0.49 + angleProgress * 0.56 + turn, 0, "YXZ");
    shell.position.x = -angleProgress * 0.96;
    poseDoor(door, angleProgress);
    renderer.render(scene, camera);
  }
  function frame(now) {
    const step = previousFrame ? (now - previousFrame) / 540 : 0;
    previousFrame = now;
    openness +=
      Math.sign(target - openness) *
      Math.min(step, Math.abs(target - openness));
    paint();
    raf = openness !== target ? requestAnimationFrame(frame) : 0;
  }
  const resize = new ResizeObserver(paint);
  resize.observe(container);
  function disposeFood() {
    contents.traverse((m) => m.geometry?.dispose());
    contents.clear();
  }
  function update(products, opened, theme) {
    style(theme);
    const next = JSON.stringify(products);
    if (next !== signature) {
      disposeFood();
      products.forEach(food);
      signature = next;
    }
    isOpen = opened;
    target = opened ? 1 : 0;
    if (!opened) turn = 0;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches)
      openness = target;
    if (!raf) {
      previousFrame = 0;
      frame(performance.now());
    }
  }
  let drag = null;
  canvas.onpointerdown = (e) => {
    drag = { x: e.clientX, y: e.clientY, start: turn };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    turn = MathUtils.clamp(
      drag.start + (e.clientX - drag.x) / 150,
      -0.87,
      0.87,
    );
    paint();
  };
  canvas.onpointercancel = () => (drag = null);
  canvas.onpointerup = (e) => {
    if (!drag) return;
    const distance = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
    drag = null;
    if (distance > 6) return;
    if (!isOpen) return toggle();
    const rect = canvas.getBoundingClientRect(),
      ray = new Raycaster();
    ray.setFromCamera(
      new Vector2(
        (2 * (e.clientX - rect.left)) / rect.width - 1,
        1 - (2 * (e.clientY - rect.top)) / rect.height,
      ),
      camera,
    );
    const hit = ray.intersectObjects(contents.children, true)[0];
    if (hit) select(hit.object.parent.userData.product);
    else toggle();
  };
  return { update };
}
