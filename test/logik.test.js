import test from "node:test";
import assert from "node:assert/strict";
import { NUR_GERAET, sicherungPruefen, zutatenAusPlan, einkaufAnfrage, ausOFF, exportFuerClaude, fingerabdruck, importPruefen, vorratExport, jsonFinden, PROJEKTANWEISUNG, zieleAm, zusammenfassung } from "../public/js/logik.js";
import { ampelErreichen, ampelKcal, ampelLebensmittel } from "../public/js/ampel.js";
import { mengeText, rezeptEintrag, rezeptFuerClaude, schrittTeile, uhrText } from "../public/js/rezept.js";
import { kalender } from "../public/js/ics.js";
import { gruppen, kategorien, listeHtml, listeText, mergen } from "../public/js/liste.js";
import { eingabe, zahl } from "../public/js/util.js";
import * as T from "../public/js/tresor.js";
import { behalten } from "../src/behalten.js";
import { einwurfPruefen, leseanfragePruefen, uebersicht, WERKZEUG, WERKZEUGE } from "../src/briefkasten.js";
import { BEREICHE, LESE_MAX, leseDaten, leseUmfang } from "../public/js/lesen.js";
import { einmalPaar, neuesPaar, oeffnen, privatAus, versiegeln } from "../public/js/siegel.js";
import * as H2 from "../public/js/haushalt.js";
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
  assert.match(zusammenfassung([{ kcal: 1900, eiweiss: 200 }], { wasser: 9000 }, z).titel, /🟢 Guter Tag, 1.900 von/); assert.match(zusammenfassung([], null, z).titel, /nichts eingetragen/);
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
  const p = importPruefen(PROJEKTANWEISUNG, new Set(["id-eines-eintrags"]), H).plan.vorrat.filter((x) => !x.bon); assert.deepEqual(p.map((x) => [x.art, x.n, x.artikel.min]), [["dazu", 2, 0], ["setzen", null, 2]]);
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

test("Vorrat: Packungen mit verschiedenen Daten", () => {
  let x = V.vorratArtikel({ id: "aaaa", name: "Joghurt", n: 2, mhd: "2027-01-10", packung: 500 }); assert.deepEqual(x.ch, [{ n: 2, mhd: "2027-01-10" }]); // aus älterer Version
  x = V.vorratArtikel(V.gebucht(x, 1, H, 1, "2026-12-30")); x = V.vorratArtikel(V.gebucht(x, 2, H, 2)); assert.deepEqual(x.ch, [{ n: 1, mhd: "2026-12-30" }, { n: 2, mhd: "2027-01-10" }, { n: 2, mhd: "" }]); assert.equal(x.n, 5); assert.equal(x.mhd, "2026-12-30");
  // Älteste zuerst, auch über mehrere hinweg
  const y = V.vorratArtikel(V.gebucht(x, -1.5, H, 3)); assert.deepEqual(y.ch, [{ n: 1.5, mhd: "2027-01-10" }, { n: 2, mhd: "" }]);
  assert.deepEqual(V.gebucht(x, -1, H, 3, "").ch.at(-1), { n: 1, mhd: "" }); assert.equal(V.gebucht(x, -99, H).n, 0);
  const u = V.umdatiert(x, "", "2027-01-10"); assert.deepEqual(u.ch, [{ n: 1, mhd: "2026-12-30" }, { n: 3, mhd: "2027-01-10" }, { n: 1, mhd: "" }]); assert.equal(u.n, 5);
  assert.deepEqual(V.vorratMergen([{ ...x, t: 5 }], [{ ...y, t: 9 }])[0].ch, y.ch); assert.deepEqual(V.vorratArtikel({ ...x, ch: [{ n: 1, mhd: "<b>" }, null] }).ch, [{ n: 1, mhd: "" }]);
  assert.equal(V.datumWahl("2027-01-31").find((d) => d[0] === "1 Monat")[1], "2027-02-28"); assert.equal(V.datumWahl("2026-12-22", "2027-03-01")[0][1], "2027-03-01");
  const h = V.vorratHtml([x], [], "2026-12-24"); assert.match(h, /1 bis 30\.12\.26/); assert.match(h, /2 bis 10\.1\.27/); assert.match(h, /Zuerst aufbrauchen/);
});
test("Was kann ich kochen: Vorhandenes, Fehlendes, Ablaufendes", () => {
  const v = [["aaaa", "Spaghetti", 1, 500], ["bbbb", "Gehackte Tomaten", 1, 400], ["cccc", "Sahne", 1, 200, "2026-12-24"], ["dddd", "Haferflocken", 1, null]].map(([id, name, n, packung, mhd]) => V.vorratArtikel({ id, name, n, packung, mhd, einheit: "g" }));
  const r = (id, name, ...z) => ({ id, name, portionen: 2, schritte: [], zutaten: z.map(([n, menge, einheit = "g"], i) => ({ id: "z" + i, name: n, menge, einheit })) });
  const k = V.kochbar([r("1", "Curry", ["Reis", 200], ["Kokosmilch", 400], ["Hähnchen", 300]), r("2", "Pasta", ["Spaghetti", 200], ["Tomaten", 400], ["Salz", null, ""]), r("3", "Sahnepasta", ["Spaghetti", 200], ["Sahne", 200]), r("4", "Große Pasta", ["Spaghetti", 800], ["Tomaten", 400]), r("5", "Porridge", ["Haferflocken", 80], ["Milch", 300, "ml"])], v, H);
  assert.deepEqual(k.map((x) => [x.rezept.name, x.fehlt.map((z) => [z.name, z.menge])]), [["Sahnepasta", []], ["Pasta", []], ["Große Pasta", [["Spaghetti", 300]]], ["Porridge", [["Milch", 300]]]]);
  assert.equal(k[0].bald[0].name, "Sahne"); assert.deepEqual(k[3].unklar, ["Haferflocken"]); assert.equal(k[2].fehlt[0].teilweise, true);
});

