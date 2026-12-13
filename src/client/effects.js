// Benutzbare Möbel: Leuchten, solange sie bereit sind, und was passiert, wenn man sie benutzt. Nur Darstellung.
import { GEAR } from '../sim/data.js';
import { gearReady, gearSpot } from '../sim/gear.js';

const FLAMES = ['#ff5a2e', '#ff8a3c', '#ffc24a', '#fff0a8'];
const hash = k => { const v = Math.sin(k * 127.1) * 43758.5; return v - Math.floor(v); };   // fest je Teilchen, nicht zufällig

export function createEffects(ctx) {
  const dot = (x, y, r, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, 6.2832); ctx.fill(); };
  const ring = (x, y, r, col, lw) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, 6.2832); ctx.stroke(); };
  const each = (state, f) => state.room.furni.forEach((_, i) => { if (GEAR[state.room.furni[i][0]]) f(i, gearSpot(state.room, i)); });
  // läuft gerade: Alter in Ticks, Fortschritt 0–1 und Sichtbarkeit (blendet am Ende aus)
  const active = (state, f) => {
    for (const i in state.room.gear || {}) {
      const st = state.room.gear[i];
      if (st.t <= 0 || !state.room.furni[i]) continue;
      const g = gearSpot(state.room, +i), def = GEAR[g.kind], age = def.time - st.t;
      g.as = def.like || g.kind;                           // wirkt und sieht aus wie dieses Möbel
      f(g, def, age, age / def.time, Math.min(1, st.t / 25));
    }
  };

  // Schein hinter dem Möbel
  function glow(state) {
    each(state, (i, g) => {
      if (!gearReady(state.room, i)) return;
      const near = state.players.some(p => p.alive && Math.hypot(p.x - g.x, p.y - g.y) < 45);
      const a = near ? 0.85 : 0.42 + Math.sin(state.tick / 16 + i) * 0.16, R = g.w / 2 + 13, up = g.y < 26 ? 2 : 4;
      ctx.save(); ctx.translate(g.x, g.y - up); ctx.scale(1, (g.h / 2 + 17) / R);
      const q = ctx.createRadialGradient(0, 0, R * 0.45, 0, 0, R);
      q.addColorStop(0, `rgba(255,226,120,${a})`); q.addColorStop(1, 'rgba(255,226,120,0)');
      dot(0, 0, R, q); ctx.restore();
    });
  }
  // Funkeln davor
  function twinkle(state) {
    each(state, (i, g) => {
      if (!gearReady(state.room, i)) return;
      for (let k = 0; k < 2; k++) {
        const q = state.tick / 70 + i * 0.37 + k * 0.5, n = Math.floor(q), f = q - n, r = Math.sin(f * 3.1416) * 3.4;
        const x = g.x + (hash(n * 3 + i + k * 7) - 0.5) * (g.w - 2), y = g.y - g.h / 2 - 5 + hash(n * 5 + i + k) * (g.h + 1);
        ctx.fillStyle = '#fffbe0'; ctx.beginPath();
        for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4, l = j % 2 ? r * 0.28 : r; ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); }
        ctx.fill();
      }
    });
  }

  // Was am Boden liegt: Wasser, Reichweite von Ringen
  function under(state) {
    active(state, (g, def, age, k, fade) => {
      if (g.as === 'toilet') {
        const R = def.range * Math.min(1, age / 50);
        ctx.globalAlpha = fade * 0.62; dot(g.x, g.y, R, '#3f9fd8'); ctx.globalAlpha = fade * 0.5; dot(g.x, g.y, R * 0.8, '#6cc3ec');
        for (let j = 0; j < 4; j++) { const q = (age / 70 + j / 4) % 1; ctx.globalAlpha = fade * (1 - q) * 0.8; ring(g.x, g.y, R * q, '#e6f8ff', 1.6); }
        ctx.globalAlpha = fade;
        for (let j = 0; j < 10; j++) { const a = hash(j) * 6.28, q = (age / 60 + hash(j + 9)) % 1; dot(g.x + Math.cos(a) * R * q, g.y + Math.sin(a) * R * q, 1.8, '#f4fcff'); }
        ctx.globalAlpha = 1;
      } else if (g.as === 'stove') {
        ctx.globalAlpha = 0.22 * fade; dot(g.x, g.y, def.range, '#ff7a2e'); ctx.globalAlpha = 1;
      } else if (g.as === 'shower') {
        ctx.globalAlpha = 0.18 * fade; dot(g.x, g.y, def.range, '#fff'); ctx.globalAlpha = 0.5 * fade; ring(g.x, g.y, def.range, '#e6f6fa', 1); ctx.globalAlpha = 1;
      } else if (g.as === 'barrel') {
        ctx.globalAlpha = 0.12 + 0.15 * k; dot(g.x, g.y, def.range, '#ffc24a'); ctx.globalAlpha = 0.6; ring(g.x, g.y, def.range * k, '#ffc24a', 1.2); ctx.globalAlpha = 1;
      }
    });
  }

  // Was in der Luft ist: Flammen, Dampf, Wellen, Herzen
  function over(state) {
    active(state, (g, def, age, k, fade) => {
      ctx.save();
      if (g.as === 'stove') {
        const R = def.range * Math.min(1, 0.3 + age / 22);
        for (let j = 0; j < 72; j++) {
          const a = j / 72 * 6.2832 + age * 0.03, q = (age / 24 + hash(j)) % 1, d = R * (0.3 + 0.7 * q);
          ctx.globalAlpha = fade * (1 - q * 0.7); dot(g.x + Math.cos(a) * d, g.y + Math.sin(a) * d - 3, 6.5 * (1 - q * 0.55), FLAMES[3 - Math.floor(q * 4)]);
        }
      } else if (g.as === 'hearth') {
        for (let j = 0; j < 44; j++) {
          const q = (age / 26 + hash(j)) % 1, d = def.range * q * Math.min(1, age / 20);
          ctx.globalAlpha = fade * (1 - q * 0.65); dot(g.x + (hash(j + 50) - 0.5) * (12 + 40 * q), g.y + 4 + d, 4 + 6 * q, FLAMES[3 - Math.floor(q * 4)]);
        }
      } else if (g.as === 'shower') {
        for (let j = 0; j < 26; j++) {
          const a = hash(j) * 6.28 + age * 0.004 * (j % 2 ? 1 : -1), d = Math.sqrt(hash(j + 30)) * def.range * 0.85;
          ctx.globalAlpha = fade * Math.min(1, age / 30) * (0.2 + 0.07 * Math.sin(age / 20 + j)); dot(g.x + Math.cos(a) * d, g.y + Math.sin(a) * d, 11 + hash(j + 60) * 7, '#f4fbfd');
        }
      } else if (g.as === 'fridge') {
        ctx.globalAlpha = 1 - k; ring(g.x, g.y, def.range * k, '#bfeaff', 6); ring(g.x, g.y, def.range * k * 0.8, '#fff', 2);
        ctx.strokeStyle = '#eafaff'; ctx.lineWidth = 1;
        for (let j = 0; j < 22; j++) {
          const a = hash(j) * 6.28, d = def.range * k * (0.4 + 0.6 * hash(j + 20)), x = g.x + Math.cos(a) * d, y = g.y + Math.sin(a) * d;
          ctx.beginPath(); for (let m = 0; m < 3; m++) { const b = m * 1.047 + k; ctx.moveTo(x - Math.cos(b) * 3, y - Math.sin(b) * 3); ctx.lineTo(x + Math.cos(b) * 3, y + Math.sin(b) * 3); } ctx.stroke();
        }
      } else if (g.as === 'tv') {
        for (let j = 0; j < 3; j++) { const q = (age / 90 + j / 3) % 1; ctx.globalAlpha = fade * (1 - q) * 0.4; ring(g.x, g.y - 8, 20 + q * 250, ['#8fd0ff', '#ff9aa8', '#9be564'][j], 3); }
        ctx.globalAlpha = fade * 0.85;
        if (g.kind === 'tv') for (let j = 0; j < 40; j++) { const v = hash(j + Math.floor(age / 3) * 41) * 255 | 0; ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(g.x - 13.5 + (j % 10) * 2.7, g.y - 21.5 + Math.floor(j / 10) * 3.75, 2.7, 3.75); }   // Bildrauschen
      } else if (g.as === 'boiler') {
        ctx.globalAlpha = 1 - k; ring(g.x, g.y, def.range * k, '#ffe9c8', 9 * (1 - k) + 1); ring(g.x, g.y, def.range * k * 0.75, '#ff9b42', 4);
        for (let j = 0; j < 18; j++) { const a = j / 18 * 6.28; dot(g.x + Math.cos(a) * def.range * k, g.y + Math.sin(a) * def.range * k, 7 * (1 - k * 0.5), 'rgba(245,245,250,.55)'); }
      } else if (g.as === 'barrel') {
        const x = g.x + Math.sin(age) * 1.5, r = 2.5 + hash(age) * 2.5;
        dot(x, g.y - 12, r + 2, 'rgba(255,138,60,.6)'); dot(x, g.y - 12, r, '#fff0a8');
        if (age % 12 < 6) { ctx.globalAlpha = 0.35; dot(g.x, g.y - 1, 9, '#ff5a2e'); }
      } else if (def.heal) {
        for (let j = 0; j < 5; j++) {
          const q = Math.min(1, k * 1.2 + hash(j) * 0.2), x = g.x + (hash(j + 3) - 0.5) * g.w * 0.8, y = g.y - 6 - q * 26;
          ctx.globalAlpha = 1 - q; ctx.fillStyle = '#ff5d73'; ctx.beginPath(); ctx.moveTo(x, y + 3.4); ctx.bezierCurveTo(x - 5.4, y - 0.4, x - 2.6, y - 4.2, x, y - 1.3); ctx.bezierCurveTo(x + 2.6, y - 4.2, x + 5.4, y - 0.4, x, y + 3.4); ctx.fill();
        }
      } else if (g.as === 'bench') {
        for (let j = 0; j < 12; j++) { const a = -0.3 - hash(j) * 2.5, d = 26 * k * (0.5 + hash(j + 8)); ctx.globalAlpha = 1 - k; dot(g.x + Math.cos(a) * d, g.y - 4 + Math.sin(a) * d + 18 * k * k, 1.4, '#ffd65a'); }
      }
      ctx.restore();
    });
  }
  // Feuer macht im Dunkeln Licht
  const lights = state => { const out = []; active(state, (g, def) => { if (g.as === 'stove' || g.as === 'hearth') out.push({ x: g.x, y: g.y + (g.as === 'hearth' ? 50 : 0), v: def.range + 20, a: 0.9 }); }); return out; };
  return { glow, twinkle, under, over, lights };
}
