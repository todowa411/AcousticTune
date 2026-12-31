# AcousticTune

Web-App zum Einmessen von Samsung HW-Q80R + SWA-9000S mit dem iPhone. Kein App Store, kein Konto.

- `index.html`, `js/app.js`: Messmodus (iPhone)
- `tv/`: Testsignal-Player (Browser des Fernsehers)
- `js/core.js`: Messkern ohne Abhängigkeit von Browser oder Oberfläche. Grundlage für eine spätere native App
- `js/worker.js`, `js/capture-worklet.js`: Auswertung und Aufnahme in eigenen Threads
- `js/link.js`: Steuerverbindung per Sitzungscode (MQTT über WebSocket, öffentliche Broker, nur Startbefehle)
- `media/`: Testdateien 2.0, 5.1, 7.1. Erzeugt mit `entwicklung/make_signal.py`
- `js/qrcode.js`: qrcode-generator von Kazuhiko Arase, MIT-Lizenz

Die Synchronisation läuft über hörbare Marken in der Testdatei. Netzwerklatenz beeinflusst die Messung nicht.

## Entwicklung

Die App braucht keinen Build. Tests: `npm run test:schnell`, vollständig `npm test`. Regeln und Aufbau stehen in `CLAUDE.md`.
