// Lesen auf Anfrage: Claude bittet um Daten, der Mensch gibt sie in der App einmalig frei.
// Prüfung der Anfrage läuft auf dem Server, das Zusammenstellen der Daten nur auf dem iPhone.
import { alkoholGramm } from "./alkohol.js";
import { zuckerGramm, zuckerMax } from "./zucker.js";
import { preisExport, planNaehr, summe, zuckerText, vorratExport, zieleAm } from "./logik.js";
import { koerperSauber } from "./koerper.js";
import { monat } from "./haushalt.js";
import { alsDatum, datumText, plusTage, tag } from "./util.js";

export const BEREICHE = { tagebuch: "Tagebuch und Ziele", koerper: "Gewicht und Körperwerte", plan: "Essensplan und Rezeptnamen", vorrat: "Vorrat und Einkaufsliste", ausgaben: "Ausgaben und Preise" };
export const MIT_ZEITRAUM = ["tagebuch", "koerper", "ausgaben"];
export const LESE_MAX = 90000, GILT = 86400e3;
const datumOk = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && tag(alsDatum(s)) === s;
const tageZwischen = (von, bis) => Math.round((alsDatum(bis) - alsDatum(von)) / 86400e3) + 1;

export function anfragePruefen(a, heute = tag()) {
  const fehler = [], bereiche = [...new Set(Array.isArray(a?.bereiche) ? a.bereiche : [])].filter((b) => Object.hasOwn(BEREICHE, b));
  if (!bereiche.length) fehler.push(`Gib unter bereiche mindestens eines an: ${Object.keys(BEREICHE).join(", ")}.`);
  for (const k of ["von", "bis"]) if (a?.[k] != null && !datumOk(a[k])) fehler.push(`${k}: Datum ist ungültig (erwartet JJJJ-MM-TT).`);
  if (a?.umfang != null && !["kurz", "voll"].includes(a.umfang)) fehler.push("umfang muss kurz oder voll sein.");
  if (fehler.length) return { fehler };
  const bis = a.bis || heute, von = a.von || plusTage(bis, -6);
  if (von > bis) return { fehler: ["von liegt nach bis."] };
  if (tageZwischen(von, bis) > 400) return { fehler: ["Der Zeitraum ist zu lang, höchstens 400 Tage."] };
  // Einzelne Einträge nur für kurze Zeiträume, sonst reichen Tagessummen
  return { anfrage: { bereiche, von, bis, umfang: a.umfang || (tageZwischen(von, bis) <= 7 ? "voll" : "kurz"), grund: typeof a.grund === "string" ? a.grund.trim().slice(0, 300) : "" } };
}
const zeitraum = (a) => { const o = { day: "numeric", month: "long" }; return a.von === a.bis ? ` vom ${datumText(a.von, o)}` : ` vom ${datumText(a.von, o)} bis ${datumText(a.bis, o)}`; };
export const bereichText = (b, a) => BEREICHE[b] + (MIT_ZEITRAUM.includes(b) ? zeitraum(a) : "");

