// Reine Spieldaten (Balancing). Keine Logik, kein DOM.
export const TILE = 16, COLS = 30, ROWS = 17;
export const W = COLS * TILE, H = ROWS * TILE; // 480 x 272 Welt-Einheiten
export const TICK_RATE = 60;

export const T = { FLOOR: 0, WALL: 1, ROCK: 2, CRATE: 3, DOOR: 4, DOOR_OPEN: 5, LAVA: 6 };

// Eine Ebene: drei Räume (normal oder spezial; auf Schwer vier, auf Unmöglich fünf: `rooms` in DIFFS), dann der Boss. Der Laden liegt zufällig dazwischen.
// Die Folge würfelt planFloor() in level.js.
export const ROOMS_PER_FLOOR = 3;
export const SPECIALS = ['maze', 'lava', 'ice', 'swarm', 'treasure', 'belt', 'pillow', 'flicker', 'double',
  'nest', 'haunt', 'bubble', 'pepper', 'laundry', 'piggy', 'waves', 'dance', 'brawl'];
export const SECOND_SPECIAL = 0.5;                       // Chance auf einen zweiten Spezialraum ab Ebene 2
export const isRun = type => type === 'maze' || type === 'lava';   // Ausgang offen, Gegner kommen laufend nach
// Was die Tür anzeigt: normal, special, shop, boss oder win (nach dem letzten Endgegner)
export const roomClass = type => (type === 'combat' ? 'normal' : SPECIALS.includes(type) ? 'special' : type);

// Nahkampfwaffen: So sortiert sie das Lexikon, und im Handgemenge bekommt jeder eine davon.
export const MELEE = ['pan', 'keys', 'broom', 'swat', 'pin', 'mop', 'iron'];

// Ungebetene Gäste: Gegner kommen in Wellen. Anzahl der Wellen (min bis max, ab Ebene 5 eine mehr), Pause dazwischen (Ticks),
// Gegner der ersten Welle (jede weitere hat einen mehr) und wie viele davon je Welle Beute tragen
export const WAVES = { min: 3, max: 4, pause: 80, size: 4, loot: 3, apart: 130 };
// Mindestabstand neuer Gegner zu den Spielern (zum Startplatz beim Betreten, sonst zu jedem lebenden Spieler), damit man sich orientieren kann
export const FOE_APART = { room: 150, swarm: 130, treasure: 110 };
// Mottenalarm: so lange überleben (Ticks)
export const SWARM = { time: 1500, every: 48, everyMin: 26, maxAlive: 12, coins: 8 };
// Tanzfläche: keine Gegner, nur Runden. Raster aus Farbfeldern (x, y, w, h: Fläche in Welt-Einheiten, unter den Möbeln an der Rückwand),
// rounds: Runden auf Ebene 1 (je zwei Ebenen eine mehr). warn: Ticks bis zum Feuer (sinkt mit Ebene, Stufe und Runde, nie unter warnMin),
// fire: so lange brennen die falschen Felder, pause: Ruhe dazwischen. Die Feuerwand wartet wallWarn Ticks am Rand und läuft dann
// mit wallSpeed (bis wallMax) Einheiten je Tick; wer sie berührt (halbe Dicke wallHalf), ohne zu sprinten, verliert ein Herz.
// Ab Ebene twoFrom kommen zwei Wände im Abstand gap. Am Ende: coins Münzen (zwei mehr je Spieler) und eine Verbesserung.
export const DANCE = { x: TILE, y: 3 * TILE, w: W - 2 * TILE, h: H - 4 * TILE, cols: 7, rows: 4, colors: 4, rounds: 6,
  warn: 170, warnMin: 105, fire: 45, pause: 45, start: 110, wallWarn: 60, wallSpeed: 2.4, wallMax: 3.4, wallHalf: 4, twoFrom: 3, gap: 190, coins: 8 };
// Schatzkammer: so lange regnet es Münzen und die Tür ist offen. Danach sitzt man mit Gegnern fest.
// Schwierigkeit: Faktor für die Zahl der Gegner, Herzen je Treffer durch Gegner, Faktor fürs Leben der Endgegner.
// Die Beute bleibt überall gleich: Zusätzliche Gegner lassen nichts fallen.
export const DIFFS = [
  { id: 'leicht', name: 'Leicht', enemies: 1, dmg: 1, boss: 1, rooms: 3, info: 'normale Zahl an Gegnern, ein Treffer kostet ein Herz' },
  { id: 'mittel', name: 'Mittel', enemies: 1.5, dmg: 1, boss: 1.25, rooms: 3, info: '1,5-mal so viele Gegner, Endgegner halten ein Viertel mehr aus, gleiche Beute' },
  { id: 'schwer', name: 'Schwer', enemies: 2, dmg: 2, boss: 1.5, rooms: 4, info: 'doppelt so viele Gegner, ein Treffer kostet zwei Herzen, Endgegner halten die Hälfte mehr aus, vier Räume je Ebene, gleiche Beute' },
  { id: 'unmoeglich', name: 'Unmöglich', enemies: 3, dmg: 3, boss: 2, rooms: 5, info: 'dreimal so viele Gegner, ein Treffer kostet drei Herzen, Endgegner halten doppelt so viel aus, fünf Räume je Ebene, gleiche Beute' },
];
// Ultra Couch Mode: Gegner handeln nur jeden zweiten Tick (also halb so schnell), ihre Geschosse fliegen mit `shot` des Tempos
export const COUCH = { shot: 0.7, info: 'Alle Gegner sind halb so schnell und ihre Schüsse fliegen 30 % langsamer' };
export const diffOf = s => DIFFS[s.diff] || DIFFS[0];
// Fallen gelassene Münzen verschwinden nach so vielen Ticks; die letzten `fade` Ticks blinken sie. Alles andere bleibt liegen.
export const LOOT_LIFE = { coin: { time: 420, fade: 120 } };
// Herzen: so viel heilt ein Stück. Ein Teil der Herzen, die irgendwo herausfallen, ist golden oder blau (nie im Laden).
export const HEARTS = { heart: 1, goldheart: 3 };
export const GOLD_HEART = 1 / 8, BLUE_HEART = 1 / 6;
// Alles, was man im Vorbeigehen aufhebt. Blaue Herzen fangen je einen Treffer ab, das Totem belebt einmal wieder.
export const AUTO_TAKE = ['coin', 'key', 'heart', 'goldheart', 'blueheart', 'totem'];
export const REVIVE_SAFE = 120;                          // so viele Ticks unverwundbar nach der Wiederbelebung
export const TREASURE = { time: 900, every: 28 };
// Schweinejagd: so lange bleibt das Sparschwein (Ticks), so viele Münzen verliert es unterwegs
export const PIGGY = { time: 1500, hurry: 300, coins: 10 };
// Mottennester: Abstand zwischen zwei Motten (Ticks) und wie viele zugleich fliegen dürfen
export const NEST = { every: 170, max: 6 };
// Fließband: Schub je Tick und Zeit bis zum Richtungswechsel
export const BELT = { push: 0.7, every: 360 };
// Wackelkontakt: Ablauf des Lichts in Ticks (hell, flackern, dunkel, flackern) und Sicht im Dunkeln
export const FLICKER = { period: 420, light: 230, dark: 270, back: 400, vision: 62 };

// Labyrinth und Lava: Zeiten in Ticks. Gegner kommen immer nach, nur die ersten lootKills lassen Beute fallen.
export const MAZE = {
  vision: 78, visionFog: 52,                             // Sichtweite, mit „Trüber Linse" noch weniger
  startEnemies: 4, spawnEvery: 210, spawnMin: 110,       // Nachschub, je Ebene und Mitspieler etwas schneller
  maxAlive: 6, lootKills: 14,
  heartEvery: 600, heartChance: 0.6, maxHearts: 3,       // alle 10 s kann ein Herz erscheinen
  home: 80, calm: 10,                                    // nur Labyrinth: Umkreis des Reviers; so nah (Kacheln Weg) muss ein Spieler sein
  apart: 80, forget: 20,                                 // Abstand zwischen den Revieren; so weit zurückgelassene Gegner ziehen um
  minPath: 45,                                           // kürzester Weg zum Ausgang in Kacheln
};

