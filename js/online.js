'use strict';
// Online parties over WebRTC, using PeerJS to find each other.
// One player hosts: their game runs the match, the rules and the bots.
// Every player moves their own Wobbler on their own computer and sends where it is to the
// host; the host sends everyone's positions (and the bots') back out about 20 times a second.
const Online = (() => {
  const PREFIX = 'wobblerush-v1-';
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const MAX_PLAYERS = 8;
  const SNAP_RATE = 1 / 20;
  const SEND_RATE = 1 / 30;
  let game = null;
  let peer = null;
  const conns = new Map(); // host: peer id -> DataConnection
  let hostConn = null; // client: connection to the host
  let joinTimer = null;
  let snapT = 0, sendT = 0;
  const lastSeen = new Map(); // host: peer id -> time we last heard from them
  let hostSeen = 0; // client: time we last heard from the host
  const now = () => performance.now() / 1000;
  const QUIET_LIMIT = 9; // seconds of silence before we treat someone as gone

  // Heartbeat: WebRTC can take a long time to notice a closed laptop, so we ping
  setInterval(() => {
    if (S.role === 'host') {
      broadcast({ k: 'ping' });
      for (const [pid, t] of lastSeen) {
        if (now() - t > QUIET_LIMIT) {
          const c = conns.get(pid);
          dropMember(pid);
          if (c) { try { c.close(); } catch (e) { /* ignore */ } }
        }
      }
    } else if (S.role === 'client' && hostConn) {
      if (hostConn.open) { try { hostConn.send({ k: 'ping' }); } catch (e) { /* closed */ } }
      if (now() - hostSeen > QUIET_LIMIT + 3) lostHost();
    }
  }, 2000);
  const S = {
    role: null, // 'host' | 'client' | null
    code: '',
    members: [], // { pid, name, look, host }
    bots: 'normal',
    inMatch: false,
    myPid: null,
    status: '',
    error: '',
    busy: false,
  };

  function init(g) { game = g; }
  const available = () => typeof window.Peer === 'function';

  function peerOptions() {
    const p = new URLSearchParams(location.search);
    const o = { debug: 0 };
    // optional: your own PeerJS server, e.g. ?peerhost=example.com&peerport=443&peerpath=/
    if (p.get('peerhost')) {
      o.host = p.get('peerhost');
      o.port = Number(p.get('peerport') || 443);
      o.path = p.get('peerpath') || '/';
      o.secure = p.get('peersecure') !== '0';
    }
    return o;
  }
  function newCode() {
    let s = '';
    for (let i = 0; i < 5; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    return s;
  }
  function me() {
    const p = game.profile;
    const b = game.bannerInfo();
    return { name: p.name, look: { color: p.color, hat: p.hat, eyes: p.eyes }, bn: { bg: b.bg, card: b.card, title: b.title, div: b.div, mpos: b.mpos, mmr: b.mmr } };
  }
  // a friend's banner: only names of things that exist in this game
  function cleanBanner(b) {
    b = b || {};
    const has = (list, id) => list.some((x) => x.id === id);
    const div = Number.isInteger(b.div) && b.div >= -1 && b.div <= 15 ? b.div : null;
    return {
      bg: has(Cosmetics.BANNERS, b.bg) ? b.bg : 'candy',
      card: has(Cosmetics.CARDS, b.card) ? b.card : 'none',
      title: has(Cosmetics.TITLES, b.title) ? b.title : 'none',
      div, mpos: div === 15 && Number.isInteger(b.mpos) && b.mpos > 0 && b.mpos < 100000 ? b.mpos : 0,
      mmr: Number.isFinite(b.mmr) ? U.clamp(Math.round(b.mmr), 0, 5000) : Ranked.START_MMR,
    };
  }
  // never trust what arrives over the network to be well formed
  function cleanName(n) {
    const s = String(n == null ? '' : n).replace(/[^\w \-.]/g, '').trim().slice(0, 16);
    return s || 'Friend';
  }
  function cleanLook(l) {
    l = l || {};
    const color = Number.isFinite(l.color) ? Math.max(0, Math.min(0xffffff, Math.floor(l.color))) : 0xff6fb5;
    const hat = Cosmetics.HATS.some((h) => h.id === l.hat) ? l.hat : 'none';
    const eyes = Cosmetics.EYES.some((h) => h.id === l.eyes) ? l.eyes : 'round';
    return { color, hat, eyes };
  }

  function errText(err) {
    switch (err && err.type) {
      case 'peer-unavailable': return 'No party found with that code. Check the code and try again.';
      case 'browser-incompatible': return 'This browser cannot play online (it needs WebRTC).';
      case 'network': case 'server-error': case 'socket-error': case 'socket-closed':
        return 'Could not reach the online server. Check your internet connection. Some school networks block online games.';
      default: return 'Connection problem: ' + ((err && (err.type || err.message)) || 'unknown');
    }
  }
  function setStatus(text) { S.status = text; S.error = ''; if (game) game.ui.partyUpdate(); }
  function fail(text) {
    leave(true);
    S.error = text;
    S.status = '';
    if (game) game.ui.partyUpdate();
  }

  // ---------------- hosting ----------------
  function host() {
    if (!available()) { fail('Online play could not load. Try reloading the page.'); return; }
    leave(true);
    S.code = newCode();
    S.busy = true;
    setStatus('Creating your party…');
    const p = new Peer(PREFIX + S.code, peerOptions());
    peer = p;
    p.on('open', () => {
      if (peer !== p) return;
      S.role = 'host';
      S.busy = false;
      S.myPid = 'host';
      S.members = [Object.assign({ pid: 'host', host: true }, me())];
      setStatus('');
    });
    p.on('connection', (conn) => {
      conn.on('data', (m) => onHostData(conn, m));
      conn.on('close', () => dropMember(conn.peer));
      conn.on('error', () => dropMember(conn.peer));
    });
    p.on('disconnected', () => {
      // lost the matchmaking server; friends already here stay connected
      if (peer === p && S.role === 'host' && !p.destroyed) setTimeout(() => { if (!p.destroyed) p.reconnect(); }, 1500);
    });
    p.on('error', (err) => {
      if (peer !== p) return;
      if (err.type === 'unavailable-id' && S.role !== 'host') { host(); return; }
      if (S.role === 'host') {
        if (err.type === 'peer-unavailable') return;
        game.ui.toast('Online: ' + errText(err));
        return;
      }
      fail(errText(err));
    });
  }

  function onHostData(conn, m) {
    if (!m || typeof m !== 'object') return;
    if (conns.has(conn.peer)) lastSeen.set(conn.peer, now());
    if (m.k === 'ping') return;
    if (m.k === 'hello') {
      if (conns.has(conn.peer)) return;
      if (S.members.length >= MAX_PLAYERS) {
        conn.send({ k: 'full' });
        setTimeout(() => conn.close(), 400);
        return;
      }
      conns.set(conn.peer, conn);
      lastSeen.set(conn.peer, now());
      const mem = { pid: conn.peer, name: cleanName(m.name), look: cleanLook(m.look), bn: cleanBanner(m.bn), host: false };
      S.members.push(mem);
      conn.send({ k: 'welcome', pid: conn.peer, code: S.code, inMatch: S.inMatch });
      broadcastParty();
      game.ui.partyUpdate();
      game.ui.toast(mem.name + ' joined the party');
      Sfx.play('qualify');
      return;
    }
    if (!conns.has(conn.peer)) return;
    if (m.k === 'p') {
      const id = entrantIdFor(conn.peer);
      if (id != null && game.round) game.round.netReport(id, m);
    }
  }

  function entrantIdFor(pid) {
    const mt = game.match;
    if (!mt || mt.mode !== 'party') return null;
    const e = mt.entrants.find((x) => x.pid === pid && x.human);
    return e ? e.id : null;
  }

  function dropMember(pid) {
    if (!conns.has(pid)) return;
    conns.delete(pid);
    lastSeen.delete(pid);
    const mem = S.members.find((x) => x.pid === pid);
    S.members = S.members.filter((x) => x.pid !== pid);
    broadcastParty();
    game.ui.partyUpdate();
    if (mem) game.ui.toast(mem.name + ' left the party');
    game.onMemberLeft(pid);
  }

  function broadcast(msg) {
    for (const c of conns.values()) {
      if (c.open) { try { c.send(msg); } catch (e) { /* closed */ } }
    }
  }
  function broadcastParty() {
    broadcast({ k: 'party', members: S.members, bots: S.bots, inMatch: S.inMatch });
  }
  function setBots(level) {
    S.bots = level;
    broadcastParty();
    game.ui.partyUpdate();
  }

  // ---------------- joining ----------------
  function join(rawCode) {
    if (!available()) { fail('Online play could not load. Try reloading the page.'); return; }
    const code = String(rawCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    if (code.length !== 5) { fail('Party codes are 5 letters and numbers.'); return; }
    leave(true);
    S.code = code;
    S.busy = true;
    setStatus('Joining party ' + code + '…');
    const p = new Peer(peerOptions());
    peer = p;
    p.on('open', () => {
      if (peer !== p) return;
      const c = p.connect(PREFIX + code, { reliable: true, serialization: 'json' });
      hostConn = c;
      c.on('open', () => c.send(Object.assign({ k: 'hello' }, me())));
      c.on('data', (m) => { if (hostConn === c) onClientData(m); });
      c.on('close', () => { if (hostConn === c) lostHost(); });
      c.on('error', () => { if (hostConn === c) lostHost(); });
    });
    p.on('error', (err) => {
      if (peer !== p) return;
      if (S.role === 'client' && err.type !== 'peer-unavailable') return; // already connected to the host
      fail(errText(err));
    });
    joinTimer = setTimeout(() => {
      if (peer === p && S.role !== 'client') fail('Could not connect to that party. Check the code, or ask the host to make a new one.');
    }, 15000);
  }

  function lostHost() {
    const was = S.role === 'client';
    hostConn = null;
    if (was) {
      leave(true);
      game.onLostParty('The host left the party.');
    } else fail('Could not connect to that party.');
  }

  function onClientData(m) {
    if (!m || typeof m !== 'object') return;
    hostSeen = now();
    switch (m.k) {
      case 'ping': break;
      case 'welcome':
        clearTimeout(joinTimer);
        S.role = 'client';
        S.busy = false;
        S.myPid = m.pid;
        setStatus(m.inMatch ? 'A match is already going. You will play in the next one!' : '');
        Sfx.play('qualify');
        break;
      case 'full': fail('That party is full (8 players).'); break;
      case 'party':
        S.members = Array.isArray(m.members) ? m.members.map((x) => ({ pid: x.pid, name: cleanName(x.name), look: cleanLook(x.look), bn: cleanBanner(x.bn), host: !!x.host })) : [];
        S.bots = m.bots;
        S.inMatch = !!m.inMatch;
        if (!S.inMatch && S.status.startsWith('A match')) S.status = '';
        game.ui.partyUpdate();
        break;
      case 'match': game.clientMatchStart(new ClientMatch(m, S.myPid)); break;
      case 'round': if (game.match && game.match.isClient) game.clientRound(m); break;
      case 's': case 'ev': if (game.round && game.round.net === 'client') game.round.onNet(m); break;
      case 'between': if (game.match && game.match.isClient) game.clientBetween(m); break;
      case 'mend': if (game.match && game.match.isClient) game.clientMatchEnd(m); break;
      case 'abort': if (game.match && game.match.isClient) game.clientAbort(); break;
      default: break;
    }
  }

  // The client's copy of the host's match
  class ClientMatch {
    constructor(m, myPid) {
      this.isClient = true;
      this.mode = 'party';
      this.size = m.size;
      this.entrants = (m.entrants || []).map((e) => ({
        id: e.id, name: cleanName(e.name), look: cleanLook(e.look), human: !!e.human, pid: e.pid || null,
        isPlayer: !!e.pid && e.pid === myPid, skill: 0.5,
        rating: Number.isFinite(e.rating) ? U.clamp(Math.round(e.rating), 0, 5000) : Ranked.START_MMR, unranked: !!e.unranked,
      }));
      this.rounds = m.rounds || [];
      this.roundIdx = 0;
      this.alive = this.entrants.slice();
      this.me = this.entrants.find((e) => e.isPlayer) || null;
      this.places = new Map();
    }
    get current() { return this.rounds[this.roundIdx]; }
    get next() { return this.rounds[this.roundIdx + 1] || null; }
  }

  // ---------------- match messages (host side) ----------------
  function hostMatch(match) {
    S.inMatch = true;
    broadcastParty();
    broadcast({
      k: 'match', size: match.size,
      entrants: match.entrants.map((e) => ({ id: e.id, name: e.name, look: e.look, human: !!e.human, pid: e.pid || null, rating: Math.round(e.rating || 0), unranked: !!e.unranked })),
      rounds: match.rounds.map((r) => ({ type: r.type, quota: r.quota, final: !!r.final, index: r.index, total: r.total, diff: r.diff, seed: r.seed, name: r.name })),
    });
  }
  function hostRound(match) {
    broadcast({ k: 'round', idx: match.roundIdx, alive: match.alive.map((e) => e.id) });
  }
  function hostEvent(type, data) {
    broadcast(Object.assign({ k: 'ev', e: type }, data || {}));
  }
  function hostBetween(match, result) {
    broadcast({ k: 'between', idx: match.roundIdx - 1, order: result.order, qualified: Array.from(result.qualified) });
  }
  function hostMatchEnd(sum) {
    S.inMatch = false;
    broadcast({ k: 'mend', size: sum.players, standings: sum.standings, winner: sum.winner });
    broadcastParty();
  }
  function hostAbort() {
    S.inMatch = false;
    broadcast({ k: 'abort' });
    broadcastParty();
  }

  // called every frame by the round
  function tick(round, dt) {
    if (S.role === 'host' && round.net === 'host') {
      snapT += dt;
      if (snapT >= SNAP_RATE) {
        snapT = 0;
        if (conns.size) broadcast(round.snapshot());
      }
    } else if (S.role === 'client' && round.net === 'client') {
      sendT += dt;
      if (sendT >= SEND_RATE) {
        sendT = 0;
        const st = round.localState();
        if (st && hostConn && hostConn.open) { try { hostConn.send(st); } catch (e) { /* closed */ } }
      }
    }
  }

  function leave(silent) {
    clearTimeout(joinTimer);
    if (S.role === 'client' && hostConn) { try { hostConn.close(); } catch (e) { /* ignore */ } }
    hostConn = null;
    for (const c of conns.values()) { try { c.close(); } catch (e) { /* ignore */ } }
    conns.clear();
    lastSeen.clear();
    if (peer) { const p = peer; peer = null; try { p.destroy(); } catch (e) { /* ignore */ } }
    S.role = null; S.code = ''; S.members = []; S.inMatch = false; S.myPid = null; S.busy = false;
    S.status = ''; S.error = '';
    if (!silent && game) game.ui.partyUpdate();
  }

  function inviteLink() {
    return location.origin + location.pathname + '?join=' + S.code;
  }

  return {
    init, host, join, leave, setBots, tick, available, inviteLink,
    hostMatch, hostRound, hostEvent, hostBetween, hostMatchEnd, hostAbort,
    state: S,
    get role() { return S.role; },
    get connected() { return !!S.role; },
    MAX_PLAYERS,
  };
})();
