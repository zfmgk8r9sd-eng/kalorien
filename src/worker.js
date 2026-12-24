import { DurableObject } from "cloudflare:workers";
import { neueVapidSchluessel, sendePush } from "./webpush.js";
import { mcp } from "./mcp.js";
import { ABHOLEN, ANFRAGEN, ANLEITUNG, einwerfen, einwurfPruefen, leseanfragePruefen, uebersicht, WERKZEUGE } from "./briefkasten.js";
import { einmalPaar, oeffnen, privatAus } from "../public/js/siegel.js";
import { behalten } from "./behalten.js";
import { naechsterTermin } from "./zeit.js";
import { kalender, planPruefen } from "../public/js/ics.js";
import { mergen } from "../public/js/liste.js";
import { vorratMergen } from "../public/js/vorrat.js";

// Nur echte Push-Dienste als Ziel zulassen.
const PUSH_HOSTS = [/\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];

const json = (daten, status = 200) =>
  new Response(JSON.stringify(daten), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

const FELDER = "code,product_name,product_name_de,brands,quantity,product_quantity,serving_quantity,serving_size,nutriments,ingredients_text,ingredients_text_de,categories_tags";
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
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    // Kalender-Abo: nur lesen, die Adresse ist geheim
    const kal = url.pathname.match(/^\/kalender\/([0-9a-f]{32})\.ics$/);
    if (kal) {
      const plan = await env.TEILEN.get(env.TEILEN.idFromName("k" + kal[1])).lesen();
      if (!plan) return new Response("Nicht gefunden", { status: 404 });
      return new Response(kalender(plan), { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="essensplan.ics"', "Cache-Control": "no-cache" } });
    }
    // Eingang für Claude: einwerfen und um Lesen bitten. Unbekannte Adressen sehen aus wie nicht vorhanden.
    const ein = url.pathname.match(/^\/mcp\/([0-9a-f]{48})$/);
    if (ein) {
      const kasten = env.BRIEFKASTEN.get(env.BRIEFKASTEN.idFromName("briefkasten")), an = await kasten.angaben(ein[1]);
      if (!an) return new Response("Nicht gefunden", { status: 404 });
      return mcp(req, {
        info: { name: "kalorien-briefkasten", title: "Kalorien-App", version: "2.0.0" }, anleitung: ANLEITUNG, werkzeuge: WERKZEUGE,
        aufrufen: async (name, args) => {
          if (name === ANFRAGEN.name) return lesenAnfragen(kasten, ein[1], an, args, env, ctx);
          if (name === ABHOLEN.name) return lesenAbholen(kasten, ein[1], args);
          const r = einwurfPruefen(args, an.zone);
          if (!r.daten) return { fehler: true, text: `Nichts abgelegt. Bitte korrigieren und noch einmal senden:\n- ${r.fehler.join("\n- ")}` };
          if (!(await kasten.einwerfen(ein[1], await einwerfen(r.daten, an.pub)))) return { fehler: true, text: "Der Briefkasten ist voll. Der Nutzer soll zuerst die App öffnen." };
          const geraet = await kasten.geraet();
          if (geraet) ctx.waitUntil(env.ERINNERUNG.get(env.ERINNERUNG.idFromName(geraet)).neuePost(uebersicht(r.plan)));
          return { text: `Abgelegt: ${uebersicht(r.plan)}. Noch nicht eingetragen: Der Nutzer muss es in der App bestätigen.${r.hinweise.length ? `\nHinweise:\n- ${r.hinweise.join("\n- ")}` : ""}` };
        },
      });
    }
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);

    // Server-Code: Nur wer ihn kennt, darf hier etwas anlegen
    const server = env.SERVER.get(env.SERVER.idFromName("server"));
    if (url.pathname === "/api/server") {
      if (req.method === "GET") return json(await server.status());
      if (req.method !== "POST" || req.headers.get("Origin") !== url.origin) return json({ fehler: "Nicht erlaubt" }, 403);
      const d = await req.json().catch(() => null);
      const r = await server.anmelden(String(d?.code ?? "").slice(0, 200), d?.neu === true);
      return json(r, r.status);
    }
    const besitzer = () => server.pruefen(req.headers.get("X-Besitzer") || "");
    const CODE = { fehler: "Server-Code nötig", code: true };

    const brief = url.pathname.match(/^\/api\/briefkasten(?:\/([0-9a-f]{16}))?$/);
    if (brief) {
      if (!(await besitzer())) return json(CODE, 401);
      const kasten = env.BRIEFKASTEN.get(env.BRIEFKASTEN.idFromName("briefkasten"));
      if (req.method === "GET") {
        // Das iPhone sagt bei jedem Abholen, ob und wo es benachrichtigt werden möchte
        const g = req.headers.get("X-Geraet");
        if (g === "aus" || /^[0-9a-f]{32}$/.test(g || "")) await kasten.melden(g === "aus" ? null : g);
        return json(await kasten.abholen());
      }
      if (req.headers.get("Origin") !== url.origin) return json({ fehler: "Nicht erlaubt" }, 403);
      if (req.method === "DELETE") { if (brief[1]) await kasten.entfernen(brief[1]); else await kasten.abschalten(); return json({ ok: true }); }
      if (req.method === "PUT" && !brief[1]) {
        const d = await req.json().catch(() => null);
        if (!/^[A-Za-z0-9+/]{87}=$/.test(d?.pub || "") || !zoneGueltig(d?.zone)) return json({ fehler: "Ungültig" }, 400);
        return json(await kasten.einrichten(d.pub, d.zone, d.neu === true));
      }
      return json({ fehler: "Nicht erlaubt" }, 405);
    }

    // Antwort auf eine Leseanfrage: auf dem iPhone versiegelt oder abgelehnt
    const ant = url.pathname.match(/^\/api\/antwort\/([0-9a-f]{16})$/);
    if (ant) {
      if (!(await besitzer())) return json(CODE, 401);
      if (req.method !== "PUT" || req.headers.get("Origin") !== url.origin) return json({ fehler: "Nicht erlaubt" }, 403);
      const d = await req.json().catch(() => null), nein = d?.nein === true;
      if (!nein && !(typeof d?.daten === "string" && d.daten.length > 100 && d.daten.length < 600000 && /^[A-Za-z0-9+/]+=*$/.test(d.daten))) return json({ fehler: "Ungültig" }, 400);
      return (await env.BRIEFKASTEN.get(env.BRIEFKASTEN.idFromName("briefkasten")).beantworten(ant[1], nein ? null : d.daten)) ? json({ ok: true }) : json({ fehler: "Abgelaufen" }, 410);
    }

    // Verschlüsselte Sicherungen
    if (url.pathname === "/api/tresor" || /^\/api\/tresor\/[0-9a-f]{16}$/.test(url.pathname)) {
      if (!(await besitzer())) return json(CODE, 401);
      const tresor = env.TRESOR.get(env.TRESOR.idFromName("tresor")), id = url.pathname.split("/")[3], p = url.searchParams;
      if (req.method === "GET" && !id) return json({ staende: await tresor.liste() });
      if (req.method === "GET") { const b = await tresor.lesen(id); return b ? new Response(b, { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store" } }) : json({ fehler: "Nicht gefunden" }, 404); }
      if (req.headers.get("Origin") !== url.origin || id) return json({ fehler: "Nicht erlaubt" }, 403);
      if (!/^[0-9a-f]{16}$/.test(p.get("quelle") || "")) return json({ fehler: "Ungültig" }, 400);
      if (req.method === "DELETE") { await tresor.loeschen(p.get("quelle")); return json({ ok: true }); }
      if (req.method === "PUT") {
        const runden = Number(p.get("runden")), b = await req.arrayBuffer();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(p.get("datum") || "") || !/^[0-9a-f]{32}$/.test(p.get("salz") || "") || !(runden >= 100000 && runden <= 5000000) || b.byteLength < 30) return json({ fehler: "Ungültig" }, 400);
        if (b.byteLength > 12e6) return json({ fehler: "Zu groß" }, 413);
        return json(await tresor.speichern({ quelle: p.get("quelle"), datum: p.get("datum"), salz: p.get("salz"), runden }, b));
      }
      return json({ fehler: "Nicht erlaubt" }, 405);
    }

    // PIN gegen ein Zugangs-Token tauschen
    const pin = url.pathname.match(/^\/api\/liste\/([0-9a-f]{32})\/pin$/);
    if (pin && req.method === "POST") {
      if (req.headers.get("Origin") !== url.origin) return json({ fehler: "Nicht erlaubt" }, 403);
      const d = await req.json().catch(() => null);
      const r = await env.TEILEN.get(env.TEILEN.idFromName("l" + pin[1])).anmelden(String(d?.pin ?? "").slice(0, 20));
      return json(r, r.status);
    }

    // Geteilte Einkaufsliste und Kalender. Anlegen, ersetzen und löschen kann nur, wer den Schlüssel der App hat.
    const teil = url.pathname.match(/^\/api\/(liste|kalender)\/([0-9a-f]{32})$/);
    if (teil) {
      if (req.headers.get("Origin") !== url.origin) return json({ fehler: "Nicht erlaubt" }, 403);
      const text = await req.text();
      if (text.length > 600000) return json({ fehler: "Zu groß" }, 413);
      let d = {}; try { d = JSON.parse(text || "{}"); } catch { return json({ fehler: "Ungültig" }, 400); }
      const liste = teil[1] === "liste", stub = env.TEILEN.get(env.TEILEN.idFromName((liste ? "l" : "k") + teil[2])), key = req.headers.get("X-Schluessel") || "";
      if (req.method === "POST" && liste) {
        if (!Array.isArray(d.items)) return json({ fehler: "Ungültig" }, 400);
        const r = await stub.abgleichen(d.items, Array.isArray(d.vorrat) ? d.vorrat : [], key, req.headers.get("X-Zugang") || "");
        return json(r, r.status);
      }
      if (!/^[0-9a-f]{32}$/.test(key)) return json({ fehler: "Nicht erlaubt" }, 403);
      if (req.method === "PUT") { if (!(await besitzer())) return json(CODE, 401); const wert = liste ? (Array.isArray(d.items) ? mergen(d.items, []) : null) : planPruefen(d.plan); if (liste && d.pin !== undefined && !/^\d{4,8}$/.test(d.pin)) return json({ fehler: "PIN muss 4 bis 8 Ziffern haben" }, 400); return wert && (await stub.setzen(key, wert, liste, d.pin, liste && Array.isArray(d.vorrat) ? d.vorrat : [])) ? json({ ok: true }) : json({ fehler: "Nicht erlaubt" }, 403); }
      if (req.method === "DELETE") return (await stub.loeschen(key)) ? json({ ok: true }) : json({ fehler: "Nicht erlaubt" }, 403);
      return json({ fehler: "Nicht erlaubt" }, 405);
    }

    // Umweg zu Open Food Facts, falls die direkte Abfrage vom Handy scheitert.
    const prod = url.pathname.match(/^\/api\/produkt\/(\d{6,14})$/);
    if (prod && req.method === "GET") {
      if (!(await besitzer())) return json(CODE, 401);
      const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${prod[1]}.json?fields=${FELDER}`, { headers: { "User-Agent": AGENT } });
      return new Response(r.body, { status: r.status, headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=86400" } });
    }
    if (url.pathname === "/api/suche" && req.method === "GET") {
      if (!(await besitzer())) return json(CODE, 401);
      const q = (url.searchParams.get("q") || "").slice(0, 80);
      if (q.length < 2) return json({ hits: [] });
      const r = await fetch(`https://world.openfoodfacts.org/cgi/search.pl?action=process&json=1&page_size=20&lc=de&fields=${FELDER}&search_terms=${encodeURIComponent(q)}`, { headers: { "User-Agent": AGENT } });
      return new Response(r.body, { status: r.status, headers: { "Content-Type": "application/json" } });
    }

    if (url.pathname.startsWith("/api/push")) {
      const id = req.headers.get("X-Geraet") || "";
      if (!/^[0-9a-f]{32}$/.test(id)) return json({ fehler: "Gerätekennung fehlt" }, 400);
      if (req.method !== "GET" && req.headers.get("Origin") !== url.origin) return json({ fehler: "Nicht erlaubt" }, 403);
      if (!(await besitzer())) return json(CODE, 401);
      const stub = env.ERINNERUNG.get(env.ERINNERUNG.idFromName(id));

      if (url.pathname === "/api/push/schluessel" && req.method === "GET") return json({ schluessel: await stub.schluessel() });
      if (url.pathname === "/api/push/test" && req.method === "POST") return json(await stub.test());
      if (url.pathname === "/api/push/timer" && req.method === "POST") {
        const d = await req.json().catch(() => null);
        if (!/^[a-z0-9]{8}$/.test(d?.id) || !(d.ende === null || (d.ende > Date.now() - 60000 && d.ende < Date.now() + 13 * 3600e3))) return json({ fehler: "Ungültige Angaben" }, 400);
        return json(await stub.timer(d.id, d.ende));
      }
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

const hash = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))), (b) => b.toString(16).padStart(2, "0")).join("");

const zufall = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, "0")).join("");
async function lesenAnfragen(kasten, token, an, args, env, ctx) {
  const r = leseanfragePruefen(args, an.zone);
  if (!r.anfrage) return { fehler: true, text: `Keine Anfrage gestellt:\n- ${r.fehler.join("\n- ")}` };
  // Der private Teil des Einmalschlüssels steckt nur im Abrufcode. Der Server merkt sich davon bloss eine Prüfsumme.
  const id = zufall(8), paar = await einmalPaar(), code = `${id}.${paar.d}`;
  if (!(await kasten.anfragen(token, id, await einwerfen({ _lesen: { pub: paar.pub, anfrage: r.anfrage } }, an.pub), paar.pub, await hash(code)))) return { fehler: true, text: "Es sind schon zu viele Nachrichten offen. Der Nutzer soll zuerst die App öffnen." };
  const geraet = await kasten.geraet();
  if (geraet) ctx.waitUntil(env.ERINNERUNG.get(env.ERINNERUNG.idFromName(geraet)).neuePost("", true));
  return { text: `Anfrage gestellt. Abrufcode: ${code}\nBitte den Nutzer, sie in der Kalorien-App freizugeben, und rufe dann lesen_abholen mit diesem Code auf. Die Anfrage gilt 24 Stunden.` };
}
async function lesenAbholen(kasten, token, args) {
  const m = String(args?.abrufcode ?? "").trim().match(/^([0-9a-f]{16})\.([A-Za-z0-9_-]{43})$/);
  if (!m) return { fehler: true, text: "Der Abrufcode ist unvollständig. Übernimm ihn genau so, wie lesen_anfragen ihn geliefert hat." };
  const marke = await hash(m[0]);
  for (let i = 0; ; i++) {
    const a = await kasten.antwort(token, m[1], marke);
    if (a.status === "weg") return { fehler: true, text: "Zu diesem Code gibt es nichts mehr. Er wurde schon abgeholt oder ist abgelaufen. Stelle bei Bedarf eine neue Anfrage." };
    if (a.status === "nein") return { text: "Der Nutzer hat die Anfrage abgelehnt. Frage nicht erneut an, außer er bittet darum." };
    if (a.status === "bereit") return { text: `Freigegebene Daten, auf dem Server jetzt gelöscht:\n${await oeffnen(a.daten, await privatAus(m[2], a.pub))}` };
    if (i >= 8) return { text: "Noch nicht freigegeben. Bitte den Nutzer, die Anfrage in der Kalorien-App zu bestätigen, und rufe das Werkzeug mit demselben Code wieder auf, sobald er antwortet." };
    await new Promise((f) => setTimeout(f, 2500));
  }
}

