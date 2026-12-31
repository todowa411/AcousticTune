# AcousticTune: Übergabe an Claude Code

Stand: 31.12.2026, Version 1.4. Der Nutzer schreibt Deutsch (Du) und arbeitet meist am iPhone. Antworten und Oberfläche auf Deutsch.

## Worum es geht

PWA, die ein Heimkino mit dem iPhone als Messmikrofon einmisst und zu den besten Einstellungen der Soundbar führt.
Geräte: Samsung S90F OLED 77", HW-Q80R, SWA-9000S, Subwoofer rechts neben dem TV, Apple TV 4K, Xbox Series X, iPhone. Ziel 7.1.2.

- App: https://todowa411.github.io/AcousticTune/ (Groß-/Kleinschreibung zählt)
- Player für TV oder Xbox: https://todowa411.github.io/AcousticTune/tv/
- Veröffentlicht wird über GitHub Pages aus `main`, Ordner `/`. Jeder Push auf `main` ist live.

## Feste Vorgaben des Nutzers

- Kein App Store, TestFlight, Xcode, Entwicklerkonto oder Jailbreak. HTML, CSS, JavaScript.
- Keine erfundenen Messwerte. Unzuverlässige Messungen ausdrücklich kennzeichnen oder verwerfen.
- Messbares und Höreindruck getrennt halten.
- Nie behaupten, die App korrigiere Netflix, Disney+ oder Prime Video systemweit.
- Klangziele: natürliche Stimmen, präzise Ortung, überzeugende Atmos-Höhe, Bass ohne Dröhnen, nicht überbetonte Höhen, Originaldynamik.
- Modular bleiben, damit später iOS-/tvOS-Apps auf `js/core.js` aufbauen können.

## Aufbau (kein Build-Schritt)

| Datei | Aufgabe |
|---|---|
| `js/core.js` | Messkern ohne DOM: Marken suchen, Entfaltung, Frequenzgang, Nachhall, Reflexionen, Zielkurve, lernendes Modell, Vorschläge |
| `js/app.js` | iPhone-Oberfläche, Mikrofon, Ablauf, Einstufung (`judge`), Speicher in `localStorage` (`acoustictune`) |
| `js/worker.js`, `js/capture-worklet.js` | Auswertung im Hintergrund, Aufnahme |
| `js/link.js` | MQTT über WebSocket, zwei öffentliche Broker, Sitzungscode, nur Steuerbefehle |
| `tv/index.html` | Testsignal-Player, bewusst älteres JavaScript für Fernseher |
| `media/` | `test-*` Messdateien, `check-*` Kanalcheck |
| `entwicklung/` | Signalerzeugung und Tests, von der App nicht geladen |

Wichtige Zusammenhänge:

- **Synchronisation nur über hörbare Marken.** Auf-Chirp bei 3,0 s, Ab-Chirp am Ende. Ihr Abstand verrät 2.0, 5.1 oder 7.1. Netzwerklatenz ist egal.
- `SIG`/`LAY` in `js/core.js` und der Zeitplan in `entwicklung/make_signal.py` müssen übereinstimmen.
- Die Optimierung ändert höchstens drei Regler je Schritt, misst nach, übernimmt nur Verbesserungen und lernt die echte Wirkung je Stufe. Startannahme 1 dB pro Stufe ist nicht belegt.
- `measure()` wiederholt über `once()` und `AGAIN`. Nicht rekursiv aufrufen, das ließ früher das Fenster hängen.
- Die Marken haben im echten Raum mehrere fast gleich laute Echos (gemessen: 4 und 11 ms Abstand). Bis 1.3 sprang die Startmarke zwischen ihnen: Surround links „fehlte“ und Aussetzer wurden falsch beziffert. Seit 1.4 vergleicht `detect` das ganze Echomuster, `analyze` sucht den Direktschall ab 30 ms vor der Marke. Test: Option `hall` in `sim.js`.
- Kanäle ohne messbares Signal (`missing` in `js/core.js`) werden gemeldet und nicht bewertet. `cause` nennt den Grund: `noise` (Geräusch) oder `silent` (kam nicht an). Lautsprecherpegel zählen erst ab `TONE_MIN` über der Raumruhe (`toneOk`).
- Nach der Höhenmessung merkt sich `S.topBack` den alten Wert von Front Top Level, bis das Zurückstellen bestätigt ist.
- Bei jeder Veröffentlichung `VER` in `js/app.js` und `V` in `sw.js` erhöhen.

