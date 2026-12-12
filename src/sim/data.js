// Reine Spieldaten (Balancing). Keine Logik, kein DOM.
export const TILE = 16, COLS = 30, ROWS = 17;
export const W = COLS * TILE, H = ROWS * TILE; // 480 x 272 Welt-Einheiten
export const TICK_RATE = 60;

export const T = { FLOOR: 0, WALL: 1, ROCK: 2, CRATE: 3, DOOR: 4, DOOR_OPEN: 5 };

// Raumfolge einer Ebene: drei Kampfräume, dazwischen der Laden, am Ende der Boss.
export const FLOOR_PLAN = ['combat', 'combat', 'shop', 'combat', 'boss'];

// Jede Ebene hat ein Thema mit eigenen Gegnern und eigenem Boss. Nach dem Boss kommt das nächste Thema.
export const THEMES = [
  { id: 'living', name: 'Wohnzimmer', boss: 'boss',
    pool: [['crawler', 'crawler', 'buzzer'], ['spitter', 'spitter'], ['charger', 'charger']],
    bossRocks: [[7, 5], [8, 5], [21, 5], [22, 5], [7, 11], [8, 11], [21, 11], [22, 11]] },
  { id: 'kitchen', name: 'Küche', boss: 'toaster',
    pool: [['crumb', 'crumb', 'splitter', 'buzzer'], ['popper', 'popper', 'splitter'], ['charger', 'popper']],
    bossRocks: [[5, 4], [24, 4], [5, 12], [24, 12], [14, 8], [15, 8]] },
];
export const themeFor = floor => THEMES[(floor - 1) % THEMES.length];

// Spielfiguren
export const CHARACTERS = {
  polster: { name: 'Polster', desc: 'Ausgewogen: 4 Herzen und Erbsenpistole.', hp: 4, weapon: 'pistol', mods: {} },
  flitzi:  { name: 'Flitzi',  desc: 'Flink, Sprint lädt schnell. Nur 3 Herzen.', hp: 3, weapon: 'twin', mods: { speed: 1.2, dashCd: 0.6 } },
  brummer: { name: 'Brummer', desc: '5 Herzen und Streubüchse, dafür träge.', hp: 5, weapon: 'shotgun', mods: { speed: 0.86 } },
  kraemer: { name: 'Krämer',  desc: 'Artefakte bringen 25 % mehr. Startet mit Schlüssel.', hp: 4, weapon: 'pistol', keys: 1, mods: { sell: 1.25 } },
};