// Zählt Fehlversuche: nach 5 falschen 15 Minuten Pause, danach viermal so lang, höchstens 1 Tag.
// Gezählt wird vor der Prüfung, damit gleichzeitige Anfragen das Limit nicht umgehen.
// marke = Kennung von Code oder PIN: Ein neuer Code beginnt ohne alte Sperre.
async function versuchen(storage, marke, pruefe) {
  const alt = await storage.get("versuche"), v = alt?.marke === marke ? alt : { n: 0, bis: 0, marke }, jetzt = Date.now(), gesperrt = () => ({ status: 429, minuten: Math.ceil((v.bis - jetzt) / 60000) });
  if (v.bis > jetzt) return gesperrt();
  v.n++;
  if (v.n % 5 === 0) v.bis = jetzt + Math.min(1440, 15 * 4 ** (v.n / 5 - 1)) * 60000;
  await storage.put("versuche", v);
  if (!(await pruefe())) return v.bis > jetzt ? gesperrt() : { status: 403, uebrig: 5 - (v.n % 5) };
  await storage.delete("versuche");
  return null;
}

// Ein einziges Objekt für den ganzen Server
export class Server extends DurableObject {
  // Kennung des gültigen Codes. Ein Secret EINRICHTUNGSCODE in Cloudflare hat Vorrang (Code vergessen).
  async gueltig() {
    if (this.env.EINRICHTUNGSCODE) return { salz: "secret", hash: await hash("secret" + this.env.EINRICHTUNGSCODE) };
    return (await this.ctx.storage.get("code")) ?? null;
  }
  async status() { return { eingerichtet: !!(await this.gueltig()) }; }
  async anmelden(code, neu) {
    let c = await this.gueltig();
    if (neu) {
      if (c) return { status: 409 };
      if (code.length < 8) return { status: 400 };
      const salz = crypto.randomUUID();
      c = { salz, hash: await hash(salz + code) };
      if (await this.ctx.storage.get("code")) return { status: 409 };
      await this.ctx.storage.put("code", c);
    } else {
      if (!c) return { status: 404 };
      const f = await versuchen(this.ctx.storage, c.hash, async () => (await hash(c.salz + code)) === c.hash);
      if (f) return f;
    }
    const token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
    // Jeder Zugang gilt nur für den Code, mit dem er entstanden ist
    await this.ctx.storage.put("geraete", [...((await this.ctx.storage.get("geraete")) ?? []), { t: await hash(token), c: c.hash }].slice(-10));
    return { status: 200, token };
  }
  async pruefen(token) {
    if (!/^[0-9a-f]{64}$/.test(token)) return false;
    const c = await this.gueltig(), t = await hash(token);
    return !!c && ((await this.ctx.storage.get("geraete")) ?? []).some((g) => g.t === t && g.c === c.hash);
  }
}

