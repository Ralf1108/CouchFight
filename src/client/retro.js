// C64-Modus fürs Bild: grobe Bildpunkte und nur die 16 Farben des C64. Läuft als Shader auf der Grafikkarte.
// filter() verkleinert das gezeichnete Bild auf C64-Auflösung, rechnet dort jeden Punkt auf die Palette um und
// malt ihn vergrößert zurück. Ohne WebGL bleiben wenigstens die groben Punkte.

// Farben wie am Röhrenfernseher: schwarz, weiß, rot, türkis, lila, grün, blau, gelb, orange, braun, hellrot, drei Grau, hellgrün, hellblau
export const PALETTE = ['000000', 'ffffff', '813338', '75cec8', '8e3c97', '56ac4d', '2e2c9b', 'edf171', '8e5029', '553800', 'c46c71', '4a4a4a', '7b7b7b', 'a9ff9f', '706deb', 'b2b2b2']
  .map(h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255));
export const CELL = 1.5;                                   // Kantenlänge eines Punkts in Welt-Einheiten: Der Raum (480 × 270) wird 320 × 180
export const MONO = 'ui-monospace, Consolas, Menlo, "Roboto Mono", monospace';
export const retro = { on: false };

const VERT = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';
// img enthält bis zu drei Ebenen übereinander gestapelt (Boden, Figuren, Dunkelheit), je size Punkte groß. spec je Ebene: mixing, boost, sprite.
// Die zwei ähnlichsten Farben suchen; liegt der Ton dazwischen, mischt ein Punktraster (4 × 4) beide.
const FRAG = `precision highp float;
uniform sampler2D img; uniform vec2 size, shift; uniform float rows, tall; uniform vec3 spec[3]; uniform vec3 pal[16];
float luma(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
vec3 eye(vec3 c) { float y = luma(c); return vec3(y * 1.25, (c.b - y) * .62, (c.r - y) * .8); }
float two(vec2 q) { q = mod(floor(q), 2.0); return mod(q.x * 2.0 + q.y * 3.0, 4.0); }
vec4 dot4(vec2 at, float row) { return texture2D(img, (clamp(at, vec2(.5), size - .5) + vec2(0.0, row * size.y)) / vec2(size.x, size.y * tall)); }
vec4 layer(vec2 at, float row, vec3 how, float bayer) {
  vec4 t = dot4(at, row);
  if (t.a < mix(.5, .08 + bayer * .9, how.z)) {            // Schatten und Schein werden zum Punktraster, feste Figuren bekommen einen Umriss
    float near = max(max(dot4(at + vec2(1.0, 0.0), row).a, dot4(at - vec2(1.0, 0.0), row).a), max(dot4(at + vec2(0.0, 1.0), row).a, dot4(at - vec2(0.0, 1.0), row).a));
    return vec4(0.0, 0.0, 0.0, how.z * step(.85, near));
  }
  vec3 c = t.rgb / t.a;
  vec3 full = clamp(mix(vec3(luma(c)), c, 1.0 + how.y * .35) * (1.0 + how.y * .12), 0.0, 1.0);
  vec3 want = eye(full), a = pal[0], b = pal[0]; float da = 9.0, db = 9.0;
  for (int i = 0; i < 16; i++) {
    if (distance(c, pal[i]) < .012) return vec4(pal[i], 1.0);   // ist schon eine Palettenfarbe
    vec3 d = eye(pal[i]) - want; float l = dot(d, d);
    if (l < da) { db = da; b = a; da = l; a = pal[i]; } else if (l < db) { db = l; b = pal[i]; }
  }
  da = sqrt(da); db = sqrt(db);
  return vec4(da / (da + db + .0001) * how.x > bayer ? b : a, 1.0);
}
void main() {
  vec2 at = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y), g = floor(at) + shift;
  float bayer = (two(g) * 4.0 + two(g / 2.0) + .5) / 16.0;
  vec4 c = vec4(0.0);
  if (rows > 2.5) c = layer(at, 2.0, spec[2], bayer);
  if (c.a < .5 && rows > 1.5) c = layer(at, 1.0, spec[1], bayer);
  if (c.a < .5) c = layer(at, 0.0, spec[0], bayer);
  gl_FragColor = c;
}`;

let gl = null, at = {}, tried = false;
const screen = typeof document === 'undefined' ? null : document.createElement('canvas');
// Je Größe eine kleine Leinwand: Raum, Anzeige und Figuren wechseln sich in jedem Bild ab, ständiges Umstellen wäre teuer
const smalls = new Map();
function smallFor(w, h) {
  const key = w + 'x' + h;
  if (!smalls.has(key)) {
    if (smalls.size > 11) smalls.clear();
    const c = document.createElement('canvas'); c.width = w; c.height = h; smalls.set(key, c);
  }
  return smalls.get(key);
}

