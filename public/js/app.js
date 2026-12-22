import { BASIS } from "./basis.js";
import * as DB from "./db.js";
import { gewichtDiagramm, kalorienDiagramm, strichcode } from "./diagramm.js";
import { ausOFF, exportFuerClaude, fingerabdruck, importPruefen, KCAL_MIN, mahlzeitNachUhr, MAKROS, portion, PROJEKTANWEISUNG, summe, zieleAm, zusammenfassung } from "./logik.js";
import * as Push from "./push.js";
import { ausBild, kameraStarten, normal, pruefziffer } from "./scan.js";
import { datumText, esc, MAHLZEITEN, mahlzeitName, n0, n1, neueId, plusTage, tag, tagName, zahl } from "./util.js";

const VERSION = "1.0.0";
const $ = (s, w = document) => w.querySelector(s);
const ansicht = $("#ansicht"), tabs = $("#tabs"), blatt = $("#blatt"), kamera = $("#kamera");

const D = { eintraege: [], tage: [], produkte: [], ziele: [], notiz: null, letzterImport: null, importe: [], push: null };
const S = { tab: "heute", datum: tag(), heute: tag(), zeitraum: 7, gewaehlt: null, exportTage: 1, mahlzeit: null, wahl: null, plan: null, cam: null };

const I = {
  heute: '<path d="M4 5v14M8 5v14M11 5v14M15 5v14M20 5v14"/>', verlauf: '<path d="M4 20V11M10 20V5M16 20v-7M21 20H3"/>',
  scan: '<path d="M3 8V4h4M17 4h4v4M21 16v4h-4M7 20H3v-4M7 9v6M10.5 9v6M13.5 9v6M17 9v6"/>', coach: '<path d="M4 5h16v11H11l-5 4v-4H4z"/>',
  mehr: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  links: '<path d="M15 5l-7 7 7 7"/>', rechts: '<path d="M9 5l7 7-7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', zu: '<path d="M6 6l12 12M18 6L6 18"/>',
};
const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

/* ---------- Daten ---------- */
async function laden() {
  [D.eintraege, D.tage, D.produkte] = await Promise.all(["eintraege", "tage", "produkte"].map(DB.alle));
  [D.ziele, D.notiz, D.letzterImport, D.importe, D.push] = await Promise.all(["ziele", "notiz", "letzterImport", "importe", "push"].map(DB.kv));
  D.ziele ??= []; D.importe ??= [];
}
async function sichern(aenderungen) {
  await DB.schreiben(aenderungen);
  await laden();
  await zusammenfassungAblegen();
  zeigen();
}
// Fertige Texte für heute und morgen ablegen, der Abend-Push liest sie dort.
async function zusammenfassungAblegen() {
  try {
    const out = {};
    for (const d of [tag(), plusTage(tag(), 1)]) {
      const es = D.eintraege.filter((e) => e.datum === d), t = tagDaten(d);
      if (es.length || t.wasser) out[d] = zusammenfassung(es, t, zieleAm(D.ziele, d));
    }
    await (await caches.open("zusammenfassung")).put("/_zusammenfassung.json", new Response(JSON.stringify(out), { headers: { "Content-Type": "application/json" } }));
  } catch { /* ohne Service Worker nicht nötig */ }
}
const tagDaten = (d) => D.tage.find((t) => t.datum === d) || { datum: d, wasser: 0, gewicht: null };
const amTag = (d) => D.eintraege.filter((e) => e.datum === d);
const letztesGewicht = (d) => D.tage.filter((t) => t.gewicht && t.datum <= d).sort((a, b) => b.datum.localeCompare(a.datum))[0];
const zieleSetzen = (neu, d = tag()) => [...D.ziele.filter((z) => z.ab !== d), { ...zieleAm(D.ziele, d), ...neu, ab: d }];

/* ---------- Ansichten ---------- */
const spur = (ist, soll, farbe) => `<div class="spur"><i style="width:${Math.min(100, soll ? (ist / soll) * 100 : 0)}%;background:var(--${farbe})"></i></div>`;

function heuteHtml() {
  const d = S.datum, es = amTag(d), s = summe(es), z = zieleAm(D.ziele, d), t = tagDaten(d), g = letztesGewicht(d), rest = Math.round(z.kcal - s.kcal);
  const notiz = d === tag() && D.notiz && D.notiz.datum >= plusTage(d, -3) ? `<p class="notiz">${esc(D.notiz.text)}<br><span class="leise klein">Claude, ${tagName(D.notiz.datum).toLowerCase() === "heute" ? "heute" : datumText(D.notiz.datum, { day: "numeric", month: "long" })}</span></p>` : "";
  return `<header class="kopf"><div><h1>${tagName(d)}</h1><p class="leise">${datumText(d)}</p></div>
    <button class="pfeil" data-tun="tag" data-n="-1" aria-label="Vorheriger Tag">${icon("links")}</button><button class="pfeil" data-tun="tag" data-n="1" aria-label="Nächster Tag" ${d >= plusTage(tag(), 7) ? "disabled" : ""}>${icon("rechts")}</button></header>
  <section class="etikett" aria-label="Tagesbilanz">
    <p class="haupt"><b>${n0(Math.abs(rest))}</b><span>kcal ${rest >= 0 ? "übrig" : "über dem Ziel"}</span></p>
    ${strichcode(d, s.kcal / z.kcal, `${n0(s.kcal)} von ${n0(z.kcal)} Kilokalorien gegessen`)}
    <div class="ziffern"><span>${n0(s.kcal)} gegessen</span><span>Ziel ${n0(z.kcal)}</span></div>
    <table class="naehr"><tbody>${MAKROS.map(([k, n]) => `<tr><th scope="row">${n}</th><td>${spur(s[k], z[k], k)}</td><td>${n0(s[k])} / ${n0(z[k])} g</td></tr>`).join("")}</tbody></table>
  </section>${notiz}
  <section aria-label="Wasser und Gewicht" style="margin-top:.5rem">
    <div class="zeile"><div><h2>Wasser</h2><span class="leise klein zahl">${n1(t.wasser / 1000)} von ${n1(z.wasser_ml / 1000)} l</span></div>
      <div class="knoepfe"><button class="chip rund" data-tun="wasser" data-ml="-200" aria-label="2 Deziliter abziehen" ${t.wasser ? "" : "disabled style=\"opacity:.35\""}>−</button><button class="chip" data-tun="wasser" data-ml="200">+2 dl</button><button class="chip" data-tun="wasser" data-ml="500">+5 dl</button></div></div>
    <div class="zeile"><div><h2>Gewicht</h2><span class="leise klein zahl">${t.gewicht ? `${n1(t.gewicht)} kg` : g ? `zuletzt ${n1(g.gewicht)} kg` : "noch nichts eingetragen"}</span></div><button class="chip" data-tun="gewicht">${t.gewicht ? "Ändern" : "Eintragen"}</button></div>
  </section>
  ${MAHLZEITEN.map(([k, n]) => { const l = es.filter((e) => e.mahlzeit === k); return `<section class="mahlzeit"><header><h2>${n}</h2>${l.length ? `<span class="zahl">${n0(summe(l).kcal)} kcal</span>` : ""}<button class="plus" data-tun="hinzu" data-mz="${k}" aria-label="${n}: Eintrag hinzufügen" ${l.length ? 'style="margin-left:.25rem"' : ""}>${icon("plus")}</button></header>
    <ul class="liste">${l.map((e) => `<li><button data-tun="bearbeiten" data-id="${esc(e.id)}"><span><span class="name">${esc(e.name)}</span>${e.offen ? "<small>Wird geladen, sobald du online bist. Tippe, um selbst Werte einzugeben.</small>" : e.menge ? `<small>${esc(e.menge)}</small>` : ""}</span><span class="wert">${e.offen ? "offen" : n0(e.kcal)}</span></button></li>`).join("")}</ul></section>`; }).join("")}`;
}

