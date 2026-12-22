// Welche Stände bleiben: pro Gerät die letzten 7 Tage und der jeweils letzte aus 6 weiteren Monaten
export function behalten(staende) {
  const out = [], jeQuelle = new Map();
  for (const s of [...staende].sort((a, b) => b.datum.localeCompare(a.datum) || b.zeit - a.zeit)) {
    const q = jeQuelle.get(s.quelle) ?? { tage: 0, monate: new Set() }; jeQuelle.set(s.quelle, q);
    const monat = s.datum.slice(0, 7);
    if (q.tage < 7) { q.tage++; q.monate.add(monat); out.push(s); } else if (!q.monate.has(monat) && q.monate.size < 8) { q.monate.add(monat); out.push(s); }
  }
  return out.slice(0, 80);
}
