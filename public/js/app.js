import { alkoholGramm, alkoholTage, alkoholWoche } from "./alkohol.js";
import { zuckerGramm, zuckerMax } from "./zucker.js";
import { ALK_ARM, ALK_RISKANT, ampelLebensmittel, gesamt, GEWICHTE, tagesAmpel, zeichen } from "./ampel.js";
import { BASIS } from "./basis.js";
import * as DB from "./db.js";
import { gewichtDiagramm, kalorienDiagramm, ring } from "./diagramm.js";
import { koerperSauber, MASSE, mass, massOk, massWert, messreihe } from "./koerper.js";
import * as B from "./bewegung.js";
import * as Kochen from "./kochen.js";
import { ANWEISUNG_VERSION, ausgabenAnfrage, ausOFF, einkaufAnfrage, exportFuerClaude, fingerabdruck, importPruefen, KCAL_MIN, mahlzeitNachUhr, MAKROS, NUR_GERAET, sicherungPruefen, planBis, planNaehr, kochAnfrage, vorratAnfrage, portion, PROJEKTANWEISUNG, rezeptZu, zutatenAusPlan, summe, zieleAm, zusammenfassung } from "./logik.js";
import { kalender as kalenderDatei } from "./ics.js";
import { euro, ladenWahl, listeHtml, listeText, mergen, tageAusText, terminName } from "./liste.js";
import { aufListe, baldAb, deckung, einraeumen, gebucht, datumLeiste, inhalt, KUEHL, kochbar, kurzesDatum, mitChargen, nachkauf, restBis, restDazu, resteDa, restTage, TK, umdatiert, vorratLesen, verbrauchFuer, vorratArtikel, vorratHtml, vorratMergen } from "./vorrat.js";
import { neuesPaar, oeffnen as siegelOeffnen, versiegeln } from "./siegel.js";
import { bereichText, GILT, leseDaten, leseUmfang } from "./lesen.js";
import { aenderung, belegSauber, doppelt as bonDoppelt, gekauft, guenstigster, letzterPreis, monat, monatPlus, preise } from "./haushalt.js";
import * as Tresor from "./tresor.js";
import * as Teilen from "./teilen.js";
import * as Server from "./server.js";
import * as Push from "./push.js";
import { mengeText, portionenText, rezeptEintrag, rezeptFuerClaude, schrittTeile, zutatText, dauerText } from "./rezept.js";
import { ausBild, kameraStarten, normal, pruefziffer } from "./scan.js";
import { datumText, esc, MAHLZEITEN, mahlzeitName, n0, n1, neueId, plusTage, tag, tagName, eingabe, feldwert } from "./util.js";

const VERSION = "2.7.1";
const $ = (s, w = document) => w.querySelector(s);
const ansicht = $("#ansicht"), tabs = $("#tabs"), blatt = $("#blatt"), kamera = $("#kamera");

const D = { eintraege: [], tage: [], produkte: [], rezepte: [], plan: [], liste: [], vorrat: [], vorlagen: [], belege: [], budget: null, sicherung: null, briefkasten: null, post: [], laeden: null, listeTeil: null, kalender: null, besitzer: null, anweisung: null, ziele: [], notiz: null, letzterImport: null, importe: [], push: null };
const S = { tab: "heute", datum: tag(), heute: tag(), zeitraum: 7, gewaehlt: null, exportTage: 1, mahlzeit: null, wahl: null, plan: null, cam: null, rezept: null, vonPlan: null, portionen: 2, kueche: "plan", mass: "gewicht", sicht: "essen", monat: tag().slice(0, 7) };

const I = {
  heute: '<circle cx="12" cy="12" r="8.5" opacity=".35"/><path d="M12 3.5a8.5 8.5 0 1 1-8.1 5.9"/>', verlauf: '<path d="M5.5 19v-6M12 19V5M18.5 19v-9" stroke-width="3.4"/>',
  wasser: '<path d="M12 3.5s6 6.3 6 10.5a6 6 0 0 1-12 0c0-4.2 6-10.500 6-10.500z"/>', koerper: '<circle cx="12" cy="5" r="2.200"/><path d="M12 9.500v5.500M7 10.500l5-1 5 1M9 21l3-6 3 6"/>',
  fruehstueck: '<path d="M3 18.500h18M6.500 15a5.500 5.500 0 0 1 11 0M12 3v3.500M4.500 8l2 1.500M19.500 8l-2 1.500M9.800 4.900 12 2.800l2.200 2.100"/>', mittag: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>', abend: '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/>', snack: '<path d="M12 7.500c-1.500-1.300-6.500-1.500-6.500 4 0 4.500 3 9 5 9 .8 0 1-.5 1.500-.5s.7.5 1.500.500c2 0 5-4.500 5-9 0-5.500-5-5.300-6.500-4zM12 7.500c0-2 1-3.500 2.800-4"/>',
  scan: '<path d="M3 8V4h4M17 4h4v4M21 16v4h-4M7 20H3v-4M7 9v6M10.5 9v6M13.5 9v6M17 9v6"/>', coach: '<path d="M12 4.500c-4.700 0-8.500 3-8.500 6.900 0 2.200 1.200 4.100 3.100 5.400-.1 1-.6 2.100-1.500 3 1.700-.1 3.200-.7 4.300-1.700.8.2 1.700.300 2.600.300 4.700 0 8.500-3.100 8.500-7s-3.800-6.900-8.500-6.900z"/>',
  mehr: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  rezepte: '<path d="M5 11h14v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM2 11h20M9 7V4M15 7V4"/>',
  links: '<path d="M15 5l-7 7 7 7"/>', rechts: '<path d="M9 5l7 7-7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', zu: '<path d="M6 6l12 12M18 6L6 18"/>',
};
const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

/* ---------- Daten ---------- */
async function laden() {
  [D.eintraege, D.tage, D.produkte, D.rezepte, D.plan, D.liste, D.vorrat, D.vorlagen, D.belege] = await Promise.all(["eintraege", "tage", "produkte", "rezepte", "plan", "liste", "vorrat", "vorlagen", "belege"].map(DB.alle));
  [D.ziele, D.notiz, D.letzterImport, D.importe, D.push, D.anweisung, D.laeden, D.listeTeil, D.kalender, D.besitzer, D.vorratAbzug, D.sicherung, D.briefkasten, D.budget, D.mitesser] = await Promise.all(["ziele", "notiz", "letzterImport", "importe", "push", "anweisung", "laeden", "liste", "kalender", "besitzer", "vorratAbzug", "sicherung", "briefkasten", "budget", "mitesser"].map(DB.kv));
  D.ziele ??= []; D.importe ??= []; D.post = postGueltig(await DB.kv("post"));
  if (D.laeden) D.laeden.laeden = D.laeden.laeden.filter((l) => !["Migros", "Coop", "Denner", "Volg"].includes(l)); // Auswahl aus älteren Versionen
  D.preise = preise(D.belege); D.alk = alkoholTage(D.eintraege);
  D.rezepte.sort((a, b) => a.name.localeCompare(b.name, "de"));
}
async function sichern(aenderungen) {
  await DB.schreiben(aenderungen);
  await laden();
  await zusammenfassungAblegen();
  zeigen();
  baldSichern();
  if (aenderungen.some(([s]) => s === "liste" || s === "vorrat")) listeSync();
  if (aenderungen.some(([s]) => s === "plan" || s === "rezepte")) planSync();
}
// Fertige Texte für heute und morgen ablegen, der Abend-Push liest sie dort.
async function zusammenfassungAblegen() {
  try {
    const out = {};
    for (const d of [tag(), plusTage(tag(), 1)]) {
      const es = D.eintraege.filter((e) => e.datum === d), t = tagDaten(d);
      const ab = baldAb(D.vorrat, d, 1).slice(0, 4).map((x) => x.name);
      if (es.length || t.wasser || ab.length) { out[d] = zusammenfassung(es, t, zieleAm(D.ziele, d), alkoholWoche(D.alk, d)); if (ab.length) out[d].text += `\nBald aufbrauchen: ${ab.join(", ")}`; }
    }
    await (await caches.open("zusammenfassung")).put("/_zusammenfassung.json", new Response(JSON.stringify(out), { headers: { "Content-Type": "application/json" } }));
  } catch { /* ohne Service Worker nicht nötig */ }
}
const tagDaten = (d) => D.tage.find((t) => t.datum === d) || { datum: d, wasser: 0, gewicht: null };
const amTag = (d) => D.eintraege.filter((e) => e.datum === d);
const letztesGewicht = (d) => D.tage.filter((t) => t.gewicht && t.datum <= d).sort((a, b) => b.datum.localeCompare(a.datum))[0];
const zieleSetzen = (neu, d = tag()) => [...D.ziele.filter((z) => z.ab !== d), { ...zieleAm(D.ziele, d), ...neu, ab: d }];

/* ---------- Ansichten ---------- */
const spur = (ist, soll, stufe) => `<div class="spur"><i class="${stufe}" style="width:${Math.min(100, soll ? (ist / soll) * 100 : 0)}%"></i></div>`;
const tagFertig = (d) => d < tag() || (d === tag() && new Date().getHours() >= 20);
const ampelAm = (d) => tagesAmpel(summe(amTag(d)), tagDaten(d).wasser || 0, zieleAm(D.ziele, d), tagFertig(d), alkoholWoche(D.alk, d));
const gesamtAm = (d) => gesamt(ampelAm(d), summe(amTag(d)), zieleAm(D.ziele, d), tagFertig(d));
const weiterKochen = () => { const k = Kochen.stand(); return k && D.rezepte.some((r) => r.id === k.id) ? `<div class="kochtnoch kochbanner"><button class="knopf zweit" data-tun="weiterKochen">Weiterkochen: ${esc(k.name)}</button><button class="pfeil" data-tun="kochenWeg" aria-label="Kochmodus beenden">${icon("zu")}</button></div>` : ""; };

const bild = (n, farbe) => `<div class="bild" data-bild="${n}" style="--b:${farbe}">${icon(n)}</div>`;
const MZ_FARBE = { fruehstueck: "#F0860B", mittag: "#E0A100", abend: "#5E5CE6", snack: "#30A46C" };
function koerperText(t) {
  const u = MASSE.slice(2).filter(([k]) => massWert(t, k)).length;
  return [t.gewicht && `${n1(t.gewicht)} kg`, t.koerper?.kfa && `${n1(t.koerper.kfa)} % Körperfett`, u && `${u} ${u === 1 ? "Umfang" : "Umfänge"}`].filter(Boolean).join(", ");
}
// „ab“, wenn bei einzelnen Einträgen keine Angabe da ist
const zuckerIst = (s) => `${s.zuckerFehlt > 0 ? "ab " : ""}${n0(s.zucker)}`;
function heuteHtml() {
  const d = S.datum, es = amTag(d), s = summe(es), z = zieleAm(D.ziele, d), t = tagDaten(d), g = letztesGewicht(d), rest = Math.round(z.kcal - s.kcal), am = ampelAm(d), an = es.length > 0, ges = gesamtAm(d);
  const notiz = d === tag() && D.notiz && D.notiz.datum >= plusTage(d, -3) ? `<p class="notiz">${esc(D.notiz.text)}<br><span class="leise klein">Claude, ${tagName(D.notiz.datum).toLowerCase() === "heute" ? "heute" : datumText(D.notiz.datum, { day: "numeric", month: "long" })}</span></p>` : "";
  return `<header class="kopf"><div><h1>${tagName(d)}</h1><p class="leise">${datumText(d)}</p></div>
    <button class="pfeil" data-tun="tag" data-n="-1" aria-label="Vorheriger Tag">${icon("links")}</button><button class="pfeil" data-tun="tag" data-n="1" aria-label="Nächster Tag" ${d >= plusTage(tag(), 7) ? "disabled" : ""}>${icon("rechts")}</button><button class="pfeil" data-tun="tab" data-tab="mehr" aria-label="Einstellungen">${icon("mehr")}</button></header>${D.besitzer ? "" : `<button class="knopf zweit kochtnoch" data-tun="serverCode">Server mit Code schützen</button>`}${postHinweis()}${sicherungHinweis()}${weiterKochen()}
  <section class="etikett" aria-label="Tagesbilanz">
    <div class="ziffern"><span><b data-zahl="gegessen">${n0(s.kcal)}</b> gegessen</span><div class="ring">${ring(s.kcal / z.kcal, S.ring ?? 0, `${n0(s.kcal)} von ${n0(z.kcal)} Kilokalorien gegessen`)}<p${rest < 0 ? ' class="drueber"' : ""}><b data-zahl="rest">${n0(Math.abs(rest))}</b> ${rest >= 0 ? "kcal übrig" : "kcal darüber"}</p></div><span><b data-zahl="ziel">${n0(z.kcal)}</b> Ziel</span></div>
    ${an ? `<button class="ampelknopf" data-tun="ampel" aria-label="Tagesbewertung: ${ges.wort}. ${ges.text}. Erklärung anzeigen"><span class="urteil">${zeichen(ges, true)}${ges.wort}${icon("rechts")}</span><small>${ges.text}</small></button>` : '<p style="height:1rem"></p>'}
    <dl class="naehr">${MAKROS.map(([k, n]) => `<div><dt>${n}</dt><dd>${spur(s[k], z[k], am[k].stufe)}${n0(s[k])} / ${n0(z[k])} g${an ? zeichen(am[k]) : ""}</dd></div>`).join("")}<div><dt>Zucker</dt><dd>${spur(s.zucker, zuckerMax(z), am.zucker?.stufe || "")}${zuckerIst(s)} / ${n0(zuckerMax(z))} g${an ? zeichen(am.zucker) : ""}</dd></div></dl>
  </section>${notiz}
  <section aria-label="Wasser und Körper">
    <div class="zeile">${bild("wasser", "#0A84FF")}<div><h2>Wasser${t.wasser ? zeichen(am.wasser) : ""}</h2><span class="leise klein zahl">${n1(t.wasser / 1000)} von ${n1(z.wasser_ml / 1000)} l</span></div>
      <div class="knoepfe"><button class="chip rund" data-tun="wasser" data-ml="-200" aria-label="200 Milliliter abziehen" ${t.wasser ? "" : "disabled style=\"opacity:.35\""}>−</button><button class="chip" data-tun="wasser" data-ml="200" aria-label="200 Milliliter dazu">+200</button><button class="chip" data-tun="wasser" data-ml="500" aria-label="500 Milliliter dazu">+500</button></div></div>
    <div class="zeile">${bild("koerper", "#AF52DE")}<div><h2>Körper</h2><span class="leise klein zahl">${koerperText(t) || (g ? `zuletzt ${n1(g.gewicht)} kg` : "Gewicht, Körperfett, Umfänge")}</span></div><button class="chip" data-tun="gewicht">${koerperText(t) ? "Ändern" : "Eintragen"}</button></div>
  </section>
  ${MAHLZEITEN.map(([k, n]) => { const l = es.filter((e) => e.mahlzeit === k); return `<section class="mahlzeit"><header>${bild(k, MZ_FARBE[k])}<h2>${n}</h2>${l.length ? `<span class="zahl">${n0(summe(l).kcal)} kcal</span>` : ""}<button class="plus" data-tun="hinzu" data-mz="${k}" aria-label="${n}: Eintrag hinzufügen">${icon("plus")}</button></header>
    <ul class="liste">${l.length || d > tag() ? "" : gesternZeile(k, d)}${D.plan.filter((p) => p.datum === d && p.mahlzeit === k && !p.gegessen).map((p) => `<li><button data-tun="planOeffnen" data-id="${esc(p.id)}"><span><span class="name">${esc(p.name)}</span><small>Geplant${p.zeit ? ` um ${p.zeit}` : ""}. Tippe zum Eintragen oder Kochen.</small></span><span class="wert leise">${planNaehr(p, D.rezepte) ? n0(planNaehr(p, D.rezepte).kcal) : ""}</span></button></li>`).join("")}${l.map((e) => `<li><button data-tun="bearbeiten" data-id="${esc(e.id)}"><span><span class="name">${esc(e.name)}</span>${e.offen ? "<small>Wird geladen, sobald du online bist. Tippe, um selbst Werte einzugeben.</small>" : e.menge ? `<small>${esc(e.menge)}</small>` : ""}</span><span class="wert">${e.offen ? "offen" : n0(e.kcal)}</span></button></li>`).join("")}</ul></section>`; }).join("")}`;
}

const verlaufKopf = () => `<header class="kopf schlicht"><h1>Verlauf</h1></header><div class="segment">${[["essen", "Ernährung"], ["geld", "Ausgaben"]].map(([k, n]) => `<button data-tun="sicht" data-s="${k}" aria-pressed="${S.sicht === k}">${n}</button>`).join("")}</div>`;
// Verlauf der Gesamtbewertung und des Alkohols
function bewertungHtml(voll) {
  const l = voll.map((x) => ({ d: x.d, g: gesamtAm(x.d), alk: D.alk.get(x.d) || 0 })), f = l.filter((x) => tagFertig(x.d)); if (!l.length) return "";
  const n = (s) => f.filter((x) => x.g.stufe === s).length, w = (k, e, m) => k > 0 && `${k} ${k === 1 ? e : m}`, ohne = f.filter((x) => x.alk < 1).length, wo = alkoholWoche(D.alk, tag());
  return `<section><h2>Tagesbewertung</h2><p class="leise klein">${f.length ? [w(n("gruen"), "guter Tag", "gute Tage"), w(n("gelb"), "gemischter Tag", "gemischte Tage"), w(n("rot"), "unausgewogener Tag", "unausgewogene Tage")].filter(Boolean).join(", ") : "Die erste Bewertung steht heute Abend fest."}</p>
    <div class="tagegitter">${l.map((x) => `<button data-tun="tagOeffnen" data-datum="${esc(x.d)}" aria-label="${datumText(x.d)}: ${x.g.wort}">${zeichen(x.g, true)}<span>${datumText(x.d, { weekday: "short" })}<br>${datumText(x.d, { day: "numeric", month: "numeric" })}</span></button>`).join("")}</div>
    ${f.length ? `<div class="zeile"><div><b>Alkohol</b><br><span class="leise klein">${f.length === ohne ? `Kein Alkohol an ${ohne} ${ohne === 1 ? "Tag" : "Tagen"}` : `${ohne} von ${f.length} Tagen ohne`}${wo >= 1 ? `. In den letzten 7 Tagen etwa ${n0(wo)} g, ${wo < ALK_ARM ? "laut DGE risikoarm" : wo <= ALK_RISKANT ? "laut DGE ein mittleres Risiko" : "laut DGE riskant"}` : ""}.</span></div></div>` : ""}</section>`;
}
function verlaufHtml() {
  if (S.sicht === "geld") return ausgabenHtml();
  const h = tag(), { svg, daten } = kalorienDiagramm({ tage: S.zeitraum, heute: h, eintraege: D.eintraege, ziele: D.ziele, gewaehlt: S.gewaehlt });
  const voll = daten.filter((x) => !x.leer), schnitt = voll.length ? voll.reduce((a, x) => a + x.kcal, 0) / voll.length : 0;
  const ab = plusTage(h, -179), da = MASSE.filter(([k]) => messreihe(D.tage, k, ab).length), wahl = da.some(([k]) => k === S.mass) ? S.mass : da[0]?.[0] || "gewicht";
  const [, mn, me] = mass(wahl), g = messreihe(D.tage, wahl, ab);
  const w = S.gewaehlt && daten.find((x) => x.d === S.gewaehlt);
  const diff = g.length > 1 ? g.at(-1).kg - g[0].kg : 0;
  return `${verlaufKopf()}
  <div class="segment">${[7, 30].map((n) => `<button data-tun="zeitraum" data-n="${n}" aria-pressed="${S.zeitraum === n}">${n} Tage</button>`).join("")}</div>
  <section><h2>${voll.length ? `Im Schnitt ${n0(schnitt)} kcal pro Tag` : "Noch keine Einträge in diesem Zeitraum"}</h2>
    <p class="leise klein">${voll.length ? `Gerechnet an ${voll.length} ${voll.length === 1 ? "Tag" : "Tagen"} mit Einträgen. Tippe auf einen Tag für Details.` : "Sobald du etwas einträgst, siehst du hier deine Tage im Vergleich."}</p>
    ${svg}<div class="legende"><span><i></i>Ziel</span><span>${zeichen({ stufe: "gruen" }, true)}im Rahmen</span><span>${zeichen({ stufe: "gelb" }, true)}knapp darüber, weit darunter</span><span>${zeichen({ stufe: "rot" }, true)}deutlich darüber</span></div>
    ${w ? `<div class="zeile"><div><b>${datumText(w.d)}</b><br><span class="leise zahl">${w.leer ? "Keine Einträge" : `${n0(w.kcal)} von ${n0(w.ziel)} kcal, ${w.ampel.wort}`}</span></div><button class="chip" data-tun="tagOeffnen" data-datum="${esc(w.d)}">Öffnen</button></div>` : ""}
    <details><summary>Als Tabelle ${icon("rechts")}</summary><table class="tabelle"><thead><tr><th>Tag</th><th>kcal</th><th>Eiweiß</th><th>Wasser</th></tr></thead><tbody>${[...daten].reverse().map((x) => `<tr><th scope="row">${datumText(x.d, { weekday: "short", day: "numeric", month: "numeric" })}</th><td>${x.leer ? "–" : n0(x.kcal) + zeichen(x.ampel)}</td><td>${x.leer ? "–" : n0(summe(amTag(x.d)).eiweiss) + " g"}</td><td>${tagDaten(x.d).wasser ? n1(tagDaten(x.d).wasser / 1000) + " l" : "–"}</td></tr>`).join("")}</tbody></table></details></section>
  ${bewertungHtml(daten.filter((x) => !x.leer))}
  <section><h2>${g.length ? `${mn}: ${n1(g.at(-1).kg)} ${me}` : "Körperwerte"}</h2>
    ${g.length ? `<p class="leise klein">${g.length > 1 ? `${Math.abs(diff) < 0.05 ? "Unverändert" : `${n1(Math.abs(diff))} ${me === "%" ? "Prozentpunkte" : me} ${diff < 0 ? "weniger" : "mehr"}`} seit ${datumText(g[0].datum, { day: "numeric", month: "long" })}` : "Ab dem zweiten Wert siehst du hier den Verlauf."}</p>
      ${da.length > 1 ? `<div class="chips" style="margin-top:.75rem" role="group" aria-label="Messwert">${da.map(([k, n]) => `<button class="chip" data-tun="mass" data-mass="${k}" aria-pressed="${k === wahl}">${n}</button>`).join("")}</div>` : ""}
      ${gewichtDiagramm(g, wahl === "gewicht" ? zieleAm(D.ziele, h).gewicht_kg : null, mn, me)}
      <details><summary>Alle Werte ${icon("rechts")}</summary><table class="tabelle"><tbody>${[...g].reverse().slice(0, 60).map((x) => `<tr><th scope="row">${datumText(x.datum, { day: "numeric", month: "long" })}</th><td>${n1(x.kg)} ${me}</td></tr>`).join("")}</tbody></table></details>` : '<p class="leise klein">Trage Gewicht, Körperfett und Umfänge auf der Seite „Heute“ ein.</p>'}</section>`;
}

