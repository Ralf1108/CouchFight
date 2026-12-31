// Darstellung: liest den Spielzustand nur, verändert ihn nie.
import { FS_PAD, TOUCH, sizeButtons, safe, readSafe } from './input.js';
import { createIcons } from './icons.js';
import { TILE, COLS, ROWS, W, H, T, GEAR, GEAR_WAIT, WEAPONS, ARTIFACTS, UPGRADES, ENEMIES, COUCH, CHARACTERS, THEMES, FLOORS, MAZE, FLICKER, DIFFS, AUTO_TAKE, roomClass, coinOf, stageOf, COINS, COMBO, COUNTDOWN, DANCE, SPECIALS } from '../sim/data.js';
import { DANCE_CELL, wallNormal, wallLines, cellCenter, safeAt } from '../sim/dance.js';
import { gearReady, gearSpot, gearPress } from '../sim/gear.js';
import { playerStats, findInteractable, sellValue, priceFor, atDoor } from '../sim/game.js';
import { weaponStats, weaponDps, maxedUpgrade, upgradeMax } from '../sim/stats.js';
import { weaponScene, ROOM_TEXT } from './lexikon.js';
import { doorPos, beltDir } from '../sim/level.js';
import { retro, ink, filter, createLayers, snapper, scanlines, CELL, MONO } from './retro.js';
import { THEME_GFX, createFurniture } from './furniture.js';
import { createEffects } from './effects.js';

const PAD_TIP = 'solange Gegner im Raum sind. Du musst nur zielen, die Taste hält es an. Ohne Gegner schießt du mit ihr selbst.';
const PCOL = ['#ff8a5b', '#5bc0ff', '#9be564', '#f7d154'];
const ROOM_NAME = { combat: 'Kampfraum', shop: 'Trödelladen', boss: 'Endgegner', maze: 'Labyrinth', lava: 'Der Boden ist Lava', ice: 'Rutschpartie', swarm: 'Mottenalarm',
  treasure: 'Schatzkammer', belt: 'Fließband', pillow: 'Kissenschlacht', flicker: 'Wackelkontakt', double: 'Doppelgänger',
  nest: 'Mottennester', haunt: 'Geisterstunde', bubble: 'Schaumparty', pepper: 'Pfefferregen', laundry: 'Waschtag', piggy: 'Schweinejagd', waves: 'Ungebetene Gäste', dance: 'Tanzfläche', brawl: 'Handgemenge' };
// Eine kurze Zeile je Raum: Titel und Hinweis müssen zusammen auf 390 px Breite passen (etwa 55 Zeichen)
const ROOM_HINT = {
  maze: 'Such den Ausgang rechts!',
  lava: 'Nach rechts, mit Sprint hinüber!',
  ice: 'Rutschiger Boden – besiege alle!',
  swarm: 'Halte durch, bis die Zeit um ist!',
  treasure: 'Raus, bevor die Tür zufällt!',
  belt: 'Der Boden schiebt mal hin, mal her',
  flicker: 'Merk dir, wo die Gegner stehen!',
  double: 'Deine Kopie schießt mit deiner Waffe!',
  nest: 'Zerstöre zuerst die Nester!',
  haunt: 'Gespenster tauchen neben dir auf!',
  bubble: 'Abstand! Blasen platzen in Spritzer',
  pepper: 'Nutze die Pausen der Pfefferstreuer!',
  laundry: 'Weich den Sockenknäueln aus!',
  piggy: 'Fang das Sparschwein, bevor es flieht!',
  waves: 'Sie kommen in Wellen!',
  dance: 'Aufs richtige Feld, über Wände sprinten!',
  brawl: 'Nur Nahkampf – ran an die Gegner!',
};
// Tanzfläche: Farben der Felder und ihre Namen (Reihenfolge wie im Spielstand)
const DANCE_COL = ['#ff4d6d', '#ffd23f', '#3ddc6b', '#3fa3ff'], DANCE_NAME = ['Rot', 'Gelb', 'Grün', 'Blau'];
const WAVE_FROM = { left: 'von links', right: 'von rechts', top: 'von oben', bottom: 'von unten', sides: 'von links und rechts', all: 'von allen Seiten' };
// Türschild: was hinter der Tür wartet
const DOOR_SIGN = {
  normal: { name: 'normaler Raum', color: '#8fd0ff' }, special: { name: 'Spezialraum', color: '#d08bff' },
  shop: { name: 'Händler', color: '#f7d154' }, boss: { name: 'Endgegner', color: '#ff5d73' },
  win: { name: 'dein Sieg', color: '#9be564' },
};
const DIFF_COL = ['#9be564', '#f7d154', '#ff9b42', '#ff5d73'];
const roomLabel = (r, s) => (r.type === 'shop' ? 'Laden' : r.type === 'boss' ? 'Endgegner' : `Raum ${r.nr}/${(DIFFS[s.diff] || DIFFS[0]).rooms}`);
const MSG = { nokey: 'Dir fehlt ein Schlüssel', noart: 'Du hast keine Verschlechterungen zum Verkaufen', hpfull: 'Deine Herzen sind voll', poor: 'Zu wenig Münzen', maxed: 'Mehr davon kannst du nicht tragen',
  youhost: 'Der Host ist weg – jetzt bist du der Host!', newhost: 'Der Host ist weg – ein Mitspieler übernimmt' };
const CHEST_MSG = { weapon: 'Truhe: eine Waffe!', coins: 'Truhe: Münzregen!', upgrade: 'Truhe: eine Verbesserung!', swarm: 'Truhe: Knallmotten – aber mit Münzen!' };
const NO_RUG = ['maze', 'lava', 'ice', 'belt', 'shop', 'dance'];    // hier liegt kein Teppich
const DIE_COLOR = { fishhead: '#3fa7b0', buzzer: '#f7d154', splitter: '#e8d9b5', crumb: '#e8d9b5', popper: '#fff3b0', toaster: '#b9c4cf', duck: '#ffd93b', washer: '#e6ebf0', double: '#7d6a96', teddy: '#b98558', gnome: '#e0483e', ghost: '#f1f1fa', magnet: '#d9453a',
  nest: '#b08a5a', spook: '#cfc8dc', bubble: '#aee1ff', shaker: '#c9ced6', sock: '#7fb36a', pile: '#f0e9d8', piggy: '#f29bb4' };
const themeName = id => (THEMES.find(t => t.id === id) || THEMES[0]).name;
const SANS = 'system-ui, "Segoe UI", Roboto, sans-serif';
let FONT = SANS;                                           // im C64-Modus eine Schreibmaschinenschrift
const backdrop = () => { FONT = retro.on ? MONO : SANS; return retro.on ? '#2e2c9b' : '#16121c'; };   // Farbe um den Raum herum
const minText = () => (TOUCH ? 13 : 11);   // kleinste Schrift für Hinweise: am Touch-Gerät (größere Knöpfe, FS_PAD 48) größer
let HUD_TOP = 52; // Platz für die Anzeige über dem Raum im Hochformat (CSS-Pixel), mit Kamera-Aussparung entsprechend mehr (resize)

// offscreen: zeichnet nur einzelne Szenen fürs Lexikon (drawScene), ohne Fenstergröße
export const IRIS_MS = 2600;   // Dauer der Kreisblende beim Game Over

