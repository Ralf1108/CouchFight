// Ein Zeiger für alle Gamepads in Auswahl, Lexikon und Abfragen: Jeder Spieler bewegt ihn mit beiden Sticks, „Benutzen“ klickt.
// Nötig, wo es weder Maus noch Finger gibt (Browser am Fernseher oder auf der Konsole).
const SIZE = 48, CROSS_IN = 1.1;                            // so viele Sekunden quer über die längere Seite

// image(): Bild des gewählten Fadenkreuzes, tap(dev, x, y): Klick dieses Gamepads auf das Spielfeld
export function createPadCursor({ pads, image, tap }) {
  const el = document.createElement('img');
  el.className = 'padcur'; el.alt = ''; el.hidden = true;
  document.body.append(el);
  let x = innerWidth / 2, y = innerHeight / 2;
  const show = on => { if (el.hidden === on) { el.hidden = !on; document.documentElement.classList.toggle('padcursor', on); } };   // die Klasse blendet den Mauszeiger aus
  addEventListener('mousemove', e => { if (e.movementX || e.movementY) show(false); });

  return {
    // active: gerade gibt es etwas zu klicken. leftOnly: Der Ziel-Stick wird zum Scrollen gebraucht.
    update(dt, active, leftOnly) {
      if (!active) return show(false);
      let dx = 0, dy = 0;
      for (const i of pads.all()) {
        const s = pads.sticks(i);
        dx += s.x + (leftOnly ? 0 : s.ax); dy += s.y + (leftOnly ? 0 : s.ay);
      }
      const len = Math.hypot(dx, dy);
      if (len > 0.2) {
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
    hide: () => show(false),
    // Klick an der Stelle des Zeigers. false: Er ist nicht zu sehen, dann gilt die Taste als Bestätigung.
    click(dev) {
      if (el.hidden) return false;
      const at = document.elementFromPoint(x, y), b = at && at.closest('button, a');
      if (b) { if (!b.disabled) b.click(); } else if (at && at.id === 'game') tap(dev, x, y);
      return true;
    },
  };
}