function setup() {
  tried = true;
  gl = screen.getContext('webgl', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true });
  if (!gl) return;
  const prog = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; return; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(gl.getAttribLocation(prog, 'p')); gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  for (const k of ['size', 'shift', 'rows', 'tall', 'spec']) at[k] = gl.getUniformLocation(prog, k);
  gl.uniform3fv(gl.getUniformLocation(prog, 'pal'), PALETTE.flat());
}
if (screen) {
  screen.addEventListener('webglcontextlost', e => { e.preventDefault(); gl = null; });
  screen.addEventListener('webglcontextrestored', setup);
}

// Einen gestapelten Satz Ebenen umrechnen. Liefert das Bild und die Zeile, in der es beginnt, ohne WebGL null. Nur ein Durchlauf je Bild: Jeder Wechsel zwischen Leinwand
// und Shader kostet ein paar Millisekunden, egal wie klein das Bild ist.
function convert(pile, nx, ny, specs, gx = 0, gy = 0) {
  if (!tried) setup();
  if (!gl || gl.isContextLost()) return null;
  if (screen.width < nx || screen.height < ny) { screen.width = Math.max(nx, screen.width); screen.height = Math.max(ny, screen.height); }   // wächst nur
  gl.viewport(0, 0, nx, ny);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pile);
  gl.uniform2f(at.size, nx, ny); gl.uniform2f(at.shift, gx & 3, gy & 3); gl.uniform1f(at.rows, specs.length); gl.uniform1f(at.tall, pile.height / ny);
  gl.uniform3fv(at.spec, [0, 1, 2].flatMap(i => { const { mixing = 0, boost = 0, sprite = 0 } = specs[i] || {}; return [mixing, boost, sprite]; }));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return { img: screen, top: screen.height - ny };         // WebGL zählt von unten
}
// Ausschnitt box der Leinwand verkleinert als Ebene row in den Stapel
function shrink(ctx, pile, nx, ny, row, cell, ox, oy, box) {
  const g = pile.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, row * ny, nx, ny);
  g.save(); g.beginPath(); g.rect(0, row * ny, nx, ny); g.clip();
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'medium';
  g.setTransform(1 / cell, 0, 0, 1 / cell, -ox / cell, -oy / cell + row * ny);
  if (box) g.drawImage(ctx.canvas, ...box, ...box); else g.drawImage(ctx.canvas, 0, 0);
  g.restore();
}

// cell: Kantenlänge eines Punkts in Bildpunkten der Leinwand. mixing: Stärke des Punktrasters, boost: kräftigere Farben,
// sprite: Umriss um Figuren, halb Durchsichtiges als Punktraster.

// Fertig Gemaltes umrechnen: das ganze Bild (Symbole) oder Ausschnitte [x, y, b, h] gleicher Größe (Figuren im Menü). Auch mehrere
// Ausschnitte laufen gestapelt in einem Durchlauf: Mit einem je Figur blieb der Browser ohne Bildratengrenze an der Grafikkarte hängen.
export function filter(ctx, cell, { boxes = [[0, 0, ctx.canvas.width, ctx.canvas.height]], ...spec } = {}) {
  if (!boxes.length) return;
  const [, , w, h] = boxes[0].map(Math.round), nx = Math.ceil(w / cell), ny = Math.ceil(h / cell), pile = smallFor(nx, ny * boxes.length);
  const at = boxes.map(b => [Math.round(b[0]), Math.round(b[1]), w, h]);
  at.forEach((b, i) => shrink(ctx, pile, nx, ny, i, cell, b[0], b[1], b));
  const out = convert(pile, nx, ny * boxes.length, [spec]) || { img: pile, top: 0 };
  ctx.save(); ctx.globalAlpha = 1;
  at.forEach((b, i) => {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath(); ctx.rect(...b); ctx.clip(); ctx.clearRect(...b);
    ctx.setTransform(cell, 0, 0, cell, b[0], b[1]); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(out.img, 0, out.top + i * ny, nx, ny, 0, 0, nx, ny); ctx.restore();
  });
  ctx.restore();
}

// Der Raum in bis zu drei Ebenen. start({ cell, ox, oy, gx, gy }): wo in der Leinwand das Raster beginnt (höchstens 0) und die Nummer des
// ersten Punkts – so klebt das Muster am Boden, wenn die Kamera wandert. take() nimmt, was gerade gemalt ist, als Ebene und leert die Leinwand.
export function createLayers(ctx) {
  const pile = document.createElement('canvas');
  let o, nx, ny, specs = [];
  return {
    start(opts) {
      o = opts; specs = [];
      nx = Math.ceil((ctx.canvas.width - o.ox) / o.cell); ny = Math.ceil((ctx.canvas.height - o.oy) / o.cell);
      if (pile.width !== nx || pile.height !== ny * 3) { pile.width = nx; pile.height = ny * 3; }
    },
    take(spec) {
      shrink(ctx, pile, nx, ny, specs.length, o.cell, o.ox, o.oy);
      specs.push(spec);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore();
    },
    show() {
      const out = convert(pile, nx, ny, specs, o.gx, o.gy);
      ctx.save(); ctx.setTransform(o.cell, 0, 0, o.cell, o.ox, o.oy); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
      if (out) ctx.drawImage(out.img, 0, out.top, nx, ny, 0, 0, nx, ny);
      else specs.forEach((_, i) => ctx.drawImage(pile, 0, i * ny, nx, ny, 0, 0, nx, ny));
      ctx.restore();
    },
  };
}