// Möbel: Grundfläche in Kacheln [breit, tief]. Alle sind feste Hindernisse (T.ROCK), das Aussehen steht in client/furniture.js.
export const FURNITURE = {
  tv: [3, 1], shelf: [2, 1], hearth: [2, 1], clock: [1, 1], plant: [1, 1], sofa: [3, 1], loveseat: [2, 1], armchair: [1, 1], table: [2, 1],
  stove: [2, 1], fridge: [1, 1], sink: [2, 1], counter: [2, 1], dining: [3, 2], island: [2, 1], pot: [1, 1], bin: [1, 1],
  toilet: [1, 1], tub: [3, 1], shower: [2, 1], basin: [1, 1], hamper: [1, 1], washtub: [1, 1], rack: [2, 1],
  boiler: [2, 1], jars: [2, 1], wine: [2, 1], bench: [3, 1], barrel: [1, 1], tires: [1, 1], coal: [2, 1], bike: [2, 1],
  bunk: [3, 1], toybox: [2, 1], blocks: [1, 1], rocker: [2, 1], drum: [1, 1],
  grill: [2, 1], sprinkler: [1, 1], barrow: [2, 1], pond: [2, 2], lounger: [3, 1], gnomefig: [1, 1], parasol: [1, 1],
  trunk: [2, 1], gramophone: [1, 1], wardrobe: [2, 1], box: [1, 1], mannequin: [1, 1], fan: [1, 1],
  compressor: [2, 1], toolcart: [1, 1], car: [3, 2], canister: [1, 1],
  coral: [1, 1], kelp: [1, 1], wreck: [3, 1], clam: [2, 1], seachest: [2, 1], anchor: [1, 1], vent: [1, 1],
};

// Möbel mit Wirkung. Wer GEAR_WAIT Ticks daneben steht, löst sie aus; nur wo man kramt (once: 'piece'), drückt man „Benutzen“. time: wie lange es wirkt, cd: bis es wieder bereit ist (Ticks).
// once: 'piece' = jedes Stück einmal je Raum, 'kind' = alle dieser Art zusammen einmal je Raum.
// dmg gilt für Ebene 1 und wächst mit dem Leben der Gegner mit.
// like: wirkt und sieht aus wie dieses andere Möbel (die Wirkung hängt in game.js und effects.js an dessen Namen).
export const GEAR_WAIT = 60;
export const GEAR = {
  tv:       { name: 'Fernseher', does: 'Flimmerbild', desc: 'Alle Gegner im Raum glotzen und kommen 5 Sekunden kaum voran', time: 300, cd: 1500 },
  hearth:   { name: 'Kamin', does: 'Feuerstoß', desc: 'Eine Stichflamme schießt nach vorn in den Raum und setzt Gegner in Brand', time: 80, cd: 1200, range: 130, dmg: 1.1 },
  sofa:     { name: 'Sofa', does: 'in den Ritzen kramen', desc: 'Ein paar Münzen, mit Glück auch ein Herz', time: 0, once: 'piece' },
  loveseat: { name: 'Zweisitzer', does: 'in den Ritzen kramen', desc: 'Ein paar Münzen, mit Glück auch ein Herz', time: 0, once: 'piece' },
  stove:    { name: 'Herd', does: 'Flammenring', desc: 'Flammen schlagen rundherum heraus und setzen Gegner in Brand', time: 100, cd: 1200, range: 66, dmg: 0.8 },
  fridge:   { name: 'Kühlschrank', does: 'Kältewelle', desc: 'Eisige Luft trifft Gegner in der Nähe und bremst sie 6 Sekunden', time: 40, cd: 1200, range: 120, dmg: 2 },
  dining:   { name: 'Esstisch', does: 'Happen essen', desc: 'Heilt ein Herz, einmal je Raum', time: 40, once: 'kind', heal: 1 },
  toilet:   { name: 'Toilette', does: 'Überschwemmung', desc: 'Wasser läuft heraus, spült Gegner weg und bremst sie', time: 260, cd: 1200, range: 92, dmg: 0.5 },
  tub:      { name: 'Badewanne', does: 'Schaumbad', desc: 'Heilt ein Herz, einmal je Raum', time: 60, once: 'kind', heal: 1 },
  shower:   { name: 'Dusche', does: 'Dampfwolke', desc: 'In der Wolke lösen sich 7 Sekunden lang alle gegnerischen Kugeln auf', time: 420, cd: 1500, range: 62 },
  boiler:   { name: 'Heizkessel', does: 'Überdruck', desc: 'Eine Druckwelle trifft alle Gegner ringsum und schleudert sie weg', time: 30, cd: 1200, range: 100, dmg: 6 },
  barrel:   { name: 'Fass', does: 'Zünden', desc: 'Platzt nach gut einer Sekunde und trifft Gegner ringsum', time: 75, cd: 1200, range: 58, dmg: 9 },
  bunk:     { name: 'Hochbett', does: 'Nickerchen', desc: 'Heilt ein Herz, einmal je Raum', time: 60, once: 'kind', heal: 1 },
  toybox:   { name: 'Spielzeugkiste', does: 'kramen', desc: 'Ein paar Münzen, mit Glück auch ein Herz', time: 0, once: 'piece', like: 'sofa' },
  drum:     { name: 'Trommel', does: 'Trommelwirbel', desc: 'Alle Gegner im Raum halten sich die Ohren zu und kommen 5 Sekunden kaum voran', time: 300, cd: 1500, like: 'tv' },
  grill:    { name: 'Grill', does: 'Stichflamme', desc: 'Flammen schlagen rundherum heraus und setzen Gegner in Brand', time: 100, cd: 1200, range: 66, dmg: 0.8, like: 'stove' },
  sprinkler: { name: 'Rasensprenger', does: 'Aufdrehen', desc: 'Wasser spritzt ringsum, spült Gegner weg und bremst sie', time: 260, cd: 1200, range: 92, dmg: 0.5, like: 'toilet' },
  pond:     { name: 'Planschbecken', does: 'Abkühlen', desc: 'Heilt ein Herz, einmal je Raum', time: 60, once: 'kind', heal: 1 },
  trunk:    { name: 'Überseekoffer', does: 'kramen', desc: 'Ein paar Münzen, mit Glück auch ein Herz', time: 0, once: 'piece', like: 'sofa' },
  gramophone: { name: 'Grammofon', does: 'Schlaflied', desc: 'Alle Gegner im Raum werden schläfrig und kommen 5 Sekunden kaum voran', time: 300, cd: 1500, like: 'tv' },
  fan:      { name: 'Ventilator', does: 'Windstoß', desc: 'Ein Windstoß trifft alle Gegner ringsum und schleudert sie weg', time: 30, cd: 1200, range: 100, dmg: 6, like: 'boiler' },
  compressor: { name: 'Kompressor', does: 'Druckluft', desc: 'Eine Druckwelle trifft alle Gegner ringsum und schleudert sie weg', time: 30, cd: 1200, range: 100, dmg: 6, like: 'boiler' },
  canister: { name: 'Benzinkanister', does: 'Zünden', desc: 'Platzt nach gut einer Sekunde und trifft Gegner ringsum', time: 75, cd: 1200, range: 58, dmg: 9, like: 'barrel' },
  bench:    { name: 'Werkbank', does: 'Waffe ölen', desc: 'Du schießt 10 Sekunden lang doppelt so schnell', time: 30, cd: 1800, boost: 600 },
  clam:     { name: 'Riesenmuschel', does: 'Perlenglanz', desc: 'Heilt ein Herz, einmal je Raum', time: 60, once: 'kind', heal: 1 },
  seachest: { name: 'Seemannskiste', does: 'kramen', desc: 'Ein paar Münzen, mit Glück auch ein Herz', time: 0, once: 'piece', like: 'sofa' },
  vent:     { name: 'Blubberquelle', does: 'Sprudeln', desc: 'Ein Blasenstoß trifft alle Gegner ringsum und schleudert sie weg', time: 30, cd: 1200, range: 100, dmg: 6, like: 'boiler' },
};

