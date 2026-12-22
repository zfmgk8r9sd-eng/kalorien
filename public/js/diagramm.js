import { ampelKcal, form } from "./ampel.js";
import { summe, zieleAm } from "./logik.js";
import { datumText, esc, n0, n1, plusTage } from "./util.js";

// Signatur der App: Der Tag als Strichcode. Je mehr gegessen, desto mehr Striche sind gedruckt.
export function strichcode(datum, anteil, text) {
  let s = [...datum].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const zufall = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const W = 340, H = 74, grenze = Math.min(1, anteil) * W;
  let x = 0, an = "", aus = "";
  while (x < W) {
    const b = Math.min(1.6 + Math.floor(zufall() * 4) * 1.5, W - x);
    const voll = Math.max(0, Math.min(b, grenze - x));
    if (voll > 0) an += `<rect x="${x.toFixed(1)}" y="0" width="${voll.toFixed(1)}" height="${H}"/>`;
    if (voll < b) aus += `<rect x="${(x + voll).toFixed(1)}" y="0" width="${(b - voll).toFixed(1)}" height="${H}"/>`;
    x += b + 1.5 + Math.floor(zufall() * 3) * 1.3;
  }
  return `<svg class="strichcode" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(text)}"><g class="aus">${aus}</g><g class="an">${an}</g></svg>`;
}

export function kalorienDiagramm({ tage, heute, eintraege, ziele, gewaehlt }) {
  const W = 340, H = 190, U = 22, L = 0, R = 36, T = 8;
  const daten = Array.from({ length: tage }, (_, i) => {
    const d = plusTage(heute, i - tage + 1), es = eintraege.filter((e) => e.datum === d);
    return { d, kcal: summe(es).kcal, ziel: zieleAm(ziele, d).kcal, leer: !es.length };
  });
  for (const x of daten) x.ampel = x.leer ? null : ampelKcal(x.kcal, x.ziel, x.d !== heute);
  const roh = Math.max(...daten.map((x) => Math.max(x.kcal, x.ziel))) * (tage <= 7 ? 1.16 : 1.08);
  const schritt = roh > 4000 ? 2000 : 1000, max = Math.max(schritt, Math.ceil(roh / 500) * 500);
  const y = (v) => T + (H - U - T) * (1 - v / max);
  const sp = (W - L - R) / tage, b = Math.min(24, sp - 2);
  let g = "";
  for (let v = 0; v <= max; v += schritt) g += `<line class="raster" x1="0" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="achse" x="${W}" y="${y(v) + 4}" text-anchor="end">${n0(v)}</text>`;
  let balken = "", zielPfad = "";
  daten.forEach((x, i) => {
    const cx = L + sp * (i + 0.5), h = y(0) - y(x.kcal), r = Math.min(4, b / 2, h);
    if (x.kcal > 0) balken += `<path class="balken ${x.ampel?.stufe ?? ""}${x.d === gewaehlt ? " gewaehlt" : ""}" d="M${cx - b / 2} ${y(0)}v${-(h - r)}q0 ${-r} ${r} ${-r}h${b - 2 * r}q${r} 0 ${r} ${r}v${h - r}z"/>`;
    if (x.ampel && tage <= 7) balken += `<g class="ampel ${x.ampel.stufe}" transform="translate(${cx - 7} ${y(x.kcal) - 19}) scale(.875)">${form(x.ampel.stufe)}</g>`;
    zielPfad += `${i ? "L" : "M"}${L + sp * i} ${y(x.ziel)}L${L + sp * (i + 1)} ${y(x.ziel)}`;
    const zeigen = tage <= 7 || i % 7 === (tage - 1) % 7;
    if (zeigen) balken += `<text class="achse" x="${cx}" y="${H - 5}" text-anchor="${tage > 7 && i === tage - 1 ? "end" : "middle"}">${datumText(x.d, tage <= 7 ? { weekday: "short" } : { day: "numeric", month: "numeric" })}</text>`;
    balken += `<rect class="treffer" data-tun="tagWaehlen" data-datum="${x.d}" x="${L + sp * i}" y="0" width="${sp}" height="${H}" tabindex="0" role="button" aria-label="${datumText(x.d)}: ${x.leer ? "keine Einträge" : n0(x.kcal) + " von " + n0(x.ziel) + " kcal, " + x.ampel.wort}"/>`;
  });
  return { svg: `<svg class="diagramm" viewBox="0 0 ${W} ${H}" role="group" aria-label="Kalorien pro Tag">${g}<g>${balken.replace(/<rect class="treffer"[^>]*\/>/g, "")}</g><path class="ziel" d="${zielPfad}"/>${(balken.match(/<rect class="treffer"[^>]*\/>/g) || []).join("")}</svg>`, daten };
}

export function gewichtDiagramm(punkte, ziel, name = "Gewicht", einheit = "kg") {
  const W = 340, H = 150, U = 22, R = 36, T = 14;
  const werte = punkte.map((p) => p.kg).concat(ziel ? [ziel] : []);
  let lo = Math.floor(Math.min(...werte) - 0.5), hi = Math.ceil(Math.max(...werte) + 0.5);
  const t0 = Date.parse(punkte[0].datum), t1 = Date.parse(punkte.at(-1).datum);
  const x = (d) => 6 + (W - R - 14) * (t1 === t0 ? 0.5 : (Date.parse(d) - t0) / (t1 - t0));
  const y = (v) => T + (H - U - T) * (1 - (v - lo) / (hi - lo));
  let g = "";
  const mitte = Math.round((lo + hi) / 2);
  for (const v of new Set([lo, mitte, hi])) g += `<line class="raster" x1="0" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="achse" x="${W}" y="${y(v) + 4}" text-anchor="end">${n0(v)}</text>`;
  if (ziel) g += `<path class="ziel" d="M0 ${y(ziel)}H${W - R}"/>`;
  const l = punkte.at(-1);
  g += `<path class="linie" d="${punkte.map((p, i) => `${i ? "L" : "M"}${x(p.datum).toFixed(1)} ${y(p.kg).toFixed(1)}`).join("")}"/>`;
  g += `<circle class="punkt" cx="${x(l.datum)}" cy="${y(l.kg)}" r="5"/>`;
  g += `<text class="achse" x="0" y="${H - 5}">${datumText(punkte[0].datum, { day: "numeric", month: "numeric" })}</text>`;
  if (t1 !== t0) g += `<text class="achse" x="${W - R}" y="${H - 5}" text-anchor="end">${datumText(l.datum, { day: "numeric", month: "numeric" })}</text>`;
  return `<svg class="diagramm" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(name)}, zuletzt ${n1(l.kg)} ${einheit}">${g}</svg>`;
}