// Waffen. range = Reichweite in Welt-Einheiten (Raum: 480 breit), rate = Ticks zwischen zwei Schüssen.
// Schussarten: count (mehrere Kugeln), parallel (nebeneinander), ring (rundum), burst (Salve),
// pierce (durchschlägt Gegner), bounce (prallt ab), explode (Radius), wave (Schlangenlinie),
// homing (lenkt auf Gegner), boom (kommt zurück), angles (feste Richtungen relativ zum Ziel), jitter (Tempo streut),
// accel / drag (wird schneller / langsamer), grow (wächst je Tick), life (feste Flugzeit statt range / speed),
// orbit (kreist in diesem Abstand um den Spieler), split (zerplatzt in die genannte Waffe).
// Treffer-Wirkungen: slow (klebt, Ticks), burn (brennt, Ticks), chain (springt auf so viele Gegner über), knock (Rückstoß).
// part: nur Splitter einer anderen Waffe, nie zu finden. Neue Waffen ans Ende (Nummer im Netz, siehe NET_VERSION).
export const WEAPONS = {
  pistol:  { name: 'Erbsenpistole',     dmg: 2,   rate: 15, speed: 4.2, range: 190, count: 1, spread: 0.05, size: 2,   color: '#fff3b0', desc: 'Einzelschuss, verlässlich', price: 0 },
  shotgun: { name: 'Streubüchse',       dmg: 1.5, rate: 38, speed: 4.4, range: 95,  count: 5, spread: 0.55, size: 2,   color: '#ffd27a', desc: 'Fächer aus fünf Kugeln, nur nah', price: 30 },
  smg:     { name: 'Rattermax',         dmg: 1,   rate: 6,  speed: 4.6, range: 150, count: 1, spread: 0.2,  size: 1.5, color: '#fff3b0', desc: 'Dauerfeuer, ungenau', price: 35 },
  twin:    { name: 'Zwillingsschleuder', dmg: 1.3, rate: 14, speed: 4.2, range: 165, count: 2, spread: 0.04, size: 1.8, color: '#b9f6ff', parallel: 3.5, desc: 'Zwei Kugeln nebeneinander', price: 30 },
  burst:   { name: 'Dreierpack',        dmg: 2,   rate: 34, speed: 4.8, range: 230, count: 1, spread: 0.03, size: 2,   color: '#ffe066', burst: 3, desc: 'Salve aus drei Schüssen', price: 35 },
  needle:  { name: 'Nadelwerfer',       dmg: 3,   rate: 26, speed: 6,   range: 430, count: 1, spread: 0.01, size: 1.5, color: '#e8f1ff', pierce: 3, desc: 'Schnell und weit, durchschlägt Gegner', price: 40 },
  bouncer: { name: 'Flummiwerfer',      dmg: 2,   rate: 22, speed: 3.4, range: 560, count: 1, spread: 0.08, size: 3,   color: '#7df9ff', bounce: 4, desc: 'Prallt viermal ab', price: 40 },
  cannon:  { name: 'Korkenkanone',      dmg: 5,   rate: 50, speed: 3.0, range: 240, count: 1, spread: 0.03, size: 4,   color: '#ff9b42', explode: 26, desc: 'Explodiert beim Aufprall', price: 45 },
  bubble:  { name: 'Seifenblaser',      dmg: 4,   rate: 30, speed: 1.7, range: 270, count: 1, spread: 0.15, size: 5,   color: '#c9b8ff', desc: 'Große, sehr langsame Blase', price: 35 },
  flame:   { name: 'Glutpuster',        dmg: 0.7, rate: 3,  speed: 2.8, range: 58,  count: 1, spread: 0.45, size: 3,   color: '#ff7a3d', pierce: 99, desc: 'Flammenstrahl aus nächster Nähe', price: 45 },
  ring:    { name: 'Rundumschlag',      dmg: 2,   rate: 40, speed: 3.6, range: 105, count: 10, spread: 0,   size: 2,   color: '#ff9de1', ring: true, desc: 'Zehn Kugeln rundum', price: 35 },
  wave:    { name: 'Wellenreiter',      dmg: 2.5, rate: 18, speed: 3.4, range: 300, count: 1, spread: 0.02, size: 2.5, color: '#8dffb0', wave: 2.6, pierce: 1, desc: 'Fliegt in Schlangenlinie', price: 40 },
  homing:  { name: 'Spürnase',          dmg: 1.5, rate: 17, speed: 3.0, range: 320, count: 1, spread: 0.3,  size: 2,   color: '#ff8fa3', homing: 0.09, desc: 'Lenkt auf Gegner', price: 45 },
  boom:    { name: 'Bumerang-Bügel',    dmg: 2.5, rate: 44, speed: 3.8, range: 150, count: 1, spread: 0.02, size: 3.5, color: '#f7d154', boom: true, pierce: 99, desc: 'Fliegt hin und zurück', price: 40 },
  tacker:  { name: 'Tackerkanone',      dmg: 1.1, rate: 40, speed: 5.2, range: 130, count: 1, spread: 0.1,  size: 1.4, color: '#d5dbe6', burst: 5, desc: 'Salve aus fünf schnellen Klammern', price: 35 },
  confetti: { name: 'Konfettikanone',   dmg: 1.1, rate: 42, speed: 4.6, range: 95,  count: 12, spread: 1.3, size: 1.8, color: '#ff9de1', jitter: 0.5, desc: 'Breite Wolke aus zwölf Schnipseln', price: 35 },
  rocket:  { name: 'Silvesterrakete',   dmg: 7,   rate: 62, speed: 1.2, range: 300, count: 1, spread: 0.05, size: 3,   color: '#ff5d5d', accel: 1.06, life: 64, homing: 0.03, explode: 34, desc: 'Startet träge, wird schnell, großer Knall', price: 55 },
  mine:    { name: 'Reißzweckenmine',   dmg: 8,   rate: 48, speed: 4,   range: 50,  count: 1, spread: 0.1,  size: 4,   color: '#ff4f6d', drag: 0.92, life: 360, explode: 36, desc: 'Bleibt liegen und explodiert bei Berührung', price: 45 },
  glue:    { name: 'Klebespritze',      dmg: 1.6, rate: 16, speed: 3.8, range: 200, count: 1, spread: 0.06, size: 2.6, color: '#f4f7d0', slow: 120, desc: 'Getroffene Gegner kleben fest und werden langsam', price: 40 },
  chili:   { name: 'Chilistreuer',      dmg: 0.6, rate: 22, speed: 3.8, range: 100, count: 4, spread: 0.5,  size: 1.6, color: '#ff5a2b', burn: 180, desc: 'Getroffene Gegner brennen drei Sekunden', price: 40 },
  spark:   { name: 'Steckdosenblitz',   dmg: 1.8, rate: 20, speed: 6,   range: 150, count: 1, spread: 0.08, size: 2,   color: '#8fe3ff', chain: 2, desc: 'Springt auf zwei weitere Gegner über', price: 50 },
  pan:     { name: 'Bratpfanne',        dmg: 6,   rate: 28, speed: 3.2, range: 34,  count: 1, spread: 0,    size: 8,   color: '#aeb6c4', knock: 4, pierce: 99, desc: 'Schlag aus nächster Nähe, schleudert Gegner weg', price: 35 },
  keys:    { name: 'Schlüsselbund',     dmg: 3,   rate: 130, speed: 3.6, range: 32, count: 3, spread: 0,    size: 3,   color: '#ffe9a8', orbit: 32, life: 130, pierce: 99, desc: 'Drei Schlüssel kreisen um dich', price: 45 },
  egg:     { name: 'Eierwerfer',        dmg: 2.5, rate: 36, speed: 3.2, range: 170, count: 1, spread: 0.04, size: 3.4, color: '#fff6e0', split: 'shell', desc: 'Zerplatzt in sechs Splitter', price: 45 },
  dual:    { name: 'Doppelföhn',        dmg: 2.2, rate: 15, speed: 4.2, range: 140, count: 2, spread: 0.06, size: 2.2, color: '#ffb3d9', angles: [0, Math.PI], desc: 'Schießt gleichzeitig nach vorn und hinten', price: 35 },
  mega:    { name: 'Megafon',           dmg: 2.5, rate: 32, speed: 3,   range: 160, count: 1, spread: 0,    size: 3,   color: '#b6a5ff', grow: 0.16, knock: 1.5, pierce: 99, desc: 'Schallwelle wächst und schiebt Gegner zurück', price: 45 },
  laser:   { name: 'Laserpointer',      dmg: 1.1, rate: 7,  speed: 9,   range: 450, count: 1, spread: 0,    size: 1.2, color: '#ff3b5c', desc: 'Schnell, genau und fast durch den ganzen Raum', price: 50 },
  plate:   { name: 'Tellerwurf',        dmg: 3,   rate: 32, speed: 3.8, range: 420, count: 1, spread: 0.03, size: 3.6, color: '#eaf2ff', bounce: 3, pierce: 99, desc: 'Fliegt durch Gegner und prallt dreimal ab', price: 45 },
  shell:   { name: 'Eierschale',        dmg: 1.2, rate: 1,  speed: 3.6, range: 48,  count: 6, spread: 0,    size: 1.5, color: '#fff6e0', ring: true, part: true, desc: '', price: 0 },
};

