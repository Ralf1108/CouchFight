# CouchFight

Browserspiel: Top-Down-Twin-Stick-Roguelite mit Risk/Reward-Artefakten. Die Spielmechanik orientiert sich
am Genre-Vorbild „Blazing Beaks"; Name, Figuren, Grafik und Level sind eigene (Wohnzimmer-Thema).
Die vollständige Beschreibung von Regeln, Inhalten und Balancing steht in [SPEC.md](SPEC.md).

## Arbeitsregeln

- Jede thematische Änderung einzeln committen (lokales Git-Repo).
- `CLAUDE.md` und `SPEC.md` bei jeder Änderung aktuell halten. Regeln, Inhalte und Werte gehören in die SPEC,
  Technik und Arbeitsweise hierher.
- Jede Änderung an der Oberfläche auch in Handygröße prüfen (hoch 390×844 und quer 844×390).
- Keine fremden Inhalte übernehmen (Figuren, Grafik, Namen, Level des Vorbilds) – nur die Mechanik.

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

Screenshots ohne Handarbeit: Edge headless, z. B.
`msedge --headless=new --window-size=1280,720 --virtual-time-budget=3000 --screenshot=shots/x.png "http://localhost:5173/?demo=1&seed=9&ff=1000"`.
Headless-Edge hat eine Mindestfensterbreite von etwa 500 px. Für Handygrößen deshalb `shots/frame.html`
benutzen (lädt das Spiel in einem iframe fester Größe: `?w=390&h=844&u=<url-kodierte Parameter>`).
Der Ordner `shots/` ist nicht im Repo.

## Hosting

Geplant ist GitHub Pages. Das Repo ist direkt auslieferbar: `index.html` im Wurzelverzeichnis, nur relative
Pfade, keine externen Dateien oder Schriften. In den Repo-Einstellungen Pages auf den Hauptzweig, Ordner `/`,
stellen. `server.js`, `test/` und `package.json` werden dort nicht gebraucht, stören aber nicht.

## Architektur

Spiellogik und Darstellung sind strikt getrennt, damit später ein Netzwerk-Mehrspielermodus dazukommen kann.

```
index.html            Canvas + Einstieg
src/sim/              Spiellogik – kein DOM, kein window, läuft auch in Node
  data.js             Spieldaten: Figuren, Waffen, Artefakte, Verbesserungen, Gegner, Themen, Raumfolge
  stats.js            Werte eines Spielers aus Figur + Artefakten + Verbesserungen; Preise, Verkaufswert
  rng.js              deterministischer Zufall, Zustand liegt im Spielzustand
  level.js            Raum-Erzeugung (Kacheln, Gegner, Truhen, Shop)
  game.js             createGame(), step(), findInteractable(); Spieler, Gegner, Geschosse, Gefahrenfelder
  bot.js              Bot-Eingaben (Tests, Demo-Modus)
src/client/           Browser-Seite
  main.js             Auswahl (Geräte, Figuren), feste 60-Hz-Schleife, verbindet Eingabe → Simulation → Darstellung
  input.js            Tastatur/Maus, Gamepads, Touch → neutrale Eingabe und Menü-Aktionen
  render.js           Canvas-Darstellung, Partikel, Anzeige, Meldungen
  audio.js            Töne per WebAudio
test/sim.test.js      Tests der Simulation
server.js             statischer Dev-Server
```

Die Schnittstelle der Simulation:

- `createGame({ seed, chars, floor })` liefert den Zustand als reines JSON-Objekt. `chars` ist die Figur je
  Spieler, `floor` die Start-Ebene.
- `step(state, inputs)` rechnet genau einen Tick (1/60 s). `inputs[i]` gehört zu `players[i]` und hat die Form
  `{ mx, my, aim, fire, dash, interact }` (Bewegung −1…1, Zielwinkel in Radiant, drei Tasten).
- `state.events` enthält die Ereignisse des letzten Ticks (Treffer, Tod, Aufheben, Meldungen). Darstellung und
  Ton reagieren nur darauf und auf den Zustand.

