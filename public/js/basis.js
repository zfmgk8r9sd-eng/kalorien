import { FREI } from "./zucker.js";
// Grundnahrungsmittel für die Offline-Suche.
// Gerundete Richtwerte pro 100 g bzw. 100 ml: Name | kcal | Eiweiss | Kohlenhydrate | Fett | übliche Portion | Einheit
const ROH = `
Apfel|52|0.3|12|0.2|150
Banane, geschält|89|1.1|20|0.3|120
Birne|57|0.4|12.5|0.1|160
Orange, geschält|47|0.9|9|0.1|150
Mandarine, geschält|53|0.8|11|0.3|70
Trauben|69|0.7|16|0.2|125
Erdbeeren|32|0.7|6|0.3|150
Himbeeren|45|1.2|5|0.6|125
Heidelbeeren|57|0.7|12|0.3|125
Kiwi|61|1.1|12|0.5|75
Mango|60|0.8|14|0.4|150
Ananas|50|0.5|12|0.1|150
Wassermelone|30|0.6|7|0.2|250
Pfirsich|39|0.9|8|0.3|130
Aprikose|48|1.4|9|0.4|45
Pflaume (Zwetschge)|46|0.7|10|0.3|40
Avocado|160|2|2|15|100
Datteln, getrocknet|282|2.5|68|0.4|30
Rosinen|300|3|72|0.5|30
Möhren (Karotten)|41|0.9|7|0.2|100
Tomate|18|0.9|3|0.2|120
Gurke|14|0.6|2.2|0.1|150
Paprika|31|1|5|0.3|150
Broccoli, gekocht|35|2.8|4|0.4|200
Blumenkohl, gekocht|25|2|3|0.4|200
Zucchini|18|1.4|2.5|0.3|200
Spinat, gekocht|23|3|1.5|0.4|200
Blattsalat|15|1.4|1.5|0.2|80
Champignons|22|3.1|1|0.3|100
Zwiebel|40|1.1|8|0.1|80
Rote Bete, gekocht|44|1.7|8|0.2|150
Erbsen, gekocht|81|5.4|11|0.4|150
Mais, Dose|86|3|16|1.2|100
Bohnen, grün, gekocht|35|1.9|5|0.3|200
Kartoffeln, gekocht|80|2|17|0.1|250
Süßkartoffel, gekocht|86|1.6|18|0.1|200
Rösti|150|2.5|20|6.5|200
Pommes frites|290|3.4|37|14|150
Kartoffelpüree|105|2|15|4|250
Reis, gekocht|130|2.7|28|0.3|180
Reis, roh|355|7|79|0.7|70
Nudeln, gekocht|155|5.5|30|0.9|230
Nudeln, roh|355|12.5|71|1.7|100
Spätzle|170|6|28|3.5|200
Polenta, gekocht|75|1.7|16|0.4|250
Couscous, gekocht|112|3.8|23|0.2|200
Quinoa, gekocht|120|4.4|19|1.9|180
Linsen, gekocht|116|9|17|0.4|200
Kichererbsen, gekocht|140|8|20|2.4|150
Kidneybohnen, Dose|110|8|15|0.6|130
Hummus|250|7|13|18|50
Haferflocken|370|13.5|59|7|50
Bircher Müsli, zubereitet|130|4|20|3.5|300
Knuspermüsli|440|9|64|16|50
Cornflakes|378|7|84|0.9|40
Mischbrot|240|8.5|47|1.2|60
Vollkornbrot|220|8|39|2|60
Weißbrot|260|8.5|50|1.8|50
Hefezopf|300|8.5|46|9|60
Croissant|400|8|43|22|50
Brötchen|270|9|53|1.5|60
Laugenbrezel|290|9|54|4|85
Toastbrot|265|8|48|4|30
Knäckebrot|350|10|65|2|20
Tortilla-Wrap|310|8|50|8|60
Hähnchenbrust, gebraten|165|31|0|3.6|150
Hähnchenschenkel mit Haut|230|24|0|15|150
Putenbrust|135|29|0|1.5|150
Rindersteak, gebraten|200|28|0|9|180
Rinderhackfleisch, gebraten|250|26|0|16|125
Schweineschnitzel, natur, gebraten|190|29|0|8|140
Kalbfleisch, geschnetzelt|140|22|0|5.5|150
Fleischwurst|270|12|1|24|100
Bratwurst|260|12|1|23|130
Wiener Würstchen|270|13|1|24|100
Landjäger|440|26|1|37|50
Salami|400|23|1|34|30
Schinken, gekocht|115|20|1|3.5|50
Bündnerfleisch|190|38|1|3.5|40
Speck, gebraten|480|32|1|39|30
Leberkäse|290|12|2|26|120
Lachs, gebraten|205|22|0|13|150
Thunfisch, Dose, Wasser|110|25|0|1|100
Forelle|120|20|0|4.5|150
Dorsch, gegart|100|22|0|1|150
Fischstäbchen|210|12|19|9.5|150
Garnelen, gekocht|95|21|0.3|1|100
Ei, ganz|145|12.5|0.7|10|55
Tofu|130|14|2|8|125
Veggie-Hack, Soja|180|20|6|8|120
Quorn|105|14|4.5|3|100
Milch, 3.5 %|65|3.3|4.8|3.5|200|ml
Milch, 1.5 %|47|3.4|4.9|1.5|200|ml
Hafermilch|45|0.8|7|1.5|200|ml
Sojamilch, ungesüßt|35|3.3|0.7|1.9|200|ml
Naturjoghurt|65|4|5|3.5|180
Fruchtjoghurt|95|3.7|13|3|180
Skyr, nature|63|11|4|0.2|170
Griechischer Joghurt|120|6|4|9|150
Magerquark|67|12|4|0.2|250
Körniger Frischkäse|98|12|3|4.3|200
Gruyère|410|27|0|33|40
Emmentaler|385|28|0|30|40
Raclettekäse|350|23|0|28|200
Gouda|356|25|0.1|28|30
Fondue, Käsemischung|240|15|3|17|250
Mozzarella|250|18|1|19|125
Feta|265|15|1|22|50
Parmesan|400|33|0|29|20
Frischkäse|250|6|4|24|30
Sahne, 30 %|292|2.4|3.3|30|25|ml
Butter|740|0.7|0.6|82|10
Olivenöl|885|0|0|100|10|ml
Rapsöl|885|0|0|100|10|ml
Mayonnaise|720|1|2|79|15
Ketchup|105|1.3|24|0.2|20
Senf|90|6|4|5|10
Salatdressing, cremig|350|1|6|36|30|ml
Pesto|480|5|6|48|30
Tomatensauce|50|1.5|7|1.5|150
Mandeln|600|21|5|52|30
Walnüsse|690|15|6|67|30
Haselnüsse|650|15|6|61|30
Cashewkerne|580|18|27|46|30
Erdnüsse, geröstet|610|26|9|51|30
Erdnussbutter|610|25|14|50|20
Chiasamen|440|18|5|31|15
Honig|320|0.3|80|0|20
Marmelade|245|0.4|60|0.1|25
Nuss-Nougat-Creme|540|6|57|31|20
Zucker|400|0|100|0|5
Milchschokolade|545|7|57|32|25
Dunkle Schokolade, 70 %|580|8|35|43|25
Butterkekse|490|6|64|23|20
Nusshörnchen|430|7|46|24|100
Berliner|330|6.5|43|14.5|70
Schwarzwäldertorte|290|3.5|29|17|120
Möhrenkuchen|380|7|43|19|100
Apfelkuchen|210|3|30|8.5|180
Eis, Vanille|205|3.5|23|11|75
Kartoffelchips|540|6|52|34|30
Salzstangen|385|11|73|4.5|30
Popcorn, salzig|480|9|52|24|30
Gummibärchen|340|6|78|0.2|30
Proteinpulver, Whey|390|78|7|5.5|30
Proteinriegel|360|33|33|11|55
Bratkartoffeln|150|2.5|20|6.5|200
Kartoffelsalat mit Mayonnaise|150|2|14|9.5|200
Currywurst mit Soße|230|9.5|8|17.5|250
Frikadelle|240|15|9|16|100
Pizza Margherita|240|10|31|8|350
Döner Kebab im Brot|215|11|21|9.5|350
Hamburger, einfach|250|13|28|10|110
Cheeseburger|265|14|27|12|120
Lasagne|145|8|12|7|400
Nudelauflauf mit Käse|180|7|21|7.5|400
Spaghetti bolognese|130|7|16|4|400
Sushi, gemischt|150|5.5|27|2|250
Hähnchen-Curry mit Reis|140|8|17|4.5|400
Käsespätzle|210|9.5|22|9.5|350
Maultaschen|195|9|22|7.5|250
Hähnchengeschnetzeltes mit Reis|150|8|18|5|400
Gemüsesuppe|35|1.2|5|1|300
Gemüsebrühe|5|0.4|0.5|0.2|250|ml
Belegtes Brötchen, Schinken|230|11|28|8|180
Caesar Salad mit Hähnchen|140|10|5|9|300
Kaffee, schwarz|2|0.1|0.3|0|200|ml
Cappuccino|40|2.1|3.2|2.1|180|ml
Latte macchiato|50|2.8|4|2.6|300|ml
Kakao, zubereitet|85|3.5|11|2.8|250|ml
Eistee|28|0|6.8|0|330|ml
Cola|42|0|10.6|0|330|ml
Cola Zero|0.3|0|0|0|330|ml
Cola-Mix (Spezi)|43|0|10.5|0|330|ml
Apfelschorle|27|0|6.4|0|330|ml
Orangensaft|45|0.7|9.5|0.2|200|ml
Energydrink|45|0|11|0|250|ml
Bier, Lager|42|0.5|3|0|330|ml
Bier, alkoholfrei|25|0.4|5.5|0|330|ml
Rotwein|83|0.1|0.5|0|100|ml
Weißwein|78|0.1|1|0|100|ml
Prosecco|75|0.1|1.5|0|100|ml
Aperol Spritz|85|0|8|0|200|ml`;

export const BASIS = ROH.trim().split("\n").map((z) => {
  const [name, kcal, e, k, f, p, einheit] = z.split("|");
  return { code: "basis-" + name, name, marke: "", kcal: +kcal, eiweiss: +e, kohlenhydrate: +k, fett: +f, zucker: FREI[name] || 0, portion: +p, packung: null, einheit: einheit || "g", quelle: "basis" };
});
