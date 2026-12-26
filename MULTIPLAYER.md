# CouchFight – Mehrspieler online

Wie der Netz-Mehrspieler gebaut ist. Die Regeln aus Spielersicht stehen in [SPEC.md](SPEC.md)
(Abschnitt „Mehrspieler online"), der übrige Aufbau in [IMPLEMENTATION.md](IMPLEMENTATION.md).

## Überblick

```
Mitspieler                         Relay (BlindSwitch)                Host
input.js ─► Eingabe (5 Bytes/Tick) ─────────────────────────────────► host.js ─► step(state, inputs)
replica.js ◄── Schnappschuss + Ereignisse (20 je Sekunde) ◄────────── host.js ◄─ state + events
   │ Kopie des Zustands, gleiche Form
   ▼
render.js / audio.js (unverändert)
```

- **Der Host rechnet das Spiel.** Er ruft `step()` auf wie im lokalen Spiel. Nur er entscheidet über Treffer,
  Schaden, Beute und Raumwechsel.
- **Mitspieler schicken nur Eingaben** und zeigen eine Kopie des Zustands (`replica.js`). Die Kopie hat
  dieselbe Form wie der echte Zustand, deshalb zeichnet `render.js` sie ohne Sonderfall.
- **Kein Gleichschritt:** Die Browser müssen nicht bitgleich rechnen. Was abweicht, zieht der nächste
  Schnappschuss gerade.

| Datei | Aufgabe |
|---|---|
| `src/net/blindswitchClient/` | Kopie der Bibliothek BlindSwitchClient: `connect.js` (wählt den besten Weg), `relay.js` (Relay, Raumkennung, Rechenaufgabe), `direct.js` (WebRTC), `secure.js` (Verschlüsselung). Nicht hier ändern, siehe unten |
| `src/net/codec.js` | Binärformat für Eingaben und Schnappschüsse, `NET_VERSION` |
| `src/net/seats.js` | Warteschlange: wer spielt mit, wer wartet, wer hat welche Figur |
| `src/net/host.js` | Host: sammelt Ereignisse, verwaltet die Eingaben der Mitspieler, baut Schnappschüsse |
| `src/net/replica.js` | Mitspieler: Kopie des Zustands, Vorhersage der eigenen Figuren, Glättung |
| `src/client/main.js` | Raum, Auswahl, Rollen (lokal, Host, Mitspieler) |

`src/net/` ist wie `src/sim/` frei von DOM und läuft in Node (nur `WebSocket` wird gebraucht, das Node kennt; `blindswitchClient/direct.js` nimmt
`RTCPeerConnection` aus dem Browser, im Test eine Nachbildung).

## Relay und Raum

[BlindSwitch](https://github.com/Ralf1108/Blindswitch) reicht Nachrichten zwischen den Mitgliedern eines
Raums weiter und kennt das Spiel nicht. Der Client dazu ist die Bibliothek BlindSwitchClient (`D:\Projects\BlindSwitchClient`,
https://github.com/Ralf1108/BlindSwitchClient). CouchFight hat eine Kopie in `src/net/blindswitchClient/`: Änderungen dort machen,
testen, committen und die vier Dateien herüberkopieren (Stand: `VERSION` in `connect.js`).

- **Adresse:** von `localhost` aus `ws://localhost:8090`, sonst der Relay auf Azure in Frankfurt (Germany West Central, bis 19.12.2026 Schweden)
  (`wss://blindswitch.icyfield-924dbacc.germanywestcentral.azurecontainerapps.io`). `?relay=` überschreibt beides.
  Der Azure-Relay nimmt nur Seiten von `ralf1108.github.io` an; lokal braucht man deshalb den eigenen Relay.
- **Raum:** Es gibt einen gemeinsamen Raum: Name `CouchFight v<NET_VERSION>` und Passwort `PASSWORD` in `main.js`. Beide
  stehen offen im Quelltext – der Raum ist öffentlich gemeint. `?room=` setzt einen anderen Namen (für Tests,
  damit man nicht in ein echtes Spiel gerät).
- **Verschlüsselung (ab BlindSwitchClient 1.6.0; neue Schlüssel bei jedem Ein- und Austritt):** Weil `connect()` ein Passwort bekommt, ist alles Ende zu Ende
  verschlüsselt (`secure.js`). Der Relay sieht statt Name und Passwort nur eine abgeleitete Kennung (PBKDF2, 2 × 600 000
  Runden, auf dem Handy ein, zwei Sekunden beim ersten Betreten; Anzeige „Verschlüssele …“) und nur versiegelte Bytes; jede
  Verbindung hat eigene Schlüssel. Da das Passwort öffentlich ist, schützt das vor dem Mitlesen durch Betreiber und
  Netz, nicht vor jemandem, der den Quelltext liest und sich dazwischen setzt. Ein Mitglied erscheint in `members` erst,
  wenn die Schlüssel getauscht sind (einen Moment nach dem Relay). Packen geschieht jetzt vor dem Versiegeln, lange
  Nachrichten gehen in Teilen.
- **Version:** `NET_VERSION` steckt im Raumnamen und damit in der Kennung. Stände mit anderem Datenformat landen so in
  verschiedenen Räumen. Bei jeder Änderung am Format oder an der Reihenfolge der Listen in `data.js`
  (Waffen, Gegner, Verschlechterungen, Verbesserungen werden als Nummer übertragen) hochzählen.
- **Neuer Raum:** Ist der Raum leer, verlangt der Relay eine Rechenaufgabe (etwa 2^18 Hashes). `relay.js`
  löst sie mit eigenem SHA-256 in Häppchen, damit die Seite nicht stehen bleibt.
- **Host:** Der Relay nennt den Host: das Mitglied, das am längsten im Raum ist. Geht es, rückt das nächste nach.
- **Höchstens 6 Geräte je Raum:** `ROOM_DEVICES` in `main.js`, als Option `maxMembers` an den BlindSwitchClient (ab 1.9.0). Der Relay
  (ab 1.2.0) prüft es und weist das siebte Gerät mit `full` ab („Der Raum ist voll.“). Gezählt werden Geräte, nicht Spieler: Es spielen
  höchstens vier, wer darüber ist, wartet im Raum. Ein älterer Relay kennt die Angabe nicht, dann gilt seine eigene Grenze.
- **Grenzen des Relays:** 16 Mitglieder je Raum (auf Azure), 16 kB je Nachricht, 600 Nachrichten und 64 kB je Sekunde
  und Mitglied (gezählt je Empfänger), ein leerer Raum schließt nach 15 Minuten Stille.

## Direkte Leitungen (BlindSwitchClient)

Ohne sie läuft jedes Paket über den Relay in Frankfurt, auch zwischen zwei Handys im selben WLAN. `connect()` aus der
Bibliothek nimmt selbst den besten Weg; `main.js` ruft nur das auf. Die Bibliothek kennt das Spiel nicht, ihr README beschreibt
Benutzung und Optionen. Hier kurz, was davon für CouchFight gilt:

- **Lebenszeichen (ab BlindSwitchClient 1.5.0):** Der Relay schließt einen Raum nach 15 Minuten ohne Verkehr über ihn.
  Laufen alle Spieler direkt, schickt deshalb jeder nach 4 Minuten ohne eigenen Relay-Verkehr ein 6-Byte-Lebenszeichen
  über den Relay; der Raum bleibt offen.
- **Packen auf dem Relay (ab BlindSwitchClient 1.4.0):** Was über den Relay geht, packt die Bibliothek mit Deflate, wenn es dadurch
  kleiner wird (ab 90 Zeichen oder Bytes; Schnappschüsse 15–25 % kleiner, die Sicherung für den nächsten Host etwa 75 %). Über 15 kB
  wird geteilt. Text und Binärpakete bleiben in ihrer Reihenfolge (eine Warteschlange je Richtung). Über direkte Leitungen wird nicht gepackt.
  Das Format auf dem Relay hat sich damit geändert, deshalb `NET_VERSION` 27.
- **Aufbau:** Sobald zwei Geräte im selben Raum sind, ruft das mit der kleineren Nummer das andere an (WebRTC, ein Datenkanal
  je Paar, zuverlässig und in Reihenfolge). Angebot, Antwort und Adressen gehen als Nachricht `{ $rtc: … }` über den Relay;
  beim Spiel kommen sie nicht an. Jedes Paar im Raum verbindet sich, nicht nur mit dem Host: Fällt der Host weg, steht die
  Leitung zum Nachfolger schon.
- **Adressen:** Im selben WLAN genügt die eigene Adresse im Heimnetz. Für den Weg übers Internet fragt der Browser zwei
  öffentliche STUN-Server (Google `stun.l.google.com:19302`, Cloudflare `stun.cloudflare.com:3478`; Liste `STUN`), unter welcher
  Adresse er von außen zu sehen ist. Sie sehen dabei nur die öffentliche IP-Adresse, durch sie laufen keine Spieldaten.
  `?stun=0` lässt sie weg (dann direkt nur im selben Netz).
- **Wechsel ohne Überholen:** Steht der Kanal, schickt jede Seite „go“ über den Relay und hält ihre weiteren Nachrichten an
  diesen Partner zurück. Der Partner hat beim Eintreffen von „go“ alles verarbeitet, was vorher über den Relay kam, und
  antwortet „ok“ über den neuen Kanal; erst dann geht der Rückstau direkt hinaus. Kommt „ok“ nicht binnen 4 s, bleibt es beim Relay.
- **An alle:** Ist kein Partner direkt verbunden, geht eine Nachricht wie bisher einmal an den Relay. Sonst bekommt jeder Partner
  seine eigene, direkt oder über den Relay.
- **Rückfall:** Klappt die Leitung nicht (manche Firmen- und Mobilfunknetze sperren das) oder reißt sie ab, läuft es zu diesem
  Partner über den Relay weiter, ohne neuen Versuch. Ohne WebRTC im Browser läuft alles über den Relay. `?direct=0` schaltet den
  Baustein ab.
- **Anzeige:** In der Online-Auswahl steht unter den Knöpfen „Verbindung: WLAN (direkt)“, „Verbindung: Internet (direkt)“, „Verbindung: Internet (über den Server)“ oder „Verbindung: gemischt – 1 WLAN, 1 über den Server“ (`connLabel()` in `main.js`, aus `ways()` der Bibliothek: sie liefert die Art der Verbindung als festen Wert, das Spiel übersetzt ihn nur). Im Spiel selbst steht nichts davon. Mit `?netinfo=1` kommen je Mitspieler zwei Zeilen aus `info(peer)` der Bibliothek dazu (Zustand, ICE, benutzter Weg, eigene und fremde Adresstypen, Rückfallgrund).
- **Fehlersuche „Internet (direkt)“ im selben WLAN:** Beobachtet mit Firefox auf einem Windows-PC und Firefox auf Android an einer
  FRITZ!Box: Der Weg lief `srflx → srflx` (über die öffentliche Adresse der Fritzbox und gleich zurück, etwa 0 ms), mit `?stun=0` blieb
  alles auf dem Server. Zwei Hürden, beide am PC:
  1. **Versteckte Adressen:** Firefox nennt seine Heimnetz-Adressen nur als Zufallsnamen `….local`, und keine Seite konnte den Namen der
     anderen auflösen. Es reicht, eine Seite umzustellen: `about:config` → `media.peerconnection.ice.obfuscate_host_addresses` = `false`
     (dann kann jede Webseite diese Heimnetz-Adresse lesen).
  2. **Firewall:** Danach kamen die Prüfpakete des Handys unaufgefordert am PC an, und die Windows-Firewall verwarf sie. Abhilfe:
     Netzwerkprofil „Privat“ und Firefox für private Netzwerke zulassen (Windows-Sicherheit → Firewall → Zugriff von App durch Firewall zulassen).
  Danach lief der Weg `host → prflx`, die Anzeige zeigte „WLAN (direkt)“. Spürbar schneller ist das nicht; der Umweg über die Fritzbox reicht.
- **Gemessen** mit drei Fenstern über den lokalen Relay (Bots, Lobby und erster Raum): über den Relay liefen 7,7 kB statt 162 kB
  ohne direkte Leitungen. Welche Geräte und Netze von Hand geprüft sind, steht in [docs/GRENZEN.md](docs/GRENZEN.md).

## Auswahl im Raum

Nachrichten als JSON über den Relay:

| Nachricht | Von | Inhalt |
|---|---|---|
| `hello` | jedem, nach jeder Änderung der Mitgliederliste und der eigenen Spieler | `{ n, players: [{ id, char, out, ready, key }] }` – `id`: Nummer des Geräts in diesem Browser, `out`: herausgenommen, `ready`: „Bereit“ gedrückt (Host startet erst, wenn alle Mitspieler bereit sind), `key`: feste Kennung zum Wiedereinsteigen, `n` zählt hoch |
| `seats` | Host, nach jeder Änderung | `{ list: [{ peer, id, char, out, ready }], seen: [[Peer, n]…] }` – die gemeinsame Reihenfolge und welche Meldungen schon darin stecken |
| `start` | Host | `{ players: [Peer…], ids: [Geräte-Nummer…], chars: [Charakter…] }` – Platz im Spiel = Stelle in der Liste. `go: true`: ohne Bereit-Runde sofort los. Für Einsteiger zusätzlich `join`, `now`, `ready` und `room` |
| `diff` | Host, bei jeder Änderung und als Antwort auf `hello` | `{ v, couch }` – Schwierigkeit (Platz in `DIFFS`) und Ultra Couch Mode; während einer Runde steht sie in `busy` |
| `ready` | Mitspieler → Host | `{ pids }` – welche seiner Figuren „Bereit“ bestätigt haben |
| `ready` | Host → alle | `{ pids: [Platz…] }` – wer schon bereit ist |
| `go` | Host | alle sind bereit, das Spiel läuft |
| `hold` | Host → alle | `{ room }` – vor einem Spezialraum: Alle warten auf „Bereit“, `room` ist der Raumtyp für die Erklärung |
| `quit` | Mitspieler → Host | ohne Inhalt – verlässt die Runde, bleibt aber im Raum; der Host nimmt seine Figuren heraus |
| `backup` | Host → Nachfolger | `{ s }` – voller Spielstand als JSON-Text |
| `busy` | Host, als Antwort auf `hello` während einer Runde und wenn jemand eingestiegen ist | `{ open, seats, diff, couch }` – ist noch ein Platz frei, und wer spielt? |
| `join` | Wartender → Host | `{ players }` wie in `hello` – möchte einsteigen |
| `joined` | Host → alle | `{ pid, peer, id, char, now }` – neuer Spieler auf diesem Platz |
| `count` | Host | `{ n }` – Countdown am Raumanfang: 2, 1, 0 (= los); die Kopie zählt `room.count` selbst herunter |
| `lobby` | Host | `{ quit }` – Runde vorbei, alle zurück in die Auswahl; `quit`: der Host hat sie über „Runde beenden“ beendet |
| `sync` | Mitspieler | Kopie passt nicht mehr: Raum und Inventare noch einmal schicken |

**Mehrere Spieler je Browser:** `devices` gilt lokal und online. Jeder Browser meldet alle seine Spieler, ein Spieler im Raum ist also das Paar aus Peer und
Geräte-Nummer. Im Spiel stehen beide je Platz in `net.pids` und `net.ids`, die eigenen in `net.mine` (`seatMine()`).

**Warteschlange** (`seats.js`): Nur der Host ordnet (`arrange()`). `mergeSeats()` behält die bisherige Reihenfolge, hängt Neue hinten an und stellt Herausgenommene
(`out`) ganz nach hinten. `playing()` sind die ersten vier ohne `out`, `benched()` der Rest, den die Auswahl rot zeigt (`ui.extra`). So rückt von selbst nach, wer
als Nächster wartet. Der Host steht immer unter den ersten vier. Die anderen zeigen die Liste des Hosts, ihre eigenen Spieler schon auf dem neuesten Stand (`roomSeats()`).
Ein neuer Host macht mit der zuletzt verteilten Liste weiter.

**Jeder Charakter nur einmal:** `cycleChar()` überspringt, was andere haben. Haben zwei trotzdem denselben, behält ihn, wer weiter vorn steht; `clashes()` markiert
den anderen, seine Karte zeigt „Schon in Benutzung". Getauscht wird erst beim Start: `hostStart()` gibt dem Späteren eine zufällige freie (`randomFree()`). `askJoin()` schickt nichts, solange eine eigene
Figur vergeben ist; trifft es sich trotzdem, gibt `admit()` eine freie (`freeChar()`). Was der Host beim Start verteilt, übernimmt jeder (`adopt()`).

### Einsteigen in eine laufende Runde

Wer während einer Runde in den Raum kommt, sieht bei freiem Platz (`freeSlot()`) den Knopf „Einsteigen" und schickt `join`. Der Host ruft
`admit()` auf:

1. Für jeden seiner Spieler, solange Plätze frei sind: `addPlayer()` setzt ihn auf den ersten verlassenen oder den nächsten neuen Platz, `host.addSlot()` stellt dessen Zähler auf null.
2. `joined` geht an alle. Die Mitspieler ergänzen ihre Kopie (`replica.addPlayer()`).
3. Der Neue bekommt `start` mit `join: true` und einen eigenen vollen Schnappschuss (`host.welcome()`). Was für die anderen noch
   aussteht, bleibt unberührt.
4. Der Nachfolger des Hosts bekommt sofort einen frischen Stand.

Bis zum nächsten Raum schaut der Neue zu (`joining`, nicht am Leben), `enterRoom()` stellt ihn mit vollen Herzen hin. Läuft noch die
Bereit-Runde (`now`), steht er sofort neben den anderen und bestätigt wie sie. Verlassene Plätze stehen in `net.pids` als 0. Wer
hinausfällt, kommt auf demselben Weg zurück und bekommt über seine Kennung (`key`) seine alte Figur mit allem wieder. Bots (`?demo=1`) steigen von selbst ein.

### Keine Verbindung

Das Wiederverbinden macht der BlindSwitchClient (Option `retry` in `enterRoom()`): Ist der Relay beim Aufbau nicht erreichbar, versucht er es
bis `CONNECT_GIVE_UP` (120 s) immer wieder. Geht die Verbindung später verloren, meldet er `lost`, und `onLost()` stellt die
Online-Auswahl hin; er versucht es bis `RECONNECT_GIVE_UP` (60 s). War es mitten im Spiel (Grund `lost` oder `restart`), schickt `askJoin()` danach den Wunsch
zum Einsteigen, sobald ein Host eine laufende Runde meldet (er erkennt den Spieler an seiner Kennung und gibt ihm seine Figur zurück).
Bei `idle` und `expired` (Raum wegen Stille oder Alter geschlossen) geht es ohne Einstiegswunsch wieder in den Raum.

Nach einem Neustart des Relays (`restart`) sind alle zugleich weg, auch der Host: Die Runde ist verloren, alle treffen sich in der Auswahl wieder.

Klappt es nicht, kommt `closed`, und `onClosed()` ruft `connectFailed()` auf: `net.status = 'failed'`, die Online-Auswahl bleibt stehen und zeigt
„Erneut versuchen" (`enterRoom()`) und „Zum Hauptmenü" (`leaveOnline()`). Andere Gründe (`full`, `busy`, `banned` …) führen mit einer Meldung ins Hauptmenü.

Bis dahin zeigt die Auswahl einen Wartebalken (`ui.progress`, gemalt von `waitBar()` in `render.js`): Er füllt sich in
`JOIN_MAX` (60 s), darunter steht „Das kann bis zu 60 Sekunden dauern“ und die vergangene Zeit, danach „Dauert länger als üblich“.
So lange kann es dauern, wenn der Relay in Azure erst aufwacht. Derselbe Balken läuft nach „Einsteigen“ in eine laufende Runde
(`net.joinAt`), bis der Host antwortet; meldet er, dass kein Platz mehr frei ist, verschwindet er.

### Bereit-Runde

Online startet der Host nur, wenn in der Auswahl alle „Bereit“ gedrückt haben. Darum schickt er `start` mit `go: true`, und beide Seiten
setzen `net.ready` gar nicht erst: Es geht mit dem Countdown des ersten Raums los. Die Bereit-Runde unten gilt online nur noch für den, der
in eine laufende Runde einsteigt (`join` mit `now`), im lokalen Spiel und vor jedem Spezialraum: Betritt die Runde einen, setzt der Host
`net.ready` mit `room` (der Raumtyp, für die Erklärung im Kasten) und schickt `{ t: 'hold', room }`; die Mitspieler setzen dann ebenfalls
`net.ready`. Bestätigt wird wie unten, am Ende schickt der Host `go`. Wer währenddessen einsteigt, bekommt `room` im `start` mit.

Auch das lokale Spiel beginnt damit (`startLocal()` setzt `net.ready`, `tickLocalReady()` fragt je Platz
`input.holding(Gerät)` ab; beide Fälle teilen sich `holdReady()`). Ausnahme: Im Demo-Modus spielt der Bot sofort. Der Rest dieses Abschnitts beschreibt das Netzspiel.

Nach `start` sehen alle das erste Level, aber es steht still: `net.ready` ist gesetzt, `tickGame()` ruft nur `tickReady()`
auf. Wer etwa eine Dreiviertelsekunde (`HOLD_TICKS`) Finger, Maus, Leertaste, Enter oder (A) gedrückt hält, ist bereit und
kann loslassen. Der Druck auf „Start“ zählt nicht mit, dazwischen muss man einmal loslassen. Sind alle bereit, schickt der
Host `go`. Sitzen mehrere an einem Browser, bestätigt jeder an seinem Gerät. Verlässt jemand den Raum, wird nicht mehr auf ihn gewartet. Solange jemand nicht bestätigt, beginnt das Spiel
nicht. Bots (`?demo=1`) bestätigen von selbst.

## Datenformat

Binärpakete, erstes Byte ist die Art. Orte in Achtel-Einheiten als 16 Bit.

**Eingaben** (Mitspieler → Host, zwei Ticks je Paket, 30 Pakete je Sekunde und Figur): Platz der Figur, Nummer des ersten Ticks, dann je
Tick 5 Bytes: Laufrichtung (2), Zielwinkel (2), Tasten (1).

**Schnappschuss** (Host → alle, alle 3 Ticks):

| Teil | Größe | Inhalt |
|---|---|---|
| Kopf | 6 Bytes | Tick, Raum geschafft, Runde vorbei, Ebene, Raum |
| Spieler | 23 Bytes je Spieler | Ort, Zielwinkel, Herzen, blaue Herzen, Totem, Tempo, Sprint, Unverwundbarkeit, besiegte Gegner, Münzen, Schlüssel, Waffe, zuletzt verrechnete Eingabe |
| Gegner | 12 Bytes je Gegner | Nummer, Art, Ort, Leben als Anteil, Erscheinen, Verhalten, Richtung |
| Gefahrenfelder | 7 Bytes je Feld | Ort, Größe, Zeit |
| Beute | 10 Bytes je Stück | nur wenn sich Beute bewegt hat, dazukam, verschwand oder zu blinken beginnt |
| Schüsse | 12 Bytes je Schuss | Spieler, Waffe, Ort, Winkel, Zufallswert, erste Geschoss-Nummer |
| Gegnerschüsse | 9 Bytes | Nummer, Ort, Winkel, Tempo |
| Treffer | 2 Bytes | Nummer des Geschosses, das verschwindet |
| übrige Ereignisse | JSON | Raumwechsel mit Kacheln, Meldungen, Tode, Inventar … |

**Geschosse stehen nicht im Schnappschuss.** Ein Schuss ist eine Nachricht aus Ort, Winkel und einem
16-Bit-Zufallswert. `spawnShot()` baut daraus beim Host und bei jedem Mitspieler dieselben Geschosse – auch
die zwölf Schnipsel der Konfettikanone kosten so nur 12 Bytes. Danach fliegen sie bei jedem selbst
(`updateBullets()` mit `state.replica`); der Host meldet nur, welches Geschoss getroffen hat.
Zerplatzt ein Geschoss (Eierwerfer), meldet der Host die Splitter als eigenen Schuss.

Gemessen im Test mit Bots: Der Host sendet bei zwei Spielern rund 2 kB/s, bei vier Spielern rund 9 kB/s
(gezählt je Empfänger), ein Mitspieler rund 0,5 kB/s.
Auf Unmöglich mit vier Spielern in Ebene 8 sind es bis zu 63 Gegner. Über 28 Gegnern (`CROWD`) schickt der Host deshalb nur
zehn statt zwanzig Schnappschüsse je Sekunde und bleibt so unter 30 kB/s; sonst käme er dem Limit des Relays zu nahe.

## Kopie beim Mitspieler (`replica.js`)

- **Eigene Figuren** (`locals`, eine je Spieler an diesem Browser): jede bewegt sich sofort mit `movePlayer()` – derselben Funktion, die der Host benutzt. Jede
  Eingabe hat eine Nummer; der Schnappschuss nennt die zuletzt verrechnete. Die Kopie übernimmt dann den Ort
  des Hosts und wendet alle noch offenen Eingaben erneut an. Kleine Abweichungen werden ignoriert, mittlere
  weich nachgezogen, große (Raumwechsel) gesprungen.
- **Andere Figuren, Gegner, Beute:** gleiten auf den zuletzt gemeldeten Ort zu.
- **Schüsse der eigenen Figur** erscheinen erst mit der Antwort des Hosts (eine Laufzeit später).
- **Ereignisse** landen in `state.events` der Kopie; Partikel, Meldungen und Töne entstehen daraus wie lokal.
  Funken an Wänden erzeugt die Kopie selbst aus ihren Geschossen.
- **Verlorener Anschluss:** Passt der Raum der Kopie eine Weile nicht zum Schnappschuss, fordert sie mit
  `sync` den Raum neu an.

## Host (`host.js`, `main.js`)

- Je Tick wird pro Mitspieler eine Eingabe aus dessen Warteschlange verbraucht; kommt nichts, gilt die
  letzte weiter. Läuft die Schlange über, wird der Rückstand verworfen.
- Verlässt ein Mitspieler den Raum, ruft der Host `removePlayer()`: Die Figur verschwindet und steht im
  nächsten Raum nicht wieder auf. Sie bleibt aber im Zustand (`gone`), mit `key` und `backHp`.
- Jeder Spieler meldet in `hello` und `join` eine feste Kennung `key` (Kennung des Tabs aus `sessionStorage` plus Gerätenummer).
  Der Host schreibt sie beim Start und beim Einsteigen an die Figur (`players[pid].key`, reist so auch im Stand für den Nachfolger mit).
  Bittet jemand mit derselben Kennung um Einsteigen, ruft der Host `rejoinPlayer()` statt `addPlayer()`: Er bekommt seinen alten Platz
  mit allem zurück. Neue bekommen zuerst einen noch nie belegten Platz, den eines Gegangenen erst, wenn keiner mehr frei ist.

## Der Host geht

Geht der Host über „Runde beenden“, während Mitspieler im Raum sind, gibt es keinen Wechsel: Er beendet die Runde mit
`lobby` (`quit: true`) für alle und bleibt selbst Host in der Auswahl (`endNetGame`), so kann gleich eine neue Runde beginnen.
Der Wechsel unten gilt, wenn er den Tab schließt oder die Verbindung verliert.

Geht ein Mitspieler über „Runde verlassen“, bleibt er verbunden: Er schickt dem Host `quit` und landet in der Online-Auswahl
(`quitNetGame`, mit `busy` wie ein Nachzügler). Der Host nimmt seine Figuren heraus (`dropPlayers(peer)`), gibt die Plätze frei
und meldet das mit `busy` an alle Wartenden. Fällt danach der Host weg, zählt der Gegangene nicht mit: `changeHost` streicht vorher alle Plätze mit `gone`.
Den Raum verlässt der Mitspieler erst mit „Zum Hauptmenü“ in der Auswahl; bis dahin kann er wie jeder Nachzügler wieder einsteigen.

Mitspieler kennen nur eine Kopie ohne Innenleben (Zufall, Zeitgeber, Raumfolge). Deshalb schickt der Host seinem
Nachfolger den vollen Stand (`packState`, im Mittel 4 kB, immer unter 15 kB; Felder der Gegner, die auf ihrem Ruhewert stehen, bleiben weg, siehe `REST`): jede Sekunde, bei jedem Raumwechsel und noch
einmal, wenn er das Spiel verlässt oder den Tab schließt. Geschosse sind nicht dabei.

Kommt von einem Mitspieler eine halbe Sekunde keine Eingabe (`SILENT` in `host.js`), lässt der Host seine Figur stehen und nicht mehr schießen.

Nachfolger ist der Mitspieler, der am längsten im Raum ist (`nextHost`); nach dem Platz geht es nicht, den kann ein Neuer übernommen haben. Jeder rechnet das selbst aus; es ist auch
derjenige, den der Relay zum Host macht. Der neue Host baut aus dem Stand wieder einen Zustand (`unpackState`), entfernt
die Figur des alten und schickt Raum und Inventare neu. Die anderen rufen `replica.rehost()` auf, damit die Zählung ihrer
Eingaben von vorn beginnt. Das geht auch während der Bereit-Runde. Geht der Host, bevor ein Stand angekommen ist, oder
gehen Host und Nachfolger im selben Augenblick, endet die Runde in der Auswahl.

## Keine Pause

Ein Netzspiel läuft immer weiter, bei Host und Mitspielern, auch wenn das Fenster im Hintergrund liegt
oder die Abfrage vor dem Verlassen offen ist. Geräusche und Musik laufen mit.
Browser halten dann `requestAnimationFrame` an und bremsen Timer auf einen Takt je Sekunde. Timer in einem
Worker laufen weiter: `src/client/ticker.js` gibt 60 Takte je Sekunde, und `main.js` rechnet darüber die Ticks,
solange `document.hidden` gilt und ein Netzspiel läuft (gezeichnet wird dann nicht). Rückstand bis zu einer
Sekunde wird nachgeholt. Ein lokales Spiel pausiert im Hintergrund wie bisher.

Grenze: Handy-Browser legen eine Seite ganz still, wenn man die App wechselt oder der Bildschirm ausgeht.
Ist das der Host, steht das Spiel für alle, bis er zurückkommt; nach einiger Zeit trennt der Relay ihn, und der
nächste Spieler übernimmt.

## Testen

- `npm test` enthält `test/net.test.js`: Host und Kopie tauschen ihre Bytes direkt aus, ohne Relay.
  Geprüft werden Hin- und Rückweg des Formats, dass die Kopie dem Host folgt (Raum, Gegner, Inventar),
  die Warteschlange, zwei Figuren an einem Browser, dass Schüsse auf beiden Seiten dieselben Geschosse ergeben, die Datenmenge, ein Spieler, der geht, und einer, der mitten im Lauf oder in der Bereit-Runde einsteigt.
- Im Browser mit lokalem Relay (`D:\Projects\Blindswitch`, Port 8090): mehrere Fenster mit
  `?mp=1&room=test1` öffnen. `&demo=1` lässt Bots spielen, `&autostart=2` beim ersten Fenster startet,
  sobald zwei Spieler im Raum sind, `&hier=2` bringt zwei Spieler in einem Fenster mit. Immer einen eigenen Raumnamen nehmen. Ein später geöffnetes Fenster mit
  `&demo=1` steigt von selbst in die laufende Runde ein, ohne `demo` zeigt es den Knopf „Einsteigen".
- Die Online-Auswahl zeigt unter den Knöpfen, ob die Leitungen direkt oder über den Server laufen. Die Datenmenge des Relays zeigt `/healthz` (`trafficToday`).
- Die direkten Leitungen testet die Bibliothek selbst (`npm test` in BlindSwitchClient, nachgebauter Relay und WebRTC: kein Überholen
  beim Wechsel, kein Relay-Verkehr danach, Rückfall).
- Fenster im Hintergrund: Headless-Edge bremst sie stark. Beim Verbinden jedes Fenster nach vorn holen (die Rechenaufgabe des
  Relays dauert sonst zu lange, das Fenster meldet „nicht erreichbar“), und der Host muss vorn sein, damit das Spiel läuft.

## Grenzen

- Bricht die Verbindung des Hosts ab, steht das Spiel, bis der Relay ihn trennt. Erst dann übernimmt der Nächste.
- Mehr als vier spielen nie zugleich. Wer dann dazukommt, wartet, bis ein Platz frei wird oder die Runde endet.
- Wer in der Warteschlange steht, während andere am selben Browser spielen, kann erst in der nächsten Auswahl nachrücken.
- Herausnehmen kann jeder nur Spieler am eigenen Browser, der Host niemanden sonst.
- Ein einziger öffentlicher Raum: Wer online geht, trifft alle anderen, die gerade online sind.
- Was mit Bots und was von Hand geprüft ist, steht in [docs/GRENZEN.md](docs/GRENZEN.md).