/* ---------- Haushaltsbuch ---------- */
const monatName = (jm) => new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric" }).format(new Date(`${jm}-15T12:00:00`));
const preisHinweis = (x) => { const p = letzterPreis(x.name, D.preise); return p ? `Zuletzt ${euro(p.stueck)}${p.packung ? ` für ${p.packung} ${p.einheit}` : ""} bei ${p.laden}` : ""; };
const grundText = (e) => (e.grund === null ? "" : e.einheit === "Stück" ? `${euro(e.grund)} pro Stück` : `${euro(e.grund)} pro ${e.einheit === "ml" ? "Liter" : "kg"}`);
const postenListe = (b) => `<ul class="liste">${b.posten.map((p) => `<li class="zeile"><span>${esc(p.name)}<small>${esc([p.anzahl !== 1 && `${n1(p.anzahl)} ×`, p.packung && `${n1(p.packung)} ${p.einheit}`].filter(Boolean).join(" ") || p.kategorie)}</small></span><span class="wert">${euro(p.preis)}</span></li>`).join("")}</ul>`;
const balkenListe = (l, total) => `<ul class="saeulen">${l.map(([k, v]) => `<li><span>${esc(k)}</span><span class="zahl">${euro(v)}</span><div class="spur"><i style="width:${Math.max(0, Math.min(100, total > 0 ? (v / total) * 100 : 0))}%"></i></div></li>`).join("")}</ul>`;
function ausgabenHtml() {
  const jm = S.monat, akt = tag().slice(0, 7), m = monat(D.belege, jm), vj = monatPlus(jm, -1), v = monat(D.belege, vj, jm === akt ? Number(tag().slice(8)) : 31), diff = Math.round((m.total - v.total) * 100) / 100, rest = D.budget ? D.budget - m.total : 0;
  const teuer = D.preise.filter((x) => aenderung(x)).sort((a, b) => b.e[0].datum.localeCompare(a.e[0].datum)).slice(0, 5);
  return `${verlaufKopf()}
  <section><div class="monat"><button class="pfeil" data-tun="monat" data-n="-1" aria-label="Vorheriger Monat">${icon("links")}</button><h2>${monatName(jm)}</h2><button class="pfeil" data-tun="monat" data-n="1" aria-label="Nächster Monat" ${jm >= akt ? "disabled" : ""}>${icon("rechts")}</button></div>
    <p class="geld">${euro(m.total)}</p>
    ${v.belege.length && m.belege.length ? `<p class="leise klein mitte">${Math.abs(diff) < 0.005 ? "Gleich viel wie" : `${euro(Math.abs(diff))} ${diff > 0 ? "mehr" : "weniger"} als`} im ${monatName(vj).split(" ")[0]}${jm === akt ? " bis zum gleichen Tag" : ""}</p>` : ""}
    ${D.budget ? `<div class="spur budget"><i class="${rest < 0 ? "rot" : rest < D.budget * 0.1 ? "gelb" : "gruen"}" style="width:${Math.min(100, (m.total / D.budget) * 100)}%"></i></div><p class="leise klein mitte">${rest >= 0 ? `Noch ${euro(rest)} von ${euro(D.budget)}` : `${euro(-rest)} über dem Budget von ${euro(D.budget)}`}</p>` : ""}
    <button class="knopf text" data-tun="budget">${D.budget ? "Budget ändern" : "Monatsbudget festlegen"}</button></section>
  ${m.belege.length ? `<section><h2>Wofür</h2>${balkenListe(m.kategorien, m.total)}</section>${m.laeden.length > 1 ? `<section><h2>Wo</h2>${balkenListe(m.laeden, m.total)}</section>` : ""}
  <section class="mahlzeit"><header><h2>Einkäufe</h2></header><ul class="liste">${m.belege.map((b) => `<li><button data-tun="beleg" data-id="${esc(b.id)}"><span><span class="name">${esc(b.laden)}</span><small>${datumText(b.datum, { weekday: "short", day: "numeric", month: "long" })}, ${b.posten.length} ${b.posten.length === 1 ? "Zeile" : "Zeilen"}</small></span><span class="wert">${euro(b.total)}</span></button></li>`).join("")}</ul></section>` : `<p>${D.belege.length ? "In diesem Monat ist noch nichts erfasst." : "Fotografiere einen Kassenzettel und schick ihn Claude in deinem Projekt. Du bestätigst hier, und Ausgaben, Preise, Vorrat und Einkaufsliste sind auf dem neuesten Stand."}</p>`}
  ${teuer.length ? `<section class="mahlzeit"><header><h2>Preise zuletzt</h2></header><ul class="liste">${teuer.map(preisZeile).join("")}</ul></section>` : ""}
  <div class="stapel">${D.preise.length ? '<button class="knopf zweit" data-tun="allePreise">Alle Preise ansehen</button>' : ""}<button class="knopf zweit" data-tun="ausgabeNeu">Ausgabe von Hand eintragen</button><button class="knopf zweit" data-tun="einfuegen">Kassenzettel von Claude einfügen</button>${m.belege.length ? '<button class="knopf text" data-tun="ausgabenFragen">Claude nach Spartipps fragen</button>' : ""}</div>`;
}
const preisZeile = (x) => { const a = aenderung(x), e = x.e[0]; return `<li><button data-tun="preis" data-name="${esc(x.name)}"><span><span class="name">${esc(x.name)}</span><small>${esc(e.laden)}, ${datumText(e.datum, { day: "numeric", month: "long" })}</small></span><span class="wert">${euro(e.stueck)}${a ? `<small class="${a > 0 ? "teurer" : "billiger"}">${a > 0 ? "+" : "−"}${Math.abs(a)} %</small>` : ""}</span></button></li>`; };
function preisBlatt(x) {
  const g = guenstigster(x);
  oeffne(x.name, `<div class="rechnung"><span class="leise">Am günstigsten</span><b class="zahl">${euro(g.art === "grund" ? g.grund : g.stueck)}</b><span class="leise klein" style="flex-basis:100%">${g.art === "grund" ? (g.einheit === "Stück" ? "pro Stück" : `pro ${g.einheit === "ml" ? "Liter" : "kg"}`) : "pro Packung"}, ${esc(g.laden)} am ${datumText(g.datum, { day: "numeric", month: "long", year: "numeric" })}</span></div>
    <ul class="liste">${x.e.map((e) => `<li class="zeile"><span>${esc(e.laden)}<small>${datumText(e.datum, { day: "numeric", month: "long", year: "numeric" })}${e.packung ? `, ${n1(e.packung)} ${e.einheit}` : ""}</small></span><span class="wert">${euro(e.stueck)}${grundText(e) ? `<small>${grundText(e)}</small>` : ""}</span></li>`).join("")}</ul>`);
}
function allePreiseBlatt() {
  oeffne("Preise", `<input id="psuche" type="search" placeholder="Artikel suchen" aria-label="Artikel suchen" autocomplete="off"><div id="pliste"></div>`);
  const malen = () => { const q = falten($("#psuche").value.trim()), l = D.preise.filter((x) => falten(x.name).includes(q)); $("#pliste").innerHTML = l.length ? `<ul class="liste" style="margin:0">${l.slice(0, 100).map(preisZeile).join("")}</ul>` : '<p class="leise">Nichts gefunden.</p>'; };
  $("#psuche").addEventListener("input", malen); malen();
}
function belegBlatt(b) {
  S.wahl = { beleg: b };
  oeffne(`${b.laden}, ${euro(b.total)}`, `<p class="leise">${datumText(b.datum)}</p>${postenListe(b)}<button class="knopf text" data-tun="belegWeg">Einkauf löschen</button>`);
}

function coachHtml() {
  const alt = D.anweisung !== ANWEISUNG_VERSION, neu = !D.importe.length || alt;
  return `<header class="kopf schlicht"><h1>Coach</h1><p class="leise">Du chattest in deinem Claude-Projekt. Hier tauschst du die Daten aus.</p></header>${postHinweis()}
  ${D.notiz ? `<p class="notiz" style="margin:0 0 1.5rem">${esc(D.notiz.text)}<br><span class="leise klein">Claude, ${datumText(D.notiz.datum, { day: "numeric", month: "long" })}</span></p>` : ""}
  <section class="stapel"><h2>Claude zeigen, wo du stehst</h2>
    <div class="segment">${[[1, "Heute"], [7, "7 Tage"], [30, "30 Tage"]].map(([n, t]) => `<button data-tun="exportTage" data-n="${n}" aria-pressed="${S.exportTage === n}">${t}</button>`).join("")}</div>
    <button class="knopf zweit" data-tun="exportieren">Stand kopieren</button></section>
  ${briefkastenKarte()}
  <section class="stapel"><h2>Antwort von Claude eintragen</h2>
    <p class="leise klein">Kopiere in Claude den Code-Block. Du siehst zuerst eine Vorschau.</p>
    <button class="knopf" data-tun="einfuegen">Aus Zwischenablage einfügen</button>
    <details id="textfeld"><summary>Text selbst einfügen ${icon("rechts")}</summary><div class="stapel"><textarea id="importtext" aria-label="JSON von Claude" placeholder='{ "eintraege": [ … ] }' autocapitalize="off" autocorrect="off" spellcheck="false"></textarea><button class="knopf zweit" data-tun="textPruefen">Vorschau anzeigen</button></div></details>
    ${D.letzterImport ? '<button class="knopf text" data-tun="importZurueck">Letzten Import rückgängig machen</button>' : ""}</section>
  <section><details ${neu ? "open" : ""}><summary><h2>Claude-Projekt einrichten</h2>${icon("rechts")}</summary>
    <div class="stapel">${alt && D.importe.length ? "<p><b>Es gibt eine neue Projektanweisung.</b> Ersetze die alte in deinem Projekt, damit Claude alle Funktionen der App kennt.</p>" : ""}<ol class="schritte"><li>Erstelle in Claude ein Projekt, zum Beispiel „Ernährungscoach“.</li><li>Kopiere die Projektanweisung und füge sie im Projekt bei den Anweisungen ein.</li><li>Starte im Projekt einen Chat: „Lerne mich kennen und setze meine Ziele.“</li></ol>
    <button class="knopf zweit" data-tun="anweisung">Projektanweisung kopieren</button></div></details></section>`;
}

function mehrHtml() {
  const z = zieleAm(D.ziele, tag()), p = D.push || {};
  const feld = (k, l, s = "1") => `<label class="feld">${l}<input name="${k}" type="text" inputmode="decimal" autocomplete="off" value="${feldwert(z[k])}"></label>`;
  return `<header class="kopf"><h1>Einstellungen</h1><button class="chip" data-tun="tab" data-tab="heute">Fertig</button></header>
  <section><form data-form="ziele" class="stapel"><h2>Tagesziele</h2><p class="leise klein">Claude kann diese Werte per JSON setzen. Du kannst sie jederzeit ändern.</p>
    <div class="gitter">${feld("kcal", "Kalorien (kcal)")}${feld("eiweiss", "Eiweiß (g)")}${feld("kohlenhydrate", "Kohlenhydrate (g)")}${feld("fett", "Fett (g)")}${feld("wasser_ml", "Wasser (ml)")}${feld("gewicht_kg", "Zielgewicht (kg)")}</div>
    <p class="fehler" role="alert" hidden></p><button class="knopf zweit">Ziele speichern</button></form></section>
  <section class="stapel"><h2>Zusammenfassung am Abend</h2>
    ${Push.pushMoeglich() ? `<label class="schalter">Mitteilung senden<input type="checkbox" switch id="pushAn" data-aendern="push" ${p.aktiv ? "checked" : ""}></label>
      <label class="feld">Uhrzeit<input type="time" id="pushZeit" data-aendern="pushZeit" value="${p.zeit || "20:30"}"></label>
      ${p.aktiv ? '<button class="knopf zweit" data-tun="pushTest">Testmitteilung senden</button>' : ""}
      <p class="leise klein">Damit erinnert dich das iPhone auch an Koch-Timer, wenn du die App wechselst. Der Server kennt nur die Uhrzeiten und die Push-Adresse deines iPhones. Die Zahlen setzt dein iPhone selbst ein.</p>` : '<p class="leise">Mitteilungen funktionieren erst, wenn du die App über Teilen > „Zum Home-Bildschirm“ installierst und von dort öffnest. Nötig ist iOS 16.4 oder neuer.</p>'}</section>
  <section class="stapel"><h2>Server-Code</h2>${D.besitzer ? '<p class="leise klein">Dein Server ist geschützt. Nur Geräte mit dem Code können dort Mitteilungen, Listen und Kalender anlegen.</p>' : '<p class="leise klein">Dieses Gerät ist noch nicht angemeldet. Ohne Code gibt es keine Mitteilungen, geteilten Listen und Kalender-Abos.</p><button class="knopf zweit" data-tun="serverCode">Code eingeben</button>'}</section>
  ${sicherungKarte()}
  <section class="stapel"><h2>Sicherung als Datei</h2><p class="leise klein">Eine Kopie zum selbst Aufbewahren. Die Datei ist nicht verschlüsselt, bewahre sie an einem privaten Ort auf. PIN und Zugänge sind nicht enthalten.</p>
    <button class="knopf zweit" data-tun="sicherung">Datei speichern</button>
    <label class="knopf text" style="cursor:pointer">Aus Datei wiederherstellen<input type="file" accept="application/json,.json" data-aendern="wiederherstellen" style="position:absolute;opacity:0;width:1px;height:1px"></label></section>
  <section class="fuss leise klein"><p>Version ${VERSION}. Produktdaten: Open Food Facts (ODbL), von Freiwilligen gepflegt. Grundnahrungsmittel sind gerundete Richtwerte.</p><p style="margin-top:.5rem">Die App und Claude ersetzen keine ärztliche Beratung oder Ernährungsberatung.</p></section>`;
}

const kuecheKopf = () => `<header class="kopf schlicht"><h1>Küche</h1></header><div class="segment">${[["plan", "Plan"], ["einkauf", "Einkauf"], ["vorrat", "Vorrat"], ["rezepte", "Rezepte"]].map(([k, n]) => `<button data-tun="tab" data-tab="${k}" aria-pressed="${S.tab === k}">${n}</button>`).join("")}</div>`;
function planHtml() {
  const l = D.plan.filter((p) => p.datum >= tag()).sort((a, b) => a.datum.localeCompare(b.datum) || MZ_REIHE(a) - MZ_REIHE(b));
  const tage = [...new Set(l.map((p) => p.datum))];
  return `${kuecheKopf()}${weiterKochen()}
  ${l.length ? tage.map((d) => { const x = l.filter((p) => p.datum === d), k = x.reduce((a, p) => a + (planNaehr(p, D.rezepte)?.kcal || 0), 0); return `<section class="mahlzeit"><header><h2>${tagName(d)}<span class="leise klein" style="font-weight:400"> ${datumText(d, { day: "numeric", month: "long" })}</span></h2>${k ? `<span class="zahl">${n0(k)} kcal</span>` : ""}</header><ul class="liste">${x.map((p) => `<li><button data-tun="planOeffnen" data-id="${esc(p.id)}"><span><span class="name">${esc(p.name)}</span><small>${[mahlzeitName(p.mahlzeit), p.zeit, p.gegessen ? "eingetragen" : p.portionen === 0 ? "Reste" : portionenText(p.portionen)].filter(Boolean).join(", ")}</small></span><span class="wert">${planNaehr(p, D.rezepte) ? n0(planNaehr(p, D.rezepte).kcal) : ""}</span></button></li>`).join("")}</ul></section>`; }).join("") : "<p>Lass dir von Claude einen Essensplan machen. Er erscheint hier, bei den Mahlzeiten unter „Heute“ und auf Wunsch in deinem Kalender.</p>"}
  <div class="stapel" style="margin-top:1.5rem">${l.length ? `<button class="knopf" data-tun="kalender">${D.kalender ? "Kalender verwalten" : "In den Kalender übernehmen"}</button>` : ""}<button class="knopf ${l.length ? "zweit" : ""}" data-tun="planAnfragen">Anfrage für Claude kopieren</button><button class="knopf zweit" data-tun="einfuegen">Plan von Claude einfügen</button></div>`;
}
const MZ_REIHE = (p) => ["fruehstueck", "mittag", "snack", "abend"].indexOf(p.mahlzeit);
function einkaufHtml() {
  const da = D.liste.filter((x) => !x.weg), offen = da.filter((x) => !x.ok), la = D.laeden?.laeden || [];
  return `${kuecheKopf()}<form data-form="artikel" class="neuartikel"><input name="name" aria-label="Neuer Artikel" placeholder="Artikel hinzufügen" maxlength="100" autocomplete="off" enterkeyhint="done"><button class="chip">Dazu</button>${ladenWahl([...new Set([...la, ...offen.map((x) => x.laden).filter(Boolean)])], S.laden)}</form>
  <div id="einkauf">${listeHtml(D.liste, tag(), preisHinweis)}</div>
  ${da.length ? "" : '<p style="margin-top:1rem">Die Liste ist leer. Claude kann sie aus deinem Essensplan erstellen und dabei die Aktionen dieser Woche suchen.</p>'}
  <div class="stapel" style="margin-top:1.5rem">${offen.length ? `<button class="knopf" data-tun="listeTeilen">${D.listeTeil ? "Geteilte Liste verwalten" : "Liste teilen"}</button>` : ""}
    <button class="knopf ${offen.length ? "zweit" : ""}" data-tun="einkaufAnfragen">Anfrage für Claude kopieren</button><button class="knopf zweit" data-tun="einfuegen">Liste von Claude einfügen</button>
    ${zutatenAusPlan(D.plan, D.rezepte, tag(), planBis(D.plan, tag()), D.vorrat).mahlzeiten ? '<button class="knopf zweit" data-tun="ausPlan">Ohne Claude aus dem Essensplan ergänzen</button>' : ""}</div>
  <section class="zeile"><div><h2>Lieblingsläden</h2><span class="leise klein">${la.length ? esc(la.join(", ")) + (D.laeden.plz ? `, PLZ ${esc(D.laeden.plz)}` : "") : "Damit Claude weiß, wo es Aktionen suchen soll."}</span></div><button class="chip" data-tun="laeden">${la.length ? "Ändern" : "Wählen"}</button></section>`;
}
/* Abgleich mit dem Server, nur wenn geteilt */
let syncLaeuft = false;
async function listeSync() {
  if (!D.listeTeil || syncLaeuft || !navigator.onLine) return;
  syncLaeuft = true;
  try {
    const vom = await Teilen.abgleichen(D.listeTeil, D.liste, D.vorrat), neuer = (alt, neu) => neu.filter((x) => { const y = alt.find((z) => z.id === x.id); return !y || y.t !== x.t; });
    const l = neuer(D.liste, mergen(D.liste, vom.items)), v = neuer(D.vorrat, vorratMergen(D.vorrat, vom.vorrat || []));
    if (l.length || v.length) {
      await DB.schreiben([...l.map((x) => ["liste", "put", x]), ...v.map((x) => ["vorrat", "put", x])]);
      [D.liste, D.vorrat] = await Promise.all([DB.alle("liste"), DB.alle("vorrat")]);
      if (S.tab === "einkauf") { const pos = B.messen(ansicht); $("#einkauf").innerHTML = listeHtml(D.liste, tag(), preisHinweis); B.gleiten(ansicht, pos); }
      if (S.tab === "vorrat") vorratMalen();
    }
  } catch (e) { if (e.status === 404) { await DB.kvSetzen("liste", null); D.listeTeil = null; } } finally { syncLaeuft = false; }
}
setInterval(() => { if ((S.tab === "einkauf" || S.tab === "vorrat") && !document.hidden) listeSync(); }, 5000);
const planFuerKalender = () => D.plan.filter((p) => p.datum >= plusTage(tag(), -14)).map((p) => ({ ...p, kcal: planNaehr(p, D.rezepte)?.kcal || 0 }));
async function planSync() { if (!D.kalender) return; try { await Teilen.planSenden(D.kalender, planFuerKalender()); await DB.kvSetzen("kalenderOffen", false); } catch { await DB.kvSetzen("kalenderOffen", true); } }
const listeAendern = (id, neu) => sichern([["liste", "put", { ...D.liste.find((x) => x.id === id), ...neu, t: Date.now() }]]);

const imTermin = (am) => D.liste.filter((x) => !x.weg && !x.ok && (am === "0" ? x.am && x.am < tag() : (x.am || "") === am));
function terminBlatt(am) {
  const l = imTermin(am);
  oeffne(terminName(am === "0" ? l[0].am : am, tag()), `<form data-form="termin" class="stapel" style="gap:1rem"><input type="hidden" name="alt" value="${esc(am)}"><label class="feld">Einkaufen am<input name="datum" type="date" min="${tag()}" value="${am > "0" && am >= tag() ? am : ""}"></label><p class="leise klein" style="margin-top:-.5rem">Ohne Datum gilt der nächste Einkauf.</p><div class="zeile"><h2 style="flex:1">Welche Artikel?</h2><button type="button" class="textknopf" data-tun="terminAlle">Alle abwählen</button></div><ul class="liste">${l.map((x) => `<li class="artikel"><label><input type="checkbox" name="a" value="${esc(x.id)}" checked><span><span class="name">${esc(x.name)}</span>${x.menge ? `<small>${esc(x.menge)}</small>` : ""}</span></label></li>`).join("")}</ul><button class="knopf">Speichern</button></form>`);
}

function planBlatt(p) {
  const r = rezeptZu(p, D.rezepte), n = planNaehr(p, D.rezepte); S.wahl = { plan: p };
  oeffne(p.name, `<p class="leise">${mahlzeitName(p.mahlzeit)}, ${tagName(p.datum)}${p.zeit ? `, ${p.zeit}` : ""}${n ? `. ${n0(n.kcal)} kcal für dich` : ""}</p>${p.notiz ? `<p>${esc(p.notiz)}</p>` : ""}
    <div class="stapel">${p.gegessen ? "" : '<button class="knopf" data-tun="planEintragen">Gegessen, ins Tagebuch eintragen</button>'}${r ? `<button class="knopf zweit" data-tun="planRezept">Rezept ansehen</button><button class="knopf zweit" data-tun="planKochen">Kochmodus starten</button>` : ""}<button class="knopf text" data-tun="planWeg">Aus dem Plan löschen</button></div>`);
}
function kalenderBlatt() {
  oeffne(D.kalender ? "Kalender" : "In den Kalender übernehmen", D.kalender
    ? `<p>Dein Essensplan ist mit dem Kalender verbunden. Änderungen erscheinen dort von selbst, je nach iPhone-Einstellung mit etwas Verzögerung.</p><div class="stapel"><a class="knopf" href="${Teilen.kalenderLink(D.kalender, true)}">In Apple Kalender abonnieren</a><button class="knopf zweit" data-tun="kalenderLink">Adresse kopieren</button><button class="knopf text" data-tun="kalenderAus">Kalender-Abo beenden</button></div><p class="leise klein">Nur wer die Adresse kennt, kann den Plan sehen. Für Google Kalender: Adresse kopieren und am Computer unter „Kalender per URL“ einfügen.</p>`
    : `<p><b>Abo:</b> Der Kalender aktualisiert sich, wenn sich der Plan ändert. Dafür liegt der Essensplan unter einer geheimen Adresse auf deinem Cloudflare-Server, dein Tagebuch nicht.</p><button class="knopf" data-tun="kalenderAn">Abo erstellen</button><p><b>Datei:</b> Einmalig übertragen. Spätere Änderungen kommen nicht an.</p><button class="knopf zweit" data-tun="kalenderDatei">Als Kalenderdatei teilen</button>`);
}
// Meldet das Gerät beim Server an und führt danach aus, was der Mensch eigentlich wollte
async function serverCodeBlatt(danach) {
  let st; try { st = await Server.status(); } catch { zu(); return melde("Keine Verbindung zum Server. Dafür brauchst du Internet."); }
  const neu = !st.eingerichtet; S.codeNeu = neu; S.danach = danach;
  oeffne(neu ? "Server-Code festlegen" : "Server-Code eingeben", `<form data-form="serverCode" class="stapel" style="gap:1rem"><p>${neu ? "Deine App-Adresse ist im Internet erreichbar. Mit diesem Code kannst nur du dort Mitteilungen, Listen und Kalender anlegen. Du brauchst ihn wieder, wenn du die App neu installierst." : "Dieser Server hat schon einen Code. Gib ihn ein, um dieses Gerät anzumelden."}</p>
    <input type="text" name="username" autocomplete="username" value="Kalorien" hidden><label class="feld">${neu ? "Neuer Code, mindestens 8 Zeichen" : "Code"}<input name="code" type="password" maxlength="200" autocomplete="${neu ? "new-password" : "current-password"}" required></label>
    ${neu ? '<label class="feld">Code wiederholen<input name="code2" type="password" maxlength="200" autocomplete="new-password" required></label><p class="leise klein">Speichere ihn in deiner Passwort-App.</p>' : '<p class="leise klein">Code vergessen oder nicht von dir? In der Anleitung auf GitHub steht, wie du ihn in Cloudflare zurücksetzt.</p>'}
    <p class="fehler" role="alert" hidden></p><button class="knopf">${neu ? "Code festlegen" : "Anmelden"}</button></form>`);
}
function pinBlatt() {
  const neu = !D.listeTeil?.pin;
  oeffne(neu ? "PIN für die Liste" : "PIN ändern", `<form data-form="pin" class="stapel" style="gap:1rem"><p>${neu ? "Wer den Link öffnet, muss zuerst diese PIN eingeben." : "Alle müssen danach die neue PIN eingeben."}</p>
    <label class="feld">PIN, 4 bis 8 Ziffern<input name="pin" type="text" inputmode="numeric" maxlength="8" autocomplete="off" required></label><p class="fehler" role="alert" hidden></p><button class="knopf">${neu ? "Link mit PIN erstellen" : "PIN ändern"}</button></form>`);
}
function teilenBlatt() {
  oeffne("Liste teilen", D.listeTeil?.pin
    ? `<p>Alle mit Link und PIN sehen Einkaufsliste und Vorrat und können beides ändern.</p><div class="rechnung"><span>PIN</span><b class="zahl">${esc(D.listeTeil.pin)}</b></div><p class="leise klein">Der Link enthält die PIN nicht. Gib sie am besten persönlich oder auf einem anderen Weg weiter.</p><div class="stapel"><button class="knopf" data-tun="linkSenden">Link senden</button><button class="knopf zweit" data-tun="teilenPin">PIN ändern</button><button class="knopf zweit" data-tun="textSenden">Als Text senden</button><button class="knopf text" data-tun="teilenAus">Teilen beenden</button></div>`
    : `<p><b>Gemeinsame Liste:</b> Alle mit Link und PIN nutzen dieselbe Einkaufsliste und denselben Vorrat, ohne App oder Konto. Dafür liegen beide auf deinem Cloudflare-Server.</p>${D.listeTeil ? "<p class=\"fehler\">Dein bisheriger Link hat noch keine PIN. Bis du eine setzt, ist er gesperrt.</p>" : ""}<button class="knopf" data-tun="teilenPin">PIN festlegen und Link erstellen</button><p><b>Text:</b> Die Liste, wie sie jetzt ist, zum Beispiel für WhatsApp.</p><button class="knopf zweit" data-tun="textSenden">Als Text senden</button>`);
}
function laedenBlatt() {
  const an = D.laeden?.laeden || [], alle = [...new Set(["Rewe", "Edeka", "Aldi", "Lidl", "Kaufland", "Penny", "Netto", "dm", "Rossmann", ...an])];
  oeffne("Lieblingsläden", `<form data-form="laeden" class="stapel" style="gap:1rem"><div class="chips" role="group" aria-label="Läden">${alle.map((l) => `<button type="button" class="chip" data-tun="laden" aria-pressed="${an.includes(l)}">${esc(l)}</button>`).join("")}</div>
    <div class="gitter"><label class="feld">Weiterer Laden<input name="weiterer" maxlength="40" autocomplete="off"></label><label class="feld">PLZ (freiwillig)<input name="plz" inputmode="numeric" maxlength="5" autocomplete="postal-code" value="${esc(D.laeden?.plz || "")}"></label></div><p class="leise klein">Die PLZ hilft bei regionalen Aktionen. Sie steht nur in der Anfrage, die du Claude schickst.</p><button class="knopf">Speichern</button></form>`);
}
async function senden(daten, kopie) { if (navigator.share) { try { await navigator.share(daten); return; } catch (e) { if (e.name === "AbortError") return; } } await kopieren(kopie, "Kopiert"); }

