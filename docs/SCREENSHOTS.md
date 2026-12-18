# Screenshots

Wie die Bilder fürs README entstehen. Sie liegen in `docs/screenshots/`. `shots/` ist Arbeitsordner und nicht im Repo.

## Aufnehmen

Edge headless, bei laufendem Dev-Server (`npm start`):

```
msedge --headless=new --window-size=1280,720 --virtual-time-budget=3000 \
  --screenshot=shots/x.png "http://localhost:5173/?demo=1&seed=9&ff=1000"
```

- **Handygrößen:** Headless-Edge hat eine Mindestfensterbreite von etwa 500 px. Dafür `shots/frame.html` benutzen
  (lädt das Spiel in einem iframe fester Größe: `?w=390&h=844&u=<url-kodierte Parameter>`).
- **Thema festlegen:** Der Seed tauscht die Reihenfolge der Themen. Darum gehört zu jedem Bild `&theme=…` (unten schon eingetragen).
- **Zeitpunkte:** Ändert sich die Spiellogik, verschieben sich die Zeitpunkte (`ff`). Der Countdown am Raumanfang ist eingerechnet
  (110 Ticks je Kampfraum, 220 in Spezialräumen). Mit `ff` mitten im Countdown steht „2“/„1“ groß im Bild.
- **C64-Modus:** headless mit `--use-angle=swiftshader --enable-unsafe-swiftshader`, sonst fehlt WebGL.
- **Lexikon-Bilder** (`lexikon`, `faehigkeiten`, `monster`) auch neu aufnehmen, wenn sich Lexikontexte ändern.
- **Netz:** `--screenshot` wartet nicht auf das Netz. Für Online-Bilder siehe „Mehrspieler prüfen“ in [CLAUDE.md](../CLAUDE.md).

## Die Bilder

Alle Spielbilder 1280×720, wenn nichts anderes dasteht. Die Parameter hängen an `http://localhost:5173/`.

| Bild | Aufruf | Hinweis |
|---|---|---|
| `auswahl` | `?lobby=4` | 1280×660 |
| `wohnzimmer` | `?demo=1&seed=4&theme=living&ff=260` | |
| `kueche` | Testseite `shots/gearlive.html?f=3&k=stove&n=40&seed=9` | benutzt das Möbel `k` |
| `kinderzimmer` | `?demo=1&seed=4&theme=kids&ff=360` | |
| `dachboden` | `?demo=1&seed=7&theme=attic&ff=250` | |
| `unterwasser` | `?demo=1&seed=4&theme=sea&ff=260` | |
| `laden` | `?demo=1&seed=1&theme=living&char=kraemer&shop=1` | |
| `bad-boss` | `?demo=1&seed=1&theme=bath&char=brummer&boss=1&ff=278` | |
| `garten-boss` | `?demo=1&seed=2&theme=garden&boss=1&char=brummer&ff=370` | |
| `garage-boss` | `?demo=1&seed=2&theme=garage&boss=1&char=brummer&ff=370` | |
| `fischkopf` | `?demo=1&seed=2&theme=sea&boss=1&char=brummer&ff=360` | |
| `labyrinth` | `?demo=1&seed=10&theme=living&maze=1&ff=550` | |
| `lava` | `?demo=1&seed=8&theme=living&lava=1&ff=420` | |
| `waschtag` | `?demo=1&seed=6&theme=bath&laundry=1&ff=440` | |
| `schweinejagd` | `?demo=1&seed=6&theme=kids&piggy=1&ff=420` | |
| `gaeste` | `?demo=1&seed=6&theme=garage&char=brummer&waves=1&ff=1520` | |
| `tanzflaeche` | `?demo=1&seed=4&theme=kitchen&dance=1&ff=500` | |
| `unmoeglich` | `?demo=1&seed=3&theme=garden&char=brummer&diff=unmoeglich&ff=220` | Wackelkontakt: bei hellem Licht, ab Tick 240 wird es dunkel |
| `c64` | `?demo=1&seed=4&theme=attic&ff=230&c64=1` | ebenfalls Wackelkontakt, vor Tick 240; braucht WebGL (siehe oben) |
| `lexikon` | `?lexikon=waffen&ff=100` | |
| `faehigkeiten` | `?lexikon=faehigkeiten&cat=verschlechterungen&ff=100` | |
| `monster` | `?lexikon=monster&ff=300` | |
| `figuren` | Testseite `shots/heroes.html` | 1280×1200 |
| `sieg` | Testseite `shots/end.html`, zuletzt `?seed=1&t=90000&help=1` mit `--virtual-time-budget=20000` | Vier Bots spielen einen Lauf bis zum Sieg. `help=1` füllt ihre Herzen auf, ohne Hilfe schaffen sie die neun Ebenen nicht. Der Seed dafür ändert sich mit der Spiellogik. |
| `online` | vier eigene Fenster über den lokalen Relay, `&demo=1`; Seed 4, Thema `living`, `char` brummer, flitzi, plumeau, funki | im zweiten Raum im Kampf, Bildreihe im Abstand von 1,5 s, das neunte Bild |
| `meldungen` | dieselbe Runde wie `online` | kurz nach dem ersten „Raum geschafft!“, das dritte Bild |

Die GIFs im Wiki entstehen anders: `node tools/wiki/build.mjs wiki --gifs` (siehe „Wiki“ in [CLAUDE.md](../CLAUDE.md)).