// Artefakte: bringen NUR Nachteile, solange man sie trägt – dafür zahlt der Händler gut.
export const ARTIFACTS = {
  lead:    { name: 'Bleigewicht',      desc: 'Du läufst 25 % langsamer',        value: 30, mods: { speed: 0.75 } },
  dull:    { name: 'Stumpfes Pulver',  desc: 'Deine Schüsse machen 30 % weniger Schaden', value: 30, mods: { damage: 0.7 } },
  bag:     { name: 'Löchriger Beutel', desc: 'Du kannst keine Münzen aufheben', value: 40, mods: { noCoins: true } },
  glass:   { name: 'Glasherz',         desc: 'Ein Herz weniger',                value: 45, mods: { maxHp: -1 } },
  shake:   { name: 'Zitterhand',       desc: 'Deine Schüsse streuen stark',     value: 25, mods: { spread: 0.45 } },
  fog:     { name: 'Trübe Linse',      desc: 'Du siehst nur noch dein Umfeld',  value: 35, mods: { vision: 70 } },
  slow:    { name: 'Träger Abzug',     desc: 'Du schießt 30 % langsamer',       value: 30, mods: { fireRate: 0.7 } },
  curse:   { name: 'Herzloser Fluch',  desc: 'Gegner lassen keine Herzen fallen', value: 35, mods: { noHearts: true } },
  socks:   { name: 'Rutschsocken',     desc: 'Du schlitterst wie auf Eis',      value: 35, mods: { slippery: true } },
  brood:   { name: 'Zornige Brut',     desc: 'Besiegte Gegner schießen im Sterben vier Kugeln', value: 40, mods: { revenge: true } },
  cramp:   { name: 'Wadenkrampf',      desc: 'Du kannst nicht sprinten',        value: 35, mods: { noDash: true } },
  breeze:  { name: 'Scharfe Brise',    desc: 'Gegnerische Geschosse fliegen 35 % schneller', value: 35, mods: { enemyBullet: 1.35 } },
  usury:   { name: 'Wucherzins',       desc: 'Im Laden kostet alles das Doppelte', value: 30, mods: { priceMul: 2 } },
  skin:    { name: 'Dünne Haut',       desc: 'Nach einem Treffer bist du kaum geschützt', value: 40, mods: { invuln: 0.25 } },
  breath:  { name: 'Kurzer Atem',      desc: 'Deine Schüsse fliegen nur halb so weit', value: 30, mods: { range: 0.5 } },
  moth:    { name: 'Münzmotte',        desc: 'Frisst alle 4 Sekunden eine deiner Münzen', value: 45, mods: { coinDrain: 240 } },
  lure:    { name: 'Lockvogel',        desc: 'In jedem Raum warten zwei Gegner mehr', value: 40, mods: { extraEnemies: 2 } },
};

