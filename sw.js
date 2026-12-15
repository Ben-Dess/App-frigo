// Ne retenir que les fichiers statiques de cette application, sans paramètres.
const base = new URL("./", self.location.href);
const oldCache = "mon-frigo-" + base.pathname;
const cacheName = oldCache + "-static-v2";
self.addEventListener("activate", (event) =>
  event.waitUntil(caches.delete(oldCache)),
);
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== base.origin ||
    !url.pathname.startsWith(base.pathname) ||
    url.search ||
    request.headers.has("authorization")
  )
    return;
  const path = url.pathname.slice(base.pathname.length);
  if (
    !/^(?:index\.html|assets\/[\w.-]+\.(?:css|js|woff2|webp|svg)|icon(?:-192|-512)?\.(?:svg|png)|manifest\.webmanifest|fridge\.webp)?$/.test(
      path,
    )
  )
    return;
  event.respondWith(
    (async () => {
      try {
        const res = await fetch(request);
        if (
          res.ok &&
          !res.redirected &&
          !res.headers.get("Cache-Control")?.includes("no-store")
        ) {
          const copy = res.clone();
          await caches
            .open(cacheName)
            .then((cache) => cache.put(request, copy))
            .catch(() => {});
        }
        return res;
      } catch {
        return (await caches.match(request, { cacheName })) || Response.error();
      }
    })(),
  );
});
