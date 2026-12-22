// Reine Logik ohne Browser-Abhängigkeiten, damit sie testbar bleibt.
import { MAHLZEITEN, n0, n1, neueId, plusTage, tag, zahl } from "./util.js";

export const KCAL_MIN = 1200;
export const STANDARD_ZIELE = { kcal: 2000, eiweiss: 100, kohlenhydrate: 230, fett: 70, wasser_ml: 2000, gewicht_kg: null };
export const MAKROS = [["eiweiss", "Eiweiss"], ["kohlenhydrate", "Kohlenhydrate"], ["fett", "Fett"]];

export function summe(eintraege) {
  const s = { kcal: 0, eiweiss: 0, kohlenhydrate: 0, fett: 0, offen: 0 };
  for (const e of eintraege) {
    if (e.offen) { s.offen++; continue; }
    s.kcal += e.kcal || 0; s.eiweiss += e.eiweiss || 0; s.kohlenhydrate += e.kohlenhydrate || 0; s.fett += e.fett || 0;
  }
  return s;
}

// Ziele gelten ab einem Datum. So bleibt der Verlauf auch nach einer Anpassung korrekt.
export function zieleAm(liste, datum) {
  let z = null;
  for (const x of [...(liste || [])].sort((a, b) => a.ab.localeCompare(b.ab))) if (!z || x.ab <= datum) z = x;
  return { ...STANDARD_ZIELE, ...(z || {}) };
}

export function portion(l, menge) {
  const f = menge / 100;
  const r = (x) => Math.round((x || 0) * f * 10) / 10;
  return { kcal: Math.round((l.kcal || 0) * f), eiweiss: r(l.eiweiss), kohlenhydrate: r(l.kohlenhydrate), fett: r(l.fett) };
}

// Produkt von Open Food Facts in unser Format bringen. null, wenn keine Kalorien vorhanden sind.
export function ausOFF(p, code) {
  if (!p) return null;
  const n = p.nutriments || {};
  let kcal = zahl(n["energy-kcal_100g"]);
  if (!Number.isFinite(kcal)) kcal = zahl(n["energy_100g"]) / 4.184;
  if (!Number.isFinite(kcal)) return null;
  const g = (k) => { const x = zahl(n[k]); return Number.isFinite(x) ? Math.round(x * 10) / 10 : 0; };
  const marke = Array.isArray(p.brands) ? p.brands[0] : String(p.brands || "").split(",")[0].trim();
  const name = p.product_name_de || p.product_name || marke || "Unbenanntes Produkt";
  const mengeText = String(p.quantity || "");
  const pack = zahl(p.product_quantity);
  const serv = zahl(p.serving_quantity);
  return {
    code: String(p.code || code || ""), name: String(name), marke: marke && !String(name).toLowerCase().includes(marke.toLowerCase()) ? marke : "",
    kcal: Math.round(kcal), eiweiss: g("proteins_100g"), kohlenhydrate: g("carbohydrates_100g"), fett: g("fat_100g"),
    portion: serv > 0 && serv < 2000 ? serv : null, packung: pack > 0 && pack <= 5000 ? pack : null,
    einheit: /\d\s*(ml|cl|dl|l)\b/i.test(mengeText) ? "ml" : "g", quelle: "off",
  };
}

/* ---------- Import aus Claude ---------- */
export function jsonFinden(text) {
  const kandidaten = [];
  for (const m of text.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)) kandidaten.push(m[1]);
  // Erstes ausgewogenes {...} suchen, falls ohne Code-Block kopiert wurde
  for (let i = text.indexOf("{"); i >= 0; i = text.indexOf("{", i + 1)) {
    let t = 0, s = false, e = false;
    for (let j = i; j < text.length; j++) {
      const c = text[j];
      if (e) { e = false; continue; }
      if (c === "\\") { e = true; continue; }
      if (c === '"') s = !s;
      if (s) continue;
      if (c === "{") t++;
      if (c === "}" && --t === 0) { kandidaten.push(text.slice(i, j + 1)); break; }
    }
    if (kandidaten.length > 5) break;
  }
  kandidaten.push(text);
  for (const k of kandidaten) {
    for (const v of [k, k.replace(/[“”„«»]/g, '"'), k.replace(/[“”„«»]/g, '"').replace(/,\s*([}\]])/g, "$1")]) {
      try { const o = JSON.parse(v.trim()); if (o && typeof o === "object") return o; } catch { /* nächster Versuch */ }
    }
  }
  return null;
}

const MZ = { frühstück: "fruehstueck", fruehstueck: "fruehstueck", breakfast: "fruehstueck", zmorge: "fruehstueck", mittag: "mittag", mittagessen: "mittag", lunch: "mittag", zmittag: "mittag", abend: "abend", abendessen: "abend", dinner: "abend", znacht: "abend", snack: "snack", snacks: "snack", zwischenmahlzeit: "snack", znüni: "snack", zvieri: "snack" };
const datumOk = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "") && plusTage(d, 0) === d;
const liste = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);