// Ein Lauf hat FLOORS Ebenen und zeigt jedes Thema genau einmal. Je zwei Themen bilden eine Stufe (gleiches floor: die erste
// ihrer beiden Ebenen), PAIRS solche Stufen. alt: 0 oder 1, welches der beiden zuerst kommt, entscheidet der Lauf.
// Danach kommt als letzte Ebene immer dieselbe allein (Unterwasserwelt).
export const FLOORS = 9;
export const PAIRS = 4;
// Schwierigkeit: stage zählt die Stufen (1 bis 5), rise wächst je Ebene um eine halbe Stufe (0 bis 4)
export const stageOf = floor => Math.ceil(floor / 2);
// Münzsorten: je Stufe (zwei Ebenen) eine edlere, sie zählt mehr. Farben: Fläche, Rand, Glanz
export const COINS = [
  { id: 'copper', name: 'Kupfermünze', value: 1, col: ['#d9814a', '#7a3d17', '#ffc9a3'] },
  { id: 'silver', name: 'Silbermünze', value: 2, col: ['#cfd6de', '#6f7884', '#ffffff'] },
  { id: 'gold', name: 'Goldmünze', value: 3, col: ['#f7d154', '#b8860b', '#fff3b0'] },
  { id: 'ruby', name: 'Rubinmünze', value: 4, col: ['#d4143c', '#6e0a1e', '#ff9db0'], shine: true },
];
export const coinOf = floor => COINS[Math.max(0, Math.min(COINS.length - 1, stageOf(floor || 1) - 1))];
export const rise = floor => (floor - 1) / 2;
export const toughness = floor => 1 + 0.35 * rise(floor);   // Leben der Gegner, Schaden der Möbel
// wall: Möbel an der Rückwand (die ersten beiden stehen immer da), free: mitten im Raum, bossSet: feste Plätze beim Endgegner [Möbel, Spalte, Zeile]
export const THEMES = [
  { id: 'living', name: 'Wohnzimmer', floor: 1, alt: 0, boss: 'boss',
    pool: [['crawler', 'crawler', 'buzzer'], ['spitter', 'spitter'], ['charger', 'charger']],
    wall: ['tv', 'shelf', 'hearth', 'clock', 'plant', 'shelf'], free: ['sofa', 'sofa', 'table', 'loveseat', 'armchair', 'plant', 'armchair'],
    bossSet: [['loveseat', 7, 5], ['loveseat', 21, 5], ['table', 7, 11], ['table', 21, 11]] },
  { id: 'kitchen', name: 'Küche', floor: 3, alt: 0, boss: 'toaster',
    pool: [['crumb', 'crumb', 'splitter', 'buzzer'], ['popper', 'popper', 'splitter'], ['charger', 'popper']],
    wall: ['stove', 'sink', 'fridge', 'counter', 'counter'], free: ['dining', 'island', 'pot', 'dining', 'bin', 'island'],
    bossSet: [['fridge', 5, 4], ['fridge', 24, 4], ['pot', 5, 12], ['bin', 24, 12], ['stove', 14, 8]] },
  { id: 'bath', name: 'Badezimmer', floor: 5, alt: 0, boss: 'duck',
    pool: [['buzzer', 'crumb', 'crawler'], ['popper', 'spitter'], ['charger', 'splitter']],
    wall: ['toilet', 'tub', 'shower', 'basin', 'basin'], free: ['tub', 'toilet', 'rack', 'hamper', 'washtub', 'basin', 'rack'],
    bossSet: [['basin', 6, 8], ['basin', 23, 8], ['toilet', 10, 4], ['toilet', 19, 4], ['washtub', 10, 12], ['hamper', 19, 12]] },
  { id: 'cellar', name: 'Keller', floor: 7, alt: 0, boss: 'washer',
    pool: [['crawler', 'buzzer', 'crumb'], ['spitter', 'popper', 'splitter'], ['charger', 'charger']],
    wall: ['boiler', 'jars', 'bench', 'wine', 'wine'], free: ['barrel', 'bike', 'coal', 'tires', 'barrel', 'bench', 'tires'],
    bossSet: [['barrel', 6, 4], ['tires', 23, 4], ['tires', 6, 12], ['barrel', 23, 12]] },
  { id: 'kids', name: 'Kinderzimmer', floor: 1, alt: 1, boss: 'teddy',
    pool: [['crawler', 'crumb', 'buzzer'], ['sock', 'popper', 'spitter'], ['charger', 'popper']],
    wall: ['bunk', 'toybox', 'shelf', 'plant', 'shelf'], free: ['blocks', 'rocker', 'drum', 'table', 'armchair', 'blocks', 'rocker'],
    bossSet: [['blocks', 7, 5], ['blocks', 22, 5], ['drum', 7, 11], ['toybox', 21, 11]] },
  { id: 'garden', name: 'Garten', floor: 3, alt: 1, boss: 'gnome',
    pool: [['crawler', 'buzzer', 'buzzer'], ['bubble', 'spitter', 'popper', 'splitter'], ['charger', 'spitter']],
    wall: ['grill', 'sprinkler', 'plant', 'barrow', 'plant'], free: ['pond', 'lounger', 'gnomefig', 'parasol', 'plant', 'lounger', 'gnomefig'],
    bossSet: [['sprinkler', 6, 4], ['sprinkler', 23, 4], ['parasol', 6, 12], ['parasol', 23, 12], ['grill', 14, 8]] },
  { id: 'attic', name: 'Dachboden', floor: 5, alt: 1, boss: 'ghost',
    pool: [['buzzer', 'crumb', 'crawler'], ['spook', 'spitter', 'popper'], ['charger', 'splitter']],
    wall: ['trunk', 'gramophone', 'wardrobe', 'clock', 'shelf'], free: ['box', 'mannequin', 'fan', 'armchair', 'box', 'table', 'mannequin'],
    bossSet: [['fan', 6, 8], ['fan', 23, 8], ['box', 10, 4], ['box', 19, 4], ['mannequin', 10, 12], ['mannequin', 19, 12]] },
  { id: 'sea', name: 'Unterwasserwelt', floor: 9, alt: 0, boss: 'fishhead', last: true,
    pool: [['buzzer', 'crawler', 'bubble'], ['spitter', 'popper', 'bubble'], ['charger', 'splitter']],
    wall: ['clam', 'seachest', 'coral', 'vent', 'kelp'], free: ['wreck', 'coral', 'kelp', 'anchor', 'vent', 'coral', 'seachest'],
    bossSet: [['coral', 6, 4], ['anchor', 23, 4], ['anchor', 6, 12], ['coral', 23, 12]] },
  { id: 'garage', name: 'Garage', floor: 7, alt: 1, boss: 'magnet',
    pool: [['crawler', 'buzzer', 'crumb'], ['spitter', 'popper', 'splitter'], ['charger', 'charger']],
    wall: ['bench', 'compressor', 'toolcart', 'jars', 'tires'], free: ['car', 'canister', 'tires', 'bike', 'canister', 'barrel', 'toolcart'],
    bossSet: [['canister', 6, 4], ['tires', 23, 4], ['tires', 6, 12], ['canister', 23, 12]] },
];
// alt: je Ebene ein Bit (Bit 0 = Ebene 1), 1 = das zweite Thema dieser Ebene
export const themeFor = (floor, alt = 0) => {
  const f = (floor - 1) % FLOORS, pair = f >> 1, a = ((alt >> pair) & 1) ^ (f & 1);   // zweite Ebene der Stufe: das andere Thema
  if (pair >= PAIRS) return THEMES.find(t => t.last);
  return THEMES.find(t => t.floor === pair * 2 + 1 && t.alt === a);
};
// alt, mit dem dieses Thema in seiner Ebene `floor` erscheint
export const altOf = theme => (theme.last ? 0 : theme.alt << ((theme.floor - 1) / 2));
// Magnet-Magnus zieht beim Aufladen alle Spieler heran (Einheiten je Tick, zum Vergleich: Lauftempo 1,7)
export const MAGNET = { pull: 0.85, rage: 1.1 };
// Kombo: so viele Gegner in so vielen Ticks besiegt, dann leuchtet die Figur und läuft time Ticks lang um speed schneller
// Countdown am Anfang jedes Raums mit Gegnern: „2“, „1“, dann „Los geht's!“. So lange warten die Gegner, man kann sich
// aufstellen, aber noch nicht schießen. Ticks je Zahl.
// Mehr Spieler, mehr Gegner: je weiterer Spieler so viel mehr (zu viert also gut doppelt so viele). Die zusätzlichen lassen nichts fallen.
export const PLAYER_ENEMIES = 0.35;
// Endgegner zu mehreren: je weiterer Spieler hp mehr Leben; dazu ein Nebenangriff alle every Ticks (in Wut rage):
// ein Fächer aus shots Kugeln auf jeden lebenden Spieler, den der Boss gerade nicht verfolgt. Allein ändert sich nichts.
export const BOSS_CROWD = { hp: 0.4, every: 120, rage: 85, shots: 3, spread: 0.22, speed: 1.35 };
export const COUNTDOWN = { step: 55, from: 2, special: 4 };   // in Spezialräumen länger: Zeit, die Erklärung zu lesen
export const COMBO = { kills: 10, window: 120, time: 300, speed: 1.35 };

