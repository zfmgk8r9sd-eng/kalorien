import { DurableObject } from "cloudflare:workers";
import { neueVapidSchluessel, sendePush } from "./webpush.js";
import { naechsterTermin } from "./zeit.js";

// Nur echte Push-Dienste als Ziel zulassen.
const PUSH_HOSTS = [/\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];

const json = (daten, status = 200) =>
  new Response(JSON.stringify(daten), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

const FELDER = "code,product_name,product_name_de,brands,quantity,product_quantity,serving_quantity,serving_size,nutriments";
const AGENT = "KalorienApp/1.0 (private Tagebuch-App)";

function aboGueltig(abo, env) {
  try {
    const u = new URL(abo.endpoint);
    if (env.TEST_PUSH_HOST && u.host === env.TEST_PUSH_HOST) return true; // nur für lokale Tests
    return u.protocol === "https:" && PUSH_HOSTS.some((r) => r.test(u.hostname)) &&
      typeof abo.keys?.p256dh === "string" && typeof abo.keys?.auth === "string";
  } catch { return false; }
}
function zoneGueltig(z) {
  try { new Intl.DateTimeFormat("en", { timeZone: z }); return typeof z === "string"; } catch { return false; }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);

    // Umweg zu Open Food Facts, falls die direkte Abfrage vom Handy scheitert.
    const prod = url.pathname.match(/^\/api\/produkt\/(\d{6,14})$/);
    if (prod && req.method === "GET") {
      const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${prod[1]}.json?fields=${FELDER}`, { headers: { "User-Agent": AGENT } });
      return new Response(r.body, { status: r.status, headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=86400" } });
    }
    if (url.pathname === "/api/suche" && req.method === "GET") {
      const q = (url.searchParams.get("q") || "").slice(0, 80);
      if (q.length < 2) return json({ hits: [] });
      const r = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?action=process&json=1&page_size=20&lc=de&fields=${FELDER}&search_terms=${encodeURIComponent(q)}`, { headers: { "User-Agent": AGENT } });
      return new Response(r.body, { status: r.status, headers: { "Content-Type": "application/json" } });
    }

    if (url.pathname.startsWith("/api/push")) {
      const id = req.headers.get("X-Geraet") || "";
      if (!/^[0-9a-f]{32}$/.test(id)) return json({ fehler: "Gerätekennung fehlt" }, 400);
      if (req.method !== "GET" && req.headers.get("Origin") !== url.origin) return json({ fehler: "Nicht erlaubt" }, 403);
      const stub = env.ERINNERUNG.get(env.ERINNERUNG.idFromName(id));

      if (url.pathname === "/api/push/schluessel" && req.method === "GET") return json({ schluessel: await stub.schluessel() });
      if (url.pathname === "/api/push/test" && req.method === "POST") return json(await stub.test());
      if (url.pathname === "/api/push" && req.method === "GET") return json(await stub.status());
      if (url.pathname === "/api/push" && req.method === "DELETE") { await stub.abmelden(); return json({ ok: true }); }
      if (url.pathname === "/api/push" && req.method === "PUT") {
        const d = await req.json().catch(() => null);
        if (!d || !aboGueltig(d.abo, env) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(d.zeit) || !zoneGueltig(d.zone)) return json({ fehler: "Ungültige Angaben" }, 400);
        const abo = { endpoint: d.abo.endpoint, keys: { p256dh: d.abo.keys.p256dh, auth: d.abo.keys.auth } };
        return json(await stub.anmelden(abo, d.zeit, d.zone, url.origin));
      }
    }
    return json({ fehler: "Nicht gefunden" }, 404);
  },
};

// Pro Handy ein Objekt: kennt nur das Push-Abo und die Uhrzeit, keine Ernährungsdaten.
export class Erinnerung extends DurableObject {
  async schluessel() {
    let v = await this.ctx.storage.get("vapid");
    if (!v) { v = await neueVapidSchluessel(); await this.ctx.storage.put("vapid", v); }
    return v.oeffentlich;
  }
  async status() {
    const a = await this.ctx.storage.get("anmeldung");
    return { aktiv: !!a, zeit: a?.zeit, naechste: await this.ctx.storage.getAlarm(), letzterFehler: (await this.ctx.storage.get("fehler")) ?? null };
  }
  async anmelden(abo, zeit, zone, origin) {
    await this.schluessel();
    await this.ctx.storage.put("anmeldung", { abo, zeit, zone, origin });
    const naechste = naechsterTermin(Date.now(), zeit, zone);
    await this.ctx.storage.setAlarm(naechste);
    return { ok: true, naechste };
  }
  async abmelden() {
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.delete("anmeldung");
  }
  async test() {
    if (!(await this.ctx.storage.get("anmeldung"))) return { ok: false, status: 0 };
    return this.senden(true);
  }
  async alarm(info) {
    const a = await this.ctx.storage.get("anmeldung");
    if (!a) return;
    // Zuerst den nächsten Abend planen, damit ein Fehler heute die Serie nicht stoppt.
    await this.ctx.storage.setAlarm(naechsterTermin(Date.now(), a.zeit, a.zone));
    for (let versuch = 0; versuch < 3; versuch++) {
      const r = await this.senden(false);
      if (r.ok || r.abgelaufen) return;
      await new Promise((f) => setTimeout(f, 2000 * (versuch + 1)));
    }
  }
  async senden(test) {
    const a = await this.ctx.storage.get("anmeldung");
    const vapid = await this.ctx.storage.get("vapid");
    // Deklaratives Format (ab iOS 18.4): Scheitert der Service Worker, zeigt iOS diesen Text.
    // Normalerweise ersetzt ihn der Service Worker durch die Zusammenfassung vom Gerät.
    const nachricht = {
      web_push: 8030,
      mutable: true,
      notification: {
        title: "Dein Tag in Zahlen",
        body: "Tippe hier, um deine Zusammenfassung zu sehen.",
        navigate: `${a.origin}/?ansicht=heute`,
        lang: "de-CH",
      },
      test,
    };
    try {
      const r = await sendePush(a.abo, vapid, nachricht, a.origin.startsWith("https:") ? a.origin : "https://example.com");
      const text = r.ok ? "" : (await r.text()).slice(0, 200);
      await this.ctx.storage.put("fehler", r.ok ? null : `${r.status} ${text}`);
      const abgelaufen = r.status === 404 || r.status === 410;
      if (abgelaufen) await this.abmelden();
      return { ok: r.ok, status: r.status, abgelaufen };
    } catch (e) {
      await this.ctx.storage.put("fehler", String(e).slice(0, 200));
      return { ok: false, status: 0 };
    }
  }
}
