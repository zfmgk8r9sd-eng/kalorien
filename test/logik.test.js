import test from "node:test";
import assert from "node:assert/strict";
import { NUR_GERAET, sicherungPruefen, zutatenAusPlan, einkaufAnfrage, ausOFF, exportFuerClaude, fingerabdruck, importPruefen, jsonFinden, PROJEKTANWEISUNG, zieleAm, zusammenfassung } from "../public/js/logik.js";
import { ampelErreichen, ampelKcal, ampelLebensmittel } from "../public/js/ampel.js";
import { mengeText, rezeptEintrag, rezeptFuerClaude, schrittTeile, uhrText } from "../public/js/rezept.js";
import { kalender } from "../public/js/ics.js";
import { gruppen, kategorien, listeHtml, listeText, mergen } from "../public/js/liste.js";
import { eingabe, zahl } from "../public/js/util.js";
import * as T from "../public/js/tresor.js";
import { behalten } from "../src/behalten.js";
import { einwurfPruefen, uebersicht, WERKZEUG } from "../src/briefkasten.js";
import { neuesPaar, oeffnen, versiegeln } from "../public/js/siegel.js";
import * as V from "../public/js/vorrat.js";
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
  const f = (iso, t = "20:30") => new Date(naechsterTermin(Date.parse(iso), t, "Europe/Berlin")).toISOString();
  assert.equal(f("2026-12-22T18:36:00Z"), "2026-12-22T19:30:00.000Z");
  assert.equal(f("2026-12-22T19:30:00Z"), "2026-12-23T19:30:00.000Z");
  assert.equal(f("2027-07-01T10:00:00Z"), "2027-07-01T18:30:00.000Z");
  assert.equal(f("2027-03-27T20:00:00Z"), "2027-03-28T18:30:00.000Z");
  assert.equal(f("2027-10-30T19:00:00Z"), "2027-10-31T19:30:00.000Z");
});

