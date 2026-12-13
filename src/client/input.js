// Eingabegeräte -> neutrale Eingabe {mx,my,aim,fire,dash,interact} pro Spieler.
// Geräte: {type:'kb'} | {type:'pad', index} | {type:'touch'}
export function createInput(canvas, { forceTouch = false } = {}) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false };
  const acts = [];   // Menü-Aktionen: {dev, act: 'join'|'left'|'right'|'up'|'down'|'online'|'book'|'back'|'tap', x, y}
  const padPrev = {};
  const touch = {
    enabled: forceTouch || 'ontouchstart' in window || navigator.maxTouchPoints > 0,
    left: null, right: null, held: {}, buttons: [],
  };

  function layoutButtons() {
    const w = innerWidth, h = innerHeight, y = h - 186, r = 30;   // direkt über dem Ziel-Stick, Sprint am nächsten am Daumen
    touch.buttons = [
      { id: 'dash', x: w - 48, y, r, label: 'Sprint' },
      { id: 'interact', x: w - 122, y, r, label: 'Benutzen' },
    ];
  }
  layoutButtons();
  addEventListener('resize', layoutButtons);

  addEventListener('keydown', e => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      const act = e.code === 'Enter' || e.code === 'Space' ? 'join'
        : e.code === 'KeyA' || e.code === 'ArrowLeft' ? 'left'
        : e.code === 'KeyD' || e.code === 'ArrowRight' ? 'right'
        : e.code === 'KeyW' || e.code === 'ArrowUp' ? 'up' : e.code === 'KeyS' || e.code === 'ArrowDown' ? 'down'
        : e.code === 'KeyM' ? 'online' : e.code === 'KeyL' ? 'book' : e.code === 'Escape' ? 'back' : null;
      if (act) acts.push({ dev: { type: 'kb' }, act });
    }
    keys.add(e.code);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); mouse.down = false; });
  canvas.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
  canvas.addEventListener('mousedown', e => { mouse.x = e.clientX; mouse.y = e.clientY; if (e.button === 0) { mouse.down = true; acts.push({ dev: { type: 'kb' }, act: 'tap', x: e.clientX, y: e.clientY }); } });
  addEventListener('mouseup', e => { if (e.button === 0) mouse.down = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  canvas.addEventListener('touchstart', e => {
    e.preventDefault();
    touch.enabled = true;
    acts.push({ dev: { type: 'touch' }, act: 'tap', x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY });
    for (const t of e.changedTouches) {
      const b = touch.buttons.find(b => Math.hypot(t.clientX - b.x, t.clientY - b.y) < b.r + 12);
      if (b) { touch.held[t.identifier] = b.id; continue; }
      const side = t.clientX < innerWidth / 2 ? 'left' : 'right';
      if (!touch[side]) touch[side] = { id: t.identifier, ox: t.clientX, oy: t.clientY, x: t.clientX, y: t.clientY };
    }
  }, { passive: false });
  canvas.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches)
      for (const side of ['left', 'right'])
        if (touch[side] && touch[side].id === t.identifier) { touch[side].x = t.clientX; touch[side].y = t.clientY; }
  }, { passive: false });
  const end = e => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      delete touch.held[t.identifier];
      for (const side of ['left', 'right']) if (touch[side] && touch[side].id === t.identifier) touch[side] = null;
    }
  };
  canvas.addEventListener('touchend', end, { passive: false });
  canvas.addEventListener('touchcancel', end, { passive: false });

  const stick = st => {
    if (!st) return { x: 0, y: 0, len: 0 };
    let x = (st.x - st.ox) / 46, y = (st.y - st.oy) / 46;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y, len: Math.min(len, 1) };
  };
  const dz = v => (Math.abs(v) < 0.2 ? 0 : v);

  // Liefert die Menü-Aktionen seit dem letzten Aufruf (Gamepads werden hier abgefragt).
  function pollActs() {
    for (const gp of navigator.getGamepads ? navigator.getGamepads() : []) {
      if (!gp) continue;
      const now = {
        join: !!(gp.buttons[0]?.pressed || gp.buttons[9]?.pressed),
        left: !!gp.buttons[14]?.pressed || (gp.axes[0] || 0) < -0.6,
        right: !!gp.buttons[15]?.pressed || (gp.axes[0] || 0) > 0.6,
        up: !!gp.buttons[12]?.pressed, down: !!gp.buttons[13]?.pressed,
        online: !!gp.buttons[3]?.pressed,          // (Y)
        book: !!gp.buttons[2]?.pressed,            // (X)
        back: !!gp.buttons[8]?.pressed,            // Select/Back
      };
      const prev = padPrev[gp.index] || {};
      for (const act of ['join', 'left', 'right', 'up', 'down', 'online', 'book', 'back'])
        if (now[act] && !prev[act]) acts.push({ dev: { type: 'pad', index: gp.index }, act });
      padPrev[gp.index] = now;
    }
    return acts.splice(0);
  }

  function sample(device, player, screenToWorld) {
    const inp = { mx: 0, my: 0, aim: player.aim, fire: false, dash: false, interact: false };
    if (device.type === 'kb') {
      inp.mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      inp.my = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
      const w = screenToWorld(mouse.x, mouse.y);
      inp.aim = Math.atan2(w.y - player.y, w.x - player.x);
      inp.fire = mouse.down;
      inp.dash = keys.has('Space') || keys.has('ShiftLeft');
      inp.interact = keys.has('KeyE') || keys.has('KeyF');
    } else if (device.type === 'pad') {
      const gp = navigator.getGamepads()[device.index];
      if (!gp) return inp;
      inp.mx = dz(gp.axes[0] || 0); inp.my = dz(gp.axes[1] || 0);
      const ax = gp.axes[2] || 0, ay = gp.axes[3] || 0, al = Math.hypot(ax, ay);
      if (al > 0.35) inp.aim = Math.atan2(ay, ax);
      else if (inp.mx || inp.my) inp.aim = Math.atan2(inp.my, inp.mx);
      const b = i => !!gp.buttons[i]?.pressed;
      inp.fire = b(7) || b(5) || al > 0.8;
      inp.dash = b(0) || b(6) || b(4);
      inp.interact = b(2) || b(3);
    } else {
      const l = stick(touch.left), r = stick(touch.right);
      inp.mx = l.x; inp.my = l.y;
      if (r.len > 0.25) { inp.aim = Math.atan2(r.y, r.x); inp.fire = true; }
      else if (l.len > 0.3) inp.aim = Math.atan2(l.y, l.x);
      const held = Object.values(touch.held);
      inp.dash = held.includes('dash'); inp.interact = held.includes('interact');
    }
    return inp;
  }

  // Wird gerade irgendetwas gedrückt gehalten? Damit bestätigt man „Bereit“.
  // Mit Gerät: nur dessen Tasten (lokales Spiel, jeder bestätigt für sich).
  function holding(device) {
    if (device) {
      if (device.type === 'kb') return mouse.down || keys.has('Space') || keys.has('Enter');
      if (device.type === 'pad') return !!(navigator.getGamepads ? navigator.getGamepads()[device.index] : null)?.buttons[0]?.pressed;
      return !!(touch.left || touch.right || Object.keys(touch.held).length);
    }
    if (mouse.down || keys.has('Space') || keys.has('Enter') || touch.left || touch.right || Object.keys(touch.held).length) return true;
    for (const gp of navigator.getGamepads ? navigator.getGamepads() : []) if (gp && gp.buttons[0]?.pressed) return true;
    return false;
  }

  return { touch, pollActs, sample, holding };
}

