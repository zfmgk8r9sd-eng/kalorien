// Bei jeder Änderung an der App VERSION erhöhen, dann laden die Handys die neue Fassung.
const VERSION = "2.7.0";
const CACHE = "app-" + VERSION;
const DATEIEN = [
  "/", "/app.css", "/manifest.webmanifest",
  "/js/app.js", "/js/util.js", "/js/logik.js", "/js/basis.js", "/js/db.js", "/js/scan.js", "/js/push.js", "/js/diagramm.js", "/js/rezept.js", "/js/ampel.js", "/js/liste.js", "/js/ics.js", "/js/teilen.js", "/js/server.js", "/js/koerper.js", "/js/vorrat.js", "/js/bewegung.js", "/js/tresor.js", "/js/siegel.js", "/js/lesen.js", "/js/haushalt.js", "/js/alkohol.js", "/js/zucker.js", "/js/kochen.js",
  "/vendor/zxing-reader.js", "/vendor/zxing_reader.wasm",
  "/icons/icon-180.png", "/icons/icon-192.png", "/icons/icon-512.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(DATEIEN.map((u) => new Request(u, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith("app-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const treffer = await c.match(u.pathname);
    return treffer || fetch(e.request);
  })());
});

const tag = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

// Die App legt nach jeder Änderung die fertige Zusammenfassung hier ab. So braucht der Push
// weder Internetdaten noch die Datenbank, und deine Einträge verlassen das Handy nicht.
self.addEventListener("push", (e) => {
  // Koch-Timer und Briefkasten: Text aus der Nachricht zeigen statt der Tagesbilanz
  let timer = null, art = "timer";
  try { const d = e.data?.json(); if (["timer", "post"].includes(d?.art)) { timer = d.notification; art = d.art; } } catch { /* keine Daten */ }
  if (!timer && e.notification?.title?.startsWith("Koch-Timer")) timer = e.notification;
  if (!timer && /^(Neuer Vorschlag|Claude möchte)/.test(e.notification?.title || "")) { timer = e.notification; art = "post"; }
  if (timer) return e.waitUntil(self.registration.showNotification(timer.title, { body: timer.body, icon: "/icons/icon-192.png", tag: art, lang: "de", data: { typ: art === "post" ? "post" : "kochen", url: art === "post" ? "/?ansicht=post" : "/?ansicht=kochen" } }));
  e.waitUntil((async () => {
    let titel = "Heute noch nichts eingetragen", text = "Magst du dein Essen von heute noch nachtragen?";
    try {
      const r = await (await caches.open("zusammenfassung")).match("/_zusammenfassung.json");
      const z = r && (await r.json())[tag()];
      if (z) { titel = z.titel; text = z.text; }
    } catch { titel = "Dein Tag in Zahlen"; text = "Tippe hier, um deine Zusammenfassung zu sehen."; }
    await self.registration.showNotification(titel, { body: text, icon: "/icons/icon-192.png", tag: "abend", lang: "de", data: { url: "/?ansicht=heute" } });
  })());
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const [c] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (c) { c.postMessage({ typ: e.notification.data?.typ || "heute" }); return c.focus(); }
    return self.clients.openWindow(e.notification.data?.url || "/?ansicht=heute");
  })());
});
