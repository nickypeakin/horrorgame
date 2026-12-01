'use strict';
// The three kinds of round: a race course, Tumble Tiles and Spin Cycle.
const Arenas = (() => {
  const V = THREE.Vector3;
  const { slab, cyl, deco, cylGeo } = Kit;

  function newCtx(arena, group, opts) {
    return {
      group, cols: [], hazards: arena.hazards, updaters: arena.updaters, zones: arena.world.zones,
      rng: opts.rng, diff: opts.diff, pal: opts.pal, y0: 0, z0: 0,
      color: (i) => opts.pal.floor[(i + (opts.ci || 0)) % opts.pal.floor.length],
    };
  }

  function scenery(arena, scene, pal, rng, center, radius) {
    Gfx.sky(scene, pal);
    arena.sea = Gfx.sea(scene, pal, -45);
    Gfx.clouds(scene, rng, 26, center, radius);
  }

  // ======================= RACE =======================
  class RaceCourse {
    constructor(scene, opts) {
      this.kind = 'race';
      this.opts = opts;
      this.world = new Phys.World();
      this.hazards = [];
      this.updaters = [];
      this.segments = [];
      this.checkpoints = [];
      this.time = 0;
      this.group = new THREE.Group();
      scene.add(this.group);
      this.build(scene);
    }
    build(scene) {
      const o = this.opts, r = o.rng;
      const allCols = [];
      const base = newCtx(this, this.group, o);
      // start platform
      slab(base, { x: 0, top: 0, z: 6.5, w: 16, d: 13, color: o.pal.floor[0] });
      Gfx.arch(this.group, { z: 0.2, width: 15, height: 9, color: o.pal.accent, bannerColor: o.pal.floor[1] });
      allCols.push(...base.cols);
      this.spawns = [];
      for (let i = 0; i < 24; i++) {
        const row = Math.floor(i / 6), col = i % 6;
        this.spawns.push(new V(-6.25 + col * 2.5 + (row % 2 ? 0.6 : 0), 1.2, 2.6 + row * 2.4));
      }
      this.checkpoints.push({ z: 6, y: 0, w: 12 });
      // pick sections
      let keys = Object.keys(Segments.ALL);
      const count = o.final ? 5 : 6;
      if (o.final) {
        keys = r.shuffle(Segments.HARD.slice()).slice(0, count);
      } else {
        keys = r.shuffle(keys).slice(0, count);
      }
      if (o.forceSegments) keys = o.forceSegments;
      let z = 0, y = 0;
      keys.forEach((key, i) => {
        const g = new THREE.Group();
        g.position.set(0, y, z);
        this.group.add(g);
        const ctx = newCtx(this, g, Object.assign({}, o, { ci: i + 1 }));
        ctx.y0 = y; ctx.z0 = z;
        const info = Segments.ALL[key](ctx);
        allCols.push(...ctx.cols);
        this.segments.push({ key, z0: z, z1: z - info.len - 4, y0: y, y1: y + info.dy, guide: info.guide || null });
        z -= info.len; y += info.dy;
        // connector with checkpoint
        const cctx = newCtx(this, this.group, o);
        slab(cctx, { x: 0, top: y, z: z - 2, w: 14, d: 4, color: 0xffffff });
        allCols.push(...cctx.cols);
        Gfx.flag(this.group, -6.6, y, z - 2, o.pal.accent);
        Gfx.flag(this.group, 6.6, y, z - 2, o.pal.accent);
        this.checkpoints.push({ z: z - 2, y, w: 11 });
        z -= 4;
      });
      // finish area
      const fctx = newCtx(this, this.group, o);
      slab(fctx, { x: 0, top: y, z: z - 8, w: 18, d: 16, color: o.pal.floor[2] });
      allCols.push(...fctx.cols);
      this.finishZ = z - 1.2;
      this.finishY = y;
      Gfx.arch(this.group, { z: this.finishZ, y, width: 17, color: o.pal.accent, checker: true, text: o.final ? 'CROWN' : 'FINISH', height: 6.5 });
      const line = deco(this.group, Gfx.boxGeo(18, 0.05, 1.2, 1), Gfx.toon(0xffffff, { map: Gfx.tex.checker }), 0, y + 0.03, this.finishZ);
      line.receiveShadow = true;
      if (o.final) {
        const pctx = newCtx(this, this.group, o);
        cyl(pctx, { x: 0, y: y + 0.6, z: z - 9, r: 2.2, h: 1.2, color: 0xffffff });
        allCols.push(...pctx.cols);
        this.crown = Wobbler.crownMesh();
        this.crown.position.set(0, y + 2.6, z - 9);
        this.crown.scale.setScalar(2.4);
        this.group.add(this.crown);
        this.crownPos = new V(0, y + 2.2, z - 9);
        this.finishZ = Infinity; // only the crown counts
      }
      this.length = -z;
      this.endZ = z - 16;
      this.group.updateMatrixWorld(true);
      for (const c of allCols) this.world.add(c);
      scenery(this, scene, o.pal, r, new V(0, 0, z / 2), 200);
      this.killMargin = 13;
    }
    update(t, dt) {
      this.time = t;
      for (let i = 0; i < this.updaters.length; i++) this.updaters[i](t, dt);
      this.world.syncKinematic(dt);
    }
    frame(t, dt) {
      if (this.crown) { this.crown.rotation.y += dt * 1.5; this.crown.position.y = this.crownPos.y + 0.4 + Math.sin(t * 2) * 0.25; }
      if (this.sea) this.sea.userData.tex.offset.x += dt * 0.01;
    }
    segmentAt(z) {
      for (const s of this.segments) if (z <= s.z0 + 0.01 && z > s.z1) return s;
      return null;
    }
    progress(ch) { return -ch.body.pos.z; }
  }

  // ======================= TUMBLE TILES =======================
  class TilesArena {
    constructor(scene, opts) {
      this.kind = 'tiles';
      this.opts = opts;
      this.world = new Phys.World();
      this.hazards = [];
      this.updaters = [];
      this.group = new THREE.Group();
      scene.add(this.group);
      this.time = 0;
      this.build(scene);
    }
    build(scene) {
      const o = this.opts, r = o.rng;
      const R = 0.85;
      this.R = R;
      const rings = o.players > 12 ? 12 : 11;
      this.layerY = [0, -5.5, -11, -16.5, -22];
      this.killY = -30;
      this.tiles = [];
      this.layers = [];
      const geo = new THREE.CylinderGeometry(R * 0.95, R * 0.95, 0.6, 6);
      const mat = Gfx.toon(0xffffff, { map: Gfx.tex.top });
      const m4 = new THREE.Matrix4();
      const col = new THREE.Color();
      this.layerY.forEach((ly, li) => {
        const coords = [];
        for (let q = -rings; q <= rings; q++) {
          for (let rr = Math.max(-rings, -q - rings); rr <= Math.min(rings, -q + rings); rr++) coords.push([q, rr]);
        }
        const im = new THREE.InstancedMesh(geo, mat, coords.length);
        im.receiveShadow = true;
        im.castShadow = false;
        const layer = { y: ly, im, tiles: [], color: new THREE.Color(o.pal.floor[(li * 2) % o.pal.floor.length]) };
        coords.forEach(([q, rr], idx) => {
          const x = R * Math.sqrt(3) * (q + rr / 2), z = R * 1.5 * rr;
          const tile = { layer: li, idx, x, z, y: ly - 0.3, state: 0, t: 0, vy: 0, dirty: true, spin: r.range(-2, 2) };
          m4.makeTranslation(x, ly - 0.3, z);
          tile.col = new Phys.Collider({ shape: 'cyl', r: R * 0.93, hh: 0.3, matrix: m4 });
          tile.col.onStep = () => this.trigger(tile, 'step');
          tile.col.data = tile;
          tile.gi = this.tiles.length;
          this.world.add(tile.col);
          im.setMatrixAt(idx, m4);
          col.copy(layer.color);
          if (((q - rr) % 3 + 3) % 3 === 0) col.offsetHSL(0, 0, 0.07);
          tile.base = col.clone();
          im.setColorAt(idx, col);
          layer.tiles.push(tile);
          this.tiles.push(tile);
        });
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        im.instanceMatrix.needsUpdate = true;
        im.instanceColor.needsUpdate = true;
        this.group.add(im);
        this.layers.push(layer);
      });
      // decorative ring posts
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * Math.PI * 2;
        const rad = rings * R * 1.5 + 13;
        const p = deco(this.group, cylGeo(0.6, 40, 12), Gfx.toon(i % 2 ? o.pal.accent : 0xffffff), Math.cos(a) * rad, -14, Math.sin(a) * rad);
        p.castShadow = true;
        deco(this.group, Gfx.sphereGeo, Gfx.toon(o.pal.floor[i % 5]), Math.cos(a) * rad, 6.6, Math.sin(a) * rad, 1.1);
      }
      this.spawns = [];
      const n = Math.max(o.players, 8);
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2;
        const rad = i % 2 ? 5 : 9;
        this.spawns.push(new V(Math.cos(a) * rad, 1.2, Math.sin(a) * rad));
      }
      this.collapseT = 0;
      this.collapseStart = o.final ? 45 : 40;
      this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new V(); this._p = new V(); this._c = new THREE.Color();
      scenery(this, scene, o.pal, r, new V(), 170);
    }
    trigger(tile, src) {
      if (tile.state !== 0 || !this.live) return;
      tile.state = 1;
      tile.t = 0;
      tile.dirty = true;
      if (this.onCrack) this.onCrack(tile);
      if (this.onTrigger) this.onTrigger(tile, src);
    }
    layerAt(y) {
      for (let i = 0; i < this.layerY.length; i++) if (y > this.layerY[i] - 3) return i;
      return this.layerY.length - 1;
    }
    update(t, dt) {
      this.time = t;
      // floor slowly collapses by itself later in the round
      if (t > this.collapseStart && this.authority !== false) {
        this.collapseT -= dt;
        if (this.collapseT <= 0) {
          this.collapseT = Math.max(0.12, 0.6 - (t - this.collapseStart) * 0.01);
          for (const layer of this.layers) {
            const solid = layer.tiles.filter((x) => x.state === 0);
            if (solid.length) { this.trigger(this.opts.rng.pick(solid), 'collapse'); break; }
          }
        }
      }
      for (const tile of this.tiles) {
        if (tile.state === 1) {
          tile.t += dt;
          tile.dirty = true;
          if (tile.t > 0.7) {
            tile.state = 2; tile.t = 0; tile.col.enabled = false;
          }
        } else if (tile.state === 2) {
          tile.t += dt;
          tile.vy -= 22 * dt;
          tile.y += tile.vy * dt;
          tile.dirty = true;
          if (tile.t > 1.4) tile.state = 3;
        }
      }
    }
    frame() {
      const m = this._m, q = this._q, s = this._s, p = this._p, c = this._c;
      for (const layer of this.layers) {
        let mDirty = false, cDirty = false;
        for (const tile of layer.tiles) {
          if (!tile.dirty) continue;
          tile.dirty = false;
          if (tile.state === 1) {
            const k = tile.t / 0.7;
            const shake = Math.sin(tile.t * 60) * 0.04 * k;
            p.set(tile.x + shake, tile.y - k * 0.08, tile.z);
            q.identity(); s.set(1, 1, 1);
            c.copy(tile.base).lerp(new THREE.Color(k > 0.5 && Math.floor(tile.t * 20) % 2 ? 0xffffff : 0xff4d6d), Math.min(1, k * 1.3));
            layer.im.setColorAt(tile.idx, c); cDirty = true;
          } else if (tile.state === 2) {
            p.set(tile.x, tile.y, tile.z);
            q.setFromAxisAngle(new V(1, 0, 0.3).normalize(), tile.t * tile.spin);
            const sc = Math.max(0.01, 1 - tile.t / 1.4);
            s.set(sc, sc, sc);
          } else if (tile.state === 3) {
            p.set(0, -500, 0); q.identity(); s.set(0.001, 0.001, 0.001);
          } else continue;
          m.compose(p, q, s);
          layer.im.setMatrixAt(tile.idx, m);
          mDirty = true;
        }
        if (mDirty) layer.im.instanceMatrix.needsUpdate = true;
        if (cDirty) layer.im.instanceColor.needsUpdate = true;
      }
      if (this.sea) this.sea.userData.tex.offset.x += 0.0002;
    }
    progress() { return 0; }
  }

  // ======================= SPIN CYCLE =======================
  class SpinArena {
    constructor(scene, opts) {
      this.kind = 'spin';
      this.opts = opts;
      this.world = new Phys.World();
      this.hazards = [];
      this.updaters = [];
      this.group = new THREE.Group();
      scene.add(this.group);
      this.time = 0;
      this.angle = 0;
      this.build(scene);
    }
    build(scene) {
      const o = this.opts, r = o.rng;
      const ctx = newCtx(this, this.group, o);
      this.radius = 11.5;
      this.killY = -8;
      const plat = cyl(ctx, { x: 0, y: -0.6, z: 0, r: this.radius, h: 1.2, color: o.pal.floor[1], seg: 48 });
      Kit.underside(plat, this.radius, 8, o.pal.floor[1]);
      // painted rings
      for (const rr of [4, 8]) {
        const ring = deco(this.group, new THREE.RingGeometry(rr - 0.15, rr + 0.15, 48), Gfx.basic(0xffffff, { opacity: 0.6 }), 0, 0.02, 0);
        ring.rotation.x = -Math.PI / 2;
      }
      cyl(ctx, { x: 0, y: 1.6, z: 0, r: 1.3, h: 3.2, color: o.pal.accent, seg: 20 });
      deco(this.group, Gfx.sphereGeo, Gfx.toon(0xffffff), 0, 3.4, 0, 1.0);
      this.pivot = new THREE.Object3D();
      this.group.add(this.pivot);
      const arms = [{ ang: 0, y: 0.52, low: true }, { ang: Math.PI, y: 2.25, low: false }];
      if (o.final) arms.push({ ang: Math.PI / 2, y: 0.52, low: true });
      const len = this.radius - 1.0;
      for (const a of arms) {
        const holder = new THREE.Object3D();
        holder.rotation.y = a.ang;
        this.pivot.add(holder);
        const arm = new THREE.Object3D();
        arm.position.set(1.3 + len / 2, a.y, 0);
        holder.add(arm);
        const bar = deco(arm, cylGeo(0.3, len, 14, 1.2), Gfx.toon(0xffffff, { map: a.low ? Gfx.tex.stripe : Gfx.tex.stripeY }), 0, 0, 0);
        bar.rotation.z = Math.PI / 2;
        bar.castShadow = true;
        deco(arm, Kit.sphGeo(0.45), Gfx.toon(a.low ? o.pal.hazard : 0xffb000), len / 2, 0, 0).castShadow = true;
        if (!a.low) {
          // a post that holds the high bar visibly up
          deco(arm, cylGeo(0.12, 1.8, 8), Gfx.toon(0x8a8fa3), len / 2, -1.0, 0);
        }
        const col = new Phys.Collider({ shape: 'box', h: new V(len / 2 + 0.25, 0.3, 0.34), obj: arm, kinematic: true, knock: 0.85, hazard: a.low ? 'jump' : 'duck' });
        ctx.cols.push(col);
        this.hazards.push({ col, kind: col.hazard });
      }
      this.group.updateMatrixWorld(true);
      for (const c of ctx.cols) this.world.add(c);
      this.spawns = [];
      const n = Math.max(o.players, 8);
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + 0.2;
        const rad = i % 2 ? 5.2 : 8;
        this.spawns.push(new V(Math.cos(a) * rad, 1.2, Math.sin(a) * rad));
      }
      this.dir = r.chance(0.5) ? 1 : -1;
      this.baseSpeed = 0.7 + o.diff * 0.25;
      scenery(this, scene, o.pal, r, new V(), 170);
    }
    speed(t) { return this.baseSpeed + t * (this.opts.final ? 0.024 : 0.02); }
    update(t, dt) {
      this.time = t;
      // worked out from the clock alone, so every player's spinner is in the same place
      const k = this.opts.final ? 0.024 : 0.02;
      this.angle = this.dir * (this.baseSpeed * t + 0.5 * k * t * t);
      this.pivot.rotation.y = this.angle;
      this.world.syncKinematic(dt);
    }
    frame() { if (this.sea) this.sea.userData.tex.offset.x += 0.0002; }
    progress() { return 0; }
  }

  function create(type, scene, opts) {
    if (type === 'tiles') return new TilesArena(scene, opts);
    if (type === 'spin') return new SpinArena(scene, opts);
    return new RaceCourse(scene, opts);
  }

  const RACE_NAMES = ['Wobble Way', 'Candy Canyon', 'Bonk Boulevard', 'Jumpy Junction', 'Twister Trail',
    'Bouncy Bay', 'Jelly Jog', 'Noodle Run', 'Sprinkle Sprint', 'Gumdrop Gauntlet', 'Hoppy Highway', 'Splat Street'];

  return { create, RaceCourse, TilesArena, SpinArena, RACE_NAMES };
})();