const STUECK = 1e6; // ein Wert darf höchstens 2 MB gross sein
export class Tresor extends DurableObject {
  async liste() { return ((await this.ctx.storage.get("staende")) ?? []).sort((a, b) => b.zeit - a.zeit); }
  async speichern(meta, buf) {
    const id = crypto.randomUUID().replace(/-/g, "").slice(0, 16), teile = Math.ceil(buf.byteLength / STUECK), alt = (await this.ctx.storage.get("staende")) ?? [];
    for (let i = 0; i < teile; i++) await this.ctx.storage.put(`${id}:${i}`, buf.slice(i * STUECK, (i + 1) * STUECK));
    // Erst wenn der neue Stand vollständig liegt, fällt der alte vom selben Tag weg
    const neu = behalten([...alt.filter((s) => !(s.quelle === meta.quelle && s.datum === meta.datum)), { ...meta, id, teile, groesse: buf.byteLength, zeit: Date.now() }]);
    await this.ctx.storage.put("staende", neu);
    await this.aufraeumen(alt.filter((s) => !neu.some((n) => n.id === s.id)));
    return { id };
  }
  async aufraeumen(weg) { for (const s of weg) await this.ctx.storage.delete(Array.from({ length: s.teile }, (_, i) => `${s.id}:${i}`)); }
  async lesen(id) {
    const s = (await this.liste()).find((x) => x.id === id); if (!s) return null;
    const out = new Uint8Array(s.groesse);
    for (let i = 0; i < s.teile; i++) { const t = await this.ctx.storage.get(`${id}:${i}`); if (!t) return null; out.set(new Uint8Array(t), i * STUECK); }
    return out.buffer;
  }
  async loeschen(quelle) { const alt = await this.liste(), neu = alt.filter((s) => s.quelle !== quelle); await this.ctx.storage.put("staende", neu); await this.aufraeumen(alt.filter((s) => s.quelle === quelle)); }
}

