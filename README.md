# Kalorien

Privates Ernährungstagebuch als Web-App fürs iPhone: Barcode-Scan, offline nutzbar, Datenaustausch mit einem Claude-Projekt per JSON, Zusammenfassung am Abend als Mitteilung.

## Einrichten (nur mit dem iPhone möglich)

1. Kostenloses Konto auf [dash.cloudflare.com](https://dash.cloudflare.com) anlegen.
2. **Workers & Pages** > **Create application** > bei **Import a repository** auf **Get started**. GitHub verbinden und dieses Repository wählen.
3. Der Projektname muss `kalorien` heissen. Der Deploy-Befehl bleibt `npx wrangler deploy`. **Save and Deploy**.
4. Die Adresse `https://kalorien.<dein-name>.workers.dev` in Safari öffnen, Teilen > **Zum Home-Bildschirm**.
5. In der App unter **Mehr** die Zusammenfassung am Abend einschalten und eine Testmitteilung senden.
6. Unter **Coach** die Projektanweisung kopieren und in ein Claude-Projekt einfügen.

Jede Änderung auf dem Haupt-Branch veröffentlicht Cloudflare automatisch. Bei Änderungen an der App `VERSION` in `public/sw.js` und `public/js/app.js` erhöhen.

## Aufbau

- `public/` ist die App ohne Build-Schritt. Alle Daten liegen in IndexedDB auf dem Gerät.
- `src/worker.js` verschickt den Abend-Push (Durable Object mit Alarm) und dient als Ausweichweg zu Open Food Facts. Gespeichert sind nur Uhrzeit, Zeitzone, Push-Adresse und Schlüssel.
- `npm test` prüft die Logik, `npm run dev` startet alles lokal.

Produktdaten: [Open Food Facts](https://world.openfoodfacts.org) (ODbL). Barcode-Erkennung: zxing-wasm (MIT). Schrift: Archivo (OFL).
