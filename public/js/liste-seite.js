// Seite hinter dem geteilten Link. Braucht weder App noch Konto, aber die PIN.
import { ladenWahl, listeHtml, mergen } from "./liste.js";
import { neueId, tag } from "./util.js";
const $ = (s) => document.querySelector(s), token = location.hash.slice(1), KEY = "liste-" + token;
let items = [], zugang = "", offen = false, beendet = false, letztes = "", laeden = "";
try { ({ items = [], zugang = "" } = JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* leer starten */ }
if (!zugang) items = [];
offen = !!zugang;
const merken = () => { try { if (zugang) localStorage.setItem(KEY, JSON.stringify({ items, zugang })); else localStorage.removeItem(KEY); } catch { /* egal */ } };
const ruf = (pfad, daten) => fetch(`/api/liste/${token}${pfad}`, { method: "POST", headers: { "Content-Type": "application/json", "X-Zugang": zugang }, body: JSON.stringify(daten) });
function zeigen() {
  const h = offen ? listeHtml(items, tag()) : "";
  if (h !== letztes) $("#liste").innerHTML = letztes = h;
  const la = [...new Set(items.filter((x) => !x.weg && x.laden).map((x) => x.laden))].sort(), w = ladenWahl(la, $("#laden select")?.value);
  if (la.join() !== laeden) { laeden = la.join(); $("#laden").innerHTML = w; }
  $("#neu").hidden = !offen; $("#pin").hidden = offen || beendet;
}
function sperren(text) { zugang = ""; items = []; offen = false; merken(); $("#stand").textContent = text; zeigen(); }
async function sync() {
  if (beendet || document.hidden || !zugang) return;
  try {
    const r = await ruf("", { items });
    if (r.status === 404) { beendet = true; return sperren("Diese Liste wird nicht mehr geteilt."); }
    if (r.status === 401) return sperren("Die PIN wurde geändert. Gib die neue PIN ein.");
    if (!r.ok) throw new Error(r.status);
    items = mergen(items, (await r.json()).items); merken();
    const n = items.filter((x) => !x.weg && !x.ok).length;
    $("#stand").textContent = n ? `Noch ${n} Artikel. Alle sehen Änderungen sofort.` : "Alles eingekauft."; zeigen();
  } catch { $("#stand").textContent = "Keine Verbindung. Deine Häkchen werden später übertragen."; }
}
function aendern(id, neu) { items = items.map((x) => (x.id === id ? { ...x, ...neu, t: Date.now() } : x)); merken(); zeigen(); sync(); }
document.addEventListener("change", (e) => { const id = e.target.dataset?.artikel; if (id) aendern(id, { ok: e.target.checked }); });
document.addEventListener("click", (e) => {
  const w = e.target.closest("[data-artikelweg]"); if (w) aendern(w.dataset.artikelweg, { weg: true });
  if (e.target.closest("[data-fertigweg]")) { items = items.map((x) => (x.ok && !x.weg ? { ...x, weg: true, t: Date.now() } : x)); merken(); zeigen(); sync(); }
});
$("#neu").addEventListener("submit", (e) => { e.preventDefault(); const name = e.target.elements.name.value.trim(); if (!name) return; items = mergen([...items, { id: neueId(), name, laden: e.target.elements.laden?.value || "", t: Date.now() }], []); e.target.elements.name.value = ""; merken(); zeigen(); sync(); });
$("#pin").addEventListener("submit", async (e) => {
  e.preventDefault();
  const feld = e.target.elements.pin, f = $("#pinfehler"), b = $("#pin button"), melde = (t) => { f.textContent = t; f.hidden = false; };
  b.disabled = true; f.hidden = true;
  try {
    const r = await ruf("/pin", { pin: feld.value.trim() }), d = await r.json();
    if (r.ok) { zugang = d.zugang; offen = true; $("#stand").textContent = "Wird geladen …"; feld.value = ""; await sync(); }
    else if (r.status === 404) { beendet = true; sperren("Diese Liste wird nicht mehr geteilt."); }
    else if (d.ohnePin) melde("Für diese Liste ist noch keine PIN gesetzt. Frag die Person, die dir den Link geschickt hat.");
    else if (r.status === 429) melde(`Zu viele falsche Versuche. Versuch es in ${d.minuten >= 120 ? Math.round(d.minuten / 60) + " Stunden" : d.minuten + " Minuten"} nochmals.`);
    else { melde(`Diese PIN stimmt nicht. Noch ${d.uebrig} ${d.uebrig === 1 ? "Versuch" : "Versuche"}.`); feld.select(); }
  } catch { melde("Keine Verbindung. Versuch es nochmals."); }
  b.disabled = false;
});
document.addEventListener("visibilitychange", sync); addEventListener("online", sync); addEventListener("hashchange", () => location.reload());
if (!/^[0-9a-f]{32}$/.test(token)) { beendet = true; sperren("Dieser Link ist unvollständig. Lass ihn dir nochmals schicken."); }
else if (!zugang) sperren("Gib die PIN ein, die du zum Link bekommen hast.");
zeigen(); sync(); setInterval(sync, 5000);
