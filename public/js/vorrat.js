// Vorratsschrank: gemeinsame Logik für App, geteilte Seite und Server.
import { kategorieVon, kategorien, mergen } from "./liste.js";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const kurz = (s, n) => String(s ?? "").trim().slice(0, n), datum = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(s || "") ? s : "");
const rund = (x) => Math.round(x * 100) / 100, zf = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 });
const plus = (d, n) => { const [y, m, t] = d.split("-").map(Number); return new Date(Date.UTC(y, m - 1, t + n)).toISOString().slice(0, 10); };
const kurzDatum = (s) => { const [y, m, d] = s.split("-").map(Number); return `${d}.${m}.${String(y).slice(2)}`; };

// n = Anzahl Packungen, packung = Inhalt einer Packung in g oder ml, min = Mindestbestand, v = Tage, an denen etwas verbraucht wurde.
// ch = Chargen: Packungen mit gleichem Datum, früheste zuerst, ohne Datum zuletzt. n und mhd ergeben sich daraus.
const ordnen = (ch) => {
  const m = new Map();
  for (const c of ch) if (c.n > 0.004) m.set(c.mhd, rund((m.get(c.mhd) || 0) + c.n));
  return [...m].map(([mhd, n]) => ({ n, mhd })).sort((a, b) => (a.mhd || "9").localeCompare(b.mhd || "9")).slice(0, 20);
};
const ausCh = (ch) => { const c = ordnen(ch); return { ch: c, n: Math.min(999, rund(c.reduce((a, x) => a + x.n, 0))), mhd: c[0]?.mhd || "" }; };
export function vorratArtikel(x, jetzt = Date.now()) {
  const name = kurz(x?.name, 100), n = Number(x?.n), packung = Number(x?.packung), min = Number(x?.min);
  if (!name || !/^[a-z0-9]{4,12}$/.test(x.id)) return null;
  // Artikel ohne Chargen stammen aus älteren Versionen oder sind neu
  const ch = Array.isArray(x.ch) ? x.ch.map((c) => ({ n: Number(c?.n) > 0 ? Math.min(999, Number(c.n)) : 0, mhd: datum(c?.mhd) })) : [{ n: n > 0 && n <= 999 ? n : 0, mhd: datum(x.mhd) }];
  return { id: x.id, name, code: /^\d{6,14}$/.test(x.code || "") ? x.code : "", ...ausCh(ch), packung: packung > 0 && packung <= 50000 ? rund(packung) : null, einheit: ["g", "ml", "Stück"].includes(x.einheit) ? x.einheit : "g", kategorie: kategorieVon(kurz(x.kategorie, 40), name), min: min > 0 && min <= 99 ? Math.round(min) : 0, rest: kurz(x.rest, 120), laden: kurz(x.laden, 40), v: (Array.isArray(x.v) ? x.v : []).map(datum).filter(Boolean).slice(-40), weg: !!x.weg, t: Math.min(Number(x.t) || 0, jetzt) };
}
export const vorratMergen = (a, b, jetzt) => mergen(a, b, jetzt, vorratArtikel);
const chargen = (x) => (Array.isArray(x.ch) ? x.ch : [{ n: x.n || 0, mhd: x.mhd || "" }]);
// Einbuchen legt Packungen mit einem Datum dazu. Ausbuchen nimmt zuerst, was am frühesten abläuft,
// oder gezielt die Packung mit dem Datum "mhd".
export function gebucht(x, delta, heute, t = Date.now(), mhd = null) {
  let ch = ordnen(chargen(x));
  if (delta > 0) ch.push({ n: delta, mhd: mhd || "" });
  else {
    let rest = -delta; if (mhd !== null) ch = [...ch.filter((c) => c.mhd === mhd), ...ch.filter((c) => c.mhd !== mhd)];
    ch = ch.map((c) => { const nimm = Math.min(c.n, rest); rest -= nimm; return { ...c, n: rund(c.n - nimm) }; });
  }
  return { ...x, ...ausCh(ch), v: delta < 0 && x.n > 0 ? [...(x.v || []), heute].slice(-40) : x.v || [], t };
}
// Eine oder mehrere Packungen bekommen ein anderes Datum
export function umdatiert(x, von, nach, n = 1, t = Date.now()) {
  const ch = ordnen(chargen(x)), c = ch.find((y) => y.mhd === von); if (!c) return x;
  const m = Math.min(n, c.n); return { ...x, ...ausCh([...ch.filter((y) => y !== c), { n: c.n - m, mhd: von }, { n: m, mhd: nach }]), t };
}
export const mitChargen = (x, ch, t = Date.now()) => ({ ...x, ...ausCh(ch), t });
export const kurzesDatum = (s) => kurzDatum(s);
// Schnellauswahl nach dem Einbuchen
export function datumWahl(heute, zuvor = "") {
  const [y, m, d] = heute.split("-").map(Number), monat = (k) => { const e = new Date(Date.UTC(y, m - 1 + k + 1, 0)).getUTCDate(); return new Date(Date.UTC(y, m - 1 + k, Math.min(d, e))).toISOString().slice(0, 10); };
  return [...(zuvor ? [[`Wie zuvor: ${kurzDatum(zuvor)}`, zuvor]] : []), ["3 Tage", plus(heute, 3)], ["1 Woche", plus(heute, 7)], ["2 Wochen", plus(heute, 14)], ["1 Monat", monat(1)], ["3 Monate", monat(3)], ["6 Monate", monat(6)], ["1 Jahr", monat(12)], ["2 Jahre", monat(24)]];
}
export const datumLeiste = (heute, zuvor0, gewaehlt = "", zuvor = zuvor0 === gewaehlt ? "" : zuvor0) => `<div class="datumwahl" role="group" aria-label="Haltbar bis"><label class="chip datum${gewaehlt ? " an" : ""}">${gewaehlt ? `bis ${kurzDatum(gewaehlt)}` : "Datum"}<input type="date" data-mhdfeld value="${esc(gewaehlt)}" aria-label="Haltbar bis"></label>${datumWahl(heute, zuvor).map(([t, d]) => `<button type="button" class="chip" data-mhd="${d}" aria-pressed="${d === gewaehlt}">${t}</button>`).join("")}</div>`;
export const inhalt = (x) => (x.packung ? (x.packung >= 1000 && x.einheit !== "Stück" ? `${zf.format(x.packung / 1000)} ${x.einheit === "g" ? "kg" : "l"}` : `${zf.format(x.packung)} ${x.einheit}`) : "");
export const verbraucht = (x, heute, tage = 60) => x.v.filter((d) => d >= plus(heute, -tage)).length;
export const baldAb = (l, heute, tage = 7) => l.filter((x) => !x.weg && x.n > 0 && x.mhd && x.mhd <= plus(heute, tage)).sort((a, b) => a.mhd.localeCompare(b.mhd));
export const nachkauf = (x) => ({ name: x.name, menge: [Math.max(1, Math.ceil(x.min - x.n)) > 1 ? `${Math.ceil(x.min - x.n)} ×` : "", inhalt(x)].filter(Boolean).join(" ").replace(/ ×$/, " Stück"), kategorie: x.kategorie, laden: x.laden, code: x.code });
export const aufListe = (x, liste) => liste.some((y) => !y.weg && !y.ok && ((x.code && y.code === x.code) || y.name.toLowerCase() === x.name.toLowerCase()));

