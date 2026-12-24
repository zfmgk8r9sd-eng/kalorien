# Kalorien

Privates Ernährungstagebuch als Web-App fürs iPhone: Barcode-Scan, offline nutzbar, Datenaustausch mit einem Claude-Projekt per JSON, Zusammenfassung am Abend als Mitteilung, Gewicht, Körperfett und Umfänge. Dazu Rezepte mit Kochmodus, Essensplan mit Kalender-Abo, gemeinsame Einkaufsliste mit Vorratsschrank samt Haltbarkeit, ein Haushaltsbuch mit Preisverlauf aus Kassenzetteln und eine Tagesbewertung aus Kalorien, Nährwerten, Wasser und Alkohol.

## Einrichten (nur mit dem iPhone möglich)

1. Kostenloses Konto auf [dash.cloudflare.com](https://dash.cloudflare.com) anlegen.
2. **Workers & Pages** > **Create application** > bei **Import a repository** auf **Get started**. GitHub verbinden und dieses Repository wählen.
3. Der Projektname muss `kalorien` heißen. Der Deploy-Befehl bleibt `npx wrangler deploy`. **Save and Deploy**.
4. Die Adresse `https://kalorien.<dein-name>.workers.dev` in Safari öffnen, Teilen > **Zum Home-Bildschirm**.
5. Auf der Seite **Heute** auf **Server mit Code schützen** tippen und sofort einen eigenen Code festlegen.
6. In der App oben rechts auf der Seite **Heute** die Einstellungen öffnen, die Zusammenfassung am Abend einschalten und eine Testmitteilung senden.
7. Unter **Coach** die Projektanweisung kopieren und in ein Claude-Projekt einfügen.

Jede Änderung auf dem Haupt-Branch veröffentlicht Cloudflare automatisch. Bei Änderungen an der App `VERSION` in `public/sw.js` und `public/js/app.js` erhöhen.

## Briefkasten für Claude

`/mcp/<geheime Adresse>` ist ein MCP-Server mit drei Werkzeugen: `in_app_ablegen` wirft Vorschläge ein, `lesen_anfragen` bittet um Daten, `lesen_abholen` holt sie nach deiner Freigabe ab.

**Lesen:** Du siehst in der App Grund, Bereiche und auf Wunsch den genauen Inhalt, kannst Bereiche abwählen und gibst einmalig frei oder lehnst ab. Das iPhone versiegelt die Antwort mit einem Einmalschlüssel, dessen privater Teil nur im Abrufcode steckt. Beim Abholen entschlüsselt der Server sie kurz im Arbeitsspeicher und löscht sie im selben Schritt. Anfragen und Antworten verfallen nach 24 Stunden. Freigegebene Daten landen im Chat bei Claude und unterliegen dort den Einstellungen deines Claude-Kontos.

**Einwerfen:** Einwürfe werden sofort mit dem öffentlichen Schlüssel des iPhones versiegelt. Das iPhone holt sie ab, speichert sie lokal und löscht sie dann auf dem Server. Nicht Abgeholtes verfällt nach 7 Tagen. Cloudflare kann den Speicher technisch bis zu 30 Tage zurücksetzen, die Nachrichten bleiben dabei verschlüsselt.

## Server-Code vergessen oder von jemand anderem gesetzt

In Cloudflare den Worker `kalorien` öffnen, unter **Settings** > **Variables and Secrets** ein Secret namens `EINRICHTUNGSCODE` mit einem neuen Code anlegen und speichern. Es hat Vorrang vor dem alten Code, alle bisherigen Anmeldungen verfallen. Danach in der App den neuen Code eingeben.

## Aufbau

- `public/` ist die App ohne Build-Schritt. Alle Daten liegen in IndexedDB auf dem Gerät.
- `src/worker.js` verschickt den Abend-Push (Durable Object mit Alarm) und dient als Ausweichweg zu Open Food Facts. Gespeichert sind nur Uhrzeiten, Zeitzone, Push-Adresse und Schlüssel. Essensplan und Einkaufsliste liegen nur dann auf dem Server (Durable Object `Teilen`), wenn du Kalender-Abo oder Teilen einschaltest. Die geteilte Liste ist mit einer PIN geschützt, der Server sperrt nach fünf Fehlversuchen.
- `npm test` prüft die Logik, `npm run dev` startet alles lokal.

Produktdaten: [Open Food Facts](https://world.openfoodfacts.org) (ODbL). Barcode-Erkennung: zxing-wasm (MIT).
