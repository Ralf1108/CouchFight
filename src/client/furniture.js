// Einrichtung der Räume: Möbel, zerstörbare Sachen, Wände, Böden und Wandschmuck je Thema. Nur Darstellung.
// Blick schräg von oben: Ein Möbelstück zeigt Oberseite und Vorderseite und darf nach oben über seine Grundfläche ragen.
import { TILE, COLS, T, FURNITURE } from '../sim/data.js';

// Farben je Thema
export const THEME_GFX = {
  living:  { floorA: '#6e4c3b', floorB: '#674636', wall: '#2f3a57', wallMid: '#3c4a6e', wallHi: '#5b6c9a' },
  kitchen: { floorA: '#6f675d', floorB: '#544d46', wall: '#8a5c33', wallMid: '#cf9d58', wallHi: '#f3d79f' },
  bath:    { floorA: '#5b93a6', floorB: '#548a9d', wall: '#4f8fa3', wallMid: '#a5d3de', wallHi: '#e6f6fa' },
  cellar:  { floorA: '#4a4a4f', floorB: '#46464b', wall: '#3f2823', wallMid: '#7a4a3c', wallHi: '#94604f' },
  kids:    { floorA: '#5f7fb0', floorB: '#5a79a9', wall: '#b98a3c', wallMid: '#f0d58a', wallHi: '#fff3c9' },
  garden:  { floorA: '#4f8a45', floorB: '#4a8341', wall: '#5d3b24', wallMid: '#a8734a', wallHi: '#d0a070' },
  attic:   { floorA: '#7a5a3c', floorB: '#735438', wall: '#2e2018', wallMid: '#5f422b', wallHi: '#8f6a48' },
  garage:  { floorA: '#5d6066', floorB: '#585b61', wall: '#3a3f4b', wallMid: '#8b929b', wallHi: '#c3c9d0' },
  sea:     { floorA: '#c9b07a', floorB: '#c4aa74', wall: '#173a52', wallMid: '#2f5f6e', wallHi: '#5fa3a8' },
};
const BOOKS = ['#c8553d', '#e9b44c', '#4f8a8b', '#8a5a9e', '#5a7fb5', '#d8cfb8', '#6f9a4b'];