function verlaufHtml() {
  const h = tag(), { svg, daten } = kalorienDiagramm({ tage: S.zeitraum, heute: h, eintraege: D.eintraege, ziele: D.ziele, gewaehlt: S.gewaehlt });
  const voll = daten.filter((x) => !x.leer), schnitt = voll.length ? voll.reduce((a, x) => a + x.kcal, 0) / voll.length : 0;
  const g = D.tage.filter((t) => t.gewicht && t.datum >= plusTage(h, -89)).sort((a, b) => a.datum.localeCompare(b.datum)).map((t) => ({ datum: t.datum, kg: t.gewicht }));
  const w = S.gewaehlt && daten.find((x) => x.d === S.gewaehlt);
  const diff = g.length > 1 ? g.at(-1).kg - g[0].kg : 0;
  return `<header class="kopf schlicht"><h1>Verlauf</h1></header>
  <div class="chips">${[7, 30].map((n) => `<button class="chip" data-tun="zeitraum" data-n="${n}" aria-pressed="${S.zeitraum === n}">${n} Tage</button>`).join("")}</div>
  <section style="margin-top:1.25rem"><h2>${voll.length ? `Im Schnitt ${n0(schnitt)} kcal pro Tag` : "Noch keine Einträge in diesem Zeitraum"}</h2>
    <p class="leise klein">${voll.length ? `Gerechnet an ${voll.length} ${voll.length === 1 ? "Tag" : "Tagen"} mit Einträgen. Tippe auf einen Tag für Details.` : "Sobald du etwas einträgst, siehst du hier deine Tage im Vergleich."}</p>
    ${svg}<p class="legende"><i></i>Ziel</p>
    ${w ? `<div class="zeile"><div><b>${datumText(w.d)}</b><br><span class="leise zahl">${w.leer ? "Keine Einträge" : `${n0(w.kcal)} von ${n0(w.ziel)} kcal`}</span></div><button class="chip" data-tun="tagOeffnen" data-datum="${w.d}">Öffnen</button></div>` : ""}
    <details><summary>Als Tabelle ${icon("rechts")}</summary><table class="tabelle"><thead><tr><th>Tag</th><th>kcal</th><th>Eiweiss</th><th>Wasser</th></tr></thead><tbody>${[...daten].reverse().map((x) => `<tr><th scope="row">${datumText(x.d, { weekday: "short", day: "numeric", month: "numeric" })}</th><td>${x.leer ? "–" : n0(x.kcal)}</td><td>${x.leer ? "–" : n0(summe(amTag(x.d)).eiweiss) + " g"}</td><td>${tagDaten(x.d).wasser ? n1(tagDaten(x.d).wasser / 1000) + " l" : "–"}</td></tr>`).join("")}</tbody></table></details></section>
  <section class="block"><h2>Gewicht${g.length ? `: ${n1(g.at(-1).kg)} kg` : ""}</h2>
    ${g.length ? `<p class="leise klein">${g.length > 1 ? `${diff === 0 ? "Unverändert" : `${n1(Math.abs(diff))} kg ${diff < 0 ? "weniger" : "mehr"}`} seit ${datumText(g[0].datum, { day: "numeric", month: "long" })}` : "Ab dem zweiten Wert siehst du hier den Trend."}</p>${gewichtDiagramm(g, zieleAm(D.ziele, h).gewicht_kg)}` : '<p class="leise klein">Trage dein Gewicht auf der Seite «Heute» ein.</p>'}</section>`;
}

function coachHtml() {
  const neu = !D.importe.length;
  return `<header class="kopf schlicht"><h1>Coach</h1><p class="leise">Du chattest in deinem Claude-Projekt. Hier tauschst du die Daten aus.</p></header>
  ${D.notiz ? `<p class="notiz" style="margin:0 0 1.5rem">${esc(D.notiz.text)}<br><span class="leise klein">Claude, ${datumText(D.notiz.datum, { day: "numeric", month: "long" })}</span></p>` : ""}
  <section class="stapel"><h2>Claude zeigen, wo du stehst</h2>
    <div class="chips">${[[1, "Heute"], [7, "7 Tage"], [30, "30 Tage"]].map(([n, t]) => `<button class="chip" data-tun="exportTage" data-n="${n}" aria-pressed="${S.exportTage === n}">${t}</button>`).join("")}</div>
    <button class="knopf zweit" data-tun="exportieren">Stand kopieren</button></section>
  <section class="block stapel"><h2>Antwort von Claude eintragen</h2>
    <p class="leise klein">Kopiere in Claude den Code-Block. Du siehst zuerst eine Vorschau.</p>
    <button class="knopf" data-tun="einfuegen">Aus Zwischenablage einfügen</button>
    <details id="textfeld"><summary>Text selbst einfügen ${icon("rechts")}</summary><div class="stapel"><textarea id="importtext" aria-label="JSON von Claude" placeholder='{ "eintraege": [ … ] }' autocapitalize="off" autocorrect="off" spellcheck="false"></textarea><button class="knopf zweit" data-tun="textPruefen">Vorschau anzeigen</button></div></details>
    ${D.letzterImport ? '<button class="knopf text" data-tun="importZurueck">Letzten Import rückgängig machen</button>' : ""}</section>
  <section class="block"><details ${neu ? "open" : ""}><summary><h2>Claude-Projekt einrichten</h2>${icon("rechts")}</summary>
    <div class="stapel"><ol class="schritte"><li>Erstelle in Claude ein Projekt, zum Beispiel «Ernährungscoach».</li><li>Kopiere die Projektanweisung und füge sie im Projekt bei den Anweisungen ein.</li><li>Starte im Projekt einen Chat: «Lerne mich kennen und setze meine Ziele.»</li></ol>
    <button class="knopf zweit" data-tun="anweisung">Projektanweisung kopieren</button></div></details></section>`;
}

