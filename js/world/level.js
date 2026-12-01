// The level runtime: walls you bump into, floors and stairs you stand on, things you can
// open or pick up, room lights near you, a path map for the kidnapper, and noise he can hear.
(function (G) {
  const U = G.U, K = G.Kit, A = G.Audio;
  const V3 = THREE.Vector3;
  const _v = new V3(), _box = new THREE.Box3();

  // ---------- item models (what pickups look like in the world) ----------
  const MODELS = {
    water(g) {
      const glass = K.phong(0x9fc4d8, { transparent: true, opacity: 0.55, shininess: 120, specular: 0xffffff, depthWrite: false });
      K.cyl(g, 0.035, 0.035, 0.2, glass, 0, 0.1, 0, 12);
      K.cyl(g, 0.034, 0.034, 0.15, K.lam(0x5a9ed0, { transparent: true, opacity: 0.45, depthWrite: false }), 0, 0.08, 0, 12);
      K.cyl(g, 0.014, 0.022, 0.04, glass, 0, 0.22, 0, 10);
      K.cyl(g, 0.015, 0.015, 0.018, K.lam(0x2a6ad0), 0, 0.245, 0, 10);
      const lab = K.cyl(g, 0.0355, 0.0355, 0.07, K.lam(0xe6eef2), 0, 0.11, 0, 12);
      lab.scale.set(1, 1, 1);
    },
    lockpick(g) {
      const steel = K.phong(0xb8bec4, { shininess: 90 });
      K.rbox(g, 0.11, 0.004, 0.008, steel, 0, 0.004, 0);
      K.rbox(g, 0.02, 0.004, 0.012, steel, 0.06, 0.004, 0.003);
      const t = K.rbox(g, 0.08, 0.004, 0.006, steel, 0.0, 0.004, 0.03); t.rotation.y = 0.3;
      K.rbox(g, 0.03, 0.012, 0.016, K.lam(0x3a2a1a), -0.06, 0.008, 0);
    },
    fuse(g) {
      const c = K.cyl(g, 0.014, 0.014, 0.07, K.lam(0xd8d0b8), 0, 0.016, 0, 10); c.rotation.z = Math.PI / 2;
      [-0.035, 0.035].forEach((x) => { const e = K.cyl(g, 0.016, 0.016, 0.014, K.phong(0xc8a050, { shininess: 80 }), x, 0.016, 0, 10); e.rotation.z = Math.PI / 2; });
      const w = K.rbox(g, 0.03, 0.002, 0.006, K.basic(0x8a1010), 0, 0.031, 0); w.visible = true;
    },
    key(g) {
      const brass = K.phong(0xb08a3a, { shininess: 90, specular: 0x886633 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 14), brass); ring.rotation.x = Math.PI / 2; ring.position.set(-0.04, 0.005, 0); g.add(ring);
      K.rbox(g, 0.06, 0.006, 0.008, brass, 0.0, 0.005, 0);
      K.rbox(g, 0.008, 0.006, 0.016, brass, 0.025, 0.005, 0.01); K.rbox(g, 0.008, 0.006, 0.012, brass, 0.012, 0.005, 0.008);
      const tag = K.rbox(g, 0.035, 0.003, 0.022, K.lam(0xb02020), -0.075, 0.003, 0.01); tag.rotation.y = 0.4;
    },
    garageKey(g) {
      const steel = K.phong(0xa8acb0, { shininess: 90, specular: 0x888888 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 6, 14), steel); ring.rotation.x = Math.PI / 2; ring.position.set(-0.045, 0.006, 0); g.add(ring);
      K.rbox(g, 0.07, 0.007, 0.01, steel, 0.005, 0.006, 0);
      K.rbox(g, 0.01, 0.007, 0.018, steel, 0.03, 0.006, 0.012); K.rbox(g, 0.01, 0.007, 0.012, steel, 0.015, 0.006, 0.009);
      const tag = K.rbox(g, 0.05, 0.005, 0.03, K.lam(0xd8b020), -0.09, 0.004, 0.012); tag.rotation.y = 0.3;
    },
    map(g) {
      const paper = K.lam(0xd8ceb0, { map: G.Tex.paper() });
      const a = K.box(g, 0.2, 0.006, 0.15, paper, 0, 0.004, 0); a.rotation.y = 0.2;
      const b = K.box(g, 0.2, 0.006, 0.15, paper, 0.01, 0.01, 0.005); b.rotation.set(0.04, 0.15, 0.02);
    },
    flashlight(g) {
      const body = K.cyl(g, 0.02, 0.018, 0.17, K.phong(0x2a2a2c, { shininess: 70 }), 0, 0.022, 0, 10); body.rotation.z = Math.PI / 2;
      const head = K.cyl(g, 0.03, 0.022, 0.05, K.phong(0x6a6e72, { shininess: 90 }), 0.105, 0.03, 0, 12); head.rotation.z = Math.PI / 2;
      const lens = K.cyl(g, 0.026, 0.026, 0.004, K.basic(0xe8e0c0), 0.132, 0.03, 0, 12); lens.rotation.z = Math.PI / 2;
    },
    battery(g) {
      const c = K.cyl(g, 0.017, 0.017, 0.06, K.lam(0x1c1c1c), 0, 0.017, 0, 10); c.rotation.z = Math.PI / 2;
      const t = K.cyl(g, 0.0172, 0.0172, 0.02, K.lam(0xc89a2a), 0.02, 0.017, 0, 10); t.rotation.z = Math.PI / 2;
    },
    teddy(g) {
      const fur = K.lam(0x7a5434, { map: G.Tex.cloth('#a07850', 21) });
      const b = K.sphere(g, 0.07, fur, 0, 0.07, 0, 10, 8); b.scale.set(1, 1.15, 0.85);
      K.sphere(g, 0.055, fur, 0, 0.18, 0, 10, 8);
      [-1, 1].forEach((s) => {
        K.sphere(g, 0.022, fur, s * 0.04, 0.225, 0, 8, 6);
        const a = K.sphere(g, 0.028, fur, s * 0.075, 0.08, 0.01, 8, 6); a.scale.y = 1.5;
        const l = K.sphere(g, 0.03, fur, s * 0.04, 0.012, -0.03, 8, 6); l.scale.z = 1.4;
      });
      K.sphere(g, 0.006, K.basic(0x000000), -0.02, 0.19, -0.05, 6, 4); // one eye missing
      K.sphere(g, 0.016, K.lam(0xc8a888), 0, 0.17, -0.05, 6, 4);
    },
    watch(g) {
      const gold = K.phong(0xc8a040, { shininess: 100, specular: 0xaa8844 });
      const d = K.cyl(g, 0.025, 0.025, 0.01, gold, 0, 0.006, 0, 16);
      const face = K.cyl(g, 0.021, 0.021, 0.002, K.lam(0xe8e0cc), 0, 0.012, 0, 16);
      d.scale.set(1, 1, 1); face.scale.set(1, 1, 1);
      const chain = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.002, 4, 16, Math.PI * 1.4), gold);
      chain.rotation.x = Math.PI / 2; chain.position.set(0.035, 0.004, 0.01); g.add(chain);
    },
    cassette(g) {
      K.rbox(g, 0.1, 0.016, 0.064, K.lam(0x1c1c1c), 0, 0.008, 0);
      K.rbox(g, 0.07, 0.001, 0.035, K.lam(0xd8d0b8), 0, 0.017, -0.006);
    },
    bandage(g) {
      const b = K.cyl(g, 0.03, 0.03, 0.05, K.lam(0xe0dcd0), 0, 0.03, 0, 12); b.rotation.z = Math.PI / 2;
    },
    fork(g) {
      const dull = K.phong(0x9aa0a4, { shininess: 60 });
      K.rbox(g, 0.014, 0.004, 0.12, dull, 0, 0.003, 0.05); K.rbox(g, 0.03, 0.004, 0.03, dull, 0, 0.003, -0.025);
    },
  };

  G.Level = function (scene) {
    const L = {
      scene, colliders: [], floors: [], stairs: [], interactables: [], anims: [], fixtures: [], cams: [],
      rooms: [], doors: [], nodes: [], noises: [], pool: [], tickers: [], time: 0, adj: [], solids: [],
    };

    // ---------- solid things ----------
    // AABB on the ground plane, active for feet heights in [y0, y1]. wall=true also blocks sight.
    L.collider = function (x0, z0, x1, z1, y0, y1, wall) {
      const c = [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), y0, y1];
      c.wall = !!wall; c.on = true;
      L.colliders.push(c);
      return c;
    };
    // block the space taken by a piece of furniture
    L.solid = function (obj, pad, wall) {
      obj.updateMatrixWorld(true);
      _box.setFromObject(obj);
      const p = pad == null ? 0.02 : pad;
      L.solids.push(_box.clone()); // (used for the soft shadows under furniture)
      return L.collider(_box.min.x - p, _box.min.z - p, _box.max.x + p, _box.max.z + p, _box.min.y - 0.35, _box.max.y - 0.05, wall);
    };
    L.collide = function (p, r) {
      const cs = L.colliders;
      for (let i = 0; i < cs.length; i++) {
        const c = cs[i];
        if (!c.on || p.y < c[4] || p.y > c[5]) continue;
        const cx = U.clamp(p.x, c[0], c[2]), cz = U.clamp(p.z, c[1], c[3]);
        const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 > 1e-9) { const d = Math.sqrt(d2); p.x = cx + (dx / d) * r; p.z = cz + (dz / d) * r; } else {
          const l = p.x - c[0], rr = c[2] - p.x, t = p.z - c[1], bb = c[3] - p.z, m = Math.min(l, rr, t, bb);
          if (m === l) p.x = c[0] - r; else if (m === rr) p.x = c[2] + r; else if (m === t) p.z = c[1] - r; else p.z = c[3] + r;
        }
      }
    };
    // line of sight on one floor (walls and closed doors block it)
    L.los = function (ax, az, bx, bz, y) {
      const cs = L.colliders;
      for (let i = 0; i < cs.length; i++) {
        const c = cs[i];
        if (!c.on || !c.wall || y < c[4] || y > c[5]) continue;
        // slab test
        let t0 = 0, t1 = 1;
        const dx = bx - ax, dz = bz - az;
        const axes = [[ax, dx, c[0], c[2]], [az, dz, c[1], c[3]]];
        let hit = true;
        for (const [o, d, mn, mx] of axes) {
          if (Math.abs(d) < 1e-9) { if (o < mn || o > mx) { hit = false; break; } } else {
            let ta = (mn - o) / d, tb = (mx - o) / d;
            if (ta > tb) { const tmp = ta; ta = tb; tb = tmp; }
            t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
            if (t0 > t1) { hit = false; break; }
          }
        }
        if (hit) return false;
      }
      return true;
    };

    // ---------- floors and stairs ----------
    L.floor = function (x0, z0, x1, z1, y, holes, room) {
      const hs = (holes || []).map((h) => (Array.isArray(h) ? { x0: h[0], z0: h[1], x1: h[2], z1: h[3] } : h));
      L.floors.push({ x0, z0, x1, z1, y, holes: hs, room });
    };
    // straight ramp along z: from (zTop, yTop) to (zBot, yBot)
    L.stair = function (x0, x1, zTop, zBot, yTop, yBot) {
      const s = { x0, x1, zA: Math.min(zTop, zBot), zB: Math.max(zTop, zBot), zTop, zBot, yTop, yBot };
      s.at = (z) => U.lerp(yTop, yBot, U.clamp((z - zTop) / (zBot - zTop), 0, 1));
      L.stairs.push(s);
      return s;
    };
    const inR = (x, z, r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
    // the surface under (x,z) closest to feet height y (you can step up 0.45m)
    L.groundY = function (x, z, y) {
      let best = null;
      for (let i = 0; i < L.stairs.length; i++) {
        const s = L.stairs[i];
        if (x < s.x0 || x > s.x1 || z < s.zA - 0.05 || z > s.zB + 0.05) continue;
        const h = s.at(z);
        if (h <= y + 0.45 && h >= y - 0.7 && (best === null || h > best)) best = h;
      }
      for (let i = 0; i < L.floors.length; i++) {
        const f = L.floors[i];
        if (!inR(x, z, f)) continue;
        if (f.holes.some((h) => inR(x, z, h))) continue;
        if (f.y <= y + 0.45 && f.y >= y - 0.7 && (best === null || f.y > best)) best = f.y;
      }
      return best === null ? y : best;
    };
    L.roomAt = function (x, y, z) {
      for (let i = 0; i < L.rooms.length; i++) {
        const r = L.rooms[i];
        if (Math.abs(r.y - y) < 1.6 && x >= r.x0 - 0.1 && x <= r.x1 + 0.1 && z >= r.z0 - 0.1 && z <= r.z1 + 0.1) return r;
      }
      return null;
    };

    // ---------- interactables ----------
    L.add = function (it) {
      it.meshes = it.meshes || [];
      it.center = it.center || new V3();
      it.initLocked = it.locked || null;
      L.interactables.push(it);
      return it;
    };
    L.posOf = function (it, out) {
      if (it.anchor) { it.anchor.updateMatrixWorld(true); return it.anchor.getWorldPosition(out); }
      return out.copy(it.center);
    };
    L.near = function (p, r, out) {
      out.length = 0;
      for (let i = 0; i < L.interactables.length; i++) {
        const it = L.interactables[i];
        if (it.taken || (it.enabled && !it.enabled())) continue;
        L.posOf(it, _v);
        if (_v.distanceToSquared(p) < r * r) out.push(it);
      }
      return out;
    };
    function tween(obj, prop, axis, to, dur, done) {
      L.anims = L.anims.filter((a) => !(a.obj === obj && a.prop === prop && a.axis === axis));
      L.anims.push({ obj, prop, axis, from: obj[prop][axis], to, t: 0, dur, done });
    }
    L.tween = tween;

    // Hinged door (pivot rotates around y). Blocks you and his sight while closed.
    L.door = function (o) {
      const it = L.add({
        kind: 'door', label: o.label || 'Door', meshes: o.meshes, anchor: o.anchor || o.pivot, open: false, locked: o.locked || null,
        pivot: o.pivot, angle: o.angle, collider: o.collider, lockText: o.lockText, nav: o.nav, onOpen: o.onOpen, sound: o.sound,
      });
      it.setOpen = function (open, silent, by) {
        if (it.open === open) return;
        it.open = open;
        tween(it.pivot, 'rotation', 'y', open ? it.angle : 0, open ? 0.55 : 0.45);
        if (it.collider) it.collider.on = !open;
        if (!silent) {
          L.posOf(it, _v);
          L.sound3d(_v, open ? 'creak' : 'shut');
          if (by !== 'enemy') L.noise(_v, 4.5);
        }
        if (open && it.onOpen) it.onOpen(by);
      };
      L.doors.push(it);
      return it;
    };
    // Drawer that slides out along its local -z.
    L.drawer = function (o) {
      const g = o.group;
      const home = g.position.clone();
      const it = L.add({ kind: 'drawer', label: o.label || 'Drawer', meshes: o.meshes, anchor: g, open: false, locked: o.locked || null, lockText: o.lockText });
      it.setOpen = function (open) {
        if (it.open === open) return;
        it.open = open;
        const d = open ? (o.dist || 0.3) : 0;
        tween(g, 'position', 'x', home.x + (o.dir ? o.dir.x * d : 0), 0.3);
        tween(g, 'position', 'z', home.z + (o.dir ? o.dir.z * d : -d), 0.3);
        if (o.dir && o.dir.y) tween(g, 'position', 'y', home.y + o.dir.y * d, 0.3);
        L.posOf(it, _v);
        L.sound3d(_v, open ? 'drawer' : 'drawerShut');
        L.noise(_v, 3);
      };
      return it;
    };
    // Cabinet door / lid on a hinge (axis 'y' for doors, 'x' for lids)
    L.hinge = function (o) {
      const it = L.add({ kind: 'drawer', label: o.label || 'Cabinet', meshes: o.meshes, anchor: o.anchor || o.pivot, open: false, locked: o.locked || null, lockText: o.lockText });
      const axis = o.axis || 'y';
      it.setOpen = function (open) {
        if (it.open === open) return;
        it.open = open;
        tween(o.pivot, 'rotation', axis, open ? o.angle : 0, 0.4);
        if (o.collider) o.collider.on = !open;
        L.posOf(it, _v);
        L.sound3d(_v, open ? 'cabinet' : 'cabinetShut');
        L.noise(_v, 3);
      };
      return it;
    };
    // An item lying in the world (optionally inside something that must be opened first)
    L.pickup = function (id, parent, x, y, z, o) {
      o = o || {};
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = o.rot || 0;
      g.userData.dynamic = true;
      parent.add(g);
      (MODELS[id] || MODELS.cassette)(g);
      const glint = K.glow(g, 0xfff2d0, 0.14, 0, 0.05, 0, 0);
      const hit = K.box(g, o.hw || 0.26, o.hh || 0.16, o.hw || 0.26, K.basic(0xffffff), 0, 0.05, 0);
      hit.visible = false;
      const def = G.Inventory.DEFS[id];
      const it = L.add({ kind: 'pickup', pickup: id, label: def ? def.name : id, meshes: [hit], anchor: g, group: g, glint, taken: false, container: o.container || null });
      if (it.container) it.enabled = () => it.container.open;
      return it;
    };
    L.note = function (parent, x, y, z, rot, title, text, o) {
      o = o || {};
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot || 0; g.userData.dynamic = true; parent.add(g);
      const p = K.box(g, 0.16, 0.003, 0.21, K.lam(0xffffff, { map: G.Tex.paper() }), 0, 0.002, 0);
      p.rotation.y = 0.1;
      const glint = K.glow(g, 0xfff2d0, 0.12, 0, 0.04, 0, 0);
      const hit = K.box(g, 0.3, 0.1, 0.3, K.basic(0xffffff), 0, 0.03, 0); hit.visible = false;
      const it = L.add({ kind: 'note', label: title, title, text, meshes: [hit], anchor: g, group: g, glint, container: o.container || null });
      if (it.container) it.enabled = () => it.container.open;
      return it;
    };
    L.examine = function (meshes, label, text, anchor) {
      return L.add({ kind: 'examine', label, text, meshes, anchor: anchor || meshes[0] });
    };

    // ---------- lights: a few real lights follow you to the nearest lamps ----------
    L.fixture = function (x, y, z, o) {
      o = o || {};
      const room = L.rooms.find((r) => x >= r.x0 - 0.1 && x <= r.x1 + 0.1 && z >= r.z0 - 0.1 && z <= r.z1 + 0.1 && y >= r.y - 0.1 && y <= r.y + r.h + 0.1) || null;
      const f = { room, pos: new V3(x, y, z), color: new THREE.Color(o.color || 0xffd29a), intensity: o.intensity || 1.1, dist: o.dist || 6.5, flicker: o.flicker || 0, seed: Math.random() * 10, glow: o.glow || null, glowBase: o.glow ? o.glow.material.opacity : 0, mat: o.mat || null, on: true };
      L.fixtures.push(f);
      return f;
    };
    L.makePool = function (n) {
      for (let i = 0; i < n; i++) {
        const l = new THREE.PointLight(0xffffff, 0, 6, 1.6);
        scene.add(l);
        L.pool.push({ light: l, f: null, fade: 0 });
      }
    };
    function flick(f, t) { return f.flicker ? K.flicker(t, f.seed, f.flicker) : 1; }
    // rooms you can see from where you stand: yours + any joined by an open door or archway
    const seen = new Set();
    function visibleRooms(p) {
      seen.clear();
      let r = L.roomAt(p.x, p.y, p.z);
      if (r) L.lastRoom = r; else r = L.lastRoom;
      if (!r) return seen;
      seen.add(r);
      L.adj.forEach((a) => {
        if (a.it && !a.it.open) return;
        if (a.a === r) seen.add(a.b); else if (a.b === r) seen.add(a.a);
      });
      return seen;
    }
    L.visibleRooms = visibleRooms;
    L.updateLights = function (p, t, dt) {
      const vis = visibleRooms(p);
      const scored = L.fixtures.filter((f) => f.on && (!f.room || vis.has(f.room))).map((f) => ({ f, s: f.pos.distanceTo(p) }));
      scored.sort((a, b) => a.s - b.s);
      const want = scored.slice(0, L.pool.length).map((s) => s.f);
      L.pool.forEach((pl) => { if (pl.f && !want.includes(pl.f)) pl.f = null; });
      want.forEach((f) => {
        if (L.pool.some((pl) => pl.f === f)) return;
        const free = L.pool.find((pl) => !pl.f);
        if (free) { free.f = f; free.fade = 0; free.light.position.copy(f.pos); free.light.color.copy(f.color); free.light.distance = f.dist * (L.reach || 1); }
      });
      L.pool.forEach((pl) => {
        if (!pl.f) { pl.light.intensity = U.damp(pl.light.intensity, 0, 10, dt); return; }
        pl.fade = Math.min(1, pl.fade + dt * 2.5);
        pl.light.intensity = pl.f.intensity * flick(pl.f, t) * pl.fade * (L.lightScale || 1);
      });
      L.fixtures.forEach((f) => {
        const k = f.on ? flick(f, t) : 0;
        if (f.glow) f.glow.material.opacity = f.glowBase * k;
        if (f.mat) f.mat.color.setScalar(0.25 + 0.75 * k);
      });
    };

    // ---------- path map for the kidnapper ----------
    L.node = function (id, x, y, z) { const n = { id, p: new V3(x, y, z), links: [] }; L.nodes.push(n); return n; };
    L.link = function (a, b, door) {
      const A = typeof a === 'string' ? L.nodes.find((n) => n.id === a) : a;
      const B = typeof b === 'string' ? L.nodes.find((n) => n.id === b) : b;
      if (!A || !B) return;
      const d = A.p.distanceTo(B.p);
      A.links.push({ n: B, d, door }); B.links.push({ n: A, d, door });
    };
    L.nearestNode = function (p) {
      let best = null, bd = 1e9;
      for (const n of L.nodes) {
        if (Math.abs(n.p.y - p.y) > 1.2) continue;
        const d = n.p.distanceToSquared(p) * (L.los(p.x, p.z, n.p.x, n.p.z, p.y + 0.5) ? 1 : 6);
        if (d < bd) { bd = d; best = n; }
      }
      return best;
    };
    // Dijkstra; locked doors are only passable if the door is unlocked
    L.path = function (from, to) {
      const a = L.nearestNode(from), b = L.nearestNode(to);
      if (!a || !b) return [];
      const dist = new Map([[a, 0]]), prev = new Map(), open = [a], done = new Set();
      while (open.length) {
        open.sort((x, y) => dist.get(x) - dist.get(y));
        const n = open.shift();
        if (n === b) break;
        done.add(n);
        for (const l of n.links) {
          if (l.door && l.door.locked) continue;
          if (done.has(l.n)) continue;
          const nd = dist.get(n) + l.d;
          if (!dist.has(l.n) || nd < dist.get(l.n)) { dist.set(l.n, nd); prev.set(l.n, n); if (!open.includes(l.n)) open.push(l.n); }
        }
      }
      if (!dist.has(b)) return [];
      const out = [];
      for (let n = b; n; n = prev.get(n)) out.unshift(n);
      return out.map((n) => n.p.clone());
    };

    // ---------- noise and 3D sound ----------
    L.listener = new V3();
    L.noise = function (p, radius) { L.noises.push({ p: p.clone(), r: radius, t: L.time }); if (L.noises.length > 12) L.noises.shift(); };
    // volume + pan for a sound at p heard by the player (quieter through floors)
    // Falls off quickly with distance; walls and closed doors in between muffle it a lot,
    // and a whole floor in between even more. (So you only hear him when he's close.)
    L.hear = function (p, yaw) {
      const d = p.distanceTo(L.listener);
      let v = 1 / (1 + d * d * 0.11);
      const fa = p.y > -0.2 ? 1 : 0, fb = L.listener.y > -0.2 ? 1 : 0; // which floor (upstairs / ground)
      if (fa !== fb) v *= 0.22;
      else if (!L.los(p.x, p.z, L.listener.x, L.listener.z, fa ? 1.0 : -2.2)) v *= 0.3;
      const dx = p.x - L.listener.x, dz = p.z - L.listener.z;
      const ang = Math.atan2(-dx, -dz) - (yaw || L.listenerYaw || 0);
      return { v, pan: -Math.sin(ang) * 0.8 };
    };
    L.sound3d = function (p, kind) {
      if (L.loading) return;
      const h = L.hear(p);
      if (h.v < 0.02) return;
      if (kind === 'creak') A.creak(0.28 * h.v, 0.8 + Math.random() * 0.5);
      else if (kind === 'shut') { A.thud(0.5 * h.v); A.click(0.2 * h.v); }
      else if (kind === 'drawer') A.noise({ filter: 'bandpass', freq: 500, freqEnd: 900, glide: 0.25, Q: 1.2, vol: 0.18 * h.v, attack: 0.02, hold: 0.2, release: 0.05, pan: h.pan });
      else if (kind === 'drawerShut') { A.thud(0.3 * h.v); }
      else if (kind === 'cabinet') A.creak(0.15 * h.v, 0.5);
      else if (kind === 'cabinetShut') { A.thud(0.25 * h.v); A.click(0.15 * h.v); }
    };

    // put everything back the way it was (new game)
    L.reset = function () {
      L.interactables.forEach((it) => {
        if (it.setOpen && it.open) { it.open = true; it.setOpen(false, true); }
        it.locked = it.initLocked;
        if (it.kind === 'pickup' || it.kind === 'note') { it.taken = false; if (it.group) it.group.visible = true; }
        if (it.kind === 'fusebox') { it.slots.forEach((s) => { s.fuse.visible = false; s.led.material.color.setHex(0x401010); }); it.count = 0; it.powered = false; }
      });
      L.anims.forEach((a) => { a.obj[a.prop][a.axis] = a.to; });
      L.anims.length = 0;
      L.noises.length = 0;
    };

    // ---------- per frame ----------
    L.update = function (dt, t, playerPos) {
      L.time = t;
      for (let i = L.anims.length - 1; i >= 0; i--) {
        const a = L.anims[i];
        a.t += dt;
        const q = Math.min(1, a.t / a.dur);
        a.obj[a.prop][a.axis] = U.lerp(a.from, a.to, U.smooth(q));
        if (q >= 1) { L.anims.splice(i, 1); if (a.done) a.done(); }
      }
      if (playerPos) L.updateLights(playerPos, t, dt);
      for (let i = 0; i < L.interactables.length; i++) {
        const it = L.interactables[i];
        if (it.glint) {
          const o = (it.taken || (it.enabled && !it.enabled())) ? 0 : Math.pow(Math.max(0, Math.sin(t * 1.6 + i * 1.7)), 14) * 0.85;
          it.glint.material.opacity = o;
          it.glint.visible = o > 0.01;
        }
      }
      L.tickers.forEach((fn) => fn(dt, t, playerPos));
    };

    return L;
  };
  G.Level.MODELS = MODELS;
})(window.Game);
