// Einkaufsliste: gemeinsame Logik für App, geteilte Seite und Server.
const KAT = ["Obst und Gemüse", "Brot und Backwaren", "Fleisch und Fisch", "Milchprodukte und Eier", "Vorrat", "Tiefkühl", "Getränke", "Haushalt", "Sonstiges"];
// Ohne Angabe wird die Kategorie aus dem Namen erraten. Die Reihenfolge zählt: Kokosmilch ist Vorrat, nicht Milch.
const RATEN = [
  ["Tiefkühl", /tiefkühl|tk-|glace|glacé|speiseeis|\beis\b|fischstäbli|fischstäbchen|pommes/],
  ["Haushalt", /papier|küchenrolle|waschmittel|spülmittel|abwasch|putz|reiniger|müll|abfall|kehricht|shampoo|seife|duschgel|zahn|windel|folie|serviette|schwamm|batterie|kerze|deo\b|taschentüch|tampon|binden/],
  ["Vorrat", /kokosmilch|(gehackte|passierte|stückige|geschälte) tomaten|tomatenmark|nutella|nuss-nougat|erdnussbutter|sauce|soße|pesto|dose|passata|pelati|konfitüre|marmelade|honig|gewürz|pfeffer\b|salz|zucker|mehl|backpulver|hefe|vanille|öl\b|essig|senf|ketchup|mayo|bouillon|brühe|nudel|teigwaren|pasta|spaghetti|penne|reis\b|couscous|bulgur|quinoa|polenta|linsen|kichererbsen|kidney|haferflocken|müesli|müsli|keks|cornflakes|nüsse|nuss|mandel|samen|kerne|rosinen|dattel|schokolade|chips|riegel|guetzli|kekse|kaffee|tee\b|tortilla|thunfisch|tahin|sojasauce/],
  ["Getränke", /wasser(?!melone)|saft|cola|limo|schorle|eistee|sirup|bier|wein\b|prosecco|rivella|energy|drink|hafermilch|sojamilch|mandelmilch/],
  ["Fleisch und Fisch", /poulet|leberkäse|mett\b|frikadelle|mortadella|geflügel|huhn|hähnchen|pute|trute|rind|schwein|kalb|lamm|hackfleisch|gehacktes|\bhack\b|fleisch|steak|schnitzel|plätzli|wurst|würst|cervelat|salami|schinken|speck|aufschnitt|lachs|forelle|dorsch|fisch|crevetten|garnelen|tofu|tempeh|quorn/],
  ["Milchprodukte und Eier", /milch|joghurt|quark|skyr|käse|mozzarella|feta|parmesan|gruyère|emmentaler|raclette|fondue|butter|rahm|sahne|schmand|crème|mascarpone|ricotta|\beier\b|^ei\b/],
  ["Brot und Backwaren", /brot|brötchen|gipfel|zopf|toast|bürli|semmel|croissant|wrap|pita|baguette|blätterteig|kuchenteig|pizzateig/],
  ["Obst und Gemüse", /apfel|äpfel|birne|banane|orange|mandarine|zitrone|limette|traube|beere|kiwi|mango|ananas|melone|pfirsich|aprikose|zwetschge|pflaume|avocado|rüebli|karotte|möhre|tomate|gurke|peperoni|paprika|broccoli|brokkoli|blumenkohl|kohl|kabis|zucchetti|zucchini|aubergine|spinat|salat|rucola|champignon|pilze|zwiebel|knoblauch|lauch|sellerie|fenchel|kürbis|kartoffel|randen|rote bete|radiesch|spargel|bohnen|erbsen|mais|ingwer|kräuter|petersilie|basilikum|schnittlauch|koriander|dill|thymian|rosmarin|minze|obst|früchte|gemüse/],
];
export const kategorieVon = (k0, name, k = k0.toLowerCase() === "früchte und gemüse" ? "Obst und Gemüse" : k0) => KAT.find((x) => x.toLowerCase() === k.toLowerCase()) || k || RATEN.find(([, r]) => r.test(name.toLowerCase()))?.[0] || "Sonstiges";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const kurz = (s, n) => String(s ?? "").trim().slice(0, n);
const datum = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(s || "") ? s : "");
export const euro = (x) => `${Number(x).toFixed(2).replace(".", ",")} €`;
export const kurzDatum = (s) => { const [, m, d] = s.split("-").map(Number); return `${d}.${m}.`; };

