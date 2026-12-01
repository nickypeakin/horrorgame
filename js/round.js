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
      this.dt = DT;
      this.rng = U.rng(cfg.seed);
      const pal = cfg.pal || this.rng.pick(Gfx.PALETTES);
      this.pal = pal;
      this.scene = new THREE.Scene();
      this.scene.fog = new THREE.Fog(pal.fog, 80, 300);
      this.setupLights();
      this.arena = Arenas.create(cfg.type, this.scene, {
        rng: U.rng(cfg.seed + 1), diff: cfg.diff, pal, final: cfg.final, players: entrants.length,
        forceSegments: cfg.forceSegments,
      });
      if (this.arena.kind === 'tiles') {
        this.arena.onCrack = (tile) => {
          const d = this.cam ? Math.hypot(tile.x - this.cam.focus.x, tile.z - this.cam.focus.z) : 99;
          if (d < 6) Sfx.play('crack', 0.6 / (1 + d * 0.3));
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
        if (!ch.isPlayer || this.game.autoplay) ch.brain = new Bots.Brain(ch, ch.isPlayer ? 0.8 : e.skill, U.rng(this.cfg.seed + i * 977));
        if (ch.isPlayer) {
          const mk = new THREE.Mesh(markerGeo, Gfx.basic(0xffe14d));
          mk.position.y = 1.55;
          model.root.add(mk);
          ch.marker = mk;
        }
        return ch;
      });
      this.bodies = this.chars.map((c) => c.body);
    }

    // ---------- main per-frame entry ----------
    frame(dt) {
      if (this.paused) { Input.look(); return; }
      this.stateT += dt;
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
        }
      } else if (this.state === 'count') {
        this.simulate(dt, false);
        const n = 3 - Math.floor(this.stateT);
        if (n !== this.lastCount && n > 0) { this.lastCount = n; this.game.ui.countdown(String(n)); Sfx.play('beep'); }
        if (this.stateT >= 3) {
          this.state = 'play'; this.stateT = 0;
          this.game.ui.countdown('GO!');
          Sfx.play('go');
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
    }

    canFastForward() {
      if (!this.player) return true;
      return this.player.finished || this.player.out;
    }

    readPlayerInput() {
      const p = this.player;
      if (!p || p.brain) return;
      const c = p.ctrl;
      const canMove = this.state === 'play' && !p.finished && !p.out;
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
      if (playing) this.time += dt;
      this.arena.update(this.time, dt);
      for (const ch of this.chars) {
        if (ch.out || (ch.finished && ch.hideT < 0)) continue;
        if (ch.brain && playing) ch.brain.update(dt, this);
        if (!playing) { ch.ctrl.mx = ch.ctrl.mz = 0; ch.ctrl.jump = ch.ctrl.dive = false; }
        Phys.drive(ch.body, ch.ctrl, dt);
        Phys.stepBody(this.arena.world, ch.body, dt);
      }
      Phys.collidePairs(this.bodies);
      if (rules) this.rules(dt);
      else this.safety();
    }

    // before the start, nobody may fall to their doom
    safety() {
      for (const ch of this.chars) {
        if (ch.body.pos.y < -6) { ch.body.pos.set(ch.spawn.x, 1, ch.spawn.z); ch.body.vel.set(0, 0, 0); }
      }
    }

    rules() {
      const A = this.arena;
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
          while (ch.cp + 1 < cps.length && b.pos.z < cps[ch.cp + 1].z + 1.5 && b.grounded) ch.cp++;
          if (b.pos.y < cps[ch.cp].y - A.killMargin) this.respawn(ch);
          if (A.crownPos) {
            if (b.pos.distanceTo(A.crownPos) < 2.0) this.finish(ch);
          } else if (b.pos.z < A.finishZ && b.pos.y > A.finishY - 1.5) this.finish(ch);
          if (this.state !== 'play') return;
        }
      } else {
        for (const ch of this.chars) {
          if (ch.out) continue;
          if (ch.body.pos.y < A.killY) {
            this.eliminate(ch);
            if (this.state !== 'play') return;
          }
        }
      }
      if (this.time >= this.limit) this.endRound('time');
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
        if (this.crown) this.crown.visible = false;
        if (this.arena.crown) this.arena.crown.visible = false;
        this.confetti.burst(ch.body.pos, 120, 14);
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
      if (ch.isPlayer) {
        Sfx.play('splash');
        this.endRound('player-out');
        return;
      }
      Sfx.play('splash', this.near(ch.body.pos) * 0.5);
      const alive = this.chars.filter((c) => !c.out).length;
      if (!this.cfg.practice && alive <= this.cfg.quota) this.endRound('quota');
    }

    endRound(reason) {
      if (this.state === 'end') return;
      this.state = 'end';
      this.stateT = 0;
      this.endReason = reason;
      this.result = this.computeResult(reason);
      const p = this.player;
      if (!p) return;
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
    }

    dispose() {
      // free GPU memory for everything that was made just for this round
      this.scene.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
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
