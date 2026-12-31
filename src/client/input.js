import { createPads } from './pads.js';

// Ränder, die Kamera-Aussparung (Notch) und runde Ecken verdecken, in CSS-Pixeln. Der Browser nennt sie nur dem CSS (env), darum über
// ein unsichtbares Element gemessen. Ohne Aussparung alles 0. Der Raum läuft darunter durch, Knöpfe und Anzeige rücken nach innen.
export const safe = { l: 0, r: 0, t: 0, b: 0 };
let probe = null;
export function readSafe() {
  if (!probe) {
    probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
    document.body.append(probe);
  }
  const c = getComputedStyle(probe), v = side => parseFloat(c['padding' + side]) || 0;
  safe.l = v('Left'); safe.r = v('Right'); safe.t = v('Top'); safe.b = v('Bottom');
}

// Eingabegeräte -> neutrale Eingabe {mx,my,aim,fire,dash,interact} pro Spieler.
// Geräte: {type:'kb'} | {type:'pad', index} | {type:'touch'}
export function createInput(canvas, { forceTouch = false } = {}) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false };
  const acts = [];   // Menü-Aktionen: {dev, act: 'join'|'left'|'right'|'up'|'down'|'online'|'book'|'back'|'tap', x, y}
  const pads = createPads();
  const touch = {
    enabled: forceTouch || 'ontouchstart' in window || navigator.maxTouchPoints > 0,
    left: null, right: null, held: {}, buttons: [],         // buttons[].off setzt die Anzeige: gerade nicht zu sehen, dann auch nicht zu treffen
    used: { left: false, right: false },                    // schon einmal damit gelaufen oder gezielt: Dann braucht es quer keinen Hinweis mehr
  };
  if (touch.enabled) markTouch();

  function layoutButtons() {
    // Ziel-Stick ruht bei (w - 78, h - 96), Radius 46: Sprint unten links daneben (quer ganz unten, rechts neben der Ware im Laden), Benutzen darüber
    readSafe();
    const w = innerWidth - safe.r, h = innerHeight - safe.b, r = 30, flat = innerWidth >= innerHeight;
    touch.buttons = [
      { id: 'dash', x: flat ? w - 110 : w - 78 - 46 - 14 - r, y: flat ? h - 34 : h - 72, r: flat ? 27 : r, label: 'Sprint' },
      { id: 'interact', x: w - 48, y: h - 186, r, label: 'Benutzen' },
    ];
  }
  layoutButtons();
  addEventListener('resize', layoutButtons);
  // iOS nennt die neuen Ränder nach dem Drehen erst etwas später
  addEventListener('resize', () => setTimeout(() => { const old = Object.values(safe).join(); readSafe(); if (Object.values(safe).join() !== old) dispatchEvent(new Event('resize')); }, 400));

  addEventListener('keydown', e => {
    // Ein mit Tab gewählter Knopf löst selbst aus, das Menü darf nicht auch noch reagieren (die Fenster mit role=dialog laufen über acts)
    if ((e.code === 'Enter' || e.code === 'Space') && e.target.closest?.('button, a[href]') && !e.target.closest('[role=dialog]')) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {   // Strg+L und Co. gehören dem Browser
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
    touch.enabled = true; markTouch();
    acts.push({ dev: { type: 'touch' }, act: 'tap', x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY });
    for (const t of e.changedTouches) {
      const b = touch.buttons.find(b => !b.off && Math.hypot(t.clientX - b.x, t.clientY - b.y) < b.r + 12);
      if (b) { touch.held[t.identifier] = b.id; continue; }
      const side = t.clientX < innerWidth / 2 ? 'left' : 'right';
      if (!touch[side]) touch[side] = { id: t.identifier, ox: t.clientX, oy: t.clientY, x: t.clientX, y: t.clientY };
    }
  }, { passive: false });
  canvas.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches)
      for (const side of ['left', 'right'])
        if (touch[side] && touch[side].id === t.identifier) {
          const st = touch[side];
          st.x = t.clientX; st.y = t.clientY;
          if (Math.hypot(st.x - st.ox, st.y - st.oy) > 14) touch.used[side] = true;
        }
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

  // Liefert die Menü-Aktionen seit dem letzten Aufruf (Gamepads werden hier abgefragt).
  // open: Ein noch unbekanntes Gamepad darf jetzt eingerichtet werden (nur in der Auswahl).
  function pollActs(open) {
    acts.push(...pads.poll(open, performance.now()));
    return acts.splice(0);
  }

  function sample(device, player, screenToWorld, enemies) {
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
      pads.sample(device.index, inp, enemies);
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
      if (device.type === 'pad') return pads.holding(device.index);
      return !!(touch.left || touch.right || Object.keys(touch.held).length);
    }
    if (mouse.down || keys.has('Space') || keys.has('Enter') || touch.left || touch.right || Object.keys(touch.held).length) return true;
    return pads.all().some(pads.holding);
  }

  return { touch, pads, pollActs, sample, holding };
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
export let FS_PAD = 40, TOUCH = false;
let zoom = 1;
// Große Fenster: Die Knöpfe wachsen mit der Anzeige (view.big in render.js), sonst sind sie am Fernseher winzig
// strip: Höhe der Knöpfe quer im Spiel (sie liegen im Streifen über dem Raum), book: Vergrößerung des Lexikons
export function sizeButtons(big = zoom, strip = 0, book = 0) {
  zoom = big; FS_PAD = Math.round((TOUCH ? 48 : 40) * big);
  const st = document.documentElement.style;
  st.setProperty('--b', (TOUCH ? 42 : 34) * big + 'px'); st.setProperty('--s', FS_PAD + 'px'); st.setProperty('--z', big);
  if (strip) { st.setProperty('--g', strip + 'px'); st.setProperty('--zb', book); }
}
// Touch-Gerät: Knöpfe oben rechts größer (CSS-Klasse touch, Größe 42 statt 34 px), die Anzeige lässt entsprechend mehr Platz
export function markTouch() {
  if (typeof document === 'undefined' || document.documentElement.classList.contains('touch')) return;
  document.documentElement.classList.add('touch'); TOUCH = true; sizeButtons();
}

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