test("Kassenbon: Import, Vorrat, Summenprüfung", () => {
  const p = importPruefen(PROJEKTANWEISUNG, new Set(["id-eines-eintrags"]), "2026-01-31"); assert.equal(p.plan.belege[0].total, 5.52); assert.equal(p.plan.belege[0].posten[2].kategorie, "Pfand"); assert.deepEqual(p.hinweise, []); assert.deepEqual(p.plan.vorrat.filter((x) => x.bon).map((x) => [x.artikel.name, x.n, x.artikel.packung]), [["Rote Linsen", 2, 500], ["Naturjoghurt", 1, 500]]);
  const r = importPruefen('{"kassenbon":[{"laden":"Aldi","total":"5,00","artikel":[{"name":"Milch","preis":"1,19"},{"name":"X"},{"name":"Leergut","preis":-0.5}]}]}', new Set(), H); assert.equal(r.fehler.length, 1); assert.match(r.hinweise[0], /4,31 € fehlen/); assert.equal(r.plan.belege[0].datum, H);
  assert.equal(importPruefen('{"kassenbon":[{"laden":"Aldi","artikel":[]}]}', new Set(), H).ok, false);
});
test("Haushaltsbuch: Monat, Preise, günstigster, Abgleich mit der Liste", () => {
  const b = (id, datum, laden, posten, total) => H2.belegSauber({ id, datum, laden, posten, total }), L = (preis, anzahl, packung) => ({ name: "Rote Linsen", preis, anzahl, packung, einheit: "g" });
  const l = [b("aaaa", "2026-12-20", "Rewe", [L(3.38, 2, 500), { name: "Shampoo", preis: 2.5 }, { name: "Leergut", preis: -1 }]), b("bbbb", "2026-12-05", "Aldi", [L(2.49, 1, 1000)], 3), b("cccc", "2026-11-28", "Rewe", [{ name: "Einkauf", preis: 20 }]), b("dddd", "2026-11-03", "Rewe", [L(1.49, 1, 500)])];
  const m = H2.monat(l, "2026-12"); assert.equal(m.total, 7.88); assert.deepEqual(m.kategorien, [["Vorrat", 5.87], ["Haushalt", 2.5], ["Pfand", -1], ["Nicht zugeordnet", 0.51]]); assert.deepEqual(m.laeden, [["Rewe", 4.88], ["Aldi", 3]]); assert.equal(H2.monat(l, "2026-11", 22).total, 1.49); assert.equal(H2.monatPlus("2026-01", -1), "2025-12");
  const p = H2.preise(l); assert.deepEqual(p.map((x) => x.name), ["Rote Linsen", "Shampoo"]); assert.deepEqual(p[0].e.map((e) => [e.stueck, e.grund]), [[1.69, 3.38], [2.49, 2.49], [1.49, 2.98]]); assert.equal(H2.guenstigster(p[0]).laden, "Aldi"); assert.equal(H2.aenderung(p[0]), 36);
  assert.equal(H2.letzterPreis("Linsen, rot", p).stueck, 1.69); assert.equal(H2.letzterPreis("Butter", p), null); assert.ok(H2.gekauft({ name: "Linsen" }, l)); assert.ok(!H2.gekauft({ name: "Milch" }, l)); assert.ok(H2.doppelt({ ...l[0], id: "zzzz" }, l)); assert.ok(!H2.doppelt(l[0], l));
  assert.deepEqual(sicherungPruefen({ app: "kalorien-sicherung", eintraege: [], kv: [{ k: "budget", v: 300 }], belege: [l[0], { id: "x" }] }).belege, [l[0]]);
});

