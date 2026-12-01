'use strict';
// Boot, the main loop, and the glue between menus, matches and rounds.
const Game = {
  init() {
    this.canvas = document.getElementById('game');
    const params = new URLSearchParams(location.search);
    this.autoplay = params.has('autoplay');
    this.settings = Object.assign({ quality: 1, music: 0.5, sfx: 0.8, sensitivity: 1, invertY: false, showFps: false }, U.store.get('settings', {}));
    if (U.store.get('settings', null) === null && (('ontouchstart' in window) || (navigator.hardwareConcurrency || 4) <= 2)) this.settings.quality = 0;
    Ranked.load();
    this.loadProfile();
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: this.settings.quality >= 1, powerPreference: 'high-performance' });
    } catch (e) {
      document.body.innerHTML = '<div style="padding:40px;font-family:sans-serif;font-size:20px">Sorry, this browser could not start WebGL, which the game needs to draw 3D graphics.</div>';
      return;
    }
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyQuality();
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1400);
    Gfx.initTextures();
    Sfx.setVolume(this.settings.sfx, this.settings.music);
    this.menu = new MenuScene.MenuScene(this);
    this.ui = UI;
    UI.init(this);
    Input.attach(this.canvas);
    Input.onLockChange = (locked) => {
      if (!locked && this.round && !this.round.paused && this.round.state !== 'end' && !this.expectUnlock) this.pause(true);
      this.expectUnlock = false;
    };
    this.canvas.addEventListener('click', () => {
      if (this.round && !this.round.paused) Input.lock();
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
      if (document.hidden && this.round && !this.round.paused && this.round.state === 'play' && !this.autoplay) this.pause(true);
    });
    this.resize();
    this.last = performance.now();
    this.fpsN = 0; this.fpsT = 0;
    requestAnimationFrame((t) => this.loop(t));
    const start = params.get('start');
    if (start) setTimeout(() => this.startMatch(start.split('-')[0], { type: start.split('-')[1] || 'race' }), 300);
  },

  loadProfile() {
    const basic = Cosmetics.COLORS.filter((c) => !c.unlock);
    this.profile = Object.assign({ name: '', color: U.R.pick(basic).hex, hat: 'beanie', eyes: 'round' }, U.store.get('profile', {}));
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
    this.saveProfile();
    if (this.menu) this.menu.buildPlayer();
  },
  saveProfile() { U.store.set('profile', this.profile); },

  setSetting(k, v) {
    this.settings[k] = v;
    U.store.set('settings', this.settings);
    if (k === 'music' || k === 'sfx') Sfx.setVolume(this.settings.sfx, this.settings.music);
    if (k === 'quality' && !this.round) this.applyQuality();
  },
  applyQuality() {
    const q = this.settings.quality;
    const dpr = window.devicePixelRatio || 1;
    this.renderer.setPixelRatio(Math.min(dpr, q >= 2 ? 2 : q === 1 ? 1.5 : 1) * (q === 0 && dpr <= 1 ? 0.85 : 1));
    this.renderer.shadowMap.enabled = q >= 1;
    this.resize();
  },
  resize() {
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
    return s;
  },
  newUnlocks(before) {
    const after = this.unlockSnapshot();
    const out = [];
    for (const c of Cosmetics.COLORS) if (after.has('c:' + c.id) && !before.has('c:' + c.id)) out.push(c.name + ' colour');
    for (const h of Cosmetics.HATS) if (after.has('h:' + h.id) && !before.has('h:' + h.id)) out.push(h.name + ' hat');
    return out;
  },

  // ---------- match flow ----------
  startMatch(mode, opts) {
    Sfx.init();
    this.lastStart = { mode, opts };
    this.match = new Match.Match(this, mode, opts);
    UI.lobby(this.match, () => this.beginRound());
  },
  beginRound() {
    this.applyQuality();
    this.round = this.match.startRound();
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
      UI.between(this.match, result, () => this.beginRound());
    } else this.showResults();
  },
  showResults() {
    const sum = this.match.finish();
    this.lastSummary = sum;
    this.match = null;
    Sfx.music.start('menu');
    UI.results(sum, () => this.startMatch(this.lastStart.mode, this.lastStart.opts), () => { UI.refreshMenu(); UI.show('menu'); });
  },
  quitMatch() {
    if (!this.match) { UI.show('menu'); return; }
    const practice = this.match.mode === 'practice';
    this.match.forfeit();
    this.endRoundScene();
    UI.clearTimers();
    if (practice) { this.match = null; Sfx.music.start('menu'); UI.refreshMenu(); UI.show('menu'); return; }
    this.showResults();
  },
  pause(on) {
    if (!this.round) return;
    if (on && this.round.state === 'end') return;
    this.round.paused = on;
    if (on) this.pausedAt = performance.now();
    UI.pauseScreen(on);
    if (on) { this.expectUnlock = true; Input.unlock(); } else { Input.clearHits(); Input.lock(); }
  },

  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (this.round) {
      if (Input.hit('Escape') || Input.hit('KeyP')) {
        // Esc can both release the mouse (which pauses) and arrive as a key press: don't undo that pause
        const fresh = performance.now() - (this.pausedAt || 0) < 350;
        if (this.round.paused) { if (UI.menuView === 'pause' && !fresh) this.pause(false); } else this.pause(true);
      }
      this.round.frame(dt);
      // the round may have ended (and been disposed) during frame()
      if (this.round) this.renderer.render(this.round.scene, this.camera);
      else { this.menu.update(dt); this.renderer.render(this.menu.scene, this.camera); }
    } else {
      this.menu.update(dt);
      this.renderer.render(this.menu.scene, this.camera);
    }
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