export function createRenderer(canvas, { offscreen = false } = {}) {
  const ctx = canvas.getContext('2d');
  // Dunkel-Maske (Labyrinth, Wackelkontakt, eingeschränkte Sicht): bekommt erst Speicher, wenn ein Raum dunkel ist, und gibt ihn außerhalb wieder ab
  const mask = document.createElement('canvas'), mctx = mask.getContext('2d');
  mask.width = mask.height = 0;
  const deco = createFurniture(ctx), fx = createEffects(ctx);
  const view = { big: 1, scale: 1, top: 0, bot: 0, camX: 0, camY: 0, w: 0, h: 0, dpr: 1, portrait: false, near: false };   // near: Bildausschnitt „Nah“ (Einstellung)
  let particles = [], bubbles = [], banners = [], shake = 0, late = [];
  const layers = createLayers(ctx);
  const snap = snapper(ctx);
  const crisp = fn => { if (retro.on) late.push(fn); else fn(); };   // Schrift im Raum: im C64-Modus erst nach dem Filter, sonst unlesbar
  const t0 = performance.now();
  const now = () => performance.now() - t0;

  function resize() {
    view.dpr = Math.min(window.devicePixelRatio || 1, 3);
    view.w = innerWidth; view.h = innerHeight; view.portrait = view.h > view.w;
    // Große Fenster und Tablets: Menü, Anzeige und Kästen wachsen mit. Bezug: hochkant ein Handy, am Tablet quer etwas früher als am PC (Finger statt Maus)
    const [bw, bh] = view.portrait ? [440, 900] : TOUCH ? [960, 640] : [1280, 720];
    view.big = Math.max(1, Math.min(1.75, view.w / bw, view.h / bh));
    readSafe();
    sizeButtons(view.big, topStrip() - 6, view.portrait ? 1 : view.big);
    canvas.width = Math.round(view.w * view.dpr);
    canvas.height = Math.round(view.h * view.dpr);
    fitRoom();
  }
  // Die Leisten liegen nie über dem Raum, sie haben eigene Streifen. Quer: oben Ortsangabe und Knöpfe (view.top), unten die Spieler an
  // diesem Gerät (view.bot, zu dritt und viert zwei Zeilen). Hochkant: Ortsangabe über dem Raum (HUD_TOP), die Spieler ganz unten.
  // Mitspieler an anderen Geräten haben keine Zeile.
  const hudU = () => Math.max(11, Math.min(16 * view.big, view.w / 26, view.h / 22)), rowHeight = () => hudU() * 1.8;
  const topStrip = () => Math.max(rowHeight() + 2, (TOUCH ? 36 : 32) * view.big);   // quer liegen darin auch die Knöpfe (index.html, --g)
  function hudOwn(state, ui) {
    const all = state.players.filter(p => !p.gone), own = all.filter(p => !ui.locals || ui.locals.includes(p.id));
    return own.length ? own : all;
  }
  function fitRoom(own = 1) {
    const row = rowHeight();
    HUD_TOP = 52 * view.big + (view.portrait ? safe.t : 0);
    view.top = view.portrait ? 0 : topStrip(); view.bot = view.portrait ? 0 : row * (own > 2 ? 2 : 1) + 2;
    const h = view.h - view.top - view.bot, fit = Math.min(view.w / W, h / H), free = view.h - safe.t - safe.b;
    // Hochformat: Raum füllt die obere Hälfte (nah: 60 %), Kamera folgt dem Spieler; unten bleibt Platz für die Daumen.
    // Querformat: ganzer Raum; nah: volle Breite, die Kamera folgt dann nach oben und unten (mindestens 70 % der Raumhöhe bleiben sichtbar)
    if (view.portrait) view.scale = Math.max(fit, view.near ? Math.min(2 * view.big, (free * 0.6) / H) : Math.min(1.7 * view.big, (free * 0.52) / H));
    else view.scale = view.near ? Math.max(fit, Math.min(view.w / W, h / (H * 0.7))) : fit;
  }
  function setNear(on) { view.near = !!on; if (!offscreen) resize(); }
  if (!offscreen) { resize(); addEventListener('resize', resize); }

  function updateCamera(state, ui) {
    fitRoom(hudOwn(state, ui || {}).length);
    const vw = view.w / view.scale, vh = (view.h - view.top - view.bot) / view.scale;
    const mine = ((ui && ui.locals) || []).map(i => state.players[i]).filter(p => p.alive);   // online zählen die Figuren an diesem Gerät
    const alive = mine.length ? mine : state.players.filter(p => p.alive);
    const ps = alive.length ? alive : state.players;
    const cx = ps.reduce((a, p) => a + p.x, 0) / ps.length, cy = ps.reduce((a, p) => a + p.y, 0) / ps.length;
    view.camX = vw >= W ? -(vw - W) / 2 : Math.max(0, Math.min(W - vw, cx - vw / 2));
    if (vh >= H) view.camY = view.portrait ? -Math.min(HUD_TOP / view.scale, vh - H) : -(vh - H) / 2;
    else view.camY = Math.max(0, Math.min(H - vh, cy - vh / 2));
    view.camY -= view.top / view.scale;                      // der Raum beginnt unter dem oberen Streifen
  }
  const screenToWorld = (sx, sy) => ({ x: sx / view.scale + view.camX, y: sy / view.scale + view.camY });
  const worldToScreen = (x, y) => ({ x: (x - view.camX) * view.scale, y: (y - view.camY) * view.scale });

  function reset() { particles = []; bubbles = []; banners = []; shake = 0; lastCount = 0; losAt = -1e9; }
  // Etwas passiert an einer Stelle im Raum: Sprechblase genau dort (Welt-Einheiten)
  let keysSeen = 0;
  // Was ein Schlüssel tut, steht nur bei den ersten drei auf diesem Gerät da, danach nie wieder (die Szenen im Lexikon zählen nicht)
  function keyHint() {
    if (offscreen) return true;
    try { keysSeen = Math.max(keysSeen, Number(localStorage.getItem('cf-keys')) || 0); } catch { /* kein Speicher: zählt nur bis zum Neuladen */ }
    if (keysSeen >= 3) return false;
    keysSeen++;
    try { localStorage.setItem('cf-keys', keysSeen); } catch { /* egal */ }
    return true;
  }
  function say(e, title, color, desc = '') {
    bubbles = bubbles.filter(b => b.title !== title || Math.hypot(b.x - e.x, b.y - e.y) > 30);   // dieselbe Meldung nicht stapeln
    bubbles.push({ x: e.x, y: e.y, title, desc, color, at: now(), time: Math.min(4500, 1300 + (title.length + desc.length) * 42) });
    if (bubbles.length > 6) bubbles.shift();
  }
  // Etwas betrifft alle: eine Zeile ganz unten am Bildrand. Eine nach der anderen. Kurz halten!
  function banner(title, line = '') {
    banners.push({ title, line, at: 0, time: Math.min(4500, 1600 + (title + line).length * 42) });
    if (banners.length > 3) banners.splice(1, 1);
  }
  function burst(x, y, n, color, speed = 1.5, size = 2, life = 26) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, v = (0.3 + Math.random()) * speed;
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, color, size });
    }
  }

  function onEvents(events) {
    for (const e of events) {
      switch (e.t) {
        case 'hit': burst(e.x, e.y, 4, '#fff3b0', 1.2, 1.5, 12); break;
        case 'spark': burst(e.x, e.y, 3, '#d8d8e8', 1, 1.2, 10); break;
        case 'die':
          burst(e.x, e.y, ENEMIES[e.kind].boss ? 60 : 12, DIE_COLOR[e.kind] || '#b9b4c7', ENEMIES[e.kind].boss ? 3 : 1.6, 2.5);
          if (ENEMIES[e.kind].boss) shake = 14;
          break;
        case 'explode':
          particles.push({ ring: true, x: e.x, y: e.y, r: e.r, life: e.soul ? 24 : 16, max: e.soul ? 24 : 16, soul: e.soul });
          burst(e.x, e.y, 14, e.soul ? '#7db8ff' : '#ff9b42', 2.2, 2.5, 20); shake = Math.max(shake, 6);
          break;
        case 'zap': particles.push({ zap: true, x: e.x, y: e.y, x2: e.x2, y2: e.y2, life: 9, max: 9 }); break;
        case 'shield': burst(e.x, e.y, 16, '#cfe6ff', 1.8, 2.5, 24); say(e, 'Treffer abgefangen', '#cfe6ff'); break;
        case 'blue': burst(e.x, e.y, 16, '#4aa8ff', 1.8, 2.5, 26); say(e, 'Treffer abgefangen', '#8fc8ff', 'Ein blaues Herz weniger'); break;
        case 'revive':
          for (const r of [20, 36]) particles.push({ ring: true, x: e.x, y: e.y, r, life: 34, max: 34, gold: true });
          burst(e.x, e.y, 40, '#ffd65a', 2.4, 3, 46); say(e, 'Wiederbelebt!', '#f7d154', 'Dein Totem ist verbraucht');
          break;
        case 'dodge':                                       // Federkern: der Schuss fliegt sichtbar davon
          particles.push({ word: 'Abgeprallt!', x: e.x, y: e.y - 13, life: 40, max: 40 });
          burst(e.x + Math.cos(e.a) * 7, e.y + Math.sin(e.a) * 7, 7, '#b5ee88', 1.4, 1.8, 16);
          if (e.shot) { const a = e.a + (Math.random() - 0.5) * 1.2; particles.push({ shot: true, x: e.x + Math.cos(e.a) * 8, y: e.y + Math.sin(e.a) * 8, vx: Math.cos(a) * 3.2, vy: Math.sin(a) * 3.2, life: 22, max: 22 }); }
          break;
        case 'use':
          say(e, GEAR[e.kind].name, '#ffe27a', GEAR[e.kind].desc);
          if (e.kind === 'boiler') shake = Math.max(shake, 7);
          break;
        case 'heal': burst(e.x, e.y, 10, '#ff5d73', 1.2, 2, 26); say(e, e.n === 0.5 ? '+½ Herz' : '+1 Herz', '#ff9aa8'); break;
        case 'join': banner(`${CHARACTERS[e.char].name} ist dabei!`, e.now ? '' : 'Spielt ab dem nächsten Raum mit'); break;
        case 'crate': burst(e.x, e.y, 8, '#c9a26b', 1.4, 2.5, 22); break;
        case 'hurt': shake = Math.max(shake, 8); burst(e.x, e.y, 10, '#ff5d73', 1.8, 2); break;
        case 'pdie': burst(e.x, e.y, 30, PCOL[e.pid % 4], 2.2, 3, 40); break;
        case 'dash': burst(e.x, e.y, 6, '#ffffff', 0.8, 1.5, 14); break;
        case 'combo': burst(e.x, e.y, 26, '#ffd65a', 2, 2.6, 34); say(e, 'Kombo!', '#ffd65a', `${COMBO.kills} Gegner in ${COMBO.window / 60} Sekunden: ${COMBO.time / 60} Sekunden schneller`); break;
        case 'clear': banner(e.type === 'boss' ? 'Boss besiegt!' : e.type === 'swarm' ? 'Durchgehalten!' : e.type === 'waves' ? 'Alle Wellen besiegt!' : e.type === 'dance' ? 'Alle Runden überstanden!' : 'Raum geschafft!', `Tür offen, dahinter: ${DOOR_SIGN[roomClass(e.next)].name}`); break;
        case 'room': bubbles = []; banners = [];             // was im alten Raum war, interessiert nicht mehr
          if (ROOM_HINT[e.type] || e.weapon) banner(ROOM_NAME[e.type], ROOM_HINT[e.type] || `Alle kämpfen mit: ${WEAPONS[e.weapon].name}`);
          else if (e.type === 'combat' && e.floor === 1 && e.nr === 1) banner('Übungsraum', 'Die Kakteen bleiben stehen – weich den Stacheln aus!');
          else banner(`${themeName(e.theme)} · Ebene ${e.floor}`, e.type === 'combat' ? '' : ROOM_NAME[e.type]);
          if (e.nr === 1 && e.floor > 1 && stageOf(e.floor) !== stageOf(e.floor - 1)) { const c = coinOf(e.floor); banner(`Ab jetzt ${c.name.replace('münze', 'münzen')}`, `Jede zählt ${c.value} ${c.value > 1 ? 'Münzen' : 'Münze'}`); }   // neue Münzsorte, nach dem Hinweis zum Raum
          break;
        case 'lock': banner('Zu gierig!', 'Tür zu – besiege alle Gegner!'); shake = 10; break;
        case 'wave': banner(`Welle ${e.n}`, `Sie kommen ${WAVE_FROM[e.from]}!`); shake = Math.max(shake, 5); break;
        case 'belt': banner('Das Fließband dreht um'); break;
        case 'dance': if (e.d.phase === 'fire' && e.d.kind !== 'wall') shake = Math.max(shake, 4); break;
        case 'newheart': banner('Irgendwo ist ein Herz aufgetaucht'); break;
        case 'drain': burst(e.x, e.y - 6, 5, '#d9a8ff', 1, 1.5, 18); break;
        case 'msg': if (e.x === undefined) banner(MSG[e.code] || e.code); else say(e, MSG[e.code] || e.code, '#ffb3a8'); break;
        case 'sell':
          burst(e.x, e.y, 20, '#f7d154', 2, 2);
          if (e.auto) {                                     // beim Betreten: für alle (die Lampe ist hochkant oft nicht im Bild), vor dem Namen des Raums
            banner(`+${e.coins} Münzen${e.team > 1 ? ' für jeden' : ''}`, `${e.count} Verschlechterung${e.count > 1 ? 'en' : ''} verkauft`);
            banners.unshift(banners.pop());
          }
          else say(e, `+${e.coins} Münzen${e.team > 1 ? ' für jeden' : ''}`, '#f7d154', `${e.count} Verschlechterung${e.count > 1 ? 'en' : ''} verkauft`);
          break;
        case 'chest':
          burst(e.x, e.y, 14, '#f7d154', 1.8, 2);
          say(e, CHEST_MSG[e.result], e.result === 'swarm' ? '#ffb3a8' : '#f7d154');
          break;
        case 'pickup':
          if (e.kind === 'artifact') say(e, `${ARTIFACTS[e.ref].name}${e.team > 1 ? ' (für alle)' : ''}`, '#d9a8ff', ARTIFACTS[e.ref].desc);
          else if (e.kind === 'upgrade') say(e, UPGRADES[e.ref].name, '#9be564', UPGRADES[e.ref].desc);
          else if (e.kind === 'weapon') say(e, WEAPONS[e.ref].name, '#ffe9a8', WEAPONS[e.ref].desc);
          else if (e.kind === 'goldheart') { say(e, 'Goldenes Herz', '#f7d154', [e.heal && `+${String(e.heal).replace('.5', '½').replace(/^0(?=½)/, '')} ${e.heal > 1 ? 'Herzen' : 'Herz'}`, e.blue && `+${e.blue} ${e.blue > 1 ? 'blaue Herzen' : 'blaues Herz'}`].filter(Boolean).join(', ')); burst(e.x, e.y, 18, '#ffd65a', 1.6, 2.2, 34); }
          else if (e.kind === 'blueheart') { say(e, 'Blaues Herz', '#8fc8ff', 'Fängt einen Treffer ab'); burst(e.x, e.y, 10, '#4aa8ff', 1.2, 2, 26); }
          else if (e.kind === 'totem') { say(e, 'Totem', '#f7d154', 'Belebt dich einmal wieder'); burst(e.x, e.y, 22, '#ffd65a', 1.6, 2.2, 36); }
          else if (e.kind === 'key' && keyHint()) say(e, 'Schlüssel', '#ffe9a8', 'Öffnet eine Truhe');
          burst(e.x, e.y, 5, e.kind === 'coin' ? metal[0] : '#ffffff', 1, 1.5, 14);
          break;
      }
    }
  }

  // ------------------------------------------------------------ Zeichenhelfer
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, 6.2832); }
  function shadow(x, y, r) { ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.45, 0, 0, 6.2832); ctx.fill(); }
  function eyes(x, y, gap, r, lookX = 0, lookY = 0) {
    for (const sx of [-1, 1]) {
      ctx.fillStyle = '#fff'; circle(x + sx * gap, y, r); ctx.fill();
      ctx.fillStyle = '#1a1420'; circle(x + sx * gap + lookX * r * 0.5, y + lookY * r * 0.5, r * 0.55); ctx.fill();
    }
  }
  function heart(x, y, s, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.1, x, y - s * 0.35);
    ctx.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(0.6, s * 0.22); ctx.stroke(); }
  }
  function glow(x, y, r, rgb, tick) {
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${0.5 + Math.sin(tick / 12) * 0.15})`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g; circle(x, y, r); ctx.fill();
  }
  // blaues Herz mit Lichtfleck, damit es sich auch ohne Farbe vom roten unterscheidet
  function blueHeart(x, y, s) {
    heart(x, y, s, '#4aa8ff', '#123f7a');
    ctx.fillStyle = '#d6ecff'; ctx.beginPath(); ctx.ellipse(x - s * 0.42, y - s * 0.32, s * 0.24, s * 0.15, -0.6, 0, 6.2832); ctx.fill();
  }
  // Totem: gelbes Kreuz mit breiten Enden und rotem Stein, s: halbe Höhe
  function totem(x, y, s) {
    const cy = y - s * 0.22, arm = (dx, dy, len) => {
      const a = s * 0.17, b = s * 0.34;
      ctx.moveTo(x - dy * a, cy + dx * a); ctx.lineTo(x + dx * len - dy * b, cy + dy * len + dx * b);
      ctx.lineTo(x + dx * len + dy * b, cy + dy * len - dx * b); ctx.lineTo(x + dy * a, cy - dx * a); ctx.closePath();
    };
    ctx.beginPath(); arm(0, -1, s * 0.78); arm(0, 1, s * 1.22); arm(-1, 0, s * 0.74); arm(1, 0, s * 0.74);
    ctx.lineJoin = 'round'; ctx.strokeStyle = '#7a4b00'; ctx.lineWidth = Math.max(0.8, s * 0.3); ctx.stroke();
    ctx.fillStyle = '#ffd23e'; ctx.fill(); circle(x, cy, s * 0.32); ctx.fill();
    ctx.fillStyle = '#e0383e'; circle(x, cy, s * 0.2); ctx.fill();
  }
  // goldenes Herz: größer, mit Schein und wanderndem Funkeln
  function goldHeart(x, y, tick) {
    glow(x, y, 13, '255,214,90', tick);
    heart(x, y, 6.2, '#ffc928', '#8a5a00');
    ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.ellipse(x - 2.6, y - 2, 1.5, 0.9, -0.6, 0, 6.2832); ctx.fill();
    const k = (tick % 70) / 70, q = Math.floor(tick / 70) % 3, r = Math.sin(k * Math.PI) * 2.6, sx = x + [5, -5.5, 1][q], sy = y + [-4.5, 1, 5][q];
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx - r, sy); ctx.lineTo(sx + r, sy); ctx.moveTo(sx, sy - r); ctx.lineTo(sx, sy + r); ctx.stroke();
  }
  // Kleiner Totenkopf vor der Zahl der besiegten Gegner
  function skull(x, y, r) {
    ctx.fillStyle = '#e6e0ee'; circle(x, y - r * 0.15, r); ctx.fill(); rr(x - r * 0.55, y + r * 0.35, r * 1.1, r * 0.65, r * 0.2); ctx.fill();
    ctx.fillStyle = '#16121c'; circle(x - r * 0.38, y - r * 0.1, r * 0.27); ctx.fill(); circle(x + r * 0.38, y - r * 0.1, r * 0.27); ctx.fill();
    ctx.fillRect(x - r * 0.08, y + r * 0.45, r * 0.16, r * 0.45);
  }
  // Münze; col: Farben der Münzsorte (Fläche, Rand, Glanz), ohne: Gold wie in Anzeige und Preisen
  let metal = coinOf(5).col, shiny = false;                               // Sorte der Ebene, die gerade gemalt wird
  function coin(x, y, r, col = ['#f7d154', '#b8860b', '#fff3b0']) {
    ctx.fillStyle = col[1]; circle(x, y + r * 0.2, r); ctx.fill();
    ctx.fillStyle = col[0]; circle(x, y, r); ctx.fill();
    ctx.fillStyle = col[2]; circle(x - r * 0.3, y - r * 0.3, r * 0.3); ctx.fill();
  }
  function key(x, y, s) {
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = s * 0.35; ctx.lineCap = 'round';
    circle(x - s * 0.6, y, s * 0.45); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - s * 0.15, y); ctx.lineTo(x + s, y);
    ctx.moveTo(x + s * 0.6, y); ctx.lineTo(x + s * 0.6, y + s * 0.5);
    ctx.moveTo(x + s, y); ctx.lineTo(x + s, y + s * 0.5);
    ctx.stroke();
  }
  const { upgradeIcon, faultIcon, signMark } = createIcons(ctx, { circle, heart, coin });

  // ------------------------------------------------------------ Welt
  function drawLava(x, y, c, r, tick) {
    const a = Math.sin(tick / 38 + c * 0.9 + r * 1.7), b = Math.sin(tick / 27 + c * 2.1 - r);
    ctx.fillStyle = `rgb(${196 + a * 22},${58 + a * 20},22)`; ctx.fillRect(x, y, TILE + 0.5, TILE + 0.5);
    ctx.fillStyle = `rgba(255,190,70,${0.28 + b * 0.22})`; circle(x + 8 + a * 4, y + 8 + b * 4, 2.6 + b * 1.4); ctx.fill();
  }

  // Schild auf der Tür: Schwerter = normal, Stern = spezial, Münze = Händler, Totenkopf = Endgegner
  function drawDoorSign(x, y, type, tick, open) {
    const cls = roomClass(type), col = DOOR_SIGN[cls].color;
    ctx.save(); ctx.translate(x, y);
    if (open) { ctx.globalAlpha = 0.3 + Math.sin(tick / 12) * 0.12; ctx.fillStyle = col; circle(0, 0, 11); ctx.fill(); ctx.globalAlpha = 1; }
    ctx.fillStyle = '#1a1220'; circle(0, 0, 7.4); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.fillStyle = col;
    if (cls === 'normal') {
      ctx.lineCap = 'round';
      for (const m of [-1, 1]) {
        ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-3.4 * m, 3.6); ctx.lineTo(3.6 * m, -3.8); ctx.stroke();
        ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-3.6 * m, 0.9); ctx.lineTo(-0.9 * m, 3.4); ctx.stroke();
      }
    } else if (cls === 'special') {
      ctx.beginPath();
      for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? 2.2 : 5.2; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
      ctx.closePath(); ctx.fill();
    } else if (cls === 'shop') coin(0, 0, 4.4);
    else if (cls === 'win') {                               // Pokal
      ctx.beginPath(); ctx.moveTo(-3.4, -4.2); ctx.lineTo(3.4, -4.2); ctx.quadraticCurveTo(3.2, 1, 0, 1.4); ctx.quadraticCurveTo(-3.2, 1, -3.4, -4.2); ctx.fill();
      ctx.fillRect(-0.7, 1, 1.4, 2.2); ctx.fillRect(-2.6, 3, 5.2, 1.4);
      ctx.lineWidth = 1; circle(-3.6, -2.2, 1.5); ctx.stroke(); circle(3.6, -2.2, 1.5); ctx.stroke();
    } else {
      circle(0, -1, 4.2); ctx.fill(); ctx.fillRect(-2.4, 1.6, 4.8, 3);
      ctx.fillStyle = '#1a1220'; circle(-1.7, -0.9, 1.2); ctx.fill(); circle(1.7, -0.9, 1.2); ctx.fill();
      ctx.fillRect(-0.9, 2.8, 0.6, 1.8); ctx.fillRect(0.4, 2.8, 0.6, 1.8);
    }
    ctx.restore();
  }

  // Boden und Wände ändern sich im Raum nicht: einmal in eine eigene Leinwand malen und dann nur noch dieses Bild zeichnen.
  // Neu gemalt wird bei neuem Raum (anderes tiles-Feld), anderem Thema oder anderer Vergrößerung. Vorher kosteten die
  // gut 500 Felder je Bild fast die Hälfte der Zeichenzeit. Im Lexikon (offscreen) malt ein Renderer viele Räume je Bild: Dort bekommt
  // jeder Raum seine eigene Leinwand, höchstens GROUND_KEEP Stück (die zuletzt gezeigten), damit der Speicher nicht anwächst.
  const GROUND_KEEP = 48;   // mehr als auf einen großen Bildschirm passen (Möbel: 21 Szenen bei 1920×1080), sonst verdrängen sie sich gegenseitig
  const grounds = new Map();                                // state.room.tiles -> { canvas, ctx, deco, key }
  function groundFor(t) {
    let g = grounds.get(t);
    if (g) { grounds.delete(t); grounds.set(t, g); return g; }   // nach hinten: zuletzt benutzt
    if (grounds.size >= (offscreen ? GROUND_KEEP : 1)) { const [old, o] = grounds.entries().next().value; grounds.delete(old); g = o; }
    else { const canvas = document.createElement('canvas'), c2 = canvas.getContext('2d'); g = { canvas, ctx: c2, deco: createFurniture(c2) }; }
    g.key = ''; grounds.set(t, g);
    return g;
  }
  const groundCache = typeof document !== 'undefined';
  // gibt alle gemerkten Böden frei (Lexikon geschlossen): Leinwände auf 0 × 0, damit der Browser den Speicher gleich zurückbekommt
  function forgetGrounds() { for (const g of grounds.values()) g.canvas.width = g.canvas.height = 0; grounds.clear(); }
  function paintGround(state, c2, d2) {
    const t = state.room.tiles, theme = state.room.theme, g = THEME_GFX[theme] || THEME_GFX.living;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const x = c * TILE, y = r * TILE, v = t[r * COLS + c];
      if (v === T.WALL) { d2.wall(theme, x, y, g); continue; }
      d2.floor(theme, x, y, c, r, g);                // Boden: Dielen, Fliesen, Beton
      if (state.room.type === 'ice') {                      // nasser, spiegelnder Boden
        c2.fillStyle = (c + r) % 2 ? '#7fb4d0' : '#75a9c6'; c2.fillRect(x, y, TILE + 0.5, TILE + 0.5);
        if ((c * 7 + r * 5) % 11 === 0) { c2.fillStyle = 'rgba(255,255,255,.55)'; c2.beginPath(); c2.moveTo(x + 3, y + 12); c2.lineTo(x + 10, y + 3); c2.lineTo(x + 12, y + 3); c2.lineTo(x + 5, y + 12); c2.fill(); }
      }
    }
  }
  function drawTiles(state) {
    const sign = DOOR_SIGN[roomClass(state.room.next)];
    const t = state.room.tiles, theme = state.room.theme;
    if (groundCache) {
      const k = Math.min(4096 / W, Math.abs(ctx.getTransform().a)), key = `${theme}|${state.room.type}|${k.toFixed(3)}`, g = groundFor(t);
      if (key !== g.key) {
        g.canvas.width = Math.ceil(W * k); g.canvas.height = Math.ceil(H * k); g.ctx.setTransform(k, 0, 0, k, 0, 0);
        paintGround(state, g.ctx, g.deco); g.key = key;
      }
      ctx.drawImage(g.canvas, 0, 0, W, H);
    } else paintGround(state, ctx, deco);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const x = c * TILE, y = r * TILE, v = t[r * COLS + c];
      if (v === T.FLOOR || v === T.WALL || v === T.CRATE) continue;
      if (v === T.LAVA) {
        drawLava(x, y, c, r, state.tick);
        if (t[(r - 1) * COLS + c] === T.FLOOR) { ctx.fillStyle = 'rgba(40,12,10,.55)'; ctx.fillRect(x, y, TILE + 0.5, 4); }   // Kante der Insel
      } else if (v === T.DOOR) {
        ctx.fillStyle = '#20151a'; ctx.fillRect(x, y, TILE + 0.5, TILE);
        ctx.fillStyle = '#5a3a2a'; ctx.fillRect(x + 1, y + 2, TILE - 2, TILE - 2);
        ctx.fillStyle = '#20151a'; ctx.fillRect(x + 7, y + 2, 2, TILE - 2);
      } else if (v === T.DOOR_OPEN) {
        const side = c === COLS - 1, gr = side ? ctx.createLinearGradient(x + TILE, 0, x - TILE * 1.2, 0) : ctx.createLinearGradient(0, y, 0, y + TILE * 2.2);
        gr.addColorStop(0, '#fff6e6'); gr.addColorStop(0.4, sign.color + 'a0'); gr.addColorStop(1, sign.color + '00');
        ctx.fillStyle = gr;
        if (side) ctx.fillRect(x - TILE * 1.2, y, TILE * 2.2, TILE + 0.5); else ctx.fillRect(x, y, TILE + 0.5, TILE * 2.2);
      }
    }
    if (!NO_RUG.includes(state.room.type)) deco.rug(theme, t);
    if (state.room.type === 'belt') {                       // Pfeile laufen in Schubrichtung
      ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      for (let r = 1; r < ROWS - 1; r++) for (let c = 1; c < COLS - 1; c++) {
        if (t[r * COLS + c] !== T.FLOOR) continue;
        const x = (c + 0.5) * TILE, y = (r + 0.5) * TILE, b = beltDir(state.room, x, y), k = (c * b.x + r * b.y - state.tick / 14) % 3;
        ctx.fillStyle = 'rgba(20,24,34,.42)'; ctx.fillRect(c * TILE, r * TILE, TILE + 0.5, TILE + 0.5);
        ctx.strokeStyle = `rgba(247,209,84,${0.14 + 0.4 * Math.max(0, 1 - Math.abs(((k + 3) % 3) - 1))})`;
        ctx.beginPath(); ctx.moveTo(x - b.x * 2 + b.y * 4, y - b.y * 2 + b.x * 4); ctx.lineTo(x + b.x * 2, y + b.y * 2);
        ctx.lineTo(x - b.x * 2 - b.y * 4, y - b.y * 2 - b.x * 4); ctx.stroke();
      }
    }
    if (state.room.dance) drawDance(state.room.dance, state.tick, state.players);
    deco.decor(theme, t, state.room.furni);
    for (let r = 1; r < ROWS - 1; r++) for (let c = 1; c < COLS - 1; c++) if (t[r * COLS + c] === T.CRATE) deco.crate(theme, c, r);
    fx.under(state);
    fx.glow(state);
    deco.pieces(state.room.furni, t, state.tick);
    fx.twinkle(state);
    if (state.room.cleared) {                               // Pfeil zur Tür
      const b = Math.sin(state.tick / 10) * 2, door = doorPos(t);
      ctx.save(); ctx.translate(door.x, door.y); if (door.side) ctx.rotate(Math.PI / 2);
      ctx.fillStyle = sign.color; ctx.beginPath();
      ctx.moveTo(0, TILE + b); ctx.lineTo(-6, TILE * 1.7 + b); ctx.lineTo(6, TILE * 1.7 + b);
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
    const dp = doorPos(t);
    drawDoorSign(dp.x, dp.y, state.room.next, state.tick, state.room.cleared);
    const there = state.players.filter(p => atDoor(state, p)).length, alive = state.players.filter(p => p.alive).length;
    if (there && there < alive) {                           // jemand wartet in der Tür auf die anderen
      const tx = dp.side ? dp.x - TILE * 4.2 : dp.x, ty = dp.side ? dp.y - TILE * 1.3 : dp.y + TILE * 2.7;
      ctx.fillStyle = 'rgba(22,18,28,.85)'; rr(tx - 56, ty - 8, 112, 16, 8); ctx.fill();
      text(`${there}/${alive} an der Tür – alle kommen!`, tx, ty, 8, '#ffe9a8', 'center', 700);
    }
    if (state.room.type === 'shop') {                       // Teppich
      ctx.fillStyle = 'rgba(120,60,90,.55)'; rr(3.5 * TILE, 3.6 * TILE, 23 * TILE, 9.9 * TILE, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(255,220,160,.5)'; ctx.lineWidth = 1;
      rr(3.5 * TILE + 3, 3.6 * TILE + 3, 23 * TILE - 6, 9.9 * TILE - 6, 4); ctx.stroke();
    }
  }

  // Angekündigter Einschlag (Toast-Hagel des Küchen-Bosses)
  function drawHazard(h, theme) {
    const k = 1 - h.t / h.max;
    ctx.fillStyle = `rgba(255,70,70,${0.10 + k * 0.22})`; circle(h.x, h.y, h.r); ctx.fill();
    ctx.strokeStyle = `rgba(255,93,115,${0.5 + k * 0.5})`; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = `rgba(255,93,115,${0.25 + k * 0.3})`; circle(h.x, h.y, h.r * k); ctx.fill();
    if (theme === 'kids') {                                 // Bauklotz fällt von oben
      const by = h.y - (1 - k) * 110;
      ctx.fillStyle = ['#e0483e', '#4f9ad0', '#f7d154', '#6fbf5a'][Math.round(h.x + h.y) % 4]; rr(h.x - 5, by - 5, 10, 10, 1.5); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.6)'; circle(h.x, by, 1.6); ctx.fill();
      return;
    }
    if (theme === 'garden') {                               // Knallpilz wächst, bis er platzt
      const g = 0.4 + k * 0.6;
      ctx.fillStyle = '#f4f1ea'; rr(h.x - 2 * g, h.y - 1, 4 * g, 7 * g, 1.5); ctx.fill();
      ctx.fillStyle = k > 0.75 && Math.floor(h.t / 3) % 2 ? '#fff' : '#e0483e'; ctx.beginPath(); ctx.arc(h.x, h.y - 1, 7 * g, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#fff'; circle(h.x - 3 * g, h.y - 4 * g, 1.2 * g); ctx.fill(); circle(h.x + 2.5 * g, h.y - 3 * g, g); ctx.fill();
      return;
    }
    if (theme !== 'kitchen') return;                        // Sprung der Ente: nur das Zielfeld
    const fy = h.y - (1 - k) * 110;                         // die Scheibe fällt von oben herab
    ctx.fillStyle = '#9c6a2e'; rr(h.x - 5.5, fy - 5.5, 11, 11, 2.5); ctx.fill();
    ctx.fillStyle = '#e0b06a'; rr(h.x - 4, fy - 4, 8, 8, 1.5); ctx.fill();
  }

  function drawProp(pr, tick) {
    if (pr.kind === 'chest') {
      shadow(pr.x, pr.y + 7, 10);
      ctx.fillStyle = '#6b3f1d'; rr(pr.x - 9, pr.y - 5, 18, 12, 2); ctx.fill();
      ctx.fillStyle = pr.open ? '#2a1a10' : '#a5672f'; rr(pr.x - 9, pr.y - 8, 18, 8, 3); ctx.fill();
      ctx.fillStyle = '#f7d154'; ctx.fillRect(pr.x - 9, pr.y - 1, 18, 2);
      if (!pr.open) ctx.fillRect(pr.x - 2, pr.y - 3, 4, 5);
    } else {                                                // Trödler: Stehlampe mit Gesicht
      shadow(pr.x, pr.y + 12, 11);
      ctx.fillStyle = '#4a3b2a'; ctx.fillRect(pr.x - 1.5, pr.y - 4, 3, 16);
      ctx.fillStyle = '#3a2e20'; rr(pr.x - 7, pr.y + 10, 14, 3, 1.5); ctx.fill();
      const g = ctx.createRadialGradient(pr.x, pr.y - 8, 2, pr.x, pr.y - 8, 26);
      g.addColorStop(0, 'rgba(255,230,150,.35)'); g.addColorStop(1, 'rgba(255,230,150,0)');
      ctx.fillStyle = g; circle(pr.x, pr.y - 8, 26); ctx.fill();
      ctx.fillStyle = '#e9b44c'; ctx.beginPath();
      ctx.moveTo(pr.x - 6, pr.y - 16); ctx.lineTo(pr.x + 6, pr.y - 16); ctx.lineTo(pr.x + 11, pr.y - 2); ctx.lineTo(pr.x - 11, pr.y - 2);
      ctx.closePath(); ctx.fill();
      eyes(pr.x, pr.y - 8, 3.5, 2, 0, Math.sin(tick / 30));
    }
  }

  // Schussbild einer Waffe als kleines Zeichen: Bahnen der Geschosse, auf denen Punkte laufen.
  // Alles aus den Werten in WEAPONS abgeleitet, eine neue Waffe bekommt ihr Bild von selbst.
  function weaponGlyph(id, x, y, tick) {
    const w = WEAPONS[id], col = w.color || '#fff3b0', around = !!(w.ring || w.orbit), melee = w.range < 45 && w.pierce >= 99 && !w.orbit;
    const ox = around || w.angles ? x : x - 7, oy = y + (around || w.angles ? 0 : 1);
    const L = around || w.angles ? 8 : Math.max(8, Math.min(14, 6 + w.range / 40));
    ctx.fillStyle = '#20202c';
    if (around || w.angles) { circle(ox, oy, 2.2); ctx.fill(); } else { rr(ox - 4, oy - 1.6, 5.5, 3.2, 1); ctx.fill(); ctx.fillRect(ox - 3.6, oy, 2.2, 3.6); }
    if (melee) {                                            // Schwung: Bogen vor der Figur oder rundum
      const half = w.ring ? Math.PI : Math.max(0.55, w.spread / 2 + 0.35), q = (tick / 26) % 1, R = w.ring ? 7 : 8;
      ctx.lineCap = 'round'; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.6, w.size * 0.34);
      ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(ox, oy, R, -half, half); ctx.stroke();
      ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(ox, oy, R, -half + q * half * 2 - 0.35, Math.min(half, -half + q * half * 2)); ctx.stroke();
      if (w.burn) { ctx.fillStyle = '#ff7a3d'; circle(ox + R, oy - 2 - q * 3, 1.3); ctx.fill(); }
      return;
    }
    const n = around ? Math.min(8, w.count) : w.angles ? w.angles.length : Math.min(5, w.count);
    const spread = n > 1 ? Math.max(0.5, Math.min(1.5, w.spread)) : 0;
    const path = (k, t) => {                                // Ort des k-ten Geschosses zum Zeitpunkt t (0 bis 1)
      const a = around ? (k / n) * 6.2832 : w.angles ? w.angles[k] : w.parallel ? 0 : (n > 1 ? (k / (n - 1) - 0.5) * spread : 0);
      if (w.orbit) { const b = a + t * 6.2832; return [ox + Math.cos(b) * 7, oy + Math.sin(b) * 7]; }
      let d = L * t, side = w.parallel ? (k - (n - 1) / 2) * 3.2 : 0;
      if (w.drag) d = L * 0.55 * (1 - (1 - t) * (1 - t));
      if (w.boom) { d = L * Math.sin(Math.PI * t); side = -3 * Math.sin(6.2832 * t); }
      if (w.wave) side += Math.sin(t * 9.42) * 2.4;
      if (w.homing) side -= t * t * 4 * (k % 2 ? -1 : 1);
      if (w.bounce) side += 4 - Math.abs(8 * ((t * 1.5) % 1) - 4) - 2;
      return [ox + Math.cos(a) * d - Math.sin(a) * side, oy + Math.sin(a) * d + Math.cos(a) * side];
    };
    const q = (tick / (w.orbit ? 70 : 34)) % 1, r = Math.max(0.9, Math.min(2.4, w.size * 0.5)), tip = w.burn ? '#ff7a3d' : w.slow ? '#f4f7d0' : col;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let k = 0; k < n; k++) {
      ctx.strokeStyle = col; ctx.globalAlpha = 0.38; ctx.lineWidth = w.grow ? 1.4 : 0.8;
      ctx.beginPath(); for (let j = 0; j <= 10; j++) { const [px, py] = path(k, j / 10); ctx.lineTo(px, py); } ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = tip;
      for (let b = 0; b < Math.min(3, w.burst || 1); b++) {
        const t = (q + 1 - b * 0.16) % 1, [px, py] = path(k, t);
        if (w.grow) { ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(px - 2, py, 2 + t * 4, -0.9, 0.9); ctx.stroke(); }
        else { circle(px, py, r); ctx.fill(); }
      }
      const [ex, ey] = path(k, 1);
      if (w.explode && (q > 0.8 || w.drag)) { ctx.strokeStyle = w.soul ? col : '#ff9b42'; ctx.lineWidth = 1; circle(ex, ey, w.drag ? 3 + Math.sin(tick / 6) : (q - 0.8) * 24); ctx.stroke(); }
      if (w.split && q > 0.8) { ctx.strokeStyle = col; ctx.lineWidth = 0.8; ctx.beginPath(); for (let j = 0; j < 6; j++) { const a = j * 1.047, d = (q - 0.8) * 22; ctx.moveTo(ex, ey); ctx.lineTo(ex + Math.cos(a) * d, ey + Math.sin(a) * d); } ctx.stroke(); }
      if (w.chain) { ctx.strokeStyle = col; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + 2, ey - 3); ctx.lineTo(ex + 0.5, ey - 3.5); ctx.lineTo(ex + 3, ey - 6.5); ctx.stroke(); }
      if (w.knock < 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(ex - 1, ey - 4.5); ctx.lineTo(ex - 4, ey - 3); ctx.lineTo(ex - 1, ey - 1.5); ctx.stroke(); }
    }
  }

  function drawPickup(pk, tick, shopper) {
    const bob = Math.sin(tick / 14 + pk.id) * 1.5, x = pk.x, y = pk.y + bob;
    if (pk.fade) ctx.globalAlpha = tick % 16 < 8 ? 0.25 : 1;   // verschwindet gleich
    if (pk.price) { ctx.fillStyle = 'rgba(0,0,0,.3)'; rr(pk.x - 9, pk.y + 6, 18, 5, 2); ctx.fill(); }
    else shadow(pk.x, pk.y + 6, 4);
    if (pk.kind === 'coin') {
      coin(x, y, 3, metal);
      if (shiny && (tick + pk.id * 7) % 50 < 10) { ctx.fillStyle = '#fff'; ctx.fillRect(x + 1.2, y - 3.6, 0.8, 3); ctx.fillRect(x + 0.1, y - 2.5, 3, 0.8); }   // Rubin funkelt
    }
    else if (pk.kind === 'heart') heart(x, y, 4.5, '#ff5d73', '#7d1f33');
    else if (pk.kind === 'goldheart') goldHeart(x, y, tick);
    else if (pk.kind === 'blueheart') { glow(x, y, 11, '74,168,255', tick); blueHeart(x, y, 5.2); }
    else if (pk.kind === 'totem') { glow(x, y, 14, '255,214,90', tick); totem(x, y, 7); }
    else if (pk.kind === 'key') key(x, y, 4.5);
    else if (pk.kind === 'artifact') faultIcon(pk.ref, x, y);
    else if (pk.kind === 'upgrade') upgradeIcon(pk.ref, x, y);
    else if (pk.kind === 'weapon') { weaponGlyph(pk.ref, x, y, tick + pk.id * 7); ctx.globalAlpha = 1; }
    if (pk.price) crisp(() => {
      const fs = Math.max(6, 10 / view.scale), k = fs / 6;      // mindestens 10 Bildpunkte hoch, sonst am Handy kaum lesbar
      ctx.font = `600 ${fs}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#f7d154';
      ctx.fillText(shopper ? priceFor(shopper, pk) : pk.price, pk.x + 3 * k, pk.y + 17.5); coin(pk.x - 6 * k, pk.y + 17, 2 * k);
    });
    ctx.globalAlpha = 1;
  }

  // Kleber und Feuer auf einem Gegner
  function drawEnemyStatus(e, tick) {
    if (e.spawnT > 0) return;
    if (e.slowT > 0) {
      ctx.fillStyle = 'rgba(244,247,208,.75)';
      ctx.beginPath(); ctx.ellipse(e.x, e.y + e.r * 0.9, e.r * 1.25, e.r * 0.45, 0, 0, 6.2832); ctx.fill();
      circle(e.x - e.r * 0.5, e.y - e.r * 0.6, e.r * 0.28); ctx.fill();
    }
    if (e.burnT > 0)
      for (let i = 0; i < 3; i++) {
        const k = ((tick + i * 7 + e.id) % 21) / 21;
        ctx.fillStyle = k < 0.5 ? `rgba(255,200,90,${1 - k * 0.5})` : `rgba(255,90,43,${1.2 - k})`;
        circle(e.x + (i - 1) * e.r * 0.65, e.y - e.r * (0.3 + k * 1.2), 3.4 * (1 - k) + 1); ctx.fill();
      }
  }

  function drawEnemy(e, tick, room) {
    if (e.spawnT > 0) {                                     // Ankündigung, wo gleich ein Gegner erscheint
      const k = Math.max(0, 1 - e.spawnT / 50);
      ctx.strokeStyle = `rgba(255,93,115,${0.4 + k * 0.5})`; ctx.lineWidth = 1;
      circle(e.x, e.y, e.r * (1.8 - k * 0.8)); ctx.stroke();
      ctx.fillStyle = `rgba(255,93,115,${k * 0.35})`; circle(e.x, e.y, e.r * k); ctx.fill();
      return;
    }
    const x = e.x, y = e.y, r = e.r, wob = Math.sin(tick / 6 + e.id);
    const white = e.flash > 0;
    if (e.kind === 'buzzer') {                              // Knallmotte
      shadow(x, y + 8, 4);
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.beginPath(); ctx.ellipse(x - 4, y - 2, 4, 2.4 + wob, -0.4, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + 4, y - 2, 4, 2.4 + wob, 0.4, 0, 6.28); ctx.fill();
      ctx.fillStyle = white ? '#fff' : (Math.floor(tick / 8) % 2 ? '#ff9b42' : '#f7d154'); circle(x, y, r); ctx.fill();
      eyes(x, y - 0.5, 1.6, 1.1);
      return;
    }
    const dup = e.kind === 'double' && room.doubles && room.doubles[e.id & 0xFFFF];
    if (dup) {                                              // dunkle Kopie eines Spielers mit glühendem Rand
      ctx.strokeStyle = `${PCOL[dup.pid % 4]}b0`; ctx.lineWidth = 1.4; circle(x, y, r + 5 + wob * 0.6); ctx.stroke();
      drawHero(x, y, dup.char, white ? '#fff' : '#4a3d5c', Math.atan2(e.dy, e.dx), tick, { moving: true, dash: e.mode === 'charge', weapon: dup.weapon });
    } else shadow(x, y + r * 0.9, r * 1.1);
    if (e.kind === 'crawler' || e.kind === 'boss') {        // Staubmaus / Wollmaus-König: flauschiger Ball
      const boss = e.kind === 'boss', rage = boss && e.hp < e.maxHp / 2;
      ctx.fillStyle = white ? '#fff' : boss ? (rage ? '#8b5a7a' : '#6f6a86') : '#a9a4b8';
      ctx.beginPath();
      const n = boss ? 18 : 10;
      for (let i = 0; i <= n * 2; i++) {
        const a = (i / (n * 2)) * 6.2832 + tick / (boss ? 60 : 30), rad = r * (i % 2 ? 1.18 : 0.9) + wob * 0.3;
        ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
      }
      ctx.closePath(); ctx.fill();
      eyes(x, y - r * 0.15, r * 0.38, r * 0.24);
      if (boss) {
        ctx.fillStyle = '#f7d154'; ctx.beginPath();
        ctx.moveTo(x - 9, y - r - 1); ctx.lineTo(x - 9, y - r - 9); ctx.lineTo(x - 4.5, y - r - 5); ctx.lineTo(x, y - r - 10);
        ctx.lineTo(x + 4.5, y - r - 5); ctx.lineTo(x + 9, y - r - 9); ctx.lineTo(x + 9, y - r - 1);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#1a1420'; rr(x - 5, y + r * 0.35, 10, 3, 1.5); ctx.fill();
      }
    } else if (e.kind === 'spitter') {                      // Stachelkaktus im Topf
      ctx.fillStyle = '#9c5a36'; ctx.beginPath();
      ctx.moveTo(x - 6, y + 1); ctx.lineTo(x + 6, y + 1); ctx.lineTo(x + 4.5, y + 8); ctx.lineTo(x - 4.5, y + 8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = white ? '#fff' : '#4fa35a'; rr(x - 4.5, y - 9 + wob * 0.4, 9, 12, 4.5); ctx.fill();
      ctx.strokeStyle = '#d7f0c0'; ctx.lineWidth = 0.7; ctx.beginPath();
      for (const [ax, ay] of [[-5, -5], [5, -4], [-5, 0], [5, 1], [0, -10]]) {
        ctx.moveTo(x + ax * 0.8, y + ay * 0.8); ctx.lineTo(x + ax * 1.3, y + ay * 1.25);
      }
      ctx.stroke();
      eyes(x, y - 4, 2, 1.3);
    } else if (e.kind === 'charger') {                      // Saugrobo
      const wind = e.mode === 'wind', sh = wind ? Math.sin(tick * 1.5) : 0;
      ctx.fillStyle = white ? '#fff' : '#3d4250'; circle(x + sh, y, r); ctx.fill();
      ctx.fillStyle = white ? '#fff' : '#596072'; circle(x + sh, y - 1, r - 2); ctx.fill();
      ctx.fillStyle = wind || e.mode === 'charge' ? '#ff5d73' : '#7df9ff'; circle(x + sh + e.dx * 3, y - 1 + e.dy * 3, 2.2); ctx.fill();
      if (wind) {
        ctx.strokeStyle = 'rgba(255,93,115,.5)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + e.dx * 60, y + e.dy * 60); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    if (e.kind === 'splitter' || e.kind === 'crumb') {      // Teigklops / Teigkrümel
      ctx.fillStyle = white ? '#fff' : '#e8d9b5';
      ctx.beginPath(); ctx.ellipse(x, y + r * 0.15, r * (1.05 + wob * 0.07), r * (0.9 - wob * 0.07), 0, 0, 6.2832); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.3, r * 0.35, r * 0.2, -0.5, 0, 6.2832); ctx.fill();
      eyes(x, y, r * 0.36, r * 0.22);
    } else if (e.kind === 'nest') {                         // Mottennest: Papierkugel mit Flugloch
      const j = e.mode === 'wind' ? Math.sin(tick * 1.5) : 0;
      ctx.fillStyle = white ? '#fff' : '#b08a5a'; ctx.beginPath(); ctx.ellipse(x + j, y, r, r * 1.15, 0, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = '#7d5c36'; ctx.lineWidth = 1;
      for (const o of [-0.55, -0.1, 0.6]) { ctx.beginPath(); ctx.moveTo(x - r * 0.8 + j, y + o * r); ctx.quadraticCurveTo(x + j, y + o * r + 2.5, x + r * 0.8 + j, y + o * r); ctx.stroke(); }
      ctx.fillStyle = '#2a1c10'; circle(x + j, y + r * 0.3, r * 0.3); ctx.fill();
      eyes(x + j, y - r * 0.4, r * 0.3, r * 0.16);
    } else if (e.kind === 'spook') {                        // Staubgespenst: verblasst beim Huschen
      ctx.globalAlpha = e.mode === 'leap' ? 0.28 : 1;
      ctx.fillStyle = white ? '#fff' : '#cfc8dc'; ctx.beginPath(); ctx.arc(x, y - 1, r, Math.PI, 0); ctx.lineTo(x + r, y + r);
      for (let k = 0; k < 3; k++) ctx.quadraticCurveTo(x + r - (k + 0.5) * r * 0.667, y + r - 3 - wob, x + r - (k + 1) * r * 0.667, y + r);
      ctx.closePath(); ctx.fill();
      eyes(x, y - 1, r * 0.4, r * 0.24); ctx.globalAlpha = 1;
    } else if (e.kind === 'bubble') {                       // Seifenblase
      const yy = y - 3 + wob;
      ctx.fillStyle = white ? '#fff' : 'rgba(170,225,255,.38)'; circle(x, yy, r); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1; circle(x, yy, r); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,170,230,.7)'; ctx.beginPath(); ctx.arc(x, yy, r - 1.6, 0.3, 1.5); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.9)'; circle(x - r * 0.4, yy - r * 0.4, r * 0.2); ctx.fill();
      eyes(x, yy + 1, r * 0.3, r * 0.16);
    } else if (e.kind === 'shaker') {                       // Pfefferstreuer: wackelt, wenn er streut
      const j = e.mode === 'spiral' ? Math.sin(tick * 1.3) * 0.9 : 0;
      ctx.fillStyle = white ? '#fff' : '#5a5560'; rr(x - r * 0.75 + j, y - r * 0.5, r * 1.5, r * 1.5, 3); ctx.fill();
      ctx.fillStyle = white ? '#fff' : '#c9ced6'; rr(x - r * 0.6 + j, y - r * 1.1, r * 1.2, r * 0.7, 2.5); ctx.fill();
      ctx.fillStyle = '#3a3640'; for (const o of [-0.3, 0, 0.3]) { circle(x + o * r + j, y - r * 0.8, 0.7); ctx.fill(); }
      eyes(x + j, y + r * 0.2, r * 0.32, r * 0.2);
    } else if (e.kind === 'sock') {                         // Stinkesocke: duckt sich und springt
      const sq = e.mode === 'wind' ? 0.7 : 1, hop = e.mode === 'charge' ? Math.sin(((18 - e.t) / 18) * Math.PI) * 5 : 0, yy = y - hop;
      ctx.fillStyle = white ? '#fff' : '#7fb36a';
      rr(x - r * 0.6, yy + r * 0.7 - r * 2 * sq, r * 1.1, r * 2 * sq, 2.5); ctx.fill(); rr(x - r * 0.6, yy + r * 0.1, r * 1.9, r * 0.9, 2.5); ctx.fill();
      ctx.fillStyle = '#e9e2c8'; ctx.fillRect(x - r * 0.6, yy + r * 0.7 - r * 2 * sq, r * 1.1, 2);
      ctx.strokeStyle = 'rgba(160,200,90,.7)'; ctx.lineWidth = 0.8;
      for (const o of [-3, 3]) { ctx.beginPath(); ctx.moveTo(x + o, yy - r * 1.6); ctx.quadraticCurveTo(x + o + wob * 1.5, yy - r * 2.1, x + o, yy - r * 2.6); ctx.stroke(); }
      eyes(x - r * 0.05, yy - r * 0.35 * sq, r * 0.3, r * 0.2);
    } else if (e.kind === 'pile') {                         // Wäscheberg
      const up = e.mode === 'mortar' ? 2.5 : 0;
      for (const [ox, oy, rad, col] of [[-r * 0.45, r * 0.35, r * 0.7, '#6fa3d8'], [r * 0.45, r * 0.4, r * 0.65, '#e58fa5'], [0, -r * 0.15 - up, r * 0.8, '#f0e9d8']]) {
        ctx.fillStyle = white ? '#fff' : col; circle(x + ox, y + oy, rad); ctx.fill();
      }
      eyes(x, y - r * 0.15 - up, r * 0.3, r * 0.2);
    } else if (e.kind === 'piggy') {                        // Sparschwein: blinkt, bevor es türmt
      const face = e.dx >= 0 ? 1 : -1;
      ctx.globalAlpha = e.mode === 'rest' && Math.floor(tick / 5) % 2 ? 0.45 : 1;
      ctx.fillStyle = white ? '#fff' : '#e07c9a';
      for (const o of [-0.6, 0.35]) ctx.fillRect(x + o * r, y + r * 0.7, 2.5, 3 + (Math.floor(tick / 5 + o * 4) % 2));
      ctx.fillStyle = white ? '#fff' : '#f29bb4'; ctx.beginPath(); ctx.ellipse(x, y, r * 1.15, r * 0.95, 0, 0, 6.2832); ctx.fill();
      for (const o of [-0.55, 0.2]) { ctx.beginPath(); ctx.moveTo(x + o * r, y - r * 0.7); ctx.lineTo(x + (o + 0.2) * r, y - r * 1.3); ctx.lineTo(x + (o + 0.45) * r, y - r * 0.75); ctx.fill(); }
      ctx.fillStyle = '#e07c9a'; ctx.beginPath(); ctx.ellipse(x + face * r * 1.05, y + 1, r * 0.3, r * 0.38, 0, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#7d3a4e'; ctx.fillRect(x - 2.5, y - r * 0.95, 5, 1.2);
      eyes(x + face * r * 0.45, y - r * 0.2, r * 0.28, r * 0.17); ctx.globalAlpha = 1;
    } else if (e.kind === 'popper') {                       // Popcornmais
      const hop = e.t > 0 ? Math.sin(((18 - e.t) / 18) * Math.PI) * 5 : 0, yy = y - hop;
      ctx.fillStyle = white ? '#fff' : '#f2c230'; ctx.beginPath();
      ctx.moveTo(x, yy - r - 1);
      ctx.quadraticCurveTo(x + r * 1.3, yy - 1, x + r * 0.7, yy + r * 0.8);
      ctx.quadraticCurveTo(x, yy + r * 1.15, x - r * 0.7, yy + r * 0.8);
      ctx.quadraticCurveTo(x - r * 1.3, yy - 1, x, yy - r - 1);
      ctx.fill();
      ctx.fillStyle = '#fff7d6'; circle(x, yy - r * 0.55, r * 0.35); ctx.fill();
      eyes(x, yy + r * 0.1, r * 0.33, r * 0.22);
    } else if (e.kind === 'toaster') {                      // Toaster-Tyrann
      const rage = e.hp < e.maxHp / 2, sh = e.mode !== 'rest' ? Math.sin(tick * 1.2) * 0.6 : 0;
      const up = e.mode === 'mortar' ? 5 + Math.sin(tick / 3) * 2 : 2;
      ctx.fillStyle = '#9c6a2e'; rr(x - 11 + sh, y - r - up, 9, 12, 2); ctx.fill(); rr(x + 2 + sh, y - r - up, 9, 12, 2); ctx.fill();
      ctx.fillStyle = '#e0b06a'; rr(x - 10 + sh, y - r - up + 1, 7, 10, 1.5); ctx.fill(); rr(x + 3 + sh, y - r - up + 1, 7, 10, 1.5); ctx.fill();
      ctx.fillStyle = white ? '#fff' : rage ? '#d98a8a' : '#b9c4cf'; rr(x - r + sh, y - r * 0.75, r * 2, r * 1.65, 5); ctx.fill();
      ctx.fillStyle = white ? '#fff' : rage ? '#b56060' : '#8a97a5'; rr(x - r + sh, y + r * 0.45, r * 2, r * 0.45, 3); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.45)'; rr(x - r + 2 + sh, y - r * 0.75 + 2, r * 2 - 4, 3, 1.5); ctx.fill();
      eyes(x + sh, y - r * 0.05, r * 0.38, r * 0.2);
      ctx.strokeStyle = '#1a1420'; ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.beginPath();
      ctx.moveTo(x - 10 + sh, y - r * 0.42); ctx.lineTo(x - 3 + sh, y - r * 0.26);
      ctx.moveTo(x + 10 + sh, y - r * 0.42); ctx.lineTo(x + 3 + sh, y - r * 0.26);
      ctx.stroke();
      ctx.fillStyle = e.mode === 'spiral' ? '#ff5d73' : '#3a3f4a'; rr(x + r - 2 + sh, y - 2, 4, 8, 1.5); ctx.fill();
    }
    if (e.kind === 'duck') {                                // Quietsche-Admiral: Badeente mit Admiralshut
      const rage = e.hp < e.maxHp / 2, up = e.mode === 'leap' ? Math.sin((Math.max(0, Math.min(50, e.t)) / 50) * Math.PI) * 46 : wob * 0.8;
      const m = e.dx < 0 ? -1 : 1;
      ctx.save(); ctx.translate(x, y - up); ctx.scale(m, 1);
      ctx.fillStyle = white ? '#fff' : rage ? '#ffb03b' : '#ffd93b';
      ctx.beginPath(); ctx.moveTo(-r * 1.25, -r * 0.25); ctx.quadraticCurveTo(-r * 0.9, r * 0.1, -r * 0.5, 0);
      ctx.ellipse(0, r * 0.3, r * 1.05, r * 0.68, 0, Math.PI * 1.15, Math.PI * 3.1); ctx.fill();
      circle(r * 0.35, -r * 0.5, r * 0.62); ctx.fill();
      ctx.fillStyle = white ? '#fff' : rage ? '#e08a1e' : '#eebb1c'; ctx.beginPath(); ctx.ellipse(-r * 0.2, r * 0.3, r * 0.5, r * 0.3, 0.2, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#ff7a2f'; rr(r * 0.8, -r * 0.55, r * 0.62, e.mode === 'spray' ? r * 0.5 : r * 0.28, 3); ctx.fill();
      ctx.fillStyle = '#fff'; circle(r * 0.5, -r * 0.62, r * 0.2); ctx.fill(); ctx.fillStyle = '#1a1420'; circle(r * 0.56, -r * 0.6, r * 0.11); ctx.fill();
      ctx.fillStyle = '#27386b'; ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.92); ctx.quadraticCurveTo(r * 0.35, -r * 1.85, r * 1.2, -r * 0.92); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f7d154'; ctx.fillRect(-r * 0.5, -r * 1.0, r * 1.7, 2); circle(r * 0.35, -r * 1.2, 2); ctx.fill();
      ctx.restore();
    } else if (e.kind === 'washer') {                       // Schleudergang: Waschmaschine mit Trommel
      const rage = e.hp < e.maxHp / 2, sh = e.mode === 'rest' ? 0 : Math.sin(tick * 1.7) * 1.1, X = x + sh;
      if (e.mode === 'wind') {
        ctx.strokeStyle = 'rgba(255,93,115,.6)'; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + e.dx * 130, y + e.dy * 130); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.fillStyle = white ? '#fff' : rage ? '#e9b3ab' : '#e6ebf0'; rr(X - r, y - r, r * 2, r * 1.95, 4); ctx.fill();
      ctx.fillStyle = white ? '#fff' : rage ? '#c98078' : '#b4bfca'; rr(X - r, y - r, r * 2, r * 0.45, 4); ctx.fill();
      ctx.fillStyle = rage ? '#ff3b4f' : '#5bc0ff'; circle(X + r * 0.65, y - r * 0.78, 2); ctx.fill();
      ctx.fillStyle = '#5a6673'; circle(X, y + r * 0.22, r * 0.66); ctx.fill();
      ctx.fillStyle = '#9fd8ee'; circle(X, y + r * 0.22, r * 0.53); ctx.fill();
      const spin = tick * (e.mode === 'spiral' || e.mode === 'charge' ? 0.4 : 0.05);
      ['#ff8a5b', '#b6a5ff', '#9be564'].forEach((col, i) => {
        const a = spin + i * 2.094; ctx.fillStyle = col; circle(X + Math.cos(a) * r * 0.36, y + r * 0.22 + Math.sin(a) * r * 0.36, 2.6); ctx.fill();
      });
      eyes(X, y + r * 0.12, r * 0.22, r * 0.17);
      ctx.strokeStyle = '#1a1420'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath();
      ctx.moveTo(X - 9, y - r * 0.32); ctx.lineTo(X - 2.5, y - r * 0.16); ctx.moveTo(X + 9, y - r * 0.32); ctx.lineTo(X + 2.5, y - r * 0.16); ctx.stroke();
    } else if (e.kind === 'teddy') {                        // Brummbär Balduin: geflickter Teddy
      const rage = e.hp < e.maxHp / 2, fur = white ? '#fff' : rage ? '#b5653a' : '#b98558', dark = white ? '#fff' : rage ? '#8a4526' : '#8f6238';
      if (e.mode === 'wind') {
        ctx.strokeStyle = 'rgba(255,93,115,.6)'; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + e.dx * 130, y + e.dy * 130); ctx.stroke(); ctx.setLineDash([]);
      }
      const sh = e.mode === 'wind' ? Math.sin(tick * 1.5) * 0.8 : 0, X = x + sh;
      for (const k of [-1, 1]) { ctx.fillStyle = dark; circle(X + k * r * 0.72, y - r * 0.78, r * 0.36); ctx.fill(); ctx.fillStyle = '#e8b98a'; circle(X + k * r * 0.72, y - r * 0.78, r * 0.18); ctx.fill(); }
      ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(X, y, r, r * (e.mode === 'charge' ? 0.86 : 1), 0, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#e8c9a0'; ctx.beginPath(); ctx.ellipse(X, y + r * 0.32, r * 0.48, r * 0.36, 0, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#2a1c12'; circle(X, y + r * 0.18, r * 0.13); ctx.fill();
      ctx.fillStyle = '#5b8fd0'; rr(X + r * 0.34, y + r * 0.42, r * 0.4, r * 0.34, 1.5); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(X + r * 0.4, y + r * 0.5); ctx.lineTo(X + r * 0.68, y + r * 0.68); ctx.moveTo(X + r * 0.68, y + r * 0.5); ctx.lineTo(X + r * 0.4, y + r * 0.68); ctx.stroke();
      eyes(X, y - r * 0.2, r * 0.36, r * 0.17);
      ctx.strokeStyle = '#2a1c12'; ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.beginPath();
      ctx.moveTo(X - 9, y - r * 0.56); ctx.lineTo(X - 2.5, y - r * 0.4); ctx.moveTo(X + 9, y - r * 0.56); ctx.lineTo(X + 2.5, y - r * 0.4); ctx.stroke();
    } else if (e.kind === 'gnome') {                        // Zwergenkönig Zipfel: Gartenzwerg mit Krone am Hut
      const rage = e.hp < e.maxHp / 2, bob = e.mode === 'spray' ? Math.abs(Math.sin(tick / 4)) * 2 : 0, Y = y - bob;
      ctx.fillStyle = white ? '#fff' : rage ? '#7a3fb5' : '#3f6fb5'; rr(x - r * 0.8, Y - r * 0.1, r * 1.6, r * 1.1, r * 0.4); ctx.fill();
      ctx.fillStyle = '#2a1c12'; ctx.fillRect(x - r * 0.8, Y + r * 0.45, r * 1.6, 2.2); ctx.fillStyle = '#f7d154'; ctx.fillRect(x - 2, Y + r * 0.42, 4, 3);
      ctx.fillStyle = white ? '#fff' : '#f2c9a0'; circle(x, Y - r * 0.3, r * 0.56); ctx.fill();
      ctx.fillStyle = white ? '#fff' : '#f4f1ea'; ctx.beginPath(); ctx.moveTo(x - r * 0.62, Y - r * 0.24); ctx.lineTo(x + r * 0.62, Y - r * 0.24); ctx.lineTo(x, Y + r * 0.75); ctx.fill();
      ctx.fillStyle = white ? '#fff' : rage ? '#ff3b4f' : '#e0483e'; ctx.beginPath(); ctx.moveTo(x - r * 0.66, Y - r * 0.6); ctx.lineTo(x + r * 0.66, Y - r * 0.6); ctx.lineTo(x + r * 0.12 + wob, Y - r * 1.9); ctx.fill();
      ctx.fillStyle = '#f7d154'; ctx.fillRect(x - r * 0.66, Y - r * 0.72, r * 1.32, 2.4);
      for (const k of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(x + k * r * 0.44 - 2, Y - r * 0.72); ctx.lineTo(x + k * r * 0.44, Y - r * 0.72 - 3.4); ctx.lineTo(x + k * r * 0.44 + 2, Y - r * 0.72); ctx.fill(); }
      eyes(x, Y - r * 0.38, r * 0.26, r * 0.14);
      ctx.strokeStyle = '#8a5a34'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + r * 0.9, Y + r * 0.7); ctx.lineTo(x + r * 1.1, Y - r * 0.5); ctx.stroke();   // Schaufel
      ctx.fillStyle = '#9aa5ae'; rr(x + r * 0.92, Y - r * 0.95, r * 0.4, r * 0.5, 1.5); ctx.fill();
    } else if (e.kind === 'ghost') {                        // Laken-Lord: Gespenst im Bettlaken, verblasst beim Verschwinden
      const rage = e.hp < e.maxHp / 2, gone = e.mode === 'leap' ? Math.sin((Math.max(0, Math.min(40, e.t)) / 40) * Math.PI) : 0, Y = y - 3 + wob * 1.2;
      ctx.globalAlpha = 0.95 - gone * 0.8;
      ctx.fillStyle = white ? '#fff' : rage ? '#e3c9f5' : '#f1f1fa';
      ctx.beginPath(); ctx.arc(x, Y - r * 0.2, r, Math.PI, 0);
      for (let k = 0; k <= 6; k++) ctx.lineTo(x + r - (k / 6) * r * 2, Y + r * (k % 2 ? 0.62 : 0.95) + Math.sin(tick / 7 + k) * 1.2);
      ctx.fill();
      ctx.fillStyle = 'rgba(120,120,160,.25)'; ctx.beginPath(); ctx.ellipse(x - r * 0.45, Y, r * 0.2, r * 0.7, 0.12, 0, 6.2832); ctx.fill();
      ctx.fillStyle = rage ? '#7a1f4a' : '#1a1420';
      ctx.beginPath(); ctx.ellipse(x - r * 0.36, Y - r * 0.3, r * 0.17, r * 0.26, 0, 0, 6.2832); ctx.fill(); ctx.beginPath(); ctx.ellipse(x + r * 0.36, Y - r * 0.3, r * 0.17, r * 0.26, 0, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x, Y + r * 0.2, r * 0.2, e.mode === 'spiral' ? r * 0.32 : r * 0.16, 0, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#5b8fd0'; rr(x + r * 0.3, Y + r * 0.35, r * 0.34, r * 0.3, 1.2); ctx.fill();   // Flicken
      ctx.globalAlpha = 1;
    } else if (e.kind === 'fishhead') {                     // Fischkopf Flossbert: großer Fischkopf mit Glotzaugen, schaut in Schwimmrichtung
      const rage = e.hp < e.maxHp / 2, dir = Math.sign(e.dx) || 1;
      const sh = e.mode === 'charge' ? Math.sin(tick * 1.8) * 0.8 : 0, X = x + sh, Y = y + wob, body = white ? '#fff' : rage ? '#3f7bb0' : '#3fa7b0', belly = white ? '#fff' : '#d9f1e6';
      if (e.mode === 'charge') {                               // rote Linie: dahin schießt er gleich
        ctx.strokeStyle = 'rgba(255,77,94,.55)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + e.dx * 150, y + e.dy * 150); ctx.stroke(); ctx.setLineDash([]);
      } else if (e.mode === 'spray') {
        ctx.strokeStyle = 'rgba(205,238,250,.55)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
        for (const o of [-8, 0, 8]) { ctx.beginPath(); ctx.moveTo(x - e.dx * 22 - e.dy * o, y - e.dy * 22 + e.dx * o); ctx.lineTo(x - e.dx * 34 - e.dy * o, y - e.dy * 34 + e.dx * o); ctx.stroke(); }
      }
      ctx.save(); ctx.translate(X, Y); ctx.scale(dir, 1);
      const flap = Math.sin(tick / (e.mode === 'spray' ? 2 : 6)) * 0.35;
      ctx.fillStyle = white ? '#fff' : '#f2a13a';                                       // Schwanzflosse
      ctx.beginPath(); ctx.moveTo(-r * 0.75, 0); ctx.lineTo(-r * 1.4, -r * 0.6 + flap * r); ctx.lineTo(-r * 1.25, 0); ctx.lineTo(-r * 1.4, r * 0.6 + flap * r); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-r * 0.4, -r * 0.7); ctx.quadraticCurveTo(0, -r * 1.35, r * 0.35, -r * 0.75); ctx.fill();   // Rückenflosse
      ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.02, r * 0.82, 0, 0, 6.2832); ctx.fill();
      ctx.fillStyle = belly; ctx.beginPath(); ctx.ellipse(r * 0.1, r * 0.38, r * 0.7, r * 0.36, 0, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = 'rgba(20,50,60,.45)'; ctx.lineWidth = 1.2;                       // Kiemen
      for (const k of [0, 1]) { ctx.beginPath(); ctx.arc(-r * 0.1 - k * 3, 0, r * 0.5, -0.9, 0.9); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,255,255,.25)'; for (const [a, b] of [[-0.35, -0.3], [-0.1, -0.5], [-0.55, -0.05]]) { circle(a * r, b * r, r * 0.1); ctx.fill(); }   // Schuppen-Glanz
      const mo = e.mode === 'spiral' ? 0.28 + Math.abs(Math.sin(tick / 5)) * 0.12 : 0.1;   // Maul
      ctx.fillStyle = '#5a1f2e'; ctx.beginPath(); ctx.ellipse(r * 0.86, r * 0.22, r * 0.2, r * mo, 0, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#fff'; for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(r * 0.76, r * (0.22 + k * mo * 0.8)); ctx.lineTo(r * 0.86, r * (0.22 + k * mo * 0.35)); ctx.lineTo(r * 0.96, r * (0.22 + k * mo * 0.8)); ctx.fill(); }
      ctx.restore();
      ctx.save(); ctx.translate(X + dir * r * 0.42, Y - r * 0.3);                           // Glotzauge, eins groß in Blickrichtung
      ctx.fillStyle = '#fff'; circle(0, 0, r * 0.36); ctx.fill(); ctx.strokeStyle = 'rgba(20,50,60,.6)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = rage ? '#c2304a' : '#1a1420'; circle(dir * r * 0.1, r * 0.04, r * 0.17); ctx.fill(); ctx.fillStyle = '#fff'; circle(dir * r * 0.04, -r * 0.06, r * 0.06); ctx.fill();
      if (rage) { ctx.strokeStyle = '#1a1420'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-dir * r * 0.36, -r * 0.48); ctx.lineTo(dir * r * 0.3, -r * 0.3); ctx.stroke(); }
      ctx.restore();
      if (e.mode === 'spiral') { ctx.strokeStyle = 'rgba(205,238,250,.8)'; ctx.lineWidth = 0.9; for (let k = 0; k < 3; k++) { const q = (tick / 24 + k / 3) % 1; circle(X + dir * (r * 1.05 + q * 10), Y + r * 0.2 - q * 6, 1.2 + q * 1.8); ctx.stroke(); } }
    } else if (e.kind === 'magnet') {                       // Magnet-Magnus: Hufeisenmagnet, zieht mit blauen Ringen an
      const rage = e.hp < e.maxHp / 2, sh = e.mode === 'wind' ? Math.sin(tick * 1.6) : 0, X = x + sh, R = r * 0.62;
      if (e.mode === 'wind') {
        for (let k = 0; k < 3; k++) { const q = 1 - ((tick / 40 + k / 3) % 1); ctx.strokeStyle = `rgba(120,190,255,${0.55 * (1 - q)})`; ctx.lineWidth = 2; circle(x, y, 20 + q * 130); ctx.stroke(); }
        ctx.fillStyle = 'rgba(255,70,70,.16)'; circle(x, y, 44); ctx.fill(); ctx.strokeStyle = 'rgba(255,93,115,.7)'; ctx.lineWidth = 1.2; ctx.stroke();
      }
      ctx.lineCap = 'butt'; ctx.lineWidth = r * 0.62;
      ctx.strokeStyle = white ? '#fff' : rage ? '#ff3b4f' : '#d9453a';
      ctx.beginPath(); ctx.moveTo(X - R, y + r * 0.45); ctx.lineTo(X - R, y - r * 0.15); ctx.arc(X, y - r * 0.15, R, Math.PI, 0); ctx.lineTo(X + R, y + r * 0.45); ctx.stroke();
      ctx.strokeStyle = white ? '#fff' : '#dfe6ec';
      for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(X + k * R, y + r * 0.45); ctx.lineTo(X + k * R, y + r * 0.95); ctx.stroke(); }
      eyes(X, y - r * 0.62, r * 0.24, r * 0.16);
      ctx.strokeStyle = '#1a1420'; ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.beginPath();
      ctx.moveTo(X - 8, y - r * 0.98); ctx.lineTo(X - 2.5, y - r * 0.84); ctx.moveTo(X + 8, y - r * 0.98); ctx.lineTo(X + 2.5, y - r * 0.84); ctx.stroke();
      if (e.mode === 'spray') { ctx.fillStyle = '#ffe27a'; for (const k of [-1, 1]) { circle(X + k * R, y + r * 1.02, 2 + Math.sin(tick + k) * 0.8); ctx.fill(); } }
    }
    if (e.hp < e.maxHp && !ENEMIES[e.kind].boss) {
      ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(x - 7, y - r - 6, 14, 2);
      ctx.fillStyle = '#ff5d73'; ctx.fillRect(x - 7, y - r - 6, 14 * Math.max(0, e.hp / e.maxHp), 2);
    }
  }

  // Sofakissen-Helden. Jede Figur hat eine eigene Form; die Farbe gehört zum Spielerplatz.
  // Bierflasche, der Hals zeigt nach oben
  function bottle(x, y, k) {
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.fillStyle = '#7a451c'; rr(-1.9, -2.2, 3.8, 6.4, 1.1); ctx.fill(); ctx.fillRect(-0.9, -5.2, 1.8, 3.6);
    ctx.fillStyle = '#ffe9a8'; ctx.fillRect(-1.9, -0.4, 3.8, 2.6); ctx.fillStyle = '#e8ecf4'; ctx.fillRect(-1.1, -6, 2.2, 1.1);
    ctx.restore();
  }
  // Pommes-Stäbchen, liegt quer; Handball mit zwei farbigen Bögen
  function fry(x, y, a, k) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(k, k);
    ctx.fillStyle = '#d9a12e'; rr(-3.2, -0.9, 6.4, 1.8, 0.6); ctx.fill(); ctx.fillStyle = '#ffd34d'; rr(-3.2, -0.9, 6.4, 1.2, 0.6); ctx.fill();
    ctx.restore();
  }
  function ball(x, y, r, a) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = '#f4f1ea'; circle(0, 0, r); ctx.fill(); ctx.strokeStyle = 'rgba(42,32,48,.55)'; ctx.lineWidth = r * 0.18; ctx.stroke();
    ctx.lineWidth = r * 0.34; ctx.lineCap = 'round';
    ctx.strokeStyle = '#2f7fd6'; ctx.beginPath(); ctx.arc(-r * 1.1, 0, r * 0.95, -0.75, 0.75); ctx.stroke();
    ctx.strokeStyle = '#e0364f'; ctx.beginPath(); ctx.arc(r * 1.1, 0, r * 0.95, Math.PI - 0.75, Math.PI + 0.75); ctx.stroke();
    ctx.restore();
  }
  // Computermaus von oben (Spitze zeigt in Richtung a), dahinter ein wackelndes Kabel; k: Größe, t: Zeit fürs Wackeln
  // Baustein: Quader mit vier Noppen, von schräg oben
  const BRICKS = ['#e0483e', '#f7d154', '#4f9ad0', '#6fbf5a'];
  function brick(x, y, a, k, c) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(k, k);
    ctx.fillStyle = 'rgba(42,32,48,.55)'; rr(-4.1, -2.9, 8.2, 6.6, 0.8); ctx.fill();
    ctx.fillStyle = BRICKS[c % 4]; rr(-3.6, -2.4, 7.2, 5.6, 0.5); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(-3.6, 1.7, 7.2, 1.5);                                                // Seite im Schatten
    for (const [p, q] of [[-1.7, -1.2], [1.7, -1.2], [-1.7, 0.7], [1.7, 0.7]]) { ctx.fillStyle = 'rgba(0,0,0,.2)'; circle(p, q + 0.3, 1); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.45)'; circle(p, q, 0.95); ctx.fill(); }
    ctx.restore();
  }
  // Farbklecks am Boden: unrunder Fleck mit Spritzern, wächst beim Ausgießen und verblasst zum Schluss
  const PAINTS = ['#e0483e', '#4f9ad0', '#f7d154', '#6fbf5a', '#b06fd8'];
  function drawPuddles(state) {
    for (const b of state.bullets) {
      if (!b.puddle) continue;
      const k = Math.min(1, 0.35 + b.age / 14), r = b.r * k, spin = b.id * 1.7;
      ctx.globalAlpha = 0.78 * Math.min(1, b.life / 40); ctx.fillStyle = PAINTS[b.id % 5];
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) { const a = i / 24 * 6.2832, d = r * (0.88 + 0.12 * Math.sin(a * 5 + spin) + 0.06 * Math.sin(a * 3 - spin)); ctx.lineTo(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d * 0.86); }
      ctx.fill();
      for (const [a, d, q] of [[spin, 1.22, 1.7], [spin + 2.3, 1.16, 1.2], [spin + 4.1, 1.26, 1.4]]) { circle(b.x + Math.cos(a) * r * d, b.y + Math.sin(a) * r * d * 0.86, q * k); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(b.x - r * 0.35, b.y - r * 0.36, r * 0.26, r * 0.12, -0.5, 0, 6.2832); ctx.fill();   // Glanz
      ctx.globalAlpha = 1;
    }
  }
  function mouse(x, y, a, k, t, cable = true) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(k, k);
    if (cable) {
      ctx.strokeStyle = '#3a404d'; ctx.lineWidth = 0.8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-3.4, 0);
      for (let i = 1; i <= 4; i++) ctx.lineTo(-3.4 - i * 2, Math.sin(t * 0.4 + i * 1.3) * 1.3 * (i / 4));
      ctx.stroke();
    }
    ctx.fillStyle = '#9aa3b2'; ctx.beginPath(); ctx.ellipse(0.2, 0.2, 3.8, 2.6, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#e8ecf2'; ctx.beginPath(); ctx.ellipse(0, 0, 3.6, 2.4, 0, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = '#9aa3b2'; ctx.lineWidth = 0.45; ctx.beginPath(); ctx.moveTo(0.8, 0); ctx.lineTo(3.4, 0); ctx.moveTo(0.8, -2.2); ctx.lineTo(0.8, 2.2); ctx.stroke();
    ctx.fillStyle = '#39d0ff'; rr(1.6, -0.45, 1.2, 0.9, 0.4); ctx.fill();                                               // Mausrad
    ctx.restore();
  }
  const aimTilt = a => (Math.cos(a) < 0 ? Math.PI - a : a);   // gleicht das Drehen der Hand aus: Der Eimer steht aufrecht
  const HERO = { polster: [13, 13, 4], flitzi: [11, 11, 5.5], brummer: [16, 14, 4.5], kraemer: [13, 13, 3],
    knopf: [10, 10, 3.5], plumeau: [17, 12, 5.5], schlummi: [13, 13, 5.5], brilli: [15, 11, 2.5], smutje: [14, 12, 4], fuchs: [14, 12, 5], flora: [12, 12, 6], funki: [13, 11, 1.5],
    viv: [12, 13, 5], franz: [15, 14, 5.5], pommes: [15, 13, 3.5], orki: [12, 12, 5], klicki: [13, 12, 4], noanator: [13, 13, 5] };
  function drawHero(x, y, char, col, aim, tick, o = {}) {
    const [bw, bh, br] = HERO[char] || HERO.polster;
    const stepOff = o.moving ? Math.sin(tick / 4) * 1.5 : 0, top = -bh / 2 - 0.5;
    shadow(x, y + 7, bw / 2 + 0.5);
    ctx.fillStyle = '#2a2030';
    rr(x - bw * 0.35, y + 4 + stepOff, 3, 3.5, 1); ctx.fill();
    rr(x + bw * 0.35 - 3, y + 4 - stepOff, 3, 3.5, 1); ctx.fill();
    ctx.save(); ctx.translate(x, y); if (o.dash) ctx.scale(1.2, 0.8);
    if (char === 'flitzi') {                                // Stirnband mit flatternden Enden
      const bx = -Math.cos(aim) * (bw / 2), fl = Math.sin(tick / 3) * 1.5;
      ctx.strokeStyle = '#e0364f'; ctx.lineWidth = 1.4; ctx.lineCap = 'round'; ctx.beginPath();
      ctx.moveTo(bx, top + 3); ctx.lineTo(bx - Math.cos(aim) * 5, top + 2 + fl);
      ctx.moveTo(bx, top + 3); ctx.lineTo(bx - Math.cos(aim) * 4, top + 5 - fl);
      ctx.stroke();
    }
    const side = -Math.sign(Math.cos(aim) || 1);            // Kasse und Bierkasten trägt der Arm, der gerade nicht wirft
    if (char === 'viv') {                                   // Haare bis zu den Schultern, hinter dem Körper
      const sw = Math.sin(tick / 9) * 0.6;
      ctx.fillStyle = '#7a3524'; ctx.beginPath(); ctx.moveTo(-bw / 2 - 1.2, top + 3); ctx.quadraticCurveTo(-bw / 2, top - 3.6, 0, top - 3.2); ctx.quadraticCurveTo(bw / 2, top - 3.6, bw / 2 + 1.2, top + 3);
      ctx.lineTo(bw / 2 + 2.6 + sw, top + 10.5); ctx.quadraticCurveTo(bw / 2, top + 11.5, bw / 2 - 1, top + 9); ctx.lineTo(-bw / 2 + 1, top + 9); ctx.quadraticCurveTo(-bw / 2, top + 11.5, -bw / 2 - 2.6 + sw, top + 10.5); ctx.fill();
    }
    if (char === 'noanator') {                              // Riesenohren, sie wackeln beim Laufen
      const sw = o.dash ? Math.sin(tick * 1.6) * 0.5 : Math.sin(tick / (o.moving ? 4 : 14)) * (o.moving ? 0.14 : 0.05);   // im Sprint flattern sie und geben Schub
      for (const k of [-1, 1]) {
        ctx.save(); ctx.translate(k * (bw / 2 - 0.5), -1.5); ctx.rotate(k * (0.22 + sw));
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(k * 4.6, 0.8, 5.4, 6.8, 0, 0, 6.2832); ctx.fill();
        ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(k * 4.6, 0, 5.4, 6.8, 0, 0, 6.2832); ctx.fill();
        ctx.fillStyle = 'rgba(42,32,48,.3)'; ctx.beginPath(); ctx.ellipse(k * 4.8, 0.3, 3.4, 4.7, 0, 0, 6.2832); ctx.fill();
        ctx.fillStyle = '#ffb3a8'; ctx.beginPath(); ctx.ellipse(k * 5, 0.7, 2.7, 3.9, 0, 0, 6.2832); ctx.fill();
        ctx.restore();
        if (o.dash) {                                       // Luftstöße neben den Ohren
          ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
          for (const q of [0, 1]) { ctx.beginPath(); ctx.arc(k * (bw / 2 + 9 + q * 3.5), -1, 4 + q * 2, k > 0 ? -0.8 : Math.PI - 0.8, k > 0 ? 0.8 : Math.PI + 0.8); ctx.stroke(); }
        }
      }
    }
    if (char === 'fuchs') {                                 // spitze Ohren und buschige Rute
      ctx.fillStyle = col;
      ctx.save(); ctx.translate(-Math.sign(Math.cos(aim) || 1) * 7.5, 3); ctx.rotate(Math.sign(Math.cos(aim) || 1) * (0.7 + Math.sin(tick / 9) * 0.15));
      ctx.beginPath(); ctx.ellipse(0, 0, 2.6, 5, 0, 0, 6.2832); ctx.fill(); ctx.fillStyle = '#fff6e8'; circle(0, -3.4, 1.6); ctx.fill(); ctx.restore();
      for (const k of [-1, 1]) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(k * 6.6, top + 4); ctx.lineTo(k * 6, top - 4.5); ctx.lineTo(k * 1.6, top + 0.8); ctx.fill();
        ctx.fillStyle = '#2a2030'; ctx.beginPath(); ctx.moveTo(k * 5.4, top + 1); ctx.lineTo(k * 5.3, top - 2.4); ctx.lineTo(k * 3.2, top + 0.6); ctx.fill();
      }
    } else if (char === 'funki') {                          // zwei Antennen, die Spitzen blinken abwechselnd
      ctx.strokeStyle = '#c9ced6'; ctx.lineWidth = 1; ctx.lineCap = 'round';
      for (const k of [-1, 1]) {
        const tx = k * 5.5 + Math.sin(tick / 7) * 0.5;
        ctx.beginPath(); ctx.moveTo(k * 2.5, top + 1); ctx.lineTo(tx, top - 5); ctx.stroke();
        ctx.fillStyle = (Math.floor(tick / 14) % 2 ? 1 : -1) === k ? '#fff3b0' : '#ff5d73'; circle(tx, top - 5.2, 1.4); ctx.fill();
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,.25)'; rr(-bw / 2, top + 1, bw, bh, br); ctx.fill();
    ctx.fillStyle = col; rr(-bw / 2, top, bw, bh, br); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.3)'; rr(-bw / 2 + 1.5, top + 1, bw - 3, 3, 2); ctx.fill();
    if (char === 'flitzi') { ctx.fillStyle = '#e0364f'; ctx.fillRect(-bw / 2, top + 2, bw, 1.8); }
    if (char === 'plumeau') {                               // Steppnähte
      ctx.strokeStyle = 'rgba(42,32,48,.32)'; ctx.lineWidth = 0.8; ctx.beginPath();
      for (const o of [-4.2, 0, 4.2]) { ctx.moveTo(o, top + bh * 0.62); ctx.lineTo(o, top + bh - 0.6); }
      ctx.moveTo(-bw / 2 + 1, top + bh * 0.62); ctx.lineTo(bw / 2 - 1, top + bh * 0.62); ctx.stroke();
    } else if (char === 'fuchs') { ctx.fillStyle = '#fff6e8'; ctx.beginPath(); ctx.ellipse(0, top + bh - 3, 4.6, 2.6, 0, 0, 6.2832); ctx.fill(); }
    eyes(0, -1, char === 'plumeau' ? 2.8 : bw * 0.2, char === 'plumeau' ? 2 : bw * 0.145, Math.cos(aim), Math.sin(aim));
    if (char === 'brummer') {                               // grimmige Brauen
      ctx.strokeStyle = '#2a2030'; ctx.lineWidth = 1.3; ctx.lineCap = 'round'; ctx.beginPath();
      ctx.moveTo(-6, -5); ctx.lineTo(-1.5, -3.6); ctx.moveTo(6, -5); ctx.lineTo(1.5, -3.6); ctx.stroke();
    } else if (char === 'kraemer') {                        // Hut mit Band
      ctx.fillStyle = '#6a5488'; rr(-7.5, top - 1, 15, 2.2, 1); ctx.fill(); rr(-4.5, top - 6.5, 9, 6, 1.5); ctx.fill();
      ctx.fillStyle = '#f7d154'; ctx.fillRect(-4.5, top - 2.6, 9, 1.4);
    } else if (char === 'knopf') {                          // großer Knopf auf dem Kopf
      ctx.fillStyle = '#a8352f'; ctx.beginPath(); ctx.ellipse(0, top - 0.4, 4.8, 3.1, 0, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#e8584f'; ctx.beginPath(); ctx.ellipse(0, top - 1.2, 4.8, 3, 0, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#5c1a17'; for (const [a, b] of [[-1.3, -0.7], [1.3, -0.7], [-1.3, 0.7], [1.3, 0.7]]) { circle(a, top - 1.2 + b, 0.55); ctx.fill(); }
    } else if (char === 'schlummi') {                       // Schlafmütze mit Bommel
      const sw = Math.sin(tick / 10) * 0.8;
      ctx.fillStyle = '#4f6fb5'; ctx.beginPath(); ctx.moveTo(-6, top + 2); ctx.quadraticCurveTo(-3, top - 7, 4, top - 5.5); ctx.quadraticCurveTo(8, top - 4.5, 9 + sw, top + 1.5);
      ctx.quadraticCurveTo(6.5, top - 1.5, 6, top + 2); ctx.fill();
      ctx.fillStyle = '#f4f1ea'; rr(-6.8, top + 0.6, 13.6, 2.4, 1.2); ctx.fill(); circle(9 + sw, top + 2.4, 1.9); ctx.fill();
    } else if (char === 'brilli') {                         // eckige rote Lesebrille mit geschwungenen Ecken
      ctx.strokeStyle = '#c2304a'; ctx.lineWidth = 1.2; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath();
      for (const k of [-1, 1]) { ctx.moveTo(k * 0.7, -3); ctx.lineTo(k * 6.4, -4.2); ctx.lineTo(k * 5.6, 1.4); ctx.lineTo(k * 1, 1.4); ctx.closePath(); }
      ctx.moveTo(-0.7, -2); ctx.lineTo(0.7, -2); ctx.stroke();
    } else if (char === 'smutje') {                         // Kochmütze
      ctx.fillStyle = '#dcd6cc'; rr(-5, top - 2.6, 10, 3.6, 1); ctx.fill();
      ctx.fillStyle = '#fffaf0'; for (const [a, b, q] of [[-3.6, -4, 2.5], [3.6, -4, 2.5], [0, -4.8, 3]]) { circle(a, top + b, q); ctx.fill(); }
      ctx.fillRect(-4.6, top - 3.6, 9.2, 2.2);
    } else if (char === 'klicki') {                         // Headset mit Mikrofon, breites Grinsen mit Zahnspange
      ctx.strokeStyle = '#2a2f3a'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, top + 3.2, bw / 2 + 0.3, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();              // Bügel über den Kopf
      ctx.fillStyle = '#2a2f3a'; for (const k of [-1, 1]) { rr(k * (bw / 2 + 0.9) - 1.7, -3.6, 3.4, 5.4, 1.3); ctx.fill(); }
      ctx.fillStyle = '#39d0ff'; for (const k of [-1, 1]) { ctx.fillRect(k * (bw / 2 + 0.9) - 0.5, -2.6, 1, 3.4); }   // leuchtender Rand an den Muscheln
      const mk = side;                                       // Mikro auf der Seite des PCs
      ctx.strokeStyle = '#2a2f3a'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(mk * (bw / 2 + 0.9), 1.2); ctx.quadraticCurveTo(mk * (bw / 2 - 0.5), 4.6, mk * 2.6, 4.2); ctx.stroke();
      ctx.fillStyle = '#ff5d73'; circle(mk * 2.4, 4.2, 0.9); ctx.fill();
      ctx.fillStyle = '#fffaf0'; rr(-2.8, 2.2, 5.6, 2.2, 1); ctx.fill();                                                 // Grinsen
      ctx.strokeStyle = '#9aa3b2'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(-2.5, 3.3); ctx.lineTo(2.5, 3.3); ctx.stroke();   // Draht
      ctx.fillStyle = '#c9ced6'; for (const a of [-1.8, -0.6, 0.6, 1.8]) { ctx.fillRect(a - 0.35, 2.95, 0.7, 0.7); }   // Brackets
      // Desktop-PC vorn am Arm wie Vivs Kasse: Bildschirm mit Codezeilen und blinkendem Cursor, darunter das Gehäuse
      ctx.save(); ctx.translate(side * (bw / 2 + 2.4), 2.4);
      ctx.fillStyle = '#2a2030'; rr(-5.6, -7.6, 11.2, 8.4, 1.2); ctx.fill();                                            // Bildschirmrahmen
      ctx.fillStyle = '#123a4d'; rr(-4.6, -6.7, 9.2, 6.4, 0.6); ctx.fill();                                             // Bildschirm
      ctx.fillStyle = '#39d0ff'; for (const [a, w, b] of [[-3.8, 4.6, -5.6], [-3, 5.4, -4.3], [-3, 3.2, -3]]) ctx.fillRect(a, b, w, 0.7);
      if (Math.floor(tick / 15) % 2) { ctx.fillStyle = '#7dfc9a'; ctx.fillRect(0.6, -3.1, 1, 0.9); }                    // Cursor
      ctx.fillStyle = '#2a2030'; ctx.fillRect(-1.1, 0.6, 2.2, 1.2);                                                     // Fuß
      ctx.fillStyle = '#2a2030'; rr(-5.8, 1.6, 11.6, 4.6, 1); ctx.fill();
      ctx.fillStyle = '#c3cad6'; rr(-5.2, 2.1, 10.4, 3.6, 0.8); ctx.fill();                                             // Gehäuse
      ctx.fillStyle = '#6b7487'; ctx.fillRect(-4.2, 3.1, 5, 0.7);                                                       // Laufwerk
      ctx.fillStyle = Math.floor(tick / 20) % 2 ? '#7dfc9a' : '#2f8a4a'; circle(3.4, 3.9, 0.7); ctx.fill();             // Lämpchen
      ctx.restore();
    } else if (char === 'noanator') {                       // breites Grinsen von Ohr zu Ohr; Baustein in der freien Hand
      ctx.fillStyle = '#2a2030'; ctx.beginPath(); ctx.moveTo(-5.2, 1.5); ctx.quadraticCurveTo(0, 3, 5.2, 1.5); ctx.quadraticCurveTo(4, 6.2, 0, 6.2); ctx.quadraticCurveTo(-4, 6.2, -5.2, 1.5); ctx.fill();
      ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.moveTo(-4.5, 2.1); ctx.quadraticCurveTo(0, 3.5, 4.5, 2.1); ctx.quadraticCurveTo(3.4, 5.4, 0, 5.4); ctx.quadraticCurveTo(-3.4, 5.4, -4.5, 2.1); ctx.fill();
      ctx.strokeStyle = 'rgba(42,32,48,.35)'; ctx.lineWidth = 0.4; ctx.beginPath(); for (const a of [-2.6, -0.9, 0.9, 2.6]) { ctx.moveTo(a, 2.6); ctx.lineTo(a, 5); } ctx.stroke();   // Zähne
      const hx = side * (bw / 2 + 3.4);
      brick(hx, 4.6, side * 0.12, 1.05, 2); brick(hx + side * 0.4, 0.9, side * -0.06, 1.05, 1);                          // zwei Steine übereinander
      ctx.fillStyle = col; circle(hx - side * 3, 4.6, 1.9); ctx.fill(); ctx.strokeStyle = 'rgba(42,32,48,.5)'; ctx.lineWidth = 0.6; ctx.stroke();
    } else if (char === 'flora') {                          // Blüte auf dem Kopf
      const sw = Math.sin(tick / 12) * 0.8;
      ctx.strokeStyle = '#4f9a4a'; ctx.lineWidth = 1.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, top + 0.6); ctx.lineTo(sw, top - 2.6); ctx.stroke();
      ctx.fillStyle = '#ffd0e4'; for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.5708 + sw * 0.2; circle(sw + Math.cos(a) * 2.3, top - 4 + Math.sin(a) * 2.3, 1.7); ctx.fill(); }
      ctx.fillStyle = '#f7b52c'; circle(sw, top - 4, 1.4); ctx.fill();
    } else if (char === 'viv') {                            // Pony, Schleife, Wimpern, Lächeln; Registrierkasse unterm Arm
      ctx.fillStyle = '#7a3524'; ctx.beginPath(); ctx.moveTo(-bw / 2, top + 4.2); ctx.quadraticCurveTo(-bw / 2, top - 1.6, 0, top - 1.8); ctx.quadraticCurveTo(bw / 2, top - 1.6, bw / 2, top + 4.2);
      ctx.quadraticCurveTo(3.4, top + 3.4, 1.4, top + 1.4); ctx.quadraticCurveTo(-2, top + 3.4, -bw / 2, top + 4.2); ctx.fill();
      ctx.fillStyle = '#ff5d8f'; ctx.beginPath(); ctx.moveTo(-side * 3.6, top - 1.6); ctx.lineTo(-side * 3.6 - 3, top - 3.8); ctx.lineTo(-side * 3.6 - 3, top + 0.4); ctx.closePath(); ctx.moveTo(-side * 3.6, top - 1.6); ctx.lineTo(-side * 3.6 + 3, top - 3.8); ctx.lineTo(-side * 3.6 + 3, top + 0.4); ctx.fill();
      ctx.fillStyle = '#c2304a'; circle(-side * 3.6, top - 1.6, 1); ctx.fill();
      ctx.strokeStyle = '#2a2030'; ctx.lineWidth = 0.7; ctx.lineCap = 'round'; ctx.beginPath();
      for (const k of [-1, 1]) { ctx.moveTo(k * 3.8, -2.2); ctx.lineTo(k * 5.1, -3.1); ctx.moveTo(k * 4.1, -1.4); ctx.lineTo(k * 5.4, -1.7); }
      ctx.stroke(); ctx.strokeStyle = '#c2304a'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(0, 1.9, 1.6, 0.35, 2.8); ctx.stroke();
      ctx.save(); ctx.translate(side * (bw / 2 + 2.2), 2.6);
      ctx.fillStyle = '#4d5a70'; rr(-3.2, -6.6, 6.4, 3.4, 0.8); ctx.fill(); ctx.fillStyle = '#9be564'; ctx.fillRect(-2.3, -5.8, 4.6, 1.8);   // Anzeige
      ctx.fillStyle = '#8494ad'; rr(-4.6, -3.6, 9.2, 4.6, 0.9); ctx.fill();                  // Tasten
      ctx.fillStyle = '#f4f1ea'; for (const a of [-2.8, -0.6, 1.6]) for (const b of [-2.8, -1]) ctx.fillRect(a, b, 1.3, 1.1);
      ctx.fillStyle = '#4d5a70'; rr(-5, 0.8, 10, 3.2, 0.8); ctx.fill(); ctx.fillStyle = '#f7d154'; ctx.fillRect(-1.3, 1.9, 2.6, 0.9);       // Schublade
      ctx.restore();
    } else if (char === 'franz') {                          // Filzhut mit Feder, Schnauzbart; Bierkasten am Arm
      ctx.fillStyle = '#6b4a2e'; ctx.beginPath(); ctx.moveTo(0, 1.6); ctx.quadraticCurveTo(-2.4, 0.4, -5, 3.2); ctx.quadraticCurveTo(-2.4, 4.4, 0, 2.9); ctx.quadraticCurveTo(2.4, 4.4, 5, 3.2); ctx.quadraticCurveTo(2.4, 0.4, 0, 1.6); ctx.fill();
      ctx.strokeStyle = '#f4f1ea'; ctx.lineWidth = 1.3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-side * 3.4, top - 2.4); ctx.quadraticCurveTo(-side * 5.4, top - 5, -side * 5.6, top - 6.6); ctx.stroke();
      ctx.fillStyle = '#3f6b45'; rr(-8.2, top - 0.8, 16.4, 2.2, 1.1); ctx.fill(); ctx.beginPath(); ctx.moveTo(-5.2, top); ctx.quadraticCurveTo(-4.6, top - 5.4, -1.6, top - 5); ctx.quadraticCurveTo(0, top - 4, 1.6, top - 5); ctx.quadraticCurveTo(4.6, top - 5.4, 5.2, top); ctx.fill();
      ctx.fillStyle = '#e0b46a'; ctx.fillRect(-5, top - 1.8, 10, 1.2);
      ctx.save(); ctx.translate(side * (bw / 2 + 2.4), 2.4);
      for (const a of [-3.6, -1.2, 1.2, 3.6]) { ctx.fillStyle = '#7a451c'; ctx.fillRect(a - 0.8, -5.4, 1.6, 4); ctx.fillStyle = '#e8ecf4'; ctx.fillRect(a - 0.8, -6.2, 1.6, 1); }   // Flaschenhälse
      ctx.fillStyle = '#c9332e'; rr(-5.6, -2.8, 11.2, 7, 0.9); ctx.fill(); ctx.fillStyle = '#8f1f1f'; rr(-2.2, -1.8, 4.4, 1.5, 0.7); ctx.fill();   // Kasten mit Griffloch
      ctx.fillStyle = '#ffe9a8'; ctx.fillRect(-4.4, 0.8, 8.8, 1.8);
      ctx.restore();
    } else if (char === 'pommes') {                         // Papiermütze; riesige Pommestüte im Arm, vorn ein großes P
      ctx.fillStyle = '#f4f1ea'; ctx.beginPath(); ctx.moveTo(-6, top + 1.2); ctx.lineTo(-4.6, top - 3.6); ctx.lineTo(4.6, top - 3.6); ctx.lineTo(6, top + 1.2); ctx.fill();
      ctx.fillStyle = '#e0364f'; ctx.fillRect(-5.4, top - 1.6, 10.8, 1.4);
      ctx.save(); ctx.translate(side * (bw / 2 + 3), 1.6);
      const sw = Math.sin(tick / 8) * 0.4;
      for (const [a, h, r] of [[-3.6, 6.4, -0.22], [-1.8, 8, -0.08], [0, 7, 0.05], [1.8, 8.4, 0.14], [3.6, 6, 0.26], [-0.9, 9, 0], [2.7, 7.4, 0.2]]) {
        ctx.save(); ctx.translate(a, -3.4); ctx.rotate(r + sw * 0.1);
        ctx.fillStyle = '#d9a12e'; ctx.fillRect(-0.85, -h, 1.7, h); ctx.fillStyle = '#ffd34d'; ctx.fillRect(-0.85, -h, 1.1, h); ctx.restore();
      }
      ctx.fillStyle = '#c9262f'; ctx.beginPath(); ctx.moveTo(-5.8, -4.2); ctx.lineTo(5.8, -4.2); ctx.lineTo(4.2, 6.2); ctx.lineTo(-4.2, 6.2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a81d25'; ctx.beginPath(); ctx.moveTo(-5.8, -4.2); ctx.quadraticCurveTo(0, -1.6, 5.8, -4.2); ctx.lineTo(5.6, -3); ctx.quadraticCurveTo(0, -0.4, -5.6, -3); ctx.fill();
      ctx.fillStyle = '#ffd34d'; ctx.font = `900 6px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('P', 0, 2.4);
      ctx.restore();
    } else if (char === 'orki') {                           // Schweißband; Kuschelorca im Arm
      ctx.fillStyle = '#f4f1ea'; ctx.fillRect(-bw / 2, top + 2.2, bw, 2.2); ctx.fillStyle = '#2f7fd6'; ctx.fillRect(-bw / 2, top + 2.9, bw, 0.8);
      ctx.save(); ctx.translate(side * (bw / 2 + 2.8), 2.4); ctx.scale(side, 1); ctx.rotate(-0.35 + Math.sin(tick / 10) * 0.08);
      ctx.fillStyle = '#1c1a24'; ctx.beginPath(); ctx.moveTo(-6, -0.4); ctx.lineTo(-8.6, -3); ctx.lineTo(-8, 0); ctx.lineTo(-8.6, 2.6); ctx.closePath(); ctx.fill();   // Schwanzflosse
      ctx.beginPath(); ctx.ellipse(0, 0, 6.6, 3.6, 0, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-1.4, -3); ctx.lineTo(0.2, -6.4); ctx.lineTo(1.8, -2.8); ctx.fill();                                                                       // Rückenflosse
      ctx.fillStyle = '#f4f1ea'; ctx.beginPath(); ctx.ellipse(1.2, 1.6, 4.4, 1.6, 0.05, 0, 6.2832); ctx.fill();                                                          // Bauch
      ctx.beginPath(); ctx.ellipse(3.6, -1.2, 1.5, 0.8, -0.2, 0, 6.2832); ctx.fill();                                                                                   // Augenfleck
      ctx.fillStyle = '#1c1a24'; circle(4.6, -0.3, 0.55); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    ctx.save(); ctx.translate(x, y + 1); ctx.rotate(aim);
    const kick = o.cooldown > 0 ? Math.min(2, o.cooldown / 4) : 0;
    const held = o.weapon || (CHARACTERS[char] || CHARACTERS.polster).weapon;
    if (held === 'change' || held === 'beer' || held === 'fries' || held === 'handball' || held === 'mouse' || held === 'brick') {   // Wurfhand statt Waffe; direkt nach dem Wurf ist sie leer
      const hx = bw / 2 + 2.5 - kick;
      if (!(o.cooldown > WEAPONS[held].rate * 0.45)) {
        if (held === 'beer') bottle(hx + 1.5, 0, 0.9);
        else if (held === 'fries') { fry(hx + 2.2, -1, 0.3, 0.8); fry(hx + 2.6, 0.8, -0.2, 0.8); }
        else if (held === 'handball') ball(hx + 2.6, 0, 2.6, tick / 20);
        else if (held === 'mouse') mouse(hx + 2.4, 0, 0, 0.8, tick, false);
        else if (held === 'brick') brick(hx + 3, 0, 0, 0.95, 0);
        else { coin(hx + 2, -1.2, 2); coin(hx + 2.6, 1.4, 2); }
      }
      ctx.fillStyle = col; circle(hx - 0.8, 0, 1.9); ctx.fill(); ctx.strokeStyle = 'rgba(42,32,48,.5)'; ctx.lineWidth = 0.6; ctx.stroke();
    } else if (held === 'paint') {                          // Farbeimer, kippt beim Ausgießen nach vorn
      const w = WEAPONS.paint.rate, pour = o.cooldown > w * 0.6 ? 1 : 0;
      ctx.translate(bw / 2 + 3.4, 0); if (Math.cos(aim) < 0) ctx.scale(1, -1); ctx.rotate(pour ? 1.3 : -aimTilt(aim));
      ctx.strokeStyle = '#9aa3b2'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(0, -3, 3.4, Math.PI, 0); ctx.stroke();   // Henkel
      ctx.fillStyle = '#c3cad6'; ctx.beginPath(); ctx.moveTo(-4, -3.2); ctx.lineTo(4, -3.2); ctx.lineTo(3, 4); ctx.lineTo(-3, 4); ctx.fill();
      ctx.fillStyle = '#4f9ad0'; ctx.fillRect(-3.7, -1, 7.4, 2.2); ctx.beginPath(); ctx.ellipse(0, -3.2, 4, 1.3, 0, 0, 6.2832); ctx.fill();
    } else {
      ctx.fillStyle = '#20202c'; rr(bw / 2 - 2.5 - kick, -1.6, 8, 3.2, 1); ctx.fill();
      ctx.fillStyle = '#ffe9a8'; ctx.fillRect(bw / 2 + 4 - kick, -1.6, 1.5, 3.2);
    }
    ctx.restore();
  }
  // Sprint lädt: Balken unter der Figur füllt sich. Ist er voll, funkelt es kurz rundum.
  const charge = new WeakMap();                             // je Spieler: { last, total, ready }
  function drawCharge(p, tick) {
    const c = charge.get(p) || { last: 0, total: 1, ready: -99 };
    if (p.dashCd > c.last) c.total = p.dashCd;
    if (p.dashCd <= 0 && c.last > 0) c.ready = tick;
    c.last = p.dashCd; charge.set(p, c);
    if (p.dashCd > 0) {
      const w = 16, x = p.x - w / 2, y = p.y + 10.5;
      ctx.fillStyle = '#16121c'; rr(x - 1, y - 1, w + 2, 4.4, 2.2); ctx.fill();
      ctx.fillStyle = '#7fdcff'; rr(x, y, Math.max(2.4, w * (1 - p.dashCd / c.total)), 2.4, 1.2); ctx.fill();
      return;
    }
    const q = (tick - c.ready) / 36;
    if (q < 0 || q >= 1) return;
    ctx.globalAlpha = 1 - q ** 4;
    for (let k = 0; k < 6; k++) {                           // vierzackige Sterne, die nach außen fliegen
      const a = k * 1.047 + q * 0.9, d = 9 + q * 9, r = (k % 2 ? 3.2 : 4.8) * Math.sin(Math.PI * (0.2 + q * 0.8)), x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      ctx.fillStyle = k % 2 ? '#ffffff' : '#7fdcff'; ctx.beginPath();
      for (let j = 0; j < 8; j++) { const b = j * 0.7854, l = j % 2 ? r * 0.32 : r; ctx.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function drawPlayer(p, tick) {
    if (!p.alive) return;
    drawCharge(p, tick);
    if (p.rush > 0 && (p.rush > 60 || p.rush % 12 < 7)) {     // Kombo: goldener Schein, pulsiert, blinkt kurz vor dem Ende
      const pulse = Math.sin(tick / 5), r = p.r * (3 + pulse * 0.35), g = ctx.createRadialGradient(p.x, p.y, p.r * 0.5, p.x, p.y, r);
      g.addColorStop(0, 'rgba(255,240,150,.95)'); g.addColorStop(0.45, 'rgba(255,190,60,.55)'); g.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = g; circle(p.x, p.y, r); ctx.fill();
      ctx.strokeStyle = `rgba(255,214,90,${0.7 + pulse * 0.25})`; ctx.lineWidth = 1.6; circle(p.x, p.y, p.r + 4 + pulse); ctx.stroke();
      if (p.moving) for (let k = 0; k < 3; k++) {             // Funken hinter der Figur
        const a = Math.atan2(-p.vy, -p.vx) + (k - 1) * 0.5, d = p.r + 3 + ((tick * 1.7 + k * 5) % 9);
        ctx.fillStyle = '#fff3b0'; circle(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 1.1); ctx.fill();
      }
    }
    if (p.invuln > 0 && p.dashT <= 0 && Math.floor(tick / 4) % 2) return;
    drawHero(p.x, p.y, p.char, PCOL[p.id % 4], p.aim, tick, { moving: p.moving, dash: p.dashT > 0, cooldown: p.cooldown, weapon: p.weapon });
    if (p.boost > 0 && (p.boost > 90 || p.boost % 20 < 12)) {   // Waffe ist geölt (Werkbank), blinkt kurz vor dem Ende
      ctx.strokeStyle = '#ffd65a'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++) { const a = tick / 9 + k * 2.094; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 3.5, a, a + 1.1); ctx.stroke(); }
    }
    if (p.shield > 0) {                                     // Kissenpanzer ist geladen
      ctx.strokeStyle = `rgba(207,230,255,${0.55 + Math.sin(tick / 12) * 0.2})`; ctx.lineWidth = 1.2;
      circle(p.x, p.y, p.r + 5); ctx.stroke();
    }
  }

  function drawBullets(state) {
    for (const b of state.bullets) {
      if (b.puddle) continue;                               // liegt am Boden (drawPuddles)
      if (b.owner !== 'p') {
        ctx.fillStyle = '#ff2e63'; circle(b.x, b.y, b.r + 1); ctx.fill();
        ctx.fillStyle = '#ffd0da'; circle(b.x, b.y, b.r - 1); ctx.fill();
        continue;
      }
      const col = WEAPONS[b.weapon].color || '#fff3b0';
      ctx.globalAlpha = Math.min(1, b.life / 6);            // am Ende der Reichweite verblassen
      if (b.weapon === 'bubble') {                          // Seifenblase
        ctx.fillStyle = 'rgba(201,184,255,.35)'; circle(b.x, b.y, b.r); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = '#fff'; circle(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.22); ctx.fill();
      } else if (b.weapon === 'boom') {                     // drehender Bügel
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.age * 0.5);
        ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(-4, 3); ctx.lineTo(0, -3); ctx.lineTo(4, 3); ctx.stroke();
        ctx.restore();
      } else if (b.weapon === 'flame') {
        const k = Math.min(1, b.age / 14);
        ctx.fillStyle = k < 0.5 ? '#ffd27a' : col; circle(b.x, b.y, b.r * (0.7 + k * 0.9)); ctx.fill();
      } else if (b.weapon === 'confetti') {                 // bunte Schnipsel
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.age * 0.35 + b.id);
        ctx.fillStyle = ['#ff9de1', '#f7d154', '#8dffb0', '#7df9ff', '#ff8a5b'][b.id % 5]; ctx.fillRect(-2, -1.2, 4, 2.4);
        ctx.restore();
      } else if (b.weapon === 'rocket') {
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.fillStyle = b.age % 6 < 3 ? '#ffd27a' : '#ff9b42'; ctx.beginPath(); ctx.moveTo(-4, -1.8); ctx.lineTo(-10, 0); ctx.lineTo(-4, 1.8); ctx.fill();
        ctx.fillStyle = col; rr(-5, -2, 8, 4, 1); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(3, -2); ctx.lineTo(6.5, 0); ctx.lineTo(3, 2); ctx.fill();
        ctx.restore();
      } else if (b.weapon === 'mine') {                     // Reißzwecke, blinkt
        ctx.fillStyle = 'rgba(0,0,0,.3)'; circle(b.x, b.y + 1.5, b.r); ctx.fill();
        ctx.fillStyle = b.age % 40 < 8 ? '#fff' : col; circle(b.x, b.y, b.r); ctx.fill();
        ctx.fillStyle = '#e8ecf4'; circle(b.x, b.y, b.r * 0.4); ctx.fill();
      } else if (b.weapon === 'pan') {
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.strokeStyle = '#6b4a34'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-b.r - 6, 0); ctx.lineTo(-b.r, 0); ctx.stroke();
        ctx.fillStyle = '#3a3f4b'; circle(0, 0, b.r); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.restore();
      } else if (b.weapon === 'broom' || b.weapon === 'mop') {   // Borsten oder Fransen quer zur Schlagrichtung
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.strokeStyle = b.weapon === 'broom' ? '#8a5a2b' : '#7ea6e0'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-1, -b.r); ctx.lineTo(-1, b.r); ctx.stroke();
        ctx.strokeStyle = col; ctx.lineWidth = 1;
        for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(0, k * b.r / 2.4); ctx.lineTo(4 + (b.age + k) % 2, k * b.r / 2); ctx.stroke(); }
        ctx.restore();
      } else if (b.weapon === 'swat') {                     // Gitter der Klatsche
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.fillStyle = 'rgba(155,229,100,.45)'; rr(-2, -b.r, 5, b.r * 2, 1.5); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = 0.8; ctx.stroke();
        for (const k of [-0.4, 0.4]) { ctx.beginPath(); ctx.moveTo(-2, k * b.r); ctx.lineTo(3, k * b.r); ctx.stroke(); }
        ctx.restore();
      } else if (b.weapon === 'pin') {                      // Rolle mit zwei Griffen
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.fillStyle = '#8a5a2b'; rr(-1.2, -b.r - 3, 2.4, b.r * 2 + 6, 1); ctx.fill();
        ctx.fillStyle = col; rr(-3, -b.r, 6, b.r * 2, 2.5); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.35)'; rr(-2, -b.r + 1.5, 1.6, b.r * 2 - 3, 0.8); ctx.fill();
        ctx.restore();
      } else if (b.weapon === 'plunger') {                  // Saugglocke am Stiel, Seil zur Figur
        const o = state.players[b.pid];
        if (o) { ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.fillStyle = '#c9a36b'; ctx.fillRect(-8, -0.9, 8, 1.8);
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-1, -b.r); ctx.quadraticCurveTo(5, 0, -1, b.r); ctx.lineTo(3.5, b.r); ctx.lineTo(3.5, -b.r); ctx.fill();
        ctx.restore();
      } else if (b.weapon === 'iron') {                     // Bügeleisen von oben, glüht
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.fillStyle = b.age % 6 < 3 ? '#ffd27a' : col; ctx.beginPath(); ctx.moveTo(b.r, 0); ctx.quadraticCurveTo(0, -b.r, -b.r * 0.7, -b.r * 0.7); ctx.lineTo(-b.r * 0.7, b.r * 0.7); ctx.quadraticCurveTo(0, b.r, b.r, 0); ctx.fill();
        ctx.fillStyle = '#e8ecf4'; ctx.beginPath(); ctx.moveTo(b.r * 0.55, 0); ctx.quadraticCurveTo(0, -b.r * 0.6, -b.r * 0.4, -b.r * 0.4); ctx.lineTo(-b.r * 0.4, b.r * 0.4); ctx.quadraticCurveTo(0, b.r * 0.6, b.r * 0.55, 0); ctx.fill();
        ctx.restore();
      } else if (b.weapon === 'hose') {                     // Wassertropfen
        ctx.fillStyle = 'rgba(111,200,255,.55)'; circle(b.x - b.vx * 0.8, b.y - b.vy * 0.8, b.r * 0.8); ctx.fill();
        ctx.fillStyle = col; circle(b.x, b.y, b.r); ctx.fill();
        ctx.fillStyle = '#fff'; circle(b.x - 0.6, b.y - 0.6, b.r * 0.3); ctx.fill();
      } else if (b.weapon === 'marble') {                   // bunte Glasmurmel
        ctx.fillStyle = ['#c9b8ff', '#8dffb0', '#ff9de1'][b.id % 3]; circle(b.x, b.y, b.r); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.8)'; circle(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.3); ctx.fill();
      } else if (b.weapon === 'cuckoo') {                   // kleiner Vogel mit Schnabel
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.fillStyle = col; circle(0, 0, b.r); ctx.fill();
        ctx.fillStyle = '#ff8a5b'; ctx.beginPath(); ctx.moveTo(b.r - 0.5, -1.2); ctx.lineTo(b.r + 2.5, 0); ctx.lineTo(b.r - 0.5, 1.2); ctx.fill();
        ctx.fillStyle = '#c9a03a'; ctx.beginPath(); ctx.moveTo(-1, 0); ctx.lineTo(-b.r - 1.5, (b.age % 8 < 4 ? -1 : 1) * 2.4); ctx.lineTo(-b.r, 0); ctx.fill();
        ctx.restore();
      } else if (b.weapon === 'sparkler') {                 // flackernder Funke
        ctx.strokeStyle = b.age % 4 < 2 ? '#fff' : col; ctx.lineWidth = 0.8; ctx.lineCap = 'round';
        for (let k = 0; k < 4; k++) { const a = k * 0.785 + b.age * 0.4; ctx.beginPath(); ctx.moveTo(b.x - Math.cos(a) * 3, b.y - Math.sin(a) * 3); ctx.lineTo(b.x + Math.cos(a) * 3, b.y + Math.sin(a) * 3); ctx.stroke(); }
      } else if (b.weapon === 'soul') {                     // blauer Geisterpfeil, nach der ersten Berührung heller
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.fillStyle = `rgba(125,184,255,${b.bounce ? 0.22 : 0.4})`; circle(-1, 0, 5.5 + Math.sin(b.age / 3)); ctx.fill();
        ctx.strokeStyle = 'rgba(125,184,255,.5)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-13, Math.sin(b.age / 2) * 1.4); ctx.quadraticCurveTo(-8, 0, -4, 0); ctx.stroke();
        ctx.strokeStyle = b.bounce ? col : '#e4f1ff'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(4, 0); ctx.stroke();
        for (const o of [-1.8, 1.8]) { ctx.beginPath(); ctx.moveTo(-4.5, 0); ctx.lineTo(-6.8, o); ctx.stroke(); }
        ctx.fillStyle = '#e4f1ff'; ctx.beginPath(); ctx.moveTo(6.5, 0); ctx.lineTo(2.5, -2.4); ctx.lineTo(2.5, 2.4); ctx.fill();
        ctx.restore();
      } else if (b.weapon === 'keys') {
        const o = state.players[b.pid], l = Math.hypot(b.x - o.x, b.y - o.y) || 1, ux = (b.x - o.x) / l, uy = (b.y - o.y) / l;   // Kette bis zur Figur: Sie trifft auch
        ctx.strokeStyle = '#b9a56a'; ctx.lineWidth = 1.4; ctx.setLineDash([2.2, 1.4]);
        ctx.beginPath(); ctx.moveTo(o.x + ux * 6, o.y + uy * 6); ctx.lineTo(b.x - ux * 4, b.y - uy * 4); ctx.stroke(); ctx.setLineDash([]);
        key(b.x, b.y, 4.5);
      } else if (b.weapon === 'change') {                   // Gold-, Silber- und Kupfermünzen, sie trudeln
        const [c1, c2] = [['#f7d154', '#b8862a'], ['#dfe5ee', '#8a94a6'], ['#d98a52', '#8a4d26']][b.id % 3], k = 0.35 + 0.65 * Math.abs(Math.cos(b.age * 0.3 + b.id));
        ctx.fillStyle = c2; ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r * 1.15 * k + 0.5, b.r * 1.15 + 0.4, 0, 0, 6.2832); ctx.fill();
        ctx.fillStyle = c1; ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r * k, b.r, 0, 0, 6.2832); ctx.fill();
      } else if (b.weapon === 'beer') {                     // Flasche überschlägt sich
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.age * 0.3); bottle(0, 0, b.r / 3.2); ctx.restore();
      } else if (b.weapon === 'fries') {                    // Pommes trudelt
        fry(b.x, b.y, Math.atan2(b.vy, b.vx) + Math.sin(b.age * 0.35 + b.id) * 0.6, b.r / 2);
      } else if (b.weapon === 'handball') {                 // Ball dreht sich
        ball(b.x, b.y, b.r, b.age * 0.25);
      } else if (b.weapon === 'mouse') {                    // Maus mit flatterndem Kabel
        mouse(b.x, b.y, Math.atan2(b.vy, b.vx), b.r / 3, b.age + b.id * 7);
      } else if (b.weapon === 'brick') {                    // Baustein trudelt
        brick(b.x, b.y, b.age * 0.22 + b.id, b.r / 3.2, b.id);
      } else if (b.weapon === 'shard') {
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.age * 0.4 + b.id);
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-2, 1.4); ctx.lineTo(2.2, 0.2); ctx.lineTo(-0.4, -1.8); ctx.fill(); ctx.restore();
      } else if (b.weapon === 'egg') {
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.age * 0.25);
        ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, b.r * 1.25, b.r, 0, 0, 6.2832); ctx.fill();
        ctx.restore();
      } else if (b.weapon === 'mega') {                     // wachsende Schallwelle
        const a = Math.atan2(b.vy, b.vx);
        ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
        for (const k of [1, 0.65]) { ctx.beginPath(); ctx.arc(b.x - b.vx * 2, b.y - b.vy * 2, b.r * k + 3, a - 0.9, a + 0.9); ctx.stroke(); }
      } else if (b.weapon === 'plate') {
        ctx.fillStyle = '#9fb2cf'; circle(b.x, b.y + 0.8, b.r); ctx.fill();
        ctx.fillStyle = col; circle(b.x, b.y, b.r); ctx.fill();
        ctx.strokeStyle = '#7ea6e0'; ctx.lineWidth = 0.7; circle(b.x, b.y, b.r * 0.6); ctx.stroke();
      } else {
        ctx.strokeStyle = col; ctx.globalAlpha *= 0.45; ctx.lineWidth = b.r; ctx.lineCap = 'round';
        const tail = b.weapon === 'needle' ? 3 : 1.5;
        ctx.beginPath(); ctx.moveTo(b.x - b.vx * tail, b.y - b.vy * tail); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.globalAlpha = Math.min(1, b.life / 6);
        ctx.fillStyle = col; circle(b.x, b.y, b.r); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawParticles() {
    for (const p of particles) {
      const k = p.life / p.max;
      if (p.zap) {                                          // Blitz zwischen zwei Gegnern
        ctx.strokeStyle = `rgba(160,235,255,${k})`; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(p.x, p.y);
        for (let i = 1; i < 5; i++) ctx.lineTo(p.x + (p.x2 - p.x) * i / 5 + (Math.random() - 0.5) * 8, p.y + (p.y2 - p.y) * i / 5 + (Math.random() - 0.5) * 8);
        ctx.lineTo(p.x2, p.y2); ctx.stroke();
      } else if (p.word) {
        const wy = p.y - (1 - k) * 9;
        crisp(() => { ctx.globalAlpha = Math.min(1, k * 2); text(p.word, p.x, wy, 7, '#b5ee88', 'center', 800); ctx.globalAlpha = 1; });
      } else if (p.shot) {
        ctx.globalAlpha = k; ctx.fillStyle = '#ff2e63'; circle(p.x, p.y, 3); ctx.fill();
        ctx.fillStyle = '#ffd0da'; circle(p.x, p.y, 1.4); ctx.fill(); ctx.globalAlpha = 1;
        p.x += p.vx; p.y += p.vy;
      } else if (p.ring) {
        if (p.soul) { ctx.fillStyle = `rgba(125,184,255,${k * 0.28})`; circle(p.x, p.y, p.r); ctx.fill(); }   // Heilkreis
        ctx.strokeStyle = `rgba(${p.soul ? '150,205,255' : p.gold ? '255,220,100' : '255,190,90'},${k})`; ctx.lineWidth = 2 * k + 0.5;
        circle(p.x, p.y, p.r * (1.1 - k * 0.6)); ctx.stroke();
      } else {
        ctx.globalAlpha = k; ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size * k + 0.5, p.size * k + 0.5);
        ctx.globalAlpha = 1;
        p.x += p.vx; p.y += p.vy; p.vx *= 0.92; p.vy *= 0.92;
      }
      p.life--;
    }
    particles = particles.filter(p => p.life > 0);
  }

  // ------------------------------------------------------------ Oberfläche (Bildschirm-Pixel)
  // Tanzfläche: Felder, Feuer und Feuerwand (Welt-Einheiten, unter Möbeln und Figuren)
  function fire(x, y, w, h, tk, seed) {
    ctx.globalAlpha = 0.72; ctx.fillStyle = '#c92f18'; ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = 0.9; ctx.fillStyle = '#ff9b2f';
    for (let k = 0, n = Math.ceil(w * h / 520); k < n; k++) {   // züngelnde Flammen, je Feld fest verteilt
      const fx = x + 3 + ((k * 37 + seed * 13) % 97) / 97 * (w - 6), fy = y + 5 + ((k * 53 + seed * 29) % 89) / 89 * (h - 8);
      const fh = 5 + 3 * Math.sin(tk / 4 + k * 1.3 + seed);
      ctx.beginPath(); ctx.moveTo(fx - 3, fy + 2); ctx.lineTo(fx, fy - fh); ctx.lineTo(fx + 3, fy + 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function drawDance(d, tk, players) {
    const { w: cw, h: ch } = DANCE_CELL, burn = d.phase === 'fire' && d.kind !== 'wall', pulse = 0.5 + 0.5 * Math.sin(tk / 5);
    const ask = (d.kind === 'color' || d.kind === 'spot') && (d.phase === 'warn' || d.phase === 'fire');
    for (let i = 0; i < d.cells.length; i++) {
      const x = DANCE.x + (i % DANCE.cols) * cw, y = DANCE.y + Math.floor(i / DANCE.cols) * ch, c = Number(d.cells[i]);
      const safe = d.kind === 'color' ? c === d.target : i === d.target;
      if (burn && !safe) { fire(x, y, cw, ch, tk, i); continue; }
      ctx.globalAlpha = d.phase === 'done' ? 0.14 : !ask ? 0.2 + 0.08 * Math.sin(tk / 9 + i * 1.7) : safe ? 0.5 + 0.3 * pulse : d.kind === 'spot' ? 0.08 : 0.17;
      ctx.fillStyle = ask && d.kind === 'spot' && safe ? '#fff4c2' : DANCE_COL[c];
      ctx.fillRect(x + 1, y + 1, cw - 2, ch - 2);
      if (ask && safe) { ctx.globalAlpha = 0.95; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.strokeRect(x + 2.5, y + 2.5, cw - 5, ch - 5); }
      else if (ask && d.phase === 'warn' && d.t < 40 && tk & 4) { ctx.globalAlpha = 0.3; ctx.fillStyle = '#ff3b1f'; ctx.fillRect(x + 1, y + 1, cw - 2, ch - 2); }   // gleich brennt es hier
    }
    ctx.globalAlpha = 1;
    if (ask && d.kind === 'spot') for (const p of players) {   // Pfeil von der Figur zum Zielfeld (im Hochformat liegt es oft außerhalb des Bildes)
      const c = cellCenter(d.target), dist = Math.hypot(c.x - p.x, c.y - p.y);
      if (!p.alive || dist < 40 || safeAt(d, p.x, p.y)) continue;
      const a = Math.atan2(c.y - p.y, c.x - p.x), x = p.x + Math.cos(a) * 17, y = p.y + Math.sin(a) * 17;
      ctx.fillStyle = `rgba(255,244,194,${0.6 + 0.4 * pulse})`; ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6); ctx.lineTo(x + Math.cos(a + 2.4) * 5, y + Math.sin(a + 2.4) * 5); ctx.lineTo(x + Math.cos(a - 2.4) * 5, y + Math.sin(a - 2.4) * 5); ctx.fill();
    }
    if (burn) fire(TILE, TILE, W - 2 * TILE, DANCE.y - TILE, tk, 99);   // oben an den Möbeln ist es auch nicht sicher
    if (d.kind !== 'wall' || !d.wall || (d.phase !== 'warn' && d.phase !== 'fire')) return;
    const n = wallNormal(d.wall.a), along = { x: -n.y, y: n.x };
    ctx.save(); ctx.beginPath(); ctx.rect(TILE, TILE, W - 2 * TILE, H - 2 * TILE); ctx.clip(); ctx.lineCap = 'butt';
    const line = (l, width, color) => { ctx.lineWidth = width; ctx.strokeStyle = color; ctx.beginPath();
      ctx.moveTo(n.x * l - along.x * 700, n.y * l - along.y * 700); ctx.lineTo(n.x * l + along.x * 700, n.y * l + along.y * 700); ctx.stroke(); };
    if (d.phase === 'warn') {                               // wartet am Rand, Pfeile zeigen, wohin sie läuft
      const l = d.wall.d0 + DANCE.wallHalf * 3;
      ctx.setLineDash([8, 6]); line(l, 3, `rgba(255,93,60,${0.5 + 0.5 * pulse})`); ctx.setLineDash([]);
      ctx.fillStyle = `rgba(255,155,66,${0.4 + 0.5 * pulse})`;
      for (let k = -6; k <= 6; k++) {
        const bx = n.x * (l + 10) + along.x * k * 40, by = n.y * (l + 10) + along.y * k * 40;
        ctx.beginPath(); ctx.moveTo(bx + n.x * 8, by + n.y * 8); ctx.lineTo(bx + along.x * 5, by + along.y * 5); ctx.lineTo(bx - along.x * 5, by - along.y * 5); ctx.fill();
      }
    } else for (const l of wallLines(d)) {                  // Feuerwand: glühender Kern, flackernder Rand
      line(l - n.x * 0, DANCE.wallHalf * 2 + 5 + Math.sin(tk / 3) * 1.5, 'rgba(201,47,24,.75)');
      line(l, DANCE.wallHalf * 2, '#ff9b2f');
      line(l, 2.5, '#fff3b0');
    }
    ctx.restore();
  }

  function text(str, x, y, size, color, align = 'left', weight = 600) {
    const bright = retro.on ? ink(color) : null;             // C64-Modus: helle, kräftige Schrift mit festem schwarzem Rand
    ctx.font = `${bright ? Math.max(700, weight) : weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
    if (bright) {
      ctx.lineWidth = Math.max(3, size / 4); ctx.strokeStyle = '#000'; ctx.lineJoin = 'round';
      ctx.strokeText(str, x, y); ctx.fillStyle = bright; ctx.fillText(str, x, y); return;
    }
    ctx.lineWidth = Math.max(2, size / 5); ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.lineJoin = 'round';
    ctx.strokeText(str, x, y); ctx.fillStyle = color; ctx.fillText(str, x, y);
  }
  function wrap(str, maxW, size, weight = 500) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    const lines = []; let line = '';
    for (const w of str.split(' ')) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }
  const actionLabel = (dev, verb) =>
    dev?.type === 'pad' || dev?.type === 'touch' ? `„Benutzen“: ${verb}` : `[E] ${verb}`;

  // Werte einer Waffe neben denen der eigenen: [Bezeichnung, neu, eigene, besser (1) / schlechter (-1) / gleich (0)]
  function weaponTable(p, id) {
    const a = weaponStats(p, id), b = weaponStats(p, p.weapon), da = weaponDps(p, id), db = weaponDps(p, p.weapon);
    const num = v => String(Math.round(v * 10) / 10).replace('.', ',');
    const dmg = x => (x.count > 1 ? `${x.count} × ${num(x.dmg)}` : num(x.dmg));
    const range = x => `${Math.round(x.range)} (${x.range < 70 ? 'sehr kurz' : x.range < 130 ? 'kurz' : x.range < 220 ? 'mittel' : x.range < 350 ? 'weit' : 'sehr weit'})`;
    const cmp = (x, y) => (Math.abs(x - y) < 0.05 ? 0 : x > y ? 1 : -1);
    return [
      ['', 'diese', `deine: ${WEAPONS[p.weapon].name}`, 0],
      ['Schaden', dmg(a), dmg(b), cmp(a.count * a.dmg, b.count * b.dmg)],
      ['Schüsse/s', num(a.rate), num(b.rate), cmp(a.rate, b.rate)],
      ['Reichweite', range(a), range(b), cmp(a.range, b.range)],
      ['Schaden/s', num(da), num(db), cmp(da, db)],          // gegen einen Gegner aus der Nähe
    ];
  }

  function tooltipContent(state, p, it, dev) {
    const o = it.ref;
    if (it.type === 'prop' && o.kind === 'chest')
      return { title: 'Truhe', desc: 'Glück oder Pech – kostet 1 Schlüssel', act: actionLabel(dev, 'Öffnen'), col: '#ffe9a8' };
    if (it.type === 'prop') {
      const n = p.artifacts.length, sum = sellValue(state), team = state.players.filter(q => !q.gone).length > 1, sold = state.room.sold;
      if (!n && sold && sold.arts.length)                   // schon beim Betreten verkauft: was und für wie viel
        return { title: 'Trödler', col: '#f7d154', act: `Eingenommen: ${sold.coins} Münzen${team ? ' für jeden' : ''}`,
          desc: `Hat ${team ? 'euch' : 'dir'} beim Betreten abgekauft: ${sold.arts.map(a => ARTIFACTS[a].name).join(', ')}` };
      return {
        title: 'Trödler', col: '#f7d154', act: n ? actionLabel(dev, 'Verkaufen') : 'Nichts zu verkaufen',
        desc: n ? `Kauft ${team ? 'eure' : 'deine'} ${n} Verschlechterung${n > 1 ? 'en' : ''} für ${sum} Münzen${team ? ' – jeder bekommt den vollen Betrag' : ''}` : 'Kauft Verschlechterungen, gleich wenn ihr den Laden betretet',
      };
    }
    const buy = verb => actionLabel(dev, o.price ? `Kaufen (${priceFor(p, o)} Münzen)` : verb);
    if (o.kind === 'artifact') {
      const a = ARTIFACTS[o.ref], team = state.players.filter(q => !q.gone).length > 1;
      return { title: `Verschlechterung: ${a.name}`, desc: `Nachteil${team ? ' für alle' : ''}: ${a.desc}. Beim Trödler ${sellValue(state, [o.ref])} Münzen${team ? ' für jeden' : ' wert'}.`, act: actionLabel(dev, 'Nehmen'), col: '#ff9aa8' };
    }
    // die Tabelle rechnet beide Waffen mit allem, was der Spieler trägt – das steht dabei, sobald er etwas trägt
    const geared = p.upgrades.length || p.artifacts.length ? ' Werte mit deinen Verbesserungen und Verschlechterungen gerechnet.' : '';
    const lost = WEAPONS[p.weapon].own ? ` Achtung: Deine Startwaffe (${WEAPONS[p.weapon].name}) ist nach dem Tausch für immer weg!` : '';
    if (o.kind === 'weapon') return { title: WEAPONS[o.ref].name, desc: WEAPONS[o.ref].how + lost + geared, preview: o.ref, table: weaponTable(p, o.ref), act: buy('Tauschen'), col: '#ffe9a8' };
    if (o.kind === 'upgrade' && maxedUpgrade(p, o.ref)) return { title: UPGRADES[o.ref].name, desc: UPGRADES[o.ref].desc, act: `✓ Hast du schon ${upgradeMax(o.ref)}×, mehr geht nicht`, col: '#a8a2b4' };
    const have = o.kind === 'upgrade' ? p.upgrades.filter(u => u === o.ref).length : 0;
    if (o.kind === 'upgrade') return { title: UPGRADES[o.ref].name, desc: UPGRADES[o.ref].desc + (have ? `. Schon ${have}× dabei, die Wirkung summiert sich.` : ''), act: buy('Nehmen'), col: '#9be564' };
    if (o.kind === 'heart') return { title: 'Herz', desc: 'Heilt ein Herz', act: buy('Nehmen'), col: '#ff9aa8' };
    return { title: 'Schlüssel', desc: 'Öffnet eine Truhe', act: buy('Nehmen'), col: '#ffe9a8' };
  }

  // Möbel gehen mitten im Kampf an: nur ein kleines Schild, was es tut, mit einem Balken, der sich beim Danebenstehen füllt. Die Erklärung kommt als Meldung.
  function drawGearSign(g, dev, u, p) {
    const def = GEAR[g.kind], press = gearPress(g.kind), full = !press && def.heal && p.hp >= playerStats(p).maxHp, a = `${def.name}: ${def.does}`, b = !press ? (full ? 'Deine Herzen sind voll' : 'Kurz stehen bleiben') : actionLabel(dev, 'Benutzen').replace('„Benutzen“: Benutzen', '„Benutzen“ tippen');
    ctx.font = `700 ${u}px ${FONT}`;
    const w = Math.max(ctx.measureText(a).width, ctx.measureText(b).width * 0.85) + 16, h = u * (press || full ? 2.7 : 3.3);
    const top = worldToScreen(g.x, g.y - g.h / 2 - 10), low = worldToScreen(g.x, Math.max(g.y + g.h / 2 + 6, p.y + 13));   // nie über der Figur
    const x = Math.max(6 + safe.l, Math.min(view.w - w - 6 - safe.r, top.x - w / 2)), y = top.y - h < HUD_TOP || p.y < g.y - g.h / 2 ? low.y : top.y - h;
    ctx.fillStyle = 'rgba(22,18,28,.88)'; rr(x, y, w, h, 7); ctx.fill();
    ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffe27a'; ctx.fillText(a, x + w / 2, y + u * 0.85);
    ctx.font = `600 ${u * 0.85}px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(b, x + w / 2, y + u * 1.95);
    if (press || full) return;
    ctx.fillStyle = 'rgba(255,255,255,.2)'; rr(x + 8, y + u * 2.62, w - 16, u * 0.36, u * 0.18); ctx.fill();
    const part = Math.min(1, p.standT / GEAR_WAIT); if (part > 0.04) { ctx.fillStyle = '#9be564'; rr(x + 8, y + u * 2.62, (w - 16) * part, u * 0.36, u * 0.18); ctx.fill(); }
  }

  // Vorschau im Waffenschild: die Szene aus dem Lexikon, aber mit den Verbesserungen des Spielers.
  // Ein eigener kleiner Zeichner malt sie; je Waffe und Ausstattung läuft eine Szene weiter, solange man davor steht.
  const previews = new Map();
  let previewPainter = null;
  function previewImage(p, id, pw, ph) {
    previewPainter ||= createRenderer(document.createElement('canvas'), { offscreen: true });
    const key = id + '|' + p.upgrades.join(','), run = pv => { pv.v.scene.tick(); previewPainter.sceneEvents(pv.v, pv.v.scene.s.events); };
    let pv = previews.get(key);
    if (!pv) {
      if (previews.size > 5) { previews.clear(); previewPainter.forgetGrounds(); }   // alte Vorschauen samt ihren Böden weg
      const ups = [...p.upgrades];
      pv = { v: { scene: weaponScene(id, q => { q.upgrades = ups; }), fx: [] }, at: now(), acc: 0 };
      for (let k = 0; k < 75; k++) run(pv);                 // vorspulen, damit gleich etwas los ist
      previews.set(key, pv);
    }
    const t = now();
    pv.acc += Math.min(100, t - pv.at) * 0.06; pv.at = t;
    for (; pv.acc >= 1; pv.acc--) run(pv);
    return previewPainter.drawScene(pv.v, pw, ph, t);
  }

  function drawTooltips(state, ui) {
    const seen = new Set(), k = view.big, u = Math.max(minText(), Math.min(15 * k, view.w / 34));
    state.players.forEach((p, i) => {
      if (!p.alive || (ui.locals && !ui.locals.includes(i))) return;
      const near = p.standI >= 0 && state.room.furni[p.standI] && gearReady(state.room, p.standI);
      const it = findInteractable(state, p) || (near && { type: 'gear', ref: gearSpot(state.room, p.standI) });
      if (!it || seen.has(it.ref.id)) return;
      seen.add(it.ref.id);
      if (it.type === 'gear') return drawGearSign(it.ref, ui.devices[i], u, p);
      const { title, desc, act, col, table = [], preview } = tooltipContent(state, p, it, ui.devices[i]);
      const maxW = Math.min(view.w - 24, (table.length ? 340 : 300) * k), pad = 8 * k, th = table.length ? table.length * u * 1.15 + u * 0.4 : 0;
      const lines = wrap(desc, maxW - pad * 2, u * 0.9);
      const pvW = preview ? Math.min(maxW - pad * 2, view.h < 430 || view.w < 500 ? 150 : 200 * k) : 0, pvH = pvW * 0.6, more = preview ? pvH + 6 : 0;
      const bh = pad * 2 + u * 1.3 + lines.length * u * 1.15 + more + th + u * 1.3;
      // Über der Ware, sonst neben oder unter der eigenen Figur: Das Fenster darf sie nie verdecken (am Handy war sie sonst darunter)
      const sp = worldToScreen(it.ref.x, it.ref.y), me = worldToScreen(p.x, p.y), r = 22 * view.scale;
      const place = (x, y) => [Math.max(8 + safe.l, Math.min(view.w - maxW - 8 - safe.r, x)), Math.max(Math.min(HUD_TOP, view.h - bh - 4), Math.min(y, view.h - bh - 4))];   // nicht über die Anzeige oben
      const free = ([x, y]) => x > me.x + r || x + maxW < me.x - r || y > me.y + r || y + bh < me.y - r;
      const spots = [
        place(sp.x - maxW / 2, sp.y - 20 * view.scale - bh),
        ...(sp.y - 20 * view.scale - bh >= HUD_TOP ? [] : [place(sp.x - maxW / 2, sp.y + 22 * view.scale)]),
        place(me.x + r + 6, me.y - bh / 2), place(me.x - r - 6 - maxW, me.y - bh / 2),
        place(me.x - maxW / 2, me.y + r + 6), place(me.x - maxW / 2, me.y - r - 6 - bh),
      ].filter((s, k) => k || sp.y - 20 * view.scale - bh >= HUD_TOP);
      const [bx, by] = spots.find(free) || spots[0];
      ctx.fillStyle = 'rgba(22,18,28,.92)'; rr(bx, by, maxW, bh, 8); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.font = `700 ${u}px ${FONT}`; ctx.fillStyle = col;
      const kind = it.ref.kind, marked = kind === 'upgrade' || kind === 'artifact', mr = u * 0.62;   // Plus oder Minus oben rechts
      ctx.fillText(title, bx + pad, by + pad, maxW - pad * 2 - (marked ? mr * 2 + 6 : 0));
      if (marked) signMark(bx + maxW - pad - mr, by + pad + u * 0.5, mr, kind === 'upgrade');
      ctx.font = `500 ${u * 0.9}px ${FONT}`; ctx.fillStyle = '#e6e0ee';
      lines.forEach((l, k) => ctx.fillText(l, bx + pad, by + pad + u * 1.3 + k * u * 1.15));
      ctx.font = `700 ${u * 0.9}px ${FONT}`; ctx.fillStyle = '#fff';
      ctx.fillText(act, bx + pad, by + pad + u * 1.3 + lines.length * u * 1.15 + more + th + u * 0.2);
      if (preview) {
        const px = bx + (maxW - pvW) / 2, py = by + pad + u * 1.3 + lines.length * u * 1.15 + 3;
        const img = previewImage(p, preview, Math.round(pvW * view.dpr), Math.round(pvH * view.dpr));
        ctx.save(); rr(px, py, pvW, pvH, 6); ctx.clip(); ctx.drawImage(img, px, py, pvW, pvH); ctx.restore();
        ctx.strokeStyle = 'rgba(255,233,168,.35)'; ctx.lineWidth = 1; rr(px, py, pvW, pvH, 6); ctx.stroke();
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      }
      table.forEach(([label, a, b, better], k) => {
        const ty = by + pad + u * 1.5 + (lines.length + k) * u * 1.15 + more;
        ctx.font = `500 ${u * 0.82}px ${FONT}`; ctx.fillStyle = 'rgba(230,224,238,.65)';
        ctx.fillText(label, bx + pad, ty); ctx.fillText(b, bx + pad + u * 13, ty, maxW - pad * 2 - u * 13);
        ctx.font = `700 ${u * 0.82}px ${FONT}`; ctx.fillStyle = better > 0 ? '#9be564' : better < 0 ? '#ff9aa8' : '#fff';
        ctx.fillText(a, bx + pad + u * 5.4, ty);
      });
    });
  }

  function drawHud(state, ui) {
    const u = hudU(), rowH = rowHeight(), own = hudOwn(state, ui);
    const digits = Math.max(3, ...own.map(p => String(p.coins).length)), kd = Math.max(2, ...own.map(p => String(p.kills || 0).length));   // feste Spalten: Kills, Münzen, Schlüssel, dahinter wachsen die Herzen nach rechts
    const measure = (t, size) => (ctx.font = `600 ${size}px ${FONT}`, ctx.measureText(t).width);
    // Eine Spielerzeile. level 0: alles, 1: ohne Waffennamen, 2: nur Herzen und Münzen als Zahl (mehrere Spieler an einem kleinen Gerät)
    const hpText = p => '×' + String(Math.max(0, p.hp)).replace('.5', '½').replace(/^0(?=½)/, '');
    const row = (p, level) => {
      if (level > 1) return u * 6.4 + measure(hpText(p), u) + measure(String(p.coins), u) + (p.blue ? u * 1.8 + measure('×' + p.blue, u * 0.9) : 0);
      const gap = view.portrait && (p.blue || p.totem) ? u * 1.2 : u * 1.5, many = p.blue > (view.portrait ? 1 : 3);   // hochkant rückt alles etwas zusammen
      return u * (1.1 + 2.1 + kd * 0.62 + 1.85 + digits * 0.62 + 2.4 + String(p.keys).length * 0.62) + playerStats(p).maxHp * gap
        + (many ? u * 3.4 : p.blue * gap) + (p.totem ? gap : 0) + (level ? 0 : measure(WEAPONS[p.weapon].name, u * 0.9) + u * 0.6) + 12;
    };
    const drawRow = (p, left, y, level) => {
      const st = playerStats(p), w = row(p, level);
      ctx.fillStyle = 'rgba(22,18,28,.78)'; rr(left, y - rowH / 2 + 1, w, rowH - 2, (rowH - 2) / 2); ctx.fill();
      let x = left + 6;
      ctx.fillStyle = PCOL[p.id % 4]; rr(x, y - u * 0.7, u * 0.5, u * 1.4, u * 0.25); ctx.fill();
      if (ui.locals?.includes(p.id)) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); }   // das bin ich
      x += u * 1.5;
      if (level > 1) {
        const hp = hpText(p); heart(x, y, u * 0.6, p.hp > 0 ? '#ff5d73' : 'rgba(0,0,0,.45)', '#3a1420'); text(hp, x + u * 0.8, y, u, '#fff'); x += u * 1.8 + measure(hp, u);
        if (p.blue) { blueHeart(x, y, u * 0.6); text('×' + p.blue, x + u * 0.75, y, u * 0.9, '#8fc8ff'); x += u * 1.8 + measure('×' + p.blue, u * 0.9); }
        coin(x, y, u * 0.5); text(String(p.coins), x + u * 0.8, y, u, st.noCoins ? '#ff8a8a' : '#f7d154');
        return left + w;
      }
      const gap = view.portrait && (p.blue || p.totem) ? u * 1.2 : u * 1.5, many = p.blue > (view.portrait ? 1 : 3);
      skull(x, y, u * 0.5); text(String(p.kills || 0), x + u * 0.8, y, u, '#e6e0ee');
      x += u * (2.1 + kd * 0.62);
      coin(x, y, u * 0.5); text(String(p.coins), x + u * 0.8, y, u, st.noCoins ? '#ff8a8a' : '#f7d154');
      x += u * (1.85 + digits * 0.62);
      key(x, y, u * 0.5); text(String(p.keys), x + u * 0.9, y, u, '#ffe9a8'); x += u * (2.4 + String(p.keys).length * 0.62);
      for (let h = 0; h < st.maxHp; h++, x += gap) {
        const hx = x, part = p.hp - h;
        heart(hx, y, u * 0.6, part >= 1 ? '#ff5d73' : 'rgba(0,0,0,.45)', '#3a1420');
        if (part > 0 && part < 1) { ctx.save(); ctx.beginPath(); ctx.rect(hx - u, y - u, u, u * 2); ctx.clip(); heart(hx, y, u * 0.6, '#ff5d73', '#3a1420'); ctx.restore(); }   // halbes Herz
      }
      if (many) {                                            // viele: eins mit Anzahl
        const label = '×' + p.blue;
        blueHeart(x, y, u * 0.6); text(label, x + u * 0.75, y, u * 0.9, '#8fc8ff');
        x += u * 1.7 + ctx.measureText(label).width;
      } else for (let h = 0; h < p.blue; h++) { blueHeart(x, y, u * 0.6); x += gap; }
      if (p.totem) { totem(x, y, u * 0.7); x += gap; }
      if (!level) text(WEAPONS[p.weapon].name, x - u * 0.2, y, u * 0.9, '#fff');
      return left + w;
    };
    const widthOf = (ps, level) => ps.reduce((a, p) => a + row(p, level) + 4, 0), x0 = 4 + safe.l;
    const line = (ps, y, level, x = x0) => { for (const p of ps) x = drawRow(p, x, y, level) + 4; return x; };

    // Eigene Spieler: hochkant untereinander ganz unten (unter den Steuerkreisen), quer im unteren Streifen, zu dritt und viert in zwei Zeilen
    let hudRight = x0;
    if (view.portrait) own.forEach((p, i) => drawRow(p, x0, view.h - u * 1.1 - safe.b - i * rowH, 0));
    else {
      const lines = own.length > 2 ? [own.slice(0, 2), own.slice(2)] : [own], space = view.w - x0 - safe.r;
      const level = [0, 1, 2].find(l => lines.every(ps => widthOf(ps, l) <= space)) ?? 2;
      lines.forEach((ps, i) => { hudRight = Math.max(hudRight, line(ps, view.h - view.bot + 2 + rowH * (i + 0.5), level)); });
    }

    // Ortsangabe oben rechts, hochkant zweizeilig
    const hudPad = FS_PAD * 4 + safe.r;                      // Vollbild, Musik, Verlassen und C64 liegen in einer Reihe über dem Raum
    const place = themeName(state.room.theme), at = `Ebene ${state.floor}/${FLOORS} · ${roomLabel(state.room, state)}`, px = view.w - 10 - hudPad, ty = view.top / 2;
    let locX = px;
    if (view.portrait) {
      const ly = safe.t, wide = Math.max(measure(place, u * 0.9), measure(at, u * 0.8)), fit = Math.min(1, (px - u * 0.5 - 4 - safe.l) / wide), locW = wide * fit;
      ctx.fillStyle = 'rgba(22,18,28,.72)'; rr(px - locW - u * 0.5, ly + 6 - u * 0.15, locW + u, u * 2.4, u * 0.6); ctx.fill();
      text(place, px, ly + 8 + u * 0.5, u * 0.9 * fit, '#ffe9a8', 'right'); text(at, px, ly + 8 + u * 1.6, u * 0.8 * fit, '#ffe9a8', 'right');
    } else {
      const label = `${place} · ${at}`;
      locX = px - measure(label, u * 0.9);
      text(label, px, ty, u * 0.9, '#ffe9a8', 'right');
    }

    const roomBottom = view.portrait ? HUD_TOP + H * view.scale : view.h - view.bot, dash = !view.portrait && ui.touch && ui.touch.enabled ? ui.touch.buttons[0] : null;
    const under = roomBottom + (view.portrait && state.players[0].artifacts.length ? u * 1.4 : 0);   // hochkant: unter den lila Marken
    if (state.room.left > 0) {                               // Restzeit: Mottenalarm und Schatzkammer
      const trap = state.room.type === 'treasure', sec = Math.ceil(state.room.left / 60), ty = Math.max(view.top + u * 1.4, worldToScreen(0, TILE * 2.6).y);
      text(trap ? `Tür schließt in ${sec} s` : `Noch ${sec} s`, view.w / 2, ty, u * (trap ? 1.4 : 1.7), sec > 5 ? '#ffffff' : trap ? '#ff5d73' : '#9be564', 'center', 800);
    }
    if (state.room.type === 'waves' && !state.room.cleared) {   // Ungebetene Gäste: welche Welle, und woher sie kommt
      const { wave, waves, from } = state.room, y = Math.max(view.top + u * 1.4, worldToScreen(0, TILE * 2.6).y), wait = wave < waves && !state.enemies.length;
      text(wait ? (wave + 1 === waves ? 'Gleich: die letzte Welle' : `Gleich: Welle ${wave + 1} von ${waves}`) : `Welle ${wave}/${waves} · ${WAVE_FROM[from]}`, view.w / 2, y, u * 1.4, wait ? '#9be564' : '#ffffff', 'center', 800);
    }
    const dd = state.room.dance;
    if (dd && dd.phase !== 'done' && state.status === 'playing') {   // Tanzfläche: was zu tun ist, mit Countdown
      const y = Math.max(view.top + u * 1.4, worldToScreen(0, TILE * 2.6).y), sec = Math.ceil(dd.t / 60), act = dd.phase === 'warn' || dd.phase === 'fire';
      let line = dd.round ? `Geschafft! Gleich Runde ${dd.round + 1} von ${dd.rounds}` : `Gleich geht's los: ${dd.rounds} Runden`, col = '#9be564';
      if (act && dd.kind === 'color') { line = dd.phase === 'warn' ? `Auf ${DANCE_NAME[dd.target]}!  ${sec}` : `Nur ${DANCE_NAME[dd.target]} ist sicher!`; col = DANCE_COL[dd.target]; }
      else if (act && dd.kind === 'spot') { line = dd.phase === 'warn' ? `Aufs leuchtende Feld!  ${sec}` : 'Nur das Feld ist sicher!'; col = '#fff4c2'; }
      else if (act && dd.kind === 'wall') { line = dd.wall.n > 1 ? 'Zwei Feuerwände: drüber sprinten!' : 'Feuerwand: drüber sprinten!'; col = '#ff9b42'; }
      text(line, view.w / 2, y, u * 1.4, col, 'center', 800);
      if (act) text(`Runde ${dd.round} von ${dd.rounds}`, view.w / 2, y + u * 1.4, u * 0.8, 'rgba(255,255,255,.75)', 'center', 700);
    }
    const fresh = (ui.locals || []).filter(i => state.players[i].joining && !state.players[i].alive).length;
    if (fresh && state.status === 'playing') {   // mitten im Lauf eingestiegen: noch Zuschauer
      const line = (fresh > 1 ? 'Ihr seid dabei!' : 'Du bist dabei!') + ' Im nächsten Raum geht es los.', ty = view.portrait ? roomBottom - u * 2.6 : roomBottom - u * 1.6;
      ctx.font = `700 ${u}px ${FONT}`; const tw = ctx.measureText(line).width + u * 2;
      ctx.fillStyle = 'rgba(22,18,28,.86)'; rr((view.w - tw) / 2, ty - u, tw, u * 2, u); ctx.fill();
      text(line, view.w / 2, ty, u, '#9be564', 'center', 700);
    }
    const boss = state.enemies.find(e => ENEMIES[e.kind].boss);
    drawArts(state, u, state.players.filter(p => !p.gone).length > 1, roomBottom, hudRight, dash);
    if (boss) {                                              // hochkant unter dem Raum; quer im oberen Streifen, nur wenn dort kein Platz ist, dicht darunter auf der Wand
      const name = ENEMIES[boss.kind].name, bh = view.portrait ? 18 * view.big : Math.min(rowH - 4, u * 1.35), room = locX - x0 - 16;
      const need = measure(name, bh * 0.68) + bh * 1.4, fits = !view.portrait && room >= Math.max(need, u * 9);
      const bw = Math.min(view.w * 0.6, 360 * view.big, fits ? room : Infinity);
      const bx = fits ? Math.max(x0 + 8, Math.min((view.w - bw) / 2, locX - 8 - bw)) : (view.w - bw) / 2, by = view.portrait ? under + 10 : fits ? ty - bh / 2 : view.top + 3;
      ctx.fillStyle = 'rgba(0,0,0,.6)'; rr(bx, by, bw, bh, bh / 2); ctx.fill();
      ctx.save(); rr(bx, by, bw, bh, bh / 2); ctx.clip(); ctx.fillStyle = '#d93a52'; ctx.fillRect(bx, by, bw * Math.max(0.03, boss.hp / boss.maxHp), bh); ctx.restore();
      text(name, bx + bw / 2, by + bh / 2, bh * 0.68, '#fff', 'center');
    }

    drawOffscreen(state, roomBottom);
    drawDoorHint(state);
    drawBubbles(roomBottom);
    // Quer steht die Meldung im freien Teil der Streifen: oben links neben der Ortsangabe, bei Endgegnern unten rechts neben den Spielerwerten
    const arts = state.players[0].artifacts.length;
    drawBanner(under, !!boss, view.portrait ? null : !boss ? { l: x0, r: locX - 12, y: 0, h: view.top }
      : !arts ? { l: hudRight + 8, r: Math.min(view.w - safe.r, dash ? dash.x - dash.r : Infinity) - 8, y: view.h - view.bot, h: view.bot } : { l: x0, r: view.w - 6, y: view.top, h: TILE * view.scale });
  }

  // Hochformat: Die Kamera zeigt nur einen Teil des Raums. Liegt die offene Tür außerhalb, zeigt am Bildrand ein Pfeil mit ihrem Schild hin.
  function drawDoorHint(state) {
    if (!state.room.cleared || state.status !== 'playing') return;
    const door = doorPos(state.room.tiles), at = worldToScreen(door.x, door.y), dir = at.x < 8 ? -1 : at.x > view.w - 8 ? 1 : 0;
    if (!dir) {                                              // quer nah: die Tür liegt über oder unter dem Bildausschnitt
      const top = view.portrait ? HUD_TOP : view.top, low0 = view.h - view.bot, dy = at.y < top + 4 ? -1 : at.y > low0 - 4 ? 1 : 0;
      if (!dy) return;
      const x = Math.max(44, Math.min(view.w - 44, at.x)),
        y = (dy < 0 ? top + 46 : low0 - 44) + dy * Math.sin(now() / 180) * 3, k = 1.9;
      ctx.fillStyle = DOOR_SIGN[roomClass(state.room.next)].color;
      ctx.beginPath(); ctx.moveTo(x, y + dy * 30); ctx.lineTo(x - 9, y + dy * 19); ctx.lineTo(x + 9, y + dy * 19); ctx.fill();
      ctx.save(); ctx.translate(x, y); ctx.scale(k, k); drawDoorSign(0, 0, state.room.next, state.tick, true); ctx.restore();
      return;
    }
    const x = (dir < 0 ? 34 + safe.l : view.w - 34 - safe.r) + dir * Math.sin(now() / 180) * 3, y = Math.max(HUD_TOP + TILE * 4 * view.scale, at.y), k = 1.9;
    ctx.fillStyle = DOOR_SIGN[roomClass(state.room.next)].color;
    ctx.beginPath(); ctx.moveTo(x + dir * 28, y); ctx.lineTo(x + dir * 17, y - 9); ctx.lineTo(x + dir * 17, y + 9); ctx.fill();
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k); drawDoorSign(0, 0, state.room.next, state.tick, true); ctx.restore();
  }

  // Gegner außerhalb des Bildausschnitts: kleine rote Pfeile am Rand, in ihre Richtung. Je weiter weg, desto blasser;
  // der Endgegner mit größerem Pfeil. Dicht beieinander liegende Pfeile werden zu einem zusammengefasst.
  function drawOffscreen(state, roomBottom) {
    if (state.status !== 'playing') return;
    const top = view.portrait ? HUD_TOP : view.top, bottom = roomBottom;
    if (view.w / view.scale >= W - 1 && (bottom - top) / view.scale >= H - 1) return;   // der ganze Raum ist zu sehen
    const l = 14 + safe.l, r = view.w - 14 - safe.r, t = top + 14, b = bottom - 14, done = [];
    const list = state.enemies.filter(e => !(e.spawnT > 0)).sort((a, c) => (ENEMIES[c.kind].boss ? 1 : 0) - (ENEMIES[a.kind].boss ? 1 : 0));
    for (const e of list) {
      const at = worldToScreen(e.x, e.y), m = 6;
      if (at.x > -m && at.x < view.w + m && at.y > top - m && at.y < bottom + m) continue;
      const x = Math.max(l, Math.min(r, at.x)), y = Math.max(t, Math.min(b, at.y));
      if (done.some(d => Math.hypot(d.x - x, d.y - y) < 16)) continue;
      done.push({ x, y });
      const boss = ENEMIES[e.kind].boss, a = Math.atan2(at.y - y, at.x - x), far = Math.hypot(at.x - x, at.y - y) / view.scale;
      const k = boss ? 13 : 8, pulse = boss ? 1 + Math.sin(now() / 160) * 0.12 : 1;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(pulse, pulse);
      ctx.globalAlpha = Math.max(0.45, 1 - far / 320);
      ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(-k * 0.6, -k * 0.75); ctx.lineTo(-k * 0.6, k * 0.75); ctx.closePath();
      ctx.fillStyle = boss ? '#ff2d4a' : '#ff5d5d'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(22,18,28,.85)'; ctx.stroke();
      ctx.restore();
    }
  }

  function drawBubbles(roomBottom) {
    const t = now(), ts = Math.max(minText(), Math.min(14 * view.big, view.w / 80)), pad = ts * 0.6, lh = ts * 1.2, done = [];
    bubbles = bubbles.filter(b => t - b.at < b.time);
    for (const b of [...bubbles].reverse()) {                // die neueste sitzt am dichtesten, ältere rücken nach oben
      const age = t - b.at, maxW = Math.min(250 * view.big, view.w * 0.55);
      const head = wrap(b.title, maxW, ts, 800), body = b.desc ? wrap(b.desc, maxW, ts * 0.9, 500) : [];
      const wide = (ls, size, weight) => { ctx.font = `${weight} ${size}px ${FONT}`; return Math.max(0, ...ls.map(l => ctx.measureText(l).width)); };
      const bw = Math.max(wide(head, ts, 800), wide(body, ts * 0.9, 500)) + pad * 2, bh = (head.length + body.length) * lh + pad * 1.4;
      const at = worldToScreen(b.x, b.y - 15);
      if (at.x < -20 || at.x > view.w + 20) continue;
      const x = Math.max(6 + safe.l, Math.min(view.w - bw - 6 - safe.r, at.x - bw / 2));
      let y = Math.max(HUD_TOP, Math.min(roomBottom - bh - 8, at.y - bh - 7));
      for (const o of done) if (x < o.x + o.w && x + bw > o.x && y < o.y + o.h && y + bh > o.y) y = o.y - bh - 5;
      if (y < 4) continue;
      done.push({ x, y, w: bw, h: bh });
      const pop = Math.min(1, age / 140), k = 0.7 + 0.3 * pop + 0.12 * Math.sin(pop * Math.PI);
      ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, age / 90, (b.time - age) / 350));
      ctx.translate(at.x, at.y); ctx.scale(k, k); ctx.translate(-at.x, -at.y);
      ctx.fillStyle = 'rgba(22,18,28,.84)'; rr(x, y, bw, bh, 8); ctx.fill(); ctx.strokeStyle = b.color; ctx.lineWidth = 1.5; ctx.stroke();
      if (Math.abs(y + bh + 7 - at.y) < 1) {                 // Zipfel, wenn die Blase direkt über der Stelle sitzt
        const zx = Math.max(x + 14, Math.min(x + bw - 14, at.x));
        ctx.fillStyle = b.color; ctx.beginPath(); ctx.moveTo(zx - 6, y + bh); ctx.lineTo(zx + 6, y + bh); ctx.lineTo(zx, y + bh + 7); ctx.fill();
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      let ly = y + pad * 0.7 + lh / 2;
      ctx.fillStyle = b.color; ctx.font = `800 ${ts}px ${FONT}`; for (const l of head) { ctx.fillText(l, x + bw / 2, ly); ly += lh; }
      ctx.fillStyle = '#fff'; ctx.font = `500 ${ts * 0.9}px ${FONT}`; for (const l of body) { ctx.fillText(l, x + bw / 2, ly); ly += lh; }
      ctx.restore();
    }
  }

  // Immer eine Zeile. Querformat: im freien Platz (slot) der Streifen über oder unter dem Raum, nie über Herzen und Waffe.
  // Verschlechterungen des Teams = aktive Nachteile für alle: eine Reihe lila Marken neben den Spielerwerten (hochkant unter dem Raum), von links nach rechts.
  // Was nicht passt, wird zu „+3“.
  function drawArts(state, u, team, roomBottom, hudRight = 0, dash = null) {   // dash: Sprint-Knopf, der quer am Handy in denselben Streifen ragt
    const arts = state.players[0].artifacts;
    if (!arts.length) return;
    // quer im unteren Streifen rechts neben den Spielerwerten; hochkant dicht unter dem Raum
    const h = u * 1.15, fs = h * 0.66, mid = view.portrait ? roomBottom + 3 + h / 2 : view.h - rowHeight() / 2;
    const left = view.portrait ? 10 : Math.max(hudRight + 8, view.w * 0.5 - u * 3);
    const right = Math.min(view.w - safe.r, dash ? dash.x - dash.r + 2 : Infinity) - 10;
    ctx.font = `600 ${fs}px ${FONT}`;
    const width = (label, icon) => ctx.measureText(label).width + fs * 1.3 + (icon ? h - 2 : 0);
    let x = left;
    const tag = (label, bg, icon) => {                       // icon: Sinnbild der Verschlechterung vor dem Namen, wie am Boden
      const tw = width(label, icon);
      ctx.fillStyle = bg; rr(x, mid - h / 2, tw, h, h / 2); ctx.fill();
      if (icon) { const k = (h - 2) / 14; ctx.save(); ctx.translate(x + h / 2, mid); ctx.scale(k, k); faultIcon(icon, 0, 0); ctx.restore(); }
      ctx.font = `600 ${fs}px ${FONT}`; ctx.fillStyle = '#f0deff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(label, x + fs * 0.65 + (icon ? h - 2 : 0), mid + 0.5);
      x += tw + 4;
    };
    if (team && right - left > u * 14) tag('Für alle:', 'rgba(22,18,28,.8)');
    for (let i = 0; i < arts.length; i++) {
      const name = ARTIFACTS[arts[i]].name, rest = i < arts.length - 1 ? width('+' + (arts.length - i)) + 4 : 0;
      if (x + width(name, true) + rest > right) { tag(`+${arts.length - i}`, 'rgba(123,63,196,.95)'); break; }
      tag(name, 'rgba(123,63,196,.95)', arts[i]);
    }
  }

  // Hochformat: im freien Streifen unter dem Raum.
  function drawBanner(roomBottom, boss, slot) {
    const t = now();
    if (banners[0] && banners[0].at && t - banners[0].at >= banners[0].time) banners.shift();
    const b = banners[0];
    if (!b) return;
    b.at ||= t;
    if (banners.length > 1 && !b.cut) { b.cut = true; b.time = Math.min(b.time, Math.max(1900, t - b.at + 240)); }   // die nächste wartet: früher einfahren
    const age = t - b.at, maxW = slot ? slot.r - slot.l : view.w - 12, gap = b.line ? 0.5 : 0;
    const wide = size => {
      ctx.font = `800 ${size}px ${FONT}`; const head = ctx.measureText(b.title).width;
      ctx.font = `600 ${size}px ${FONT}`; return [head, head + size * (gap + 1.6) + ctx.measureText(b.line).width];
    };
    let ts = view.portrait ? 13 * view.big : Math.max(11, Math.min(17 * view.big, view.w / 50, slot.h * 0.5));
    ts *= Math.min(1, maxW / wide(ts)[1]);                  // zu lang: kleiner statt umbrechen
    const [head, bw] = wide(ts), bh = view.portrait ? ts * 1.9 : Math.min(ts * 1.75, slot.h - 4);
    const a = Math.min(1, age / 260), up = Math.min(1 - (1 - a) ** 3, Math.max(0, Math.min(1, (b.time - age) / 240)));
    const mid = (view.w - bw) / 2, x = slot ? Math.max(slot.l, Math.min(slot.r - bw, mid)) : mid;
    const y = !slot ? roomBottom + (boss ? 14 + 26 * view.big : 10) : slot.y + (slot.h - bh) / 2 + (slot.y ? 1 : -1) * (1 - up) * slot.h;   // fährt vom nahen Bildrand herein
    ctx.save(); ctx.globalAlpha = up;
    ctx.fillStyle = 'rgba(255,255,255,.88)'; rr(x, y, bw, bh, bh * 0.35); ctx.fill(); ctx.strokeStyle = '#e0303f'; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#b3152a'; ctx.font = `800 ${ts}px ${FONT}`; ctx.fillText(b.title, x + ts * 0.8, y + bh / 2);
    ctx.fillStyle = '#241a2c'; ctx.font = `600 ${ts}px ${FONT}`; ctx.fillText(b.line, x + ts * (0.8 + gap) + head, y + bh / 2);
    ctx.restore();
  }

  function drawTouch(ui, state) {
    const tc = ui.touch;
    if (!tc.enabled) return;
    // Quer liegt alles über dem Raum. Darum nur zeigen, was man gerade braucht: die ruhenden Kreise im ersten Raum und bis man sie einmal
    // benutzt hat, „Benutzen“ nur, wenn es etwas zu benutzen gibt. Hochkant liegen sie unter dem Raum und bleiben immer da.
    const first = state && state.floor === 1 && state.roomIndex === 0;
    for (const side of ['left', 'right']) {
      const s = tc[side];
      if (!s && !view.portrait && !first && tc.used[side]) continue;
      const cx = s ? s.ox : (side === 'left' ? 78 + safe.l : view.w - 78 - safe.r), cy = s ? s.oy : view.h - 96 - safe.b;
      ctx.strokeStyle = `rgba(255,255,255,${s ? 0.35 : 0.12})`; ctx.lineWidth = 2; circle(cx, cy, 46); ctx.stroke();   // in Ruhe zurückhaltend: quer liegen sie über dem Raum
      let kx = cx, ky = cy;
      if (s) {
        const dx = s.x - s.ox, dy = s.y - s.oy, l = Math.hypot(dx, dy), k = l > 46 ? 46 / l : 1;
        kx += dx * k; ky += dy * k;
      }
      ctx.fillStyle = `rgba(255,255,255,${s ? 0.4 : 0.09})`; circle(kx, ky, 22); ctx.fill();
      if (!s) (side === 'left' ? ['Laufen'] : ['Zielen +', 'Schießen']).forEach((l, i, a) => text(l, cx, cy + (i - (a.length - 1) / 2) * 13, 11, 'rgba(255,255,255,.75)', 'center', 600));
    }
    const p0 = state && state.players[Math.max(0, (ui.devices || []).findIndex(d => d && d.type === 'touch'))];
    const can = p0 && p0.alive && findInteractable(state, p0);
    const held = Object.values(tc.held);
    for (const b of tc.buttons) {
      const hot = b.id === 'interact' && can;
      b.off = b.id === 'interact' && !view.portrait && !can && !held.includes(b.id);
      if (b.off) continue;
      ctx.fillStyle = held.includes(b.id) ? 'rgba(255,255,255,.45)' : hot ? 'rgba(217,168,255,.55)' : 'rgba(255,255,255,.09)';
      circle(b.x, b.y, b.r); ctx.fill();
      ctx.strokeStyle = hot ? '#d9a8ff' : 'rgba(255,255,255,.28)'; ctx.lineWidth = 2; ctx.stroke();
      text(b.label, b.x, b.y, b.label.length > 6 ? 11 : 12, '#fff', 'center');
    }
  }

  // Bereit-Runde vor dem ersten Raum (lokal und im Netz): Wer ist schon bereit, und was muss ich tun? Hochformat: unter dem Raum.
  function drawReady(state, ui) {
    const r = ui.ready, team = state.players.filter(p => !p.gone), card = r.room && ROOM_TEXT[r.room];
    const w = Math.min(view.w - 20, (card ? 520 : 440) * view.big);
    // vor einem Spezialraum steht seine Erklärung oben im Kasten; damit alles passt, wird die Schrift notfalls kleiner
    const cardLines = uu => (card ? wrap(card[1], w - uu * 2, uu * 0.95, 600) : []);
    const cardH = uu => (card ? uu * 2.6 + cardLines(uu).length * uu * 1.2 : 0);
    const pad = (ui.devices || []).some(d => d && d.type === 'pad'), tipLines = uu => (pad ? wrap(PAD_TIP, w - uu * 2, uu * 0.85) : []);
    const tipH = uu => (pad ? tipLines(uu).length * uu * 1.15 + uu * 2.1 : 0);
    let u = Math.max(12, Math.min(17 * view.big, view.w / 26, view.h / 22));
    while (card && u > 9 && u * 12.4 + cardH(u) + tipH(u) > view.h - (view.portrait ? u * 2.6 + 8 : 16)) u *= 0.94;
    const tall = u * (r.fs ? 15.6 : 12.4), tip = tipLines(u);
    const extra = cardH(u), h = tall + extra + tipH(u), x = view.portrait ? (view.w - w) / 2 : Math.max(6 + safe.l, Math.min((view.w - w) / 2)), cx = x + w / 2;   // quer nicht unter die Knöpfe oben rechts
    const top = view.portrait ? Math.max(8, Math.min(HUD_TOP + H * view.scale + 14, view.h - h - u * 2.6 - safe.b)) :   // hochkant über der Zeile mit den Spielerwerten
      Math.max(8, (view.h - h) / 2);
    ctx.fillStyle = 'rgba(22,18,28,.9)'; rr(x, top, w, h, 14); ctx.fill();
    ctx.strokeStyle = card ? '#d08bff' : 'rgba(255,233,168,.5)'; ctx.lineWidth = 1.5; ctx.stroke();
    if (card) {
      text('Spezialraum: ' + card[0], cx, top + u * 1.35, u * 1.25, '#d9a8ff', 'center', 800);
      cardLines(u).forEach((l, k) => text(l, cx, top + u * 2.75 + k * u * 1.2, u * 0.95, '#fff', 'center', 600));
      ctx.strokeStyle = 'rgba(255,255,255,.15)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + u, top + extra - u * 0.2); ctx.lineTo(x + w - u, top + extra - u * 0.2); ctx.stroke();
    }
    const y = top + extra;                                   // ab hier der Bereit-Teil
    text(r.sent ? (ui.locals?.length > 1 ? 'Ihr seid bereit!' : 'Du bist bereit!') : 'Bereit?', cx, y + u * 1.4, u * 1.5, r.sent ? '#9be564' : '#ffe9a8', 'center', 800);
    if (tip.length) text('Gamepad: Autofeuer ist an,', cx, y + tall + u * 0.5, u * 1.2, '#ff4d5e', 'center', 800);
    tip.forEach((l, i) => text(l, cx, y + tall + u * 1.85 + i * u * 1.15, u * 0.85, '#fff', 'center', 600));
    view.fsReady = r.fs ? { x: cx, y: y + u * 12.2, h: u * 2.3 } : null;   // hier sitzt der HTML-Knopf „Vollbild“
    const cw = w / Math.max(2, team.length), k = u / 8;
    team.forEach((p, i) => {
      const px = cx + (i - (team.length - 1) / 2) * cw, ok = r.pids.includes(p.id);
      ctx.save(); ctx.translate(px, y + u * 4.1); ctx.scale(k, k); ctx.globalAlpha = ok ? 1 : 0.55;
      drawHero(0, 0, p.char, PCOL[p.id % 4], -0.4, now() / 16, { moving: ok }); ctx.restore();
      const mine = ui.locals?.includes(p.id);
      text(mine && ui.locals.length < 2 ? 'Du' : CHARACTERS[p.char].name, px, y + u * 6, u * 0.85, mine ? '#ffe9a8' : '#fff', 'center');
      text(ok ? '✓ bereit' : 'wartet …', px, y + u * 7.2, u * 0.8, ok ? '#9be564' : 'rgba(255,255,255,.6)', 'center');
    });
    if (r.sent) return text(`Warte auf die anderen (${team.filter(p => r.pids.includes(p.id)).length}/${team.length}) …`, cx, y + u * 10, u, '#ffe9a8', 'center');
    const how = r.device === 'touch' ? 'Finger auf dem Display halten' : r.device === 'pad' ? 'Eine Taste gedrückt halten'
      : r.device === 'mix' ? 'Jeder hält: Leertaste, Maus oder Gamepad-Taste' : 'Leertaste oder Maus gedrückt halten';
    const bw = w - u * 2, by = y + u * 8.7, bh = u * 2.5;     // der Balken füllt sich, solange man hält
    ctx.fillStyle = 'rgba(255,255,255,.12)'; rr(x + u, by, bw, bh, bh / 2); ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = '#4f9a3a'; ctx.fillRect(x + u, by, bw * Math.min(1, r.hold), bh); ctx.restore();
    text(how, cx, by + bh / 2, u * 0.95, '#fff', 'center', 700);
  }

  // „Trübe Linse“ und Labyrinth: alles außerhalb des Sichtkreises wird abgedunkelt. Im Labyrinth ist es ganz
  // schwarz, nur der Ausgang und Herzen leuchten.
  // Wer sieht wie weit? null: alles hell
  function darkness(state, ui) {
    const list = state.players.filter((p, i) => p.alive && (!ui.locals || ui.locals.includes(i)));
    const maze = state.room.type === 'maze';
    let off = 0;                                            // Wackelkontakt: 0 = Licht an, 1 = aus
    if (state.room.type === 'flicker') {
      const k = state.tick % FLICKER.period, blink = Math.floor(state.tick / 13) % 2 * 0.8;   // unter 3 Blitze je Sekunde, schont Lichtempfindliche
      off = k < FLICKER.light ? 0 : k < FLICKER.dark ? blink : k < FLICKER.back ? 1 : blink;
    }
    const sight = p => { const v = playerStats(p).vision; return maze ? (v ? MAZE.visionFog : MAZE.vision) : off ? Math.min(v || 999, FLICKER.vision) : v; };
    return list.some(sight) ? { list, sight, maze, off } : null;
  }
  function drawDarkness(state, { list, sight, maze, off }) {
    const d = view.dpr;
    if (mask.width !== canvas.width || mask.height !== canvas.height) { mask.width = canvas.width; mask.height = canvas.height; }
    mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.globalCompositeOperation = 'source-over';
    mctx.clearRect(0, 0, mask.width, mask.height);
    mctx.fillStyle = maze ? 'rgb(8,5,14)' : `rgba(8,5,14,${list.some(p => playerStats(p).vision) ? Math.max(0.86, off) : off * 0.98})`; mctx.fillRect(0, 0, mask.width, mask.height);
    mctx.globalCompositeOperation = 'destination-out';
    const lights = list.map(p => ({ x: p.x, y: p.y, v: sight(p) || 150, a: 1 }));
    if (maze) {
      lights.push({ ...doorPos(state.room.tiles), v: 34, a: 0.7 });
      for (const pk of state.pickups) if (AUTO_TAKE.includes(pk.kind) && pk.kind !== 'coin' && pk.kind !== 'key') lights.push({ x: pk.x, y: pk.y, v: 18, a: 0.8 });
    }
    for (const l of [...lights, ...fx.lights(state)]) {
      const sp = worldToScreen(l.x, l.y), rad = l.v * view.scale * d;
      const g = mctx.createRadialGradient(sp.x * d, sp.y * d, rad * 0.35, sp.x * d, sp.y * d, rad);
      g.addColorStop(0, `rgba(0,0,0,${l.a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      mctx.fillStyle = g; mctx.beginPath(); mctx.arc(sp.x * d, sp.y * d, rad, 0, 6.2832); mctx.fill();
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(mask, 0, 0); ctx.restore();
  }

  // Game Over wie im alten Zeichentrick: Kurz bleibt alles stehen, dann zieht sich ein schwarzer Kreis um die Figur zu, die zuletzt fiel,
  // hält einen Moment, zuckt noch einmal auf und schnappt zu. Die Zeiten passen zum Anfang der Game-Over-Musik (`over` in music.js):
  // vier fallende Posaunentöne, auf den fünften, langen (2,1 s) ist alles schwarz. left: Millisekunden bis zum Endbildschirm, ids: wer zuletzt stand
  function drawIris(state, left, ids) {
    const t = IRIS_MS - left, ps = state.players.filter(p => ids.includes(p.id)), at = ps.length ? ps : state.players;
    const mid = worldToScreen(at.reduce((a, p) => a + p.x, 0) / at.length, at.reduce((a, p) => a + p.y, 0) / at.length - 3);
    const small = 24 * view.scale, x = Math.max(small, Math.min(view.w - small, mid.x)), y = Math.max(small, Math.min(view.h - small, mid.y));
    const full = Math.hypot(Math.max(x, view.w - x), Math.max(y, view.h - y)), part = (a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
    const k = part(350, 1500), r = t < 1850 ? small + (full - small) * (1 - k) ** 2 * (1 + 2 * k) : small * (1 + 0.35 * Math.sin(Math.PI * part(1850, 2000))) * (1 - part(2000, 2150));
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.rect(0, 0, view.w, view.h);
    if (r > 0.5) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2, true); }
    ctx.fill();
  }

  // Wer zuletzt fiel, liegt in der Kreisblende auf dem Rücken, über dem Kopf drehen sich Sterne
  function drawKnocked(p) {
    const t = now();
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(-Math.PI / 2); drawHero(0, 0, p.char, PCOL[p.id % 4], 0, 0); ctx.restore();
    for (let i = 0; i < 3; i++) {
      const a = t / 260 + i * Math.PI * 2 / 3, x = p.x - 4 + Math.cos(a) * 9, y = p.y - 13 + Math.sin(a) * 2.6;
      ctx.fillStyle = '#ffe27a'; ctx.beginPath();
      for (let k = 0; k < 10; k++) { const r = k % 2 ? 1 : 2.4, b = k * Math.PI / 5 - Math.PI / 2; ctx.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r); }
      ctx.fill();
    }
  }

  // Endbildschirm nach Sieg oder Niederlage: Überschrift, Lauf in Zahlen, Tabelle je Spieler
  const STAT_ROWS = [
    ['Besiegte Gegner', q => q.kills, 1], ['Schaden', q => Math.round(q.dmg), 1], ['Schüsse', q => q.shots, 0], ['Treffer kassiert', q => q.hits, -1],
    ['Ausgeknockt', q => q.downs, -1], ['Münzen gesammelt', q => q.coins, 1], ['Verschlechterungen', q => q.arts, 1],
  ];
  function drawEnd(state, ui) {
    const won = state.status === 'won', t = now(), vw = view.w, vh = view.h;
    ctx.fillStyle = won ? 'rgba(18,14,34,.93)' : '#000'; ctx.fillRect(0, 0, vw, vh);
    if (won)                                                // Konfetti
      for (let i = 0; i < 70; i++) {
        const sp = 40 + (i * 37) % 60, x = ((i * 97.3) % 100) / 100 * vw + Math.sin(t / 700 + i) * 14, y = ((t / 1000) * sp + i * 53) % (vh + 20) - 10;
        ctx.save(); ctx.translate(x, y); ctx.rotate(t / 400 + i); ctx.globalAlpha = 0.55;
        ctx.fillStyle = [...PCOL, '#d08bff', '#ff5d73'][i % 6]; ctx.fillRect(-3, -2, 6, 4); ctx.restore();
      }
    const st = state.stats, list = state.players.map((p, i) => ({ p, q: st.players[i] })).filter(o => o.q);
    const n = Math.max(1, list.length), u = Math.max(9.5, Math.min(19 * view.big, vh / 29, vw / 27)), rowH = u * 1.55;
    const total = u * 27.5;                                 // von der Überschrift bis zur Unterkante des Knopfes
    let y = Math.max(u * 1.6, (vh - total) / 2 + u * 1.25);
    text(won ? 'Geschafft!' : 'Ausgeknockt!', vw / 2, y, u * 2.5, won ? '#f7d154' : '#ff5d73', 'center', 800);
    y += u * 2.2;
    const sub = won ? 'Alle Endgegner besiegt – die Wohnung ist sauber!' : `${themeName(state.room.theme)}, Ebene ${state.floor} · ${roomLabel(state.room, state)}`;
    text(sub, vw / 2, y, u * 0.95, '#ffffff', 'center');
    y += u * 1.6;
    const sec = Math.floor(st.ticks / 60), time = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    text(`Zeit ${time} · Räume ${st.rooms} · Endgegner ${st.bosses}/${FLOORS} · Gegner ${st.kills} · ${(DIFFS[state.diff] || DIFFS[0]).name}${state.couch ? ' · Ultra Couch Mode' : ''}`, vw / 2, y, u * 0.95, '#ffe9a8', 'center');
    y += u * 1.1;
    const labelW = u * 9.6, colW = Math.min(u * 6.5, (vw - 24 - labelW) / n), bw = labelW + colW * n, bx = (vw - bw) / 2;
    const headH = u * 3.4;
    ctx.fillStyle = 'rgba(255,255,255,.07)'; rr(bx - 8, y, bw + 16, headH + (STAT_ROWS.length + 1) * rowH + u * 0.5, 10); ctx.fill();
    list.forEach((o, i) => {
      const cx = bx + labelW + colW * (i + 0.5), k = u / 9;
      ctx.save(); ctx.translate(cx, y + headH * 0.56); ctx.scale(k, k); drawHero(0, 0, o.p.char, PCOL[o.p.id % 4], 0.4, t / 16); ctx.restore();
      if (ui.locals?.includes(o.p.id)) { ctx.fillStyle = '#fff'; rr(cx - colW * 0.3, y + headH - 2, colW * 0.6, 2, 1); ctx.fill(); }   // das bin ich
    });
    y += headH + rowH * 0.6;
    const rows = [...STAT_ROWS, ['Verbesserungen', (q, p) => p.upgrades.length, 1]];
    rows.forEach(([label, get, better], r) => {
      const vals = list.map(o => get(o.q, o.p)), best = better > 0 ? Math.max(...vals) : Math.min(...vals);
      if (r % 2) { ctx.fillStyle = 'rgba(255,255,255,.045)'; ctx.fillRect(bx - 8, y - rowH / 2, bw + 16, rowH); }
      text(label, bx, y, u * 0.95, 'rgba(255,255,255,.85)', 'left', 500);
      // zu mehreren: der beste Wert je Zeile in Gold
      vals.forEach((v, i) => text(String(v), bx + labelW + colW * (i + 0.5), y, u, n > 1 && better && v === best && vals.some(w => w !== best) ? '#f7d154' : '#fff', 'center', 700));
      y += rowH;
    });
    drawEndButton(ui.over || { ready: true }, ui.touch.enabled, vw / 2, Math.min(vh - u * 1.7, y + u * 3.3), u, t);
  }

  // Wie es nach dem Ende weitergeht: großer grüner Knopf (angenommen wird ein Tippen überall). Solange die Eingabe
  // noch gesperrt ist, bleibt er blass. Wer auf den Host wartet, hat nichts zu drücken und bekommt nur den Hinweis.
  function drawEndButton(over, touch, x, y, u, t) {
    if (over.wait) return text(over.wait, x, y, u * 1.1, '#ffe9a8', 'center', 700);
    const pulse = over.ready ? 0.5 + 0.5 * Math.sin(t / 260) : 0, w = u * 19, h = u * 2.9;
    ctx.save();
    ctx.globalAlpha = over.ready ? 1 : 0.35;
    if (over.ready) {                                       // Schein, der sich langsam öffnet
      const g = u * (0.2 + 0.35 * pulse);
      ctx.fillStyle = `rgba(90,220,110,${0.42 - 0.2 * pulse})`; rr(x - w / 2 - g, y - h / 2 - g, w + g * 2, h + g * 2, u * 0.8 + g); ctx.fill();
    }
    ctx.fillStyle = '#1f8a3b'; rr(x - w / 2, y - h / 2, w, h, u * 0.8); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, u * 0.14); ctx.stroke();
    text('Zurück zum Hauptmenü', x, y - u * 0.45, u * 1.4, '#fff', 'center', 800);
    text(touch ? 'Hier tippen' : 'Enter · Klick · (A)', x, y + u * 0.8, u * 0.85, '#fff', 'center', 600);
    ctx.restore();
  }

  // Countdown am Raumanfang: große „2“, „1“, danach kurz „Los geht's!“
  let lastCount = 0, losAt = -1e9;
  function drawCountdown(state, ui) {
    const c = state.room.count || 0;
    if (c <= 0 && lastCount > 0) losAt = now();
    lastCount = c;
    const age = now() - losAt;
    if (ui.ready || (c <= 0 && age > 900)) return;
    const label = c > 0 ? String(Math.ceil(c / COUNTDOWN.step)) : 'Los geht\'s!';
    const part = c > 0 ? 1 - ((c - 1) % COUNTDOWN.step) / COUNTDOWN.step : age / 900;   // 0 → 1 je Zahl
    const u = Math.min(view.w, view.h), size = (c > 0 ? u * 0.26 : u * 0.12) * (1.25 - Math.min(1, part * 3) * 0.25);
    ctx.save(); ctx.globalAlpha = c > 0 ? 1 : Math.max(0, 1 - Math.max(0, age - 500) / 400);
    ctx.font = `900 ${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = size * 0.12; ctx.strokeStyle = 'rgba(22,18,28,.9)'; ctx.lineJoin = 'round';
    const cy = view.h * 0.28;   // über der Mitte, wo die Figuren stehen
    ctx.strokeText(label, view.w / 2, cy); ctx.fillStyle = c > 0 ? '#ffe9a8' : '#9be564'; ctx.fillText(label, view.w / 2, cy);
    ctx.restore();
    if (c > 0 && SPECIALS.includes(state.room.type)) roomCard(state.room.type, cy + size * 0.62);
  }
  // Spezialraum: Name und Erklärung aus dem Lexikon in einem Kasten, oben mittig bei y
  function roomCard(type, y, w = Math.min(view.w - 24, 520 * view.big), x = (view.w - w) / 2) {
    const u = Math.max(12, Math.min(17 * view.big, view.w / 28, view.h / 24)), [name, desc] = ROOM_TEXT[type], lines = wrap(desc, w - u * 2, u * 0.9);
    const h = u * 2.6 + lines.length * u * 1.2;
    ctx.fillStyle = 'rgba(22,18,28,.9)'; rr(x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = '#d08bff'; ctx.lineWidth = 1.5; ctx.stroke();
    text('Spezialraum: ' + name, view.w / 2, y + u * 1.1, u * 1.1, '#d9a8ff', 'center', 800);
    lines.forEach((l, k) => text(l, view.w / 2, y + u * 2.4 + k * u * 1.2, u * 0.9, '#fff', 'center', 600));
    return h;
  }
  function draw(state, ui) {
    if (previews.size && state.room.type !== 'shop') { previews.clear(); previewPainter.forgetGrounds(); }   // Laden verlassen: Vorschauen samt Böden weg
    updateCamera(state, ui);
    const d = view.dpr;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = backdrop(); ctx.fillRect(0, 0, view.w, view.h);
    const sx = shake > 0 ? (Math.random() - 0.5) * shake * 0.5 : 0, sy = shake > 0 ? (Math.random() - 0.5) * shake * 0.5 : 0;
    if (shake > 0) shake -= 0.6;
    ctx.setTransform(d * view.scale, 0, 0, d * view.scale, (-view.camX * view.scale + sx) * d, (-view.camY * view.scale + sy) * d);
    drawWorld(state, ui, () => scanlines(ctx, CELL * view.scale * d, -(((view.camY / CELL) % 1 + 1) % 1) * CELL * view.scale * d));
    ctx.setTransform(d, 0, 0, d, 0, 0);
    if (!view.portrait) { ctx.fillStyle = backdrop(); ctx.fillRect(0, 0, view.w, view.top); ctx.fillRect(0, view.h - view.bot, view.w, view.bot); }   // Streifen der Leisten
    snap(retro.on);
    drawHud(state, ui);
    if (!ui.ready) drawTooltips(state, ui);                   // über der Anzeige, sonst ist er im Querformat verdeckt
    if (ui.ready) drawReady(state, ui); else drawTouch(ui, state);
    drawCountdown(state, ui);
    if (state.status === 'gameover' && ui.over?.iris > 0) drawIris(state, ui.over.iris, ui.over.at);
    else if (state.status !== 'playing') drawEnd(state, ui);
    snap(false);
  }
  // C64-Modus: Der Raum entsteht in Ebenen aus groben Punkten. Das Raster klebt am Boden, nicht am Bildschirm.
  function startLayers() {
    const cell = CELL * view.scale * view.dpr, gx = Math.floor(view.camX / CELL), gy = Math.floor(view.camY / CELL);
    layers.start({ cell, gx, gy, ox: (gx - view.camX / CELL) * cell, oy: (gy - view.camY / CELL) * cell });
  }
  // Der Raum mit allem darin, in Welt-Einheiten (die Umrechnung ist schon eingestellt)
  // lines: malt im C64-Modus die Röhrenzeilen, unter aller Schrift
  function drawWorld(state, ui, lines) {
    drawTiles(state);
    for (const pr of state.props) drawProp(pr, state.tick);
    if (retro.on) { startLayers(); layers.take({ mixing: 0.3, boost: 0.4 }); }   // Boden und Möbel: ruhig, mit Punktraster
    drawPuddles(state);
    for (const hz of state.hazards) drawHazard(hz, state.room.theme);
    metal = coinOf(state.floor).col; shiny = !!coinOf(state.floor).shine;
    for (const pk of state.pickups) drawPickup(pk, state.tick, state.players[0]);
    for (const e of state.enemies) { drawEnemy(e, state.tick, state.room); drawEnemyStatus(e, state.tick); }
    for (const p of state.players) drawPlayer(p, state.tick);
    if (state.status === 'gameover' && ui.over?.iris > 0) for (const p of state.players) if (ui.over.at.includes(p.id)) drawKnocked(p);
    drawBullets(state);
    fx.over(state);
    drawParticles();
    const dark = darkness(state, ui);
    if (!dark && mask.width && state.room.type !== 'flicker' && state.room.type !== 'maze') mask.width = mask.height = 0;   // nicht mehr dunkel: Speicher zurück (beim Wackelkontakt nicht, dort geht das Licht dauernd an und aus)
    if (retro.on) layers.take({ sprite: 1, boost: 1 });      // alles, was sich bewegt: satte Farben und schwarzer Umriss
    if (dark) drawDarkness(state, dark);
    if (retro.on) {
      if (dark) layers.take({ sprite: 1 });
      layers.show(); if (lines) lines();
      snap(true); for (const fn of late) fn(); snap(false);  // Schrift im Raum bleibt scharf
      late = [];
    }
    drawAims(state, ui);
  }
  // Am Gamepad und beim Zielen mit dem Daumen gibt es keinen Mauszeiger: Das gewählte Fadenkreuz schwebt vor der Figur
  function drawAims(state, ui) {
    const img = ui && ui.aimImage, r = ui && ui.touch && ui.touch.right, thumb = r && Math.hypot(r.x - r.ox, r.y - r.oy) >= 12;
    if (!img || !img.naturalWidth) return;
    (ui.devices || []).forEach((d, i) => { if (d && (d.type === 'pad' || (d.type === 'touch' && thumb))) drawAim(state.players[i], img); });
  }
  function drawAim(p, img) {
    if (p && p.alive) ctx.drawImage(img, p.x + Math.cos(p.aim) * 62 - 10, p.y + Math.sin(p.aim) * 62 - 10, 20, 20);
  }

  // Auswahl. main.js gibt vor, was zu sehen ist:
  //   ui.cards[4]:  null (frei) oder { char, label, me, tag, host, editable, drop, out, clash, dev } (dev; clash: Figur schon in Benutzung steht auch in den getroffenen Flächen)
  //   ui.extra:     Spieler, die nicht mitspielen: in der Warteschlange oder herausgenommen (out), in derselben Form
  //   ui.progress:  { sec, max } Wartebalken beim Verbinden oder Einsteigen (null: keiner)
  //   ui.buttons:   [{ id, label, primary, big, color }] (primary pulsiert, color färbt, big: eigene breite Reihe unter den anderen)   ui.status, ui.hint, ui.freeHint, ui.subtitle: Texte
  // Linke/rechte Hälfte einer eigenen Karte wechselt die Figur. lobbyHit(x, y) liefert die getroffene Fläche.
  // Großes Browserfenster: alles mit lobbyZ vergrößert (view.big, höchstens 1,75-fach), übriger Platz oben und unten gleich verteilt.
  // lobbyHits stehen in den unvergrößerten Maßen; lobbyHit und lobbySpot rechnen um.
  let lobbyHits = [], lobbyZ = 1, lobbyH = 0;   // lobbyH: Höhe des Inhalts im letzten Bild, zum Mitteln
  const BIG_H = 58;   // Höhe des großen Start-Knopfs im Hauptmenü
  const lobbySpot = type => { const h = lobbyHits.find(h => h.type === type); return h && { x: (h.x + h.w / 2) * lobbyZ + safe.l, y: (h.y + h.h / 2) * lobbyZ + safe.t }; };   // Mitte eines Knopfes
  const lobbyHit = (x, y) => { x = (x - safe.l) / lobbyZ; y = (y - safe.t) / lobbyZ; return lobbyHits.find(h => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) || null; };

  function padIcon(x, y, k) {
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.fillStyle = '#fff'; rr(-10, -6, 20, 11, 5.5); ctx.fill(); circle(-7, 3.5, 3.6); ctx.fill(); circle(7, 3.5, 3.6); ctx.fill();
    ctx.fillStyle = '#16121c'; ctx.fillRect(-7.6, -1.9, 5.4, 1.8); ctx.fillRect(-5.8, -3.7, 1.8, 5.4);
    for (const [a, b] of [[5, -3], [5, 1], [3, -1], [7, -1]]) { circle(a, b, 1); ctx.fill(); }
    ctx.restore();
  }

  // Plus an einem Herausgenommenen: stellt ihn wieder hinten an
  function plus(x, y, dev) {
    ctx.fillStyle = '#9be564'; circle(x, y, 12); ctx.fill();
    ctx.strokeStyle = '#16121c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.moveTo(x, y - 6); ctx.lineTo(x, y + 6); ctx.stroke();
    lobbyHits.push({ x: x - 19, y: y - 19, w: 37, h: 38, type: 'back', dev });
  }

  function pill(label, x, y, size, bg, fg, align) {
    ctx.font = `800 ${size}px ${FONT}`;
    const tw = ctx.measureText(label).width + size * 1.1, px = align === 'right' ? x - tw : x;
    ctx.fillStyle = bg; rr(px, y, tw, size * 1.6, size * 0.8); ctx.fill();
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, px + tw / 2, y + size * 0.85);
  }

  // Wartebalken: füllt sich in max Sekunden, ein heller Schimmer läuft durch, damit man sieht, dass noch etwas passiert
  function waitBar(p, cx, y, bw, s, t) {
    const x = cx - bw / 2, bh = Math.max(10, s * 0.8), k = Math.min(1, p.sec / p.max);
    ctx.fillStyle = 'rgba(255,255,255,.1)'; rr(x, y, bw, bh, bh / 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,233,168,.5)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.save(); rr(x, y, bw, bh, bh / 2); ctx.clip();
    ctx.fillStyle = '#ffd65a'; ctx.fillRect(x, y, Math.max(bh, bw * k), bh);
    const sx = x + ((t / 1400) % 1) * (bw + 80) - 80, g = ctx.createLinearGradient(sx, 0, sx + 80, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(sx, y, 80, bh);
    ctx.restore();
    text(`${k < 1 ? `Das kann bis zu ${p.max} Sekunden dauern` : 'Dauert länger als üblich, wir versuchen es weiter'} · ${Math.floor(p.sec)} s`, cx, y + bh + s * 1.1, s * 0.85, '#ffe9a8', 'center', 600);
  }

  function drawLobby(ui) {
    const z = lobbyZ = view.big, d = view.dpr, dz = d * z, w = (view.w - safe.l - safe.r) / z, h = (view.h - safe.t - safe.b) / z, t = now(), cx = w / 2;
    lobbyHits = [];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = backdrop(); ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (retro.on) scanlines(ctx, 4 * d);                    // Röhrenzeilen nur im Hintergrund, über der Schrift stören sie
    ctx.setTransform(dz, 0, 0, dz, safe.l * d, safe.t * d);  // alles im freien Bereich, nichts unter der Kamera-Aussparung
    snap(retro.on);
    const u = Math.min(w / 7, h / 8, 72), s = Math.max(11, Math.min(15, w / 26));
    const oy = Math.max(0, Math.round((h - lobbyH) / 2));   // übrige Höhe: oben und unten gleich viel
    // Titel: nie unter die Knöpfe oben rechts (hochkant eine Spalte, quer zwei, bei wenig Höhe alle vier in einer Reihe); zu breit wird er kleiner
    const tight = view.portrait && view.h < 640;             // kleines Handy hochkant: alle Knöpfe samt C64 in einer Reihe ganz oben, der Titel darunter
    let ts = retro.on ? u * 0.85 : u;
    ctx.font = `800 ${ts}px ${FONT}`;
    ts *= Math.min(1, (w - 2 * ((tight ? 0 : FS_PAD * (view.portrait ? 1 : view.h <= 560 ? 4 : 2)) + 14) / z) / ctx.measureText('CouchFight').width);
    const under = tight ? FS_PAD + 4 : 0;
    text('CouchFight', cx, oy + under + u * 0.85, ts, '#ff8a5b', 'center', 800);
    let top = under + u * 1.6;
    if (h > 560 && !tight) {
      for (const l of wrap(ui.subtitle, Math.min(w - (view.portrait ? 2 * (FS_PAD + 12) / z : 32), 560), s)) { text(l, cx, oy + top, s, '#e6e0ee', 'center', 500); top += s * 1.35; }
      top += s * 0.6;
    }
    view.c64Y = view.portrait && !tight ? Math.round((oy + top - s * 0.4) * z + safe.t) : null;   // Platz für den Knopf „C64 Modus“ (HTML); quer liegt er oben links
    if (view.portrait && !tight) top = Math.max(top + 52, (FS_PAD * 4 + 6) / z - oy);   // die Karten beginnen unter der Knopfspalte
    const statusLines = ui.status ? wrap(ui.status, Math.min(w - 28, 620), s, 700) : [];
    const hintLines = [...[].concat(ui.conn || []).flatMap(l => wrap(l, w - 24, s * 0.85)), ...(ui.hint ? wrap(ui.hint, w - 24, s * 0.85) : [])];   // conn: direkt oder über den Server (mit ?netinfo=1 mehrere Zeilen)
    const nc = ui.solo ? 1 : 4, cols = ui.solo ? 1 : view.portrait ? 2 : 4, rows = nc / cols, gap = 8, bh = 44;   // solo: nur der eigene Spieler, größer
    // Fadenkreuz und Schwierigkeit: untereinander, bei wenig Höhe nebeneinander
    const ah = 50, side = !!ui.diff && h < 560 && w >= 640, aimW = 116 + 3 * Math.min(60, (w - 24 - 116 - 24) / 3) + 24;
    const info = ui.diff ? wrap(`${DIFFS[ui.diff.at].name}${ui.diff.host ? ' (bestimmt der Host)' : ''}: ${DIFFS[ui.diff.at].info}.${ui.diff.couch ? ` Ultra Couch Mode: ${COUCH.info}.` : ''}`, Math.min(w - 24, 640), s * 0.85) : [];
    const extra = ui.extra || [], low = h < 430, eh = low ? 28 : 38, extraH = extra.length ? (low ? 0 : s * 1.5) + eh + 8 : 0;   // wer nicht mitspielt: eine Zeile unter den Karten, bei wenig Höhe neben ihrer Überschrift
    const aimTop = side ? s * 1.7 : 0;                        // nebeneinander: auf Höhe der Stufen, über denen „Schwierigkeit“ steht
    if (low && extra.length || tight && !ui.solo && h < 600) info.length = hintLines.length = 0;
    const footer = ah + aimTop + 8 + (ui.diff ? (side ? 0 : 36 + s * 1.7 + 4) + info.length * s * 1.1 + 6 : 0) + statusLines.length * s * 1.3 + (ui.progress ? s * 3.2 : 0) + bh + (h >= 430 && ui.buttons.some(b => b.big) && ui.buttons.length > 1 ? BIG_H + 10 : 0) + hintLines.length * s * 1.1 + 38 + extraH;
    const cw = Math.min((w - 16 - (cols - 1) * gap) / cols, ui.solo ? 340 : 250);
    const ch = Math.max(tight ? 76 : 90, Math.min((h - top - footer - (rows - 1) * gap) / rows, ui.solo ? (view.portrait ? 330 : 270) : 220));
    const gx = (w - (cols * cw + (cols - 1) * gap)) / 2;
    top += oy;
    let firstFree = true, heroes = [], heroCell = 1;
    for (let i = 0; i < nc; i++) {
      const x = gx + (i % cols) * (cw + gap), y = top + Math.floor(i / cols) * (ch + gap), card = ui.cards[i];
      ctx.fillStyle = retro.on ? '#2e2c9b' : card ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.035)'; rr(x, y, cw, ch, 12); ctx.fill();
      if (!card) {
        text('frei', x + cw / 2, y + ch * 0.42, s * 1.1, retro.on ? '#b2b2b2' : 'rgba(255,255,255,.35)', 'center', 600);
        if (firstFree && ui.freeHint) text(ui.freeHint, x + cw / 2, y + ch * 0.42 + s * 1.6, s * 0.85, 'rgba(255,233,168,.8)', 'center', 500);
        firstFree = false;
        lobbyHits.push({ x, y, w: cw, h: ch, type: 'free' });
        continue;
      }
      ctx.strokeStyle = PCOL[i]; ctx.lineWidth = card.me === false ? 1.2 : 2.5; ctx.stroke();
      const c = CHARACTERS[card.char] || CHARACTERS.polster, k = Math.min(ch / 50, cw / 44, ui.solo ? 6 : 4), flat = ui.solo && ch < 150;   // flat (Handy quer, allein): Figur links, Text rechts daneben
      const hy = y + ch * (flat ? 0.46 : 0.3), hx = x + cw * (flat ? 0.24 : 0.5), tx = x + cw * (flat ? 0.61 : 0.5), tw = flat ? cw * 0.58 : cw - 14;
      ctx.save(); ctx.translate(hx, hy); ctx.scale(k, k); if (card.clash) ctx.globalAlpha = 0.4;
      drawHero(0, 0, card.char, PCOL[i], -0.4 + Math.sin(t / 900 + i) * 0.7, t / 16, { moving: true });
      ctx.restore();
      if (retro.on) { const bx = Math.min(16 * k, cw / 2 - 30); heroes.push([(hx - bx) * dz + safe.l * d, (y + 4) * dz + safe.t * d, bx * 2 * dz, (ch * 0.56 - s - 6) * dz]); heroCell = CELL * k * dz; }
      let ay = hy;
      if (card.pad) {                                       // oben links: Tasten des Gamepads neu belegen
        const by = y + 6 + (card.host ? s * 1.5 : 0), wide = cw >= 190 && ch >= 140, bw = wide ? s * 5.4 : 32, bh = Math.min(26, ch * 0.26);
        ctx.fillStyle = 'rgba(91,192,255,.2)'; rr(x + 6, by, bw, bh, 7); ctx.fill(); ctx.strokeStyle = '#5bc0ff'; ctx.lineWidth = 1.2; ctx.stroke();
        padIcon(x + 22, by + bh / 2, Math.min(1, bh / 22));
        if (wide) text('Tasten', x + 36, by + bh / 2, s * 0.78, '#fff', 'left', 700);
        lobbyHits.push({ x: x + 2, y: by - 4, w: bw + 8, h: bh + 8, type: 'keys', dev: card.dev });   // vor den Kartenhälften, die darunter liegen
        ay = Math.max(hy, by + bh + s);
      }
      const wide = cw >= 190 && ch >= 150, foot = card.drop && wide ? s * 2 : 0, small = card.drop && !wide ? 50 : 0;
      if (card.drop) {                                      // unten rechts: diesen Spieler herausnehmen. Vor den Kartenhälften, die darunter liegen
        const bw = wide ? s * 10.4 : 46, bh = wide ? s * 1.6 : 22, bx = x + cw - bw - 6, by = y + ch - bh - 6;
        ctx.fillStyle = 'rgba(255,77,94,.2)'; rr(bx, by, bw, bh, 7); ctx.fill(); ctx.strokeStyle = '#ff4d5e'; ctx.lineWidth = 1.2; ctx.stroke();
        text(wide ? 'Aus dem Spiel nehmen' : 'Raus', bx + bw / 2, by + bh / 2, wide ? s * 0.78 : 11, '#fff', 'center', 700);
        lobbyHits.push({ x: bx - 6, y: by - 8, w: bw + 12, h: bh + 14, type: 'drop', dev: card.dev });
      }
      if (card.me) ay = Math.max(ay, y + s * 2.7);           // nicht unter dem Schild „DU“
      if (card.editable) {
        const as = s * (ui.solo ? 3.4 : 2.6), ax = ui.solo ? 20 : 15;
        text('‹', x + ax, ay, as, 'rgba(255,255,255,.85)', 'center', 700);
        text('›', x + cw - ax, ay, as, 'rgba(255,255,255,.85)', 'center', 700);
        lobbyHits.push({ x, y, w: cw / 2, h: ch, type: 'char', dev: card.dev, dir: -1 }, { x: x + cw / 2, y, w: cw / 2, h: ch, type: 'char', dev: card.dev, dir: 1 });
      }
      if (card.host) pill('♛ HOST', x + 6, y + 6, s * 0.72, '#f7d154', '#16121c', 'left');   // der Host startet das Spiel
      else if (card.ready !== undefined) pill(card.ready ? '✓ BEREIT' : 'NICHT BEREIT', x + 6, y + 6, s * 0.72, card.ready ? '#9be564' : 'rgba(255,255,255,.25)', card.ready ? '#16121c' : '#fff', 'left');
      if (card.me) pill(card.tag || 'DU', x + cw - 6, y + 6, s * 0.72, '#fff', '#16121c', 'right');
      const big = ui.solo && view.portrait, ns = s * (big ? 1.45 : 1.2);   // hochkant allein: Name und Text größer, die Karte hat Platz
      let ty = y + ch * (flat ? 0.24 : 0.56);
      text(c.name, tx, ty, ns, '#fff', 'center', 800); ty += ns * 1.12;
      // Beschreibung: lieber kleiner als abgeschnitten (quer mit vier Karten ist wenig Platz)
      const room = y + ch - s * 1.1 - foot - (small ? 12 : 0) - ty;
      let ds = s * (big ? 1 : flat ? 0.9 : 0.8), lines = wrap(c.desc, tw, ds);
      while (ds > s * 0.62 && lines.length * ds * 1.25 > room) { ds *= 0.92; lines = wrap(c.desc, tw, ds); }
      const end = y + ch - s * 1.1 - foot - (small ? 12 : 0);
      if (ty + (Math.min(3, lines.length) - 1) * ds * 1.25 > end) lines = [];   // passt nicht: lieber keine als eine halbe
      for (const l of lines.slice(0, 3)) {
        text(l, tx, ty, ds, '#d8d0e4', 'center', 500); ty += ds * 1.25;
      }
      if (card.clash) text('Schon in Benutzung', x + (cw - small) / 2, y + ch - s * 0.8 - foot, s * 0.8, '#ff4d5e', 'center', 800);
      else if (card.label && ty < y + ch - s * 0.9 - foot) text(card.label, flat ? tx : x + (cw - small) / 2, y + ch - s * 0.8 - foot, s * 0.72, PCOL[i], 'center', 600);
    }
    filter(ctx, heroCell, { boost: 1, boxes: heroes });      // nur im C64-Modus gefüllt
    let by = top + rows * ch + (rows - 1) * gap + 12;
    if (extra.length) {                                     // rot markiert: Sie kommen nicht mit ins Spiel
      const shown = extra.slice(0, low ? 3 : 4), more = extra.length - shown.length, headW = low ? Math.min(330, w * 0.4) : 0;
      const ew = Math.min(210, (w - 16 - headW - (shown.length - 1) * gap) / shown.length), all = headW + shown.length * ew + (shown.length - 1) * gap;
      text(`${extra.some(o => !o.out) ? 'Zu viele Spieler – höchstens 4. ' : ''}Nicht dabei${more ? ` (und ${more} weitere)` : ''}:`, low ? cx - all / 2 + headW / 2 : cx, low ? by + eh / 2 : by + s * 0.5, s * (low ? 0.82 : 0.95), '#ff4d5e', 'center', 800);
      shown.forEach((o, i) => {
        const x = cx - all / 2 + headW + i * (ew + gap), y = low ? by : by + s * 1.5, wide = ew > 150;
        ctx.fillStyle = 'rgba(255,77,94,.14)'; rr(x, y, ew, eh, 9); ctx.fill(); ctx.strokeStyle = '#ff4d5e'; ctx.lineWidth = o.me ? 2 : 1; ctx.stroke();
        ctx.save(); ctx.clip(); ctx.globalAlpha = 0.5; ctx.translate(x + 21, y + eh / 2 + 1); ctx.scale(eh / 34, eh / 34); drawHero(0, 0, o.char, '#8a8494', 0.4, 0, {}); ctx.restore();
        const name = CHARACTERS[o.char].name;
        text(name, x + 42, y + eh * 0.33, Math.min(s * 0.85, (ew - (o.out && o.me ? 74 : 44)) / name.length * 1.9), '#fff', 'left', 700);
        text(o.out ? (wide ? 'herausgenommen' : 'raus') : wide ? `${o.label} · wartet` : 'wartet', x + 42, y + eh * 0.7, s * (wide ? 0.68 : 0.75), '#ff8a94', 'left', 600);
        if (o.out && o.me) plus(x + ew - 18, y + eh / 2, o.dev);
      });
      by += extraH;
    }
    view.couch = null;
    const g = 8, diffW = side ? w - 24 - aimW - 20 : w - 24, dn = DIFFS.length, dw = Math.min(side ? 110 : 120, (diffW - (dn - 1) * g) / dn), dAll = dn * dw + (dn - 1) * g;
    const left = Math.round(side ? cx - (aimW + 20 + dAll) / 2 : cx - aimW / 2), head = s * 0.9;
    if (ui.aims) {                                          // vor und zurück wie bei den Charakteren; rechts daneben der Ultra Couch Mode (HTML)
      const y = by + aimTop, img = ui.aims.image;
      ctx.fillStyle = 'rgba(255,255,255,.08)'; rr(left, y, 116, ah, 10); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 1; ctx.stroke();
      text('‹', left + 14, y + ah / 2 - 2, s * 2.2, 'rgba(255,255,255,.7)', 'center', 700);
      text('›', left + 102, y + ah / 2 - 2, s * 2.2, 'rgba(255,255,255,.7)', 'center', 700);
      if (img && img.complete && img.naturalWidth) ctx.drawImage(img, left + 38, y + ah / 2 - 20, 40, 40);
      lobbyHits.push({ x: left, y, w: 48, h: ah, type: 'aim', dir: -1 }, { x: left + 48, y, w: 68, h: ah, type: 'aim', dir: 1 });
      if (ui.diff) view.couch = { x: (left + 116 + g) * z + safe.l, y: Math.round(y * z + safe.t), w: Math.round(aimW - 116 - g), h: ah, z };   // w, h unvergrößert: der Knopf wird mit z skaliert
    }
    if (!side) by += ah + 8;
    if (ui.diff) {
      const dx = side ? left + aimW + 20 : cx - dAll / 2, bhh = side ? ah : 36, y = by + s * 1.7;
      text('Schwierigkeit', dx + dAll / 2, by + s * 0.5, head, '#e6e0ee', 'center', 600);
      DIFFS.forEach((d, i) => {
        const x = dx + i * (dw + g), on = i === ui.diff.at;
        ctx.globalAlpha = on || ui.diff.editable ? 1 : 0.4;
        ctx.fillStyle = on ? DIFF_COL[i] : 'rgba(255,255,255,.07)'; rr(x, y, dw, bhh, 10); ctx.fill();
        if (!on) { ctx.strokeStyle = DIFF_COL[i]; ctx.lineWidth = 1.5; ctx.stroke(); }
        ctx.font = `800 ${Math.min(s, (dw - 8) / 5.4)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = on ? '#16121c' : '#fff'; ctx.fillText(d.name, x + dw / 2, y + bhh / 2 + 1);
        ctx.globalAlpha = 1;
        if (ui.diff.editable) lobbyHits.push({ x, y, w: dw, h: bhh, type: 'diff', i });
      });
      by = y + bhh + 4;
      for (const l of info) { text(l, cx, by + s * 0.6, s * 0.85, '#d8d0e4', 'center', 500); by += s * 1.1; }
      by += 6;
    }
    for (const l of statusLines) { text(l, cx, by + s * 0.6, s, '#ffe9a8', 'center', 700); by += s * 1.3; }
    if (statusLines.length) by += 4;
    if (ui.progress) { waitBar(ui.progress, cx, by, Math.min(w - 48, 420), s, t); by += s * 3.2; }
    // big (Starten im Hauptmenü): eigene Reihe unten in der Mitte, breiter und höher; die anderen in einer Reihe darüber
    // wenig Höhe (Handy quer): alle in einer Reihe, der große in der Mitte und etwas breiter
    const stack = h >= 430, small = ui.buttons.filter(b => !b.big), bigs = ui.buttons.filter(b => b.big);
    if (!stack && bigs.length && small.length) {
      const row = [small[0], ...bigs, ...small.slice(1)], k = row.map(b => b.big ? 1.4 : 1), sum = k.reduce((a, v) => a + v, 0);
      const unit = Math.min(200, (w - 24 - (row.length - 1) * 10) / sum);
      let x = cx - (sum * unit + (row.length - 1) * 10) / 2;
      small.length = 0; bigs.length = 0;
      row.forEach((b, i) => { (i === 0 ? small : bigs).push(Object.assign({}, b, { at: x, ww: unit * k[i] })); x += unit * k[i] + 10; });
    }
    const n = small.length || bigs.length, bgap = 10, bw = Math.min(230, (w - 24 - (n - 1) * bgap) / Math.max(1, n));
    let bx = cx - (n * bw + (n - 1) * bgap) / 2;
    let place = small.length ? small.map(b => { const p = { b, x: bx, y: by, w: bw, h: bh }; bx += bw + bgap; return p; }) : [];
    const bigW = Math.min(w - 24, Math.max(2 * bw + bgap, 300));
    if (bigs.some(b => b.at !== undefined)) place = [...small, ...bigs].map(b => ({ b, x: b.at, y: by, w: b.ww, h: bh }));
    else if (bigs.length) { const y = small.length ? by + bh + 10 : by, hh = small.length ? BIG_H : bh; bigs.forEach(b => place.push({ b, x: cx - bigW / 2, y, w: bigW, h: hh })); }
    const lastY = place.length ? Math.max(...place.map(p => p.y + p.h)) : by;   // ohne Knöpfe: dort, wo sie stünden
    for (const { b, x: px, y: py, w: pw, h: ph } of place) {
      bx = px; const by = py, bw = pw, bh = ph;
      ctx.globalAlpha = b.off ? 0.35 : b.primary ? 0.94 + Math.sin(t / 300) * 0.06 : 1;   // off: grau, nicht anklickbar
      const fill = b.color || (b.primary ? '#ff8a5b' : '');
      ctx.fillStyle = fill || 'rgba(255,255,255,.14)'; rr(bx, by, bw, bh, 12); ctx.fill();
      if (!fill) { ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; ctx.stroke(); }
      const lines = b.label.split('\n'), fs = Math.min(s * (b.big && bh > 50 ? 1.5 : 1.15), bw / (Math.max(...lines.map(l => l.length)) * 0.6), bh * 0.8 / lines.length);   // \n: zweite Zeile kleiner
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = fill ? '#16121c' : '#fff';
      lines.forEach((l, i) => {
        const f = i ? fs * 0.75 : fs, dy = lines.length > 1 ? (i ? fs * 0.55 : -fs * 0.4) : 0;
        ctx.font = `${i ? 700 : 800} ${f}px ${FONT}`; ctx.fillText(l, bx + bw / 2, by + bh / 2 + 1 + dy);
      });
      ctx.globalAlpha = 1;
      if (!b.off) lobbyHits.push({ x: bx, y: by, w: bw, h: bh, type: b.id });
    }
    hintLines.forEach((l, i) => text(l, cx, lastY + s * 1.2 + i * s * 1.1, s * 0.85, 'rgba(255,255,255,.65)', 'center', 500));
    lobbyH = lastY + (hintLines.length ? s * 0.7 + hintLines.length * s * 1.1 : 0) + 12 - oy;
    snap(false);
  }

  // ------------------------------------------------------------ Szenen fürs Lexikon
  // v: { scene: { s, cam, labels, badge }, fx: eigene Partikel der Szene }. Liefert die Leinwand mit dem fertigen Bild.
  function sceneEvents(v, events) {
    particles = v.fx; onEvents(events); v.fx = particles; bubbles = []; banners = []; shake = 0;
  }
  function drawScene(v, pw, ph, at) {
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    const { s, cam, labels, meters, badge } = v.scene;
    backdrop();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#16121c'; ctx.fillRect(0, 0, pw, ph);
    if (badge) { drawBadge(badge, pw, ph, at / 16); if (retro.on) filter(ctx, Math.max(1, ph / 90), { mixing: 0.55, boost: 1 }); return canvas; }
    view.dpr = 1; view.w = pw; view.h = ph; view.scale = pw / cam.w; view.camX = cam.x; view.camY = cam.y;
    ctx.setTransform(view.scale, 0, 0, view.scale, -cam.x * view.scale, -cam.y * view.scale);
    particles = v.fx;
    drawWorld(s, {});
    v.fx = particles;
    ctx.setTransform(view.scale, 0, 0, view.scale, -cam.x * view.scale, -cam.y * view.scale);
    for (const m of meters || []) {                         // Ladebalken des Sprints unter der Figur
      ctx.fillStyle = 'rgba(0,0,0,.6)'; rr(m.x - 8, m.y - 1.5, 16, 3, 1.5); ctx.fill();
      if (m.k > 0.08) { ctx.fillStyle = m.k >= 0.97 ? '#9be564' : '#f7d154'; rr(m.x - 7.5, m.y - 1, 15 * Math.min(1, m.k), 2, 1); ctx.fill(); }
    }
    for (const l of labels || []) text(l.text, l.x, l.y, 8, '#fff', 'center', 700);
    return canvas;
  }
  const finds = {
    redheart: (x, y, s) => heart(x, y, s, '#ff5d73', '#7d1f33'), goldheart: (x, y, s) => heart(x, y, s, '#ffc928', '#8a5a00'), blueheart: blueHeart, totem,
    coins: (x, y, s) => COINS.forEach((c, i) => coin(x + (i % 2 ? 1 : -1) * s * 0.5, y + (i < 2 ? -1 : 1) * s * 0.5, s * 0.48, c.col)),   // je Sorte eine
  };
  // Verbesserung, Verschlechterung oder Fundstück, wie sie am Boden liegt. Liefert die Leinwand, size in Bildpunkten.
  function drawIcon(kind, id, size) {
    if (canvas.width !== size || canvas.height !== size) canvas.width = canvas.height = size;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, size, size);
    ctx.setTransform(size / 16, 0, 0, size / 16, size / 2, size / 2);
    if (kind === 'find') finds[id](0, 0, 5.6, 0);
    else (kind === 'upgrade' ? upgradeIcon : faultIcon)(id, 0, 0);
    if (retro.on) filter(ctx, Math.max(1, size / 24), { boost: 1 });
    return canvas;
  }
  // Sinnbild für alles, was sich nicht als Szene zeigen lässt: Zeichen, dazu Text, Pfeil oder durchgestrichen
  function drawBadge(b, pw, ph, tick) {
    const k = ph / 60;
    ctx.setTransform(k, 0, 0, k, pw / 2, ph / 2);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 52);
    g.addColorStop(0, '#4a3a5c'); g.addColorStop(1, '#241c2e');
    ctx.fillStyle = g; ctx.fillRect(-60, -30, 120, 60);
    const bob = Math.sin(tick / 18) * 1.5, x = b.then ? (b.text ? -32 : -24) : b.text ? -15 : 0;
    const sign = (kind, sx) => {
      if (kind === 'heart') heart(sx, bob, 11, '#ff5d73', '#7d1f33');
      else if (finds[kind]) finds[kind](sx, bob, 12);
      else if (kind === 'coin') coin(sx, bob, 10);
      else if (kind === 'shield') {
        ctx.fillStyle = '#cfe6ff'; ctx.strokeStyle = '#5f7fa6'; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(sx, bob - 13); ctx.lineTo(sx + 11, bob - 9); ctx.quadraticCurveTo(sx + 11, bob + 7, sx, bob + 13);
        ctx.quadraticCurveTo(sx - 11, bob + 7, sx - 11, bob - 9); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else {
        ctx.save(); ctx.translate(sx, bob); ctx.scale(1.7, 1.7);
        drawEnemy({ id: 1, kind: 'crawler', x: 0, y: 0, r: 6, hp: 5, maxHp: 5, spawnT: 0, flash: 0, mode: 'idle', t: 0, dx: 1, dy: 0, phase: tick * 0.12 }, tick, { theme: 'living' });
        ctx.restore();
      }
    };
    sign(b.icon, x);
    if (b.text) text(b.text, b.then ? -16 : 4, 1, b.then ? 12 : 20, '#fff', 'left', 800);
    if (b.then) { const ax = b.text ? 17 : 1; text('›', ax, 0, 18, '#ffe9a8', 'center', 800); ctx.save(); ctx.translate(ax + (b.text ? 16 : 23), 0); ctx.scale(0.8, 0.8); sign(b.then, 0); ctx.restore(); }
    if (b.cross) {
      ctx.strokeStyle = '#16121c'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 15, 14); ctx.lineTo(x + 15, -14); ctx.stroke();
      ctx.strokeStyle = '#ff5d73'; ctx.lineWidth = 3; ctx.stroke();
    }
  }

  return { view, setNear, now, reset, resize, screenToWorld, onEvents, draw, drawLobby, lobbyHit, lobbySpot, drawScene, sceneEvents, drawIcon, forgetGrounds };
}
