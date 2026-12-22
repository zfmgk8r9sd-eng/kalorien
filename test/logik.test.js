import test from "node:test";
import assert from "node:assert/strict";
import { ausOFF, exportFuerClaude, fingerabdruck, importPruefen, jsonFinden, PROJEKTANWEISUNG, zieleAm, zusammenfassung } from "../public/js/logik.js";
import { naechsterTermin } from "../src/zeit.js";

const H = "2026-12-22";
test("Beispiel aus der Projektanweisung lässt sich importieren", () => {
  const r = importPruefen(PROJEKTANWEISUNG, new Set(["id-eines-eintrags"]), "2026-01-31");
  assert.deepEqual(r.fehler, []); assert.deepEqual(r.hinweise, []);
  assert.equal(r.plan.eintraege[0].kcal, 720); assert.equal(r.plan.ziele.kcal, 2100); assert.equal(r.plan.loeschen.length, 1);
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
