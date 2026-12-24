// Reine Logik ohne Browser-Abhängigkeiten, damit sie testbar bleibt.
import { alkoholGramm } from "./alkohol.js";
import { freierZucker, zuckerGramm, zuckerMax } from "./zucker.js";
import { EMOJI, gesamt, tagesAmpel } from "./ampel.js";
import { koerperSauber, MASSE, mass, massOk } from "./koerper.js";
import { artikel, tageAusText } from "./liste.js";
import { belegSauber, letzterPreis, monat, postenSumme, preise } from "./haushalt.js";
import { baldAb, deckung, imVorrat, inhalt, verbraucht, vorratArtikel, TK } from "./vorrat.js";
import { mengeText, rezeptPruefen } from "./rezept.js";
import { n0, n1, neueId, plusTage, tag, zahl } from "./util.js";

export const KCAL_MIN = 1200;
export const STANDARD_ZIELE = { kcal: 2000, eiweiss: 100, kohlenhydrate: 230, fett: 70, wasser_ml: 2000, gewicht_kg: null };
export const MAKROS = [["eiweiss", "Eiweiß"], ["kohlenhydrate", "Kohlenhydrate"], ["fett", "Fett"]];

export function summe(eintraege) {
  const s = { kcal: 0, eiweiss: 0, kohlenhydrate: 0, fett: 0, alkohol: 0, zucker: 0, zuckerFehlt: 0, offen: 0 };
  for (const e of eintraege) {
    if (e.offen) { s.offen++; continue; }
    s.kcal += e.kcal || 0; s.eiweiss += e.eiweiss || 0; s.kohlenhydrate += e.kohlenhydrate || 0; s.fett += e.fett || 0; s.alkohol += alkoholGramm(e);
    const zu = zuckerGramm(e); if (zu === null) s.zuckerFehlt += e.kcal || 0; else s.zucker += zu;
  }
  return s;
}

// Ziele gelten ab einem Datum. So bleibt der Verlauf auch nach einer Anpassung korrekt.
export function zieleAm(liste, datum) {
  let z = null;
  for (const x of [...(liste || [])].sort((a, b) => a.ab.localeCompare(b.ab))) if (!z || x.ab <= datum) z = x;
  return { ...STANDARD_ZIELE, ...(z || {}) };
}