function mehrHtml() {
  const z = zieleAm(D.ziele, tag()), p = D.push || {};
  const feld = (k, l, s = "1") => `<label class="feld">${l}<input name="${k}" type="text" inputmode="decimal" autocomplete="off" value="${z[k] ?? ""}"></label>`;
  return `<header class="kopf schlicht"><h1>Mehr</h1></header>
  <section><form data-form="ziele" class="stapel"><h2>Tagesziele</h2><p class="leise klein">Claude kann diese Werte per JSON setzen. Du kannst sie jederzeit ändern.</p>
    <div class="gitter">${feld("kcal", "Kalorien (kcal)")}${feld("eiweiss", "Eiweiss (g)")}${feld("kohlenhydrate", "Kohlenhydrate (g)")}${feld("fett", "Fett (g)")}${feld("wasser_ml", "Wasser (ml)")}${feld("gewicht_kg", "Zielgewicht (kg)")}</div>
    <p class="fehler" role="alert" hidden></p><button class="knopf zweit">Ziele speichern</button></form></section>
  <section class="block stapel"><h2>Zusammenfassung am Abend</h2>
    ${Push.pushMoeglich() ? `<label class="schalter">Mitteilung senden<input type="checkbox" id="pushAn" data-aendern="push" ${p.aktiv ? "checked" : ""}></label>
      <label class="feld">Uhrzeit<input type="time" id="pushZeit" data-aendern="pushZeit" value="${p.zeit || "20:30"}"></label>
      ${p.aktiv ? '<button class="knopf zweit" data-tun="pushTest">Testmitteilung senden</button>' : ""}
      <p class="leise klein">Der Server kennt nur die Uhrzeit und die Push-Adresse deines iPhones. Die Zahlen setzt dein iPhone selbst ein.</p>` : '<p class="leise">Mitteilungen funktionieren erst, wenn du die App über Teilen > «Zum Home-Bildschirm» installierst und von dort öffnest. Nötig ist iOS 16.4 oder neuer.</p>'}</section>
  <section class="block stapel"><h2>Sicherung</h2><p class="leise klein">Deine Daten liegen nur auf diesem iPhone. Löschst du das App-Symbol, sind sie weg. Speichere darum ab und zu eine Sicherung.</p>
    <button class="knopf zweit" data-tun="sicherung">Sicherung speichern</button>
    <label class="knopf text" style="cursor:pointer">Sicherung wiederherstellen<input type="file" accept="application/json,.json" data-aendern="wiederherstellen" style="position:absolute;opacity:0;width:1px;height:1px"></label></section>
  <section class="block leise klein"><p>Version ${VERSION}. Produktdaten: Open Food Facts (ODbL), von Freiwilligen gepflegt. Grundnahrungsmittel sind gerundete Richtwerte.</p><p style="margin-top:.5rem">Die App und Claude ersetzen keine ärztliche Beratung oder Ernährungsberatung.</p></section>`;
}

function zeigen() {
  ansicht.innerHTML = { heute: heuteHtml, verlauf: verlaufHtml, coach: coachHtml, mehr: mehrHtml }[S.tab]();
  tabs.hidden = false;
  tabs.innerHTML = `<div>${[["heute", "Heute"], ["verlauf", "Verlauf"], ["scan", "Scannen"], ["coach", "Coach"], ["mehr", "Mehr"]].map(([k, n]) => `<button ${k === "scan" ? 'class="scan" data-tun="scannen"' : `data-tun="tab" data-tab="${k}" ${S.tab === k ? 'aria-current="page"' : ""}`}>${icon(k)}${n}</button>`).join("")}</div>`;
}
function wechseln(t) { S.tab = t; zeigen(); scrollTo(0, 0); if (t === "mehr") Push.vorbereiten().catch(() => {}); }

let meldZeit;
function melde(text, knopf, tun) {
  const m = $("#meldung");
  m.innerHTML = `<div><span>${esc(text)}</span>${knopf ? `<button>${esc(knopf)}</button>` : ""}</div>`;
  if (knopf) $("button", m).onclick = () => { m.innerHTML = ""; tun(); };
  clearTimeout(meldZeit); meldZeit = setTimeout(() => (m.innerHTML = ""), knopf ? 7000 : 4000);
}

/* ---------- Blätter ---------- */
function oeffne(titel, inhalt) {
  blatt.innerHTML = `<div class="blatt"><header><h2 id="blattTitel">${esc(titel)}</h2><button class="pfeil" data-tun="zu" aria-label="Schliessen">${icon("zu")}</button></header>${inhalt}</div>`;
  blatt.setAttribute("aria-labelledby", "blattTitel");
  if (!blatt.open) blatt.showModal();
  blatt.scrollTop = 0;
}
const zu = () => blatt.open && blatt.close();
const mzWahl = (akt) => `<div class="chips" role="group" aria-label="Mahlzeit">${MAHLZEITEN.map(([k, n]) => `<button type="button" class="chip" data-tun="mz" data-mz="${k}" aria-pressed="${k === akt}">${n}</button>`).join("")}</div>`;

function zuletzt() {
  const m = new Map();
  for (const e of [...D.eintraege].sort((a, b) => (b.erstellt || 0) - (a.erstellt || 0))) {
    if (e.offen) continue;
    const k = e.lm?.code || e.name + e.menge;
    if (!m.has(k)) m.set(k, e);
    if (m.size >= 12) break;
  }
  return [...m.values()];
}
const lmZeile = (l, i) => `<li><button data-tun="waehlen" data-i="${i}"><span><span class="name">${esc(l.name)}</span><small>${l.marke ? esc(l.marke) + ", " : ""}${n0(l.kcal)} kcal pro 100 ${l.einheit}</small></span></button></li>`;