export function mahlzeitNachUhr(d = new Date()) {
  const h = d.getHours();
  return h < 10 ? "fruehstueck" : h >= 11 && h < 15 ? "mittag" : h >= 17 && h < 22 ? "abend" : "snack";
}

export function importPruefen(text, vorhandeneIds = new Set(), heute = tag()) {
  const fehler = [], hinweise = [];
  let o = jsonFinden(text || "");
  if (!o) return { ok: false, fehler: ["Im Text ist kein gültiges JSON. Kopiere in Claude den ganzen Code-Block."], hinweise };
  if (Array.isArray(o)) o = { eintraege: o };
  const plan = { eintraege: [], wasser: [], gewicht: [], ziele: null, lebensmittel: [], loeschen: [], notiz: "" };
  const datum = (x, wo) => {
    if (x == null || x === "" || x === "heute") return heute;
    if (datumOk(x)) return x;
    fehler.push(`${wo}: Datum «${x}» ist ungültig (erwartet JJJJ-MM-TT).`); return null;
  };
  const wert = (x, max) => { const z = zahl(x); return Number.isFinite(z) && z >= 0 && z <= max ? Math.round(z * 10) / 10 : null; };

  for (const [i, e] of liste(o.eintraege).entries()) {
    const name = String(e?.name || "").trim().slice(0, 120), wo = name || `Eintrag ${i + 1}`;
    const kcal = wert(e?.kcal, 10000);
    if (!name || kcal == null) { fehler.push(`${wo}: Name oder Kalorien fehlen.`); continue; }
    const d = datum(e.datum, wo); if (!d) continue;
    const mz = MZ[String(e.mahlzeit || "").toLowerCase().trim()] || (e.mahlzeit ? "snack" : mahlzeitNachUhr());
    const x = { id: neueId(), datum: d, mahlzeit: mz, name, menge: String(e.menge || "").slice(0, 60), kcal: Math.round(kcal), eiweiss: wert(e.eiweiss, 1000) ?? 0, kohlenhydrate: wert(e.kohlenhydrate, 2000) ?? 0, fett: wert(e.fett, 1000) ?? 0, quelle: "claude" };
    const ausMakros = x.eiweiss * 4 + x.kohlenhydrate * 4 + x.fett * 9;
    if (ausMakros > 60 && x.kcal > 60 && Math.abs(ausMakros - x.kcal) / x.kcal > 0.35) hinweise.push(`${name}: Kalorien und Nährwerte passen nicht zusammen (aus den Nährwerten ergeben sich ca. ${n0(ausMakros)} kcal).`);
    if (d > plusTage(heute, 7) || d < plusTage(heute, -60)) hinweise.push(`${name}: Das Datum ${d} liegt weit weg von heute.`);
    plan.eintraege.push(x);
  }
  for (const w of liste(o.wasser)) {
    const ml = wert(typeof w === "object" ? w.ml : w, 10000), d = datum(w?.datum, "Wasser");
    if (ml == null || !ml) fehler.push("Wasser: Menge in ml fehlt."); else if (d) plan.wasser.push({ datum: d, ml: Math.round(ml) });
  }
  for (const g of liste(o.gewicht)) {
    const kg = wert(typeof g === "object" ? g.kg : g, 400), d = datum(g?.datum, "Gewicht");
    if (kg == null || kg < 20) fehler.push("Gewicht: Wert in kg fehlt oder ist unplausibel."); else if (d) plan.gewicht.push({ datum: d, kg });
  }
  if (o.ziele && typeof o.ziele === "object") {
    const z = {};
    for (const [k, max] of [["kcal", 8000], ["eiweiss", 500], ["kohlenhydrate", 1200], ["fett", 400], ["wasser_ml", 8000], ["gewicht_kg", 400]]) {
      if (o.ziele[k] == null) continue;
      const v = wert(o.ziele[k], max);
      if (!v) fehler.push(`Ziel ${k}: Wert ist ungültig.`); else z[k] = k === "gewicht_kg" ? v : Math.round(v);
    }
    if (z.kcal && z.kcal < KCAL_MIN) { fehler.push(`Das Kalorienziel ${n0(z.kcal)} liegt unter ${n0(KCAL_MIN)} kcal. So tiefe Ziele übernimmt die App nicht, das gehört in ärztliche Begleitung.`); delete z.kcal; }
    if (Object.keys(z).length) plan.ziele = z;
  }
  for (const l of liste(o.lebensmittel)) {
    const name = String(l?.name || "").trim().slice(0, 120), kcal = wert(l?.kcal_100, 950);
    if (!name || kcal == null) { fehler.push(`Lebensmittel ${name || ""}: Name oder kcal_100 fehlt.`); continue; }
    plan.lebensmittel.push({ code: "eigen-" + neueId(), name, marke: "", kcal: Math.round(kcal), eiweiss: wert(l.eiweiss_100, 100) ?? 0, kohlenhydrate: wert(l.kohlenhydrate_100, 100) ?? 0, fett: wert(l.fett_100, 100) ?? 0, portion: wert(l.portion_g, 3000) || null, packung: null, einheit: "g", quelle: "claude" });
  }
  for (const id of liste(o.loeschen)) {
    if (vorhandeneIds.has(String(id))) plan.loeschen.push(String(id)); else fehler.push(`Löschen: Eintrag «${String(id).slice(0, 20)}» gibt es nicht.`);
  }
  if (typeof o.coach_notiz === "string") plan.notiz = o.coach_notiz.trim().slice(0, 1500);
  const leer = !plan.eintraege.length && !plan.wasser.length && !plan.gewicht.length && !plan.ziele && !plan.lebensmittel.length && !plan.loeschen.length && !plan.notiz;
  if (leer && !fehler.length) fehler.push("Das JSON enthält nichts, was die App kennt. Prüfe, ob die Projektanweisung in Claude hinterlegt ist.");
  return { ok: !leer, plan, fehler, hinweise };
}

