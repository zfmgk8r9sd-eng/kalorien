// Ampel: Farbe, Form und Wort sagen immer dasselbe.
export const EMOJI = { gruen: "🟢", gelb: "🟡", rot: "🔴" };
const a = (stufe, wort) => ({ stufe, wort });

// fertig = Tag ist vorbei oder es ist Abend. Vorher gibt es für noch Fehlendes kein Rot.
export function ampelKcal(ist, ziel, fertig) {
  const q = ist / ziel;
  if (q > 1.1) return a("rot", "deutlich über dem Ziel");
  if (q > 1.02) return a("gelb", "knapp über dem Ziel");
  if (fertig && ist > 0 && q < 0.7) return a("gelb", "weit unter dem Ziel"); // sehr wenig essen ist nicht «grün»
  return a("gruen", "im Rahmen");
}
// Kohlenhydrate und Fett: Richtwert, der nicht stark überschritten werden soll
export function ampelRichtwert(ist, ziel) {
  const q = ist / ziel;
  return q > 1.2 ? a("rot", "deutlich über dem Richtwert") : q > 1.05 ? a("gelb", "knapp über dem Richtwert") : a("gruen", "im Rahmen");
}
// Eiweiss und Wasser: Ziel, das erreicht werden soll
export function ampelErreichen(ist, ziel, fertig) {
  const q = ist / ziel;
  return q >= 0.9 ? a("gruen", "erreicht") : fertig && q < 0.6 ? a("rot", "deutlich zu wenig") : a("gelb", "noch nicht erreicht");
}
export function tagesAmpel(s, wasser, z, fertig) {
  return {
    kcal: ampelKcal(s.kcal, z.kcal, fertig), eiweiss: ampelErreichen(s.eiweiss, z.eiweiss, fertig),
    kohlenhydrate: ampelRichtwert(s.kohlenhydrate, z.kohlenhydrate), fett: ampelRichtwert(s.fett, z.fett),
    wasser: ampelErreichen(wasser, z.wasser_ml, fertig),
  };
}
// Energiedichte pro 100 g. Für Getränke sagt sie nichts aus, darum dort keine Ampel.
export function ampelLebensmittel(l) {
  if (l.einheit === "ml") return null;
  return l.kcal < 150 ? a("gruen", "niedrige Energiedichte") : l.kcal <= 250 ? a("gelb", "mittlere Energiedichte") : a("rot", "hohe Energiedichte");
}
const FORM = { gruen: '<circle cx="8" cy="8" r="6.5"/>', gelb: '<path d="M8 1.2 15.2 14.4H.8z"/>', rot: '<rect x="1.8" y="1.8" width="12.4" height="12.4"/>' };
export const form = (stufe) => FORM[stufe];
export const zeichen = (x, stumm) => (x ? `<svg class="ampel ${x.stufe}" viewBox="0 0 16 16" ${stumm ? 'aria-hidden="true"' : `role="img" aria-label="${x.wort}"`}>${FORM[x.stufe]}</svg>` : "");