const rund = (s) => ({ kcal: Math.round(s.kcal || 0), eiweiss: Math.round(s.eiweiss || 0), kohlenhydrate: Math.round(s.kohlenhydrate || 0), fett: Math.round(s.fett || 0) });
const alk = (g) => (g ? { alkohol: Math.round(g) } : {});
const imZeitraum = (l, a) => l.filter((x) => x.datum >= a.von && x.datum <= a.bis);
function tagebuch(a, d) {
  const out = [];
  for (let t = a.von; t <= a.bis; t = plusTage(t, 1)) {
    const es = d.eintraege.filter((e) => e.datum === t), w = d.tage.find((x) => x.datum === t)?.wasser || 0; if (!es.length && !w) continue;
    out.push({ datum: t, total: { ...rund(summe(es)), ...alk(summe(es).alkohol), ...zuckerText(summe(es)) }, wasser_ml: w, ...(a.umfang === "voll" ? { eintraege: es.map((e) => ({ id: e.id, mahlzeit: e.mahlzeit, name: e.name, menge: e.menge || undefined, ...(e.offen ? { offen: "Nährwerte noch unbekannt" } : { ...rund(e), ...alk(alkoholGramm(e)), ...(zuckerGramm(e) === null ? {} : { zucker: zuckerGramm(e) }) }) })) } : {}) });
  }
  return out;
}
export function leseDaten(a, d, heute = tag()) {
  const o = { app: "kalorien", heute }, da = (b) => a.bereiche.includes(b); if (a.bereiche.some((b) => MIT_ZEITRAUM.includes(b))) o.zeitraum = { von: a.von, bis: a.bis };
  if (da("koerper")) o.koerper = imZeitraum(d.tage, a).sort((x, y) => x.datum.localeCompare(y.datum)).map((t) => { const { kfa, ...umfang } = koerperSauber(t.koerper || {}); return { datum: t.datum, gewicht_kg: t.gewicht || undefined, kfa, umfang_cm: Object.keys(umfang).length ? umfang : undefined }; }).filter((x) => x.gewicht_kg || x.kfa || x.umfang_cm);
  if (da("plan")) {
    o.essensplan = d.plan.filter((p) => p.datum >= heute && !p.gegessen).sort((x, y) => x.datum.localeCompare(y.datum)).map((p) => ({ datum: p.datum, mahlzeit: p.mahlzeit, name: p.name, portionen: p.portionen, kcal: planNaehr(p, d.rezepte)?.kcal }));
    o.gespeicherte_rezepte = d.rezepte.map((r) => (r.naehr ? `${r.name} (${r.naehr.kcal} kcal pro Portion)` : r.name));
  }
  if (da("vorrat")) {
    o.vorrat = vorratExport(d.vorrat, heute);
    o.einkauf = { lieblingslaeden: d.laeden?.laeden || [], plz: d.laeden?.plz || undefined, offene_artikel: d.liste.filter((x) => !x.ok && !x.weg).map((x) => ({ name: x.name, menge: x.menge || undefined, laden: x.laden || undefined, einkaufstag: x.am || undefined })) };
  }
  if (da("ausgaben")) {
    const l = imZeitraum(d.belege, a), m = monat(l, "");
    o.ausgaben = { total: m.total, einkaeufe: l.length, nach_kategorie: Object.fromEntries(m.kategorien), nach_laden: Object.fromEntries(m.laeden), monatsbudget: d.budget || undefined, letzte_preise: preisExport(d.belege, 80) };
  }
  if (da("tagebuch")) {
    const z = zieleAm(d.ziele, heute); o.ziele = { ...rund(z), zucker_hoechstens: zuckerMax(z), wasser_ml: z.wasser_ml, ...(da("koerper") && z.gewicht_kg ? { gewicht_kg: z.gewicht_kg } : {}) };
    if (a.bis >= heute && a.von <= heute) { const s = summe(d.eintraege.filter((e) => e.datum === heute)); o.heute_uebrig = rund({ kcal: z.kcal - s.kcal, eiweiss: z.eiweiss - s.eiweiss, kohlenhydrate: z.kohlenhydrate - s.kohlenhydrate, fett: z.fett - s.fett }); }
    // Zu viel für eine Antwort: Die ältesten Tage fallen zuerst weg
    let l = tagebuch(a, d), weg = 0, gross = JSON.stringify(o).length + JSON.stringify(l).length;
    while (l.length && gross > LESE_MAX) { gross -= JSON.stringify(l[0]).length + 1; l = l.slice(1); weg++; }
    o.umfang = a.umfang; o.tage = l; if (weg) o.hinweis = `Die ältesten ${weg} Tage passten nicht in die Antwort. Frage bei Bedarf einen kürzeren Zeitraum${a.umfang === "voll" ? " oder umfang kurz" : ""} an.`;
  }
  return o;
}
const mz = (n, e, m) => `${n} ${n === 1 ? e : m}`;
// Kurze Beschreibung des Umfangs für die Freigabe
export function leseUmfang(b, a, d, heute = tag()) {
  const o = leseDaten({ ...a, bereiche: [b] }, d, heute);
  if (b === "tagebuch") return a.umfang === "voll" ? `${mz(o.tage.length, "Tag", "Tage")} mit ${mz(o.tage.reduce((n, t) => n + t.eintraege.length, 0), "einzelnem Eintrag", "einzelnen Einträgen")}` : `${mz(o.tage.length, "Tag", "Tage")}, nur Tagessummen`;
  if (b === "koerper") return mz(o.koerper.length, "Tag mit Messwerten", "Tage mit Messwerten");
  if (b === "plan") return `${mz(o.essensplan.length, "geplante Mahlzeit", "geplante Mahlzeiten")}, ${mz(o.gespeicherte_rezepte.length, "Rezeptname", "Rezeptnamen")}`;
  if (b === "vorrat") return `${mz(o.vorrat.length, "Vorratsartikel", "Vorratsartikel")}, ${mz(o.einkauf.offene_artikel.length, "offener Artikel", "offene Artikel")}${o.einkauf.plz ? ", deine PLZ" : ""}`;
  return `Summen aus ${mz(o.ausgaben.einkaeufe, "Einkauf", "Einkäufen")}, ${mz(o.ausgaben.letzte_preise?.length || 0, "letzter Preis", "letzte Preise")}`;
}
