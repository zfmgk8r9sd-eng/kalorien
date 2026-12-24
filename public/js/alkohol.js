// Reiner Alkohol in Gramm. Angegebene Werte gelten, sonst wird aus Getränk und Kalorien geschätzt.
// Gramm Alkohol pro kcal, aus üblichen Gehalten: Bier 5 %, Wein 12 %, Spirituosen 38 % vol
const W = "(?![a-zäöüß])", V = "(?:^|[^a-zäöüß])";
const ART = [
  [new RegExp(`radler|alster${W}`), 0.046],
  [new RegExp(`glühwein|aperol|spritz${W}|${V}hugo${W}|gin tonic|cocktail|mojito|caipirinha|cuba libre|sangria|bowle${W}|likör|baileys|eierpunsch|feuerzangenbowle|jägermeister|campari|wermut`), 0.08],
  [new RegExp(`schnaps${W}|w?v?odka|${V}gin${W}|${V}rum${W}|whisk|tequila|ouzo|raki${W}|grappa|obstler|weinbrand|cognac|brandy|aquavit|doppelkorn|ramazzotti`), 0.14],
  [new RegExp(`wein(?:e|s|schorle)?${W}|sekt${W}|prosecco|champagner|cava${W}|crémant|riesling|merlot|chardonnay|grauburgunder|spätburgunder|lugana|primitivo`), 0.117],
  [new RegExp(`bier(?:e|s)?${W}|${V}pils|pilsner|pilsener|${V}helles${W}|hefeweizen|kölsch|${V}lager${W}|${V}ipa${W}|${V}stout${W}|guinness`), 0.093],
];
const KEIN = /alkoholfrei|ohne alkohol|0[,.]0|malzbier|malztrunk|ingwerbier|ginger ?beer|butterbier|traubensaft/;
const SPEISE = /so(?:ß|ss)e|sauce|schinken|wurst|würst|essig|teig|gulasch|brat|käse|brot|brötchen|suppe|huhn|hähnchen|rind|kuchen|torte|senf|kraut|creme|marinade|risotto|praline|schokolade/;
const r1 = (x) => Math.round(x * 10) / 10;

export function alkoholGramm(e) {
  if (!e || e.offen) return 0;
  if (typeof e.alkohol === "number") return e.alkohol;
  const t = String(e.name || "").toLowerCase().replace(/schwein/g, ""), kcal = e.kcal || 0; if (!kcal || KEIN.test(t)) return 0;
  const art = ART.find(([re]) => re.test(t)); if (!art) return 0;
  // Gemischte Einträge wie „Schnitzel mit Bier“: höchstens das, was die übrigen Nährwerte an Kalorien offen lassen
  const offen = (kcal - 4 * (e.eiweiss || 0) - 4 * (e.kohlenhydrate || 0) - 9 * (e.fett || 0)) / 7 + 1, gemischt = SPEISE.test(t) || /[^a-zäöüß](mit|und)[^a-zäöüß]|\+|&/.test(t);
  if (SPEISE.test(t) && !/[^a-zäöüß](und)[^a-zäöüß]|\+|&/.test(t)) return 0;
  const g = Math.max(0, Math.min(kcal * art[1], offen, gemischt ? 20 : 400)); return g < 1 ? 0 : r1(g);
}
// Datum -> Gramm, dazu die Summe der sieben Tage bis zu einem Datum
export function alkoholTage(eintraege) { const m = new Map(); for (const e of eintraege) { const g = alkoholGramm(e); if (g) m.set(e.datum, (m.get(e.datum) || 0) + g); } return m; }
export function alkoholWoche(m, d) { let s = 0; const t = Date.parse(`${d}T12:00:00Z`); for (let i = 0; i < 7; i++) s += m.get(new Date(t - i * 86400000).toISOString().slice(0, 10)) || 0; return s; }
