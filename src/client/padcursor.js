// Ein Zeiger für alle Gamepads in Auswahl, Lexikon und Abfragen: Jeder Spieler bewegt ihn mit beiden Sticks, jede Taste klickt.
// Nötig, wo es weder Maus noch Finger gibt (Browser am Fernseher oder auf der Konsole).
const SIZE = 48, CROSS_IN = 1.1;                            // so viele Sekunden quer über die längere Seite

// image(): Bild des gewählten Fadenkreuzes, home(): wo er erscheint, tap(dev, x, y): Klick dieses Gamepads auf das Spielfeld
export function createPadCursor({ pads, image, home, tap }) {
  const el = document.createElement('img');
  el.className = 'padcur'; el.alt = ''; el.hidden = true;
  document.body.append(el);
  let wait = false;                                         // ein Stick ist noch vom Einrichten oder Spielen gedrückt: erst loslassen
  let x = 0, y = 0, known = 0;                              // known: so viele Gamepads waren zuletzt da; 0 außerhalb der Menüs
  const show = on => { if (el.hidden === on) { el.hidden = !on; document.documentElement.classList.toggle('padcursor', on); } };   // die Klasse blendet den Mauszeiger aus
  addEventListener('mousemove', e => { if (e.movementX || e.movementY) show(false); });

  return {
    // active: gerade gibt es etwas zu klicken. leftOnly: Der Ziel-Stick wird zum Scrollen gebraucht.
    update(dt, active, leftOnly) {
      const ids = active ? pads.all() : [];
      if (!ids.length) { known = 0; return show(false); }
      if (!known) ({ x, y } = home() || { x: innerWidth / 2, y: innerHeight / 2 });
      if (ids.length > known) { show(true); wait = true; }
      known = ids.length;
      let dx = 0, dy = 0;
      for (const i of ids) {
        const s = pads.sticks(i);
        dx += s.x + (leftOnly ? 0 : s.ax); dy += s.y + (leftOnly ? 0 : s.ay);
      }
      const len = Math.hypot(dx, dy);
      if (len <= 0.2) wait = false;
      else if (!wait) {
        const v = Math.min(1, len) ** 1.6 * Math.max(innerWidth, innerHeight) / CROSS_IN * Math.min(dt, 50) / 1000;   // leicht gedrückt: langsam und genau
        x += dx / len * v; y += dy / len * v;
        show(true);
      }
      x = Math.max(2, Math.min(innerWidth - 2, x)); y = Math.max(2, Math.min(innerHeight - 2, y));
      if (el.hidden) return;
      const src = image().src;
      if (el.src !== src) el.src = src;
      el.style.transform = `translate(${x - SIZE / 2}px, ${y - SIZE / 2}px)`;
    },
    // Klick an der Stelle des Zeigers. Hat die Maus ihn ausgeblendet, holt der Druck ihn nur zurück.
    click(dev) {
      if (el.hidden) return known && show(true);
      const at = document.elementFromPoint(x, y), b = at && at.closest('button, a');
      if (b) { if (!b.disabled) b.click(); } else if (at && at.id === 'game') tap(dev, x, y);
    },
  };
}
