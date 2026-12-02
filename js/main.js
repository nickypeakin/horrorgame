'use strict';
// Boot, the main loop, and the glue between menus, matches and rounds.
const Game = {
  init() {
    this.canvas = document.getElementById('game');
    const params = new URLSearchParams(location.search);
    this.autoplay = params.has('autoplay');
    this.noRender = params.has('norender'); // testing only
    this.settings = Object.assign({ quality: 1, music: 0.5, sfx: 0.8, sensitivity: 1, invertY: false, showFps: false, nameTags: true }, U.store.get('settings', {}));
    if (U.store.get('settings', null) === null && (('ontouchstart' in window) || (navigator.hardwareConcurrency || 4) <= 2)) this.settings.quality = 0;
    Ranked.load();
    this.loadProfile();
    // WebGL 3D when the browser allows it; otherwise the game's own 3D renderer on the plain 2D canvas
    // 3D without WebGL is the default; WebGL is an option in Settings (or ?webgl)
    const wantWebgl = (!!this.settings.useWebgl || params.has('webgl')) && !params.has('nowebgl');
    this.soft = !wantWebgl || !Soft3D.webglWorks();
    if (!this.soft) {
      try {
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: this.settings.quality >= 1, powerPreference: 'high-performance' });
        // WebGL can start but still not draw; test-draw one pixel to be sure
        if (!this.webglDraws(this.renderer)) throw new Error('WebGL does not draw');
      } catch (e) {
        this.soft = true;
        this.softReason = e && e.message;
        if (this.renderer) { try { this.renderer.dispose(); } catch (err) { /* ignore */ } }
        this.renderer = null;
        // a canvas that already tried WebGL can't be drawn on another way, so swap in a fresh one
        const fresh = this.canvas.cloneNode(false);
        this.canvas.replaceWith(fresh);
        this.canvas = fresh;
      }
    }
    if (this.soft) {
      this.sr = new Soft3D.Renderer(this.canvas);
      if (!this.sr.ok) {
        document.body.innerHTML = '<div style="padding:40px;font-family:sans-serif;font-size:20px">Sorry, this browser could not draw the game.</div>';
        return;
      }
      document.body.classList.add('soft3d');
    } else {
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      // if WebGL stops working mid-game, reload in the no-WebGL mode
      this.canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        if (this.contextLostOnce) return;
        this.contextLostOnce = true;
        UI.toast('3D graphics stopped working: switching to 3D without WebGL…');
        setTimeout(() => {
          const q = new URLSearchParams(location.search);
          q.set('nowebgl', '1');
          location.replace(location.pathname + '?' + q.toString());
        }, 1500);
      });
    }
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1400);
    this.applyQuality();
    Gfx.initTextures();
    Sfx.setVolume(this.settings.sfx, this.settings.music);
    this.menu = new MenuScene.MenuScene(this);
    this.ui = UI;
    this.online = Online;
    Online.init(this);
    UI.init(this);
    Input.attach(this.canvas);
    Input.onLockChange = (locked) => {
      if (!locked && this.round && !this.isPaused() && this.round.state !== 'end' && !this.expectUnlock) this.pause(true);
      this.expectUnlock = false;
    };
    this.canvas.addEventListener('click', () => {
      if (this.round && !this.isPaused()) Input.lock();
      if (!this.round) { Sfx.init(); this.menu.hop(); Sfx.play('jump'); }
    });
    const startAudio = () => {
      Sfx.init();
      if (!this.round) Sfx.music.start('menu');
    };
    window.addEventListener('pointerdown', startAudio, { once: false });
    window.addEventListener('keydown', startAudio, { once: false });
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.round && !this.round.net && !this.round.paused && this.round.state === 'play' && !this.autoplay) this.pause(true);
    });
    // browsers stop drawing hidden tabs; keep an online game ticking so friends aren't frozen
    setInterval(() => {
      if (document.hidden && this.round && this.round.net) this.tick(performance.now(), false);
    }, 50);
    this.resize();
    this.last = performance.now();
    this.fpsN = 0; this.fpsT = 0;
    requestAnimationFrame((t) => this.loop(t));
    // the game is up: remove the loading screen, check for a newer version now and then
    const boot = document.getElementById('boot');
    if (boot) boot.remove();
    this.checkUpdate();
    setInterval(() => { if (!this.round) this.checkUpdate(); }, 5 * 60 * 1000);
    const start = params.get('start');
    if (start) setTimeout(() => this.startMatch(start.split('-')[0], { type: start.split('-')[1] || 'race' }), 300);
    const join = params.get('join');
    if (join) setTimeout(() => { UI.openParty(join); Online.join(join); }, 300);
  },

  // clear to a known colour and read it back: does WebGL really draw?
  webglDraws(renderer) {
    try {
      const gl = renderer.getContext();
      if (!gl || (gl.isContextLost && gl.isContextLost())) return false;
      renderer.setClearColor(0x123456, 1);
      renderer.clear();
      const px = new Uint8Array(4);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      renderer.setClearColor(0x000000, 0);
      return Math.abs(px[0] - 0x12) < 4 && Math.abs(px[1] - 0x34) < 4 && Math.abs(px[2] - 0x56) < 4;
    } catch (e) { return false; }
  },
  // ask the website which version is newest (never from the browser's cache)
  checkUpdate() {
    if (location.protocol === 'file:' || typeof fetch !== 'function') return;
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((v) => { if (v && v.version && String(v.version) !== GAME_VERSION) UI.showUpdate(String(v.version)); })
      .catch(() => {});
  },
  graphicsName() { return this.soft ? '3D without WebGL' : 'WebGL 3D'; },

  loadProfile() {
    const basic = Cosmetics.COLORS.filter((c) => !c.unlock);
    this.profile = Object.assign({ name: '', color: U.R.pick(basic).hex, hat: 'beanie', eyes: 'round', banner: 'candy', card: 'none', title: 'rookie' }, U.store.get('profile', {}));
    if (!this.profile.name) this.profile.name = 'Player' + U.R.int(100, 999);
    this.validateProfile();
  },
  // after a reset, fall back to items that are still unlocked
  validateProfile() {
    const st = Ranked.unlockStats();
    const p = this.profile;
    const col = Cosmetics.COLORS.find((c) => c.hex === p.color);
    if (!col || !Cosmetics.unlocked(col, st)) p.color = Cosmetics.COLORS[0].hex;
    if (!Cosmetics.unlocked(Cosmetics.byId(Cosmetics.HATS, p.hat), st)) p.hat = 'beanie';
    if (!Cosmetics.EYES.find((e) => e.id === p.eyes)) p.eyes = 'round';
    const ok = (list, id) => { const it = list.find((x) => x.id === id); return it && Cosmetics.unlocked(it, st); };
    if (!ok(Cosmetics.BANNERS, p.banner)) p.banner = 'candy';
    if (!ok(Cosmetics.CARDS, p.card)) p.card = 'none';
    if (!ok(Cosmetics.TITLES, p.title)) p.title = 'rookie';
    this.saveProfile();
    if (this.menu) this.menu.buildPlayer();
  },
  saveProfile() { U.store.set('profile', this.profile); },

  setSetting(k, v) {
    this.settings[k] = v;
    U.store.set('settings', this.settings);
    if (k === 'music' || k === 'sfx') Sfx.setVolume(this.settings.sfx, this.settings.music);
    if (k === 'quality' && !this.round) this.applyQuality();
    if (k === 'useWebgl') {
      UI.toast('Switching graphics… reloading');
      setTimeout(() => location.reload(), 700);
    }
  },
  applyQuality() {
    if (this.soft) { this.sr.setQuality(this.settings.quality); this.resize(); return; }
    const q = this.settings.quality;
    const dpr = window.devicePixelRatio || 1;
    this.renderer.setPixelRatio(Math.min(dpr, q >= 2 ? 2 : q === 1 ? 1.5 : 1) * (q === 0 && dpr <= 1 ? 0.85 : 1));
    this.renderer.shadowMap.enabled = q >= 1;
    this.resize();
  },
  resize() {
    if (this.soft && this.sr && this.camera) {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.sr.resize(this.width, this.height);
      this.camera.aspect = this.width / this.height;
      this.camera.fov = this.camera.aspect < 0.8 ? 75 : 62;
      this.camera.updateProjectionMatrix();
      return;
    }
    if (!this.renderer || !this.camera) return;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.fov = this.camera.aspect < 0.8 ? 75 : 62;
    this.camera.updateProjectionMatrix();
  },

  unlockSnapshot() {
    const st = Ranked.unlockStats();
    const s = new Set();
    for (const c of Cosmetics.COLORS) if (Cosmetics.unlocked(c, st)) s.add('c:' + c.id);
    for (const h of Cosmetics.HATS) if (Cosmetics.unlocked(h, st)) s.add('h:' + h.id);
    for (const x of Cosmetics.CARDS) if (Cosmetics.unlocked(x, st)) s.add('k:' + x.id);
    for (const x of Cosmetics.BANNERS) if (Cosmetics.unlocked(x, st)) s.add('b:' + x.id);
    for (const x of Cosmetics.TITLES) if (Cosmetics.unlocked(x, st)) s.add('t:' + x.id);
    return s;
  },
  // everything your banner shows, for the menu and for friends in a party
  bannerInfo() {
    const S = Ranked.state, p = this.profile;
    return {
      name: p.name, bg: p.banner, card: p.card, title: p.title,
      div: Ranked.rankDiv(), mpos: Ranked.mastersPos(), mmr: Math.round(S.mmr),
    };
  },
  newUnlocks(before) {
    const after = this.unlockSnapshot();
    const out = [];
    const add = (list, k, suffix) => {
      for (const x of list) if (after.has(k + ':' + x.id) && !before.has(k + ':' + x.id)) out.push({ kind: k, id: x.id, label: x.name + suffix });
    };
    add(Cosmetics.CARDS, 'k', '');
    add(Cosmetics.COLORS, 'c', ' colour');
    add(Cosmetics.HATS, 'h', ' hat');
    add(Cosmetics.BANNERS, 'b', ' banner');
    add(Cosmetics.TITLES, 't', ' title');
    return out;
  },

  // ---------- match flow ----------
  startMatch(mode, opts) {
    Sfx.init();
    if (mode === 'party') {
      if (Online.role !== 'host') return;
      opts = { humans: Online.state.members.filter((m) => !m.host), bots: Online.state.bots };
    } else if (Online.connected) {
      UI.toast('Leave your party first to play on your own.');
      return;
    }
    this.lastStart = { mode, opts };
    this.match = new Match.Match(this, mode, opts);
    if (mode === 'party') Online.hostMatch(this.match);
    UI.lobby(this.match, () => this.beginRound());
  },
  beginRound() {
    this.applyQuality();
    this.round = this.match.startRound();
    if (this.match.mode === 'party') Online.hostRound(this.match);
    document.body.classList.add('in-round');
    UI.roundUI(true);
    Input.clearHits();
    Input.lock();
  },
  endRoundScene() {
    if (this.round) { this.round.dispose(); this.round = null; }
    document.body.classList.remove('in-round');
    UI.roundUI(false);
    this.expectUnlock = true;
    Input.unlock();
    setTimeout(() => { this.expectUnlock = false; }, 200);
  },
  onRoundEnd(round, result) {
    const r = this.match.roundFinished(result);
    this.endRoundScene();
    if (!r.done) {
      Sfx.music.start('menu');
      if (this.match.mode === 'party') Online.hostBetween(this.match, result);
      UI.between(this.match, result, () => this.beginRound(), { host: this.match.mode === 'party' });
    } else this.showResults();
  },
  showResults() {
    const sum = this.match.finish();
    this.lastSummary = sum;
    this.match = null;
    Sfx.music.start('menu');
    if (sum.mode === 'party') {
      Online.hostMatchEnd(sum);
      sum.standings.forEach((x) => { x.you = x.pid === 'host'; });
      UI.partyResults(sum);
      return;
    }
    UI.results(sum, () => this.startMatch(this.lastStart.mode, this.lastStart.opts), () => { UI.refreshMenu(); UI.show('menu'); });
  },
  quitMatch() {
    if (!this.match) { UI.show('menu'); return; }
    if (this.match.isClient) {
      Online.leave();
      this.endRoundScene(); UI.clearTimers(); this.match = null;
      Sfx.music.start('menu'); UI.refreshMenu(); UI.show('menu');
      UI.toast('You left the party.');
      return;
    }
    if (this.match.mode === 'party') {
      Online.hostAbort();
      this.endRoundScene(); UI.clearTimers(); this.match = null;
      Sfx.music.start('menu'); UI.openParty();
      return;
    }
    const practice = this.match.mode === 'practice';
    this.match.forfeit();
    this.endRoundScene();
    UI.clearTimers();
    if (practice) { this.match = null; Sfx.music.start('menu'); UI.refreshMenu(); UI.show('menu'); return; }
    this.showResults();
  },
  isPaused() { return !!(this.round && (this.round.paused || this.round.overlay)); },
  pause(on) {
    if (!this.round) return;
    if (on && this.round.state === 'end') return;
    // online the match can't stop for one player: the menu opens over the running game
    if (this.round.net) this.round.overlay = on; else this.round.paused = on;
    if (on) this.pausedAt = performance.now();
    UI.pauseScreen(on);
    if (on) { this.expectUnlock = true; Input.unlock(); } else { Input.clearHits(); Input.lock(); }
  },

  // ---------- online: messages from the host (this computer is a client) ----------
  clientMatchStart(cm) {
    UI.clearTimers();
    if (this.round) this.endRoundScene();
    this.match = cm;
    UI.lobby(cm, null);
  },
  clientRound(m) {
    const cm = this.match;
    const idx = m.idx | 0;
    if (!cm.rounds[idx]) return;
    UI.clearTimers();
    if (this.round) this.endRoundScene();
    cm.roundIdx = idx;
    const ids = new Set(Array.isArray(m.alive) ? m.alive : []);
    cm.alive = cm.entrants.filter((e) => ids.has(e.id));
    if (cm.current.final && cm.me && ids.has(cm.me.id)) cm.inFinal = true;
    this.applyQuality();
    this.round = new Round.Round(this, Object.assign({}, cm.current, { net: 'client' }), cm.alive);
    document.body.classList.add('in-round');
    UI.roundUI(true);
    Input.clearHits();
    Input.lock();
  },
  clientBetween(m) {
    const cm = this.match;
    this.endRoundScene();
    const order = Array.isArray(m.order) ? m.order : [];
    const result = { order, qualified: new Set(Array.isArray(m.qualified) ? m.qualified : []) };
    order.forEach((id, i) => { if (!result.qualified.has(id)) cm.places.set(id, i + 1); });
    cm.roundIdx = (m.idx | 0) + 1;
    cm.alive = cm.entrants.filter((e) => result.qualified.has(e.id));
    Sfx.music.start('menu');
    UI.between(cm, result, null, {});
  },
  clientMatchEnd(m) {
    const cm = this.match;
    this.endRoundScene();
    UI.clearTimers();
    const standings = (Array.isArray(m.standings) ? m.standings : []).map((x) => ({
      name: String(x.name || ''), place: Number(x.place) || null, left: !!x.left, you: x.pid === Online.state.myPid,
      mmr: Number.isFinite(x.mmr) ? Math.round(x.mmr) : null,
    }));
    const mine = standings.find((x) => x.you);
    const place = mine ? mine.place : null;
    const before = this.unlockSnapshot();
    if (place) Ranked.record({ mode: 'party', place, players: m.size, won: place === 1, rounds: cm.rounds.slice(0, cm.roundIdx + 1).map((r) => r.name) });
    const sum = { mode: 'party', place, players: m.size, won: place === 1, standings, winner: m.winner ? String(m.winner) : null, unlocks: this.newUnlocks(before) };
    this.match = null;
    Sfx.music.start('menu');
    UI.partyResults(sum);
  },
  clientAbort() {
    this.endRoundScene();
    UI.clearTimers();
    this.match = null;
    Sfx.music.start('menu');
    UI.openParty();
    UI.toast('The host ended the match.');
  },
  onLostParty(msg) {
    if (this.round) this.endRoundScene();
    UI.clearTimers();
    if (this.match && this.match.isClient) this.match = null;
    Sfx.music.start('menu');
    UI.refreshMenu();
    UI.show('menu');
    UI.toast(msg);
  },
  // host: a friend left; a bot carries on with their Wobbler
  onMemberLeft(pid) {
    const m = this.match;
    if (!m || m.mode !== 'party' || m.isClient) return;
    const e = m.entrants.find((x) => x.pid === pid);
    if (!e || !e.human) return;
    e.human = false;
    if (this.round && this.round.byId) this.round.dropHuman(e.id);
  },

  draw(scene) {
    if (this.soft) this.sr.render(scene, this.camera);
    else this.renderer.render(scene, this.camera);
  },
  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    this.tick(now, true);
  },
  tick(now, draw) {
    // online, a slow computer must keep up with everyone else instead of running in slow motion
    const dt = Math.min(this.round && this.round.net ? 0.1 : 0.05, Math.max(0, (now - this.last) / 1000));
    if (dt <= 0) return;
    this.last = now;
    if (draw && this.noRender) draw = false;
    if (this.round) {
      if (Input.hit('Escape') || Input.hit('KeyP')) {
        // Esc can both release the mouse (which pauses) and arrive as a key press: don't undo that pause
        const fresh = performance.now() - (this.pausedAt || 0) < 350;
        if (this.isPaused()) { if (UI.menuView === 'pause' && !fresh) this.pause(false); } else this.pause(true);
      }
      this.round.frame(dt);
      // the round may have ended (and been disposed) during frame()
      if (this.round) { if (draw) this.draw(this.round.scene); }
      else { this.menu.update(dt); if (draw) this.draw(this.menu.scene); }
    } else {
      this.menu.update(dt);
      if (draw) this.draw(this.menu.scene);
    }
    if (!draw && !this.noRender) return;
    Input.clearHits();
    this.fpsN++; this.fpsT += dt;
    if (this.fpsT >= 0.5) { UI.setFps(Math.round(this.fpsN / this.fpsT) + ' fps'); this.fpsN = 0; this.fpsT = 0; }
  },
};

window.addEventListener('load', () => Game.init());
// handy for testing from the browser console: WR.sim(10) runs 10 seconds of the current round
window.WR = {
  Game, Ranked, Phys, U,
  sim(sec) {
    let n = Math.round(sec * 60);
    while (n-- > 0 && Game.round) Game.round.frame(1 / 60);
    return Game.round ? Game.round.state : 'none';
  },
};
