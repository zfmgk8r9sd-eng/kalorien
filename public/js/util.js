export const MAHLZEITEN = [
  ["fruehstueck", "Frühstück"], ["mittag", "Mittagessen"], ["abend", "Abendessen"], ["snack", "Snacks"],
];
export const mahlzeitName = (k) => MAHLZEITEN.find((m) => m[0] === k)?.[1] ?? k;

const zf = (n) => new Intl.NumberFormat("de-DE", { maximumFractionDigits: n });
const f0 = zf(0), f1 = zf(1);
export const n0 = (x) => f0.format(Math.round(x || 0));
export const n1 = (x) => f1.format(Math.round((x || 0) * 10) / 10);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const tag = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const alsDatum = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12); };
export const plusTage = (s, n) => { const d = alsDatum(s); d.setDate(d.getDate() + n); return tag(d); };
export const datumText = (s, opt = { weekday: "long", day: "numeric", month: "long" }) =>
  new Intl.DateTimeFormat("de-DE", opt).format(alsDatum(s));
export function tagName(s) {
  const h = tag();
  if (s === h) return "Heute";
  if (s === plusTage(h, -1)) return "Gestern";
  if (s === plusTage(h, 1)) return "Morgen";
  return datumText(s, { weekday: "long" });
}
export const neueId = () => {
  const z = "abcdefghjkmnpqrstuvwxyz23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => z[b % z.length]).join("");
};
// Tippt jemand "1.240" oder "78,4" in ein Feld, gilt deutsche Schreibweise.
export const eingabe = (v) => zahl(typeof v === "string" && /^\s*[1-9]\d{0,2}(\.\d{3})+(,\d+)?\s*$/.test(v) ? v.replace(/\./g, "") : v);
export const feldwert = (v) => (v == null ? "" : String(v).replace(".", ","));
// "1240,5" oder "1.5" -> Zahl
export const zahl = (v) => {
  if (typeof v === "number") return Number.isFinite(v) ? v : NaN;
  if (typeof v !== "string" || !v.trim()) return NaN;
  const m = v.replace(/['’\s]/g, "").replace(",", ".").match(/^-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : NaN;
};
