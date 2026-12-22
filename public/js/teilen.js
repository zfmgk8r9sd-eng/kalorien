import { kv, kvSetzen } from "./db.js";
import { ruf } from "./server.js";
const zufall = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
const kopf = (z) => ({ "X-Schluessel": z.key });
export async function starten(art, daten) {
  const alt = await kv(art), z = alt || { token: zufall(), key: zufall() };
  await ruf(`/api/${art}/${z.token}`, "PUT", daten, kopf(z));
  if (daten.pin) z.pin = daten.pin;
  await kvSetzen(art, z); return z;
}
export async function beenden(art) { const z = await kv(art); if (z) await ruf(`/api/${art}/${z.token}`, "DELETE", undefined, kopf(z)); await kvSetzen(art, null); }
export const abgleichen = async (z, items) => (await ruf(`/api/liste/${z.token}`, "POST", { items }, kopf(z))).items;
export const planSenden = (z, plan) => ruf(`/api/kalender/${z.token}`, "PUT", { plan }, kopf(z));
export const listenLink = (z) => `${location.origin}/liste#${z.token}`;
export const kalenderLink = (z, abo) => `${abo ? "webcal:" : location.protocol}//${location.host}/kalender/${z.token}.ics`;