test("Rezept: Mengen, Platzhalter, Umrechnung und Rückweg zu Claude", () => {
  assert.equal(mengeText(300 * 1.5, "g"), "450 g"); assert.equal(mengeText(1600, "ml"), "1,6 l"); assert.equal(mengeText(0.5, "TL"), "½ TL");
  assert.equal(mengeText(1.5, ""), "1½"); assert.equal(mengeText(2.98, ""), "3"); assert.equal(mengeText(0.05, "TL"), "¼ TL"); assert.equal(mengeText(null, ""), "");
  const r = importPruefen(PROJEKTANWEISUNG, new Set(["id-eines-eintrags"]), H).plan.rezepte[0];
  assert.equal(schrittTeile(r, r.schritte[0], 2).map((t) => t.zutat || t.text).join(""), "2 EL Olivenöl erhitzen. 600 g Möhren, in Scheiben darin unter Rühren andünsten.");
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

test("Sicherung: gültige Daten bleiben gleich, Eingeschleustes fällt weg, Zugänge kommen nie mit", () => {
  assert.equal(sicherungPruefen({ app: "x" }), null); assert.equal(sicherungPruefen(null), null);
  const lm = { code: "76", name: "Joghurt", marke: "", kcal: 65, eiweiss: 4, kohlenhydrate: 5, fett: 3.5, portion: 180, packung: null, einheit: "g" };
  const e = { id: "abcd2345", datum: H, mahlzeit: "snack", name: "Joghurt", menge: "180 g", kcal: 117, eiweiss: 7.2, kohlenhydrate: 9, fett: 6.3, erstellt: 5, g: 360, lm, stueck: 2 };
  const imp = importPruefen(PROJEKTANWEISUNG, new Set(["id-eines-eintrags"]), H).plan;
  const d = { app: "kalorien-sicherung", version: 1, erstellt: "2026-12-22T19:00:00Z", eintraege: [e, { ...e, id: '"><script>' }, { ...e, id: "zz", datum: "x" }, null], tage: [{ datum: H, wasser: 500, gewicht: 80 }], produkte: [{ ...lm, quelle: "off" }], rezepte: imp.rezepte, plan: imp.essensplan, liste: imp.einkauf, kv: [{ k: "ziele", v: [{ ab: H, kcal: 500 }] }, { k: "besitzer", v: "a" }, { k: "liste", v: { pin: "1" } }, { k: "laeden", v: { laeden: ["Rewe"], plz: "10115" } }] };
  const r = sicherungPruefen(d);
  assert.deepEqual(r.eintraege, [e]); assert.equal(r.verworfen, 3); assert.deepEqual(r.tage, d.tage); assert.deepEqual(r.produkte, d.produkte); assert.deepEqual(r.rezepte, d.rezepte); assert.deepEqual(r.plan, d.plan); assert.deepEqual(r.liste, d.liste);
  assert.deepEqual(r.kv.map((x) => x.k), ["ziele", "laeden"]); assert.equal(r.kv[0].v[0].kcal, 1200); for (const k of ["besitzer", "liste", "kalender"]) assert.ok(NUR_GERAET.includes(k));
});

test("Einkaufsliste: nach Laden, dann nach Kategorie, Kategorie wird erraten", () => {
  const a = (id, name, laden, kategorie) => ({ id, name, laden, kategorie, t: 1 });
  const l = mergen([a("aaaa", "Milch", "Rewe"), a("bbbb", "Äpfel", "Rewe"), a("cccc", "Kokosmilch", "Rewe"), a("dddd", "Klopapier", ""), a("eeee", "Brot", "Aldi"), a("ffff", "Bananen", "Rewe", "früchte und gemüse"), a("gggg", "Hundefutter", "Rewe", "Tierbedarf"), a("hhhh", "Wassermelone", "Rewe"), a("iiii", "Dingsbums", "Aldi"), a("jjjj", "Eier", "Aldi"), a("kkkk", "Reis", "Aldi")], []);
  const g = gruppen(l); assert.deepEqual(g.map((x) => x[0]), ["Aldi", "Rewe", "Egal wo"]);
  assert.deepEqual(kategorien(g[1][1]).map(([k, x]) => [k, x.map((y) => y.name).join()]), [["Obst und Gemüse", "Äpfel,Bananen,Wassermelone"], ["Milchprodukte und Eier", "Milch"], ["Vorrat", "Kokosmilch"], ["Tierbedarf", "Hundefutter"]]);
  assert.deepEqual(kategorien(g[0][1]).map((x) => x[0]), ["Brot und Backwaren", "Milchprodukte und Eier", "Vorrat", "Sonstiges"]); assert.equal(g[2][1][0].kategorie, "Haushalt");
  assert.match(listeText(l), /REWE\nObst und Gemüse:\n- Äpfel/);
});

test("Deutsche Eingaben und Feldnamen mit ß oder Umlaut", () => {
  assert.deepEqual(["1.240", "78,4", "78.4", "1.240,5", "0,5", "2100", "0.125"].map(eingabe), [1240, 78.4, 78.4, 1240.5, 0.5, 2100, 0.125]); assert.equal(zahl("1.234"), 1.234);
  assert.equal(importPruefen('{"einträge":[{"name":"Apfel","kcal":95,"eiweiß":3}]}', new Set(), H).plan.eintraege[0].eiweiss, 3);
  assert.equal(mergen([{ id: "aaaa", name: "X", kategorie: "Früchte und Gemüse" }], [])[0].kategorie, "Obst und Gemüse");
});

test("Körperwerte: Import, Export, Sicherung, Unplausibles", () => {
  const p = importPruefen(PROJEKTANWEISUNG, new Set(["id-eines-eintrags"]), "2026-01-31").plan; assert.deepEqual(p.koerper, [{ datum: "2026-01-31", werte: { kfa: 21.5, taille: 86, oberarm_rechts: 34.5 } }]);
  const r = importPruefen('{"koerper":[{"kfa":"18,5","gewicht_kg":80,"umfang":{"taille":840,"nase":5,"Hüfte":98}}]}', new Set(), H);
  assert.deepEqual(r.plan.koerper[0].werte, { kfa: 18.5, huefte: 98 }); assert.equal(r.plan.gewicht[0].kg, 80); assert.equal(r.fehler.length, 2);
  const tage = [{ datum: H, wasser: 0, gewicht: 80, koerper: { kfa: 18.5, taille: 84 } }];
  const x = jsonFinden(exportFuerClaude({ tage: 30, heute: H, eintraege: [], tagesdaten: tage, ziele: [], notiz: null })).tage[0]; assert.equal(x.kfa, 18.5); assert.deepEqual(x.umfang_cm, { taille: 84 });
  assert.deepEqual(sicherungPruefen({ app: "kalorien-sicherung", eintraege: [], kv: [], tage: [{ ...tage[0], koerper: { ...tage[0].koerper, "<b>": 1 } }] }).tage, tage);
});

test("Vorrat: Buchen, Zusammenführen, Namen und Mengen", () => {
  const x = V.vorratArtikel({ id: "aaaa", name: "Rote Linsen", code: "4001234567890", n: 2, packung: 500, einheit: "g", min: 2, mhd: "2026-12-25", t: 1 });
  const y = V.vorratArtikel(V.gebucht(x, -1, H)); assert.equal(y.n, 1); assert.deepEqual(y.v, [H]); assert.equal(V.gebucht(y, -5, H).n, 0); assert.equal(V.vorratMergen([y], [x])[0].n, 1);
  assert.deepEqual(V.nachkauf(y), { name: "Rote Linsen", menge: "500 g", kategorie: "Vorrat", laden: "", code: "4001234567890" }); assert.equal(V.baldAb([x], H).length, 1);
  assert.equal(V.vorratArtikel({ id: "<b>", name: "x" }), null); assert.equal(V.vorratArtikel({ id: "aaaa", name: "x", einheit: "<b>", v: ["böse"] }).einheit, "g");
  const p = (a, b) => V.passt(a, b); assert.ok(p("rote Linsen, gewaschen", "Linsen rot")); assert.ok(p("Möhren (Karotten)", "Bio Möhre")); assert.ok(p("Spaghetti", "Spaghetti No. 5 (Barilla)")); assert.ok(!p("Milch", "Kokosmilch")); assert.ok(!p("Butter", "Erdnussbutter")); assert.ok(p("Tomaten", "Gehackte Tomaten"));
  const m = (s) => { const r = V.mengeLesen(s); return [r.n, r.packung, r.einheit].join(); };
  assert.deepEqual(["2 × 500 g", "1 kg", "3 Stück", "", "2 Dosen à 400 g", "1,5 l", "2 Packungen"].map(m), ["2,500,g", "1,1000,g", "3,,g", "1,,g", "2,400,g", "1,1500,ml", "2,,g"]);
});
test("Vorrat: Freitext", () => {
  const f = (s) => { const r = V.vorratLesen(s); return [r.name, r.n, r.packung, r.einheit].join("|"); };
  assert.deepEqual(["2 × Rote Linsen 500 g", "Reis 1 kg", "3 Dosen Gehackte Tomaten 400 g", "10 Eier", "Haferflocken", "500 g Mehl", "2x Milch 1,5 l", "7 Zwerge Saft", "Cola Zero"].map(f), ["Rote Linsen|2|500|g", "Reis|1|1000|g", "Gehackte Tomaten|3|400|g", "Eier|10||g", "Haferflocken|1||g", "Mehl|1|500|g", "Milch|2|1500|ml", "Zwerge Saft|7||g", "Cola Zero|1||g"]);
  assert.equal(V.vorratArtikel({ id: "aaaa", name: "Gehackte Tomaten" }).kategorie, "Vorrat");
});
test("Vorrat: Rezepte, Einkauf aus Plan, Abbuchen, Einräumen", () => {
  const l = V.vorratArtikel({ id: "aaaa", name: "Rote Linsen", n: 1, packung: 500, einheit: "g" }), l2 = V.vorratArtikel({ id: "bbbb", name: "Rote Linsen Bio", n: 1, packung: 250, einheit: "g", mhd: "2027-01-01" }), o = V.vorratArtikel({ id: "cccc", name: "Olivenöl", n: 0.5, packung: 750, einheit: "ml" }), b = V.vorratArtikel({ id: "dddd", name: "Gemüsebrühe", n: 1, packung: 500, einheit: "ml" });
  const r = importPruefen(PROJEKTANWEISUNG, new Set(["id-eines-eintrags"]), H).plan.rezepte[0], v = [l, l2, o, b];
  const z = zutatenAusPlan([{ datum: H, name: r.name, portionen: 2 }], [r], H, H, v);
  assert.deepEqual(z.vorhanden.map((x) => x.name).sort(), ["Olivenöl", "rote Linsen"]); assert.deepEqual(z.zutaten, [{ name: "Möhren, in Scheiben", menge: "300 g" }, { name: "Gemüsebrühe", menge: "300 ml" }]);
  // Zuerst die Packung, die abläuft
  assert.deepEqual(V.verbrauchFuer(r.zutaten, v, 2), [{ id: "bbbb", n: 1 }, { id: "aaaa", n: 0.1 }, { id: "dddd", n: 1 }]);
  let i = 0; const e = V.einraeumen(mergen([{ id: "eeee", name: "Rote Linsen", menge: "2 × 500 g", ok: true }, { id: "ffff", name: "Reis", menge: "1 kg", ok: true }, { id: "gggg", name: "Milch" }], []), v, () => "neu" + i++);
  assert.deepEqual(e.vorrat.map((x) => [x.name, x.n, x.packung]), [["Rote Linsen", 3, 500], ["Reis", 1, 1000]]); assert.equal(e.liste.length, 2); assert.ok(e.liste.every((x) => x.weg));
  const p = importPruefen(PROJEKTANWEISUNG, new Set(["id-eines-eintrags"]), H).plan.vorrat; assert.deepEqual(p.map((x) => [x.art, x.n, x.artikel.min]), [["dazu", 2, 0], ["setzen", null, 2]]);
  assert.equal(sicherungPruefen({ app: "kalorien-sicherung", eintraege: [], kv: [], vorrat: [l, { id: "x" }] }).vorrat.length, 1);
});

test("Sicherung: verschlüsselt, komprimiert, falsches Passwort und Manipulation scheitern", async () => {
  const salz = T.zufallHex(16), k = await T.schluesselAus("richtig-gutes-passwort", salz, 100000), daten = { a: "Käsespätzle ".repeat(500), n: [1, 2] };
  const b = await T.packen(daten, k); assert.ok(b.length < 1000); assert.ok(!Buffer.from(b).includes("spätzle")); assert.deepEqual(await T.entpacken(b, await T.schluesselAus("richtig-gutes-passwort", salz, 100000)), daten);
  await assert.rejects(T.entpacken(b, await T.schluesselAus("falsch", salz, 100000))); const m = b.slice(); m[40] ^= 1; await assert.rejects(T.entpacken(m, k)); assert.equal(k.extractable, false);
});
test("Sicherung: 7 Tage und je ein Stand aus älteren Monaten bleiben, pro Gerät getrennt", () => {
  const l = []; for (let i = 0; i < 300; i++) for (const quelle of ["a", "b"]) l.push({ quelle, datum: new Date(Date.UTC(2026, 11, 22 - i)).toISOString().slice(0, 10), zeit: 1e9 - i });
  const a = behalten(l).filter((x) => x.quelle === "a").map((x) => x.datum); assert.equal(a.slice(0, 7).at(-1), "2026-12-16"); assert.deepEqual(a.slice(7, 10), ["2026-11-30", "2026-10-31", "2026-09-30"]); assert.equal(a.length, 14); assert.equal(behalten(l).length, 28);
});
test("Favoriten überstehen die Sicherung", () => {
  const v = { id: "abcd", name: "Mein Frühstück", eintraege: [{ name: "Brot", menge: "2 Scheiben", kcal: 200, eiweiss: 8, kohlenhydrate: 40, fett: 2 }], mal: 3, t: 5 };
  assert.deepEqual(sicherungPruefen({ app: "kalorien-sicherung", eintraege: [], kv: [], vorlagen: [v, { id: "x", name: "leer", eintraege: [] }] }).vorlagen, [v]); assert.ok(NUR_GERAET.includes("sicherung"));
});

test("Briefkasten: prüft, legt Tag und Mahlzeit fest, lässt Unbekanntes weg", () => {
  const z = Date.parse("2026-12-22T22:30:00Z"); // in Berlin 23:30
  const r = einwurfPruefen({ eintraege: [{ name: "Apfel", kcal: 95 }], wasser: [{ ml: 300 }], boese: 1 }, "Europe/Berlin", z);
  assert.equal(r.daten.eintraege[0].datum, "2026-12-22"); assert.equal(r.daten.eintraege[0].mahlzeit, "snack"); assert.equal(r.daten.wasser[0].datum, "2026-12-22"); assert.equal(r.daten.boese, undefined); assert.equal(uebersicht(r.plan), "1 Eintrag, Wasser");
  assert.equal(einwurfPruefen({ eintraege: [{ name: "Apfel", kcal: 95 }] }, "Europe/Berlin", z + 3600e3).daten.eintraege[0].datum, "2026-12-23");
  assert.match(einwurfPruefen({ ziele: { kcal: 800 } }, "Europe/Berlin", z).fehler[0], /ärztliche/); assert.ok(einwurfPruefen({}, "Europe/Berlin").fehler.length); assert.ok(einwurfPruefen([], "Europe/Berlin").fehler.length);
  // Das Werkzeug kennt alle Felder der Projektanweisung
  const o = jsonFinden(PROJEKTANWEISUNG); for (const k of Object.keys(o)) if (!["app", "version", "gewicht"].includes(k)) assert.ok(WERKZEUG.inputSchema.properties[k], k);
});
test("Briefkasten: nur der richtige Schlüssel öffnet das Siegel", async () => {
  const a = await neuesPaar(), b = await neuesPaar(), s = await versiegeln("Käse 🧀", a.pub); assert.equal(await oeffnen(s, a.privat), "Käse 🧀"); await assert.rejects(oeffnen(s, b.privat)); assert.equal(a.privat.extractable, false); assert.match(a.pub, /^[A-Za-z0-9+/]{87}=$/);
});
