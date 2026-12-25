import { zuckerMax } from "./zucker.js";
// Ampel: Farbe, Form und Wort sagen immer dasselbe.
export const EMOJI = { gruen: "🟢", gelb: "🟡", rot: "🔴" };
const a = (stufe, wort) => ({ stufe, wort });

// fertig = Tag ist vorbei oder es ist Abend. Vorher gibt es für noch Fehlendes kein Rot.
export function ampelKcal(ist, ziel, fertig) {
  const q = ist / ziel;
  if (q > 1.1) return a("rot", "deutlich über dem Ziel");
  if (q > 1.02) return a("gelb", "knapp über dem Ziel");
  if (fertig && ist > 0 && q < 0.7) return a("gelb", "weit unter dem Ziel"); // sehr wenig essen ist nicht „grün“
  return a("gruen", "im Rahmen");
}
// Kohlenhydrate und Fett: Richtwert, der nicht stark überschritten werden soll
export function ampelRichtwert(ist, ziel) {
  const q = ist / ziel;
  return q > 1.2 ? a("rot", "deutlich über dem Richtwert") : q > 1.05 ? a("gelb", "knapp über dem Richtwert") : a("gruen", "im Rahmen");
}
// Eiweiß und Wasser: Ziel, das erreicht werden soll
export function ampelErreichen(ist, ziel, fertig) {
  const q = ist / ziel;
  return q >= 0.9 ? a("gruen", "erreicht") : fertig && q < 0.6 ? a("rot", "deutlich zu wenig") : a("gelb", "noch nicht erreicht");
}
// Alkohol: Ein Tag mit Alkohol ist nie grün. 27 g und 81 g sind die Wochengrenzen der DGE (2024) für risikoarm und riskant.
export const ALK_ARM = 27, ALK_RISKANT = 81;
export function ampelAlkohol(g, woche = g) {
  return g < 1 ? a("gruen", "kein Alkohol") : g > ALK_ARM ? a("rot", "viel Alkohol") : woche > ALK_RISKANT ? a("rot", "viel Alkohol in 7 Tagen") : a("gelb", "etwas Alkohol");
}
// Freier Zucker: Obergrenze, kein Ziel. Ist bei zu vielen Einträgen nichts bekannt, gibt es keine Bewertung.
export function ampelZucker(ist, max, unbekannt) {
  const q = ist / max;
  return q > 1.5 ? a("rot", "deutlich zu viel") : q > 1 ? a("gelb", "etwas zu viel") : unbekannt > 0.3 ? null : a("gruen", "im Rahmen");
}
export function tagesAmpel(s, wasser, z, fertig, woche) {
  return {
    kcal: ampelKcal(s.kcal, z.kcal, fertig), eiweiss: ampelErreichen(s.eiweiss, z.eiweiss, fertig),
    kohlenhydrate: ampelRichtwert(s.kohlenhydrate, z.kohlenhydrate), fett: ampelRichtwert(s.fett, z.fett),
    wasser: ampelErreichen(wasser, z.wasser_ml, fertig), alkohol: ampelAlkohol(s.alkohol || 0, woche),
    zucker: ampelZucker(s.zucker || 0, zuckerMax(z), s.kcal > 0 ? (s.zuckerFehlt ?? s.kcal) / s.kcal : 1),
  };
}
/* ---------- Gesamtbewertung ---------- */
// Grün zählt voll, Gelb halb, Rot gar nicht. Bei Rot in einem Bereich oder mit Alkohol ist der Tag höchstens „gemischt“.
export const GEWICHTE = { kcal: 3, eiweiss: 2, wasser: 2, alkohol: 2, kohlenhydrate: 1, fett: 1, zucker: 1 };
const NAME = { eiweiss: "Eiweiß", wasser: "Wasser", kohlenhydrate: "Kohlenhydrate", fett: "Fett", zucker: "Zucker" };
const und = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} und ${l.at(-1)}` : l[0]);
export function gesamt(am, s, z, fertig) {
  // Tagsüber zählt noch nicht, was bis zum Abend erreicht werden kann
  const offen = fertig ? [] : ["eiweiss", "wasser"].filter((k) => am[k].stufe !== "gruen"), k = Object.keys(GEWICHTE).filter((x) => am[x] && !offen.includes(x));
  const max = k.reduce((x, y) => x + GEWICHTE[y], 0), punkte = k.reduce((x, y) => x + GEWICHTE[y] * { gruen: 1, gelb: 0.5, rot: 0 }[am[y].stufe], 0), q = punkte / max;
  const stufe = q >= 0.8 && !k.some((x) => am[x].stufe === "rot") && am.alkohol.stufe === "gruen" ? "gruen" : q >= 0.5 ? "gelb" : "rot";
  const wenig = ["eiweiss", "wasser"].filter((x) => k.includes(x) && am[x].stufe !== "gruen").map((x) => NAME[x]), viel = ["kohlenhydrate", "fett", "zucker"].filter((x) => am[x] && am[x].stufe !== "gruen").map((x) => NAME[x]);
  const teile = [am.kcal.stufe === "gruen" ? "Kalorien im Rahmen" : `Kalorien ${am.kcal.wort}`, wenig.length && `zu wenig ${und(wenig)}`, viel.length && (viel[0] === "Kohlenhydrate" ? ["zu viele Kohlenhydrate", viel.length > 1 && `zu viel ${und(viel.slice(1))}`].filter(Boolean).join(", ") : `zu viel ${und(viel)}`), am.alkohol.stufe !== "gruen" && `etwa ${Math.round(s.alkohol)} g Alkohol`, offen.length && `${und(offen.map((x) => NAME[x]))} noch offen`].filter(Boolean);
  return { stufe, wort: fertig ? { gruen: "Guter Tag", gelb: "Gemischter Tag", rot: "Unausgewogener Tag" }[stufe] : { gruen: "Bisher gut", gelb: "Bisher gemischt", rot: "Bisher unausgewogen" }[stufe], text: teile.join(", "), punkte, max, offen };
}
// Energiedichte pro 100 g. Für Getränke sagt sie nichts aus, darum dort keine Ampel.
export function ampelLebensmittel(l) {
  if (l.einheit === "ml") return null;
  return l.kcal < 150 ? a("gruen", "niedrige Energiedichte") : l.kcal <= 250 ? a("gelb", "mittlere Energiedichte") : a("rot", "hohe Energiedichte");
}
const FORM = { gruen: '<circle cx="8" cy="8" r="7"/>', gelb: '<path d="M8 3 13.8 13H2.2z" stroke-width="3" stroke-linejoin="round"/>', rot: '<rect x="1.5" y="1.5" width="13" height="13" rx="4"/>' };
export const form = (stufe) => FORM[stufe];
export const zeichen = (x, stumm) => (x ? `<svg class="ampel ${x.stufe}" viewBox="0 0 16 16" ${stumm ? 'aria-hidden="true"' : `role="img" aria-label="${x.wort}"`}>${FORM[x.stufe]}</svg>` : "");