// Positive Verbesserungen (Shop, Truhen, Boss)
export const UPGRADES = {
  swift:  { name: 'Flinkfuß',     desc: '+15 % Lauftempo',  price: 25, mods: { speed: 1.15 } },
  sharp:  { name: 'Scharfschliff', desc: '+25 % Schaden',   price: 30, mods: { damage: 1.25 } },
  heart:  { name: 'Zusatzherz',   desc: '+1 maximales Herz', price: 35, mods: { maxHp: 1 } },
  rapid:  { name: 'Schnellfinger', desc: '+20 % Feuerrate', price: 30, mods: { fireRate: 1.2 } },
  scope:  { name: 'Fernrohr',     desc: '+30 % Reichweite', price: 25, mods: { range: 1.3 } },
  extra:  { name: 'Zweitlauf',    desc: 'Jeder Schuss hat ein Geschoss mehr', price: 45, mods: { extraShots: 1 } },
  leech:  { name: 'Herzdieb',     desc: 'Alle 15 Siege heilst du ein Herz', price: 40, mods: { leech: 1 } },
  magnet: { name: 'Magnetgürtel', desc: 'Beute fliegt aus der 2,5-fachen Entfernung zu dir', price: 20, mods: { magnet: 2.5 } },
  pillow: { name: 'Kissenpanzer', desc: 'Fängt in jedem Raum einen Treffer ab', price: 40, mods: { shield: 1 } },
  ram:    { name: 'Rempler',      desc: 'Dein Sprint verletzt Gegner und stößt sie weg', price: 30, mods: { ram: 5 } },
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
};

export const SHOP_PRICES = { heart: 8, key: 10 };
