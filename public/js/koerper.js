// Körperwerte: Schlüssel, Bezeichnung, Einheit, kleinster und grösster plausibler Wert
export const MASSE = [
  ["gewicht", "Gewicht", "kg", 20, 400], ["kfa", "Körperfett", "%", 3, 70],
  ["hals", "Hals", "cm", 20, 80], ["schultern", "Schultern", "cm", 60, 200], ["brust", "Brust", "cm", 50, 200], ["taille", "Taille", "cm", 40, 250], ["bauch", "Bauch", "cm", 40, 250], ["huefte", "Hüfte", "cm", 50, 250],
  ["oberarm_links", "Oberarm links", "cm", 12, 80], ["oberarm_rechts", "Oberarm rechts", "cm", 12, 80], ["oberschenkel_links", "Oberschenkel links", "cm", 25, 130], ["oberschenkel_rechts", "Oberschenkel rechts", "cm", 25, 130], ["wade_links", "Wade links", "cm", 15, 80], ["wade_rechts", "Wade rechts", "cm", 15, 80],
];
export const mass = (k) => MASSE.find((m) => m[0] === k);
export const massWert = (tag, k) => (k === "gewicht" ? tag.gewicht : tag.koerper?.[k]) || null;
export const massOk = (k, v) => { const m = mass(k); return !!m && typeof v === "number" && v >= m[3] && v <= m[4]; };
// Nur bekannte Masse mit plausiblen Werten behalten
export const koerperSauber = (o) => Object.fromEntries(MASSE.slice(1).filter(([k]) => massOk(k, o?.[k])).map(([k]) => [k, Math.round(o[k] * 10) / 10]));
export const messreihe = (tage, k, ab) => tage.filter((t) => t.datum >= ab && massWert(t, k)).sort((a, b) => a.datum.localeCompare(b.datum)).map((t) => ({ datum: t.datum, kg: massWert(t, k) }));
