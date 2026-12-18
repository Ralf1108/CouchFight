# CouchFight

Browserspiel: Top-Down-Twin-Stick-Roguelite mit Risk/Reward-Beute (Verschlechterungen). Die Spielmechanik orientiert sich
am Genre-Vorbild „Blazing Beaks"; Name, Figuren, Grafik und Level sind eigene (Wohnungs-Thema).

| Datei | Inhalt |
|---|---|
| [SPEC.md](SPEC.md) | Was das Spiel tut: Regeln, Charaktere, Waffen, Verschlechterungen, Gegner, Themen, alle Werte |
| [IMPLEMENTATION.md](IMPLEMENTATION.md) | Wie es gebaut ist: Aufbau, Zustand, Tick-Ablauf, Darstellung, Eingabe, Erweitern |
| [MULTIPLAYER.md](MULTIPLAYER.md) | Mehrspieler online: Relay, Raum, Datenformat, Host und Kopie, Testen |
| [README.md](README.md) | Einstieg für Besucher auf GitHub, mit Screenshots |

## Arbeitsregeln

- Jede thematische Änderung einzeln committen.
- Nur lokal committen. Gepusht wird ausschließlich, wenn Ralf es ausdrücklich ansagt.
- Nach einem Push die Action im Hintergrund verfolgen (`gh run watch`, `gh` liegt unter `C:\Program Files\GitHub CLI\gh.exe`) und das Ergebnis
  kurz melden, ohne zu blockieren.
- Doku bei jeder Änderung mitziehen: Regeln und Werte in die SPEC, Technik in die IMPLEMENTATION,
  Arbeitsweise hierher. Ändert sich etwas Sichtbares, auch README und Screenshots prüfen.
- Jede Änderung an der Oberfläche auch in Handygröße prüfen (hoch 390×844 und quer 844×390).
- Keine fremden Inhalte übernehmen (Figuren, Grafik, Namen, Level des Vorbilds) – nur die Mechanik.
- Ändert sich das Datenformat des Mehrspielers oder die Reihenfolge der Listen in `data.js`, `NET_VERSION`
  in `src/net/codec.js` hochzählen (sonst treffen sich unverträgliche Stände im selben Raum).
- `src/net/blindswitchClient/` ist eine Kopie der Bibliothek BlindSwitchClient (`D:\Projects\BlindSwitchClient`). Nicht hier ändern:
  dort ändern, testen, committen und die drei Dateien herüberkopieren.
