// Einkaufsliste: gemeinsame Logik für App, geteilte Seite und Server.
const KAT = ["Früchte und Gemüse", "Brot und Backwaren", "Fleisch und Fisch", "Milchprodukte und Eier", "Vorrat", "Tiefkühl", "Getränke", "Haushalt", "Sonstiges"];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const kurz = (s, n) => String(s ?? "").trim().slice(0, n);
const datum = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(s || "") ? s : "");
export const chf = (x) => `CHF ${Number(x).toFixed(2)}`;
export const kurzDatum = (s) => { const [, m, d] = s.split("-").map(Number); return `${d}.${m}.`; };

export function artikel(x, jetzt = Date.now()) {
  const name = kurz(x?.name, 100), preis = Number(x?.preis);
  if (!name || !/^[a-z0-9]{4,12}$/.test(x.id)) return null;
  let quelle = ""; try { const u = new URL(x.quelle); if (/^https?:$/.test(u.protocol)) quelle = u.href.slice(0, 500); } catch { /* keine Quelle */ }
  return { id: x.id, name, menge: kurz(x.menge, 40), kategorie: kurz(x.kategorie, 40), laden: kurz(x.laden, 40), preis: preis > 0 && preis < 10000 ? Math.round(preis * 100) / 100 : null, aktion: kurz(x.aktion, 80), bis: datum(x.bis), quelle, ok: !!x.ok, weg: !!x.weg, t: Math.min(Number(x.t) || 0, jetzt) };
}
// Zwei Stände zusammenführen: Pro Artikel gewinnt die neuere Änderung, auch nach Offline-Zeiten.
export function mergen(a, b, jetzt = Date.now()) {
  const m = new Map();
  for (const x of [...a, ...b]) { const y = artikel(x, jetzt); if (y && (!m.has(y.id) || y.t > m.get(y.id).t)) m.set(y.id, y); }
  return [...m.values()].filter((x) => !x.weg || x.t > jetzt - 30 * 86400000).slice(0, 500);
}
const kat = (x) => { const i = KAT.findIndex((k) => k.toLowerCase() === x.kategorie.toLowerCase()); return i < 0 ? 99 : i; };
export function gruppen(items) {
  const offen = items.filter((x) => !x.weg && !x.ok), g = new Map();
  for (const x of offen.sort((a, b) => kat(a) - kat(b) || a.name.localeCompare(b.name, "de"))) { const k = x.laden || "Egal wo"; if (!g.has(k)) g.set(k, []); g.get(k).push(x); }
  return [...g].sort((a, b) => (a[0] === "Egal wo") - (b[0] === "Egal wo") || a[0].localeCompare(b[0], "de"));
}
const zeile = (x, heute) => {
  const vorbei = x.bis && x.bis < heute;
  const aktion = x.aktion && !vorbei ? `<small class="aktion">Aktion: ${esc(x.aktion)}${x.bis ? `, bis ${kurzDatum(x.bis)}` : ""}</small>` : vorbei ? "<small>Aktion ist abgelaufen</small>" : "";
  return `<li class="artikel${x.ok ? " ok" : ""}"><label><input type="checkbox" data-artikel="${x.id}" ${x.ok ? "checked" : ""}><span><span class="name">${esc(x.name)}</span>${x.menge ? `<small>${esc(x.menge)}</small>` : ""}${aktion}</span></label>${x.preis ? `<span class="wert">${x.preis.toFixed(2)}</span>` : ""}${x.quelle && !vorbei && !x.ok ? `<a href="${esc(x.quelle)}" target="_blank" rel="noopener noreferrer" aria-label="Quelle zu ${esc(x.name)}">Quelle</a>` : ""}<button class="weg" data-artikelweg="${x.id}" aria-label="${esc(x.name)} entfernen"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button></li>`;
};
export function listeHtml(items, heute) {
  const g = gruppen(items), fertig = items.filter((x) => x.ok && !x.weg), offen = g.flatMap((x) => x[1]), total = offen.reduce((a, x) => a + (x.preis || 0), 0), mitPreis = offen.filter((x) => x.preis).length;
  return `${g.map(([laden, l]) => `<section class="mahlzeit"><header><h2>${esc(laden)}</h2><span class="leise klein">${l.length} Artikel</span></header><ul class="liste">${l.map((x) => zeile(x, heute)).join("")}</ul></section>`).join("")}
    ${mitPreis ? `<p class="total"><span>${mitPreis < offen.length ? `Preis für ${mitPreis} von ${offen.length} Artikeln` : "Total, ohne Gewähr"}</span><b>${chf(total)}</b></p>` : ""}
    ${fertig.length ? `<section class="mahlzeit"><header><h2>Im Wagen</h2><button class="textknopf" data-fertigweg>Entfernen</button></header><ul class="liste">${fertig.map((x) => zeile(x, heute)).join("")}</ul></section>` : ""}`;
}
export function listeText(items) {
  return "Einkaufsliste\n" + gruppen(items).map(([l, x]) => `\n${l}\n${x.map((a) => `- ${a.name}${a.menge ? `, ${a.menge}` : ""}${a.aktion ? ` (Aktion: ${a.aktion})` : ""}`).join("\n")}`).join("\n");
}
