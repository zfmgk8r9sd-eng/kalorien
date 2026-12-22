import { kv, kvSetzen } from "./db.js";
import { ruf } from "./server.js";
import { tag } from "./util.js";

export const pushMoeglich = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
let schluessel;

export async function geraet() {
  let id = await kv("geraet");
  if (!id) { id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join(""); await kvSetzen("geraet", id); }
  return id;
}
const api = async (pfad, methode, daten) => ruf(pfad, methode, daten, { "X-Geraet": await geraet() });
export async function vorbereiten() { if (pushMoeglich() && !schluessel) schluessel = (await api("/api/push/schluessel")).schluessel; }
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Berlin";

async function anmelden(zeit) {
  await vorbereiten();
  const reg = await navigator.serviceWorker.ready;
  let abo = await reg.pushManager.getSubscription();
  if (!abo) abo = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(schluessel) });
  await api("/api/push", "PUT", { abo: abo.toJSON(), zeit, zone: zone() });
  await kvSetzen("push", { aktiv: true, zeit, zone: zone(), erneuert: tag() });
}
// Muss direkt aus einem Tipp heraus aufgerufen werden, sonst fragt iOS nicht nach.
export async function aktivieren(zeit) {
  const p = await Notification.requestPermission();
  if (p !== "granted") throw new Error("Mitteilungen sind nicht erlaubt. Du kannst das in den iPhone-Einstellungen unter Mitteilungen > Kalorien ändern.");
  await anmelden(zeit);
}
export async function deaktivieren() {
  const alt = (await kv("push")) || {};
  await api("/api/push", "DELETE");
  const reg = await navigator.serviceWorker.ready;
  await (await reg.pushManager.getSubscription())?.unsubscribe();
  await kvSetzen("push", { ...alt, aktiv: false });
}
export const testen = () => api("/api/push/test", "POST");
// Koch-Timer: Der Server erinnert auch dann, wenn die App im Hintergrund ist. ende = null bricht ab.
export async function timerMelden(id, ende) {
  try { if ((await kv("push"))?.aktiv) await api("/api/push/timer", "POST", { id, ende }); } catch { /* offline: Der Timer in der App läuft trotzdem */ }
}
// Einmal pro Tag erneuern: fängt abgelaufene Abos und Reisen in andere Zeitzonen ab.
export async function auffrischen(sofort) {
  const p = await kv("push");
  if (!p?.aktiv || !navigator.onLine || !pushMoeglich() || Notification.permission !== "granted") return;
  if (!sofort && p.erneuert === tag() && p.zone === zone()) return;
  await anmelden(p.zeit);
}
