'use strict';
// Obstacle sections for race courses. Each runs from local z = 0 toward negative z.
// A section returns { len, dy, guide } where guide(bot, out, t) steers the bots.
const Segments = (() => {
  const V = THREE.Vector3;
  const W = 14;
  const { box, slab, cyl, ball, deco, underside, cylGeo, sphGeo } = Kit;

  function stripeMat() { return Gfx.toon(0xffffff, { map: Gfx.tex.stripe }); }

  // ---------- 1. Sweeper bars spinning around posts ----------
  function sweepers(ctx) {
    const L = 26, d = ctx.diff, r = ctx.rng;
    slab(ctx, { x: 0, top: 0, z: -L / 2, w: W, d: L, color: ctx.color(0) });
    const zs = [-7, -19];
    zs.forEach((z, i) => {
      cyl(ctx, { x: 0, y: 0.8, z, r: 0.7, h: 1.6, color: ctx.pal.accent });
      deco(ctx.group, Gfx.sphereGeo, Gfx.toon(0xffffff), 0, 1.7, z, 0.55);
      const len = 12.8;
      const piv = new THREE.Object3D();
      piv.position.set(0, 0.55, z);
      ctx.group.add(piv);
      const bar = deco(piv, cylGeo(0.3, len, 14, 1.2), stripeMat(), 0, 0, 0);
      bar.rotation.z = Math.PI / 2;
      bar.castShadow = true;
      for (const s of [-1, 1]) deco(piv, sphGeo(0.42), Gfx.toon(ctx.pal.hazard), s * len / 2, 0, 0).castShadow = true;
      const col = new Phys.Collider({ shape: 'box', h: new V(len / 2 + 0.2, 0.3, 0.32), obj: piv, kinematic: true, knock: 1.1, hazard: 'jump' });
      ctx.cols.push(col);
      ctx.hazards.push({ col, kind: 'jump' });
      const w = (1.35 + d * 1.0) * (i % 2 ? -1 : 1) * r.range(0.92, 1.08);
      const ph = r.range(0, Math.PI * 2);
      let piv2 = null;
      if (d > 0.5 && i === 1) {
        piv2 = new THREE.Object3D();
        piv2.position.set(0, 2.2, z);
        ctx.group.add(piv2);
        const b2 = deco(piv2, cylGeo(0.3, len * 0.8, 14, 1.2), stripeMat(), 0, 0, 0);
        b2.rotation.z = Math.PI / 2;
        b2.castShadow = true;
        ctx.cols.push(new Phys.Collider({ shape: 'box', h: new V(len * 0.4, 0.3, 0.32), obj: piv2, kinematic: true, knock: 1.1 }));
      }
      ctx.updaters.push((t) => {
        piv.rotation.y = ph + w * t;
        if (piv2) piv2.rotation.y = ph + Math.PI / 2 + w * t;
      });
    });
    return { len: L, dy: 0 };
  }

  // ---------- 2. Giant pendulum balls ----------
  function pendulums(ctx) {
    const L = 30, Wd = 10, d = ctx.diff, r = ctx.rng;
    slab(ctx, { x: 0, top: 0, z: -L / 2, w: Wd, d: L, color: ctx.color(1) });
    const frameMat = Gfx.toon(U.shade(ctx.pal.accent, -0.1));
    [-7.5, -15, -22.5].forEach((z) => {
      for (const s of [-1, 1]) {
        const post = deco(ctx.group, cylGeo(0.35, 12, 10), frameMat, s * 6.4, 4.2, z);
        post.castShadow = true;
        deco(ctx.group, cylGeo(0.9, 0.6, 12), frameMat, s * 6.4, -1.5, z);
      }
      deco(ctx.group, Gfx.boxGeo(13.4, 0.7, 0.7, 1), frameMat, 0, 10.2, z).castShadow = true;
      const piv = new THREE.Object3D();
      piv.position.set(0, 9.7, z);
      ctx.group.add(piv);
      const rod = deco(piv, cylGeo(0.12, 8, 8), Gfx.toon(0x6b6f80), 0, -4, 0);
      rod.castShadow = true;
      const A = 1.05, w = 1.6 + d * 0.6, ph = r.range(0, Math.PI * 2);
      const predict = (tt, out) => {
        const th = A * Math.sin(w * tt + ph);
        return out.set(Math.sin(th) * 8.2, ctx.y0 + 9.7 - Math.cos(th) * 8.2, ctx.z0 + z);
      };
      ball(ctx, {
        parent: piv, x: 0, y: -8.2, z: 0, r: 1.35, mat: Gfx.toon(ctx.pal.hazard),
        kinematic: true, phys: { knock: 0.85, hazard: 'wait' }, predict, dangerR: 1.35,
      });
      ctx.updaters.push((t) => { piv.rotation.z = A * Math.sin(w * t + ph); });
    });
    return {
      len: L, dy: 0,
      guide(bot, out) { out.x = U.clamp(bot.lane, -3.5, 3.5); },
    };
  }

  // ---------- 3. Hop between floating islands ----------
  function hops(ctx) {
    const L = 30, d = ctx.diff, r = ctx.rng;
    const rows = [];
    let z = -3.4;
    for (let i = 0; i < 5; i++) {
      const cnt = r.pick([2, 3, 3]);
      const moving = i > 0 && r.chance(0.25 + d * 0.45);
      const plats = [];
      for (let k = 0; k < cnt; k++) {
        const bx = cnt === 2 ? (k ? 2.8 : -2.8) + r.range(-1.2, 1.2) : (k - 1) * 4.4 + r.range(-0.6, 0.6);
        const color = ctx.color(i + k);
        const holder = new THREE.Object3D();
        holder.position.set(bx, -0.5, z);
        ctx.group.add(holder);
        const m = cyl(ctx, { parent: holder, x: 0, y: 0, z: 0, r: 1.75, h: 1, color, kinematic: moving, seg: 20 });
        underside(m, 1.75, 2.2, color);
        const p = { holder, bx, z, A: moving ? r.range(1.6, 2.6) : 0, w: r.range(0.9, 1.4) + d * 0.6, ph: r.range(0, 6.28) };
        plats.push(p);
      }
      rows.push({ z, plats });
      if (moving) {
        ctx.updaters.push((t) => {
          for (const p of plats) p.holder.position.x = p.bx + p.A * Math.sin(p.w * t + p.ph);
        });
      }
      z -= 5.6;
    }
    return {
      len: L, dy: 0,
      guide(bot, out, t) {
        const pos = bot.ch.body.pos;
        const lz = pos.z - ctx.z0;
        const row = rows.find((rw) => rw.z < lz - 1.2);
        if (!row) { out.x = U.clamp(bot.lane, -5, 5); out.z = pos.z - 8; return; }
        // where will each platform be when we land? (good bots think ahead)
        const ahead = 0.55 * bot.skill;
        const xAt = (p) => p.bx + p.A * Math.sin(p.w * (t + ahead) + p.ph);
        let best = null, bd = Infinity;
        for (const p of row.plats) {
          const dd = Math.abs(xAt(p) - pos.x) + (bot.pref === p ? -1 : 0);
          if (dd < bd) { bd = dd; best = p; }
        }
        bot.pref = best;
        const bx = xAt(best);
        out.x = bx;
        out.z = ctx.z0 + row.z;
        const dx = bx - pos.x, dz = ctx.z0 + row.z - pos.z;
        out.jumpOk = Math.hypot(dx, dz) < 5.6;
      },
    };
  }

  // ---------- 4. Uphill ramp with conveyor belts and rolling balls ----------
  function ramp(ctx) {
    const run = 22, rise = 4, d = ctx.diff, r = ctx.rng;
    const a = Math.atan2(rise, run), slen = Math.hypot(run, rise), th = 1.0;
    const nrm = new V(0, Math.cos(a), Math.sin(a));
    const down = new V(0, -Math.sin(a), Math.cos(a));
    const speed = 2.4 + d * 1.6;
    const beltTex = Gfx.tex.chevron.clone();
    beltTex.needsUpdate = true;
    const beltMat = Gfx.own(new THREE.MeshPhongMaterial({ color: 0xffffff, map: beltTex, shininess: 22, specular: 0x262626 }));
    for (let k = 0; k < 5; k++) {
      const x = -5.6 + k * 2.8;
      const conv = k % 2 === 1;
      box(ctx, {
        x, y: rise / 2 - nrm.y * th / 2, z: -run / 2 - nrm.z * th / 2, w: 2.8, h: th, d: slen, rx: a,
        color: ctx.color(2), mat: conv ? [Gfx.platformMats(ctx.color(2))[0], Gfx.platformMats(ctx.color(2))[0], beltMat, beltMat, beltMat, beltMat] : null,
        tile: conv ? 2.8 : 4,
        phys: conv ? { conveyor: down.clone().multiplyScalar(speed) } : {},
      });
    }
    slab(ctx, { x: 0, top: rise, z: -run - 3, w: W, d: 6, color: ctx.color(3) });
    // ball cannons
    const cannonMat = Gfx.toon(0x5a5f73);
    deco(ctx.group, Gfx.boxGeo(W, 3, 1.2, 2), cannonMat, 0, rise + 1.5, -run - 6.6).castShadow = true;
    ctx.updaters.push((t, dt) => { beltTex.offset.y += speed / 2.8 * dt; });
    // rolling balls
    const nb = 3 + Math.round(d * 2.5);
    const vb = 6 + d * 3;
    const cycle = slen + 16;
    const top = new V(0, rise, -run);
    for (let i = 0; i < nb; i++) {
      const offset = (i / nb) * cycle + r.range(0, 3);
      const seed = r.int(1, 1e6);
      const laneAt = (n) => ((Math.sin((n + 1) * 12.9898 + seed) * 43758.5453) % 1 + 1) % 1 * 10 - 5;
      const holder = new THREE.Object3D();
      ctx.group.add(holder);
      const m = ball(ctx, {
        parent: holder, r: 1.0, mat: Gfx.toon(i % 2 ? ctx.pal.hazard : 0xffa62b),
        kinematic: true, phys: { knock: 1.0, hazard: 'dodge' },
      });
      ctx.updaters.push((t) => {
        const s = (t * vb + offset) % cycle;
        const n = Math.floor((t * vb + offset) / cycle);
        const x = laneAt(n);
        if (s <= slen) {
          holder.position.copy(top).addScaledVector(down, s).addScaledVector(nrm, 1.0);
          holder.position.x = x;
          m.rotation.x = s / 1.0;
        } else {
          const e = s - slen;
          holder.position.set(x, 1.0 - e * e * 0.6, 1 + e);
        }
        holder.visible = s < slen + 10;
      });
    }
    return { len: run + 6, dy: rise };
  }

  // ---------- 5. Turntables: spinning discs over the void ----------
  function discs(ctx) {
    const L = 34, d = ctx.diff, r = ctx.rng;
    const R = 4.6;
    const discsArr = [];
    [-5.5, -16.5, -27.5].forEach((z, i) => {
      const w = (0.5 + d * 0.5) * (i % 2 ? -1 : 1) * r.range(0.9, 1.1);
      const color = ctx.color(i + 1);
      const disc = cyl(ctx, { x: 0, y: -0.5, z, r: R, h: 1, color, kinematic: true, seg: 36 });
      underside(disc, R, 3, color);
      const pegs = r.int(2, 3);
      for (let k = 0; k < pegs; k++) {
        const pa = k / pegs * Math.PI * 2 + r.range(0, 1);
        const peg = cyl(ctx, { parent: disc, x: Math.cos(pa) * 2.4, y: 1.1, z: Math.sin(pa) * 2.4, r: 0.45, h: 1.2, color: ctx.pal.hazard, kinematic: true, seg: 12 });
        peg.castShadow = true;
      }
      const ph = r.range(0, 6.28);
      ctx.updaters.push((t) => { disc.rotation.y = ph + w * t; });
      discsArr.push(z);
    });
    return {
      len: L, dy: 0,
      guide(bot, out) {
        const pos = bot.ch.body.pos;
        const lz = pos.z - ctx.z0;
        const next = discsArr.find((z) => z < lz - 2.5);
        out.x = U.clamp(bot.lane * 0.3, -1.5, 1.5);
        out.z = next != null ? ctx.z0 + next : pos.z - 8;
      },
    };
  }

  // ---------- 6. Punching walls ----------
  function punchers(ctx) {
    const L = 28, Wd = 10, d = ctx.diff, r = ctx.rng;
    slab(ctx, { x: 0, top: 0, z: -L / 2, w: Wd, d: L, color: ctx.color(4) });
    const P = 2.7 - d * 0.6;
    const ext = 4.3;
    const zs = [-5, -10.5, -16, -21.5];
    zs.forEach((z, i) => {
      const sides = d > 0.55 && i % 2 === 1 ? [-1, 1] : [i % 2 ? 1 : -1];
      for (const s of sides) {
        const housing = deco(ctx.group, Gfx.boxGeo(2.2, 3.2, 2.8, 2), Gfx.platformMats(0x8a8fa3), s * (Wd / 2 + 3.5), 1.0, z);
        housing.castShadow = true;
        const ph = r.range(0, 1);
        const extAt = (tt) => {
          const u = ((tt / P + ph) % 1 + 1) % 1;
          if (u < 0.5) return 0;
          if (u < 0.6) return U.smooth((u - 0.5) / 0.1);
          if (u < 0.75) return 1;
          return 1 - (u - 0.75) / 0.25;
        };
        const baseX = s * (Wd / 2 + 1.35);
        const glove = box(ctx, {
          x: baseX, y: 1.0, z, w: 2.6, h: 1.9, d: 2.1, mat: Gfx.platformMats(ctx.pal.hazard), tile: 2,
          kinematic: true, phys: { knock: 0.9, hazard: 'wait' },
          predict: (tt, out) => out.set(baseX - s * ext * extAt(tt), ctx.y0 + 1.0, ctx.z0 + z), dangerR: 1.6,
        });
        const rod = deco(ctx.group, cylGeo(0.3, 4.6, 10), Gfx.toon(0xc9ccd8), 0, 1.0, z);
        rod.rotation.z = Math.PI / 2;
        ctx.updaters.push((t) => {
          glove.position.x = baseX - s * ext * extAt(t);
          rod.position.x = glove.position.x + s * 3.4;
        });
      }
    });
    return { len: L, dy: 0, guide(bot, out) { out.x = U.clamp(bot.lane, -2.5, 2.5); } };
  }

  // ---------- 7. Bounce pads up to a higher ledge ----------
  function bouncers(ctx) {
    const rise = 3.5;
    slab(ctx, { x: 0, top: 0, z: -0.75, w: W, d: 1.5, color: ctx.color(0) });
    const padXs = [];
    for (let i = 0; i < 5; i++) {
      const x = -5.6 + i * 2.8;
      padXs.push(x);
      const pad = cyl(ctx, {
        x, y: -0.2, z: -3, r: 1.32, h: 0.5, seg: 20,
        mat: [Gfx.toon(0xffffff), Gfx.toon(ctx.pal.accent, { map: Gfx.tex.top }), Gfx.toon(0xffffff)],
        phys: { bounce: 19.5, data: { push: new V(0, 0, -3) } },
      });
      deco(ctx.group, cylGeo(0.5, 2.5, 10), Gfx.toon(0x8a8fa3), x, -1.6, -3);
      pad.castShadow = true;
    }
    slab(ctx, { x: 0, top: rise, z: -12.75, w: W, d: 10.5, h: 5, color: ctx.color(1) });
    return {
      len: 18, dy: rise,
      guide(bot, out) {
        const pos = bot.ch.body.pos;
        const lz = pos.z - ctx.z0;
        if (lz > -6) {
          let best = padXs[0];
          for (const x of padXs) if (Math.abs(x - bot.lane) < Math.abs(best - bot.lane)) best = x;
          out.x = best; out.noGap = true;
        }
      },
    };
  }

  // ---------- 8. Sliding gates ----------
  function gates(ctx) {
    const L = 26, d = ctx.diff, r = ctx.rng;
    slab(ctx, { x: 0, top: 0, z: -L / 2, w: W, d: L, color: ctx.color(2) });
    const gap = 3.4, A = 4.3;
    const gs = [];
    [-6, -13, -20].forEach((z, i) => {
      const w = (0.7 + d * 0.7) * r.range(0.85, 1.15) * (i % 2 ? -1 : 1);
      const ph = r.range(0, 6.28);
      const gx = (tt) => A * Math.sin(w * tt + ph);
      const mat = Gfx.platformMats(i % 2 ? ctx.pal.accent : ctx.color(3));
      const left = box(ctx, { x: 0, y: 1.6, z, w: 12, h: 3.2, d: 0.9, mat, kinematic: true });
      const right = box(ctx, { x: 0, y: 1.6, z, w: 12, h: 3.2, d: 0.9, mat, kinematic: true });
      ctx.updaters.push((t) => {
        const x = gx(t);
        left.position.x = x - gap / 2 - 6;
        right.position.x = x + gap / 2 + 6;
      });
      gs.push({ z, gx });
    });
    return {
      len: L, dy: 0,
      guide(bot, out, t) {
        const pos = bot.ch.body.pos;
        const lz = pos.z - ctx.z0;
        const g = gs.find((gg) => gg.z < lz - 0.2);
        if (!g) return;
        const dz = lz - g.z;
        if (dz < 9) {
          const tau = dz / 7 + (1 - bot.skill) * 0.3;
          out.x = U.clamp(g.gx(t + tau), -5.5, 5.5);
          out.z = ctx.z0 + g.z;
          if (dz < 2.2 && Math.abs(g.gx(t) - pos.x) > 1.2) out.wait = true;
        }
      },
    };
  }

  // ---------- 9. Windy beams ----------
  function windy(ctx) {
    const L = 26, d = ctx.diff, r = ctx.rng;
    const beams = [-4.6, 0, 4.6];
    beams.forEach((x, i) => slab(ctx, { x, top: 0, z: -L / 2, w: 2.6, d: L, color: ctx.color(i) }));
    for (const z of [-6, -13, -20]) {
      deco(ctx.group, Gfx.boxGeo(W, 0.4, 0.4, 1), Gfx.toon(0xffffff), 0, -0.4, z);
    }
    const force = 12 + d * 8;
    const zone = {
      min: new V(-9, ctx.y0 - 3, ctx.z0 - L), max: new V(9, ctx.y0 + 6, ctx.z0),
      force: new V(), active: false,
    };
    ctx.zones.push(zone);
    const fans = [];
    for (const s of [-1, 1]) {
      for (const z of [-7, -19]) {
        const g = new THREE.Group();
        g.position.set(s * 9.5, 1.2, z);
        g.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
        ctx.group.add(g);
        const ring = deco(g, new THREE.TorusGeometry(1.9, 0.3, 8, 24), Gfx.toon(0x8a8fa3), 0, 0, 0);
        ring.castShadow = true;
        deco(g, cylGeo(0.3, 3, 8), Gfx.toon(0x8a8fa3), 0, -2.6, 0);
        const blades = new THREE.Group();
        g.add(blades);
        for (let k = 0; k < 3; k++) {
          const bl = deco(blades, Gfx.boxGeo(0.5, 1.6, 0.08, 1), Gfx.toon(ctx.pal.accent), 0, 0.85, 0);
          const piv = new THREE.Group();
          piv.add(bl);
          piv.rotation.z = k * Math.PI * 2 / 3;
          blades.add(piv);
        }
        fans.push({ s, blades });
      }
    }
    // streaks show the wind direction
    const streakMat = Gfx.basic(0xffffff, { opacity: 0.55 });
    const streaks = [];
    for (let i = 0; i < 18; i++) {
      const m = deco(ctx.group, Gfx.boxGeo(2.2, 0.05, 0.05, 1), streakMat, 0, r.range(0.3, 3), -r.range(1, L - 1));
      m.userData.o = r.range(0, 30);
      streaks.push(m);
    }
    const P = 4.2 - d * 1.0;
    const ph = r.range(0, 10);
    let dir = 1;
    ctx.updaters.push((t, dt) => {
      const u = ((t + ph) / P) % 2;
      const on = (u % 1) < 0.55;
      dir = u < 1 ? 1 : -1;
      zone.active = on;
      zone.force.set(dir * force, 0, 0);
      for (const f of fans) f.blades.rotation.z += dt * (on && f.s === -dir ? 16 : 1.5);
      for (const m of streaks) {
        m.visible = on;
        if (on) m.position.x = (((t * 14 + m.userData.o) % 22) - 11) * dir;
      }
    });
    return {
      len: L, dy: 0,
      guide(bot, out) {
        let best = beams[0];
        for (const x of beams) if (Math.abs(x - bot.lane) < Math.abs(best - bot.lane)) best = x;
        out.x = best - (zone.active ? Math.sign(zone.force.x) * 0.5 : 0);
      },
    };
  }

  const ALL = { sweepers, pendulums, hops, ramp, discs, punchers, bouncers, gates, windy };
  const NAMES = {
    sweepers: 'Sweeper Spin', pendulums: 'Swing Street', hops: 'Hop Islands', ramp: 'Rolling Hill',
    discs: 'Turntables', punchers: 'Boxing Lane', bouncers: 'Boing Gap', gates: 'Slide Doors', windy: 'Breezy Beams',
  };
  const HARD = ['pendulums', 'punchers', 'discs', 'gates', 'windy', 'sweepers', 'hops'];
  return { ALL, NAMES, HARD, W };
})();
