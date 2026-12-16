// Direkte Verbindungen (WebRTC) neben dem Relay – ein eigenständiger Baustein ohne Bezug zum Spiel, auch für andere Spiele.
//
// Der Relay bleibt Treffpunkt und Rückfall: Über ihn finden sich die Geräte und tauschen die Daten für den Verbindungsaufbau aus.
// Danach baut jedes Paar im Raum eine direkte Leitung auf (Datenkanal, zuverlässig und in Reihenfolge, wie über den Relay).
// Steht sie, laufen die Nachrichten zwischen diesen beiden direkt, sonst weiter über den Relay. Im selben WLAN verlassen sie
// so das Haus nicht. Für das Spiel ändert sich nichts: connectDirect() hat dieselbe Schnittstelle wie connect() aus relay.js.
//
// o: wie bei connect(), dazu
//   connect  die Relay-Verbindung, Pflicht (meist connect aus relay.js)
//   stun     Liste der STUN-Server (Vorgabe STUN, [] = nur im selben Netz)
//   RTC      RTCPeerConnection (Vorgabe: die des Browsers; fehlt sie, läuft alles über den Relay)
//   wait     ms, die ein Partner für den Wechsel auf die direkte Leitung hat (Vorgabe 4000)
// Ergebnis: wie bei connect(), dazu direct(peer) (läuft es zu diesem Partner direkt?) und paths() ({ direct, relay }).
//
// Reihenfolge beim Wechsel: Steht die Leitung, schickt jede Seite „go“ über den Relay und hält ihre weiteren Nachrichten zurück.
// Kommt „go“ beim Partner an, hat er alles verarbeitet, was vorher über den Relay kam, und antwortet „ok“ über die neue Leitung.
// Erst dann geht der Rückstau direkt hinaus. So überholt keine Nachricht eine ältere. Reißt die Leitung ab, geht es über den Relay weiter.

export const STUN = ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'];
const TAG = '$rtc';                                         // Kennung der Nachrichten dieses Bausteins über den Relay