function hinzuBlatt() {
  S.treffer = [];
  oeffne("Essen hinzufügen", `<label class="feld"><span>Suchen</span><input id="suche" type="search" placeholder="z. B. Banane" autocomplete="off" autocorrect="off" enterkeyhint="search"></label>
    <div class="gitter"><button class="knopf" data-tun="scannen">Scannen</button><button class="knopf zweit" data-tun="selbst">Selbst eingeben</button></div><div id="ergebnis"></div>`);
  $("#suche").addEventListener("input", (e) => suchen(e.target.value));
  suchen("");
}
const falten = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function suchen(q) {
  const ziel = $("#ergebnis"), w = falten(q.trim()).split(/\s+/).filter(Boolean);
  if (!w.length) {
    const z = zuletzt();
    ziel.innerHTML = z.length ? `<h2>Zuletzt gegessen</h2><ul class="liste">${z.map((e) => `<li><button data-tun="nochmal" data-id="${esc(e.id)}"><span><span class="name">${esc(e.name)}</span>${e.menge ? `<small>${esc(e.menge)}</small>` : ""}</span><span class="wert">${n0(e.kcal)}</span></button></li>`).join("")}</ul>` : '<p class="leise">Rund 180 Grundnahrungsmittel sind auch ohne Internet dabei. Alles, was du scannst, kommt dazu.</p>';
    return;
  }
  const passt = (l) => { const t = falten(l.name + " " + l.marke); return w.every((x) => t.includes(x)); };
  const rang = (l) => (falten(l.name).startsWith(w[0]) ? 0 : 1);
  S.treffer = [...D.produkte, ...BASIS].filter(passt).sort((a, b) => rang(a) - rang(b)).slice(0, 25);
  ziel.innerHTML = `<ul class="liste">${S.treffer.map(lmZeile).join("")}</ul>${S.treffer.length ? "" : '<p class="leise">Auf dem Gerät nicht gefunden.</p>'}<div id="online"><button class="knopf zweit" style="margin-top:.75rem" data-tun="onlineSuche">Online nach «${esc(q.trim())}» suchen</button></div>`;
}
async function holen(urls) {
  let letzter;
  for (const u of urls) {
    try { const r = await fetch(u, { signal: AbortSignal.timeout(8000) }); if (r.status === 404) return { status: 0 }; if (!r.ok) throw new Error(r.status); return await r.json(); } catch (e) { letzter = e; }
  }
  throw letzter;
}
const FELDER = "code,product_name,product_name_de,brands,quantity,product_quantity,serving_quantity,serving_size,nutriments";
async function onlineSuche() {
  const q = $("#suche").value.trim(), o = $("#online");
  if (q.length < 2) return;
  o.innerHTML = '<p class="leise" style="padding:.75rem 0">Suche läuft …</p>';
  try {
    const r = await holen([`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&langs=de,fr,en&page_size=20&fields=${FELDER}`, `/api/suche?q=${encodeURIComponent(q)}`]);
    if ($("#suche")?.value.trim() !== q) return;
    const neu = (r.hits || r.products || []).map((p) => ausOFF(p)).filter((p) => p && p.code), start = S.treffer.length;
    S.treffer.push(...neu);
    o.innerHTML = neu.length ? `<h2 style="margin-top:1rem">Open Food Facts</h2><ul class="liste">${neu.map((l, i) => lmZeile(l, start + i)).join("")}</ul>` : '<p class="leise" style="padding:.75rem 0">Auch online nichts gefunden. Du kannst die Werte selbst eingeben oder Claude schätzen lassen.</p>';
  } catch { if ($("#online")) $("#online").innerHTML = `<p class="fehler" style="padding:.75rem 0">${navigator.onLine ? "Die Online-Suche antwortet gerade nicht. Versuch es in einer Minute nochmals." : "Du bist offline. Gib die Werte selbst ein oder such später nochmals."}</p>`; }
}

function portionBlatt(l, eintrag) {
  const menge = eintrag?.g ?? l.portion ?? 100;
  S.wahl = { l, eintrag };
  const ch = [[l.portion, "1 Portion"], [100, null], [l.packung, "Ganze Packung"]].filter((c, i, a) => c[0] && a.findIndex((x) => x[0] === c[0]) === i);
  oeffne(l.name, `<form data-form="portion" class="stapel" style="gap:1rem"><p class="leise">${l.marke ? esc(l.marke) + ", " : ""}${n0(l.kcal)} kcal pro 100 ${l.einheit}</p>
    <label class="feld">Menge in ${l.einheit}<input id="menge" type="text" inputmode="decimal" value="${menge}" autocomplete="off"></label>
    <div class="chips">${ch.map(([m, t]) => `<button type="button" class="chip" data-tun="menge" data-m="${m}">${t ? `${t} (${n0(m)} ${l.einheit})` : `${n0(m)} ${l.einheit}`}</button>`).join("")}</div>
    <div class="rechnung" id="rechnung"></div>${mzWahl(S.mahlzeit)}
    <button class="knopf">${eintrag && !eintrag.offen ? "Speichern" : "Eintragen"}</button>${eintrag ? '<button type="button" class="knopf text" data-tun="loeschen">Eintrag löschen</button>' : ""}</form>`);
  rechnen(); $("#menge").addEventListener("input", rechnen);
}
function rechnen() {
  const m = zahl($("#menge").value), p = portion(S.wahl.l, Number.isFinite(m) ? m : 0);
  $("#rechnung").innerHTML = `<b class="zahl">${n0(p.kcal)} kcal</b><span class="leise zahl klein">Eiweiss ${n1(p.eiweiss)} g, KH ${n1(p.kohlenhydrate)} g, Fett ${n1(p.fett)} g</span>`;
}
const nf = (k, l, v, pflicht) => `<label class="feld">${l}<input name="${k}" type="text" inputmode="decimal" autocomplete="off" value="${v ?? ""}" ${pflicht ? "required" : ""}></label>`;

function selbstBlatt(eintrag) {
  S.wahl = { eintrag };
  const e = eintrag || {}, name = e.offen ? "" : e.name ?? $("#suche")?.value ?? "";
  oeffne(eintrag ? "Eintrag bearbeiten" : "Selbst eingeben", `<form data-form="selbst" class="stapel" style="gap:1rem">
    <label class="feld">Was hast du gegessen?<input name="name" required maxlength="120" autocomplete="off" value="${esc(name)}"></label>
    <div class="gitter">${nf("kcal", "Kalorien (kcal)", e.kcal, true)}<label class="feld">Menge (freiwillig)<input name="menge" maxlength="60" autocomplete="off" value="${esc(e.menge ?? "")}"></label></div>
    <div class="gitter drei">${nf("eiweiss", "Eiweiss (g)", e.eiweiss)}${nf("kohlenhydrate", "KH (g)", e.kohlenhydrate)}${nf("fett", "Fett (g)", e.fett)}</div>
    ${mzWahl(S.mahlzeit)}<p class="fehler" role="alert" hidden></p><button class="knopf">${eintrag ? "Speichern" : "Eintragen"}</button>${eintrag ? '<button type="button" class="knopf text" data-tun="loeschen">Eintrag löschen</button>' : ""}</form>`);
}
function produktBlatt(code, grund, eintrag) {
  S.wahl = { code, eintrag };
  oeffne("Produkt anlegen", `<form data-form="produkt" class="stapel" style="gap:1rem"><p>${esc(grund)}</p><p class="leise klein">Barcode ${esc(code)}. Tippe die Werte pro 100 g von der Packung ab, dann kennt die App das Produkt ab jetzt auch offline.</p>
    <label class="feld">Name<input name="name" required maxlength="120" autocomplete="off"></label>
    <div class="gitter">${nf("kcal", "kcal pro 100 g", "", true)}${nf("eiweiss", "Eiweiss (g)")}${nf("kohlenhydrate", "Kohlenhydrate (g)")}${nf("fett", "Fett (g)")}${nf("portion", "1 Portion (g)")}</div>
    <p class="fehler" role="alert" hidden></p><button class="knopf">Weiter zur Menge</button>
    ${!navigator.onLine && !eintrag ? '<button type="button" class="knopf zweit" data-tun="merken">Merken und später laden</button>' : ""}${eintrag ? '<button type="button" class="knopf text" data-tun="loeschen">Eintrag löschen</button>' : ""}</form>`);
}

