// GitHub Pages publie la racine de main. Ne recopier que le résultat du build.
import {
  cpSync,
  existsSync,
  readFileSync,
  readdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { build, loadEnv } from "vite";
const env = loadEnv("production", process.cwd());
if (process.argv.includes("--local")) {
  if (env.VITE_FIREBASE_CONFIG)
    throw Error("Configuration Firebase présente. Publication locale annulée.");
  process.env.VITE_LOCAL_ONLY = "true";
} else {
  const { projectId, appId, apiKey } = JSON.parse(
    env.VITE_FIREBASE_CONFIG || "{}",
  );
  if (!projectId || !appId || !apiKey || projectId === "PROJECT_ID")
    throw Error("Définir VITE_FIREBASE_CONFIG avant publication.");
}
await build();
const previous = existsSync(".pages-files")
  ? readFileSync(".pages-files", "utf8").trim().split(/\r?\n/)
  : [];
const assets = readdirSync("dist/assets");
for (const name of previous) {
  if (
    /^[\w.-]+\.(js|css|woff2|png|svg|webp)$/.test(name) &&
    !assets.includes(name) &&
    existsSync("assets/" + name)
  )
    unlinkSync("assets/" + name);
}
for (const name of readdirSync("dist"))
  cpSync("dist/" + name, name, { recursive: true });
writeFileSync(".pages-files", assets.join("\n") + "\n");