export function connectDirect(o) {
  const RTC = o.RTC === undefined ? globalThis.RTCPeerConnection : o.RTC;
  const stun = o.stun || STUN, wait = o.wait || 4000;
  const links = new Map();                                  // Partner -> { pc, dc, state: 'relay' | 'wait' | 'direct', queue, ice, okDue, timer }
  let closed = false, extraSent = 0, extraRecv = 0;

  const r = o.connect({
    ...o,
    joined: () => { sync(r.members); if (o.joined) o.joined(c); },
    members: (list, host) => { sync(list); if (o.members) o.members(list, host); },
    msg: (from, data) => {
      if (data && typeof data === 'object' && data[TAG]) { signal(from, data[TAG]); return; }
      if (o.msg) o.msg(from, data);
    },
    closed: why => { closeAll(); if (o.closed) o.closed(why); },
  });

  const sig = (peer, m) => r.send({ [TAG]: m }, peer);

  // ---------- Aufbau ----------
  function sync(list) {
    if (!RTC || closed || !r.peer) return;
    const now = new Set(list.map(m => m.peer).filter(p => p && p !== r.peer));
    for (const [peer, L] of links) if (!now.has(peer)) drop(L);
    for (const peer of now) if (!links.has(peer) && r.peer < peer) offer(make(peer));   // das Gerät mit der kleineren Nummer ruft an
  }

  function make(peer) {
    let pc;
    try { pc = new RTC({ iceServers: stun.length ? [{ urls: stun }] : [] }); } catch { return null; }
    const L = { peer, pc, dc: null, state: 'relay', queue: [], ice: [], okDue: false, timer: 0, dead: false };
    pc.onicecandidate = e => { if (e.candidate) sig(peer, { ice: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') fallback(L); };
    pc.ondatachannel = e => wire(L, e.channel);
    links.set(peer, L);
    return L;
  }

  async function offer(L) {
    if (!L) return;
    try {
      wire(L, L.pc.createDataChannel('data'));
      await L.pc.setLocalDescription(await L.pc.createOffer());
      sig(L.peer, { sdp: desc(L.pc.localDescription) });
    } catch { fallback(L); }
  }

  const desc = d => ({ type: d.type, sdp: d.sdp });

  async function signal(from, m) {
    let L = links.get(from);
    if (!L && m.sdp && m.sdp.type === 'offer' && RTC && !closed) L = make(from);
    if (!L || L.dead) return;
    try {
      if (m.sdp) {
        await L.pc.setRemoteDescription(m.sdp);
        if (m.sdp.type === 'offer') { await L.pc.setLocalDescription(await L.pc.createAnswer()); sig(from, { sdp: desc(L.pc.localDescription) }); }
        for (const c of L.ice.splice(0)) await L.pc.addIceCandidate(c);
      } else if (m.ice) {
        if (L.pc.remoteDescription) await L.pc.addIceCandidate(m.ice); else L.ice.push(m.ice);
      } else if (m.go) {                                    // alles, was der Partner vorher über den Relay geschickt hat, ist hier
        if (L.dc && L.dc.readyState === 'open') say(L, { ok: 1 }); else L.okDue = true;
      }
    } catch { /* ein Kandidat passt nicht: die übrigen reichen meist */ }
  }

  function wire(L, dc) {
    L.dc = dc;
    dc.binaryType = 'arraybuffer';
    dc.onopen = () => {
      if (L.dead || closed) return;
      L.state = 'wait';
      sig(L.peer, { go: 1 });
      if (L.okDue) { L.okDue = false; say(L, { ok: 1 }); }
      L.timer = setTimeout(() => { if (L.state === 'wait') fallback(L); }, wait);
    };
    dc.onclose = () => fallback(L);
    dc.onmessage = e => {
      if (typeof e.data === 'string') {
        extraRecv += e.data.length;
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (m && typeof m === 'object' && m[TAG]) {
          if (m[TAG].ok && L.state === 'wait') { clearTimeout(L.timer); L.state = 'direct'; flush(L); }
          return;
        }
        if (o.msg) o.msg(L.peer, m);
      } else {
        const b = new Uint8Array(e.data);
        extraRecv += b.length;
        if (o.bin) o.bin(L.peer, b);
      }
    };
  }

  const say = (L, m) => { try { L.dc.send(JSON.stringify({ [TAG]: m })); } catch { /* Leitung schon zu */ } };

  // ---------- Senden ----------
  function out(L, item) {                                   // item: { data } oder { bytes }
    if (L.state === 'wait') { L.queue.push(item); return; }
    if (L.state === 'direct') {
      try {
        if (item.bytes) { L.dc.send(item.bytes); extraSent += item.bytes.length; }
        else { const s = JSON.stringify(item.data); L.dc.send(s); extraSent += s.length; }
        return;
      } catch { fallback(L); }
    }
    if (item.bytes) r.sendBin(item.bytes, L.peer); else r.send(item.data, L.peer);
  }
  function flush(L) { for (const item of L.queue.splice(0)) out(L, item); }

  function fallback(L) {
    if (L.dead) return;
    L.dead = true; clearTimeout(L.timer);
    L.state = 'relay';
    flush(L);
    try { L.pc.close(); } catch { /* schon zu */ }
  }
  function drop(L) { fallback(L); links.delete(L.peer); }
  function closeAll() { closed = true; for (const L of [...links.values()]) drop(L); }

  // An alle: Solange keiner direkt erreichbar ist, genügt eine Nachricht an den Relay.
  function each(item, to) {
    if (to) { const L = links.get(to); if (L) out(L, item); else if (item.bytes) r.sendBin(item.bytes, to); else r.send(item.data, to); return; }
    const others = r.members.map(m => m.peer).filter(p => p && p !== r.peer);
    if (!others.some(p => { const L = links.get(p); return L && L.state !== 'relay'; })) {
      if (item.bytes) r.sendBin(item.bytes, 0); else r.send(item.data, 0);
      return;
    }
    for (const p of others) { const L = links.get(p); if (L) out(L, item); else if (item.bytes) r.sendBin(item.bytes, p); else r.send(item.data, p); }
  }

  const c = {
    get peer() { return r.peer; }, get host() { return r.host; }, get members() { return r.members; },
    get sent() { return r.sent + extraSent; }, get received() { return r.received + extraRecv; },
    send: (data, to) => each({ data }, to),
    sendBin: (bytes, to) => each({ bytes }, to),
    close: () => { closeAll(); r.close(); },
    direct: peer => (links.get(peer) || {}).state === 'direct',
    paths: () => {
      const others = r.members.map(m => m.peer).filter(p => p && p !== r.peer);
      const direct = others.filter(p => c.direct(p)).length;
      return { direct, relay: others.length - direct };
    },
  };
  return c;
}