// Spielfiguren. hp, weapon, keys, coins: Ausstattung beim Start. mods wie bei den Verbesserungen.
export const CHARACTERS = {
  polster: { name: 'Polster', desc: 'Ausgewogen: 4 Herzen und Erbsenpistole.', hp: 4, weapon: 'pistol', mods: {} },
  flitzi:  { name: 'Flitzi',  desc: 'Flink, Sprint lädt schnell. Nur 3 Herzen.', hp: 3, weapon: 'twin', mods: { speed: 1.2, dashCd: 0.6 } },
  brummer: { name: 'Brummer', desc: '5 Herzen und Streubüchse, dafür träge.', hp: 5, weapon: 'shotgun', mods: { speed: 0.86 } },
  kraemer: { name: 'Krämer',  desc: 'Verschlechterungen bringen 25 % mehr. Startet mit Schlüssel.', hp: 4, weapon: 'pistol', keys: 1, mods: { sell: 1.25 } },
  knopf:   { name: 'Knöpfchen', desc: 'Winzig, aber 40 % mehr Schaden. Nur 2 Herzen.', hp: 2, weapon: 'pistol', mods: { damage: 1.4 } },
  plumeau: { name: 'Plumeau', desc: 'Dick gefüttert: Jeder Raum ein Treffer frei. Etwas träge.', hp: 4, weapon: 'pistol', mods: { shield: 1, speed: 0.9 } },
  schlummi: { name: 'Schlummi', desc: 'Nach Treffern doppelt so lange geschützt. Schießt gemütlich.', hp: 4, weapon: 'bubble', mods: { invuln: 2, fireRate: 0.9 } },
  brilli:  { name: 'Brilli',  desc: 'Scharfblick: Nadelwerfer und 25 % mehr Reichweite. 3 Herzen.', hp: 3, weapon: 'needle', mods: { range: 1.25 } },
  smutje:  { name: 'Smutje',  desc: '5 Herzen und Bratpfanne. Muss nah ran.', hp: 5, weapon: 'pan', mods: {} },
  fuchs:   { name: 'Sparfuchs', desc: 'Startet mit 30 Münzen und zieht Beute von weiter her an.', hp: 4, weapon: 'pistol', coins: 30, mods: { magnet: 2 } },
  flora:   { name: 'Flora',   desc: 'Blüht auf: Alle 15 Siege ein Herz zurück. 3 Herzen.', hp: 3, weapon: 'pistol', mods: { leech: 1 } },
  funki:   { name: 'Funki',   desc: 'Rattermax und 15 % mehr Feuerrate. Nur 3 Herzen.', hp: 3, weapon: 'smg', mods: { fireRate: 1.15 } },
  viv:     { name: 'Viv',     desc: 'Kasse unterm Arm, wirft mit Wechselgeld. Startet mit 15 Münzen.', hp: 4, weapon: 'change', coins: 15, mods: {} },
  franz:   { name: 'Franz',   desc: '5 Herzen und ein Kasten Bier: wirft mit Flaschen. Etwas träge.', hp: 5, weapon: 'beer', mods: { speed: 0.92 } },
  pommes:  { name: 'Mr. Pommes', desc: '5 Herzen und eine Riesentüte Pommes: wirft mit Pommes.', hp: 5, weapon: 'fries', mods: {} },
  orki:    { name: 'Orki',    desc: 'Kuschelorca im Arm, wirft Handbälle. 20 % schneller.', hp: 4, weapon: 'handball', mods: { speed: 1.2 } },
  klicki:  { name: 'Klicki',  desc: 'PC am Arm, Headset und Zahnspange: wirft Computermäuse.', hp: 4, weapon: 'mouse', mods: {} },
  noanator: { name: 'Noanator', desc: 'Schub aus Riesenohren: Sprint geht 50 % weiter. Wirft Bausteine.', hp: 4, weapon: 'brick', mods: { dashLen: 1.5 } },
};

