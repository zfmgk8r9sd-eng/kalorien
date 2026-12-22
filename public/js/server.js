// Zugang zum eigenen Server. Nur Geräte mit dem Server-Code dürfen dort etwas anlegen.
import { kv, kvSetzen } from "./db.js";
export class CodeFehlt extends Error { constructor() { super("Der Server-Code fehlt"); this.name = "CodeFehlt"; } }

export async function ruf(pfad, methode = "GET", daten, kopf = {}) {
  const token = await kv("besitzer");
  const r = await fetch(pfad, { method: methode, headers: { "Content-Type": "application/json", ...(token ? { "X-Besitzer": token } : {}), ...kopf }, body: daten === undefined ? undefined : JSON.stringify(daten), signal: AbortSignal.timeout(10000) });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && d.code) { if (token) await kvSetzen("besitzer", null); throw new CodeFehlt(); }
  if (!r.ok) throw Object.assign(new Error("Server antwortet mit " + r.status), { status: r.status, daten: d });
  return d;
}
export async function rufRoh(pfad, methode = "GET", bytes) {
  const token = await kv("besitzer");
  const r = await fetch(pfad, { method: methode, headers: { "Content-Type": "application/octet-stream", ...(token ? { "X-Besitzer": token } : {}) }, body: bytes, signal: AbortSignal.timeout(30000) });
  if (r.status === 401) { if (token) await kvSetzen("besitzer", null); throw new CodeFehlt(); }
  if (!r.ok) throw Object.assign(new Error("Server antwortet mit " + r.status), { status: r.status });
  return r;
}
export const status = () => ruf("/api/server");
export async function anmelden(code, neu) { await kvSetzen("besitzer", (await ruf("/api/server", "POST", { code, neu })).token); }
