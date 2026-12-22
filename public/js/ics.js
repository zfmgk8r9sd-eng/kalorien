// Kalenderdatei nach RFC 5545. Läuft in der App und auf dem Server.
const ZEIT = { fruehstueck: "07:30", mittag: "12:00", abend: "18:30", snack: "15:30" };
const NAME = { fruehstueck: "Frühstück", mittag: "Mittagessen", abend: "Abendessen", snack: "Snack" };
const enc = new TextEncoder();
const text = (s) => String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n").replace(/[\u0000-\u001f]/g, "");
// Zeilen dürfen höchstens 75 Bytes lang sein
function falten(z) {
  let out = "", n = 0;
  for (const c of z) { const b = enc.encode(c).length; if (n + b > 74) { out += "\r\n "; n = 1; } out += c; n += b; }
  return out;
}
export function kalender(plan, jetzt = new Date()) {
  const z = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Kalorien//Essensplan//DE", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Essensplan", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H"];
  const stempel = jetzt.toISOString().replace(/[-:]|\.\d+/g, "");
  for (const p of plan) {
    const [h, m] = (p.zeit || ZEIT[p.mahlzeit]).split(":").map(Number), ende = Math.min(h * 60 + m + 45, 1439), d = p.datum.replace(/-/g, "");
    const t = (x) => `${d}T${String(Math.floor(x / 60)).padStart(2, "0")}${String(x % 60).padStart(2, "0")}00`;
    const info = [p.kcal ? `${Math.round(p.kcal)} kcal für dich` : "", p.portionen > 1 ? `Gekocht für ${p.portionen} Portionen` : "", p.notiz || ""].filter(Boolean).join("\n");
    z.push("BEGIN:VEVENT", `UID:${p.id}@kalorien`, `DTSTAMP:${stempel}`, `DTSTART:${t(h * 60 + m)}`, `DTEND:${t(ende)}`, `SUMMARY:${text(`${NAME[p.mahlzeit]}: ${p.name}`)}`, ...(info ? [`DESCRIPTION:${text(info)}`] : []), "TRANSP:TRANSPARENT", "END:VEVENT");
  }
  return z.concat("END:VCALENDAR", "").map(falten).join("\r\n");
}
export function planPruefen(x) {
  if (!Array.isArray(x)) return null;
  return x.slice(0, 400).filter((p) => /^[a-z0-9]{4,12}$/.test(p?.id) && /^\d{4}-\d{2}-\d{2}$/.test(p.datum) && NAME[p.mahlzeit] && (!p.zeit || /^([01]\d|2[0-3]):[0-5]\d$/.test(p.zeit)))
    .map((p) => ({ id: p.id, datum: p.datum, mahlzeit: p.mahlzeit, zeit: p.zeit || null, name: String(p.name || "").slice(0, 120), portionen: Number(p.portionen) || 1, kcal: Number(p.kcal) || 0, notiz: String(p.notiz || "").slice(0, 300) }));
}
