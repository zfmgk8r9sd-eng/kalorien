// Seite hinter dem geteilten Link. Braucht weder App noch Konto, aber die PIN.
import { ladenWahl, listeHtml, mergen } from "./liste.js";
import { datumLeiste, einraeumen, gebucht, kurzesDatum, umdatiert, nachkauf, aufListe, vorratArtikel, vorratHtml, vorratMergen } from "./vorrat.js";
import { gleiten, messen } from "./bewegung.js";
import { ausOFF } from "./logik.js";
import { ausBild, kameraStarten, normal, pruefziffer } from "./scan.js";
import { esc, n1, neueId, tag } from "./util.js";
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
  $("#neu input").placeholder = sicht === "einkauf" ? "Artikel hinzufügen" : "Zum Vorrat hinzufügen"; $("#laden").hidden = sicht !== "einkauf"; $("#scannen").hidden = !offen || sicht !== "vorrat";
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
const kaufen = (x) => { if (!aufListe(x, items)) items = mergen([...items, { id: neueId(), ...nachkauf(x), t: Date.now() }], []); };
function buchen(id, d, mhd = null) {
  vorrat = vorrat.map((x) => { if (x.id !== id) return x; const y = vorratArtikel(gebucht(x, d, tag(), Date.now(), mhd)); if (d < 0 && y.min && y.n < y.min) kaufen(y); return y; });
  fertig();
}

