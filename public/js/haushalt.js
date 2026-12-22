// Haushaltsbuch: Kassenzettel, Ausgaben und Preise. Bleibt auf dem Gerät und wird nicht geteilt.
import { kategorieVon } from "./liste.js";
import { passt } from "./vorrat.js";
const kurz = (s, n) => String(s ?? "").trim().slice(0, n), cent = (x) => Math.round(x * 100) / 100;
const betrag = (x) => (typeof x === "number" && Number.isFinite(x) && Math.abs(x) <= 20000 ? cent(x) : null);

// preis = bezahlter Betrag der ganzen Zeile nach Rabatt. Pfandrückgabe ist negativ.
export function belegSauber(b) {
  if (!b || !/^[a-zA-Z0-9]{4,40}$/.test(b.id || "") || !/^\d{4}-\d{2}-\d{2}$/.test(b.datum || "")) return null;
  const posten = (Array.isArray(b.posten) ? b.posten : []).slice(0, 300).map((p) => {
    const name = kurz(p?.name, 100), preis = betrag(p?.preis); if (!name || preis === null) return null;
    const n = Number(p.anzahl), pk = Number(p.packung);
    return { name, preis, anzahl: n > 0 && n <= 999 ? n : 1, packung: pk > 0 && pk <= 100000 ? pk : null, einheit: ["g", "ml", "Stück"].includes(p.einheit) ? p.einheit : "g", kategorie: /pfand|leergut/i.test(name) ? "Pfand" : kategorieVon(kurz(p.kategorie, 40), name) };
  }).filter(Boolean);
  if (!posten.length) return null;
  const summe = cent(posten.reduce((a, p) => a + p.preis, 0));
  return { id: b.id, datum: b.datum, laden: kurz(b.laden, 40) || "Unbekannt", total: betrag(b.total) ?? summe, posten, t: Number(b.t) || 0 };
}
export const postenSumme = (b) => cent(b.posten.reduce((a, p) => a + p.preis, 0));
export const doppelt = (b, belege) => belege.some((x) => x.id !== b.id && x.datum === b.datum && x.laden.toLowerCase() === b.laden.toLowerCase() && x.total === b.total);

const nach = (l, k, w) => { const m = new Map(); for (const x of l) m.set(k(x), cent((m.get(k(x)) || 0) + w(x))); return [...m].filter((x) => x[1] !== 0).sort((a, b) => b[1] - a[1]); };
export function monat(belege, jm, bisTag = 31) {
  const l = belege.filter((b) => b.datum.startsWith(jm) && Number(b.datum.slice(8)) <= bisTag);
  // Abweichungen zwischen Summe und Total des Bons (z. B. nicht lesbare Zeilen) bleiben sichtbar
  const rest = cent(l.reduce((a, b) => a + b.total - postenSumme(b), 0)), kat = nach(l.flatMap((b) => b.posten), (p) => p.kategorie, (p) => p.preis);
  if (Math.abs(rest) >= 0.01) kat.push(["Nicht zugeordnet", rest]);
  return { belege: l.sort((a, b) => b.datum.localeCompare(a.datum) || b.t - a.t), total: cent(l.reduce((a, b) => a + b.total, 0)), kategorien: kat, laeden: nach(l, (b) => b.laden, (b) => b.total) };
}
export const monatPlus = (jm, n) => { const [y, m] = jm.split("-").map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };

/* ---------- Preise ---------- */
const eintrag = (b, p) => ({ datum: b.datum, laden: b.laden, stueck: cent(p.preis / p.anzahl), packung: p.packung, einheit: p.einheit, grund: p.packung && p.einheit !== "Stück" ? cent((p.preis / p.anzahl / p.packung) * 1000) : p.packung ? cent(p.preis / p.anzahl / p.packung) : null });
export function preise(belege) {
  const m = new Map();
  for (const b of [...belege].sort((x, y) => y.datum.localeCompare(x.datum) || y.t - x.t)) for (const p of b.posten) {
    if (p.preis <= 0 || p.kategorie === "Pfand" || p.name === "Einkauf") continue;
    const k = p.name.toLowerCase(); if (!m.has(k)) m.set(k, { name: p.name, kategorie: p.kategorie, e: [] }); m.get(k).e.push(eintrag(b, p));
  }
  return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, "de"));
}
// Letzter bekannter Preis: zuerst genau dieser Artikel, sonst ein gleichartiger
export function letzterPreis(name, liste) {
  const n = name.toLowerCase(), x = liste.find((y) => y.name.toLowerCase() === n) || liste.filter((y) => passt(name, y.name) && passt(y.name, name)).sort((a, b) => b.e[0].datum.localeCompare(a.e[0].datum))[0];
  return x ? { name: x.name, ...x.e[0] } : null;
}
// Verglichen wird der Grundpreis, wenn alle einen haben, sonst der Preis pro Packung
export function guenstigster(x) { const g = x.e.every((e) => e.grund !== null && e.einheit === x.e[0].einheit) ? "grund" : "stueck"; return { art: g, ...[...x.e].sort((a, b) => a[g] - b[g] || b.datum.localeCompare(a.datum))[0] }; }
export function aenderung(x) { const [a, b] = x.e; if (!a || !b) return null; const g = a.grund !== null && b.grund !== null && a.einheit === b.einheit ? "grund" : "stueck"; return b[g] ? Math.round(((a[g] - b[g]) / b[g]) * 100) : null; }
// Was für einen späteren Tag geplant ist, bleibt auf der Liste
export const gekauft = (artikel, belege) => belege.some((b) => !(artikel.am && artikel.am > b.datum) && b.posten.some((p) => p.name.toLowerCase() === artikel.name.toLowerCase() || (passt(artikel.name, p.name) && passt(p.name, artikel.name))));
