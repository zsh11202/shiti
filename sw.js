const assets = [
  "./",
  "katex.min.js",
  "icons.js",
  "book.svg",
  "mhchem.min.js",
  "katex.min.css",
  "app.js",
  "app.webmanifest",
  "style.css",
  "index.html",
  "icon.png",
];
const prefix = "shiti:" + self.registration.scope,
  version = prefix + "free-v2-iphone-flat";
self.oninstall = (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((c) => c.addAll(assets))
      .then(() => self.skipWaiting()),
  );
self.onactivate = (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(prefix) && k !== version)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
self.onfetch = (e) => {
  if (
    e.request.method === "GET" &&
    e.request.url.startsWith(self.registration.scope)
  )
    e.respondWith(
      caches
        .open(version)
        .then(async (c) => (await c.match(e.request)) || fetch(e.request)),
    );
};
