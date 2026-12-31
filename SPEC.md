# CouchFight – Spezifikation

Stand: Version 1.0. Diese Datei beschreibt, was das Spiel tut: Regeln, Inhalte und Werte. Die Technik
steht in [IMPLEMENTATION.md](IMPLEMENTATION.md), der Netz-Mehrspieler in [MULTIPLAYER.md](MULTIPLAYER.md), die Arbeitsweise in
[CLAUDE.md](CLAUDE.md). Alle Zahlen liegen in `src/sim/data.js` oder oben in `src/sim/game.js`; weicht diese Datei davon ab, gilt der Code.

Maße: Ein Raum ist 480 × 272 Einheiten groß (30 × 17 Kacheln zu je 16 Einheiten). Die Spiellogik rechnet in Ticks, 60 Ticks sind eine Sekunde.

## Inhalt

| Grundlagen | Spieler und Ausrüstung | Welt | Drumherum |
|---|---|---|---|
| [Idee](#idee) | [Spieler](#spieler) | [Gegner](#gegner) | [Mehrspieler online](#mehrspieler-online) |
| [Ablauf](#ablauf) | [Steuerung](#steuerung) | [Endgegner](#endgegner) | [Anzeige](#anzeige) |
| [Schwierigkeit](#schwierigkeit) | [Charaktere](#charaktere) | [Themen](#themen) | [Lexikon](#lexikon) |
| [Ultra Couch Mode](#ultra-couch-mode) | [Waffen](#waffen) | [Räume](#räume) | [C64-Modus](#c64-modus) |
| | [Verschlechterungen](#verschlechterungen) | [Möbel mit Wirkung](#möbel-mit-wirkung) | [Musik](#musik) |
| | [Verbesserungen](#verbesserungen) | [Spezialräume](#spezialräume) | [Endbildschirm](#endbildschirm) |
| | [Beute](#beute) | | [Noch nicht enthalten](#noch-nicht-enthalten) |
| | [Laden](#laden) | | |

## Idee

Ein Raum voller Gegner, von oben gesehen. Man läuft mit einem Stick und zielt mit dem anderen. Sind alle
Gegner besiegt, öffnet sich die Tür zum nächsten Raum.

Der Kern ist ein Tauschgeschäft: Gegner lassen **Verschlechterungen** fallen. Eine Verschlechterung bringt nur einen Nachteil,
solange man sie trägt. Der Trödler im Laden zahlt dafür aber viel Geld. Wer gierig sammelt, kämpft
geschwächt bis zum nächsten Laden – wer nichts nimmt, kann sich dort nichts leisten.

Vorbild für diese Mechanik ist „Blazing Beaks“. Übernommen ist nur das Prinzip; Thema, Charaktere, Namen,
Grafik und Räume sind eigene: Sofakissen-Helden räumen eine Wohnung auf.

## Ablauf

Ein Lauf führt durch neun Ebenen. Es gibt keinen dauerhaften Fortschritt.

### 1. Auswahl

- **Erster Spieler:** Beim Laden ist schon ein Spieler da: am PC mit Tastatur und Maus, am Handy oder Tablet (Touch, keine Maus) mit Touch.
  Am Handy zeigt die Auswahl nur diese eine, größere Karte; die vier Plätze erscheinen, sobald ein Gamepad angeschlossen ist.
- **Weitere Spieler:** Weitere Eingabegeräte treten mit einem Tastendruck bei, bis zu vier Spieler. Jeder Platz ist eine
  Karte mit dem gewählten Charakter. Ein Gamepad wird beim ersten Tastendruck eingerichtet (siehe [Steuerung](#steuerung)).
- **Charakter wechseln:** A/D oder Pfeiltasten, Steuerkreuz oder Stick am Gamepad, Tippen/Klicken auf die linke oder rechte Kartenhälfte.
  Jeden Charakter gibt es nur einmal: Beim Blättern werden vergebene übersprungen.
- **Start:** Enter, eine Taste am Gamepad oder der Knopf „Starten (Lokal)“.
- **Herausnehmen:** Zu mehreren nimmt „Aus dem Spiel nehmen“ unten rechts auf der Karte einen Spieler wieder heraus (auf kleinen Karten
  „Raus“; beim Touch-Spieler fehlt der Knopf, am Handy spielt ohnehin nur einer).
- **Unter den Karten:** Fadenkreuz (siehe [Steuerung](#steuerung)), [Ultra Couch Mode](#ultra-couch-mode) und [Schwierigkeit](#schwierigkeit).
- **Knöpfe:** Sie haben feste Farben: „Starten (Lokal)“ grün, „Online (Mehrspieler)“ blau, Lexikon orange. „Online (Mehrspieler)“ und
  Lexikon stehen nebeneinander, darunter in der Mitte groß „Starten (Lokal)“. Bei wenig Höhe (Handy quer) stehen alle drei in einer Reihe,
  „Starten“ in der Mitte und etwas breiter.
- **Größe:** Im großen Browserfenster und am Tablet wächst die ganze Auswahl mit (bis 1,75-fach), übriger Platz verteilt sich gleich oben und unten.

### 2. Ebene

Eine Ebene besteht aus drei Räumen und dem Endgegner, auf „Schwer“ aus vier, auf „Unmöglich“ aus fünf Räumen.

- Einer der Räume ist ein **Spezialraum** (siehe [Spezialräume](#spezialräume)), ab Ebene 2 mit 50 % Chance auch zwei; die übrigen sind normale Kampfräume.
- Der Laden liegt zufällig nach einem der Räume, genau einmal je Ebene, und zählt nicht als Raum.
- Der allererste Raum eines Laufs ist immer der Übungsraum (siehe [Gegner](#gegner)), nie ein Spezialraum oder der Laden.

### 3. Raum

**Countdown.** Kampfräume und Endgegner beginnen mit einem Countdown: groß „2“, „1“ (je 55 Ticks, knapp eine Sekunde, mit Piepton), dann
kurz „Los geht's!“. Spezialräume (auch Labyrinth, Lava, Schatzkammer und Tanzfläche) zählen ab „4“, und unter der Zahl steht ein Kasten
„Spezialraum: …“ mit der Erklärung aus dem Lexikon. Der Laden hat keinen Countdown.

- So lange warten Gegner und Zeitgeber. Die Spieler stehen still (kein Laufen, kein Sprint, kein Schießen, nichts benutzen) und können
  nur zielen, also sich umschauen.
- **Vor jedem Spezialraum** steht das Spiel still, bis jeder wie beim Spielstart „Bereit“ bestätigt hat (Finger aufs Display, Leertaste,
  Maus oder Gamepad-Taste gedrückt halten; erst loslassen zählt nicht mit, wer gerade feuert, muss also neu drücken). Die Erklärung des
  Raums steht dabei oben im Bereit-Fenster, damit man sie in Ruhe lesen kann; erst danach beginnt der Countdown. Das gilt lokal und online
  (der Host wartet auf alle). Im Demo-Modus spielt der Bot durch. Der Laden hat keine Bereit-Runde.
- Am Spielstart nennt der Bereit-Kasten keinen Spezialraum: Die der Ebene kommen erst später, und der Startraum soll nicht wie einer aussehen.
- Online zählen die Mitspieler mit (Ereignis `count`).

**Gegner erscheinen** mit knapp einer Sekunde Vorwarnung (roter Kreis). Damit man sich orientieren kann, halten sie Abstand:

| Fall | Mindestabstand |
|---|---|
| beim Betreten eines Raums | 150 Einheiten (gut 9 Kacheln) vom Startplatz |
| Nachschub im Mottenalarm | 130 Einheiten von jedem Spieler |
| Wellen bei „Ungebetene Gäste“ | 130 Einheiten von jedem Spieler, wenn nötig 78 |
| Gegner der Schatzkammer | 110 Einheiten von jedem Spieler |
| Labyrinth | 13 Kacheln Weg vom Start |
| Lava | nicht auf den beiden Inselspalten am Start |

**Tür.** Sie sitzt in der oberen Wand, zufällig links, in der Mitte oder rechts, und öffnet sich, wenn kein Gegner mehr lebt
(Ausnahmen: siehe [Spezialräume](#spezialräume)). Das Schild auf der Tür zeigt schon vorher, was dahinter liegt:

| Schild | Farbe | Dahinter |
|---|---|---|
| gekreuzte Schwerter | blau | normaler Kampfraum |
| Stern | lila | Spezialraum |
| Münze | gelb | Händler |
| Totenkopf | rot | Endgegner |
| Pokal | grün | der Sieg (nach dem letzten Endgegner) |

**Weitergehen.** Weiter geht es erst, wenn alle lebenden Spieler an der Tür stehen. Dazu zählt nicht nur die Öffnung, sondern ein Feld davor:
bis 2,5 Kacheln (40 Einheiten) von der Wand weg und eine Kachel über jede Seite der Öffnung hinaus. Bis dahin zeigt ein
Hinweis an der Tür, wie viele schon da sind („1/3 an der Tür“). Gefallene müssen nicht hin und kommen mit.
Liegen gebliebene Beute verfällt.

### 4. Nächste Ebene

Nach dem Endgegner beginnt die nächste Ebene mit dem nächsten **Thema** (siehe [Themen](#themen)). Gegner haben je
Ebene 17,5 % mehr Leben (bezogen auf Ebene 1), und in jedem Kampfraum steht je Ebene ein Gegner mehr.

### 5. Ende

Sind alle Spieler ausgeknockt, ist die Runde vorbei. Wer den Endgegner der neunten Ebene besiegt und
durch die Tür geht, hat gewonnen. Beides zeigt den [Endbildschirm](#endbildschirm), danach geht es zurück zum Hauptmenü.

## Schwierigkeit

Die Schwierigkeit steht in der Auswahl unter dem Fadenkreuz und wird per Klick, Tippen oder Pfeiltasten/Steuerkreuz hoch und runter gewählt.
Vorgabe ist Leicht; der Browser merkt sich die Wahl. Unter den vier Knöpfen steht, was die gewählte Stufe ändert. Sie gilt für den ganzen
Lauf und steht im Endbildschirm.

| Stufe | Gegner je Raum | Herzen je Treffer | Leben der Endgegner | Räume je Ebene |
|---|---|---|---|---|
| Leicht | × 1 | 1 | × 1 | 3 |
| Mittel | × 1,5 | 1 | × 1,25 | 3 |
| Schwer | × 2 | 2 | × 1,5 | 4 |
| Unmöglich | × 3 | 3 | × 2 | 5 |

Einzelheiten:

- Die zusätzlichen Räume sind normale Kampfräume; der Laden bleibt einmal je Ebene.
- Die Belohnung bleibt auf jeder Stufe gleich: Nur so viele Gegner wie auf Leicht lassen etwas fallen, die zusätzlichen nie.
- Je Raum bleibt es bei einem Endgegner.
- Beim Raum „Ungebetene Gäste“ wächst jede Welle, nicht ihre Zahl.
- In Labyrinth, Lava und Mottenalarm kommt auch der Nachschub entsprechend schneller, und es dürfen mehr gleichzeitig leben.
  In Labyrinth und Lava kommt nichts nach, solange diese Obergrenze erreicht ist.
- Feststehende Gegner (Mottennester, Pfefferstreuer) wachsen nur halb so stark an.
- Doppelgänger gibt es ab Schwer zwei und auf Unmöglich drei je Spieler.
- Lava kostet immer ein Herz, ebenso das Feuer der Tanzfläche.

### Mehr Spieler, mehr Gegner

Je weiterer Spieler kommen in Kampf- und Spezialräumen 35 % mehr Gegner dazu (zu zweit × 1,35, zu viert × 2,05),
auf jeder Stufe zusätzlich zu ihrem Vielfachen. Zusammen sind es höchstens viermal so viele wie allein auf Leicht, aber nie weniger als die Stufe allein
(Unmöglich zu viert also × 4 statt × 3). Wie bei der Schwierigkeit lassen die zusätzlichen nichts fallen. Doppelgänger (ohnehin einer je Spieler)
und die Räume, die schon nach Spielern zählen (Schatzkammer, Ungebetene Gäste, Mottenalarm, Nachschub in Labyrinth und Lava), bleiben davon unberührt.

### Endgegner zu mehreren

Je weiterer Spieler hat der Endgegner 40 % mehr Leben (zu zweit × 1,4, zu viert × 2,2), zusätzlich zur Schwierigkeit;
wer das Spiel verlassen hat, zählt nicht. Dazu kommt ein Nebenangriff: Alle 2 Sekunden (120 Ticks, unter halbem Leben alle 85) schießt er auf jeden
lebenden Spieler, den er gerade nicht verfolgt, einen Fächer aus drei Kugeln (Tempo 1,35). Allein ändert sich nichts. Mit Bots gemessen
(Herzen aufgefüllt): Zu viert ist der Endgegner in gut der halben Zeit besiegt (Ebene 9: 39 statt 70 s), und jeder bekommt etwa halb so viel ab.

### Ultra Couch Mode

Schalter mit Sofa rechts neben dem Fadenkreuz, für alle, die es gemütlich mögen oder nicht so schnell reagieren. Vorgabe ist aus; der Browser merkt sich die Wahl.
Er gilt zusätzlich zur Schwierigkeit für den ganzen Lauf, auch für Endgegner. Was er tut, steht im Tooltip und, solange er an ist, unter der Schwierigkeit (am Handy gibt es keinen Tooltip).

- Alle Gegner sind halb so schnell: Sie laufen, springen, zielen und schießen im halben Tempo. Auch die roten Warnkreise ihrer Angriffe stehen doppelt so lange.
- Ihre Geschosse fliegen 30 % langsamer.
- Spieler, eigene Waffen, Feuer, Kleber, Rückstoß, Nachschub in den Spezialräumen und Beute bleiben gleich, ebenso der Takt, in dem Endgegner auf die übrigen Spieler schießen.
- Die Tanzfläche läuft halb so schnell.
- Online bestimmt ihn der Host; die anderen sehen den Schalter gesperrt. Auf dem Endbildschirm steht er hinter der Schwierigkeit.

## Spieler

| Wert | Größe |
|---|---|
| Lauftempo | 1,7 Einheiten je Tick |
| Sprint | 9 Ticks mit Tempo 5, dabei unverwundbar; wieder bereit 55 Ticks nach Beginn des Sprints |
| Sprint-Anzeige | Solange er lädt, füllt sich unter der Figur ein blauer Balken. Ist er bereit, funkeln kurz Sterne um sie. Gilt für alle Spieler, auch online |
| Kombo | 10 Gegner in 2 Sekunden (120 Ticks) besiegt: 5 Sekunden (300 Ticks) lang 35 % schnelleres Lauftempo, die Figur leuchtet golden (blinkt kurz vor dem Ende), dazu die Meldung „Kombo!“. Danach zählt es von vorn; eine Kombo während der alten setzt die Zeit wieder auf voll. Zählt je Spieler, auch online (`COMBO` in `data.js`) |
| Nach einem Treffer | 60 Ticks unverwundbar |
| Aufheben von selbst | Münzen, Herzen (auch goldene und blaue), Totem und Schlüssel; der Magnet zieht sie ab 42 Einheiten heran (Magnetgürtel 105, Sparfuchs 84, beides zusammen 147) |
| Aufheben mit „Benutzen“ | alles andere, in 22 Einheiten Nähe. Freie Waffen am Boden nur, wenn man darauf steht (11 Einheiten); Waffen im Laden aus 22 Einheiten |

**Treffer.** Jeder Treffer kostet ein Herz, auf Schwer zwei, auf Unmöglich drei.

**Zu mehreren (Koop):**

- Ein ausgeknockter Spieler steht im nächsten Raum mit einem Herz wieder auf.
- Schlüssel, Waffe und Verbesserungen hat jeder Spieler für sich, Verschlechterungen gehören dem ganzen Team.
- Münzen am Boden sammelt man für alle, die leben: Wer eine aufhebt, bringt jedem lebenden Spieler ihren vollen Wert. Wer gerade ausgeknockt ist, bekommt nichts.
- Ausgegeben wird aber jeder für sich, und Startgeld, Türzoll und Münzschwund (Münzmotte) gelten weiter nur für den eigenen Beutel.
- In der Statistik zählt eine Münze für den, der sie aufgehoben hat.

### Steuerung

| | Laufen | Zielen | Schießen | Sprint | Benutzen |
|---|---|---|---|---|---|
| Tastatur + Maus | WASD / Pfeile | Maus | linke Maustaste | Leertaste / Shift | E / F |
| Gamepad | linker Stick / Steuerkreuz | rechter Stick | von selbst, solange Gegner da sind (siehe unten) | selbst gewählte Taste | selbst gewählte Taste |
| Touch | linker Daumen | rechter Daumen | automatisch beim Zielen | Knopf „Sprint“ (hochkant links neben dem Ziel-Kreis, quer darunter) | Knopf „Benutzen“ (über dem Ziel-Kreis) |

**Gamepad einrichten.** Drückt in der Auswahl (am Gerät oder online) jemand eine Taste an einem neuen Gamepad, öffnet sich ein Kasten
„Gamepad gefunden für Spieler N“.

- Er fragt nacheinander die Tasten für Schießen, Sprint und Benutzen ab, jede darf nur einmal vorkommen.
- Kennt der Browser das Gamepad nicht genau, fragt er auch den rechten Stick ab (nach rechts, nach unten); wer keinen hat, hält eine
  Taste eine Sekunde lang und zielt dann in Laufrichtung.
- Erst danach ist der Spieler dabei. Vorher belegt das Gamepad keinen Platz, auch online nicht: Startet der Host mitten in der Abfrage, spielt es nicht mit.
- Die Belegung gilt bis zum Neuladen der Seite, auch für weitere Spiele. Mehrere Gamepads werden nacheinander eingerichtet.
- Hat sich jemand vertan: Der Knopf „Tasten“ oben links auf der Karte fragt die Belegung dieses Gamepads neu ab; bricht man ab, bleibt die alte.
- „Von vorn“ beginnt neu, „Abbrechen“ oder Esc schließt den Kasten.

**Schießen am Gamepad.** Beide Daumen liegen auf den Sticks, darum schießt die Figur von selbst dorthin, wohin sie zielt, solange Gegner im Raum sind. Die Schuss-Taste kehrt
das um, solange man sie hält: Mit Gegnern hört die Figur auf, ohne Gegner (beim Händler, für Kisten) schießt sie. Darauf weisen der Einrichtungs-Kasten und der „Bereit?“-Kasten hin.

**Gamepad im Menü.** In Auswahl, Lexikon und der Abfrage vor dem Verlassen gibt es einen gemeinsamen Zeiger in Form des gewählten Fadenkreuzes.

- Jeder Spieler bewegt ihn mit beiden Sticks, jede Taste klickt, auch auf die Karten der anderen. Auf den Lexikonseiten scrollt der Ziel-Stick.
- Das Steuerkreuz wechselt den eigenen Charakter und die Schwierigkeit.
- Der Zeiger erscheint auf „Starten (Lokal)“, in der Abfrage auf „Weiterspielen“. Bewegt jemand die Maus, verschwindet er bis zum nächsten Tastendruck oder bis ein Stick ihn bewegt.
- „Bereit“ bestätigt man mit irgendeiner Taste. Im laufenden Spiel öffnet Select die Abfrage, falls die Taste nicht selbst belegt ist.

**Fadenkreuz.** Der Mauszeiger ist ein eigenes grünes Fadenkreuz mit dunklem Rand (48 Pixel). Unter den Charakteren blättert man mit ‹ und › durch zehn
Formen, genau wie durch die Charaktere: Klassiker, Zielfernrohr, Volles Kreuz, Vier Bögen, Kontrast (Vorgabe, grün mit weißem Kreuz), Punkt im Ring, Doppelring, Ecken,
Raute, Pfeile. Angezeigt wird nur das Bild, ohne Namen. Der Browser merkt sich die Wahl.
Bei Touch-Bedienung gibt es keinen Mauszeiger; dort schwebt das gewählte Fadenkreuz beim Zielen vor der eigenen Figur. Am Gamepad schwebt es immer dort, wohin die Figur zielt: mit dem Ziel-Stick, sonst in Laufrichtung.

## Charaktere

18 Charaktere. Die Farbe gehört zum Spielerplatz, die Form zum Charakter. Sie unterscheiden sich nur in Startwerten; eine eigene Sonderfähigkeit haben sie noch nicht.

| Charakter | Herzen | Startwaffe | Besonderheit |
|---|---|---|---|
| Polster | 4 | Erbsenpistole | ausgewogen |
| Flitzi | 3 | Zwillingsschleuder | 20 % schneller, Sprint lädt in 60 % der Zeit |
| Brummer | 5 | Streubüchse | 14 % langsamer |
| Krämer | 4 | Erbsenpistole | Verschlechterungen bringen 25 % mehr (für das ganze Team), startet mit einem Schlüssel |
| Knöpfchen | 2 | Erbsenpistole | 40 % mehr Schaden |
| Plumeau | 4 | Erbsenpistole | fängt in jedem Raum einen Treffer ab (mit Kissenpanzer zwei), 10 % langsamer |
| Schlummi | 4 | Seifenblaser | nach Treffern zwei Sekunden statt einer geschützt, 10 % weniger Feuerrate |
| Brilli | 3 | Nadelwerfer | 25 % mehr Reichweite |
| Smutje | 5 | Bratpfanne | viele Herzen, dafür Nahkampf |
| Sparfuchs | 4 | Erbsenpistole | startet mit 30 Münzen, Beute fliegt aus doppelter Entfernung zu ihm |
| Flora | 3 | Erbsenpistole | alle 15 Siege ein Herz zurück (mit Herzdieb alle 7,5) |
| Funki | 3 | Rattermax | 15 % mehr Feuerrate |
| Viv | 4 | Wechselgeld | trägt eine Registrierkasse unterm Arm, startet mit 15 Münzen |
| Franz | 5 | Bierflaschen | trägt einen Bierkasten, 8 % langsamer |
| Mr. Pommes | 5 | Pommes | trägt eine riesige rote Pommestüte mit eigenem Logo (gelbes „P“) und eine Papiermütze |
| Orki | 4 | Handball | trägt einen Kuschelorca im Arm und ein Schweißband, 20 % schneller |
| Klicki | 4 | Computermaus | trägt einen Desktop-PC (Bildschirm mit Codezeilen, Gehäuse) vorn am Arm, ein Headset mit Mikrofon und eine Zahnspange |
| Noanator | 4 | Bausteine | Schub mit den Ohren: Sprint geht 50 % weiter (67,5 statt 45 Einheiten, gleich lang unverwundbar); riesige wackelnde Ohren, breites Grinsen, bunte Bausteine in beiden Händen |

Viv, Franz, Mr. Pommes, Orki, Klicki und Noanator sind Spaßfiguren: Ihre Startwaffen gibt es weder im Laden noch in Truhen, in der Kissenschlacht oder im Handgemenge. Wer sie gegen eine andere
Waffe tauscht, bekommt sie nicht wieder – sie fällt nicht zu Boden, sondern ist weg. Der Hinweis-Kasten warnt vor dem Tausch.

## Waffen

46 Waffen, davon sechs nur als Startwaffe einer Spaßfigur. Munition ist unbegrenzt. Man trägt eine Waffe.

- **Reichweite:** Jede Waffe hat ihre eigene (der Raum ist 480 Einheiten breit); am Ende der Reichweite verblasst das Geschoss.
- **Tauschen:** Getauscht wird nie von selbst: erst auf die Waffe am Boden stellen, dann „Benutzen“ drücken. Die alte landet ein Stück
  hinter dem Spieler (20 Einheiten, entgegen der Zielrichtung), damit ein zweiter Druck nicht zurücktauscht.
- **Verbesserungen** hängen am Charakter und bleiben beim Waffenwechsel erhalten. Zwei Sonderfälle: Bei Eierwerfer und Bierflaschen bringt jedes
  zusätzliche Geschoss auch zwei Splitter mehr je Ei oder Flasche, und bei der Reißzweckenmine vergrößert mehr Reichweite den Umkreis der Explosion
  (die Mine selbst rutscht nicht weiter).
- **Schild an der Waffe:** Es vergleicht sie mit der eigenen, beide mit allen Verbesserungen und Verschlechterungen gerechnet. Darin läuft
  eine kleine Vorschau: die Szene aus dem Lexikon, in der die Figur mit dieser Waffe und den eigenen Verbesserungen schießt. Das Schild
  steht über der Ware; ist dort kein Platz (am Handy oft), weicht es neben die eigene Figur aus, sonst darunter, und verdeckt sie nie.
  Am Handy ist die Vorschau kleiner.

| Waffe | Schaden | Pause (Ticks) | Reichweite | Schussart | Preis |
|---|---|---|---|---|---|
| Erbsenpistole | 2 | 15 | 190 | Einzelschuss, Startwaffe | – |
| Streubüchse | 5 × 1,5 | 38 | 95 | Fächer aus fünf Kugeln | 30 |
| Rattermax | 1 | 6 | 150 | Dauerfeuer, ungenau | 35 |
| Zwillingsschleuder | 2 × 1,3 | 14 | 165 | zwei Kugeln nebeneinander | 30 |
| Dreierpack | 3 × 2 | 34 | 230 | Salve aus drei Schüssen nacheinander | 35 |
| Nadelwerfer | 3 | 26 | 430 | sehr schnell, durchschlägt bis zu vier Gegner | 40 |
| Flummiwerfer | 2 | 22 | 560 | prallt viermal von Wänden ab | 40 |
| Korkenkanone | 5 | 50 | 240 | explodiert im Umkreis von 26 Einheiten | 45 |
| Seifenblaser | 4 | 30 | 270 | große, sehr langsame Blase | 35 |
| Glutpuster | 0,7 | 3 | 58 | Flammenstrahl, trifft alles im Weg | 45 |
| Rundumschlag | 10 × 2 | 40 | 105 | zehn Kugeln im Kreis | 35 |
| Wellenreiter | 2,5 | 18 | 300 | fliegt in Schlangenlinie, durchschlägt einen Gegner | 40 |
| Spürnase | 1,5 | 17 | 320 | lenkt auf den nächsten Gegner (bis 150 Einheiten) | 45 |
| Bumerang-Bügel | 2,5 | 44 | 150 | fliegt hin und zurück, trifft auf beiden Wegen | 40 |
| Tackerkanone | 5 × 1,1 | 40 | 130 | Salve aus fünf schnellen Klammern | 35 |
| Konfettikanone | 12 × 1,1 | 42 | 95 | breite Wolke aus zwölf Schnipseln | 35 |
| Silvesterrakete | 7 | 62 | 300 | startet träge, wird schnell, großer Knall | 55 |
| Reißzweckenmine | 8 | 48 | 50 | bleibt liegen und explodiert bei Berührung | 45 |
| Klebespritze | 1,6 | 16 | 200 | getroffene Gegner kleben fest und werden langsam | 40 |
| Chilistreuer | 4 × 0,6 | 22 | 100 | getroffene Gegner brennen drei Sekunden | 40 |
| Steckdosenblitz | 1,8 | 20 | 150 | springt auf zwei weitere Gegner über | 50 |
| Bratpfanne | 6 | 28 | 34 | Schlag aus nächster Nähe, schleudert Gegner weg | 35 |
| Schlüsselbund | 3 × 3 | 130 | 32 | drei Schlüssel kreisen an Ketten um dich | 45 |
| Eierwerfer | 2,5 | 36 | 170 | zerplatzt in sechs Splitter | 45 |
| Doppelföhn | 2 × 2,2 | 15 | 140 | schießt gleichzeitig nach vorn und hinten | 35 |
| Megafon | 2,5 | 32 | 160 | Schallwelle wächst und schiebt Gegner zurück | 45 |
| Laserpointer | 1,1 | 7 | 450 | schnell, genau und fast durch den ganzen Raum | 50 |
| Tellerwurf | 3 | 32 | 420 | fliegt durch Gegner und prallt dreimal ab | 45 |
| Besen | 5 × 2,4 | 30 | 38 | breiter Schwung, fegt Gegner weg | 35 |
| Fliegenklatsche | 3,4 | 8 | 30 | sehr schnelle Schläge aus nächster Nähe | 35 |
| Nudelholz | 9 | 46 | 30 | wuchtiger Hieb, Gegner fliegen weit und taumeln | 45 |
| Wischmopp | 8 × 2,6 | 34 | 36 | Wirbel rundum, macht Gegner nass und langsam | 40 |
| Pömpel | 3 | 24 | 120 | saugt sich fest und zieht den Gegner zu dir | 40 |
| Bügeleisen | 3,5 | 24 | 30 | heißer Schlag, Getroffene brennen drei Sekunden | 40 |
| Gartenschlauch | 0,6 | 4 | 135 | Wasserstrahl, der Gegner zurückdrängt | 40 |
| Murmelbeutel | 3 × 1,8 | 30 | 380 | drei Murmeln, jede prallt dreimal ab | 40 |
| Kuckucksuhr | 4 × 2,4 | 24 | 200 | schießt in vier Richtungen zugleich | 45 |
| Wunderkerze | 2 × 0,9 | 12 | 210 | zwei Funken suchen sich Gegner und zünden sie an | 50 |
| Seelenschussbogen | 3 × 2 | 44 | 520 | drei blaue Pfeile prallen einmal ab, explodieren bei der zweiten Berührung und heilen | 55 |
| Wechselgeld | 3 × 1,2 | 22 | 150 | drei Münzen, prallen einmal ab; nur bei Viv | – |
| Bierflaschen | 4 | 36 | 170 | zerspringt in sechs Scherben (je 1); nur bei Franz | – |
| Pommes | 3 × 1,1 | 16 | 170 | drei Pommes im schmalen Fächer, schnelle Folge; nur bei Mr. Pommes | – |
| Handball | 3,4 | 30 | 230 | prallt zweimal ab, stößt Gegner zurück (Rückstoß 2); nur bei Orki | – |
| Computermaus | 2,6 | 22 | 220 | fliegt geradeaus mit flatterndem Kabel, Getroffene sind 45 Ticks langsamer; nur bei Klicki | – |
| Bausteine | 2 × 1,6 | 24 | 200 | zwei bunte Steine nebeneinander, stoßen etwas zurück; nur bei Noanator | – |
| Farbeimer | 2 je Treffer | 50 | 58 | gießt drei Farbkleckse aus, die liegen bleiben und Gegnern darin dauernd schaden | 45 |

**Schaden je Sekunde** (Lexikon und Hinweis-Kasten) gilt für einen einzelnen Gegner aus der Nähe und zählt nur, was ihn trifft: bei Waffen, die rundum
oder in feste Richtungen schießen, eine Kugel je Schuss, beim Bumerang Hin- und Rückweg, dazu Brennen und Splitter. Am stärksten ist hier die Fliegenklatsche (25,5), dann der Besen (24).

**Nahkampf** sind Bratpfanne, Besen, Fliegenklatsche, Nudelholz, Wischmopp und Bügeleisen: kurze, breite Schläge, die
durch alle Gegner im Schwung gehen. Das Lexikon zählt auch den Schlüsselbund dazu (sieben Nahkampfwaffen), dessen Schlüssel um den Spieler kreisen.
Der Pömpel fliegt ein Stück und zieht den ersten Getroffenen heran; er zählt zum Fernkampf.

Wirkungen im Einzelnen:

- **Kleben** (Klebespritze): zwei Sekunden auf 45 % Tempo, Endgegner auf 80 %. Genauso bremsen Nudelholz (100 Ticks), Wischmopp (60 Ticks) und Computermaus (45 Ticks).
- **Brennen** (Chilistreuer und Bügeleisen drei Sekunden, Wunderkerze zwei): alle 20 Ticks 0,6 Schaden. Neue Treffer verlängern, stapeln nicht.
- **Blitz** (Steckdosenblitz): springt bis zu zweimal über, je höchstens 75 Einheiten weit, mit 70 % Schaden.
- **Rückstoß** (Bratpfanne, Besen, Nudelholz, Wischmopp, Megafon, Gartenschlauch, Handball, Rempler): schiebt normale Gegner weg, Endgegner bleiben stehen.
- **Farbeimer:** Jeder Guss legt drei Kleckse (Umkreis 13) vor die Figur, sie liegen fünf Sekunden (mehr Reichweite: länger). Ein Gegner darin
  verliert alle 15 Ticks 2 Leben, also 8 je Sekunde, egal wie viele Kleckse übereinanderliegen. Kleckse verschwinden nicht durch Treffer und
  bleiben vor Wänden, Möbeln und Kartons liegen. Spielern schaden sie nie.
- **Reißzweckenmine:** liegt sechs Sekunden, dann explodiert sie auch ohne Berührung (Umkreis 36).
- **Silvesterrakete:** explodiert im Umkreis von 34 und lenkt leicht nach.
- **Schlüsselbund:** Reichweite ist die Länge der Ketten. Die ganze Kette trifft, von der Figur bis zum Schlüssel, also auch Gegner direkt an dir.
  Schlüssel und Ketten gehen über Möbel hinweg und treffen
  denselben Gegner alle 24 Ticks erneut.
- **Eierwerfer:** sechs Splitter mit je 1,2 Schaden und 48 Reichweite, bei Treffer, Wand oder am Ende des Flugs.
- **Seelenschussbogen:** Drei Pfeile im Fächer. Die erste Berührung ist an der Wand ein Abprall, bei einem Gegner ein Treffer (2 Schaden), und
  der Pfeil fliegt weiter. Bei der zweiten Berührung (spätestens am Ende des Flugs) explodiert er im Umkreis von 32 mit 2 Schaden. Trifft die
  Explosion einen Gegner, bekommt jeder Spieler in diesem Umkreis ein halbes Herz zurück, höchstens alle 3 Sekunden. Ohne Gegner heilt sie
  nicht, sonst könnte man sich im leeren Raum gesund schießen. Ein halbes Herz zählt: Bei 1,5 Herzen überlebt man einen Treffer mit einem halben.
- **Tellerwurf:** Nach jedem Abprall kann er dieselben Gegner noch einmal treffen.

## Verschlechterungen

22 Verschlechterungen. Sie liegen als Sinnbild im roten Kreis am Boden, jede mit einem eigenen Bild (Verbesserungen: grüner Kreis). Steht man davor,
zeigt das Schild oben rechts zusätzlich ein rotes Minus bzw. ein grünes Plus.

- Jede Verschlechterung wirkt, solange sie getragen wird.
- Zu mehreren gehört sie dem Team: Egal wer sie aufhebt, der Nachteil trifft **alle**.
- Verkauft wird automatisch beim Betreten des Ladens: Der Trödler kauft alle auf einmal, und **jeder** lebende Spieler bekommt den
  vollen Betrag (Ausgeknockte nicht). Eine Zeile unten nennt den Erlös („+140 Münzen · 3 Verschlechterungen verkauft“), noch vor dem
  Namen des Raums. Steht man danach am Trödler, zeigt sein Hinweis-Kasten, was er abgekauft hat und wie viel es gebracht hat.
  Kommt im Laden doch noch eine Verschlechterung dazu, verkauft man sie wie früher mit „Benutzen“ am Trödler.
- Ist ein Krämer dabei, steigt der Preis für alle um 25 % (auch zwei Krämer bringen nicht mehr).
- Wer das Spiel verlassen hat, bekommt nichts, seine Verschlechterungen bleiben beim Team.
- Mit dem Löchrigen Beutel bekommt man beim Verkauf trotzdem Geld.
- Eine Verschlechterung, die das Team schon trägt oder die im Raum liegt, fällt nicht noch einmal, solange andere frei sind.

| Verschlechterung | Nachteil | Wert |
|---|---|---|
| Bleigewicht | 25 % langsamer laufen | 30 |
| Stumpfes Pulver | 30 % weniger Schaden | 30 |
| Träger Abzug | 30 % langsamer schießen | 30 |
| Kurzer Atem | Schüsse fliegen nur halb so weit | 30 |
| Wucherzins | im Laden kostet alles das Doppelte – auch nach dem Verkauf bleibt die Ware dieses Ladens doppelt so teuer | 60 |
| Zitterhand | Schüsse streuen stark | 25 |
| Trübe Linse | Sicht nur noch im Umkreis von 70 Einheiten | 35 |
| Rutschsocken | man schlittert wie auf Eis | 35 |
| Wadenkrampf | kein Sprint | 35 |
| Herzloser Fluch | Gegner lassen keine Herzen fallen | 35 |
| Scharfe Brise | gegnerische Geschosse fliegen 35 % schneller | 35 |
| Löchriger Beutel | keine Münzen aufheben | 40 |
| Dünne Haut | nach einem Treffer nur eine Viertelsekunde unverwundbar statt einer ganzen (15 statt 60 Ticks) | 40 |
| Zornige Brut | besiegte Gegner schießen im Sterben vier Kugeln | 40 |
| Lockvogel | zwei Gegner mehr in jedem Kampfraum und den meisten Spezialräumen, unabhängig von der Spielerzahl (Ungebetene Gäste: je Welle; nicht in Schatzkammer, Mottenalarm, Doppelgänger, Tanzfläche und beim Endgegner) | 40 |
| Schwere Tasche | Sprint lädt doppelt so lange | 30 |
| Volle Taschen | je Münze 0,4 % langsamer, höchstens 45 % (100 Münzen: 40 %) | 40 |
| Türzoll | jeder neue Raum kostet jeden Spieler 5 Münzen | 35 |
| Aufgedrehte Brut | Gegner laufen 25 % schneller (gilt für den ganzen Raum) | 40 |
| Dreiblättriger Klee | Pech: Glück × 0,5 (siehe [Glück](#glück)) | 40 |
| Glasherz | ein Herz weniger; nach dem Verkauf kommt es gefüllt zurück, bei jedem im Team | 45 |
| Münzmotte | frisst jedem alle 4 Sekunden eine Münze | 45 |

## Verbesserungen

15 Verbesserungen. Es gibt sie im [Laden](#laden), in Truhen, vom Endgegner und als sichere Beute mancher Spezialräume. Sie gelten bis zum Ende des Laufs
und gehören dem Spieler, der sie aufhebt.

| Verbesserung | Wirkung | Preis |
|---|---|---|
| Flinkfuß | +15 % Lauftempo | 25 |
| Fernrohr | +30 % Reichweite | 25 |
| Scharfschliff | +25 % Schaden | 30 |
| Schnellfinger | +20 % Feuerrate | 30 |
| Zusatzherz | +1 maximales Herz, sofort gefüllt | 35 |
| Zweitlauf | Jeder Schuss hat ein Geschoss mehr (zweimal: aus einem Geschoss werden drei) | 45 |
| Herzdieb | Alle 15 Siege heilst du ein Herz | 40 |
| Magnetgürtel | Beute fliegt aus der 2,5-fachen Entfernung zu dir | 20 |
| Kissenpanzer | Fängt in jedem Raum einen Treffer ab | 40 |
| Rempler | Dein Sprint verletzt Gegner und stößt sie weg | 30 |
| Federkern | Jeder Treffer prallt mit 20 % Chance wirkungslos ab | 40 |
| Bohrspitze | Geschosse durchschlagen einen Gegner mehr | 40 |
| Knallkissen | Wirst du verletzt, knallt es im Umkreis von 36 Einheiten (6 Schaden mal Schadens-Faktor) | 35 |
| Turnschuhe | Sprint lädt 40 % schneller | 25 |
| Vierblättriger Klee | Glück × 1,2 für dich (siehe [Glück](#glück)) | 35 |

**Mehrfach sammeln.** Jede Verbesserung kann man höchstens zweimal haben (`UPGRADE_MAX`), den Magnetgürtel nur einmal (zwei zögen Beute fast aus
dem ganzen Raum; mit zwei Turnschuhen ist man schon fast die halbe Zeit unverwundbar, Flitzi drei Viertel). Was ein Spieler schon voll hat, bieten Laden, Truhen und Gegner
nur noch an, wenn es einem anderen im Team fehlt. Die Wirkung summiert sich:

- Prozente werden malgenommen, der Magnet zählt zusammen.
- Zwei Herzdiebe heilen alle 7,5 Siege, zwei Knallkissen machen 12 Schaden, zwei Rempler 10.
- Der zweite Rempler stößt außerdem die Hälfte weiter weg.

**Einzelheiten:**

- **Kissenpanzer:** lädt beim Betreten eines Raums neu; ein heller Ring zeigt, dass er bereit ist.
- **Herzdieb:** zählt Siege auch weiter, solange alle Herzen voll sind, und heilt dann beim nächsten Sieg nach einem Treffer.
- **Rempler:** macht 5 Schaden (mal Schadens-Faktor) und trifft jeden Gegner einmal je Sprint.
- **Federkern:** gilt für Berührung, Schüsse und Explosionen, nicht für Lava. Nach dem Abprallen ist man so lange geschützt wie nach
  einem echten Treffer, und ein geladener Kissenpanzer bleibt dabei erhalten.

## Beute

Die Werte gelten auf jeder Schwierigkeit gleich; die zusätzlichen Gegner der höheren Stufen und der größeren Teams lassen nichts fallen.

### Münzsorten

Je zwei Ebenen (eine Stufe) gibt es eine edlere Münze, die mehr zählt:

| Ebene | Münze | Wert |
|---|---|---|
| 1–2 | Kupfer | 1 |
| 3–4 | Silber | 2 |
| 5–6 | Gold | 3 |
| 7–9 | Rubin (dunkelrot und funkelnd) | 4 |

Wie viele Münzen fallen, bleibt gleich; nur ihr Wert steigt. Beim Aufheben zählt die
Sorte der aktuellen Ebene; die Anzeige und alle Preise rechnen in Münzwert. Im ersten Raum einer neuen Stufe sagt ein Hinweis
„Ab jetzt Silbermünzen – Jede zählt 2 Münzen“ (`COINS` und `coinOf` in `data.js`).

### Was Gegner fallen lassen

Normale Gegner lassen Münzen fallen und mit einem Wurf zusätzlich eines davon:

| Beute | Chance |
|---|---|
| Herz | 7 % |
| Schlüssel | 3 % |
| Verschlechterung | 4 % |
| Totem | 1 % |

Sichere Beute:

- In der Hälfte der Kampfräume (zufällig) lässt der letzte Gegner sicher eine Verschlechterung fallen.
- Der allererste Raum liefert immer eine Verschlechterung und einen Schlüssel, der zweite immer eine Truhe – so sieht man die Mechanik sofort.
- Ein Endgegner hinterlässt viele Münzen, eine Verbesserung, eine Verschlechterung und zwei Herzen.
- Die kleinen Sachen zerbrechen bei einem Treffer (Kartons und Bücherstapel, Mehlsäcke und Apfelkisten, Handtücher und
  Klopapier, Holzkisten und Farbeimer) und enthalten in 35 % der Fälle eine Münze.

### Glück

Glück kommt von den Kleeblättern: × 1,2 je Vierblättrigem Klee, × 0,5 mit dem Dreiblättrigen.

- Wie jede Verbesserung wirkt der vierblättrige nur für den, der ihn hat: Es zählt das Glück des Spielers, der den Gegner besiegt,
  die Truhe öffnet, die Kiste zerschießt oder das Möbel auslöst.
- Mehr als zwei vierblättrige hat keiner (wie bei jeder Verbesserung), also höchstens 1,44. Der dreiblättrige trifft alle: mit einem vierblättrigen 0,6.
- Das Glück vervielfacht die Münzen von Gegnern, Truhen, Möbeln und Kisten (Bruchteile werden ausgewürfelt), die Chancen auf Herz,
  Schlüssel und Totem und auf goldene und blaue Herzen.
- Die Falle in der Truhe kommt seltener (12 % geteilt durch das Glück, höchstens 50 %).
- Mehr oder weniger Münzen gibt es auch beim Sieg über Endgegner und Sparschwein.
- Gleich bleiben Verschlechterungen, Schatzkammer und Mottenalarm, die übrige Beute der Endgegner und die Münzen, die das Sparschwein unterwegs verliert.

### Herzen und Totem

- **Goldene und blaue Herzen:** Jedes Herz, das irgendwo herausfällt oder auftaucht (Gegner, Endgegner, Möbel, Truhe, Labyrinth, Lava), ist
  mit einem Achtel Chance ein goldenes und mit einem Sechstel ein blaues. Im Laden gibt es nur normale.
- **Goldenes Herz:** heilt drei Herzen auf einmal; was über voll hinausgeht, wird zu blauen Herzen (2 von 4 Herzen: zwei geheilt, eines
  blau; bei vollen Herzen drei blaue). Ein halbes übriges verfällt.
- **Blaues Herz:** steht hinter den normalen Herzen und fängt einen ganzen Treffer ab (auch auf Schwer und Unmöglich, auch Lava), dann ist es weg.
  Beliebig viele, auch über Räume hinweg; nichts füllt sie auf. Ein geladener Kissenpanzer wird zuerst verbraucht. Mit dem Herzlosen Fluch
  lassen normale Gegner und Möbel keine Herzen fallen, auch keine blauen oder goldenen; Endgegner, Truhen, Labyrinth und Lava schon.
- **Totem** (gelbes Kreuz): Wer ausgeknockt würde, steht sofort an derselben Stelle mit vollen Herzen wieder auf und ist 2 Sekunden unverwundbar. Höchstens eines
  je Spieler, ein zweites bleibt liegen; haben alle eines, fällt keines mehr. Zählt nicht als ausgeknockt.

### Zeitdruck

Fallen gelassene Münzen verschwinden nach 7 Sekunden, die letzten 2 Sekunden blinken sie.

- Das gilt auch für Münzen aus Truhen, Möbeln und dem Münzregen der Schatzkammer.
- Eine Münze, die der Magnet gerade heranzieht, verschwindet nicht.
- Liegen bleiben Herzen, Schlüssel, Waffen, Verbesserungen, Verschlechterungen und alles andere sowie Münzen, die schon beim Betreten
  ausliegen (Labyrinth, Lava, Schatzkammer).

### Truhen

Truhen stehen in 40 % der Kampfräume und kosten einen Schlüssel. Münzen gibt es immer, dazu den Hauptgewinn:

| Inhalt | Chance |
|---|---|
| Waffe und 6–10 Münzen | 40 % |
| Verbesserung und 6–10 Münzen | 30 % |
| Münzregen: 18–24 Münzen und ein Herz | 18 % |
| Fünf Knallmotten (schlüpfen erst nach gut einer Sekunde), dazu 12–16 Münzen | 12 % |

## Laden

Der Laden (im Lexikon „Trödelladen“) kommt einmal je Ebene an zufälliger Stelle zwischen den Räumen. Keine Gegner, die Tür ist offen. Der Trödler kauft beim Betreten alle Verschlechterungen
(siehe [Verschlechterungen](#verschlechterungen)).

- **Plätze:** Die 15 Plätze sind in fünf Spalten zu je drei sortiert: zwei Spalten Waffen, zwei Spalten Verbesserungen, ganz rechts
  zwei Herzen und ein Schlüssel.
- **Auswahl:** Welche Waffen und Verbesserungen ausliegen und wo in der letzten Spalte der Schlüssel liegt, ist zufällig. Waffen und
  Verbesserungen kommen nie doppelt vor. Leer wird ein Platz erst, wenn jemand etwas kauft.
- **Preise:** Ein Herz kostet 8, ein Schlüssel 10 Münzen. Die Preise der Waffen stehen unter [Waffen](#waffen), die der Verbesserungen
  unter [Verbesserungen](#verbesserungen).
- **Ware zeigt, was sie tut:** Jede Waffe trägt ihr Schussbild (kleine Bahnen, auf denen die Geschosse laufen, bei
  Nahkampfwaffen ein Schwung), jede Verbesserung ein Sinnbild im grünen Kreis.

## Gegner

15 Gegnerarten und 9 Endgegner. Die Leben gelten für Ebene 1 und wachsen je Ebene um 17,5 %.

| Gegner | Leben | Verhalten |
|---|---|---|
| Staubmaus | 5 | läuft in Schlangenlinien auf den nächsten Spieler zu |
| Knallmotte | 2 | fliegt über Möbel, explodiert beim Spieler (1 Herz) |
| Stachelkaktus | 7 | hält Abstand, schießt alle 1,3–2,2 s einen Stachel |
| Saugrobo | 10 | kündigt mit roter Linie an, rast dann geradeaus |
| Teigkrümel | 2 | klein und flink, läuft in Schlangenlinien |
| Teigklops | 8 | langsam; zerfällt beim Tod in zwei Teigkrümel |
| Popcornmais | 6 | hüpft ruckartig, platzt alle 1,8–2,7 s in sechs Körner rundum |
| Mottennest | 16 | steht fest, lässt sich nicht wegschieben; brütet alle 2,8 s eine Knallmotte aus (je Ebene etwas schneller), solange höchstens 6 fliegen |
| Staubgespenst | 6 | schwebt; verblasst alle 1,8–2,8 s, huscht in einer Dreiviertelsekunde neben einen Spieler und schießt einen Dreierfächer. Blass berührt es niemanden |
| Seifenblase | 4 | treibt langsam heran; platzt beim Tod in sechs Spritzer rundum |
| Pfefferstreuer | 14 | steht fest; streut 1,6 s lang eine drehende Doppelspur, danach knapp 2 s Pause |
| Stinkesocke | 5 | duckt sich eine Drittelsekunde und springt dann geradeaus auf den Spieler zu |
| Wäscheberg | 22 | langsam; wirft alle 2–2,7 s ein Sockenknäuel auf einen markierten Kreis; entlässt beim Tod zwei Stinkesocken |
| Sparschwein | 40 | flieht schnell vor dem nächsten Spieler; siehe [Schweinejagd](#räume-mit-eigenen-gegnern) |
| Doppelgänger | 26 | dunkle Kopie eines Spielers; siehe [Doppelgänger](#doppelgänger) |

Die letzten acht gehören zu Spezialräumen. Drei davon kommen auch in normalen Räumen vor: Stinkesocken im Kinderzimmer, Seifenblasen im
Garten und in der Unterwasserwelt, Staubgespenster auf dem Dachboden.

**Anzahl.** Ein Kampfraum hat 5 Gegner im ersten, 6 im zweiten und 8 ab dem dritten Raum (auf Schwer und Unmöglich auch im vierten und fünften),
dazu einer je weiterer Ebene. Schwierigkeit und Spielerzahl vervielfachen das (siehe [Schwierigkeit](#schwierigkeit)).

**Übungsraum.** Im allerersten Raum eines Laufs stehen nur Stachelkakteen (5, auf höheren Stufen entsprechend mehr). Sie bleiben stehen, lassen sich nicht
wegschieben und stehen mindestens 170 Einheiten vom Start entfernt. Jeder schießt nur alle 3–4,5 s, und die Stacheln fliegen mit 0,8 statt 1,8 Einheiten je Tick.
Die Beute ist wie sonst im ersten Raum: sicher eine Verschlechterung und ein Schlüssel. Ab dem zweiten Raum geht es normal los.

### Endgegner

Jede Ebene endet mit dem Endgegner ihres Themas. Die Leben gelten für Ebene 1; mit 17,5 % mehr je Ebene hat der Schleudergang in Ebene 7
rund 370, in Ebene 8 rund 400, der Fischkopf in Ebene 9 rund 480. Dazu kommen Schwierigkeit und Spielerzahl (siehe
[Endgegner zu mehreren](#endgegner-zu-mehreren)). Unter halbem Leben wird jeder Endgegner wütend und greift stärker an.

| Endgegner | Thema | Leben |
|---|---|---|
| Wollmaus-König | Wohnzimmer | 140 |
| Brummbär Balduin | Kinderzimmer | 150 |
| Toaster-Tyrann | Küche | 190 |
| Zwergenkönig Zipfel | Garten | 185 |
| Quietsche-Admiral | Badezimmer | 170 |
| Laken-Lord | Dachboden | 165 |
| Schleudergang | Keller | 180 |
| Magnet-Magnus | Garage | 180 |
| Fischkopf Flossbert | Unterwasserwelt | 200 |

**Wollmaus-König** (Wohnzimmer): Kugelkranz mit 12 Schüssen, Dreierschuss auf den Spieler,
ruft Knallmotten. Unter halbem Leben schneller und 16 Schüsse.

**Brummbär Balduin** (Kinderzimmer): kündigt mit roter Linie an und wirft sich quer durch den Raum, bis
er anstößt; dort fliegen zehn Fetzen rundum. Danach regnet es knapp zwei Sekunden Bauklötze auf markierte Kreise bei den
Spielern. Unter halbem Leben zwei Anläufe hintereinander, 14 Fetzen, dichterer Regen und dazu Dreierschüsse.

**Toaster-Tyrann** (Küche): wechselt zwischen zwei Angriffen mit kurzer Pause, in der er
auf den Spieler zuläuft. *Spirale*: zwei sich drehende Kugelarme. *Toast-Hagel*: markiert Felder beim
Spieler, in die nach knapp einer Sekunde eine Scheibe einschlägt (Umkreis 20). Unter halbem Leben drei
Arme, dichterer Hagel, kürzere Pausen.

**Zwergenkönig Zipfel** (Garten): pflanzt fünf Knallpilze im Kreis (44 Einheiten) um einen Spieler, die
nach gut einer Sekunde der Reihe nach platzen. Danach läuft er zweieinhalb Sekunden seitlich um sein Ziel und wirft alle
halbe Sekunde einen Dreierfächer. Unter halbem Leben sieben Pilze, Fünferfächer in kürzerem Abstand und zwei Knallmotten.

**Quietsche-Admiral** (Badezimmer): springt zweimal dorthin, wo der Spieler gerade steht. Das Zielfeld
ist markiert (Umkreis 24), bei der Landung spritzen neun Kugeln rundum; in der Luft berührt er niemanden. Danach
schwenkt er zwei Sekunden lang einen Wasserstrahl. Unter halbem Leben drei Sprünge, zwölf Kugeln und ein zweiter Strahl
nach hinten.

**Laken-Lord** (Dachboden, schwebt): verblasst, taucht 62 Einheiten neben einem Spieler wieder auf und
schießt einen Kranz aus zehn Kugeln und zwei gezielte. Während er blass ist, berührt er niemanden. Das macht er zweimal,
danach dreht er eine Spirale mit vier Armen, die zur Halbzeit die Richtung wechselt. Unter halbem Leben drei Sprünge,
14 Kugeln und fünf Arme.

**Schleudergang** (Keller): kündigt mit roter Linie an, rast durch den Raum und prallt dreimal ab, jedes
Mal mit sieben Kugeln rundum. Danach schleudert er drei Kugelarme, erst in die eine, dann in die andere Richtung. Unter
halbem Leben schneller, vier Abpraller, vier Arme und zwei Staubmäuse dazu.

**Magnet-Magnus** (Garage): zieht anderthalb Sekunden lang alle Spieler zu sich (0,85 Einheiten je Tick,
halb so schnell wie Laufen; im Sprint zieht nichts) und stampft dann auf: Schaden im Umkreis von 44 Einheiten und acht
Schrauben rundum. Danach schießt er Salven aus je drei schnellen Schrauben auf sein Ziel. Unter halbem Leben zieht er
stärker (1,1) und länger, und nach dem Stampfer fliegen 14 Schrauben.

**Fischkopf Flossbert** (Unterwasserwelt, schwimmt über Möbel hinweg): umkreist die Spieler, zielt dann gut eine halbe Sekunde
lang (rote Linie, die Richtung steht fest) und schießt mit 3,1 Einheiten je Tick quer durch den Raum, bis er an eine Wand stößt
oder 40 Ticks vorbei sind. Wo er anhält, fliegen zehn Kugeln rundum. Danach bläst er zwei Sekunden lang alle 12 Ticks einen Fächer aus
drei langsamen Blasen (1,25), der langsam zum Ziel schwenkt. Unter halbem Leben schießt er zweimal hintereinander los, nach jedem
Halt 14 Kugeln, und die Fächer haben fünf Blasen.

## Themen

Jede Ebene hat ein Thema mit eigener Optik, eigenen Gegnern und eigenem Endgegner. Ein Lauf hat neun Ebenen und
führt durch alle neun Themen, man muss also alle neun Endgegner besiegen.

- Je zwei Themen bilden eine Stufe (Ebene 1 und 2, 3 und 4, 5 und 6, 7 und 8). Welches der beiden zuerst kommt, entscheidet der Seed
  je Stufe einzeln (16 Reihenfolgen); im Mehrspieler sehen alle dasselbe.
- Die neunte Ebene ist immer die Unterwasserwelt mit dem Fischkopf; sie hat kein Gegenstück.
  Dort zählen Münzen wie auf Ebene 7 und 8 (Rubin), Gegner haben 2,4-mal so viel Leben wie auf Ebene 1.

| Ebene | Thema | Boden und Möbel | Gegner | Endgegner |
|---|---|---|---|---|
| 1 oder 2 | Wohnzimmer | Dielen, Perserteppich; Fernseher, Bücherregale, Kamin, Standuhr, Sofas, Sessel, Couchtisch, Zimmerpflanzen | Staubmaus, Knallmotte, Stachelkaktus, Saugrobo | Wollmaus-König |
| 1 oder 2 | Kinderzimmer | Teppichboden, Tupfentapete; Hochbett, Spielzeugkiste, Bücherregale, Bauklotztürme, Schaukelpferde, Trommel, Sessel | Staubmaus, Teigkrümel, Knallmotte, Stinkesocke, Popcornmais, Stachelkaktus, Saugrobo | Brummbär Balduin |
| 3 oder 4 | Küche | Schachbrettfliesen; Herd mit Backofen, Spüle, Kühlschrank, Küchenzeile, gedeckte Esstische, Arbeitstische, Kochtopf, Mülleimer | Teigkrümel, Teigklops, Knallmotte, Popcornmais, Saugrobo | Toaster-Tyrann |
| 3 oder 4 | Garten | Rasen, Lattenzaun; Grill, Rasensprenger, Schubkarre, Planschbecken, Gartenliegen, Gartenzwerge, Sonnenschirme, Kübelpflanzen | Staubmaus, Knallmotte, Seifenblase, Stachelkaktus, Popcornmais, Teigklops, Saugrobo | Zwergenkönig Zipfel |
| 5 oder 6 | Badezimmer | kleine Fliesen, Badvorleger; Toilette, Badewanne, Dusche, Waschbecken, Wäscheständer, Wäschekorb, Waschzuber | Knallmotte, Teigkrümel, Staubmaus, Popcornmais, Stachelkaktus, Saugrobo, Teigklops | Quietsche-Admiral |
| 5 oder 6 | Dachboden | breite Dielen, Holzverschlag; Überseekoffer, Grammofon, Kleiderschrank, Standuhr, Umzugskartons, Schneiderpuppen, Ventilator | Knallmotte, Teigkrümel, Staubmaus, Staubgespenst, Stachelkaktus, Popcornmais, Saugrobo, Teigklops | Laken-Lord |
| 7 oder 8 | Keller | Beton, Ziegelwand; Heizkessel, Regal mit Einmachgläsern, Werkbank, Weinregal, Fässer, Reifen, Kohlehaufen, Fahrrad | Staubmaus, Knallmotte, Teigkrümel, Stachelkaktus, Popcornmais, Teigklops, Saugrobo | Schleudergang |
| 7 oder 8 | Garage | Beton mit Parklinien, Betonsteine; Werkbank, Kompressor, Werkzeugwagen, alte Rostlaube, Benzinkanister, Reifen, Fahrrad, Fass | Staubmaus, Knallmotte, Teigkrümel, Stachelkaktus, Popcornmais, Teigklops, Saugrobo | Magnet-Magnus |
| 9 | Unterwasserwelt | Sand mit Rippeln und Lichtflecken, Felswand mit Bullaugen und Seesternen; Riesenmuschel, Seemannskiste, Korallen, Seetang, Schiffswrack, Anker, Blubberquelle | Knallmotte, Staubmaus, Seifenblase, Stachelkaktus, Popcornmais, Saugrobo, Teigklops | Fischkopf Flossbert |

**Gegner je Raum.** Je Thema gilt: Die leichten Gegner kommen sofort, die mittleren ab dem zweiten Raum, die schweren im dritten
Raum. Ab Ebene 5 sind alle von Anfang an dabei.

**Einrichtung.** An der Rückwand stehen links und rechts der Tür die typischen Möbel des Themas. Die zwei wichtigsten sind in jedem Raum
mit Rückwand dabei:

| Thema | immer an der Rückwand |
|---|---|
| Wohnzimmer | Fernseher und Bücherregal |
| Kinderzimmer | Hochbett und Spielzeugkiste |
| Küche | Herd und Spüle |
| Garten | Grill und Rasensprenger |
| Badezimmer | Toilette und Badewanne |
| Dachboden | Überseekoffer und Grammofon |
| Keller | Heizkessel und Einmachregal |
| Garage | Werkbank und Kompressor |
| Unterwasserwelt | Riesenmuschel und Seemannskiste |

Ausnahmen: Labyrinth und Lava haben keine Möbel, Endgegner nur die festen Plätze in der Raummitte. Freie Wandstücke
tragen Fenster, Bilder, Hängeschränke, Spiegel oder Rohre. Wandschmuck und Teppiche sind nur Zierde.

## Räume

- **Größe:** 30 × 17 Kacheln zu je 16 Einheiten, außen Wand, Start unten in der Mitte.
- **Tür:** Sie sitzt oben, je Raum zufällig links, in der Mitte oder rechts (beim Doppelgänger immer in der Mitte). Liegt sie im
  Bildausschnitt (Hochformat, quer mit „Nah ran“ auch oben oder unten), zeigt am Rand ein Pfeil mit dem Türschild hin, sobald sie offen ist. Im Labyrinth und bei Lava liegt
  der Start links und die Tür rechts.
- **Einrichtung:** Kampfräume bekommen eine möblierte Rückwand, dazu 4–6 Möbel mitten im Raum (mit einer Kachel Luft ringsum) und
  4–9 zerstörbare Sachen. Startplatz und Weg zur Tür bleiben frei.
- **Prüfung:** Ein Raum wird neu gewürfelt, wenn die Tür nicht erreichbar ist oder weniger als 90 % des Bodens zusammenhängen.
- **Endgegner-Räume** haben eine feste Anordnung je Thema.
- **Seed:** Gleicher Seed ergibt die gleiche Raumfolge.

## Möbel mit Wirkung

Möbel, die leuchten, haben eine Wirkung. Sie trifft nur Gegner, nie Mitspieler. Ein kleines Schild nennt sie, danach erklärt sie eine Sprechblase am Möbel.

- **Von selbst:** Wer eine Sekunde daneben steht (15 Einheiten Nähe), löst das Möbel aus, ohne zu drücken. Ein Balken im Schild füllt sich dabei. Kleine Bewegungen
  stören nicht; wer weggeht, fängt von vorn an. Was heilt, wartet, bis einem ein Herz fehlt.
- **Mit „Benutzen“:** Nur in Sofa, Zweisitzer, Spielzeugkiste, Überseekoffer und Seemannskiste muss man kramen, also drücken (wie bei Truhen).
  Liegt Beute oder eine Truhe in Reichweite, geht die vor.

| Raum | Möbel | Wirkung | wieder bereit |
|---|---|---|---|
| Wohnzimmer | Fernseher | Flimmerbild: Alle Gegner im Raum glotzen und kommen 5 Sekunden kaum voran | 25 s |
| Wohnzimmer | Kamin | Feuerstoß: Eine Stichflamme schießt nach vorn in den Raum und setzt Gegner in Brand | 20 s |
| Wohnzimmer | Sofa und Zweisitzer | in den Ritzen kramen: Ein paar Münzen, mit Glück auch ein Herz | einmal je Raum |
| Kinderzimmer | Hochbett | Nickerchen: Heilt ein Herz | einmal je Raum |
| Kinderzimmer | Spielzeugkiste | kramen: Ein paar Münzen, mit Glück auch ein Herz | einmal je Raum |
| Kinderzimmer | Trommel | Trommelwirbel: Alle Gegner im Raum kommen 5 Sekunden kaum voran | 25 s |
| Küche | Herd | Flammenring: Flammen schlagen rundherum heraus und setzen Gegner in Brand | 20 s |
| Küche | Kühlschrank | Kältewelle: Eisige Luft trifft Gegner in der Nähe und bremst sie 6 Sekunden | 20 s |
| Küche | Esstisch | Happen essen: Heilt ein Herz | einmal je Raum |
| Garten | Grill | Stichflamme: Flammen schlagen rundherum heraus und setzen Gegner in Brand | 20 s |
| Garten | Rasensprenger | Aufdrehen: Wasser spritzt ringsum, spült Gegner weg und bremst sie | 20 s |
| Garten | Planschbecken | Abkühlen: Heilt ein Herz | einmal je Raum |
| Badezimmer | Toilette | Überschwemmung: Wasser läuft heraus, spült Gegner weg und bremst sie | 20 s |
| Badezimmer | Badewanne | Schaumbad: Heilt ein Herz | einmal je Raum |
| Badezimmer | Dusche | Dampfwolke: In der Wolke lösen sich 7 Sekunden lang alle gegnerischen Kugeln auf | 25 s |
| Dachboden | Überseekoffer | kramen: Ein paar Münzen, mit Glück auch ein Herz | einmal je Raum |
| Dachboden | Grammofon | Schlaflied: Alle Gegner im Raum kommen 5 Sekunden kaum voran | 25 s |
| Dachboden | Ventilator | Windstoß: Trifft alle Gegner ringsum und schleudert sie weg | 20 s |
| Keller | Heizkessel | Überdruck: Eine Druckwelle trifft alle Gegner ringsum und schleudert sie weg | 20 s |
| Keller | Fass | Zünden: Platzt nach gut einer Sekunde und trifft Gegner ringsum | 20 s |
| Keller | Werkbank | Waffe ölen: Du schießt 10 Sekunden lang doppelt so schnell | 30 s |
| Garage | Werkbank | Waffe ölen: Du schießt 10 Sekunden lang doppelt so schnell | 30 s |
| Garage | Kompressor | Druckluft: Eine Druckwelle trifft alle Gegner ringsum und schleudert sie weg | 20 s |
| Garage | Benzinkanister und Fass | Zünden: Platzt nach gut einer Sekunde und trifft Gegner ringsum | 20 s |
| Unterwasserwelt | Riesenmuschel | Perlenglanz: Heilt ein Herz | einmal je Raum |
| Unterwasserwelt | Seemannskiste | kramen: Ein paar Münzen, mit Glück auch ein Herz | einmal je Raum |
| Unterwasserwelt | Blubberquelle | Sprudeln: Ein Blasenstoß trifft alle Gegner ringsum und schleudert sie weg | 20 s |

Einzelheiten:

- Die Möbel der fünf neueren Themen wirken wie ein Stück aus den ersten vier: Grill wie Herd, Rasensprenger wie Toilette,
  Trommel und Grammofon wie Fernseher, Ventilator, Kompressor und Blubberquelle wie Heizkessel, Kanister wie Fass, Spielzeugkiste,
  Überseekoffer und Seemannskiste wie Sofa.
- Der Schaden wächst je Ebene um 17,5 %, wie das Leben der Gegner.
- Endgegner lassen sich nicht wegschieben und nur leicht bremsen.
- Möbel, die heilen (Esstisch, Badewanne, Hochbett, Planschbecken, Riesenmuschel), heilen je Art zusammen nur einmal je Raum; bei vollen Herzen wird nichts verbraucht.
  Möbel zum Kramen gibt jedes Stück einmal je Raum her.

## Spezialräume

18 Arten. Jeder Lauf hat eine eigene zufällige Reihenfolge, in einem Lauf kommt keine doppelt vor.

| Spezialraum | Kurzfassung |
|---|---|
| [Labyrinth](#labyrinth) | im Dunkeln den Ausgang rechts finden |
| [Der Boden ist Lava](#der-boden-ist-lava) | über Inseln und Stege zum Ausgang rechts |
| [Rutschpartie](#rutschpartie) | Kampfraum mit glattem Boden, immer mit Truhe |
| [Mottenalarm](#mottenalarm) | 25 Sekunden überleben |
| [Schatzkammer](#schatzkammer) | Münzregen, dann fällt die Tür zu |
| [Fließband](#fließband) | der Boden schiebt |
| [Kissenschlacht](#kissenschlacht) | alle tragen dieselbe zufällige Waffe |
| [Handgemenge](#handgemenge) | jeder hat nur eine zufällige Nahkampfwaffe |
| [Wackelkontakt](#wackelkontakt) | das Licht fällt im Takt aus |
| [Doppelgänger](#doppelgänger) | je Spieler eine dunkle Kopie |
| [Mottennester, Geisterstunde, Schaumparty, Pfefferregen, Waschtag, Schweinejagd](#räume-mit-eigenen-gegnern) | feste Besetzung aus eigenen Gegnern |
| [Ungebetene Gäste](#ungebetene-gäste) | Gegner kommen in Wellen |
| [Tanzfläche](#tanzfläche) | keine Gegner, dafür Runden auf Farbfeldern |

Im Labyrinth und bei Lava ist der Ausgang rechts von Anfang an offen. Auch dort geht es erst weiter, wenn alle lebenden Spieler an der Tür
stehen (dasselbe Feld davor, nur an der rechten Wand).

### Labyrinth

Ziel ist nicht, alle Gegner zu besiegen, sondern
durchzukommen: Start ist links, der Ausgang liegt in der rechten Wand.

- **Sicht:** Nur ein Umkreis von 78 Einheiten ist zu sehen (mit „Trüber Linse“ 52), der Rest ist schwarz. Der
  Ausgang und Herzen leuchten durch die Dunkelheit. Lokal hat jeder Spieler seinen Lichtkreis, online sieht
  jeder nur seinen eigenen.
- **Gänge:** Jedes Mal neu erzeugt, zwei Kacheln breit, mit einigen Querverbindungen. Die Wände sind nicht
  zerstörbar, auch fliegende Gegner kommen nicht darüber. Der kürzeste Weg misst mindestens etwa 45 Kacheln.
- **Gegner:** Zu Beginn vier (je zwei weitere Ebenen einer mehr). Danach kommt alle 3,5 Sekunden einer nach, mit
  jeder Ebene und jedem Mitspieler etwas schneller (mindestens 110 Ticks Abstand), solange höchstens sechs
  leben (je zwei Ebenen einer, je Mitspieler zwei mehr). Meist erscheinen sie auf dem Weg zum Ausgang, 7 bis 18
  Kacheln vom Spieler entfernt. Sie schießen nur, wenn sie freie Bahn haben.
  Es sind die leichten und mittleren Gegner des Themas ohne Teigklops und Saugrobo, die zu breit sind.
- **Revier:** Jeder Gegner bleibt im Umkreis von 80 Einheiten (fünf Kacheln) um seinen Startpunkt und streift dort langsam
  umher. Erst wenn ein Spieler hineinkommt und höchstens zehn Kacheln Weg entfernt ist, greift er an; verlässt der
  Gegner sein Revier, kehrt er um. Neue Reviere entstehen nie dicht nebeneinander, so trifft man die Gegner einzeln
  statt als Horde. Wer weit hinter allen Spielern und außer Sicht zurückbleibt, verschwindet für den Nachschub vorn.
- **Beute:** Nur die ersten 14 nachgekommenen Gegner lassen etwas fallen, endlos sammeln lohnt also nicht. In bis
  zu drei Sackgassen liegen je drei Münzen.
- **Herzen:** Alle 10 Sekunden erscheint mit 60 % Chance irgendwo ein Herz, höchstens drei je Labyrinth. Eine
  Meldungszeile kündigt es an.

### Der Boden ist Lava

24 Inseln (3 × 3 Kacheln) in einem Lavasee. Schmale Stege verbinden alle Inseln, der Weg zu Fuß ist aber oft ein
Umweg: Mit dem Sprint kommt man direkt über die Lava.

- Wer in der Lava steht, verliert ein Herz und hat danach die übliche Sekunde Schutz, um herauszukommen.
- Bodengegner bleiben auf Inseln und Stegen, Knallmotten fliegen darüber.
- Zu Beginn drei Gegner (je zwei weitere Ebenen einer mehr), Nachschub und Herzen wie im Labyrinth.
- Anders als im Labyrinth verfolgen die Gegner einen überall hin.
- Auf vier Inseln liegen je zwei Münzen.
- Der Ausgang liegt nie auf Höhe des Starts.

### Rutschpartie

Ein Kampfraum mit frisch gewischtem Boden: Alle Spieler gleiten nach, die Gegner nicht. Weniger Möbel, dafür steht
immer eine Truhe darin.

### Mottenalarm

25 Sekunden überleben, die Restzeit steht oben. Laufend kommen Knallmotten und leichte Gegner vom Rand (alle 0,8
Sekunden, mit Ebene und Mitspielern schneller; höchstens 12 zugleich, je Mitspieler drei mehr). Sie lassen nichts
fallen. Ist die Zeit um, verschwinden alle, die Tür geht auf, und es gibt eine Verschlechterung und acht Münzen (plus zwei
je Spieler).

### Schatzkammer

15 Sekunden lang regnet es Münzen (etwa alle halbe Sekunde eine, acht liegen schon da), und die Tür steht offen. Stehen
rechtzeitig alle darin, behält jeder, was er hat. Ist die Zeit vorher um, sind alle eingeschlossen: Die Tür fällt zu, und es erscheinen sieben
Gegner plus einer je Ebene (auf Ebene 1 also acht) und zwei je Mitspieler, das Ganze mal Schwierigkeit. Sie lassen nichts fallen. Sind sie besiegt, geht die Tür wieder auf.

### Fließband

Ein Kampfraum, dessen Boden alle Spieler und Bodengegner schiebt (0,7 Einheiten je Tick). Nebeneinander liegende
Bahnen laufen gegeneinander, die Pfeile zeigen die Richtung. Alle sechs Sekunden wechselt sie. Wer sprintet, wird
nicht geschoben.

### Kissenschlacht

Ein Kampfraum, in dem alle Spieler dieselbe zufällige Waffe tragen. Danach bekommt jeder seine eigene zurück. Der
letzte Gegner lässt sicher eine Verschlechterung fallen.

### Handgemenge

Ein Kampfraum, in dem jeder Spieler nur eine zufällige Nahkampfwaffe hat: Bratpfanne, Schlüsselbund, Besen, Fliegenklatsche,
Nudelholz, Wischmopp oder Bügeleisen. Zu mehreren bekommt jeder eine andere. Im nächsten Raum hat jeder seine eigene Waffe zurück,
die Verbesserungen wirken auch auf die geliehene. Gegner und ihre Zahl sind wie im Kampfraum. Eine Truhe steht hier nie. Der letzte
Gegner lässt sicher eine Verbesserung fallen.

### Wackelkontakt

Ein Kampfraum, in dem das Licht in einem Takt von sieben Sekunden ausfällt: knapp vier Sekunden hell, kurzes
Flackern, gut zwei Sekunden dunkel. Im Dunkeln sieht man nur 62 Einheiten weit.

### Doppelgänger

Je Spieler eine dunkle Kopie mit seinem Charakter und seiner Waffe (26 Leben). Sie hält Abstand, sprintet zur Seite und
schießt das Muster der Waffe mit langsameren Kugeln, aber nicht ganz genau. Sonderwirkungen der Waffe hat sie nicht.
Zu mehreren schießen die Kopien seltener. Die letzte lässt sicher eine Verbesserung fallen.

### Räume mit eigenen Gegnern

Sechs Spezialräume haben eine feste Besetzung aus Gegnern, die es sonst kaum gibt. Geschafft sind sie wie ein Kampfraum,
wenn kein Gegner mehr lebt. Die Zahlen gelten für Ebene 1 bis 4, in Klammern ab Ebene 5. Eine Stufe sind zwei Ebenen.

| Raum | Besetzung | sicher am Ende |
|---|---|---|
| Mottennester | 3 (4) Mottennester, dazu 2 leichte Gegner des Themas | Verschlechterung |
| Geisterstunde | 5 Staubgespenster plus eines je Stufe | Verschlechterung |
| Schaumparty | 9 Seifenblasen plus eine je Ebene | Verbesserung |
| Pfefferregen | 3 (4) Pfefferstreuer, dazu 3 leichte Gegner des Themas | Verbesserung |
| Waschtag | 2 (3) Wäscheberge, dazu 3 Stinkesocken plus eine je Stufe | Verschlechterung |
| Schweinejagd | ein Sparschwein, dazu 3 leichte Gegner plus einer je Stufe | Schlüssel |

**Schweinejagd:** Das Sparschwein greift nicht an und flieht. Über sein Leben verteilt verliert es 10 Münzen, besiegt lässt es
8 bis 10 Münzen und eine Verbesserung fallen. Nach 25 Sekunden türmt es, die letzten 5 Sekunden blinkt es. Der Raum ist
geschafft, sobald die übrigen Gegner besiegt sind und das Schwein besiegt oder weg ist.

### Ungebetene Gäste

Gegner kommen in Wellen: drei oder vier, ab Ebene 5 vier oder fünf.

- **Größe:** Die erste Welle hat vier Gegner, jede weitere einen mehr; dazu kommt einer je drei Ebenen und einer je Mitspieler, das Ganze mal Schwierigkeit.
- **Richtung:** Jede Welle erscheint an einer anderen Stelle am Rand: links, rechts, oben, unten oder links und rechts
  zugleich, nie zweimal hintereinander dieselbe. Nur die letzte kommt von allen Seiten. Kreise am Boden kündigen die Gegner an,
  nie näher als 130 Einheiten an einem Spieler (wenn sonst kein Platz ist, 78).
- **Gegnerarten:** Anfangs sind es leichte Gegner des Themas, ab der zweiten Welle auch mittlere, in der letzten (ab Ebene 5 ab der dritten) auch schwere.
- **Ablauf:** Ist eine Welle besiegt, folgt nach 1,3 Sekunden die nächste. Oben steht „Welle 2/4 · von links“.
- **Beute:** Beute tragen höchstens drei Gegner je Welle; in der letzten fällt sicher eine Verbesserung.

### Tanzfläche

Keine Gegner, dafür Runden: sechs auf Ebene 1, je zwei Ebenen eine mehr (Ebene 8: zehn). Über dem Boden liegt ein Raster aus 7 × 4 Feldern
in Rot, Gelb, Grün und Blau, darüber nur die Möbel an der Rückwand. Es gibt drei Arten von Runden, die ersten drei kommen in dieser
Reihenfolge, danach zufällig, nie zweimal dieselbe hintereinander:

- **Farbe:** „Auf Grün!“ mit Countdown. Danach brennt 0,75 Sekunden lang alles außer den Feldern dieser Farbe (3 bis 10 davon).
- **Zielfeld:** Ein einzelnes Feld leuchtet, danach brennt alles andere. Es liegt nie unter einem Spieler.
- **Feuerwand:** Eine Wand wartet eine Sekunde am Rand (Pfeile zeigen die Richtung) und saust dann quer, längs oder schräg durch den Raum,
  2,4 Einheiten je Tick, mit Ebene und Schwierigkeit schneller (höchstens 3,4). Ab Ebene 3 kommen zwei hintereinander.
  Wer sie berührt, ohne zu sprinten, verliert ein Herz; im Sprint kommt man unbeschadet hindurch.

Die Zeit bis zum Feuer beträgt knapp 3 Sekunden und sinkt mit Ebene, Schwierigkeit und Runde, nie unter 1,75 Sekunden. Farbe und Zielfeld liegen immer so,
dass jeder Lebende sie zu Fuß rechtzeitig erreicht. Wer im Feuer steht oder an den Möbeln oben, verliert ein Herz
(ohne Schwierigkeitsfaktor, wie bei Lava) und hat danach die übliche Sekunde Schutz. Zwischen den Runden sind 0,75 Sekunden Pause.
Oben steht, was zu tun ist, mit Countdown und „Runde 3 von 7“. Am Ende gibt es acht Münzen (plus zwei je Spieler) und sicher eine Verbesserung.

## Mehrspieler online

Technik und Datenformat stehen in [MULTIPLAYER.md](MULTIPLAYER.md). Hier stehen die Regeln aus Spielersicht.

### Raum und Auswahl

- **Beitreten:** In der Auswahl führt der Knopf „Online (Mehrspieler)“ (Taste M) in den
  gemeinsamen Raum. Es gibt genau einen Raum; wer online geht, trifft alle, die gerade online sind.
- **Host:** Wer zuerst im Raum ist, ist der Host. Seine Karte trägt die gelbe Marke „♛ HOST“, die eigene
  Karte die Marke „DU“ (bei mehreren an einem Gerät „HIER“). Nur der Host sieht den Start-Knopf und startet die Runde – auch allein.
- **Mitspieler:** Höchstens vier Spieler, beliebig auf die Geräte verteilt: vier einzeln, 2 + 2, 3 + 1 und so weiter. Alle, die am Gerät
  schon beigetreten sind, kommen mit in den Raum; weitere treten auch dort noch bei, am Gamepad mit einer Taste. Jeder wählt auf seiner
  Karte den Charakter.
- **Charaktere:** Jeden Charakter gibt es nur einmal.
  - Wer neu in den Raum kommt und eine schon vergebene Figur hätte, bekommt gleich die nächste freie.
  - Wählen zwei gleichzeitig denselben, behält ihn, wer zuerst da war. Beim anderen ist die Figur blass und die Karte sagt
    „Schon in Benutzung“, die Statuszeile bittet, einen anderen zu wählen.
  - Gesperrt ist der Start dadurch nicht: Startet der Host, bekommt der später Gekommene eine zufällige freie Figur.
  - Wer in eine laufende Runde einsteigen will, kann das erst, wenn seine Figur frei ist. Geht jemand, ist sein Charakter wieder frei.
- **Bereit:** Jeder Mitspieler wählt seinen Charakter und drückt dann „Bereit“ (Knopf oder Enter); auf seiner Karte steht „✓ BEREIT“
  oder „NICHT BEREIT“, die Statuszeile fordert ihn dazu auf.
  - Wechselt er danach den Charakter, ist er wieder nicht bereit; „Doch nicht bereit“ nimmt es zurück.
  - Solange seine Figur schon vergeben ist, ist „Bereit“ grau und lässt sich nicht drücken.
  - Der Start-Knopf des Hosts („Start (3 Spieler)“) ist immer zu sehen, aber grau, bis alle Mitspieler bereit sind; darüber steht
    „Warte, bis alle bereit sind (1/2)“. Der Host selbst ist mit „Start“ bereit.
  - Nach jeder Runde muss jeder wieder „Bereit“ drücken.
- **Warteschlange:** Es spielen die ersten vier; wer zuerst da war, bleibt. Alle weiteren stehen rot markiert unter den Karten
  („Zu viele Spieler – höchstens 4“) und kommen nicht mit ins Spiel.
  - Auf jeder eigenen Karte sitzt unten rechts „Aus dem Spiel nehmen“ (auf kleinen Karten „Raus“; beim Touch-Spieler fehlt er, am Handy
    spielt ohnehin nur einer): Der Spieler wird rot markiert, und der Nächste aus der Warteschlange rückt nach, ebenso wenn jemand geht.
  - Mit dem grünen Plus stellt er sich wieder hinten an. Herausnehmen kann man nur Spieler am eigenen Gerät.
  - Der Host rechnet das Spiel, deshalb bleibt immer mindestens einer seiner Spieler dabei.
  - In einer laufenden Runde rückt niemand von selbst nach, dort gilt „Einsteigen“.
- **Schwierigkeit:** bestimmt der Host, die anderen sehen sie in der Auswahl. Wird ein anderer Host, gilt in der Auswahl dessen Wahl;
  ein laufendes Spiel behält seine Stufe. Auch den Ultra Couch Mode bestimmt der Host.

### Runde

- **Runde:** Alle spielen denselben Lauf gemeinsam, mit den Regeln des lokalen Koop. Die Kamera, die
  Dunkelheit der Trüben Linse und die Hinweis-Kästen richten sich nach den Figuren am eigenen Gerät.
- **Bereit-Runde:** Online gibt es sie beim Start nicht, weil in der Auswahl schon alle „Bereit“ gedrückt haben: Es geht gleich mit dem
  Countdown des ersten Raums los. Sie kommt online für einen, der in eine laufende Runde einsteigt (siehe „Einsteigen“), und für alle vor
  jedem Spezialraum (mit dessen Erklärung oben im Kasten, siehe Countdown). Dann steht das Level still,
  bis jeder etwa eine Dreiviertelsekunde den Finger auf dem Display, die Maus, die Leertaste oder (A) gedrückt hält; ein Kasten
  zeigt, auf wen noch gewartet wird. Im lokalen Spiel beginnt jeder Lauf damit, auch allein: Dort bestätigt jeder Spieler an seinem
  eigenen Gerät (Tastatur und Maus, sein Gamepad oder Touch).
- **Keine Pause:** Eine Online-Runde läuft immer weiter, auch wenn jemand das Fenster wechselt oder
  verkleinert oder die Abfrage vor dem Verlassen offen hat – beim Host wie bei den Mitspielern. Geräusche und Musik laufen mit.
  (Ein lokales Spiel pausiert im Hintergrund.)
- **Ende der Runde:** Der Host bringt alle mit Enter, Klick oder Tippen zurück in die Online-Auswahl.

### Einsteigen und Wiederkommen

- **Einsteigen:** Wer während einer Runde dazukommt, wählt seinen Charakter und drückt „Einsteigen“ (auch Enter), solange weniger als vier
  mitspielen. Sind es mehrere an einem Gerät, kommen so viele mit, wie Plätze frei sind.
  - Bis zum nächsten Raum schaut er zu, dann steht er mit vollen Herzen dabei.
  - Als Starthilfe bekommt er so viele zufällige Verbesserungen, wie das Team im Schnitt hat, und 10 Münzen plus 5 je Ebene.
  - Die Verschlechterungen des Teams gelten auch für ihn.
  - Ist das ganze Team vorher ausgeknockt, endet die Runde auch für ihn.
  - In der Bereit-Runde steht er sofort neben den anderen, ohne Starthilfe.
- **Wiederkommen:** Wer hinausfällt (Verbindung weg, App verlassen, Seite neu geladen) und im selben Browser-Tab wieder einsteigt,
  bekommt seine alte Figur zurück, mit Waffe, Verbesserungen, Münzen, Schlüsseln, Kills und den Herzen, die er beim Gehen hatte (keine
  Starthilfe; die Verschlechterungen sind die aktuellen des Teams). Wer aus einem anderen Tab oder Browser kommt, fängt als Neuer an.
  Freie Plätze werden dabei zuerst vergeben, der Platz eines Gegangenen erst, wenn sonst keiner frei ist; dann ist seine Figur weg.

### Verbindung

- **Wartebalken:** Beim Verbinden und nach „Einsteigen“ läuft unter der Statuszeile ein Balken, der sich in 60 Sekunden füllt,
  mit dem Hinweis „Das kann bis zu 60 Sekunden dauern“ und der vergangenen Zeit (so lange braucht der Server, wenn er erst aufwacht).
  Danach steht dort „Dauert länger als üblich“.
- **Keine Verbindung:** Scheitert ein Verbindungsversuch, versucht das Spiel es nach wenigen Sekunden von selbst noch einmal, der Wartebalken
  läuft weiter („Dauert länger als üblich, wir versuchen es weiter“). Der Server in Azure braucht beim Aufwachen meist bis 60 Sekunden.
  - Schon während des Verbindens gibt es „Zum Hauptmenü“; nach 12 Sekunden sagt die Statuszeile, dass der Server auf sich warten lässt.
  - Erst wenn nach 120 Sekunden keine Verbindung steht, bleibt die Online-Auswahl stehen und zeigt die Knöpfe „Erneut versuchen“
    (auch Enter) und „Zum Hauptmenü“ (auch Esc).
- **Abriss im Spiel:** Reißt die Verbindung mitten im Spiel ab (Funkloch, App im Hintergrund), verbindet das Spiel von selbst neu und
  steigt mit allen Sachen wieder ein; dafür gibt es 60 Sekunden.
- **Neustart des Servers:** Alle fliegen zugleich aus der Runde, sie ist verloren. Das Spiel verbindet von selbst neu, alle treffen sich in der
  Online-Auswahl wieder.

### Verlassen und Hostwechsel

- **Verlassen:** Der Knopf mit der Tür oben rechts (oder Esc, am Gamepad Select) verlässt das Spiel, nach einer
  Abfrage (siehe [Anzeige](#anzeige)). In der Online-Auswahl geht es ohne Abfrage zurück. Geht ein Mitspieler, verschwindet seine Figur
  und sein Platz wird frei.
- **Host beendet die Runde:** Wählt der Host während einer Runde mit Mitspielern „Runde beenden“ (Tür-Knopf, Esc, Select), endet
  die Runde für alle. Alle, der Host eingeschlossen, landen wieder in der Auswahl desselben Raums, behalten ihre Plätze und Figuren
  und sehen „Der Host hat die Runde beendet“; der Host kann sofort neu starten. Ins echte Hauptmenü geht er danach mit Esc oder
  „Zum Hauptmenü“ in der Auswahl. Die Abfrage sagt ihm das vorher.
- **Host fällt weg:** Schließt der Host den Tab oder bricht seine Verbindung ab, wird der Mitspieler, der am längsten im Raum ist,
  Host, und die Runde läuft weiter. Bricht seine Verbindung ab, springt das Spiel
  höchstens etwa eine Sekunde zurück. Alle sind danach eine Sekunde lang unverwundbar.

## Anzeige

### Im Spiel

- **Nichts liegt über dem Level:** Spielerzeilen, Ortsangabe, Verschlechterungen und Lebensbalken haben eigene Streifen. Am PC und quer liegt der
  Raum zwischen einem schmalen Streifen oben und einem unten (zu dritt und viert an einem Gerät unten zwei Zeilen); hochkant liegt er unter der
  Ortsangabe, der Rest darunter. Über dem Raum liegen nur die Steuerkreise am Touch-Gerät quer und die Sprechblasen.
- **Spielerzeilen:** Im unteren Streifen je Spieler an diesem Gerät eine Zeile, hochkant ganz unten unter den Steuerkreisen. Je Zeile:
  besiegte Gegner (Totenkopf, zählt den ganzen Lauf), Münzen und Schlüssel (feste Spalten), dahinter Herzen,
  blaue Herzen (ab 4, hochkant ab 2, als eines mit Anzahl), Totem und am Ende der Name der Waffe. Wird es zu mehreren eng, entfällt der Name der Waffe,
  danach bleiben nur Herzen und Münzen als Zahl. Mitspieler an anderen Geräten werden nicht angezeigt.
- **Verschlechterungen des Teams:** Sie stehen einmal gesammelt als lila Marken (je mit ihrem Sinnbild wie am Boden und dem Namen) rechts neben den
  Spielerzeilen, hochkant dicht unter dem Raum (bei mehreren Spielern mit „Für alle:“ davor, wenn Platz ist). Was nicht passt, wird zu „+3“.
- **Ortsangabe:** Oben rechts stehen Name der Ebene, ihre Nummer und der Raum, zum Beispiel „Garage · Ebene 7/9 · Raum 1/3“ (statt des
  Raums auch Laden oder Endgegner; am Handy im Hochformat zweizeilig).
- **Hinweis-Kasten:** Steht man neben etwas, zeigt ein Kasten Name, Wirkung, Preis und die Taste. Bei Waffen beschreibt er genau, wie
  sie schießen, und stellt Schaden, Schüsse je Sekunde, Reichweite und Schaden je Sekunde den Werten der eigenen Waffe gegenüber
  (grün besser, rot schlechter). Verschlechterungen und Verbesserungen sind eingerechnet.
- **Meldungen am Ort:** Meldungen erscheinen dort, wo etwas passiert: Aufheben, Truhe, Möbel, Verkauf, abgefangener Treffer oder
  „Zu wenig Münzen“ als kleine Sprechblase an der Stelle im Raum, die nach 1,5 bis 4,5 Sekunden verschwindet.
  „Schlüssel: Öffnet eine Truhe“ kommt nur bei den ersten drei Schlüsseln auf diesem Gerät, auch über mehrere Spiele hinweg.
- **Meldungen für alle:** Was alle betrifft (neuer Raum, Raum geschafft, Tür verriegelt, Fließband, Herz im Labyrinth, neuer Mitspieler,
  Hostwechsel), steht in einer einzigen kurzen Zeile (weiß mit rotem Rahmen), immer eine nach der anderen. Quer
  liegt sie im oberen Streifen links neben der Ortsangabe, bei Endgegnern unten neben den Spielerzeilen (stehen dort Verschlechterungen: oben auf der Wand).
  Im Hochformat erscheint sie im freien Streifen unter dem Raum.
- **Lebensbalken des Endgegners:** quer im oberen Streifen links neben der Ortsangabe, hochkant unter dem Raum; sein Name steht im Balken.
- **Bildausschnitt:** Querformat: der ganze Raum zwischen den Streifen. Hochformat: Der Raum füllt die obere Bildschirmhälfte (52 % der Höhe, höchstens
  1,7-fach) und die Kamera folgt dem Spieler; unten liegen die Daumenflächen.
- **Nah ran** (Einstellung, Vorgabe am Handy an): quer füllt der Raum die ganze Breite und die Kamera folgt nach oben und unten
  (mindestens 70 % der Raumhöhe bleiben sichtbar); hochkant bekommt er 60 % der Höhe (höchstens 2-fach). Alles wird damit etwa ein Viertel größer.
- **Pfeile am Rand:** Ist nicht der ganze Raum zu sehen, zeigt am Bildrand ein kleiner roter Pfeil zu jedem Gegner außerhalb, je weiter
  weg desto blasser; dicht beieinander werden sie zu einem. Der Endgegner hat einen größeren, pulsierenden Pfeil.
- **Große Fenster und Tablets:** Spielerwerte, Hinweise, Bereit-Kasten, Endbildschirm, Abfragen, Lexikon (hochkant nicht) und die Knöpfe oben rechts wachsen mit (bis 1,75-fach),
  am PC über 1280×720, am Tablet quer über 960×640, hochkant über 440×900. Hochkant wächst auch der Raum entsprechend. So ist alles auch am Fernseher vom Sofa aus lesbar.
- **Am Touch-Gerät:** Die Knöpfe oben rechts sind 42 statt 34 Punkte groß, Hinweise und Sprechblasen mindestens 13 Punkte hoch, Preise im
  Laden mindestens 10. Die Steuerkreise sind in Ruhe zurückhaltend, damit sie quer wenig vom Raum verdecken.

### Knöpfe oben rechts

Sie verdecken nichts: im Spiel liegen sie auf jedem Gerät in einer Reihe über dem Raum (quer flacher, dafür reicht die Tippfläche etwas über den Rand), im Hauptmenü quer in einer Reihe neben dem Titel.
Hochkant stehen sie im Hauptmenü untereinander, und die Karten beginnen erst darunter; auf kleinen Handys (unter 640 Punkten Höhe) liegen sie samt C64-Knopf in einer Reihe ganz oben, damit „Starten“ ins Bild passt.

**Kamera-Aussparung (Notch):** Meldet das Gerät verdeckte Ränder, rücken Knöpfe, Steuerkreise, Anzeige und das ganze Hauptmenü nach innen. Quer läuft der Raum darunter durch,
hochkant beginnt er darunter.

**Touch-Knöpfe quer:** „Benutzen“ ist nur zu sehen, wenn man vor etwas steht, das man benutzen oder kaufen kann. „Sprint“ liegt ganz unten auf der Wand. Die Kreise „Laufen“
und „Zielen + Schießen“ stehen im ersten Raum und bis man sie einmal benutzt hat, danach erscheinen sie nur unter dem Daumen. Hochkant sind immer alle da, dort liegen sie unter dem Raum.

**Gamepad fehlt (lokales Spiel):** Ist das Gamepad eines Spielers weg (abgezogen, Akku leer), hält das Spiel an und meldet, wessen es ist. Weiter geht es, sobald er
es anschließt und eine Taste drückt, mit einem anderen Gamepad nach dem Einrichten, oder mit „Spieler 2 fällt raus“: Dann spielen die übrigen weiter. Online hält nichts an.

- **Vollbild:** Ganz in der Ecke oben rechts sitzt in Auswahl und Spiel der Vollbild-Knopf; ein zweiter Klick (oder Esc) verlässt das
  Vollbild. Auf Geräten ohne Vollbild-Unterstützung (iPhone) fehlt der Knopf. Die Taste V schaltet ebenfalls um. In der Bereit-Runde
  steht zusätzlich ein großer Knopf „Vollbild einschalten“ im Kasten, solange das Vollbild aus ist (auch F11 zählt als an); er zählt
  nicht als „Bereit“.
- **Musik:** Direkt darunter schaltet ein Knopf mit Note die Musik aus und an (der Browser merkt sich die Wahl, Geräusche bleiben).
- **GitHub:** Im Hauptmenü führt ein Knopf mit GitHub-Zeichen in einem neuen Tab zum Quellcode.
- **Verlassen:** Während des Spiels sitzt dort ein Knopf zum Verlassen.

### Verlassen

Vor dem Verlassen (Tür-Knopf, Esc oder Select am Gamepad) fragt ein Fenster „Zurück zum Hauptmenü?“ mit
„Weiterspielen“ und „Zum Hauptmenü“. Online mit anderen heißt es „Runde verlassen?“, beim Host „Runde für alle beenden?“, der Knopf entsprechend. Ein zweites Esc heißt weiterspielen. Im Vollbild beendet Esc auch das Vollbild. Ein lokales Spiel ist so lange
angehalten, online läuft es weiter und die eigene Figur steht still. Nach dem Ende des Laufs kommt keine Abfrage.

- **Online, Mitspieler:** Er kommt zurück in die Online-Auswahl desselben Raums, seine Figur verschwindet aus der Runde, die anderen spielen
  weiter. Dort steht „Es läuft gerade eine Runde“ mit „Einsteigen“ (im nächsten Raum wieder dabei) und „Zum Hauptmenü“; erst damit
  verlässt er den Raum wirklich.
- **Online, Host mit Mitspielern:** Die Runde endet für alle, alle landen in der Online-Auswahl desselben Raums und können neu starten.
- **Allein oder lokal:** zurück ins Hauptmenü.

### Einstellungen und FPS

- **Einstellungen:** Das Zahnrad im Hauptmenü (bei den Knöpfen oben rechts) öffnet das Fenster
  „Einstellungen“ mit zwei Schaltern (an/aus): „Nah ran“ (siehe Bildausschnitt; Vorgabe an Handys ohne Maus an, sonst aus) und
  „Bilder je Sekunde (FPS) oben links anzeigen“. Der Browser merkt sich beide. „Fertig“, Esc oder ein Tipp
  daneben schließt es. Mit Tastatur oder Gamepad: hoch/runter wählt, Enter bzw. die Taste drückt; der Zeiger der Gamepads klickt die Knöpfe direkt.
- **FPS:** Ganz oben links steht klein die Zahl der Bilder je Sekunde, zweimal je Sekunde aktualisiert; im Lexikon fehlt sie. Sie
  erscheint nur, wenn sie in den Einstellungen eingeschaltet ist (Vorgabe aus, der Browser merkt sich die Wahl).

## Lexikon

Der Knopf „Lexikon“ im Hauptmenü (Taste L) öffnet ein Nachschlagewerk mit sechs Seiten:

| Seite | Inhalt |
|---|---|
| Charaktere | alle 18 mit Herzen, Tempo, Schaden, Startwaffe und Besonderheit |
| Waffen | alle 46 mit Wirkung, Schaden, Schüssen je Sekunde, Reichweite (als Zahl), Schaden je Sekunde und Preis |
| Fähigkeiten | 15 Verbesserungen und 22 Verschlechterungen, mit Preis bzw. Verkaufswert, dazu 5 Fundstücke (Herzen, Totem und Münzen) |
| Monster | 15 Gegner mit Leben, Tempo, Fundort und Münzen |
| Endgegner | die 9 Endgegner mit Angriffen und dem Leben auf ihrer Ebene |
| Level | die 9 Ebenen, 26 Möbel mit Wirkung (Sofa und Zweisitzer als eines; wer heilt, trägt oben rechts ein Herz, wer Münzen gibt, Münzen), Kampfraum, Trödelladen und 18 Spezialräume |

**Szenen.** Links neben jedem Eintrag läuft eine kleine Spielszene: Die Waffe schießt auf Staubmäuse, der Gegner jagt eine Figur,
im Raum spielt ein Bot. Die meisten Fähigkeiten zeigen zwei Spieler, oben ohne, unten mit der Wirkung (beim Sprint mit Ladebalken und Zähler, der alle 10 Sekunden neu beginnt); wo es nichts
vorzuführen gibt (etwa „Wucherzins“), steht ein Sinnbild. Endgegner kämpfen abwechselnd mit viel und mit wenig Leben.

**Kategorien.** Über drei Seiten stehen Knöpfe, die nur eine Kategorie zeigen, jeweils mit Anzahl. Sie bleiben beim Scrollen stehen.

| Seite | Kategorien |
|---|---|
| Fähigkeiten | Alle, Verbesserungen, Verschlechterungen, Fundstücke; neben dem Namen steht dort das Sinnbild, das am Boden liegt |
| Level | Alle, Ebenen, Räume (auch Laden und Spezialräume), Möbel |
| Waffen | Alle, Nahkampf (7), Fernkampf (39) und darunter Geradeaus (8), Streuung (11: Fächer und mehrere Richtungen) und Spezial (20: lenken, abprallen, explodieren, bremsen, liegen bleiben) |

**Bedienung.** Wischen, Mausrad, Pfeile hoch/runter oder Stick scrollen; links/rechts wechselt die Seite; Esc, der Knopf
oben links oder (X) geht zurück. Im Online-Raum gibt es den Knopf nicht.

## C64-Modus

Der Knopf „C64 Modus“ im Hauptmenü (oben links, hochkant unter dem Titel; leuchtet, solange er an ist) stellt Bild **und** Musik um. Im Spiel sitzt er klein als „C64“ in der Knopfreihe oben rechts,
und die Abfrage vor dem Verlassen (Esc, am Gamepad Select) hat denselben Schalter. So lässt sich jederzeit umschalten, ohne den Lauf zu verlassen. Vorgabe ist aus, der
Browser merkt sich die Wahl. Ausgeschaltete Musik bleibt aus. Am Spiel selbst ändert sich nichts, im Mehrspieler entscheidet jeder für sich.

- Raum, Figuren und Lexikonbilder bestehen aus groben Bildpunkten (der Raum aus 320 × 180) in den 16 Farben des C64.
- Boden und Möbel mischen Zwischentöne als Punktraster. Figuren, Geschosse und Beute haben kein Raster, dafür einen schwarzen Umriss.
- Anzeige und Menüs bleiben scharf, in denselben Farben und mit Schreibmaschinenschrift. Dazu kommen feine Röhrenzeilen,
  aber nur hinter der Schrift. Schrift ist hell und kräftig mit schwarzem Rand, für Rot und Lila in einem helleren Ton als die 16 Farben, damit sie am Handy lesbar bleibt.

## Musik

- **Menü und Räume:** Hauptmenü (auch Lexikon, Warteraum und Bereit-Runde) und normale Räume haben je ein eigenes Stück über 16 Takte,
  beide mit derselben Melodie: im Menü gemütlich in Dur, im Spiel flott in Moll. Das Raumstück läuft ohne Neuanfang von Raum zu Raum weiter.
  Ist ein Raum geschafft, und im Laden, bleiben davon nur Bass, Akkorde und ein leiser Takt.
- **Spezialräume und Endgegner** haben eigene Musik bis zum letzten Gegner, in Labyrinth und Lava bis zum Ausgang.
- **Zwei Fassungen:** Jedes Stück gibt es normal und im C64-Klang (drei Stimmen, eigene Begleitung, mindestens acht Takte), umgeschaltet mit dem C64-Modus.
- **Kampfruf:** Beginnt ein Kampf gegen einen Endgegner, ertönt zuerst ein Kampfruf (Tuba, Blech, Paukenwirbel, gut 6 Sekunden, auch im
  C64-Klang), dann setzt seine Musik ein. Einmal je Endgegner-Raum.
- **Wut:** Unter halbem Leben des Endgegners wird seine Musik 12 % schneller, und (wie er selbst) wütender: Eine Stimme kommt dazu (in der
  C64-Fassung des Schleudergangs nur das Tempo).
- **Game Over:** Sind alle ausgeknockt, jault zur Kreisblende eine Posaune ab, dann torkelt ein alberner Trauermarsch mit Kazoo, Tuba und Lotusflöte, bis man zurück ins Menü geht.
- **Stille:** Auf dem Siegbildschirm ist Ruhe. Der Browser erlaubt Ton erst nach dem ersten Klick oder Tastendruck.

| Wo | Stück |
|---|---|
| Hauptmenü | das CouchFight-Thema, gepfiffen, mit Schwung |
| Normale Räume, Laden | dasselbe Thema in Moll, mit Marimba und Bläsern |
| Game Over | abstürzende Jammerposaune, dann ein alberner Trauermarsch mit Kazoo |
| Labyrinth | Schleichmusik auf Zehenspitzen |
| Lava | treibend, mit Marimba |
| Rutschpartie | Eislauf-Walzer mit Ausrutschern |
| Mottenalarm | schwirrender Schwarm, in den letzten fünf Sekunden schneller |
| Schatzkammer | glitzernd und fröhlich, zum Schluss schneller; fällt die Tür zu, wechselt sie zu Alarm |
| Fließband | stampfende Fabrik |
| Kissenschlacht | alberne Blaskapelle mit Kazoo |
| Handgemenge | Saloon-Boogie mit Blech |
| Wackelkontakt | Gruselmusik, klingt dumpf, solange das Licht aus ist |
| Doppelgänger | Western-Duell mit Pfeifen |
| Mottennester | summendes Brummen mit Kazoo |
| Geisterstunde | langsamer Spuk im Dreiertakt |
| Schaumparty | perlende Glöckchen |
| Pfefferregen | scharfe, schnelle Bläser |
| Waschtag | gemütliche Tuba mit Schwung |
| Schweinejagd | Hetzjagd mit Marimba |
| Ungebetene Gäste | Marsch mit Türklingel, in der letzten Welle schneller |
| Tanzfläche | Disco mit Oktavbass |
| Wollmaus-König | schwerer, bedrohlicher Marsch |
| Brummbär Balduin | Spieluhr-Marsch mit Glöckchen |
| Toaster-Tyrann | harte Maschinenmusik |
| Zwergenkönig Zipfel | flotte Polka mit Pfeifen |
| Quietsche-Admiral | Seemannslied bei Sturm, mit Quietschen |
| Laken-Lord | Spukwalzer mit Chor |
| Schleudergang | schnelle Actionmusik |
| Magnet-Magnus | stampfende Werkstattmusik |
| Fischkopf Flossbert | blubbernder Tiefsee-Walzer |

## Endbildschirm

Erscheint nach Sieg („Geschafft!“, mit Konfetti und Fanfare) und Niederlage („Ausgeknockt!“).

- **Kreisblende:** Fällt der letzte Spieler, bleibt alles kurz stehen; er liegt am Boden, über ihm kreisen Sterne. Dann zieht sich ein schwarzer Kreis um ihn zu,
  hält kurz an und schnappt zu. Die Game-Over-Musik beginnt sofort: Zu ihren vier fallenden Posaunentönen schließt sich der Kreis, auf den fünften, langen
  ist alles schwarz. Nach 2,6 Sekunden kommt „Ausgeknockt!“.

- **Oben:** Zeit, geschaffte Räume, besiegte Endgegner, Gegner des ganzen Laufs und die Schwierigkeit (dahinter der Ultra Couch Mode, wenn er an war).
- **Je Spieler:** besiegte Gegner, Schaden, Schüsse (Abzüge), kassierte Treffer, wie oft ausgeknockt, gesammelte Münzen, aufgehobene
  Verschlechterungen und Verbesserungen. Zu mehreren ist der beste Wert jeder Zeile golden (außer bei Schüssen). Online sehen alle dieselben Zahlen.
- **Zurück:** Darunter pulsiert ein großer grüner Knopf „Zurück zum Hauptmenü“ (Tippen oder Klicken geht überall, dazu Enter und (A)). Die ersten
  1,2 Sekunden (nach der Kreisblende) ist er blass und nimmt nichts an, damit niemand das Ende beim Schießen wegklickt. Online drückt nur der Host,
  die anderen lesen dort „Warte auf den Host …“.

## Noch nicht enthalten

- Mehrspieler online: private Räume
- eigene Gegnerarten für Badezimmer, Keller, Garage und Unterwasserwelt, Nebenräume hinter verschlossenen Türen, andere Raumformen
- eigene Sonderfähigkeit je Charakter (bisher nur unterschiedliche Startwerte)
- Versus-Modus, Bestenliste, Tages-Seed
- Lautstärkeregler
