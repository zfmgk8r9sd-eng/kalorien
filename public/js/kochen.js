// Kochmodus: ein Schritt pro Seite, Timer laufen über Schritte hinweg weiter.
import * as DB from "./db.js";
import { timerMelden } from "./push.js";
import { dauerText, mengeText, schrittTeile, uhrText, zutatenImSchritt } from "./rezept.js";
import { hinein } from "./bewegung.js";
import { esc, neueId } from "./util.js";

const dlg = document.querySelector("#kochen");
let Z = null, R = null, sperre = null, audio = null, takt = null, klingelt = 0, start = null, opt = {};

export const stand = () => Z;
export async function wiederherstellen() {
  Z = (await DB.kv("kochen")) || null;
  if (Z && Date.now() - Z.zuletzt > 8 * 3600e3) { Z = null; await DB.kvSetzen("kochen", null); }
}
const merken = () => { if (Z) Z.zuletzt = Date.now(); return DB.kvSetzen("kochen", Z); };

async function wachBleiben() {
  if (!dlg.open || document.hidden || sperre) return;
  try { sperre = await navigator.wakeLock.request("screen"); sperre.addEventListener("release", () => (sperre = null)); } catch { /* ältere iPhones können das nicht */ }
}
// iOS erlaubt Ton nur, wenn er durch einen Tipp vorbereitet wurde.
function tonBereit() { try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch { /* ohne Ton weiter */ } }
function piepsen() {
  if (!audio) return;
  try {
    if (navigator.audioSession) navigator.audioSession.type = "playback"; // auch bei Stummschalter hörbar
    audio.resume();
    for (let i = 0; i < 3; i++) {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.22;
      o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.2);
    }
  } catch { /* ohne Ton weiter */ }
}

export function oeffnen(rezept, portionen, optionen) {
  R = rezept; opt = optionen;
  if (Z?.id !== rezept.id) { Z?.timer.forEach((t) => timerMelden(t.id, null)); Z = { id: rezept.id, name: rezept.name, schritt: 0, portionen, timer: [] }; }
  else if (portionen) Z.portionen = portionen;
  Z.schritt = Math.min(Z.schritt, rezept.schritte.length);
  tonBereit(); merken();
  if (!dlg.open) dlg.showModal();
  wachBleiben(); zeichnen();
  clearInterval(takt); takt = setInterval(ticken, 250);
}
function schliessen() {
  // Versehentlich gestartet: Beim ersten Schritt ohne Timer gibt es nichts, was man fortsetzen müsste
  if (Z && Z.schritt === 0 && !Z.timer.length) { Z = null; merken(); }
  dlg.close();
}
dlg.addEventListener("close", () => { clearInterval(takt); takt = null; sperre?.release().catch(() => {}); sperre = null; if (navigator.audioSession) navigator.audioSession.type = "auto"; dlg.innerHTML = ""; opt.zu?.(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden && dlg.open) { wachBleiben(); ticken(); } });

