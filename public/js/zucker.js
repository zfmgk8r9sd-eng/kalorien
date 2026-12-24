// Freier Zucker nach WHO und DGE: zugesetzter Zucker sowie Zucker aus Honig, Sirup und Saft.
// Zucker aus ganzem Obst, Gemüse und Milch zählt nicht. null = unbekannt.
import { alkoholGramm } from "./alkohol.js";

// Gerundete Richtwerte pro 100 g oder 100 ml für die eingebauten Lebensmittel, alles andere hat keinen
export const FREI = { "Bircher Müsli, zubereitet": 6, Knuspermüsli: 20, Cornflakes: 8, Hefezopf: 8, Croissant: 6, Toastbrot: 3, Hafermilch: 3.5, Fruchtjoghurt: 9, Mayonnaise: 1, Ketchup: 22, Senf: 3, "Salatdressing, cremig": 5, Tomatensauce: 2, Erdnussbutter: 3, Honig: 80, Marmelade: 55, "Nuss-Nougat-Creme": 56, Zucker: 100, Milchschokolade: 48, "Dunkle Schokolade, 70 %": 29, Butterkekse: 22, Nusshörnchen: 18, Berliner: 14, Schwarzwäldertorte: 20, Möhrenkuchen: 26, Apfelkuchen: 14, "Eis, Vanille": 20, Gummibärchen: 46, Proteinriegel: 5, "Currywurst mit Soße": 5, "Döner Kebab im Brot": 1, "Hamburger, einfach": 5, Cheeseburger: 5, "Pizza Margherita": 1, "Sushi, gemischt": 3, "Kakao, zubereitet": 6.5, Eistee: 6.7, Cola: 10.6, "Cola-Mix (Spezi)": 10.5, Apfelschorle: 6, Orangensaft: 8.5, Energydrink: 11, "Bier, alkoholfrei": 2.5, Prosecco: 1, "Aperol Spritz": 7.5 };
const r1 = (x) => Math.round(x * 10) / 10;

export function zuckerGramm(e) {
  if (!e || e.offen) return null;
  if (typeof e.zucker === "number") return e.zucker;
  if (e.lm?.code?.startsWith("basis-") && e.g) return r1(((FREI[e.lm.code.slice(6)] || 0) * e.g) / 100);
  // Fast ohne Kohlenhydrate, und die übrigen Nährwerte erklären die Kalorien: dann ist auch kein Zucker drin
  const rest = 4 * (e.eiweiss || 0) + 9 * (e.fett || 0) + 7 * alkoholGramm(e);
  return !e.kcal || ((e.kohlenhydrate || 0) <= 1 && rest >= e.kcal * 0.6) ? 0 : null;
}
export const zuckerMax = (z) => Math.round((z.kcal * 0.1) / 4);

// Auf der Packung steht nur der gesamte Zucker. Die Zutatenliste verrät, ob welcher zugesetzt ist.
const SUESS = /zucker|sirup|dextrose|glu[ck]ose|fru[ck]tose|saccharose|maltose|honig|dicksaft|melasse|sugar|syrup|honey|sucre|\bmiel\b|juice|saft/;
const HARMLOS = /ohne zucker(?:zusatz)?|(?:von natur aus|natürlicherweise)[^.;]*zucker|zuckeraustauschstoffe?|zuckerrübenfasern?|zucker(?:mais|schoten?|erbsen?)|no added sugars?|sugar ?free|(?:zitronen|limetten|tomaten|gemüse|möhren|karotten|rote.bete.|sauerkraut|spinat)saft(?:konzentrat)?|(?:lemon|lime|tomato) juice/g;
export function freierZucker(p) {
  const n = p.nutriments || {}, w = (k) => { const x = n[k] === "" || n[k] == null ? NaN : Number(String(n[k]).replace(",", ".")); return x >= 0 && x <= 100 ? x : null; };
  const zu = w("added-sugars_100g"), alle = w("sugars_100g"); if (zu !== null) return r1(zu); if (alle === null) return null; if (alle < 0.5) return 0;
  const zt = String(p.ingredients_text_de || p.ingredients_text || "").toLowerCase().trim(), kat = Array.isArray(p.categories_tags) ? p.categories_tags.join(" ") : "";
  if (/en:(?:fruit-juices|juices-and-nectars|fruit-nectars|honeys|syrups|sugars|sodas)\b/.test(kat)) return r1(alle);
  if (zt) {
    if (!SUESS.test(zt.replace(HARMLOS, ""))) return 0;
    // Beginnt die Liste mit Milch oder Joghurt, sind rund 4 g Milchzucker dabei
    return r1(/^[^a-zäöüß]*(?:\d+ ?% )?(?:fettarmer |entrahmte |teilentrahmte |pasteurisierte |bio-?)*(?:\w*milch\b|\w*joghurt|\w*quark|skyr|buttermilch|kefir)/.test(zt) ? Math.max(0, alle - 4) : alle);
  }
  return /en:(?:fruits|vegetables|fresh-foods|milks|plain-yogurts|plain-skyrs|cheeses|dried-fruits)\b/.test(kat) ? 0 : r1(alle);
}
