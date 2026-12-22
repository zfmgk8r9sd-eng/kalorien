import { kv, kvSetzen } from "./db.js";
const zufall = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
async function ruf(pfad, methode, key, daten) {
  const r = await fetch(pfad, { method: methode, headers: { "Content-Type": "application/json", ...(key ? { "X-Schluessel": key } : {}) }, body: daten ? JSON.stringify(daten) : undefined, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw Object.assign(new Error("Server antwortet mit " + r.status), { status: r.status });
  return r.json();
}
export async function starten(art, daten) {
  const alt = await kv(art), z = alt || { token: zufall(), key: zufall() };
  await ruf(`/api/${art}/${z.token}`, "PUT", z.key, daten);
  if (daten.pin) z.pin = daten.pin;
  await kvSetzen(art, z); return z;
}
export async function beenden(art) { const z = await kv(art); if (z) await ruf(`/api/${art}/${z.token}`, "DELETE", z.key); await kvSetzen(art, null); }
export const abgleichen = async (z, items) => (await ruf(`/api/liste/${z.token}`, "POST", z.key, { items })).items;
export const planSenden = (z, plan) => ruf(`/api/kalender/${z.token}`, "PUT", z.key, { plan });
export const listenLink = (z) => `${location.origin}/liste#${z.token}`;
export const kalenderLink = (z, abo) => `${abo ? "webcal:" : location.protocol}//${location.host}/kalender/${z.token}.ics`;
