// Reine Spieldaten (Balancing). Keine Logik, kein DOM.
export const TILE = 16, COLS = 30, ROWS = 17;
export const W = COLS * TILE, H = ROWS * TILE; // 480 x 272 Welt-Einheiten
export const TICK_RATE = 60;

export const T = { FLOOR: 0, WALL: 1, ROCK: 2, CRATE: 3, DOOR: 4, DOOR_OPEN: 5 };

// Raumfolge einer Ebene
export const FLOOR_PLAN = ['combat', 'combat', 'shop', 'combat', 'combat', 'boss'];

export const WEAPONS = {
  pistol:  { name: 'Erbsenpistole', dmg: 2,   rate: 15, speed: 4.2, count: 1, spread: 0.05, life: 70,  size: 2, price: 0 },
  shotgun: { name: 'Streubüchse',   dmg: 1.5, rate: 38, speed: 4.4, count: 5, spread: 0.55, life: 26,  size: 2, price: 30 },
  smg:     { name: 'Rattermax',     dmg: 1,   rate: 6,  speed: 4.6, count: 1, spread: 0.2,  life: 60,  size: 1.5, price: 35 },
  bouncer: { name: 'Flummiwerfer',  dmg: 2,   rate: 22, speed: 3.4, count: 1, spread: 0.08, life: 200, size: 3, bounce: 4, price: 40 },
  cannon:  { name: 'Korkenkanone',  dmg: 5,   rate: 50, speed: 3.0, count: 1, spread: 0.03, life: 80,  size: 4, explode: 26, price: 45 },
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
};

// Positive Verbesserungen (Shop, Truhen, Boss)
export const UPGRADES = {
  swift:  { name: 'Flinkfuß',     desc: '+15 % Lauftempo',  price: 25, mods: { speed: 1.15 } },
  sharp:  { name: 'Scharfschliff', desc: '+25 % Schaden',   price: 30, mods: { damage: 1.25 } },
  heart:  { name: 'Zusatzherz',   desc: '+1 maximales Herz', price: 35, mods: { maxHp: 1 } },
  rapid:  { name: 'Schnellfinger', desc: '+20 % Feuerrate', price: 30, mods: { fireRate: 1.2 } },
};

export const ENEMIES = {
  crawler: { name: 'Staubmaus',    hp: 5,   speed: 0.8,  r: 6,  coins: [1, 2] },
  buzzer:  { name: 'Knallmotte',   hp: 2,   speed: 1.45, r: 4,  coins: [0, 1], flying: true },
  spitter: { name: 'Stachelkaktus', hp: 7,  speed: 0.5,  r: 7,  coins: [1, 3] },
  charger: { name: 'Saugrobo',     hp: 10,  speed: 0.4,  r: 8,  coins: [2, 3] },
  boss:    { name: 'Wollmaus-König', hp: 140, speed: 0.35, r: 16, coins: [15, 18] },
};

export const SHOP_PRICES = { heart: 8, key: 10 };
