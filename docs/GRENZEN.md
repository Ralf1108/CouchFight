# Bekannte Grenzen

Was noch nicht geht, noch nicht gemessen oder noch nicht von Menschen beurteilt ist. Wird hier etwas erledigt oder kommt etwas dazu, die Liste anpassen.

## Spielablauf

- Gegner haben nur in Labyrinth und Lava eine Wegsuche, sonst nur ein seitliches Ausweichen, wenn sie festhängen.
- Labyrinth und Lava im Handy-Querformat: Steht man vor etwas zum Benutzen, liegt der Knopf „Benutzen" über dem rechten Rand, also nahe am Ausgang.
- Die Kamera im Hochformat folgt dem Mittelpunkt aller Spieler; für mehrere Spieler ist das Querformat gedacht. Mit „Nah ran“ gilt das
  auch quer: Laufen Spieler an einem Gerät weit auseinander, kann einer oben oder unten aus dem Bild geraten.
- „Nah ran“, die Pfeile am Rand und die größeren Knöpfe sind nur in Handygröße im Browser geprüft, nicht auf echten Geräten.
- Das Handgemenge ist nur mit Bots gemessen (Dauer und Schaden etwa wie im Kampfraum), noch nicht von Menschen gespielt.
- Die Bereit-Runde vor Spezialräumen ist lokal geprüft, online nicht mit mehreren Geräten. Verlassen, Wieder-Einsteigen, Hostwechsel danach
  und Rückkehr nach einem Verbindungsabbruch sind mit bis zu fünf Fenstern auf einem Rechner geprüft, nicht mit echten Geräten.
- Die Meldung für zu alte Browser ist nur simuliert (fehlende Funktionen im aktuellen Edge), nicht in einem wirklich alten Browser geprüft.
- Kamera-Aussparung (Notch) und Gamepad-Ausfall sind nur im Browser simuliert, nicht an echten Geräten geprüft. Quer kann die Aussparung einen schmalen Streifen des Bodens am Rand verdecken.
- Fällt online ein Gamepad aus, gibt es keine Meldung; die Figur steht, bis es wieder da ist.
- Beute kann unter einem Möbelstück landen, wenn ein fliegender Gegner dort stirbt. Münzen, Herzen und
  Schlüssel zieht der Magnet heraus, der Rest ist vom Nachbarfeld aus greifbar.

## Balance: noch nicht von Menschen beurteilt

- Balancing ist ungetestet durch Menschen. Der Test-Bot scheitert allein meist am ersten Endgegner, er sammelt allerdings
  jede Verschlechterung ein und weicht keinem Geschoss aus. Wie oft goldene und blaue Herzen und das Totem fallen, ist nur mit Bots
  gemessen (mit aufgefüllten Herzen über die damals acht Ebenen: rund 23 normale, 4 goldene, 7 blaue, 1 Totem je Lauf).
- Der Übungsraum (erster Raum) hat auf „Unmöglich" 15 Kakteen; der Bot, der nicht ausweicht, stirbt dort meist. Ob er für Einsteiger leicht genug ist, hat noch kein Mensch beurteilt.
- Verbesserungen summieren sich, jede höchstens zweimal (Magnetgürtel einmal). Wie stark das bis Ebene 9 macht, hat noch niemand beurteilt.
- Möbel mit Wirkung: Wirkung und Abgleich sind getestet, Stärke, Nachladezeiten und die eine Sekunde Danebenstehen noch nicht von Menschen beurteilt.
- Game-Over-Musik: Lautstärke gemessen, den Klang hat noch kein Mensch beurteilt.
- Tanzfläche: Zeiten und Tempo der Feuerwand sind nur mit dem Bot geprüft (er kommt mit wenigen Treffern durch, wer stehen bleibt, verliert fast jede Runde ein Herz). Ob das für Menschen zu leicht oder zu schwer ist, ist offen.
- Kleeblätter (Glück ×1,2 je vierblättrigem, ×0,5 beim dreiblättrigen) und die zusätzlichen Räume auf Schwer und Unmöglich sind getestet, aber noch nicht von Menschen beurteilt.
- Zu mehreren: 35 % mehr Gegner je weiterem Spieler, Endgegner mit 40 % mehr Leben und Nebenangriff, Münzen für alle, die leben. Gemessen nur mit Bots
  (Endgegner zu viert in gut der halben Zeit, jeder etwa halb so viel Schaden wie allein). Die Ladenpreise sind zu mehreren nicht angepasst.

