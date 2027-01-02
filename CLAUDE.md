# CouchFight

Browserspiel: Top-Down-Twin-Stick-Roguelite mit Risk/Reward-Beute (Verschlechterungen). Die Spielmechanik orientiert sich
am Genre-Vorbild „Blazing Beaks"; Name, Figuren, Grafik und Level sind eigene (Wohnungs-Thema).

| Datei | Inhalt |
|---|---|
| [SPEC.md](SPEC.md) | Was das Spiel tut: Regeln, Charaktere, Waffen, Verschlechterungen, Gegner, Themen, alle Werte |
| [IMPLEMENTATION.md](IMPLEMENTATION.md) | Wie es gebaut ist: Aufbau, Zustand, Tick-Ablauf, Darstellung, Eingabe, Erweitern |
| [MULTIPLAYER.md](MULTIPLAYER.md) | Mehrspieler online: Relay, Raum, Datenformat, Host und Kopie, Testen |
| [README.md](README.md) | Einstieg für Spieler auf GitHub: Anleitung, Steuerung, Bilder, Verweise ins Wiki |
| [docs/SCREENSHOTS.md](docs/SCREENSHOTS.md) | Wie die README-Bilder entstehen, mit Aufruf je Bild |
| [docs/GRENZEN.md](docs/GRENZEN.md) | Bekannte Grenzen: was noch nicht geht, gemessen oder von Menschen beurteilt ist |
| [Wiki](https://github.com/Ralf1108/CouchFight/wiki) | Das Lexikon als Webseiten mit GIFs, erzeugt von `tools/wiki/build.mjs` (siehe „Wiki“ unten) |

## Arbeitsregeln

- Jede thematische Änderung einzeln committen.
- Nur lokal committen. Gepusht wird ausschließlich, wenn Ralf es ausdrücklich ansagt.
- Nach einem Push die Action im Hintergrund verfolgen (`gh run watch`, `gh` liegt unter `C:\Program Files\GitHub CLI\gh.exe`) und das Ergebnis
  kurz melden, ohne zu blockieren.
- Doku bei jeder Änderung mitziehen: Regeln und Werte in die SPEC, Technik in die IMPLEMENTATION,
  Arbeitsweise hierher, offene Punkte nach docs/GRENZEN.md. Ändert sich etwas Sichtbares, auch README und Screenshots prüfen.
- Das README ist für Spieler geschrieben: kurz, erst spielen, dann nachschlagen. Einzelheiten gehören ins Wiki oder in die SPEC,
  längere Erklärungen im README in aufklappbare Abschnitte (`<details>`).
- Ändern sich Lexikontexte, Werte oder Szenen, das Wiki neu erzeugen (siehe „Wiki“).
- Jede Änderung an der Oberfläche auch in Handygröße prüfen (hoch 390×844 und quer 844×390).
- Keine fremden Inhalte übernehmen (Figuren, Grafik, Namen, Level des Vorbilds) – nur die Mechanik.
- Ändert sich das Datenformat des Mehrspielers oder die Reihenfolge der Listen in `data.js`, `NET_VERSION`
  in `src/net/codec.js` hochzählen (sonst treffen sich unverträgliche Stände im selben Raum).
- `src/net/blindswitchClient/` ist eine Kopie der Bibliothek BlindSwitchClient (`D:\Projects\BlindSwitchClient`). Nicht hier ändern:
  dort ändern, testen, committen und die vier Dateien herüberkopieren.
- Neue Nachrichten im Mehrspieler in die Tabelle in MULTIPLAYER.md eintragen
  und `NET_VERSION` hochzählen.
- `src/sim/` bleibt frei von DOM, `Math.random()` und Uhrzeit; der Zustand bleibt reines JSON
  (Begründung in IMPLEMENTATION.md, Abschnitt „Regeln für die Spiellogik"). `src/net/` bleibt ebenfalls frei von DOM.

## Starten und Testen

```
npm start        # Dev-Server auf http://localhost:5173 (ES-Module laufen nicht über file://)
npm test         # alle Tests in test/ (node --test), kein Browser und kein Relay nötig
```

Kein Build-Schritt, keine Abhängigkeiten. Node wird nur für Dev-Server und Tests gebraucht (Node 26, wie in der Action).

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
| `?maze=1`, `lava`, `ice`, `swarm`, `treasure`, `belt`, `pillow`, `flicker`, `double`, `nest`, `haunt`, `bubble`, `pepper`, `laundry`, `piggy`, `waves`, `dance`, `brawl` | startet das lokale Spiel in diesem Spezialraum (auch mit `demo`, `floor`); mit `start=1` statt `demo` zuerst die Bereit-Runde mit seiner Erklärung |
| `?boss=1` | startet beim Endgegner der Ebene (mit `floor`). Wie `shop` und die Spezialräume nur beim ersten Start nach dem Laden der Seite, danach beginnt „Starten“ normal (außer mit `demo`) |
| `?win=1` | geht (nach `ff`) durch die letzte Tür und zeigt den Siegbildschirm |
| `?over=1` | zeigt mit `demo` (nach `ff`) die Kreisblende und den Game-Over-Bildschirm mit seiner Musik |
| `?diff=schwer` | Schwierigkeit: `leicht`, `mittel`, `schwer`, `unmoeglich` (sonst gilt die gespeicherte) |
| `?near=1` | Bildausschnitt „Nah ran“ an, `0` aus; sonst gilt die gespeicherte Wahl (Vorgabe am Handy an) |
| `?couch=1` | Ultra Couch Mode an, `0` aus; sonst gilt die gespeicherte Wahl |
| `?c64=1` | C64-Modus (Bild und Musik) an, `0` aus; sonst gilt die gespeicherte Wahl |
| `?floor=2` | startet in dieser Ebene (1 bis 9); welches der beiden Themen der Stufe kommt, entscheidet der Seed (Ebene 9 ist immer die Unterwasserwelt) |
| `?theme=garage` | legt Thema und Ebene fest: `living`, `kids` (1), `kitchen`, `garden` (3), `bath`, `attic` (5), `cellar`, `garage` (7), `sea` (9) |
| `?char=brummer` | Charakter im Demo-Modus (`polster`, `flitzi`, `brummer`, `kraemer`, `knopf`, `plumeau`, `schlummi`, `brilli`, `smutje`, `fuchs`, `flora`, `funki`, `viv`, `franz`, `pommes`, `orki`, `klicki`, `noanator`) |
| `?lexikon=waffen` | öffnet das Lexikon auf dieser Seite (`charaktere`, `waffen`, `faehigkeiten`, `monster`, `bosse`, `level`; leer: Übersicht); `&at=rocket` springt zum Eintrag, `&cat=nahkampf` wählt die Kategorie (Waffen: auch `fernkampf`, `geradeaus`, `streuung`, `spezial`; Fähigkeiten: `verbesserungen`, `verschlechterungen`, `fundstuecke`; Level: `ebenen`, `raeume`, `moebel`), `&ff=300` spult die Szenen vor |
| `?start=2` | startet sofort ein lokales Spiel mit so vielen Plätzen, ohne Bot – zeigt die Bereit-Runde. Spieler 1 hat am Handy Touch, sonst Tastatur und Maus |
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

Aufruf, Handygrößen und die Liste aller README-Bilder mit ihren Parametern stehen in [docs/SCREENSHOTS.md](docs/SCREENSHOTS.md).
Kurzfassung: Edge headless bei laufendem Dev-Server, Ergebnis nach `shots/` (Arbeitsordner, nicht im Repo), fertige Bilder nach `docs/screenshots/`.

```
msedge --headless=new --window-size=1280,720 --virtual-time-budget=3000 \
  --screenshot=shots/x.png "http://localhost:5173/?demo=1&seed=9&ff=1000"
```

Für Handygrößen `shots/frame.html?w=390&h=844&u=<url-kodierte Parameter ohne ?>` (Headless-Edge ist mindestens etwa 500 px breit).

### Mehrspieler prüfen

- Lokaler Relay: BlindSwitch aus `D:\Projects\Blindswitch` auf Port 8090 (`http://localhost:8090/healthz`).
  Den nutzt auch Sandbox Wars – einen laufenden Relay nicht beenden.
- Mehrere Fenster mit `?mp=1&room=<eigener Name>` öffnen; mit `&demo=1` spielen Bots, das erste Fenster
  bekommt `&autostart=<Anzahl>`.
- `--screenshot` von Edge wartet nicht auf das Netz. Für Bilder Edge mit `--headless=new
  --remote-debugging-port=9333` starten und die Fenster über das DevTools-Protokoll öffnen und aufnehmen.

### Wiki

- Das GitHub-Wiki (https://github.com/Ralf1108/CouchFight/wiki) ist das Lexikon als Webseiten, mit einem GIF je Eintrag:
  Übersicht und acht Seiten (Charaktere, Waffen, Fähigkeiten, Monster, Endgegner, Ebenen, Räume, Möbel), dazu Seitenleiste und Fußzeile.
- Es wird erzeugt, nicht von Hand geschrieben. Texte und Werte kommen aus `src/client/lexikon.js`:

  ```
  node tools/wiki/build.mjs wiki                        # nur die Texte
  node tools/wiki/build.mjs wiki --gifs                 # auch alle GIFs neu (Dev-Server muss laufen, braucht Edge und ffmpeg)
  node tools/wiki/build.mjs wiki --gifs --only=waffen/rocket,bosse/fishhead
  ```
- `wiki/` ist ein Klon von `https://github.com/Ralf1108/CouchFight.wiki.git` und steht in `.gitignore`. Dort committen und pushen
  (auch das nur auf Ansage).
- Einträge stehen untereinander (Bild, dann Text), nicht in Tabellen nebeneinander: Am Handy schiebt GitHub sonst den Text aus dem Bild.
- Das README zeigt drei GIFs direkt aus dem Wiki (`raw.githubusercontent.com/wiki/…/bilder/charaktere/pommes.gif`, `waffen/rocket.gif`,
  `bosse/fishhead.gif`) und verlinkt die acht Seiten. Werden Seiten oder Bilder umbenannt, das README anpassen.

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

Stehen in [docs/GRENZEN.md](docs/GRENZEN.md): was noch nicht geht, nicht gemessen oder nicht von Menschen beurteilt ist
(Balance, echte Geräte, Mehrspieler zwischen verschiedenen Netzen). Vor Aussagen wie „getestet“ dort nachsehen und die Liste aktuell halten.
