# CouchFight

Browserspiel: Top-Down-Twin-Stick-Roguelite mit Risk/Reward-Artefakten. Die Spielmechanik orientiert sich
am Genre-Vorbild „Blazing Beaks"; Name, Figuren, Grafik und Level sind eigene (Wohnungs-Thema).

| Datei | Inhalt |
|---|---|
| [SPEC.md](SPEC.md) | Was das Spiel tut: Regeln, Figuren, Waffen, Artefakte, Gegner, Themen, alle Werte |
| [IMPLEMENTATION.md](IMPLEMENTATION.md) | Wie es gebaut ist: Aufbau, Zustand, Tick-Ablauf, Darstellung, Eingabe, Erweitern |
| [README.md](README.md) | Einstieg für Besucher auf GitHub, mit Screenshots |

## Arbeitsregeln

- Jede thematische Änderung einzeln committen.
- Nur lokal committen. Gepusht wird ausschließlich, wenn Ralf es ausdrücklich ansagt.
- Nach einem Push nicht selbstständig den Status von Action oder GitHub Pages abfragen.
- Doku bei jeder Änderung mitziehen: Regeln und Werte in die SPEC, Technik in die IMPLEMENTATION,
  Arbeitsweise hierher. Ändert sich etwas Sichtbares, auch README und Screenshots prüfen.
- Jede Änderung an der Oberfläche auch in Handygröße prüfen (hoch 390×844 und quer 844×390).
- Keine fremden Inhalte übernehmen (Figuren, Grafik, Namen, Level des Vorbilds) – nur die Mechanik.
- `src/sim/` bleibt frei von DOM, `Math.random()` und Uhrzeit; der Zustand bleibt reines JSON
  (Begründung in IMPLEMENTATION.md, Abschnitt „Regeln für die Spiellogik").

## Starten und Testen

```
npm start        # Dev-Server auf http://localhost:5173 (ES-Module laufen nicht über file://)
npm test         # Simulationstests (node --test), kein Browser nötig
```

Kein Build-Schritt, keine Abhängigkeiten. Node wird nur für Dev-Server und Tests gebraucht.

URL-Parameter zum Prüfen:

| Parameter | Wirkung |
|---|---|
| `?seed=7` | fester Seed, gleiche Raumfolge |
| `?demo=1` | ein Bot spielt Spieler 1 |
| `?ff=1500` | spult im Demo-Modus so viele Ticks vor (60 Ticks = 1 s) |
| `?touch=1` | erzwingt die Touch-Bedienung am Desktop |
| `?floor=2` | startet in dieser Ebene (2 = Küche) |
| `?char=brummer` | Figur im Demo-Modus (`polster`, `flitzi`, `brummer`, `kraemer`) |
| `?lobby=3` | füllt so viele Plätze der Auswahl vor (nur zum Ansehen) |

### Screenshots

Edge headless, bei laufendem Dev-Server:

```
msedge --headless=new --window-size=1280,720 --virtual-time-budget=3000 \
  --screenshot=shots/x.png "http://localhost:5173/?demo=1&seed=9&ff=1000"
```

- Headless-Edge hat eine Mindestfensterbreite von etwa 500 px. Für Handygrößen `shots/frame.html` benutzen
  (lädt das Spiel in einem iframe fester Größe: `?w=390&h=844&u=<url-kodierte Parameter>`).
- `shots/` ist Arbeitsordner und nicht im Repo. Die Bilder fürs README liegen in `docs/screenshots/`:
  `auswahl` (`?lobby=4`, 1280×560), `wohnzimmer` (`?demo=1&seed=9&ff=1000`),
  `laden` (`?demo=1&seed=9&char=kraemer&ff=1900`), `kueche-boss` (`?demo=1&seed=6&floor=2&char=brummer&ff=4700`).
  Ändert sich die Spiellogik, verschieben sich diese Zeitpunkte.

## Hosting

- Repo: https://github.com/Ralf1108/CouchFight (Zweig `main`)
- Spiel: https://ralf1108.github.io/CouchFight/
- `.github/workflows/deploy.yml` läuft bei jedem Push auf `main`: erst `npm test`, dann werden `index.html`
  und `src/` nach GitHub Pages veröffentlicht. Dafür muss in den Repo-Einstellungen unter Pages die Quelle
  „GitHub Actions" gewählt sein.
- Alle Pfade im Spiel sind relativ, damit es unter `/CouchFight/` läuft. Keine externen Dateien oder Schriften.

## Bekannte Grenzen

- Gegner haben keine Wegsuche, nur ein seitliches Ausweichen, wenn sie festhängen.
- Die Kamera im Hochformat folgt dem Mittelpunkt aller Spieler; für mehrere Spieler ist das Querformat gedacht.
- Beute kann unter einem Möbelstück landen, wenn ein fliegender Gegner dort stirbt. Münzen, Herzen und
  Schlüssel zieht der Magnet heraus, der Rest ist vom Nachbarfeld aus greifbar.
- Balancing ist ungetestet durch Menschen. Der Test-Bot scheitert meist am Boss, er sammelt allerdings
  jedes Artefakt ein und weicht keinem Geschoss aus.
- Die Figuren unterscheiden sich nur in Startwerten, eine eigene Sonderfähigkeit haben sie noch nicht.
- Im Browser geprüft wurde nur per Screenshot im Demo-Modus (Edge). Tastatur, Maus, Gamepad und echte
  Touch-Eingabe sind noch nicht von Hand getestet.
