// Seite hinter dem geteilten Link. Braucht weder App noch Konto.
import { listeHtml, mergen } from "./liste.js";
import { neueId, tag } from "./util.js";
const $ = (s) => document.querySelector(s), token = location.hash.slice(1), KEY = "liste-" + token;
let items = [], beendet = false, letztes = "";
try { items = JSON.parse(localStorage.getItem(KEY)) || []; } catch { /* leer starten */ }
function zeigen() { const h = listeHtml(items, tag()); if (h !== letztes) $("#liste").innerHTML = letztes = h; $("#neu").hidden = beendet; }
async function sync() {
  if (beendet || document.hidden) return;
  try {
    const r = await fetch(`/api/liste/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items }) });
    if (r.status === 404 || r.status === 400) { beendet = true; items = []; localStorage.removeItem(KEY); $("#stand").textContent = "Diese Liste wird nicht mehr geteilt."; return zeigen(); }
    if (!r.ok) throw new Error(r.status);
    items = mergen(items, (await r.json()).items); try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* egal */ }
    const n = items.filter((x) => !x.weg && !x.ok).length;
    $("#stand").textContent = n ? `Noch ${n} Artikel. Alle mit diesem Link sehen Änderungen sofort.` : "Alles eingekauft."; zeigen();
  } catch { $("#stand").textContent = "Keine Verbindung. Deine Häkchen werden später übertragen."; }
}
function aendern(id, neu) { items = items.map((x) => (x.id === id ? { ...x, ...neu, t: Date.now() } : x)); try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* egal */ } zeigen(); sync(); }
document.addEventListener("change", (e) => { const id = e.target.dataset?.artikel; if (id) aendern(id, { ok: e.target.checked }); });
document.addEventListener("click", (e) => {
  const w = e.target.closest("[data-artikelweg]"); if (w) aendern(w.dataset.artikelweg, { weg: true });
  if (e.target.closest("[data-fertigweg]")) { items = items.map((x) => (x.ok ? { ...x, weg: true, t: Date.now() } : x)); zeigen(); sync(); }
});
$("#neu").addEventListener("submit", (e) => { e.preventDefault(); const name = e.target.elements.name.value.trim(); if (!name) return; items.push({ id: neueId(), name, menge: "", kategorie: "", laden: "", t: Date.now() }); items = mergen(items, []); e.target.reset(); zeigen(); sync(); });
document.addEventListener("visibilitychange", sync); addEventListener("online", sync); addEventListener("hashchange", () => location.reload());
zeigen(); sync(); setInterval(sync, 5000);
