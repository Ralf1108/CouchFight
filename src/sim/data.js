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
// homing (lenkt auf Gegner), boom (kommt zurück).
export const WEAPONS = {
  pistol:  { name: 'Erbsenpistole',     dmg: 2,   rate: 15, speed: 4.2, range: 190, count: 1, spread: 0.05, size: 2,   color: '#fff3b0', price: 0 },
  shotgun: { name: 'Streubüchse',       dmg: 1.5, rate: 38, speed: 4.4, range: 95,  count: 5, spread: 0.55, size: 2,   color: '#ffd27a', price: 30 },
  smg:     { name: 'Rattermax',         dmg: 1,   rate: 6,  speed: 4.6, range: 150, count: 1, spread: 0.2,  size: 1.5, color: '#fff3b0', price: 35 },
  twin:    { name: 'Zwillingsschleuder', dmg: 1.3, rate: 14, speed: 4.2, range: 165, count: 2, spread: 0.04, size: 1.8, color: '#b9f6ff', parallel: 3.5, price: 30 },
  burst:   { name: 'Dreierpack',        dmg: 2,   rate: 34, speed: 4.8, range: 230, count: 1, spread: 0.03, size: 2,   color: '#ffe066', burst: 3, price: 35 },
  needle:  { name: 'Nadelwerfer',       dmg: 3,   rate: 26, speed: 6,   range: 430, count: 1, spread: 0.01, size: 1.5, color: '#e8f1ff', pierce: 3, price: 40 },
  bouncer: { name: 'Flummiwerfer',      dmg: 2,   rate: 22, speed: 3.4, range: 560, count: 1, spread: 0.08, size: 3,   color: '#7df9ff', bounce: 4, price: 40 },
  cannon:  { name: 'Korkenkanone',      dmg: 5,   rate: 50, speed: 3.0, range: 240, count: 1, spread: 0.03, size: 4,   color: '#ff9b42', explode: 26, price: 45 },
  bubble:  { name: 'Seifenblaser',      dmg: 4,   rate: 30, speed: 1.7, range: 270, count: 1, spread: 0.15, size: 5,   color: '#c9b8ff', price: 35 },
  flame:   { name: 'Glutpuster',        dmg: 0.7, rate: 3,  speed: 2.8, range: 58,  count: 1, spread: 0.45, size: 3,   color: '#ff7a3d', pierce: 99, price: 45 },
  ring:    { name: 'Rundumschlag',      dmg: 2,   rate: 40, speed: 3.6, range: 105, count: 10, spread: 0,   size: 2,   color: '#ff9de1', ring: true, price: 35 },
  wave:    { name: 'Wellenreiter',      dmg: 2.5, rate: 18, speed: 3.4, range: 300, count: 1, spread: 0.02, size: 2.5, color: '#8dffb0', wave: 2.6, pierce: 1, price: 40 },
  homing:  { name: 'Spürnase',          dmg: 1.5, rate: 17, speed: 3.0, range: 320, count: 1, spread: 0.3,  size: 2,   color: '#ff8fa3', homing: 0.09, price: 45 },
  boom:    { name: 'Bumerang-Bügel',    dmg: 2.5, rate: 44, speed: 3.8, range: 150, count: 1, spread: 0.02, size: 3.5, color: '#f7d154', boom: true, pierce: 99, price: 40 },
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
