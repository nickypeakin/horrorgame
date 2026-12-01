'use strict';
// A small custom physics engine for round, wobbly characters.
// Characters are two stacked spheres. The world is made of boxes, upright
// cylinders and spheres that can be static or moving ("kinematic").
// Collider transforms must be rigid (rotation + translation, no scale).
const Phys = (() => {
  const G = 34, JUMP = 12.2, MAX_FALL = 38, TOP = 0.38;
  const RUN = 8.6;
  const V = THREE.Vector3;
  const clamp = U.clamp;

  let nextId = 1;
  class Collider {
    constructor(o) {
      this.id = nextId++;
      this.shape = o.shape || 'box';
      this.h = o.h ? o.h.clone() : new V(0.5, 0.5, 0.5);
      this.r = o.r || 0;
      this.hh = o.hh || 0;
      this.obj = o.obj || null;
      this.M = new THREE.Matrix4();
      this.Mi = new THREE.Matrix4();
      this.Mp = new THREE.Matrix4();
      this.Mpi = new THREE.Matrix4();
      if (o.matrix) this.M.copy(o.matrix);
      this.kinematic = !!o.kinematic;
      this.enabled = true;
      this.bounce = o.bounce || 0;
      this.knock = o.knock || 0;
      this.conveyor = o.conveyor || null;
      this.hazard = o.hazard || null; // 'jump' | 'wait' | 'dodge' (bot hints)
      this.onStep = o.onStep || null;
      this.slippery = o.slippery || 0;
      this.data = o.data || null;
      this.center = new V();
      this.cprev = new V();
      this.vel = new V();
      this.radius = this.shape === 'box' ? this.h.length() : this.shape === 'cyl' ? Math.hypot(this.r, this.hh) : this.r;
    }
    sync(dt, first) {
      this.Mp.copy(this.M);
      this.Mpi.copy(this.Mi);
      this.cprev.copy(this.center);
      if (this.obj) {
        this.obj.updateWorldMatrix(true, false);
        this.M.copy(this.obj.matrixWorld);
      }
      this.Mi.copy(this.M).invert();
      this.center.setFromMatrixPosition(this.M);
      if (first) {
        this.Mp.copy(this.M);
        this.Mpi.copy(this.Mi);
        this.cprev.copy(this.center);
        this.vel.set(0, 0, 0);
      } else if (dt > 0) {
        this.vel.subVectors(this.center, this.cprev).divideScalar(dt);
      }
    }
  }

  // ---------- geometry queries ----------
  const _pl = new V(), _nl = new V(), _tmp = new V();

  // Closest point on the shape (local space) to local point p. Returns true if p is inside.
  function closestLocal(col, p, q, nl) {
    if (col.shape === 'box') {
      const h = col.h;
      q.set(clamp(p.x, -h.x, h.x), clamp(p.y, -h.y, h.y), clamp(p.z, -h.z, h.z));
      if (q.x === p.x && q.y === p.y && q.z === p.z) {
        const dx = h.x - Math.abs(p.x), dy = h.y - Math.abs(p.y), dz = h.z - Math.abs(p.z);
        nl.set(0, 0, 0);
        if (dy <= dx * 1.5 && dy <= dz * 1.5) { const s = p.y >= 0 ? 1 : -1; q.y = s * h.y; nl.y = s; }
        else if (dx <= dz) { const s = p.x >= 0 ? 1 : -1; q.x = s * h.x; nl.x = s; }
        else { const s = p.z >= 0 ? 1 : -1; q.z = s * h.z; nl.z = s; }
        return true;
      }
      return false;
    }
    if (col.shape === 'cyl') {
      const rad = Math.hypot(p.x, p.z);
      let qx = p.x, qz = p.z;
      if (rad > col.r) { qx = p.x / rad * col.r; qz = p.z / rad * col.r; }
      q.set(qx, clamp(p.y, -col.hh, col.hh), qz);
      if (rad <= col.r && Math.abs(p.y) <= col.hh) {
        const dSide = col.r - rad, dCap = col.hh - Math.abs(p.y);
        nl.set(0, 0, 0);
        if (dCap <= dSide * 1.5) { const s = p.y >= 0 ? 1 : -1; q.y = s * col.hh; nl.y = s; }
        else {
          if (rad > 1e-6) nl.set(p.x / rad, 0, p.z / rad); else nl.set(1, 0, 0);
          q.x = nl.x * col.r; q.z = nl.z * col.r;
        }
        return true;
      }
      return false;
    }
    const l = p.length();
    if (l > col.r) { q.copy(p).multiplyScalar(col.r / l); return false; }
    if (l > 1e-6) nl.copy(p).divideScalar(l); else nl.set(0, 1, 0);
    q.copy(nl).multiplyScalar(col.r);
    return true;
  }

  function makeRes() { return { n: new V(), depth: 0, ql: new V(), qw: new V() }; }

  function contact(col, c, rad, res) {
    _pl.copy(c).applyMatrix4(col.Mi);
    const inside = closestLocal(col, _pl, res.ql, _nl);
    res.qw.copy(res.ql).applyMatrix4(col.M);
    if (inside) {
      res.n.copy(_nl).transformDirection(col.M);
      res.depth = rad + _tmp.subVectors(res.qw, c).dot(res.n);
      return true;
    }
    res.n.subVectors(c, res.qw);
    const d = res.n.length();
    if (d >= rad) return false;
    if (d < 1e-6) res.n.set(0, 1, 0); else res.n.divideScalar(d);
    res.depth = rad - d;
    return true;
  }

  // Closest point on a collider to world point p, plus the velocity of that point.
  const _cq = new V(), _cpa = new V(), _cpb = new V();
  function closestPoint(col, p, outPoint, outVel, dt) {
    _pl.copy(p).applyMatrix4(col.Mi);
    closestLocal(col, _pl, _cq, _nl);
    _cpa.copy(_cq).applyMatrix4(col.M);
    _cpb.copy(_cq).applyMatrix4(col.Mp);
    outPoint.copy(_cpa);
    if (outVel) outVel.subVectors(_cpa, _cpb).divideScalar(dt || 1 / 120);
    return outPoint;
  }

  // Ray straight down: distance to hit or -1.
  const _ro = new V(), _rd = new V(), _down = new V(0, -1, 0);
  function rayDownCol(col, x, y, z) {
    _ro.set(x, y, z).applyMatrix4(col.Mi);
    _rd.copy(_down).transformDirection(col.Mi);
    const o = _ro, d = _rd;
    if (col.shape === 'sphere') {
      const b = o.dot(d), c = o.dot(o) - col.r * col.r;
      const disc = b * b - c;
      if (disc < 0) return -1;
      const s = Math.sqrt(disc);
      let t = -b - s;
      if (t < 0) { t = -b + s; if (t < 0) return -1; return 0; }
      return t;
    }
    let hx, hy, hz;
    if (col.shape === 'cyl') {
      if (Math.abs(d.y) > 0.9) {
        if (Math.hypot(o.x, o.z) > col.r) return -1;
        if (Math.abs(o.y) <= col.hh) return 0;
        const t = (col.hh * Math.sign(o.y) - o.y) / d.y;
        return t >= 0 ? t : -1;
      }
      hx = col.r; hy = col.hh; hz = col.r;
    } else { hx = col.h.x; hy = col.h.y; hz = col.h.z; }
    let tmin = -Infinity, tmax = Infinity;
    const axes = [[o.x, d.x, hx], [o.y, d.y, hy], [o.z, d.z, hz]];
    for (let i = 0; i < 3; i++) {
      const oo = axes[i][0], dd = axes[i][1], hh = axes[i][2];
      if (Math.abs(dd) < 1e-8) {
        if (oo < -hh || oo > hh) return -1;
      } else {
        let t1 = (-hh - oo) / dd, t2 = (hh - oo) / dd;
        if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
        if (t1 > tmin) tmin = t1;
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return -1;
      }
    }
    if (tmax < 0) return -1;
    return tmin >= 0 ? tmin : 0;
  }

  // ---------- world ----------
  class World {
    constructor() {
      this.statics = [];
      this.kin = [];
      this.grid = new Map();
      this.cs = 8;
      this.zones = [];
      this._rq = [];
    }
    key(ix, iz) { return (ix + 4096) * 8192 + (iz + 4096); }
    add(col) {
      col.sync(0, true);
      if (col.kinematic) this.kin.push(col);
      else { this.statics.push(col); this._insert(col); }
      return col;
    }
    _insert(col) {
      const r = col.radius + 1.6, cs = this.cs;
      const x0 = Math.floor((col.center.x - r) / cs), x1 = Math.floor((col.center.x + r) / cs);
      const z0 = Math.floor((col.center.z - r) / cs), z1 = Math.floor((col.center.z + r) / cs);
      for (let ix = x0; ix <= x1; ix++) {
        for (let iz = z0; iz <= z1; iz++) {
          const k = this.key(ix, iz);
          let arr = this.grid.get(k);
          if (!arr) { arr = []; this.grid.set(k, arr); }
          arr.push(col);
        }
      }
    }
    query(x, z, out) {
      out.length = 0;
      const arr = this.grid.get(this.key(Math.floor(x / this.cs), Math.floor(z / this.cs)));
      if (arr) for (let i = 0; i < arr.length; i++) if (arr[i].enabled) out.push(arr[i]);
      for (let i = 0; i < this.kin.length; i++) if (this.kin[i].enabled) out.push(this.kin[i]);
      return out;
    }
    syncKinematic(dt) {
      for (let i = 0; i < this.kin.length; i++) this.kin[i].sync(dt, false);
    }
    // Highest surface below (x, y, z) within maxDist. Returns {y, col} or null.
    rayDown(x, y, z, maxDist, out) {
      const cands = this.query(x, z, this._rq);
      let best = -Infinity, bestCol = null;
      for (let i = 0; i < cands.length; i++) {
        const col = cands[i];
        const dx = col.center.x - x, dz = col.center.z - z;
        if (dx * dx + dz * dz > col.radius * col.radius) continue;
        if (col.center.y - col.radius > y) continue;
        const t = rayDownCol(col, x, y, z);
        if (t < 0 || t > maxDist) continue;
        const hy = y - t;
        if (hy > best) { best = hy; bestCol = col; }
      }
      if (!bestCol) return null;
      out = out || {};
      out.y = best; out.col = bestCol;
      return out;
    }
  }

  // ---------- character bodies ----------
  class Body {
    constructor() {
      this.pos = new V();
      this.vel = new V();
      this.r = 0.5;
      this.grounded = false;
      this.groundCol = null;
      this.groundN = new V(0, 1, 0);
      this.coyote = 0;
      this.jumpBuf = 0;
      this.stun = 0;
      this.ghost = 0;
      this.diving = false;
      this.diveUsed = false;
      this.slideT = 0;
      this.facing = 0;
      this.frozen = false;
      this.active = true;
      this.speedMul = 1;
      this.ev = { jump: false, land: 0, bounce: false, hit: 0, dive: false, bump: 0 };
      this._cands = [];
    }
  }

  const _res = makeRes();
  const _sc = new V(), _pa = new V(), _pb = new V(), _pv = new V(), _fa = new V(), _fb = new V(), _xa = new V(), _xb = new V();

  // Turn the controller's wishes (move direction, jump, dive) into velocity.
  function drive(b, c, dt) {
    if (b.ghost > 0) b.ghost -= dt;
    if (b.grounded) { b.coyote = 0.11; b.diveUsed = false; } else b.coyote -= dt;
    if (c.jump) { b.jumpBuf = 0.14; c.jump = false; } else b.jumpBuf -= dt;
    const wantDive = c.dive; c.dive = false;
    let mx = c.mx, mz = c.mz;
    const hs = Math.hypot(b.vel.x, b.vel.z);
    if (b.diving) {
      if (b.grounded) {
        b.slideT += dt;
        const f = hs > 0 ? Math.max(0, hs - 20 * dt) / hs : 0;
        b.vel.x *= f; b.vel.z *= f;
        if (b.slideT > 0.35) b.diving = false;
      }
      return;
    }
    if (b.stun > 0) {
      b.stun -= dt;
      if (b.grounded) {
        const f = hs > 0 ? Math.max(0, hs - 9 * dt) / hs : 0;
        b.vel.x *= f; b.vel.z *= f;
      }
      return;
    }
    const maxS = RUN * b.speedMul;
    const moving = mx !== 0 || mz !== 0;
    let accel = b.grounded ? (moving ? 60 : 48) : (moving ? 24 : 2.5);
    if (b.grounded && b.groundCol && b.groundCol.slippery) accel *= 0.3;
    let dvx, dvz;
    if (!b.grounded && !moving) { dvx = -b.vel.x; dvz = -b.vel.z; }
    else { dvx = mx * maxS - b.vel.x; dvz = mz * maxS - b.vel.z; }
    const dl = Math.hypot(dvx, dvz), m = accel * dt;
    if (dl > m) { dvx *= m / dl; dvz *= m / dl; }
    b.vel.x += dvx; b.vel.z += dvz;
    if (moving) b.facing = U.angleDamp(b.facing, Math.atan2(mx, mz), 14, dt);
    if (b.jumpBuf > 0 && b.coyote > 0) {
      b.vel.y = JUMP;
      b.jumpBuf = 0; b.coyote = 0;
      b.grounded = false; b.groundCol = null;
      b.ev.jump = true;
    }
    if (wantDive && !b.diveUsed) {
      const dir = moving ? Math.atan2(mx, mz) : b.facing;
      b.facing = dir;
      b.diving = true; b.diveUsed = true; b.slideT = 0;
      const sp = Math.max(Math.min(hs, 13), 11.5);
      b.vel.x = Math.sin(dir) * sp;
      b.vel.z = Math.cos(dir) * sp;
      b.vel.y = b.grounded ? 6.5 : Math.max(b.vel.y, 3.5);
      b.grounded = false; b.groundCol = null;
      b.ev.dive = true;
    }
  }

  function respond(b, col, res, s, dt) {
    const n = res.n;
    let vn = b.vel.dot(n);
    if (col.kinematic) {
      _pa.copy(res.ql).applyMatrix4(col.M);
      _pb.copy(res.ql).applyMatrix4(col.Mp);
      _pv.subVectors(_pa, _pb).divideScalar(dt);
      const pn = _pv.dot(n);
      if (pn > 0.05) {
        const target = pn * (col.knock || 1);
        if (vn < target) { b.vel.addScaledVector(n, target - vn); vn = target; }
        if (col.knock && pn > 2.0 && b.ghost <= 0) {
          const p = Math.min(pn, 16);
          b.vel.y = Math.max(b.vel.y, 3.5 + p * 0.38);
          b.stun = Math.max(b.stun, 0.45 + p * 0.045);
          b.diving = false;
          if (p > b.ev.hit) b.ev.hit = p;
        }
      }
    }
    if (vn < 0) b.vel.addScaledVector(n, -vn);
    if (s === 0 && n.y > 0.55) {
      if (col.bounce) {
        b.vel.y = col.bounce;
        if (col.data && col.data.push) { b.vel.x += col.data.push.x; b.vel.z += col.data.push.z; }
        b.ev.bounce = true;
        b.diveUsed = false;
        b.diving = false;
        return;
      }
      b.grounded = true;
      b.groundCol = col;
      b.groundN.copy(n);
      if (col.onStep) col.onStep(b, col);
    } else if (s === 1 && n.y < -0.5 && b.vel.y > 0) {
      b.vel.y = 0;
    }
  }

  function stepBody(world, b, dt) {
    if (b.frozen || !b.active) return;
    const gc = b.groundCol;
    if (b.grounded && gc && gc.enabled) {
      if (gc.kinematic) {
        _fa.set(b.pos.x, b.pos.y - b.r, b.pos.z);
        _fb.copy(_fa).applyMatrix4(gc.Mpi).applyMatrix4(gc.M);
        b.pos.x += _fb.x - _fa.x;
        b.pos.y += _fb.y - _fa.y;
        b.pos.z += _fb.z - _fa.z;
        _xa.set(1, 0, 0).transformDirection(gc.Mp);
        _xb.set(1, 0, 0).transformDirection(gc.M);
        const dyaw = U.wrapAngle(Math.atan2(-_xb.z, _xb.x) - Math.atan2(-_xa.z, _xa.x));
        b.facing += dyaw;
      }
      if (gc.conveyor) b.pos.addScaledVector(gc.conveyor, dt);
    }
    const wasGrounded = b.grounded;
    b.vel.y = Math.max(b.vel.y - G * dt, -MAX_FALL);
    for (let i = 0; i < world.zones.length; i++) {
      const z = world.zones[i];
      if (!z.active) continue;
      const p = b.pos;
      if (p.x > z.min.x && p.x < z.max.x && p.y > z.min.y && p.y < z.max.y && p.z > z.min.z && p.z < z.max.z) {
        b.vel.addScaledVector(z.force, dt * (b.grounded ? 1 : 0.6));
      }
    }
    b.pos.addScaledVector(b.vel, dt);
    const preVy = b.vel.y;
    b.grounded = false;
    b.groundCol = null;
    const cands = world.query(b.pos.x, b.pos.z, b._cands);
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < cands.length; i++) {
        const col = cands[i];
        for (let s = 0; s < 2; s++) {
          _sc.set(b.pos.x, b.pos.y + s * TOP, b.pos.z);
          const rr = col.radius + b.r;
          if (col.center.distanceToSquared(_sc) > rr * rr) continue;
          if (!contact(col, _sc, b.r, _res)) continue;
          b.pos.addScaledVector(_res.n, _res.depth);
          respond(b, col, _res, s, dt);
        }
      }
    }
    if (b.grounded && !wasGrounded) b.ev.land = Math.max(b.ev.land, -preVy);
  }

  // Characters push each other around.
  function collidePairs(list) {
    const n = list.length;
    for (let i = 0; i < n; i++) {
      const a = list[i];
      if (!a.active || a.frozen) continue;
      for (let j = i + 1; j < n; j++) {
        const b = list[j];
        if (!b.active || b.frozen) continue;
        const dy = b.pos.y - a.pos.y;
        if (dy > 1.05 || dy < -1.05) continue;
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        const d2 = dx * dx + dz * dz;
        if (Math.abs(dy) > 0.55) {
          // landing on someone's head: boing
          if (d2 < 0.6) {
            const top = dy > 0 ? b : a;
            if (top.vel.y < 0) { top.vel.y = 7; top.ev.bump = 1; top.diveUsed = false; }
          }
          continue;
        }
        const min = 0.92;
        if (d2 >= min * min || d2 < 1e-8) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d, nz = dz / d;
        const push = (min - d) * 0.5;
        a.pos.x -= nx * push; a.pos.z -= nz * push;
        b.pos.x += nx * push; b.pos.z += nz * push;
        const rv = (b.vel.x - a.vel.x) * nx + (b.vel.z - a.vel.z) * nz;
        if (rv < 0) {
          const imp = -rv * 0.55;
          a.vel.x -= nx * imp; a.vel.z -= nz * imp;
          b.vel.x += nx * imp; b.vel.z += nz * imp;
          if (-rv > 4) { a.ev.bump = Math.max(a.ev.bump, -rv); b.ev.bump = Math.max(b.ev.bump, -rv); }
        }
        if (a.diving && b.ghost <= 0) { b.vel.x += nx * 5; b.vel.z += nz * 5; b.vel.y = Math.max(b.vel.y, 3); b.stun = Math.max(b.stun, 0.3); }
        if (b.diving && a.ghost <= 0) { a.vel.x -= nx * 5; a.vel.z -= nz * 5; a.vel.y = Math.max(a.vel.y, 3); a.stun = Math.max(a.stun, 0.3); }
      }
    }
  }

  // Push one body out of others without moving them (online: you can't shove someone else's Wobbler,
  // only bounce off where they are)
  function collideOne(a, list) {
    if (!a.active || a.frozen) return;
    for (let j = 0; j < list.length; j++) {
      const b = list[j];
      if (!b.active || b === a) continue;
      const dy = b.pos.y - a.pos.y;
      if (dy > 1.05 || dy < -1.05) continue;
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
      const d2 = dx * dx + dz * dz;
      if (Math.abs(dy) > 0.55) {
        if (d2 < 0.6 && dy < 0 && a.vel.y < 0) { a.vel.y = 7; a.ev.bump = 1; a.diveUsed = false; }
        continue;
      }
      const min = 0.92;
      if (d2 >= min * min || d2 < 1e-8) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d, nz = dz / d;
      const push = min - d;
      a.pos.x -= nx * push; a.pos.z -= nz * push;
      const rv = (b.vel.x - a.vel.x) * nx + (b.vel.z - a.vel.z) * nz;
      if (rv < 0) {
        const imp = -rv * 0.55;
        a.vel.x -= nx * imp; a.vel.z -= nz * imp;
        if (-rv > 4) a.ev.bump = Math.max(a.ev.bump, -rv);
      }
      if (b.diving && a.ghost <= 0) { a.vel.x -= nx * 5; a.vel.z -= nz * 5; a.vel.y = Math.max(a.vel.y, 3); a.stun = Math.max(a.stun, 0.3); }
    }
  }

  return { G, JUMP, RUN, TOP, Collider, World, Body, drive, stepBody, collidePairs, collideOne, closestPoint, contact, makeRes };
})();