/* ---------- Reste: fertige Portionen, rest = Name des Rezepts, n = Portionen ---------- */
export const KUEHL = "Reste im Kühlschrank", TK = "Eingefrorene Reste";
// Richtwerte von BfR und Verbraucherzentralen: Gekochtes zwei bis drei Tage, Reis und Pilze nur bis zum nächsten Tag
export const restTage = (r) => (r.zutaten.some((z) => /(^|[^a-zäöü])reis($|[^a-zäöü])|\wreis$|pilz|champignon/i.test(z.name)) ? 1 : 2);
export const restBis = (r, ort, von) => plus(von, ort === TK ? 90 : r ? restTage(r) : 1);
export function restDazu(vorrat, name, ort, n, mhd, neueId, heute, t = Date.now()) {
  const da = vorrat.find((x) => !x.weg && x.kategorie === ort && x.rest.toLowerCase() === name.toLowerCase());
  return vorratArtikel(gebucht(da || { id: neueId(), name, rest: name, kategorie: ort, n: 0, ch: [], v: [] }, n, heute, t, mhd), t);
}
export const resteDa = (vorrat, name = "") => vorrat.filter((x) => !x.weg && x.rest && x.n > 0 && (!name || x.rest.toLowerCase() === name.toLowerCase())).sort((a, b) => (a.kategorie === TK) - (b.kategorie === TK) || (a.mhd || "9").localeCompare(b.mhd || "9"));