- `src/sim/` bleibt frei von DOM, `Math.random()` und Uhrzeit; der Zustand bleibt reines JSON
  (Begründung in IMPLEMENTATION.md, Abschnitt „Regeln für die Spiellogik"). `src/net/` bleibt ebenfalls frei von DOM.

## Starten und Testen

```
npm start        # Dev-Server auf http://localhost:5173 (ES-Module laufen nicht über file://)
npm test         # Tests von Spiellogik, Mehrspieler, Gamepads und Musik (node --test), kein Browser und kein Relay nötig
```

Kein Build-Schritt, keine Abhängigkeiten. Node wird nur für Dev-Server und Tests gebraucht.

URL-Parameter zum Prüfen:

| Parameter | Wirkung |
|---|---|
| `?seed=7` | fester Seed, gleiche Raumfolge |
| `?demo=1` | ein Bot spielt Spieler 1 |
| `?ff=1500` | spult im Demo-Modus so viele Ticks vor (60 Ticks = 1 s) |
| `?touch=1` | erzwingt die Touch-Bedienung am Desktop |
| `?weapon=rocket` | Startwaffe im lokalen Spiel (Kennungen in `WEAPONS`, `data.js`) |
| `?up=extra,ram` | Verbesserungen zum Start (Kennungen in `UPGRADES`) |
| `?bad=usury,moth` | Verschlechterungen zum Start (Kennungen in `ARTIFACTS`) |
| `?combo=1` | die Kombo (Leuchten, schneller) läuft im lokalen Spiel die ganze Zeit |
| `?shop=1` | startet das lokale Spiel beim Händler, mit 200 Münzen |
| `?maze=1`, `lava`, `ice`, `swarm`, `treasure`, `belt`, `pillow`, `flicker`, `double`, `nest`, `haunt`, `bubble`, `pepper`, `laundry`, `piggy`, `waves`, `dance` | startet das lokale Spiel in diesem Spezialraum (auch mit `demo`, `floor`) |
| `?boss=1` | startet beim Endgegner der Ebene (mit `floor`) |
| `?win=1` | geht (nach `ff`) durch die letzte Tür und zeigt den Siegbildschirm |
| `?diff=schwer` | Schwierigkeit: `leicht`, `mittel`, `schwer`, `unmoeglich` (sonst gilt die gespeicherte) |
| `?couch=1` | Ultra Couch Mode an, `0` aus; sonst gilt die gespeicherte Wahl |
| `?c64=1` | C64-Modus (Bild und Musik) an, `0` aus; sonst gilt die gespeicherte Wahl |
| `?floor=2` | startet in dieser Ebene (1 bis 9); welches der beiden Themen der Stufe kommt, entscheidet der Seed (Ebene 9 ist immer die Unterwasserwelt) |
| `?theme=garage` | legt Thema und Ebene fest: `living`, `kids` (1), `kitchen`, `garden` (3), `bath`, `attic` (5), `cellar`, `garage` (7), `sea` (9) |
| `?char=brummer` | Charakter im Demo-Modus (`polster`, `flitzi`, `brummer`, `kraemer`, `knopf`, `plumeau`, `schlummi`, `brilli`, `smutje`, `fuchs`, `flora`, `funki`, `viv`, `franz`, `pommes`, `orki`, `klicki`) |
| `?lexikon=waffen` | öffnet das Lexikon auf dieser Seite (`charaktere`, `waffen`, `faehigkeiten`, `monster`, `bosse`, `level`; leer: Übersicht); `&at=rocket` springt zum Eintrag, `&cat=nahkampf` wählt die Kategorie (Waffen: auch `fernkampf`, `geradeaus`, `streuung`, `spezial`; Fähigkeiten: `verbesserungen`, `verschlechterungen`, `fundstuecke`; Level: `ebenen`, `raeume`, `moebel`), `&ff=300` spult die Szenen vor |
| `?start=2` | startet sofort ein lokales Spiel mit so vielen Plätzen, ohne Bot – zeigt die Bereit-Runde |
| `?lobby=3` | füllt so viele Plätze der Auswahl vor (nur zum Ansehen) |
| `?mp=1` | geht sofort in den Mehrspieler-Raum |
| `?hier=2` | mit `mp`: so viele Spieler an diesem Browser (Tastatur, dann Gamepads) |
| `?room=test1` | anderer Raumname für den Mehrspieler – bei Tests immer setzen |
| `?relay=ws://…` | andere Relay-Adresse (Vorgabe: lokal `ws://localhost:8090`, sonst Azure) |
| `?direct=0` | Mehrspieler ohne direkte Leitungen (WebRTC), alles über den Relay |
| `?stun=0` | direkte Leitungen ohne öffentliche STUN-Server (nur im selben Netz) |
| `?netinfo=1` | zeigt in der Online-Auswahl je Mitspieler den Weg der Leitung: Zustand, Adresstypen beider Seiten, Laufzeit, Grund für den Rückfall auf den Server |
| `?autostart=2` | der Host startet, sobald so viele Spieler im Raum sind |

### Screenshots

Edge headless, bei laufendem Dev-Server:

```
msedge --headless=new --window-size=1280,720 --virtual-time-budget=3000 \
  --screenshot=shots/x.png "http://localhost:5173/?demo=1&seed=9&ff=1000"
```

- Headless-Edge hat eine Mindestfensterbreite von etwa 500 px. Für Handygrößen `shots/frame.html` benutzen
  (lädt das Spiel in einem iframe fester Größe: `?w=390&h=844&u=<url-kodierte Parameter>`).
- `shots/` ist Arbeitsordner und nicht im Repo. Die Bilder fürs README liegen in `docs/screenshots/`:
  Weil der Seed die Reihenfolge der Themen tauscht, gehört zu jedem Bild `&theme=…` (hier schon eingetragen), sonst wählt der Seed.
  `auswahl` (`?lobby=4`, 1280×660), `lexikon` (`?lexikon=waffen&ff=100`), `faehigkeiten` (`?lexikon=faehigkeiten&cat=verschlechterungen&ff=100`), `wohnzimmer` (`?demo=1&seed=4&theme=living&ff=260`), `kueche` (Testseite `shots/gearlive.html?f=3&k=stove&n=40&seed=9`: benutzt das Möbel `k`),
  `laden` (`?demo=1&seed=1&theme=living&char=kraemer&shop=1`), `bad-boss` (`?demo=1&seed=1&theme=bath&char=brummer&boss=1&ff=278`),
  `labyrinth` (`?demo=1&seed=10&theme=living&maze=1&ff=550`), `lava` (`?demo=1&seed=8&theme=living&lava=1&ff=420`),
  `sieg` (Testseite `shots/end.html`: vier Bots spielen einen Lauf bis zum Sieg, zuletzt `?seed=1&t=90000&help=1` mit `--virtual-time-budget=20000`;
  `help=1` füllt ihre Herzen auf, ohne Hilfe schaffen sie die neun Ebenen nicht; der Seed dafür ändert sich mit der Spiellogik),
  `online` (vier eigene Fenster über den lokalen Relay, `&demo=1`, siehe „Mehrspieler prüfen"; Seed 4, Thema `living`, `char` brummer, flitzi, plumeau, funki, im zweiten Raum im Kampf, Bildreihe im Abstand von 1,5 s, das neunte Bild),
  `meldungen` (dieselbe Runde, kurz nach dem ersten „Raum geschafft!", das dritte Bild), `unmoeglich` (`?demo=1&seed=3&theme=garden&char=brummer&diff=unmoeglich&ff=220`, Wackelkontakt: bei hellem Licht, ab Tick 240 wird es dunkel),
  `lexikon`, `faehigkeiten` und `monster` auch neu aufnehmen, wenn sich Lexikontexte ändern,
  `kinderzimmer` (`?demo=1&seed=4&theme=kids&ff=360`), `dachboden` (`?demo=1&seed=7&theme=attic&ff=250`),
  `garten-boss` und `garage-boss` (`?demo=1&seed=2&theme=garden&boss=1&char=brummer&ff=370`, ebenso `garage`),
  `waschtag` (`?demo=1&seed=6&theme=bath&laundry=1&ff=440`), `schweinejagd` (`?demo=1&seed=6&theme=kids&piggy=1&ff=420`), `gaeste` (`?demo=1&seed=6&theme=garage&char=brummer&waves=1&ff=1520`), `tanzflaeche` (`?demo=1&seed=4&theme=kitchen&dance=1&ff=500`),
  `unterwasser` (`?demo=1&seed=4&theme=sea&ff=260`), `fischkopf` (`?demo=1&seed=2&theme=sea&boss=1&char=brummer&ff=360`),
  `c64` (`?demo=1&seed=4&theme=attic&ff=230&c64=1`, ebenfalls Wackelkontakt, vor Tick 240; headless mit `--use-angle=swiftshader --enable-unsafe-swiftshader`, sonst fehlt WebGL),
  `figuren` (Testseite `shots/heroes.html`, 1280×1200), `monster` (`?lexikon=monster&ff=300`). Alle Spielbilder 1280×720.
  Ändert sich die Spiellogik, verschieben sich diese Zeitpunkte. Der Countdown am Raumanfang ist schon eingerechnet
  (110 Ticks je Kampfraum, 220 in Spezialräumen). Mit `ff` mitten im Countdown steht „2“/„1“ groß im Bild.

### Mehrspieler prüfen

- Lokaler Relay: BlindSwitch aus `D:\Projects\Blindswitch` auf Port 8090 (`http://localhost:8090/healthz`).
  Den nutzt auch Sandbox Wars – einen laufenden Relay nicht beenden.
- Mehrere Fenster mit `?mp=1&room=<eigener Name>` öffnen; mit `&demo=1` spielen Bots, das erste Fenster
  bekommt `&autostart=<Anzahl>`.
- `--screenshot` von Edge wartet nicht auf das Netz. Für Bilder Edge mit `--headless=new
  --remote-debugging-port=9333` starten und die Fenster über das DevTools-Protokoll öffnen und aufnehmen.

### Wiki

- Das GitHub-Wiki (https://github.com/Ralf1108/CouchFight/wiki) ist das Lexikon als Webseiten, mit einem GIF je Eintrag.
  Es wird erzeugt, nicht von Hand geschrieben: `node tools/wiki/build.mjs wiki --gifs` (Dev-Server muss laufen, braucht Edge und ffmpeg;
  `--only=waffen/rocket,…` nimmt nur einzelne GIFs neu auf, ohne `--gifs` nur die Texte).
- `wiki/` ist ein Klon von `https://github.com/Ralf1108/CouchFight.wiki.git` und steht in `.gitignore`. Dort committen und pushen
  (auch das nur auf Ansage). Ändern sich Lexikontexte, Werte oder Szenen, das Wiki neu erzeugen.

## Hosting

- Repo: https://github.com/Ralf1108/CouchFight (Zweig `main`)
- Spiel: https://ralf1108.github.io/CouchFight/
- `.github/workflows/deploy.yml` läuft bei jedem Push auf `main`: erst `npm test`, dann werden `index.html`
  und `src/` nach GitHub Pages veröffentlicht. Dafür muss in den Repo-Einstellungen unter Pages die Quelle
  „GitHub Actions" gewählt sein.
- Das Veröffentlichen ist ein eigener Job mit bis zu drei Versuchen: GitHub findet das frisch hochgeladene Paket manchmal nicht sofort
  („No artifacts named "github-pages" were found"). Ein roter erster Versuch im grünen Lauf ist also harmlos.
- Auf der Seite liegt der Code unter `v-<Commit>/src/` (gegen gemischte Stände im Browser-Cache). Daneben liegt `version.txt`:
  Nennt sie einen neueren Ordner, lädt das Spiel im Hauptmenü von selbst neu (`update.js`). Den Einstieg
  `./src/client/main.js` in `index.html` nicht umbenennen, ohne die Action anzupassen.
- Dateinamen unter `src/` unverfänglich halten (nichts mit Werbung, Tracking, Vollbild): uBlock Origin hat
  `fullscreen.js` gesperrt, und ohne ein Modul startet das ganze Spiel nicht.
- Alle Pfade im Spiel sind relativ, damit es unter `/CouchFight/` läuft. Keine externen Dateien oder Schriften.
  Einzige Ausnahme ist die Besucherzählung (GoatCounter, `index.html`, Konto `ralf1108`): ein eigenes `async`-Skript, von dem nichts im Spiel abhängt.
  Online fragt der Browser außerdem öffentliche STUN-Server (Google, Cloudflare) nach seiner Adresse für die direkten Leitungen; ohne sie geht es über den Relay.

## Bekannte Grenzen

- Gegner haben nur in Labyrinth und Lava eine Wegsuche, sonst nur ein seitliches Ausweichen, wenn sie festhängen.
- Labyrinth und Lava im Handy-Querformat: Der Knopf „Benutzen" liegt über dem rechten Rand, also nahe am Ausgang.
- Die Kamera im Hochformat folgt dem Mittelpunkt aller Spieler; für mehrere Spieler ist das Querformat gedacht.
- Beute kann unter einem Möbelstück landen, wenn ein fliegender Gegner dort stirbt. Münzen, Herzen und
  Schlüssel zieht der Magnet heraus, der Rest ist vom Nachbarfeld aus greifbar.
- Der Übungsraum (erster Raum) hat auf „Unmöglich" 15 Kakteen; der Bot, der nicht ausweicht, stirbt dort meist. Ob er für Einsteiger leicht genug ist, hat noch kein Mensch beurteilt.
- Balancing ist ungetestet durch Menschen. Der Test-Bot scheitert allein meist am ersten Endgegner, er sammelt allerdings
  jede Verschlechterung ein und weicht keinem Geschoss aus. Wie oft goldene und blaue Herzen und das Totem fallen, ist nur mit Bots
  gemessen (mit aufgefüllten Herzen über die damals acht Ebenen: rund 23 normale, 4 goldene, 7 blaue, 1 Totem je Lauf).
- Verbesserungen summieren sich, jede höchstens zweimal (Magnetgürtel einmal). Wie stark das bis Ebene 9 macht, hat noch niemand beurteilt.
- Möbel zum Benutzen: Wirkung und Abgleich sind getestet, Stärke und Nachladezeiten noch nicht von Menschen beurteilt.
- Mehrspieler online: geprüft mit Bots über den lokalen Relay, auch 2 + 2 und 3 + 3 Spieler. Von Hand gespielt hat Ralf über den echten Relay
  und im selben WLAN mit Desktop-Firefox und Android-Firefox: Mit Standard-Einstellungen läuft die Leitung dort über die öffentliche Adresse
  („Internet (direkt)“), erst ohne versteckte Adressen und mit Firefox in der Windows-Firewall freigegeben über das Heimnetz („WLAN (direkt)“).
  Andere Browser, iPhones und Netze zwischen verschiedenen Orten sind noch nicht von Hand geprüft.
  Weitere Grenzen in MULTIPLAYER.md.
- Die vier neueren Themen (Kinderzimmer, Garten, Dachboden, Garage) haben eigene Möbel und Endgegner, aber keinen
  Teppich und je nur eine eigene Gegnerart (Garage keine). Die Unterwasserwelt (Ebene 9) hat eigene Möbel und den Fischkopf, aber keine eigene Gegnerart
  (sie leiht sich die Seifenblase aus dem Garten), und ob sie als Schluss schwer genug ist, hat noch kein Mensch gespielt. Auch die Schwierigkeitsstufen hat noch kein Mensch beurteilt. Stärke der neuen Endgegner, Waffen und Fähigkeiten ist von Menschen noch nicht beurteilt.
- Die Charaktere unterscheiden sich nur in Startwerten, eine eigene Sonderfähigkeit haben sie noch nicht.
- C64-Modus: Tempo nur am PC gemessen, auf echten Handys noch nicht.
- Musik: Lautheit, Takt und Umschalten sind gemessen, der Klang ist noch nicht von einem Menschen beurteilt (auch der Kampfruf vor dem Endgegner nicht).
- Tanzfläche: Zeiten und Tempo der Feuerwand sind nur mit dem Bot geprüft (er kommt mit wenigen Treffern durch, wer stehen bleibt, verliert fast jede Runde ein Herz). Ob das für Menschen zu leicht oder zu schwer ist, ist offen.
- Kleeblätter (Glück ×1,2 je vierblättrigem, ×0,5 beim dreiblättrigen) und die zusätzlichen Räume auf Schwer und Unmöglich sind getestet, aber noch nicht von Menschen beurteilt.
- Leistung: gemessen nur am PC (`shots/stress.html`, nicht im Repo, mit dem DevTools-Protokoll ausgewertet); Boden und Wände liegen je Raum in einer eigenen Leinwand,
  im Spiel, im Lexikon und in der Händler-Vorschau (Zahlen in IMPLEMENTATION.md). Auf echten Handys ist das noch nicht gemessen.
- Gamepads: Einrichtung, Zeiger in den Menüs und Spiel mit zwei nachgebildeten USB-Gamepads geprüft (`navigator.getGamepads` ersetzt), mit echten noch nicht. Schultertasten,
  die ein Gerät nur als Achse meldet, lassen sich nicht belegen.
- Im Browser geprüft wurde nur per Screenshot im Demo-Modus (Edge). Tastatur, Maus, Gamepad und echte
  Touch-Eingabe sind noch nicht von Hand getestet.
