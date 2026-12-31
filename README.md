# Muskelkater – WebApp

Die WebApp Muskelkater (früher GymTracker): Trainingspläne, 50 Übungen mit Animation und Tipps, Coach mit Punkten und Level, Statistik und Körpergewicht.
Adresse, Datenbankname und das Feld `app` in Sicherungen heißen absichtlich weiter `gymtracker`, sonst wären gespeicherte Daten weg.
Sie läuft im Browser, lässt sich auf dem iPhone zum Home-Bildschirm hinzufügen und funktioniert danach **offline**.
Alle Daten bleiben **nur auf dem Gerät** (IndexedDB) – kein Konto, kein Server.

## Aufbau

- `index.html`, `css/app.css` – Oberfläche
- `js/app.js` – alle Ansichten und Aktionen
- `js/coach.js` – Punkte, Level, Erfolge, Hinweise (wie `Coach.swift`)
- `js/figure.js` – zeichnet die Strichfiguren
- `js/store.js` – Speichern, Standarddaten, Umstellung älterer Daten, Sicherung
- `data/library.json` – eingebaute Übungen mit Tipps und Animations-Keyframes, 1:1 aus der iOS-App exportiert
- `sw.js` – Service Worker (offline). **Bei jeder Änderung `VERSION` erhöhen**, sonst sehen Geräte die alte Version.
- `tools/DumpAnimations.swift` – exportiert `library.json` aus dem Swift-Code:
  `swiftc -o /tmp/dump GymTracker/Views/FigureAnimation.swift GymTracker/ExerciseLibrary*.swift WebApp/tools/main.swift && /tmp/dump WebApp/data/library.json`
  (DumpAnimations.swift dafür als `main.swift` kopieren).
  Danach bei `hiphike` und `inclinecrunch` wieder `usesWeight: true` setzen: Das Gewicht gibt es nur in der WebApp.

## Lokal testen

    cd WebApp && python3 -m http.server 8000

und http://localhost:8000 öffnen.

## Daten

- Sicherung: Statistik → „Sicherung speichern“ / „Sicherung laden“ (JSON-Datei).
- Persönliche Daten (`import/`, Sicherungen) gehören **nicht** ins Git-Repository.