export function fingerabdruck(plan) {
  const s = JSON.stringify(plan, (k, v) => (k === "id" || k === "code" ? undefined : v));
  let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36) + s.length.toString(36);
}

/* ---------- Export für Claude ---------- */
export function exportFuerClaude({ tage, heute, eintraege, tagesdaten, ziele, notiz }) {
  const von = plusTage(heute, -(tage - 1));
  const z = zieleAm(ziele, heute);
  const out = { app: "kalorien", version: 1, heute, ziele: { kcal: z.kcal, eiweiss: z.eiweiss, kohlenhydrate: z.kohlenhydrate, fett: z.fett, wasser_ml: z.wasser_ml, ...(z.gewicht_kg ? { gewicht_kg: z.gewicht_kg } : {}) }, tage: [] };
  for (let d = von; d <= heute; d = plusTage(d, 1)) {
    const es = eintraege.filter((e) => e.datum === d), t = tagesdaten.find((x) => x.datum === d);
    if (!es.length && !t) { if (d === heute) out.tage.push({ datum: d, eintraege: [] }); continue; }
    const s = summe(es);
    const x = { datum: d, total: { kcal: Math.round(s.kcal), eiweiss: Math.round(s.eiweiss), kohlenhydrate: Math.round(s.kohlenhydrate), fett: Math.round(s.fett) }, wasser_ml: t?.wasser || 0 };
    if (t?.gewicht) x.gewicht_kg = t.gewicht;
    if (tage <= 7) x.eintraege = es.map((e) => ({ id: e.id, mahlzeit: e.mahlzeit, name: e.name, menge: e.menge || undefined, ...(e.offen ? { offen: "Nährwerte noch unbekannt" } : { kcal: e.kcal, eiweiss: e.eiweiss, kohlenhydrate: e.kohlenhydrate, fett: e.fett }) }));
    out.tage.push(x);
  }
  const s = summe(eintraege.filter((e) => e.datum === heute));
  out.heute_uebrig = { kcal: Math.round(z.kcal - s.kcal), eiweiss: Math.round(z.eiweiss - s.eiweiss), kohlenhydrate: Math.round(z.kohlenhydrate - s.kohlenhydrate), fett: Math.round(z.fett - s.fett) };
  if (notiz?.text) out.letzte_coach_notiz = notiz.text;
  return `Mein Stand aus der Kalorien-App:\n\n\`\`\`json\n${JSON.stringify(out, null, 1)}\n\`\`\``;
}

/* ---------- Abend-Zusammenfassung ---------- */
export function zusammenfassung(eintraege, tagesdaten, z) {
  const s = summe(eintraege), w = tagesdaten?.wasser || 0;
  if (!eintraege.length) return { titel: "Heute noch nichts eingetragen", text: w ? `Wasser: ${n1(w / 1000)} von ${n1(z.wasser_ml / 1000)} l. Magst du dein Essen noch nachtragen?` : "Magst du dein Essen von heute noch nachtragen?" };
  const rest = Math.round(z.kcal - s.kcal);
  const titel = `${n0(s.kcal)} von ${n0(z.kcal)} kcal`;
  const zeilen = [
    rest >= 0 ? `Noch ${n0(rest)} kcal übrig.` : `${n0(-rest)} kcal über dem Ziel.`,
    `Eiweiss ${n0(s.eiweiss)}/${n0(z.eiweiss)} g, Kohlenhydrate ${n0(s.kohlenhydrate)}/${n0(z.kohlenhydrate)} g, Fett ${n0(s.fett)}/${n0(z.fett)} g`,
    `Wasser ${n1(w / 1000)}/${n1(z.wasser_ml / 1000)} l`,
  ];
  if (s.offen) zeilen.push(`${s.offen} ${s.offen === 1 ? "Scan wartet" : "Scans warten"} noch auf Nährwerte.`);
  return { titel, text: zeilen.join("\n") };
}