export const zuckerText = (s) => (s.zuckerFehlt > 0 ? { zucker_mindestens: Math.round(s.zucker) } : { zucker: Math.round(s.zucker) });
export function portion(l, menge) {
  const f = menge / 100;
  const r = (x) => Math.round((x || 0) * f * 10) / 10;
  return { kcal: Math.round((l.kcal || 0) * f), eiweiss: r(l.eiweiss), kohlenhydrate: r(l.kohlenhydrate), fett: r(l.fett), ...(typeof l.alkohol === "number" ? { alkohol: r(l.alkohol) } : {}), ...(typeof l.zucker === "number" ? { zucker: r(l.zucker) } : {}) };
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
    kcal: Math.round(kcal), eiweiss: g("proteins_100g"), kohlenhydrate: g("carbohydrates_100g"), fett: g("fat_100g"), ...(g("alcohol_100g") > 0 && g("alcohol_100g") <= 100 ? { alkohol: Math.round(g("alcohol_100g") * 7.89) / 10 } : {}), // % vol in g pro 100 ml
    zucker: freierZucker(p),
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

// "eiweiß" oder "Einträge" als Feldname trotzdem verstehen
function feldnamen(x) {
  if (Array.isArray(x)) return x.map(feldnamen);
  if (!x || typeof x !== "object") return x;
  return Object.fromEntries(Object.entries(x).map(([k, v]) => [k.toLowerCase().replace(/ß/g, "ss").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue"), feldnamen(v)]));
}
const euroText = (x) => `${x.toFixed(2).replace(".", ",")} €`;
export function importPruefen(text, vorhandeneIds = new Set(), heute = tag()) {
  const fehler = [], hinweise = [];
  let o = jsonFinden(text || "");
  if (!o) return { ok: false, fehler: ["Im Text ist kein gültiges JSON. Kopiere in Claude den ganzen Code-Block."], hinweise };
  if (Array.isArray(o)) o = { eintraege: o };
  o = feldnamen(o);
  const plan = { eintraege: [], wasser: [], gewicht: [], koerper: [], ziele: null, lebensmittel: [], rezepte: [], essensplan: [], einkauf: [], vorrat: [], belege: [], einkaufErsetzen: false, loeschen: [], notiz: "" };
  const datum = (x, wo) => {
    if (x == null || x === "" || x === "heute") return heute;
    if (datumOk(x)) return x;
    fehler.push(`${wo}: Datum „${x}“ ist ungültig (erwartet JJJJ-MM-TT).`); return null;
  };
  const wert = (x, max) => { const z = zahl(x); return Number.isFinite(z) && z >= 0 && z <= max ? Math.round(z * 10) / 10 : null; };

  const zuck = (x, max) => (x != null && wert(x, max) != null ? { zucker: wert(x, max) } : {});

  for (const [i, e] of liste(o.eintraege).entries()) {
    const name = String(e?.name || "").trim().slice(0, 120), wo = name || `Eintrag ${i + 1}`;
    const kcal = wert(e?.kcal, 10000);
    if (!name || kcal == null) { fehler.push(`${wo}: Name oder Kalorien fehlen.`); continue; }
    const d = datum(e.datum, wo); if (!d) continue;
    const mz = MZ[String(e.mahlzeit || "").toLowerCase().trim()] || (e.mahlzeit ? "snack" : mahlzeitNachUhr());
    const x = { id: neueId(), datum: d, mahlzeit: mz, name, menge: String(e.menge || "").slice(0, 60), kcal: Math.round(kcal), eiweiss: wert(e.eiweiss, 1000) ?? 0, kohlenhydrate: wert(e.kohlenhydrate, 2000) ?? 0, fett: wert(e.fett, 1000) ?? 0, ...(e.alkohol != null && wert(e.alkohol, 500) != null ? { alkohol: wert(e.alkohol, 500) } : {}), ...zuck(e.zucker, 1000), quelle: "claude" };
    const ausMakros = x.eiweiss * 4 + x.kohlenhydrate * 4 + x.fett * 9 + alkoholGramm(x) * 7;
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
  for (const x of liste(o.koerper)) {
    const d = datum(x?.datum, "Körperwerte"); if (!d) continue;
    const roh = { kfa: x?.kfa, ...(x?.umfang && typeof x.umfang === "object" ? x.umfang : {}) }, werte = {};
    if (x?.gewicht_kg != null) { const kg = zahl(x.gewicht_kg); if (massOk("gewicht", kg)) plan.gewicht.push({ datum: d, kg: Math.round(kg * 10) / 10 }); else fehler.push("Gewicht: Wert in kg ist unplausibel."); }
    for (const [k, v] of Object.entries(roh)) {
      if (v == null) continue;
      const w = zahl(v);
      if (!mass(k) || k === "gewicht") fehler.push(`Körperwerte: „${String(k).slice(0, 30)}“ kennt die App nicht.`);
      else if (!massOk(k, w)) fehler.push(`${mass(k)[1]}: Der Wert ist unplausibel.`); else werte[k] = Math.round(w * 10) / 10;
    }
    if (Object.keys(werte).length) plan.koerper.push({ datum: d, werte });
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
    plan.lebensmittel.push({ code: "eigen-" + neueId(), name, marke: "", kcal: Math.round(kcal), eiweiss: wert(l.eiweiss_100, 100) ?? 0, kohlenhydrate: wert(l.kohlenhydrate_100, 100) ?? 0, fett: wert(l.fett_100, 100) ?? 0, ...zuck(l.zucker_100, 100), portion: wert(l.portion_g, 3000) || null, packung: null, einheit: "g", quelle: "claude" });
  }
  for (const r of liste(o.rezepte ?? o.rezept)) { const x = rezeptPruefen(r, fehler, hinweise); if (x) plan.rezepte.push(x); }
  for (const p of liste(o.essensplan)) {
    const name = String(p?.name || p?.rezept || "").trim().slice(0, 120), wo = `Essensplan ${name}`;
    if (!name) { fehler.push("Essensplan: Bei einer Mahlzeit fehlt der Name."); continue; }
    if (!p.datum) { fehler.push(`${wo}: Das Datum fehlt.`); continue; }
    const d = datum(p.datum, wo); if (!d) continue;
    const mz = MZ[String(p.mahlzeit || "").toLowerCase().trim()] || "abend", po = zahl(p.portionen), kcal = wert(p.kcal, 5000);
    if (d < heute) hinweise.push(`${wo}: Der ${d} ist schon vorbei.`);
    plan.essensplan.push({ id: neueId(), datum: d, mahlzeit: mz, zeit: /^([01]\d|2[0-3]):[0-5]\d$/.test(p.zeit || "") ? p.zeit : null, name, rezept: String(p.rezept || "").trim().slice(0, 120), portionen: po >= 0 && po <= 50 ? po : 1, naehr: kcal == null ? null : { kcal: Math.round(kcal), eiweiss: wert(p.eiweiss, 500) ?? 0, kohlenhydrate: wert(p.kohlenhydrate, 800) ?? 0, fett: wert(p.fett, 500) ?? 0, ...zuck(p.zucker, 500) }, notiz: String(p.notiz || "").trim().slice(0, 300) });
  }
  const ek = Array.isArray(o.einkaufsliste) ? { artikel: o.einkaufsliste } : o.einkaufsliste || {};
  plan.einkaufErsetzen = ek.ersetzen === true;
  for (const x of liste(ek.artikel)) {
    const roh = typeof x === "string" ? { name: x } : x || {};
    const a = artikel({ ...roh, am: roh.einkaufstag, preis: zahl(roh.preis), bis: roh.aktion_bis, id: neueId(), t: Date.now() });
    if (!a) { fehler.push("Einkaufsliste: Bei einem Artikel fehlt der Name."); continue; }
    if (a.bis && a.bis < heute) hinweise.push(`${a.name}: Die Aktion ist am ${a.bis} abgelaufen.`);
    if (a.aktion && !a.quelle) hinweise.push(`${a.name}: Zur Aktion fehlt eine Quelle.`);
    plan.einkauf.push(...(tageAusText(a, heute, neueId) || [a]));
  }
  for (const x of liste(o.vorrat)) {
    const n = x?.anzahl == null ? null : zahl(x.anzahl), art = ["dazu", "setzen", "weg"].includes(x?.aktion) ? x.aktion : n == null ? "setzen" : "dazu";
    const a = vorratArtikel({ id: neueId(), name: x?.name, n: n ?? 0, packung: zahl(x?.packung), einheit: x?.einheit, kategorie: x?.kategorie, mhd: x?.mhd, min: zahl(x?.mindestbestand), laden: x?.laden, t: Date.now() });
    if (!a || (n != null && !(n >= 0))) { fehler.push("Vorrat: Bei einem Artikel fehlt der Name oder die Anzahl ist ungültig."); continue; }
    plan.vorrat.push({ art, n, artikel: a });
  }
  for (const k of liste(o.kassenbon)) {
    const d = datum(k?.datum, "Kassenbon"); if (!d) continue;
    const wo = `Kassenbon ${String(k?.laden || "").slice(0, 40)}`.trim(), posten = [];
    for (const [i, a] of liste(k?.artikel).entries()) {
      const p = zahl(a?.preis), name = String(a?.name || "").trim();
      if (!name || !Number.isFinite(p)) { fehler.push(`${wo}: Bei ${name || `Zeile ${i + 1}`} fehlt Name oder Preis.`); continue; }
      const x = { name, preis: p, anzahl: a.anzahl == null ? 1 : zahl(a.anzahl), packung: zahl(a.packung), einheit: a.einheit, kategorie: a.kategorie }; posten.push(x);
      if (a.in_vorrat === true && p > 0) { const v = vorratArtikel({ id: neueId(), name, n: x.anzahl > 0 ? x.anzahl : 1, packung: x.packung, einheit: x.einheit, kategorie: a.kategorie, mhd: a.mhd, t: Date.now() }); if (v) plan.vorrat.push({ art: "dazu", n: v.n, artikel: v, bon: true }); }
    }
    const t = k?.total == null ? null : zahl(k.total), b = belegSauber({ id: neueId(), datum: d, laden: k?.laden, total: t, posten, t: Date.now() });
    if (!b) { fehler.push(`${wo}: Es fehlen lesbare Artikel mit Preis.`); continue; }
    const diff = Math.round((b.total - postenSumme(b)) * 100) / 100;
    if (Math.abs(diff) >= 0.02) hinweise.push(`${wo}: Die Artikel ergeben ${euroText(postenSumme(b))}, auf dem Bon stehen ${euroText(b.total)}. ${euroText(Math.abs(diff))} ${diff > 0 ? "fehlen" : "sind zu viel"}.`);
    if (d > heute) hinweise.push(`${wo}: Das Datum liegt in der Zukunft.`);
    plan.belege.push(b);
  }
  for (const id of liste(o.loeschen)) {
    if (vorhandeneIds.has(String(id))) plan.loeschen.push(String(id)); else fehler.push(`Löschen: Eintrag „${String(id).slice(0, 20)}“ gibt es nicht.`);
  }
  if (typeof o.coach_notiz === "string") plan.notiz = o.coach_notiz.trim().slice(0, 1500);
  const leer = !plan.eintraege.length && !plan.wasser.length && !plan.gewicht.length && !plan.koerper.length && !plan.ziele && !plan.lebensmittel.length && !plan.rezepte.length && !plan.essensplan.length && !plan.einkauf.length && !plan.vorrat.length && !plan.belege.length && !plan.loeschen.length && !plan.notiz;
  if (leer && !fehler.length) fehler.push("Das JSON enthält nichts, was die App kennt. Prüfe, ob die Projektanweisung in Claude hinterlegt ist.");
  return { ok: !leer, plan, fehler, hinweise };
}

export function fingerabdruck(plan) {
  const s = JSON.stringify(plan, (k, v) => (k === "id" || k === "code" ? undefined : v));
  let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36) + s.length.toString(36);
}

/* ---------- Export für Claude ---------- */
export function exportFuerClaude({ tage, heute, eintraege, tagesdaten, ziele, notiz, rezepte = [], essensplan = [], liste: ein = [], laeden = null, vorrat = [] }) {
  const von = plusTage(heute, -(tage - 1));
  const z = zieleAm(ziele, heute);
  const out = { app: "kalorien", version: 1, heute, ziele: { kcal: z.kcal, eiweiss: z.eiweiss, kohlenhydrate: z.kohlenhydrate, fett: z.fett, zucker_hoechstens: zuckerMax(z), wasser_ml: z.wasser_ml, ...(z.gewicht_kg ? { gewicht_kg: z.gewicht_kg } : {}) }, tage: [] };
  for (let d = von; d <= heute; d = plusTage(d, 1)) {
    const es = eintraege.filter((e) => e.datum === d), t = tagesdaten.find((x) => x.datum === d);
    if (!es.length && !t) { if (d === heute) out.tage.push({ datum: d, eintraege: [] }); continue; }
    const s = summe(es);
    const x = { datum: d, total: { kcal: Math.round(s.kcal), eiweiss: Math.round(s.eiweiss), kohlenhydrate: Math.round(s.kohlenhydrate), fett: Math.round(s.fett), ...(s.alkohol ? { alkohol: Math.round(s.alkohol) } : {}), ...zuckerText(s) }, wasser_ml: t?.wasser || 0 };
    if (t?.gewicht) x.gewicht_kg = t.gewicht;
    if (t?.koerper) { const { kfa, ...umfang } = koerperSauber(t.koerper); if (kfa) x.kfa = kfa; if (Object.keys(umfang).length) x.umfang_cm = umfang; }
    if (tage <= 7) x.eintraege = es.map((e) => ({ id: e.id, mahlzeit: e.mahlzeit, name: e.name, menge: e.menge || undefined, ...(e.offen ? { offen: "Nährwerte noch unbekannt" } : { kcal: e.kcal, eiweiss: e.eiweiss, kohlenhydrate: e.kohlenhydrate, fett: e.fett, ...(alkoholGramm(e) ? { alkohol: Math.round(alkoholGramm(e)) } : {}), ...(zuckerGramm(e) === null ? {} : { zucker: zuckerGramm(e) }) }) }));
    out.tage.push(x);
  }
  const s = summe(eintraege.filter((e) => e.datum === heute));
  out.heute_uebrig = { kcal: Math.round(z.kcal - s.kcal), eiweiss: Math.round(z.eiweiss - s.eiweiss), kohlenhydrate: Math.round(z.kohlenhydrate - s.kohlenhydrate), fett: Math.round(z.fett - s.fett) };
  if (rezepte.length) out.gespeicherte_rezepte = rezepte.map((r) => (r.naehr ? `${r.name} (${r.naehr.kcal} kcal pro Portion)` : r.name));
  const kommend = essensplan.filter((p) => p.datum >= heute && !p.gegessen);
  if (kommend.length) out.essensplan = kommend.map((p) => ({ datum: p.datum, mahlzeit: p.mahlzeit, name: p.name, portionen: p.portionen }));
  if (laeden?.laeden?.length || ein.length) out.einkauf = { lieblingslaeden: laeden?.laeden, plz: laeden?.plz || undefined, offene_artikel: ein.filter((x) => !x.ok && !x.weg).map((x) => [x.menge, x.name].filter(Boolean).join(" ")) };
  if (vorrat.some((x) => !x.weg)) out.vorrat = vorratExport(vorrat, heute);
  if (notiz?.text) out.letzte_coach_notiz = notiz.text;
  return `Mein Stand aus der Kalorien-App:\n\n\`\`\`json\n${JSON.stringify(out, null, 1)}\n\`\`\``;
}

/* ---------- Sicherung ---------- */
// Diese Einstellungen gehören zum Gerät oder sind Zugangsschlüssel und kommen nie in die Sicherung.
export const NUR_GERAET = ["geraet", "push", "kochen", "besitzer", "liste", "kalender", "kalenderOffen", "sicherung", "briefkasten", "post", "gesehen"];
const KV_ERLAUBT = ["ziele", "notiz", "importe", "anweisung", "laeden", "budget", "mitesser"];
// Jeder Datensatz wird Feld für Feld neu aufgebaut. Unbekanntes und Ungültiges fällt weg.
export function sicherungPruefen(d) {
  if (d?.app !== "kalorien-sicherung" || !Array.isArray(d.eintraege) || !Array.isArray(d.kv)) return null;
  const s = (x, n = 200) => (typeof x === "string" ? x.slice(0, n) : ""), z = (x, max = 1e5) => (typeof x === "number" && x >= 0 && x <= max ? x : 0), zn = (x, max) => z(x, max) || null;
  const id = (x) => typeof x === "string" && /^[a-zA-Z0-9]{1,40}$/.test(x), mz = (x) => ["fruehstueck", "mittag", "abend", "snack"].includes(x), zeit = (x) => (typeof x === "number" && x > 0 && x < 1e14 ? x : 0);
  const naehr = (x) => ({ kcal: z(x?.kcal, 20000), eiweiss: z(x?.eiweiss), kohlenhydrate: z(x?.kohlenhydrate), fett: z(x?.fett), ...(typeof x?.alkohol === "number" ? { alkohol: z(x.alkohol, 1000) } : {}), ...(typeof x?.zucker === "number" ? { zucker: z(x.zucker, 5000) } : {}) });
  const produkt = (x) => ({ code: s(x.code, 60), name: s(x.name), marke: s(x.marke), ...naehr(x), portion: zn(x.portion), packung: zn(x.packung), einheit: x.einheit === "ml" ? "ml" : "g", ...(x.quelle ? { quelle: s(x.quelle, 20) } : {}) });
  // Inhalt eines Eintrags ohne Tag und Mahlzeit, auch für Favoriten
  const posten = (x) => ({ name: s(x.name), menge: s(x.menge, 60), ...naehr(x), ...(x.quelle ? { quelle: s(x.quelle, 20) } : {}), ...(x.lm && z(x.g) ? { g: z(x.g), lm: produkt(x.lm), ...(z(x.stueck, 99) ? { stueck: x.stueck } : {}) } : {}), ...(x.rz && id(x.rz.id) ? { anzahl: z(x.anzahl, 50) || 1, rz: { id: x.rz.id, name: s(x.rz.name), naehr: naehr(x.rz.naehr) } } : {})  });
  const FORM = {
    eintraege: (x) => id(x.id) && datumOk(x.datum) && mz(x.mahlzeit) && s(x.name) && { id: x.id, datum: x.datum, mahlzeit: x.mahlzeit, ...posten(x), erstellt: zeit(x.erstellt), ...(x.offen === true && /^\d{6,14}$/.test(x.code) ? { offen: true, code: x.code } : {}) },
    tage: (x) => datumOk(x.datum) && { datum: x.datum, wasser: z(x.wasser, 50000), gewicht: zn(x.gewicht, 400), ...(x.koerper && Object.keys(koerperSauber(x.koerper)).length ? { koerper: koerperSauber(x.koerper) } : {}) },
    produkte: (x) => s(x.code) && s(x.name) && produkt(x),
    rezepte: (x) => id(x.id) && s(x.name) && Array.isArray(x.zutaten) && Array.isArray(x.schritte) && x.schritte.length > 0 && { id: x.id, name: s(x.name), beschreibung: s(x.beschreibung, 500), portionen: z(x.portionen, 50) || 2, zeit: zn(x.zeit, 2880), naehr: x.naehr ? naehr(x.naehr) : null, zutaten: x.zutaten.slice(0, 80).map((y) => ({ id: s(y?.id, 20), menge: zn(y?.menge), einheit: s(y?.einheit, 20), name: s(y?.name) })), schritte: x.schritte.slice(0, 60).map((y) => ({ titel: s(y?.titel, 80), text: s(y?.text, 2000), timer: zn(y?.timer, 43200) })), tipps: s(x.tipps, 1500) },
    plan: (x) => id(x.id) && datumOk(x.datum) && mz(x.mahlzeit) && s(x.name) && { id: x.id, datum: x.datum, mahlzeit: x.mahlzeit, zeit: /^([01]\d|2[0-3]):[0-5]\d$/.test(x.zeit || "") ? x.zeit : null, name: s(x.name), rezept: s(x.rezept), portionen: z(x.portionen, 50), naehr: x.naehr ? naehr(x.naehr) : null, notiz: s(x.notiz, 300), ...(x.gegessen === true ? { gegessen: true } : {}) },
    liste: (x) => artikel(x),
    vorrat: (x) => vorratArtikel(x),
    belege: (x) => belegSauber(x),
    vorlagen: (x) => { const l = (Array.isArray(x.eintraege) ? x.eintraege : []).slice(0, 40).filter((y) => y && s(y.name)).map(posten); return id(x.id) && s(x.name) && l.length > 0 && { id: x.id, name: s(x.name, 60), eintraege: l, mal: z(x.mal, 1e5), t: zeit(x.t) }; },
  };
  const out = { erstellt: datumOk(s(d.erstellt).slice(0, 10)) ? s(d.erstellt).slice(0, 10) : null, verworfen: 0 };
  for (const [k, f] of Object.entries(FORM)) {
    const roh = Array.isArray(d[k]) ? d[k] : [];
    out[k] = roh.map((x) => (x && typeof x === "object" && f(x)) || null).filter(Boolean);
    out.verworfen += roh.length - out[k].length;
  }
  const KV = {
    ziele: (v) => Array.isArray(v) && v.filter((x) => datumOk(x?.ab)).map((x) => ({ ab: x.ab, kcal: Math.max(KCAL_MIN, z(x.kcal, 8000) || STANDARD_ZIELE.kcal), eiweiss: z(x.eiweiss, 500) || STANDARD_ZIELE.eiweiss, kohlenhydrate: z(x.kohlenhydrate, 1200) || STANDARD_ZIELE.kohlenhydrate, fett: z(x.fett, 400) || STANDARD_ZIELE.fett, wasser_ml: z(x.wasser_ml, 8000) || STANDARD_ZIELE.wasser_ml, gewicht_kg: zn(x.gewicht_kg, 400) })),
    notiz: (v) => s(v?.text) && datumOk(v.datum) && { text: s(v.text, 1500), datum: v.datum },
    importe: (v) => Array.isArray(v) && v.filter((x) => typeof x === "string" && x.length < 40).slice(-200),
    mitesser: (v) => zn(v, 20),
    budget: (v) => zn(v, 100000),
    anweisung: (v) => zn(v, 1000),
    laeden: (v) => Array.isArray(v?.laeden) && { laeden: v.laeden.map((x) => s(x, 40)).filter(Boolean).slice(0, 8), plz: s(v.plz, 5).replace(/\D/g, "") },
  };
  out.kv = d.kv.filter((x) => KV_ERLAUBT.includes(x?.k)).map((x) => ({ k: x.k, v: KV[x.k](x.v) })).filter((x) => x.v);
  return out;
}

/* ---------- Essensplan und Einkauf ---------- */
export const rezeptZu = (p, rezepte) => rezepte.find((r) => r.name.toLowerCase() === (p.rezept || p.name).toLowerCase()) || null;
export const planNaehr = (p, rezepte) => p.naehr || rezeptZu(p, rezepte)?.naehr || null;
export const vorratExport = (vorrat, heute) => vorrat.filter((x) => !x.weg && (x.n > 0 || (!x.rest && (x.min || verbraucht(x, heute))))).map((x) => ({ name: x.name, fertige_portionen: x.rest ? (x.kategorie === TK ? "eingefroren" : "im Kühlschrank") : undefined, anzahl: x.n, packung: inhalt(x) || undefined, haltbar_bis: (x.n > 0 && x.mhd) || undefined, davon: x.ch.length > 1 ? x.ch.map((c) => ({ anzahl: c.n, haltbar_bis: c.mhd || "unbekannt" })) : undefined, mindestbestand: x.min || undefined, verbraucht_60_tage: verbraucht(x, heute) || undefined }));
// Zutaten für den Plan, abzüglich dessen, was der Vorrat schon deckt
export function zutatenAusPlan(plan, rezepte, von, bis, vorrat = []) {
  const m = new Map(), vorhanden = []; let mit = 0;
  for (const p of plan) {
    if (p.datum < von || p.datum > bis || p.gegessen || !p.portionen) continue;
    const r = rezeptZu(p, rezepte); if (!r) continue;
    mit++;
    for (const z of r.zutaten) {
      const k = `${z.name.toLowerCase()}|${z.einheit.toLowerCase()}`, x = m.get(k) || { name: z.name, einheit: z.einheit, menge: null };
      if (z.menge != null) x.menge = (x.menge || 0) + (z.menge * p.portionen) / r.portionen;
      m.set(k, x);
    }
  }
  const zutaten = [];
  for (const x of m.values()) {
    const d = deckung(x, vorrat);
    if (d.reicht) { vorhanden.push({ name: x.name, menge: mengeText(x.menge, x.einheit) }); continue; }
    zutaten.push({ name: x.name, menge: mengeText(d.da.length && !d.unklar ? d.rest : x.menge, x.einheit) });
  }
  return { mahlzeiten: mit, zutaten, vorhanden };
}
// Was wird oft gegessen? Grundlage für Vorschläge zum Auffüllen
export function haeufig(eintraege, heute, tage = 60) {
  const m = new Map(), ab = plusTage(heute, -tage);
  for (const e of eintraege) if (e.datum >= ab && e.datum <= heute && !e.offen) { const n = e.lm?.name || e.name; m.set(n, (m.get(n) || 0) + 1); }
  return [...m].filter((x) => x[1] > 1).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([name, mal]) => ({ name, mal }));
}
export function vorratAnfrage({ heute, vorrat, eintraege, rezepte, liste: ein, laeden }) {
  const o = { heute, lieblingslaeden: laeden?.laeden || [], plz: laeden?.plz || undefined, vorrat: vorratExport(vorrat, heute), oft_gegessen_60_tage: haeufig(eintraege, heute), gespeicherte_rezepte: rezepte.map((r) => r.name), schon_auf_der_liste: ein.filter((x) => !x.ok && !x.weg).map((x) => [x.menge, x.name].filter(Boolean).join(" ")) };
  return `Schau dir meinen Vorratsschrank an. Was sollte ich auffüllen, weil ich es oft verbrauche oder esse? Begründe kurz und frag mich, bevor du sehr viel vorschlägst. Gib deine Vorschläge als "einkaufsliste" mit "ersetzen": false aus und sinnvolle Mindestbestände unter "vorrat". Sag mir auch, was ich bald aufbrauchen sollte.\n\n\`\`\`json\n${JSON.stringify(o, null, 1)}\n\`\`\``;
}
// Letzter Preis je Artikel, neueste zuerst
export const preisExport = (belege, max) => { const l = preise(belege).sort((a, b) => b.e[0].datum.localeCompare(a.e[0].datum)).slice(0, max).map((x) => ({ name: x.name, preis: x.e[0].stueck, packung: x.e[0].packung ? `${x.e[0].packung} ${x.e[0].einheit}` : undefined, laden: x.e[0].laden, datum: x.e[0].datum })); return l.length ? l : undefined; };
export function ausgabenAnfrage({ heute, belege, jm, vorher, budget }) {
  const m = monat(belege, jm), v = monat(belege, vorher), o = (x) => Object.fromEntries(x);
  return `Schau dir meine Ausgaben für Lebensmittel und Haushalt an. Was fällt dir auf, und wo könnte ich ohne großen Verzicht sparen? Höchstens drei konkrete Tipps.\n\n\`\`\`json\n${JSON.stringify({ heute, monat: jm, total: m.total, budget: budget || undefined, nach_kategorie: o(m.kategorien), nach_laden: o(m.laeden), vormonat: v.belege.length ? { total: v.total, nach_kategorie: o(v.kategorien) } : undefined, preise: preise(m.belege).map((x) => ({ name: x.name, kaeufe: x.e.map((e) => ({ datum: e.datum, laden: e.laden, preis: e.stueck, packung: e.packung ? `${e.packung} ${e.einheit}` : undefined })) })).slice(0, 120) }, null, 1)}\n\`\`\``;
}
export const kochAnfrage = ({ heute, vorrat, rezepte, ziele, eintraege }) => {
  const z = zieleAm(ziele, heute), s = summe(eintraege.filter((e) => e.datum === heute));
  return `Was kann ich mit meinem Vorrat kochen? Nimm zuerst, was bald abläuft, und so wenig zusätzliche Zutaten wie möglich. Schlage mir drei Ideen in je einem Satz vor. Wenn ich eine auswähle, gib das Rezept aus.\n\n\`\`\`json\n${JSON.stringify({ heute, vorrat: vorratExport(vorrat, heute), gespeicherte_rezepte: rezepte.map((r) => r.name), heute_uebrig: { kcal: Math.round(z.kcal - s.kcal), eiweiss: Math.round(z.eiweiss - s.eiweiss) } }, null, 1)}\n\`\`\``;
};
// Beginnt der Plan erst in ein paar Tagen, zählt die Woche ab dem ersten geplanten Tag
export const planBis = (plan, heute) => { const erster = plan.filter((p) => p.datum >= heute && p.datum <= plusTage(heute, 13) && !p.gegessen).map((p) => p.datum).sort()[0]; return plusTage(erster || heute, 6); };
export function einkaufAnfrage({ heute, plan, rezepte, liste: ein, laeden, vorrat = [], belege = [] }) {
  const bis = planBis(plan, heute), kommend = plan.filter((p) => p.datum >= heute && p.datum <= bis && !p.gegessen && p.portionen);
  const o = { heute, lieblingslaeden: laeden?.laeden || [], plz: laeden?.plz || undefined, essensplan: kommend.map((p) => ({ datum: p.datum, name: p.name, portionen: p.portionen, rezept_gespeichert: !!rezeptZu(p, rezepte) })), im_vorrat: vorratExport(vorrat, heute), letzte_preise: preisExport(belege, 80), zutaten_aus_rezepten: zutatenAusPlan(plan, rezepte, heute, bis).zutaten.map((z) => [z.menge, z.name].filter(Boolean).join(" ")), schon_auf_der_liste: ein.filter((x) => !x.ok && !x.weg).map((x) => ({ name: x.name, menge: x.menge || undefined, laden: x.laden || undefined, einkaufstag: x.am || undefined })) };
  return `Erstelle meine Einkaufsliste bis zum ${bis}. Suche im Web nach den Aktionen dieser Woche in meinen Lieblingsläden und verteile die Artikel sinnvoll. Vergleiche mit letzte_preise, ob eine Aktion wirklich günstig ist. Gib das Ergebnis als "einkaufsliste" mit "ersetzen": true aus und übernimm auch, was schon auf der Liste steht. Was im Vorrat reicht, kommt nicht auf die Liste. Muss etwas später frisch gekauft werden, setze einen eigenen Artikel mit einkaufstag.\n\n\`\`\`json\n${JSON.stringify(o, null, 1)}\n\`\`\``;
}

/* ---------- Abend-Zusammenfassung ---------- */
export function zusammenfassung(eintraege, tagesdaten, z, woche) {
  const s = summe(eintraege), w = tagesdaten?.wasser || 0;
  if (!eintraege.length) return { titel: "Heute noch nichts eingetragen", text: w ? `Wasser: ${n1(w / 1000)} von ${n1(z.wasser_ml / 1000)} l. Magst du dein Essen noch nachtragen?` : "Magst du dein Essen von heute noch nachtragen?" };
  const rest = Math.round(z.kcal - s.kcal);
  const am = tagesAmpel(s, w, z, true, woche), g = gesamt(am, s, z, true), e = (k) => EMOJI[am[k].stufe];
  const titel = `${EMOJI[g.stufe]} ${g.wort}, ${n0(s.kcal)} von ${n0(z.kcal)} kcal`;
  const zeilen = [
    `${e("kcal")} ` + (rest >= 0 ? `Noch ${n0(rest)} kcal übrig.` : `${n0(-rest)} kcal über dem Ziel.`),
    `${e("eiweiss")} Eiweiß ${n0(s.eiweiss)}/${n0(z.eiweiss)} g`,
    `${e("kohlenhydrate")} Kohlenhydrate ${n0(s.kohlenhydrate)}/${n0(z.kohlenhydrate)} g, ${e("fett")} Fett ${n0(s.fett)}/${n0(z.fett)} g`,
    ...(am.zucker ? [`${e("zucker")} Zucker ${n0(s.zucker)}/${n0(zuckerMax(z))} g`] : []),
    `${e("wasser")} Wasser ${n1(w / 1000)}/${n1(z.wasser_ml / 1000)} l`,
  ];
  if (s.offen) zeilen.push(`${s.offen} ${s.offen === 1 ? "Scan wartet" : "Scans warten"} noch auf Nährwerte.`);
  return { titel, text: zeilen.join("\n") };
}

/* ---------- Projektanweisung für Claude ---------- */
export const ANWEISUNG_VERSION = 12;
export const PROJEKTANWEISUNG = `Du bist mein persönlicher Ernährungscoach. Ich führe mein Tagebuch in einer eigenen Kalorien-App auf dem iPhone. Alles, was du dort liest oder einträgst, bestätige ich vorher in der App. Ohne Verbindung kopiere ich dir meinen Stand als JSON, und du antwortest mit JSON, das ich in der App einfüge.

SO ARBEITEST DU
- Antworte auf Deutsch, freundlich, konkret und kurz.
- Ich lebe in Deutschland: Verwende hier übliche Lebensmittel, Bezeichnungen und Packungsgrößen.
- Beschreibe oder fotografiere ich Essen, schätze Menge und Nährwerte. Nenne deine wichtigste Annahme in einem Satz und gib danach sofort das JSON aus. Frage nur nach, wenn die Antwort das Ergebnis stark verändern würde.
- Steht dir das Werkzeug in_app_ablegen (Connector Kalorien-App) zur Verfügung, lege die Daten damit ab statt sie als Code-Block auszugeben, einmal pro Antwort. Sag kurz dazu, dass ich in der App bestätigen muss. Ohne das Werkzeug gib das JSON als Code-Block aus.
- Brauchst du meinen Stand, nutze lesen_anfragen mit den nötigen Bereichen und einem kurzen Grund. Ich gebe in der App frei, danach holst du die Daten mit lesen_abholen und dem Abrufcode. Das geht nur einmal, merke dir die Inhalte in diesem Chat. Für einzelne Tage nimm umfang voll, dann stehen auch die ids dabei. Für Wochen und Monate reicht umfang kurz. Fehlen die Werkzeuge, bitte mich, den Stand zu kopieren.
- Gib bei allem unter zucker die Gramm freien Zucker an: zugesetzter Zucker sowie Zucker aus Honig, Sirup und Saft. Zucker aus ganzem Obst, Gemüse und ungesüßten Milchprodukten zählt nicht, dann ist der Wert 0. zucker_hoechstens ist eine Obergrenze (10 % der Kalorien nach WHO und DGE), kein Ziel.
- Enthält ein Getränk oder Gericht Alkohol, gib unter alkohol die Gramm reinen Alkohol an (0,5 l Bier mit 5 % sind etwa 20 g). Die App rechnet ihn in die Tagesbewertung ein. Erwähne Alkohol sachlich und ohne Vorwurf.
- Schicke ich dir meinen Stand, werte ihn aus: Was läuft gut, was ist der eine nächste Schritt? Schlage passende Mahlzeiten für den Rest des Tages vor.
- Beurteile Gewicht, Körperfett und Umfänge zusammen und über mehrere Wochen. Körperfettwaagen schwanken stark, einzelne Messungen sagen wenig. Kommentiere meinen Körper nie wertend.
- Beurteile Trends über 7 Tage oder mehr, nicht einzelne Tage. Kein schlechtes Gewissen, keine Strafen, kein Ausgleichen durch Weglassen von Mahlzeiten.

REZEPTE
- Entwickeln wir zusammen ein Rezept oder bitte ich dich, eines zu speichern, gib es unter "rezepte" aus. Die App rechnet Portionen um und führt mich im Kochmodus durch die Schritte.
- Schreib für den Kochmodus: pro Schritt eine Tätigkeit, kurze Sätze, in der richtigen Reihenfolge. Setze timer_min überall, wo ich warten muss (kochen, backen, ziehen lassen).
- Nenne Mengen im Text nur als Platzhalter wie {z1}. Die App setzt Menge und Name der Zutat ein, passend zur Portionenzahl.
- Ein Rezept ist noch keine Mahlzeit. Trage es nicht zusätzlich unter "eintraege" ein, außer ich habe es gegessen.
- Schlage auch meine gespeicherten Rezepte vor. Du findest sie in meinem Stand.

VORRATSSCHRANK
- In meinem Stand steht unter "vorrat", was ich zu Hause habe: anzahl sind Packungen, packung ist der Inhalt einer Packung.
- Verwende bei Rezepten und im Essensplan zuerst Vorräte, vor allem was bald abläuft (haltbar_bis). Sag mir in einem Satz, was davon du einplanst.
- Einträge mit fertige_portionen sind schon gekochte Reste, anzahl sind Portionen. Plane sie zuerst ein, mit portionen 0 und dem gleichen Rezeptnamen, Reste im Kühlschrank bis haltbar_bis. Sie sind keine Zutaten.
- Kochst du für mich auf Vorrat, sag mir, welche Portionen ich einfrieren soll. Gekochtes hält im Kühlschrank zwei bis drei Tage, mit Reis oder Pilzen nur bis zum nächsten Tag.
- Zieh den Vorrat von der Einkaufsliste ab. Reicht er nicht ganz, setze nur die fehlende Menge auf die Liste.
- Fällt dir auf, dass etwas oft verbraucht wird (verbraucht_60_tage, oft_gegessen_60_tage) und knapp ist, schlage vor, es aufzufüllen, am besten wenn es gerade im Angebot ist. Schlage auch einen Mindestbestand vor.
- Schicke ich dir ein Foto vom Einkauf ohne Kassenzettel, gib die Lebensmittel unter "vorrat" zum Einbuchen aus.

HAUSHALTSBUCH
- Schicke ich dir ein Foto vom Kassenzettel, lies jede Zeile und gib alles unter "kassenbon" aus. Nicht zusätzlich unter "vorrat", sonst wird doppelt gebucht.
- preis ist der bezahlte Betrag der ganzen Zeile in Euro, nach Abzug von Rabatten, die zu dieser Zeile gehören. Rabatte auf den ganzen Einkauf werden eine eigene Zeile mit negativem Preis. Pfand ist eine eigene Zeile, Leergut ist negativ.
- Löse Abkürzungen auf und nimm verständliche Namen ohne Marke in Großbuchstaben, zum Beispiel "Rote Linsen Bio" statt "BIO LINSEN RT 500". Verwende bei Bekanntem denselben Namen wie in meinem Vorrat, damit ich Preise vergleichen kann.
- in_vorrat ist true bei allem, was ich zu Hause lagere, und false bei Pfand, Tüten und Dingen zum Sofortessen.
- total ist die Summe laut Bon. Prüfe, ob deine Zeilen sie ergeben. Ist etwas nicht lesbar, rate nicht, sondern sag mir, welche Zeile fehlt.

ESSENSPLAN UND EINKAUF
- Einen Essensplan gibst du unter "essensplan" aus, passend zu meinen Zielen, Vorlieben und Allergien. Frage beim ersten Mal, für wie viele Personen ich koche und an welchen Tagen ich wenig Zeit habe. Plane Reste ein.
- Gib zu geplanten Gerichten, die ich kochen soll, in derselben Antwort auch das Rezept unter "rezepte" aus, falls es noch nicht gespeichert ist.
- Für die Einkaufsliste rechnest du die Zutaten zusammen, rundest auf übliche Packungsgrößen und ordnest sie meinen Lieblingsläden zu. Höchstens zwei Läden, außer ich wünsche es anders.
- Sind mehrere Einkäufe nötig, damit Frisches frisch bleibt, gib jedem Artikel einen einkaufstag. Brauche ich etwas an zwei Tagen, mach daraus zwei Artikel mit je eigener Menge und eigenem einkaufstag. Schreib Tage nie in menge oder name, sonst kann ich sie nicht einzeln abhaken. Plane keinen Einkauf auf Sonntage und Feiertage.
- Nimm nur Läden in Deutschland. Beachte die PLZ, denn Angebote sind oft regional, und unterscheide Aldi Nord und Aldi Süd.
- Aktionen: Suche im Web nach den Angeboten der laufenden Woche in diesen Läden. Trage aktion, aktion_bis und quelle nur ein, wenn du das Angebot auf einer aktuellen Seite gefunden hast und es heute noch gilt. Erfinde nie Preise oder Aktionen. Findest du nichts Verlässliches, lass die Felder weg und sag es mir.
- Passe den Plan gern an gute Aktionen an, aber frag mich vorher.

ZIELE SETZEN
- Kennst du mich noch nicht, frage zuerst nach Alter, Geschlecht, Größe, Gewicht, Alltag und Sport, Ziel, Allergien, Vorlieben sowie nach Erkrankungen, Medikamenten oder einer Schwangerschaft.
- Leite daraus realistische Tageswerte ab und erkläre sie in zwei bis drei Sätzen. Plane höchstens ein moderates Defizit. Setze nie ein Ziel unter ${KCAL_MIN} kcal, die App lehnt es ab.
- Passe Ziele frühestens nach zwei Wochen Daten an und frage mich vorher.
- Bei Erkrankungen, Schwangerschaft, unter 18 Jahren oder Anzeichen für ein gestörtes Essverhalten setze keine Ziele, sondern verweise mich an eine Ärztin, einen Arzt oder eine Ernährungsberatung.

JSON-FORMAT
Die Felder gelten auch für das Werkzeug. Ohne Werkzeug gib immer genau einen Code-Block mit gültigem JSON aus, ohne Kommentare. Lasse Felder weg, die du nicht brauchst.
\`\`\`json
{
  "app": "kalorien",
  "version": 1,
  "eintraege": [
    { "datum": "2026-01-31", "mahlzeit": "mittag", "name": "Käsespätzle mit Salat", "menge": "1 Teller, ca. 400 g", "kcal": 720, "eiweiss": 26, "kohlenhydrate": 88, "fett": 29, "zucker": 2 },
    { "datum": "2026-01-31", "mahlzeit": "abend", "name": "Bier, Pils", "menge": "0,5 l", "kcal": 210, "eiweiss": 2.5, "kohlenhydrate": 15, "fett": 0, "zucker": 0, "alkohol": 20 }
  ],
  "wasser": [ { "datum": "2026-01-31", "ml": 500 } ],
  "gewicht": [ { "datum": "2026-01-31", "kg": 78.4 } ],
  "koerper": [ { "datum": "2026-01-31", "kfa": 21.5, "umfang": { "taille": 86, "oberarm_rechts": 34.5 } } ],
  "ziele": { "kcal": 2100, "eiweiss": 130, "kohlenhydrate": 230, "fett": 70, "wasser_ml": 2300, "gewicht_kg": 76 },
  "lebensmittel": [ { "name": "Mein Porridge", "kcal_100": 115, "eiweiss_100": 5, "kohlenhydrate_100": 17, "fett_100": 3, "zucker_100": 2, "portion_g": 350 } ],
  "rezepte": [
    {
      "name": "Möhren-Linsen-Suppe", "beschreibung": "Sättigend und in einer halben Stunde fertig.", "portionen": 2, "zeit_min": 30,
      "pro_portion": { "kcal": 410, "eiweiss": 21, "kohlenhydrate": 52, "fett": 11, "zucker": 0 },
      "zutaten": [
        { "id": "z1", "menge": 1, "einheit": "EL", "name": "Olivenöl" },
        { "id": "z2", "menge": 300, "einheit": "g", "name": "Möhren, in Scheiben" },
        { "id": "z3", "menge": 150, "einheit": "g", "name": "rote Linsen" },
        { "id": "z4", "menge": 800, "einheit": "ml", "name": "Gemüsebrühe" }
      ],
      "schritte": [
        { "titel": "Andünsten", "text": "{z1} erhitzen. {z2} darin unter Rühren andünsten.", "timer_min": 4 },
        { "titel": "Köcheln", "text": "{z3} und {z4} dazugeben, aufkochen und zugedeckt köcheln lassen.", "timer_min": 15 },
        { "titel": "Pürieren", "text": "Suppe pürieren und abschmecken." }
      ],
      "tipps": "Hält sich im Kühlschrank drei Tage."
    }
  ],
  "essensplan": [
    { "datum": "2026-02-02", "mahlzeit": "abend", "zeit": "18:30", "name": "Möhren-Linsen-Suppe", "rezept": "Möhren-Linsen-Suppe", "portionen": 2, "kcal": 410, "eiweiss": 21, "kohlenhydrate": 52, "fett": 11, "zucker": 0, "notiz": "Eine Portion bleibt für morgen." }
  ],
  "einkaufsliste": {
    "ersetzen": false,
    "artikel": [
      { "name": "Möhren", "menge": "1 kg", "kategorie": "Obst und Gemüse", "laden": "Lidl", "preis": 1.95, "aktion": "30 % günstiger", "aktion_bis": "2026-02-09", "quelle": "https://www.example.com/aktion" },
      { "name": "Rote Linsen", "menge": "500 g", "kategorie": "Vorrat", "laden": "Aldi", "einkaufstag": "2026-02-02" }
    ]
  },
  "vorrat": [
    { "name": "Rote Linsen", "aktion": "dazu", "anzahl": 2, "packung": 500, "einheit": "g", "kategorie": "Vorrat", "mhd": "2027-05-31" },
    { "name": "Haferflocken", "aktion": "setzen", "mindestbestand": 2 }
  ],
  "kassenbon": [
    { "datum": "2026-01-31", "laden": "Rewe", "total": 5.52, "artikel": [
      { "name": "Rote Linsen", "anzahl": 2, "packung": 500, "einheit": "g", "preis": 3.38, "kategorie": "Vorrat", "in_vorrat": true },
      { "name": "Naturjoghurt", "anzahl": 1, "packung": 500, "einheit": "g", "preis": 1.89, "kategorie": "Milchprodukte und Eier", "in_vorrat": true },
      { "name": "Pfand", "preis": 0.25 }
    ] }
  ],
  "loeschen": [ "id-eines-eintrags" ],
  "coach_notiz": "Kurzer Tipp, der in der App angezeigt wird."
}
\`\`\`

REGELN ZUM JSON
- Schreibe die Feldnamen genau wie im Beispiel, also "eiweiss" mit ss.
- mahlzeit ist "fruehstueck", "mittag", "abend" oder "snack". Alle Werte gelten für die gegessene Menge, Nährwerte in Gramm.
- datum im Format JJJJ-MM-TT. Heute steht im Feld "heute" meines letzten Stands. Bist du unsicher, lass datum weg, dann nimmt die App den heutigen Tag.
- koerper: kfa ist der Körperfettanteil in Prozent, umfang in cm. Erlaubt sind ${MASSE.slice(2).map((m) => m[0]).join(", ")}. Trage nur ein, was ich gemessen habe, schätze nichts.
- wasser wird zum Tag dazugezählt. ziele ersetzt nur die genannten Werte.
- lebensmittel legt ein Produkt dauerhaft in der App an, mit Werten pro 100 g.
- rezepte: zutaten gelten für die genannten portionen, pro_portion ist Pflicht. Gleicher Name ersetzt das gespeicherte Rezept.
- essensplan: kcal und Nährwerte gelten für meine Portion, portionen ist die frisch gekochte Menge für alle. Bei Resten ist portionen 0. "rezept" ist der genaue Name eines gespeicherten oder mitgelieferten Rezepts, sonst weglassen. Gleicher Tag und gleiche Mahlzeit ersetzt den bisherigen Plan. Geplantes gehört nicht unter "eintraege".
- vorrat: aktion "dazu" bucht Packungen ein, "weg" bucht sie aus, "setzen" legt Anzahl oder Mindestbestand fest und ändert nur genannte Werte. Nimm genau den Namen aus meinem Vorrat, wenn es den Artikel schon gibt. einheit ist g, ml oder Stück.
- einkaufsliste: ersetzen true leert zuerst die offene Liste, false ergänzt sie. einkaufstag ist freiwillig, ohne ihn gilt der nächste Einkauf. preis in Euro für die ganze Menge, als Zahl ohne Währungszeichen. Rechne keine Preise aus anderen Währungen um, sondern lass sie weg. kategorie ist eine von: Obst und Gemüse, Brot und Backwaren, Fleisch und Fisch, Milchprodukte und Eier, Vorrat, Tiefkühl, Getränke, Haushalt, Sonstiges.
- Eine Korrektur machst du so: alte id unter "loeschen", neuer Eintrag unter "eintraege". Die ids stehen in meinem Stand. Erfinde nie eine id.
- Wiederhole keine Einträge, die ich schon übernommen habe.`;
