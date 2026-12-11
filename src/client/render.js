// Darstellung: liest den Spielzustand nur, verändert ihn nie.
import { TILE, COLS, ROWS, W, H, T, WEAPONS, ARTIFACTS, UPGRADES, ENEMIES, FLOOR_PLAN } from '../sim/data.js';
import { playerStats, findInteractable } from '../sim/game.js';

const PCOL = ['#ff8a5b', '#5bc0ff', '#9be564', '#f7d154'];
const ROOM_NAME = { combat: 'Kampfraum', shop: 'Trödelladen', boss: 'Bossraum' };
const MSG = { nokey: 'Dir fehlt ein Schlüssel', noart: 'Du hast keine Artefakte zum Verkaufen', hpfull: 'Deine Herzen sind voll', poor: 'Zu wenig Münzen' };
const CHEST_MSG = { weapon: 'Truhe: eine Waffe!', coins: 'Truhe: Münzregen!', upgrade: 'Truhe: eine Verbesserung!', swarm: 'Truhe: Pech – Knallmotten!' };
const FONT = 'system-ui, "Segoe UI", Roboto, sans-serif';
const HUD_TOP = 52; // Platz für die Anzeige über dem Raum im Hochformat (CSS-Pixel)

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const mask = document.createElement('canvas'), mctx = mask.getContext('2d');
  const view = { scale: 1, camX: 0, camY: 0, w: 0, h: 0, dpr: 1, portrait: false };
  let particles = [], toasts = [], shake = 0;
  const t0 = performance.now();
  const now = () => performance.now() - t0;

  function resize() {
    view.dpr = Math.min(window.devicePixelRatio || 1, 3);
    view.w = innerWidth; view.h = innerHeight; view.portrait = view.h > view.w;
    canvas.width = mask.width = Math.round(view.w * view.dpr);
    canvas.height = mask.height = Math.round(view.h * view.dpr);
    const fit = Math.min(view.w / W, view.h / H);
    // Hochformat: Raum füllt die obere Hälfte, Kamera folgt dem Spieler; unten bleibt Platz für die Daumen
    view.scale = view.portrait ? Math.max(fit, Math.min(1.7, (view.h * 0.52) / H)) : fit;
  }
  resize();
  addEventListener('resize', resize);

  function updateCamera(state) {
    const vw = view.w / view.scale, vh = view.h / view.scale;
    const alive = state.players.filter(p => p.alive);
    const ps = alive.length ? alive : state.players;
    const cx = ps.reduce((a, p) => a + p.x, 0) / ps.length, cy = ps.reduce((a, p) => a + p.y, 0) / ps.length;
    view.camX = vw >= W ? -(vw - W) / 2 : Math.max(0, Math.min(W - vw, cx - vw / 2));
    if (vh >= H) view.camY = view.portrait ? -Math.min(HUD_TOP / view.scale, vh - H) : -(vh - H) / 2;
    else view.camY = Math.max(0, Math.min(H - vh, cy - vh / 2));
  }
  const screenToWorld = (sx, sy) => ({ x: sx / view.scale + view.camX, y: sy / view.scale + view.camY });
  const worldToScreen = (x, y) => ({ x: (x - view.camX) * view.scale, y: (y - view.camY) * view.scale });

  function reset() { particles = []; toasts = []; shake = 0; }
  function toast(text, color = '#fff') {
    toasts.push({ text, color, at: now() });
    if (toasts.length > 3) toasts.shift();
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
          burst(e.x, e.y, e.kind === 'boss' ? 60 : 12, e.kind === 'buzzer' ? '#f7d154' : '#b9b4c7', e.kind === 'boss' ? 3 : 1.6, 2.5);
          if (e.kind === 'boss') shake = 14;
          break;
        case 'explode':
          particles.push({ ring: true, x: e.x, y: e.y, r: e.r, life: 16, max: 16 });
          burst(e.x, e.y, 14, '#ff9b42', 2.2, 2.5, 20); shake = Math.max(shake, 6);
          break;
        case 'crate': burst(e.x, e.y, 8, '#c9a26b', 1.4, 2.5, 22); break;
        case 'hurt': shake = Math.max(shake, 8); burst(e.x, e.y, 10, '#ff5d73', 1.8, 2); break;
        case 'pdie': burst(e.x, e.y, 30, PCOL[e.pid % 4], 2.2, 3, 40); break;
        case 'dash': burst(e.x, e.y, 6, '#ffffff', 0.8, 1.5, 14); break;
        case 'clear': toast(e.type === 'boss' ? 'Boss besiegt! Die Tür ist offen' : 'Raum geschafft – die Tür oben ist offen', '#9be564'); break;
        case 'room': toast(`Ebene ${e.floor} · ${ROOM_NAME[e.type]} ${e.index + 1}/${FLOOR_PLAN.length}`, '#ffe9a8'); break;
        case 'msg': toast(MSG[e.code] || e.code, '#ffb3a8'); break;
        case 'sell':
          burst(e.x, e.y, 20, '#f7d154', 2, 2);
          toast(`${e.count} Artefakt${e.count > 1 ? 'e' : ''} verkauft: +${e.coins} Münzen`, '#f7d154');
          break;
        case 'chest':
          burst(e.x, e.y, 14, '#f7d154', 1.8, 2);
          toast(CHEST_MSG[e.result], e.result === 'swarm' ? '#ffb3a8' : '#f7d154');
          break;
        case 'pickup':
          if (e.kind === 'artifact') toast(`Artefakt genommen: ${ARTIFACTS[e.ref].name} – ${ARTIFACTS[e.ref].desc}`, '#d9a8ff');
          else if (e.kind === 'upgrade') toast(`${UPGRADES[e.ref].name}: ${UPGRADES[e.ref].desc}`, '#9be564');
          else if (e.kind === 'weapon') toast(`Neue Waffe: ${WEAPONS[e.ref].name}`, '#ffe9a8');
          else if (e.kind === 'key') toast('Schlüssel – öffnet eine Truhe', '#ffe9a8');
          burst(e.x, e.y, 5, e.kind === 'coin' ? '#f7d154' : '#ffffff', 1, 1.5, 14);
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
  function coin(x, y, r) {
    ctx.fillStyle = '#b8860b'; circle(x, y + r * 0.2, r); ctx.fill();
    ctx.fillStyle = '#f7d154'; circle(x, y, r); ctx.fill();
    ctx.fillStyle = '#fff3b0'; circle(x - r * 0.3, y - r * 0.3, r * 0.3); ctx.fill();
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
  function artifactIcon(x, y, s, tick) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, s * 2.4);
    g.addColorStop(0, `rgba(190,110,255,${0.45 + Math.sin(tick / 12) * 0.15})`); g.addColorStop(1, 'rgba(190,110,255,0)');
    ctx.fillStyle = g; circle(x, y, s * 2.4); ctx.fill();
    ctx.fillStyle = '#7b3fc4'; ctx.beginPath();
    ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.8, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.8, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d9a8ff'; ctx.beginPath();
    ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.8, y); ctx.lineTo(x, y - s * 0.1); ctx.closePath(); ctx.fill();
  }

  // ------------------------------------------------------------ Welt
  function drawTiles(state) {
    const t = state.room.tiles;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const x = c * TILE, y = r * TILE, v = t[r * COLS + c];
      if (v !== T.WALL) {                                   // Parkettboden
        ctx.fillStyle = (c + r) % 2 ? '#6e4c3b' : '#674636'; ctx.fillRect(x, y, TILE + 0.5, TILE + 0.5);
        ctx.fillStyle = 'rgba(0,0,0,.10)'; ctx.fillRect(x, y + TILE - 1, TILE, 1);
      }
      if (v === T.WALL) {
        ctx.fillStyle = '#2f3a57'; ctx.fillRect(x, y, TILE + 0.5, TILE + 0.5);
        ctx.fillStyle = '#3c4a6e'; ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 5);
        ctx.fillStyle = '#4b5b85'; ctx.fillRect(x + 1, y + 1, TILE - 2, 2);
      } else if (v === T.ROCK) {                            // Hocker
        shadow(x + 8, y + 14, 8);
        ctx.fillStyle = '#7d2f48'; rr(x + 1, y + 3, 14, 12, 4); ctx.fill();
        ctx.fillStyle = '#b5536c'; rr(x + 1, y + 1, 14, 11, 4); ctx.fill();
        ctx.fillStyle = '#d17a90'; circle(x + 8, y + 6, 1.6); ctx.fill();
      } else if (v === T.CRATE) {                           // Karton
        shadow(x + 8, y + 14, 7);
        ctx.fillStyle = '#a07c48'; ctx.fillRect(x + 2, y + 3, 12, 12);
        ctx.fillStyle = '#c9a26b'; ctx.fillRect(x + 2, y + 2, 12, 10);
        ctx.fillStyle = '#e8d3a3'; ctx.fillRect(x + 7, y + 2, 2, 10);
      } else if (v === T.DOOR) {
        ctx.fillStyle = '#20151a'; ctx.fillRect(x, y, TILE + 0.5, TILE);
        ctx.fillStyle = '#5a3a2a'; ctx.fillRect(x + 1, y + 2, TILE - 2, TILE - 2);
        ctx.fillStyle = '#20151a'; ctx.fillRect(x + 7, y + 2, 2, TILE - 2);
      } else if (v === T.DOOR_OPEN) {
        const g = ctx.createLinearGradient(0, y, 0, y + TILE * 2.2);
        g.addColorStop(0, '#fff6cf'); g.addColorStop(0.45, 'rgba(255,233,168,.55)'); g.addColorStop(1, 'rgba(255,233,168,0)');
        ctx.fillStyle = g; ctx.fillRect(x, y, TILE + 0.5, TILE * 2.2);
      }
    }
    if (state.room.cleared) {                               // Pfeil zur Tür
      const b = Math.sin(state.tick / 10) * 2;
      ctx.fillStyle = '#ffe9a8'; ctx.beginPath();
      ctx.moveTo(W / 2, TILE * 1.5 + b); ctx.lineTo(W / 2 - 6, TILE * 2.2 + b); ctx.lineTo(W / 2 + 6, TILE * 2.2 + b);
      ctx.closePath(); ctx.fill();
    }
    if (state.room.type === 'shop') {                       // Teppich
      ctx.fillStyle = 'rgba(120,60,90,.55)'; rr(3.5 * TILE, 4.5 * TILE, 23 * TILE, 4 * TILE, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(255,220,160,.5)'; ctx.lineWidth = 1;
      rr(3.5 * TILE + 3, 4.5 * TILE + 3, 23 * TILE - 6, 4 * TILE - 6, 4); ctx.stroke();
    }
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

  function drawPickup(pk, tick) {
    const bob = Math.sin(tick / 14 + pk.id) * 1.5, x = pk.x, y = pk.y + bob;
    if (pk.price) { ctx.fillStyle = 'rgba(0,0,0,.3)'; rr(pk.x - 9, pk.y + 6, 18, 5, 2); ctx.fill(); }
    else shadow(pk.x, pk.y + 6, 4);
    if (pk.kind === 'coin') coin(x, y, 3);
    else if (pk.kind === 'heart') heart(x, y, 4.5, '#ff5d73', '#7d1f33');
    else if (pk.kind === 'key') key(x, y, 4.5);
    else if (pk.kind === 'artifact') artifactIcon(x, y, 6, tick);
    else if (pk.kind === 'upgrade') {
      ctx.fillStyle = '#2f7d3a'; circle(x, y, 6); ctx.fill();
      ctx.fillStyle = '#9be564'; ctx.fillRect(x - 1.2, y - 4, 2.4, 8); ctx.fillRect(x - 4, y - 1.2, 8, 2.4);
    } else if (pk.kind === 'weapon') {
      ctx.fillStyle = '#20202c'; rr(x - 7, y - 2.5, 13, 4, 1); ctx.fill(); ctx.fillRect(x - 6, y, 3.5, 5);
      ctx.fillStyle = '#ffe9a8'; ctx.fillRect(x + 4, y - 2.5, 2, 4);
    }
    if (pk.price) {
      ctx.font = `600 6px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#f7d154';
      ctx.fillText(pk.price, pk.x + 3, pk.y + 17.5); coin(pk.x - 6, pk.y + 17, 2);
    }
  }

  function drawEnemy(e, tick) {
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
    shadow(x, y + r * 0.9, r * 1.1);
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
    if (e.hp < e.maxHp && e.kind !== 'boss') {
      ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(x - 7, y - r - 6, 14, 2);
      ctx.fillStyle = '#ff5d73'; ctx.fillRect(x - 7, y - r - 6, 14 * Math.max(0, e.hp / e.maxHp), 2);
    }
  }

  // Sofakissen-Held
  function drawPlayer(p, tick) {
    if (!p.alive) return;
    if (p.invuln > 0 && p.dashT <= 0 && Math.floor(tick / 4) % 2) return;
    const col = PCOL[p.id % 4], x = p.x, y = p.y;
    const stepOff = p.moving ? Math.sin(tick / 4) * 1.5 : 0;
    shadow(x, y + 7, 7);
    ctx.fillStyle = '#2a2030';
    rr(x - 4.5, y + 4 + stepOff, 3, 3.5, 1); ctx.fill();
    rr(x + 1.5, y + 4 - stepOff, 3, 3.5, 1); ctx.fill();
    ctx.save(); ctx.translate(x, y); if (p.dashT > 0) ctx.scale(1.2, 0.8);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; rr(-6.5, -6, 13, 13, 4); ctx.fill();
    ctx.fillStyle = col; rr(-6.5, -7, 13, 13, 4); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.3)'; rr(-5, -6, 10, 3, 2); ctx.fill();
    eyes(0, -1.5, 2.6, 1.9, Math.cos(p.aim), Math.sin(p.aim));
    ctx.restore();
    ctx.save(); ctx.translate(x, y + 1); ctx.rotate(p.aim);
    const kick = p.cooldown > 0 ? Math.min(2, p.cooldown / 4) : 0;
    ctx.fillStyle = '#20202c'; rr(4 - kick, -1.6, 8, 3.2, 1); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.fillRect(10.5 - kick, -1.6, 1.5, 3.2);
    ctx.restore();
  }

  function drawBullets(state) {
    for (const b of state.bullets) {
      if (b.owner === 'p') {
        ctx.strokeStyle = 'rgba(255,240,170,.45)'; ctx.lineWidth = b.r; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(b.x - b.vx * 1.5, b.y - b.vy * 1.5); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.fillStyle = b.bounce ? '#7df9ff' : b.explode ? '#ff9b42' : '#fff3b0'; circle(b.x, b.y, b.r); ctx.fill();
      } else {
        ctx.fillStyle = '#ff2e63'; circle(b.x, b.y, b.r + 1); ctx.fill();
        ctx.fillStyle = '#ffd0da'; circle(b.x, b.y, b.r - 1); ctx.fill();
      }
    }
  }

  function drawParticles() {
    for (const p of particles) {
      const k = p.life / p.max;
      if (p.ring) {
        ctx.strokeStyle = `rgba(255,190,90,${k})`; ctx.lineWidth = 2 * k + 0.5;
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
  function text(str, x, y, size, color, align = 'left', weight = 600) {
    ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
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
    dev?.type === 'pad' ? `[X] ${verb}` : dev?.type === 'touch' ? `„Nimm“ tippen: ${verb}` : `[E] ${verb}`;

  function tooltipContent(state, p, it, dev) {
    const o = it.ref;
    if (it.type === 'prop' && o.kind === 'chest')
      return { title: 'Truhe', desc: 'Glück oder Pech – kostet 1 Schlüssel', act: actionLabel(dev, 'Öffnen'), col: '#ffe9a8' };
    if (it.type === 'prop') {
      const n = p.artifacts.length, sum = p.artifacts.reduce((a, id) => a + ARTIFACTS[id].value, 0);
      return {
        title: 'Trödler', col: '#f7d154', act: actionLabel(dev, 'Verkaufen'),
        desc: n ? `Kauft deine ${n} Artefakt${n > 1 ? 'e' : ''} für ${sum} Münzen` : 'Kauft Artefakte für gutes Geld',
      };
    }
    const buy = verb => actionLabel(dev, o.price ? `Kaufen (${o.price} Münzen)` : verb);
    if (o.kind === 'artifact') {
      const a = ARTIFACTS[o.ref];
      return { title: `Artefakt: ${a.name}`, desc: `Nachteil: ${a.desc}. Beim Trödler ${a.value} Münzen wert.`, act: actionLabel(dev, 'Nehmen'), col: '#d9a8ff' };
    }
    if (o.kind === 'weapon') return { title: WEAPONS[o.ref].name, desc: `Tauscht gegen deine ${WEAPONS[p.weapon].name}`, act: buy('Tauschen'), col: '#ffe9a8' };
    if (o.kind === 'upgrade') return { title: UPGRADES[o.ref].name, desc: UPGRADES[o.ref].desc, act: buy('Nehmen'), col: '#9be564' };
    if (o.kind === 'heart') return { title: 'Herz', desc: 'Heilt ein Herz', act: buy('Nehmen'), col: '#ff9aa8' };
    return { title: 'Schlüssel', desc: 'Öffnet eine Truhe', act: buy('Nehmen'), col: '#ffe9a8' };
  }

  function drawTooltips(state, ui) {
    const seen = new Set(), u = Math.max(11, Math.min(15, view.w / 34));
    state.players.forEach((p, i) => {
      if (!p.alive) return;
      const it = findInteractable(state, p);
      if (!it || seen.has(it.ref.id)) return;
      seen.add(it.ref.id);
      const { title, desc, act, col } = tooltipContent(state, p, it, ui.devices[i]);
      const maxW = Math.min(view.w - 24, 300), pad = 8;
      const lines = wrap(desc, maxW - pad * 2, u * 0.9);
      const bh = pad * 2 + u * 1.3 + lines.length * u * 1.15 + u * 1.3;
      const sp = worldToScreen(it.ref.x, it.ref.y);
      const bx = Math.max(8, Math.min(view.w - maxW - 8, sp.x - maxW / 2));
      let by = sp.y - 20 * view.scale - bh;
      if (by < HUD_TOP) by = sp.y + 22 * view.scale;
      ctx.fillStyle = 'rgba(22,18,28,.92)'; rr(bx, by, maxW, bh, 8); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.font = `700 ${u}px ${FONT}`; ctx.fillStyle = col; ctx.fillText(title, bx + pad, by + pad);
      ctx.font = `500 ${u * 0.9}px ${FONT}`; ctx.fillStyle = '#e6e0ee';
      lines.forEach((l, k) => ctx.fillText(l, bx + pad, by + pad + u * 1.3 + k * u * 1.15));
      ctx.font = `700 ${u * 0.9}px ${FONT}`; ctx.fillStyle = '#fff';
      ctx.fillText(act, bx + pad, by + pad + u * 1.3 + lines.length * u * 1.15 + u * 0.2);
    });
  }

  function drawHud(state) {
    const u = Math.max(11, Math.min(16, view.w / 26, view.h / 22));
    const rowH = u * 2.3;
    state.players.forEach((p, i) => {
      const st = playerStats(p), y = 8 + u + i * rowH;
      let x = 10;
      ctx.fillStyle = PCOL[p.id % 4]; rr(x, y - u * 0.7, u * 0.5, u * 1.4, u * 0.25); ctx.fill(); x += u * 1.5;
      for (let h = 0; h < st.maxHp; h++) heart(x + h * u * 1.5, y, u * 0.6, h < p.hp ? '#ff5d73' : 'rgba(0,0,0,.45)', '#3a1420');
      x += st.maxHp * u * 1.5 + u * 0.2;
      coin(x, y, u * 0.5); text(String(p.coins), x + u * 0.8, y, u, st.noCoins ? '#ff8a8a' : '#f7d154');
      x += u * 0.8 + String(p.coins).length * u * 0.62 + u * 1.1;
      key(x, y, u * 0.5); text(String(p.keys), x + u * 0.9, y, u, '#ffe9a8'); x += u * 2.4;
      if (view.w - x > u * 17) text(WEAPONS[p.weapon].name, x, y, u * 0.9, '#fff');
      // getragene Artefakte = aktive Nachteile
      let ax = 10 + u * 1.5;
      const ay = y + u * 1.2;
      for (const a of p.artifacts) {
        const label = ARTIFACTS[a].name;
        ctx.font = `600 ${u * 0.72}px ${FONT}`;
        const tw = ctx.measureText(label).width + u * 0.9;
        if (ax + tw > view.w - 8) break;
        ctx.fillStyle = 'rgba(123,63,196,.9)'; rr(ax, ay - u * 0.5, tw, u, u * 0.5); ctx.fill();
        ctx.fillStyle = '#f0deff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(label, ax + u * 0.45, ay + 0.5);
        ax += tw + 4;
      }
    });
    text(`Ebene ${state.floor} · Raum ${state.roomIndex + 1}/${FLOOR_PLAN.length}`, view.w - 10, 8 + u, u * 0.9, '#ffe9a8', 'right');

    const roomBottom = view.portrait ? HUD_TOP + H * view.scale : view.h;
    const boss = state.enemies.find(e => e.kind === 'boss');
    if (boss) {
      const bw = Math.min(view.w * 0.6, 360), bx = (view.w - bw) / 2, by = view.portrait ? roomBottom + 22 : view.h - 20;
      ctx.fillStyle = 'rgba(0,0,0,.6)'; rr(bx, by, bw, 10, 5); ctx.fill();
      ctx.fillStyle = '#ff5d73'; rr(bx, by, bw * Math.max(0.03, boss.hp / boss.maxHp), 10, 5); ctx.fill();
      text(ENEMIES.boss.name, view.w / 2, by - 10, u * 0.85, '#fff', 'center');
    }

    // Meldungen: Hochformat unter dem Raum, Querformat unten in der Mitte
    const t = now();
    toasts = toasts.filter(m => t - m.at < 3800);
    const ts = Math.max(11, Math.min(16, view.w / 30));
    const blocks = toasts.map(m => ({ m, lines: wrap(m.text, Math.min(view.w - 30, 640), ts, 600) }));
    const total = blocks.reduce((a, b) => a + b.lines.length * ts * 1.2 + ts * 0.3, 0);
    let y = view.portrait ? roomBottom + (boss ? 50 : 20) : view.h * 0.86 - total;
    for (const { m, lines } of blocks) {
      const age = t - m.at;
      ctx.globalAlpha = Math.max(0, Math.min(1, age / 150, (3800 - age) / 500));
      for (const l of lines) { text(l, view.w / 2, y, ts, m.color, 'center'); y += ts * 1.2; }
      y += ts * 0.3;
      ctx.globalAlpha = 1;
    }
  }

  function drawTouch(ui, state) {
    const tc = ui.touch;
    if (!tc.enabled) return;
    for (const side of ['left', 'right']) {
      const s = tc[side];
      const cx = s ? s.ox : (side === 'left' ? 78 : view.w - 78), cy = s ? s.oy : view.h - 96;
      ctx.strokeStyle = `rgba(255,255,255,${s ? 0.35 : 0.16})`; ctx.lineWidth = 2; circle(cx, cy, 46); ctx.stroke();
      let kx = cx, ky = cy;
      if (s) {
        const dx = s.x - s.ox, dy = s.y - s.oy, l = Math.hypot(dx, dy), k = l > 46 ? 46 / l : 1;
        kx += dx * k; ky += dy * k;
      }
      ctx.fillStyle = `rgba(255,255,255,${s ? 0.4 : 0.14})`; circle(kx, ky, 22); ctx.fill();
      if (!s) text(side === 'left' ? 'Laufen' : 'Zielen', cx, cy, 11, 'rgba(255,255,255,.65)', 'center', 500);
    }
    const p0 = state && state.players[0];
    const can = p0 && p0.alive && findInteractable(state, p0);
    const held = Object.values(tc.held);
    for (const b of tc.buttons) {
      const hot = b.id === 'interact' && can;
      ctx.fillStyle = held.includes(b.id) ? 'rgba(255,255,255,.45)' : hot ? 'rgba(217,168,255,.55)' : 'rgba(255,255,255,.14)';
      circle(b.x, b.y, b.r); ctx.fill();
      ctx.strokeStyle = hot ? '#d9a8ff' : 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.stroke();
      text(b.label, b.x, b.y, 12, '#fff', 'center');
    }
  }

  // "Trübe Linse": alles außerhalb des Sichtkreises wird abgedunkelt
  function drawDarkness(state) {
    if (!state.players.some(p => p.alive && playerStats(p).vision)) return;
    const d = view.dpr;
    mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.globalCompositeOperation = 'source-over';
    mctx.clearRect(0, 0, mask.width, mask.height);
    mctx.fillStyle = 'rgba(8,5,14,.86)'; mctx.fillRect(0, 0, mask.width, mask.height);
    mctx.globalCompositeOperation = 'destination-out';
    for (const p of state.players) {
      if (!p.alive) continue;
      const v = playerStats(p).vision || 150, sp = worldToScreen(p.x, p.y), rad = v * view.scale * d;
      const g = mctx.createRadialGradient(sp.x * d, sp.y * d, rad * 0.35, sp.x * d, sp.y * d, rad);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      mctx.fillStyle = g; mctx.beginPath(); mctx.arc(sp.x * d, sp.y * d, rad, 0, 6.2832); mctx.fill();
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(mask, 0, 0); ctx.restore();
  }

  function draw(state, ui) {
    updateCamera(state);
    const d = view.dpr;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = '#16121c'; ctx.fillRect(0, 0, view.w, view.h);
    const sx = shake > 0 ? (Math.random() - 0.5) * shake * 0.5 : 0, sy = shake > 0 ? (Math.random() - 0.5) * shake * 0.5 : 0;
    if (shake > 0) shake -= 0.6;
    ctx.setTransform(d * view.scale, 0, 0, d * view.scale, (-view.camX * view.scale + sx) * d, (-view.camY * view.scale + sy) * d);
    drawTiles(state);
    for (const pr of state.props) drawProp(pr, state.tick);
    for (const pk of state.pickups) drawPickup(pk, state.tick);
    for (const e of state.enemies) drawEnemy(e, state.tick);
    for (const p of state.players) drawPlayer(p, state.tick);
    drawBullets(state);
    drawParticles();
    drawDarkness(state);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    drawTooltips(state, ui);
    drawHud(state);
    drawTouch(ui, state);
    if (state.status === 'gameover') {
      ctx.fillStyle = 'rgba(10,6,14,.72)'; ctx.fillRect(0, 0, view.w, view.h);
      const u = Math.min(view.w / 9, 54);
      text('Ausgeknockt!', view.w / 2, view.h * 0.36, u, '#ff5d73', 'center', 800);
      const s = Math.max(12, u * 0.36);
      text(`Ebene ${state.floor}, Raum ${state.roomIndex + 1} · ${state.stats.kills} Gegner besiegt`, view.w / 2, view.h * 0.36 + u * 1.1, s, '#fff', 'center');
      text(ui.touch.enabled ? 'Tippen für eine neue Runde' : 'Enter / Klick / (A) für eine neue Runde', view.w / 2, view.h * 0.36 + u * 1.1 + s * 2, s, '#ffe9a8', 'center');
    }
  }

  function drawLobby(ui) {
    const d = view.dpr, w = view.w, h = view.h, t = now();
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = '#16121c'; ctx.fillRect(0, 0, w, h);
    const u = Math.min(w / 7, h / 7, 84), cx = w / 2;
    text('CouchFight', cx, h * 0.16, u, '#ff8a5b', 'center', 800);
    const s = Math.max(12, Math.min(u * 0.28, 18));
    wrap('Räum Zimmer für Zimmer auf. Artefakte schwächen dich – bis du sie beim Trödler zu Geld machst.', Math.min(w - 32, 560), s)
      .forEach((l, i) => text(l, cx, h * 0.16 + u * 0.9 + i * s * 1.35, s, '#e6e0ee', 'center', 500));
    // Spielerplätze
    const slot = Math.min(64, (w - 40) / 4 - 10, h * 0.16), y = h * 0.52;
    for (let i = 0; i < 4; i++) {
      const x = cx + (i - 1.5) * (slot + 12), dev = ui.devices[i];
      const yy = y + (dev ? Math.sin(t / 200 + i) * 3 : 0);
      ctx.fillStyle = dev ? PCOL[i] : 'rgba(255,255,255,.07)'; rr(x - slot / 2, yy - slot / 2, slot, slot, slot * 0.28); ctx.fill();
      if (dev) eyes(x, yy - slot * 0.08, slot * 0.2, slot * 0.13, 0, 0.3);
      const label = dev ? (dev.type === 'kb' ? 'Tastatur' : dev.type === 'pad' ? `Pad ${dev.index + 1}` : 'Touch') : 'frei';
      text(label, x, y + slot * 0.82, Math.max(10, s * 0.8), dev ? '#fff' : 'rgba(255,255,255,.4)', 'center', 500);
    }
    const lines = ui.touch.enabled
      ? ['Tippen zum Starten', 'Linker Daumen: laufen · Rechter Daumen: zielen und schießen']
      : [ui.devices.length ? 'Nochmal Enter / (A) drücken zum Starten' : 'Enter oder Klick: mit Tastatur + Maus beitreten',
         'Gamepad: (A) zum Beitreten – bis zu 4 Spieler auf einer Couch',
         'WASD laufen · Maus zielen/schießen · Leertaste Sprint · E nehmen/kaufen'];
    let ly = y + slot * 0.82 + s * 2.4;
    lines.forEach((l, i) => wrap(l, w - 28, s, 600).forEach(ll => {
      text(ll, cx, ly, s, i === 0 ? '#ffe9a8' : 'rgba(255,255,255,.7)', 'center', i === 0 ? 700 : 500);
      ly += s * 1.45;
    }));
  }

  return { view, now, reset, resize, screenToWorld, onEvents, draw, drawLobby };
}