// Waffen. range = Reichweite in Welt-Einheiten (Raum: 480 breit), rate = Ticks zwischen zwei Schüssen.
// Schussarten: count (mehrere Kugeln), parallel (nebeneinander), ring (rundum), burst (Salve),
// pierce (durchschlägt Gegner), bounce (prallt ab), explode (Radius), wave (Schlangenlinie),
// homing (lenkt auf Gegner), boom (kommt zurück), angles (feste Richtungen relativ zum Ziel), jitter (Tempo streut),
// accel / drag (wird schneller / langsamer), grow (wächst je Tick), life (feste Flugzeit statt range / speed),
// orbit (kreist in diesem Abstand um den Spieler), split (zerplatzt in die genannte Waffe),
// puddle (bleibt als Klecks mit dem Radius size liegen, trifft alle PUDDLE.every Ticks jeden darin).
// Treffer-Wirkungen: slow (klebt, Ticks), burn (brennt, Ticks), chain (springt auf so viele Gegner über), knock (Rückstoß).
// desc: Kurzfassung für Meldungen, how: genaue Beschreibung für den Hinweis-Kasten.
// part: nur Splitter einer anderen Waffe, nie zu finden. Neue Waffen ans Ende (Nummer im Netz, siehe NET_VERSION).
export const SOUL = { heal: 0.5, wait: 180 };            // Seelenschussbogen: Herzen je Heilung, Pause je Spieler in Ticks
export const BURN = { every: 20, dmg: 0.6 };              // brennende Gegner: so oft (Ticks) so viel Schaden
export const PUDDLE = { every: 15 };                       // Farbklecks: so oft (Ticks) trifft er jeden Gegner, der darin steht
export const WEAPONS = {
  pistol:  { name: 'Erbsenpistole',     dmg: 2,   rate: 15, speed: 4.2, range: 190, count: 1, spread: 0.05, size: 2,   color: '#fff3b0', desc: 'Einzelschuss, verlässlich',
    how: 'Eine Erbse pro Schuss, geradeaus und fast ohne Streuung. Verschwindet beim ersten Treffer.', price: 0 },
  shotgun: { name: 'Streubüchse',       dmg: 1.5, rate: 38, speed: 4.4, range: 95,  count: 5, spread: 0.55, size: 2,   color: '#ffd27a', desc: 'Fächer aus fünf Kugeln, nur nah',
    how: 'Fünf Kugeln auf einmal in einem breiten Fächer. Aus der Nähe treffen alle, weiter weg nur einzelne.', price: 30 },
  smg:     { name: 'Rattermax',         dmg: 1,   rate: 6,  speed: 4.6, range: 150, count: 1, spread: 0.2,  size: 1.5, color: '#fff3b0', desc: 'Dauerfeuer, ungenau',
    how: 'Dauerfeuer aus vielen kleinen Kugeln. Streut deutlich, einzelne Kugeln sind schwach.', price: 35 },
  twin:    { name: 'Zwillingsschleuder', dmg: 1.3, rate: 14, speed: 4.2, range: 165, count: 2, spread: 0.04, size: 1.8, color: '#b9f6ff', parallel: 3.5, desc: 'Zwei Kugeln nebeneinander',
    how: 'Zwei Kugeln fliegen genau nebeneinander geradeaus.', price: 30 },
  burst:   { name: 'Dreierpack',        dmg: 2,   rate: 34, speed: 4.8, range: 230, count: 1, spread: 0.03, size: 2,   color: '#ffe066', burst: 3, desc: 'Salve aus drei Schüssen',
    how: 'Ein Druck feuert drei Schüsse kurz hintereinander, danach eine Pause.', price: 35 },
  needle:  { name: 'Nadelwerfer',       dmg: 3,   rate: 26, speed: 6,   range: 430, count: 1, spread: 0.01, size: 1.5, color: '#e8f1ff', pierce: 3, desc: 'Schnell und weit, durchschlägt Gegner',
    how: 'Eine sehr schnelle, genaue Nadel. Sie durchbohrt bis zu vier Gegner hintereinander.', price: 40 },
  bouncer: { name: 'Flummiwerfer',      dmg: 2,   rate: 22, speed: 3.4, range: 560, count: 1, spread: 0.08, size: 3,   color: '#7df9ff', bounce: 4, desc: 'Prallt viermal ab',
    how: 'Ein Gummiball, der bis zu viermal von Wänden und Möbeln abprallt. Gut um Ecken herum.', price: 40 },
  cannon:  { name: 'Korkenkanone',      dmg: 5,   rate: 50, speed: 3.0, range: 240, count: 1, spread: 0.03, size: 4,   color: '#ff9b42', explode: 26, desc: 'Explodiert beim Aufprall',
    how: 'Ein langsamer Korken, der beim Aufprall explodiert und alle Gegner ringsum trifft.', price: 45 },
  bubble:  { name: 'Seifenblaser',      dmg: 4,   rate: 30, speed: 1.7, range: 270, count: 1, spread: 0.15, size: 5,   color: '#c9b8ff', desc: 'Große, sehr langsame Blase',
    how: 'Eine große Blase schwebt sehr langsam geradeaus. Trifft leicht, braucht aber lange bis zum Ziel.', price: 35 },
  flame:   { name: 'Glutpuster',        dmg: 0.7, rate: 3,  speed: 2.8, range: 58,  count: 1, spread: 0.45, size: 3,   color: '#ff7a3d', pierce: 99, desc: 'Flammenstrahl aus nächster Nähe',
    how: 'Solange du feuerst, kommt ein Flammenstrahl. Er trifft alles im Weg, reicht aber nur wenige Schritte.', price: 45 },
  ring:    { name: 'Rundumschlag',      dmg: 2,   rate: 40, speed: 3.6, range: 105, count: 10, spread: 0,   size: 2,   color: '#ff9de1', ring: true, desc: 'Zehn Kugeln rundum',
    how: 'Zehn Kugeln fliegen gleichzeitig in alle Richtungen. Zielen ist egal, aber nah ran.', price: 35 },
  wave:    { name: 'Wellenreiter',      dmg: 2.5, rate: 18, speed: 3.4, range: 300, count: 1, spread: 0.02, size: 2.5, color: '#8dffb0', wave: 2.6, pierce: 1, desc: 'Fliegt in Schlangenlinie',
    how: 'Eine Kugel fliegt in Schlangenlinien und streift so einen breiten Weg. Durchschlägt einen Gegner.', price: 40 },
  homing:  { name: 'Spürnase',          dmg: 1.5, rate: 17, speed: 3.0, range: 320, count: 1, spread: 0.3,  size: 2,   color: '#ff8fa3', homing: 0.09, desc: 'Lenkt auf Gegner',
    how: 'Kugeln lenken von selbst auf den nächsten Gegner in der Nähe. Grob zielen genügt.', price: 45 },
  boom:    { name: 'Bumerang-Bügel',    dmg: 2.5, rate: 44, speed: 3.8, range: 150, count: 1, spread: 0.02, size: 3.5, color: '#f7d154', boom: true, pierce: 99, desc: 'Fliegt hin und zurück',
    how: 'Fliegt ein Stück und kehrt zu dir zurück. Trifft alle Gegner auf dem Hin- und auf dem Rückweg.', price: 40 },
  tacker:  { name: 'Tackerkanone',      dmg: 1.1, rate: 40, speed: 5.2, range: 130, count: 1, spread: 0.1,  size: 1.4, color: '#d5dbe6', burst: 5, desc: 'Salve aus fünf schnellen Klammern',
    how: 'Ein Druck feuert fünf schnelle Klammern hintereinander, danach eine Pause.', price: 35 },
  confetti: { name: 'Konfettikanone',   dmg: 1.1, rate: 42, speed: 4.6, range: 95,  count: 12, spread: 1.3, size: 1.8, color: '#ff9de1', jitter: 0.5, desc: 'Breite Wolke aus zwölf Schnipseln',
    how: 'Zwölf Schnipsel sprühen unterschiedlich schnell in einem sehr breiten Fächer nach vorn.', price: 35 },
  rocket:  { name: 'Silvesterrakete',   dmg: 7,   rate: 62, speed: 1.2, range: 300, count: 1, spread: 0.05, size: 3,   color: '#ff5d5d', accel: 1.06, life: 64, homing: 0.03, explode: 34, desc: 'Startet träge, wird schnell, großer Knall',
    how: 'Startet langsam und wird immer schneller. Lenkt leicht nach und explodiert mit großem Umkreis.', price: 55 },
  mine:    { name: 'Reißzweckenmine',   dmg: 8,   rate: 48, speed: 4,   range: 50,  count: 1, spread: 0.1,  size: 4,   color: '#ff4f6d', drag: 0.92, life: 360, explode: 36, desc: 'Bleibt liegen und explodiert bei Berührung',
    how: 'Rutscht ein kurzes Stück und bleibt sechs Sekunden liegen. Explodiert, sobald ein Gegner sie berührt.', price: 45 },
  glue:    { name: 'Klebespritze',      dmg: 1.6, rate: 16, speed: 3.8, range: 200, count: 1, spread: 0.06, size: 2.6, color: '#f4f7d0', slow: 120, desc: 'Getroffene Gegner kleben fest und werden langsam',
    how: 'Ein Klecks geradeaus. Der getroffene Gegner läuft zwei Sekunden nur noch halb so schnell.', price: 40 },
  chili:   { name: 'Chilistreuer',      dmg: 0.6, rate: 22, speed: 3.8, range: 100, count: 4, spread: 0.5,  size: 1.6, color: '#ff5a2b', burn: 180, desc: 'Getroffene Gegner brennen drei Sekunden',
    how: 'Vier Körner im Fächer. Getroffene Gegner brennen drei Sekunden und verlieren dabei weiter Leben.', price: 40 },
  spark:   { name: 'Steckdosenblitz',   dmg: 1.8, rate: 20, speed: 6,   range: 150, count: 1, spread: 0.08, size: 2,   color: '#8fe3ff', chain: 2, desc: 'Springt auf zwei weitere Gegner über',
    how: 'Ein schneller Blitz. Nach dem Treffer springt er auf bis zu zwei weitere Gegner in der Nähe über.', price: 50 },
  pan:     { name: 'Bratpfanne',        dmg: 6,   rate: 28, speed: 3.2, range: 34,  count: 1, spread: 0,    size: 8,   color: '#aeb6c4', knock: 4, pierce: 99, desc: 'Schlag aus nächster Nähe, schleudert Gegner weg',
    how: 'Schlag direkt vor dir, trifft alle Gegner im Schwung und schleudert sie weg. Keine Fernwirkung.', price: 35 },
  keys:    { name: 'Schlüsselbund',     dmg: 3,   rate: 130, speed: 3.6, range: 32, count: 3, spread: 0,    size: 3,   color: '#ffe9a8', orbit: 32, life: 130, pierce: 99, desc: 'Drei Schlüssel kreisen an Ketten um dich',
    how: 'Drei Schlüssel kreisen an Ketten zwei Sekunden um dich. Schlüssel und Ketten treffen alles, was sie berühren, auch direkt an dir. Zielen ist egal.', price: 45 },
  egg:     { name: 'Eierwerfer',        dmg: 2.5, rate: 36, speed: 3.2, range: 170, count: 1, spread: 0.04, size: 3.4, color: '#fff6e0', split: 'shell', desc: 'Zerplatzt in sechs Splitter',
    how: 'Ein Ei geradeaus. Es zerplatzt beim Treffer, an der Wand oder am Ende in sechs Splitter rundum.', price: 45 },
  dual:    { name: 'Doppelföhn',        dmg: 2.2, rate: 15, speed: 4.2, range: 140, count: 2, spread: 0.06, size: 2.2, color: '#ffb3d9', angles: [0, Math.PI], desc: 'Schießt gleichzeitig nach vorn und hinten',
    how: 'Zwei Kugeln gleichzeitig: eine nach vorn, eine genau nach hinten.', price: 35 },
  mega:    { name: 'Megafon',           dmg: 2.5, rate: 32, speed: 3,   range: 160, count: 1, spread: 0,    size: 3,   color: '#b6a5ff', grow: 0.16, knock: 1.5, pierce: 99, desc: 'Schallwelle wächst und schiebt Gegner zurück',
    how: 'Eine Schallwelle wird im Flug immer breiter, geht durch alle Gegner und schiebt sie zurück.', price: 45 },
  laser:   { name: 'Laserpointer',      dmg: 1.1, rate: 7,  speed: 9,   range: 450, count: 1, spread: 0,    size: 1.2, color: '#ff3b5c', desc: 'Schnell, genau und fast durch den ganzen Raum',
    how: 'Viele sehr schnelle, völlig genaue Schüsse in einer Linie, fast durch den ganzen Raum.', price: 50 },
  plate:   { name: 'Tellerwurf',        dmg: 3,   rate: 32, speed: 3.8, range: 420, count: 1, spread: 0.03, size: 3.6, color: '#eaf2ff', bounce: 3, pierce: 99, desc: 'Fliegt durch Gegner und prallt dreimal ab',
    how: 'Ein Teller fliegt durch alle Gegner und prallt dreimal ab. Nach jedem Abprall trifft er erneut.', price: 45 },
  shell:   { name: 'Eierschale',        dmg: 1.2, rate: 1,  speed: 3.6, range: 48,  count: 6, spread: 0,    size: 1.5, color: '#fff6e0', ring: true, part: true, desc: '', price: 0 },
  // Nahkampf: kurze, breite Schläge, die durch alle Gegner im Schwung gehen. knock < 0 zieht heran.
  broom:   { name: 'Besen',             dmg: 2.4, rate: 30, speed: 3.4, range: 38,  count: 5, spread: 1.5,  size: 5,   color: '#e0b46a', knock: 2.2, pierce: 99, desc: 'Breiter Schwung, fegt Gegner weg',
    how: 'Ein weiter Schwung im Halbkreis vor dir. Trifft alles davor und fegt es ein Stück weg.', price: 35 },
  swat:    { name: 'Fliegenklatsche',   dmg: 3.4, rate: 8,  speed: 3.6, range: 30,  count: 1, spread: 0.15, size: 6,   color: '#9be564', pierce: 99, desc: 'Sehr schnelle Schläge aus nächster Nähe',
    how: 'Viele flinke Schläge direkt vor dir. Kaum Reichweite, dafür macht keine andere Waffe einem einzelnen Gegner so viel Schaden pro Sekunde.', price: 35 },
  pin:     { name: 'Nudelholz',         dmg: 9,   rate: 46, speed: 3,   range: 30,  count: 1, spread: 0,    size: 9,   color: '#d9a066', knock: 6, slow: 100, pierce: 99, desc: 'Wuchtiger Hieb, Gegner fliegen weit und taumeln',
    how: 'Ein langsamer, schwerer Hieb. Getroffene fliegen weit weg und taumeln danach gut anderthalb Sekunden.', price: 45 },
  mop:     { name: 'Wischmopp',         dmg: 2.6, rate: 34, speed: 3.2, range: 36,  count: 8, spread: 0,    size: 5,   color: '#b9f6ff', ring: true, knock: 1.5, slow: 60, pierce: 99, desc: 'Wirbel rundum, macht Gegner nass und langsam',
    how: 'Du wirbelst einmal im Kreis. Alles um dich herum wird getroffen, weggeschoben und kurz gebremst.', price: 40 },
  plunger: { name: 'Pömpel',            dmg: 3,   rate: 24, speed: 3,   range: 120, count: 1, spread: 0.03, size: 4,   color: '#ff6b5e', knock: -5, desc: 'Saugt sich fest und zieht den Gegner zu dir',
    how: 'Fliegt ein Stück, saugt sich am ersten Gegner fest und reißt ihn zu dir heran. Gut zusammen mit Mitspielern im Nahkampf.', price: 40 },
  iron:    { name: 'Bügeleisen',        dmg: 3.5, rate: 24, speed: 3.2, range: 30,  count: 1, spread: 0,    size: 7,   color: '#ff9b42', burn: 180, pierce: 99, desc: 'Heißer Schlag, Getroffene brennen drei Sekunden',
    how: 'Ein Schlag direkt vor dir. Wer getroffen wird, brennt drei Sekunden und verliert dabei weiter Leben.', price: 40 },
  hose:    { name: 'Gartenschlauch',    dmg: 0.6, rate: 4,  speed: 3.6, range: 135, count: 1, spread: 0.12, size: 2.2, color: '#6fc8ff', knock: 0.7, desc: 'Wasserstrahl, der Gegner zurückdrängt',
    how: 'Ein Dauerstrahl aus vielen Tropfen. Jeder Tropfen ist schwach, drückt den Gegner aber ein Stück zurück.', price: 40 },
  marble:  { name: 'Murmelbeutel',      dmg: 1.8, rate: 30, speed: 3.6, range: 380, count: 3, spread: 0.5,  size: 2.4, color: '#c9b8ff', bounce: 3, desc: 'Drei Murmeln, jede prallt dreimal ab',
    how: 'Drei Murmeln im Fächer. Jede prallt bis zu dreimal von Wänden und Möbeln ab.', price: 40 },
  cuckoo:  { name: 'Kuckucksuhr',       dmg: 2.4, rate: 24, speed: 4,   range: 200, count: 4, spread: 0,    size: 2.6, color: '#f7d154', angles: [0, Math.PI / 2, Math.PI, -Math.PI / 2], pierce: 1, desc: 'Schießt in vier Richtungen zugleich',
    how: 'Vier Kuckucke gleichzeitig: nach vorn, hinten, links und rechts. Jeder durchschlägt einen Gegner.', price: 45 },
  sparkler: { name: 'Wunderkerze',      dmg: 0.9, rate: 12, speed: 3.2, range: 210, count: 2, spread: 0.7,  size: 1.8, color: '#ffe066', homing: 0.07, burn: 120, desc: 'Zwei Funken suchen sich Gegner und zünden sie an',
    how: 'Zwei Funken sprühen seitlich weg und lenken dann auf Gegner. Getroffene brennen zwei Sekunden.', price: 50 },
  soul:    { name: 'Seelenschussbogen', dmg: 2,   rate: 44, speed: 3.8, range: 520, count: 3, spread: 0.03, size: 2.6, color: '#7db8ff', fan: 0.2, bounce: 1, explode: 32, soul: true, desc: 'Drei Seelenpfeile prallen einmal ab, explodieren dann und heilen',
    how: 'Drei blaue Pfeile prallen einmal ab oder durchschlagen einen Gegner. Bei der nächsten Berührung explodieren sie. Trifft das einen Gegner, bekommt jeder Spieler im Umkreis ein halbes Herz.', price: 55 },
  // own: gibt es nur als Startwaffe einer Figur, nie im Laden oder in Truhen (price 0). Wer sie eintauscht, bekommt sie nicht wieder.
  change:  { name: 'Wechselgeld',       dmg: 1.2, rate: 22, speed: 4,   range: 150, count: 3, spread: 0.35, size: 2,   color: '#ffd65a', jitter: 0.25, bounce: 1, own: true, desc: 'Drei Münzen, prallen einmal ab',
    how: 'Eine Handvoll Münzen im Fächer. Sie prallen einmal von Wänden und Möbeln ab. Zu kaufen gibt es das nicht.', price: 0 },
  beer:    { name: 'Bierflaschen',      dmg: 4,   rate: 36, speed: 3.3, range: 170, count: 1, spread: 0.05, size: 3.2, color: '#a8672e', split: 'shard', own: true, desc: 'Flasche zerspringt in sechs Scherben',
    how: 'Eine Flasche fliegt geradeaus und zerspringt beim Treffer, an der Wand oder am Ende in sechs Scherben rundum. Zu kaufen gibt es sie nicht.', price: 0 },
  shard:   { name: 'Scherbe',           dmg: 1,   rate: 1,  speed: 3.6, range: 45,  count: 6, spread: 0,    size: 1.5, color: '#c98a45', ring: true, part: true, desc: '', price: 0 },
  fries:   { name: 'Pommes',            dmg: 1.1, rate: 16, speed: 4.4, range: 170, count: 3, spread: 0.28, size: 2,   color: '#ffd34d', jitter: 0.15, own: true, desc: 'Drei Pommes im Fächer, schnell hintereinander',
    how: 'Eine Handvoll Pommes fliegt im schmalen Fächer, und das in schneller Folge. Jede einzelne ist leicht. Zu kaufen gibt es sie nicht.', price: 0 },
  handball: { name: 'Handball',         dmg: 3.4, rate: 30, speed: 4,   range: 230, count: 1, spread: 0.04, size: 3.4, color: '#f4f1ea', bounce: 2, knock: 2, own: true, desc: 'Prallt zweimal ab und stößt Gegner zurück',
    how: 'Ein harter Wurf geradeaus. Der Ball prallt zweimal von Wänden und Möbeln ab und stößt getroffene Gegner zurück. Zu kaufen gibt es ihn nicht.', price: 0 },
  mouse:   { name: 'Computermaus',      dmg: 2.6, rate: 22, speed: 4.2, range: 220, count: 1, spread: 0.05, size: 3,   color: '#e8ecf2', slow: 45, own: true, desc: 'Getroffene Gegner stocken kurz',
    how: 'Eine Computermaus fliegt geradeaus, das Kabel flattert hinterher. Wer getroffen wird, ist kurz langsamer. Zu kaufen gibt es sie nicht.', price: 0 },
  brick:   { name: 'Bausteine',         dmg: 1.6, rate: 24, speed: 4.2, range: 200, count: 2, spread: 0.04, size: 3,   color: '#e0483e', parallel: 8, knock: 1, own: true, desc: 'Zwei Bausteine nebeneinander, stoßen Gegner zurück',
    how: 'Aus jeder Hand fliegt ein bunter Baustein, beide nebeneinander. Sie stoßen getroffene Gegner etwas zurück. Zu kaufen gibt es sie nicht.', price: 0 },
  paint:   { name: 'Farbeimer',         dmg: 2,   rate: 50, speed: 5,   range: 58,  count: 3, spread: 0.9,  size: 13,  color: '#4f9ad0', jitter: 0.55, drag: 0.9, life: 300, puddle: true, desc: 'Farbkleckse am Boden, die Gegnern dauernd schaden',
    how: 'Ein Guss, drei Farbkleckse vor dir. Sie bleiben fünf Sekunden liegen. Wer darin herumläuft, verliert die ganze Zeit Leben. Mehrere Kleckse übereinander schaden nicht mehr als einer.', price: 45 },
};

