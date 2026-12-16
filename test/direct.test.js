// Direkte Verbindungen (src/net/direct.js) mit nachgebautem Relay und nachgebautem WebRTC: Reihenfolge beim Wechsel, Rückfall.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { connectDirect } from '../src/net/direct.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));

// Relay: alles kommt nach `delay` ms an, in Reihenfolge
function makeRelay(delay = 15) {
  const all = []; let next = 0, relayed = 0;
  const later = f => setTimeout(f, delay);
  const members = () => all.filter(x => !x.gone).map(x => ({ peer: x.c.peer }));
  const tell = () => { const m = members(); for (const x of all) if (!x.gone) later(() => { x.c.members = m; if (x.o.members) x.o.members(m, m[0].peer); }); };
  const connect = o => {
    const x = { o, gone: false };
    const to = (t, f) => { relayed++; for (const y of all) if (!y.gone && y !== x && (!t || y.c.peer === t)) later(() => f(y)); };
    x.c = { peer: ++next, host: 0, members: [], sent: 0, received: 0,
      send: (data, t) => to(t, y => y.o.msg && y.o.msg(x.c.peer, JSON.parse(JSON.stringify(data)))),
      sendBin: (b, t) => to(t, y => y.o.bin && y.o.bin(x.c.peer, b.slice())),
      close: () => { x.gone = true; tell(); } };
    all.push(x);
    later(() => { if (o.joined) o.joined(x.c); tell(); });
    return x.c;
  };
  return { connect, count: () => relayed };
}

// WebRTC: zwei Gegenstellen finden sich über die Nummer im „sdp“, die Kanäle öffnen kurz nach der Antwort
function makeRTC(opts = {}) {
  const reg = new Map(); let n = 0;
  class DC {
    constructor() { this.readyState = 'connecting'; }
    open() { this.readyState = 'open'; if (this.onopen) this.onopen(); }
    send(x) {
      if (this.readyState !== 'open') throw new Error('zu');
      const p = this.peer, d = typeof x === 'string' ? x : x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength);
      setTimeout(() => { if (p.readyState === 'open' && p.onmessage) p.onmessage({ data: d }); }, 1);
    }
    close() { for (const d of [this, this.peer]) if (d && d.readyState !== 'closed') { d.readyState = 'closed'; if (d.onclose) d.onclose(); } }
  }
  class PC {
    constructor() { this.id = ++n; reg.set(this.id, this); this.connectionState = 'new'; this.remoteDescription = null; }
    createDataChannel() { return (this.dc = new DC()); }
    async createOffer() { return { type: 'offer', sdp: 'pc' + this.id }; }
    async createAnswer() { return { type: 'answer', sdp: 'pc' + this.id }; }
    async setLocalDescription(d) { this.localDescription = d; setTimeout(() => this.onicecandidate && this.onicecandidate({ candidate: { candidate: 'c' + this.id } }), 0); }
    async setRemoteDescription(d) {
      this.remoteDescription = d;
      if (d.type !== 'answer' || opts.never) return;
      const other = reg.get(+d.sdp.slice(2)), theirs = new DC();
      this.dc.peer = theirs; theirs.peer = this.dc; other.dc = theirs;
      other.ondatachannel({ channel: theirs });
      setTimeout(() => { this.dc.open(); theirs.open(); }, 30);
    }
    async addIceCandidate() {}
    close() { this.connectionState = 'closed'; if (this.dc) this.dc.close(); }
  }
  PC.reg = reg;
  return PC;
}

async function pair(RTC, relay) {
  const got = { a: [], b: [] };
  const a = connectDirect({ connect: relay.connect, RTC, stun: [], msg: (f, d) => got.a.push(d.i), bin: (f, b) => got.a.push(b[0]) });
  const b = connectDirect({ connect: relay.connect, RTC, stun: [], msg: (f, d) => got.b.push(d.i), bin: (f, b) => got.b.push(b[0]) });
  await sleep(40);
  return { a, b, got };
}

test('Direkt: Wechsel auf die direkte Leitung, keine Nachricht überholt eine ältere', async () => {
  const relay = makeRelay();
  const { a, b, got } = await pair(makeRTC(), relay);
  for (let i = 0; i < 120; i++) {                           // läuft während des ganzen Wechsels weiter
    if (i % 3) a.send({ i }); else a.sendBin(new Uint8Array([i]));
    b.send({ i });
    await sleep(2);
  }
  await sleep(200);
  const all = Array.from({ length: 120 }, (_, i) => i);
  assert.deepEqual(got.b, all);
  assert.deepEqual(got.a, all);
  assert.equal(a.direct(b.peer), true);
  assert.deepEqual(a.paths(), { direct: 1, relay: 0 });
  const before = relay.count();
  for (let i = 0; i < 10; i++) a.send({ i });
  await sleep(50);
  assert.equal(relay.count(), before, 'nach dem Wechsel läuft nichts mehr über den Relay');
});

test('Direkt: ohne WebRTC und wenn die Leitung nie steht, läuft alles über den Relay', async () => {
  for (const RTC of [null, makeRTC({ never: true })]) {
    const { a, b, got } = await pair(RTC, makeRelay());
    for (let i = 0; i < 30; i++) a.send({ i });
    await sleep(80);
    assert.deepEqual(got.b, Array.from({ length: 30 }, (_, i) => i));
    assert.equal(a.direct(b.peer), false);
  }
});

test('Direkt: reißt die Leitung ab, geht es über den Relay weiter', async () => {
  const RTC = makeRTC();
  const { a, b, got } = await pair(RTC, makeRelay());
  await sleep(150);
  assert.equal(a.direct(b.peer), true);
  for (const pc of RTC.reg.values()) if (pc.dc) pc.dc.close();   // WLAN weg
  assert.equal(a.direct(b.peer), false);
  for (let i = 0; i < 10; i++) a.send({ i });
  await sleep(60);
  assert.deepEqual(got.b, Array.from({ length: 10 }, (_, i) => i));
});
