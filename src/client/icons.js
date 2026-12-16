// Sinnbilder der Verbesserungen (grüner Kreis) und Verschlechterungen (roter Kreis), wie sie am Boden liegen.
// Jedes passt in einen Kreis mit Radius 7 um (x, y). c: gemeinsame Formen des Renderers.
export function createIcons(ctx, { circle, heart, coin }) {
  // Plus (grün) oder Minus (rot) für die Ecke des Schilds, r: Radius
  function signMark(x, y, r, plus) {
    ctx.fillStyle = plus ? '#2fae4a' : '#e0303f'; circle(x, y, r); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(x - r * 0.6, y - r * 0.17, r * 1.2, r * 0.34);
    if (plus) ctx.fillRect(x - r * 0.17, y - r * 0.6, r * 0.34, r * 1.2);
  }

  // Sinnbild einer Verbesserung auf dunkler Scheibe
  function upgradeIcon(id, x, y) {
    ctx.fillStyle = '#1d3a2a'; circle(x, y, 7); ctx.fill(); ctx.strokeStyle = '#9be564'; ctx.lineWidth = 0.9; ctx.stroke();
    const ink = '#f4fbe8', L = (...p) => { ctx.beginPath(); for (let i = 0; i < p.length; i += 2) ctx.lineTo(p[i] + x, p[i + 1] + y); };
    ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = 1.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const shoe = () => { L(-4, -2.5, -4, 2, 4.2, 2, 4.2, 0.4, 1, -0.4, -0.6, -2.5); ctx.closePath(); ctx.fill(); };
    if (id === 'swift') { shoe(); ctx.strokeStyle = '#9be564'; ctx.lineWidth = 0.9; for (const o of [-1.4, 1]) { L(-6.5, o, -5, o); ctx.stroke(); } }
    else if (id === 'shoes') { shoe(); ctx.fillStyle = '#f7d154'; L(1.2, -5.5, -1, -1.6, 0.6, -1.6, -0.6, 1.4, 2.6, -2.8, 1, -2.8); ctx.fill(); }
    else if (id === 'sharp') { L(-3.4, 3.4, 3, -3); ctx.lineWidth = 1.8; ctx.stroke(); ctx.lineWidth = 1.1; L(-4.2, 1, -1, 4.2); ctx.stroke(); L(3, -3, 4.6, -4.6, 3.8, -1.8); ctx.closePath(); ctx.fill(); }
    else if (id === 'heart') heart(x, y + 0.3, 4.4, '#ff5d73', '#7d1f33');
    else if (id === 'rapid') { for (const o of [-3.6, 0, 3.6]) { circle(x + o, y, 1.3); ctx.fill(); } ctx.lineWidth = 0.8; L(-5.4, -3, 5.4, -3); ctx.stroke(); L(-5.4, 3, 5.4, 3); ctx.stroke(); }
    else if (id === 'scope') { ctx.lineWidth = 1; circle(x, y, 3.6); ctx.stroke(); for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { L(a * 2.2, b * 2.2, a * 5.2, b * 5.2); ctx.stroke(); } circle(x, y, 0.8); ctx.fill(); }
    else if (id === 'extra') { for (const o of [-2.2, 2.2]) { L(-3.6, o, 1.6, o); ctx.stroke(); circle(x + 3.4, y + o, 1.4); ctx.fill(); } }
    else if (id === 'leech') { heart(x - 1, y + 0.6, 3.6, '#ff5d73', '#7d1f33'); ctx.fillStyle = ink; ctx.beginPath(); ctx.moveTo(x + 3.6, y - 4.6); ctx.lineTo(x + 4.8, y - 2.4); ctx.arc(x + 3.6, y - 2, 1.25, -0.3, 3.44); ctx.closePath(); ctx.fill(); }
    else if (id === 'magnet') {
      ctx.lineCap = 'butt'; ctx.lineWidth = 2.4; ctx.strokeStyle = '#e0483e'; ctx.beginPath(); ctx.moveTo(x - 2.8, y + 1.4); ctx.lineTo(x - 2.8, y - 0.6); ctx.arc(x, y - 0.6, 2.8, Math.PI, 0); ctx.lineTo(x + 2.8, y + 1.4); ctx.stroke();
      ctx.strokeStyle = ink; for (const o of [-2.8, 2.8]) { ctx.beginPath(); ctx.moveTo(x + o, y + 1.4); ctx.lineTo(x + o, y + 3.8); ctx.stroke(); }
    } else if (id === 'pillow') { L(0, -4.4, 3.8, -2.8, 3.8, 0.6, 0, 4.6, -3.8, 0.6, -3.8, -2.8); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#1d3a2a'; ctx.lineWidth = 0.9; L(0, -2.6, 0, 2.6); ctx.stroke(); }
    else if (id === 'ram') { circle(x - 1.8, y, 2.2); ctx.fill(); ctx.lineWidth = 1; for (const a of [-0.7, 0, 0.7]) { L(1.6 * Math.cos(a) + 1, 1.6 * Math.sin(a), 4.6 * Math.cos(a) + 1, 4.6 * Math.sin(a)); ctx.stroke(); } }
    else if (id === 'spring') { ctx.lineWidth = 1.1; L(-3, 4, 3, 2.4, -3, 0.8, 3, -0.8, -3, -2.4, 3, -4); ctx.stroke(); }
    else if (id === 'drill') { L(-5, 0, 2, 0); ctx.stroke(); L(1.6, -2.4, 5, 0, 1.6, 2.4); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#ff9aa8'; ctx.lineWidth = 1; for (const o of [-2.6, 0]) { L(o, -3.4, o, 3.4); ctx.stroke(); } }
    else if (id === 'bang') { ctx.fillStyle = '#ff9b42'; ctx.beginPath(); for (let j = 0; j < 16; j++) { const a = j * 0.3927, d = j % 2 ? 2.2 : 5; ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } ctx.fill(); ctx.fillStyle = '#fff3b0'; circle(x, y, 1.5); ctx.fill(); }
    else if (id === 'clover') { ctx.fillStyle = '#5fd36a'; for (let k = 0; k < 4; k++) { const a = k * 1.5708 + 0.785; circle(x + Math.cos(a) * 2.5, y - 0.6 + Math.sin(a) * 2.5, 2.1); ctx.fill(); } ctx.strokeStyle = '#5fd36a'; ctx.lineWidth = 1; L(0, 0, 1.6, 5); ctx.stroke(); }
    else { ctx.fillRect(x - 1.2, y - 4, 2.4, 8); ctx.fillRect(x - 4, y - 1.2, 8, 2.4); }
  }

  // Verschlechterungen: gezeichnet um den Nullpunkt, deshalb ohne x und y in den Formen
  const INK = '#ffeef0', RED = '#ff5d73', GREY = '#a9a3b5', DARK = '#3d1620';
  const P = (...p) => { ctx.beginPath(); for (let i = 0; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); };
  const line = (color, w, ...p) => { P(...p); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke(); };
  const fill = (color, ...p) => { P(...p); ctx.closePath(); ctx.fillStyle = color; ctx.fill(); };
  const dot = (x, y, r, color) => { circle(x, y, r); ctx.fillStyle = color; ctx.fill(); };
  const ring = (x, y, r, color, w, a = 0, b = 6.2832) => { ctx.beginPath(); ctx.arc(x, y, r, a, b); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke(); };
  const shoe = (dx = 0, dy = 0, color = INK) => fill(color, dx - 4, dy - 2.5, dx - 4, dy + 2, dx + 4.2, dy + 2, dx + 4.2, dy + 0.4, dx + 1, dy - 0.4, dx - 0.6, dy - 2.5);
  const face = (color, r) => { dot(0, 0, r, color); for (const o of [-1.4, 1.4]) { dot(o, 0.2, 0.75, '#20151a'); line('#20151a', 0.8, o * 1.7, -1.9, o * 0.5, -1.1); } };
  const FAULT = {
    lead: () => { ring(0, -3.1, 1.5, INK, 1.1); fill(GREY, -2.6, -2, 2.6, -2, 4.4, 4.2, -4.4, 4.2); line(DARK, 1, -1.8, 1.4, 1.8, 1.4); },          // Gewicht
    dull: () => { line(INK, 1.8, -3.2, 3.2, -0.4, 0.4); line(INK, 1.1, -4.2, 1, -1, 4.2); line(GREY, 1.8, 1.6, 0.4, 3.8, 1.8); line(RED, 0.8, 0.4, -1.2, 1.4, -2.4); line(RED, 0.8, -1.4, -1.4, -1.8, -3); },   // zerbrochenes Schwert
    bag: () => { fill('#b98558', -1.8, -2.6, 1.8, -2.6, 4.2, 1.2, 2.8, 3, -2.8, 3, -4.2, 1.2); line('#b98558', 1.4, -2, -4, 0, -2.8, 2, -4); dot(0.8, 1.6, 1.3, DARK); coin(0.8, 4.6, 1.4); },   // Beutel mit Loch
    glass: () => { heart(0, 0.3, 4.4, '#bfe3f5', '#5f8fa6'); line('#2b4a5a', 0.9, 0.2, -2.6, -1, -0.6, 0.8, 0.8, -0.4, 3); },                       // gesprungenes Herz
    shake: () => { dot(-3.8, 0, 1.4, INK); for (const k of [-1, 0, 1]) line(k ? RED : INK, 0.9, -2, k * 0.4, -0.2, k * 1.6 + 0.7, 1.4, k * 2.2 - 0.7, 3, k * 3.4 + 0.5, 4.6, k * 3.8 - 0.4); },   // verwackelte Schüsse
    fog: () => { ctx.beginPath(); ctx.moveTo(-5, 0); ctx.quadraticCurveTo(0, -5, 5, 0); ctx.quadraticCurveTo(0, 5, -5, 0); ctx.fillStyle = GREY; ctx.fill(); dot(0, 0, 1.8, DARK); line(DARK, 2.2, -4, 4, 4, -4); line(RED, 1.1, -4, 4, 4, -4); },   // trübes Auge
    slow: () => { line(INK, 1.1, -3.2, -4.2, 3.2, -4.2); line(INK, 1.1, -3.2, 4.2, 3.2, 4.2); fill(GREY, -2.6, -3.6, 2.6, -3.6, 0, 0); fill('#f7d154', -2.6, 3.6, 2.6, 3.6, 0, 0.8); line(INK, 0.7, 0, -0.4, 0, 1.6); },   // Sanduhr
    curse: () => { heart(0, 0.3, 4.4, '#15101a', GREY); line(RED, 1.2, -1.8, -1.6, 1.8, 2); line(RED, 1.2, 1.8, -1.6, -1.8, 2); },                    // schwarzes Herz
    socks: () => { fill(INK, -2.4, -4.4, 1.2, -4.4, 1.2, 0.2, 4.2, 1.8, 4.2, 3.4, -1, 3.4, -2.4, 1.6); line(RED, 1, -2.4, -3, 1.2, -3); line(RED, 1, -2.4, -1.2, 1.2, -1.2); line('#9fdcff', 0.9, -4.6, 5, 4, 5); },   // Socke auf Eis
    brood: () => { for (const [a, b] of [[-1, -1], [1, 1], [-1, 1]]) dot(a * 4, b * 4, 1.2, RED); dot(1.6, -4.8, 1.2, RED); face('#d9a3a8', 3.2); },   // wütendes Krümelgesicht, schießt
    cramp: () => { shoe(0, 0.4); line(DARK, 1.7, -4.4, -3, 4.2, 4); line(RED, 1, -4.4, -3, 4.2, 4); },                                                       // Schuh, durchgestrichen
    breeze: () => { for (const [o, l] of [[-2.8, 3], [0, 0.8], [2.8, 3]]) line(INK, 0.9, -5, o, -5 + l + 2.4, o); dot(2.6, 0, 2.3, '#ff2e63'); dot(2.6, 0, 1, '#ffd0da'); },   // rasende Kugel
    usury: () => { coin(-1.6, 1, 3); fill(RED, 3.2, -2, 5.4, 1, 4, 1, 4, 4.2, 2.4, 4.2, 2.4, 1, 1, 1); },                                              // Münze, Preis steigt
    skin: () => { P(0, -4.6, 3.9, -3, 3.9, 0.6, 0, 4.6, -3.9, 0.6, -3.9, -3); ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke(); line(RED, 1, 0.8, -4, -1, -1, 1, 0.6, -0.4, 4); },   // dünner Schild mit Riss
    breath: () => { line(INK, 1.4, -5, 0, -1.4, 0); fill(INK, -1.8, -2, 1, 0, -1.8, 2); line(RED, 1.3, 2, -3.4, 2, 3.4); for (const o of [3.6, 5.2]) dot(o, 0, 0.5, GREY); },   // Pfeil endet früh
    moth: () => { for (const k of [-1, 1]) { fill('#c9b48a', 0, -1.6, k * 4.8, -4, k * 4.4, 0, k * 1, 1); fill('#a58f66', 0, 0, k * 3.4, 0.8, k * 2.4, 3, k * 0.4, 1.6); } line('#4a3b2a', 1.4, 0, -2.2, 0, 2); line('#4a3b2a', 0.6, -1.6, -5, 0, -2.4, 1.6, -5); coin(0, 4, 1.6); },   // Motte mit Münze
    lure: () => { fill('#e0b46a', -5, -0.4, 1.4, 0.2, 4, -0.6, 3.4, 3.4, -3, 3.4); dot(2.2, -1.8, 2, '#4f9a5a'); fill('#f7a23b', 3.8, -2.4, 5.8, -1.4, 3.8, -0.8); dot(2.6, -2.2, 0.5, '#fff'); line(INK, 0.7, -2.6, 1.6, 0.8, 2); },   // Lockente
    satchel: () => { ring(0, -1.6, 2.4, INK, 1, Math.PI, 0); fill('#8a5a2b', -4.4, -1.6, 4.4, -1.6, 4, 4, -4, 4); fill('#b98558', -4.4, -1.6, 4.4, -1.6, 2.6, 1.4, -2.6, 1.4); dot(0, 1.2, 0.8, '#f7d154'); },   // Umhängetasche
    pockets: () => { coin(-2, -2, 1.6); coin(1.8, -2.4, 1.6); coin(0, -3.4, 1.6); fill('#5f7fa6', -4.2, -1, 4.2, -1, 4.2, 2, 0, 4.8, -4.2, 2); line(INK, 0.7, -3.2, 0.4, 3.2, 0.4); },   // Hosentasche voller Münzen
    toll: () => { fill('#8a5a2b', -4.4, -4, 0.8, -4, 0.8, 4.2, -4.4, 4.2); line(INK, 0.8, -4.4, 4.2, -4.4, -4, 0.8, -4, 0.8, 4.2); dot(-0.4, 0.4, 0.6, '#f7d154'); coin(3.2, 2.4, 2); },   // Tür mit Münze
    trefoil: () => { for (let k = 0; k < 3; k++) { const a = k * 2.0944 - 1.5708; dot(Math.cos(a) * 2.4, -0.8 + Math.sin(a) * 2.4, 2.1, '#7f9a5a'); } line('#7f9a5a', 1, 0, -0.6, 1.4, 5); line(RED, 1.1, -4.6, 4.2, 4.6, -4.2); },   // welkes Kleeblatt
    hyper: () => { for (const o of [-2.2, 0, 2.2]) line(INK, 0.9, -5.6, o, -3.4, o); ctx.save(); ctx.translate(1.4, 0); face('#e6a35c', 3.2); ctx.restore(); },   // rennendes Gesicht
  };
  function faultIcon(id, x, y) {
    ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    dot(0, 0, 7, DARK); ctx.strokeStyle = RED; ctx.lineWidth = 0.9; ctx.stroke();
    if (FAULT[id]) FAULT[id]();
    ctx.restore();
  }

  return { upgradeIcon, faultIcon, signMark, faults: Object.keys(FAULT) };
}
