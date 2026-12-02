'use strict';
// One round of a match: builds the arena, runs the simulation, the camera and the rules.
const Round = (() => {
  const DT = 1 / 120;
  const V = THREE.Vector3;
  const TYPE_LABEL = { race: 'RACE', tiles: 'SURVIVAL', spin: 'SURVIVAL' };

  let shadowGeo = null, markerGeo = null;

  class Round {
    // cfg: {type, final, quota, name, diff, seed, practice, index, total}
    // entrants: [{id, name, isPlayer, skill, look}]
    constructor(game, cfg, entrants) {
      this.game = game;
      this.cfg = cfg;
      // online: 'host' runs the match for everyone, 'client' mirrors the host's game
      this.net = cfg.net || null;
      this.overlay = false;
      this.netTiles = [];
      this.netTime = 0;
      this.netAt = 0;
      this.dt = DT;
      this.rng = U.rng(cfg.seed);
      const pal = cfg.pal || this.rng.pick(Gfx.PALETTES);
      this.pal = pal;
      this.scene = new THREE.Scene();
      this.scene.userData.pal = pal;
      this.scene.fog = new THREE.Fog(pal.fog, 80, 300);
      this.setupLights();
      this.arena = Arenas.create(cfg.type, this.scene, {
        rng: U.rng(cfg.seed + 1), diff: cfg.diff, pal, final: cfg.final, players: entrants.length,
        forceSegments: cfg.forceSegments,
      });
      this.arena.authority = this.net !== 'client';
      if (this.arena.kind === 'tiles') {
        this.arena.onCrack = (tile) => {
          const d = this.cam ? Math.hypot(tile.x - this.cam.focus.x, tile.z - this.cam.focus.z) : 99;
          if (d < 6) Sfx.play('crack', 0.6 / (1 + d * 0.3));
        };
        // share which tiles crack: the host tells everyone, a client tells the host about its own steps
        this.arena.onTrigger = (tile, src) => {
          if (this.net === 'host' || (this.net === 'client' && src === 'step')) this.netTiles.push(tile.gi);
        };
      }
      this.time = 0;
      this.state = 'intro';
      this.stateT = 0;
      this.finishOrder = [];
      this.outOrder = [];
      this.ended = false;
      this.paused = false;
      this.speed = 1;
      this.limit = cfg.practice ? 300 : this.arena.kind === 'race' ? (cfg.final ? 200 : 150) : (cfg.final ? 220 : 90);
      this.confetti = new Gfx.Confetti(this.scene);
      this.camera = game.camera;
      this.cam = { yaw: 0, pitch: 0.36, dist: 9.5, focus: new V(), idle: 0 };
      this.spectate = null;
      this.hudT = 0;
      this.makeChars(entrants);
      this.player = this.chars.find((c) => c.isPlayer) || null;
      if (this.player) {
        this.cam.focus.copy(this.player.body.pos);
        if (this.arena.kind !== 'race') this.cam.yaw = Math.atan2(this.player.body.pos.x, this.player.body.pos.z);
        else this.cam.yaw = 0;
      }
      this.introDur = 3.6;
      this.game.ui.roundIntro({
        label: cfg.practice ? 'PRACTICE' : cfg.final ? 'FINAL ROUND' : 'ROUND ' + (cfg.index + 1),
        name: cfg.name,
        type: cfg.final ? 'FINAL' : TYPE_LABEL[this.arena.kind],
        goal: this.goalText(),
        tip: this.tipText(),
        skip: this.net === 'client' ? 'The host starts the round' : 'Press Space to skip',
      });
      Sfx.music.start(cfg.final ? 'final' : this.arena.kind === 'race' ? 'race' : 'survival');
      Sfx.play('whoosh');
    }

    goalText() {
      const c = this.cfg, n = this.chars.length;
      if (c.practice) return this.arena.kind === 'race' ? 'Reach the finish line' : 'Stay on the arena as long as you can';
      if (this.arena.kind === 'race') return c.final ? 'First to grab the crown wins!' : `Top ${c.quota} of ${n} qualify`;
      return c.final ? 'Last one standing wins!' : `Survive until only ${c.quota} are left`;
    }
    tipText() {
      const k = this.arena.kind;
      if (k === 'tiles') return 'Tiles fall shortly after you step on them. Keep moving, and jump to save the floor!';
      if (k === 'spin') return 'Jump over the low red bar. Stay on the ground when the high yellow bar comes round!';
      return 'Fall off and you go back to the last checkpoint flag.';
    }

    setupLights() {
      const q = this.game.settings.quality;
      const hemi = new THREE.HemisphereLight(0xffffff, 0x9d8cc0, 0.78);
      this.scene.add(hemi);
      const sun = new THREE.DirectionalLight(0xffffff, 0.72);
      sun.position.set(-18, 40, 14);
      if (q >= 1) {
        sun.castShadow = true;
        const s = q >= 2 ? 2048 : 1024;
        sun.shadow.mapSize.set(s, s);
        const e = 26;
        sun.shadow.camera.left = -e; sun.shadow.camera.right = e;
        sun.shadow.camera.top = e; sun.shadow.camera.bottom = -e;
        sun.shadow.camera.near = 1; sun.shadow.camera.far = 120;
        sun.shadow.bias = -0.0006;
        sun.shadow.normalBias = 0.03;
      }
      this.scene.add(sun);
      this.scene.add(sun.target);
      this.sun = sun;
    }

    makeChars(entrants) {
      if (!shadowGeo) {
        shadowGeo = Gfx.share(new THREE.PlaneGeometry(1.3, 1.3));
        shadowGeo.rotateX(-Math.PI / 2);
        markerGeo = Gfx.share(new THREE.ConeGeometry(0.22, 0.4, 3));
        markerGeo.rotateX(Math.PI);
      }
      const shadowMat = new THREE.MeshBasicMaterial({ map: Gfx.tex.blob, transparent: true, depthWrite: false });
      this.shadowMat = shadowMat;
      const order = this.rng.shuffle(entrants.map((_, i) => i));
      this.chars = entrants.map((e, i) => {
        const model = Wobbler.build(e.look);
        this.scene.add(model.root);
        const body = new Phys.Body();
        const sp = this.arena.spawns[order[i] % this.arena.spawns.length];
        body.pos.set(sp.x, (this.arena.kind === 'tiles' ? 0 : 0) + 0.55, sp.z);
        body.facing = this.arena.kind === 'race' ? Math.PI : Math.atan2(-sp.x, -sp.z);
        const shadow = new THREE.Mesh(shadowGeo, shadowMat);
        shadow.renderOrder = 1;
        this.scene.add(shadow);
        const ch = {
          e, id: e.id, name: e.name, isPlayer: !!e.isPlayer, body, model, shadow,
          ctrl: { mx: 0, mz: 0, jump: false, dive: false },
          brain: null, finished: false, out: false, cp: 0, hideT: -1, _ray: {}, spawn: sp,
        };
        // puppets are moved by the network: on a client everyone but you, on the host your friends
        ch.puppet = this.net === 'client' ? !ch.isPlayer : (this.net === 'host' && !!e.pid && !ch.isPlayer);
        if (!ch.puppet && (!ch.isPlayer || this.game.autoplay)) ch.brain = new Bots.Brain(ch, ch.isPlayer ? 0.8 : e.skill, U.rng(this.cfg.seed + i * 977));
        if (!ch.isPlayer) this.addLabel(ch);
        if (ch.isPlayer) {
          const mk = new THREE.Mesh(markerGeo, Gfx.basic(0xffe14d));
          mk.position.y = 1.55;
          model.root.add(mk);
          ch.marker = mk;
        }
        return ch;
      });
      this.bodies = this.chars.map((c) => c.body);
      this.puppetBodies = this.chars.filter((c) => c.puppet).map((c) => c.body);
      this.byId = new Map(this.chars.map((c) => [c.id, c]));
    }

    // everyone's MMR, for name tags and the scoreboard
    mmrOf(ch) {
      return Math.round(ch.e.isPlayer ? Ranked.state.mmr : (ch.e.rating || Ranked.START_MMR));
    }
    unrankedOf(ch) {
      return ch.e.isPlayer ? Ranked.state.placementsLeft > 0 : !!ch.e.unranked;
    }
    // name tag with MMR over every other player (friends in yellow)
    addLabel(ch) {
      const mmr = this.mmrOf(ch);
      const unr = this.unrankedOf(ch);
      const tier = Ranked.TIERS[Ranked.tierOf(Ranked.mmrToDiv(mmr))];
      const friend = !!ch.e.human;
      const tex = Gfx.canvasTex(320, 104, (g, w) => {
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        g.font = '700 40px Fredoka, "Trebuchet MS", sans-serif';
        g.lineWidth = 10; g.strokeStyle = '#2a1d4a';
        g.strokeText(ch.name, w / 2, 30);
        g.fillStyle = friend ? '#fff07a' : '#ffffff';
        g.fillText(ch.name, w / 2, 30);
        const label = mmr + ' MMR';
        g.font = '700 28px Fredoka, "Trebuchet MS", sans-serif';
        const tw = g.measureText(label).width + 30;
        const x0 = (w - tw) / 2, y0 = 60, hh = 38;
        g.fillStyle = '#2a1d4a';
        g.beginPath(); g.arc(x0 + hh / 2, y0 + hh / 2, hh / 2 + 3, Math.PI / 2, Math.PI * 1.5); g.arc(x0 + tw - hh / 2, y0 + hh / 2, hh / 2 + 3, -Math.PI / 2, Math.PI / 2); g.fill();
        g.fillStyle = unr ? '#cfc8e6' : tier.color;
        g.beginPath(); g.arc(x0 + hh / 2, y0 + hh / 2, hh / 2, Math.PI / 2, Math.PI * 1.5); g.arc(x0 + tw - hh / 2, y0 + hh / 2, hh / 2, -Math.PI / 2, Math.PI / 2); g.fill();
        g.fillStyle = '#2a1d4a';
        g.fillText(label, w / 2, y0 + hh / 2 + 2);
      }, { repeat: false });
      const mat = Gfx.own(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
      const sp = new THREE.Sprite(mat);
      sp.scale.set(2.6, 0.85, 1);
      sp.position.y = 2.0;
      ch.model.root.add(sp);
      ch.label = sp;
    }
    // the scoreboard: everyone, their MMR and how they're doing
    scoreRows() {
      const A = this.arena;
      let list;
      if (A.kind === 'race') {
        const rest = this.chars.filter((c) => !c.finished).sort((a, b) => A.progress(b) - A.progress(a));
        list = this.finishOrder.concat(rest);
      } else {
        list = this.chars.filter((c) => !c.out).concat(this.outOrder.slice().reverse());
      }
      const q = this.cfg.final ? 'Won' : this.cfg.practice ? 'Finished' : 'Qualified';
      return list.map((c, i) => ({
        pos: i + 1, name: c.name, mmr: this.mmrOf(c), unranked: this.unrankedOf(c), you: c.isPlayer, human: !!c.e.human,
        status: c.finished ? q : c.out ? 'Out' : A.kind === 'race' ? 'Racing' : 'Alive',
      }));
    }

    // ---------- main per-frame entry ----------
    frame(dt) {
      if (this.paused) { Input.look(); return; }
      this.stateT += dt;
      if (this.net === 'client') {
        this.clientFrame(dt);
        this.visuals(dt);
        this.updateCamera(dt);
        this.updateHud(dt);
        Online.tick(this, dt);
        return;
      }
      const skip = this.state === 'intro' && (Input.jumpHit() || this.skipIntro);
      this.readPlayerInput(dt);
      if (this.state === 'intro') {
        // let things settle and animate while the camera flies over
        this.simulate(dt, false);
        if (this.stateT > this.introDur || skip) {
          this.skipIntro = false;
          this.state = 'count'; this.stateT = 0; this.lastCount = 4;
          this.game.ui.roundIntroHide();
          this.snapCamera();
          this.netEv('count');
        }
      } else if (this.state === 'count') {
        this.simulate(dt, false);
        const n = 3 - Math.floor(this.stateT);
        if (n !== this.lastCount && n > 0) { this.lastCount = n; this.game.ui.countdown(String(n)); Sfx.play('beep'); }
        if (this.stateT >= 3) {
          this.state = 'play'; this.stateT = 0;
          this.game.ui.countdown('GO!');
          Sfx.play('go');
          this.netEv('play');
        }
      } else if (this.state === 'play') {
        const ff = (Input.down('KeyF') || this.game.ui.ffHeld) && this.canFastForward();
        this.speed = ff ? 5 : 1;
        this.simulate(dt * this.speed, true);
      } else if (this.state === 'end') {
        this.simulate(dt, false);
        if (this.stateT > 3.2 && !this.ended) {
          this.ended = true;
          this.game.onRoundEnd(this, this.result);
        }
      }
      this.visuals(dt);
      this.updateCamera(dt);
      this.updateHud(dt);
      if (this.net) Online.tick(this, dt);
    }

    // a client follows the host: the host says when the countdown starts, when to go and when it's over
    clientFrame(dt) {
      this.readPlayerInput(dt);
      if (this.state === 'count') {
        const n = 3 - Math.floor(this.stateT);
        if (n !== this.lastCount && n > 0) { this.lastCount = n; this.game.ui.countdown(String(n)); Sfx.play('beep'); }
      }
      this.simulate(dt, this.state === 'play');
    }

    netEv(type, data) {
      if (this.net === 'host') Online.hostEvent(type, data);
    }

    canFastForward() {
      if (this.net) return false;
      if (!this.player) return true;
      return this.player.finished || this.player.out;
    }

    readPlayerInput() {
      const p = this.player;
      if (!p || p.brain) return;
      const c = p.ctrl;
      const canMove = this.state === 'play' && !p.finished && !p.out && !this.overlay;
      if (!canMove) {
        c.mx = c.mz = 0;
        if (this.state === 'count') { Input.jumpHit(); Input.diveHit(); }
        return;
      }
      const mv = Input.move();
      const y = this.cam.yaw;
      const fx = -Math.sin(y), fz = -Math.cos(y), rx = Math.cos(y), rz = -Math.sin(y);
      c.mx = rx * mv.x + fx * mv.y;
      c.mz = rz * mv.x + fz * mv.y;
      if (Input.jumpHit()) c.jump = true;
      if (Input.diveHit()) c.dive = true;
    }

    simulate(dt, rules) {
      this.acc = (this.acc || 0) + Math.min(dt, 0.25);
      let n = 0;
      while (this.acc >= DT && n < 60) {
        this.acc -= DT; n++;
        this.step(DT, rules);
      }
    }

    step(dt, rules) {
      const playing = rules || this.state === 'end';
      this.arena.live = playing;
      if (playing) {
        this.time += dt;
        if (this.net === 'client' && this.netAt) {
          // keep our clock in step with the host's so the obstacles line up
          const est = this.netTime + (performance.now() / 1000 - this.netAt);
          const d = est - this.time;
          if (Math.abs(d) > 0.6) this.time = est; else this.time += d * 0.02;
        }
      }
      this.arena.update(this.time, dt);
      for (const ch of this.chars) {
        if (ch.out || (ch.finished && ch.hideT < 0)) continue;
        if (ch.puppet) { this.updatePuppet(ch, dt); continue; }
        if (ch.brain && playing) ch.brain.update(dt, this);
        if (!playing) { ch.ctrl.mx = ch.ctrl.mz = 0; ch.ctrl.jump = ch.ctrl.dive = false; }
        Phys.drive(ch.body, ch.ctrl, dt);
        Phys.stepBody(this.arena.world, ch.body, dt);
      }
      if (this.net === 'client') {
        if (this.player) Phys.collideOne(this.player.body, this.puppetBodies);
      } else Phys.collidePairs(this.bodies);
      if (rules) this.rules(dt);
      else this.safety();
    }

    // move a networked character smoothly toward where it was last reported
    updatePuppet(ch, dt) {
      const n = ch.net, b = ch.body;
      if (!n) return;
      const age = Math.min(0.2, performance.now() / 1000 - n.at);
      const tx = n.x + n.vx * age, ty = n.y + n.vy * age, tz = n.z + n.vz * age;
      const dx = tx - b.pos.x, dy = ty - b.pos.y, dz = tz - b.pos.z;
      if (dx * dx + dy * dy + dz * dz > 16) b.pos.set(tx, ty, tz);
      else {
        const k = Math.min(1, dt * 18);
        b.pos.x += dx * k; b.pos.y += dy * k; b.pos.z += dz * k;
      }
      const wasG = b.grounded, vy0 = b.vel.y;
      b.vel.set(n.vx, n.vy, n.vz);
      b.grounded = !!(n.fl & 1);
      b.diving = !!(n.fl & 2);
      b.stun = n.fl & 4 ? 0.2 : 0;
      b.ghost = n.fl & 32 ? 0.2 : 0;
      if (wasG && !b.grounded && b.vel.y > 4) b.ev.jump = true;
      if (!wasG && b.grounded) b.ev.land = Math.max(b.ev.land, -vy0);
      b.facing = U.angleDamp(b.facing, n.f, 20, dt);
    }

    // ---------- network messages ----------
    snapshot() {
      const c = [];
      for (const ch of this.chars) {
        const b = ch.body;
        const fl = (b.grounded ? 1 : 0) | (b.diving ? 2 : 0) | (b.stun > 0 ? 4 : 0) | (ch.finished ? 8 : 0)
          | (ch.out ? 16 : 0) | (b.ghost > 0 ? 32 : 0);
        c.push(ch.id, Math.round(b.pos.x * 100), Math.round(b.pos.y * 100), Math.round(b.pos.z * 100),
          Math.round(b.vel.x * 10), Math.round(b.vel.y * 10), Math.round(b.vel.z * 10), Math.round(U.wrapAngle(b.facing) * 100), fl);
      }
      const msg = { k: 's', t: Math.round(this.time * 1000) / 1000, c };
      if (this.netTiles.length) { msg.tl = this.netTiles; this.netTiles = []; }
      return msg;
    }
    localState() {
      const p = this.player;
      if (!p) return null;
      const b = p.body;
      const r2 = (v) => Math.round(v * 100) / 100;
      const fl = (b.grounded ? 1 : 0) | (b.diving ? 2 : 0) | (b.stun > 0 ? 4 : 0) | (b.ghost > 0 ? 32 : 0);
      const msg = { k: 'p', s: [r2(b.pos.x), r2(b.pos.y), r2(b.pos.z), r2(b.vel.x), r2(b.vel.y), r2(b.vel.z), r2(U.wrapAngle(b.facing)), fl] };
      if (this.netTiles.length) { msg.tl = this.netTiles; this.netTiles = []; }
      return msg;
    }
    // host: a friend told us where they are
    netReport(id, m) {
      const ch = this.byId.get(id);
      if (!ch || !ch.puppet || !Array.isArray(m.s) || m.s.length < 8) return;
      const s = m.s.map(Number);
      if (s.some((v) => !Number.isFinite(v))) return;
      ch.net = { x: s[0], y: s[1], z: s[2], vx: s[3], vy: s[4], vz: s[5], f: s[6], fl: s[7] | 0, at: performance.now() / 1000 };
      if (Array.isArray(m.tl) && this.arena.kind === 'tiles') this.netTileList(m.tl);
    }
    netTileList(list) {
      for (const gi of list.slice(0, 200)) {
        const t = this.arena.tiles[gi | 0];
        if (t) this.arena.trigger(t, 'net');
      }
    }
    // client: something happened in the host's game
    onNet(m) {
      if (m.k === 's') {
        const now = performance.now() / 1000;
        if (typeof m.t === 'number') { this.netTime = m.t; this.netAt = now; }
        const c = m.c;
        if (Array.isArray(c)) {
          for (let i = 0; i + 8 < c.length; i += 9) {
            const ch = this.byId.get(c[i]);
            if (!ch || !ch.puppet) continue;
            ch.net = { x: c[i + 1] / 100, y: c[i + 2] / 100, z: c[i + 3] / 100, vx: c[i + 4] / 10, vy: c[i + 5] / 10, vz: c[i + 6] / 10, f: c[i + 7] / 100, fl: c[i + 8] | 0, at: now };
          }
        }
        if (Array.isArray(m.tl) && this.arena.kind === 'tiles') this.netTileList(m.tl);
        return;
      }
      if (m.k !== 'ev') return;
      const ch = m.id != null ? this.byId.get(m.id) : null;
      switch (m.e) {
        case 'count':
          if (this.state === 'intro') {
            this.state = 'count'; this.stateT = 0; this.lastCount = 4;
            this.game.ui.roundIntroHide();
            this.snapCamera();
          }
          break;
        case 'play':
          if (this.state === 'intro' || this.state === 'count') {
            if (this.state === 'intro') { this.game.ui.roundIntroHide(); this.snapCamera(); }
            this.state = 'play'; this.stateT = 0; this.time = 0;
            this.game.ui.countdown('GO!');
            Sfx.play('go');
          }
          break;
        case 'fin': if (ch && !ch.finished) this.finish(ch); break;
        case 'out': if (ch && !ch.out) this.eliminate(ch); break;
        case 'end':
          this.endRound(m.reason, { reason: m.reason, order: Array.isArray(m.order) ? m.order : [], qualified: new Set(Array.isArray(m.qualified) ? m.qualified : []) });
          break;
        default: break;
      }
    }
    // host: a friend disconnected, a bot takes over their Wobbler
    dropHuman(id) {
      const ch = this.byId.get(id);
      if (!ch) return;
      ch.e.human = false;
      if (ch.puppet && this.net === 'host') {
        ch.puppet = false;
        ch.net = null;
        ch.brain = new Bots.Brain(ch, 0.5, U.rng(id * 31 + 7));
        this.puppetBodies = this.chars.filter((c) => c.puppet).map((c) => c.body);
      }
    }

    // before the start, nobody may fall to their doom
    safety() {
      for (const ch of this.chars) {
        if (ch.body.pos.y < -6) { ch.body.pos.set(ch.spawn.x, 1, ch.spawn.z); ch.body.vel.set(0, 0, 0); }
      }
    }

    rules() {
      const A = this.arena;
      const auth = this.net !== 'client'; // only the host decides who finishes or is out
      if (A.kind === 'race') {
        const cps = A.checkpoints;
        for (const ch of this.chars) {
          if (ch.finished) {
            if (ch.hideT >= 0) {
              ch.hideT -= DT;
              if (ch.hideT < 0) { ch.body.active = false; ch.model.root.visible = false; ch.shadow.visible = false; }
            }
            continue;
          }
          const b = ch.body;
          if (!ch.puppet) {
            while (ch.cp + 1 < cps.length && b.pos.z < cps[ch.cp + 1].z + 1.5 && b.grounded) ch.cp++;
            if (b.pos.y < cps[ch.cp].y - A.killMargin) this.respawn(ch);
          }
          if (!auth) continue;
          if (A.crownPos) {
            if (b.pos.distanceTo(A.crownPos) < 2.0) this.finish(ch);
          } else if (b.pos.z < A.finishZ && b.pos.y > A.finishY - 1.5) this.finish(ch);
          if (this.state !== 'play') return;
        }
      } else if (auth) {
        for (const ch of this.chars) {
          if (ch.out) continue;
          if (ch.body.pos.y < A.killY) {
            this.eliminate(ch);
            if (this.state !== 'play') return;
          }
        }
      } else if (this.player && !this.player.out && this.player.body.pos.y < A.killY - 20) {
        this.player.body.frozen = true; // waiting for the host to call it
      }
      if (auth && this.time >= this.limit) this.endRound('time');
    }

    respawn(ch) {
      const cp = this.arena.checkpoints[ch.cp];
      const b = ch.body;
      b.pos.set(this.rng.range(-cp.w / 2, cp.w / 2), cp.y + 0.6, cp.z + this.rng.range(-1, 1));
      b.vel.set(0, 0, 0);
      b.stun = 0; b.diving = false; b.ghost = 1.2; b.facing = Math.PI;
      b.grounded = false; b.groundCol = null;
      if (ch.isPlayer) { Sfx.play('splash', 0.6); Sfx.play('respawn'); this.cam.focus.copy(b.pos); }
    }

    finish(ch) {
      ch.finished = true;
      ch.finishTime = this.time;
      ch.hideT = 1.4;
      this.finishOrder.push(ch);
      this.confetti.burst(ch.body.pos, 30, 9);
      const final = this.cfg.final;
      if (ch.isPlayer) {
        if (final) { Sfx.play('crown'); }
        else {
          Sfx.play('qualify');
          this.game.ui.banner(this.cfg.practice ? 'FINISHED!' : 'QUALIFIED!', 'good');
        }
      } else Sfx.play('cheer', this.near(ch.body.pos) * 0.5);
      if (final && !this.cfg.practice) {
        if (this.arena.crown) this.arena.crown.visible = false;
        this.confetti.burst(ch.body.pos, 120, 14);
      }
      this.netEv('fin', { id: ch.id });
      if (this.net === 'client') return;
      if (final && !this.cfg.practice) {
        this.endRound('crown');
        return;
      }
      const need = this.cfg.practice ? this.chars.length : this.cfg.quota;
      if (this.finishOrder.length >= need) this.endRound('quota');
      else if (this.cfg.practice && ch.isPlayer) this.endRound('quota');
    }

    eliminate(ch) {
      ch.out = true;
      ch.outTime = this.time;
      ch.body.active = false;
      ch.model.root.visible = false;
      ch.shadow.visible = false;
      this.outOrder.push(ch);
      this.netEv('out', { id: ch.id });
      if (ch.isPlayer) {
        Sfx.play('splash');
        if (!this.net) { this.endRound('player-out'); return; }
        // online the round goes on for everyone else; you watch
        this.game.ui.banner('ELIMINATED', 'bad');
        Sfx.play('eliminated');
      } else Sfx.play('splash', this.near(ch.body.pos) * 0.5);
      if (this.net === 'client') return;
      const alive = this.chars.filter((c) => !c.out).length;
      if (!this.cfg.practice && alive <= this.cfg.quota) this.endRound('quota');
      else if (this.net === 'host' && !this.chars.some((c) => !c.out && c.e.human)) this.endRound('humans-out');
    }

    endRound(reason, given) {
      if (this.state === 'end') return;
      if (this.state === 'intro') this.game.ui.roundIntroHide();
      this.state = 'end';
      this.stateT = 0;
      this.endReason = reason;
      this.result = given || this.computeResult(reason);
      if (!given) this.netEv('end', { reason, order: this.result.order, qualified: Array.from(this.result.qualified) });
      const p = this.player;
      if (this.cfg.final && !this.cfg.practice) {
        const w = this.byId.get(this.result.order[0]);
        if (w && (!p || w !== p)) this.game.ui.toast('👑 ' + w.name + ' wins the crown!');
      }
      if (!p) return;
      if (this.net && p.out && !this.cfg.final) return; // already told them
      const q = this.result.qualified.has(p.id);
      if (this.cfg.practice) {
        if (reason === 'player-out' || reason === 'time') this.game.ui.banner(this.arena.kind === 'race' ? 'TIME UP' : 'OUT!', 'bad');
        else if (this.arena.kind !== 'race') this.game.ui.banner('SURVIVED!', 'good');
        return;
      }
      if (this.cfg.final) {
        if (q) { this.game.ui.banner('YOU WIN!', 'crown'); Sfx.play('crown'); }
        else { this.game.ui.banner(reason === 'player-out' ? 'ELIMINATED' : 'SO CLOSE!', 'bad'); Sfx.play('eliminated'); }
      } else if (q) {
        if (this.arena.kind !== 'race' || !p.finished) { this.game.ui.banner('QUALIFIED!', 'good'); Sfx.play('qualify'); }
      } else {
        this.game.ui.banner('ELIMINATED', 'bad');
        Sfx.play('eliminated');
      }
      if (reason === 'time' && this.arena.kind === 'race') this.game.ui.toast('Time up!');
    }

    computeResult(reason) {
      const A = this.arena;
      let order, qualified;
      if (A.kind === 'race') {
        const rest = this.chars.filter((c) => !c.finished).sort((a, b) => A.progress(b) - A.progress(a));
        order = this.finishOrder.concat(rest);
        if (this.cfg.final) qualified = order.slice(0, 1);
        else qualified = order.slice(0, Math.min(this.cfg.quota, order.length));
      } else {
        const alive = this.chars.filter((c) => !c.out)
          .sort((a, b) => Math.hypot(a.body.pos.x, a.body.pos.z) - Math.hypot(b.body.pos.x, b.body.pos.z));
        order = alive.concat(this.outOrder.slice().reverse());
        if (this.cfg.final) qualified = order.slice(0, 1);
        else qualified = alive.length ? alive : order.slice(0, 1);
      }
      if (this.cfg.practice) qualified = order.slice();
      return {
        reason,
        order: order.map((c) => c.id),
        qualified: new Set(qualified.map((c) => c.id)),
        playerKnownOnly: reason === 'player-out',
      };
    }

    near(p) {
      const d = p.distanceTo(this.cam.focus);
      return 1 / (1 + d * d / 60);
    }

    // ---------- visuals ----------
    visuals(dt) {
      const t = performance.now() / 1000;
      this.arena.frame(t, dt);
      const world = this.arena.world;
      for (const ch of this.chars) {
        const b = ch.body;
        if (!ch.model.root.visible) { this.clearEv(b); continue; }
        Wobbler.animate(ch.model, b, dt, t);
        if (ch.marker) ch.marker.position.y = 1.65 + Math.sin(t * 4) * 0.08;
        if (ch.label) {
          const d = b.pos.distanceTo(this.cam.focus);
          ch.label.visible = this.game.settings.nameTags !== false && this.state !== 'intro' && (d < 14 || (ch.e.human && d < 60));
        }
        // sounds
        const g = ch.isPlayer ? 1 : this.near(b.pos) * 0.55;
        if (b.ev.jump) Sfx.play('jump', g);
        if (b.ev.land > 9) Sfx.play('land', g * Math.min(1, b.ev.land / 20));
        if (b.ev.bounce) Sfx.play('bounce', g);
        if (b.ev.hit) Sfx.play('hit', g);
        if (b.ev.dive) Sfx.play('dive', g);
        if (b.ev.bump) Sfx.play('bump', g * 0.7);
        this.clearEv(b);
        // ghost flicker after respawn
        ch.model.root.visible = !(b.ghost > 0 && Math.floor(t * 12) % 2 === 0) || !b.active;
        if (!b.active) ch.model.root.visible = false;
        // blob shadow
        const hit = world.rayDown(b.pos.x, b.pos.y, b.pos.z, 40, ch._ray);
        if (hit && b.active) {
          const h = b.pos.y - 0.5 - hit.y;
          ch.shadow.visible = true;
          ch.shadow.position.set(b.pos.x, hit.y + 0.04, b.pos.z);
          ch.shadow.scale.setScalar(Math.max(0.35, 1.05 - h * 0.08));
        } else ch.shadow.visible = false;
      }
      this.confetti.update(dt);
    }
    clearEv(b) {
      b.ev.jump = false; b.ev.land = 0; b.ev.bounce = false; b.ev.hit = 0; b.ev.dive = false; b.ev.bump = 0;
    }

    pickSpectate(next) {
      const cands = this.chars.filter((c) => !c.out && !c.finished && !c.isPlayer);
      if (!cands.length) return this.spectate;
      if (next && this.spectate) {
        const i = cands.indexOf(this.spectate);
        return cands[(i + 1) % cands.length];
      }
      if (this.arena.kind === 'race') {
        cands.sort((a, b) => this.arena.progress(b) - this.arena.progress(a));
        return cands[0];
      }
      return cands[Math.floor(this.rng() * cands.length)];
    }

    focusChar() {
      const p = this.player;
      if (p && !p.out && !p.finished) return p;
      if (p && p.finished && p.hideT >= 0) return p;
      if (!this.spectate || this.spectate.out || this.spectate.finished) this.spectate = this.pickSpectate(false);
      return this.spectate;
    }

    snapCamera() {
      const f = this.focusChar();
      if (f) this.cam.focus.copy(f.body.pos);
    }

    updateCamera(dt) {
      const cam = this.cam, A = this.arena;
      const s = this.game.settings;
      const lk = Input.look();
      if (this.state === 'intro') {
        const k = U.smooth(U.clamp(this.stateT / this.introDur, 0, 1));
        if (A.kind === 'race') {
          const z = U.lerp(A.endZ + 6, 14, k);
          const seg = A.segmentAt(z);
          const y = seg ? U.lerp(seg.y0, seg.y1, 0.5) : (z < A.finishZ + 1 ? A.finishY : 0);
          this.camera.position.set(Math.sin(k * 3) * 6 + 9, y + 13, z + 9);
          this.camera.lookAt(0, y, z - 8);
        } else {
          const a = k * 2.2 + 0.6;
          this.camera.position.set(Math.cos(a) * 30, 20 - k * 4, Math.sin(a) * 30);
          this.camera.lookAt(0, A.kind === 'tiles' ? -4 : 0, 0);
        }
        this.updateSun(new V(0, 0, this.camera.position.z - 10));
        return;
      }
      const sens = 0.0026 * s.sensitivity;
      if (lk.x || lk.y) cam.idle = 0; else cam.idle += dt;
      cam.yaw -= lk.x * sens;
      cam.pitch = U.clamp(cam.pitch + lk.y * sens * (s.invertY ? -1 : 1), -0.15, 1.25);
      const f = this.focusChar();
      // spectator controls
      if ((this.player && (this.player.finished || this.player.out)) && this.state === 'play') {
        if (Input.hit('Space') || this.game.ui.consumeNextSpectate()) this.spectate = this.pickSpectate(true);
      }
      if (A.kind === 'race' && cam.idle > 1.6 && !Input.touch) cam.yaw = U.angleDamp(cam.yaw, 0, 0.9, dt);
      if (f) {
        const tgt = f.body.pos;
        const far = cam.focus.distanceTo(tgt) > 12;
        if (far) cam.focus.copy(tgt);
        cam.focus.x = U.damp(cam.focus.x, tgt.x, 14, dt);
        cam.focus.z = U.damp(cam.focus.z, tgt.z, 14, dt);
        cam.focus.y = U.damp(cam.focus.y, Math.max(tgt.y, (A.kind === 'race' ? -4 : A.kind === 'tiles' ? -26 : -6)), 8, dt);
      }
      const cp = Math.cos(cam.pitch);
      this.camera.position.set(
        cam.focus.x + Math.sin(cam.yaw) * cp * cam.dist,
        cam.focus.y + 1.2 + Math.sin(cam.pitch) * cam.dist,
        cam.focus.z + Math.cos(cam.yaw) * cp * cam.dist,
      );
      this.camera.lookAt(cam.focus.x, cam.focus.y + 1.0, cam.focus.z);
      this.updateSun(cam.focus);
    }

    updateSun(p) {
      this.sun.target.position.set(p.x, p.y, p.z);
      this.sun.position.set(p.x - 18, p.y + 40, p.z + 14);
    }

    updateHud(dt) {
      this.hudT -= dt;
      if (this.hudT > 0) return;
      this.hudT = 0.15;
      const A = this.arena, c = this.cfg, p = this.player;
      const h = { timer: this.state === 'play' ? U.fmtTime(this.limit - this.time) : '', pos: '', posLabel: '', objective: '', spectate: '', ff: false };
      const total = this.chars.length;
      if (A.kind === 'race') {
        if (c.final) h.objective = 'Grab the crown!';
        else if (c.practice) h.objective = 'Practice';
        else h.objective = `Qualified <b>${this.finishOrder.length}</b> / ${c.quota}`;
        if (p && !p.finished) {
          let ahead = 0;
          const myP = A.progress(p);
          for (const o of this.chars) if (o !== p && !o.finished && A.progress(o) > myP) ahead++;
          h.pos = '#' + (this.finishOrder.length + ahead + 1);
          h.posLabel = 'of ' + total;
        }
      } else {
        const alive = this.chars.filter((x) => !x.out).length;
        h.objective = c.final ? `Alive <b>${alive}</b> · last one wins` : c.practice ? `Alive <b>${alive}</b>` : `Alive <b>${alive}</b> · ${c.quota} survive`;
        if (p && !p.out) { h.pos = String(alive); h.posLabel = 'alive'; }
      }
      if (p && (p.finished || p.out) && this.state === 'play') {
        const f = this.focusChar();
        if (f && f !== p) { h.spectate = f.name; h.ff = true; }
      }
      this.game.ui.hud(h);
      const sb = Input.down('Tab') || this.game.ui.sbOpen;
      this.game.ui.scoreboard(sb ? this.scoreRows() : null, this.cfg);
    }

    dispose() {
      // free GPU memory for everything that was made just for this round
      this.scene.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        if (o.geometry && !o.geometry.userData.shared && !o.isSprite) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of mats) {
          if (m.userData.own) {
            if (m.map) m.map.dispose();
            m.dispose();
          }
        }
      });
      this.scene.clear();
      if (this.shadowMat) this.shadowMat.dispose();
    }
  }

  return { Round, DT };
})();