// Verschlechterungen: bringen NUR Nachteile, solange man sie trägt – dafür zahlt der Händler gut.
export const ARTIFACTS = {
  lead:    { name: 'Bleigewicht',      desc: 'Du läufst 25 % langsamer',        value: 30, mods: { speed: 0.75 } },
  dull:    { name: 'Stumpfes Pulver',  desc: 'Deine Schüsse machen 30 % weniger Schaden', value: 30, mods: { damage: 0.7 } },
  bag:     { name: 'Löchriger Beutel', desc: 'Du kannst keine Münzen aufheben', value: 40, mods: { noCoins: true } },
  glass:   { name: 'Glasherz',         desc: 'Ein Herz weniger, bis du es verkaufst',                value: 45, mods: { maxHp: -1 } },
  shake:   { name: 'Zitterhand',       desc: 'Deine Schüsse streuen stark',     value: 25, mods: { spread: 0.45 } },
  fog:     { name: 'Trübe Linse',      desc: 'Du siehst nur noch dein Umfeld',  value: 35, mods: { vision: 70 } },
  slow:    { name: 'Träger Abzug',     desc: 'Du schießt 30 % langsamer',       value: 30, mods: { fireRate: 0.7 } },
  curse:   { name: 'Herzloser Fluch',  desc: 'Gegner lassen keine Herzen fallen', value: 35, mods: { noHearts: true } },
  socks:   { name: 'Rutschsocken',     desc: 'Du schlitterst wie auf Eis',      value: 35, mods: { slippery: true } },
  brood:   { name: 'Zornige Brut',     desc: 'Besiegte Gegner schießen im Sterben vier Kugeln', value: 40, mods: { revenge: true } },
  cramp:   { name: 'Wadenkrampf',      desc: 'Du kannst nicht sprinten',        value: 35, mods: { noDash: true } },
  breeze:  { name: 'Scharfe Brise',    desc: 'Gegnerische Geschosse fliegen 35 % schneller', value: 35, mods: { enemyBullet: 1.35 } },
  usury:   { name: 'Wucherzins',       desc: 'Im Laden kostet alles das Doppelte', value: 60, mods: { priceMul: 2 } },
  skin:    { name: 'Dünne Haut',       desc: 'Nach einem Treffer bist du nur eine Viertelsekunde unverwundbar statt einer ganzen', value: 40, mods: { invuln: 0.25 } },
  breath:  { name: 'Kurzer Atem',      desc: 'Deine Schüsse fliegen nur halb so weit', value: 30, mods: { range: 0.5 } },
  moth:    { name: 'Münzmotte',        desc: 'Frisst alle 4 Sekunden eine deiner Münzen', value: 45, mods: { coinDrain: 240 } },
  lure:    { name: 'Lockvogel',        desc: 'In fast jedem Raum warten zwei Gegner mehr', value: 40, mods: { extraEnemies: 2 } },
  satchel: { name: 'Schwere Tasche',   desc: 'Dein Sprint lädt doppelt so lange', value: 30, mods: { dashCd: 2 } },
  pockets: { name: 'Volle Taschen',    desc: 'Je mehr Münzen du trägst, desto langsamer läufst du', value: 40, mods: { coinWeight: 0.004 } },
  toll:    { name: 'Türzoll',          desc: 'Jeder neue Raum kostet dich 5 Münzen', value: 35, mods: { doorToll: 5 } },
  hyper:   { name: 'Aufgedrehte Brut', desc: 'Gegner laufen 25 % schneller', value: 40, mods: { enemySpeed: 1.25 } },
  trefoil: { name: 'Dreiblättriger Klee', desc: 'Pech: Gegner, Kisten und Truhen geben nur halb so viel, und seltener Gutes', value: 40, mods: { luck: 0.5 } },
};

