import test from "node:test";
import assert from "node:assert/strict";
import { zutatenAusPlan, einkaufAnfrage, ausOFF, exportFuerClaude, fingerabdruck, importPruefen, jsonFinden, PROJEKTANWEISUNG, zieleAm, zusammenfassung } from "../public/js/logik.js";
import { ampelErreichen, ampelKcal, ampelLebensmittel } from "../public/js/ampel.js";
import { mengeText, rezeptEintrag, rezeptFuerClaude, schrittTeile, uhrText } from "../public/js/rezept.js";
import { kalender } from "../public/js/ics.js";
import { gruppen, listeHtml, mergen } from "../public/js/liste.js";
import { naechsterTermin } from "../src/zeit.js";

const H = "2026-12-22";
test("Beispiel aus der Projektanweisung lässt sich importieren", () => {
  const r = importPruefen(PROJEKTANWEISUNG, new Set(["id-eines-eintrags"]), "2026-01-31");
  assert.deepEqual(r.fehler, []); assert.deepEqual(r.hinweise, []);
  assert.equal(r.plan.eintraege[0].kcal, 720); assert.equal(r.plan.ziele.kcal, 2100); assert.equal(r.plan.loeschen.length, 1);
  const z = r.plan.rezepte[0]; assert.equal(z.schritte[1].timer, 900); assert.equal(z.zutaten.length, 4); assert.equal(z.naehr.kcal, 410);
  assert.equal(r.plan.essensplan[0].naehr.kcal, 410); assert.equal(r.plan.einkauf[0].preis, 1.95); assert.equal(r.plan.einkauf[0].bis, "2026-02-09");
});
test("Text rundherum, typografische Anführungszeichen, Komma am Ende", () => {
  assert.equal(importPruefen('Klar! {"eintraege":[{"name":"Apfel","kcal":"95,4"}]} Guten Appetit', new Set(), H).plan.eintraege[0].kcal, 95);
  assert.equal(jsonFinden("{“ziele”:{“kcal”:2000,},}").ziele.kcal, 2000);
});
test("Unsinn wird abgelehnt", () => {
  assert.equal(importPruefen("hallo", new Set(), H).ok, false);
  assert.equal(importPruefen('{"foo":1}', new Set(), H).ok, false);
  const r = importPruefen('{"eintraege":[{"name":"X","kcal":-5},{"name":"Y","kcal":10,"datum":"2026-02-31"}],"loeschen":["zz"]}', new Set(), H);
  assert.equal(r.ok, false); assert.equal(r.fehler.length, 3);
});
test("Zu tiefes Kalorienziel wird nicht übernommen, der Rest schon", () => {
  const r = importPruefen('{"ziele":{"kcal":900,"eiweiss":120}}', new Set(), H);
  assert.equal(r.plan.ziele.kcal, undefined); assert.equal(r.plan.ziele.eiweiss, 120); assert.equal(r.fehler.length, 1);
});
test("Fingerabdruck erkennt doppelten Import trotz neuer ids", () => {
  const t = '{"eintraege":[{"name":"Apfel","kcal":95,"datum":"2026-12-22"}]}';
  assert.equal(fingerabdruck(importPruefen(t, new Set(), H).plan), fingerabdruck(importPruefen(t, new Set(), H).plan));
});
test("Ziele gelten ab Datum", () => {
  const l = [{ ab: "2026-12-10", kcal: 2100 }, { ab: "2026-12-01", kcal: 1900 }];
  assert.equal(zieleAm(l, "2026-12-05").kcal, 1900); assert.equal(zieleAm(l, H).kcal, 2100); assert.equal(zieleAm(l, "2026-01-01").kcal, 1900); assert.equal(zieleAm([], H).kcal, 2000);
});
test("Export ist gültiges JSON und liefert ids", () => {
  const t = exportFuerClaude({ tage: 7, heute: H, eintraege: [{ id: "a1", datum: H, mahlzeit: "snack", name: "Apfel", kcal: 95 }], tagesdaten: [{ datum: H, wasser: 500, gewicht: 80 }], ziele: [], notiz: null });
  const o = jsonFinden(t); assert.equal(o.tage[0].eintraege[0].id, "a1"); assert.equal(o.heute_uebrig.kcal, 1905);
});
test("Open Food Facts: Umrechnung, fehlende Werte, ml", () => {
  assert.equal(ausOFF({ product_name: "X", nutriments: {} }), null);
  const p = ausOFF({ product_name: "Rivella", brands: "Rivella", quantity: "50 cl", product_quantity: "500", nutriments: { energy_100g: 155 } }, "76");
  assert.equal(p.kcal, 37); assert.equal(p.einheit, "ml"); assert.equal(p.marke, "");
});
test("Zusammenfassung über und unter Ziel", () => {
  const z = zieleAm([], H);
  assert.match(zusammenfassung([{ kcal: 1500 }], null, z).text, /500 kcal übrig/);
  assert.match(zusammenfassung([{ kcal: 2300 }], null, z).text, /300 kcal über/);
  assert.match(zusammenfassung([], null, z).titel, /nichts eingetragen/);
});
test("Push-Uhrzeit stimmt im Winter, im Sommer und bei der Zeitumstellung", () => {
  const f = (iso, t = "20:30") => new Date(naechsterTermin(Date.parse(iso), t, "Europe/Zurich")).toISOString();
  assert.equal(f("2026-12-22T18:36:00Z"), "2026-12-22T19:30:00.000Z");
  assert.equal(f("2026-12-22T19:30:00Z"), "2026-12-23T19:30:00.000Z");
  assert.equal(f("2027-07-01T10:00:00Z"), "2027-07-01T18:30:00.000Z");
  assert.equal(f("2027-03-27T20:00:00Z"), "2027-03-28T18:30:00.000Z");
  assert.equal(f("2027-10-30T19:00:00Z"), "2027-10-31T19:30:00.000Z");
});