/* ---------- Projektanweisung für Claude ---------- */
export const PROJEKTANWEISUNG = `Du bist mein persönlicher Ernährungscoach. Ich führe mein Tagebuch in einer eigenen Kalorien-App auf dem iPhone. Du kannst die App nicht direkt lesen oder beschreiben: Ich kopiere dir meinen Stand als JSON, und du antwortest mit JSON, das ich in der App einfüge.

SO ARBEITEST DU
- Antworte auf Deutsch (Schweizer Rechtschreibung), freundlich, konkret und kurz.
- Beschreibe oder fotografiere ich Essen, schätze Menge und Nährwerte. Nenne deine wichtigste Annahme in einem Satz und gib danach sofort das JSON aus. Frage nur nach, wenn die Antwort das Ergebnis stark verändern würde.
- Schicke ich dir meinen Stand, werte ihn aus: Was läuft gut, was ist der eine nächste Schritt? Schlage passende Mahlzeiten für den Rest des Tages vor.
- Beurteile Trends über 7 Tage oder mehr, nicht einzelne Tage. Kein schlechtes Gewissen, keine Strafen, kein Ausgleichen durch Weglassen von Mahlzeiten.

ZIELE SETZEN
- Kennst du mich noch nicht, frage zuerst nach Alter, Geschlecht, Grösse, Gewicht, Alltag und Sport, Ziel, Allergien, Vorlieben sowie nach Erkrankungen, Medikamenten oder einer Schwangerschaft.
- Leite daraus realistische Tageswerte ab und erkläre sie in zwei bis drei Sätzen. Plane höchstens ein moderates Defizit. Setze nie ein Ziel unter ${KCAL_MIN} kcal, die App lehnt es ab.
- Passe Ziele frühestens nach zwei Wochen Daten an und frage mich vorher.
- Bei Erkrankungen, Schwangerschaft, unter 18 Jahren oder Anzeichen für ein gestörtes Essverhalten setze keine Ziele, sondern verweise mich an eine Ärztin, einen Arzt oder eine Ernährungsberatung.

JSON-FORMAT
Gib immer genau einen Code-Block mit gültigem JSON aus, ohne Kommentare. Lasse Felder weg, die du nicht brauchst.
\`\`\`json
{
  "app": "kalorien",
  "version": 1,
  "eintraege": [
    { "datum": "2026-01-31", "mahlzeit": "mittag", "name": "Älplermagronen mit Apfelmus", "menge": "1 Teller, ca. 400 g", "kcal": 720, "eiweiss": 26, "kohlenhydrate": 88, "fett": 29 }
  ],
  "wasser": [ { "datum": "2026-01-31", "ml": 500 } ],
  "gewicht": [ { "datum": "2026-01-31", "kg": 78.4 } ],
  "ziele": { "kcal": 2100, "eiweiss": 130, "kohlenhydrate": 230, "fett": 70, "wasser_ml": 2300, "gewicht_kg": 76 },
  "lebensmittel": [ { "name": "Mein Porridge", "kcal_100": 115, "eiweiss_100": 5, "kohlenhydrate_100": 17, "fett_100": 3, "portion_g": 350 } ],
  "loeschen": [ "id-eines-eintrags" ],
  "coach_notiz": "Kurzer Tipp, der in der App angezeigt wird."
}
\`\`\`

REGELN ZUM JSON
- mahlzeit ist "fruehstueck", "mittag", "abend" oder "snack". Alle Werte gelten für die gegessene Menge, Nährwerte in Gramm.
- datum im Format JJJJ-MM-TT. Heute steht im Feld "heute" meines letzten Stands. Bist du unsicher, lass datum weg, dann nimmt die App den heutigen Tag.
- wasser wird zum Tag dazugezählt. ziele ersetzt nur die genannten Werte.
- lebensmittel legt etwas dauerhaft in der App an, zum Beispiel ein Rezept, mit Werten pro 100 g.
- Eine Korrektur machst du so: alte id unter "loeschen", neuer Eintrag unter "eintraege". Die ids stehen in meinem Stand. Erfinde nie eine id.
- Wiederhole keine Einträge, die ich schon übernommen habe.`;