test("Einkaufstage: Text wird zu Terminen, Gruppen, Kassenbon", async () => {
  const L = await import("../public/js/liste.js"); let i = 0; const id = () => `neu${++i}x`, H3 = "2026-12-22", a = (menge, name, r = {}) => L.artikel({ id: "abcd", menge, name, ...r }), T = (m, r) => L.tageAusText(a(m, "Paprika", r), H3, id)?.map((x) => [x.menge, x.am, x.preis]);
  assert.deepEqual(T("8 Stück, 4 davon am Mi 30.12.", { preis: 6 }), [["4 Stück", "", 3], ["4 Stück", "2026-12-30", 3]]); assert.deepEqual(T("3 x 500 g, 2 davon am Mi 30.12."), [["1 x 500 g", "", null], ["2 x 500 g", "2026-12-30", null]]);
  assert.deepEqual(T("400 g, am Mi 30.12. kaufen"), [["400 g", "2026-12-30", null]]); assert.deepEqual(T("3 kg, am Mittwoch 2.1. kaufen"), [["3 kg", "2027-01-02", null]]); assert.equal(T("2 x 600 g und 800 g, die 800 g einfrieren"), undefined); assert.equal(T("3 Stück am Strunk"), undefined);
  const p = importPruefen(JSON.stringify({ einkaufsliste: { ersetzen: true, artikel: [{ name: "Bananen", menge: "8 Stück", einkaufstag: "2026-12-28" }, { name: "Bananen", menge: "6 Stück", einkaufstag: "2026-12-30" }, { name: "Brokkoli", menge: "500 g, am Mi 30.12. kaufen" }] } }), new Set(), H3).plan.einkauf;
  assert.deepEqual(p.map((x) => x.am), ["2026-12-28", "2026-12-30", "2026-12-30"]); assert.deepEqual(L.termine([...p, a("", "Milch")], "2026-12-29").map((x) => [x.name, x.l.length]), [["Nächster Einkauf", 1], ["Noch offen", 1], ["Morgen", 2]]);
  const b = [H2.belegSauber({ id: "aaaa", datum: "2026-12-28", laden: "Aldi", posten: [{ name: "Bananen", preis: 2 }] })]; assert.deepEqual(p.map((x) => H2.gekauft(x, b)), [true, false, false]);
  assert.match(L.listeText(p, H3), /\*Montag, 28\.12\.\*[^]*Bananen, 8 Stück[^]*\*Mittwoch, 30\.12\.\*/); assert.ok(!L.listeHtml([a("", "Milch")], H3).includes("termin"));
});

