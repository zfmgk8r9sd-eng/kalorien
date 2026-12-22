// Kleine Hülle um IndexedDB. Alles bleibt auf dem Gerät.
export const STORES = ["eintraege", "tage", "produkte", "rezepte", "plan", "liste", "vorrat", "vorlagen", "belege", "kv"];
const KEY = { eintraege: "id", tage: "datum", produkte: "code", rezepte: "id", plan: "id", liste: "id", vorrat: "id", vorlagen: "id", belege: "id", kv: "k" };
let db;
export function oeffnen() {
  return new Promise((ok, nein) => {
    const r = indexedDB.open("kalorien", 5);
    r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: KEY[s] }); };
    r.onsuccess = () => { db = r.result; db.onversionchange = () => db.close(); ok(); };
    r.onerror = () => nein(r.error);
  });
}
const anfrage = (r) => new Promise((ok, nein) => { r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); });
export const alle = (s) => anfrage(db.transaction(s).objectStore(s).getAll());
export const kv = async (k) => (await anfrage(db.transaction("kv").objectStore("kv").get(k)))?.v;

// Mehrere Änderungen in einer Transaktion: entweder klappt alles oder nichts.
export function schreiben(aenderungen) {
  return new Promise((ok, nein) => {
    const t = db.transaction(STORES, "readwrite");
    for (const [store, art, wert] of aenderungen) {
      const s = t.objectStore(store);
      if (art === "put") s.put(wert); else if (art === "del") s.delete(wert); else if (art === "leeren") s.clear();
    }
    t.oncomplete = () => ok(); t.onerror = () => nein(t.error); t.onabort = () => nein(t.error);
  });
}
export const kvSetzen = (k, v) => schreiben([["kv", "put", { k, v }]]);
