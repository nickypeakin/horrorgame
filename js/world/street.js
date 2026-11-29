// Act 1 set: a quiet suburban street at night. Road runs along Z, player walks the right sidewalk.
(function (G) {
  const K = G.Kit, T = G.Tex, U = G.U;
  // shared materials so the static-merge pass can batch the whole neighbourhood
  let M = null;
  function mats() {
    if (M) return M;
    M = {
      walls: [0x6d7480, 0x7a7566, 0x5d6b66, 0x857b6e, 0x6a6058].map((c) => K.lam(c, { map: T.cloth('#c8c8c8', 12) })),
      base: K.lam(0x3a3836), roof: K.lam(0x262628, { map: T.shingles() }),
      lit: K.basic(0xffc477), dark: K.basic(0x0b0d10), dim: K.basic(0x5a7aa0),
      sill: K.lam(0xcfcfc8), door: K.lam(0x3b2a20),
      bark: K.lam(0x2a2018, { map: T.bark() }), leaves: [K.lam(0x18220f), K.lam(0x1a2410), K.lam(0x1c2612)],
      pole: K.lam(0x3a3c3f),
    };
    return M;
  }

  function streetLight(scene, x, z, side, withLight) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const pole = mats().pole;
    K.cyl(g, 0.07, 0.1, 6, pole, 0, 3, 0, 8);
    K.box(g, 1.6, 0.08, 0.08, pole, -side * 0.8, 5.95, 0);
    const head = new THREE.Group();
    head.position.set(-side * 1.55, 5.88, 0);
    g.add(head);
    K.box(head, 0.55, 0.14, 0.28, pole, 0, 0, 0);
    const lens = K.box(head, 0.45, 0.02, 0.2, K.basic(0xffc080), 0, -0.075, 0);
    const glow = K.glow(head, 0xffa050, 2.6, 0, -0.15, 0, 0.9);
    const beam = K.beam(head, 0xff9a40, 3.2, 6, 0.08);
    beam.position.y = -0.1;
    let light = null;
    if (withLight) {
      light = new THREE.PointLight(0xffa04a, 1.5, 24, 1.3);
      light.position.set(-side * 1.55, 5.6, 0);
      g.add(light);
    }
    scene.add(g);
    return { g, lens, glow, beam, light, base: 1 };
  }

  function house(scene, x, z, side, R) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    const wall = mats().walls[Math.floor(R() * 5)];
    const W = 8 + R() * 3, D = 7, H = 3 + (R() < 0.4 ? 2.8 : 0);
    K.box(g, W, H, D, wall, 0, H / 2 + 0.3, 0);
    K.box(g, W + 0.2, 0.3, D + 0.2, mats().base, 0, 0.15, 0);
    const roof = mats().roof;
    const rise = 2.2, half = D / 2 + 0.5, slope = Math.hypot(half, rise), ang = Math.atan2(rise, half);
    [-1, 1].forEach((s) => {
      const r = K.box(g, W + 0.6, 0.12, slope, roof, 0, H + 0.3 + rise / 2, s * half / 2);
      r.rotation.x = s * ang;
    });
    const gable = new THREE.Shape();
    gable.moveTo(-D / 2, 0); gable.lineTo(D / 2, 0); gable.lineTo(0, rise); gable.lineTo(-D / 2, 0);
    [-1, 1].forEach((s) => {
      const m = new THREE.Mesh(new THREE.ShapeGeometry(gable), wall);
      m.position.set(s * W / 2, H + 0.3, 0);
      m.rotation.y = s * Math.PI / 2;
      g.add(m);
    });
    const { lit, dark, dim } = mats();
    const nWin = 3;
    for (let i = 0; i < nWin; i++) {
      const wx = -W / 2 + (W / (nWin + 1)) * (i + 1);
      if (Math.abs(wx) < 0.9) continue;
      const r = R();
      K.plane(g, 1.1, 1.2, r < 0.3 ? lit : r < 0.4 ? dim : dark, wx, 1.9, D / 2 + 0.02);
      K.box(g, 1.3, 0.1, 0.1, mats().sill, wx, 1.25, D / 2 + 0.05);
      if (H > 4) K.plane(g, 1.0, 1.1, R() < 0.25 ? lit : dark, wx, 4.6, D / 2 + 0.02);
    }
    K.box(g, 1.0, 2.1, 0.08, mats().door, 0, 1.35, D / 2 + 0.04);
    if (R() < 0.5) K.glow(g, 0xffcf8a, 0.8, 0.8, 2.6, D / 2 + 0.2, 0.6);
    scene.add(g);
  }

  function tree(scene, x, z, R) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    K.cyl(g, 0.12, 0.2, 3, mats().bark, 0, 1.5, 0, 6);
    const leaf = mats().leaves[Math.floor(R() * 3)];
    for (let i = 0; i < 3; i++) {
      const s = K.sphere(g, 1.3 + R() * 0.6, leaf, (R() - 0.5) * 1.2, 3.4 + R() * 1.2, (R() - 0.5) * 1.2, 7, 6);
      s.scale.y = 0.8;
    }
    scene.add(g);
  }

  function car(scene, x, z, color, ry) {
    const g = new THREE.Group();
    g.position.set(x, 0, z); g.rotation.y = ry || 0;
    const paint = K.phong(color, { shininess: 70 });
    K.boxMM(g, -0.9, 0.3, -2.2, 0.9, 0.95, 2.2, paint);
    K.boxMM(g, -0.8, 0.95, -1.0, 0.8, 1.45, 1.1, paint);
    K.boxMM(g, -0.81, 1.0, -0.95, 0.81, 1.4, 1.05, K.mats.glass);
    [[-0.85, -1.4], [0.85, -1.4], [-0.85, 1.4], [0.85, 1.4]].forEach(([wx, wz]) => {
      const w = K.cyl(g, 0.33, 0.33, 0.22, K.mats.rubber, wx, 0.33, wz, 12);
      w.rotation.z = Math.PI / 2;
    });
    scene.add(g);
  }

  G.Street = {
    build() {
      const scene = new THREE.Scene();
      const fogCol = 0x080b13;
      scene.background = new THREE.Color(fogCol);
      scene.fog = new THREE.FogExp2(fogCol, 0.032);
      scene.add(new THREE.HemisphereLight(0x33405e, 0x0b0907, 0.55));
      const moon = new THREE.DirectionalLight(0x8090c0, 0.28);
      moon.position.set(-30, 40, -20);
      scene.add(moon);
      const moonSprite = K.glow(scene, 0xc8d4ff, 22, -70, 55, -160, 0.55);
      moonSprite.material.fog = false;

      const R = U.rng(1234);
      const ground = K.plane(scene, 140, 260, K.lam(0x3a4a30, { map: T.variant(T.grass(), 35, 65) }), 0, -0.01, 0);
      ground.rotation.x = -Math.PI / 2;
      const road = K.plane(scene, 8, 240, K.lam(0x8a8a8a, { map: T.variant(T.asphalt(), 1, 15) }), 0, 0, 0);
      road.rotation.x = -Math.PI / 2;
      const conc = K.lam(0x9a9890, { map: T.variant(T.concrete(), 1.4, 160) });
      [-1, 1].forEach((s) => {
        K.boxMM(scene, s > 0 ? 4.0 : -4.3, 0, -120, s > 0 ? 4.3 : -4.0, 0.15, 120, K.lam(0x77756e));
        const walk = K.plane(scene, 2, 240, conc, s * 5.3, 0.15, 0);
        walk.rotation.x = -Math.PI / 2;
        K.boxMM(scene, s > 0 ? 6.3 : -6.35, 0, -120, s > 0 ? 6.35 : -6.3, 0.15, 120, K.lam(0x4a4842));
      });

      for (let z = -100; z <= 100; z += 17) {
        house(scene, 15.5 + R() * 2, z + R() * 3, 1, R);
        house(scene, -15.5 - R() * 2, z + 8 + R() * 3, -1, R);
        if (R() < 0.7) tree(scene, 9 + R() * 2, z + 7, R);
        if (R() < 0.7) tree(scene, -9 - R() * 2, z - 2, R);
      }
      // picket fence along the right side
      const picket = new THREE.BoxGeometry(0.08, 1.0, 0.03);
      const pm = K.lam(0x8f8c84);
      const count = 360;
      const fence = new THREE.InstancedMesh(picket, pm, count);
      const m4 = new THREE.Matrix4();
      let n = 0;
      for (let z = -60; z < 60 && n < count; z += 0.3) {
        if (((z + 60) % 17) < 3) continue; // driveway gaps
        m4.makeRotationY(Math.PI / 2);
        m4.setPosition(7.4, 0.5, z);
        fence.setMatrixAt(n++, m4);
      }
      fence.count = n;
      scene.add(fence);
      K.boxMM(scene, 7.38, 0.75, -60, 7.42, 0.82, 60, pm);
      K.boxMM(scene, 7.38, 0.25, -60, 7.42, 0.32, 60, pm);

      car(scene, -2.6, -22, 0x2a2d33, 0);
      car(scene, -2.6, 30, 0x4a1c1a, Math.PI);

      const lights = [
        streetLight(scene, 4.6, 12, 1, true),
        streetLight(scene, 4.6, -14, 1, true),
        streetLight(scene, -4.6, -1, -1, true),
        streetLight(scene, 4.6, 38, 1, false),
        streetLight(scene, -4.6, 25, -1, false),
        streetLight(scene, 4.6, -40, 1, false),
        streetLight(scene, -4.6, -27, -1, false),
        streetLight(scene, -4.6, -53, -1, false),
      ];
      lights[1].flicky = true;

      const van = G.Van.create({ interior: true });
      van.group.userData.dynamic = true;
      scene.add(van.group);
      K.mergeStatic(scene);

      return {
        scene, van, lights,
        update(dt, t) {
          lights.forEach((L, i) => {
            const f = L.flicky ? K.flicker(t, i) : 1;
            if (L.light) L.light.intensity = 1.5 * f;
            L.glow.material.opacity = 0.9 * f;
            L.beam.material.opacity = 0.08 * f;
            L.lens.material.color.setRGB(f, 0.75 * f, 0.5 * f);
          });
        },
      };
    },
  };
})(window.Game);
