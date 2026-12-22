// Seite hinter dem geteilten Link. Braucht weder App noch Konto, aber die PIN.
import { ladenWahl, listeHtml, mergen } from "./liste.js";
import { einraeumen, gebucht, nachkauf, aufListe, vorratArtikel, vorratHtml, vorratMergen } from "./vorrat.js";
import { gleiten, messen } from "./bewegung.js";
import { neueId, tag } from "./util.js";
const $ = (s) => document.querySelector(s), token = location.hash.slice(1), KEY = "liste-" + token;
let vorrat = [], sicht = "einkauf", gezeigt = "", items = [], zugang = "", offen = false, beendet = false, letztes = "", laeden = "";
try { ({ items = [], vorrat = [], zugang = "" } = JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* leer starten */ }
if (!zugang) items = vorrat = [];
offen = !!zugang;
const merken = () => { try { if (zugang) localStorage.setItem(KEY, JSON.stringify({ items, vorrat, zugang })); else localStorage.removeItem(KEY); } catch { /* egal */ } };
const ruf = (pfad, daten) => fetch(`/api/liste/${token}${pfad}`, { method: "POST", headers: { "Content-Type": "application/json", "X-Zugang": zugang }, body: JSON.stringify(daten) });
function zeigen() {
  const h = !offen ? "" : sicht === "einkauf" ? listeHtml(items, tag()) : vorratHtml(vorrat, items, tag()) || "<p>Der Vorrat ist leer.</p>";
  $("#sicht").hidden = !offen; for (const b of document.querySelectorAll("#sicht button")) b.setAttribute("aria-pressed", b.dataset.sicht === sicht);
  $("#neu input").placeholder = sicht === "einkauf" ? "Artikel hinzufügen" : "Zum Vorrat hinzufügen"; $("#laden").hidden = sicht !== "einkauf";
  if (h !== letztes) { const pos = sicht === gezeigt ? messen($("main")) : null; $("#liste").innerHTML = letztes = h; if (pos) gleiten($("main"), pos); gezeigt = sicht; }
  const la = [...new Set(items.filter((x) => !x.weg && x.laden).map((x) => x.laden))].sort(), w = ladenWahl(la, $("#laden select")?.value);
  if (la.join() !== laeden) { laeden = la.join(); $("#laden").innerHTML = w; }
  $("#neu").hidden = !offen; $("#pin").hidden = offen || beendet;
}
function sperren(text) { zugang = ""; items = []; vorrat = []; offen = false; merken(); $("#stand").textContent = text; zeigen(); }
async function sync() {
  if (beendet || document.hidden || !zugang) return;
  try {
    const r = await ruf("", { items, vorrat });
    if (r.status === 404) { beendet = true; return sperren("Diese Liste wird nicht mehr geteilt."); }
    if (r.status === 401) return sperren("Die PIN wurde geändert. Gib die neue PIN ein.");
    if (!r.ok) throw new Error(r.status);
    const d = await r.json(); items = mergen(items, d.items); vorrat = vorratMergen(vorrat, d.vorrat || []); merken();
    const n = items.filter((x) => !x.weg && !x.ok).length;
    $("#stand").textContent = n ? `Noch ${n} Artikel. Alle sehen Änderungen sofort.` : "Alles eingekauft."; zeigen();
  } catch { $("#stand").textContent = "Keine Verbindung. Deine Häkchen werden später übertragen."; }
}
function aendern(id, neu) { items = items.map((x) => (x.id === id ? { ...x, ...neu, t: Date.now() } : x)); merken(); zeigen(); sync(); }
document.addEventListener("change", (e) => { const id = e.target.dataset?.artikel; if (id) aendern(id, { ok: e.target.checked }); });
const fertig = () => { merken(); zeigen(); sync(); };
document.addEventListener("click", (e) => {
  const si = e.target.closest("[data-sicht]"); if (si) { sicht = si.dataset.sicht; return zeigen(); }
  const vb = e.target.closest("[data-vorratbuchen]"), vk = e.target.closest("[data-vorratkaufen]"), kaufen = (x) => { if (!aufListe(x, items)) items = mergen([...items, { id: neueId(), ...nachkauf(x), t: Date.now() }], []); };
  if (vb) { const d = +vb.dataset.d; vorrat = vorrat.map((x) => { if (x.id !== vb.dataset.vorratbuchen) return x; const y = vorratArtikel(gebucht(x, d, tag())); if (d < 0 && y.min && y.n < y.min) kaufen(y); return y; }); return fertig(); }
  if (vk) { kaufen(vorrat.find((x) => x.id === vk.dataset.vorratkaufen)); return fertig(); }
  if (e.target.closest("[data-einraeumen]")) { const r = einraeumen(items, vorrat, neueId); vorrat = vorratMergen(vorrat, r.vorrat); items = mergen(items, r.liste); return fertig(); }
  const w = e.target.closest("[data-artikelweg]"); if (w) aendern(w.dataset.artikelweg, { weg: true });
  if (e.target.closest("[data-fertigweg]")) { items = items.map((x) => (x.ok && !x.weg ? { ...x, weg: true, t: Date.now() } : x)); merken(); zeigen(); sync(); }
});
$("#neu").addEventListener("submit", (e) => { e.preventDefault(); const name = e.target.elements.name.value.trim(); if (!name) return; if (sicht === "vorrat") { const da = vorrat.find((x) => !x.weg && x.name.toLowerCase() === name.toLowerCase()); vorrat = vorratMergen(vorrat, [da ? gebucht(da, 1, "") : { id: neueId(), name, n: 1, t: Date.now() }]); e.target.elements.name.value = ""; return fertig(); }
  items = mergen([...items, { id: neueId(), name, laden: e.target.elements.laden?.value || "", t: Date.now() }], []); e.target.elements.name.value = ""; merken(); zeigen(); sync(); });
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