/* ---------- Mengen und Namen ---------- */
// "2 × 500 g", "1 kg", "3 Stück", "2 Packungen" -> Anzahl und Packungsinhalt
export function mengeLesen(s) {
  const t = String(s || "").toLowerCase().replace(",", ".");
  const alle = [...t.matchAll(/(?:(\d+(?:\.\d+)?)\s*(?:×|x|mal|packungen|packung|dosen|dose|flaschen|flasche|gläser|glas|beutel|becher)\s*(?:à|a)?\s*)?(\d+(?:\.\d+)?)\s*(kg|g|ml|cl|dl|liter|l)\b/g)][0];
  if (alle) {
    const f = { kg: 1000, g: 1, ml: 1, cl: 10, dl: 100, l: 1000, liter: 1000 }[alle[3]];
    return { n: Number(alle[1]) || 1, packung: rund(Number(alle[2]) * f), einheit: ["kg", "g"].includes(alle[3]) ? "g" : "ml" };
  }
  const z = t.match(/\d+(?:\.\d+)?/);
  return { n: z ? Number(z[0]) || 1 : 1, packung: null, einheit: "g" };
}
// Freitext wie "2 × Reis 1 kg", "3 Dosen Tomaten 400 g" oder "10 Eier"
export function vorratLesen(s) {
  let t = String(s || "").trim(), n = 1, packung = null, einheit = "g";
  const gebinde = "dosen?|packung(?:en)?|flaschen?|gl(?:a|ä)s(?:er)?|beutel|becher|tüten?|stück";
  const vorn = t.match(new RegExp(`^(\\d+(?:[.,]\\d+)?)(?!\\s*(?:kg|g|ml|cl|dl|l|liter)(?![a-zäöü]))\\s*(?:(?:×|x|mal)(?![a-zäöü])|(?:${gebinde})(?![a-zäöü])|(?=\\s[^\\d]))\\s*`, "i"));
  if (vorn) { n = Number(vorn[1].replace(",", ".")) || 1; t = t.slice(vorn[0].length); }
  const groesse = t.match(/(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|dl|liter|l)(?![a-zäöü])/i);
  if (groesse) { ({ packung, einheit } = mengeLesen(groesse[0])); t = t.replace(groesse[0], " "); }
  return { name: t.replace(/\s+(?:à|a)?\s*$/i, "").replace(/\s+/g, " ").trim(), n, packung, einheit };
}
const stamm = (w) => { w = w.toLowerCase().replace(/ä/g, "a").replace(/ö/g, "o").replace(/ü/g, "u").replace(/ß/g, "ss"); return w.length > 4 ? w.replace(/(en|er|n|e|s)$/, "") : w; };
const woerter = (s) => s.replace(/\([^)]*\)/g, " ").split(/[^a-zäöüßéèà]+/i).filter((w) => w.length >= 3);
// Hauptwort einer Zutat ("rote Linsen, gewaschen" -> linsen) muss als ganzes Wort im Vorrat vorkommen.
// So gilt Kokosmilch nicht als Milch.
export function passt(zutat, name) {
  const w = woerter(zutat.split(",")[0]).filter((x) => !["und", "oder", "frische", "frischer", "frisches"].includes(x.toLowerCase())), h = w.at(-1);
  return !!h && woerter(name).some((x) => stamm(x) === stamm(h));
}
export const imVorrat = (zutat, vorrat) => vorrat.filter((x) => !x.weg && !x.rest && x.n > 0 && passt(zutat, x.name)).sort((a, b) => (a.mhd || "9").localeCompare(b.mhd || "9"));
const UMRECHNEN = { g: ["g", 1], kg: ["g", 1000], ml: ["ml", 1], cl: ["ml", 10], dl: ["ml", 100], l: ["ml", 1000] };
// Wie viel des Bedarfs deckt der Vorrat? rest = null heisst: reicht (auch bei Löffelmassen und Prisen)
export function deckung(z, vorrat, faktor = 1) {
  const da = imVorrat(z.name, vorrat);
  if (!da.length) return { da, reicht: false, rest: z.menge == null ? null : z.menge * faktor };
  const u = UMRECHNEN[(z.einheit || "").toLowerCase()], stueck = /^(stück|dose|dosen|packung|packungen|glas|gläser|)$/i.test(z.einheit || "");
  if (z.menge == null) return { da, reicht: true, rest: 0 };
  const bedarf = z.menge * faktor;
  if (u) {
    const gleich = da.filter((x) => x.packung && x.einheit === u[0]);
    if (!gleich.length) return { da, reicht: false, unklar: true, rest: bedarf };
    const hat = gleich.reduce((a, x) => a + x.n * x.packung, 0) / u[1];
    return { da: gleich, reicht: hat >= bedarf * 0.98, rest: Math.max(0, bedarf - hat) };
  }
  if (stueck) { const hat = da.reduce((a, x) => a + (x.einheit === "Stück" && x.packung ? x.n * x.packung : x.n), 0); return { da, reicht: hat >= bedarf, rest: Math.max(0, bedarf - hat) }; }
  return { da, reicht: true, rest: 0 };
}
// Vorschlag, was nach dem Kochen abgebucht wird: zuerst, was am frühesten abläuft
export function verbrauchFuer(zutaten, vorrat, faktor) {
  const stand = new Map(vorrat.map((x) => [x.id, x.n])), out = new Map();
  for (const z of zutaten) {
    const d = deckung(z, vorrat, faktor); if (!d.da.length) continue;
    const u = UMRECHNEN[(z.einheit || "").toLowerCase()];
    if (z.menge == null || (!u && !/^(stück|dose|dosen|packung|packungen|glas|gläser|)$/i.test(z.einheit || ""))) continue; // Prisen und Löffel nicht abbuchen
    let rest = z.menge * faktor * (u ? u[1] : 1);
    for (const x of d.da) {
      if (rest <= 0) break;
      const pro = u ? x.packung : x.einheit === "Stück" && x.packung ? x.packung : 1;
      if (!pro || (u && x.einheit !== u[0])) continue;
      const nimm = Math.min(stand.get(x.id), rest / pro); if (nimm <= 0) continue;
      stand.set(x.id, stand.get(x.id) - nimm); rest -= nimm * pro; out.set(x.id, rund((out.get(x.id) || 0) + nimm));
    }
  }
  return [...out].map(([id, n]) => ({ id, n }));
}
// Was lässt sich mit dem Vorrat kochen? Salz, Pfeffer und Wasser gelten als vorhanden.
const IMMER = /^(etwas )?(salz|pfeffer|salz und pfeffer|wasser|leitungswasser|eiswürfel)\b/i;
export function kochbar(rezepte, vorrat, heute) {
  return rezepte.map((r) => {
    const fehlt = [], unklar = [], bald = new Map(); let da = 0;
    for (const z of r.zutaten) {
      if (IMMER.test(z.name.trim())) continue;
      const d = deckung(z, vorrat);
      for (const x of d.da) if (x.mhd && x.mhd <= plus(heute, 7)) bald.set(x.id, x);
      if (d.reicht) da++; else if (d.unklar) unklar.push(z.name); else fehlt.push({ ...z, menge: d.rest, teilweise: d.da.length > 0 });
    }
    return { rezept: r, da, fehlt, unklar, bald: [...bald.values()].sort((a, b) => a.mhd.localeCompare(b.mhd)) };
  }).filter((x) => x.da + x.unklar.length > 0 || !x.fehlt.length)
    .sort((a, b) => a.fehlt.length - b.fehlt.length || b.bald.length - a.bald.length || (a.bald[0]?.mhd || "9").localeCompare(b.bald[0]?.mhd || "9") || a.rezept.name.localeCompare(b.rezept.name, "de"));
}
// Gekaufte Artikel in den Vorrat räumen. Haushaltsartikel ebenso, alles was im Wagen liegt.
export function einraeumen(liste, vorrat, neueId, t = Date.now()) {
  const v = new Map(vorrat.map((x) => [x.id, x])), neu = new Set();
  for (const a of liste.filter((x) => x.ok && !x.weg)) {
    const m = mengeLesen(a.menge), da = [...v.values()].find((x) => !x.weg && !x.rest && ((a.code && x.code === a.code) || x.name.toLowerCase() === a.name.toLowerCase()));
    const passtPackung = da && (!m.packung || !da.packung || (da.einheit === m.einheit && da.packung === m.packung));
    if (da && (passtPackung || (da.packung && da.einheit === m.einheit))) { const n = passtPackung ? m.n : (m.n * m.packung) / da.packung; v.set(da.id, { ...gebucht(da, n, "", t), packung: da.packung || m.packung, einheit: da.packung ? da.einheit : m.einheit }); neu.add(da.id); }
    else { const id = neueId(); v.set(id, vorratArtikel({ id, name: a.name, code: a.code, n: m.n, packung: m.packung, einheit: m.einheit, kategorie: a.kategorie, laden: a.laden, t }, t)); neu.add(id); }
  }
  return { vorrat: [...neu].map((id) => v.get(id)), liste: liste.filter((x) => x.ok && !x.weg).map((x) => ({ ...x, weg: true, t })) };
}

