// Automatische Sicherung: wird auf dem iPhone verschlüsselt, der Server sieht nur unlesbare Daten.
import { ruf, rufRoh } from "./server.js";
export const RUNDEN = 600000;
const enc = new TextEncoder(), dec = new TextDecoder();
export const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
export const zufallHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const unhex = (s) => Uint8Array.from(s.match(/../g), (x) => parseInt(x, 16));

// Der Schlüssel lässt sich nicht wieder auslesen, auch nicht aus dem Speicher der App
export async function schluesselAus(passwort, salz, runden = RUNDEN) {
  const roh = await crypto.subtle.importKey("raw", enc.encode(passwort.normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: unhex(salz), iterations: runden }, roh, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
const strom = async (bytes, s) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(s)).arrayBuffer());
export async function packen(daten, key) {
  let b = enc.encode(JSON.stringify(daten)), art = 0;
  if (typeof CompressionStream === "function") { b = await strom(b, new CompressionStream("gzip")); art = 1; }
  const iv = crypto.getRandomValues(new Uint8Array(12)), kopf = new Uint8Array([1, art]);
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: kopf }, key, b));
  const out = new Uint8Array(14 + c.length); out.set(kopf); out.set(iv, 2); out.set(c, 14); return out;
}
// Wirft einen Fehler, wenn das Passwort falsch oder die Datei verändert ist
export async function entpacken(buf, key) {
  const u = new Uint8Array(buf); if (u[0] !== 1 || u.length < 30) throw new Error("Unbekanntes Format");
  let b = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: u.slice(2, 14), additionalData: u.slice(0, 2) }, key, u.slice(14)));
  if (u[1] === 1) b = await strom(b, new DecompressionStream("gzip"));
  return JSON.parse(dec.decode(b));
}
export const hochladen = (z, datum, bytes) => rufRoh(`/api/tresor?${new URLSearchParams({ quelle: z.quelle, datum, salz: z.salz, runden: z.runden })}`, "PUT", bytes).then((r) => r.json());
export const staende = async () => (await ruf("/api/tresor")).staende;
export const holen = async (id) => (await rufRoh(`/api/tresor/${id}`)).arrayBuffer();
export const loeschen = (quelle) => ruf(`/api/tresor?quelle=${quelle}`, "DELETE");