// Anzeige und Menüs brauchen keinen Filter (in voller Auflösung wäre er teuer): Dort wird jede Malfarbe gleich auf die Palette umgelegt.
const known = new Map();
export function nearest(color) {
  if (typeof color !== 'string') return color;             // Verläufe
  let hit = known.get(color);
  if (hit) return hit;
  let rgb = null, a = 1;
  const h = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color), f = /^rgba?\(([^)]+)\)$/.exec(color);
  if (h) { const s = h[1].length === 3 ? h[1].replace(/./g, '$&$&') : h[1]; rgb = [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16) / 255); }
  else if (f) { const v = f[1].split(',').map(Number); rgb = v.slice(0, 3).map(x => x / 255); if (v.length > 3) a = v[3]; }
  hit = color;
  if (rgb) {
    const eye = c => { const y = c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114; return [y * 1.25, (c[2] - y) * 0.62, (c[0] - y) * 0.8]; }, want = eye(rgb);
    const dist = c => eye(c).reduce((s, x, i) => s + (x - want[i]) ** 2, 0);
    const p = PALETTE.reduce((b, c) => dist(c) < dist(b) ? c : b).map(x => Math.round(x * 255));
    hit = `rgba(${p},${a})`;
  }
  if (known.size > 800) known.clear();                     // blinkende Farben haben immer neue Deckkraft
  known.set(color, hit);
  return hit;
}
// Schrift braucht mehr Kontrast als Flächen: Helles kommt in einen von sechs hellen Tönen (die Palette hat kein helles Rot und Lila), Dunkles bleibt wie bei nearest().
// hsl(), damit nearest() sie unverändert durchlässt.
const INKS = [['#ffffff', '0, 0%, 100%'], ['#edf171', '62, 82%, 69%'], ['#a9ff9f', '114, 100%, 81%'], ['#75cec8', '176, 60%, 72%'], ['#ff9a90', '5, 100%, 82%'], ['#b9a8ff', '252, 100%, 85%']]
  .map(([h, hsl]) => [[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), hsl]);
const inks = new Map();
// Liefert die Schriftfarbe oder null, wenn sie dunkel ist (dunkle Schrift auf hellem Knopf)
export function ink(color) {
  if (inks.has(color)) return inks.get(color);
  const h = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color), f = /^rgba?\(([^)]+)\)$/.exec(color);
  let c = null, a = 1, hit = null;
  if (h) { const s = h[1].length === 3 ? h[1].replace(/./g, '$&$&') : h[1]; c = [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16) / 255); }
  else if (f) { const v = f[1].split(',').map(Number); c = v.slice(0, 3).map(x => x / 255); if (v.length > 3) a = v[3]; }
  const luma = x => x[0] * 0.299 + x[1] * 0.587 + x[2] * 0.114;
  if (c && luma(c) > 0.35) {
    const tone = x => { const y = luma(x); return [y * 0.5, x[2] - y, x[0] - y]; }, want = tone(c), far = x => tone(x).reduce((s, v, i) => s + (v - want[i]) ** 2, 0);
    hit = `hsla(${INKS.reduce((b, i) => (far(i[0]) < far(b[0]) ? i : b))[1]}, ${Math.max(a, 0.9)})`;
  }
  if (inks.size > 800) inks.clear();
  inks.set(color, hit);
  return hit;
}
// Liefert on(ja/nein): ab dann malt diese Leinwand Flächen und Linien nur in Palettenfarben
export function snapper(ctx) {
  let active = false, ready = false;
  return on => {
    active = on;
    if (ready || !on) return;
    ready = true;
    for (const k of ['fillStyle', 'strokeStyle']) {
      const d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, k);
      Object.defineProperty(ctx, k, { configurable: true, get() { return d.get.call(ctx); }, set(v) { d.set.call(ctx, active ? nearest(v) : v); } });
    }
  };
}

// Zeilen der Röhre: jede Punktzeile hat unten einen etwas dunkleren Strich. Ab drei Bildpunkten je Zeile, sonst flimmert es.
export function scanlines(ctx, cell, oy = 0) {
  if (cell < 3) return;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = 'rgba(0,0,0,.16)';
  ctx.beginPath();
  const h = Math.max(1, Math.round(cell * 0.3));
  for (let y = oy + cell; y - h < ctx.canvas.height; y += cell) ctx.rect(0, Math.round(y) - h, ctx.canvas.width, h);
  ctx.fill(); ctx.restore();
}