/* ---------- Anzeige ---------- */
const zeile = (x, heute, liste) => {
  const mit = x.n > 0 ? x.ch.filter((c) => c.mhd) : [], eins = mit.length === 1 && x.ch.length === 1;
  const ab = mit.slice(0, 3).map((c) => `<span class="${c.mhd <= plus(heute, 7) ? "bald" : ""}">${eins ? "" : `${zf.format(c.n)} `}${c.mhd < heute ? "abgelaufen am" : eins ? "haltbar bis" : "bis"} ${kurzDatum(c.mhd)}</span>`).join(", ") + (mit.length > 3 ? " …" : "");
  const info = [x.rest && (x.n === 1 ? "Portion" : "Portionen"), inhalt(x) && esc(inhalt(x)), ab, x.min && x.n < x.min ? "unter Mindestbestand" : ""].filter(Boolean).join(", ");
  return `<li class="vorrat"><button data-vorrat="${esc(x.id)}"><span><span class="name">${esc(x.name)}</span>${info ? `<small>${info}</small>` : ""}</span></button>${x.n > 0 ? `<div class="stepper klein"><button data-vorratbuchen="${esc(x.id)}" data-d="-1" aria-label="${esc(x.name)}: eine Packung ausbuchen">−</button><b>${zf.format(x.n)}</b><button data-vorratbuchen="${esc(x.id)}" data-d="1" aria-label="${esc(x.name)}: eine Packung einbuchen">+</button></div>` : aufListe(x, liste) ? '<span class="leise klein">auf der Liste</span>' : `<button class="chip" data-vorratkaufen="${esc(x.id)}">Auf die Liste</button>`}</li>`;
};
export function vorratHtml(vorrat, liste, heute, suche = "") {
  const q = suche.toLowerCase().trim(), l = vorrat.filter((x) => !x.weg && (!q || x.name.toLowerCase().includes(q))).sort((a, b) => a.name.localeCompare(b.name, "de")), da = l.filter((x) => x.n > 0), leer = l.filter((x) => x.n <= 0 && !x.rest), bald = baldAb(da, heute);
  const teil = (titel, x, zahl) => `<section class="mahlzeit"><header><h2>${esc(titel)}</h2>${zahl ? `<span class="leise klein">${x.length}</span>` : ""}</header><ul class="liste">${x.map((y) => zeile(y, heute, liste)).join("")}</ul></section>`;
  return (bald.length ? teil("Zuerst aufbrauchen", bald) : "") + kategorien(da.filter((x) => !bald.includes(x))).sort((a, b) => a[0].localeCompare(b[0], "de")).map(([k, x]) => teil(k, x, true)).join("") + (leer.length ? teil("Aufgebraucht", leer) : "");
}