export function artikel(x, jetzt = Date.now()) {
  const name = kurz(x?.name, 100), preis = Number(x?.preis);
  if (!name || !/^[a-z0-9]{4,12}$/.test(x.id)) return null;
  let quelle = ""; try { const u = new URL(x.quelle); if (/^https?:$/.test(u.protocol)) quelle = u.href.slice(0, 500); } catch { /* keine Quelle */ }
  return { id: x.id, name, menge: kurz(x.menge, 40), kategorie: kategorieVon(kurz(x.kategorie, 40), name), laden: kurz(x.laden, 40), preis: preis > 0 && preis < 10000 ? Math.round(preis * 100) / 100 : null, aktion: kurz(x.aktion, 80), bis: datum(x.bis), quelle, code: /^\d{6,14}$/.test(x.code || "") ? x.code : "", ok: !!x.ok, weg: !!x.weg, t: Math.min(Number(x.t) || 0, jetzt) };
}
// Zwei Stände zusammenführen: Pro Artikel gewinnt die neuere Änderung, auch nach Offline-Zeiten.
export function mergen(a, b, jetzt = Date.now(), pruefe = artikel) {
  const m = new Map();
  for (const x of [...a, ...b]) { const y = pruefe(x, jetzt); if (y && (!m.has(y.id) || y.t > m.get(y.id).t)) m.set(y.id, y); }
  return [...m.values()].filter((x) => !x.weg || x.t > jetzt - 30 * 86400000).slice(0, 500);
}
const kat = (x) => { const i = KAT.indexOf(x.kategorie); return i < 0 ? KAT.length : i; };
export function gruppen(items) {
  const offen = items.filter((x) => !x.weg && !x.ok), g = new Map();
  for (const x of offen.sort((a, b) => kat(a) - kat(b) || a.kategorie.localeCompare(b.kategorie, "de") || a.name.localeCompare(b.name, "de"))) { const k = x.laden || "Egal wo"; if (!g.has(k)) g.set(k, []); g.get(k).push(x); }
  return [...g].sort((a, b) => (a[0] === "Egal wo") - (b[0] === "Egal wo") || a[0].localeCompare(b[0], "de"));
}
const zeile = (x, heute, hinweis) => {
  const alt = !x.ok && hinweis ? hinweis(x) : "";
  const vorbei = x.bis && x.bis < heute;
  const aktion = x.aktion && !vorbei ? `<small class="aktion">Aktion: ${esc(x.aktion)}${x.bis ? `, bis ${kurzDatum(x.bis)}` : ""}</small>` : vorbei ? "<small>Aktion ist abgelaufen</small>" : "";
  return `<li class="artikel${x.ok ? " ok" : ""}"><label><input type="checkbox" data-artikel="${esc(x.id)}" ${x.ok ? "checked" : ""}><span><span class="name">${esc(x.name)}</span>${x.menge ? `<small>${esc(x.menge)}</small>` : ""}${aktion}${alt ? `<small>${esc(alt)}</small>` : ""}</span></label>${x.preis ? `<span class="wert">${euro(x.preis)}</span>` : ""}${x.quelle && !vorbei && !x.ok ? `<a href="${esc(x.quelle)}" target="_blank" rel="noopener noreferrer" aria-label="Quelle zu ${esc(x.name)}">Quelle</a>` : ""}<button class="weg" data-artikelweg="${esc(x.id)}" aria-label="${esc(x.name)} entfernen"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button></li>`;
};
// Artikel eines Ladens in der Reihenfolge des Rundgangs nach Kategorie aufteilen
export function kategorien(l) { const m = new Map(); for (const x of l) { if (!m.has(x.kategorie)) m.set(x.kategorie, []); m.get(x.kategorie).push(x); } return [...m]; }
export const ladenWahl = (laeden, gewaehlt = "") => laeden.length ? `<select name="laden" aria-label="Laden"><option value="">Egal wo</option>${laeden.map((l) => `<option ${l === gewaehlt ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>` : "";
export function listeHtml(items, heute, hinweis = null) {
  const g = gruppen(items), fertig = items.filter((x) => x.ok && !x.weg), offen = g.flatMap((x) => x[1]), total = offen.reduce((a, x) => a + (x.preis || 0), 0), mitPreis = offen.filter((x) => x.preis).length;
  return `${g.map(([laden, l]) => `<section class="mahlzeit"><header><h2>${esc(laden)}</h2><span class="leise klein">${l.length} Artikel</span></header>${kategorien(l).map(([k, y]) => `<h3>${esc(k)}</h3><ul class="liste">${y.map((x) => zeile(x, heute, hinweis)).join("")}</ul>`).join("")}</section>`).join("")}
    ${mitPreis ? `<p class="total"><span>${mitPreis < offen.length ? `Preis für ${mitPreis} von ${offen.length} Artikeln` : "Total, ohne Gewähr"}</span><b>${euro(total)}</b></p>` : ""}
    ${fertig.length ? `<section class="mahlzeit"><header><h2>Im Wagen</h2><button class="textknopf" data-fertigweg>Entfernen</button></header><button class="knopf zweit" style="margin:.5rem 0" data-einraeumen>In den Vorrat räumen</button><ul class="liste">${fertig.map((x) => zeile(x, heute)).join("")}</ul></section>` : ""}`;
}
export function listeText(items) {
  return "Einkaufsliste\n" + gruppen(items).map(([l, x]) => `\n${l.toUpperCase()}\n${kategorien(x).map(([k, y]) => `${k}:\n${y.map((a) => `- ${a.name}${a.menge ? `, ${a.menge}` : ""}${a.aktion ? ` (Aktion: ${a.aktion})` : ""}`).join("\n")}`).join("\n")}`).join("\n");
}