Regeln, die dabei gelten:

- `src/sim/` importiert nie etwas aus `src/client/` und benutzt weder DOM noch `Math.random()` noch die Uhrzeit.
  Zufall nur über `rand(state)`.
- Der Zustand bleibt JSON-serialisierbar (keine Klassen, Maps, Funktionen). Ein Test prüft, dass ein
  per JSON kopierter Zustand identisch weiterläuft.
- Die Darstellung verändert den Zustand nie. Texte für Meldungen entstehen im Client; die Simulation
  schickt nur Codes (`msg: 'nokey'`).
- Tasten mit Flankenerkennung (Sprint, Nehmen) wertet die Simulation selbst aus (`prevDash`, `prevInteract`).

### Neue Inhalte ergänzen

- **Waffe:** Eintrag in `WEAPONS` (`data.js`). Schussarten sind Felder: `count`, `parallel`, `ring`, `burst`,
  `pierce`, `bounce`, `explode`, `wave`, `homing`, `boom`. `range` ist die Reichweite in Welt-Einheiten.
  Sonderoptik für das Geschoss in `drawBullets` (`render.js`).
- **Artefakt/Verbesserung:** Eintrag in `ARTIFACTS`/`UPGRADES` mit `mods`. Die Schlüssel stehen in `stats.js`
  (multiplizierend, addierend, Schalter). Eine neue Wirkung braucht einen Schlüssel dort und die Stelle in
  `game.js`, die ihn auswertet. Wirkungen für alle Spieler laufen über `teamStats()`.
- **Gegner:** Eintrag in `ENEMIES`, Verhalten als Zweig in `updateEnemies`, Aussehen in `drawEnemy`.
  Bosse tragen `boss: true`.
- **Thema:** Eintrag in `THEMES` (Gegnerauswahl in drei Stufen, Boss, Hindernisse im Bossraum), Farben in
  `THEME_GFX` und Hindernis-Optik in `drawObstacle` (`render.js`).
- **Figur:** Eintrag in `CHARACTERS`, Form in `HERO`/`drawHero`.

### Vorbereitung für Netzwerk-Mehrspieler

Schon vorhanden: mehrere Spieler im Zustand (lokal bis zu vier an einem Gerät), Eingaben als kleine neutrale
Objekte, fester Tick, Seed, serialisierbarer Zustand, Ereignisliste.

Noch offen (bewusst nicht gebaut): Transport und Server. Empfohlen ist ein Server, der `step()` ausführt
und Zustände verteilt, mit Vorhersage im Client. Ein reiner Lockstep-Betrieb über verschiedene Browser ist
riskant, weil `Math.sin`, `Math.cos` und `Math.atan2` nicht überall bitgleich rechnen. GitHub Pages liefert
nur statische Dateien aus; ein Spielserver braucht einen anderen Dienst oder eine Peer-to-Peer-Verbindung.

## Bekannte Grenzen der ersten Version

- Gegner haben keine Wegsuche, nur ein seitliches Ausweichen, wenn sie festhängen.
- Die Kamera im Hochformat folgt dem Mittelpunkt aller Spieler; für mehrere Spieler ist das Querformat gedacht.
- Beute kann unter einem Möbelstück landen, wenn ein fliegender Gegner dort stirbt. Münzen, Herzen und
  Schlüssel zieht der Magnet heraus, der Rest ist vom Nachbarfeld aus greifbar.
- Balancing ist ungetestet durch Menschen. Der Test-Bot scheitert meist am Boss, er sammelt allerdings
  jedes Artefakt ein und weicht keinem Geschoss aus.
- Die Figuren unterscheiden sich nur in Startwerten, eine eigene Sonderfähigkeit haben sie noch nicht.
- Im Browser geprüft wurde nur per Screenshot im Demo-Modus (Edge). Tastatur, Maus, Gamepad und echte
  Touch-Eingabe sind noch nicht von Hand getestet.
