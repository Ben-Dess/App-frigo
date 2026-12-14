import { defineConfig, loadEnv } from "vite";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  const check = !!env.VITE_APP_CHECK_SITE_KEY;
  const cloud = env.VITE_LOCAL_ONLY !== "true" || !!env.VITE_FIREBASE_CONFIG;
  const { authDomain = "" } = JSON.parse(env.VITE_FIREBASE_CONFIG || "{}");
  const authFrame =
    cloud && /^[a-z0-9-]+\.firebaseapp\.com$/.test(authDomain)
      ? " https://" + authDomain
      : "";
  const recaptcha = check
    ? " https://www.google.com https://www.gstatic.com https://www.recaptcha.net"
    : "";
  const firebase = cloud
    ? " https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com" +
      (check
        ? " https://firebaseappcheck.googleapis.com https://content-firebaseappcheck.googleapis.com https://firebaseinstallations.googleapis.com"
        : "")
    : "";
  const policy = [
    "default-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "object-src 'none'",
    "script-src 'self'" +
      (authFrame ? " https://apis.google.com" : "") +
      recaptcha,
    "style-src 'self'" + (check ? " 'unsafe-inline'" : ""),
    "font-src 'self'",
    "img-src 'self' data: https://images.openfoodfacts.org" + recaptcha,
    "connect-src 'self' https://world.openfoodfacts.org" + firebase + recaptcha,
    "manifest-src 'self'",
    "worker-src 'self'",
    authFrame || recaptcha
      ? "frame-src" + authFrame + recaptcha
      : "frame-src 'none'",
  ].join("; ");
  return {
    root: "web",
    envDir: "..",
    base: "./",
    plugins: [
      {
        name: "security-policy",
        apply: "build",
        transformIndexHtml() {
          return [
            {
              tag: "meta",
              injectTo: "head-prepend",
              attrs: {
                "http-equiv": "Content-Security-Policy",
                content: policy,
              },
            },
          ];
        },
      },
    ],
    build: {
      assetsInlineLimit: 0,
      outDir: "../dist",
      emptyOutDir: true,
      chunkSizeWarningLimit: 650,
    },
  };
});
