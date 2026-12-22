// Briefkasten: Claude darf nur einwerfen. Gelesen und geleert wird allein von der App.
import { importPruefen, mahlzeitNachUhr } from "../public/js/logik.js";
import { versiegeln } from "../public/js/siegel.js";

const t = (type, description, mehr = {}) => ({ type, ...(description ? { description } : {}), ...mehr });
const zahl = (d) => t("number", d), wort = (d) => t("string", d), liste = (items, d) => t("array", d, { items });
const objekt = (properties, required = [], d) => t("object", d, { properties, required });
const DATUM = wort("JJJJ-MM-TT, weglassen für heute"), MAHLZEIT = t("string", "", { enum: ["fruehstueck", "mittag", "abend", "snack"] });
const NAEHR = { kcal: zahl(), eiweiss: zahl("g"), kohlenhydrate: zahl("g"), fett: zahl("g") };

export const WERKZEUG = {
  name: "in_app_ablegen",
  title: "In die Kalorien-App legen",
  description: "Legt Vorschläge in den Briefkasten der Kalorien-App des Nutzers: gegessene Mahlzeiten, Wasser, Körperwerte, Tagesziele, Rezepte, Essensplan, Einkaufsliste, Vorrat, Kassenzettel fürs Haushaltsbuch oder eine Coach-Notiz. Der Nutzer prüft und bestätigt alles in der App, erst dann wird es eingetragen. Das Werkzeug kann nichts lesen und liefert keine Daten aus der App zurück. Pro Antwort höchstens einmal aufrufen und alles zusammen übergeben. Nur aufrufen, wenn der Nutzer etwas eintragen, speichern oder planen möchte. Nur Felder mitgeben, die gebraucht werden.",
  inputSchema: {
    type: "object", additionalProperties: false,
    properties: {
      eintraege: liste(objekt({ name: wort(), menge: wort("z. B. 1 Teller, ca. 400 g"), datum: DATUM, mahlzeit: MAHLZEIT, ...NAEHR }, ["name", "kcal"]), "Gegessenes. Werte gelten für die gegessene Menge."),
      wasser: liste(objekt({ ml: zahl(), datum: DATUM }, ["ml"]), "Wird zum Tag dazugezählt."),
      koerper: liste(objekt({ datum: DATUM, gewicht_kg: zahl(), kfa: zahl("Körperfett in Prozent"), umfang: t("object", "Umfänge in cm: hals, schultern, brust, taille, bauch, huefte, oberarm_links, oberarm_rechts, oberschenkel_links, oberschenkel_rechts, wade_links, wade_rechts", { additionalProperties: { type: "number" } }) }), "Nur gemessene Werte."),
      ziele: objekt({ ...NAEHR, kcal: zahl("mindestens 1200"), wasser_ml: zahl(), gewicht_kg: zahl() }, [], "Tagesziele. Ersetzt nur genannte Werte."),
      lebensmittel: liste(objekt({ name: wort(), kcal_100: zahl(), eiweiss_100: zahl(), kohlenhydrate_100: zahl(), fett_100: zahl(), portion_g: zahl() }, ["name", "kcal_100"]), "Eigene Produkte mit Werten pro 100 g."),
      rezepte: liste(objekt({ name: wort("Gleicher Name ersetzt das gespeicherte Rezept"), beschreibung: wort(), portionen: zahl(), zeit_min: zahl(), pro_portion: objekt(NAEHR, ["kcal"]), zutaten: liste(objekt({ id: wort("z1, z2, ..."), menge: zahl(), einheit: wort("g, ml, EL, TL, Stück ..."), name: wort() }, ["id", "name"])), schritte: liste(objekt({ titel: wort(), text: wort("Mengen nur als Platzhalter wie {z1}"), timer_min: zahl("wenn gewartet werden muss") }, ["text"])), tipps: wort() }, ["name", "portionen", "pro_portion", "zutaten", "schritte"])),
      essensplan: liste(objekt({ datum: wort("JJJJ-MM-TT"), mahlzeit: MAHLZEIT, zeit: wort("HH:MM"), name: wort(), rezept: wort("genauer Name eines gespeicherten oder mitgelieferten Rezepts"), portionen: zahl("frisch gekocht für alle, 0 bei Resten"), ...NAEHR, notiz: wort() }, ["datum", "mahlzeit", "name"]), "Geplantes, noch nicht gegessen. Werte gelten für die Portion des Nutzers."),
      einkaufsliste: objekt({ ersetzen: t("boolean", "true leert zuerst die offene Liste"), artikel: liste(objekt({ name: wort(), menge: wort("nur die Menge, keine Tage"), einkaufstag: wort("JJJJ-MM-TT. Bei mehreren Einkaufstagen je Tag ein eigener Artikel mit eigener Menge"), kategorie: t("string", "", { enum: ["Obst und Gemüse", "Brot und Backwaren", "Fleisch und Fisch", "Milchprodukte und Eier", "Vorrat", "Tiefkühl", "Getränke", "Haushalt", "Sonstiges"] }), laden: wort(), preis: zahl("Euro für die ganze Menge"), aktion: wort("nur mit gefundener, gültiger Quelle"), aktion_bis: wort("JJJJ-MM-TT"), quelle: wort("https-Adresse des Angebots") }, ["name"])) }, ["artikel"]),
      vorrat: liste(objekt({ name: wort(), aktion: t("string", "dazu = einbuchen, weg = ausbuchen, setzen = Anzahl oder Mindestbestand festlegen", { enum: ["dazu", "weg", "setzen"] }), anzahl: zahl("Packungen"), packung: zahl("Inhalt einer Packung"), einheit: t("string", "", { enum: ["g", "ml", "Stück"] }), mhd: wort("Haltbar bis, JJJJ-MM-TT. Packungen mit verschiedenem Datum als eigene Zeilen angeben."), mindestbestand: zahl(), kategorie: wort(), laden: wort() }, ["name"])),
      kassenbon: liste(objekt({ datum: wort("Datum auf dem Bon, JJJJ-MM-TT"), laden: wort("z. B. Rewe"), total: zahl("Summe laut Bon in Euro"), artikel: liste(objekt({ name: wort("ausgeschrieben, gleicher Name wie im Vorrat, falls bekannt"), preis: zahl("bezahlter Betrag der ganzen Zeile in Euro nach Rabatt, Leergut und Einkaufsrabatt negativ"), anzahl: zahl("Packungen, Standard 1"), packung: zahl("Inhalt einer Packung"), einheit: t("string", "", { enum: ["g", "ml", "Stück"] }), kategorie: wort("Obst und Gemüse, Brot und Backwaren, Fleisch und Fisch, Milchprodukte und Eier, Vorrat, Tiefkühl, Getränke, Haushalt, Pfand oder Sonstiges"), in_vorrat: t("boolean", "true bei allem, was zu Hause gelagert wird"), mhd: wort("JJJJ-MM-TT, nur wenn bekannt") }, ["name", "preis"])) }, ["laden", "artikel"]), "Kassenzettel fürs Haushaltsbuch, jede Zeile einzeln. Bucht Artikel mit in_vorrat zugleich ein, diese also nicht zusätzlich unter vorrat angeben."),
      loeschen: liste(wort(), "Nur ids aus dem Stand, den der Nutzer in diesen Chat kopiert hat."),
      coach_notiz: wort("Kurzer Tipp, der in der App erscheint"),
    },
  },
  annotations: { title: "In die Kalorien-App legen", readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
};
export const ANLEITUNG = "Briefkasten der Kalorien-App. Nur zum Einwerfen von Vorschlägen, die der Nutzer in der App bestätigt. Tagebuch, Gewicht und andere Daten sind hierüber nicht lesbar. Brauchst du den aktuellen Stand, bitte den Nutzer, ihn in der App unter Coach zu kopieren.";
const FELDER = Object.keys(WERKZEUG.inputSchema.properties);

// Uhrzeit des Nutzers als Datum-Objekt, dessen lokale Felder stimmen
function ortszeit(zone, jetzt) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit" }).formatToParts(jetzt).map((x) => [x.type, x.value]));
  return { heute: `${p.year}-${p.month}-${p.day}`, stunde: { getHours: () => Number(p.hour) } };
}
// Prüft wie die App und legt Tag und Mahlzeit fest, damit späteres Bestätigen nichts verschiebt
export function einwurfPruefen(args, zone, jetzt = Date.now()) {
  if (!args || typeof args !== "object" || Array.isArray(args)) return { fehler: ["Es fehlen Angaben."] };
  const o = Object.fromEntries(FELDER.filter((k) => args[k] != null).map((k) => [k, args[k]])), { heute, stunde } = ortszeit(zone, jetzt);
  for (const k of ["eintraege", "wasser", "koerper", "kassenbon"]) if (Array.isArray(o[k])) o[k] = o[k].map((x) => (x && typeof x === "object" ? { ...x, datum: x.datum || heute, ...(k === "eintraege" ? { mahlzeit: x.mahlzeit || mahlzeitNachUhr(stunde) } : {}) } : x));
  const ids = new Set(Array.isArray(o.loeschen) ? o.loeschen.map(String) : []), r = importPruefen(JSON.stringify(o), ids, heute);
  if (!r.ok || r.fehler.length) return { fehler: r.fehler };
  return { daten: o, hinweise: r.hinweise, plan: r.plan };
}
const anzahl = (n, e, m) => (n ? `${n} ${n === 1 ? e : m}` : "");
export const uebersicht = (p) => [anzahl(p.eintraege.length, "Eintrag", "Einträge"), p.ziele && "neue Ziele", anzahl(p.rezepte.length, "Rezept", "Rezepte"), anzahl(p.essensplan.length, "geplante Mahlzeit", "geplante Mahlzeiten"), anzahl(p.einkauf.length, "Artikel für die Einkaufsliste", "Artikel für die Einkaufsliste"), anzahl(p.belege.length, "Kassenzettel", "Kassenzettel"), anzahl(p.vorrat.length, "Vorratsartikel", "Vorratsartikel"), p.wasser.length && "Wasser", (p.koerper.length || p.gewicht.length) && "Körperwerte", anzahl(p.lebensmittel.length, "Lebensmittel", "Lebensmittel"), anzahl(p.loeschen.length, "Löschung", "Löschungen"), p.notiz && "eine Notiz"].filter(Boolean).join(", ");
export const einwerfen = async (daten, pub) => versiegeln(JSON.stringify(daten), pub);