/* ---------- Scannen ---------- */
async function scannen() {
  zu();
  kamera.innerHTML = `<video playsinline muted autoplay></video><div class="rahmen"></div><div class="oben"><button class="chip" data-tun="kameraZu">Schliessen</button><button class="chip" data-tun="licht" hidden>Licht</button></div>
    <div class="unten"><p id="kstatus" role="status">Kamera startet …</p><div class="gitter"><label class="chip">Foto wählen<input type="file" accept="image/*" data-aendern="foto"></label><button class="chip" data-tun="nummer">Nummer tippen</button></div></div>`;
  kamera.showModal();
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("keine Kamera");
    const c = await kameraStarten($("video", kamera), gescannt);
    if (!kamera.open) return c.stoppen();
    S.cam = c;
    if (c.licht) $("[data-tun=licht]", kamera).hidden = false;
    $("#kstatus").textContent = "Halte den Barcode mit etwas Abstand in den Rahmen.";
  } catch (e) {
    const s = $("#kstatus"); if (s) s.textContent = e.name === "NotAllowedError" ? "Kein Zugriff auf die Kamera. Erlaube ihn in den iPhone-Einstellungen oder tippe die Nummer ein." : "Die Kamera lässt sich nicht starten. Wähle ein Foto oder tippe die Nummer ein.";
  }
}
function kameraZu() { S.cam?.stoppen(); S.cam = null; if (kamera.open) kamera.close(); }
kamera.addEventListener("close", () => { S.cam?.stoppen(); S.cam = null; kamera.innerHTML = ""; });

async function produktLaden(code) {
  const r = await holen([`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${FELDER}`, `/api/produkt/${code}`]);
  return r.product ? { gefunden: true, p: ausOFF(r.product, code), name: r.product.product_name_de || r.product.product_name } : { gefunden: false };
}
async function gescannt(code) {
  kameraZu();
  S.mahlzeit ??= mahlzeitNachUhr();
  const lokal = D.produkte.find((p) => p.code === code);
  if (lokal) return portionBlatt(lokal);
  if (!navigator.onLine) return produktBlatt(code, "Du bist offline und die App kennt dieses Produkt noch nicht.");
  oeffne("Produkt wird gesucht", `<p class="leise">Barcode ${esc(code)}</p>`);
  try {
    const r = await produktLaden(code);
    if (!blatt.open) return;
    if (r.p) { r.p.code = code; await DB.schreiben([["produkte", "put", r.p]]); D.produkte.push(r.p); return portionBlatt(r.p); }
    produktBlatt(code, r.gefunden ? `Für «${r.name || "dieses Produkt"}» sind online keine Kalorien hinterlegt.` : /^2\d{12}$/.test(code) ? "Das ist ein Etikett von der Waage im Laden. Solche Codes gelten nur im Laden selbst." : "Dieses Produkt ist online nicht erfasst.");
    if (r.name) $("[name=name]", blatt).value = r.name;
  } catch { if (blatt.open) produktBlatt(code, "Die Produktdatenbank antwortet gerade nicht."); }
}
// Offline gemerkte Scans nachladen
let laedtNach = false;
async function nachladen() {
  if (laedtNach || !navigator.onLine) return;
  const offen = D.eintraege.filter((e) => e.offen);
  if (!offen.length) return;
  laedtNach = true;
  const ae = []; let ok = 0;
  try {
    for (const e of offen) {
      let l = D.produkte.find((p) => p.code === e.code);
      if (!l) { try { l = (await produktLaden(e.code)).p; } catch { break; } if (l) { l.code = e.code; ae.push(["produkte", "put", l]); } }
      if (!l) continue;
      ae.push(["eintraege", "put", neuerEintrag(l, l.portion || 100, e)]); ok++;
    }
    if (ok) { await sichern(ae); melde(`${ok} ${ok === 1 ? "Scan" : "Scans"} nachgeladen. Bitte prüfe die Menge.`); }
  } finally { laedtNach = false; }
}
function neuerEintrag(l, g, alt) {
  const { code, name, marke, kcal, eiweiss, kohlenhydrate, fett, portion: po, packung, einheit } = l;
  return { id: alt?.id || neueId(), datum: alt?.datum || S.datum, mahlzeit: alt?.mahlzeit || S.mahlzeit, name: marke ? `${name} (${marke})` : name, menge: `${n0(g)} ${einheit}`, g, ...portion(l, g), lm: { code, name, marke, kcal, eiweiss, kohlenhydrate, fett, portion: po, packung, einheit }, erstellt: alt?.erstellt || Date.now() };
}