// Positive Verbesserungen (Shop, Truhen, Boss)
// Mehrere summieren ihre Wirkung (stats.js). max: eigene Grenze je Spieler statt UPGRADE_MAX.
// Jede Verbesserung höchstens UPGRADE_MAX-mal je Spieler, außer sie hat ein eigenes max
export const UPGRADE_MAX = 2;
export const UPGRADES = {
  swift:  { name: 'Flinkfuß',     desc: '+15 % Lauftempo',  price: 25, mods: { speed: 1.15 } },
  sharp:  { name: 'Scharfschliff', desc: '+25 % Schaden',   price: 30, mods: { damage: 1.25 } },
  heart:  { name: 'Zusatzherz',   desc: '+1 maximales Herz', price: 35, mods: { maxHp: 1 } },
  rapid:  { name: 'Schnellfinger', desc: '+20 % Feuerrate', price: 30, mods: { fireRate: 1.2 } },
  scope:  { name: 'Fernrohr',     desc: '+30 % Reichweite', price: 25, mods: { range: 1.3 } },
  extra:  { name: 'Zweitlauf',    desc: 'Jeder Schuss hat ein Geschoss mehr', price: 45, mods: { extraShots: 1 } },
  leech:  { name: 'Herzdieb',     desc: 'Alle 15 Siege heilst du ein Herz', price: 40, mods: { leech: 1 } },
  magnet: { name: 'Magnetgürtel', desc: 'Beute fliegt aus der 2,5-fachen Entfernung zu dir', price: 20, max: 1, mods: { magnet: 2.5 } },   // einer reicht, zwei zögen fast aus dem ganzen Raum
  pillow: { name: 'Kissenpanzer', desc: 'Fängt in jedem Raum einen Treffer ab', price: 40, mods: { shield: 1 } },
  ram:    { name: 'Rempler',      desc: 'Dein Sprint verletzt Gegner und stößt sie weg', price: 30, mods: { ram: 5 } },
  spring: { name: 'Federkern',    desc: 'Jeder Treffer prallt mit 20 % Chance wirkungslos ab', price: 40, mods: { hitChance: 0.8 } },
  drill:  { name: 'Bohrspitze',   desc: 'Deine Geschosse durchschlagen einen Gegner mehr', price: 40, mods: { pierce: 1 } },
  bang:   { name: 'Knallkissen',  desc: 'Wirst du verletzt, knallt es rings um dich und trifft alle Gegner dort', price: 35, mods: { bang: 6 } },
  shoes:  { name: 'Turnschuhe',   desc: 'Dein Sprint lädt 40 % schneller', price: 25, mods: { dashCd: 0.6 } },
  clover: { name: 'Vierblättriger Klee', desc: 'Glück: Was du besiegst oder öffnest, gibt 20 % mehr, und öfter Gutes', price: 35, mods: { luck: 1.2 } },
};