// Ein Briefkasten pro Server. Inhalt ist versiegelt, wird nach dem Abholen durch das iPhone gelöscht und verfällt sonst nach 7 Tagen.
// Leseanfragen (lese:<id>) liegen daneben: 24 Stunden gültig, die Antwort wird beim Abholen gelöscht.
const FRIST = 7 * 86400e3, PLATZ = 30, LESEFRIST = 86400e3, LESEPLATZ = 5;
export class Briefkasten extends DurableObject {
  async einrichten(pub, zone, neu) {
    const alt = await this.ctx.storage.get("kasten");
    const token = alt && !neu ? alt.token : (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, "").slice(0, 48);
    // Einwürfe für einen alten Schlüssel kann niemand mehr öffnen
    if (alt && alt.pub !== pub) { await this.leeren(await this.post()); const l = [...(await this.ctx.storage.list({ prefix: "lese:" })).keys()]; if (l.length) await this.ctx.storage.delete(l); }
    await this.ctx.storage.put("kasten", { token, pub, zone });
    return { token };
  }
  async angaben(token) { const k = await this.ctx.storage.get("kasten"); return k && k.token === token ? { pub: k.pub, zone: k.zone } : null; }
  async geraet() { return (await this.ctx.storage.get("geraet")) ?? null; }
  async melden(g) { if (g !== (await this.geraet())) await this.ctx.storage.put("geraet", g); }
  async post() { return [...(await this.ctx.storage.list({ prefix: "post:" })).values()].sort((a, b) => a.zeit - b.zeit); }
  async leeren(post) { if (post.length) await this.ctx.storage.delete(post.map((p) => `post:${p.id}`)); }
  async einwerfen(token, daten, id = zufall(8)) {
    if (!(await this.angaben(token)) || (await this.post()).length >= PLATZ) return false;
    await this.ctx.storage.put(`post:${id}`, { id, zeit: Date.now(), daten });
    await this.wecken();
    return true;
  }
  async lese() { return [...(await this.ctx.storage.list({ prefix: "lese:" })).values()].filter((x) => x.zeit > Date.now() - LESEFRIST); }
  async wecken() { const z = [...(await this.post()).map((p) => p.zeit + FRIST), ...(await this.lese()).map((x) => x.zeit + LESEFRIST)]; if (z.length) await this.ctx.storage.setAlarm(Math.min(...z)); }
  async anfragen(token, id, daten, pub, marke) {
    if ((await this.lese()).length >= LESEPLATZ || !(await this.einwerfen(token, daten, id))) return false;
    await this.ctx.storage.put(`lese:${id}`, { id, zeit: Date.now(), pub, marke, status: "offen" });
    await this.wecken();
    return true;
  }
  async beantworten(id, daten) {
    const l = (await this.lese()).find((x) => x.id === id); if (!l || l.status !== "offen") return false;
    await this.ctx.storage.put(`lese:${id}`, { ...l, status: daten ? "bereit" : "nein", ...(daten ? { daten } : {}) });
    return true;
  }
  // Gibt eine fertige Antwort genau einmal heraus und löscht sie im selben Schritt
  async antwort(token, id, marke) {
    const l = (await this.angaben(token)) && (await this.lese()).find((x) => x.id === id); if (!l || l.marke !== marke) return { status: "weg" };
    if (l.status === "offen") return { status: "offen" };
    await this.ctx.storage.delete(`lese:${id}`);
    return { status: l.status, daten: l.daten, pub: l.pub };
  }
  async abholen() { const k = await this.ctx.storage.get("kasten"); return { token: k?.token ?? null, pub: k?.pub ?? null, post: (await this.post()).filter((p) => p.zeit > Date.now() - FRIST) }; }
  async entfernen(id) { await this.ctx.storage.delete(`post:${id}`); }
  async abschalten() { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); }
  async alarm() {
    await this.leeren((await this.post()).filter((p) => p.zeit <= Date.now() - FRIST + 1000));
    const l = [...(await this.ctx.storage.list({ prefix: "lese:" })).values()].filter((x) => x.zeit <= Date.now() - LESEFRIST + 1000); if (l.length) await this.ctx.storage.delete(l.map((x) => `lese:${x.id}`));
    await this.wecken();
  }
}

