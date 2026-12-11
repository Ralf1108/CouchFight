# CouchFight – Spezifikation

Stand: erste spielbare Version (0.1). Diese Datei beschreibt, was das Spiel tut. Technik und Arbeitsweise
stehen in [CLAUDE.md](CLAUDE.md). Alle Zahlen liegen in `src/sim/data.js` oder oben in `src/sim/game.js`.

## Idee

Ein Raum voller Gegner, von oben gesehen. Man läuft mit einem Stick und zielt mit dem anderen. Sind alle
Gegner besiegt, öffnet sich die Tür zum nächsten Raum.

Der Kern ist ein Tauschgeschäft: Gegner lassen **Artefakte** fallen. Ein Artefakt bringt nur einen Nachteil,
solange man es trägt. Der Trödler im Laden zahlt dafür aber viel Geld. Wer gierig sammelt, kämpft
geschwächt bis zum nächsten Laden – wer nichts nimmt, kann sich dort nichts leisten.

Vorbild für diese Mechanik ist „Blazing Beaks". Übernommen ist nur das Prinzip; Thema, Figuren, Namen,
Grafik und Räume sind eigene: Sofakissen-Helden räumen ein Wohnzimmer auf.

## Ablauf

1. **Lobby.** Jedes Eingabegerät tritt mit einem Tastendruck bei, bis zu vier Spieler. Ein zweiter Druck
   startet. Am Handy startet das erste Tippen sofort.
2. **Ebene.** Eine Ebene besteht aus sechs Räumen in fester Reihenfolge:
   Kampf, Kampf, Laden, Kampf, Kampf, Boss.
3. **Raum.** Gegner erscheinen mit knapp einer Sekunde Vorwarnung (roter Kreis). Die Tür oben in der Mitte
   öffnet sich, wenn kein Gegner mehr lebt. Wer durchläuft, nimmt alle Spieler mit; liegen gebliebene
   Beute verfällt.
4. **Nach dem Boss** beginnt die nächste Ebene: Gegner haben je Ebene 35 % mehr Leben, je Raum kommen zwei
   Gegner dazu.
5. **Ende.** Sind alle Spieler ausgeknockt, ist die Runde vorbei. Es gibt keinen dauerhaften Fortschritt.

## Spieler

| Wert | Größe |
|---|---|
| Leben | 4 Herzen |
| Lauftempo | 1,7 Einheiten je Tick (Raum: 480 × 272 Einheiten) |
| Sprint | 9 Ticks mit Tempo 5, dabei unverwundbar, danach 55 Ticks Pause |
| Nach einem Treffer | 60 Ticks unverwundbar |
| Aufheben | Münzen, Herzen, Schlüssel automatisch (Magnet ab 42 Einheiten); alles andere mit „Nehmen" in 22 Einheiten Nähe |

Jeder Treffer kostet ein Herz. Im Koop steht ein ausgeknockter Spieler im nächsten Raum mit einem Herz
wieder auf. Münzen, Schlüssel, Waffe und Artefakte hat jeder Spieler für sich.

### Steuerung

| | Laufen | Zielen | Schießen | Sprint | Nehmen/Kaufen |
|---|---|---|---|---|---|
| Tastatur + Maus | WASD / Pfeile | Maus | linke Maustaste | Leertaste / Shift | E / F |
| Gamepad | linker Stick | rechter Stick | RT / RB oder Stick voll durchdrücken | A / LT / LB | X / Y |
| Touch | linker Daumen | rechter Daumen | automatisch beim Zielen | Knopf „Sprint" | Knopf „Nimm" |

## Artefakte

Jedes Artefakt wirkt, solange es getragen wird. Der Trödler kauft alle auf einmal.

| Artefakt | Nachteil | Wert |
|---|---|---|
| Bleigewicht | 25 % langsamer laufen | 30 |
| Stumpfes Pulver | 30 % weniger Schaden | 30 |
| Träger Abzug | 30 % langsamer schießen | 30 |
| Zitterhand | Schüsse streuen stark | 25 |
| Trübe Linse | Sicht nur noch im Umkreis von 70 Einheiten | 35 |
| Herzloser Fluch | Gegner lassen keine Herzen fallen (gilt für alle) | 35 |
| Löchriger Beutel | keine Münzen aufheben | 40 |
| Glasherz | ein Herz weniger | 45 |

Mit dem Löchrigen Beutel bekommt man beim Verkauf trotzdem Geld. Ein Artefakt, das gerade jemand trägt
oder das im Raum liegt, fällt nicht noch einmal, solange andere frei sind.

