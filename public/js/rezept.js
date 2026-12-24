// Rezept-Logik ohne Browser-Abhängigkeiten.
import { neueId, zahl } from "./util.js";

const BRUECHE = [[0, ""], [0.25, "¼"], [0.33, "⅓"], [0.5, "½"], [0.67, "⅔"], [0.75, "¾"], [1, ""]];
const zf = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 });
const METRISCH = /^(g|kg|mg|ml|cl|dl|l)$/i;

export function mengeText(menge, einheit) {
  if (menge == null) return "";
  let m = menge, e = einheit || "";
  if (METRISCH.test(e)) {
    if (e === "g" && m >= 1000) { m /= 1000; e = "kg"; } else if (e === "ml" && m >= 1000) { m /= 1000; e = "l"; }
    const klein = e === "g" || e === "ml";
    const r = klein ? (m >= 100 ? Math.round(m / 5) * 5 : m >= 10 ? Math.round(m) : Math.round(m * 2) / 2) : Math.round(m * 100) / 100;
    return `${zf.format(r)} ${e}`;
  }
  let ganz = Math.floor(m), rest = m - ganz, b = BRUECHE.reduce((a, x) => (Math.abs(x[0] - rest) < Math.abs(a[0] - rest) ? x : a));
  if (b[0] === 1) { ganz++; b = BRUECHE[0]; }
  if (!ganz && !b[1]) b = BRUECHE[1];
  return [`${ganz || ""}${b[1]}` || "0", e].filter(Boolean).join(" ");
}
export const zutatText = (z, faktor) => [mengeText(z.menge == null ? null : z.menge * faktor, z.einheit), z.name].filter(Boolean).join(" ");

// Text eines Schritts in Teile zerlegen: {z1} wird zur umgerechneten Zutat.
export function schrittTeile(rezept, schritt, faktor) {
  return schritt.text.split(/(\{[^{}]+\})/).filter(Boolean).map((t) => {
    const z = t[0] === "{" && rezept.zutaten.find((x) => x.id === t.slice(1, -1).trim());
    return z ? { zutat: zutatText(z, faktor) } : { text: t };
  });
}
export const zutatenImSchritt = (rezept, schritt) => rezept.zutaten.filter((z) => schritt.text.includes(`{${z.id}}`));

export const dauerText = (s) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return [h && `${h} Std.`, m && `${m} Min.`, r && `${r} Sek.`].filter(Boolean).join(" ");
};
export const uhrText = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600);
  return `${h ? h + ":" : ""}${String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export function rezeptPruefen(r, fehler, hinweise) {
  const name = String(r?.name || "").trim().slice(0, 120), wo = `Rezept „${name || "ohne Name"}“`;
  const liste = (x) => (Array.isArray(x) ? x : []);
  if (!name) { fehler.push("Rezept: Der Name fehlt."); return null; }
  const zutaten = liste(r.zutaten).slice(0, 80).map((z, i) => {
    if (typeof z === "string") return { id: `z${i + 1}`, menge: null, einheit: "", name: z.trim().slice(0, 120) };
    const m = zahl(z?.menge);
    return { id: String(z?.id || `z${i + 1}`).trim().slice(0, 20), menge: m > 0 && m < 100000 ? m : null, einheit: String(z?.einheit || "").trim().slice(0, 20), name: String(z?.name || "").trim().slice(0, 120) };
  }).filter((z) => z.name);
  const ids = new Set(zutaten.map((z) => z.id));
  let fremd = 0;
  const schritte = liste(r.schritte).slice(0, 60).map((s) => {
    const o = typeof s === "string" ? { text: s } : s || {};
    const text = String(o.text || "").trim().slice(0, 2000).replace(/\s*\{([^{}]+)\}/g, (g, id) => (ids.has(id.trim()) ? g.replace(/\{\s*|\s*\}/g, (c) => c.trim()) : (fremd++, "")));
    const sek = Number.isFinite(zahl(o.timer_sek)) ? zahl(o.timer_sek) : zahl(o.timer_min) * 60;
    return { titel: String(o.titel || "").trim().slice(0, 80), text, timer: sek > 0 && sek <= 43200 ? Math.round(sek) : null };
  }).filter((s) => s.text);
  if (!zutaten.length || !schritte.length) { fehler.push(`${wo}: Zutaten oder Schritte fehlen.`); return null; }
  if (fremd) hinweise.push(`${wo}: Im Text kam eine Zutat vor, die nicht in der Zutatenliste steht.`);
  const p = zahl(r.portionen), n = r.pro_portion || {}, kcal = zahl(n.kcal);
  const w = (k, max) => { const x = zahl(n[k]); return x >= 0 && x <= max ? Math.round(x * 10) / 10 : 0; };
  const naehr = kcal >= 0 && kcal <= 5000 ? { kcal: Math.round(kcal), eiweiss: w("eiweiss", 500), kohlenhydrate: w("kohlenhydrate", 800), fett: w("fett", 500), ...(n.zucker != null && zahl(n.zucker) >= 0 ? { zucker: w("zucker", 500) } : {}) } : null;
  if (!naehr) hinweise.push(`${wo}: Ohne Kalorien pro Portion lässt es sich nicht ins Tagebuch eintragen.`);
  const zeit = zahl(r.zeit_min);
  return { id: neueId(), name, beschreibung: String(r.beschreibung || "").trim().slice(0, 500), portionen: p >= 1 && p <= 50 ? Math.round(p) : 2, zeit: zeit > 0 && zeit <= 2880 ? Math.round(zeit) : null, naehr, zutaten, schritte, tipps: String(r.tipps || "").trim().slice(0, 1500) };
}

// Zurück ins Austauschformat, damit Claude ein gespeichertes Rezept anpassen kann.
export function rezeptFuerClaude(r) {
  const o = { app: "kalorien", version: 1, rezepte: [{ name: r.name, beschreibung: r.beschreibung || undefined, portionen: r.portionen, zeit_min: r.zeit || undefined, pro_portion: r.naehr || undefined, zutaten: r.zutaten.map((z) => ({ id: z.id, menge: z.menge ?? undefined, einheit: z.einheit || undefined, name: z.name })), schritte: r.schritte.map((s) => ({ titel: s.titel || undefined, text: s.text, ...(s.timer ? (s.timer % 60 ? { timer_sek: s.timer } : { timer_min: s.timer / 60 }) : {}) })), tipps: r.tipps || undefined }] };
  return `Dieses Rezept ist in meiner Kalorien-App gespeichert. Ich möchte es anpassen. Behalte den Namen, dann ersetzt die App das alte Rezept:\n\n\`\`\`json\n${JSON.stringify(o, null, 1)}\n\`\`\``;
}
export const portionenText = (n) => `${mengeText(n, "")} ${n > 1 ? "Portionen" : "Portion"}`;
export const rezeptEintrag = (r, anzahl) => ({ name: r.name, menge: portionenText(anzahl), kcal: Math.round(r.naehr.kcal * anzahl), ...Object.fromEntries(["eiweiss", "kohlenhydrate", "fett", "zucker"].filter((k) => typeof r.naehr[k] === "number").map((k) => [k, Math.round(r.naehr[k] * anzahl * 10) / 10])), anzahl, rz: { id: r.id, name: r.name, naehr: r.naehr } });
