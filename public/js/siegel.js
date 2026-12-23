// Versiegeln: Jeder kann mit dem öffentlichen Schlüssel verschliessen, nur das iPhone kann öffnen.
// ECDH P-256 mit Einmalschlüssel, HKDF-SHA-256, AES-256-GCM.
const enc = new TextEncoder(), INFO = enc.encode("kalorien briefkasten v1");
const KURVE = { name: "ECDH", namedCurve: "P-256" };
export const b64 = (u) => { let s = ""; const b = new Uint8Array(u); for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
export const vonB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const b64url = (u) => b64(u).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function schluessel(privat, oeffentlich, salz, wozu) {
  const geheim = await crypto.subtle.deriveBits({ name: "ECDH", public: oeffentlich }, privat, 256);
  return crypto.subtle.deriveKey({ name: "HKDF", hash: "SHA-256", salt: salz, info: INFO }, await crypto.subtle.importKey("raw", geheim, "HKDF", false, ["deriveKey"]), { name: "AES-GCM", length: 256 }, false, [wozu]);
}
export async function neuesPaar() {
  const p = await crypto.subtle.generateKey(KURVE, false, ["deriveBits"]);
  return { privat: p.privateKey, pub: b64(await crypto.subtle.exportKey("raw", p.publicKey)) };
}
// Einmalpaar für eine Lese-Antwort: Der private Teil steckt nur im Abrufcode, den Claude bekommt.
export async function einmalPaar() {
  const p = await crypto.subtle.generateKey(KURVE, true, ["deriveBits"]);
  return { d: (await crypto.subtle.exportKey("jwk", p.privateKey)).d, pub: b64(await crypto.subtle.exportKey("raw", p.publicKey)) };
}
export function privatAus(d, pub) {
  const u = vonB64(pub);
  return crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", d, x: b64url(u.slice(1, 33)), y: b64url(u.slice(33, 65)) }, KURVE, false, ["deriveBits"]);
}
export async function versiegeln(text, pub) {
  const e = await crypto.subtle.generateKey(KURVE, true, ["deriveBits"]), epub = new Uint8Array(await crypto.subtle.exportKey("raw", e.publicKey)), iv = crypto.getRandomValues(new Uint8Array(12));
  const k = await schluessel(e.privateKey, await crypto.subtle.importKey("raw", vonB64(pub), KURVE, false, []), epub, "encrypt");
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: epub }, k, enc.encode(text)));
  const out = new Uint8Array(65 + 12 + c.length); out.set(epub); out.set(iv, 65); out.set(c, 77); return b64(out);
}
export async function oeffnen(siegel, privat) {
  const u = vonB64(siegel), epub = u.slice(0, 65), k = await schluessel(privat, await crypto.subtle.importKey("raw", epub, KURVE, false, []), epub, "decrypt");
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: u.slice(65, 77), additionalData: epub }, k, u.slice(77)));
}