## Inhalte

- Die vier neueren Themen (Kinderzimmer, Garten, Dachboden, Garage) haben eigene Möbel und Endgegner, aber keinen
  Teppich und je nur eine eigene Gegnerart (Garage keine). Die Unterwasserwelt (Ebene 9) hat eigene Möbel und den Fischkopf, aber keine eigene Gegnerart
  (sie leiht sich die Seifenblase aus dem Garten), und ob sie als Schluss schwer genug ist, hat noch kein Mensch gespielt. Auch die Schwierigkeitsstufen hat noch kein Mensch beurteilt. Stärke der neuen Endgegner, Waffen und Fähigkeiten ist von Menschen noch nicht beurteilt.
- Die Charaktere unterscheiden sich nur in Startwerten, eine eigene Sonderfähigkeit haben sie noch nicht.

## Mehrspieler online

- Mehrspieler online: geprüft mit Bots über den lokalen Relay, auch 2 + 2 und 3 + 3 Spieler. Von Hand gespielt hat Ralf über den echten Relay
  und im selben WLAN mit Desktop-Firefox und Android-Firefox: Mit Standard-Einstellungen läuft die Leitung dort über die öffentliche Adresse
  („Internet (direkt)“), erst ohne versteckte Adressen und mit Firefox in der Windows-Firewall freigegeben über das Heimnetz („WLAN (direkt)“).
  Andere Browser, iPhones und Netze zwischen verschiedenen Orten sind noch nicht von Hand geprüft.
  Weitere Grenzen in MULTIPLAYER.md.

## Geräte und Technik

- Gezielt geprüft wurde im Browser nur per Screenshot und im Demo-Modus (Edge). Von Hand gespielt ist bisher mit Firefox am PC und auf Android
  (siehe „Mehrspieler online“); echte Gamepads und iPhones sind ungeprüft.
- Gamepads: Einrichtung, Zeiger in den Menüs und Spiel mit zwei nachgebildeten USB-Gamepads geprüft (`navigator.getGamepads` ersetzt), mit echten noch nicht. Schultertasten,
  die ein Gerät nur als Achse meldet, lassen sich nicht belegen.
- Leistung: gemessen nur am PC (`shots/stress.html`, nicht im Repo, mit dem DevTools-Protokoll ausgewertet); Boden und Wände liegen je Raum in einer eigenen Leinwand,
  im Spiel, im Lexikon und in der Händler-Vorschau (Zahlen in IMPLEMENTATION.md). Auf echten Handys ist das noch nicht gemessen.
- C64-Modus: Tempo nur am PC gemessen, auf echten Handys noch nicht.
- Musik: Lautheit, Takt und Umschalten sind gemessen, der Klang ist noch nicht von einem Menschen beurteilt (auch der Kampfruf vor dem Endgegner nicht).
- Wiki: wird nicht von selbst aktuell. Nach Änderungen an Lexikon, Werten oder Szenen neu erzeugen und pushen (siehe „Wiki“ in [CLAUDE.md](../CLAUDE.md)).
- **Farbeimer und Noanator** (Dezember 2026): Stärke und Preis sind gerechnet, noch nicht von Menschen beurteilt.
- **README-Bilder** `online`, `meldungen`, `unmoeglich`, `sieg` und `kueche` zeigen noch die alte Anzeige mit Leisten auf dem Raum.
