// Ne conserve que les ressources publiques. Les données nécessitent une session en ligne.
const base = new URL("./", self.location.href);
const cacheName = "mon-frigo-" + base.pathname;
self.addEventListener("fetch", (event) => {
  const r = event.request;
  const url = new URL(r.url);
  if (
    r.method !== "GET" ||
    url.origin !== base.origin ||
    !url.pathname.startsWith(base.pathname) ||
    !["document", "style", "script", "image"].includes(r.destination)
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      try {
        const response = await fetch(r);
        if (response.ok) await cache.put(r, response.clone());
        return response;
      } catch (err) {
        return (await cache.match(r)) || Response.error();
      }
    })(),
  );
});