function timerHtml() {
  return Z.timer.map((t) => { const um = t.ende - Date.now() <= 0; return `<button class="lauf${um ? " um" : ""}" data-koch="timerWeg" data-id="${esc(t.id)}" aria-label="${esc(t.name)}: Timer ${um ? "fertig, schließen" : "abbrechen"}"><span>${esc(t.name)}</span><b data-uhr="${esc(t.id)}">${um ? "Fertig" : uhrText(t.ende - Date.now())}</b></button>`; }).join("");
}
function zeichnen(richtung = 0) {
  const n = R.schritte.length, i = Z.schritt, f = Z.portionen / R.portionen, ende = i >= n, s = R.schritte[i];
  const balken = R.schritte.map((_, k) => `<i class="${k < i || ende ? "um" : k === i ? "jetzt" : ""}"></i>`).join("");
  const zu = ende ? [] : zutatenImSchritt(R, s), laeuft = Z.timer.some((t) => t.schritt === i);
  dlg.innerHTML = `<div class="koch"><header><p><b>${esc(R.name)}</b><span>${ende ? "Alles erledigt" : `Schritt ${i + 1} von ${n}`}</span></p><button class="chip" data-koch="zu">Schließen</button></header>
    <div class="fortschritt" aria-hidden="true">${balken}</div>
    <div class="kochtext" tabindex="-1">${ende
      ? `<div class="geschafft"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28"/><path d="M20 33l8.500 8.500L45 24" pathLength="1"/></svg></div><h2>Guten Appetit!</h2><p>${R.naehr ? "Trag deine Portion gleich ins Tagebuch ein." : "Dein Essen ist fertig."}</p>${R.naehr ? '<button class="knopf" data-koch="eintragen">Portion eintragen</button>' : ""}${opt.vorrat?.(R, Z.portionen, true) ? '<button class="knopf zweit" data-koch="vorrat">Zutaten vom Vorrat abbuchen</button>' : ""}`
      : `${s.titel ? `<h2>${esc(s.titel)}</h2>` : ""}<p>${schrittTeile(R, s, f).map((t) => (t.zutat ? `<strong>${esc(t.zutat)}</strong>` : esc(t.text))).join("")}</p>
        ${zu.length ? `<ul class="bereit" aria-label="Zutaten für diesen Schritt">${zu.map((z) => `<li><span>${esc(z.name)}</span><b>${esc(mengeText(z.menge == null ? null : z.menge * f, z.einheit))}</b></li>`).join("")}</ul>` : ""}
        ${s.timer && !laeuft ? `<button class="knopf zweit" data-koch="timer">Timer starten: ${dauerText(s.timer)}</button>${opt.push ? "" : '<p class="hinweis">Lass die App offen, damit du den Timer hörst.</p>'}` : ""}`}</div>
    <footer><div class="laufend" role="status">${timerHtml()}</div><div class="blaettern"><button class="knopf zweit" data-koch="zurueck" ${i ? "" : "disabled"}>Zurück</button><button class="knopf" data-koch="${ende ? "fertig" : "weiter"}">${ende ? "Kochen beenden" : i === n - 1 ? "Fertig" : "Weiter"}</button></div></footer></div>`;
  if (richtung) hinein(dlg.querySelector(".kochtext"), richtung * 1.6);
}
function ticken() {
  if (!Z || !dlg.open) return;
  let neu = false, um = false;
  for (const t of Z.timer) {
    const rest = t.ende - Date.now(), el = dlg.querySelector(`[data-uhr="${esc(t.id)}"]`);
    if (rest > 0) { if (el) el.textContent = uhrText(rest); continue; }
    um = um || Date.now() - t.ende < 60000;
    if (!t.gemeldet) { t.gemeldet = true; neu = true; timerMelden(t.id, null); klingelt = 0; }
  }
  if (neu) { merken(); dlg.querySelector(".laufend").innerHTML = timerHtml(); }
  if (um && Date.now() - klingelt > 1600) { klingelt = Date.now(); piepsen(); }
}
const TUN = {
  zu: schliessen,
  weiter: () => { Z.schritt++; merken(); zeichnen(1); dlg.querySelector(".kochtext").focus(); },
  zurueck: () => { Z.schritt--; merken(); zeichnen(-1); dlg.querySelector(".kochtext").focus(); },
  timer: () => {
    const s = R.schritte[Z.schritt], t = { id: neueId(), schritt: Z.schritt, name: s.titel || `Schritt ${Z.schritt + 1}`, ende: Date.now() + s.timer * 1000 };
    Z.timer.push(t); tonBereit(); merken(); if (opt.push) timerMelden(t.id, t.ende); zeichnen();
  },
  timerWeg: (b) => { Z.timer = Z.timer.filter((t) => t.id !== b.dataset.id); timerMelden(b.dataset.id, null); merken(); zeichnen(); },
  fertig: () => { Z.timer.forEach((t) => timerMelden(t.id, null)); Z = null; merken(); schliessen(); },
  vorrat: () => { const r = R, p = Z.portionen, w = opt.vorrat; TUN.fertig(); w(r, p); },
  eintragen: () => { const r = R, p = Z.portionen, w = opt.eintragen; TUN.fertig(); w(r, p); },
};
dlg.addEventListener("click", (e) => { const b = e.target.closest("[data-koch]"); if (b && !b.disabled) TUN[b.dataset.koch](b); });
// Wischen wie beim Blättern
dlg.addEventListener("touchstart", (e) => { start = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
dlg.addEventListener("touchend", (e) => {
  if (!start || !Z) return;
  const x = e.changedTouches[0].clientX - start[0], y = e.changedTouches[0].clientY - start[1]; start = null;
  if (Math.abs(x) < 70 || Math.abs(y) > 50) return;
  if (x < 0 && Z.schritt < R.schritte.length) TUN.weiter(); else if (x > 0 && Z.schritt) TUN.zurueck();
});
export async function verwerfen(id) { if (Z && (!id || Z.id === id)) { Z.timer.forEach((t) => timerMelden(t.id, null)); Z = null; await merken(); } }