test("Reste: Portionen, Fristen, keine Zutat, kein Einkauf", () => {
  let i = 0; const id = () => `rest${++i}`, H4 = "2026-12-28", chili = { name: "Chili con Carne mit Reis", zutaten: [{ name: "Rinderhackfleisch" }, { name: "Reis" }] };
  assert.equal(V.restTage(chili), 1); assert.equal(V.restTage({ zutaten: [{ name: "Preiselbeeren" }, { name: "Reisnudeln" }] }), 2); assert.equal(V.restTage({ zutaten: [{ name: "Basmatireis" }] }), 1); assert.equal(V.restBis(chili, V.TK, H4), "2027-03-28");
  const a = V.restDazu([], chili.name, V.KUEHL, 2, "2026-12-29", id, H4), b = V.restDazu([a], chili.name, V.KUEHL, 1, "2026-12-31", id, H4), c = V.restDazu([b], chili.name, V.TK, 3, "2027-03-28", id, H4);
  assert.equal(a.id, b.id); assert.deepEqual([b.n, b.mhd, b.ch.length, c.n, c.kategorie], [3, "2026-12-29", 2, 3, V.TK]); assert.deepEqual(V.resteDa([c, b], "chili con carne mit reis").map((x) => x.id), [b.id, c.id]);
  assert.equal(V.imVorrat("Reis", [b, c]).length, 0); const leer = V.vorratArtikel(V.gebucht(b, -3, H4)); assert.ok(!V.vorratHtml([leer], [], H4).includes("Chili")); assert.match(V.vorratHtml([c], [], H4), /Portionen, <span class="">haltbar bis 28\.3\.27/);
  assert.deepEqual(vorratExport([leer, c], H4).map((x) => [x.name, x.fertige_portionen, x.anzahl]), [[chili.name, "eingefroren", 3]]);
  assert.equal(sicherungPruefen({ app: "kalorien-sicherung", eintraege: [], kv: [], vorrat: [c] }).vorrat[0].rest, chili.name);
});

