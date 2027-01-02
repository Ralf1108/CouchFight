# CouchFight – Implementierung

Wie das Spiel gebaut ist. Was es tut (Regeln, Inhalte, Werte), steht in [SPEC.md](SPEC.md),
der Mehrspieler über das Netz in [MULTIPLAYER.md](MULTIPLAYER.md), Arbeitsregeln und Befehle in [CLAUDE.md](CLAUDE.md).

## Inhalt

- [Überblick](#überblick)
- [Dateien](#dateien)
- [Spiellogik (`src/sim/`)](#spiellogik-srcsim)
  - Grundlagen: [Schnittstelle](#schnittstelle) · [Regeln für die Spiellogik](#regeln-für-die-spiellogik) · [Zustand](#zustand) ·
    [Ablauf eines Ticks](#ablauf-eines-ticks) · [Kollision](#kollision)
  - Kampf: [Werte und Verschlechterungen](#werte-und-verschlechterungen-statsjs) · [Waffen und Geschosse](#waffen-und-geschosse) · [Gegner](#gegner)
  - Räume: [Themen und Ebenen](#themen-und-ebenen) · [Raum-Erzeugung](#raum-erzeugung-leveljs) ·
    [Raumfolge und Spezialräume](#raumfolge-und-spezialräume) · [Labyrinth](#labyrinth)
  - Lauf: [Schwierigkeit](#schwierigkeit) · [Ultra Couch Mode](#ultra-couch-mode) · [Ende des Laufs](#ende-des-laufs) ·
    [Bot](#bot-botjs) · [Mehrspieler online](#mehrspieler-online)
- [Client (`src/client/`)](#client-srcclient)
  - [Hauptschleife](#hauptschleife-mainjs) · [Eingabe](#eingabe-inputjs-padsjs) · [Darstellung](#darstellung-renderjs) ·
    [C64-Bild](#c64-bild-retrojs) · [Musik](#musik-musicjs) · [C64-Klang](#c64-klang-sidjs-c64js) ·
    [Vollbild](#vollbild-inputjs) · [Einstellungen](#einstellungen) · [Lexikon](#lexikon-lexikonjs-lexikon-viewjs)
- [Veröffentlichung](#veröffentlichung)
- [Tests](#tests)
- [Werkzeuge: GitHub-Wiki](#werkzeuge-github-wiki-toolswiki)
- [Inhalte ergänzen](#inhalte-ergänzen)

## Überblick

Reines JavaScript als ES-Module, Darstellung auf einem `<canvas>` (2D). Kein Framework, kein Build-Schritt,
keine Abhängigkeiten. Grafik wird gezeichnet, Ton per WebAudio erzeugt – es gibt keine Bild- oder Tondateien.

Der Code hat zwei Hälften, die nur in eine Richtung voneinander wissen: Die Spiellogik rechnet, der Client liest.

```
Eingabegeräte ──► input.js ──► neutrale Eingabe ──► step(state, inputs) ──► state + events
                                                                               │
                                              render.js / audio.js ◄───────────┘ (nur lesen)
```

Downloadgröße (Dezember 2026): `index.html` und `src/` sind 35 Dateien mit rund 770 KB, mit gzip übertragen rund 250 KB
(`src/client` 155 KB, `src/sim` 59 KB, `src/net` 32 KB, `index.html` 7 KB). Größte Dateien: `render.js` 179 KB, `game.js` 95 KB, `main.js` 70 KB.
Nach einem Update lädt der Browser alles einmal neu, weil der Code in einem neuen Ordner `v-<Commit>/` liegt
(siehe [Veröffentlichung](#veröffentlichung)).

## Dateien

```
index.html            Canvas + Einstieg
src/sim/              Spiellogik – kein DOM, kein window, läuft auch in Node
  data.js             Spieldaten: Charaktere, Waffen, Verschlechterungen, Verbesserungen, Gegner, Themen, Schwierigkeit, Raumfolge
  rng.js              deterministischer Zufall, Zustand liegt im Spielzustand
  stats.js            Werte eines Spielers aus Charakter + Verschlechterungen + Verbesserungen; Preise, Verkaufswert
  level.js            Raum-Erzeugung (Kacheln, Gegner, Truhen, Laden)
  gear.js             Benutzbare Möbel: bereit, Ort, Uhren
  dance.js            Tanzfläche: Raster der Farbfelder, sichere Felder, Lage der Feuerwand
  game.js             createGame(), step(), findInteractable(); Spieler, Gegner, Geschosse, Gefahrenfelder
  bot.js              Bot-Eingaben (Tests, Demo-Modus)
src/net/              Mehrspieler online – ebenfalls ohne DOM, siehe MULTIPLAYER.md
  blindswitchClient/  Kopie der Bibliothek BlindSwitchClient: Relay, direkte Leitungen (WebRTC), connect() wählt den Weg
  codec.js            Binärformat für Eingaben und Schnappschüsse
  seats.js            Warteschlange: wer von allen Spielern im Raum mitspielt
  host.js             Host-Seite: Ereignisse sammeln, Eingaben der Mitspieler
  replica.js          Mitspieler-Seite: Kopie des Zustands mit Vorhersage
src/client/           Browser-Seite
  main.js             Auswahl (Geräte, Charaktere, Schwierigkeit), feste 60-Hz-Schleife, verbindet Eingabe → Simulation → Darstellung
  pads.js             Gamepads: Einrichtung, Belegung, Menü-Aktionen, Schießen von selbst (ohne DOM, Test: test/pads.test.js)
  padcursor.js        gemeinsamer Zeiger der Gamepads in den Menüs: bewegt ein <img>, klickt über elementFromPoint
  input.js            Tastatur/Maus, Gamepads, Touch → neutrale Eingabe und Menü-Aktionen
  crosshair.js        Zehn Fadenkreuze als Mauszeiger, Auswahl im localStorage
  update.js           erkennt eine neue Version auf der Seite (version.txt) und lädt im Hauptmenü neu
  render.js           Canvas-Darstellung, Partikel, Anzeige, Meldungen, Auswahl-Ansicht
  effects.js          Benutzbare Möbel: Leuchten und Effekte (Flammen, Wasser, Dampf …)
  furniture.js        Einrichtung: Möbel, zerstörbare Sachen, Wände, Böden, Wandschmuck je Thema
  icons.js            Sinnbilder der Verbesserungen und Verschlechterungen (Boden, Laden, Lexikon)
  lexikon.js          Lexikon: Inhalte und Spielszenen (ohne DOM)
  lexikon-view.js     Lexikon: Ansicht als HTML über dem Spielfeld
  audio.js            Töne per WebAudio
  c64.js              dieselben Stücke, für den C64-Klang neu gesetzt
  music.js            Musik für Menü, Räume und Endgegner: Notentexte, Klänge, Abspielen
  sid.js              Nachbau des C64-Soundchips
  retro.js            C64-Modus fürs Bild: Palette, Shader, Ebenen
  ticker.js           Worker-Takt, damit ein Netzspiel im Hintergrund weiterläuft
test/                 Tests (node --test); welche laufen, steht in package.json
test/sim.test.js      Tests der Spiellogik
test/net.test.js      Tests des Mehrspielers ohne Relay
test/weapons.test.js  Wirkungen der Waffen und Verbesserungen, Flug bei Host und Mitspieler gleich
test/gear.test.js     Wirkung jedes benutzbaren Möbels, Abgleich mit dem Mitspieler
test/special.test.js  Raumfolge, Türschild, Labyrinth, Lava, Rutschpartie, Mottenalarm, auch beim Mitspieler
test/music.test.js    Notentexte vollständig, richtiges Stück zum Spielzustand
test/crosshair.test.js  Formen des Fadenkreuzes
test/difficulty.test.js Schwierigkeit: Zahl der Gegner, Beute, Schaden, voller Stand
test/lexikon.test.js  Lexikon vollständig, jede Szene läuft
test/sid.test.js      SID-Nachbau: Tonhöhe, Hüllkurve, Stücke vollständig
test/pads.test.js     Gamepads: Einrichtung, Belegung, Menü-Aktionen
tools/wiki/           erzeugt das GitHub-Wiki aus dem Lexikon (siehe „Werkzeuge: GitHub-Wiki")
  build.mjs           schreibt die Wiki-Seiten, nimmt mit --gifs die Spielszenen als GIF auf
  frames.html         rechnet eine Lexikon-Szene Bild für Bild (von build.mjs im Browser aufgerufen)
server.js             statischer Entwicklungs-Server (npm start)
package.json          nur die Skripte start und test, keine Abhängigkeiten
.github/workflows/    Test + Veröffentlichung auf GitHub Pages
docs/screenshots/     Bilder fürs README
```

Nicht im Repo (`.gitignore`): `shots/` (Arbeitsordner für Screenshots und Testseiten) und `wiki/` (Klon des GitHub-Wikis, Ziel von `tools/wiki/build.mjs`).

## Spiellogik (`src/sim/`)

### Schnittstelle

- `createGame({ seed, chars, floor, alt, diff, couch, countdown })` liefert den Zustand. `chars` ist der Charakter je Spieler
  (Schlüssel aus `CHARACTERS`), `floor` die Start-Ebene, `alt` die Reihenfolge der Themen, `diff` die Schwierigkeit (Platz in `DIFFS`),
  `couch` der Ultra Couch Mode, `countdown` der Countdown am Raumanfang. Ohne `chars` zählt `players` (Anzahl, alle „Polster").
- `step(state, inputs)` rechnet genau einen Tick (1/60 s) und verändert `state`. `inputs[i]` gehört zu
  `players[i]`.
- `state.events` enthält nur die Ereignisse des letzten Ticks.
- `findInteractable(state, player)` liefert das nächste Objekt in Greifweite (nutzt auch die Darstellung
  für den Hinweis-Kasten).
- `playerStats(p)`, `priceFor(p, pickup)`, `sellValue(s)` aus `stats.js` (reicht `game.js` weiter).

Eine Eingabe:

```js
{ mx, my,      // Bewegung, je −1…1 (wird auf Länge 1 begrenzt)
  aim,         // Zielwinkel in Radiant
  fire, dash, interact }   // gedrückt ja/nein
```

Sprint und Nehmen lösen nur beim Drücken aus. Die Flanke erkennt die Simulation selbst
(`prevDash`, `prevInteract`), damit ein Client nichts falsch machen kann.

### Regeln für die Spiellogik

- `src/sim/` importiert nie aus `src/client/` und benutzt weder DOM noch `Math.random()` noch die Uhrzeit.
  Zufall kommt nur aus `rand(state)`; dessen Zustand ist `state.rng`.
- Der Zustand ist reines JSON: keine Klassen, Maps, Funktionen. Ein Test kopiert ihn per
  `JSON.parse(JSON.stringify())` und prüft, dass die Kopie identisch weiterläuft.
- Gleicher Seed und gleiche Eingaben ergeben denselben Zustand (ebenfalls getestet).
- Texte entstehen im Client. Die Simulation schickt Codes, z. B. `{ t: 'msg', code: 'nokey' }`.

Der Grund: So kann die Logik später unverändert auf einem Server laufen, Zustände lassen sich verschicken
und Fehler mit einem Seed nachstellen.

### Zustand

```js
{
  tick, seed, rng, nextId,
  alt, plan[],                 // Reihenfolge der Themen (Bitmaske), Raumfolge der Ebene
  diff,                        // Schwierigkeit: Platz in DIFFS (data.js)
  couch, countdown,            // Ultra Couch Mode an? Countdown am Raumanfang an?
  floor, roomIndex,            // Ebene (ab 1) und Raum innerhalb der Ebene
  status, overTick,            // 'playing' | 'gameover' | 'won'; Tick, in dem der Lauf endete
  room:    { type, theme, tiles[], furni[], gear{}, cleared, guaranteed[], nr, next, count, … },
  players: [{ id, char, x, y, vx, vy, r, hp, alive, aim, weapon, cooldown, burstLeft, burstT,
              dashT, dashCd, invuln, coins, keys, artifacts[], upgrades[],
              gone, joining, … }],             // gone: hat verlassen; joining: steigt im nächsten Raum ein
  enemies: [{ id, kind, x, y, r, hp, maxHp, spawnT, mode, t, cd, cd2, cd3, … }],
  bullets: [{ id, owner: 'p'|'e', pid, weapon, x, y, vx, vy, r, dmg, life, age,
              bounce, explode, pierce, hit[], wave, homing, boom, back }],
  pickups: [{ id, kind, ref, price, x, y, vx, vy, life, fade }],   // kind: coin, heart, goldheart, blueheart, totem, key, artifact, weapon, upgrade
  props:   [{ id, kind: 'chest'|'merchant', x, y, open }],
  hazards: [{ id, x, y, r, t, max }],                  // angekündigte Einschläge
  events:  [{ t, … }],
  stats:   { kills, rooms, bosses, ticks, players[] },
}
```

**Kacheln.** `room.tiles` ist ein flaches Feld mit 30 × 17 Einträgen (`T.FLOOR`, `WALL`, `ROCK`, `CRATE`, `DOOR`,
`DOOR_OPEN`, `LAVA`). Eine Kachel misst 16 Welt-Einheiten, der Raum also 480 × 272.

**Möbel.** `room.furni` nennt die Möbel als `[Kennung, Spalte, Zeile]` (linke obere Kachel). Für die Kollision zählen nur die Kacheln
(`T.ROCK`); jede davon gehört zu genau einem Möbel, das prüft ein Test.

**Benutzte Möbel.** `room.gear` merkt sie sich: `{ [Nummer in furni]: { cd, t, pid } }` (Ticks bis bereit, Ticks Restwirkung, wer). `standBy()` (`gear.js`) zählt je Spieler in `p.standI`/`p.standT`, wie lange er neben einem Möbel steht; bei `GEAR_WAIT` löst der Host es aus. Die Mitspieler zählen für den Balken im Schild selbst mit. `gearPress()` nennt die Möbel, bei denen man drückt (`once: 'piece'`).
`sim/gear.js` kennt Ort, Reichweite und Uhren, `useGear`/`runGear` in `game.js` rechnen die Wirkung. Im Netz geht nur das
Ereignis `use` an die Mitspieler; deren Kopie lässt mit `tickGear` nur die Uhren fürs Bild laufen.

**Beute.** `life` eines Beutestücks zählt bis zum Verschwinden herunter, `fade` heißt: blinkt (`LOOT_LIFE` in `data.js`). Nur `drop()` setzt `life`;
was `level.js` auslegt, bleibt liegen. Ins Netz geht nur `fade`, das Verschwinden folgt aus der neuen Beuteliste.

### Ablauf eines Ticks

Läuft der Countdown am Raumanfang (`room.count > 0`, gesetzt in `enterRoom`, nur mit `createGame({ countdown: true })`;
das Spiel setzt es, die meisten Tests nicht), rechnen nur die Spieler, ohne Bewegung, Sprint, `fire` und `interact` (nur `aim` gilt), und der Tick endet danach.
Die Kopie des Mitspielers nullt dieselben Eingaben, solange ihr `room.count` läuft.

Sonst, in dieser Reihenfolge (`step` in `game.js`):

1. Spieler: Zeitgeber, Bewegung oder Sprint, Schießen (inklusive Rest einer Salve), Nehmen/Kaufen.
2. Spezialräume: Nachschub an Gegnern und Herzen, Uhren, Wellen, Fließband, Tanzfläche.
3. Gegner: Verhalten je Art, Berührungsschaden, gegenseitiges Wegschieben.
4. Geschosse: Lenken, Bewegung, Wand, Treffer.
5. Gefahrenfelder: herunterzählen, bei null explodieren.
6. Benutzte Möbel: Uhren und andauernde Wirkung (`tickGear`, `runGear`).
7. Beute: ausrollen, Ablaufzeit, Magnet, automatisches Aufheben (`AUTO_TAKE` in `data.js`; ob es für den Spieler gerade geht, sagt `canTake` in `stats.js`).
8. Tote Objekte entfernen.
9. Kein Gegner mehr (und keine Uhr, Welle oder Tanzrunde offen) → Raum gilt als geschafft, Tür-Kacheln werden zu `DOOR_OPEN`.
10. Stehen alle lebenden Spieler in der Tür (`atDoor`) → nächster Raum (`enterRoom`), nach dem letzten die nächste Ebene.

`atDoor` ist die einzige Prüfung für Schritt 10 (auch Labyrinth, Lava, Schatzkammer, Anzeige „2/3 an der Tür“): Es zählt die Öffnung selbst
oder das Feld davor, `DOOR_ZONE.depth` (2,5 Kacheln) tief und `DOOR_ZONE.side` (1 Kachel) breiter als die Öffnung (`doorHalf`).

### Kollision

Alles Bewegliche ist ein Kreis. `moveCircle` versucht die Bewegung getrennt in x und y; so gleitet man an
Wänden entlang. `collides` prüft den Kreis gegen die Kacheln in seinem Umfeld. Fliegende Gegner
(`flying: true`) ignorieren Hindernisse, aber nicht die Wand. Geschosse sind Punkte und prüfen nur die
Kachel am Zielort; beim Abprallen wird je Achse geprüft, welche Seite getroffen wurde.

### Werte und Verschlechterungen (`stats.js`)

Im Code heißen die Verschlechterungen weiter `artifact` (`ARTIFACTS`, `p.artifacts`), das ist ihr alter Name.

Verschlechterungen gehören dem Team. Trotzdem führt jeder Spieler dieselbe Liste in `p.artifacts`: So genügt `playerStats(p)` für
alle Werte, auch beim Mitspieler im Netz. Geändert wird sie nur in `interact()` (aufheben, verkaufen) und in `sellAll()` beim Betreten des Ladens (merkt sich `room.sold` für den Hinweis am Trödler; geht im Raum-Ereignis an die Mitspieler), immer für alle
zugleich. `sellValue(s)` ist der Betrag, den **jeder** bekommt, der lebt (`alive && !gone`). Ebenso eine aufgehobene Münze
(`pk.kind === 'coin'`): Jeder Lebende bekommt sie, `stats` zählt sie nur dem Sammler.

`playerStats(p)` beginnt mit Grundwerten und wendet nacheinander die `mods` des Charakters, der Verschlechterungen und der
Verbesserungen an. Es gibt drei Sorten von Schlüsseln:

| Sorte | Schlüssel | Verrechnung |
|---|---|---|
| Faktor | `speed`, `damage`, `fireRate`, `dashCd`, `sell`, `enemyBullet`, `priceMul`, `invuln`, `range`, `hitChance`, `enemySpeed`, `luck` | multipliziert |
| Summe | `spread`, `maxHp`, `extraEnemies`, `extraShots`, `leech`, `shield`, `ram`, `pierce`, `bang`, `doorToll`, `coinWeight` | addiert |
| Schalter | `noCoins`, `noHearts`, `slippery`, `revenge`, `noDash` | an, sobald einmal gesetzt |

Dazu `vision` und `coinDrain` (kleinster Wert gewinnt) sowie `magnet`: Dort zählen nur die Zuwächse zusammen (2-fach und 2,5-fach ergeben 3,5-fach).

- **Mehrfach:** Jede Verbesserung darf bis zu `UPGRADE_MAX`-mal (2) in `p.upgrades` stehen und wirkt dann mehrmals; `max` in `UPGRADES` setzt eine eigene Grenze
  (`maxedUpgrade`, `openUpgrades`).
- **Zwischenspeicher:** Die Werte stehen nicht im Zustand. Weil sie sehr oft gefragt werden (jede Münze prüft jeden Spieler auf den Magneten,
  jeder Gegnerschuss das Team), merkt sich `playerStats` das Ergebnis je Spieler in einer `WeakMap` außerhalb des Zustands, bis sich Figur,
  Verschlechterungen, Verbesserungen oder Münzen ändern. Das Ergebnis ist eingefroren (`Object.freeze`) und darf nicht verändert werden.
- **Team:** Wirkungen, die alle betreffen (keine Herzen, Racheschüsse, schnellere Gegnerkugeln, mehr Gegner), fasst `teamStats(state)` zusammen.
- **Glück:** `luck` (Kleeblätter) ist ein Wert je Spieler: `luckOf(s, pid)` in `game.js` nimmt den, der die Beute herausholt.
- **Herzen** (`p.hp`) gibt es auch halb. Heilen über `healPlayer` (`game.js`), das begrenzt auf das Höchstmaß; im Netz zählt das Byte halbe Herzen.

### Waffen und Geschosse

Eine Waffe ist ein Eintrag in `WEAPONS`. `shoot()` zieht einen 16-Bit-Zufallswert und meldet den Schuss als
Ereignis (Ort, Winkel, Zufallswert); `spawnShot()` baut daraus die Geschosse. So genügt im Netz die kurze
Meldung, und jeder Mitspieler baut dieselben Geschosse. Die Lebensdauer ergibt sich aus
`range / speed` (mal Reichweiten-Faktor des Spielers). Schussarten sind Felder der Waffe:

| Feld | Wirkung | Umsetzung |
|---|---|---|
| `count` + `spread` | mehrere Kugeln im Fächer | je Kugel ein Winkel aus dem Zufallswert des Schusses |
| `parallel` | Kugeln nebeneinander | seitlich versetzter Startpunkt |
| `ring` | rundum | Winkel gleichmäßig über den Kreis |
| `burst` | Salve | `burstLeft`/`burstT` am Spieler feuern nach |
| `pierce` | durchschlägt Gegner | Zähler; `hit[]` merkt getroffene Gegner |
| `bounce` | prallt ab | Zähler; Geschwindigkeit wird gespiegelt |
| `explode` | Flächenschaden | `explode()` bei Treffer, Wand oder Ende |
| `wave` | Schlangenlinie | seitlicher Versatz mit Kosinus über das Alter |
| `homing` | lenkt | dreht je Tick um höchstens diesen Winkel zum nächsten Gegner |
| `angles` | feste Richtungen | Winkel relativ zum Ziel, z. B. vorn und hinten |
| `jitter` | ungleiches Tempo | Tempo je Kugel aus dem Zufallswert des Schusses |
| `accel`, `drag` | schneller / langsamer | Faktor auf die Geschwindigkeit je Tick; dazu `life` als feste Flugzeit |
| `grow` | wächst | Radius nimmt je Tick zu |
| `orbit` | kreist um den Spieler | Ort folgt aus Winkel und Spieler, keine Wandkollision; trifft auf der ganzen Strecke bis zur Figur (`reach()`) |
| `split` | zerplatzt | `splitBullet()` feuert die genannte Waffe als eigenen Schuss (Waffe mit `part: true`) |
| `slow`, `burn`, `knock` | Wirkung am Gegner | `slowT`, `burnT`, `kx/ky` am Gegner, abgearbeitet in `updateEnemies()` |
| `chain` | Blitz | `hitEnemy()` sucht den jeweils nächsten Gegner, Ereignis `zap` |
| `boom` | kommt zurück | doppelte Lebensdauer; ab der Hälfte oder an der Wand Kurs auf den Werfer |

### Gegner

`updateEnemies` hat je Art einen Zweig. Gemeinsame Bausteine:

- `chase()` läuft auf das Ziel zu und weicht seitlich aus, wenn der Gegner nicht vorankommt. Wegsuche gibt es nur in
  Labyrinth und Lava (siehe [Labyrinth](#labyrinth)).
- `enemyShot()` erzeugt eine Gegnerkugel.
- Neue Gegner erscheinen mit `spawnT` > 0 und sind so lange unverwundbar und harmlos.
- `fixed: true` in `ENEMIES` heißt: steht fest, wird weder von Treffern noch von anderen Gegnern verschoben.

**Endgegner** tragen `boss: true` und steuern sich über `mode` und Zeitgeber. Die Zustände (`e.mode`) müssen aus `MODES` in `codec.js`
stammen: Dort sind alle acht Plätze (drei Bits) belegt, ein neuer Name bräuchte ein breiteres Feld und eine neue `NET_VERSION`. Deshalb
leiht sich der Fischkopf vorhandene Namen: `charge` (zielen), `spray` (durch den Raum schießen), `spiral` (Blasenfächer).

**Zu mehreren:**

- Wie viele Gegner ein Raum bekommt, multipliziert `level.js` mit `crowd(s)` (`PLAYER_ENEMIES` je weiterem Spieler), gedeckelt auf das
  Vierfache (`MOST_ENEMIES`). Die zusätzlichen Gegner lassen keine Beute fallen.
- Das Leben eines Endgegners wächst mit `bossCrowd(s)` (`BOSS_CROWD.hp` je weiterem Spieler, der nicht gegangen ist).
- Nach `nearestPlayer` ruft die Schleife für jeden Endgegner `sideAttack(s, e, ziel)`: alle `BOSS_CROWD.every` Ticks (unter halbem Leben `rage`)
  ein Fächer aus `shots` Kugeln über `enemyShot` auf jeden lebenden Spieler außer dem Ziel; allein passiert nichts.

### Themen und Ebenen

- `THEMES` (`data.js`) hat neun Einträge, ein Lauf (`FLOORS` = 9) zeigt jeden einmal. Die ersten acht bilden `PAIRS` = 4 Stufen: `floor` ist die erste
  ihrer beiden Ebenen (1, 3, 5, 7), `alt` (0/1) unterscheidet sie. Danach kommt das Thema mit `last: true` (Unterwasserwelt, `floor` 9) allein;
  `themeFor` gibt es für jede Ebene ab `2 * PAIRS + 1` zurück, `altOf` liefert dafür 0.
- `themeFor(floor, alt)` wählt das Thema; `state.alt` ist eine Bitmaske mit einem Bit je Stufe und tauscht die Reihenfolge.
  `createGame({ alt })` nimmt ohne Angabe 0; so bleiben Tests und Lexikon-Szenen fest. Das Spiel übergibt `altFor(seed)` (`level.js`), `main.js` → `newGame()`.
- Die Themenwahl verbraucht keinen Zufall aus `state.rng`: Gleicher Seed mit gleichem Thema ergibt dieselben Räume wie vorher.
- Wie schwer eine Ebene ist, hängt an `rise`, `stageOf` und `toughness`.
- 18 Spezialräume; mindestens 17 sind nötig, damit sich in neun Ebenen keiner wiederholt (9 feste, ab Ebene 2 je ein möglicher zweiter: 9 + 8 = 17). Kommt eine Ebene dazu, braucht es 19, also einen neuen.

### Raum-Erzeugung (`level.js`)

`generateRoom` liefert nur eine Beschreibung; `enterRoom` in `game.js` baut sie in den Zustand ein.
Wo die Tür sitzt, sagt `doorCol` (`DOOR_AT`: Spalte 7, 14 oder 21) aus Seed, Ebene und Raum, ohne den Zufall des Laufs zu verbrauchen.
Bei seitlicher Tür stellt `furnishWall` die Möbel in einer Reihe zur anderen Ecke hin auf.
Hindernisse werden gestreut, danach prüft eine Flutfüllung vom Startplatz, ob die Tür erreichbar ist und
mindestens 90 % des Bodens zusammenhängen – sonst wird neu gewürfelt (höchstens 20 Versuche, der letzte
ohne Hindernisse). Gegner und Truhen kommen nur auf erreichbare Felder mit Abstand zum Startplatz.
Welche Gegner und welcher Boss erscheinen, bestimmt das Thema der Ebene (`themeFor(floor, alt)`).

### Raumfolge und Spezialräume

`planFloor(seed, floor)` würfelt die Raumfolge einer Ebene unabhängig vom Spielzufall. Deshalb kennt die
Boss-Tür schon den ersten Raum der nächsten Ebene. Die Folge steht in `state.plan`; `room.nr` (laufende Nummer der Räume
ohne Laden und Endgegner) und `room.next` (Art des nächsten Raums, fürs Türschild)
stehen im Raum und gehen mit dem Raum-Ereignis ins Netz.

`isRun(type)` fasst die Räume mit offenem Ausgang und Nachschub zusammen (Labyrinth und Lava, `updateRun`).
Wie ein neuer Spezialraum entsteht, steht unter [Inhalte ergänzen](#inhalte-ergänzen). Die einzelnen Räume:

- **Lava** ist eine Kachelart. `solid()` sperrt sie nur für Bodengegner (`'walk'`), Spieler und Geschosse dürfen darüber.
  Schaden gibt es in `updatePlayer`, wenn die Mitte der Figur über Lava liegt und sie nicht sprintet.
- **Rutschpartie** ändert nur die Trägheit in `movePlayer`; die Vorhersage beim Mitspieler stimmt damit von selbst.
- **Mottenalarm** zählt `room.left` herunter (`updateSwarm`). Die Kopie beim Mitspieler zählt selbst mit.
- **Ungebetene Gäste** (`waves`): `updateWaves` schickt die nächste Welle, sobald kein Gegner mehr lebt; `moreWaves` hält die Tür bis zur letzten zu.
  Plätze am Rand stehen in `EDGES`. `room.wave`, `waves` und `from` gehen mit dem Raum ins Netz, ein Wechsel als Ereignis `wave`. `guaranteed` wird erst bei der letzten Welle gesetzt.
- **Tanzfläche** (`dance`): Der ganze Ablauf steht in `room.dance` (Runde, Art, Abschnitt `pause`/`warn`/`fire`/`done`, Uhr `t`, Farben als Ziffernkette `cells`,
  Ziel, Feuerwand). `updateDance` (`game.js`) schaltet die Abschnitte weiter und verbrennt im Abschnitt `fire`; `moreDance` hält die Tür zu.
  Raster und Wandlage rechnet `src/sim/dance.js` (`danceCell`, `safeAt`, `wallLines`, `wallGap`) für Spiellogik, Bot und Renderer gleich.
  Die Wand ist nur Richtung (Achteldrehung), Startabstand und Tempo: Ihre Lage folgt aus der Uhr. Jeder Abschnittswechsel geht als Ereignis
  `dance` mit dem ganzen Stand ins Netz, dazwischen zählt die Kopie die Uhr selbst herunter. Schaden über `hurtPlayer` ohne Angreifer, Sprint schützt wie sonst.
- **Schatzkammer** ist wie der Mottenalarm eine Uhr (`updateTreasure`), beginnt aber mit offener Tür. Das Ereignis `lock`
  schließt sie auch beim Mitspieler.
- **Fließband:** `beltDir(room, x, y)` liefert die Schubrichtung aus `room.belt`; `movePlayer` und Renderer nutzen dieselbe
  Funktion. Ein Wechsel geht als Ereignis `belt` ins Netz.
- **Kissenschlacht und Handgemenge** (`brawl`): `lendWeapon` legt die eigene Waffe in `p.kept` ab, `enterRoom` gibt sie beim nächsten Raum
  zurück. In der Kissenschlacht steht die Waffe in `room.weapon`, im Handgemenge zieht jeder eine aus `MELEE` (`data.js`), möglichst keine
  doppelt. Wer in der Bereit-Runde einsteigt, bekommt sie in `addPlayer`. In beiden Räumen steht keine Truhe, sonst ginge ihre Waffe verloren.
- **Wackelkontakt** gibt es nur in der Darstellung, der Takt hängt an `state.tick` (`FLICKER`).
- **Doppelgänger:** Gegnerart `double` mit `e.dup` (Spieler, Charakter, Waffe). Fürs Aussehen steht dasselbe in `room.doubles`,
  weil der Schnappschuss nur die Gegnerart kennt. `doubleShot` übersetzt die Waffe in Gegnerkugeln.
- **Räume mit eigenen Gegnern** (`nest`, `haunt`, `bubble`, `pepper`, `laundry`, `piggy`): Die Besetzung steht in `cast` in
  `generateRoom`, das Verhalten je Gegnerart in `updateEnemies`. Sie brauchen keinen eigenen Raumzustand und damit nichts
  Zusätzliches im Netz. Das Sparschwein zählt seine Restzeit in `e.life`; die Kopie sieht nur `mode: 'rest'` (blinkt).

`spawnEnemy()` setzt niemanden in Möbel oder Wände: Ist der Platz belegt, sucht `freeSpot()` den nächsten freien. Sonst wäre der Gegner nicht zu treffen
und die Tür bliebe zu.

Was auch die Figur des Mitspielers bewegt (Fließband, Sog von Magnet-Magnus), gehört in `movePlayer`: Nur das rechnet die Kopie mit.

### Labyrinth

- **Erzeugung:** `carveMaze` in `level.js` gräbt per Tiefensuche 9 × 5 Zellen aus einem vollen Raum und öffnet
  danach vier zufällige Wände. `generateMaze` würfelt neu, bis der Weg lang genug ist (`MAZE.minPath`).
- **Tür:** `doorPos(tiles)` liefert Ort und Seite der Tür aus den Kacheln. Renderer und Bot nutzen das, deshalb
  braucht der Netzcode kein eigenes Feld für den Ausgang.
- **Nachschub** (auch Lava): `updateRun` in `game.js` zählt in `state.room` herunter (`spawnT`, `heartT`, `spawned`, `hearts`).
  Der Raum gilt von Anfang an als geschafft (`cleared`), damit der Ausgang offen ist.
- **Wegsuche** (auch Lava): `distField` rechnet je Tick einmal den Abstand aller Kacheln zum nächsten Spieler. Ein Gegner ohne
  freie Bahn (`clearWay`) läuft zur Nachbarkachel mit kleinerem Abstand und gilt so lange als weit entfernt,
  schießt also nicht. Gegner mit Radius über 7 passen nicht sicher durch und sind ausgeschlossen (`runPool`).
- **Reviere:** `spawnEnemy` merkt den Startpunkt (`hx`, `hy`). `homeWalk` entscheidet im Labyrinth je Gegner, ob er
  angreift oder umherstreift bzw. umkehrt (`back`); die Wegsuche oben gilt dort nur noch beim Angreifen. Werte:
  `MAZE.home`, `calm`, `apart`, `forget`.
- **Startplätze:** In Labyrinth und Lava ist die Startinsel für vier Spieler untereinander oft zu klein. `freeSpot` (`game.js`) rückt jeden
  auf den nächsten Platz ohne Wand, Lava und Mitspieler. `spawnEnemy` hält Gegner aus der Außenwand.
- **Dunkelheit** (Darstellung): `drawDarkness` legt im Labyrinth eine deckende Maske mit Löchern für Spieler, Ausgang und Herzen an.
  Die Maske ist eine eigene Leinwand in Bildschirmgröße; sie bekommt erst in einem dunklen Raum Speicher und gibt ihn danach wieder ab
  (beim Wackelkontakt erst beim Verlassen des Raums). Gemessen bei 1920×1080: normaler Raum 9,0 statt 17,2 MB Leinwände.

### Schwierigkeit

`DIFFS` in `data.js`, gewählt über `createGame({ diff })`. `more(s, n)` in `level.js` liefert die zusätzlichen Gegner; sie tragen `summoned` und lassen
deshalb nichts fallen. Im Kampfraum kommen sie zuletzt dazu, damit derselbe Seed auf jeder Stufe denselben Raum ergibt. Der Schaden steigt in `hurtPlayer`
nur, wenn ein Gegner die Quelle ist (`from`), also nicht bei Lava.

### Ultra Couch Mode

`createGame({ couch })`, Werte in `COUCH` (`data.js`). Statt jede Geschwindigkeit einzeln zu halbieren, handelt ein Gegner in `updateEnemies` nur in jedem zweiten Tick:
So stimmen auch Sprünge, Anläufe und Pausen, und neue Gegner brauchen nichts Eigenes. Den Schritt verteilt `gox`/`goy` auf beide Ticks, damit es nicht ruckelt. Feuer, Kleber und
Rückstoß zählen weiter in jedem Tick. Die Warnkreise (`hazards`) laufen im selben Takt, sonst passen sie nicht zur Landung. Die Kopie beim Mitspieler zählt ebenso (`s.couch`).

### Ende des Laufs

`endRun(s, 'gameover' | 'won')` setzt den Status und schickt das gleichnamige Ereignis mit `state.stats`. Mitspieler zählen
selbst nichts mit, sie bekommen die Statistik erst mit diesem Ereignis. Gewonnen ist der Lauf beim Verlassen eines Raums
mit `room.next === 'win'`, das setzt `enterRoom` beim Endgegner der letzten Ebene (`FLOORS`). Die Endbildschirme zeichnet
`render.js` (siehe [Darstellung](#darstellung-renderjs)).

### Bot (`bot.js`)

Erzeugt Eingaben aus dem Zustand, ohne eigenen Speicher. Er dient den Tests und dem Demo-Modus, nicht als Mitspieler.

- **Kampf:** Er geht so nah an den nächsten Gegner, wie seine Waffe reicht, umläuft dabei Möbel, hält sonst Abstand und schießt;
  Mottennester greift er zuerst an.
- **Danach:** Er sammelt Beute, öffnet Truhen, verkauft Verschlechterungen und geht zur Tür.
- **Weg:** Breitensuche auf dem Kachelraster.

Werden seine Herzen aufgefüllt, schafft er alle neun Ebenen. Bleibt er in einem Raum hängen, steckt oft ein echter Fehler dahinter
(so fielen Spieler auf, die in Lavaräumen in der Wand standen, und Motten, die in der Außenwand schlüpften).

### Mehrspieler online

Eigene Datei: [MULTIPLAYER.md](MULTIPLAYER.md). Kurz: Der Host rechnet das Spiel mit `step()`, Mitspieler
schicken Eingaben und zeigen eine Kopie des Zustands. Die Spiellogik stellt dafür bereit:

| Funktion | Zweck |
|---|---|
| `movePlayer(s, p, input)` | Bewegung und Sprint einer Figur; der Mitspieler sagt damit seine eigene Figur vorher |
| `spawnShot(s, p, weapon, x, y, aim, seed, first)` | Geschosse eines Schusses aus der kurzen Meldung |
| `enemyBullet(id, x, y, angle, speed)` | Geschoss eines Gegners aus der Meldung |
| `updateBullets(s)` | fliegt Geschosse; mit `s.replica` ohne Treffer, Schaden und zerbrochene Kartons |
| `removePlayer(s, pid)` | Spieler hat das Spiel verlassen (`gone`), steht nicht wieder auf |
| `freeSlot(s)`, `addPlayer(s, char, pid, now)` | freier Platz und Einstieg in eine laufende Runde (`joining` bis zum nächsten Raum) |
| `newPlayer(i, char)` | Spieler-Objekt mit Startwerten |

Ereignisse fürs Netz: `shot` (mit `pid, aim, seed, first`), `eb` (Gegnerschuss), `bx` (Geschoss hat
getroffen und verschwindet). Geschoss-Nummern sind 16 Bit breit.

## Client (`src/client/`)

### Hauptschleife (`main.js`)

`requestAnimationFrame` sammelt die vergangene Zeit und rechnet so viele feste Ticks, wie hineinpassen
(höchstens 100 ms Rückstand, im Netzspiel 1 s). Gezeichnet wird einmal je Bild. `ticker.js` liefert einen Takt aus einem Worker,
damit ein Netzspiel auch im Hintergrund-Tab weiterläuft.

Vier Zustände: `lobby` (Auswahl am Gerät), `online` (Auswahl im Netz-Raum), `book` (Lexikon) und `game`.
`devices[i]` ist das Eingabegerät von `players[i]` und merkt sich den gewählten Charakter. Online sind es die Spieler dieses Browsers; welchen Platz sie haben, steht in `net.mine`.

Ein Spiel läuft in einer von drei Rollen:

| Rolle | Je Tick |
|---|---|
| lokal | `step()` mit den Eingaben aller Geräte |
| Host | `step()` mit eigener Eingabe und den Eingaben aus dem Netz, dazu Schnappschüsse senden |
| Mitspieler | `replica.tick()` statt `step()`, Eingaben senden |

Die Auswahl-Ansicht bekommt von `main.js` fertige Karten, Knöpfe und Texte (`lobbyUi()`), der Renderer kennt den Unterschied
zwischen lokal und online nicht. Im Netzspiel nennt `ui.locals` die Plätze der Figuren an diesem Gerät für Kamera, Dunkelheit und Hinweise.

### Eingabe (`input.js`, `pads.js`)

- `sample(device, player, screenToWorld, enemies)` liefert die neutrale Eingabe für ein Gerät. Die Maus braucht die
  Umrechnung Bildschirm → Welt, weil der Zielwinkel von der Spielerposition abhängt.
- `pollActs()` liefert Menü-Aktionen seit dem letzten Aufruf: `join`, `left`, `right`, `up`, `down`, `online`, `book`, `back`, `tap` (mit Position).
  Gamepads werden dabei abgefragt, Tastatur/Maus/Touch kommen aus Ereignissen.
- **Gamepads** (`pads.js`): `poll(open, now)` erkennt neue Geräte, führt durch `STEPS` und meldet am Ende `ready`; `sample()` trägt die Eingabe ein. Die
  Belegung liegt je Geräte-Nummer und gilt nur für dieselbe `id`. Nur bei `mapping === 'standard'` sind Stick und Steuerkreuz bekannt. Sonst lernt
  der Assistent die Achsen des rechten Sticks (oft 2 und 5 statt 2 und 3), das Steuerkreuz steht auf Achse 9 in acht Stufen. Den Kasten (`#pad`) zeichnet `showPad()` in `main.js`.
- Touch: Die linke Bildschirmhälfte ist der Lauf-Stick, die rechte der Ziel-Stick; beide entstehen dort,
  wo der Daumen aufsetzt. „Sprint" und „Benutzen" sind feste Kreise. Was quer gerade nicht gebraucht wird, blendet `drawTouch` aus:
  `buttons[].off` gilt auch für die Treffer, `touch.used` merkt sich, welcher Stick schon benutzt wurde.

### Darstellung (`render.js`)

- **Maßstab:** Im Querformat wird der ganze Raum eingepasst. Im Hochformat wäre er zu klein; dort wird
  vergrößert (Raum füllt etwa die obere Bildschirmhälfte), die Kamera folgt dem Spieler und unten bleibt
  Platz für die Daumen. `view.near` („Nah ran“, `setNear()`, aus `main.js` mit der Einstellung `cf-near` bzw. `?near=1/0`) vergrößert
  weiter: quer auf volle Breite (die Kamera folgt dann auch senkrecht), hochkant auf 60 % der Höhe. Was oben an der Wand stand
  (Restzeit, Welle, Tanzfläche), wird dafür an den Bildrand geklemmt, ebenso die Marken der Verschlechterungen an die Zeile der Spielerwerte.
- **Außerhalb des Bildes:** `drawOffscreen` zeichnet rote Pfeile am Rand zu Gegnern außerhalb (nicht zu solchen, die erst erscheinen),
  `drawDoorHint` das Türschild am linken, rechten, oberen oder unteren Rand.
- **Streifen der Leisten:** `fitRoom()` (`render.js`, je Bild aus `updateCamera`) hält quer oben `view.top` und unten `view.bot` frei und passt den Raum dazwischen ein;
  `draw()` übermalt die Streifen nach dem Raum. Hochkant gilt `HUD_TOP`. `hudOwn()` liefert die Spieler an diesem Gerät, nur sie bekommen eine Zeile.
- **Große Fenster:** `resize()` setzt `view.big` (1 bis 1,75; Bezug 1280×720, Touch quer 960×640, hochkant 440×900; `lobbyZ` ist derselbe Wert). Damit wachsen die Schriftgrößen der Anzeige, und `sizeButtons()` (`input.js`)
  setzt `--b`, `--s`, `--z` und `FS_PAD` für die HTML-Knöpfe und Kästen, `--g` (Höhe der Knöpfe quer im Spiel, passend zu `topStrip()`) und `--zb` (Zoom des Lexikons).
- **Meldungszeile:** `drawBanner()` bekommt quer mit `slot` den freien Platz in den Streifen und verkleinert die Schrift, bis die Zeile hineinpasst.
- **Touch-Gerät:** `markTouch()` (`input.js`) setzt die CSS-Klasse `touch` (Knöpfe oben rechts über `--b`/`--s` größer) und `FS_PAD` auf 48;
  `minText()` in `render.js` hebt daran die kleinste Schrift von Hinweisen und Sprechblasen auf 13.
- **Reihenfolge:** Kacheln, Gefahrenfelder, Beute, Gegner, Spieler, Geschosse, Partikel, Dunkelheit
  (Verschlechterung „Trübe Linse", Labyrinth und Wackelkontakt, über eine zweite Zeichenfläche als Maske), dann in Bildschirm-Pixeln:
  Hinweis-Kasten, Anzeige, Touch-Flächen.
- **Ereignisse:** `onEvents` macht aus `state.events` Partikel, Wackeln und Meldungen. Partikel gehören nur
  der Darstellung und nutzen `Math.random()`.
- **Schlüssel-Meldung:** `keyHint()` (`render.js`) zeigt sie nur bei den ersten drei Schlüsseln; der Zähler liegt als `cf-keys` im `localStorage`.
- **Meldungen** gibt es in zwei Arten: `say(e, Titel, Farbe, Text)` setzt eine Sprechblase an `e.x`/`e.y`
  (`drawBubbles`, weicht anderen Blasen nach oben aus), `banner(Titel, Text)` stellt eine Zeile für alle in die Warteschlange. `drawBanner`
  bricht nie um und bleibt niedriger als die untere Wand (`TILE * view.scale`); zu Langes wird kleiner geschrieben.
- **Anzeige:** `drawHud` lässt weg, was die Tür verdecken würde (sie kann auch seitlich sitzen, siehe [Raum-Erzeugung](#raum-erzeugung-leveljs)).
- **Themen:** alles in `furniture.js`: Farben in `THEME_GFX`, Möbel in `DRAW`, Zerstörbares in `CRATES`, Wandschmuck in `DECOR`,
  dazu `floor`, `wall` und `rug`. Möbel an der Rückwand (Zeile 1) dürfen auf die Wand ragen und bekommen Zubehör (Dunstabzug,
  Spiegel, Werkzeugtafel). Sie stehen von der Tür nach außen.
  Teppiche liegen nur in großen Räumen ohne eigenen Bodeneffekt (`NO_RUG`).
- **Figuren:** `drawHero` zeichnet eine Figur an beliebiger Stelle; die Auswahl nutzt dieselbe Funktion
  vergrößert.
- **Endbildschirme:** `drawEnd` zeichnet Sieg und Niederlage, `drawEndButton` den grünen Knopf darunter. Was dort steht, gibt `main.js`
  als `ui.over` vor: `{ ready }` (Eingabe schon frei?) oder `{ wait: 'Text' }`.
  Beim Game Over läuft vorher `drawIris` (`IRIS_MS`): `main.js` legt `overAt` ans Ende der Blende und gibt die Restzeit als `ui.over.iris` und die zuletzt Stehenden als
  `ui.over.at` mit. Die Musik `over` läuft von Anfang an; ändert sich ihr Tempo, die Zeiten in `drawIris` anpassen.

#### Boden und Wände

`drawTiles` malt Boden und Wände einmal je Raum in eine eigene Leinwand (`groundFor()`, in der aktuellen Vergrößerung) und legt danach
nur noch dieses Bild hin.

- **Neu gemalt** wird bei neuem `tiles`-Feld, anderem Thema, Raumtyp oder Maßstab; Türen, Lava und Kisten kommen
  weiter jedes Bild darüber. Wer Felder während eines Raums ändert, muss ein neues `tiles`-Feld setzen (wie beim Öffnen der Türen) oder
  darf nur Kisten zu Boden machen.
- **Wie viele:** Das Spiel hält eine solche Leinwand, der Lexikon-Renderer (`offscreen`) bis zu 48 (`GROUND_KEEP`), je Raum eine (die zuletzt
  gezeigten). Die Grenze muss über der Zahl sichtbarer Szenen liegen (Möbel: 21), sonst verdrängen sie sich gegenseitig.
- **Freigeben:** Beim Spielstart (lokal, als Host oder als Mitspieler) gibt `lexikon.forget()` alle gemerkten Böden frei; beim bloßen
  Schließen bleiben sie, damit ein zweiter Blick ins Lexikon nicht ruckelt. Die Waffenvorschauen des Händlers samt ihren Böden gehen,
  sobald man den Laden verlässt. Die Ablage des Spiels (ein Raum) gehört zu einem anderen Renderer und bleibt.
- **Gemessen** (1920×1080, doppelte Pixeldichte): Ohne Ablage malte das Lexikon in jedem Bild jede sichtbare Szene Feld für Feld neu,
  das kostete auf der Monster-Seite 11 % eines Kerns, mit Ablage 4 %. Mit einer Grenze von 16 lagen „Räume“ und „Möbel“ bei 28 und 27 %,
  mit 48 bei 14 und 7 %. Dieselbe Ablage hat der Zeichner der Waffenvorschau im Händler-Schild: 0,29 → 0,06 ms je Bild.
- **Messen:** `shots/stress.html` (nicht im Repo) lässt vier Bots mit Konfetti gegen viele schießende Gegner spielen und misst Logik und Zeichnen je Bild.

#### Auswahl

- `drawLobby` merkt sich die anklickbaren Flächen, `lobbyHit(x, y)` liefert die getroffene.
- **Vergrößerung:** Im großen Fenster wird die Auswahl mit `lobbyZ` (= `view.big`) vergrößert (höchstens 1,75-fach; am Handy also nie):
  gezeichnet wird in den Maßen `view.w / lobbyZ`, die Flächen stehen ebenso darin, `lobbyHit` und `lobbySpot` rechnen um. Übrige Höhe teilt
  `drawLobby` oben und unten gleich auf; dafür misst es die Höhe des Inhalts (`lobbyH`) und nimmt sie im nächsten Bild.
- **Fadenkreuz:** `crosshair.js` baut zehn SVG-Bilder und setzt das gewählte als `cursor` des Canvas. Die Auswahl zeichnet `drawLobby`
  aus `ui.aims`; gespeichert wird sie unter `couchfight-fadenkreuz`.
- **Ultra Couch Mode:** Der Schalter (`#couch`) liegt als HTML daneben, den Platz gibt `drawLobby` in `view.couch` vor (in Bildschirmpunkten,
  mit `z` für `transform: scale` am Knopf), `placeCouch` (`main.js`) setzt ihn je Bild.

### C64-Bild (`retro.js`)

`retro.on` schaltet um (`setRetro` in `main.js`: Bild, Musik und die Klasse `retro` für die HTML-Teile). Aus heißt: kein zusätzlicher Aufwand.

- `drawWorld` malt wie immer auf die Leinwand. Nach Boden und Möbeln, nach allem Beweglichen und nach der Dunkelheit nimmt `layers.take()` das Gemalte verkleinert
  als Ebene und leert die Leinwand. `layers.show()` rechnet alle Ebenen in **einem** Shader-Durchlauf auf die Palette um und malt sie vergrößert zurück.
- Nur ein Durchlauf je Bild ist wichtig: Jeder Wechsel zwischen Leinwand und WebGL kostet Zeit, egal wie klein das Bild ist. Mit mehreren fiel das Lexikon auf 15 Bilder
  je Sekunde, und mit einem je Figur im Menü blieb der Browser im Test ohne Bildratengrenze hängen. Darum nimmt `filter()` auch mehrere Ausschnitte auf einmal.
- Das Punktraster hängt an der Weltkoordinate (`gx`, `gy`), sonst flimmert es beim Wandern der Kamera.
- Anzeige und Menüs laufen nicht durch den Shader: `snapper()` legt jede Malfarbe beim Setzen auf die Palette um. `text()` nimmt für helle Schrift stattdessen `ink()`
  (sechs helle Töne als `hsla()`, die `nearest()` durchlässt), fett und mit schwarzem Rand. `scanlines()` läuft vor aller Schrift. Schrift im Raum (Preise, „Abgeprallt!") malt `crisp()` danach.
- Ohne WebGL bleiben die groben Punkte, nur die Palette im Raum fehlt.
- Gemessen (RTX 3070, 1920×1080, doppelte Pixeldichte, ohne Bildratengrenze): rund 580 statt 730 Bilder je Sekunde. Auf einem Handy noch nicht gemessen.

### Musik (`music.js`)

- Die Stücke stehen als Notentext in `TRACKS`, der Aufbau ist am Dateianfang erklärt. Der Test prüft, dass jeder Takt voll ist.
- `musicFor(state)` leitet das Stück allein aus dem Zustand ab. Darum braucht es keine Ereignisse, und Mitspieler
  im Netz hören dasselbe.
- Ohne Spielzustand übergibt `main.js` `'menu'`. `level` läuft in allen Räumen ohne eigenes Stück; `calm` (Raum geschafft, Laden) lässt die Stimmen
  mit `hot: true` weg und spielt das Schlagzeug aus `calm`, ohne das Stück neu zu starten.
- `update(state)` läuft einmal je Bild und plant die Noten der nächsten 0,25 s auf der Uhr des AudioContext voraus,
  so bleibt der Takt auch bei ruckelndem Bild gleichmäßig.
- **Kampfruf:** Wechselt die Musik zu einem Endgegner, spielt `update` erst `FANFARE_STEPS` Schritte von `fanfare`, dann das Stück ab Schritt 0;
  im C64-Klang einen eigenen SID-Spieler für die Fanfare, der nach ihrer Dauer dem des Endgegners weicht. Gemerkt wird der Raum (`fanfareRoom`),
  damit Musik aus und wieder an oder der Wechsel in den C64-Modus sie nicht wiederholt.
- `playStep` nimmt auch einen `OfflineAudioContext`, damit lassen sich Lautheit und Übersteuerung messen.
- Browser erlauben Ton erst nach einer Bedienung, deshalb ruft `main.js` `audio.unlock` bei jedem Tippen und Tastendruck auf.
- Der Knopf `#snd` speichert die Wahl unter `couchfight-musik` im `localStorage`.

### C64-Klang (`sid.js`, `c64.js`)

Eigener, vereinfachter Nachbau des SID ohne fremden Code: drei Stimmen, ADSR, Ringmodulation, ein gemeinsames Filter.
Der Player ändert Klänge wie damals 50-mal je Sekunde (`INSTRUMENTS`: Wellenform- und Tonfolgen, daher die Arpeggios).
Trommel und Bass teilen sich eine Stimme. Die Datei ist zugleich das AudioWorklet (`couch-sid`) und läuft auch in Node,
so lassen sich Audiodateien rechnen.

- `sid.js`: Chip, Player und die drei von Hand gesetzten Stücke `menu`, `washer`, `pillow` (`SID_TRACKS`).
- `c64.js`: setzt alle übrigen aus den Noten in `music.js` neu. `SCORE` legt je Stück Akkordfolge, Bassklang, Begleitmuster und Melodiestimmen fest, `arrange(id, track)`
  liefert die drei Stimmen samt Fassungen für `rage` und `calm`. Neues Stück: auch dort einen Eintrag anlegen, sonst schlägt der Test fehl.
- Abspielen: `playSid` (`music.js`) startet das AudioWorklet und übergibt ihm das fertige Stück. Das Worklet gibt es nur über https und auf localhost; sonst rechnet dieselbe
  Datei in einem ScriptProcessor (rund 2 % Rechenlast). Ist die Seite verdeckt, hält `visibilitychange` den Klang an. Die Wahl steht unter `couchfight-c64` im `localStorage`.

### Vollbild (`input.js`)

Vollbild, Musik, C64-Modus, Einstellungen und Verlassen sind neben dem Lexikon die einzigen HTML-Bedienelemente
(`fs`, `fsready`, `snd`, `c64`, `cfg`, `couch`, `quit`, die Fenster `ask` und `pad` und der Link `git` in `index.html`).

- **Warum HTML:** Browser erlauben Vollbild nur direkt aus einem Klick, Tipp oder Tastendruck heraus (deshalb hört die Taste V hier selbst
  auf `keydown`); Eingaben auf dem Canvas werden aber erst im nächsten Bild ausgewertet, ein gezeichneter Knopf käme zu spät.
- Ins Vollbild geht die ganze Seite, damit der Knopf sichtbar bleibt.
- **C64-Schalter:** `c64` bekommt im Spiel die Klasse `mini` und rückt in die Knopfreihe, `ask64` in der Abfrage macht dasselbe (`flip64` in `main.js`).
- **Esc:** Esc im Vollbild meldet der Browser der Seite nicht als Taste; endet das Vollbild ohne unsere Knöpfe, öffnet `onEsc` deshalb
  die Abfrage vor dem Verlassen (`#ask`, `askLeave` in `main.js`).
- **Bereit-Runde:** Ein zweiter Knopf (`fsready`) liegt in der Bereit-Runde über dem gezeichneten Kasten; seinen Platz gibt `drawReady`
  in `view.fsReady` vor, `main.js` setzt ihn je Bild. Vor einem Spezialraum (`net.ready.room`, gesetzt in `tickGame` nach dem Raum-Ereignis)
  fehlt er; `drawReady` setzt dann die Erklärung des Raums oben in den Kasten und verkleinert die Schrift, bis alles passt. Die Ereignisse
  des Raumwechsels zeigt der Renderer wie beim Spielstart erst, wenn alle bereit sind.
- `safe` (`input.js`) sind die Ränder unter Kamera-Aussparung und runden Ecken (`env(safe-area-inset-*)`, über ein unsichtbares Element gemessen). Was am Rand sitzt,
  rechnet sie ein: Touch-Knöpfe, Steuerkreise, Anzeige, `HUD_TOP`; `drawLobby` verschiebt sich als Ganzes. Prüfen: DevTools-Befehl `Emulation.setSafeAreaInsetsOverride`.
- Gamepad weg: `checkLost()` in `main.js` fragt `pads.missing()` und `pads.back()`; solange `lostAt >= 0` ist, steht das lokale Spiel. `dropLocal()` nimmt den Spieler heraus
  (`away` am Gerät, `gone` im Spielstand), damit `devices[i]` und `players[i]` zusammenpassen.
- `FS_PAD` ist der Platz, den `render.js` oben rechts für einen Knopf frei lässt (im Spiel liegen vier nebeneinander, im Hauptmenü quer bei wenig Höhe vier;
  die Anordnung selbst steht im CSS von `index.html`, beides muss zusammenpassen). Kann der Browser kein Vollbild, bleibt der Knopf
  versteckt und der Musik-Knopf rückt an seine Stelle.

Warum der Code in `input.js` und nicht in einer eigenen Datei `fullscreen.js` liegt, steht unter [Veröffentlichung](#veröffentlichung).

### Einstellungen

Die Einstellungen sind ebenfalls HTML (`#cfg` öffnet `#cfgbox`), damit der Zeiger der Gamepads sie direkt klickt: Er klickt nur
`button` und `a`, deshalb sind die Schalter Knöpfe mit `aria-pressed`. Solange das Fenster offen ist, leitet `menuAct` alle
Menü-Aktionen an `cfgAct` (Esc schließt, hoch/runter wählt, Enter drückt), und `handleActs` richtet keine neuen Gamepads ein.
Die Wahl liegt im `localStorage` (`cf-fps`, „Nah ran“ in `cf-near`); `countFrame` schreibt die FPS nur, wenn sie an ist.

### Lexikon (`lexikon.js`, `lexikon-view.js`)

- **Inhalte:** `PAGES` baut alle Seiten aus `data.js`. Ein neuer Charakter, eine Waffe, eine Verschlechterung oder eine Verbesserung erscheint von
  selbst; von Hand dazu kommen nur Texte für Gegner, Endgegner und Räume (`MONSTER_TEXT`, `BOSS_TEXT`, `ROOM_TEXT`) und
  die Szene einer Fähigkeit (`SKILL_SCENE`). Fehlt etwas davon, schlägt `test/lexikon.test.js` an.
- **Szenen:** Eine Szene ist ein echter Spielzustand `s` mit Kameraausschnitt `cam` (immer 5:3) und `tick()`, das
  `step()` aufruft. `hall()` macht aus einem Raum eine kleine leere Halle, `roomScene()` zeigt einen echten Raum mit Bot.
- **Zeichnen:** Ein zweiter Renderer (`offscreen`) malt alle Szenen nacheinander auf eine unsichtbare Leinwand
  (`drawScene`), die Ansicht kopiert das Bild in die Zeile. Partikel gehören zur Szene (`fx`). Gerechnet wird nur, was
  gerade zu sehen ist, gezeichnet jede Szene in jedem zweiten Bild.
- **Bedienung:** HTML statt Canvas, damit der Browser das Scrollen übernimmt. `input.js` hält Pfeiltasten vom Browser
  fern, deshalb scrollt `lexikon-view.js` damit selbst; Enter drückt den markierten Knopf ohne Zutun.
- **Kategorien:** Eine Seite mit `filters` bekommt Knöpfe über der Liste: Waffen aus `WEAPON_FILTERS`, Fähigkeiten und Level aus ihren
  Abschnitten (`addFilters`). `setFilter` blendet Zeilen und leere Abschnitte nur aus; ausgeblendete Szenen werden nicht gerechnet.

## Veröffentlichung

`.github/workflows/deploy.yml` läuft bei jedem Push auf `main`: `npm test`, dann werden `index.html` und
`src/` als Seite hochgeladen und auf GitHub Pages ausgerollt. Alle Pfade sind relativ, weil das Spiel dort
unter `/CouchFight/` liegt.

Der Code landet auf der Seite in einem Ordner je Commit (`v-<Commit>/src/`), und die Action trägt ihn in
`index.html` ein. Grund: Browser speichern Dateien von GitHub Pages 10 Minuten zwischen. Mit festen Adressen
mischten sie nach einem Push alte und neue Module, und das Spiel startete nicht. Module laden sich gegenseitig
relativ, deshalb genügt die eine Änderung am Einstieg.

Nur `index.html` selbst kann noch aus dem Cache kommen und auf einen älteren Ordner zeigen. Dagegen gibt es zwei
Sicherungen: Die Action liefert die Ordner der letzten 30 Commits mit aus, die alte Startseite läuft also weiter.
Fehlt der Ordner trotzdem, holt `loadFailed()` in `index.html` die Startseite am Cache vorbei und lädt einmal neu;
hilft auch das nicht, erscheint eine Meldung statt einer leeren Seite. Sie nennt die Module, die sich nicht laden
lassen (`findMissing()`) – so fällt auf, wenn ein Werbeblocker eine Datei sperrt.

Ist der Browser zu alt, sagt das eine eigene Meldung (`tooOld` in `index.html`). Geprüft werden die beiden neuesten Dinge, ohne die nichts
geht: die Schreibweise `??=` und `roundRect` der Leinwand (ab Chrome und Edge 99, Firefox 112, Safari 16). Wer im Code etwas Neueres
verwendet, nimmt es dort auf und passt die Versionen im Text an. Das Skript selbst bleibt in altem JavaScript. WebGL gehört nicht dazu:
Nur der C64-Modus nutzt es, und der geht auch ohne.

Die alte Startseite läuft zwar, zeigt aber den alten Stand. Deshalb schreibt die Action `version.txt` mit dem Namen des
neuen Ordners (`v-<Commit>`) daneben. `update.js` (`watchUpdates(idle)`) liest die Datei am Cache vorbei: beim Start, alle
5 Minuten und wenn der Tab wieder sichtbar wird. Nennt sie einen anderen Ordner als den, aus dem der eigene Code kommt
(`import.meta.url`), lädt die Seite neu, sobald `idle()` gilt: Hauptmenü, kein Dialog offen. Eine laufende Runde wird also nie
unterbrochen. Je neuer Version gibt es nur einen Versuch (`sessionStorage`), damit keine Schleife entsteht, falls der Cache
trotzdem die alte Startseite liefert. Lokal gibt es keinen `v-`-Ordner, dort tut `update.js` nichts.

Der Vollbild-Code lag früher in `fullscreen.js`. In Firefox mobil sperrte die Erweiterung uBlock Origin diese Datei
(`NS_ERROR_ABORT` in der Konsole), und das Spiel blieb leer. Die Regel steht in der uBlock-Liste „Badware risks"
(`filters/badware.txt`) und lautet `||github.io/*/fullscreen.js`: Sie trifft jede Seite auf GitHub Pages mit einer
Datei dieses Namens. Neue Module deshalb nicht nach Werbung, Tracking oder Vollbild benennen und im Zweifel die Liste
nach `github.io` durchsuchen.

## Tests

`npm test` läuft ohne Browser und ohne Relay (`node --test`; die Dateien stehen einzeln in `package.json`, eine neue Testdatei dort eintragen).
Welche Datei was prüft, steht unter [Dateien](#dateien). Geprüft wird unter anderem: Reproduzierbarkeit, JSON-Kopie,
Bot-Läufe über viele Seeds ohne Absturz, jedes Thema und jeder Endgegner genau einmal je Lauf, Tür und Raumwechsel, Verschlechterung kaufen/verkaufen,
Startwerte der Charaktere, jede Waffe schießt und die Reichweiten sind gestaffelt, Durchschuss, Preise.
`test/net.test.js` prüft den Mehrspieler ohne Relay (siehe MULTIPLAYER.md).

Die Darstellung hat keine automatischen Tests. Sie wird per Screenshot im Demo-Modus geprüft
(siehe CLAUDE.md).

## Werkzeuge: GitHub-Wiki (`tools/wiki/`)

Das GitHub-Wiki entsteht aus dem Lexikon: `tools/wiki/build.mjs` liest `PAGES` aus `src/client/lexikon.js` und schreibt acht Wiki-Seiten
(die Liste `WIKI`: je Lexikon-Seite eine, nur „Level“ ist auf Ebenen, Räume und Möbel verteilt), dazu `Home.md`, `_Sidebar.md` und `_Footer.md`.
Jeder Abschnitt mit mehr als drei Einträgen bekommt eine Schnellwahl; die Sprungmarken bildet `anchors()` so, wie GitHub sie aus den Überschriften macht. Texte im Wiki also nicht von Hand ändern, sondern im Lexikon, und dann neu erzeugen.

```
node tools/wiki/build.mjs [Zielordner] [--gifs] [--only=waffen/rocket,…]
```

- **Zielordner** (Vorgabe `wiki`, nicht im Repo) ist ein Klon von `https://github.com/Ralf1108/CouchFight.wiki.git`. Veröffentlicht wird
  durch Commit und Push in diesem Klon.
- **`--gifs`** nimmt zu jedem Eintrag die Spielszene neu auf (`bilder/<Seite>/<Eintrag>.gif`). Das braucht den Dev-Server (`npm start`),
  Edge und `ffmpeg`: `build.mjs` startet Edge headless, öffnet `frames.html` über das DevTools-Protokoll, lässt dort die Szene Bild für Bild
  rechnen (derselbe `offscreen`-Renderer wie im Lexikon) und setzt die Bilder mit `ffmpeg` zusammen. Ohne `--gifs` werden nur die Texte neu geschrieben.
- **`--only`** beschränkt die Aufnahme auf einzelne Einträge (`Seite/Kennung`).
- Ein GIF ist 300×180 groß und zeigt 4 s mit 15 Bildern je Sekunde; die Einträge der Lexikon-Seite „Level“ (Ebenen, Räume, Möbel) bekommen kleinere (260×156, 10 Bilder je Sekunde), sonst werden die Seiten zu schwer.
- Im Wiki steht das Bild über dem Text statt in einer Tabelle daneben, sonst quetscht GitHub am Handy den Text.

## Inhalte ergänzen

Danach jeweils SPEC.md nachziehen und einen Test ergänzen, wenn neue Logik dazukam. Ändert sich die Reihenfolge der Listen in `data.js`
oder das Datenformat des Mehrspielers, `NET_VERSION` in `src/net/codec.js` hochzählen (siehe CLAUDE.md).

- **Waffe:** Eintrag in `WEAPONS`, dazu eine Kategorie fürs Lexikon (`MELEE` in `data.js`, sonst `STRAIGHT`, `SPREAD` oder `TRICK` in `lexikon.js`). Eigene Geschoss-Optik bei Bedarf in `drawBullets`.
  `puddle: true` macht aus dem Geschoss einen liegenden Klecks (`updatePuddle` in `game.js`, gezeichnet am Boden von `drawPuddles`); die Pause steht je Gegner in `e.paintT`.
  Jede Waffe braucht zwei Texte: `desc` (kurz, für die Sprechblase beim Aufheben) und `how` (genaue Beschreibung für
  den Hinweis-Kasten). Die Werte im Kasten rechnen `weaponStats()` und `weaponDps()` (Schaden je Sekunde, ein Test misst ihn im Spiel nach) in `stats.js`.
- **Verschlechterung/Verbesserung:** Eintrag in `ARTIFACTS`/`UPGRADES` mit `mods`, dazu ein Sinnbild in `icons.js` (prüft der Test). Eine neue Wirkung braucht einen
  Schlüssel in `stats.js` und die Stelle in `game.js`, die ihn auswertet. Fürs Lexikon die Szene in `SKILL_SCENE` (`lexikon.js`).
- **Gegner:** Eintrag in `ENEMIES`, Verhalten als Zweig in `updateEnemies`, Aussehen in `drawEnemy`, Text in `MONSTER_TEXT` (`lexikon.js`).
- **Endgegner:** Eintrag in `ENEMIES` (ans Ende), Verhalten in `updateEnemies`, Zeichnung in `drawEnemy`, Stück in `TRACKS`,
  Texte in `BOSS_TEXT` und `BOSS_RAGE`. Für `e.mode` nur Namen aus `MODES` in `codec.js` verwenden (siehe [Gegner](#gegner)).
- **Möbel:** Grundfläche in `FURNITURE` (`data.js`), Aussehen unter derselben Kennung in `DRAW` (`furniture.js`), dann in
  `wall`, `free` oder `bossSet` eines Themas eintragen. Möbel in `wall` sind eine Kachel tief.
- **Möbel mit Wirkung:** Eintrag in `GEAR` (`data.js`), Wirkung in `useGear` (sofort) oder `runGear` (andauernd), Bild in
  `effects.js`, Ton in `USE` (`audio.js`). Das Lexikon baut den Eintrag selbst, `test/gear.test.js` prüft jede Wirkung.
  Möbel mit `like` in `GEAR` übernehmen Wirkung (`game.js`) und Effekt (`effects.js`) eines anderen Möbels.
- **Thema:** Eintrag in `THEMES` (Gegner in drei Stufen, Boss, Möbel), Möbel in `FURNITURE` und `DRAW` (`furniture.js`), Farben in `THEME_GFX`,
  Boden und Wand in `floor()` / `wall()`, Wandschmuck in `DECOR`, Kisten in `CRATES`, Text in `THEME_TEXT` (`lexikon.js`).
- **Spezialraum:** Kennung in `SPECIALS` (`data.js`), Zweig in `generateRoom`, Name und Hinweis in `ROOM_NAME` und
  `ROOM_HINT` (`render.js`), Text in `ROOM_TEXT` (`lexikon.js`).
- **Charakter:** Eintrag in `CHARACTERS` (Herzen, Startwaffe, `mods`, wahlweise `coins` und `keys`), Form in `HERO`/`drawHero`. Das Lexikon zeigt sie von selbst.
- **Schwierigkeit:** Eintrag in `DIFFS` (`data.js`); die Auswahl zeigt ihn von selbst, dazu eine Farbe in `DIFF_COL` (`render.js`).
- **Meldung:** in `onEvents` (`render.js`) `say()` für etwas an einer Stelle, `banner()` für etwas, das alle betrifft (Titel und Text zusammen höchstens etwa 55 Zeichen, sonst wird die Schrift am Handy kleiner).
- **Musikstück:** Eintrag in `TRACKS` (`music.js`) mit der Kennung des Raumtyps oder Endgegners, dazu ein Eintrag in `SCORE` (`c64.js`) für den C64-Klang, sonst schlägt der Test fehl.
- **Fadenkreuz:** Eintrag in `SHAPES` (`crosshair.js`).