/* ---------- Import ---------- */
function vorschau(text) {
  const r = importPruefen(text, new Set(D.eintraege.map((e) => e.id)));
  S.plan = r.plan;
  const p = r.plan, fl = r.fehler.length ? `<div><h2>${r.ok ? "Wird nicht übernommen" : "Das hat nicht geklappt"}</h2><ul class="liste-punkte">${r.fehler.map((f) => `<li>${esc(f)}</li>`).join("")}</ul></div>` : "";
  if (!r.ok) return oeffne("Antwort von Claude", `${fl}<button class="knopf zweit" data-tun="zu">Schliessen</button>`);
  const doppelt = D.importe.includes(fingerabdruck(p));
  const ZN = { kcal: ["Kalorien", "kcal"], eiweiss: ["Eiweiss", "g"], kohlenhydrate: ["Kohlenhydrate", "g"], fett: ["Fett", "g"], wasser_ml: ["Wasser", "ml"], gewicht_kg: ["Zielgewicht", "kg"] }, alt = zieleAm(D.ziele, tag());
  const teile = [];
  if (doppelt) teile.push('<p class="fehler">Genau diese Antwort hast du schon einmal übernommen.</p>');
  if (p.eintraege.length) teile.push(`<div><h2>${p.eintraege.length} ${p.eintraege.length === 1 ? "Eintrag" : "Einträge"}, ${n0(summe(p.eintraege).kcal)} kcal</h2><ul class="liste">${p.eintraege.map((e) => `<li class="zeile"><span>${esc(e.name)}<small>${esc([mahlzeitName(e.mahlzeit), tagName(e.datum), e.menge].filter(Boolean).join(", "))}</small></span><span class="wert">${n0(e.kcal)}</span></li>`).join("")}</ul></div>`);
  if (p.ziele) teile.push(`<div><h2>Neue Ziele ab heute</h2><table class="tabelle"><tbody>${Object.entries(p.ziele).map(([k, v]) => `<tr><th scope="row">${ZN[k][0]}</th><td class="leise">${alt[k] ? n1(alt[k]) : "–"}</td><td><b>${n1(v)} ${ZN[k][1]}</b></td></tr>`).join("")}</tbody></table></div>`);
  if (p.wasser.length) teile.push(`<p>Wasser: ${p.wasser.map((w) => `+${n0(w.ml)} ml (${tagName(w.datum)})`).join(", ")}</p>`);
  if (p.gewicht.length) teile.push(`<p>Gewicht: ${p.gewicht.map((w) => `${n1(w.kg)} kg (${tagName(w.datum)})`).join(", ")}</p>`);
  if (p.lebensmittel.length) teile.push(`<p>Neu in deiner Liste: ${p.lebensmittel.map((l) => esc(l.name)).join(", ")}</p>`);
  if (p.loeschen.length) teile.push(`<div><h2>Wird gelöscht</h2><ul class="liste-punkte">${p.loeschen.map((id) => { const e = D.eintraege.find((x) => x.id === id); return `<li>${esc(e.name)}, ${n0(e.kcal)} kcal</li>`; }).join("")}</ul></div>`);
  if (p.notiz) teile.push(`<p class="notiz" style="margin:0">${esc(p.notiz)}</p>`);
  if (r.hinweise.length) teile.push(`<div><h2>Bitte prüfen</h2><ul class="liste-punkte">${r.hinweise.map((f) => `<li>${esc(f)}</li>`).join("")}</ul></div>`);
  oeffne("Vorschau", teile.join("") + fl + `<button class="knopf" data-tun="uebernehmen">${doppelt ? "Trotzdem übernehmen" : "Übernehmen"}</button>`);
}
async function uebernehmen() {
  const p = S.plan; if (!p) return; S.plan = null;
  const tageNeu = new Map(), hole = (d) => { if (!tageNeu.has(d)) tageNeu.set(d, { ...tagDaten(d) }); return tageNeu.get(d); };
  for (const w of p.wasser) { const t = hole(w.datum); t.wasser = (t.wasser || 0) + w.ml; }
  for (const g of p.gewicht) hole(g.datum).gewicht = g.kg;
  const zurueck = { ids: p.eintraege.map((e) => e.id), geloescht: D.eintraege.filter((e) => p.loeschen.includes(e.id)), tage: [...tageNeu.keys()].map((d) => tagDaten(d)), ziele: p.ziele ? D.ziele : null, codes: p.lebensmittel.map((l) => l.code), notiz: p.notiz ? D.notiz ?? null : undefined, importe: D.importe };
  const ae = [
    ...p.eintraege.map((e, i) => ["eintraege", "put", { ...e, erstellt: Date.now() + i }]), ...p.loeschen.map((id) => ["eintraege", "del", id]),
    ...[...tageNeu.values()].map((t) => ["tage", "put", t]), ...p.lebensmittel.map((l) => ["produkte", "put", l]),
    ["kv", "put", { k: "letzterImport", v: zurueck }], ["kv", "put", { k: "importe", v: [...new Set([...D.importe, fingerabdruck(p)])].slice(-200) }],
  ];
  if (p.ziele) ae.push(["kv", "put", { k: "ziele", v: zieleSetzen(p.ziele) }]);
  if (p.notiz) ae.push(["kv", "put", { k: "notiz", v: { text: p.notiz, datum: tag() } }]);
  zu(); S.tab = "heute"; S.datum = p.eintraege.length ? p.eintraege.at(-1).datum : tag();
  await sichern(ae); scrollTo(0, 0);
  melde("Übernommen", "Rückgängig", importZurueck);
}
async function importZurueck() {
  const z = D.letzterImport; if (!z) return;
  const ae = [...z.ids.map((i) => ["eintraege", "del", i]), ...z.geloescht.map((e) => ["eintraege", "put", e]), ...z.tage.map((t) => ["tage", "put", t]), ...z.codes.map((c) => ["produkte", "del", c]), ["kv", "del", "letzterImport"], ["kv", "put", { k: "importe", v: z.importe }]];
  if (z.ziele) ae.push(["kv", "put", { k: "ziele", v: z.ziele }]);
  if (z.notiz !== undefined) ae.push(["kv", "put", { k: "notiz", v: z.notiz }]);
  await sichern(ae); melde("Import rückgängig gemacht");
}
async function kopieren(text, ok) {
  try { await navigator.clipboard.writeText(text); melde(ok); }
  catch { oeffne("Text kopieren", `<p class="leise">Tippe in das Feld, wähle alles aus und kopiere es.</p><textarea readonly style="min-height:16rem">${esc(text)}</textarea>`); }
}

