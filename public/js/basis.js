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
Zwetschge|46|0.7|10|0.3|40
Avocado|160|2|2|15|100
Datteln, getrocknet|282|2.5|68|0.4|30
Rosinen|300|3|72|0.5|30
Rüebli (Karotten)|41|0.9|7|0.2|100
Tomate|18|0.9|3|0.2|120
Gurke|14|0.6|2.2|0.1|150
Peperoni (Paprika)|31|1|5|0.3|150
Broccoli, gekocht|35|2.8|4|0.4|200
Blumenkohl, gekocht|25|2|3|0.4|200
Zucchetti (Zucchini)|18|1.4|2.5|0.3|200
Spinat, gekocht|23|3|1.5|0.4|200
Blattsalat|15|1.4|1.5|0.2|80
Champignons|22|3.1|1|0.3|100
Zwiebel|40|1.1|8|0.1|80
Randen, gekocht|44|1.7|8|0.2|150
Erbsen, gekocht|81|5.4|11|0.4|150
Mais, Dose|86|3|16|1.2|100
Bohnen, grün, gekocht|35|1.9|5|0.3|200
Kartoffeln, gekocht|80|2|17|0.1|250
Süsskartoffel, gekocht|86|1.6|18|0.1|200
Rösti|150|2.5|20|6.5|200
Pommes frites|290|3.4|37|14|150
Kartoffelstock|105|2|15|4|250
Reis, gekocht|130|2.7|28|0.3|180
Reis, roh|355|7|79|0.7|70
Teigwaren, gekocht|155|5.5|30|0.9|230
Teigwaren, roh|355|12.5|71|1.7|100
Spätzli|170|6|28|3.5|200
Polenta, gekocht|75|1.7|16|0.4|250
Couscous, gekocht|112|3.8|23|0.2|200
Quinoa, gekocht|120|4.4|19|1.9|180
Linsen, gekocht|116|9|17|0.4|200
Kichererbsen, gekocht|140|8|20|2.4|150
Kidneybohnen, Dose|110|8|15|0.6|130
Hummus|250|7|13|18|50
Haferflocken|370|13.5|59|7|50
Birchermüesli, zubereitet|130|4|20|3.5|300
Knuspermüesli|440|9|64|16|50
Cornflakes|378|7|84|0.9|40
Ruchbrot|240|8.5|47|1.2|60
Vollkornbrot|220|8|39|2|60
Weissbrot|260|8.5|50|1.8|50
Zopf|300|8.5|46|9|60
Gipfeli|400|8|43|22|50
Bürli|250|9|50|1|90
Laugenbrezel|290|9|54|4|85
Toastbrot|265|8|48|4|30
Knäckebrot|350|10|65|2|20
Tortilla-Wrap|310|8|50|8|60
Poulet, Brust, gebraten|165|31|0|3.6|150
Poulet, Schenkel mit Haut|230|24|0|15|150
Trutenbrust|135|29|0|1.5|150
Rindssteak, gebraten|200|28|0|9|180
Rindshackfleisch, gebraten|250|26|0|16|125
Schweinsplätzli, gebraten|190|29|0|8|140
Kalbfleisch, geschnetzelt|140|22|0|5.5|150
Cervelat|270|12|1|24|100
Kalbsbratwurst|260|12|1|23|130
Wienerli|270|13|1|24|100
Landjäger|440|26|1|37|50
Salami|400|23|1|34|30
Schinken, gekocht|115|20|1|3.5|50
Bündnerfleisch|190|38|1|3.5|40
Speck, gebraten|480|32|1|39|30
Fleischkäse|290|12|2|26|120
Lachs, gebraten|205|22|0|13|150
Thunfisch, Dose, Wasser|110|25|0|1|100
Forelle|120|20|0|4.5|150
Dorsch, gegart|100|22|0|1|150
Fischstäbli|210|12|19|9.5|150
Crevetten, gekocht|95|21|0.3|1|100
Ei, ganz|145|12.5|0.7|10|55
Tofu|130|14|2|8|125
Vegi-Hack, Soja|180|20|6|8|120
Quorn|105|14|4.5|3|100
Milch, 3.5 %|65|3.3|4.8|3.5|200|ml
Milch, 1.5 %|47|3.4|4.9|1.5|200|ml
Hafermilch|45|0.8|7|1.5|200|ml
Sojamilch, ungesüsst|35|3.3|0.7|1.9|200|ml
Naturjoghurt|65|4|5|3.5|180
Fruchtjoghurt|95|3.7|13|3|180
Skyr, nature|63|11|4|0.2|170
Griechischer Joghurt|120|6|4|9|150
Magerquark|67|12|4|0.2|250
Hüttenkäse|98|12|3|4.3|200
Gruyère|410|27|0|33|40
Emmentaler|385|28|0|30|40
Raclettekäse|350|23|0|28|200
Appenzeller|390|25|0|32|40
Fondue, Käsemischung|240|15|3|17|250
Mozzarella|250|18|1|19|125
Feta|265|15|1|22|50
Parmesan|400|33|0|29|20
Frischkäse|250|6|4|24|30
Rahm, 35 %|335|2|3|35|25|ml
Butter|740|0.7|0.6|82|10
Olivenöl|885|0|0|100|10|ml
Rapsöl|885|0|0|100|10|ml
Mayonnaise|720|1|2|79|15
Ketchup|105|1.3|24|0.2|20
Senf|90|6|4|5|10
Salatsauce, französisch|350|1|6|36|30|ml
Pesto|480|5|6|48|30
Tomatensauce|50|1.5|7|1.5|150
Mandeln|600|21|5|52|30
Baumnüsse|690|15|6|67|30
Haselnüsse|650|15|6|61|30
Cashewkerne|580|18|27|46|30
Erdnüsse, geröstet|610|26|9|51|30
Erdnussbutter|610|25|14|50|20
Chiasamen|440|18|5|31|15
Honig|320|0.3|80|0|20
Konfitüre|245|0.4|60|0.1|25
Nuss-Nougat-Creme|540|6|57|31|20
Zucker|400|0|100|0|5
Milchschokolade|545|7|57|32|25
Dunkle Schokolade, 70 %|580|8|35|43|25
Guetzli, Butter|490|6|64|23|20
Nussgipfel|430|7|46|24|100
Berliner|330|6.5|43|14.5|70
Schwarzwäldertorte|290|3.5|29|17|120
Rüeblitorte|380|7|43|19|100
Apfelwähe|210|3|30|8.5|180
Glace, Vanille|205|3.5|23|11|75
Pommes-Chips|540|6|52|34|30
Salzstängeli|385|11|73|4.5|30
Popcorn, salzig|480|9|52|24|30
Gummibärli|340|6|78|0.2|30
Proteinpulver, Whey|390|78|7|5.5|30
Proteinriegel|360|33|33|11|55
Pizza Margherita|240|10|31|8|350
Döner Kebab im Brot|215|11|21|9.5|350
Hamburger, einfach|250|13|28|10|110
Cheeseburger|265|14|27|12|120
Lasagne|145|8|12|7|400
Älplermagronen|180|7|21|7.5|400
Spaghetti bolognese|130|7|16|4|400
Sushi, gemischt|150|5.5|27|2|250
Poulet-Curry mit Reis|140|8|17|4.5|400
Käsespätzli|210|9.5|22|9.5|350
Capuns|190|9|14|11|300
Riz Casimir|150|8|18|5|400
Gemüsesuppe|35|1.2|5|1|300
Bouillon|5|0.4|0.5|0.2|250|ml
Sandwich, Schinken|230|11|28|8|180
Caesar Salad mit Poulet|140|10|5|9|300
Kaffee, schwarz|2|0.1|0.3|0|200|ml
Cappuccino|40|2.1|3.2|2.1|180|ml
Latte macchiato|50|2.8|4|2.6|300|ml
Ovomaltine, zubereitet|85|3.8|11.5|2.6|250|ml
Eistee|28|0|6.8|0|330|ml
Cola|42|0|10.6|0|330|ml
Cola Zero|0.3|0|0|0|330|ml
Rivella Rot|37|0|9|0|330|ml
Apfelschorle|27|0|6.4|0|330|ml
Orangensaft|45|0.7|9.5|0.2|200|ml
Energydrink|45|0|11|0|250|ml
Bier, Lager|42|0.5|3|0|330|ml
Bier, alkoholfrei|25|0.4|5.5|0|330|ml
Rotwein|83|0.1|0.5|0|100|ml
Weisswein|78|0.1|1|0|100|ml
Prosecco|75|0.1|1.5|0|100|ml
Aperol Spritz|85|0|8|0|200|ml`;

export const BASIS = ROH.trim().split("\n").map((z) => {
  const [name, kcal, e, k, f, p, einheit] = z.split("|");
  return { code: "basis-" + name, name, marke: "", kcal: +kcal, eiweiss: +e, kohlenhydrate: +k, fett: +f, portion: +p, packung: null, einheit: einheit || "g", quelle: "basis" };
});
