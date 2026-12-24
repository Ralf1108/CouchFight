// Gamepads: einrichten, Menü-Aktionen, Spiel-Eingabe. Kein DOM, damit es sich ohne Browser testen lässt.
//
// Welche Taste welche Nummer hat, ist von Gamepad zu Gamepad verschieden, und einfache USB-Gamepads melden auch den rechten
// Stick auf anderen Achsen. Darum fragt der erste Tastendruck eines Gamepads ab, was womit bedient wird. Das gilt bis zum Neuladen.
// hot: Anfang von info, in Rot
export const STEPS = [
  { id: 'fire', button: true, name: 'Schießen', ask: 'Drück die Taste für Schießen',
    hot: 'Autofeuer ist an', info: ', solange Gegner im Raum sind. Du musst nur zielen, die Taste hält es an. Ohne Gegner schießt du mit ihr selbst.' },
  { id: 'dash', button: true, name: 'Sprint', ask: 'Drück die Taste für Sprint', info: 'Ein kurzer, schneller Satz. Dabei kann dich nichts treffen.' },
  { id: 'use', button: true, name: 'Benutzen', ask: 'Drück die Taste für Benutzen', info: 'Kaufen, Waffen tauschen, Truhen und Möbel.' },
  { id: 'x', name: 'Zielen rechts', ask: 'Drück den rechten Stick nach rechts', info: '' },
  { id: 'y', name: 'Zielen unten', ask: 'Drück den rechten Stick nach unten', info: '' },
];
const STICK_INFO = 'Tut sich nichts? Schalte am Gamepad „Analog“ ein. Kein zweiter Stick: eine Taste eine Sekunde lang halten.';
for (const s of STEPS) s.info ||= STICK_INFO;
const SKIP_MS = 1000;                                       // so lange eine Taste halten heißt: kein zweiter Stick
const STD_AIM = { x: { axis: 2, sign: 1 }, y: { axis: 3, sign: 1 } };
const STANDARD = { fire: 7, dash: 0, use: 2, aim: STD_AIM };   // nur ohne Einrichtung (Prüf-Parameter ?start, ?lobby)
const dz = v => (Math.abs(v) < 0.2 ? 0 : v);
const list = () => (globalThis.navigator?.getGamepads ? navigator.getGamepads() : []);

// Steuerkreuz: eigene Tasten (12 bis 15) oder bei einfachen Gamepads eine Achse mit acht Stufen ab „oben“, in Ruhe außerhalb von -1 bis 1
export function cross(gp) {
  if (gp.mapping === 'standard') {
    const b = i => (gp.buttons[i]?.pressed ? 1 : 0);
    return { x: b(15) - b(14), y: b(13) - b(12) };
  }
  const k = ((gp.axes[9] ?? 9) + 1) * 3.5, n = Math.round(k);
  if (n < 0 || n > 7 || Math.abs(k - n) > 0.1) return { x: 0, y: 0 };
  return { x: Math.round(Math.sin(n * Math.PI / 4)), y: -Math.round(Math.cos(n * Math.PI / 4)) };
}