/* ---------- Favoriten ---------- */
const OHNE = ({ id, datum, mahlzeit, erstellt, offen, code, ...rest }) => rest;
const vorlagenSortiert = () => [...D.vorlagen].sort((a, b) => (b.mal || 0) - (a.mal || 0) || a.name.localeCompare(b.name, "de"));
const vonGestern = (mz, d) => D.eintraege.filter((e) => e.datum === plusTage(d, -1) && e.mahlzeit === mz && !e.offen);
const aufzaehlung = (l) => l.map((e) => e.name).join(", ");
const gesternZeile = (mz, d) => { const g = vonGestern(mz, d); return g.length ? `<li><button data-tun="gestern" data-mz="${mz}"><span><span class="name tint">${d === tag() ? "Wie gestern" : "Wie am Vortag"}</span><small class="kurz">${esc(aufzaehlung(g))}</small></span><span class="wert">${n0(summe(g).kcal)}</span></button></li>` : ""; };
function schnellHtml() {
  const l = vorlagenSortiert(), da = D.eintraege.filter((e) => e.datum === S.datum && e.mahlzeit === S.mahlzeit && !e.offen);
  return `${l.length ? `<div class="titelzeile"><h2>Favoriten</h2><button class="textknopf" data-tun="vorlagenVerwalten">Bearbeiten</button></div><ul class="liste" style="margin-bottom:1rem">${l.map((v) => `<li><button data-tun="vorlage" data-id="${esc(v.id)}"><span><span class="name">${esc(v.name)}</span><small class="kurz">${esc(aufzaehlung(v.eintraege))}</small></span><span class="wert">${n0(summe(v.eintraege).kcal)}</span></button></li>`).join("")}</ul>` : ""}${da.length ? `<button class="knopf text" data-tun="vorlageNeu">${mahlzeitName(S.mahlzeit)} als Favorit speichern</button>` : ""}`;
}
async function mehrereEintragen(l, text, extra = []) {
  const neu = l.map((e, i) => ({ ...OHNE(e), id: neueId(), datum: S.datum, mahlzeit: S.mahlzeit, erstellt: Date.now() + i }));
  zu(); await sichern([...neu.map((e) => ["eintraege", "put", e]), ...extra]);
  melde(`${text}: ${n0(summe(neu).kcal)} kcal eingetragen`, "Rückgängig", () => sichern(neu.map((e) => ["eintraege", "del", e.id])));
}
const vorlageEintragen = (v) => mehrereEintragen(v.eintraege, v.name, [["vorlagen", "put", { ...v, mal: (v.mal || 0) + 1 }]]);

