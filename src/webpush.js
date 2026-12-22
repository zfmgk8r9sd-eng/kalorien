// Web Push nach RFC 8291 (Verschlüsselung) und RFC 8292 (VAPID), nur mit WebCrypto.
const enc = new TextEncoder();

export const b64url = (buf) => {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
export const unb64url = (s) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

const concat = (...teile) => {
  const out = new Uint8Array(teile.reduce((n, t) => n + t.byteLength, 0));
  let o = 0;
  for (const t of teile) { out.set(new Uint8Array(t.buffer ?? t, t.byteOffset ?? 0, t.byteLength), o); o += t.byteLength; }
  return out;
};

export async function neueVapidSchluessel() {
  const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  return {
    privat: await crypto.subtle.exportKey("jwk", k.privateKey),
    oeffentlich: b64url(await crypto.subtle.exportKey("raw", k.publicKey)),
  };
}

async function vapidHeader(endpoint, vapid, kontakt) {
  const kopf = b64url(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const inhalt = b64url(enc.encode(JSON.stringify({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: kontakt,
  })));
  const key = await crypto.subtle.importKey("jwk", vapid.privat, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(`${kopf}.${inhalt}`));
  return `vapid t=${kopf}.${inhalt}.${b64url(sig)}, k=${vapid.oeffentlich}`;
}

const hkdf = async (salt, ikm, info, len) => {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, len * 8));
};

export async function verschluesseln(klartext, p256dh, auth) {
  const empfaenger = unb64url(p256dh);
  const eigene = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const eigeneRaw = new Uint8Array(await crypto.subtle.exportKey("raw", eigene.publicKey));
  const pub = await crypto.subtle.importKey("raw", empfaenger, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const geheim = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: pub }, eigene.privateKey, 256));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const ikm = await hkdf(unb64url(auth), geheim, concat(enc.encode("WebPush: info\0"), empfaenger, eigeneRaw), 32);
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const daten = new Uint8Array(await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: nonce }, key, concat(enc.encode(klartext), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // Record-Grösse 4096
  return concat(salt, rs, new Uint8Array([65]), eigeneRaw, daten);
}

export async function sendePush(abo, vapid, nachricht, kontakt) {
  const body = await verschluesseln(JSON.stringify(nachricht), abo.keys.p256dh, abo.keys.auth);
  return fetch(abo.endpoint, {
    method: "POST",
    headers: {
      Authorization: await vapidHeader(abo.endpoint, vapid, kontakt),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "10800",
      Urgency: "high",
    },
    body,
  });
}