export function createPads(read = list) {
  const maps = {}, seen = {}, acted = {};                   // je Nummer: Belegung, zuletzt gedrückte Tasten, zuletzt gemeldete Menü-Aktionen
  let setup = null;

  const known = gp => maps[gp.index] && maps[gp.index].id === gp.id;
  const down = (gp, i) => !!gp.buttons[i]?.pressed;

  // Im Menü ist jede Taste gleich: Sie klickt. Nur das Steuerkreuz wählt. back (Select) zählt nur im laufenden Spiel.
  function menu(gp, fresh = []) {
    const m = maps[gp.index], c = cross(gp), cr = gp.mapping === 'standard' ? [12, 13, 14, 15] : [];
    return {
      join: fresh.some(i => !cr.includes(i)), left: c.x < 0, right: c.x > 0, up: c.y < 0, down: c.y > 0,
      back: fresh.includes(8) && ![m.fire, m.dash, m.use].includes(8),
    };
  }

  function start(gp) {
    setup = { index: gp.index, id: gp.id, step: 0, steps: STEPS.filter(s => s.button || gp.mapping !== 'standard'), map: { id: gp.id, aim: STD_AIM }, note: '', base: null, holdAt: 0 };
  }
  function next(gp) {
    setup.note = ''; setup.holdAt = 0;
    if (++setup.step < setup.steps.length) { setup.base ||= setup.steps[setup.step].button ? null : [...gp.axes]; return false; }
    maps[gp.index] = setup.map; setup = null;
    acted[gp.index] = menu(gp);
    return true;
  }
  // Ein Schritt der Einrichtung. Liefert true, wenn das Gamepad fertig ist.
  function learn(gp, fresh, now) {
    const s = setup.steps[setup.step], m = setup.map;
    if (s.button) {
      if (!fresh.length) return false;
      const i = fresh[0], twice = STEPS.find(o => o.button && m[o.id] === i);
      if (twice) { setup.note = `Diese Taste ist schon „${twice.name}“. Nimm eine andere.`; return false; }
      m[s.id] = i;
      return next(gp);
    }
    // In Ruhe steht ein Stick bei 0. Was schon woanders steht, ist ein Steuerkreuz oder eine Schultertaste; 0 und 1 sind der linke Stick.
    const off = gp.axes.map((v, i) => (i < 2 || Math.abs(setup.base[i]) > 0.5 || (s.id === 'y' && i === m.aim.x.axis) ? 0 : v));
    const i = off.reduce((a, v, k) => (Math.abs(v) > Math.abs(off[a]) ? k : a), 0);
    if (Math.abs(off[i]) > 0.7 && !(s.id === 'y' && Math.abs(gp.axes[m.aim.x.axis]) > 0.5)) {
      m.aim = { ...(s.id === 'y' ? m.aim : null), [s.id]: { axis: i, sign: Math.sign(off[i]) } };
      return next(gp);
    }
    if (fresh.length) setup.holdAt = now;
    if (!gp.buttons.some(b => b.pressed)) setup.holdAt = 0;
    if (!setup.holdAt || now - setup.holdAt < SKIP_MS) return false;
    m.aim = null; setup.step = setup.steps.length;          // ohne zweiten Stick zielt man in Laufrichtung
    return next(gp);
  }

  return {
    // Menü-Aktionen seit dem letzten Aufruf. open: Darf ein neues Gamepad jetzt eingerichtet werden? 'ready' meldet eines, das fertig ist.
    poll(open, now) {
      const acts = [];
      if (setup && (!open || ![...read()].some(gp => gp && gp.index === setup.index && gp.id === setup.id))) setup = null;   // abgezogen
      for (const gp of read()) {
        if (!gp) continue;
        const dev = { type: 'pad', index: gp.index }, old = seen[gp.index] || [], held = gp.buttons.map(b => b.pressed);
        const fresh = held.map((v, i) => (v && !old[i] ? i : -1)).filter(i => i >= 0);
        seen[gp.index] = held;
        if (setup) { if (gp.index === setup.index) { if (learn(gp, fresh, now)) acts.push({ dev, act: 'ready' }); } else if (known(gp)) acted[gp.index] = menu(gp); continue; }
        if (!known(gp)) { if (open && fresh.length) start(gp); continue; }
        const is = menu(gp, fresh), was = acted[gp.index] || {}, press = act => act === 'join' || act === 'back';   // die sind schon ein neuer Druck
        for (const act of Object.keys(is)) if (is[act] && (press(act) || !was[act])) acts.push({ dev, act });
        acted[gp.index] = is;
      }
      return acts;
    },
    get setup() { return setup; },
    cancel() { setup = null; },
    // Von vorn oder neu belegen. Bis zum Ende der Einrichtung gilt die alte Belegung weiter.
    restart(index = setup?.index) { const gp = [...read()].find(g => g && g.index === index); if (gp) start(gp); },

    // Eingerichtet, aber gerade nicht mehr da: abgezogen, Akku leer
    missing(index) { const m = maps[index], gp = read()[index]; return !!m && (!gp || gp.id !== m.id); },
    // Ist es wieder da? Erst eine Taste zählt, dann ist auch jemand bereit. Meldet es sich unter anderer Nummer, zieht die Belegung mit um.
    // Liefert die Nummer oder -1.
    back(index) {
      const m = maps[index], gp = m && [...read()].find(g => g && g.id === m.id && (g.index === index || !known(g)) && g.buttons.some(b => b.pressed));
      if (!gp) return -1;
      if (gp.index !== index) { maps[gp.index] = m; delete maps[index]; }
      seen[gp.index] = gp.buttons.map(b => b.pressed); acted[gp.index] = menu(gp);
      return gp.index;
    },

    // Spiel-Eingabe in inp eintragen. enemies: Sind Gegner da?
    sample(index, inp, enemies) {
      const gp = read()[index];
      if (!gp) return;
      const m = known(gp) ? maps[index] : STANDARD, c = cross(gp);
      inp.mx = c.x || dz(gp.axes[0] || 0); inp.my = c.y || dz(gp.axes[1] || 0);
      const val = a => (gp.axes[a.axis] || 0) * a.sign, ax = m.aim ? val(m.aim.x) : 0, ay = m.aim ? val(m.aim.y) : 0, al = Math.hypot(ax, ay);
      if (al > 0.35) inp.aim = Math.atan2(ay, ax);
      else if (inp.mx || inp.my) inp.aim = Math.atan2(inp.my, inp.mx);
      inp.dash = down(gp, m.dash); inp.interact = down(gp, m.use);
      inp.fire = enemies !== down(gp, m.fire);              // mit Gegnern von selbst, die Taste kehrt es um, solange man sie hält
    },
    // „Bereit“ halten: irgendeine Taste
    holding(index) {
      const gp = read()[index];
      return !!gp && gp.buttons.some(b => b.pressed);
    },
    // Für den Zeiger in den Menüs: linker Stick (x, y) und Ziel-Stick (ax, ay). cy: Steuerkreuz hoch/runter
    sticks(index) {
      const gp = read()[index], m = maps[index], val = a => dz((gp.axes[a.axis] || 0) * a.sign);
      return { x: dz(gp.axes[0] || 0), y: dz(gp.axes[1] || 0), ax: m.aim ? val(m.aim.x) : 0, ay: m.aim ? val(m.aim.y) : 0, cy: cross(gp).y };
    },
    all: () => [...read()].filter(gp => gp && known(gp)).map(gp => gp.index),
  };
}