/* ---------- Briefkasten: Claude wirft ein, bestätigt wird hier ---------- */
let holtPost = false;
// Offene Nachrichten liegen auf dem iPhone. Leseanfragen gelten nur einen Tag.
const postGueltig = (l) => (l || []).filter((p) => !p.lesen || p.zeit > Date.now() - GILT);
const postSetzen = (l, mehr = []) => { D.post = l; return DB.schreiben([["kv", "put", { k: "post", v: l }], ...mehr]); };
async function postHolen() {
  const k = D.briefkasten; if (!k || holtPost || !navigator.onLine || !D.besitzer) return;
  holtPost = true;
  try {
    const r = await Server.ruf("/api/briefkasten", "GET", undefined, { "X-Geraet": D.push?.aktiv && k.melden !== false ? await Push.geraet() : "aus" });
    if (r.token !== k.token || r.pub !== k.pub) { await DB.kvSetzen("briefkasten", null); D.briefkasten = null; await postSetzen(D.post.filter((p) => !p.lesen)); return zeigen(); } // auf einem anderen Gerät neu eingerichtet
    // k.erledigt stammt aus älteren Versionen: hier entschieden, auf dem Server aber noch nicht gelöscht
    let neu = 0, gesehen = [...((await DB.kv("gesehen")) || []), ...(k.erledigt || [])];
    for (const p of r.post) {
      if (!gesehen.includes(p.id)) {
        let x = null; try { const text = await siegelOeffnen(p.daten, k.privat); x = { id: p.id, zeit: p.zeit, text, lesen: JSON.parse(text)._lesen }; } catch { /* nicht für diesen Schlüssel: weg damit */ }
        // Zuerst auf dem iPhone speichern, erst danach auf dem Server löschen
        if (x && postGueltig([x]).length) { gesehen = [...gesehen, p.id].slice(-100); await postSetzen([...D.post, x], [["kv", "put", { k: "gesehen", v: gesehen }]]); neu++; }
      }
      // Klappt das Löschen gerade nicht, versucht es der nächste Durchgang. Angezeigt wird trotzdem.
      try { await Server.ruf(`/api/briefkasten/${p.id}`, "DELETE"); } catch (e) { if (e.name === "CodeFehlt") throw e; }
    }
    if (neu && !blatt.open && !kamera.open && !$("#kochen").open && ["heute", "coach"].includes(S.tab)) zeigen();
    if (neu && !["heute", "coach"].includes(S.tab)) melde(D.post.some((p) => p.lesen) ? "Claude möchte etwas lesen" : "Claude hat etwas eingeworfen", "Ansehen", postOeffnen);
    if (S.postGewuenscht && D.post.length && !kamera.open && !$("#kochen").open) { S.postGewuenscht = false; postOeffnen(); }
  } catch (e) { if (e.name === "CodeFehlt") await laden(); } finally { holtPost = false; }
}
async function postErledigt(id) { await postSetzen(D.post.filter((p) => p.id !== id)); zeigen(); }
// Leseanfragen zuerst, Claude wartet vielleicht gerade darauf
const postOeffnen = () => { const p = D.post.find((x) => x.lesen) || D.post[0]; if (p) { if (p.lesen) lesenBlatt(p); else vorschau(p.text, p); } };
const postHinweis = () => (D.post.length ? `<button class="knopf kochtnoch" data-tun="postOeffnen">${D.post.length > 1 ? `${D.post.length} Nachrichten von Claude ansehen` : D.post[0].lesen ? "Claude möchte etwas lesen" : "Ein Vorschlag von Claude ansehen"}</button>` : "");
// Freigabe einer Leseanfrage: Bereiche abwählbar, Inhalt vorher einsehbar
function lesenBlatt(p) {
  const a = p.lesen.anfrage; S.lesen = { p, an: new Set(a.bereiche) };
  oeffne("Claude möchte lesen", `<div class="etikett" style="margin:0"><p class="leise klein">Angefragt am ${wann(p.zeit)}</p><p style="overflow-wrap:anywhere">${a.grund ? `„${esc(a.grund)}“` : "Ohne Begründung"}</p></div>
    <form data-form="lesen" class="stapel" style="gap:1rem"><div class="etikett" style="margin:0">${a.bereiche.map((b) => `<label class="waehl"><input type="checkbox" value="${esc(b)}" checked data-aendern="lesewahl"><span>${esc(bereichText(b, a))}<small>${esc(leseUmfang(b, a, D))}</small></span></label>`).join("")}</div>
    <details class="etikett" style="margin:0"><summary>Genau ansehen, was Claude bekommt ${icon("rechts")}</summary><pre class="daten" id="lesedaten"></pre></details><p class="leise klein">Dein iPhone verschlüsselt die Antwort. Claude kann sie einmal abholen, danach löscht der Server sie, spätestens nach einem Tag.</p><p class="fehler" role="alert" hidden></p><button class="knopf">Einmal freigeben</button><button type="button" class="knopf text" data-tun="leseNein">Ablehnen</button></form>`);
  leseVorschau();
}
const leseAntwort = () => { const { p, an } = S.lesen, a = p.lesen.anfrage, o = leseDaten({ ...a, bereiche: a.bereiche.filter((b) => an.has(b)) }, D), nein = a.bereiche.filter((b) => !an.has(b)); return nein.length ? { ...o, nicht_freigegeben: nein } : o; };
const leseVorschau = () => { $("#lesedaten").textContent = JSON.stringify(leseAntwort(), null, 1); $("form .knopf", blatt).disabled = !S.lesen.an.size; };
async function leseSenden(koerper, text) {
  const { p } = S.lesen;
  try { await Server.ruf(`/api/antwort/${p.id}`, "PUT", koerper); }
  catch (e) { if (e.name === "CodeFehlt") return codeAbgelaufen(); if (e.status !== 410) return melde("Dafür brauchst du Internet. Versuch es nochmals."); text = "Die Anfrage war schon abgelaufen. Claude kann neu fragen."; }
  zu(); await postErledigt(p.id); melde(text, D.post.length ? "Weiter" : "", postOeffnen);
}
const eingang = () => `${location.origin}/mcp/${D.briefkasten.token}`;
function briefkastenKarte() {
  return `<section class="stapel"><h2>Briefkasten für Claude</h2>${D.briefkasten ? '<p class="leise klein">Eingerichtet. Claude wirft Vorschläge ein oder bittet darum, etwas zu lesen. Beides erscheint hier und unter „Heute“. Ohne deine Bestätigung passiert nichts.</p><button class="knopf zweit" data-tun="briefkasten">Verwalten</button>' : '<p class="leise klein">Damit legt Claude Mahlzeiten, Rezepte und Listen direkt in die App, ohne Kopieren. Du bestätigst jeden Vorschlag. Will Claude etwas lesen, siehst du die Anfrage und gibst sie frei oder nicht.</p><button class="knopf zweit" data-tun="briefkasten">Einrichten</button>'}</section>`;
}
function briefkastenBlatt() {
  oeffne("Briefkasten für Claude", D.briefkasten ? `<ol class="schritte"><li>Kopiere die Adresse.</li><li>Öffne im Browser claude.ai/customize/connectors, tippe auf „Add“ und „Add custom connector“.</li><li>Füge die Adresse ein, tippe auf „Continue“, nenne ihn „Kalorien-App“, wähle „No sign-in“ und tippe auf „Add“.</li><li>Schalte den Connector im Chat über + ein.</li><li>Kopiere die neue Projektanweisung in dein Projekt.</li></ol><button class="knopf" data-tun="eingangKopieren">Adresse kopieren</button><label class="schalter">Mitteilung bei Post von Claude<input type="checkbox" switch data-aendern="postMelden" ${D.push?.aktiv && D.briefkasten.melden !== false ? "checked" : ""}></label><p class="leise klein">Behandle die Adresse wie ein Passwort. Wer sie kennt, kann dir Vorschläge und Leseanfragen schicken. Lesen und eintragen geht erst, wenn du es bestätigst.</p><button class="knopf zweit" data-tun="eingangNeu">Neue Adresse erstellen</button><button class="knopf text" data-tun="briefkastenAus">Briefkasten abschalten</button>`
    : '<p><b>So bleibt dein Tagebuch privat:</b></p><ul class="liste-punkte"><li>Schreiben: Claude wirft Vorschläge ein. Eingetragen wird erst, was du bestätigst.</li><li>Lesen: Claude fragt an und nennt den Grund. Du siehst genau, was herausgeht, und gibst es einmalig frei. Nach dem Abholen löscht der Server die Antwort.</li><li>Der Server verschlüsselt jeden Einwurf sofort. Öffnen kann ihn nur dieses iPhone.</li><li>Sobald dein iPhone ihn abgeholt hat, löscht ihn der Server. Nicht Abgeholtes verfällt nach 7 Tagen.</li></ul><button class="knopf" data-tun="briefkastenAn">Briefkasten erstellen</button>');
}
async function briefkastenErstellen(neu) {
  const paar = await neuesPaar(), r = await Server.ruf("/api/briefkasten", "PUT", { pub: paar.pub, zone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Berlin", neu });
  D.briefkasten = { ...paar, token: r.token, melden: D.briefkasten?.melden }; await postSetzen(D.post.filter((p) => !p.lesen), [["kv", "put", { k: "briefkasten", v: D.briefkasten }]]); zeigen(); briefkastenBlatt();
}

/* ---------- Automatische Sicherung ---------- */
async function sicherungDaten() {
  const alles = await Promise.all(DB.STORES.map(DB.alle)), o = Object.fromEntries(DB.STORES.map((s, i) => [s, alles[i]]));
  return { app: "kalorien-sicherung", version: 1, erstellt: new Date().toISOString(), ...o, kv: o.kv.filter((x) => !NUR_GERAET.includes(x.k) && x.k !== "letzterImport") };
}
let sichert = false, sicherZeit;
// Höchstens alle zwei Stunden und nur, wenn sich etwas geändert hat
const baldSichern = () => { if (!D.sicherung) return; S.geaendert = true; clearTimeout(sicherZeit); sicherZeit = setTimeout(autoSichern, 5000); };
async function autoSichern(sofort) {
  const z = D.sicherung; if (!z || sichert || !navigator.onLine || !D.besitzer) return false;
  const alter = Date.now() - (z.zuletzt || 0), heute = z.zuletzt && tag(new Date(z.zuletzt)) === tag();
  if (sofort !== true && (heute ? !S.geaendert || alter < 2 * 3600e3 : false)) return false;
  sichert = true; S.geaendert = false;
  try { const b = await Tresor.packen(await sicherungDaten(), z.key); await Tresor.hochladen(z, tag(), b); D.sicherung = { ...z, zuletzt: Date.now(), groesse: b.length }; await DB.kvSetzen("sicherung", D.sicherung); if (S.tab === "mehr") zeigen(); return true; }
  catch (e) { S.geaendert = true; if (e.name === "CodeFehlt") await laden(); if (sofort === true) throw e; return false; } finally { sichert = false; }
}
const wann = (ms) => new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(ms) + " Uhr";
const sicherungHinweis = () => (D.sicherung && Date.now() - (D.sicherung.zuletzt || 0) > 5 * 86400e3 ? '<button class="knopf zweit kochtnoch" data-tun="tresorJetzt">Seit Tagen nicht gesichert. Jetzt sichern</button>' : "");
function sicherungKarte() {
  const z = D.sicherung;
  return `<section class="stapel"><h2>Automatische Sicherung</h2>${z ? `<p class="leise klein">${z.zuletzt ? `Zuletzt gesichert am ${wann(z.zuletzt)}.` : "Noch nicht gesichert."} Die Sicherung läuft von selbst, wenn du die App benutzt.</p><button class="knopf zweit" data-tun="tresorJetzt">Jetzt sichern</button><button class="knopf text" data-tun="tresorListe">Älteren Stand wiederherstellen</button><button class="knopf text" data-tun="tresorAus">Ausschalten</button>`
    : '<p class="leise klein">Deine Daten liegen nur auf diesem iPhone. Geht es verloren oder löschst du das App-Symbol, sind sie weg. Die automatische Sicherung legt täglich eine verschlüsselte Kopie auf deinem Server ab.</p><button class="knopf" data-tun="tresorAn">Einrichten</button><button class="knopf text" data-tun="tresorListe">Vorhandene Sicherung wiederherstellen</button>'}</section>`;
}
function tresorBlatt() {
  oeffne("Automatische Sicherung", `<form data-form="tresor" class="stapel" style="gap:1rem"><p>Wähle ein Passwort. Damit verschlüsselt dein iPhone die Sicherung, bevor sie das Gerät verlässt.</p><p class="fehler">Vergisst du das Passwort, kann niemand die Sicherung öffnen. Speichere es in deiner Passwort-App, nicht nur auf diesem iPhone.</p>
    <input type="text" name="username" autocomplete="username" value="Kalorien Sicherung" hidden><label class="feld">Passwort, mindestens 10 Zeichen<input name="p1" type="password" maxlength="200" autocomplete="new-password" required></label><label class="feld">Passwort wiederholen<input name="p2" type="password" maxlength="200" autocomplete="new-password" required></label><p class="fehler" role="alert" hidden></p><button class="knopf">Einschalten und sichern</button></form>`);
}
async function tresorListe(neu) {
  let l; try { l = await Tresor.staende(); } catch (e) { if (e.name === "CodeFehlt") return serverCodeBlatt(() => tresorListe()); zu(); return melde("Keine Verbindung zum Server."); }
  oeffne("Sicherung wiederherstellen", l.length ? `${neu ? "<p>Auf deinem Server liegt eine Sicherung. Möchtest du sie zurückholen?</p>" : ""}<ul class="liste">${l.map((s) => `<li><button data-tun="tresorStand" data-id="${esc(s.id)}"><span><span class="name">${wann(s.zeit)}</span><small>${n0(Math.max(1, s.groesse / 1000))} KB${D.sicherung && s.quelle === D.sicherung.quelle ? ", dieses iPhone" : ""}</small></span><svg class="i" style="width:1.125rem" viewBox="0 0 24 24" aria-hidden="true">${I.rechts}</svg></button></li>`).join("")}</ul>` : "<p>Auf deinem Server liegt noch keine Sicherung.</p>");
  S.staende = l;
}
function sicherungAnbieten(roh) {
  const d = sicherungPruefen(roh); if (!d) return melde("Das ist keine Sicherung dieser App.");
  S.sicherung = d; oeffne("Sicherung wiederherstellen?", `<p>Die Sicherung${d.erstellt ? ` vom ${datumText(d.erstellt, { day: "numeric", month: "long", year: "numeric" })}` : ""} enthält ${d.eintraege.length} Einträge. Sie ersetzt alles, was jetzt in der App ist (${D.eintraege.length} Einträge).</p>${d.verworfen ? `<p class="fehler">${d.verworfen} ungültige Datensätze werden ausgelassen.</p>` : ""}<button class="knopf" data-tun="wiederherstellenJa">Ersetzen</button><button class="knopf zweit" data-tun="zu">Abbrechen</button>`);
}

/* ---------- Vorratsschrank ---------- */
function vorratSeite() {
  const da = D.vorrat.filter((x) => !x.weg);
  return `${kuecheKopf()}<div class="gitter" style="margin-bottom:1rem"><button class="knopf" data-tun="vorratScannen" data-m="rein">Einbuchen</button><button class="knopf zweit" data-tun="vorratScannen" data-m="raus">Ausbuchen</button></div>
  <form data-form="vorratNeu" class="neuartikel"><input name="name" aria-label="Neuer Vorrat" placeholder="Ohne Barcode, z. B. 2 × Reis 1 kg" maxlength="100" autocomplete="off" enterkeyhint="done"><button class="chip">Dazu</button>${da.length > 12 ? `<input type="search" id="vsuche" style="grid-column:1/-1" placeholder="Im Vorrat suchen" aria-label="Im Vorrat suchen" value="${esc(S.vsuche || "")}">` : ""}</form>
  <div id="einkauf">${vorratHtml(D.vorrat, D.liste, tag(), S.vsuche)}</div>
  ${da.length ? "" : '<p>Scanne, was du zu Hause hast. Rezepte und Einkaufsliste berücksichtigen dann deinen Vorrat.</p>'}
  <div class="stapel">${da.length ? '<button class="knopf" data-tun="kochIdeen">Was kann ich kochen?</button><button class="knopf zweit" data-tun="vorratAnfragen">Claude nach Vorschlägen fragen</button>' : ""}<button class="knopf zweit" data-tun="einfuegen">Vorrat von Claude einfügen</button>${D.listeTeil?.pin ? "" : '<button class="knopf text" data-tun="listeTeilen">Mit Einkaufsliste teilen</button>'}</div>`;
}
const vorratMalen = () => { const e = $("#einkauf"), pos = B.messen(ansicht); if (e) e.innerHTML = vorratHtml(D.vorrat, D.liste, tag(), S.vsuche); B.gleiten(ansicht, pos); };
document.addEventListener("input", (e) => { if (e.target.id === "vsuche") { S.vsuche = e.target.value; vorratMalen(); } });
// Fällt der Bestand unter den Mindestbestand, kommt der Artikel von selbst auf die Einkaufsliste
const unterMindest = (x) => (x.min && x.n < x.min && !aufListe(x, D.liste) ? mergen([{ id: neueId(), ...nachkauf(x), t: Date.now() }], []).map((y) => ["liste", "put", y]) : []);
const vorratAenderung = (x, d, mhd = null) => { const y = vorratArtikel(gebucht(x, d, tag(), Date.now(), mhd)); return [["vorrat", "put", y], ...(d < 0 ? unterMindest(y) : [])]; };
let zuletztPlus = null;
async function vorratBuchen(x, d) {
  // Ein Minus kurz nach einem Plus nimmt genau diese Packung zurück, sonst geht die älteste zuerst
  const zurueck = d < 0 && zuletztPlus?.id === x.id && Date.now() - zuletztPlus.zeit < 8000 ? zuletztPlus.mhd : null;
  const ae = vorratAenderung(x, d, zurueck), y = scrollY, neu = ae[0][2], n = neu.n;
  zuletztPlus = d > 0 ? { id: x.id, mhd: "", zeit: Date.now() } : null;
  await sichern(ae); scrollTo(0, y);
  if (d > 0) melde(`${x.name} eingebucht`, "Haltbarkeit", () => datumBlatt([[x.id, 1]]));
  else if (ae.length > 1) melde(`${x.name} ist knapp und steht jetzt auf der Einkaufsliste`);
  else if (n <= 0) melde(`${x.name} ist aufgebraucht`, x.rest || aufListe(x, D.liste) ? "" : "Auf die Liste", () => vorratKaufen(D.vorrat.find((z) => z.id === x.id)));
  else if (x.ch.length > 1 && zurueck === null) melde(x.mhd ? `Nimm die Packung bis ${kurzesDatum(x.mhd)}` : `${x.name} ausgebucht`);
}
// Fragt für frisch Eingebuchtes nach dem Datum. Jede Zeile lässt sich überspringen.
function datumBlatt(l) {
  S.datumFuer = l.map(([id, n]) => ({ id, n, mhd: "" }));
  const zeilen = S.datumFuer.map((e, i) => { const x = D.vorrat.find((y) => y.id === e.id); return `<section class="datumzeile" data-i="${i}"><p><b>${esc(x.name)}</b>${e.n !== 1 ? ` <span class="leise">${n1(e.n)} Packungen</span>` : ""}</p><div class="dl">${datumLeiste(tag(), "")}</div></section>`; }).join("");
  oeffne("Haltbar bis", `<p class="leise klein">Lass aus, was kein Datum braucht. Haben Packungen verschiedene Daten, tippe später im Vorrat auf den Artikel.</p>${zeilen}<button class="knopf" data-tun="datumSpeichern">Speichern</button>`);
}
async function vorratKaufen(x) { const y = scrollY; if (!aufListe(x, D.liste)) await sichern(mergen([{ id: neueId(), ...nachkauf(x), t: Date.now() }], []).map((z) => ["liste", "put", z])); scrollTo(0, y); melde(`${x.name} steht auf der Einkaufsliste`); }
const zutatenDazu = (z) => sichern(mergen(z.map((x) => ({ ...x, id: neueId(), t: Date.now() })), []).map((x) => ["liste", "put", x]));
async function einraeumenJetzt() {
  const altL = D.liste.filter((x) => x.ok && !x.weg), r = einraeumen(D.liste, D.vorrat, neueId), alt = r.vorrat.map((x) => D.vorrat.find((y) => y.id === x.id) || { ...x, weg: true });
  D.vorratVorher = new Map(D.vorrat.filter((x) => !x.weg).map((x) => [x.id, x.n]));
  await sichern([...r.vorrat.map((x) => ["vorrat", "put", x]), ...r.liste.map((x) => ["liste", "put", x])]);
  const essbar = r.vorrat.filter((x) => x.kategorie !== "Haushalt").map((x) => [x.id, x.n - (D.vorratVorher?.get(x.id) || 0)]);
  if (essbar.length) melde(`${altL.length} Artikel im Vorrat`, "Haltbarkeit eintragen", () => datumBlatt(essbar)); else melde(`${altL.length} Artikel im Vorrat`, "Rückgängig", () => sichern([...alt.map((x) => ["vorrat", "put", { ...x, t: Date.now() }]), ...altL.map((x) => ["liste", "put", { ...x, t: Date.now() }])]));
}
let chNr = 0;
const chargeZeile = (c) => { const id = "ch" + chNr++; return `<div class="gitter charge"><div class="feld"><label for="${id}">Packungen</label>${stepper(id, c.n)}</div><label class="feld">Haltbar bis<input type="date" value="${esc(c.mhd || "")}"></label></div>`; };
function vorratBlatt(x, danach) {
  S.wahl = { vorrat: x, danach }; const neu = !x.name, la = [...new Set([...(D.laeden?.laeden || []), x.laden].filter(Boolean))];
  oeffne(neu ? "Neues Produkt" : x.name, `<form data-form="vorrat" class="stapel" style="gap:1rem">${neu ? `<p class="leise">Diesen Barcode kennt niemand. Benenne ihn einmal, danach erkennt ihn die App.</p>` : ""}
    <label class="feld">Name<input name="name" required maxlength="100" autocomplete="off" value="${esc(x.name)}"></label>
    <div class="stapel" id="chargen">${(x.ch?.length ? x.ch : [{ n: x.n || 0, mhd: "" }]).map(chargeZeile).join("")}</div><button type="button" class="knopf text" style="margin-top:-.5rem" data-tun="chargeDazu">Packungen mit anderem Datum</button>
    <div class="gitter"><label class="feld">Inhalt einer Packung<input name="packung" type="text" inputmode="decimal" autocomplete="off" value="${feldwert(x.packung)}"></label><label class="feld">Einheit<select name="einheit">${["g", "ml", "Stück"].map((e) => `<option ${e === x.einheit ? "selected" : ""}>${e}</option>`).join("")}</select></label></div>
    <div class="gitter"><label class="feld">Mindestbestand<input name="min" type="text" inputmode="numeric" autocomplete="off" placeholder="keiner" value="${x.min || ""}"></label><label class="feld">Einkaufen bei<select name="laden"><option value="">Egal wo</option>${la.map((l) => `<option ${l === x.laden ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label></div>
    <label class="feld">Kategorie<select name="kategorie"><option value="">Automatisch</option>${[...new Set(["Obst und Gemüse", "Brot und Backwaren", "Fleisch und Fisch", "Milchprodukte und Eier", "Vorrat", "Tiefkühl", "Getränke", "Haushalt", "Sonstiges", x.kategorie].filter(Boolean))].map((k) => `<option ${k === x.kategorie ? "selected" : ""}>${esc(k)}</option>`).join("")}</select></label>
    <p class="leise klein">Unter dem Mindestbestand kommt der Artikel von selbst auf die Einkaufsliste.</p><p class="fehler" role="alert" hidden></p><button class="knopf">Speichern</button>${neu ? "" : '<button type="button" class="knopf text" data-tun="vorratWeg">Aus dem Vorrat löschen</button>'}</form>`);
}
// Fortlaufend scannen: ein- oder ausbuchen, ohne die Kamera zu schließen
let buchtGerade = false;
async function vorratScan(code) {
  if (buchtGerade) return; buchtGerade = true;
  const sag = (t) => { const k = $("#kstatus"); if (k) k.textContent = t; else melde(t); };
  try {
    const rein = S.scanModus === "rein"; let x = D.vorrat.find((y) => !y.weg && y.code === code);
    if (!rein) {
      if (!x) return sag("Dieses Produkt ist nicht im Vorrat.");
      if (x.n <= 0) return sag(`${x.name} ist laut Vorrat schon aufgebraucht.`);
    }
    if (!x) {
      let p = D.produkte.find((y) => y.code === code), name = p?.name; const ae = [];
      if (!p && navigator.onLine) {
        sag("Produkt wird gesucht …");
        try { const r = await produktLaden(code); p = r.p; name = r.p?.name || r.name; if (p) { p.code = code; ae.push(["produkte", "put", p]); } } catch { /* unten von Hand */ }
      }
      const neu = { id: neueId(), code, name: name ? (p?.marke ? `${name} (${p.marke})` : name) : "", n: 1, packung: p?.packung, einheit: p?.einheit || "g", t: Date.now() };
      if (!name) { const m = S.scanModus, offen = kamera.open; kameraZu(); return vorratBlatt({ ...neu, min: 0, v: [], kategorie: "", laden: "" }, offen ? m : null) ; }
      x = vorratArtikel(neu); await sichern([...ae, ["vorrat", "put", x]]);
    } else { if (!rein) S.genommen = x.ch.length > 1 ? x.mhd : null; await sichern(vorratAenderung(x, rein ? 1 : -1)); }
    S.letztesDatum = "";
    x = D.vorrat.find((y) => y.id === x.id); if (S.letzte !== x.id) S.zuvor = ""; S.letzte = x.id; S.letzteRein = rein;
    sag(rein ? "Eingebucht. Datum wählen oder weiter scannen." : S.genommen ? `Ausgebucht. Nimm die Packung bis ${kurzesDatum(S.genommen)}.` : "Ausgebucht. Nächste Packung scannen."); S.genommen = null; gebuchtMalen();
    if (!kamera.open) melde(`${x.name}: jetzt ${n1(x.n)} im Vorrat`);
  } finally { buchtGerade = false; }
}
function gebuchtMalen() {
  const g = $("#gebucht"), x = D.vorrat.find((y) => y.id === S.letzte); if (!g || !x) return;
  const ra = $(".rahmen", kamera); ra?.classList.remove("ok"); void ra?.offsetWidth; ra?.classList.add("ok");
  g.innerHTML = `<div class="gebucht"><span><b>${esc(x.name)}</b><small>${[inhalt(x), aufListe(x, D.liste) && "steht auf der Einkaufsliste"].filter(Boolean).map(esc).join(", ")}</small></span><div class="stepper klein"><button data-tun="letzteBuchen" data-d="-1" aria-label="Eine weniger">−</button><b>${n1(x.n)}</b><button data-tun="letzteBuchen" data-d="1" aria-label="Eine mehr">+</button></div></div>${S.letzteRein ? datumLeiste(tag(), S.zuvor, S.letztesDatum) : ""}`;
}
// Datum für die zuletzt eingebuchte Packung
async function letztesDatum(mhd) {
  const x = D.vorrat.find((y) => y.id === S.letzte); if (!x || mhd === S.letztesDatum) return;
  await sichern([["vorrat", "put", vorratArtikel(umdatiert(x, S.letztesDatum, mhd))]]); S.letztesDatum = mhd; S.zuvor = mhd; gebuchtMalen();
}
function kochBlatt() {
  const alle = kochbar(D.rezepte, D.vorrat, tag()); let l = alle.filter((k) => k.fehlt.length <= 2); const weit = !l.length && alle.length; if (weit) l = alle.slice(0, 3); S.kochbar = l;
  const zeile = (k, i) => `<li class="kochzeile"><button data-tun="kochRezept" data-id="${esc(k.rezept.id)}"><span><span class="name">${esc(k.rezept.name)}</span>${k.bald.length ? `<small class="bald">Verbraucht ${esc(k.bald.map((x) => x.name).slice(0, 3).join(", "))}</small>` : ""}${k.fehlt.length ? `<small>Es fehlt: ${esc(k.fehlt.map((z) => [z.teilweise ? "noch" : "", mengeText(z.menge, z.einheit), z.name].filter(Boolean).join(" ")).join(", "))}</small>` : ""}${k.unklar.length ? `<small>Menge prüfen: ${esc(k.unklar.join(", "))}</small>` : ""}</span>${k.rezept.naehr ? `<span class="wert">${n0(k.rezept.naehr.kcal)} kcal</span>` : ""}</button>${k.fehlt.length ? `<button class="chip" data-tun="kochFehlt" data-i="${i}">Fehlendes auf die Liste</button>` : ""}</li>`;
  const teil = (t, f) => { const x = l.map((k, i) => [k, i]).filter(([k]) => f(k)); return x.length ? `<div><h2>${t}</h2><ul class="liste">${x.map(([k, i]) => zeile(k, i)).join("")}</ul></div>` : ""; };
  const re = resteDa(D.vorrat);
  oeffne("Was kann ich kochen?", `${re.length ? `<div><h2>Schon gekocht</h2><ul class="liste">${re.map(restZeile).join("")}</ul></div>` : ""}${l.length ? (weit ? "<p>Für keines deiner Rezepte ist fast alles da. Am nächsten kommen:</p>" : "") + teil("Alles da", (k) => !k.fehlt.length) + teil("Es fehlt nur wenig", (k) => k.fehlt.length > 0 && !weit) + (weit ? teil("Zum Einkaufen", () => true) : "") : `<p>${D.rezepte.length ? "Keines deiner Rezepte passt zu deinem Vorrat." : "Du hast noch keine Rezepte gespeichert."} Claude kann dir aus deinem Vorrat etwas Neues vorschlagen.</p>`}<button class="knopf zweit" data-tun="kochFragen">Claude nach neuen Ideen fragen</button>`);
}
// Rezepte: Was ist da, was fehlt?
const vorratInfo = (r) => { const n = r.zutaten.filter((z) => deckung(z, D.vorrat).da.length).length; return n ? `${n} von ${r.zutaten.length} Zutaten im Vorrat` : ""; };
const vorratHinweis = (z, f) => { const d = deckung(z, D.vorrat, f); return d.da.length ? `<small class="da">${d.reicht ? "im Vorrat" : d.unklar ? `im Vorrat: ${esc(d.da[0].name)}` : `im Vorrat, es fehlen noch ${esc(mengeText(d.rest, z.einheit))}`}</small>` : ""; };
const abbuchenZeilen = () => S.abbuchen.map(({ id, n }) => { const x = D.vorrat.find((y) => y.id === id); return `<li class="artikel"><label><input type="checkbox" name="${esc(id)}" checked><span><span class="name">${esc(x.name)}</span><small>${x.n - n > 0.005 ? `danach noch ${n1(x.n - n)} ${x.packung ? `× ${esc(inhalt(x))}` : ""}` : "danach aufgebraucht"}</small></span></label><span class="wert">−${x.packung ? `${n0(n * x.packung)} ${x.einheit}` : n1(n)}</span></li>`; }).join("");
const vorratSchalter = (l) => { const x = l.code && D.vorrat.find((y) => !y.weg && y.n > 0 && y.code === l.code); return x && (x.packung || l.packung) ? `<label class="schalter">Vom Vorrat abziehen<input type="checkbox" switch name="abzug" value="${esc(x.id)}" ${D.vorratAbzug ? "checked" : ""}></label>` : ""; };

function rezepteHtml() {
  return `${kuecheKopf()}${weiterKochen()}
  ${D.rezepte.length ? `<ul class="liste">${D.rezepte.map((r) => `<li><button data-tun="rezept" data-id="${esc(r.id)}"><span><span class="name">${esc(r.name)}</span><small>${[portionenText(r.portionen), r.zeit && `${r.zeit} Min.`, vorratInfo(r)].filter(Boolean).join(", ")}</small></span>${r.naehr ? `<span class="wert">${n0(r.naehr.kcal)} kcal</span>` : ""}</button></li>`).join("")}</ul>` : `<p>Entwickle mit Claude ein Rezept und bitte im Chat: „Speichere das Rezept für die App.“ Kopiere dann den Code-Block und füge ihn hier ein.</p>${D.anweisung !== ANWEISUNG_VERSION ? '<p class="leise klein" style="margin-top:.5rem">Kopiere vorher unter „Coach“ die aktuelle Projektanweisung in dein Claude-Projekt.</p>' : ""}`}
  <div class="stapel" style="margin-top:1.25rem">${D.vorrat.some((x) => !x.weg && x.n > 0) ? '<button class="knopf" data-tun="kochIdeen">Was kann ich kochen?</button>' : ""}<button class="knopf zweit" data-tun="einfuegen">Rezept von Claude einfügen</button></div>`;
}
function rezeptHtml() {
  const r = D.rezepte.find((x) => x.id === S.rezept);
  if (!r) { S.tab = "rezepte"; return rezepteHtml(); }
  const laeuft = Kochen.stand()?.id === r.id;
  const f = S.portionen / r.portionen;
  return `<header class="kopf rezeptkopf"><button class="pfeil" data-tun="rezeptZurueck" aria-label="Zurück">${icon("links")}</button><h1>${esc(r.name)}</h1></header>
  ${r.beschreibung ? `<p>${esc(r.beschreibung)}</p>` : ""}${r.zeit ? `<p class="leise klein">${dauerText(r.zeit * 60)}</p>` : ""}
  <div class="stapel" style="margin-top:1rem"><button class="knopf" data-tun="kochen">${laeuft ? "Weiterkochen" : "Kochmodus starten"}</button>${r.naehr ? '<button class="knopf zweit" data-tun="rezeptEintragen">Portion eintragen</button>' : ""}</div>
  <section><div class="zeile"><h2 style="flex:1">Zutaten für ${portionenText(S.portionen)}</h2><div class="knoepfe"><button class="chip rund" data-tun="portionen" data-n="-1" aria-label="Eine Portion weniger" ${S.portionen <= 1 ? 'disabled style="opacity:.35"' : ""}>−</button><button class="chip rund" data-tun="portionen" data-n="1" aria-label="Eine Portion mehr" ${S.portionen >= 50 ? "disabled" : ""}>+</button></div></div>
    <table class="tabelle zutaten"><tbody>${r.zutaten.map((z) => `<tr><th scope="row">${esc(z.name)}${vorratHinweis(z, f)}</th><td>${esc(mengeText(z.menge == null ? null : z.menge * f, z.einheit))}</td></tr>`).join("")}</tbody></table></section>
  <section><h2>Zubereitung</h2><ol class="schritte">${r.schritte.map((s) => `<li>${s.titel ? `<b>${esc(s.titel)}.</b> ` : ""}${schrittTeile(r, s, f).map((t) => esc(t.zutat || t.text)).join("")}${s.timer ? ` <span class="leise">(${dauerText(s.timer)})</span>` : ""}</li>`).join("")}</ol></section>
  ${r.tipps ? `<section><h2>Tipps</h2><p style="white-space:pre-line">${esc(r.tipps)}</p></section>` : ""}
  ${r.naehr ? `<section><h2>Pro Portion</h2><table class="tabelle"><tbody><tr><th scope="row">Kalorien</th><td>${n0(r.naehr.kcal)} kcal</td></tr>${MAKROS.map(([k, n]) => `<tr><th scope="row">${n}</th><td>${n1(r.naehr[k])} g</td></tr>`).join("")}${typeof r.naehr.zucker === "number" ? `<tr><th scope="row">Freier Zucker</th><td>${n1(r.naehr.zucker)} g</td></tr>` : ""}</tbody></table></section>` : ""}
  <div class="stapel" style="margin-top:1.5rem"><button class="knopf zweit" data-tun="rezeptKopieren">Für Claude kopieren und anpassen</button><button class="knopf text" data-tun="rezeptLoeschen">Rezept löschen</button></div>`;
}

const REIHE = ["heute", "plan", "einkauf", "vorrat", "rezepte", "rezept", "verlauf", "coach", "mehr"];
let gezeigt = null;
function zeigen() {
  const wechsel = !gezeigt || gezeigt.tab !== S.tab, tagWechsel = !wechsel && S.tab === "heute" && gezeigt.datum !== S.datum;
  const positionen = wechsel || tagWechsel ? null : B.messen(ansicht), segAlt = B.pillenMass($(".segment", ansicht)), tabAlt = B.pillenMass(tabs), vorher = S.stand;
  ansicht.innerHTML = { plan: planHtml, einkauf: einkaufHtml, vorrat: vorratSeite, rezepte: rezepteHtml, rezept: rezeptHtml, heute: heuteHtml, verlauf: verlaufHtml, coach: coachHtml, mehr: mehrHtml }[S.tab]();
  tabs.hidden = false;
  tabs.innerHTML = `<div><div class="kapsel">${[["heute", "Heute"], [S.kueche, "Küche"], ["verlauf", "Verlauf"], ["coach", "Coach"]].map(([k, n]) => `<button data-tun="tab" data-tab="${k}" ${S.tab === k || (k === S.kueche && S.tab === "rezept") ? 'aria-current="page"' : ""}><i class="pille"></i>${icon(k === S.kueche ? "rezepte" : k)}${n}</button>`).join("")}</div><button class="scan" data-tun="scannen" aria-label="Barcode scannen">${icon("scan")}</button></div>`;
  for (const x of ansicht.querySelectorAll(".segment button")) x.insertAdjacentHTML("afterbegin", '<i class="pille"></i>');
  B.pilleWandern(tabs, tabAlt); B.pilleWandern($(".segment", ansicht), segAlt);
  const r = $(".ring .wert", ansicht);
  if (S.tab === "heute") {
    const z = zieleAm(D.ziele, S.datum), su = summe(amTag(S.datum)), t = tagDaten(S.datum); S.ring = su.kcal / z.kcal;
    if (r) requestAnimationFrame(() => requestAnimationFrame(() => (r.style.strokeDashoffset = r.dataset.ziel)));
    S.stand = { kcal: su.kcal, rest: Math.abs(Math.round(z.kcal - su.kcal)), ziel: z.kcal, wasser: t.wasser || 0, breiten: Object.fromEntries([...ansicht.querySelectorAll(".spur i")].map((i, n) => [n, i.style.width])) };
    if (vorher) {
      for (const [k, id] of [["kcal", "gegessen"], ["rest", "rest"], ["ziel", "ziel"]]) B.zaehlen($(`[data-zahl=${id}]`, ansicht), vorher[k], S.stand[k], n0);
      ansicht.querySelectorAll(".spur i").forEach((i, n) => B.breite(i, vorher.breiten[n]));
      if (!wechsel && !tagWechsel && vorher.wasser !== S.stand.wasser) B.huepfen($("[data-bild=wasser]", ansicht));
    }
  }
  if (gezeigt) {
    if (wechsel) B.hinein(ansicht, REIHE.indexOf(S.tab) >= REIHE.indexOf(gezeigt.tab) ? 1 : -1);
    else if (tagWechsel) B.hinein(ansicht, S.datum > gezeigt.datum ? 1 : -1);
    else B.gleiten(ansicht, positionen);
  }
  if (wechsel || gezeigt.zeitraum !== S.zeitraum || gezeigt.mass !== S.mass || gezeigt.sicht !== S.sicht) { ansicht.classList.add("frisch"); clearTimeout(S.frischZeit); S.frischZeit = setTimeout(() => ansicht.classList.remove("frisch"), 1400); }
  gezeigt = { tab: S.tab, datum: S.datum, zeitraum: S.zeitraum, mass: S.mass, sicht: S.sicht };
}
function wechseln(t) { S.tab = t; if (["plan", "einkauf", "vorrat", "rezepte"].includes(t)) S.kueche = t; if (t === "rezept") S.kueche = S.vonPlan ? "plan" : "rezepte"; if (t === "einkauf" || t === "vorrat") listeSync(); zeigen(); scrollTo(0, 0); if (t === "mehr") Push.vorbereiten().catch(() => {}); }

let meldZeit;
function melde(text, knopf, tun) {
  const m = $("#meldung");
  m.innerHTML = `<div><span>${esc(text)}</span>${knopf ? `<button>${esc(knopf)}</button>` : ""}</div>`;
  if (knopf) $("button", m).onclick = () => { m.innerHTML = ""; tun(); };
  clearTimeout(meldZeit); const box = m.firstChild; meldZeit = setTimeout(async () => { await B.verschwinden(box); box.remove(); }, knopf ? 7000 : 4000);
}

/* ---------- Blätter ---------- */
function oeffne(titel, inhalt) {
  blatt.innerHTML = `<div class="blatt"><header><h2 id="blattTitel" tabindex="-1" autofocus>${esc(titel)}</h2><button class="pfeil" data-tun="zu" aria-label="Schließen">${icon("zu")}</button></header>${inhalt}</div>`;
  blatt.setAttribute("aria-labelledby", "blattTitel");
  if (!blatt.open) blatt.showModal();
  blatt.scrollTop = 0; blatt.style.transform = ""; blatt.style.transition = "";
}
// Blatt nach unten wegwischen
let zug = null;
blatt.addEventListener("touchstart", (e) => { zug = blatt.scrollTop <= 0 && e.touches.length === 1 && !e.target.closest("input, textarea, select") ? { y: e.touches[0].clientY, d: 0 } : null; }, { passive: true });
blatt.addEventListener("touchmove", (e) => {
  if (!zug) return;
  const d = e.touches[0].clientY - zug.y;
  if (d <= 0 && !zug.d) { zug = null; return; }
  zug.d = Math.max(0, d); e.preventDefault(); blatt.style.transition = "none"; blatt.style.transform = `translateY(${zug.d}px)`;
}, { passive: false });
const zugEnde = () => { if (!zug) return; const weit = zug.d > 110; zug = null; blatt.style.transition = ""; blatt.style.transform = ""; if (weit) zu(); };
blatt.addEventListener("touchend", zugEnde); blatt.addEventListener("touchcancel", zugEnde);
const zu = () => blatt.open && blatt.close();
const mzWahl = (akt) => `<div class="chips" role="group" aria-label="Mahlzeit">${MAHLZEITEN.map(([k, n]) => `<button type="button" class="chip" data-tun="mz" data-mz="${k}" aria-pressed="${k === akt}">${n}</button>`).join("")}</div>`;

// Unter einem bestehenden Eintrag: dasselbe nochmal, ohne danach zu suchen
const eintragKnoepfe = (e) => !e ? "" : `${e.offen ? "" : e.datum === tag() ? '<button type="button" class="knopf zweit" data-tun="wiederholen">Nochmal eintragen</button>' : `<button type="button" class="knopf zweit" data-tun="wiederholen" data-heute="1">Heute nochmal eintragen</button><button type="button" class="knopf zweit" data-tun="wiederholen">Am selben Tag nochmal</button>`}<button type="button" class="knopf text" data-tun="loeschen">Eintrag löschen</button>`;
async function wiederhole(e, datum, mahlzeit) {
  const neu = { ...e, id: neueId(), datum, mahlzeit, erstellt: Date.now() }, ae = [["eintraege", "put", neu]];
  // Wer Gescanntes vom Vorrat abzieht, will das auch beim zweiten Mal
  const vx = D.vorratAbzug && e.lm?.code && e.g && D.vorrat.find((x) => !x.weg && x.n > 0 && x.code === e.lm.code), pk = vx && (vx.packung || e.lm.packung);
  if (pk) ae.push(...vorratAenderung(vx, -e.g / pk));
  const zurueck = ae.map(([s, , x]) => { const alt = s !== "eintraege" && D[s].find((y) => y.id === x.id); return s === "eintraege" ? [s, "del", x.id] : [s, "put", alt || { ...x, weg: true }]; });
  await sichern(ae);
  melde(`${e.name} ${datum === tag() ? "" : `am ${datumText(datum, { day: "numeric", month: "long" })} `}nochmal eingetragen`, "Rückgängig", () => sichern(zurueck.map(([s, a, x]) => (s === "eintraege" ? [s, a, x] : [s, a, { ...x, t: Date.now() }]))));
}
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
const altZeile = (e) => `<li><button data-tun="nochmal" data-id="${esc(e.id)}"><span><span class="name">${esc(e.name)}</span>${e.menge ? `<small>${esc(e.menge)}</small>` : ""}</span><span class="wert">${n0(e.kcal)}</span></button></li>`;
const lmZeile = (l, i) => l.rest ? restZeile(l.rest) : l.alt ? altZeile(l.alt) : `<li><button data-tun="waehlen" data-i="${i}"><span><span class="name">${esc(l.name)}</span><small>${l.vorlage ? "Favorit" : l.rezept ? "Dein Rezept" : `${l.marke ? esc(l.marke) + ", " : ""}${n0(l.kcal)} kcal pro 100 ${l.einheit}`}</small></span>${l.rezept || l.vorlage ? `<span class="wert">${n0(l.kcal)}</span>` : zeichen(ampelLebensmittel(l))}</button></li>`;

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
    const re = resteDa(D.vorrat), kopf = (re.length ? `<h2>Reste zuerst</h2><ul class="liste" style="margin-bottom:1.25rem">${re.map(restZeile).join("")}</ul>` : "") + schnellHtml();
    ziel.innerHTML = kopf + (z.length ? `<h2>Zuletzt gegessen</h2><ul class="liste">${z.map(altZeile).join("")}</ul>` : '<p class="leise">Rund 180 Grundnahrungsmittel sind auch ohne Internet dabei. Alles, was du scannst, kommt dazu.</p>');
    return;
  }
  const passt = (l) => { const t = falten(l.name + " " + l.marke); return w.every((x) => t.includes(x)); };
  const rang = (l) => (falten(l.name).startsWith(w[0]) ? 0 : 1);
  const rz = D.rezepte.filter((r) => r.naehr).map((r) => ({ rezept: r, name: r.name, marke: "", kcal: r.naehr.kcal }));
  const vl = D.vorlagen.map((v) => ({ vorlage: v, name: v.name, marke: "", kcal: summe(v.eintraege).kcal }));
  const re = resteDa(D.vorrat).map((x) => ({ rest: x, name: x.name, marke: "" }));
  // Frühere Einträge ohne eigenes Produkt oder Rezept, etwa von Claude: neueste Fassung je Name und Menge
  const ev = new Map(); for (const e of D.eintraege) if (!e.offen && !e.lm && !e.rz) { const k = falten(`${e.name}|${e.menge || ""}`); if (!((ev.get(k)?.alt.erstellt || 0) > (e.erstellt || 0))) ev.set(k, { alt: e, name: e.name, marke: "" }); }
  S.treffer = [...re, ...ev.values(), ...vl, ...rz, ...D.produkte, ...BASIS].filter(passt).sort((a, b) => rang(a) - rang(b)).slice(0, 25);
  ziel.innerHTML = `<ul class="liste">${S.treffer.map(lmZeile).join("")}</ul>${S.treffer.length ? "" : '<p class="leise">Auf dem Gerät nicht gefunden.</p>'}<div id="online"><button class="knopf zweit" style="margin-top:.75rem" data-tun="onlineSuche">Online nach „${esc(q.trim())}“ suchen</button></div>`;
}
async function holen(urls) {
  let letzter;
  for (const u of urls) {
    try { if (u.startsWith("/api/")) return await Server.ruf(u); const r = await fetch(u, { signal: AbortSignal.timeout(8000) }); if (r.status === 404) return { status: 0 }; if (!r.ok) throw new Error(r.status); return await r.json(); } catch (e) { letzter = e; }
  }
  throw letzter;
}
const FELDER = "code,product_name,product_name_de,brands,quantity,product_quantity,serving_quantity,serving_size,nutriments,ingredients_text,ingredients_text_de,categories_tags";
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

const stepper = (id, v) => `<div class="stepper"><button type="button" data-tun="schritt" data-ziel="${id}" data-d="-1" aria-label="Weniger">−</button><input id="${id}" type="text" inputmode="decimal" autocomplete="off" value="${feldwert(v)}"><button type="button" data-tun="schritt" data-ziel="${id}" data-d="1" aria-label="Mehr">+</button></div>`;
function portionBlatt(l, eintrag) {
  const n = eintrag?.stueck || 1, menge = eintrag?.g ? Math.round((eintrag.g / n) * 10) / 10 : l.portion ?? 100;
  S.wahl = { l, eintrag };
  const ch = [[l.portion, "1 Portion"], [100, null], [l.packung, "Ganze Packung"]].filter((c, i, a) => c[0] && a.findIndex((x) => x[0] === c[0]) === i);
  oeffne(l.name, `<form data-form="portion" class="stapel" style="gap:1rem"><p class="leise">${l.marke ? esc(l.marke) + ", " : ""}${n0(l.kcal)} kcal pro 100 ${l.einheit}${ampelLebensmittel(l) ? `<br>${zeichen(ampelLebensmittel(l), true)} <span>${ampelLebensmittel(l).wort}</span>` : ""}</p>
    <div class="gitter"><div class="feld"><label for="stueck">Anzahl</label>${stepper("stueck", n)}</div><label class="feld">Größe in ${l.einheit}<input id="menge" type="text" inputmode="decimal" value="${feldwert(menge)}" autocomplete="off"></label></div>
    <div class="chips">${ch.map(([m, t]) => `<button type="button" class="chip" data-tun="menge" data-m="${m}">${t ? `${t} (${n0(m)} ${l.einheit})` : `${n0(m)} ${l.einheit}`}</button>`).join("")}</div>
    <div class="rechnung" id="rechnung"></div>${mzWahl(S.mahlzeit)}${eintrag ? "" : vorratSchalter(l)}<p class="fehler" role="alert" hidden></p>
    <button class="knopf">${eintrag && !eintrag.offen ? "Speichern" : "Eintragen"}</button>${eintragKnoepfe(eintrag)}</form>`);
  rechnen(); $("#menge").addEventListener("input", rechnen); $("#stueck").addEventListener("input", rechnen);
}
/* ---------- Reste ---------- */
const restRezept = (x) => D.rezepte.find((r) => r.name.toLowerCase() === x.rest.toLowerCase());
const restZeile = (x) => { const r = restRezept(x); return `<li><button data-tun="restOeffnen" data-id="${esc(x.id)}"><span><span class="name">${esc(x.name)}</span><small class="${x.mhd && x.mhd <= plusTage(tag(), 1) ? "bald" : ""}">${portionenText(x.n)} ${x.kategorie === TK ? "eingefroren" : "im Kühlschrank"}${x.mhd ? `, bis ${kurzesDatum(x.mhd)}` : ""}</small></span>${r?.naehr ? `<span class="wert">${n0(r.naehr.kcal)}</span>` : ""}</button></li>`; };
function restBlatt(x) {
  S.wahl = { rest: x }; const r = restRezept(x), tk = x.kategorie === TK, alt = x.mhd && x.mhd < tag();
  oeffne(x.name, `<p class="leise">${portionenText(x.n)} ${tk ? "eingefroren" : "im Kühlschrank"}${x.mhd ? `, ${x.ch.length > 1 ? "die älteste " : ""}bis ${kurzesDatum(x.mhd)}` : ""}${r?.naehr ? `. ${n0(r.naehr.kcal)} kcal pro Portion` : ""}</p>${alt ? `<p class="fehler">Das Datum ist vorbei. ${tk ? "Prüfe die Qualität vor dem Essen." : "Iss davon besser nichts mehr. Am Geruch lässt sich das nicht sicher erkennen."}</p>` : ""}
    <div class="stapel"><button class="knopf${alt && !tk ? " zweit" : ""}" data-tun="restEssen">Portion ins Tagebuch</button><button class="knopf zweit" data-tun="restWeg">${alt ? "Eine Portion ausbuchen" : "Jemand anderes hat eine gegessen"}</button>${alt && !tk ? "" : `<button class="knopf zweit" data-tun="restUmlagern">${tk ? "Auftauen" : "Einfrieren"}</button>`}<button class="knopf text" data-tun="restBearbeiten">Anzahl oder Datum ändern</button></div>`);
}
async function restAb(x, n, text = `${x.name} eingetragen`) {
  await sichern(vorratAenderung(x, -n)); const y = D.vorrat.find((z) => z.id === x.id);
  melde(y.n > 0 ? `${text}, noch ${portionenText(y.n)}` : `${text}. Das war die letzte Portion`);
}
function umlagernBlatt(x) { const tk = x.kategorie === TK; oeffne(tk ? "Auftauen" : "Einfrieren", `<form data-form="umlagern" class="stapel" style="gap:1rem"><div class="feld"><label for="nkUm">Wie viele Portionen?</label>${stepper("nkUm", tk ? 1 : x.n)}</div>${tk ? '<p class="leise klein">Im Kühlschrank auftauen und bis zum nächsten Tag essen.</p>' : ""}<p class="fehler" role="alert" hidden></p><button class="knopf">${tk ? "Auftauen" : "Einfrieren"}</button></form>`); }
async function umlagern(x, wunsch) {
  const n = Math.min(wunsch, x.n), ziel = x.kategorie === TK ? KUEHL : TK, mhd = restBis(null, ziel, tag()), weg = { ...vorratArtikel(gebucht(x, -n, tag())), v: x.v };
  zu(); await sichern([["vorrat", "put", weg], ["vorrat", "put", { ...restDazu(D.vorrat, x.rest, ziel, n, mhd, neueId, tag()) }]]);
  melde(`${portionenText(n)} ${ziel === TK ? "eingefroren" : "im Kühlschrank"}, bis ${kurzesDatum(mhd)}`);
}
// Nach dem Kochen: eigene Portion, Reste und verbrauchte Zutaten in einem Schritt
function nachKochenBlatt(r, portionen, plan = null) {
  const andere = Math.min(D.mitesser || 0, Math.max(0, portionen - 1)); S.abbuchen = verbrauchFuer(r.zutaten, D.vorrat, portionen / r.portionen);
  S.wahl = { r, portionen, plan }; const feld = (id, t, v) => `<div class="nkzeile"><label for="${id}">${t}</label>${stepper(id, v)}</div>`;
  oeffne(r.name, `<form data-form="nachKochen" class="stapel" style="gap:1rem"><p class="leise">Du hast ${portionenText(portionen)} gekocht.</p>
    <div class="karte"><h3>Gegessen</h3>${feld("nkDu", "Du", 1)}${feld("nkAndere", "Andere", andere)}</div>
    <div class="karte"><h3>Übrig</h3>${feld("nkKuehl", "Kühlschrank", Math.max(0, portionen - 1 - andere))}${feld("nkTk", "Eingefroren", 0)}<p class="leise klein" id="nkHinweis"></p></div>
    ${mzWahl(S.mahlzeit)}
    ${S.abbuchen.length ? `<details class="karte"><summary>${S.abbuchen.length === 1 ? "1 Zutat" : `${S.abbuchen.length} Zutaten`} vom Vorrat abbuchen${icon("rechts")}</summary><ul class="liste">${abbuchenZeilen()}</ul></details>` : ""}
    <p class="fehler" role="alert" hidden></p><button class="knopf">Speichern</button></form>`);
  const w = (id) => eingabe($("#" + id).value) || 0, hinweis = () => { const k = w("nkKuehl"), t = restTage(r); $("#nkHinweis").textContent = k ? `Im Kühlschrank bis ${kurzesDatum(restBis(r, KUEHL, S.datum))}.${t === 1 ? " Reis und Pilze solltest du am nächsten Tag aufbrauchen." : ""}${k > 2 ? " Friere ein, was du bis dahin nicht isst." : ""}` : ""; };
  for (const id of ["nkDu", "nkAndere", "nkTk"]) $("#" + id).addEventListener("input", () => { $("#nkKuehl").value = feldwert(Math.max(0, Math.round((portionen - w("nkDu") - w("nkAndere") - w("nkTk")) * 100) / 100)) || "0"; hinweis(); });
  $("#nkKuehl").addEventListener("input", hinweis); for (const i of blatt.querySelectorAll(".nkzeile input")) if (!i.value) i.value = "0"; hinweis();
}
async function nachKochenSpeichern(f) {
  const { r, plan } = S.wahl, w = (id) => eingabe($("#" + id).value || "0"), du = w("nkDu"), andere = w("nkAndere"), k = w("nkKuehl"), g = w("nkTk");
  if (![du, andere, k, g].every((x) => x >= 0 && x <= 50)) return zeigFehler(f, "Prüfe die Anzahl der Portionen.");
  const ab = [...f.querySelectorAll("details input:checked")].map((i) => D.vorrat.find((x) => x.id === i.name)).flatMap((x) => vorratAenderung(x, -S.abbuchen.find((y) => y.id === x.id).n));
  const na = plan?.naehr || r.naehr, e = na && du > 0 ? { ...rezeptEintrag({ ...r, naehr: na }, du), id: neueId(), datum: S.datum, mahlzeit: S.mahlzeit, erstellt: Date.now() } : null;
  const reste = [[k, KUEHL], [g, TK]].filter(([n]) => n > 0).map(([n, ort]) => ["vorrat", "put", restDazu(D.vorrat, r.name, ort, n, restBis(r, ort, S.datum), neueId, tag())]);
  const ae = [...ab, ...reste, ...(e ? [["eintraege", "put", e]] : []), ...(plan ? [["plan", "put", { ...plan, gegessen: true }]] : [])];
  // Rückgängig stellt jeden geänderten Eintrag wieder her
  const t = () => Date.now(), zurueck = ae.map(([s, , x]) => { const alt = D[s].find((y) => y.id === x.id); return s === "eintraege" ? [s, "del", x.id] : s === "plan" ? [s, "put", plan] : [s, "put", alt || { ...x, weg: true }]; });
  zu(); D.mitesser = andere || null; await DB.kvSetzen("mitesser", D.mitesser); await sichern(ae);
  melde([e && "Eingetragen", k + g > 0 && `${portionenText(k + g)} aufgehoben`].filter(Boolean).join(", ") || "Gespeichert", "Rückgängig", () => sichern(zurueck.map(([s, a, x]) => (s === "vorrat" || s === "liste" ? [s, a, { ...x, t: t() }] : [s, a, x]))));
}

function rezeptPortionBlatt(r, eintrag, restVon = null) {
  S.restVon = restVon; S.wahl = { r, eintrag };
  oeffne(r.name, `<form data-form="rezeptPortion" class="stapel" style="gap:1rem"><div class="feld"><label for="anzahl">Wie viele Portionen?</label>${stepper("anzahl", eintrag?.anzahl ?? 1)}</div>
    <div class="chips">${[0.5, 1, 1.5, 2].map((n) => `<button type="button" class="chip" data-tun="anzahl" data-n="${n}">${mengeText(n, "")}</button>`).join("")}</div>
    <div class="rechnung" id="rechnung"></div>${mzWahl(S.mahlzeit)}<button class="knopf">${eintrag ? "Speichern" : "Eintragen"}</button>${eintragKnoepfe(eintrag)}</form>`);
  rezeptRechnen(); $("#anzahl").addEventListener("input", rezeptRechnen);
}
function rezeptRechnen() {
  const n = eingabe($("#anzahl").value), p = rezeptEintrag(S.wahl.r, n > 0 ? n : 0);
  $("#rechnung").innerHTML = `<b class="zahl">${n0(p.kcal)} kcal</b><span class="leise zahl klein">Eiweiß ${n1(p.eiweiss)} g, KH ${n1(p.kohlenhydrate)} g, Fett ${n1(p.fett)} g</span>`;
}
function kochModus(r, portionen) {
  Kochen.oeffnen(r, portionen, { push: !!D.push?.aktiv, zu: zeigen, eintragen: (x, p) => {
    // Gehört das Gekochte zu einer heute geplanten Mahlzeit, gilt sie danach als gegessen
    const pl = D.plan.find((y) => y.datum === tag() && !y.gegessen && y.portionen > 0 && rezeptZu(y, D.rezepte)?.id === x.id);
    S.datum = tag(); S.mahlzeit = pl?.mahlzeit || mahlzeitNachUhr(); nachKochenBlatt(x, p, pl);
  } });
}
function ampelBlatt() {
  const d = S.datum, am = ampelAm(d), s = summe(amTag(d)), z = zieleAm(D.ziele, d), g = gesamtAm(d), wo = alkoholWoche(D.alk, d), wa = tagDaten(d).wasser || 0;
  const werte = { kcal: `${n0(s.kcal)} von ${n0(z.kcal)} kcal`, wasser: `${n1(wa / 1000)} von ${n1(z.wasser_ml / 1000)} l`, alkohol: s.alkohol >= 1 ? `etwa ${n0(s.alkohol)} g${wo - s.alkohol >= 1 ? `, ${n0(wo)} g in 7 Tagen` : ""}` : "" };
  for (const [k] of MAKROS) werte[k] = `${n0(s[k])} von ${n0(z[k])} g`;
  werte.zucker = `${zuckerIst(s)} von höchstens ${n0(zuckerMax(z))} g`;
  oeffne(g.wort, `<p class="leise">${n1(g.punkte)} von ${n0(g.max)} Punkten${g.offen.length ? ". Eiweiß und Wasser zählen erst ab 20 Uhr, wenn sie noch nicht erreicht sind" : ""}.</p>
    <ul class="liste bewertung">${[["kcal", "Kalorien"], ["eiweiss", "Eiweiß"], ["wasser", "Wasser"], ["alkohol", "Alkohol"], ["kohlenhydrate", "Kohlenhydrate"], ["fett", "Fett"], ["zucker", "Zucker"]].map(([k, n]) => `<li class="zeile"><span>${n}<small>${[werte[k], am[k] ? am[k].wort : "bei zu vielen Einträgen fehlt die Angabe"].filter(Boolean).join(", ")}</small></span><span class="wert">${!am[k] ? "zählt nicht" : g.offen.includes(k) ? "offen" : `${n1(GEWICHTE[k] * { gruen: 1, gelb: 0.5, rot: 0 }[am[k].stufe])} / ${GEWICHTE[k]}`}${zeichen(am[k], true)}</span></li>`).join("")}</ul>
    <details class="karte"><summary>So wird gerechnet ${icon("rechts")}</summary><ul class="liste-punkte klein"><li>Grün gibt alle Punkte, Gelb die Hälfte, Rot keine. Ab 80 % ist es ein guter Tag, aber nur ohne Rot und ohne Alkohol. Ab 50 % ein gemischter, darunter ein unausgewogener.</li><li><b>Kalorien:</b> Grün bis 2 % über dem Ziel, Gelb bis 10 %, danach Rot. Unter 70 % wird es am Tagesende Gelb, denn zu wenig ist auch kein Ziel.</li><li><b>Eiweiß und Wasser:</b> Grün ab 90 % des Ziels, Rot unter 60 %.</li><li><b>Kohlenhydrate und Fett:</b> Gelb ab 5 % und Rot ab 20 % über dem Richtwert.</li><li><b>Zucker:</b> Zugesetzter Zucker und Zucker aus Honig, Sirup und Saft. Obst und Milch zählen nicht. Grün bis 10 % deines Kalorienziels, das ist die Obergrenze von WHO und DGE. Rot ab dem Anderthalbfachen. Bei Gescanntem leitet die App ihn aus Zuckerangabe und Zutatenliste ab.</li><li><b>Alkohol:</b> Grün nur ohne. Rot über ${ALK_ARM} g am Tag oder über ${ALK_RISKANT} g in 7 Tagen. Das sind die Wochengrenzen der Deutschen Gesellschaft für Ernährung für risikoarm und riskant. 0,5 l Bier haben etwa 20 g.</li><li>Steht beim Eintrag kein Alkohol, schätzt die App ihn aus Getränk und Kalorien. Du kannst ihn im Eintrag ändern.</li><li><b>Lebensmittel:</b> Dort zeigt die Ampel nur, wie viele Kalorien in 100 g stecken.</li></ul></details>`);
}
function rechnen() {
  const l = S.wahl.l, m = eingabe($("#menge").value) || 0, n = eingabe($("#stueck").value) || 0, p = portion(l, Math.max(0, m * n));
  $("#rechnung").innerHTML = `<b class="zahl">${n0(p.kcal)} kcal</b><span class="leise zahl klein">${n1(m * n)} ${l.einheit} gesamt</span><span class="leise zahl klein" style="flex-basis:100%">Eiweiß ${n1(p.eiweiss)} g, KH ${n1(p.kohlenhydrate)} g, Fett ${n1(p.fett)} g${alkoholGramm({ ...l, ...p }) ? `, Alkohol etwa ${n0(alkoholGramm({ ...l, ...p }))} g` : ""}${typeof p.zucker === "number" ? `, freier Zucker ${n1(p.zucker)} g` : ""}</span>`;
  for (const b of blatt.querySelectorAll("[data-tun=menge]")) b.setAttribute("aria-pressed", +b.dataset.m === m);
}
const nf = (k, l, v, pflicht) => `<label class="feld">${l}<input name="${k}" type="text" inputmode="decimal" autocomplete="off" value="${feldwert(v)}" ${pflicht ? "required" : ""}></label>`;

function selbstBlatt(eintrag) {
  S.restVon = null; S.wahl = { eintrag };
  const e = eintrag || {}, name = e.offen ? "" : e.name ?? $("#suche")?.value ?? "";
  oeffne(eintrag ? "Eintrag bearbeiten" : "Selbst eingeben", `<form data-form="selbst" class="stapel" style="gap:1rem">
    <label class="feld">Was hast du gegessen?<input name="name" required maxlength="120" autocomplete="off" value="${esc(name)}"></label>
    <div class="gitter">${nf("kcal", "Kalorien (kcal)", e.kcal, true)}<label class="feld">Menge (freiwillig)<input name="menge" maxlength="60" autocomplete="off" value="${esc(e.menge ?? "")}"></label></div>
    <div class="gitter drei">${nf("eiweiss", "Eiweiß (g)", e.eiweiss)}${nf("kohlenhydrate", "KH (g)", e.kohlenhydrate)}${nf("fett", "Fett (g)", e.fett)}</div>
    <div class="gitter"><label class="feld">Freier Zucker (g)<input name="zucker" type="text" inputmode="decimal" autocomplete="off" value="${typeof e.zucker === "number" ? feldwert(e.zucker) || "0" : ""}" placeholder="freiwillig"></label><label class="feld">Alkohol (g)<input name="alkohol" type="text" inputmode="decimal" autocomplete="off" value="${typeof e.alkohol === "number" ? feldwert(e.alkohol) || "0" : ""}" placeholder="${alkoholGramm(e) ? `geschätzt ${n0(alkoholGramm(e))}` : "freiwillig"}"></label></div>
    <p class="leise klein" style="margin-top:-.5rem">Freier Zucker ist zugesetzt oder kommt aus Honig, Sirup und Saft. Bei Obst und Milch trägst du 0 ein.</p>
    ${mzWahl(S.mahlzeit)}<p class="fehler" role="alert" hidden></p><button class="knopf">${eintrag ? "Speichern" : "Eintragen"}</button>${eintragKnoepfe(eintrag)}</form>`);
}
function produktBlatt(code, grund, eintrag) {
  S.wahl = { code, eintrag };
  oeffne("Produkt anlegen", `<form data-form="produkt" class="stapel" style="gap:1rem"><p>${esc(grund)}</p><p class="leise klein">Barcode ${esc(code)}. Tippe die Werte pro 100 g von der Packung ab, dann kennt die App das Produkt ab jetzt auch offline.</p>
    <label class="feld">Name<input name="name" required maxlength="120" autocomplete="off"></label>
    <div class="gitter">${nf("kcal", "kcal pro 100 g", "", true)}${nf("eiweiss", "Eiweiß (g)")}${nf("kohlenhydrate", "Kohlenhydrate (g)")}${nf("fett", "Fett (g)")}${nf("zucker", "Freier Zucker (g)")}${nf("portion", "1 Portion (g)")}</div>
    <p class="fehler" role="alert" hidden></p><button class="knopf">Weiter zur Menge</button>
    ${!navigator.onLine && !eintrag ? '<button type="button" class="knopf zweit" data-tun="merken">Merken und später laden</button>' : ""}${eintragKnoepfe(eintrag)}</form>`);
}

/* ---------- Scannen ---------- */
async function scannen(modus = null) {
  zu(); S.scanModus = modus; S.letzte = null;
  kamera.innerHTML = `<video playsinline muted autoplay></video><div class="rahmen"></div><div class="oben"><button class="chip" data-tun="kameraZu">Schließen</button><button class="chip" data-tun="licht" hidden>Licht</button></div>
    <div class="unten">${modus ? `<div id="gebucht"></div>` : ""}<p id="kstatus" role="status">Kamera startet …</p>${modus ? `<div class="segment">${[["rein", "Einbuchen"], ["raus", "Ausbuchen"]].map(([k, n]) => `<button data-tun="scanModus" data-m="${k}" aria-pressed="${k === modus}">${n}</button>`).join("")}</div>` : ""}<div class="gitter"><label class="chip">Foto wählen<input type="file" accept="image/*" data-aendern="foto"></label><button class="chip" data-tun="nummer">Nummer tippen</button></div></div>`;
  kamera.showModal();
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("keine Kamera");
    const c = await kameraStarten($("video", kamera), gescannt, !!modus);
    if (!kamera.open) return c.stoppen();
    S.cam = c;
    if (c.licht) $("[data-tun=licht]", kamera).hidden = false;
    $("#kstatus").textContent = modus ? "Scanne eine Packung nach der anderen." : "Halte den Barcode mit etwas Abstand in den Rahmen.";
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
  if (S.scanModus) return vorratScan(code);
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
    produktBlatt(code, r.gefunden ? `Für „${r.name || "dieses Produkt"}“ sind online keine Kalorien hinterlegt.` : /^2\d{12}$/.test(code) ? "Das ist ein Etikett von der Waage im Laden. Solche Codes gelten nur im Laden selbst." : "Dieses Produkt ist online nicht erfasst.");
    if (r.name) $("[name=name]", blatt).value = r.name;
  } catch { if (blatt.open) produktBlatt(code, "Die Produktdatenbank antwortet gerade nicht."); }
}
// Offline gemerkte Scans nachladen
let laedtNach = false;
// Früher gescannte Produkte haben noch keine Zuckerangabe. Pro Start werden höchstens zehn ergänzt, samt ihren Einträgen.
async function zuckerErgaenzen() {
  if (!navigator.onLine) return;
  const ae = [];
  for (const l of D.produkte.filter((p) => p.quelle === "off" && p.zucker === undefined).slice(0, 10)) {
    let p; try { p = (await produktLaden(l.code)).p; } catch { break; }
    const zucker = p?.zucker ?? null; ae.push(["produkte", "put", { ...l, zucker }]);
    if (zucker !== null) for (const e of D.eintraege) if (e.lm?.code === l.code && e.g && typeof e.zucker !== "number") ae.push(["eintraege", "put", { ...e, zucker: Math.round(zucker * e.g) / 100, lm: { ...e.lm, zucker } }]);
  }
  if (ae.length) await sichern(ae);
}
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
      ae.push(["eintraege", "put", neuerEintrag(l, l.portion || 100, 1, e)]); ok++;
    }
    if (ok) { await sichern(ae); melde(`${ok} ${ok === 1 ? "Scan" : "Scans"} nachgeladen. Bitte prüfe die Menge.`); }
  } finally { laedtNach = false; }
}
// groesse = eine Portion, Packung oder freie Menge, n = wie viele davon
function neuerEintrag(l, groesse, n, alt) {
  const g = Math.round(groesse * n * 10) / 10, gesamt = `${n1(g)} ${l.einheit}`;
  const text = n === 1 ? gesamt : groesse === l.portion ? `${portionenText(n)} (${gesamt})` : groesse === l.packung ? `${mengeText(n, "")} ${n > 1 ? "Packungen" : "Packung"} (${gesamt})` : `${n1(n)} × ${n1(groesse)} ${l.einheit}`;
  const { code, name, marke, kcal, eiweiss, kohlenhydrate, fett, portion: po, packung, einheit } = l, alk = typeof l.alkohol === "number" ? { alkohol: l.alkohol } : {}; if (typeof l.zucker === "number") alk.zucker = l.zucker;
  return { id: alt?.id || neueId(), datum: alt?.datum || S.datum, mahlzeit: alt?.mahlzeit || S.mahlzeit, name: marke ? `${name} (${marke})` : name, menge: text, g, ...(n !== 1 ? { stueck: n } : {}), ...portion(l, g), lm: { code, name, marke, kcal, eiweiss, kohlenhydrate, fett, ...alk, portion: po, packung, einheit }, erstellt: alt?.erstellt || Date.now() };
}

/* ---------- Import ---------- */
function vorschau(text, brief = null) {
  S.brief = brief;
  const r = importPruefen(text, new Set(D.eintraege.map((e) => e.id)));
  S.plan = r.plan;
  const p = r.plan, fl = r.fehler.length ? `<div><h2>${r.ok ? "Wird nicht übernommen" : "Das hat nicht geklappt"}</h2><ul class="liste-punkte">${r.fehler.map((f) => `<li>${esc(f)}</li>`).join("")}</ul></div>` : "";
  if (!r.ok) return oeffne("Antwort von Claude", `${fl}${brief ? '<button class="knopf text" data-tun="postWeg">Verwerfen</button>' : ""}<button class="knopf zweit" data-tun="zu">Schließen</button>`);
  const doppelt = D.importe.includes(fingerabdruck(p));
  const ZN = { kcal: ["Kalorien", "kcal"], eiweiss: ["Eiweiß", "g"], kohlenhydrate: ["Kohlenhydrate", "g"], fett: ["Fett", "g"], wasser_ml: ["Wasser", "ml"], gewicht_kg: ["Zielgewicht", "kg"] }, alt = zieleAm(D.ziele, tag());
  const teile = [];
  if (doppelt) teile.push('<p class="fehler">Genau diese Antwort hast du schon einmal übernommen.</p>');
  if (p.eintraege.length) teile.push(`<div><h2>${p.eintraege.length} ${p.eintraege.length === 1 ? "Eintrag" : "Einträge"}, ${n0(summe(p.eintraege).kcal)} kcal</h2><ul class="liste">${p.eintraege.map((e) => `<li class="zeile"><span>${esc(e.name)}<small>${esc([mahlzeitName(e.mahlzeit), tagName(e.datum), e.menge].filter(Boolean).join(", "))}</small></span><span class="wert">${n0(e.kcal)}</span></li>`).join("")}</ul></div>`);
  if (p.ziele) teile.push(`<div><h2>Neue Ziele ab heute</h2><table class="tabelle"><tbody>${Object.entries(p.ziele).map(([k, v]) => `<tr><th scope="row">${ZN[k][0]}</th><td class="leise">${alt[k] ? n1(alt[k]) : "–"}</td><td><b>${n1(v)} ${ZN[k][1]}</b></td></tr>`).join("")}</tbody></table></div>`);
  if (p.wasser.length) teile.push(`<p>Wasser: ${p.wasser.map((w) => `+${n0(w.ml)} ml (${tagName(w.datum)})`).join(", ")}</p>`);
  if (p.gewicht.length) teile.push(`<p>Gewicht: ${p.gewicht.map((w) => `${n1(w.kg)} kg (${tagName(w.datum)})`).join(", ")}</p>`);
  if (p.koerper.length) teile.push(`<div><h2>Körperwerte</h2><table class="tabelle"><tbody>${p.koerper.flatMap((x) => Object.entries(x.werte).map(([k, v]) => `<tr><th scope="row">${mass(k)[1]}<span class="leise">, ${tagName(x.datum)}</span></th><td>${n1(v)} ${mass(k)[2]}</td></tr>`)).join("")}</tbody></table></div>`);
  if (p.lebensmittel.length) teile.push(`<p>Neu in deiner Liste: ${p.lebensmittel.map((l) => esc(l.name)).join(", ")}</p>`);
  if (p.rezepte.length) teile.push(`<div><h2>${p.rezepte.length === 1 ? "Rezept" : `${p.rezepte.length} Rezepte`}</h2><ul class="liste">${p.rezepte.map((x) => `<li class="zeile"><span>${esc(x.name)}<small>${x.zutaten.length} Zutaten, ${x.schritte.length} ${x.schritte.length === 1 ? "Schritt" : "Schritte"}${gleichesRezept(x) ? ". Ersetzt dein gespeichertes Rezept." : ""}</small></span>${x.naehr ? `<span class="wert">${n0(x.naehr.kcal)} kcal</span>` : ""}</li>`).join("")}</ul></div>`);
  if (p.essensplan.length) teile.push(`<div><h2>Essensplan</h2><ul class="liste">${p.essensplan.map((x) => `<li class="zeile"><span>${esc(x.name)}<small>${datumText(x.datum, { weekday: "short", day: "numeric", month: "numeric" })}, ${mahlzeitName(x.mahlzeit)}</small></span><span class="wert">${x.naehr ? n0(x.naehr.kcal) : ""}</span></li>`).join("")}</ul></div>`);
  if (p.einkauf.length) teile.push(`<div><h2>Einkaufsliste: ${p.einkauf.length} Artikel</h2><p class="leise klein">${p.einkaufErsetzen ? "Ersetzt alles, was noch offen ist." : "Wird zu deiner Liste ergänzt."}</p><ul class="liste">${p.einkauf.map((x) => `<li class="zeile"><span>${esc(x.name)}<small>${esc([x.menge, x.am && terminName(x.am, tag()), x.laden, x.aktion && `Aktion: ${x.aktion}`].filter(Boolean).join(", "))}</small></span><span class="wert">${x.preis ? euro(x.preis) : ""}</span></li>`).join("")}</ul></div>`);
  for (const b of p.belege) {
    const ab = D.liste.filter((x) => !x.weg && !x.ok && gekauft(x, [b])), vo = p.vorrat.filter((x) => x.bon).length;
    teile.push(`<div><h2>${esc(b.laden)}, ${euro(b.total)}</h2>${bonDoppelt(b, D.belege) ? '<p class="fehler">Diesen Kassenzettel hast du schon erfasst.</p>' : ""}<p class="leise klein">${datumText(b.datum)}. ${b.posten.length} Zeilen${vo ? `, ${vo} davon in den Vorrat` : ""}${ab.length ? `. Von der Einkaufsliste erledigt: ${esc(ab.map((x) => x.name).join(", "))}` : ""}.</p>${postenListe(b)}</div>`);
  }
  if (p.vorrat.some((x) => !x.bon)) teile.push(`<div><h2>Vorrat</h2><ul class="liste">${p.vorrat.filter((x) => !x.bon).map((x) => `<li class="zeile"><span>${esc(x.artikel.name)}<small>${esc([{ dazu: "einbuchen", weg: "ausbuchen", setzen: "festlegen" }[x.art], x.artikel.min && `Mindestbestand ${x.artikel.min}`].filter(Boolean).join(", "))}</small></span><span class="wert">${x.n == null ? "" : `${n1(x.n)} ×`} ${esc(inhalt(x.artikel))}</span></li>`).join("")}</ul></div>`);
  if (p.loeschen.length) teile.push(`<div><h2>Wird gelöscht</h2><ul class="liste-punkte">${p.loeschen.map((id) => { const e = D.eintraege.find((x) => x.id === id); return `<li>${esc(e.name)}, ${n0(e.kcal)} kcal</li>`; }).join("")}</ul></div>`);
  if (p.notiz) teile.push(`<p class="notiz" style="margin:0">${esc(p.notiz)}</p>`);
  if (r.hinweise.length) teile.push(`<div><h2>Bitte prüfen</h2><ul class="liste-punkte">${r.hinweise.map((f) => `<li>${esc(f)}</li>`).join("")}</ul></div>`);
  oeffne(brief ? "Vorschlag von Claude" : "Vorschau", (brief ? `<p class="leise klein">Eingeworfen am ${wann(brief.zeit)}</p>` : "") + teile.join("") + fl + `<button class="knopf" data-tun="uebernehmen">${doppelt ? "Trotzdem übernehmen" : "Übernehmen"}</button>${brief ? '<button class="knopf text" data-tun="postWeg">Verwerfen</button>' : ""}`);
}
const gleichesRezept = (x) => D.rezepte.find((r) => r.name.toLowerCase() === x.name.toLowerCase());
async function uebernehmen() {
  const p = S.plan, brief = S.brief; if (!p) return; S.plan = null; S.brief = null;
  const ersetzt = p.rezepte.map(gleichesRezept).filter(Boolean);
  for (const r of p.rezepte) r.id = gleichesRezept(r)?.id || r.id;
  for (const r of ersetzt) await Kochen.verwerfen(r.id);
  const tageNeu = new Map(), hole = (d) => { if (!tageNeu.has(d)) tageNeu.set(d, { ...tagDaten(d) }); return tageNeu.get(d); };
  for (const w of p.wasser) { const t = hole(w.datum); t.wasser = (t.wasser || 0) + w.ml; }
  for (const g of p.gewicht) hole(g.datum).gewicht = g.kg;
  for (const x of p.koerper) { const t = hole(x.datum); t.koerper = { ...(t.koerper || {}), ...x.werte }; }
  const zurueck = { ids: p.eintraege.map((e) => e.id), geloescht: D.eintraege.filter((e) => p.loeschen.includes(e.id)), tage: [...tageNeu.keys()].map((d) => tagDaten(d)), ziele: p.ziele ? D.ziele : null, codes: p.lebensmittel.map((l) => l.code), notiz: p.notiz ? D.notiz ?? null : undefined, importe: D.importe, rezepte: p.rezepte.map((r) => r.id), rezepteAlt: ersetzt };
  const planWeg = D.plan.filter((x) => p.essensplan.some((y) => y.datum === x.datum && y.mahlzeit === x.mahlzeit) && !x.gegessen);
  const vomBon = p.belege.length ? D.liste.filter((x) => !x.weg && !x.ok && gekauft(x, p.belege)) : [];
  const listeWeg = [...vomBon, ...(p.einkauf.length ? D.liste.filter((x) => !x.weg && !x.ok && (p.einkaufErsetzen || p.einkauf.some((y) => y.name.toLowerCase() === x.name.toLowerCase() && (!x.am || y.am === x.am)))) : [])].filter((x, i, a) => a.indexOf(x) === i);
  Object.assign(zurueck, { planIds: p.essensplan.map((x) => x.id), planAlt: planWeg, listeIds: p.einkauf.map((x) => x.id), listeAlt: listeWeg });
  const vor = new Map(D.vorrat.map((x) => [x.id, x])), vorGeaendert = new Map();
  for (const x of p.vorrat) {
    const da = [...vor.values()].find((y) => !y.weg && y.name.toLowerCase() === x.artikel.name.toLowerCase()), a = x.artikel; let neu;
    if (da) {
      const angaben = Object.fromEntries(Object.entries({ min: a.min, laden: a.laden, packung: a.packung }).filter((z) => z[1]));
      if (x.art === "setzen") {
        neu = { ...da, ...angaben, t: Date.now() };
        if (x.n != null && x.n !== da.n) neu = x.n > da.n ? gebucht(neu, x.n - da.n, tag(), Date.now(), a.mhd) : { ...gebucht(neu, x.n - da.n, tag()), v: da.v };
        if (a.mhd && neu.ch.length === 1) neu = mitChargen(neu, [{ n: neu.n, mhd: a.mhd }]);
      } else neu = { ...gebucht(da, x.art === "weg" ? -x.n : x.n, tag(), Date.now(), x.art === "weg" ? null : a.mhd), ...angaben };
    } else { if (x.art === "weg") continue; neu = a; }
    if (!vorGeaendert.has(neu.id)) vorGeaendert.set(neu.id, da || null); vor.set(neu.id, neu);
  }
  zurueck.vorrat = [...vorGeaendert].map(([id, alt]) => ({ id, alt }));
  zurueck.belege = p.belege.map((b) => b.id);
  const ae = [
    ...p.belege.map((b) => ["belege", "put", b]),
    ...[...vorGeaendert.keys()].map((id) => ["vorrat", "put", vorratArtikel(vor.get(id))]),
    ...p.eintraege.map((e, i) => ["eintraege", "put", { ...e, erstellt: Date.now() + i }]), ...p.loeschen.map((id) => ["eintraege", "del", id]),
    ...[...tageNeu.values()].map((t) => ["tage", "put", t]), ...p.lebensmittel.map((l) => ["produkte", "put", l]), ...p.rezepte.map((r) => ["rezepte", "put", r]),
    ...planWeg.map((x) => ["plan", "del", x.id]), ...p.essensplan.map((x) => ["plan", "put", x]),
    ...listeWeg.map((x) => ["liste", "put", { ...x, weg: true, t: Date.now() }]), ...p.einkauf.map((x) => ["liste", "put", { ...x, t: Date.now() }]),
    ["kv", "put", { k: "letzterImport", v: zurueck }], ["kv", "put", { k: "importe", v: [...new Set([...D.importe, fingerabdruck(p)])].slice(-200) }],
  ];
  if (p.ziele) ae.push(["kv", "put", { k: "ziele", v: zieleSetzen(p.ziele) }]);
  if (p.notiz) ae.push(["kv", "put", { k: "notiz", v: { text: p.notiz, datum: tag() } }]);
  if (brief) ae.push(["kv", "put", { k: "post", v: D.post.filter((x) => x.id !== brief.id) }]); // im selben Schritt, damit nichts doppelt übernommen wird
  const nurRezept = p.rezepte.length && !p.eintraege.length && !p.essensplan.length && !p.einkauf.length && !p.vorrat.length && !p.belege.length;
  zu(); S.tab = nurRezept ? (p.rezepte.length === 1 ? "rezept" : "rezepte") : p.eintraege.length ? "heute" : p.essensplan.length ? "plan" : p.einkauf.length ? "einkauf" : p.belege.length ? "verlauf" : p.vorrat.length ? "vorrat" : "heute";
  if (S.tab === "verlauf") { S.sicht = "geld"; S.monat = p.belege.at(-1).datum.slice(0, 7); }
  if (S.tab === "rezept") S.kueche = "rezepte"; else if (!["heute", "verlauf"].includes(S.tab)) S.kueche = S.tab;
  if (nurRezept) { S.vonPlan = null; S.rezept = p.rezepte[0].id; S.portionen = p.rezepte[0].portionen; }
  S.datum = p.eintraege.length ? p.eintraege.at(-1).datum : tag();
  await sichern(ae); scrollTo(0, 0);
  if (brief) await postErledigt(brief.id);
  const ohneDatum = p.vorrat.filter((x) => x.art === "dazu" && !x.artikel.mhd && x.artikel.kategorie !== "Haushalt").map((x) => [D.vorrat.find((y) => !y.weg && y.name.toLowerCase() === x.artikel.name.toLowerCase())?.id, x.n]).filter((x) => x[0]);
  if (!(brief && D.post.length) && p.belege.length && ohneDatum.length) return melde("Übernommen", "Haltbarkeit eintragen", () => datumBlatt(ohneDatum));
  if (brief && D.post.length) melde("Übernommen", `Weiter (${D.post.length})`, postOeffnen); else melde("Übernommen", "Rückgängig", importZurueck);
}
async function importZurueck() {
  const z = D.letzterImport; if (!z) return;
  const ae = [...(z.belege || []).map((i) => ["belege", "del", i]), ...z.ids.map((i) => ["eintraege", "del", i]), ...z.geloescht.map((e) => ["eintraege", "put", e]), ...z.tage.map((t) => ["tage", "put", t]), ...z.codes.map((c) => ["produkte", "del", c]), ...(z.rezepte || []).map((i) => ["rezepte", "del", i]), ...(z.rezepteAlt || []).map((r) => ["rezepte", "put", r]), ...(z.planIds || []).map((i) => ["plan", "del", i]), ...(z.planAlt || []).map((x) => ["plan", "put", x]),
    ...D.liste.filter((x) => z.listeIds?.includes(x.id)).map((x) => ["liste", "put", { ...x, weg: true, t: Date.now() }]), ...(z.vorrat || []).map(({ id, alt }) => ["vorrat", "put", alt ? { ...alt, t: Date.now() } : { ...D.vorrat.find((x) => x.id === id), weg: true, t: Date.now() }]), ...(z.listeAlt || []).map((x) => ["liste", "put", { ...x, t: Date.now() }]), ["kv", "del", "letzterImport"], ["kv", "put", { k: "importe", v: z.importe }]];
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
  zu, kameraZu, vorratScannen: (b) => scannen(b.dataset.m), letzteBuchen: async (b) => { const x = D.vorrat.find((y) => y.id === S.letzte); await sichern(vorratAenderung(x, +b.dataset.d, S.letzteRein ? S.letztesDatum : null)); gebuchtMalen(); }, scanModus: (b) => { S.scanModus = b.dataset.m; b.parentNode.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b)); },
  scannen: () => { if (!blatt.open) S.mahlzeit = mahlzeitNachUhr(); if (S.tab !== "heute" && !blatt.open) S.datum = tag(); scannen(); },
  licht: async (b) => b.setAttribute("aria-pressed", await S.cam.licht()),
  nummer: () => { const m = S.scanModus; kameraZu(); S.scanModus = m; oeffne("Barcode eintippen", `<form data-form="nummer" class="stapel"><label class="feld">Zahlen unter dem Strichcode<input name="code" type="text" inputmode="numeric" autocomplete="off" required></label><p class="fehler" role="alert" hidden></p><button class="knopf">Produkt suchen</button></form>`); },
  hinzu: (b) => { S.mahlzeit = b.dataset.mz; hinzuBlatt(); },
  selbst: () => selbstBlatt(), onlineSuche,
  waehlen: (b) => { const l = S.treffer[+b.dataset.i]; l.vorlage ? vorlageEintragen(l.vorlage) : l.rezept ? rezeptPortionBlatt(l.rezept) : portionBlatt(l); },
  nochmal: async (b) => { const e = D.eintraege.find((x) => x.id === b.dataset.id); zu(); await wiederhole(e, S.datum, S.mahlzeit); },
  wiederholen: async (b) => { const e = S.wahl.eintrag, d = b.dataset.heute ? tag() : e.datum; zu(); if (b.dataset.heute) S.datum = d; await wiederhole(e, d, S.mahlzeit); },
  bearbeiten: (b) => { const e = D.eintraege.find((x) => x.id === b.dataset.id); S.mahlzeit = e.mahlzeit; e.offen ? produktBlatt(e.code, "Die Nährwerte fehlen noch.", e) : e.rz ? rezeptPortionBlatt(e.rz, e) : e.lm ? portionBlatt(e.lm, e) : selbstBlatt(e); },
  loeschen: async () => { const e = S.wahl.eintrag; zu(); await sichern([["eintraege", "del", e.id]]); melde("Eintrag gelöscht", "Rückgängig", () => sichern([["eintraege", "put", e]])); },
  mz: (b) => { S.mahlzeit = b.dataset.mz; b.parentNode.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b)); },
  schritt: (b) => {
    const f = $("#" + b.dataset.ziel), v = eingabe(f.value) || 0, d = +b.dataset.d;
    if (b.dataset.ziel.startsWith("nk")) { f.value = feldwert(d > 0 ? Math.min(50, v < 1 ? 1 : Math.floor(v) + 1) : b.dataset.ziel === "nkDu" && v === 1 ? 0.5 : Math.max(0, Math.ceil(v) - 1)); if (f.value === "") f.value = "0"; f.dispatchEvent(new Event("input", { bubbles: true })); return; }
    if (b.dataset.ziel.startsWith("ch")) { f.value = feldwert(Math.max(0, Math.min(999, d > 0 ? Math.floor(v) + 1 : Math.ceil(v) - 1))); return; }
    f.value = feldwert(d > 0 ? (v < 1 ? 1 : Math.min(99, Math.floor(v) + 1)) : v <= 1 ? 0.5 : Math.ceil(v) - 1); f.dispatchEvent(new Event("input"));
  },
  menge: (b) => { $("#menge").value = feldwert(b.dataset.m); rechnen(); },
  merken: async () => { const code = S.wahl.code, name = $("[name=name]", blatt).value.trim(); zu(); await sichern([["eintraege", "put", { id: neueId(), datum: S.datum, mahlzeit: S.mahlzeit, name: name || `Barcode ${code}`, menge: "", kcal: 0, eiweiss: 0, kohlenhydrate: 0, fett: 0, offen: true, code, erstellt: Date.now() }]]); melde("Gemerkt. Die Werte kommen, sobald du online bist."); nachladen(); },
  wasser: (b) => { const t = tagDaten(S.datum); return sichern([["tage", "put", { ...t, wasser: Math.max(0, (t.wasser || 0) + +b.dataset.ml) }]]); },
  mass: (b) => { S.mass = b.dataset.mass; const y = scrollY; zeigen(); scrollTo(0, y); },
  gewicht: () => {
    const t = tagDaten(S.datum), alt = D.tage.filter((x) => x.datum < S.datum).sort((a, b) => b.datum.localeCompare(a.datum));
    const feld = ([k, n, e]) => { const l = alt.find((x) => massWert(x, k)); return `<label class="feld">${n} (${e})<input name="${k === "gewicht" ? "kg" : k}" type="text" inputmode="decimal" autocomplete="off" value="${feldwert(massWert(t, k))}" placeholder="${l ? `zuletzt ${n1(massWert(l, k))}` : ""}"></label>`; };
    const u = MASSE.slice(2), auf = D.tage.some((x) => u.some(([k]) => massWert(x, k)));
    oeffne("Körperwerte eintragen", `<form data-form="gewicht" class="stapel" style="gap:1rem"><p class="leise klein">Für ${tagName(S.datum) === "Heute" ? "heute" : datumText(S.datum)}. Lass leer, was du nicht gemessen hast. Miss möglichst immer zur gleichen Tageszeit und an derselben Stelle.</p><div class="gitter">${MASSE.slice(0, 2).map(feld).join("")}</div><details ${auf ? "open" : ""}><summary>Umfänge ${icon("rechts")}</summary><div class="gitter">${u.map(feld).join("")}</div></details><p class="fehler" role="alert" hidden></p><button class="knopf">Speichern</button></form>`);
  },
  zeitraum: (b) => { S.zeitraum = +b.dataset.n; S.gewaehlt = null; zeigen(); },
  tagWaehlen: (b) => { S.gewaehlt = b.dataset.datum; const y = scrollY; zeigen(); scrollTo(0, y); },
  tagOeffnen: (b) => { S.datum = b.dataset.datum; wechseln("heute"); },
  exportTage: (b) => { S.exportTage = +b.dataset.n; zeigen(); },
  exportieren: () => kopieren(exportFuerClaude({ tage: S.exportTage, heute: tag(), eintraege: D.eintraege, tagesdaten: D.tage, ziele: D.ziele, notiz: D.notiz, rezepte: D.rezepte, essensplan: D.plan, liste: D.liste, laeden: D.laeden, vorrat: D.vorrat }), "Kopiert. Füge es jetzt in deinem Claude-Projekt ein."),
  anweisung: async () => { await kopieren(PROJEKTANWEISUNG, "Projektanweisung kopiert"); await DB.kvSetzen("anweisung", ANWEISUNG_VERSION); D.anweisung = ANWEISUNG_VERSION; },
  ampel: ampelBlatt,
  planOeffnen: (b) => planBlatt(D.plan.find((p) => p.id === b.dataset.id)),
  planEintragen: async () => {
    const p = S.wahl.plan, r = rezeptZu(p, D.rezepte), n = planNaehr(p, D.rezepte);
    S.datum = p.datum > tag() ? tag() : p.datum; S.mahlzeit = p.mahlzeit;
    if (!n) { selbstBlatt(); $("[name=name]", blatt).value = p.name; return; }
    const rest = p.portionen === 0 ? resteDa(D.vorrat, r?.name || p.rezept || p.name)[0] : null;
    if (r && p.portionen - 1 - (D.mitesser || 0) > 0) return nachKochenBlatt(r, p.portionen, p);
    zu(); const e = r?.naehr && !p.naehr ? rezeptEintrag(r, 1) : { name: p.name, menge: "1 Portion", ...n };
    await sichern([["eintraege", "put", { ...e, id: neueId(), datum: S.datum, mahlzeit: p.mahlzeit, erstellt: Date.now() }], ["plan", "put", { ...p, gegessen: true }]]);
    if (rest) return restAb(rest, 1);
    melde(`${p.name} eingetragen`);
  },
  terminAlle: (b) => { const l = [...document.querySelectorAll("[data-form=termin] [name=a]")], an = !l.some((x) => x.checked); for (const x of l) x.checked = an; b.textContent = an ? "Alle abwählen" : "Alle auswählen"; },
  planRezept: () => { const p = S.wahl.plan, r = rezeptZu(p, D.rezepte); zu(); S.vonPlan = { tab: S.tab, y: scrollY }; S.rezept = r.id; S.portionen = p.portionen || r.portionen; wechseln("rezept"); },
  rezeptZurueck: () => { const z = S.vonPlan; S.vonPlan = null; wechseln(z?.tab || "rezepte"); if (z) scrollTo(0, z.y); },
  planKochen: () => { const p = S.wahl.plan, r = rezeptZu(p, D.rezepte); zu(); S.rezept = r.id; kochModus(r, p.portionen || r.portionen); },
  planWeg: async () => { const p = S.wahl.plan; zu(); await sichern([["plan", "del", p.id]]); melde("Aus dem Plan gelöscht", "Rückgängig", () => sichern([["plan", "put", p]])); },
  planAnfragen: () => kopieren("Erstelle mir einen Essensplan für die nächsten 7 Tage und liefere die Rezepte dazu gleich mit.\n\n" + exportFuerClaude({ tage: 7, heute: tag(), eintraege: D.eintraege, tagesdaten: D.tage, ziele: D.ziele, notiz: null, rezepte: D.rezepte, essensplan: D.plan, liste: D.liste, laeden: D.laeden, vorrat: D.vorrat }), "Kopiert. Füge es in deinem Claude-Projekt ein."),
  einkaufAnfragen: () => { if (!D.laeden?.laeden?.length) { melde("Wähle zuerst deine Lieblingsläden."); return laedenBlatt(); } return kopieren(einkaufAnfrage({ heute: tag(), plan: D.plan, rezepte: D.rezepte, liste: D.liste, laeden: D.laeden, vorrat: D.vorrat, belege: D.belege }), "Kopiert. Füge es in deinem Claude-Projekt ein."); },
  ausPlan: async () => {
    const r = zutatenAusPlan(D.plan, D.rezepte, tag(), planBis(D.plan, tag()), D.vorrat), fehlt = (l) => l.filter((x) => !D.liste.some((y) => !y.weg && !y.ok && y.name.toLowerCase() === x.name.toLowerCase()));
    S.trotzdem = fehlt(r.vorhanden); const z = fehlt(r.zutaten);
    if (z.length) await zutatenDazu(z);
    if (S.trotzdem.length) oeffne("Schon im Vorrat", `<p>${z.length ? `${z.length === 1 ? "1 Zutat steht" : `${z.length} Zutaten stehen`} jetzt auf der Liste.` : "Es fehlt nichts."} Diese hast du laut Vorrat noch:</p><ul class="liste">${S.trotzdem.map((x) => `<li class="zeile"><span>${esc(x.name)}</span><span class="wert">${esc(x.menge)}</span></li>`).join("")}</ul><button class="knopf" data-tun="zu">Passt so</button><button class="knopf zweit" data-tun="trotzdemKaufen">Trotzdem auf die Liste</button>`);
    else melde(z.length ? `${z.length} Zutaten ergänzt` : "Alle Zutaten stehen schon auf der Liste.");
  },
  trotzdemKaufen: async () => { zu(); await zutatenDazu(S.trotzdem); melde("Ergänzt"); },
  vorratAnfragen: () => kopieren(vorratAnfrage({ heute: tag(), vorrat: D.vorrat, eintraege: D.eintraege, rezepte: D.rezepte, liste: D.liste, laeden: D.laeden }), "Kopiert. Füge es in deinem Claude-Projekt ein."),
  vorratWeg: async () => { const x = S.wahl.vorrat; zu(); await sichern([["vorrat", "put", { ...x, weg: true, t: Date.now() }]]); melde("Aus dem Vorrat gelöscht", "Rückgängig", () => sichern([["vorrat", "put", { ...x, t: Date.now() }]])); },
  gestern: (b) => { S.mahlzeit = b.dataset.mz; return mehrereEintragen(vonGestern(b.dataset.mz, S.datum), mahlzeitName(b.dataset.mz)); },
  vorlage: (b) => vorlageEintragen(D.vorlagen.find((v) => v.id === b.dataset.id)),
  vorlageNeu: () => { const l = D.eintraege.filter((e) => e.datum === S.datum && e.mahlzeit === S.mahlzeit && !e.offen); S.wahl = { posten: l }; oeffne("Als Favorit speichern", `<form data-form="vorlage" class="stapel" style="gap:1rem"><label class="feld">Name<input name="name" required maxlength="60" autocomplete="off" value="Mein ${esc(mahlzeitName(S.mahlzeit).replace(/s$/, ""))}"></label><ul class="liste">${l.map((e) => `<li class="zeile"><span>${esc(e.name)}<small>${esc(e.menge || "")}</small></span><span class="wert">${n0(e.kcal)}</span></li>`).join("")}</ul><button class="knopf">Speichern</button></form>`); },
  vorlagenVerwalten: () => oeffne("Favoriten", `<ul class="liste">${vorlagenSortiert().map((v) => `<li class="vorrat"><button data-tun="vorlageAendern" data-id="${esc(v.id)}"><span><span class="name">${esc(v.name)}</span><small class="kurz">${esc(aufzaehlung(v.eintraege))}</small></span></button><button class="chip" data-tun="vorlageWeg" data-id="${esc(v.id)}">Löschen</button></li>`).join("")}</ul><p class="leise klein">Tippe auf einen Favoriten, um ihn umzubenennen oder etwas daraus zu entfernen.</p>`),
  vorlageAendern: (b) => { const v = D.vorlagen.find((x) => x.id === b.dataset.id); S.wahl = { vorlage: v }; oeffne("Favorit bearbeiten", `<form data-form="vorlage" class="stapel" style="gap:1rem"><label class="feld">Name<input name="name" required maxlength="60" autocomplete="off" value="${esc(v.name)}"></label><ul class="liste">${v.eintraege.map((e, i) => `<li class="artikel"><label><input type="checkbox" name="p${i}" checked><span><span class="name">${esc(e.name)}</span><small>${esc(e.menge || "")}</small></span></label><span class="wert">${n0(e.kcal)}</span></li>`).join("")}</ul><p class="fehler" role="alert" hidden></p><button class="knopf">Speichern</button></form>`); },
  vorlageWeg: async (b) => { const v = D.vorlagen.find((x) => x.id === b.dataset.id); zu(); await sichern([["vorlagen", "del", v.id]]); melde("Favorit gelöscht", "Rückgängig", () => sichern([["vorlagen", "put", v]])); },
  tresorAn: () => (D.besitzer ? tresorBlatt() : serverCodeBlatt(tresorBlatt)), tresorListe: () => tresorListe(),
  tresorJetzt: async (b) => { b.disabled = true; try { const ok = await autoSichern(true); if (ok) zeigen(); melde(ok ? "Gesichert" : "Gerade nicht möglich. Dafür brauchst du Internet."); } catch (e) { if (e.name === "CodeFehlt") return codeAbgelaufen(); melde("Sichern hat nicht geklappt. Versuch es später nochmals."); } finally { b.disabled = false; } },
  tresorStand: (b) => { S.wahl = { stand: S.staende.find((x) => x.id === b.dataset.id) }; oeffne("Passwort eingeben", `<form data-form="tresorOeffnen" class="stapel" style="gap:1rem"><p class="leise">Sicherung vom ${wann(S.wahl.stand.zeit)}</p><input type="text" name="username" autocomplete="username" value="Kalorien Sicherung" hidden><label class="feld">Passwort der Sicherung<input name="p1" type="password" maxlength="200" autocomplete="current-password" required></label><p class="fehler" role="alert" hidden></p><button class="knopf">Öffnen</button></form>`); },
  tresorAus: () => oeffne("Automatische Sicherung ausschalten?", '<p>Neue Einträge liegen dann wieder nur auf diesem iPhone.</p><button class="knopf" data-tun="tresorAusJa">Ausschalten, Sicherungen behalten</button><button class="knopf text" data-tun="tresorAusJa" data-weg="1">Ausschalten und Sicherungen löschen</button>'),
  tresorAusJa: async (b) => { if (b.dataset.weg) { try { await Tresor.loeschen(D.sicherung.quelle); } catch (e) { if (e.name === "CodeFehlt") return codeAbgelaufen(); zu(); return melde("Löschen braucht Internet. Es wurde nichts geändert."); } } await DB.kvSetzen("sicherung", null); D.sicherung = null; zu(); zeigen(); melde("Automatische Sicherung ausgeschaltet"); },
  postOeffnen, briefkasten: briefkastenBlatt, leseNein: () => leseSenden({ nein: true }, "Abgelehnt. Claude bekommt nichts."),
  postWeg: async () => { const b = S.brief; S.brief = null; S.plan = null; zu(); await postErledigt(b.id); melde("Verworfen", D.post.length ? "Nächster" : "", postOeffnen); },
  briefkastenAn: (b) => (D.besitzer ? ((b.disabled = true), briefkastenErstellen(false).catch((e) => { zu(); if (e.name === "CodeFehlt") return codeAbgelaufen(); melde("Das hat nicht geklappt. Dafür brauchst du Internet."); })) : serverCodeBlatt(briefkastenBlatt)),
  eingangNeu: async () => { try { await briefkastenErstellen(true); melde("Neue Adresse erstellt. Trage sie in Claude ein."); } catch (e) { zu(); if (e.name === "CodeFehlt") return codeAbgelaufen(); melde("Dafür brauchst du Internet."); } },
  eingangKopieren: () => { zu(); return kopieren(eingang(), "Adresse kopiert"); },
  briefkastenAus: async () => { try { await Server.ruf("/api/briefkasten", "DELETE"); } catch (e) { zu(); if (e.name === "CodeFehlt") return codeAbgelaufen(); return melde("Dafür brauchst du Internet."); } D.briefkasten = null; await postSetzen(D.post.filter((p) => !p.lesen), [["kv", "put", { k: "briefkasten", v: null }]]); zu(); zeigen(); melde("Briefkasten abgeschaltet"); },
  chargeDazu: () => { $("#chargen").insertAdjacentHTML("beforeend", chargeZeile({ n: 1, mhd: "" })); },
  datumSpeichern: async () => {
    const ae = []; for (const e of S.datumFuer) if (e.mhd) { const x = D.vorrat.find((y) => y.id === e.id); if (x) ae.push(["vorrat", "put", vorratArtikel(umdatiert(x, "", e.mhd, e.n))]); }
    zuletztPlus = null; zu(); if (ae.length) { await sichern(ae); melde("Haltbarkeit gespeichert"); }
  },
  kochIdeen: kochBlatt,
  restOeffnen: (b) => restBlatt(D.vorrat.find((x) => x.id === b.dataset.id)),
  restEssen: () => { const x = S.wahl.rest, r = restRezept(x); if (S.tab !== "heute") S.datum = tag(); S.mahlzeit = S.mahlzeit && S.tab === "heute" ? S.mahlzeit : mahlzeitNachUhr(); if (r?.naehr) return rezeptPortionBlatt(r, null, x.id); selbstBlatt(); S.restVon = x.id; $("[name=name]", blatt).value = x.name; },
  restWeg: async () => { const x = S.wahl.rest; zu(); await restAb(x, 1, "Eine Portion ausgebucht"); },
  restUmlagern: () => { const x = S.wahl.rest; return x.n > 1 ? umlagernBlatt(x) : umlagern(x, x.n); },
  restBearbeiten: () => vorratBlatt(S.wahl.rest),
  kochRezept: (b) => { zu(); TUN.rezept(b); },
  kochFehlt: async (b) => { const k = S.kochbar[+b.dataset.i], l = k.fehlt.filter((z) => !aufListe({ name: z.name }, D.liste)); zu(); if (l.length) await zutatenDazu(l.map((z) => ({ name: z.name, menge: mengeText(z.menge, z.einheit) }))); melde(l.length ? `${l.map((z) => z.name).join(", ")} auf der Einkaufsliste` : "Steht schon auf der Liste"); },
  kochFragen: () => { zu(); return kopieren(kochAnfrage({ heute: tag(), vorrat: D.vorrat, rezepte: D.rezepte, ziele: D.ziele, eintraege: D.eintraege }), "Kopiert. Füge es in deinem Claude-Projekt ein."); },
  sicht: (b) => { S.sicht = b.dataset.s; zeigen(); scrollTo(0, 0); },
  monat: (b) => { S.monat = monatPlus(S.monat, +b.dataset.n); zeigen(); },
  beleg: (b) => belegBlatt(D.belege.find((x) => x.id === b.dataset.id)),
  belegWeg: async () => { const b = S.wahl.beleg; zu(); await sichern([["belege", "del", b.id]]); melde("Einkauf gelöscht", "Rückgängig", () => sichern([["belege", "put", b]])); },
  preis: (b) => preisBlatt(D.preise.find((x) => x.name === b.dataset.name)), allePreise: allePreiseBlatt,
  ausgabenFragen: () => kopieren(ausgabenAnfrage({ heute: tag(), belege: D.belege, jm: S.monat, vorher: monatPlus(S.monat, -1), budget: D.budget }), "Kopiert. Füge es in deinem Claude-Projekt ein."),
  budget: () => oeffne("Monatsbudget", `<form data-form="budget" class="stapel" style="gap:1rem"><p class="leise">Für Lebensmittel und Haushalt. Lass das Feld leer, wenn du kein Budget möchtest.</p><label class="feld">Betrag in Euro<input name="betrag" type="text" inputmode="decimal" autocomplete="off" value="${feldwert(D.budget)}"></label><p class="fehler" role="alert" hidden></p><button class="knopf">Speichern</button></form>`),
  ausgabeNeu: () => { const la = [...new Set([...(D.laeden?.laeden || []), ...D.belege.map((b) => b.laden)])]; oeffne("Ausgabe eintragen", `<form data-form="ausgabe" class="stapel" style="gap:1rem"><div class="gitter"><label class="feld">Betrag in Euro<input name="betrag" type="text" inputmode="decimal" autocomplete="off" required></label><label class="feld">Datum<input name="datum" type="date" value="${tag()}" max="${tag()}" required></label></div><label class="feld">Laden<input name="laden" maxlength="40" autocomplete="off" list="ladenliste" required></label><datalist id="ladenliste">${la.map((l) => `<option value="${esc(l)}">`).join("")}</datalist><label class="feld">Wofür (freiwillig)<input name="name" maxlength="100" autocomplete="off" placeholder="z. B. Bäcker, Wochenmarkt"></label><p class="fehler" role="alert" hidden></p><button class="knopf">Eintragen</button></form>`); },
  laeden: laedenBlatt, laden: (b) => b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true"),
  listeTeilen: teilenBlatt, kalender: kalenderBlatt,
  serverCode: () => serverCodeBlatt(), teilenPin: () => (D.besitzer ? pinBlatt() : serverCodeBlatt(pinBlatt)),
  teilenAus: async () => { zu(); await Teilen.beenden("liste"); D.listeTeil = null; zeigen(); melde("Die Liste wird nicht mehr geteilt"); },
  linkSenden: () => { const url = Teilen.listenLink(D.listeTeil); return senden({ title: "Einkaufsliste", url }, url); },
  textSenden: () => { const t = listeText(D.liste, tag()); return senden({ text: t }, t); },
  kalenderAn: async (b) => { if (!D.besitzer) return serverCodeBlatt(kalenderBlatt); b.disabled = true; try { D.kalender = await Teilen.starten("kalender", { plan: planFuerKalender() }); kalenderBlatt(); } catch (e) { if (e.name === "CodeFehlt") return codeAbgelaufen(); b.disabled = false; zu(); melde("Das Abo ließ sich nicht erstellen. Dafür brauchst du Internet."); } },
  kalenderAus: async () => { zu(); await Teilen.beenden("kalender"); D.kalender = null; zeigen(); melde("Kalender-Abo beendet. Entferne es auch in Apple Kalender."); },
  kalenderLink: () => { zu(); return kopieren(Teilen.kalenderLink(D.kalender), "Adresse kopiert"); },
  kalenderDatei: async () => {
    const f = new File([kalenderDatei(planFuerKalender().filter((p) => p.datum >= tag()))], "essensplan.ics", { type: "text/calendar" });
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch { /* abgebrochen */ } return; }
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(f), download: f.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  },
  rezept: (b) => { S.vonPlan = null; S.rezept = b.dataset.id; S.portionen = D.rezepte.find((r) => r.id === b.dataset.id).portionen; wechseln("rezept"); },
  portionen: (b) => { S.portionen = Math.min(50, Math.max(1, S.portionen + +b.dataset.n)); const y = scrollY; zeigen(); scrollTo(0, y); },
  kochen: () => kochModus(D.rezepte.find((r) => r.id === S.rezept), S.portionen),
  kochenWeg: async () => { await Kochen.verwerfen(); zeigen(); melde("Kochmodus beendet"); },
  weiterKochen: () => kochModus(D.rezepte.find((r) => r.id === Kochen.stand().id)),
  rezeptEintragen: () => { S.datum = tag(); S.mahlzeit = mahlzeitNachUhr(); rezeptPortionBlatt(D.rezepte.find((r) => r.id === S.rezept)); },
  anzahl: (b) => { $("#anzahl").value = feldwert(b.dataset.n); rezeptRechnen(); },
  rezeptKopieren: () => kopieren(rezeptFuerClaude(D.rezepte.find((r) => r.id === S.rezept)), "Kopiert. Füge es in Claude ein und schreib, was anders sein soll."),
  rezeptLoeschen: async () => { const r = D.rezepte.find((x) => x.id === S.rezept); await Kochen.verwerfen(r.id); S.vonPlan = null; S.tab = S.kueche = "rezepte"; await sichern([["rezepte", "del", r.id]]); scrollTo(0, 0); melde("Rezept gelöscht", "Rückgängig", () => sichern([["rezepte", "put", r]])); },
  einfuegen: async () => { let t; try { t = await navigator.clipboard.readText(); } catch { return oeffne("Antwort von Claude einfügen", `<textarea id="importtext2" aria-label="JSON von Claude" autocapitalize="off" autocorrect="off" spellcheck="false"></textarea><button class="knopf" data-tun="textPruefen2">Vorschau anzeigen</button>`); } vorschau(t); },
  textPruefen2: () => vorschau($("#importtext2").value),
  textPruefen: () => vorschau($("#importtext").value),
  uebernehmen, importZurueck,
  pushTest: async (b) => { b.disabled = true; try { const r = await Push.testen(); melde(r.ok ? "Gesendet. Die Mitteilung kommt gleich." : `Der Push-Dienst lehnt ab (${r.status}). Schalte die Mitteilung aus und wieder ein.`); } catch (e) { if (e.name === "CodeFehlt") return codeAbgelaufen(); melde("Keine Verbindung zum Server."); } b.disabled = false; },
  sicherung: async () => {
    const daten = await sicherungDaten();
    const f = new File([JSON.stringify(daten)], `kalorien-sicherung-${tag()}.json`, { type: "application/json" });
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch { /* abgebrochen */ } return; }
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(f), download: f.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  },
  wiederherstellenJa: async () => {
    const d = S.sicherung; zu();
    const eigene = (await DB.alle("kv")).filter((x) => NUR_GERAET.includes(x.k) && x.k !== "kochen" && !(x.k === "sicherung" && S.neueSicherung)); if (S.neueSicherung) eigene.push({ k: "sicherung", v: S.neueSicherung }); S.neueSicherung = null;
    await Kochen.verwerfen();
    await sichern([...DB.STORES.map((s) => [s, "leeren"]), ...DB.STORES.flatMap((s) => d[s].map((x) => [s, "put", x])), ...eigene.map((x) => ["kv", "put", x])]);
    melde("Sicherung wiederhergestellt");
  },
  trotzdem: () => { sessionStorage.setItem("browser", "1"); zeigen(); },
};
const codeAbgelaufen = async () => { await laden(); zeigen(); return serverCodeBlatt(); };
function datumGewaehlt(el, mhd) {
  const z = el.closest(".datumzeile"); if (!z) return el.closest("#gebucht") && letztesDatum(mhd);
  const e = S.datumFuer[+z.dataset.i]; e.mhd = e.mhd === mhd ? "" : mhd; const alt = $(".datumwahl", z).scrollLeft; $(".dl", z).innerHTML = datumLeiste(tag(), "", e.mhd); $(".datumwahl", z).scrollLeft = alt;
}
document.addEventListener("click", (e) => {
  const mw = e.target.closest("[data-mhd]"); if (mw) return datumGewaehlt(mw, mw.dataset.mhd);
  const aw = e.target.closest("[data-artikelweg]"); if (aw) return listeAendern(aw.dataset.artikelweg, { weg: true });
  const vb = e.target.closest("[data-vorratbuchen]"); if (vb) return vorratBuchen(D.vorrat.find((x) => x.id === vb.dataset.vorratbuchen), +vb.dataset.d);
  const vk = e.target.closest("[data-vorratkaufen]"); if (vk) return vorratKaufen(D.vorrat.find((x) => x.id === vk.dataset.vorratkaufen));
  const vz = e.target.closest("[data-vorrat]"); if (vz) { const x = D.vorrat.find((y) => y.id === vz.dataset.vorrat); return x.rest ? restBlatt(x) : vorratBlatt(x); }
  const te = e.target.closest("[data-termin]"); if (te) return terminBlatt(te.dataset.termin);
  if (e.target.closest("[data-einraeumen]")) return einraeumenJetzt();
  if (e.target.closest("[data-fertigweg]")) return sichern(D.liste.filter((x) => x.ok && !x.weg).map((x) => ["liste", "put", { ...x, weg: true, t: Date.now() }]));
  const b = e.target.closest("[data-tun]");
  if (b && !b.disabled) Promise.resolve(TUN[b.dataset.tun](b)).catch((f) => { if (f.name === "CodeFehlt") return codeAbgelaufen(); console.error(f); melde("Das hat nicht geklappt. Versuch es nochmals."); });
  else if (e.target === blatt) zu();
});
document.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.matches?.("rect[data-tun]")) { e.preventDefault(); TUN[e.target.dataset.tun](e.target); } });

const zeigFehler = (f, t) => { const p = $(".fehler", f); p.textContent = t; p.hidden = false; p.scrollIntoView({ block: "nearest" }); };
const FORM = {
  umlagern: async (f) => { const n = eingabe($("#nkUm").value); if (!(n > 0)) return zeigFehler(f, "Gib mindestens eine Portion an."); await umlagern(S.wahl.rest, n); },
  nachKochen: nachKochenSpeichern,
  termin: async (f, d) => { const l = [...f.querySelectorAll("[name=a]:checked")].map((x) => D.liste.find((y) => y.id === x.value)).filter(Boolean); zu(); if (!l.length) return; await sichern(l.map((x) => ["liste", "put", { ...x, am: d.datum || "", t: Date.now() }])); melde("Verschoben", "Rückgängig", () => sichern(l.map((x) => ["liste", "put", { ...x, t: Date.now() }]))); },
  budget: async (f, d) => { const v = d.betrag.trim() ? eingabe(d.betrag) : null; if (v !== null && !(v > 0 && v <= 100000)) return zeigFehler(f, "Gib einen Betrag über 0 ein."); D.budget = v; await DB.kvSetzen("budget", v); zu(); zeigen(); melde(v ? "Budget gespeichert" : "Budget entfernt"); },
  ausgabe: async (f, d) => {
    const v = eingabe(d.betrag); if (!(v > 0 && v <= 20000)) return zeigFehler(f, "Gib einen Betrag über 0 ein.");
    const b = belegSauber({ id: neueId(), datum: d.datum, laden: d.laden, posten: [{ name: d.name.trim() || "Einkauf", preis: v }], t: Date.now() }); if (!b) return zeigFehler(f, "Prüfe Datum und Laden.");
    zu(); S.monat = b.datum.slice(0, 7); await sichern([["belege", "put", b]]); melde(`${euro(v)} eingetragen`);
  },
  vorlage: async (f, d) => {
    const alt = S.wahl.vorlage, name = d.name.trim(); if (!name) return;
    const l = alt ? alt.eintraege.filter((_, i) => f.elements["p" + i].checked) : S.wahl.posten.map(OHNE);
    if (!l.length) return zeigFehler(f, "Lass mindestens ein Lebensmittel übrig oder lösche den Favoriten.");
    const gleich = D.vorlagen.find((v) => v.id !== alt?.id && v.name.toLowerCase() === name.toLowerCase());
    zu(); await sichern([["vorlagen", "put", { id: alt?.id || gleich?.id || neueId(), name, eintraege: l, mal: alt?.mal || gleich?.mal || 0, t: Date.now() }], ...(alt && gleich ? [["vorlagen", "del", gleich.id]] : [])]); melde(`${name} gespeichert`);
  },
  tresor: async (f, d) => {
    if (d.p1.length < 10) return zeigFehler(f, "Das Passwort braucht mindestens 10 Zeichen.");
    if (d.p1 !== d.p2) return zeigFehler(f, "Die beiden Passwörter sind nicht gleich.");
    const b = $(".knopf", f); b.disabled = true; b.textContent = "Wird gesichert …";
    const z = { quelle: Tresor.zufallHex(8), salz: Tresor.zufallHex(16), runden: Tresor.RUNDEN };
    try { z.key = await Tresor.schluesselAus(d.p1, z.salz); D.sicherung = z; await DB.kvSetzen("sicherung", z); if (!(await autoSichern(true))) throw new Error("offline"); zu(); zeigen(); melde("Eingeschaltet und gesichert"); }
    catch (e) { await DB.kvSetzen("sicherung", null); D.sicherung = null; if (e.name === "CodeFehlt") return serverCodeBlatt(tresorBlatt); b.disabled = false; b.textContent = "Einschalten und sichern"; zeigFehler(f, "Das hat nicht geklappt. Du brauchst dafür Internet."); }
  },
  lesen: async (f) => { const b = $(".knopf", f); b.disabled = true; try { await leseSenden({ daten: await versiegeln(JSON.stringify(leseAntwort()), S.lesen.p.lesen.pub) }, "Freigegeben. Sag Claude im Chat Bescheid."); } finally { b.disabled = false; } },
  tresorOeffnen: async (f, d) => {
    const st = S.wahl.stand, b = $(".knopf", f); b.disabled = true; b.textContent = "Wird geöffnet …"; const neu = (t) => { b.disabled = false; b.textContent = "Öffnen"; zeigFehler(f, t); };
    let buf; try { buf = await Tresor.holen(st.id); } catch (e) { if (e.name === "CodeFehlt") return codeAbgelaufen(); return neu("Die Sicherung lässt sich nicht laden. Prüfe deine Internetverbindung."); }
    let daten, key; try { key = await Tresor.schluesselAus(d.p1, st.salz, st.runden); daten = await Tresor.entpacken(buf, key); } catch { return neu("Dieses Passwort passt nicht zur Sicherung."); }
    // Auf einem neuen Gerät läuft die Sicherung mit demselben Passwort weiter
    S.neueSicherung = D.sicherung ? null : { quelle: st.quelle, salz: st.salz, runden: st.runden, key, zuletzt: st.zeit };
    sicherungAnbieten(daten);
  },
  vorratNeu: async (f, d) => {
    const { name, ...m } = vorratLesen(d.name); if (!name) return;
    const da = D.vorrat.find((x) => !x.weg && x.name.toLowerCase() === name.toLowerCase());
    await sichern(da ? vorratAenderung(da, m.n) : [["vorrat", "put", vorratArtikel({ id: neueId(), name, ...m, t: Date.now() })]]); $("[data-form=vorratNeu] input")?.focus();
  },
  vorrat: async (f, d) => {
    const alt = S.wahl.vorrat, pk = d.packung.trim() ? eingabe(d.packung) : null, ch = [...f.querySelectorAll(".charge")].map((z) => ({ n: eingabe($("input[inputmode]", z).value || "0"), mhd: $("input[type=date]", z).value }));
    if (!d.name.trim() || ch.some((c) => !(c.n >= 0 && c.n <= 999)) || (pk !== null && !(pk > 0))) return zeigFehler(f, "Prüfe Name, Anzahl und Inhalt.");
    let x = vorratArtikel(mitChargen({ ...alt, name: d.name, packung: pk, einheit: d.einheit, min: eingabe(d.min) || 0, laden: d.laden || "", code: alt.code, kategorie: d.kategorie }, ch)); const n = x.n;
    if (n < alt.n) x = { ...x, v: [...(alt.v || []), tag()] };
    const scan = S.wahl.danach; zu(); await sichern([["vorrat", "put", x], ...(n < alt.n ? unterMindest(x) : [])]); if (scan) scannen(scan); else melde("Gespeichert");
  },
  serverCode: async (f, d) => {
    if (S.codeNeu && d.code.length < 8) return zeigFehler(f, "Der Code braucht mindestens 8 Zeichen.");
    if (S.codeNeu && d.code !== d.code2) return zeigFehler(f, "Die beiden Codes sind nicht gleich.");
    const b = $(".knopf", f); b.disabled = true;
    try { await Server.anmelden(d.code, S.codeNeu); }
    catch (e) {
      b.disabled = false;
      if (e.status === 409) return serverCodeBlatt(S.danach);
      return zeigFehler(f, e.status === 403 ? `Dieser Code stimmt nicht. Noch ${e.daten.uebrig} ${e.daten.uebrig === 1 ? "Versuch" : "Versuche"}.` : e.status === 429 ? `Zu viele falsche Versuche. Versuch es in ${e.daten.minuten} Minuten nochmals.` : "Keine Verbindung zum Server. Versuch es nochmals.");
    }
    await laden(); zeigen(); Push.vorbereiten().catch(() => {}); Push.auffrischen(true).catch(() => {}); planSync();
    const leer = !D.eintraege.length && !S.codeNeu && (await Tresor.staende().catch(() => [])).length;
    if (S.danach) S.danach(); else if (leer) return tresorListe(true); else { zu(); melde("Dein Server ist geschützt"); }
  },
  pin: async (f, d) => {
    const pin = d.pin.trim();
    if (!/^\d{4,8}$/.test(pin)) return zeigFehler(f, "Die PIN braucht 4 bis 8 Ziffern.");
    if (/^(\d)\1+$/.test(pin) || "0123456789".includes(pin) || "9876543210".includes(pin)) return zeigFehler(f, "Diese PIN ist zu leicht zu erraten. Nimm keine gleichen oder aufeinanderfolgenden Ziffern.");
    const b = $(".knopf", f); b.disabled = true;
    try { D.listeTeil = await Teilen.starten("liste", { items: D.liste, vorrat: D.vorrat, pin }); zeigen(); teilenBlatt(); }
    catch (e) { if (e.name === "CodeFehlt") return codeAbgelaufen(); b.disabled = false; zeigFehler(f, "Das hat nicht geklappt. Du brauchst dafür Internet."); }
  },
  artikel: async (f, d) => { const name = d.name.trim(); if (!name) return; await sichern(mergen([{ id: neueId(), name, laden: (S.laden = d.laden || ""), t: Date.now() }], []).map((x) => ["liste", "put", x])); $("[data-form=artikel] input").focus(); },
  laeden: async (f, d) => {
    const l = [...f.querySelectorAll("[data-tun=laden][aria-pressed=true]")].map((b) => b.textContent); if (d.weiterer.trim()) l.push(d.weiterer.trim());
    zu(); await sichern([["kv", "put", { k: "laeden", v: { laeden: [...new Set(l)].slice(0, 8), plz: d.plz.replace(/\D/g, "") } }]]); melde("Lieblingsläden gespeichert");
  },
  rezeptPortion: async () => {
    const n = eingabe($("#anzahl").value); if (!(n > 0 && n <= 20)) return;
    const { r, eintrag: a } = S.wahl; zu();
    await sichern([["eintraege", "put", { ...rezeptEintrag(r, n), id: a?.id || neueId(), datum: a?.datum || S.datum, mahlzeit: S.mahlzeit, erstellt: a?.erstellt || Date.now() }]]);
    const rest = !a && S.restVon && D.vorrat.find((x) => x.id === S.restVon); S.restVon = null;
    if (rest) return restAb(rest, n);
    melde(`${r.name} ${a ? "gespeichert" : "eingetragen"}`);
  },
  portion: async (f) => {
    const g = eingabe($("#menge").value), n = eingabe($("#stueck").value);
    if (!(n > 0 && n <= 99)) return zeigFehler(f, "Gib eine Anzahl zwischen 0,5 und 99 ein.");
    if (!(g > 0 && g * n <= 10000)) return zeigFehler(f, "Prüfe die Größe. Insgesamt sind höchstens 10.000 möglich.");
    const { l, eintrag } = S.wahl, e = neuerEintrag(l, g, n, eintrag); e.mahlzeit = S.mahlzeit;
    zu(); const ae = [["eintraege", "put", e]];
    if (l.quelle === "off") ae.push(["produkte", "put", l]);
    const ab = f.elements.abzug, vx = ab && D.vorrat.find((x) => x.id === ab.value);
    if (ab) await DB.kvSetzen("vorratAbzug", ab.checked);
    if (ab?.checked && vx) ae.push(...vorratAenderung(vx, -(g * n) / (vx.packung || l.packung)));
    await sichern(ae); melde(`${l.name}: ${n0(e.kcal)} kcal ${eintrag && !eintrag.offen ? "gespeichert" : "eingetragen"}`);
  },
  selbst: async (f, d) => {
    const kcal = eingabe(d.kcal), w = (k) => { const x = eingabe(d[k]); return Number.isFinite(x) && x >= 0 ? x : 0; };
    if (!d.name.trim() || !(kcal >= 0 && kcal <= 10000)) return zeigFehler(f, "Gib einen Namen und Kalorien zwischen 0 und 10.000 ein.");
    const a = S.wahl.eintrag; zu();
    await sichern([["eintraege", "put", { id: a?.id || neueId(), datum: a?.datum || S.datum, mahlzeit: S.mahlzeit, name: d.name.trim(), menge: d.menge.trim(), kcal: Math.round(kcal), eiweiss: w("eiweiss"), kohlenhydrate: w("kohlenhydrate"), fett: w("fett"), ...(d.alkohol.trim() ? { alkohol: Math.min(500, w("alkohol")) } : {}), ...(d.zucker.trim() ? { zucker: w("zucker") } : {}), erstellt: a?.erstellt || Date.now(), quelle: a?.quelle }]]);
    const rest = !a && S.restVon && D.vorrat.find((x) => x.id === S.restVon); S.restVon = null; if (rest) return restAb(rest, 1);
    melde(a ? "Gespeichert" : `${d.name.trim()} eingetragen`);
  },
  produkt: async (f, d) => {
    const kcal = eingabe(d.kcal), w = (k) => { const x = eingabe(d[k]); return Number.isFinite(x) && x >= 0 && x <= 100 ? x : 0; };
    if (!d.name.trim() || !(kcal >= 0 && kcal <= 950)) return zeigFehler(f, "Prüfe Name und Kalorien. Pro 100 g sind höchstens 950 kcal möglich.");
    const { code, eintrag } = S.wahl, po = eingabe(d.portion);
    const l = { code, name: d.name.trim(), marke: "", kcal: Math.round(kcal), eiweiss: w("eiweiss"), kohlenhydrate: w("kohlenhydrate"), fett: w("fett"), ...(d.zucker.trim() ? { zucker: w("zucker") } : {}), portion: po > 0 && po <= 3000 ? po : null, packung: null, einheit: "g", quelle: "eigen" };
    await DB.schreiben([["produkte", "put", l]]); D.produkte = [...D.produkte.filter((p) => p.code !== code), l]; portionBlatt(l, eintrag);
  },
  nummer: (f, d) => { const c = d.code.replace(/\D/g, ""); if (!pruefziffer(c)) return zeigFehler(f, "Diese Nummer stimmt nicht. Tippe alle 8 oder 13 Ziffern ab."); return gescannt(normal(c)); },
  gewicht: async (f, d) => {
    const w = {};
    for (const [k, n, e, min, max] of MASSE) {
      const roh = d[k === "gewicht" ? "kg" : k].trim(); if (!roh) continue;
      const v = eingabe(roh); if (!massOk(k, v)) return zeigFehler(f, `${n}: Gib einen Wert zwischen ${min} und ${max} ${e} ein.`);
      w[k] = Math.round(v * 10) / 10;
    }
    const t = { ...tagDaten(S.datum), gewicht: w.gewicht ?? null }, k = koerperSauber(w); delete t.koerper;
    if (Object.keys(k).length) t.koerper = k;
    zu(); await sichern([["tage", "put", t]]); melde("Körperwerte gespeichert");
  },
  ziele: async (f, d) => {
    const z = {}; for (const [k, max] of [["kcal", 8000], ["eiweiss", 500], ["kohlenhydrate", 1200], ["fett", 400], ["wasser_ml", 8000]]) { const v = eingabe(d[k]); if (!(v > 0 && v <= max)) return zeigFehler(f, "Bitte prüfe die Werte. Ein Feld ist leer oder unplausibel."); z[k] = Math.round(v); }
    if (z.kcal < KCAL_MIN) return zeigFehler(f, `Die App nimmt keine Ziele unter ${n0(KCAL_MIN)} kcal an. Sprich mit einer Ärztin oder einem Arzt, wenn du weniger essen sollst.`);
    const g = eingabe(d.gewicht_kg); z.gewicht_kg = g >= 20 && g <= 400 ? g : null;
    await sichern([["kv", "put", { k: "ziele", v: zieleSetzen(z) }]]); melde("Ziele gespeichert");
  },
};
document.addEventListener("submit", (e) => {
  e.preventDefault(); const f = e.target;
  Promise.resolve(FORM[f.dataset.form](f, Object.fromEntries(new FormData(f)))).catch((x) => { console.error(x); melde("Speichern hat nicht geklappt. Versuch es nochmals."); });
});

const AENDERN = {
  lesewahl: (el) => { if (el.checked) S.lesen.an.add(el.value); else S.lesen.an.delete(el.value); leseVorschau(); },
  postMelden: async (el) => {
    if (el.checked && !D.push?.aktiv) { el.checked = false; zu(); wechseln("mehr"); return melde("Schalte zuerst hier „Mitteilung senden“ ein."); }
    D.briefkasten = { ...D.briefkasten, melden: el.checked }; await DB.kvSetzen("briefkasten", D.briefkasten); postHolen();
  },
  push: async (el) => {
    const an = el.checked;
    if (an && !D.besitzer) { el.checked = false; return serverCodeBlatt(() => { zu(); zeigen(); melde("Angemeldet. Schalte jetzt die Mitteilung ein."); }); }
    el.disabled = true;
    try { if (an) await Push.aktivieren($("#pushZeit").value || "20:30"); else await Push.deaktivieren(); D.push = await DB.kv("push"); postHolen(); zeigen(); melde(an ? `Zusammenfassung kommt täglich um ${D.push.zeit}` : "Mitteilung ausgeschaltet"); }
    catch (f) { el.checked = !an; el.disabled = false; if (f.name === "CodeFehlt") return codeAbgelaufen(); melde(/erlaubt/.test(f.message) ? f.message : navigator.onLine ? `Einschalten hat nicht geklappt: ${f.message}` : "Dafür brauchst du kurz Internet."); }
  },
  pushZeit: async (el) => { if (!D.push?.aktiv || !el.value) return; try { await Push.aktivieren(el.value); D.push = await DB.kv("push"); melde(`Zusammenfassung kommt täglich um ${el.value}`); } catch { el.value = D.push.zeit; melde("Uhrzeit nicht gespeichert. Dafür brauchst du kurz Internet."); } },
  foto: async (el) => {
    const f = el.files[0]; if (!f) return; $("#kstatus").textContent = "Foto wird gelesen …";
    const c = await ausBild(f).catch(() => null);
    if (c) return gescannt(c); if ($("#kstatus")) $("#kstatus").textContent = "Auf dem Foto ist kein Barcode lesbar. Versuch es näher und ohne Schatten."; el.value = "";
  },
  wiederherstellen: async (el) => {
    let d; try { d = JSON.parse(await el.files[0].text()); } catch { /* unten behandelt */ } el.value = "";
    sicherungAnbieten(d);
  },
};
document.addEventListener("change", (e) => { if (e.target.matches?.("[data-mhdfeld]")) return e.target.value && datumGewaehlt(e.target, e.target.value); if (e.target.dataset?.artikel) return listeAendern(e.target.dataset.artikel, { ok: e.target.checked }); const a = e.target.dataset?.aendern; if (a) AENDERN[a](e.target); });

/* ---------- Start ---------- */
function installHinweis() {
  tabs.hidden = true;
  ansicht.innerHTML = `<header class="kopf schlicht"><h1>Kalorien auf den Home-Bildschirm legen</h1></header><div class="etikett" style="padding-bottom:1rem"><ol class="schritte"><li>Tippe in Safari auf Teilen. Je nach iOS-Version liegt es hinter den drei Punkten.</li><li>Wähle „Zum Home-Bildschirm“.</li><li>Lass „Als Web-App öffnen“ eingeschaltet und tippe auf „Hinzufügen“.</li><li>Öffne die App ab jetzt über das neue Symbol.</li></ol></div><p class="leise" style="margin:1rem 0">Erst dann funktionieren Mitteilungen, und deine Daten bleiben dauerhaft gespeichert. Einträge aus Safari erscheinen nicht in der installierten App.</p><button class="knopf text" data-tun="trotzdem">Nur im Browser ausprobieren</button>`;
}
function aufwachen() {
  const h = tag();
  if (h !== S.heute) { if (S.datum === S.heute) S.datum = h; S.heute = h; if (!blatt.open && !kamera.open && !$("#kochen").open) zeigen(); }
  nachladen().then(zuckerErgaenzen).catch(() => {}); listeSync(); autoSichern(); postHolen(); DB.kv("kalenderOffen").then((o) => o && planSync()); Push.auffrischen().catch(() => {});
}
async function start() {
  if ("switch" in HTMLInputElement.prototype) document.documentElement.classList.add("nativ"); // echter iPhone-Schalter
  await DB.oeffnen(); await laden(); await Kochen.wiederherstellen();
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent), app = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
  const wunsch = new URLSearchParams(location.search).get("ansicht");
  if (wunsch) history.replaceState(null, "", "/");
  if (ios && !app && !sessionStorage.getItem("browser")) installHinweis(); else zeigen();
  if (wunsch === "post") S.postGewuenscht = true;
  if (wunsch === "kochen" && weiterKochen()) TUN.weiterKochen();
  for (const [k, l] of [["liste", D.liste], ["vorrat", D.vorrat]]) { const altes = l.filter((x) => x.weg && x.t < Date.now() - 30 * 86400000); if (altes.length) DB.schreiben(altes.map((x) => [k, "del", x.id])); }
  const mitTag = D.liste.flatMap((x) => tageAusText(x, tag(), neueId) || []); if (mitTag.length) await sichern(mitTag.map((x) => ["liste", "put", { ...x, t: Date.now() }]));
  zusammenfassungAblegen();
  navigator.storage?.persist?.().catch(() => {});
  if ("serviceWorker" in navigator) {
    const hatte = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => hatte && melde("Neue Version ist bereit", "Neu laden", () => location.reload()));
    navigator.serviceWorker.addEventListener("message", (e) => { if (e.data?.typ === "post") { S.postGewuenscht = true; zu(); if (D.post.length) { S.postGewuenscht = false; postOeffnen(); } else postHolen(); } if (e.data?.typ === "kochen" && !$("#kochen").open && weiterKochen()) { zu(); TUN.weiterKochen(); } if (e.data?.typ === "heute") { S.datum = tag(); zu(); wechseln("heute"); } });
    const reg = await navigator.serviceWorker.register("/sw.js").catch(() => null);
    document.addEventListener("visibilitychange", () => { if (document.hidden) { if (kamera.open) kameraZu(); } else { reg?.update().catch(() => {}); aufwachen(); } });
  }
  addEventListener("online", aufwachen);
  setInterval(() => { if (!document.hidden) postHolen(); }, 15000);
  aufwachen();
}
start().catch((e) => { console.error(e); ansicht.innerHTML = '<h1>Die App kann nicht speichern</h1><p style="margin-top:.75rem">Der Speicher ist blockiert. Schalte den privaten Modus aus und öffne die App erneut.</p>'; });