test("Rezept: Mengen, Platzhalter, Umrechnung und Rückweg zu Claude", () => {
  assert.equal(mengeText(300 * 1.5, "g"), "450 g"); assert.equal(mengeText(1600, "ml"), "1.6 l"); assert.equal(mengeText(0.5, "TL"), "½ TL");
  assert.equal(mengeText(1.5, ""), "1½"); assert.equal(mengeText(2.98, ""), "3"); assert.equal(mengeText(0.05, "TL"), "¼ TL"); assert.equal(mengeText(null, ""), "");
  const r = importPruefen(PROJEKTANWEISUNG, new Set(["id-eines-eintrags"]), H).plan.rezepte[0];
  assert.equal(schrittTeile(r, r.schritte[0], 2).map((t) => t.zutat || t.text).join(""), "2 EL Olivenöl erhitzen. 600 g Rüebli, in Scheiben darin unter Rühren andünsten.");
  const z = importPruefen(rezeptFuerClaude(r), new Set(), H); assert.deepEqual(z.fehler, []); assert.deepEqual({ ...z.plan.rezepte[0], id: 0 }, { ...r, id: 0 });
  assert.equal(rezeptEintrag(r, 1.5).kcal, 615); assert.equal(rezeptEintrag(r, 1.5).menge, "1½ Portionen"); assert.equal(uhrText(3725000), "1:02:05"); assert.equal(uhrText(65000), "1:05");
});
test("Rezept: unvollständig oder unbekannte Zutat", () => {
  assert.equal(importPruefen('{"rezepte":[{"name":"X"}]}', new Set(), H).ok, false);
  const r = importPruefen('{"rezepte":[{"name":"X","zutaten":["Salz"],"schritte":["Mit {z9} würzen."]}]}', new Set(), H);
  assert.equal(r.plan.rezepte[0].schritte[0].text, "Mit würzen."); assert.equal(r.hinweise.length, 2);
});
test("Ampel: zu viel, zu wenig, Tagesverlauf, Lebensmittel", () => {
  const k = (i, f) => ampelKcal(i, 2000, f).stufe;
  assert.deepEqual([k(500, false), k(500, true), k(1900, true), k(2150, true), k(2300, true)], ["gruen", "gelb", "gruen", "gelb", "rot"]);
  assert.equal(ampelErreichen(20, 100, false).stufe, "gelb"); assert.equal(ampelErreichen(20, 100, true).stufe, "rot");
  assert.equal(ampelLebensmittel({ kcal: 52, einheit: "g" }).stufe, "gruen"); assert.equal(ampelLebensmittel({ kcal: 42, einheit: "ml" }), null);
});

test("Einkaufsliste: neuere Änderung gewinnt, Löschen bleibt, falsche Uhr und Schadcode sind harmlos", () => {
  const j = 1e12, a = { id: "aaaa", name: "Brot", t: 100 };
  assert.equal(mergen([{ ...a, ok: true, t: 200 }], [a], j)[0].ok, true); assert.equal(mergen([a], [{ ...a, ok: true, t: 200 }], j)[0].ok, true);
  assert.equal(gruppen(mergen([{ ...a, weg: true, t: j - 5 }], [a], j)).length, 0); assert.equal(mergen([{ ...a, t: j * 5 }], [], j)[0].t, j);
  const x = mergen([{ id: "bbbb", name: "<img src=x>", quelle: "javascript:alert(1)", aktion: "2 für 1", bis: "2026-12-20", t: 5 }], [], 10); assert.equal(x[0].quelle, ""); const h = listeHtml(x, "2026-12-22"); assert.ok(!h.includes("<img")); assert.match(h, /abgelaufen/);
});
test("Zutaten aus dem Plan werden umgerechnet und zusammengezählt, Reste nicht", () => {
  const r = importPruefen(PROJEKTANWEISUNG, new Set(["id-eines-eintrags"]), H).plan.rezepte, p = (d, n) => ({ datum: d, name: r[0].name, rezept: "", portionen: n });
  const z = zutatenAusPlan([p("2026-12-23", 2), p("2026-12-24", 4), p("2026-12-25", 0), p("2027-02-01", 2)], r, H, "2026-12-28");
  assert.equal(z.mahlzeiten, 2); assert.equal(z.zutaten.find((x) => x.name === "rote Linsen").menge, "450 g");
  assert.match(einkaufAnfrage({ heute: H, plan: [p("2026-12-23", 2)], rezepte: r, liste: [], laeden: { laeden: ["Coop"] } }), /Coop/);
});
test("Kalender: Zeiten, Sonderzeichen, Zeilenlänge", () => {
  const k = kalender([{ id: "abcd", datum: "2026-12-24", mahlzeit: "abend", zeit: null, name: "Fondue; mit Brot, Birnen und einem sehr langen Namen für Grösse und Übung im Umbrechen", portionen: 2, kcal: 900, notiz: "a\nb" }], new Date("2026-12-22T18:00:00Z"));
  assert.match(k, /DTSTART:20261224T183000\r\n/); assert.match(k, /DTSTAMP:20261222T180000Z/); assert.match(k, /Fondue\\; mit Brot\\,/); for (const z of k.split("\r\n")) assert.ok(Buffer.byteLength(z) <= 75);
});