const LD = () => ({ eintraege: [{ id: "e1", datum: H, mahlzeit: "mittag", name: "Linsensuppe", menge: "1 Teller", kcal: 410.4, eiweiss: 21, kohlenhydrate: 52, fett: 11 }, { id: "e2", datum: "2026-12-10", mahlzeit: "snack", name: "Apfel", kcal: 95, eiweiss: 0, kohlenhydrate: 23, fett: 0 }], tage: [{ datum: H, wasser: 500, gewicht: 80.5, koerper: { taille: 86 } }], ziele: [{ ab: "2026-12-01", kcal: 2100, eiweiss: 130, kohlenhydrate: 230, fett: 70, wasser_ml: 2300, gewicht_kg: 76 }], plan: [], rezepte: [{ id: "r", name: "Chili", naehr: { kcal: 500 } }], vorrat: [], liste: [{ id: "l", name: "Milch", t: 1 }], laeden: { laeden: ["Rewe"], plz: "12345" }, belege: [], budget: 400 });
test("Leseanfrage: Vorgaben, Umfang und Fehler", () => {
  const jetzt = Date.parse("2026-12-31T23:30:00Z"), f = (a) => leseanfragePruefen(a, "Europe/Berlin", jetzt);
  assert.deepEqual(f({ bereiche: ["tagebuch", "toString"], grund: " x " }).anfrage, { bereiche: ["tagebuch"], von: "2026-12-26", bis: "2027-01-01", umfang: "voll", grund: "x" });
  assert.equal(f({ bereiche: ["tagebuch"], von: "2026-12-01" }).anfrage.umfang, "kurz"); assert.equal(f({ bereiche: ["tagebuch"], von: "2026-12-01", umfang: "voll" }).anfrage.umfang, "voll");
  for (const a of [{}, { bereiche: ["x"] }, { bereiche: ["plan"], von: "2027-02-30" }, { bereiche: ["plan"], von: "2027-02-01", bis: "2027-01-01" }, { bereiche: ["koerper"], von: "2020-01-01" }, { bereiche: ["plan"], umfang: "x" }]) assert.ok(f(a).fehler);
  assert.deepEqual(WERKZEUGE.map((w) => w.name), ["in_app_ablegen", "lesen_anfragen", "lesen_abholen"]);
});
test("Lesen liefert nur die freigegebenen Bereiche", () => {
  const d = LD(), a = { von: "2026-12-16", bis: H, umfang: "voll" }, nur = (b, x = a) => leseDaten({ ...x, bereiche: [b] }, d, H);
  const t = nur("tagebuch"); assert.equal(t.tage.length, 1); assert.deepEqual(t.tage[0].eintraege[0], { id: "e1", mahlzeit: "mittag", name: "Linsensuppe", menge: "1 Teller", kcal: 410, eiweiss: 21, kohlenhydrate: 52, fett: 11 }); assert.equal(t.heute_uebrig.kcal, 1690);
  assert.doesNotMatch(JSON.stringify(t), /80\.5|86|76|Chili|Milch|12345/); assert.equal(nur("tagebuch", { ...a, umfang: "kurz" }).tage[0].eintraege, undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(nur("koerper").koerper)), [{ datum: H, gewicht_kg: 80.5, umfang_cm: { taille: 86 } }]); assert.doesNotMatch(JSON.stringify(nur("koerper")), /Linsen/);
  assert.deepEqual(nur("plan").gespeicherte_rezepte, ["Chili (500 kcal pro Portion)"]); assert.equal(nur("vorrat").einkauf.offene_artikel[0].name, "Milch"); assert.equal(nur("ausgaben").ausgaben.monatsbudget, 400); assert.doesNotMatch(JSON.stringify(nur("ausgaben")), /12345|Linsen/);
  for (const b of Object.keys(BEREICHE)) assert.doesNotMatch(leseUmfang(b, a, d, H), /undefined|NaN/, b);
});
test("Lesen: Sehr viele Einträge werden gekürzt, die neuesten bleiben", () => {
  const d = LD(); d.eintraege = Array.from({ length: 300 }, (_, i) => ({ ...d.eintraege[0], id: "x" + i, datum: new Date(Date.UTC(2026, 11, 22) - Math.floor(i / 10) * 86400e3).toISOString().slice(0, 10), name: "N".repeat(400) }));
  const o = leseDaten({ bereiche: ["tagebuch"], von: "2026-11-01", bis: H, umfang: "voll" }, d, H); assert.ok(JSON.stringify(o).length < LESE_MAX + 400); assert.equal(o.tage.at(-1).datum, H); assert.match(o.hinweis, /umfang kurz/);
});
test("Lesen: Nur der Abrufcode öffnet die Antwort", async () => {
  const e = await einmalPaar(), f = await einmalPaar(), s = await versiegeln("Grüße", e.pub); assert.equal(await oeffnen(s, await privatAus(e.d, e.pub)), "Grüße"); await assert.rejects(async () => oeffnen(s, await privatAus(f.d, f.pub)));
});