/* Scannen: eine Packung nach der anderen, wie in der App */
const kamera = $("#kamera");
let cam = null, modus = "raus", letzte = null, beschaeftigt = false, rein = false, gewaehlt = "", zuvor = "";
const sag = (t) => { const k = $("#kstatus"); if (k) k.textContent = t; };
async function scannen(m) {
  modus = m; letzte = null;
  kamera.innerHTML = `<video playsinline muted autoplay></video><div class="rahmen"></div><div class="oben"><button class="chip" data-kam="zu">Schließen</button><button class="chip" data-kam="licht" hidden>Licht</button></div>
    <div class="unten"><div id="gebucht"></div><p id="kstatus" role="status">Kamera startet …</p><div class="segment">${[["raus", "Ausbuchen"], ["rein", "Einbuchen"]].map(([k, n]) => `<button data-kam="modus" data-m="${k}" aria-pressed="${k === m}">${n}</button>`).join("")}</div>
    <div class="gitter"><label class="chip">Foto wählen<input type="file" accept="image/*" id="foto"></label><button class="chip" data-kam="nummer">Nummer tippen</button></div></div>`;
  kamera.showModal();
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("keine Kamera");
    const c = await kameraStarten($("#kamera video"), gescannt, true);
    if (!kamera.open) return c.stoppen();
    cam = c; if (c.licht) $("[data-kam=licht]").hidden = false;
    sag("Scanne eine Packung nach der anderen.");
  } catch (e) { sag(e.name === "NotAllowedError" ? "Kein Zugriff auf die Kamera. Erlaube ihn oder tippe die Nummer ein." : "Die Kamera lässt sich hier nicht starten. Öffne den Link in Safari, wähle ein Foto oder tippe die Nummer ein."); }
}
kamera.addEventListener("close", () => { cam?.stoppen(); cam = null; kamera.innerHTML = ""; });
document.addEventListener("visibilitychange", () => { if (document.hidden && kamera.open) kamera.close(); });
async function gescannt(code) {
  if (beschaeftigt || !kamera.open) return;
  beschaeftigt = true;
  try {
    let x = vorrat.find((y) => !y.weg && y.code === code);
    if (modus === "raus") {
      if (!x) return sag("Dieses Produkt ist nicht im Vorrat.");
      if (x.n <= 0) return sag(`${x.name} ist laut Vorrat schon aufgebraucht.`);
      const nimm = x.ch.length > 1 ? x.mhd : ""; buchen(x.id, -1); rein = false; letzte = x.id; gewaehlt = "";
      sag(nimm ? `Ausgebucht. Nimm die Packung bis ${kurzesDatum(nimm)}.` : "Ausgebucht. Nächste Packung scannen."); return malen(true);
    } else if (x) buchen(x.id, 1);
    else {
      sag("Produkt wird gesucht …");
      let p = null, name = "";
      try {
        const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=code,product_name,product_name_de,brands,quantity,product_quantity,nutriments`, { signal: AbortSignal.timeout(8000) });
        const d = r.ok ? (await r.json()).product : null; p = ausOFF(d, code); name = p ? (p.marke ? `${p.name} (${p.marke})` : p.name) : d?.product_name_de || d?.product_name || "";
      } catch { /* unten von Hand */ }
      if (!kamera.open) return;
      if (!name) { sag("Unbekanntes Produkt. Wie heißt es?"); return formular("name", "Name des Produkts", "Einbuchen", code); }
      x = vorratArtikel({ id: neueId(), code, name, n: 1, packung: p?.packung, einheit: p?.einheit, t: Date.now() }); vorrat = [...vorrat, x]; fertig();
    }
    if (letzte !== x.id) zuvor = ""; letzte = x.id; rein = true; gewaehlt = ""; sag("Eingebucht. Datum wählen oder weiter scannen."); malen(true);
  } finally { beschaeftigt = false; }
}
function malen(blitz) {
  const g = $("#gebucht"), x = vorrat.find((y) => y.id === letzte); if (!g || !x) return;
  if (blitz) { const r = $("#kamera .rahmen"); r.classList.remove("ok"); void r.offsetWidth; r.classList.add("ok"); }
  g.innerHTML = `<div class="gebucht"><span><b>${esc(x.name)}</b>${aufListe(x, items) ? "<small>steht auf der Einkaufsliste</small>" : ""}</span><div class="stepper klein"><button data-kam="stueck" data-d="-1" aria-label="Eine weniger">−</button><b>${n1(x.n)}</b><button data-kam="stueck" data-d="1" aria-label="Eine mehr">+</button></div></div>${rein ? datumLeiste(tag(), zuvor, gewaehlt) : ""}`;
}
function datumSetzen(mhd) { if (mhd === gewaehlt) return; vorrat = vorrat.map((x) => (x.id === letzte ? vorratArtikel(umdatiert(x, gewaehlt, mhd)) : x)); gewaehlt = zuvor = mhd; fertig(); malen(); }
function formular(art, frage, knopf, code = "") {
  $("#gebucht").innerHTML = `<form class="gebucht" id="kamform" data-art="${art}" data-code="${esc(code)}"><label class="feld" style="flex:1">${frage}<input name="wert" ${art === "nummer" ? 'inputmode="numeric" maxlength="14"' : 'maxlength="100"'} autocomplete="off" required></label><button class="chip" style="background:var(--akzent);align-self:end">${knopf}</button></form>`;
  $("#kamform input").focus();
}
kamera.addEventListener("click", async (e) => {
  const mw = e.target.closest("[data-mhd]"); if (mw) return datumSetzen(mw.dataset.mhd);
  const b = e.target.closest("[data-kam]"); if (!b) return;
  const k = b.dataset.kam;
  if (k === "zu") kamera.close();
  if (k === "licht") b.setAttribute("aria-pressed", await cam.licht());
  if (k === "modus") { modus = b.dataset.m; for (const x of kamera.querySelectorAll(".segment button")) x.setAttribute("aria-pressed", x === b); }
  if (k === "stueck") { buchen(letzte, +b.dataset.d, rein ? gewaehlt : null); malen(); }
  if (k === "nummer") formular("nummer", "Zahlen unter dem Strichcode", "Buchen");
});
kamera.addEventListener("submit", (e) => {
  e.preventDefault(); e.stopPropagation(); const f = e.target, w = f.elements.wert.value.trim(); if (!w) return;
  if (f.dataset.art === "nummer") { const c = w.replace(/\D/g, ""); if (!pruefziffer(c)) return sag("Diese Nummer stimmt nicht. Tippe alle 8 oder 13 Ziffern ab."); f.remove(); return gescannt(normal(c)); }
  const x = vorratArtikel({ id: neueId(), code: f.dataset.code, name: w, n: 1, t: Date.now() }); vorrat = [...vorrat, x]; letzte = x.id; rein = true; gewaehlt = zuvor = ""; fertig(); sag("Eingebucht. Datum wählen oder weiter scannen."); malen(true);
});
kamera.addEventListener("change", async (e) => { if (e.target.matches("[data-mhdfeld]")) return e.target.value && datumSetzen(e.target.value); if (e.target.id !== "foto" || !e.target.files[0]) return; sag("Foto wird gelesen …"); const c = await ausBild(e.target.files[0]).catch(() => null); e.target.value = ""; if (c) gescannt(c); else sag("Auf dem Foto ist kein Barcode lesbar. Versuch es näher und ohne Schatten."); });
document.addEventListener("click", (e) => {
  const si = e.target.closest("[data-sicht]"); if (si) { sicht = si.dataset.sicht; return zeigen(); }
  const vb = e.target.closest("[data-vorratbuchen]"), vk = e.target.closest("[data-vorratkaufen]");
  if (vb) return buchen(vb.dataset.vorratbuchen, +vb.dataset.d);
  const sc = e.target.closest("[data-scan]"); if (sc) return scannen(sc.dataset.scan);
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
