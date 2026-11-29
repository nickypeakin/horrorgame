// Act 2/3 set: a long road through a pine forest that ends at the abandoned house.
// Road runs along -Z. House front door faces +Z at z = -210.5.
(function (G) {
  const K = G.Kit, T = G.Tex, U = G.U;
  const HOUSE_Z = -214;

  function deadTree(scene, x, z, R) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const bark = K.lam(0x30261d, { map: T.bark() });
    const h = 6 + R() * 4;
    K.cyl(g, 0.1, 0.28, h, bark, 0, h / 2, 0, 6);
    for (let i = 0; i < 5; i++) {
      const len = 1.5 + R() * 2;
      const b = K.cyl(null, 0.02, 0.07, len, bark, 0, 0, 0, 5);
      const pivot = new THREE.Group();
      pivot.position.y = h * (0.45 + R() * 0.45);
      pivot.rotation.y = R() * Math.PI * 2;
      b.position.y = len / 2;
      const tilt = new THREE.Group();
      tilt.rotation.z = 0.7 + R() * 0.6;
      tilt.add(b); pivot.add(tilt); g.add(pivot);
    }
    scene.add(g);
  }

  function buildHouse(scene) {
    const g = new THREE.Group();
    g.position.set(0, 0, HOUSE_Z);
    scene.add(g);
    const W = 9, D = 7, FH = 0.6, TOP = 6.2;
    const siding = K.lam(0x9aa092, { map: T.variant(T.siding(), 2.3, 1.5) });
    const sidingS = K.lam(0x9aa092, { map: T.variant(T.siding(), 1.75, 1.5) });
    const trim = K.lam(0x6d6a5f);
    const stone = K.lam(0x5a5650, { map: T.variant(T.concrete(), 4, 1) });
    const wood = K.lam(0x8a7660, { map: T.variant(T.planks(), 1, 6) });
    const black = K.basic(0x000000);

    K.boxMM(g, -W / 2 - 0.1, 0, -D / 2 - 0.1, W / 2 + 0.1, FH, D / 2 + 0.1, stone);
    // walls (front wall has a doorway)
    K.boxMM(g, -W / 2, FH, -D / 2, W / 2, TOP, -D / 2 + 0.15, siding);
    K.boxMM(g, -W / 2, FH, -D / 2, -W / 2 + 0.15, TOP, D / 2, sidingS);
    K.boxMM(g, W / 2 - 0.15, FH, -D / 2, W / 2, TOP, D / 2, sidingS);
    K.boxMM(g, -W / 2, FH, D / 2 - 0.15, -0.55, TOP, D / 2, siding);
    K.boxMM(g, 0.55, FH, D / 2 - 0.15, W / 2, TOP, D / 2, siding);
    K.boxMM(g, -0.55, 2.78, D / 2 - 0.15, 0.55, TOP, D / 2, siding);
    K.boxMM(g, -W / 2, TOP - 0.05, -D / 2, W / 2, TOP, D / 2, trim);
    K.boxMM(g, -0.6, FH, D / 2 - 1.2, 0.6, 2.8, D / 2 - 0.16, black); // darkness inside
    // floor band + corner boards
    K.boxMM(g, -W / 2 - 0.05, 3.35, D / 2, W / 2 + 0.05, 3.5, D / 2 + 0.05, trim);
    [-1, 1].forEach((s) => K.boxMM(g, s * W / 2 - 0.12, FH, D / 2 - 0.05, s * W / 2 + 0.12, TOP, D / 2 + 0.06, trim));
    // door frame + door
    K.boxMM(g, -0.68, FH, D / 2, -0.55, 2.9, D / 2 + 0.08, trim);
    K.boxMM(g, 0.55, FH, D / 2, 0.68, 2.9, D / 2 + 0.08, trim);
    K.boxMM(g, -0.68, 2.78, D / 2, 0.68, 2.92, D / 2 + 0.08, trim);
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.55, FH, D / 2 - 0.05);
    g.add(doorPivot);
    K.box(doorPivot, 1.1, 2.18, 0.06, K.lam(0x6a5440, { map: T.wood() }), 0.55, 1.09, 0);
    K.sphere(doorPivot, 0.035, K.mats.chrome, 0.95, 1.0, 0.05, 8, 6);

    // windows
    const winDark = K.basic(0x9aa0a8, { map: T.window(false) });
    const winLit = K.basic(0xffffff, { map: T.window(true) });
    const boards = K.lam(0x6e5a44, { map: T.planks() });
    const wins = [
      [-2.6, 1.9, 1.0, 1.4, 'boarded'], [2.6, 1.9, 1.0, 1.4, 'dark'],
      [-2.6, 4.8, 0.9, 1.3, 'boarded'], [0, 4.8, 0.9, 1.3, 'dark'], [2.6, 4.8, 0.9, 1.3, 'lit'],
    ];
    let litMat = null;
    wins.forEach(([x, y, w, h, kind]) => {
      const mat = kind === 'lit' ? winLit : winDark;
      K.plane(g, w, h, mat, x, y, D / 2 + 0.01);
      K.boxMM(g, x - w / 2 - 0.08, y - h / 2 - 0.1, D / 2, x + w / 2 + 0.08, y - h / 2, D / 2 + 0.1, trim);
      K.boxMM(g, x - w / 2 - 0.08, y + h / 2, D / 2, x + w / 2 + 0.08, y + h / 2 + 0.1, D / 2 + 0.08, trim);
      if (kind === 'lit') litMat = mat;
      if (kind === 'boarded') {
        for (let i = 0; i < 3; i++) {
          const b = K.box(g, w + 0.3, 0.18, 0.04, boards, x, y - h / 3 + i * (h / 3), D / 2 + 0.06);
          b.rotation.z = (i - 1) * 0.12 + 0.05;
        }
      }
      // crooked shutter
      if (kind === 'dark') {
        const sh = K.box(g, 0.4, h, 0.04, K.lam(0x2f3a33), x + w / 2 + 0.25, y - 0.1, D / 2 + 0.05);
        sh.rotation.z = -0.15;
      }
    });
    const winLight = new THREE.PointLight(0xff9a4a, 0.9, 9, 1.4);
    winLight.position.set(2.6, 4.8, D / 2 + 1.0);
    g.add(winLight);
    const winGlow = K.glow(g, 0xffa458, 2.4, 2.6, 4.8, D / 2 + 0.2, 0.5);

    // roof
    const roof = K.lam(0x3a3a3c, { map: T.variant(T.shingles(), 4, 2) });
    const rise = 2.6, half = D / 2 + 0.45, slope = Math.hypot(half, rise), ang = Math.atan2(rise, half);
    [-1, 1].forEach((s) => {
      const r = K.box(g, W + 0.7, 0.14, slope, roof, 0, TOP + rise / 2, s * half / 2);
      r.rotation.x = s * ang;
      r.rotation.z = 0.015 * s;
    });
    const gable = new THREE.Shape();
    gable.moveTo(-D / 2, 0); gable.lineTo(D / 2, 0); gable.lineTo(0, rise); gable.lineTo(-D / 2, 0);
    [-1, 1].forEach((s) => {
      const m = new THREE.Mesh(new THREE.ShapeGeometry(gable), sidingS);
      m.position.set(s * (W / 2 + 0.01), TOP, 0);
      m.rotation.y = s * Math.PI / 2;
      g.add(m);
    });
    K.boxMM(g, 2.6, 5.5, -1.6, 3.4, 10.4, -0.8, K.lam(0x8a6a58, { map: T.brick() }));

    // porch
    K.boxMM(g, -W / 2 - 0.1, 0.45, D / 2, W / 2 + 0.1, FH, D / 2 + 2.5, K.lam(0x7a6a58, { map: T.variant(T.planks(), 1, 12) }));
    [[0.45, 0, 0.3], [0.3, 0.3, 0.6], [0.15, 0.6, 0.9]].forEach(([top, z0, z1]) => {
      K.boxMM(g, -0.9, 0, D / 2 + 2.5 + z0, 0.9, top, D / 2 + 2.5 + z1, wood);
    });
    const postX = [-4.4, -1.05, 1.05, 4.4];
    postX.forEach((x, i) => {
      const p = K.boxMM(g, x - 0.08, FH, D / 2 + 2.25, x + 0.08, 3.15, D / 2 + 2.41, trim);
      if (i === 3) p.rotation.z = 0.04;
    });
    const pr = K.box(g, W + 0.6, 0.1, 2.9, roof, 0, 3.25, D / 2 + 1.35);
    pr.rotation.x = 0.12;
    // railings
    const bal = K.lam(0x7d7a70);
    [[-4.4, -1.05], [1.05, 4.4]].forEach(([a, b], si) => {
      const rail = K.boxMM(g, a, 1.4, D / 2 + 2.3, b, 1.48, D / 2 + 2.36, bal);
      if (si === 1) { rail.rotation.z = -0.08; rail.position.y -= 0.18; }
      for (let x = a + 0.2; x < b - 0.1; x += 0.24) {
        if (si === 1 && x > 2.4 && x < 3.3) continue; // broken section
        K.boxMM(g, x - 0.025, FH, D / 2 + 2.31, x + 0.025, 1.4, D / 2 + 2.35, bal);
      }
    });
    // hanging gutter
    const gut = K.box(g, 3, 0.08, 0.1, K.lam(0x4a4c4e), 3.6, 2.4, D / 2 + 2.8);
    gut.rotation.z = 0.9;

    // yard junk: rusted pickup, barrel
    const rust = K.lam(0x6a3c24, { map: T.metal() });
    const truck = new THREE.Group();
    truck.position.set(8, 0, 2); truck.rotation.y = 0.5; g.add(truck);
    K.boxMM(truck, -0.9, 0.35, -2.4, 0.9, 1.0, 2.4, rust);
    K.boxMM(truck, -0.85, 1.0, -1.2, 0.85, 1.65, 0.1, rust);
    K.boxMM(truck, -0.86, 1.05, -1.15, 0.86, 1.55, 0.05, K.mats.glass);
    [[-0.9, -1.5], [0.9, -1.5], [-0.9, 1.6]].forEach(([x, z]) => {
      const w = K.cyl(truck, 0.34, 0.34, 0.24, K.mats.rubber, x, 0.3, z, 10);
      w.rotation.z = Math.PI / 2;
    });
    truck.rotation.z = 0.06;
    K.cyl(g, 0.3, 0.3, 0.9, rust, -5.6, 0.45, 4.2, 10);

    return { group: g, doorPivot, litMat, winLight, winGlow };
  }

  G.Forest = {
    HOUSE_Z,
    build() {
      const scene = new THREE.Scene();
      const fogCol = 0x161d27;
      scene.background = new THREE.Color(fogCol);
      scene.fog = new THREE.FogExp2(fogCol, 0.03);
      scene.add(new THREE.HemisphereLight(0x4a5a78, 0x0c0a08, 0.75));
      const moon = new THREE.DirectionalLight(0x9aaae0, 0.55);
      moon.position.set(-40, 70, 50);
      scene.add(moon);
      const moonSprite = K.glow(scene, 0xd0dcff, 30, -60, 70, -330, 0.6);
      moonSprite.material.fog = false;

      const R = U.rng(777);
      const ground = K.plane(scene, 340, 600, K.lam(0x8a8a80, { map: T.variant(T.forestFloor(), 85, 150) }), 0, -0.02, -40);
      ground.rotation.x = -Math.PI / 2;
      const road = K.plane(scene, 6.4, 360, K.lam(0x777777, { map: T.variant(T.asphalt(), 1, 22) }), 0, 0, 40);
      road.rotation.x = -Math.PI / 2;
      const track = K.plane(scene, 4.6, 62, K.lam(0x9a8a78, { map: T.variant(T.dirt(), 1, 4) }), 0, 0.005, -170);
      track.rotation.x = -Math.PI / 2;
      const clearing = new THREE.Mesh(new THREE.CircleGeometry(27, 32), K.lam(0x77705a, { map: T.variant(T.dirt(), 10, 6) }));
      clearing.rotation.x = -Math.PI / 2;
      clearing.position.set(0, 0.008, HOUSE_Z + 8);
      scene.add(clearing);

      // pine trees (instanced so hundreds cost almost nothing)
      const N = 720;
      const trunkGeo = new THREE.CylinderGeometry(0.14, 0.3, 7, 6); trunkGeo.translate(0, 3.5, 0);
      const coneGeos = [[2.5, 3.8, 3.4], [2.0, 3.3, 5.2], [1.35, 2.9, 7.0]].map(([r, h, y]) => {
        const c = new THREE.ConeGeometry(r, h, 7); c.translate(0, y, 0); return c;
      });
      const trunks = new THREE.InstancedMesh(trunkGeo, K.lam(0x3a2e24, { map: T.bark() }), N);
      const leafMat = K.lam(0xffffff);
      const cones = coneGeos.map((geo) => new THREE.InstancedMesh(geo, leafMat, N));
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color();
      const up = new THREE.Vector3(0, 1, 0);
      let n = 0, guard = 0;
      while (n < N && guard++ < 20000) {
        const x = (R() * 2 - 1) * 95, z = -320 + R() * 560;
        if (Math.abs(x) < 5.5 && z > -144) continue;
        if (Math.abs(x) < 4.2 && z > -205) continue;
        if (Math.abs(x) < 11 && z > -202 && z < -150) continue;
        if (Math.hypot(x, z - (HOUSE_Z + 6)) < 28) continue;
        if (Math.abs(x) > 45 && R() < 0.6) continue;
        const sc = 0.75 + R() * 0.8;
        p.set(x, 0, z); q.setFromAxisAngle(up, R() * 6.28); s.set(sc, sc * (0.9 + R() * 0.4), sc);
        m4.compose(p, q, s);
        trunks.setMatrixAt(n, m4);
        col.setRGB(0.07 + R() * 0.04, 0.11 + R() * 0.05, 0.07 + R() * 0.03);
        cones.forEach((c) => { c.setMatrixAt(n, m4); c.setColorAt(n, col); });
        n++;
      }
      trunks.count = n; cones.forEach((c) => { c.count = n; c.instanceColor.needsUpdate = true; });
      scene.add(trunks); cones.forEach((c) => scene.add(c));

      // bushes along the road edges
      const bushGeo = new THREE.IcosahedronGeometry(0.9, 0);
      const bushes = new THREE.InstancedMesh(bushGeo, K.lam(0x1b2614), 260);
      for (let i = 0; i < 260; i++) {
        const side = R() < 0.5 ? -1 : 1;
        const z = -195 + R() * 400;
        const x = side * (4.2 + R() * 6) * (z < -140 ? 0.8 : 1);
        if (Math.hypot(x, z - (HOUSE_Z + 6)) < 20 || (x > 0 && Math.abs(z - 60) < 8)) { bushes.setMatrixAt(i, m4.makeScale(0, 0, 0)); continue; }
        const sc = 0.5 + R() * 0.9;
        p.set(x, 0.2, z); q.setFromAxisAngle(up, R() * 6); s.set(sc * 1.4, sc, sc * 1.2);
        bushes.setMatrixAt(i, m4.compose(p, q, s));
      }
      scene.add(bushes);

      [[-11, HOUSE_Z - 2], [10, HOUSE_Z - 7], [-8, HOUSE_Z + 16], [12, HOUSE_Z + 13], [-15, HOUSE_Z + 6]].forEach(([x, z]) => deadTree(scene, x, z, R));

      // fence posts + sign at the turn-off
      const post = K.lam(0x4a3c2e);
      for (let z = -145; z > -200; z -= 3.2) {
        [-2.9, 2.9].forEach((x) => {
          if (R() < 0.25) return;
          const pp = K.box(scene, 0.12, 1.1 + R() * 0.3, 0.12, post, x, 0.55, z);
          pp.rotation.z = (R() - 0.5) * 0.3;
        });
      }
      const signPost = K.box(scene, 0.1, 1.6, 0.1, post, 3.6, 0.8, -146);
      const sign = K.plane(scene, 1.2, 0.6, K.lam(0xffffff, { map: T.sign(['PRIVATE', 'KEEP OUT']) }), 3.6, 1.5, -145.94);
      sign.rotation.z = -0.06;
      signPost.rotation.z = 0.02;
      const mailbox = new THREE.Group(); mailbox.position.set(-3.4, 0, -143); scene.add(mailbox);
      K.box(mailbox, 0.08, 1.1, 0.08, post, 0, 0.55, 0);
      K.box(mailbox, 0.25, 0.25, 0.5, K.lam(0x3b4044), 0, 1.2, 0);
      mailbox.rotation.z = 0.18;

      const house = buildHouse(scene);

      // drifting ground mist
      const mists = [];
      for (let i = 0; i < 20; i++) {
        const onRoad = i < 8;
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.mist(), color: 0x8090a4, transparent: true, opacity: 0.22, depthWrite: false }));
        const sc = 9 + R() * 10;
        sp.scale.set(sc * 1.6, sc * 0.5, 1);
        sp.position.set(onRoad ? (R() - 0.5) * 16 : (R() - 0.5) * 50, 0.6 + R() * 0.8, onRoad ? -140 + R() * 220 : HOUSE_Z + 20 - R() * 30);
        sp.userData.speed = 0.2 + R() * 0.4;
        sp.userData.x0 = sp.position.x;
        sp.userData.ph = R() * 10;
        scene.add(sp);
        mists.push(sp);
      }

      const van = G.Van.create({ interior: true });
      van.group.userData.dynamic = true;
      scene.add(van.group);
      house.doorPivot.userData.dynamic = true;
      K.mergeStatic(scene);

      return {
        scene, van, house, mists,
        update(dt, t) {
          const f = K.flicker(t * 0.7, 3, true);
          house.winLight.intensity = 0.9 * f;
          house.winGlow.material.opacity = 0.5 * f;
          house.litMat.color.setRGB(f, f, f);
          mists.forEach((m) => { m.position.x = m.userData.x0 + Math.sin(t * 0.05 * m.userData.speed + m.userData.ph) * 4; });
        },
      };
    },
  };
})(window.Game);
