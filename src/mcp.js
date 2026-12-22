// Kleiner MCP-Server über Streamable HTTP, zustandslos.
// Spricht die Fassung 2026-07-28 und die älteren Fassungen mit "initialize".
const MODERN = "2026-07-28", ALT = ["2025-11-25", "2025-06-18", "2025-03-26"], ALLE = [MODERN, ...ALT];
const NS = "io.modelcontextprotocol/";
const antwort = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const fehler = (id, code, message, status = 200, data) => antwort({ jsonrpc: "2.0", id: id ?? null, error: { code, message, ...(data ? { data } : {}) } }, status);

export async function mcp(req, { info, anleitung, werkzeuge, aufrufen }) {
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
  const origin = req.headers.get("Origin");
  if (origin && !["https://claude.ai", "https://claude.com"].includes(origin)) return fehler(null, -32600, "Origin nicht erlaubt", 403);
  const text = await req.text();
  if (text.length > 200000) return fehler(null, -32600, "Nachricht zu gross", 413);
  let m; try { m = JSON.parse(text); } catch { return fehler(null, -32700, "Kein gültiges JSON", 400); }
  if (!m || Array.isArray(m) || m.jsonrpc !== "2.0" || typeof m.method !== "string") return fehler(m?.id, -32600, "Ungültige Anfrage", 400);
  if (m.id === undefined || m.id === null) return new Response(null, { status: 202 });

  const meta = m.params?._meta?.[NS + "protocolVersion"], kopf = req.headers.get("MCP-Protocol-Version"), version = meta ?? kopf;
  if (version && !ALLE.includes(version)) return fehler(m.id, -32022, "Unsupported protocol version", 400, { supported: ALLE, requested: version });
  const modern = version === MODERN;
  if (modern) {
    const me = req.headers.get("Mcp-Method"), na = req.headers.get("Mcp-Name");
    if ((meta && kopf && meta !== kopf) || (me && me !== m.method) || (na && m.method === "tools/call" && na !== m.params?.name)) return fehler(m.id, -32020, "Header mismatch", 400);
  }
  const ok = (r, cache) => antwort({ jsonrpc: "2.0", id: m.id, result: modern ? { resultType: "complete", ...r, ...(cache ? { ttlMs: 300000, cacheScope: "private" } : {}), _meta: { [NS + "serverInfo"]: info } } : r });
  switch (m.method) {
    case "initialize": return ok({ protocolVersion: ALT.includes(m.params?.protocolVersion) ? m.params.protocolVersion : ALT[0], capabilities: { tools: {} }, serverInfo: info, instructions: anleitung });
    case "server/discover": return ok({ supportedVersions: ALLE, capabilities: { tools: {} }, serverInfo: info, instructions: anleitung }, true);
    case "ping": return ok({});
    case "tools/list": return ok({ tools: werkzeuge }, true);
    case "tools/call": {
      if (!werkzeuge.some((w) => w.name === m.params?.name)) return fehler(m.id, -32602, `Unbekanntes Werkzeug: ${String(m.params?.name).slice(0, 60)}`);
      const r = await aufrufen(m.params.name, m.params.arguments ?? {});
      return ok({ content: [{ type: "text", text: r.text }], isError: !!r.fehler });
    }
    default: return fehler(m.id, -32601, "Method not found", modern ? 404 : 200);
  }
}