## Was die Geräte vorgeben

- HW-Q80R: EQ 150/300/600/1200/2500/5000/10000 Hz und Pegel −6 bis +6, Woofer −12 oder −6 bis +6, Sync 0 bis 300 ms. Soundmodi Standard, Surround, Game Pro, Adaptive Sound. Bei Atmos sind die Soundmodi gesperrt (Handbuch).
- Standard mischt nicht hoch. 5.1 bleibt 5.1, ohne Höhenlautsprecher. Stereo bleibt 2.1, Rücklautsprecher stumm (Handbuch).
- eARC ab Firmware 1010.5.
- Samsung-TVs geben Mehrkanal aus Apps und Browser laut Entwicklerberichten nur als Dolby Digital (Plus) an die Soundbar. AAC, FLAC und PCM werden Stereo. Nötig ist „Pass-Through“. Am S90F noch unbestätigt.
- SmartThings bietet keine offizielle Funktion für EQ oder Pegel. Inoffizielle `execute`-Aufrufe sind undokumentiert und an der Q80R ungeprüft. Darum Führung über die Fernbedienung.
- Atmos-Höhenkanäle kann die Webseite nicht einzeln ansteuern. Ersatz: Dolby-Testtöne plus Front-Top-Vergleich (−6/+6).

## Geprüft und ungeprüft

Geprüft: Messkern gegen simulierten Raum (Frequenzgang 0,8 dB oder besser), Optimierung durch die Oberfläche (3,5 auf 1,5 dB, simuliert), Player und App in Chrome mit echter Tonschleife, acht getrennte Kanäle bei 7.1 in Chrome, Fehlermeldung bei stummem Ton.

Am Gerät bestätigt (laut Nutzer): Aufnahme in Safari auf dem iPhone, Player im Browser des S90F, 5.1 getrennt auf allen Lautsprechern der HW-Q80R.

**Nicht geprüft:** Edge auf der Xbox, AirPlay bei offenem Mikrofon, die Optimierung an der echten Soundbar, Atmos-Vergleich.

## Offene Punkte, in dieser Reihenfolge

1. Referenz am Gerät mit 1.4 (zwei Durchläufe). 5.1-Kanalcheck am S90F war laut Nutzer richtig, Einzelmessungen waren zuverlässig. Zwei echte Aufnahmen laufen mit 1.4 ohne Meldung durch.
2. In einer der beiden Aufnahmen steckt zwischen zwei Gleittönen ein Sprung von 256 Tonwerten (5,3 ms). Quelle offen (Wiedergabe oder Aufnahme), im Ergebnis ohne messbare Wirkung. Sprünge bis 5 ms Gesamtabweichung zählt `detect` als Uhrendrift.
3. Optimierung an der echten Soundbar, danach Dolby-Atmos-Vergleich.
4. Bei Problemen: „Aufnahme sichern“ liefert eine WAV. Auswerten mit `AT.detect` und `AT.analyze`. Aufnahmen nie einchecken, das Repository ist öffentlich.

## Tests

```
cd entwicklung
npm install && npm run vorbereiten
npm test                   # Messkern, 10 bis 20 Minuten
npm run test:frequenzgang  # Genauigkeit ohne Raum
npm run test:ui            # Koppeln, Kanalcheck, Fehlerfall
npm run test:schleife      # Player und App mit echter Tonschleife
npm run test:kanaele       # 7.1 einzeln am Ausgang
npm run test:optimierung   # ganze Optimierung, etwa 8 Minuten
npm run signale            # nur nach Änderungen am Zeitplan
```

Voraussetzungen: Node, ffmpeg, Google Chrome (`CHROME=/pfad`), PulseAudio für die Tonschleife, für `signale` Python mit numpy und Pillow. Tests nacheinander starten: Unter Last entstehen Tonaussetzer von etwa 20 ms, die die App richtig als eingeschränkt meldet.
