# nimmmalmit.de – MVP

Mitfahrzentrale für Sachen: Wer eine Strecke sowieso fährt, nimmt im freien Kofferraum etwas mit und bekommt dafür ungefähr den Preis eines Mitfahrer-Platzes.

## Was das MVP kann

| Bereich | Funktion |
|---|---|
| Startseite | Claim, Weihnachtsbraten-Story, Live-Preisrechner, Größen S–XL, FAQ |
| Etwas mitgeben | Anfrage mit Strecke, Zeitraum, Größe, Warenwert, Kleinanzeigen-Link; Preis wird live berechnet |
| Fahrt anbieten | Fahrt mit Zwischenstopps, Datum, freiem Platz, Link zur Mitfahr-Fahrt |
| Matching | Automatisch: Richtung, Umweg (max. 10 % bzw. 25 km), Datum und Größe müssen passen. Neue Anfragen informieren passende Fahrer per Mail |
| Ablauf | Fahrer bietet an → Absender bestätigt → Kontaktdaten werden freigegeben, Abhol- und Zustellcode erzeugt → Fahrer bestätigt beide Codes → gegenseitige Bewertung |
| Ohne Konto | Jede Seite (Sendung/Fahrt) hat einen persönlichen, geheimen Link, der per Mail kommt |
| Backoffice `/admin` | Kennzahlen (Vermittlungsquote, Umsatz, Plattform-Erlös, Ø Bewertung), alle Anfragen, Fahrten und Vermittlungen, Vorschläge von Hand per Klick, Postausgang |
| Rechtliches | Impressum, Datenschutz (Entwurf), Regeln & verbotene Güter |

**Preis:** Sitzplatz ≈ 0,065 €/km (mind. 8 €) × Größe (S 60 %, M 100 %, L 150 %, XL 250 %). Darauf 17 % Vermittlungsgebühr, mind. 3 €. Logik in `src/geo.js`.

**Noch nicht drin (nächste Schritte):** Online-Bezahlung mit Treuhand (Stripe Connect), Versicherung/Schutzpaket, Geocoding für beliebige Orte (aktuell 52 Städte), Ausweisprüfung, App.

## Starten

Voraussetzung: Node.js 22.5 oder neuer (nutzt das eingebaute SQLite).

```bash
npm install
ADMIN_PASSWORD=demo npm start          # http://localhost:3000
DB_FILE=./data/nimmmalmit.db node scripts/demo-daten.js   # Beispieldaten für eine Vorführung
npm test
```

## Browser-Demo (ohne Server)

`npm run demo` baut nach `demo/dist` eine Version, in der die echte App komplett im Browser läuft (sql.js statt SQLite-Datei, Beispieldaten, keine Mails). Diese Dateien liegen als Claude-Artifact online. Daten bleiben im Browser des Besuchers.

## Demo online (Render, kostenlos)

`render.yaml` beschreibt eine Demo-Instanz: auf [render.com](https://render.com) mit GitHub anmelden, **New → Blueprint**, dieses Repo wählen, bestätigen. Nach ein paar Minuten läuft die Seite unter `https://nimmmalmit-….onrender.com`, mit Beispieldaten. Das Backoffice-Passwort (`ADMIN_PASSWORD`) steht im Render-Dashboard unter *Environment*.

Free-Plan: Die Seite schläft nach 15 Minuten ohne Besuch ein (erster Aufruf dauert dann ca. 1 Minute) und die Datenbank wird bei jedem Neustart auf die Beispieldaten zurückgesetzt. Für echten Betrieb siehe unten.

## Live schalten auf www.nimmmalmit.de

1. Server mit Docker, DNS-A-Records für `nimmmalmit.de` und `www.nimmmalmit.de` auf den Server.
2. `cp .env.example .env` und ausfüllen (mindestens `ADMIN_PASSWORD`, `BASE_URL`, Impressum, SMTP).
3. `docker compose up -d --build` – Caddy holt das HTTPS-Zertifikat automatisch.

Die Datenbank liegt im Docker-Volume `data` (eine SQLite-Datei). Backup: Datei regelmäßig kopieren.

## Aufbau

```
server.js            Start
src/app.js           Routen, Backoffice-Login
src/market.js        Marktplatz-Logik: Anfragen, Fahrten, Vermittlung, Codes, Bewertungen
src/geo.js           Städte, Entfernung, Preis, Umweg-Berechnung
src/views.js         Seiten (serverseitiges HTML, alles escaped)
src/admin-views.js   Backoffice
public/              CSS, Schrift (Overpass, lokal), kleines Skript für den Live-Preis
test/                Tests (node --test)
```
