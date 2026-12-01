'use strict';
// Bot brains. Skill (0..1) sets their speed, reaction time and how often they notice hazards.
const Bots = (() => {
  const V = THREE.Vector3;
  const _q = new V(), _pv = new V(), _hp = new V();
  const THINK = 1 / 15;

  class Brain {
    constructor(ch, skill, rng) {
      this.ch = ch;
      this.skill = skill;
      this.rng = rng;
      this.lane = rng.range(-4.5, 4.5);
      this.thinkT = rng.range(0, THINK);
      this.jumpLead = 0.24 + (1 - skill) * rng.range(-0.14, 0.24);
      this.aware = 0.35 + 0.63 * skill;
      this.probe = 1.1 + (1 - skill) * rng.range(-0.7, 0.5);
      this.hesitate = (1 - skill) * 0.6;
      this.pauseT = 0;
      this.memo = new Map();
      this.out = { x: 0, z: 0, wait: false, jumpOk: true, noGap: false };
      this.stuckT = 0;
      this.lastZ = Infinity;
      this.target = null;
      this.retarget = 0;
      this.goofT = rng.range(2, 6);
      this.home = null;
      this.time = 0;
      this._ray = {};
      ch.body.speedMul = 0.78 + 0.22 * skill;
    }
    decide(key, prob) {
      let m = this.memo.get(key);
      if (!m || this.time - m.t > (typeof key === 'string' && key.startsWith('hes') ? 8 : 1.2)) {
        m = { t: this.time, ok: this.rng() < prob };
        this.memo.set(key, m);
      }
      return m.ok;
    }
    update(dt, round) {
      this.time = round.time;
      this.thinkT -= dt;
      if (this.thinkT > 0) return;
      this.thinkT += THINK;
      if (this.thinkT < 0) this.thinkT = THINK;
      const ch = this.ch, c = ch.ctrl;
      if (ch.finished || ch.out || ch.body.frozen) { c.mx = c.mz = 0; return; }
      const k = round.arena.kind;
      if (k === 'race') this.race(round);
      else if (k === 'tiles') this.tiles(round);
      else this.spin(round);
    }

    // ---------------- race ----------------
    race(R) {
      const ch = this.ch, b = ch.body, c = ch.ctrl, A = R.arena;
      const o = this.out;
      o.x = this.lane; o.z = b.pos.z - 8; o.wait = false; o.jumpOk = true; o.noGap = false;
      const seg = A.segmentAt(b.pos.z);
      if (seg && seg.guide) seg.guide(this, o, A.time);
      if (A.crownPos && b.pos.z < A.crownPos.z + 14) { o.x = A.crownPos.x; o.z = A.crownPos.z; o.noGap = false; }
      let dx = o.x - b.pos.x, dz = o.z - b.pos.z;
      let l = Math.hypot(dx, dz) || 1;
      let mx = dx / l, mz = dz / l;
      let wait = o.wait, jump = false, dodge = 0, back = false;
      if (this.pauseT > 0) { this.pauseT -= THINK; wait = true; }
      for (const h of A.hazards) {
        const col = h.col;
        const hd = col.center.distanceTo(b.pos) - col.radius;
        if (hd > 7) continue;
        // nervous bots stop and stare at obstacles for a moment
        if (hd < 4 && col.center.z < b.pos.z + 1 && this.decide('hes' + col.id, this.hesitate) && !this.memo.get('hes' + col.id).used) {
          this.memo.get('hes' + col.id).used = true;
          this.pauseT = this.rng.range(0.3, 1.3);
        }
        if (h.kind === 'jump') {
          Phys.closestPoint(col, b.pos, _q, _pv, R.dt);
          if (_q.y - (b.pos.y - 0.5) > 1.15) continue;
          const rx = b.pos.x - _q.x, rz = b.pos.z - _q.z;
          const d = Math.hypot(rx, rz) || 0.001;
          if (d > 5.5) continue;
          const appr = (_pv.x * rx + _pv.z * rz) / d;
          const mine = -(b.vel.x * rx + b.vel.z * rz) / d;
          const closing = appr + Math.max(0, mine);
          if (closing < 0.8) continue;
          const ttc = (d - 0.8) / closing;
          if (ttc < this.jumpLead && b.grounded && this.decide(col, this.aware)) jump = true;
        } else if (h.kind === 'wait') {
          const danger = (spd) => {
            for (let tau = 0.1; tau <= 0.85; tau += 0.15) {
              if (h.predict) h.predict(A.time + tau, _hp);
              else _hp.copy(col.center).addScaledVector(col.vel, tau);
              const px = b.pos.x + mx * spd * tau, pz = b.pos.z + mz * spd * tau;
              if (Math.abs(_hp.y - b.pos.y) < h.r + 1.0 && Math.hypot(_hp.x - px, _hp.z - pz) < h.r + 0.95) return true;
            }
            return false;
          };
          if (danger(7.5) && this.decide(col, this.aware)) {
            if (!danger(0)) wait = true;
            else back = true;
          }
        } else if (h.kind === 'dodge') {
          const bx = col.center.x - b.pos.x, bz = col.center.z - b.pos.z;
          if (bz < 1 && bz > -15 && Math.abs(bx) < 2.4 && col.vel.z > 1 && this.decide(col, this.aware)) {
            dodge = b.pos.x >= col.center.x ? 1 : -1;
            if (Math.abs(b.pos.x) > 4.5) dodge = -Math.sign(b.pos.x);
          }
        }
      }
      if (dodge) {
        this.lane = U.clamp(b.pos.x + dodge * 3.2, -5.5, 5.5);
        mx += dodge * 1.2;
        l = Math.hypot(mx, mz); mx /= l; mz /= l;
      }
      if (back) { mx = -mx * 0.6; mz = -mz * 0.6; wait = false; }
      // gaps ahead
      if (b.grounded && !o.noGap && !back) {
        const hit = A.world.rayDown(b.pos.x + mx * this.probe, b.pos.y, b.pos.z + mz * this.probe, 2.6, this._ray);
        if (!hit) {
          if (o.jumpOk) jump = true;
          else wait = true;
        }
      }
      // stuck?
      if (!wait && !back) {
        if (b.pos.z < this.lastZ - 0.4) { this.lastZ = b.pos.z; this.stuckT = 0; }
        else {
          this.stuckT += THINK;
          if (this.stuckT > 1.4) { jump = true; this.stuckT = 0; this.lane = this.rng.range(-4, 4); this.lastZ = b.pos.z; }
        }
      } else this.stuckT = 0;
      // the occasional silly move from less skilled bots
      this.goofT -= THINK;
      if (this.goofT < 0) {
        this.goofT = this.rng.range(1.5, 5);
        if (this.rng() > this.skill * 0.9) {
          if (this.rng() < 0.6) jump = true;
          else this.lane = U.clamp(this.lane + this.rng.range(-3, 3), -5, 5);
        }
      }
      if (this.rng() < 0.015) this.lane = U.clamp(this.lane + this.rng.range(-2, 2), -5, 5);
      // dive over the line
      if (b.pos.z > A.finishZ && b.pos.z - A.finishZ < 3.2 && this.decide('fin', this.skill * 0.6)) c.dive = true;
      if (A.crownPos && b.pos.distanceTo(A.crownPos) < 3.4 && this.decide('crown', 0.3 + this.skill * 0.5)) c.dive = true;
      if (wait) { c.mx = 0; c.mz = 0; } else { c.mx = mx; c.mz = mz; }
      if (jump) c.jump = true;
    }

    // ---------------- tumble tiles ----------------
    solidAt(A, x, y, z) {
      const h = A.world.rayDown(x, y, z, 1.7, this._ray);
      return !!(h && h.col.data && h.col.data.state === 0);
    }
    pathClear(A, b, t) {
      const dx = t.x - b.pos.x, dz = t.z - b.pos.z, d = Math.hypot(dx, dz);
      const n = Math.ceil(d / 0.7);
      for (let i = 1; i <= n; i++) {
        const k = i / n;
        if (!this.solidAt(A, b.pos.x + dx * k, b.pos.y, b.pos.z + dz * k)) return false;
      }
      return true;
    }
    tiles(R) {
      const ch = this.ch, b = ch.body, c = ch.ctrl, A = R.arena;
      const layer = A.layerAt(b.pos.y);
      this.retarget -= THINK;
      const t = this.target;
      const reached = t && Math.hypot(t.x - b.pos.x, t.z - b.pos.z) < 0.9;
      if (!t || t.state !== 0 || t.layer !== layer || reached || this.retarget <= 0) {
        this.target = this.pickTile(A, layer);
        this.retarget = this.rng.range(0.5, 1.4);
      }
      const tg = this.target;
      if (!tg) { c.mx = -b.pos.x; c.mz = -b.pos.z; const l = Math.hypot(c.mx, c.mz) || 1; c.mx /= l; c.mz /= l; return; }
      const dx = tg.x - b.pos.x, dz = tg.z - b.pos.z, l = Math.hypot(dx, dz) || 1;
      const ux = dx / l, uz = dz / l;
      // careful steps: no need to sprint on a floor that falls apart
      const pace = 0.4 + this.skill * 0.15;
      c.mx = ux * pace; c.mz = uz * pace;
      if (!b.grounded) { this.airSteer(A, b, c, layer); return; }
      const curHit = A.world.rayDown(b.pos.x, b.pos.y, b.pos.z, 1.7, this._ray);
      const cur = curHit ? curHit.col : null;
      if (this.aheadBad(A, b, ux, uz, cur)) {
        // a hole (or a tile about to drop) right ahead: careful bots react, careless ones blunder on
        const smart = this.decide('hole', 0.86 + this.skill * 0.13);
        if (!smart) return;
        if (this.solidAt(A, b.pos.x + ux * 3, b.pos.y, b.pos.z + uz * 3)) { c.jump = true; c.mx = ux; c.mz = uz; }
        else {
          // turn toward a different tile instead of standing still on a crumbling one
          this.target = this.pickTile(A, layer);
          this.retarget = this.rng.range(0.5, 1.2);
          if (this.target) {
            const nx = this.target.x - b.pos.x, nz = this.target.z - b.pos.z, nl = Math.hypot(nx, nz) || 1;
            c.mx = nx / nl * pace; c.mz = nz / nl * pace;
          }
        }
        return;
      }
      // hopping saves floor: you only touch a tile now and then
      if (this.rng() < 0.06 + this.skill * 0.3) {
        const land = pace * Phys.RUN * 0.72;
        if (this.rng() > 0.85 + this.skill * 0.15 || this.solidAt(A, b.pos.x + ux * land, b.pos.y, b.pos.z + uz * land)) c.jump = true;
      }
    }
    // in the air: aim the landing at a tile that is still there
    airSteer(A, b, c, layer) {
      const floorY = A.layerY[layer] + 0.5;
      const h = b.pos.y - floorY;
      if (h < -0.2) return;
      const G = Phys.G;
      const tl = (b.vel.y + Math.sqrt(Math.max(0, b.vel.y * b.vel.y + 2 * G * h))) / G;
      const px = b.pos.x + b.vel.x * tl, pz = b.pos.z + b.vel.z * tl;
      if (this.solidAt(A, px, floorY + 0.6, pz)) return;
      if (!this.decide('air', 0.6 + this.skill * 0.39)) return;
      let best = null, bd = 3.2;
      for (const t of A.layers[layer].tiles) {
        if (t.state !== 0) continue;
        const d = Math.hypot(t.x - px, t.z - pz);
        if (d < bd) { bd = d; best = t; }
      }
      if (!best) return;
      const dx = best.x - b.pos.x, dz = best.z - b.pos.z, l = Math.hypot(dx, dz) || 1;
      c.mx = dx / l; c.mz = dz / l;
      this.target = best;
    }
    // is the floor just ahead missing or about to drop? (ignores the tile we stand on)
    aheadBad(A, b, ux, uz, cur) {
      for (const d of [0.8, 1.4]) {
        const h = A.world.rayDown(b.pos.x + ux * d, b.pos.y, b.pos.z + uz * d, 1.7, this._ray);
        if (!h) return true;
        if (h.col === cur) continue;
        const t = h.col.data;
        if (t && (t.state > 1 || (t.state === 1 && t.t > 0.3))) return true;
        return false;
      }
      return false;
    }
    pickTile(A, layer) {
      const tiles = A.layers[layer].tiles;
      const b = this.ch.body;
      let best = null, bs = -Infinity;
      for (let i = 0; i < 18; i++) {
        const t = tiles[Math.floor(this.rng() * tiles.length)];
        if (t.state !== 0) continue;
        const d = Math.hypot(t.x - b.pos.x, t.z - b.pos.z);
        if (d < 1.5 || d > 8) continue;
        let s = this.rng() * (1.7 - this.skill);
        s -= Math.hypot(t.x, t.z) * 0.05 * this.skill;
        s -= Math.abs(d - 4) * 0.12;
        if (this.rng() < 0.4 + this.skill * 0.6 && !this.pathClear(A, b, t)) s -= 3;
        if (s > bs) { bs = s; best = t; }
      }
      if (!best) {
        let bd = Infinity;
        for (const t of tiles) {
          if (t.state !== 0) continue;
          const d = Math.hypot(t.x - b.pos.x, t.z - b.pos.z);
          if (d > 0.6 && d < bd) { bd = d; best = t; }
        }
      }
      return best;
    }

    // ---------------- spin cycle ----------------
    spin(R) {
      const ch = this.ch, b = ch.body, c = ch.ctrl, A = R.arena;
      if (!this.home || this.rng() < 0.012) {
        const a = this.rng() * Math.PI * 2, rr = this.rng.range(2.6, 7.2 - (1 - this.skill) * 0.5);
        this.home = { x: Math.cos(a) * rr, z: Math.sin(a) * rr };
      }
      let dx = this.home.x - b.pos.x, dz = this.home.z - b.pos.z;
      const l = Math.hypot(dx, dz);
      if (l < 0.6) { c.mx = 0; c.mz = 0; } else { c.mx = dx / l; c.mz = dz / l; }
      let jump = false, noJump = false;
      for (const h of A.hazards) {
        Phys.closestPoint(h.col, b.pos, _q, _pv, R.dt);
        const rx = b.pos.x - _q.x, rz = b.pos.z - _q.z;
        const d = Math.hypot(rx, rz) || 0.001;
        const appr = (_pv.x * rx + _pv.z * rz) / d;
        if (appr < 0.5) continue;
        const ttc = (d - 0.8) / appr;
        if (h.kind === 'jump') {
          if (ttc < this.jumpLead && b.grounded && this.decide(h.col, 0.72 + 0.27 * this.skill)) jump = true;
        } else if (ttc < 0.9) noJump = true;
      }
      if (jump && !(noJump && this.rng() < this.skill)) c.jump = true;
    }
  }

  return { Brain };
})();