test("Alkohol schätzen: Getränke ja, Speisen und Alkoholfreies nein", async () => {
  const { alkoholGramm: A, alkoholTage, alkoholWoche } = await import("../public/js/alkohol.js"), g = (name, kcal, x = {}) => Math.round(A({ name, kcal, ...x }));
  assert.equal(g("Bier, Pils", 210, { kohlenhydrate: 15, eiweiss: 2.5 }), 20); assert.equal(g("1 Weißbier", 230), 21); assert.equal(g("Rotwein", 166), 19); assert.equal(g("Wodka", 92), 13); assert.equal(g("Radler", 215), 10); assert.ok(g("Glühwein", 200, { kohlenhydrate: 22 }) >= 14);
  for (const [n, k] of [["Bier, alkoholfrei", 125], ["Weizenbier 0,0 %", 120], ["Malzbier", 200], ["Bierschinken", 120], ["Schweinefleisch", 300], ["Schwein", 300], ["Weintrauben", 140], ["Rinderbraten in Rotwein", 600], ["Bierbrot mit Käse", 300], ["Helles Brot", 200], ["Ginger Beer", 150], ["Himbeeren", 60], ["Weinessig", 20], ["Originale Pommes", 400]]) assert.equal(g(n, k), 0, n);
  assert.ok(g("Schnitzel mit Pommes und Bier", 1200, { eiweiss: 45, kohlenhydrate: 100, fett: 50 }) <= 20); assert.equal(g("Bier", 210, { alkohol: 0 }), 0); assert.equal(g("Augustiner", 215, { alkohol: 20.5 }), 21); assert.equal(A({ name: "Bier", kcal: 0, offen: true }), 0);
  const m = alkoholTage([{ datum: "2026-12-17", name: "Bier", kcal: 210 }, { datum: "2026-12-18", name: "Bier", kcal: 210 }, { datum: "2026-12-24", name: "Bier", kcal: 210 }]); assert.equal(Math.round(alkoholWoche(m, "2026-12-24")), 39);
});
test("Gesamtbewertung: der Tag vom 23. Dezember ist nicht im Rahmen", async () => {
  const { gesamt, tagesAmpel } = await import("../public/js/ampel.js"), z = { kcal: 2600, eiweiss: 180, kohlenhydrate: 290, fett: 80, wasser_ml: 3000 }, G = (s, w, f = true, wo) => gesamt(tagesAmpel(s, w, z, f, wo), s, z, f);
  const s = { kcal: 2642, eiweiss: 100, kohlenhydrate: 282, fett: 88, alkohol: 39 }, a = G(s, 1100); assert.deepEqual([a.stufe, a.wort, a.punkte, a.max], ["rot", "Unausgewogener Tag", 4.5, 11]); assert.equal(a.text, "Kalorien im Rahmen, zu wenig Eiweiß und Wasser, zu viel Fett, etwa 39 g Alkohol");
  const gut = { kcal: 2500, eiweiss: 170, kohlenhydrate: 280, fett: 78, alkohol: 0 }; assert.equal(G(gut, 2900).stufe, "gruen"); assert.equal(G({ ...gut, alkohol: 20 }, 2900).stufe, "gelb"); assert.equal(G({ ...gut, alkohol: 39 }, 2900).stufe, "gelb"); assert.equal(G({ ...gut, alkohol: 20 }, 2900, true, 90).stufe, "gelb");
  const frueh = G({ kcal: 600, eiweiss: 40, kohlenhydrate: 70, fett: 15, alkohol: 0 }, 500, false); assert.deepEqual([frueh.wort, frueh.offen, frueh.text], ["Bisher gut", ["eiweiss", "wasser"], "Kalorien im Rahmen, Eiweiß und Wasser noch offen"]);
  assert.equal(ausOFF({ code: "1", product_name: "Augustiner Helles", nutriments: { "energy-kcal_100g": 43, alcohol_100g: 5.2 } }).alkohol, 4.1); assert.equal(ausOFF({ code: "1", product_name: "Milch", nutriments: { "energy-kcal_100g": 64 } }).alkohol, undefined);
  const p = importPruefen('{"eintraege":[{"name":"Bier","kcal":210,"kohlenhydrate":15,"alkohol":20},{"name":"Wein","kcal":160,"kohlenhydrate":16}]}', new Set(), H); assert.equal(p.plan.eintraege[0].alkohol, 20); assert.deepEqual(p.hinweise, []);
  assert.equal(sicherungPruefen({ app: "kalorien-sicherung", kv: [], eintraege: [{ ...p.plan.eintraege[0] }] }).eintraege[0].alkohol, 20);
});