// Pro geteilter Liste oder Kalender-Abo ein Objekt
export class Teilen extends DurableObject {
  async lesen() { return (await this.ctx.storage.get("wert")) ?? null; }
  async setzen(key, wert, liste, pin, vorrat = []) {
    const k = await this.ctx.storage.get("schluessel");
    if (k && k !== key) return false;
    // Beim erneuten Speichern gehen Häkchen der anderen nicht verloren
    if (liste) wert = mergen((await this.ctx.storage.get("wert")) ?? [], wert);
    await this.ctx.storage.put({ schluessel: key, wert });
    if (liste) await this.ctx.storage.put("vorrat", vorratMergen((await this.ctx.storage.get("vorrat")) ?? [], vorrat));
    if (pin) {
      const salz = crypto.randomUUID();
      // Neue PIN: alle bisherigen Zugänge und Sperren verfallen
      await this.ctx.storage.put({ pin: { salz, hash: await hash(salz + pin) }, zugaenge: [] });
    }
    return true;
  }
  async anmelden(pin) {
    const p = await this.ctx.storage.get("pin");
    if (!p) return { status: (await this.ctx.storage.get("wert")) ? 401 : 404, ohnePin: true };
    const f = await versuchen(this.ctx.storage, p.hash, async () => (await hash(p.salz + pin)) === p.hash);
    if (f) return f;
    const zugang = crypto.randomUUID().replace(/-/g, "");
    await this.ctx.storage.put("zugaenge", [...((await this.ctx.storage.get("zugaenge")) ?? []), await hash(zugang)].slice(-20));
    return { status: 200, zugang };
  }
  async abgleichen(items, vorrat, key, zugang) {
    const alt = await this.ctx.storage.get("wert");
    if (!alt) return { status: 404 };
    const besitzer = key && key === (await this.ctx.storage.get("schluessel"));
    if (!besitzer && !(zugang && ((await this.ctx.storage.get("zugaenge")) ?? []).includes(await hash(zugang)))) return { status: 401, ohnePin: !(await this.ctx.storage.get("pin")) };
    const neu = mergen(alt, items);
    if (JSON.stringify(neu) !== JSON.stringify(alt)) await this.ctx.storage.put("wert", neu);
    const altV = (await this.ctx.storage.get("vorrat")) ?? [], neuV = vorratMergen(altV, vorrat);
    if (JSON.stringify(neuV) !== JSON.stringify(altV)) await this.ctx.storage.put("vorrat", neuV);
    return { status: 200, items: neu, vorrat: neuV };
  }
  async loeschen(key) {
    const k = await this.ctx.storage.get("schluessel");
    if (k && k !== key) return false;
    await this.ctx.storage.deleteAll();
    return true;
  }
}