/* ---------- Aktionen ---------- */
const TUN = {
  tab: (b) => wechseln(b.dataset.tab),
  tag: (b) => { S.datum = plusTage(S.datum, +b.dataset.n); zeigen(); },
  zu, kameraZu, scannen: () => { if (!blatt.open) S.mahlzeit = mahlzeitNachUhr(); if (S.tab !== "heute" && !blatt.open) S.datum = tag(); scannen(); },
  licht: async (b) => b.setAttribute("aria-pressed", await S.cam.licht()),
  nummer: () => { kameraZu(); oeffne("Barcode eintippen", `<form data-form="nummer" class="stapel"><label class="feld">Zahlen unter dem Strichcode<input name="code" type="text" inputmode="numeric" autocomplete="off" required></label><p class="fehler" role="alert" hidden></p><button class="knopf">Produkt suchen</button></form>`); },
  hinzu: (b) => { S.mahlzeit = b.dataset.mz; hinzuBlatt(); },
  selbst: () => selbstBlatt(), onlineSuche,
  waehlen: (b) => portionBlatt(S.treffer[+b.dataset.i]),
  nochmal: async (b) => { const e = D.eintraege.find((x) => x.id === b.dataset.id); zu(); await sichern([["eintraege", "put", { ...e, id: neueId(), datum: S.datum, mahlzeit: S.mahlzeit, erstellt: Date.now() }]]); melde(`${e.name} eingetragen`); },
  bearbeiten: (b) => { const e = D.eintraege.find((x) => x.id === b.dataset.id); S.mahlzeit = e.mahlzeit; e.offen ? produktBlatt(e.code, "Die Nährwerte fehlen noch.", e) : e.lm ? portionBlatt(e.lm, e) : selbstBlatt(e); },
  loeschen: async () => { const e = S.wahl.eintrag; zu(); await sichern([["eintraege", "del", e.id]]); melde("Eintrag gelöscht", "Rückgängig", () => sichern([["eintraege", "put", e]])); },
  mz: (b) => { S.mahlzeit = b.dataset.mz; b.parentNode.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b)); },
  menge: (b) => { $("#menge").value = b.dataset.m; rechnen(); },
  merken: async () => { const code = S.wahl.code, name = $("[name=name]", blatt).value.trim(); zu(); await sichern([["eintraege", "put", { id: neueId(), datum: S.datum, mahlzeit: S.mahlzeit, name: name || `Barcode ${code}`, menge: "", kcal: 0, eiweiss: 0, kohlenhydrate: 0, fett: 0, offen: true, code, erstellt: Date.now() }]]); melde("Gemerkt. Die Werte kommen, sobald du online bist."); },
  wasser: (b) => { const t = tagDaten(S.datum); return sichern([["tage", "put", { ...t, wasser: Math.max(0, (t.wasser || 0) + +b.dataset.ml) }]]); },
  gewicht: () => { const t = tagDaten(S.datum), g = letztesGewicht(S.datum); oeffne("Gewicht eintragen", `<form data-form="gewicht" class="stapel"><label class="feld">Gewicht in kg<input name="kg" type="text" inputmode="decimal" autocomplete="off" value="${t.gewicht ?? g?.gewicht ?? ""}" required></label><p class="fehler" role="alert" hidden></p><button class="knopf">Eintragen</button></form>`); },
  zeitraum: (b) => { S.zeitraum = +b.dataset.n; S.gewaehlt = null; zeigen(); },
  tagWaehlen: (b) => { S.gewaehlt = b.dataset.datum; const y = scrollY; zeigen(); scrollTo(0, y); },
  tagOeffnen: (b) => { S.datum = b.dataset.datum; wechseln("heute"); },
  exportTage: (b) => { S.exportTage = +b.dataset.n; zeigen(); },
  exportieren: () => kopieren(exportFuerClaude({ tage: S.exportTage, heute: tag(), eintraege: D.eintraege, tagesdaten: D.tage, ziele: D.ziele, notiz: D.notiz }), "Kopiert. Füge es jetzt in deinem Claude-Projekt ein."),
  anweisung: () => kopieren(PROJEKTANWEISUNG, "Projektanweisung kopiert"),
  einfuegen: async () => { let t; try { t = await navigator.clipboard.readText(); } catch { $("#textfeld").open = true; $("#importtext").focus(); return melde("Füge den Text hier ein."); } vorschau(t); },
  textPruefen: () => vorschau($("#importtext").value),
  uebernehmen, importZurueck,
  pushTest: async (b) => { b.disabled = true; try { const r = await Push.testen(); melde(r.ok ? "Gesendet. Die Mitteilung kommt gleich." : `Der Push-Dienst lehnt ab (${r.status}). Schalte die Mitteilung aus und wieder ein.`); } catch { melde("Keine Verbindung zum Server."); } b.disabled = false; },
  sicherung: async () => {
    const [eintraege, tage, produkte, kv] = await Promise.all(["eintraege", "tage", "produkte", "kv"].map(DB.alle));
    const f = new File([JSON.stringify({ app: "kalorien-sicherung", version: 1, erstellt: new Date().toISOString(), eintraege, tage, produkte, kv: kv.filter((x) => !["geraet", "push"].includes(x.k)) })], `kalorien-sicherung-${tag()}.json`, { type: "application/json" });
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch { /* abgebrochen */ } return; }
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(f), download: f.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  },
  wiederherstellenJa: async () => {
    const d = S.sicherung; zu();
    const eigene = (await DB.alle("kv")).filter((x) => ["geraet", "push"].includes(x.k));
    await sichern([...["eintraege", "tage", "produkte", "kv"].map((s) => [s, "leeren"]), ...["eintraege", "tage", "produkte", "kv"].flatMap((s) => d[s].map((x) => [s, "put", x])), ...eigene.map((x) => ["kv", "put", x])]);
    melde("Sicherung wiederhergestellt");
  },
  trotzdem: () => { sessionStorage.setItem("browser", "1"); zeigen(); },
};
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-tun]");
  if (b && !b.disabled) Promise.resolve(TUN[b.dataset.tun](b)).catch((f) => { console.error(f); melde("Das hat nicht geklappt. Versuch es nochmals."); });
  else if (e.target === blatt) zu();
});
document.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.matches?.("rect[data-tun]")) { e.preventDefault(); TUN[e.target.dataset.tun](e.target); } });

const zeigFehler = (f, t) => { const p = $(".fehler", f); p.textContent = t; p.hidden = false; p.scrollIntoView({ block: "nearest" }); };
const FORM = {
  portion: async (f) => {
    const g = zahl($("#menge").value); if (!(g > 0 && g <= 5000)) return melde("Gib eine Menge zwischen 1 und 5000 ein.");
    const { l, eintrag } = S.wahl, e = neuerEintrag(l, g, eintrag); e.mahlzeit = S.mahlzeit;
    zu(); const ae = [["eintraege", "put", e]];
    if (l.quelle === "off") ae.push(["produkte", "put", l]);
    await sichern(ae); melde(`${l.name}: ${n0(e.kcal)} kcal ${eintrag && !eintrag.offen ? "gespeichert" : "eingetragen"}`);
  },
  selbst: async (f, d) => {
    const kcal = zahl(d.kcal), w = (k) => { const x = zahl(d[k]); return Number.isFinite(x) && x >= 0 ? x : 0; };
    if (!d.name.trim() || !(kcal >= 0 && kcal <= 10000)) return zeigFehler(f, "Gib einen Namen und Kalorien zwischen 0 und 10’000 ein.");
    const a = S.wahl.eintrag; zu();
    await sichern([["eintraege", "put", { id: a?.id || neueId(), datum: a?.datum || S.datum, mahlzeit: S.mahlzeit, name: d.name.trim(), menge: d.menge.trim(), kcal: Math.round(kcal), eiweiss: w("eiweiss"), kohlenhydrate: w("kohlenhydrate"), fett: w("fett"), erstellt: a?.erstellt || Date.now(), quelle: a?.quelle }]]);
    melde(a ? "Gespeichert" : `${d.name.trim()} eingetragen`);
  },
  produkt: async (f, d) => {
    const kcal = zahl(d.kcal), w = (k) => { const x = zahl(d[k]); return Number.isFinite(x) && x >= 0 && x <= 100 ? x : 0; };
    if (!d.name.trim() || !(kcal >= 0 && kcal <= 950)) return zeigFehler(f, "Prüfe Name und Kalorien. Pro 100 g sind höchstens 950 kcal möglich.");
    const { code, eintrag } = S.wahl, po = zahl(d.portion);
    const l = { code, name: d.name.trim(), marke: "", kcal: Math.round(kcal), eiweiss: w("eiweiss"), kohlenhydrate: w("kohlenhydrate"), fett: w("fett"), portion: po > 0 && po <= 3000 ? po : null, packung: null, einheit: "g", quelle: "eigen" };
    await DB.schreiben([["produkte", "put", l]]); D.produkte = [...D.produkte.filter((p) => p.code !== code), l]; portionBlatt(l, eintrag);
  },
  nummer: (f, d) => { const c = d.code.replace(/\D/g, ""); if (!pruefziffer(c)) return zeigFehler(f, "Diese Nummer stimmt nicht. Tippe alle 8 oder 13 Ziffern ab."); return gescannt(normal(c)); },
  gewicht: async (f, d) => { const kg = zahl(d.kg); if (!(kg >= 20 && kg <= 400)) return zeigFehler(f, "Gib ein Gewicht zwischen 20 und 400 kg ein."); zu(); await sichern([["tage", "put", { ...tagDaten(S.datum), gewicht: Math.round(kg * 10) / 10 }]]); melde("Gewicht eingetragen"); },
  ziele: async (f, d) => {
    const z = {}; for (const [k, max] of [["kcal", 8000], ["eiweiss", 500], ["kohlenhydrate", 1200], ["fett", 400], ["wasser_ml", 8000]]) { const v = zahl(d[k]); if (!(v > 0 && v <= max)) return zeigFehler(f, "Bitte prüfe die Werte. Ein Feld ist leer oder unplausibel."); z[k] = Math.round(v); }
    if (z.kcal < KCAL_MIN) return zeigFehler(f, `Die App nimmt keine Ziele unter ${n0(KCAL_MIN)} kcal an. Sprich mit einer Ärztin oder einem Arzt, wenn du weniger essen sollst.`);
    const g = zahl(d.gewicht_kg); z.gewicht_kg = g >= 20 && g <= 400 ? g : null;
    await sichern([["kv", "put", { k: "ziele", v: zieleSetzen(z) }]]); melde("Ziele gespeichert");
  },
};
document.addEventListener("submit", (e) => {
  e.preventDefault(); const f = e.target;
  Promise.resolve(FORM[f.dataset.form](f, Object.fromEntries(new FormData(f)))).catch((x) => { console.error(x); melde("Speichern hat nicht geklappt. Versuch es nochmals."); });
});