// ---------------------------------------------------------------- Vollbild

// Absichtlich keine eigene Datei: uBlock Origin hat fullscreen.js in Firefox mobil gesperrt, und
// fehlt ein einziges Modul, startet das ganze Spiel nicht.
// Vollbild-Knopf oben rechts. Ein echtes HTML-Element und kein gezeichneter Knopf: Browser erlauben Vollbild
// nur direkt aus einem Klick oder Tipp heraus, die Canvas-Eingaben werden aber erst im nächsten Bild ausgewertet.
const root = document.documentElement;
const request = root.requestFullscreen || root.webkitRequestFullscreen;
const exit = document.exitFullscreen || document.webkitExitFullscreen;
const active = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
// Vollbild über die Taste F11 kennt das Dokument nicht, nur die Medienabfrage.
const f11 = matchMedia('(display-mode: fullscreen)');

// Platz, den die Anzeige oben rechts für den Knopf frei lässt. Ohne Vollbild (iPhone) sitzt dort der Musik-Knopf.
export const FS_PAD = 40;

const ICON_ENTER = 'M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5';
const ICON_EXIT = 'M8 3v5H3M21 8h-5V3M16 21v-5h5M3 16h5v5';

// ready: zweiter Knopf im Bereit-Kasten (Aufschrift statt Symbol). Liefert, ob Vollbild möglich und gerade aus ist.
// onEsc: Das Vollbild endete ohne unsere Knöpfe, also mit Esc. Die Taste selbst meldet der Browser der Seite dann nicht.
export function initFullscreen(btn, ready, onEsc) {
  if (!request || !exit) return () => false;
  const path = btn.querySelector('path');
  const update = () => {
    path.setAttribute('d', active() ? ICON_EXIT : ICON_ENTER);
    btn.title = active() ? 'Vollbild verlassen (V)' : 'Vollbild (V)';
    btn.setAttribute('aria-label', btn.title);
  };
  let own = false;
  const changed = () => { update(); if (!active() && !own) onEsc(); own = false; };
  const toggle = () => {
    own = active();
    try {
      const r = active() ? exit.call(document) : request.call(root);
      if (r && r.catch) r.catch(() => {});
    } catch { /* vom Browser abgelehnt */ }
    btn.blur(); ready.blur();                     // sonst löst die Leertaste (Sprint) den Knopf erneut aus
  };
  btn.addEventListener('click', toggle);
  ready.addEventListener('click', toggle);
  addEventListener('keydown', e => { if (e.code === 'KeyV' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && e.target.tagName !== 'INPUT') toggle(); });
  document.addEventListener('fullscreenchange', changed);
  document.addEventListener('webkitfullscreenchange', changed);
  update();
  btn.hidden = false;
  return () => !active() && !f11.matches;
}
