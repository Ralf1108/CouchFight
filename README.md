# CouchFight

**Sofakissen-Helden räumen eine Wohnung auf.** Ein Action-Spiel für den Browser: allein oder mit bis zu vier Leuten,
an einem Gerät, online oder gemischt. Ohne Anmeldung, ohne Installation, am Rechner und am Handy.

### [▶ Jetzt spielen](https://ralf1108.github.io/CouchFight/) &nbsp;·&nbsp; [📖 Wiki: alle Charaktere, Waffen und Gegner](https://github.com/Ralf1108/CouchFight/wiki)

![Kampf im Wohnzimmer](docs/screenshots/wohnzimmer.png)

**Inhalt:** [Worum es geht](#worum-es-geht) · [So geht's los](#so-gehts-los) · [Steuerung](#steuerung) · [Zu mehreren](#zu-mehreren) ·
[Was drin ist](#was-drin-ist) · [Tipps](#tipps) · [Für Entwickler](#für-entwickler)

## Worum es geht

Du kämpfst dich Raum für Raum durch **neun Ebenen**, vom Wohnzimmer bis zur Unterwasserwelt. Am Ende jeder Ebene wartet ein Endgegner.

Der Kniff: Gegner lassen **Verschlechterungen** fallen. Wer eine trägt, hat einen Nachteil – langsamer laufen, weniger Schaden,
eingeschränkte Sicht. Der Trödler im Laden zahlt dafür aber gutes Geld.

- Wer gierig sammelt, kämpft geschwächt bis zum nächsten Laden.
- Wer nichts nimmt, kann sich dort nichts leisten.
- Zu mehreren entscheidet ihr gemeinsam: Der Nachteil gilt für alle, und beim Verkauf bekommt jeder, der gerade lebt, das volle Geld.

| Charakter wählen | Beim Trödler |
|---|---|
| ![Auswahl](docs/screenshots/auswahl.png) | ![Laden](docs/screenshots/laden.png) |

## So geht's los

1. **[Spiel öffnen](https://ralf1108.github.io/CouchFight/).** Du bist sofort dabei: am PC mit Tastatur und Maus, am Handy mit Touch.
   Weitere Spieler treten mit einer Taste am Gamepad bei.
2. **Charakter wählen:** ◄ ► oder A/D, Steuerkreuz, oder auf die Karte tippen.
3. **Schwierigkeit wählen** (▲ ▼ oder antippen): Leicht, Mittel, Schwer oder Unmöglich.
4. **Starten** mit Enter, dem Knopf „Starten (Lokal)“ oder einer Taste am Gamepad.
5. **Alle Gegner im Raum besiegen, dann durch die Tür.** Zu mehreren geht es weiter, sobald alle an der Tür stehen.
   Vor jedem Spezialraum steht seine Erklärung im Bereit-Kasten; weiter geht es, wenn alle bereit sind.
6. **Im Laden** kauft der Trödler deine Verschlechterungen gleich beim Betreten. Vom Erlös kaufst du Waffen, Verbesserungen, Herzen und Schlüssel.
7. **Nach drei Räumen kommt der Endgegner** (auf Schwer nach vier, auf Unmöglich nach fünf), danach die nächste Ebene.
   Nach allen neun Ebenen hast du gewonnen.

Das Schild über der Tür verrät, was dahinter wartet:

| Schwerter | Stern | Münze | Totenkopf |
|---|---|---|---|
| normaler Raum | Spezialraum | Laden | Endgegner |

## Steuerung

| | Laufen | Zielen | Schießen | Sprint | Benutzen |
|---|---|---|---|---|---|
| **Tastatur + Maus** | WASD / Pfeile | Maus | linke Maustaste | Leertaste | E |
| **Gamepad** | linker Stick | rechter Stick | automatisch bei Gegnern, sonst eigene Taste | eigene Taste | eigene Taste |
| **Handy** | linker Daumen | rechter Daumen | automatisch beim Zielen | Knopf „Sprint“ | Knopf „Benutzen“ |

- **Sprint** macht kurz unverwundbar. Der blaue Balken unter deiner Figur zeigt, wie er lädt; funkelt es, kannst du wieder sprinten.
- **Benutzen** hebt Waffen auf, öffnet Truhen und kramt in Sofas und Kisten.
- **Möbel, die leuchten**, gehen von selbst an: einfach eine Sekunde daneben stehen.
- **Esc** oder der Knopf mit der Tür: Pause und zurück ins Hauptmenü.

<details>
<summary><b>Mehr zur Bedienung</b> (Gamepads, Vollbild, Musik, Einstellungen)</summary>

- **Gamepads** sind verschieden belegt. Darum fragt das Spiel beim ersten Tastendruck ab, welche Taste Schießen, Sprint und Benutzen ist,
  und bei einfachen Gamepads auch den Ziel-Stick. Die Belegung gilt, bis du die Seite neu lädst. Vertippt? **Tasten** oben links auf deiner Karte fragt neu ab.
- Sind Gegner da, schießt die Figur am Gamepad von selbst; hältst du die Schuss-Taste, macht sie Pause. Ohne Gegner, etwa beim Händler, schießt sie nur mit der Taste.
- Im Menü bewegen beide Sticks einen Zeiger und jede Taste klickt, so geht es auch ganz ohne Maus.
- **Fadenkreuz:** Unter den Charakteren blätterst du durch zehn Formen. Am Handy siehst du es beim Zielen.
- **Vollbild:** Knopf oben rechts, Taste **V** oder direkt vor dem Start im Bereit-Kasten (nicht auf dem iPhone).
- **Musik:** Der Knopf mit der Note schaltet sie aus und an.
- **C64-Modus:** Der Knopf im Hauptmenü stellt Grafik und Musik auf C64 um und wieder zurück, im Spiel der kleine Knopf „C64“ oben rechts.
- **Einstellungen:** Das Zahnrad im Hauptmenü öffnet sie. „Nah ran“ (am Handy schon an) zeigt den Raum größer, rote Pfeile am Rand
  zeigen dann, wo Gegner außerhalb des Bildes sind. Außerdem lässt sich die Anzeige der Bilder je Sekunde (FPS) einschalten.
- **Countdown:** Jeder Raum mit Gegnern beginnt mit „2, 1, Los geht's!“. Bis dahin stehen alle still, Gegner wie Spieler; du kannst dich nur schon umschauen.
  In Spezialräumen zählt er ab 4. Davor wartet das Spiel, bis jeder seine Bereit-Taste gehalten hat; so liest jeder die Erklärung in Ruhe.
- **Verlassen:** Allein oder zu mehreren an einem Gerät ist **Esc** zugleich die Pause. Online beendet der Host so die Runde für alle:
  Alle landen wieder in der Auswahl desselben Raums und können neu starten. Ein Mitspieler kommt so in die Auswahl des Raums zurück,
  die anderen spielen weiter; dort kann er wieder einsteigen oder mit „Zum Hauptmenü“ den Raum verlassen.
- **Neue Version:** Gibt es auf der Seite eine neuere Fassung, lädt das Spiel im Hauptmenü von selbst neu.

</details>

## Zu mehreren

**An einem Gerät:** Jedes weitere Gamepad tritt in der Auswahl mit einem Tastendruck bei. Bis zu vier Spieler.

**Online:**

1. In der Auswahl auf **Online (Mehrspieler)** klicken (Taste **M**). Es gibt einen gemeinsamen Raum für alle.
2. Wer zuerst da ist, ist der **Host** – erkennbar an der gelben Marke auf seiner Karte.
3. Jeder wählt seinen Charakter und drückt **Bereit**. Dann startet der Host.

Bis zu vier Spieler, beliebig gemischt: jeder an seinem Gerät, zwei hier und zwei dort oder drei und einer.

![Online-Runde mit vier Spielern im Wohnzimmer](docs/screenshots/online.png)

**Was sich zu mehreren ändert:**

- **Münzen für alle:** Wer eine Münze aufhebt, bringt sie jedem Mitspieler, der gerade lebt. Ausgeben kann jeder seine eigenen.
- **Mehr Gegner:** Je weiterer Spieler kommen 35 % mehr (zu viert gut doppelt so viele, mit der Schwierigkeit zusammen höchstens viermal so viele).
- **Stärkere Endgegner:** Je weiterer Spieler haben sie 40 % mehr Leben und schießen zwischendurch auf alle, die sie gerade nicht verfolgen.
- **Meldungen dort, wo etwas passiert:** Sprechblasen stehen direkt bei der Figur, der Truhe oder dem Möbel. Was alle betrifft, steht in einer Zeile ganz unten in der Wand.

<details>
<summary><b>Mehr zum Online-Spiel</b> (Warteliste, Einsteigen, Verbindung)</summary>

- In den Raum passen höchstens sechs Geräte. Sind es mehr als vier Spieler, warten die Letzten, rot markiert. **Aus dem Spiel nehmen** auf deiner Karte macht Platz, dann rückt der Nächste nach.
  Mit **+** stellst du dich wieder an.
- Weitere Gamepads treten auch im Online-Raum mit einem Tastendruck bei.
- Läuft schon eine Runde und ist noch ein Platz frei, kommst du mit **Einsteigen** dazu. Ab dem nächsten Raum spielst du mit und
  bekommst ein paar Verbesserungen und Münzen als Starthilfe.
- Die Schwierigkeit bestimmt online der Host.
- Fällt der Host weg (Tab geschlossen, Verbindung verloren), übernimmt der nächste Spieler, und ihr spielt weiter. Bricht deine Verbindung kurz ab (Funkloch, App gewechselt),
  verbindet sich das Spiel bis zu 60 Sekunden lang von selbst neu, und du spielst mit deinen Sachen weiter.
- Der erste Verbindungsaufbau kann bis zu einer Minute dauern, wenn der Server erst aufwachen muss.
- Seid ihr im selben WLAN, laufen die Daten direkt von Gerät zu Gerät statt über den Server im Internet. Wie, steht in der
  Online-Auswahl unter den Knöpfen: „Verbindung: WLAN (direkt)“, „Internet (direkt)“ oder „Internet (über den Server)“.
  Zeigt sie im selben WLAN nur „Internet“, hilft der Abschnitt zur Fehlersuche in [MULTIPLAYER.md](MULTIPLAYER.md) (Firefox, Firewall).

</details>

## Was drin ist

Alles zum Nachschlagen steht im **[Wiki](https://github.com/Ralf1108/CouchFight/wiki)** – dasselbe Lexikon wie im Hauptmenü des Spiels (Taste **L**),
mit einer kurzen Spielszene zu jedem Eintrag.

| [18 Charaktere](https://github.com/Ralf1108/CouchFight/wiki/Charaktere) | [46 Waffen](https://github.com/Ralf1108/CouchFight/wiki/Waffen) | [9 Endgegner](https://github.com/Ralf1108/CouchFight/wiki/Endgegner) |
|---|---|---|
| [![Mr. Pommes wirft Pommes](https://raw.githubusercontent.com/wiki/Ralf1108/CouchFight/bilder/charaktere/pommes.gif)](https://github.com/Ralf1108/CouchFight/wiki/Charaktere) | [![Silvesterrakete](https://raw.githubusercontent.com/wiki/Ralf1108/CouchFight/bilder/waffen/rocket.gif)](https://github.com/Ralf1108/CouchFight/wiki/Waffen) | [![Fischkopf Flossbert](https://raw.githubusercontent.com/wiki/Ralf1108/CouchFight/bilder/bosse/fishhead.gif)](https://github.com/Ralf1108/CouchFight/wiki/Endgegner) |

| Im Wiki | Was du dort findest |
|---|---|
| [Charaktere](https://github.com/Ralf1108/CouchFight/wiki/Charaktere) | 18 Figuren mit eigenen Startwerten: vom ausgewogenen Polster über die winzige Knöpfchen bis zu Mr. Pommes mit der Riesentüte und Klicki, der Computermäuse wirft |
| [Waffen](https://github.com/Ralf1108/CouchFight/wiki/Waffen) | 46 Waffen mit eigener Reichweite und Schussart: Bumerang, Flammenstrahl, Blitzketten, Minen, kreisende Schlüssel, Kleber, Bratpfanne … |
| [Fähigkeiten](https://github.com/Ralf1108/CouchFight/wiki/Fähigkeiten) | 15 Verbesserungen (fast alle bis zu zweimal), 22 Verschlechterungen und die Fundstücke wie goldene und blaue Herzen oder das Totem |
| [Monster](https://github.com/Ralf1108/CouchFight/wiki/Monster) | 15 Gegnerarten, vom Stachelkaktus über das Staubgespenst bis zum fliehenden Sparschwein |
| [Endgegner](https://github.com/Ralf1108/CouchFight/wiki/Endgegner) | Neun Endgegner, vom Wollmaus-König bis zu Fischkopf Flossbert |
| [Ebenen](https://github.com/Ralf1108/CouchFight/wiki/Ebenen) | Wohnzimmer, Kinderzimmer, Küche, Garten, Badezimmer, Dachboden, Keller, Garage und zum Schluss die Unterwasserwelt |
| [Räume](https://github.com/Ralf1108/CouchFight/wiki/Räume) | 18 Spezialräume: dunkles Labyrinth, Der Boden ist Lava, Rutschpartie, Schatzkammer, Tanzfläche … |
| [Möbel](https://github.com/Ralf1108/CouchFight/wiki/Möbel) | Was leuchtet, geht an, wenn du kurz daneben stehst: Der Herd spuckt Flammen, die Toilette läuft über, der Kühlschrank friert Gegner ein |

### Neun Ebenen, neun Endgegner

Benachbarte Ebenen tauschen von Lauf zu Lauf die Reihenfolge, zum Schluss geht es immer in die Unterwasserwelt.
Jede hat eigene Möbel und einen eigenen Endgegner. Räume werden zufällig erzeugt, jede Runde ist anders.

| Küche | Kinderzimmer | Dachboden |
|---|---|---|
| ![Kampf in der Küche](docs/screenshots/kueche.png) | ![Kinderzimmer](docs/screenshots/kinderzimmer.png) | ![Dachboden](docs/screenshots/dachboden.png) |

| Quietsche-Admiral im Badezimmer | Zwergenkönig Zipfel im Garten | Magnet-Magnus in der Garage |
|---|---|---|
| ![Quietsche-Admiral](docs/screenshots/bad-boss.png) | ![Zwergenkönig Zipfel](docs/screenshots/garten-boss.png) | ![Magnet-Magnus](docs/screenshots/garage-boss.png) |

| Unterwasserwelt | Fischkopf Flossbert |
|---|---|
| ![Unterwasserwelt](docs/screenshots/unterwasser.png) | ![Fischkopf Flossbert](docs/screenshots/fischkopf.png) |

### Achtzehn Spezialräume

Labyrinth, Der Boden ist Lava, Rutschpartie, Mottenalarm, Schatzkammer, Fließband, Kissenschlacht, Handgemenge
(jeder nur mit einer Nahkampfwaffe), Wackelkontakt, Doppelgänger,
Mottennester, Geisterstunde, Schaumparty, Pfefferregen, Waschtag, Schweinejagd, Ungebetene Gäste, die in Wellen von allen Seiten kommen,
und die Tanzfläche ohne Gegner: aufs richtige Farbfeld laufen und über Feuerwände sprinten.

| Im Labyrinth | Der Boden ist Lava | Tanzfläche: „Nur Grün ist sicher!“ |
|---|---|---|
| ![Labyrinth](docs/screenshots/labyrinth.png) | ![Lava](docs/screenshots/lava.png) | ![Tanzfläche](docs/screenshots/tanzflaeche.png) |

| Waschtag | Schweinejagd | Ungebetene Gäste |
|---|---|---|
| ![Waschtag](docs/screenshots/waschtag.png) | ![Schweinejagd](docs/screenshots/schweinejagd.png) | ![Ungebetene Gäste](docs/screenshots/gaeste.png) |

### Achtzehn Charaktere

![Alle achtzehn Charaktere](docs/screenshots/figuren.png)

### Für jeden das passende Tempo

- **Sanfter Einstieg:** Im ersten Raum bleiben alle Gegner stehen und schießen nur langsam, zum Reinkommen.
- **Vier Schwierigkeiten** von Leicht bis Unmöglich: bis zu dreimal so viele Gegner, härtere Treffer und bis zu fünf Räume je Ebene. Die Beute bleibt gleich.
- **Ultra Couch Mode:** Auf Wunsch sind alle Gegner halb so schnell und ihre Schüsse 30 % langsamer, für gemütliche Runden ohne schnelle Reaktionen.

| Meldungen direkt am Ort | Garten auf „Unmöglich“ |
|---|---|
| ![Sprechblasen im Raum und Meldungszeile](docs/screenshots/meldungen.png) | ![Sehr viele Gegner im Garten](docs/screenshots/unmoeglich.png) |

### Und sonst

- **Jeder Laden ist anders:** links sechs zufällige Waffen, in der Mitte sechs zufällige Verbesserungen, rechts Herzen und ein Schlüssel.
  Jede Waffe trägt ihr Schussbild, jede Verbesserung ein Sinnbild; im Schild läuft eine kleine Vorschau.
- **Münzen werden edler:** Kupfer, Silber, Gold und Rubin, je zwei Ebenen eine Sorte, die mehr zählt.
- **Truhen** mit Glück oder Pech, **Kleeblätter** für mehr oder weniger Beute.
- **Kombo:** Unten links zählt jeder Spieler seine besiegten Gegner; zehn in zwei Sekunden lassen dich golden leuchten und schneller laufen.
- **Eigene Musik** für Hauptmenü, normale Räume, jeden Spezialraum, jeden Endgegner und das Game Over, live im Browser erzeugt; vor jedem Endgegner ein Kampfruf mit Tuba und Pauken.
- **C64-Modus** auf Knopfdruck: grobe Bildpunkte in den 16 Farben des C64, dazu jedes Musikstück in einer eigenen C64-Fassung.
- **Lexikon** im Hauptmenü: alles aus dem Wiki direkt im Spiel, nach Kategorien filterbar.
- Am Ende wartet der **Siegbildschirm** mit Statistik.

![Fischkopf Flossbert im C64-Modus](docs/screenshots/c64.png)

| Lexikon: alle Waffen | Lexikon: alle Gegner |
|---|---|
| ![Lexikon mit allen Waffen](docs/screenshots/lexikon.png) | ![Lexikon mit allen Gegnern](docs/screenshots/monster.png) |

| Fähigkeiten mit ihren Sinnbildern | Geschafft! |
|---|---|
| ![Lexikon mit den Verschlechterungen](docs/screenshots/faehigkeiten.png) | ![Siegbildschirm](docs/screenshots/sieg.png) |

## Tipps

- **Erst nachschlagen:** Im Lexikon (Taste **L**) oder im [Wiki](https://github.com/Ralf1108/CouchFight/wiki) siehst du vorab, was jede Waffe, jede Verschlechterung und jeder Gegner tut.
- **Sprint durch Kugeln:** Er macht kurz unverwundbar – damit kommst du durch Kugelkränze.
- **Kasten lesen:** Steht ein Kasten über einem Gegenstand, steht dort, was eine Verschlechterung kostet und was sie bringt.
- **Schnell bei den Münzen sein:** Sie verschwinden nach 7 Sekunden, vorher blinken sie. Alles andere bleibt liegen.
- **Schlüssel lohnen sich:** Sie öffnen Truhen. Münzen sind stets dabei, meist auch eine Waffe oder Verbesserung. Fliegen Knallmotten heraus, hast du eine gute Sekunde zum Weglaufen.
- **Waffe wechseln:** Eine Waffe am Boden nimmst du erst, wenn du darauf stehst und „Benutzen“ drückst.
- **Auf die Reichweite achten:** Sie entscheidet, wie nah du ran musst. Der Glutpuster trifft nur aus nächster Nähe.
- **Kombo:** Besiegst du 10 Gegner in 2 Sekunden, leuchtest du golden und läufst 5 Sekunden lang schneller.
- **Kleeblätter:** Der Vierblättrige Klee bringt dir mehr und bessere Beute von allem, was du besiegst oder öffnest; der dreiblättrige halbiert sie fürs ganze Team.
- **Seltene Funde:** Das goldene Herz heilt drei Herzen auf einmal (der Überschuss wird blau). Blaue Herzen fangen je einen Treffer ab, und ein gelbes Totem belebt dich einmal wieder.

## Für Entwickler

Es gibt keinen Build-Schritt und keine Abhängigkeiten. Node wird nur für den kleinen Entwicklungs-Server und die Tests gebraucht.
Das ganze Spiel lädt beim ersten Besuch rund 250 KB (gzip, ohne Bild-, Ton- oder Schriftdateien – Grafik und Musik erzeugt der Code selbst).

```
npm start     # http://localhost:5173
npm test      # alle Tests, ohne Browser
```

Praktisch zum Ausprobieren: `?theme=garden` startet im Garten (`living`, `kids`, `kitchen`, `garden`, `bath`, `attic`, `cellar`, `garage`, `sea`),
`?boss=1` dazu beim Endgegner, `?maze=1`, `?lava=1`, `?ice=1` usw. in einem Spezialraum, `?diff=schwer` wählt die Schwierigkeit,
`?demo=1` lässt einen Bot spielen, `?seed=7` erzeugt immer dieselben Räume. Alle Parameter stehen in [CLAUDE.md](CLAUDE.md).

| Datei | Inhalt |
|---|---|
| [SPEC.md](SPEC.md) | Spielregeln, alle Waffen, Verschlechterungen, Gegner und Werte |
| [IMPLEMENTATION.md](IMPLEMENTATION.md) | Aufbau des Codes und wie man Inhalte ergänzt |
| [MULTIPLAYER.md](MULTIPLAYER.md) | Wie der Mehrspieler online funktioniert |
| [CLAUDE.md](CLAUDE.md) | Arbeitsregeln für die Entwicklung mit Claude Code |

Die Spiellogik ist von der Darstellung getrennt und rechnet reproduzierbar. Im Mehrspieler rechnet der Host
das Spiel; die Geräte finden sich über das Relay [BlindSwitch](https://github.com/Ralf1108/Blindswitch) und verbinden sich dann
möglichst direkt (WebRTC), sonst bleibt es beim Relay.

Das Wiki wird aus dem Lexikon des Spiels erzeugt (`node tools/wiki/build.mjs wiki --gifs`), nicht von Hand geschrieben.

## Hinweise

Die Risiko-Mechanik mit den Verschlechterungen ist vom Spiel [„Blazing Beaks“](https://www.gog.com/en/game/blazing_beaks) inspiriert. Charaktere, Grafik, Namen und
Räume sind eigene. Lizenz: [MIT](LICENSE).

Die Seite zählt Besuche anonym und ohne Cookies mit [GoatCounter](https://www.goatcounter.com). Das Spiel selbst lädt nichts von fremden Servern und
läuft auch, wenn ein Werbeblocker den Zähler sperrt.