test("Zucker: Zutatenliste, eingebaute Lebensmittel, Bewertung", async () => {
  const Z = await import("../public/js/zucker.js"), { BASIS } = await import("../public/js/basis.js"), { gesamt, tagesAmpel } = await import("../public/js/ampel.js");
  for (const [k, v] of Object.entries(Z.FREI)) { const b = BASIS.find((x) => x.name === k); assert.ok(b, k); assert.ok(v <= b.kohlenhydrate, k); }
  const F = (s, z, kat) => Z.freierZucker({ nutriments: { sugars_100g: s }, ingredients_text_de: z, categories_tags: kat });
  assert.equal(F(13, "Joghurt, 12 % Erdbeeren, Zucker"), 9); assert.equal(F(4, "Magermilch, Joghurtkulturen"), 0); assert.equal(F(56, "Zucker, Palmöl, Haselnüsse, Magermilchpulver"), 56); assert.equal(F(63, "Datteln"), 0); assert.equal(F(9, "Orangensaft aus Orangensaftkonzentrat"), 9); assert.equal(F(4.5, "Tomaten, Tomatensaft, Salz"), 0); assert.equal(F(5, "Zuckermais, Wasser, Salz"), 0);
  assert.equal(F(10, "", ["en:beverages", "en:fruit-juices"]), 10); assert.equal(F(11, "", ["en:fruits"]), 0); assert.equal(F(30, ""), 30); assert.equal(F(undefined, "Zucker"), null); assert.equal(F(0.3, "Zucker"), 0); assert.equal(Z.freierZucker({ nutriments: { sugars_100g: 20, "added-sugars_100g": 5 } }), 5);
  assert.equal(Z.zuckerGramm({ kcal: 200, eiweiss: 40, fett: 4, kohlenhydrate: 0 }), 0); assert.equal(Z.zuckerGramm({ kcal: 500 }), null); assert.equal(Z.zuckerGramm({ kcal: 139, kohlenhydrate: 35, g: 330, lm: { code: "basis-Cola" } }), 35); assert.equal(Z.zuckerGramm({ name: "Rotwein", kcal: 166, kohlenhydrate: 1 }), 0);
  const z = { kcal: 2600, eiweiss: 180, kohlenhydrate: 290, fett: 80, wasser_ml: 3000 }, g = (zucker, fehlt) => { const s = { kcal: 2500, eiweiss: 175, kohlenhydrate: 280, fett: 75, alkohol: 0, zucker, zuckerFehlt: fehlt }; return gesamt(tagesAmpel(s, 3000, z, true), s, z, true); };
  assert.equal(Z.zuckerMax(z), 65); assert.deepEqual([g(40, 0).max, g(40, 0).wort], [12, "Guter Tag"]); assert.equal(g(80, 0).text, "Kalorien im Rahmen, zu viel Zucker"); assert.equal(g(120, 0).stufe, "gelb"); assert.equal(g(10, 2000).max, 11); assert.equal(g(120, 2000).max, 12);
  const p = importPruefen('{"eintraege":[{"name":"Eis","kcal":200,"kohlenhydrate":24,"fett":10,"zucker":20}],"rezepte":[{"name":"Kuchen","pro_portion":{"kcal":300,"zucker":25},"zutaten":[{"id":"z1","name":"Mehl"}],"schritte":[{"text":"Backen"}]}]}', new Set(), H).plan; assert.equal(p.eintraege[0].zucker, 20); assert.equal(p.rezepte[0].naehr.zucker, 25);
});

test("Begründung nennt Kohlenhydrate grammatisch richtig", async () => {
  const { gesamt, tagesAmpel } = await import("../public/js/ampel.js"), z = { kcal: 2600, eiweiss: 180, kohlenhydrate: 290, fett: 80, wasser_ml: 3000 }, T = (x) => { const s = { kcal: 4737, eiweiss: 170, kohlenhydrate: 383, fett: 70, alkohol: 0, zucker: 10, zuckerFehlt: 0, ...x }; return gesamt(tagesAmpel(s, 3000, z, true), s, z, true).text; };
  assert.equal(T({ fett: 204, zucker: 107 }), "Kalorien deutlich über dem Ziel, zu viele Kohlenhydrate, zu viel Fett und Zucker"); assert.equal(T({}), "Kalorien deutlich über dem Ziel, zu viele Kohlenhydrate");
});