export function createFurniture(ctx) {
  const box = (x, y, w, h, r, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
  const bar = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
  const dot = (x, y, r, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); };
  const oval = (x, y, a, b, col, rot = 0) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, a, b, rot, 0, 6.2832); ctx.fill(); };
  const ring = (x, y, r, col, lw = 1) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.stroke(); };
  const line = (col, lw, ...p) => {
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); for (let i = 0; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.stroke();
  };
  const poly = (col, ...p) => { ctx.fillStyle = col; ctx.beginPath(); for (let i = 0; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); ctx.fill(); };
  const shade = (w, h = 1) => box(0, h * TILE - 6, w * TILE, 8, 4, 'rgba(0,0,0,.28)');
  const steam = (x, y, tick) => {
    for (let k = 0; k < 3; k++) { const q = (tick / 60 + k / 3) % 1; ctx.globalAlpha = 0.35 * (1 - q); dot(x + Math.sin(q * 5 + k * 2) * 2, y - q * 11, 1.2 + q * 1.8, '#fff'); }
    ctx.globalAlpha = 1;
  };

  // Polstermöbel: Lehne hinten, Sitzkissen, Armlehnen
  function couch(w, seats, c) {
    const W = w * TILE, arm = w > 1 ? 5 : 3, seat = (W - 2 * arm) / seats;
    box(1, -6, W - 2, 14, 4, c.back); box(2, -5, W - 4, 4, 2, c.hi);
    box(1, 5, W - 2, 10.5, 3, c.front);
    for (let k = 0; k < seats; k++) { box(arm + k * seat + 0.5, 3, seat - 1, 8, 2.5, c.seat); box(arm + k * seat + 1.5, 3.8, seat - 3, 2, 1, c.hi); }
    box(0, -1, arm, 16, 2.5, c.back); box(W - arm, -1, arm, 16, 2.5, c.back);
    box(0.6, -0.6, arm - 1.2, 8, 1.8, c.hi); box(W - arm + 0.6, -0.6, arm - 1.2, 8, 1.8, c.hi);
  }
  const RED = { back: '#8c3149', front: '#742740', seat: '#c25a74', hi: '#d98299' }, GREEN = { back: '#3f6b58', front: '#33584a', seat: '#639b80', hi: '#86bb9f' };
  // Küchenzeile: Unterschrank mit Türen und Arbeitsplatte
  function cabinet(w) {
    const W = w * TILE;
    bar(0, 4, W, 11.5, '#b9c9c4'); bar(0, 13.5, W, 2, '#4a4038');
    for (let k = 0; k < w; k++) { box(k * TILE + 1.2, 6, TILE - 2.4, 7, 1, '#dfeae6'); bar(k * TILE + 6, 7, 4, 1, '#7f8f8b'); }
    bar(0, -3, W, 8, '#8d5f3c'); bar(0, -3, W, 1.2, '#b98558'); bar(0, 4, W, 1, '#5f3d25');
  }

  // Jedes Stück malt ab seiner linken oberen Kachelecke. atWall: steht an der Rückwand und darf sie mitbenutzen.
  const DRAW = {
    // ---------------------------------------------------------- Wohnzimmer
    tv(tick) {
      shade(3);
      box(1, 5, 46, 10, 1.5, '#5a3a26'); bar(1, 5, 46, 2, '#8a5f3f');
      for (const x of [3, 18, 33]) { box(x, 8.5, 12, 5, 1, '#734c31'); dot(x + 6, 11, 0.8, '#d8b37a'); }
      for (const x of [3, 41]) { box(x, -5, 4, 10, 1, '#22232b'); dot(x + 2, 1, 1.4, '#555866'); dot(x + 2, -2.5, 0.9, '#555866'); }   // Boxen
      bar(21, 2, 6, 3.5, '#15161c'); box(9, -15, 30, 18, 1.5, '#15161c');
      const q = Math.floor(tick / 90) % 3;                 // das Programm wechselt
      bar(10.5, -13.5, 27, 15, ['#3f8fd0', '#d0784a', '#58a868'][q]); bar(10.5, -5, 27, 6.5, ['#58a868', '#7a3f58', '#2f6f8f'][q]);
      dot(17 + (tick / 12) % 14, -9, 2, '#fff3b0');
      poly('rgba(255,255,255,.14)', 12, -13.5, 20, -13.5, 14, 1.5, 10.5, 1.5, 10.5, -9);
    },
    shelf() {
      shade(2);
      box(0, -15, 32, 30.5, 1.5, '#5d3b24'); bar(2, -13, 28, 26.5, '#36210f');
      for (let r = 0; r < 3; r++) {
        let x = 2.5;
        for (let k = 0; x < 28; k++) {
          const q = (k * 7 + r * 5) % 11, w = 2 + (q % 3) * 0.7, h = 5 + (q % 4) * 0.7;
          if ((r === 1 && k === 4) || (r === 2 && k === 1)) { x += 5.5; continue; }   // Lücke im Regal
          bar(x, -5 + r * 9 - h, Math.min(w, 29.5 - x), h, BOOKS[(k * 3 + r * 2) % 7]); x += w + 0.35;
        }
        bar(1, -5 + r * 9, 30, 1.6, '#85583a');
      }
      dot(15.5, 1.6, 2, '#e9b44c');
    },
    hearth(tick) {                                        // Kamin
      shade(2);
      box(1, -13, 30, 28.5, 1, '#8d8680');
      for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) box(1.6 + k * 7.6 - (r % 2 && k ? 2 : 0), -9 + r * 6, 6.4, 5, 1, (k + r) % 2 ? '#a19a92' : '#79726c');
      box(-1, -15, 34, 4, 1, '#6b4429'); bar(-1, -15, 34, 1.2, '#95653f');
      box(7, -3, 18, 18.5, 5, '#1c1210');
      const f = Math.sin(tick / 5) * 1.2, g = Math.sin(tick / 7 + 1) * 1.2;
      ctx.globalAlpha = 0.35; dot(16, 8, 8 + f * 0.5, '#ff8a3c'); ctx.globalAlpha = 1;
      poly('#ff7a2e', 10, 13, 11, 5 + g, 13.5, 8, 16, 1 + f, 18.5, 8, 21, 5 - g, 22, 13);
      poly('#ffd65a', 12.5, 13, 14, 8 + f, 16, 5.5 - g, 18, 8.5, 19.5, 13);
      line('#5f3a22', 2.2, 10.5, 13.2, 21.5, 12.2);
    },
    clock(tick) {                                         // Standuhr
      shade(1);
      box(3, -15, 10, 30.5, 2, '#6b4023'); box(2, -16, 12, 3, 1, '#8f5c36'); box(2, 12.5, 12, 3, 1, '#8f5c36');
      dot(8, -8, 4, '#f5ecd8'); ring(8, -8, 4, '#d9a441', 0.8);
      line('#2a1c12', 0.8, 8, -8, 8, -11); line('#2a1c12', 0.8, 8, -8, 10, -7);
      box(5, -1.5, 6, 12.5, 1, '#2b190e'); const a = Math.sin(tick / 19) * 1.6;
      line('#d9a441', 0.7, 8, -1, 8 + a, 7); dot(8 + a, 7.5, 1.6, '#f3c75f');
    },
    plant(tick) {
      shade(1);
      const a = Math.sin(tick / 50) * 0.06;
      for (const [x, y, r, c] of [[2.5, 0, -0.9, '#2f6b3c'], [13.5, 0, 0.9, '#2f6b3c'], [4, -7, -0.45, '#3f8a4c'], [12, -7, 0.45, '#3f8a4c'], [8, -8, 0, '#57a85f']]) {
        oval(x, y, 2.9, 7, c, r + a); line('rgba(220,255,200,.35)', 0.6, x - Math.sin(r) * 5, y + Math.cos(r) * 5, x + Math.sin(r) * 5, y - Math.cos(r) * 5);
      }
      poly('#c46a3f', 3, 6, 13, 6, 11.5, 15, 4.5, 15); box(2.3, 5, 11.4, 3, 1, '#dd8757');
    },
    sofa() {
      shade(3); couch(3, 3, RED); box(35, -1, 8, 7.5, 2, '#5b8fb0');
      ctx.save(); ctx.translate(9, 3); ctx.rotate(-0.25); box(-4, -4, 8, 8, 2, '#f2c14e'); ctx.restore();
    },
    loveseat() { shade(2); couch(2, 2, RED); box(6, -1, 7, 7, 2, '#f2c14e'); },
    armchair() { shade(1); couch(1, 1, GREEN); },
    table() {                                             // Couchtisch mit Zeitschrift, Tasse und Fernbedienung
      shade(2);
      bar(3, 9, 2.5, 6.5, '#4f301c'); bar(26.5, 9, 2.5, 6.5, '#4f301c');
      box(0, 0, 32, 12, 3, '#6d452a'); box(0, -1.5, 32, 11, 3, '#a8734a'); box(2, 0, 28, 7.5, 2, '#b98558');
      poly('#e8e2d2', 4, 1, 11, 1.5, 10.5, 7, 3.5, 6.5); bar(5, 2.5, 4.5, 1.4, '#c8553d'); bar(5, 4.6, 4, 0.7, '#8a8578');
      dot(17.5, 4, 2.6, '#fff'); dot(17.5, 4, 1.8, '#5f3a22'); ring(20.4, 4, 1, '#fff', 0.8);
      box(24, 1.5, 2.6, 6, 1, '#23242c'); dot(25.3, 2.8, 0.6, '#ff5d73');
    },

    // ---------------------------------------------------------- Küche
    stove(tick, atWall) {                                 // Herd mit Backofen
      shade(2);
      if (atWall) { poly('#aeb8c1', 11, -15, 21, -15, 29, -10.5, 3, -10.5); bar(3, -11, 26, 2, '#737e89'); }   // Dunstabzug
      bar(0, 3, 32, 12.5, '#c9d1d8'); bar(0, 13.5, 32, 2, '#7f8a94');
      bar(0, -5, 32, 9, '#1d2026'); bar(0, -5, 32, 1, '#565e69');
      for (const [x, y, hot] of [[6, -2.5, 1], [6, 1.6, 0], [26, -2.5, 0], [26, 1.6, 1]]) {
        ctx.strokeStyle = hot ? '#ff5a3c' : '#6a727d'; ctx.lineWidth = 1;
        for (const r of [3.6, 1.8]) { ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.5, 0, 0, 6.2832); ctx.stroke(); }
      }
      for (let k = 0; k < 5; k++) dot(5 + k * 5.5, 5, 1.1, k === 1 || k === 3 ? '#ff5a3c' : '#4a525c');
      box(3, 7, 26, 7.5, 1.2, '#2a2e35'); box(5, 9, 22, 4.5, 1, `rgb(${226 + Math.round(Math.sin(tick / 20) * 14)},132,42)`);
      box(11, 10, 10, 2.8, 1.2, '#8a4f22'); bar(4, 7.4, 24, 1, '#eef2f5');   // Braten im Ofen, Griff
      box(11, -7, 10, 8, 1.5, '#b5413a'); oval(16, -7, 5, 1.8, '#e07a5f'); dot(16, -8.4, 1, '#2a2e35');   // Topf mit Deckel
      bar(9, -5, 2, 1.2, '#7c2a26'); bar(21, -5, 2, 1.2, '#7c2a26');
      steam(16, -8, tick);
    },
    fridge() {
      shade(1);
      box(0.5, -16, 15, 31.5, 2, '#b4c0c9'); box(0.5, -16, 14, 30, 2, '#eef3f6');
      bar(0.5, -6, 14, 1, '#9aa7b1'); box(2, -13, 1.4, 5, 0.7, '#7f8b95'); box(2, -3, 1.4, 7, 0.7, '#7f8b95');
      bar(6.5, -3, 5.5, 6, '#ffe27a'); bar(7.3, -1.5, 4, 0.6, '#a08a3c'); bar(7.3, 0, 3, 0.6, '#a08a3c');   // Zettel und Magnete
      dot(9, -3, 0.9, '#e0483e'); dot(8, -12, 1.1, '#4f9ad0'); dot(11.5, -10, 1.1, '#6fbf5a'); bar(1.5, 13.5, 13, 2, '#5e6972');
    },
    sink() {
      shade(2); cabinet(2);
      box(4, -2, 16, 6, 2, '#8a97a1'); box(5, -1.2, 14, 4.4, 1.6, '#c9d6de'); oval(12, 1.2, 5, 1.5, '#7fc0dc');
      line('#e4ebf0', 1.5, 12, -3, 12, -8.5, 13.5, -10, 15.5, -9, 15.5, -7); dot(9.5, -3.5, 1, '#e0483e'); dot(14.5, -3.5, 1, '#4f9ad0');
      for (let k = 0; k < 4; k++) oval(26, 1 - k * 1.6, 4.2, 1.6, k % 2 ? '#d7e3ea' : '#fff');   // Tellerstapel
    },
    counter() {
      shade(2); cabinet(2);
      poly('#6b4429', 3, -9, 9, -10, 10, 1, 4, 2); for (const x of [4.2, 6, 7.8]) bar(x, -13, 1.2, 4, '#23242c');   // Messerblock
      box(13, -2, 16, 5.5, 1.2, '#e3c08c'); oval(19, -0.6, 4.6, 2.4, '#b5722f'); for (const x of [17, 19, 21]) line('#f0cf95', 0.7, x, -2, x - 0.8, 0.2);   // Brot
      bar(26, -1.5, 1, 4, '#cfd8df'); bar(26, -3.5, 1, 2, '#23242c');
    },
    dining() {                                            // Esstisch, gedeckt für vier
      box(1, 8, 46, 24, 5, 'rgba(0,0,0,.25)');
      for (const x of [8, 29]) { box(x, -6, 11, 11, 2, '#7a4a2a'); box(x + 1.5, -4.5, 8, 2, 1, '#a36b42'); }
      for (const x of [8, 29]) { box(x, 20, 11, 11, 2, '#8f5a35'); box(x, 27, 11, 4.5, 1.5, '#6b3f22'); }
      box(1, 2, 46, 24, 3, '#b8423c'); box(1, 1, 46, 21, 3, '#f5efe6');
      for (let k = 0; k < 6; k++) bar(3.5 + k * 7.6, 1, 3.4, 21, 'rgba(208,72,62,.55)');
      for (let k = 0; k < 3; k++) bar(1, 3.4 + k * 7, 46, 3, 'rgba(208,72,62,.55)');
      for (const x of [13.5, 34.5]) for (const y of [6.5, 17]) {
        dot(x, y, 3.6, '#c9d6de'); dot(x, y, 3.2, '#fff'); dot(x, y, 1.8, y < 10 ? '#e9a13b' : '#7fb35a');
        line('#8a97a1', 0.7, x + 5, y - 2, x + 5, y + 2); line('#8a97a1', 0.7, x - 5, y - 2, x - 5, y + 2);
      }
      oval(24, 12, 4, 3, '#8a5a34'); dot(22.6, 11, 1.7, '#e0483e'); dot(25.2, 10.8, 1.7, '#f2c14e'); dot(24, 12.4, 1.7, '#7fb35a');   // Obstschale
    },
    island() {                                            // Arbeitstisch mit Gemüse
      shade(2);
      bar(2, 8, 3, 7.5, '#6d452a'); bar(27, 8, 3, 7.5, '#6d452a'); bar(2, 11.5, 28, 1.6, '#83563a');
      box(0, -1, 32, 11, 1.5, '#9a6a43'); box(0, -3, 32, 10, 1.5, '#dcb585'); for (const x of [8, 16, 24]) bar(x, -3, 0.6, 10, '#bf9462');
      poly('#f08a35', 3, 0, 4, -1.6, 12, 2.2); line('#5fa04a', 1.2, 3, -0.8, 1.2, -2.6); line('#5fa04a', 1.2, 3, -0.8, 0.8, -0.6);   // Möhre
      dot(16, 1.6, 2.6, '#d9453a'); dot(15.2, 0.8, 0.8, '#ff9b8a'); dot(16, -0.8, 0.8, '#4f8f42'); dot(21, 3, 2.6, '#d9453a'); dot(21, 0.6, 0.8, '#4f8f42');
      bar(25, -1.5, 3.5, 5, '#d5dee5'); bar(26, 3.5, 1.5, 3, '#3a2a20');   // Hackmesser
    },
    pot(tick) {
      shade(1);
      bar(-0.5, 4, 17, 2.5, '#5d6873'); box(1.5, 1, 13, 14, 3, '#7f8b98'); bar(3, 5, 1.5, 7, 'rgba(255,255,255,.4)');
      oval(8, 1.5, 6.5, 2.8, '#c3ccd6'); oval(8, 1.5, 5.2, 2, '#c8553d'); dot(6, 1.2, 1, '#f2a65a'); dot(10, 1.8, 0.9, '#7fb35a');
      line('#b98558', 1.4, 10, 1, 13.5, -7); steam(7, -1, tick);
    },
    bin() {                                               // Mülleimer mit Bananenschale
      shade(1);
      poly('#4f7f6a', 2.5, 3, 13.5, 3, 12.5, 15.5, 3.5, 15.5); bar(5.5, 5, 1.2, 9, '#3b6353'); bar(9.5, 5, 1.2, 9, '#3b6353');
      oval(8, 3, 6, 2.4, '#26332e'); oval(6.5, 2, 2.4, 1.6, '#e8e2d2'); line('#f2d04e', 1.8, 8.5, 1.5, 11, -1.5, 13, 1); line('#f2d04e', 1.8, 11, -1.5, 11.5, 3.5);
    },

    // ---------------------------------------------------------- Badezimmer
    toilet() {
      shade(1);
      box(2, -11, 12, 11, 2, '#93aab8'); box(2.6, -10.6, 10.8, 9, 1.6, '#f4f9fb'); box(1.6, -12, 12.8, 3, 1.2, '#fff'); dot(8, -10.6, 1.1, '#93aab8');   // Spülkasten
      box(4.5, 8, 7, 7.5, 2, '#b7c9d3');
      oval(8, 5.6, 7, 7.4, '#93aab8'); oval(8, 5, 6.6, 7, '#fff'); oval(8, 5.4, 4.3, 4.8, '#a9bcc8'); oval(8, 6.2, 3.6, 3.7, '#57b4dc'); oval(7, 5.4, 1.2, 0.8, '#d4f1fb');   // Brille und Wasser
    },
    tub(tick) {                                           // Badewanne mit Schaum
      shade(3);
      for (const x of [6, 39]) box(x, 12, 4, 4, 1.5, '#d9a441');
      box(0, -3, 48, 17, 8, '#9db4c1'); box(0, -4, 48, 15.5, 7.7, '#fff'); box(3.5, -1.8, 41, 10.5, 5.2, '#8fb4c6'); box(4, -0.8, 40, 9.5, 4.7, '#57b4dc');
      for (const [x, y, r] of [[14, 2, 3.2], [18, 4.5, 3.6], [23, 2, 3.4], [28, 5, 3.4], [32, 2.2, 3], [11, 5.5, 2.4], [36, 5, 2.4]]) {
        const q = r + Math.sin(tick / 25 + x) * 0.25; dot(x, y, q, '#dff1f8'); dot(x - 0.6, y - 0.6, q * 0.72, '#fff');
      }
      line('#b8c6cf', 2, 3, -5, 3, -9, 8.5, -9, 8.5, -6); dot(1.6, -6, 1.3, '#e0483e'); dot(5.6, -6, 1.3, '#4f9ad0');
      if (tick % 50 < 25) dot(8.5, -2.5 + (tick % 50) * 0.12, 0.8, '#bfe8f7');
      box(37, -4, 7, 6, 1.4, '#e58fa8'); bar(37, -1, 7, 1.2, '#f7c6d3');   // Handtuch über dem Rand
    },
    shower(tick, atWall) {
      shade(2);
      box(0, -2, 32, 17.5, 2, '#b7c9d3'); box(1.5, -1, 29, 14, 2, '#f1f7fa'); box(3.5, 1, 25, 10, 2, '#cfe2ea'); dot(16, 6, 1.8, '#7b919d'); dot(16, 6, 0.8, '#3f525c');
      const top = atWall ? -12 : -10;
      line('#7b919d', 1.8, 26, 0, 26, top, 18, top); box(13, top - 0.8, 8, 2.6, 1.2, '#5f7683');
      ctx.strokeStyle = 'rgba(70,150,200,.8)'; ctx.lineWidth = 0.9; ctx.beginPath();
      for (let k = 0; k < 6; k++) { const q = (tick / 22 + k * 0.37) % 1, x = 14 + k * 1.25 + (k - 2.5) * q * 1.6, y = top + 2 + q * 14; ctx.moveTo(x, y); ctx.lineTo(x + (k - 2.5) * 0.15, y + 2.6); }
      ctx.stroke();
      bar(0, -14, 32, 28, 'rgba(205,240,250,.25)'); poly('rgba(255,255,255,.35)', 4, -14, 8, -14, 3, 6, 0.8, 6);   // Glaswand
      ctx.strokeStyle = '#e9f2f6'; ctx.lineWidth = 1.2; ctx.strokeRect(0.6, -14, 30.8, 28.6); bar(9.5, 0, 1.4, 5, '#8fa5b1'); bar(11.4, -14, 0.8, 28, '#e9f2f6');
    },
    basin(tick, atWall) {
      shade(1);
      if (atWall) { box(1.5, -15.5, 13, 11, 2, '#f7fbfd'); box(2.6, -14.4, 10.8, 8.8, 1.4, '#6fa9c4'); poly('rgba(255,255,255,.65)', 5, -14, 8.5, -14, 4.5, -6, 3, -6, 3, -9); }   // Spiegel
      box(5.5, 7, 5, 8.5, 1.5, '#b7c9d3'); box(0, 0, 16, 10, 4, '#93aab8'); box(0, -1, 16, 9.5, 4, '#fff'); oval(8, 4, 5.6, 3, '#a9c4d2'); oval(8, 4.4, 4.4, 2.1, '#57b4dc');
      line('#8fa5b1', 1.5, 8, -2.5, 8, 1); dot(4.8, -0.6, 0.9, '#e0483e'); dot(11.2, -0.6, 0.9, '#4f9ad0');
    },
    hamper() {                                            // Wäschekorb
      shade(1);
      poly('#b98a55', 1.5, 3, 14.5, 3, 13, 15.5, 3, 15.5);
      for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) if ((k + r) % 2) bar(2.6 + k * 2.8, 5 + r * 3.4, 2.8, 2.6, '#946a3c');
      box(1, 2, 14, 2.6, 1.2, '#d8ab70'); oval(5.5, 0.5, 4, 2.8, '#e58fa8'); oval(10.5, 0.2, 4, 2.8, '#79c2b5'); oval(8, -1.5, 3, 2.2, '#f5e6c8'); line('#f5e6c8', 2.4, 12.5, 2, 13.5, 7);
    },
    washtub(tick) {
      shade(1);
      box(1, 3, 14, 12.5, 5, '#8fa5b4'); box(1, 1, 14, 11, 5, '#eef4f8'); oval(8, 5.8, 5.4, 3.4, '#57b4dc');
      dot(6, 5, 1.9, '#fff'); dot(9.5, 6.2, 1.6, '#fff'); dot(7.8, 3.8, 1.3 + Math.sin(tick / 20) * 0.2, '#dff1f8');
    },
    rack(tick) {                                          // Wäscheständer
      shade(2);
      for (const x of [3, 23]) { line('#dfe8ee', 1.2, x, 15, x + 6, -3); line('#dfe8ee', 1.2, x + 6, 15, x, -3); }
      line('#f4f9fb', 1.3, 1, -3, 31, -3); line('#f4f9fb', 1, 3, 1, 29, 1);
      const a = Math.sin(tick / 40) * 0.5;
      poly('#e58fa8', 3, -3, 11, -3, 11 + a, 9, 3 + a, 9); bar(3.3, 5, 7.6, 1.4, '#f7c6d3');
      poly('#f2c14e', 13, -3, 21, -3, 22.5, 1, 20, 1.5, 20 + a, 8, 14 + a, 8, 14, 1.5, 11.5, 1);   // Hemdchen
      for (const x of [23.5, 27]) { box(x, -3, 2.4, 7, 1, '#79c2b5'); box(x, 2, 3.4, 2.4, 1, '#79c2b5'); }   // Socken
    },

    // ---------------------------------------------------------- Keller
    boiler(tick) {                                        // Heizkessel mit Feuerklappe
      shade(2);
      line('#8c8f96', 3, 9, -10, 9, -14); line('#b5703c', 2, 25, -4, 25, -14);
      box(1, -13, 18, 28.5, 7, '#7c3327'); box(2.5, -12, 12, 26, 6, '#a84a37'); box(4, -10, 3, 20, 1.5, '#cf7358');
      for (const y of [-5, 11]) bar(1, y, 18, 1.4, '#58231b');
      dot(10, -8.5, 2.8, '#f1ead8'); line('#e0483e', 0.8, 10, -8.5, 11.6, -10);
      box(5, 0, 10, 8, 1.5, '#23191a'); box(6.5, 1.5, 7, 5, 1, `rgb(255,${130 + Math.round(Math.sin(tick / 6) * 30)},48)`); for (const x of [8.5, 11]) bar(x, 1.5, 0.9, 5, '#23191a');
      box(20, -5, 11, 20.5, 2, '#8d98a1'); box(21, -4, 9, 18, 1.5, '#b9c4cc'); dot(25.5, 1, 2.4, '#3d464d'); dot(25.5, 1, 1.5, '#8fe08a'); for (const y of [7, 9, 11]) bar(22.5, y, 6, 0.8, '#78848d');
    },
    jars() {                                              // Regal mit Einmachgläsern
      shade(2);
      bar(0, -15, 32, 30, '#241b1f'); bar(0, -15, 1.8, 30.5, '#8b9299'); bar(30.2, -15, 1.8, 30.5, '#8b9299');
      ['#c8553d', '#e9a13b', '#7fa34b', '#8a4f7d', '#d8c25a'].forEach((c, k, all) => {
        for (let r = 0; r < 3; r++) {
          const x = 3 + k * 5.4, y = -12.5 + r * 9.5;
          box(x, y, 4.4, 6.6, 1.2, all[(k + r * 2) % 5]); bar(x + 0.7, y + 1.5, 0.9, 3.6, 'rgba(255,255,255,.5)'); bar(x + 0.4, y - 0.6, 3.6, 1.4, '#d8dde1');
        }
      });
      for (const y of [-6, 3.5, 13]) bar(0, y, 32, 1.8, '#aab1b8');
    },
    wine() {                                              // Weinregal
      shade(2);
      box(0, -13, 32, 28.5, 1, '#5d3b24'); bar(1.5, -11.5, 29, 25.5, '#23150d');
      for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) {
        const x = 5.2 + k * 7.2, y = -8.4 + r * 6.4;
        if ((k * 3 + r * 5) % 7 === 2) continue;
        dot(x, y, 2.5, (k + r) % 3 ? '#2f5a3c' : '#5a2f3c'); dot(x, y, 1.1, (k + r) % 3 ? '#8fbf7a' : '#d98299');
      }
      for (let k = 0; k <= 4; k++) bar(1 + k * 7.2, -12, 1, 26, '#85583a');
      for (let r = 0; r <= 4; r++) bar(1, -12 + r * 6.4, 30, 1, '#85583a');
    },
    bench(tick, atWall) {                                 // Werkbank, an der Wand mit Werkzeugtafel
      shade(3);
      if (atWall) {
        box(2, -15.5, 44, 12, 1, '#b98a55');
        line('#5a3a22', 1.4, 8, -12, 8, -5.5); box(5.5, -13.6, 5, 2.4, 0.6, '#55606a');   // Hammer
        line('#c8553d', 1.8, 16, -13, 16, -10); line('#eef2f5', 1.1, 16, -9.6, 16, -5.5);   // Schraubenzieher
        line('#55606a', 1.6, 23, -11, 23, -5.5); ring(23, -12.2, 1.4, '#55606a', 1.2);   // Schraubenschlüssel
        poly('#eef2f5', 30, -12, 42, -10, 42, -8, 30, -7.5); box(27.5, -12.5, 4, 5.5, 1.2, '#c8553d');   // Säge
      }
      for (const x of [3, 42]) bar(x, 5, 3.4, 10.5, '#553820');
      bar(4, 11, 40, 2, '#6d4a2c'); box(19, 5, 11, 6, 1, '#6d4a2c'); dot(24.5, 8, 0.9, '#d8b37a');
      box(0, -1, 48, 7, 1, '#6d4a2c'); box(0, -3, 48, 6.5, 1, '#b07c4a'); bar(0, -0.2, 48, 0.6, '#8d6038');
      box(4, -6, 9, 4, 1, '#4f7396'); bar(7, -2.5, 3, 4, '#3b5873'); line('#cfd8df', 1.1, 4, 0.4, 13, 0.4);   // Schraubstock
      box(33, -7, 11, 7, 1, '#c8453a'); bar(33, -4.6, 11, 1, '#8f2c25'); line('#2a2e35', 1.2, 36, -7, 36, -9, 41, -9, 41, -7);   // Werkzeugkasten
      dot(19, 0, 1, '#cfd8df'); dot(22, 1, 1, '#cfd8df'); dot(26, 0, 1, '#d8b37a');
    },
    barrel() {                                            // Holzfass
      shade(1);
      box(2, -2, 12, 17.5, 4, '#6f4526'); box(1.2, 2, 13.6, 10, 4, '#85552f'); for (const x of [5, 8, 11]) bar(x, 0, 0.7, 15, '#573419');
      bar(1.6, 3, 12.8, 1.6, '#4d555c'); bar(1.6, 10, 12.8, 1.6, '#4d555c');
      oval(8, -1, 6, 2.6, '#4d555c'); oval(8, -1, 5, 2, '#a8713f'); dot(8, 7.4, 1.2, '#2b190e');
    },
    tires() {                                             // Reifenstapel
      shade(1);
      for (let k = 0; k < 3; k++) { const y = 11.5 - k * 4.6; oval(8, y, 7.4, 4, '#15161b'); oval(8, y - 1, 7.4, 3.8, '#34363f'); }
      oval(8, 1.2, 4, 1.9, '#8d98a1'); oval(8, 1.4, 2.8, 1.2, '#0e0f13'); line('#5a5d69', 0.8, 2, 4.5, 3, 5.6); line('#5a5d69', 0.8, 13, 5.6, 14, 4.5);
    },
    coal() {                                              // Kohlehaufen mit Schaufel
      shade(2);
      poly('#17181d', 0, 15, 3, 7, 8, 5, 12, -2, 18, -3, 23, 3, 28, 6, 32, 15); poly('#2c2e37', 5, 12, 9, 7, 13, 1, 17, -1, 15, 7, 20, 9, 14, 14);
      for (const [x, y] of [[6, 9], [12, 4], [17, 1], [21, 7], [25, 10], [16, 11], [10, 12]]) { poly('#444753', x - 2, y, x, y - 2, x + 2, y - 0.5, x + 1, y + 1.5); dot(x - 0.4, y - 0.8, 0.5, '#9aa0b5'); }
      line('#a8713f', 1.6, 25, 5, 30, -10); line('#a8713f', 1.6, 28.4, -10.6, 31.6, -9.6); poly('#9aa5ae', 22.5, 5, 27, 6.4, 25, 12, 21.5, 11);
    },
    bike() {                                              // altes Fahrrad
      shade(2);
      for (const x of [7, 25]) {
        ring(x, 8.5, 6, '#16171c', 1.8); ring(x, 8.5, 4.7, '#8d98a1', 0.5);
        for (let k = 0; k < 3; k++) { const a = Math.cos(k * 1.047) * 5, b = Math.sin(k * 1.047) * 5; line('rgba(200,210,220,.6)', 0.4, x + a, 8.5 + b, x - a, 8.5 - b); }
        dot(x, 8.5, 1, '#cfd8df');
      }
      line('#e0483e', 1.7, 7, 8.5, 12, 0, 22, 0, 15, 8.5, 7, 8.5); line('#e0483e', 1.7, 15, 8.5, 11, -3); line('#e0483e', 1.7, 25, 8.5, 21.4, -4);
      line('#23242c', 2.2, 8.5, -3.6, 13.5, -3.6); line('#cfd8df', 1.3, 21.4, -4, 24, -5.5, 25.5, -4); dot(15, 8.5, 1.8, '#cfd8df'); line('#23242c', 1.4, 15, 8.5, 17, 11.5);
    },
    // ---------------------------------------------------------- Kinderzimmer
    bunk() {                                              // Hochbett mit Leiter
      shade(3);
      box(0, -16, 48, 31.5, 1.5, '#b98558');
      bar(2, -14, 44, 9, '#f1ead8'); box(2, -14, 30, 9, 1, '#5b8fd0'); box(34, -13, 10, 6, 2, '#fff');
      bar(0, -4.5, 48, 2.5, '#8d5f3c');
      bar(2, 0, 44, 9, '#f1ead8'); box(2, 0, 30, 9, 1, '#e58fa8'); box(34, 1, 10, 6, 2, '#fff');
      bar(0, 9.5, 48, 2.5, '#8d5f3c'); bar(0, 12, 3, 3.5, '#6d452a'); bar(45, 12, 3, 3.5, '#6d452a');
      line('#6d452a', 1.4, 20, -16, 20, 14); line('#6d452a', 1.4, 26, -16, 26, 14); for (const y of [-11, -5, 1, 7]) line('#6d452a', 1.2, 20, y, 26, y);
      dot(8, -10, 1.2, '#ffe27a'); dot(13, -8, 1.2, '#ffe27a');
    },
    toybox() {                                            // Spielzeugkiste, oben schaut etwas heraus
      shade(2);
      dot(7, -1, 4, '#5b8fd0'); dot(6, -2, 1.2, '#b9d9f6'); box(13, -6, 6, 7, 1, '#9be564'); poly('#f7d154', 22, 1, 25.5, -6, 29, 1);
      box(1, 2, 30, 13.5, 2, '#c8553d'); box(1, 0, 30, 6, 2, '#e9795f'); bar(14.5, 4, 3, 4, '#f7d154');
      dot(6, 11, 1.6, '#f7d154'); dot(26, 11, 1.6, '#f7d154');
    },
    blocks() {                                            // Bauklotzturm
      shade(1);
      box(1, 7, 7, 8, 1, '#e0483e'); box(8.5, 7, 7, 8, 1, '#4f9ad0'); box(4.5, -1, 7, 8, 1, '#f7d154'); box(5.5, -8, 6, 7, 1, '#6fbf5a');
      for (const [x, y] of [[4.5, 11], [12, 11], [8, 3], [8.5, -4.5]]) dot(x, y, 1.3, 'rgba(255,255,255,.7)');
    },
    rocker(tick) {                                        // Schaukelpferd
      shade(2);
      ctx.save(); ctx.translate(16, 12); ctx.rotate(Math.sin(tick / 22) * 0.07);
      ctx.strokeStyle = '#8a5a34'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -16, 19, 0.9, 2.24); ctx.stroke();
      line('#d9a066', 2.4, -6, -6, -8, 2); line('#d9a066', 2.4, 5, -6, 7, 2); box(-9, -12, 17, 7, 3, '#d9a066');
      poly('#d9a066', 5, -11, 9, -20, 13, -18, 10, -9); dot(11.5, -18, 0.8, '#2a1c12'); line('#6b4429', 1.6, 6, -18, 4, -12); line('#6b4429', 1.6, -9, -11, -12, -6);
      box(-3, -13.5, 7, 3, 1, '#c8553d');
      ctx.restore();
    },
    drum() {                                              // Trommel mit Schlägeln
      shade(1);
      box(1.5, 3, 13, 12, 2, '#c8553d'); for (let k = 0; k < 4; k++) line('#f7d154', 0.8, 2.5 + k * 3.6, 5, 4.5 + k * 3.6, 14);
      oval(8, 3.5, 6.5, 2.8, '#f1ead8'); ctx.strokeStyle = '#f7d154'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(8, 3.5, 6.5, 2.8, 0, 0, 6.2832); ctx.stroke();
      line('#8a5a34', 1.2, 4, -3, 9, 3); line('#8a5a34', 1.2, 13, -4, 8, 3); dot(4, -3, 1.3, '#f1ead8'); dot(13, -4, 1.3, '#f1ead8');
    },

    // ---------------------------------------------------------- Garten
    grill(tick) {                                         // Kugelgrill mit Würstchen
      shade(2);
      line('#3a3f4b', 1.6, 9, 6, 6, 15); line('#3a3f4b', 1.6, 23, 6, 26, 15); line('#3a3f4b', 1.2, 16, 6, 16, 14);
      poly('#23242c', 4, -2, 28, -2, 24, 8, 8, 8); oval(16, -2, 12, 3.6, '#3a3f4b'); oval(16, -2, 10.5, 2.8, `rgb(${200 + Math.round(Math.sin(tick / 9) * 40)},70,30)`);
      for (let k = 0; k < 5; k++) line('#9aa5ae', 0.6, 8 + k * 4, -3.6, 8 + k * 4, -0.4);
      box(11, -4.2, 5, 2, 1, '#b5613a'); box(18, -3.6, 5, 2, 1, '#b5613a'); steam(16, -5, tick);
    },
    sprinkler(tick) {                                     // Rasensprenger am Schlauch
      shade(1);
      line('#3f8a4c', 2.2, 0, 13, 5, 12, 8, 10); box(4, 8, 8, 5, 2, '#f2c14e'); bar(7.2, 1, 1.6, 8, '#9aa5ae');
      const a = tick / 14, cx = Math.cos(a), sy = Math.sin(a);
      line('#cfd8df', 1.4, 8 - cx * 6, 1 - sy * 1.5, 8 + cx * 6, 1 + sy * 1.5); dot(8, 1, 1.5, '#e0483e');
      dot(8 + cx * 8, sy * 2 - 0.5, 0.9, '#bfeaff'); dot(8 - cx * 8, -sy * 2 - 0.5, 0.9, '#bfeaff');
    },
    barrow() {                                            // Schubkarre mit Blumenerde
      shade(2);
      ring(7, 10.5, 4, '#16171c', 1.8); dot(7, 10.5, 1.2, '#cfd8df'); line('#3a3f4b', 1.4, 22, 8, 23, 15); line('#8a5a34', 1.6, 21, 6, 31, 2);
      oval(13, -3.5, 8, 3, '#6b4a2f'); dot(10, -5.5, 1.6, '#e0483e'); dot(15, -6, 1.6, '#f7d154'); dot(18, -4.6, 1.4, '#e58fa8');
      poly('#4f8a5b', 3, -3, 25, -3, 21, 8, 8, 8); poly('#6fae7a', 3, -3, 25, -3, 24, -1, 4, -1);
    },
    pond(tick) {                                          // Planschbecken mit Ente
      shade(2, 2);
      oval(16, 15, 16, 14.5, '#e0483e'); oval(16, 13.5, 16, 13.5, '#f4f1ea'); oval(16, 13.5, 13, 10.6, '#4fb3e0');
      for (let k = 0; k < 8; k++) dot(16 + Math.cos(k * 0.785) * 14.6, 13.5 + Math.sin(k * 0.785) * 12, 1.5, k % 2 ? '#e0483e' : '#f7d154');
      const q = (tick / 80) % 1;
      ctx.globalAlpha = 1 - q; ctx.strokeStyle = '#eafaff'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(12, 12, 2 + q * 6, 1.4 + q * 4, 0, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1;
      oval(21, 15, 3.2, 2.4, '#ffd93b'); dot(22.6, 13.2, 1.6, '#ffd93b'); bar(23.6, 13, 1.8, 0.9, '#ff7a2f');
    },
    lounger() {                                           // Gartenliege
      shade(3);
      bar(5, 9, 2, 6.5, '#b9c4cf'); bar(41, 9, 2, 6.5, '#b9c4cf');
      box(1, 2, 34, 9, 2, '#f4f1ea'); for (let k = 0; k < 6; k++) bar(2 + k * 5.6, 2, 2.8, 9, '#4fb3e0');
      poly('#f4f1ea', 34, 11, 34, 2, 46, -8, 48, -6, 39, 11); poly('#4fb3e0', 36, 9, 36, 3, 45, -5, 46, -4, 39, 9);
      box(8, 0, 9, 5, 2, '#f7d154');
    },
    gnomefig() {                                          // Gartenzwerg aus Ton
      shade(1);
      box(4, 5, 8, 10, 3, '#3f6fb5'); bar(4, 11, 8, 1.4, '#2a1c12'); dot(8, 3, 3.4, '#f2c9a0'); poly('#f4f1ea', 4.8, 3.5, 11.2, 3.5, 8, 10);
      poly('#e0483e', 4.2, 1, 11.8, 1, 8.6, -9); dot(6.8, 2.6, 0.6, '#2a1c12'); dot(9.2, 2.6, 0.6, '#2a1c12');
    },
    parasol() {                                           // Sonnenschirm
      shade(1);
      dot(8, 13, 3.4, '#8d98a1'); bar(7.2, -8, 1.6, 21, '#cfd8df');
      poly('#e0483e', -4, -6, 8, -15, 20, -6); poly('#f4f1ea', 0, -6, 8, -15, 4, -6); poly('#f4f1ea', 12, -6, 8, -15, 16, -6); dot(8, -15.4, 1, '#f7d154');
    },

    // ---------------------------------------------------------- Dachboden
    trunk() {                                             // Überseekoffer mit Beschlägen
      shade(2);
      box(1, 1, 30, 14.5, 2, '#6b4a2f'); box(1, -3, 30, 9, 3, '#8a623f'); bar(1, 5, 30, 1.2, '#3d2a1a');
      bar(6, -3, 2.4, 18.5, '#3d2a1a'); bar(24, -3, 2.4, 18.5, '#3d2a1a'); box(14, 3.6, 4, 4.4, 1, '#d9a441'); dot(16, 6, 0.8, '#2a1c12');
      for (const [x, y] of [[2.5, -1.5], [29.5, -1.5], [2.5, 13.5], [29.5, 13.5]]) dot(x, y, 1.3, '#d9a441');
      box(10, 9, 6, 4, 0.6, '#e8dcc2');
    },
    gramophone(tick) {                                    // Grammofon mit Trichter
      shade(1);
      box(2, 7, 12, 8.5, 1.5, '#6b4023'); bar(2, 7, 12, 1.6, '#8f5c36'); oval(8, 6.5, 5, 2, '#16171c'); dot(8, 6.5, 1, '#c8553d');
      line('#d9a441', 1.6, 10, 5, 12, -2, 9, -6); const a = Math.sin(tick / 12) * 0.4;
      poly('#d9a441', 9.5, -5, 1, -13 + a, -1, -6 + a, 2.5, -2.5); poly('#f3c75f', 8.5, -5.4, 2, -11.5 + a, 0.6, -7 + a);
    },
    wardrobe() {                                          // alter Kleiderschrank
      shade(2);
      box(0, -16, 32, 31.5, 2, '#5d3b24'); box(1.5, -14, 14, 27, 1, '#7a5034'); box(16.5, -14, 14, 27, 1, '#7a5034');
      for (const x of [3.5, 18.5]) for (const y of [-12, 0]) box(x, y, 10, 10, 1, '#8a5f3f');
      dot(14, -1, 1, '#d9a441'); dot(18, -1, 1, '#d9a441'); bar(0, -16, 32, 1.4, '#95653f'); bar(2, 13.5, 3, 2, '#3d2414'); bar(27, 13.5, 3, 2, '#3d2414');
    },
    box() {                                               // Umzugskarton, halb offen
      shade(1);
      bar(1.5, 3, 13, 12.5, '#a07c48'); bar(1.5, 2, 13, 10.5, '#c9a26b'); bar(7, 2, 2, 10.5, '#e8d3a3');
      poly('#b8925a', 1.5, 2, 5, -2, 9, 2); poly('#b8925a', 14.5, 2, 12, -2.5, 8, 2); bar(3, 8, 4, 2.6, '#f1ead8');
    },
    mannequin() {                                         // Schneiderpuppe
      shade(1);
      line('#3d2a1a', 1.4, 8, 4, 8, 13); line('#3d2a1a', 1.4, 4, 15, 8, 12.5, 12, 15);
      poly('#e8dcc2', 3.5, -10, 12.5, -10, 11, -2, 12, 5, 4, 5, 5, -2); oval(8, -10, 4.5, 1.6, '#f6efe0'); dot(8, -12.4, 1.4, '#3d2a1a');
      line('#c8553d', 0.8, 5, -3, 11, 1);
    },
    fan(tick) {                                           // Standventilator
      shade(1);
      box(4, 12, 8, 3.5, 1.5, '#5f6a74'); bar(7.2, 4, 1.6, 9, '#8d98a1'); dot(8, -1, 7.5, 'rgba(200,215,225,.35)'); ring(8, -1, 7.5, '#8d98a1', 1.1);
      for (let k = 0; k < 3; k++) { const a = tick / 3 + k * 2.094; oval(8 + Math.cos(a) * 3.4, -1 + Math.sin(a) * 3.4, 3.6, 1.6, '#cfd8df', a); }
      dot(8, -1, 1.5, '#3a3f4b');
    },

    // ---------------------------------------------------------- Garage
    compressor(tick) {                                    // Kompressor mit Druckanzeige
      shade(2);
      dot(6, 13, 2.4, '#16171c'); dot(26, 13, 2.4, '#16171c');
      box(2, 0, 28, 12, 6, '#d9453a'); box(2, 0, 28, 5, 4, '#ee6a5c'); bar(9, 2, 1, 9, '#a8322a'); bar(22, 2, 1, 9, '#a8322a');
      box(10, -8, 12, 8.5, 1.5, '#3a3f4b'); for (let k = 0; k < 4; k++) bar(11.5 + k * 2.6, -6.5, 1.2, 5.5, '#5f6a74');
      dot(26, -3, 3, '#f4f1ea'); ring(26, -3, 3, '#3a3f4b', 0.8); const a = -2.2 + Math.sin(tick / 30) * 0.5; line('#e0483e', 0.8, 26, -3, 26 + Math.cos(a) * 2.2, -3 + Math.sin(a) * 2.2);
      line('#f7d154', 1.2, 4, 2, 0, 6, 1, 13);
    },
    toolcart() {                                          // Werkzeugwagen
      shade(1);
      dot(4, 14, 1.6, '#16171c'); dot(12, 14, 1.6, '#16171c'); box(1.5, -4, 13, 17, 1.5, '#c8453a'); bar(1.5, -4, 13, 2, '#e56a5e');
      for (let k = 0; k < 3; k++) { box(2.8, -0.5 + k * 4.6, 10.4, 3.6, 0.8, '#a8322a'); bar(6, 0.8 + k * 4.6, 4, 0.9, '#e8ecf4'); }
      line('#9aa5ae', 1.4, 4, -6, 10, -8); dot(11, -8.2, 1.6, '#9aa5ae'); bar(11.5, -6.5, 2.4, 2.4, '#f7d154');
    },
    car() {                                               // alte Rostlaube
      shade(3, 2);
      for (const x of [9, 39]) { dot(x, 26, 5.5, '#16171c'); dot(x, 26, 2.4, '#9aa5ae'); }
      poly('#3f8fd0', 9, 9, 14, -5, 34, -5, 41, 9); poly('#bfe3f5', 12, 8, 15.5, -3, 23, -3, 23, 8); poly('#bfe3f5', 25, 8, 25, -3, 32.5, -3, 38, 8);
      box(0, 8, 48, 18, 5, '#3f8fd0'); box(0, 8, 48, 6, 4, '#62a9e2'); bar(0, 21, 48, 2, '#2c6ea6');
      box(44, 13, 4, 4, 1.5, '#fff3b0'); box(0, 13, 3, 4, 1.5, '#e0483e'); bar(22, 15, 4, 1, '#2c6ea6');
      for (const [x, y, r] of [[18, 18, 3], [33, 12, 2], [8, 16, 2]]) dot(x, y, r, 'rgba(140,90,50,.45)');
    },
    canister() {                                          // Benzinkanister
      shade(1);
      box(4.5, -3, 4, 5, 1, '#c8453a'); box(10.5, -2.6, 3, 3.6, 1, '#f7d154');
      box(2.5, 1, 11, 14.5, 2, '#c8453a'); box(2.5, 1, 11, 4, 2, '#e56a5e'); line('#a8322a', 1, 4.5, 6, 11.5, 13); line('#a8322a', 1, 11.5, 6, 4.5, 13);
    },
    coral(tick) {                                         // Korallenstock mit verzweigten Ästen
      shade(1); const sw = Math.sin(tick / 40) * 0.5;
      oval(8, 14, 6.5, 2.4, '#8a6a5a');
      line('#e8607a', 2.6, 8, 14, 8 + sw, 4, 5 + sw, -2); line('#e8607a', 2.2, 8 + sw * 0.6, 8, 12.5 + sw, 2, 13 + sw, -3);
      line('#e8607a', 2, 6.5, 11, 2.5 + sw, 6, 2 + sw, 2); line('#ff8fa3', 1, 8, 12, 8 + sw, 5, 5.5 + sw, -1.4);
      for (const [x, y] of [[5, -2], [13, -3], [2, 2]]) dot(x + sw, y, 1.6, '#ffb3c1');
    },
    kelp(tick) {                                          // Seetang, wiegt sich in der Strömung
      shade(1); oval(8, 14.5, 5, 1.8, '#6b5a40');
      for (const [x, h, c] of [[5, 20, '#3f8a4a'], [8.5, 25, '#52a35a'], [12, 18, '#3f8a4a']]) {
        ctx.strokeStyle = c; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, 14.5);
        for (let k = 1; k <= 5; k++) ctx.lineTo(x + Math.sin(tick / 30 + k * 0.9 + x) * 1.6 * k / 5, 14.5 - (h * k) / 5);
        ctx.stroke();
      }
    },
    wreck() {                                             // Rumpf eines Schiffswracks mit Bullauge und Planken
      shade(3);
      poly('#5a3c26', 0, 2, 48, -2, 44, 15, 4, 15); poly('#7a5434', 0, 2, 48, -2, 47, 3, 1, 6.5);
      for (const y of [7, 10.5]) line('rgba(30,18,10,.5)', 0.8, 2, y, 46, y - 2.5);
      dot(16, 8, 3.2, '#3a2516'); dot(16, 8, 2.2, '#9fd3e0'); line('#3a2516', 1.4, 30, 0, 34, 14);
      poly('#173a52', 34, 4, 40, 3, 38, 11, 33, 12);                                       // Loch im Rumpf
      for (const [x, y] of [[8, 13], [24, 12], [42, 5]]) dot(x, y, 1.2, '#d8e6e0');        // Seepocken
    },
    clam(tick) {                                          // Riesenmuschel mit leuchtender Perle
      shade(2); const open = 2 + Math.sin(tick / 50) * 1.2;
      ctx.save(); ctx.translate(16, 9);
      ctx.fillStyle = '#7d6a9e'; ctx.beginPath(); ctx.ellipse(0, 2, 15, 6.5, 0, 0, Math.PI); ctx.fill();
      dot(0, 1.4 - open * 0.3, 3.4, '#f4f1ea'); dot(-1, 0.4 - open * 0.3, 1.2, '#fff');
      ctx.fillStyle = '#a58fc7'; ctx.beginPath(); ctx.ellipse(0, -open, 15, 8, 0, Math.PI, 0); ctx.fill();
      for (let k = -3; k <= 3; k++) line('rgba(60,40,90,.35)', 0.8, 0, -open, k * 4.6, -open - 7 + Math.abs(k) * 0.8);
      ctx.restore();
    },
    seachest() {                                          // Seemannskiste mit Seepocken und Tau
      shade(2);
      box(1, 0, 30, 15.5, 2, '#5f3c22'); box(1, -4, 30, 6, 2.5, '#7a5434'); bar(1, 2, 30, 1.4, '#3a2516');
      for (const x of [5, 25]) bar(x, -4, 2.2, 19.5, '#9aa5ae');
      box(13.5, 3.5, 5, 4, 1, '#d9a441'); line('#cfb07a', 1.2, 0, 6, -2, 12, 2, 15);
      for (const [x, y] of [[9, 11], [21, 12], [28, 8]]) dot(x, y, 1.1, '#d8e6e0');
    },
    anchor() {                                            // Anker im Sand
      shade(1); oval(8, 14.5, 6, 1.8, '#a88f5e');
      line('#6f7884', 2.2, 8, -6, 8, 13); line('#6f7884', 2, 4, -1, 12, -1); ring(8, -8, 2.4, '#6f7884', 1.6);
      line('#6f7884', 2.2, 1.5, 8.5, 3, 12.5, 8, 14, 13, 12.5, 14.5, 8.5); poly('#6f7884', 0, 7, 3.5, 7.5, 1.5, 10); poly('#6f7884', 16, 7, 12.5, 7.5, 14.5, 10);
      line('rgba(90,160,90,.7)', 1, 8, 3, 10, 6, 8, 9);
    },
    vent(tick) {                                          // Blubberquelle: Steinschlot, aus dem Blasen steigen
      shade(1);
      poly('#4a5a63', 1, 15.5, 4, 2, 12, 2, 15, 15.5); poly('#6a7c86', 4, 2, 12, 2, 11, 5, 5, 5); oval(8, 2.6, 4, 1.5, '#1d2b33');
      for (let k = 0; k < 4; k++) { const q = (tick / 70 + k / 4) % 1; ctx.globalAlpha = 0.7 * (1 - q); ring(8 + Math.sin(q * 7 + k) * 2.5, 1 - q * 16, 1 + q * 1.6, '#cdeefa', 0.8); }
      ctx.globalAlpha = 1;
    },
  };

  // Zerstörbare Sachen, je Thema zwei (wechseln nach Kachel)
  const CRATES = {
    living: [
      () => { bar(2, 3, 12, 12, '#a07c48'); bar(2, 2, 12, 10, '#c9a26b'); bar(7, 2, 2, 10, '#e8d3a3'); },   // Karton
      () => [['#4f8a8b', 2], ['#c8553d', 3.4], ['#e9b44c', 1.6], ['#5a7fb5', 3]].forEach(([c, x], k) => { box(x, 11.6 - k * 3.2, 10.5, 3.6, 0.8, c); bar(x + 9, 12.3 - k * 3.2, 1.5, 2.2, '#f1ead8'); }),   // Bücherstapel
    ],
    kitchen: [
      () => {                                             // Mehlsack mit Ähre
        box(2.5, 4, 11, 11.5, 4, '#cfc5ae'); box(2.5, 3, 11, 10.5, 4, '#efe8d8'); bar(5, 3.5, 6, 1.5, '#a5946f');
        line('#c9a03c', 1, 8, 12, 8, 7); for (const y of [7.5, 9.5]) line('#c9a03c', 1, 6, y - 1, 8, y + 0.6, 10, y - 1);
      },
      () => {                                             // Apfelkiste
        for (const [x, y] of [[5, 5], [11, 5], [8, 3.6], [6.5, 6.5], [9.8, 6.5]]) { dot(x, y, 2.6, '#d9453a'); dot(x - 0.8, y - 0.8, 0.7, '#ff9b8a'); }
        bar(1.5, 7.5, 13, 8, '#8a5a34'); bar(1.5, 8, 13, 2.6, '#c08a54'); bar(1.5, 11.8, 13, 2.6, '#c08a54');
      },
    ],
    bath: [
      () => ['#e58fa8', '#f5e6c8', '#f2c14e'].forEach((c, k) => box(2.5, 10.5 - k * 3.6, 11, 4, 1.8, c)),   // Handtücher
      () => { for (const [x, y] of [[1, 8], [8.2, 8], [4.6, 1]]) { box(x, y, 7, 7, 1.4, '#d5e0e6'); oval(x + 3.5, y + 0.8, 3.5, 1.9, '#fff'); oval(x + 3.5, y + 0.8, 1.2, 0.7, '#a08560'); } },   // Klopapier
    ],
    cellar: [
      () => { bar(2, 3, 12, 12, '#7d5a34'); ctx.strokeStyle = '#b98a55'; ctx.lineWidth = 1.5; ctx.strokeRect(2.8, 3.8, 10.4, 10.4); line('#b98a55', 1.5, 3.5, 4.5, 12.5, 13.5); },   // Holzkiste
      () => { box(2.5, 4, 11, 11.5, 1.5, '#c3ccd3'); bar(2.5, 7, 11, 5, '#5b8fd0'); oval(8, 4, 5.5, 2.3, '#8d98a1'); oval(8, 4, 4.4, 1.6, '#5b8fd0'); box(4, 4.5, 2.2, 6, 1.1, '#5b8fd0'); },   // Farbeimer
    ],
  };
  CRATES.sea = [
    () => { box(3, 4, 10, 11.5, 4, '#e0b24a'); for (const [x, y] of [[6, 7], [10, 9], [7, 12], [10.5, 5.5]]) dot(x, y, 1.1, '#a8791f'); },   // Seeschwamm
    () => { box(3.5, 4, 9, 11.5, 3, '#7d8f7a'); box(5.5, 1.5, 5, 3.5, 1, '#5f6f5c'); for (const [x, y] of [[5.5, 9], [10, 12], [9, 7]]) { dot(x, y, 1.5, '#e6efe8'); dot(x, y, 0.6, '#7d8f7a'); } },   // Krug mit Seepocken
  ];
  Object.assign(CRATES, { kids: CRATES.living, garden: CRATES.kitchen, attic: CRATES.living, garage: CRATES.cellar });
  function crate(theme, c, r) {
    ctx.save(); ctx.translate(c * TILE, r * TILE); shade(1); (CRATES[theme] || CRATES.living)[(c * 3 + r) % 2](); ctx.restore();
  }

  // ------------------------------------------------------------ Böden und Wände
  const mix = (c, r) => { const h = Math.imul(c * 31 + r * 1009 + 7, 0x9E3779B1); return (h ^ (h >>> 15)) >>> 0; };   // unregelmäßig, aber immer gleich
  function floor(theme, x, y, c, r, g) {
    bar(x, y, TILE + 0.5, TILE + 0.5, (c + r) % 2 ? g.floorA : g.floorB);
    ctx.fillStyle = 'rgba(0,0,0,.13)';
    if (theme === 'living') {                              // Dielen, versetzt gestoßen
      ctx.fillRect(x, y + 7.5, TILE + 0.5, 0.8); ctx.fillRect(x, y + 15.2, TILE + 0.5, 0.8);
      ctx.fillRect(x + (r % 2 ? 4 : 11), y, 0.8, 7.5); if ((c * 5 + r * 3) % 4 < 2) ctx.fillRect(x + 8, y + 8, 0.8, 7.5);
    } else if (theme === 'bath') {                          // kleine Fliesen mit hellen Fugen
      ctx.fillStyle = 'rgba(225,245,250,.2)';
      ctx.fillRect(x, y, TILE, 0.7); ctx.fillRect(x, y + 8, TILE, 0.7); ctx.fillRect(x, y, 0.7, TILE); ctx.fillRect(x + 8, y, 0.7, TILE);
    } else if (theme === 'kitchen') {
      ctx.fillRect(x, y + TILE - 1, TILE, 1); ctx.fillRect(x + TILE - 1, y, 1, TILE);
    } else if (theme === 'kids') {                          // Teppichboden mit bunten Tupfen
      const m = mix(c, r);
      if (m % 3 === 0) dot(x + 3 + m % 10, y + 3 + (m >> 4) % 10, 1.1, ['rgba(255,214,90,.5)', 'rgba(255,150,170,.5)', 'rgba(150,215,255,.5)'][(m >> 8) % 3]);
    } else if (theme === 'garden') {                        // Rasen mit Halmen und Gänseblümchen
      const m = mix(c, r);
      for (let k = 0; k < 3; k++) { const gx = x + 2 + ((m >> (k * 4)) % 12), gy = y + 5 + ((m >> (k * 5 + 2)) % 10); line('rgba(190,235,130,.38)', 0.7, gx, gy, gx + 0.8, gy - 2.6); }
      if (m % 17 === 0) { dot(x + 8, y + 8, 1.3, '#fff'); dot(x + 8, y + 8, 0.5, '#f7d154'); }
    } else if (theme === 'attic') {                         // breite, staubige Dielen
      ctx.fillRect(x, y + TILE - 0.8, TILE + 0.5, 0.8); if ((c + r * 3) % 5 === 0) ctx.fillRect(x + 6, y, 0.8, TILE);
      if (mix(c, r) % 13 === 0) dot(x + 5, y + 7, 0.9, 'rgba(0,0,0,.35)');
    } else if (theme === 'garage') {                        // Beton mit Ölflecken und Parklinien
      if (mix(c, r) % 21 === 0) oval(x + 8, y + 8, 6, 3.6, 'rgba(10,10,14,.28)');
      if (c === 9 || c === 20) bar(x + 7, y + (r % 2 ? 0 : 8), 2, 8, 'rgba(247,209,84,.35)');
    } else if (theme === 'sea') {                           // Sand mit Rippeln, Muschelstücken und Lichtflecken von oben
      const m = mix(c, r);
      line('rgba(140,110,60,.28)', 0.8, x, y + 5 + (r % 3), x + 5, y + 3.6 + (r % 3), x + 11, y + 5.4 + (r % 3), x + TILE, y + 4 + (r % 3));
      line('rgba(140,110,60,.22)', 0.8, x, y + 12, x + 6, y + 10.6, x + TILE, y + 12.4);
      if (m % 11 === 0) oval(x + 4 + m % 8, y + 9, 1.6, 1, 'rgba(255,240,225,.7)');
      if (m % 7 === 0) oval(x + 8, y + 8, 7, 4, 'rgba(200,240,255,.13)');
    } else if (mix(c, r) % 23 === 0) line('rgba(0,0,0,.25)', 0.8, x + 2, y + 3, x + 7, y + 6, x + 8, y + 11, x + 14, y + 13);   // Risse im Beton
    else if (mix(c, r) % 19 === 0) oval(x + 8, y + 8, 7, 4.5, 'rgba(0,0,0,.13)');
  }
  function wall(theme, x, y, g) {
    bar(x, y, TILE + 0.5, TILE + 0.5, g.wall); bar(x, y, TILE + 0.5, TILE - 4, g.wallMid);
    if (theme === 'living') { bar(x + 3, y, 2, TILE - 4, 'rgba(255,255,255,.07)'); bar(x + 11, y, 2, TILE - 4, 'rgba(255,255,255,.07)'); }   // Streifentapete
    else if (theme === 'cellar') {                          // Ziegel
      for (const [oy, ox] of [[4, 12], [8, 4], [12, 12]]) { bar(x, y + oy - 0.5, TILE + 0.5, 0.9, g.wall); bar(x + ox, y + oy - 4, 0.9, 4, g.wall); }
    } else if (theme === 'kids') { dot(x + 4, y + 4, 1.1, 'rgba(255,255,255,.55)'); dot(x + 12, y + 9, 1.1, 'rgba(120,170,220,.45)'); }   // Tupfentapete
    else if (theme === 'garden') { bar(x + 7.4, y + 1.6, 1.2, TILE - 5.6, g.wall); bar(x, y + 1.6, 0.6, TILE - 5.6, g.wall); bar(x, y + 4.5, TILE + 0.5, 1, 'rgba(0,0,0,.16)'); }   // Lattenzaun
    else if (theme === 'attic') { bar(x + 5, y, 0.8, TILE - 4, 'rgba(0,0,0,.22)'); bar(x + 11, y, 0.8, TILE - 4, 'rgba(0,0,0,.22)'); }   // Holzverschlag
    else if (theme === 'garage') { bar(x, y + 6, TILE + 0.5, 0.9, 'rgba(0,0,0,.2)'); bar(x + 4, y, 0.9, 6, 'rgba(0,0,0,.2)'); bar(x + 12, y + 6, 0.9, 6, 'rgba(0,0,0,.2)'); }   // Betonsteine
    else if (theme === 'sea') { const m = mix(x, y); oval(x + 4 + m % 6, y + 5, 4, 2.6, 'rgba(0,0,0,.16)'); oval(x + 12, y + 9, 3, 2, 'rgba(255,255,255,.08)'); if (m % 5 === 0) line('rgba(80,160,90,.55)', 1, x + 6, y + TILE - 4, x + 7, y + 6); }   // Felsen mit Algen
    else { bar(x + 7.6, y, 0.8, TILE - 4, 'rgba(60,40,30,.2)'); bar(x, y, 0.8, TILE - 4, 'rgba(60,40,30,.2)'); bar(x, y + 6, TILE, 0.8, 'rgba(60,40,30,.2)'); }   // Wandfliesen
    bar(x, y, TILE + 0.5, 1.6, g.wallHi);
  }

  // Teppich und Ähnliches, liegt flach auf dem Boden. Nur wenn der Platz dafür frei von Wänden ist.
  function rug(theme, tiles) {
    const free = (c0, r0, c1, r1) => [[c0, r0], [c1, r0], [c0, r1], [c1, r1]].every(([c, r]) => tiles[r * COLS + c] !== T.WALL);
    ctx.save();
    if (theme === 'living' && free(8, 5, 21, 11)) {                                    // Perserteppich
      ctx.translate(9 * TILE, 5.5 * TILE); const w = 12 * TILE, h = 6 * TILE;
      for (let k = 0; k < 24; k++) { bar(-3, 2 + k * 4, 3, 1.2, '#b9a78a'); bar(w, 2 + k * 4, 3, 1.2, '#b9a78a'); }
      box(0, 0, w, h, 3, '#3f4a6b'); box(4, 4, w - 8, h - 8, 3, '#7a4352'); box(7, 7, w - 14, h - 14, 2, '#565070');
      for (const x of [3, 6, 9]) poly('rgba(217,164,120,.35)', x * TILE, 1.4 * TILE, (x + 1) * TILE, 3 * TILE, x * TILE, 4.6 * TILE, (x - 1) * TILE, 3 * TILE);
    } else if (theme === 'bath' && free(12, 6, 17, 10)) {                              // Badvorleger
      ctx.translate(12.5 * TILE, 7 * TILE);
      box(0, 0, 80, 48, 12, '#3f7b88'); box(3, 3, 74, 42, 10, '#6fa9ae'); for (let k = 0; k < 3; k++) dot(21 + k * 19, 24, 6, 'rgba(235,250,250,.22)');
    } else if (theme === 'kitchen' && free(12, 13, 17, 15)) {                          // Läufer am Eingang
      ctx.translate(13 * TILE, 14 * TILE);
      box(0, 0, 64, 26, 2, '#7d4038'); for (let k = 0; k < 5; k++) bar(5 + k * 12.5, 0, 4, 26, '#b3825a');
    } else if (theme === 'cellar' && free(13, 7, 16, 9)) {                             // Pfütze mit Gully
      ctx.translate(15 * TILE, 8.6 * TILE);
      oval(0, 0, 30, 15, 'rgba(90,130,160,.28)'); oval(13, -5, 16, 8, 'rgba(140,185,210,.2)');
      dot(0, 0, 6, '#26272c'); for (const o of [-3, 0, 3]) bar(-4.5, o - 0.6, 9, 1.2, '#70747d');
    }
    ctx.restore();
  }

  // Wandschmuck, Stücke von zwei Kacheln Breite und 12 Einheiten Höhe
  const DECOR = {
    living: [
      () => {                                             // Fenster mit Vorhang
        bar(3, 1, 26, 11, '#e8dcc2'); bar(5, 2, 22, 9, '#8fc4e6'); oval(12, 10, 7, 1.4, '#6fa564'); bar(15.4, 2, 1.2, 9, '#e8dcc2');
        poly('#c8553d', 1, 0, 9, 0, 5, 12, 1, 12); poly('#c8553d', 31, 0, 23, 0, 27, 12, 31, 12);
      },
      () => {                                             // Bilder
        bar(5, 2, 13, 9, '#d9a441'); bar(6.2, 3.2, 10.6, 6.6, '#9ccbe0'); poly('#5b8f5a', 6.2, 9.8, 10, 5, 13, 8, 15, 6, 16.8, 9.8);
        bar(21, 3.5, 7, 7, '#2b1c16'); bar(22, 4.5, 5, 5, '#f1ead8'); dot(24.5, 7, 1.6, '#c8553d');
      },
    ],
    kitchen: [
      () => { for (const x of [0, 16]) { bar(x, 0, 15.5, 12, '#b9c9c4'); bar(x + 1.4, 1.4, 12.7, 9, '#e4eeea'); bar(x + (x ? 2.6 : 11.6), 7, 1.4, 3, '#7f8f8b'); } },   // Hängeschränke
      () => {                                             // Kellen und Pfannen
        bar(1, 2, 30, 1.2, '#5f6a74'); line('#eef2f5', 1.2, 5, 3, 5, 8); dot(5, 9, 2, '#eef2f5'); line('#6b4429', 1.4, 11, 3, 11, 6); bar(9.6, 6, 2.8, 5, '#eef2f5');
        line('#2a2e35', 1.2, 18, 3, 18, 6); dot(18, 8.4, 3, '#2a2e35'); line('#c8453a', 1.4, 25, 3, 25, 7); bar(23.5, 7, 3, 4, '#c8453a');
      },
      () => { bar(3, 1, 26, 11, '#fff'); bar(5, 2, 22, 9, '#9fd3ea'); bar(15.4, 2, 1.2, 9, '#fff'); for (let k = 0; k < 6; k++) bar(3 + k * 4.4, 0, 4.4, 4, k % 2 ? '#fff' : '#d9453a'); },   // Fenster mit Gardine
    ],
    bath: [
      () => { box(4, 0.6, 24, 11, 2, '#fff'); box(5.4, 1.8, 21.2, 8.6, 1.4, '#6fa9c4'); poly('rgba(255,255,255,.55)', 10, 1.8, 15, 1.8, 10, 10.4, 5.6, 10.4); },   // Spiegel
      () => { bar(2, 2, 28, 1.4, '#5f7683'); bar(5, 2.6, 9, 9.2, '#e58fa8'); bar(5, 8.6, 9, 1.2, '#f7c6d3'); bar(17, 2.6, 9, 8, '#f2c14e'); bar(17, 7.6, 9, 1.2, '#fbe3a6'); },   // Handtuchhalter
      () => { dot(16, 6, 5.8, '#fff'); dot(16, 6, 4.4, '#6fb6dc'); line('#fff', 1, 16, 1.6, 16, 10.4); line('#fff', 1, 11.6, 6, 20.4, 6); },   // rundes Fenster
    ],
    cellar: [
      () => { bar(5, 4, 22, 8, '#23191a'); bar(6, 5, 20, 6, '#9fb3c4'); for (let k = 0; k < 4; k++) bar(8.5 + k * 4.6, 4, 1.4, 8, '#3d3f46'); },   // Kellerfenster mit Gitter
      () => { box(9, 4, 14, 9, 1, '#5b646c'); box(10, 5, 12, 7, 1, '#8d98a1'); for (let k = 0; k < 4; k++) bar(11.5 + k * 2.5, 6, 1.5, 3, '#23242c'); dot(12, 10.6, 0.7, '#8fe08a'); dot(15, 10.6, 0.7, '#ff5d73'); },   // Sicherungskasten
      () => {                                             // Spinnwebe
        for (const p of [[0, 4, 14, 15], [0, 4, 20, 8], [0, 4, 5, 15]]) line('rgba(216,216,222,.6)', 0.6, ...p);
        line('rgba(216,216,222,.6)', 0.6, 3, 10, 7, 9.5, 11, 6.2); line('rgba(216,216,222,.6)', 0.6, 4.2, 13.5, 11.5, 13, 17, 7.4);
      },
    ],
  };
  Object.assign(DECOR, {
    kids: [
      () => { line('#8a5a34', 0.6, 0, 2, 32, 4); for (let k = 0; k < 6; k++) poly(['#e0483e', '#f7d154', '#4f9ad0', '#6fbf5a'][k % 4], 2 + k * 5, 2.2 + k * 0.3, 6 + k * 5, 2.5 + k * 0.3, 4 + k * 5, 8 + k * 0.3); },   // Wimpelkette
      () => { bar(4, 2, 11, 9, '#fff'); dot(9.5, 6.5, 3, '#f7d154'); bar(18, 1.5, 10, 10, '#fff'); poly('#5b8fd0', 19, 10.5, 23, 4, 27, 10.5); },   // gemalte Bilder
    ],
    garden: [
      () => { box(2, 6, 28, 5.5, 1, '#8a5a34'); for (let k = 0; k < 6; k++) { dot(5 + k * 4.4, 5, 1.8, ['#e0483e', '#f7d154', '#e58fa8'][k % 3]); dot(5 + k * 4.4, 5, 0.6, '#fff'); } },   // Blumenkasten
      () => { box(11, 4, 10, 8, 1, '#d9a066'); poly('#c8553d', 9, 4.5, 16, -0.5, 23, 4.5); dot(16, 8, 1.8, '#3d2a1a'); bar(14, 10.5, 4, 0.8, '#8a5a34'); },   // Vogelhaus
    ],
    attic: [
      () => { dot(16, 6, 5.8, '#3d2a1a'); dot(16, 6, 4.6, '#27386b'); dot(17.5, 5, 2, '#fff3b0'); dot(18.4, 4.4, 1.6, '#27386b'); line('#3d2a1a', 1, 16, 1.4, 16, 10.6); },   // Dachluke mit Mond
      () => {                                             // Spinnwebe
        for (const p of [[0, 4, 14, 15], [0, 4, 20, 8], [0, 4, 5, 15]]) line('rgba(216,216,222,.6)', 0.6, ...p);
        line('rgba(216,216,222,.6)', 0.6, 3, 10, 7, 9.5, 11, 6.2); line('rgba(216,216,222,.6)', 0.6, 4.2, 13.5, 11.5, 13, 17, 7.4);
      },
    ],
    sea: [
      () => { for (const x of [8, 24]) { dot(x, 6, 5.4, '#9aa5ae'); dot(x, 6, 4.2, '#1f5c7a'); } oval(21, 6, 2.4, 1.2, '#f2a13a'); poly('#f2a13a', 22.8, 6, 25, 4.6, 25, 7.4); },   // Bullaugen, dahinter ein Fisch
      () => { for (const [x, c] of [[9, '#f2a13a'], [23, '#e8607a']]) for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.5708; line(c, 2, x, 6, x + Math.cos(a) * 4.6, 6 + Math.sin(a) * 4.6); } },   // Seesterne
    ],
    garage: [
      () => { box(2, 1.5, 28, 10, 1, '#6b4a2f'); line('#cfd8df', 1.2, 6, 3, 6, 9); bar(4.6, 8.4, 2.8, 2, '#cfd8df'); line('#e0483e', 1.4, 12, 3, 12, 10); ring(19, 6.5, 2.6, '#cfd8df', 1); line('#f7d154', 1.4, 25, 3, 25, 7); bar(23.4, 7, 3.2, 3, '#9aa5ae'); },   // Werkzeugwand
      () => { box(6, 3.5, 20, 7, 1, '#f4f1ea'); bar(7, 4.5, 3, 5, '#2c6ea6'); for (let k = 0; k < 4; k++) bar(11.5 + k * 3.4, 5.5, 2.2, 3, '#23242c'); },   // altes Nummernschild
    ],
  });
  function decor(theme, tiles, furni) {
    const list = DECOR[theme] || DECOR.living, tall = new Set();
    for (const [kind, c, r] of furni) if (r === 1) for (let k = 0; k < FURNITURE[kind][0]; k++) tall.add(c + k);
    if (theme === 'cellar') for (let c = 0; c < COLS; c++) if (tiles[c] === T.WALL) {   // Rohr unter der Decke
      bar(c * TILE, 1.4, TILE + 0.5, 2.2, '#8c8f96'); bar(c * TILE, 1.4, TILE + 0.5, 0.7, '#b9bcc4'); if (c % 5 === 2) bar(c * TILE + 6, 0.6, 3, 3.8, '#5f626a');
    }
    for (let c = 1, n = 0; c < COLS - 2; c++) {
      if (tall.has(c) || tall.has(c + 1) || tiles[c] !== T.WALL || tiles[c + 1] !== T.WALL || (c >= 12 && c <= 17)) continue;
      ctx.save(); ctx.translate(c * TILE, 0); list[n++ % list.length](); ctx.restore();
      c += theme === 'kitchen' ? 1 : 2;
    }
  }

  // Alle Möbel eines Raums, hintere zuerst. Ein Stück erscheint nur, solange seine Kacheln noch belegt sind.
  function pieces(furni, tiles, tick) {
    for (const [kind, c, r] of [...furni].sort((a, b) => a[2] - b[2])) {
      if (!DRAW[kind] || tiles[r * COLS + c] !== T.ROCK) continue;
      ctx.save(); ctx.translate(c * TILE, r * TILE); DRAW[kind](tick, tiles[(r - 1) * COLS + c] === T.WALL); ctx.restore();
    }
  }
  return { floor, wall, rug, decor, crate, pieces, kinds: Object.keys(DRAW) };
}