// Pro Handy ein Objekt: kennt nur das Push-Abo und die Uhrzeit, keine Ernährungsdaten.
export class Erinnerung extends DurableObject {
  async schluessel() {
    let v = await this.ctx.storage.get("vapid");
    if (!v) { v = await neueVapidSchluessel(); await this.ctx.storage.put("vapid", v); }
    return v.oeffentlich;
  }
  async status() {
    const a = await this.ctx.storage.get("anmeldung");
    return { aktiv: !!a, zeit: a?.zeit, naechste: (await this.ctx.storage.get("abend")) ?? (await this.ctx.storage.getAlarm()), letzterFehler: (await this.ctx.storage.get("fehler")) ?? null };
  }
  async anmelden(abo, zeit, zone, origin) {
    await this.schluessel();
    await this.ctx.storage.put("anmeldung", { abo, zeit, zone, origin });
    const naechste = naechsterTermin(Date.now(), zeit, zone);
    await this.ctx.storage.put("abend", naechste);
    await this.wecken();
    return { ok: true, naechste };
  }
  async abmelden() {
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.delete(["anmeldung", "abend", "timer"]);
  }
  // Ein Objekt hat nur einen Wecker: immer auf das nächste Ereignis stellen.
  async wecken() {
    const timer = (await this.ctx.storage.get("timer")) ?? {};
    let abend = await this.ctx.storage.get("abend");
    if (!abend) {
      const a = await this.ctx.storage.get("anmeldung");
      abend = naechsterTermin(Date.now(), a.zeit, a.zone);
      await this.ctx.storage.put("abend", abend);
    }
    await this.ctx.storage.setAlarm(Math.min(abend, ...Object.values(timer)));
  }
  async timer(id, ende) {
    if (!(await this.ctx.storage.get("anmeldung"))) return { ok: false };
    const t = (await this.ctx.storage.get("timer")) ?? {};
    // 3 Sekunden Reserve: Ist die App offen, klingelt sie selbst und sagt hier ab.
    if (ende === null) delete t[id]; else if (Object.keys(t).length < 12) t[id] = ende + 3000;
    await this.ctx.storage.put("timer", t);
    await this.wecken();
    return { ok: true };
  }
  async test() {
    if (!(await this.ctx.storage.get("anmeldung"))) return { ok: false, status: 0 };
    return this.senden("test");
  }
  async neuePost(text, lesen) { if (await this.ctx.storage.get("anmeldung")) await this.wiederholt(lesen ? "lesen" : "post", text); }
  async alarm(info) {
    const a = await this.ctx.storage.get("anmeldung");
    if (!a) return;
    const jetzt = Date.now() + 500;
    const timer = (await this.ctx.storage.get("timer")) ?? {};
    const faellig = Object.keys(timer).filter((id) => timer[id] <= jetzt);
    const abendFaellig = ((await this.ctx.storage.get("abend")) ?? 0) <= jetzt && (faellig.length === 0 || (await this.ctx.storage.get("abend")) !== undefined);
    // Zuerst das Nächste planen, damit ein Fehler jetzt die Serie nicht stoppt.
    for (const id of faellig) delete timer[id];
    await this.ctx.storage.put("timer", timer);
    if (abendFaellig) await this.ctx.storage.put("abend", naechsterTermin(Date.now(), a.zeit, a.zone));
    await this.wecken();
    if (faellig.length) await this.wiederholt("timer");
    if (abendFaellig) await this.wiederholt("abend");
  }
  async wiederholt(art, text) {
    for (let versuch = 0; versuch < 3; versuch++) {
      const r = await this.senden(art, text);
      if (r.ok || r.abgelaufen) return;
      await new Promise((f) => setTimeout(f, 2000 * (versuch + 1)));
    }
  }
  async senden(art, text) {
    const a = await this.ctx.storage.get("anmeldung");
    const vapid = await this.ctx.storage.get("vapid");
    // Deklaratives Format (ab iOS 18.4): Scheitert der Service Worker, zeigt iOS diesen Text.
    // Normalerweise ersetzt ihn der Service Worker durch die Zusammenfassung vom Gerät.
    const nachricht = art === "lesen" ? {
      web_push: 8030,
      notification: { title: "Claude möchte lesen", body: "Tippe hier, um die Anfrage anzusehen.", navigate: `${a.origin}/?ansicht=post`, lang: "de" },
      art: "post",
    } : art === "post" ? {
      web_push: 8030,
      notification: { title: "Neuer Vorschlag von Claude", body: `${text}. Tippe hier zum Bestätigen.`, navigate: `${a.origin}/?ansicht=post`, lang: "de" },
      art,
    } : art === "timer" ? {
      web_push: 8030,
      notification: { title: "Koch-Timer ist fertig", body: "Tippe hier, um weiterzukochen.", navigate: `${a.origin}/?ansicht=kochen`, lang: "de" },
      art,
    } : {
      web_push: 8030,
      mutable: true,
      notification: {
        title: "Dein Tag in Zahlen",
        body: "Tippe hier, um deine Zusammenfassung zu sehen.",
        navigate: `${a.origin}/?ansicht=heute`,
        lang: "de",
      },
      art,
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