## Beute

Normale Gegner lassen Münzen fallen und mit einem Wurf zusätzlich: Herz 7 %, Schlüssel 3 %, Artefakt 4 %.
Dazu lässt in der Hälfte der Kampfräume (zufällig) der letzte Gegner sicher ein Artefakt fallen. Der allererste Raum liefert
immer ein Artefakt und einen Schlüssel, der zweite immer eine Truhe – so sieht man die Mechanik sofort.
Kartons zerbrechen bei einem Treffer und enthalten in 35 % der Fälle eine Münze.

**Truhen** stehen in 40 % der Kampfräume und kosten einen Schlüssel:

| Inhalt | Chance |
|---|---|
| Waffe | 35 % |
| 8–12 Münzen | 25 % |
| Verbesserung | 20 % |
| Fünf Knallmotten | 20 % |

## Laden

Der dritte Raum jeder Ebene. Keine Gegner, die Tür ist offen. Der Trödler kauft Artefakte. Im Angebot:
eine zufällige Waffe, eine zufällige Verbesserung, ein Herz (8 Münzen) und ein Schlüssel (10 Münzen).

| Verbesserung | Wirkung | Preis |
|---|---|---|
| Flinkfuß | +15 % Lauftempo | 25 |
| Scharfschliff | +25 % Schaden | 30 |
| Schnellfinger | +20 % Feuerrate | 30 |
| Zusatzherz | +1 maximales Herz, sofort gefüllt | 35 |

## Waffen

Munition ist unbegrenzt. Man trägt eine Waffe; beim Tausch bleibt die alte liegen.

| Waffe | Schaden | Pause (Ticks) | Besonderheit | Preis |
|---|---|---|---|---|
| Erbsenpistole | 2 | 15 | Startwaffe | – |
| Streubüchse | 5 × 1,5 | 38 | Fächer, kurze Reichweite | 30 |
| Rattermax | 1 | 6 | Dauerfeuer, ungenau | 35 |
| Flummiwerfer | 2 | 22 | prallt viermal ab | 40 |
| Korkenkanone | 5 | 50 | explodiert im Umkreis von 26 Einheiten | 45 |

## Gegner

| Gegner | Leben | Verhalten |
|---|---|---|
| Staubmaus | 5 | läuft in Schlangenlinien auf den nächsten Spieler zu |
| Knallmotte | 2 | fliegt über Möbel, explodiert beim Spieler (1 Herz) |
| Stachelkaktus | 7 | hält Abstand, schießt alle 1,3–2,2 s einen Stachel (ab Raum 2) |
| Saugrobo | 10 | kündigt mit roter Linie an, rast dann geradeaus (ab Raum 4) |
| Wollmaus-König (Boss) | 140 | Kugelkranz mit 12 Schüssen, Dreierschuss auf den Spieler, ruft Knallmotten; unter halbem Leben schneller und 16 Schüsse |

Ein Kampfraum hat 5 Gegner plus einen je Raumnummer (höchstens 4 mehr) plus zwei je weiterer Ebene.

## Räume

30 × 17 Kacheln zu je 16 Einheiten, außen Wand, Tür oben in der Mitte, Start unten in der Mitte.
Kampfräume bekommen 3–6 Gruppen Hocker (fest) und 4–9 Kartons (zerstörbar). Startplatz und Weg zur Tür
bleiben frei. Ein Raum wird neu gewürfelt, wenn die Tür nicht erreichbar ist oder weniger als 90 % des
Bodens zusammenhängen. Der Bossraum hat vier feste Hocker-Paare.

Gleicher Seed ergibt die gleiche Raumfolge.

## Anzeige

Oben links je Spieler: Herzen, Münzen, Schlüssel, Waffe, darunter die getragenen Artefakte als lila Marken.
Oben rechts: Ebene und Raum. Steht man neben etwas, zeigt ein Kasten Name, Wirkung, Preis und die Taste.
Ereignisse erscheinen als kurze Meldung. Im Hochformat füllt der Raum die obere Bildschirmhälfte und die
Kamera folgt dem Spieler; unten liegen die Daumenflächen.

## Noch nicht enthalten

- Netzwerk-Mehrspieler (vorbereitet, siehe CLAUDE.md)
- verschiedene Figuren mit eigenen Fähigkeiten
- mehr Artefakte, Waffen, Gegner und Raumformen; Nebenräume hinter verschlossenen Türen
- Versus-Modus, Bestenliste, Tages-Seed
- Musik, Einstellungen, Pause
