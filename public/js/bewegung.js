// Animationen. Wer am iPhone "Bewegung reduzieren" eingeschaltet hat, bekommt keine.
const FEDER = "cubic-bezier(0.32, 0.72, 0, 1)";
export const ruhig = () => matchMedia("(prefers-reduced-motion: reduce)").matches || !Element.prototype.animate;
const spiel = (el, bilder, dauer = 380, mehr = {}) => el.animate(bilder, { duration: dauer, easing: FEDER, ...mehr });

const TEILE = ":scope > section, :scope > .notiz, :scope > .liste, :scope > .stapel, :scope > .total, #einkauf > section, #einkauf > .total, #liste > section, #liste > .total, h3, li";
function kennung(el) {
  const d = el.matches("li") && el.querySelector("[data-id], [data-artikel], [data-vorrat]")?.dataset;
  if (d) return "z" + (d.id || d.artikel || d.vorrat);
  if (el.matches("h3")) return "h3" + el.textContent + (el.closest("section")?.querySelector("h2")?.firstChild?.textContent || "");
  return el.tagName + (el.getAttribute("aria-label") || el.querySelector("h2")?.firstChild?.textContent || el.className);
}
// Position aller Zeilen und Karten merken, bevor neu gezeichnet wird
export function messen(w) {
  if (ruhig()) return null;
  const m = new Map();
  for (const el of w.querySelectorAll(TEILE)) m.set(kennung(el), el.getBoundingClientRect().top);
  return m;
}
// Danach gleitet alles vom alten an den neuen Platz, Neues blendet sanft ein
export function gleiten(w, alt) {
  if (!alt || !alt.size) return;
  const versatz = new Map(), h = innerHeight;
  for (const el of w.querySelectorAll(TEILE)) {
    const oben = el.getBoundingClientRect().top, k = kennung(el), eltern = el.parentElement.closest("section, ul.liste"), pv = versatz.get(el.matches("li, h3") ? el.closest("section") || eltern : null) || 0;
    if (oben - pv > h + 200 || oben < -400) continue;
    if (!alt.has(k)) { spiel(el, [{ opacity: 0, transform: el.matches("li") ? "translateY(-8px)" : "scale(0.97)" }, { opacity: 1, transform: "none" }], 420); continue; }
    const dy = alt.get(k) - (oben - pv) - pv;
    if (!el.matches("li, h3")) versatz.set(el, dy);
    if (Math.abs(dy) > 1 && Math.abs(dy) < h * 1.5) spiel(el, [{ transform: `translateY(${dy}px)` }, { transform: "none" }], 420);
  }
}
// Ganze Seite schiebt sich leicht aus der Richtung herein, in die man wechselt
export function hinein(w, richtung) {
  if (ruhig()) return;
  spiel(w, [{ opacity: 0, transform: `translateX(${richtung * 28}px)` }, { opacity: 1, transform: "none" }], 360);
}
// Markierung in Leiste und Umschalter wandert zum gewählten Knopf
export const pillenMass = (w) => (ruhig() ? null : w?.querySelector("[aria-current], [aria-pressed=true]")?.getBoundingClientRect() ?? null);
export function pilleWandern(w, alt) {
  const ziel = w?.querySelector("[aria-current], [aria-pressed=true]"), p = ziel?.querySelector(".pille"); if (!alt || !p) return;
  const r = ziel.getBoundingClientRect(); if (!r.width || Math.abs(r.left - alt.left) < 1) return;
  spiel(p, [{ transform: `translateX(${alt.left - r.left}px) scaleX(${alt.width / r.width})` }, { transform: "none" }], 420);
}
const laeuft = new WeakMap();
export function zaehlen(el, von, bis, format) {
  if (!el || von == null || von === bis || ruhig()) return;
  const start = performance.now(), dauer = 650, id = {}; laeuft.set(el, id);
  const tick = (t) => {
    if (laeuft.get(el) !== id || !el.isConnected) return;
    const a = Math.min(1, Math.max(0, (t - start) / dauer)), e = 1 - (1 - a) ** 3;
    el.textContent = format(von + (bis - von) * e); if (a < 1) requestAnimationFrame(tick); else el.textContent = format(bis);
  };
  requestAnimationFrame(tick);
}
export const breite = (el, von) => { if (!ruhig() && von != null && von !== el.style.width) spiel(el, [{ width: von }, { width: el.style.width }], 700); };
export const huepfen = (el) => { if (el && !ruhig()) spiel(el, [{ transform: "scale(1)" }, { transform: "scale(1.14)", offset: 0.35 }, { transform: "scale(1)" }], 460); };
export async function verschwinden(el) { if (el && !ruhig()) await spiel(el, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(10px) scale(0.96)" }], 200, { fill: "forwards" }).finished.catch(() => {}); }