export const ENEMIES = {
  crawler:  { name: 'Staubmaus',      hp: 5,   speed: 0.8,  r: 6,  coins: [1, 2] },
  buzzer:   { name: 'Knallmotte',     hp: 2,   speed: 1.45, r: 4,  coins: [0, 1], flying: true },
  spitter:  { name: 'Stachelkaktus',  hp: 7,   speed: 0.5,  r: 7,  coins: [1, 3] },
  charger:  { name: 'Saugrobo',       hp: 10,  speed: 0.4,  r: 8,  coins: [2, 3] },
  splitter: { name: 'Teigklops',      hp: 8,   speed: 0.6,  r: 8,  coins: [1, 2] },
  crumb:    { name: 'Teigkrümel',     hp: 2,   speed: 1.2,  r: 4,  coins: [0, 1] },
  popper:   { name: 'Popcornmais',    hp: 6,   speed: 1.6,  r: 6,  coins: [1, 3] },
  boss:     { name: 'Wollmaus-König', hp: 140, speed: 0.35, r: 16, coins: [15, 18], boss: true },
  toaster:  { name: 'Toaster-Tyrann', hp: 190, speed: 0.3,  r: 17, coins: [18, 22], boss: true },
  double:   { name: 'Doppelgänger',   hp: 26,  speed: 1,    r: 6,  coins: [8, 10] },
  duck:     { name: 'Quietsche-Admiral', hp: 170, speed: 0.4, r: 16, coins: [20, 24], boss: true, flying: true },
  washer:   { name: 'Schleudergang',  hp: 180, speed: 0.3,  r: 17, coins: [22, 26], boss: true },
  teddy:    { name: 'Brummbär Balduin', hp: 150, speed: 0.35, r: 16, coins: [15, 18], boss: true },
  gnome:    { name: 'Zwergenkönig Zipfel', hp: 185, speed: 0.5, r: 14, coins: [18, 22], boss: true },
  ghost:    { name: 'Laken-Lord',     hp: 165, speed: 0.45, r: 15, coins: [20, 24], boss: true, flying: true },
  magnet:   { name: 'Magnet-Magnus',  hp: 180, speed: 0.3,  r: 17, coins: [22, 26], boss: true },
  fishhead: { name: 'Fischkopf Flossbert', hp: 200, speed: 0.5, r: 17, coins: [26, 30], boss: true, flying: true },
  // fixed: steht fest und lässt sich nicht wegschieben
  nest:     { name: 'Mottennest',     hp: 16,  speed: 0,    r: 9,  coins: [2, 4], fixed: true },
  spook:    { name: 'Staubgespenst',  hp: 6,   speed: 0.7,  r: 6,  coins: [1, 3], flying: true },
  bubble:   { name: 'Seifenblase',    hp: 4,   speed: 0.55, r: 8,  coins: [1, 2], flying: true },
  shaker:   { name: 'Pfefferstreuer', hp: 14,  speed: 0,    r: 7,  coins: [2, 4], fixed: true },
  sock:     { name: 'Stinkesocke',    hp: 5,   speed: 0.5,  r: 5,  coins: [1, 2] },
  pile:     { name: 'Wäscheberg',     hp: 22,  speed: 0.3,  r: 10, coins: [3, 5] },
  piggy:    { name: 'Sparschwein',    hp: 40,  speed: 1.5,  r: 8,  coins: [8, 10] },
};

// Der allererste Raum eines Laufs ist zum Üben: Stachelkakteen, die weit weg stehen bleiben und langsam schießen.
// apart: Mindestabstand vom Start, gap: voneinander; shot: Tempo der Stacheln (sonst 1,8), every: Ticks zwischen zwei Schüssen
export const PRACTICE = { kind: 'spitter', apart: 170, gap: 60, shot: 0.8, every: [180, 270] };

export const SHOP_PRICES = { heart: 8, key: 10 };