const AENDERN = {
  push: async (el) => {
    const an = el.checked; el.disabled = true;
    try { if (an) await Push.aktivieren($("#pushZeit").value || "20:30"); else await Push.deaktivieren(); D.push = await DB.kv("push"); zeigen(); melde(an ? `Zusammenfassung kommt täglich um ${D.push.zeit}` : "Mitteilung ausgeschaltet"); }
    catch (f) { el.checked = !an; el.disabled = false; melde(/erlaubt/.test(f.message) ? f.message : navigator.onLine ? `Einschalten hat nicht geklappt: ${f.message}` : "Dafür brauchst du kurz Internet."); }
  },
  pushZeit: async (el) => { if (!D.push?.aktiv || !el.value) return; try { await Push.aktivieren(el.value); D.push = await DB.kv("push"); melde(`Zusammenfassung kommt täglich um ${el.value}`); } catch { el.value = D.push.zeit; melde("Uhrzeit nicht gespeichert. Dafür brauchst du kurz Internet."); } },
  foto: async (el) => {
    const f = el.files[0]; if (!f) return; $("#kstatus").textContent = "Foto wird gelesen …";
    const c = await ausBild(f).catch(() => null);
    if (c) return gescannt(c); if ($("#kstatus")) $("#kstatus").textContent = "Auf dem Foto ist kein Barcode lesbar. Versuch es näher und ohne Schatten."; el.value = "";
  },
  wiederherstellen: async (el) => {
    let d; try { d = JSON.parse(await el.files[0].text()); } catch { /* unten behandelt */ } el.value = "";
    if (d?.app !== "kalorien-sicherung" || !["eintraege", "tage", "produkte", "kv"].every((s) => Array.isArray(d[s]))) return melde("Das ist keine Sicherung dieser App.");
    S.sicherung = d; oeffne("Sicherung wiederherstellen?", `<p>Die Sicherung vom ${new Date(d.erstellt).toLocaleDateString("de-CH")} enthält ${d.eintraege.length} Einträge. Sie ersetzt alles, was jetzt in der App ist (${D.eintraege.length} Einträge).</p><button class="knopf" data-tun="wiederherstellenJa">Ersetzen</button><button class="knopf zweit" data-tun="zu">Abbrechen</button>`);
  },
};
document.addEventListener("change", (e) => { const a = e.target.dataset?.aendern; if (a) AENDERN[a](e.target); });

/* ---------- Start ---------- */
function installHinweis() {
  tabs.hidden = true;
  ansicht.innerHTML = `<header class="kopf schlicht"><h1>Kalorien auf den Home-Bildschirm legen</h1></header><div class="etikett" style="padding-bottom:1rem"><ol class="schritte"><li>Tippe in Safari auf Teilen. Je nach iOS-Version liegt es hinter den drei Punkten.</li><li>Wähle «Zum Home-Bildschirm».</li><li>Lass «Als Web-App öffnen» eingeschaltet und tippe auf «Hinzufügen».</li><li>Öffne die App ab jetzt über das neue Symbol.</li></ol></div><p class="leise" style="margin:1rem 0">Erst dann funktionieren Mitteilungen, und deine Daten bleiben dauerhaft gespeichert. Einträge aus Safari erscheinen nicht in der installierten App.</p><button class="knopf text" data-tun="trotzdem">Nur im Browser ausprobieren</button>`;
}
function aufwachen() {
  const h = tag();
  if (h !== S.heute) { if (S.datum === S.heute) S.datum = h; S.heute = h; if (!blatt.open && !kamera.open) zeigen(); }
  nachladen(); Push.auffrischen().catch(() => {});
}
async function start() {
  await DB.oeffnen(); await laden();
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), app = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
  if (new URLSearchParams(location.search).has("ansicht")) history.replaceState(null, "", "/");
  if (ios && !app && !sessionStorage.getItem("browser")) installHinweis(); else zeigen();
  zusammenfassungAblegen();
  navigator.storage?.persist?.().catch(() => {});
  if ("serviceWorker" in navigator) {
    const hatte = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => hatte && melde("Neue Version ist bereit", "Neu laden", () => location.reload()));
    navigator.serviceWorker.addEventListener("message", (e) => { if (e.data?.typ === "heute") { S.datum = tag(); zu(); wechseln("heute"); } });
    const reg = await navigator.serviceWorker.register("/sw.js").catch(() => null);
    document.addEventListener("visibilitychange", () => { if (document.hidden) { if (kamera.open) kameraZu(); } else { reg?.update().catch(() => {}); aufwachen(); } });
  }
  addEventListener("online", aufwachen);
  aufwachen();
}
start().catch((e) => { console.error(e); ansicht.innerHTML = '<h1>Die App kann nicht speichern</h1><p style="margin-top:.75rem">Der Speicher ist blockiert. Schalte den privaten Modus aus und öffne die App erneut.</p>'; });
