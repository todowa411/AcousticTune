# AcousticTune – Anleitung für Claude Code

Antworte auf Deutsch und ohne unnötigen Fachjargon. Der Besitzer programmiert nicht selbst und testet am iPhone und am Fernseher.

## Worum es geht

Web-App (PWA), die ein Heimkino mit dem iPhone als Messmikrofon einmisst und schrittweise zu besseren Einstellungen der Soundbar führt.

- Fernseher: Samsung S90F OLED, 77 Zoll
- Soundbar: Samsung HW-Q80R, Rücklautsprecher SWA-9000S, originaler Subwoofer rechts neben dem Fernseher (7.1.2)
- Zuspieler: Apple TV 4K
- Messgerät: iPhone mit Safari

Klangziele: natürliche Stimmen und Instrumente, präzise Ortbarkeit, überzeugende Atmos-Höhe, Tiefbass ohne Dröhnen, nicht überbetonte Höhen, Originaldynamik.

## Feste Regeln

1. Keine erfundenen Messwerte. Ist etwas nicht messbar, bleibt es leer oder wird als „nicht geprüft“ gezeigt.
2. Unzuverlässige Messungen immer kennzeichnen (`judge` in `js/app.js`). Grenzwerte nicht lockern, nur damit etwas „zuverlässig“ wird.
3. Annahmen und Schätzungen in der Oberfläche als solche benennen.
4. Läuft als PWA über HTTPS: kein App Store, kein TestFlight, kein Xcode, kein Apple-Entwicklerkonto.
5. Kein Build und keine Laufzeit-Abhängigkeiten in der App. npm dient nur den Tests.
6. `js/core.js` bleibt frei von Browser- und Oberflächencode, als Grundlage für eine spätere native iOS-/tvOS-App.
7. Aufnahmen verlassen das iPhone nicht. Über `js/link.js` laufen nur Steuerbefehle.
8. Die App kann die Soundbar nicht selbst verstellen. Sie gibt Anweisungen für die Fernbedienung.
9. Das Repository ist öffentlich: keine privaten Angaben, Zugangsdaten oder Messberichte einchecken.

## Aufbau

- `index.html`, `app.css`, `js/app.js`: Oberfläche am iPhone. Bereiche: Aufbau, Messung, Optimieren, Vergleichen, Bericht
- `js/core.js`: Messkern (Marken finden, Frequenzgang, Nachhall, Reflexionen, Bewertung, lernendes Reglermodell)
- `js/worker.js`: rechnet im Hintergrund. `js/capture-worklet.js`: Mikrofonaufnahme
- `js/link.js`: Verbindung zum Fernseher über öffentliche MQTT-Broker
- `tv/index.html`: Player im Fernsehbrowser. Älteres JavaScript beibehalten (`var`, keine Pfeilfunktionen)
- `media/`: Testsignale, erzeugt mit `entwicklung/make_signal.py`
- `sw.js`: Offline-Speicher

## Fallstricke

- Der Zeitplan `SIG`/`LAY` in `js/core.js` muss zu `entwicklung/make_signal.py` und den Dateien in `media/` passen. Nie nur eines davon ändern. Das Skript schreibt nach `dist/media`, von dort nach `media/` kopieren.
- Neue Dateien der Oberfläche in `sw.js` in die Liste `A` eintragen. Bei jeder Veröffentlichung die Version `V` erhöhen.
- Gespeicherte Daten liegen im localStorage unter `acoustictune` (`v:1`). Änderungen müssen alte Daten und alte Sicherungen weiter lesen können.
- Echounterdrückung, Rauschunterdrückung und automatische Verstärkung beim Mikrofon immer abschalten.
- Safari auf dem iPhone ist die Zielplattform. Was nur in Chrome geprüft ist, gilt dort nicht als bestätigt.

## Tests

- `npm run test:schnell`: Messkern, ohne die Optimierungsläufe, rund 3 Minuten. Nach jeder Änderung an `js/core.js`
- `npm test`: Messkern vollständig, rund 9 Minuten. Vor jedem Pull Request, wenn `js/core.js` geändert wurde
- `npm run test:frei`: Frequenzgang ohne Raumeinfluss
- `npm run test:app`: Oberfläche mit simulierter Soundbar, dauert mehrere Minuten. Vorher `npm install`, braucht Chrome (anderer Pfad über `CHROME=...`)
- `npm run test:schleife`: Fernseher und iPhone zusammen, braucht einen Rechner mit Tonausgabe, die als Mikrofon zurückgeführt wird

Die Tests arbeiten mit einem simulierten Raum. Sie belegen die Rechnung, nicht den Klang im echten Wohnzimmer. Schlägt ein Test fehl, die Ursache beheben und nicht den Grenzwert.

## Arbeitsweise

- Kleine Schritte, ein Thema pro Pull Request, nie direkt auf `main`.
- Zum Schluss kurz sagen: was sich geändert hat, welche Tests liefen und was der Besitzer am iPhone oder Fernseher ausprobieren soll.
