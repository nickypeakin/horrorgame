// The filthy upstairs bathroom: surgery set, then the first playable room.
// Room spans x -1.6..1.6, z -1.4..1.4, height 2.6. Tub along the left wall,
// door in the front wall (+Z), boarded window in the back wall (-Z).
(function (G) {
  const K = G.Kit, T = G.Tex, U = G.U;
  const X0 = -1.6, X1 = 1.6, Z0 = -1.4, Z1 = 1.4, H = 2.6;
  const TEX_W = 2.0;

  function stainTex() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), R = U.rng(404);
    for (let i = 0; i < 18; i++) {
      const px = 30 + R() * 68, py = 30 + R() * 68, r = 6 + R() * 26;
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(70,10,8,0.75)'); g.addColorStop(1, 'rgba(70,10,8,0)');
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    }
    return new THREE.CanvasTexture(c);
  }
  function viewTex() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const x = c.getContext('2d'), R = U.rng(405);
    const g = x.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#26365a'); g.addColorStop(1, '#0a1020');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    x.fillStyle = '#04060a';
    for (let i = 0; i < 9; i++) {
      const px = R() * 128, w = 14 + R() * 18, top = 20 + R() * 50;
      x.beginPath(); x.moveTo(px, top); x.lineTo(px - w, 128); x.lineTo(px + w, 128); x.closePath(); x.fill();
    }
    return new THREE.CanvasTexture(c);
  }

  G.Bathroom = {
    build() {
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x000000);
      scene.fog = new THREE.Fog(0x050404, 4, 12);
      const hemi = new THREE.HemisphereLight(0x3a4250, 0x14100c, 0.32);
      scene.add(hemi);

      const wallMat = K.lam(0xffffff, { map: T.bathWall(), bumpMap: T.bathWall(), bumpScale: 0.004 });
      // Wall rectangle with world-aligned UVs so tiles line up across pieces.
      function rect(face, a0, a1, y0, y1) {
        const w = a1 - a0, h = y1 - y0;
        const geo = new THREE.PlaneGeometry(w, h);
        const uv = geo.attributes.uv, pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const lx = pos.getX(i) + w / 2, ly = pos.getY(i) + h / 2;
          let u;
          if (face === 'back') u = a0 + lx;
          else if (face === 'front') u = -a1 + lx;
          else if (face === 'left') u = -a1 + lx;
          else u = a0 + lx;
          uv.setXY(i, u / TEX_W, (y0 + ly) / H);
        }
        const m = new THREE.Mesh(geo, wallMat);
        const ac = (a0 + a1) / 2, yc = (y0 + y1) / 2;
        if (face === 'back') { m.position.set(ac, yc, Z0); }
        if (face === 'front') { m.position.set(ac, yc, Z1); m.rotation.y = Math.PI; }
        if (face === 'left') { m.position.set(X0, yc, ac); m.rotation.y = Math.PI / 2; }
        if (face === 'right') { m.position.set(X1, yc, ac); m.rotation.y = -Math.PI / 2; }
        scene.add(m);
        return m;
      }
      // back wall with window hole x -0.55..0.15, y 1.5..2.1
      rect('back', X0, -0.55, 0, H); rect('back', 0.15, X1, 0, H);
      rect('back', -0.55, 0.15, 0, 1.5); rect('back', -0.55, 0.15, 2.1, H);
      // front wall with doorway x 0.2..1.0, y 0..2.05
      rect('front', X0, 0.2, 0, H); rect('front', 1.0, X1, 0, H); rect('front', 0.2, 1.0, 2.05, H);
      rect('left', Z0, Z1, 0, H); rect('right', Z0, Z1, 0, H);

      const bfl = T.variant(T.bathFloor(), 1.6, 1.4);
      const floor = K.plane(scene, X1 - X0, Z1 - Z0, K.phong(0xffffff, { map: bfl, bumpMap: bfl, bumpScale: 0.004, shininess: 40, specular: 0x262626 }), 0, 0, 0);
      floor.rotation.x = -Math.PI / 2;
      const bce = T.variant(T.ceiling(), 1.6, 1.4);
      const ceil = K.plane(scene, X1 - X0, Z1 - Z0, K.lam(0xffffff, { map: bce, bumpMap: bce, bumpScale: 0.002 }), 0, H, 0);
      ceil.rotation.x = Math.PI / 2;

      // trims
      const trimDark = K.lam(0x2b2a25), trimTile = K.lam(0x4f6458);
      K.boxMM(scene, X0, 0, Z0, X1, 0.09, Z0 + 0.02, trimDark);
      K.boxMM(scene, X1 - 0.02, 0, Z0, X1, 0.09, Z1, trimDark);
      K.boxMM(scene, X0, 1.28, Z0, X1, 1.33, Z0 + 0.02, trimTile);
      K.boxMM(scene, X1 - 0.02, 1.28, Z0, X1, 1.33, Z1, trimTile);
      K.boxMM(scene, X0, 1.28, Z0, X0 + 0.02, 1.33, Z1, trimTile);
      K.boxMM(scene, X0, 1.28, Z1 - 0.02, 0.2, 1.33, Z1, trimTile);
      K.boxMM(scene, 1.0, 1.28, Z1 - 0.02, X1, 1.33, Z1, trimTile);

      const enamel = K.phong(0xe0dccd, { map: T.enamel(), shininess: 40, specular: 0x444444 }); enamel.userData.env = 0.14;
      const glaze = K.phong(0xc4bea8, { map: T.crazingN(), shininess: 45, specular: 0x333333 }); glaze.userData.env = 0.12;
      const chrome = K.mats.chrome;
      const rustMetal = K.lam(0x6a5444, { map: T.metal() });
      const stainMat = new THREE.MeshLambertMaterial({ map: stainTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
      const decal = (w, h, x, y, z, rx, ry) => {
        const d = K.plane(scene, w, h, stainMat, x, y, z);
        d.rotation.set(rx || 0, ry || 0, 0);
        return d;
      };

      // ---- bathtub ----
      const tub = new THREE.Group(); scene.add(tub);
      const tubParts = [
        K.boxMM(tub, -0.95, 0, Z0, -0.85, 0.58, 0.5, enamel),
        K.boxMM(tub, X0, 0, Z0, -1.5, 0.58, 0.5, enamel),
        K.boxMM(tub, -1.5, 0, 0.4, -0.95, 0.58, 0.5, enamel),
        K.boxMM(tub, -1.5, 0, Z0, -0.95, 0.58, -1.3, enamel),
        K.boxMM(tub, -1.5, 0, -1.3, -0.95, 0.14, 0.4, enamel),
      ];
      decal(0.42, 0.9, -1.22, 0.142, -0.45, -Math.PI / 2, 0);
      decal(0.3, 0.3, -0.849, 0.3, -0.2, 0, Math.PI / 2);
      decal(0.5, 0.35, -0.6, 0.004, -0.1, -Math.PI / 2, 0);
      K.cyl(scene, 0.03, 0.03, 0.005, K.basic(0x080808), -1.22, 0.142, -1.17, 10);
      const spout = K.cyl(scene, 0.022, 0.025, 0.16, chrome, -1.22, 0.74, -1.32, 8); spout.rotation.x = Math.PI / 2;
      [-1.36, -1.08].forEach((x) => { K.cyl(scene, 0.03, 0.03, 0.05, chrome, x, 0.8, -1.38, 8).rotation.x = Math.PI / 2; K.rbox(scene, 0.08, 0.015, 0.015, chrome, x, 0.8, -1.35); });
      // shower curtain + rod
      const rod = K.cyl(scene, 0.012, 0.012, Z1 - 0.9 - Z0 + 0.5, chrome, -0.9, 2.02, (Z0 + 0.5) / 2, 8);
      rod.rotation.x = Math.PI / 2;
      const cgeo = new THREE.PlaneGeometry(0.7, 1.45, 14, 1);
      const cp = cgeo.attributes.position;
      for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.sin(cp.getX(i) * 22) * 0.04);
      cgeo.computeVertexNormals();
      const curtain = new THREE.Mesh(cgeo, K.lam(0xffffff, { map: T.curtain(), transparent: true, side: THREE.DoubleSide }));
      curtain.position.set(-0.92, 1.28, -1.0); curtain.rotation.y = Math.PI / 2; scene.add(curtain);
      const torn = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.7, 4, 1), curtain.material);
      torn.position.set(-0.92, 1.65, 0.2); torn.rotation.set(0.1, Math.PI / 2, 0.15); scene.add(torn);

      // ---- sink + mirror cabinet ----
      K.cyl(scene, 0.07, 0.11, 0.7, enamel, 1.42, 0.35, -0.35, 12);
      const basin = K.boxMM(scene, 1.16, 0.7, -0.62, X1, 0.86, -0.08, enamel);
      K.boxMM(scene, 1.21, 0.861, -0.57, 1.52, 0.862, -0.13, K.lam(0x4a4234));
      K.cyl(scene, 0.012, 0.012, 0.12, chrome, 1.55, 0.92, -0.35, 8);
      const sp2 = K.cyl(scene, 0.01, 0.012, 0.1, chrome, 1.5, 0.97, -0.35, 8); sp2.rotation.z = Math.PI / 2;
      K.cyl(scene, 0.018, 0.018, 0.4, rustMetal, 1.5, 0.45, -0.25, 6);
      const cabinet = K.boxMM(scene, 1.5, 1.1, -0.66, X1, 1.82, -0.04, G.Mat.painted('#5e5e54'));
      const mirror = K.plane(scene, 0.56, 0.66, K.phong(0xffffff, { map: T.mirror(), shininess: 120, specular: 0x777777 }), 1.498, 1.46, -0.35);
      mirror.rotation.y = -Math.PI / 2;

      // ---- toilet ----
      const toilet = new THREE.Group(); scene.add(toilet);
      K.boxMM(toilet, 0.74, 0.42, Z0, 1.16, 0.82, -1.2, enamel);
      K.boxMM(toilet, 0.72, 0.82, Z0, 1.18, 0.86, -1.18, enamel);
      const bowl = K.cyl(toilet, 0.19, 0.14, 0.4, enamel, 0.95, 0.2, -0.95, 14); bowl.scale.z = 1.3;
      const seat = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 8, 20), glaze);
      seat.rotation.x = Math.PI / 2; seat.scale.y = 1.28; seat.position.set(0.95, 0.41, -0.93); toilet.add(seat);
      K.cyl(toilet, 0.13, 0.13, 0.005, K.lam(0x3a2c15), 0.95, 0.36, -0.93, 12).scale.z = 1.25;
      const lid = K.rbox(toilet, 0.36, 0.42, 0.03, glaze, 0.95, 0.63, -1.17);
      lid.rotation.x = -0.12;

      // ---- radiator under the window ----
      for (let i = 0; i < 11; i++) K.boxMM(scene, -0.58 + i * 0.075, 0.1, -1.38, -0.53 + i * 0.075, 0.72, -1.3, rustMetal);
      K.boxMM(scene, -0.6, 0.06, -1.36, 0.22, 0.1, -1.32, rustMetal);

      // ---- boarded window ----
      const view = K.plane(scene, 0.8, 0.7, K.basic(0xffffff, { map: viewTex() }), -0.2, 1.8, Z0 - 0.12);
      K.boxMM(scene, -0.6, 1.45, Z0, 0.2, 1.5, Z0 + 0.08, trimDark);
      K.boxMM(scene, -0.6, 2.1, Z0, 0.2, 2.15, Z0 + 0.04, trimDark);
      K.boxMM(scene, -0.6, 1.5, Z0 - 0.12, -0.55, 2.1, Z0 + 0.02, trimDark);
      K.boxMM(scene, 0.15, 1.5, Z0 - 0.12, 0.2, 2.1, Z0 + 0.02, trimDark);
      const boardMat = K.lam(0x8a7458, { map: T.planks() });
      const boards = [];
      [1.57, 1.72, 1.86, 2.03].forEach((y, i) => {
        const b = K.rbox(scene, 0.92, 0.12, 0.03, boardMat, -0.2, y, Z0 + 0.06);
        b.rotation.z = (i % 2 ? -1 : 1) * 0.03;
        boards.push(b);
      });
      const moon = new THREE.SpotLight(0x7d93cc, 0.6, 7, 0.55, 0.7, 1.2);
      moon.position.set(-0.3, 2.3, Z0 - 1.6);
      moon.target.position.set(0.4, 0, 0.6);
      scene.add(moon); scene.add(moon.target);
      const shaftMat = new THREE.MeshBasicMaterial({ color: 0x8aa0d8, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
      [1.645, 1.79, 1.945].forEach((y) => {
        const s = K.plane(scene, 0.85, 2.2, shaftMat, -0.12, y - 0.55, Z0 + 0.95);
        s.rotation.x = -1.05;
        s.scale.y = 1;
      });

      // ---- door (locked) ----
      const doorPivot = new THREE.Group();
      doorPivot.position.set(1.0, 0, Z1 - 0.03);
      scene.add(doorPivot);
      const doorMat = K.lam(0x7a6450, { map: T.wood(), bumpMap: T.wood(), bumpScale: 0.004 });
      const door = K.rbox(doorPivot, 0.8, 2.03, 0.045, doorMat, -0.4, 1.015, 0);
      const knob = K.sphere(doorPivot, 0.03, K.phong(0x8a7a4a, { shininess: 70 }), -0.72, 0.95, -0.05, 10, 8);
      K.rbox(doorPivot, 0.05, 0.14, 0.01, K.phong(0x6a5a3a), -0.72, 0.92, -0.027);
      K.rbox(doorPivot, 0.008, 0.02, 0.012, K.basic(0x000000), -0.72, 0.88, -0.032);
      K.boxMM(scene, 0.12, 0, Z1 - 0.06, 0.2, 2.13, Z1, trimDark);
      K.boxMM(scene, 1.0, 0, Z1 - 0.06, 1.08, 2.13, Z1, trimDark);
      K.boxMM(scene, 0.12, 2.05, Z1 - 0.06, 1.08, 2.13, Z1, trimDark);
      const doorBlack = K.plane(scene, 0.8, 2.05, K.basic(0x020202), 0.6, 1.02, Z1 + 0.15);
      doorBlack.rotation.y = Math.PI;
      const underDoor = K.plane(scene, 0.78, 0.012, K.basic(0x9a6a3a), 0.6, 0.006, Z1 - 0.005);
      underDoor.rotation.y = Math.PI;
      const underGlow = K.glow(scene, 0xa06a30, 0.5, 0.6, 0.02, Z1 - 0.05, 0.25);
      underGlow.scale.set(1.0, 0.12, 1);

      // ---- clutter ----
      const tp = K.cyl(scene, 0.055, 0.055, 0.1, K.lam(0xcfc9b8), 1.25, 0.05, 0.4, 10); tp.rotation.z = Math.PI / 2; tp.rotation.y = 0.7;
      const bucket = K.cyl(scene, 0.13, 0.11, 0.28, K.lam(0x5a6b72), 0.45, 0.14, -1.15, 12);
      bucket.rotation.z = 0.02;
      K.cyl(scene, 0.12, 0.12, 0.005, K.lam(0x2a2215), 0.45, 0.26, -1.15, 12);
      for (let i = 0; i < 6; i++) {
        const f = K.rbox(scene, 0.06 + Math.random() * 0.05, 0.008, 0.05, K.lam(0xbfbfae), 0.2 + Math.random() * 0.9, 0.004, 0.6 + Math.random() * 0.6);
        f.rotation.y = Math.random() * 3;
      }
      // towel rail + grimy towel
      K.cyl(scene, 0.01, 0.01, 0.6, chrome, 1.58, 1.15, 0.65, 6).rotation.x = Math.PI / 2;
      const towel = K.rbox(scene, 0.02, 0.55, 0.42, K.lam(0x6c7a6e, { map: T.cloth('#9a9480', 13) }), 1.575, 0.9, 0.65);
      towel.rotation.x = 0.03;
      decal(0.25, 0.25, 0.7, 0.004, 0.95, -Math.PI / 2, 0);

      // ---- hanging bulb ----
      const bulbRig = new THREE.Group(); bulbRig.position.set(0.15, H, 0.1); scene.add(bulbRig);
      K.cyl(bulbRig, 0.004, 0.004, 0.32, K.mats.black, 0, -0.16, 0, 4);
      K.cyl(bulbRig, 0.018, 0.02, 0.05, K.mats.darkMetal, 0, -0.33, 0, 8);
      const bulbMat = K.basic(0xffe2a8);
      const bulbMesh = K.sphere(bulbRig, 0.034, bulbMat, 0, -0.38, 0, 10, 8);
      const bulbGlow = K.glow(bulbRig, 0xffc880, 0.7, 0, -0.38, 0, 0.8);
      const bulb = new THREE.PointLight(0xffd29a, 1.25, 7.5, 1.6);
      bulb.position.set(0, -0.42, 0);
      bulbRig.add(bulb);

      // ---- surgery equipment ----
      const surgery = new THREE.Group(); scene.add(surgery);
      // work lamp on a tripod, aimed at the tub
      const lampStand = new THREE.Group(); lampStand.position.set(-0.45, 0, -1.05); surgery.add(lampStand);
      for (let i = 0; i < 3; i++) {
        const leg = K.cyl(null, 0.01, 0.01, 0.75, K.mats.darkMetal, 0, 0, 0, 5);
        const piv = new THREE.Group(); piv.rotation.y = (i / 3) * Math.PI * 2; lampStand.add(piv);
        leg.position.set(0, 0.33, 0.14); leg.rotation.x = 0.4; piv.add(leg);
      }
      K.cyl(lampStand, 0.014, 0.014, 1.5, K.mats.darkMetal, 0, 1.15, 0, 6);
      const lampHead = new THREE.Group(); lampHead.position.set(0, 1.9, 0); lampStand.add(lampHead);
      const tubCenter = new THREE.Vector3(-1.22, 0.45, -0.25);
      lampHead.lookAt(tubCenter);
      const lh = K.cyl(lampHead, 0.1, 0.13, 0.16, K.lam(0x2a2a2a), 0, 0, 0, 14); lh.rotation.x = Math.PI / 2;
      const lens = K.cyl(lampHead, 0.11, 0.11, 0.005, K.basic(0xfff8e8), 0, 0, 0.082, 14); lens.rotation.x = Math.PI / 2;
      const lampGlow = K.glow(lampHead, 0xfff2d8, 1.4, 0, 0, 0.12, 1);
      const work = new THREE.SpotLight(0xfff4e2, 2.6, 8, 0.95, 0.65, 1.1);
      work.position.set(-0.45, 1.9, -1.05);
      work.target.position.copy(tubCenter);
      scene.add(work); scene.add(work.target);

      // instrument tray
      const tray = new THREE.Group(); tray.position.set(-0.55, 0, -0.55); scene.add(tray);
      K.cyl(tray, 0.012, 0.012, 0.9, chrome, 0, 0.45, 0, 6);
      K.cyl(tray, 0.15, 0.17, 0.03, K.mats.darkMetal, 0, 0.015, 0, 10);
      K.boxMM(tray, -0.22, 0.9, -0.16, 0.22, 0.92, 0.16, chrome);
      const trayItems = new THREE.Group(); tray.add(trayItems);
      const steel = K.phong(0xc8ccd0, { shininess: 100, specular: 0xffffff }); steel.userData.env = 0.35;
      [[-0.12, -0.05, 0.3], [-0.05, 0.06, -0.2], [0.04, -0.02, 0.1]].forEach(([x, z, r]) => {
        const it = K.rbox(trayItems, 0.16, 0.006, 0.012, steel, x, 0.925, z); it.rotation.y = r;
      });
      const syr = K.cyl(trayItems, 0.008, 0.008, 0.1, K.phong(0xe0e6ea, { transparent: true, opacity: 0.6 }), 0.12, 0.93, 0.06, 6);
      syr.rotation.z = Math.PI / 2;
      const gauzeMat = K.lam(0xd8d0c0, { map: T.apron() });
      [[0.1, -0.08], [0.15, 0.0]].forEach(([x, z]) => K.rbox(tray, 0.07, 0.02, 0.06, gauzeMat, x, 0.93, z));
      const scalpel = K.rbox(surgery, 0.11, 0.004, 0.012, steel, 0, 0, 0);
      scalpel.visible = false;

      // heart monitor on a cart
      const cart = new THREE.Group(); cart.position.set(-0.5, 0, 0.95); surgery.add(cart);
      K.boxMM(cart, -0.18, 0.05, -0.15, 0.18, 0.75, 0.15, K.lam(0x5c6066));
      K.boxMM(cart, -0.2, 0.75, -0.17, 0.2, 0.78, 0.17, K.lam(0x3a3d42));
      [[-0.15, -0.12], [0.15, -0.12], [-0.15, 0.12], [0.15, 0.12]].forEach(([x, z]) => K.sphere(cart, 0.03, K.mats.rubber, x, 0.03, z, 6, 4));
      const monCanvas = document.createElement('canvas'); monCanvas.width = 256; monCanvas.height = 160;
      const monTex = new THREE.CanvasTexture(monCanvas);
      const monitor = new THREE.Group(); monitor.position.set(0, 0.92, 0); monitor.rotation.y = -Math.PI / 2 - 0.35; cart.add(monitor);
      K.rbox(monitor, 0.34, 0.26, 0.18, K.lam(0xa9aca6), 0, 0, 0);
      K.plane(monitor, 0.28, 0.19, K.basic(0xffffff, { map: monTex }), 0, 0.01, -0.091).rotation.y = Math.PI;
      const monGlow = K.glow(monitor, 0x40ff90, 0.6, 0, 0, -0.12, 0.25);

      // organ cooler
      const cooler = new THREE.Group(); cooler.position.set(-0.4, 0, -1.0); surgery.add(cooler);
      K.boxMM(cooler, -0.24, 0, -0.16, 0.24, 0.3, 0.16, K.lam(0xa3161b));
      const coolerLid = new THREE.Group(); coolerLid.position.set(0, 0.3, 0.16); cooler.add(coolerLid);
      K.boxMM(coolerLid, -0.25, 0, -0.33, 0.25, 0.06, 0.0, K.lam(0xe8e4d8));
      const lbl = K.plane(cooler, 0.4, 0.2, K.lam(0xffffff, { map: T.organLabel() }), 0, 0.15, -0.162);
      lbl.rotation.y = Math.PI;
      K.boxMM(cooler, -0.08, 0.36, -0.03, 0.08, 0.38, 0.03, K.lam(0x222222));

      // ---- things you can pick up (they glint so you can spot them) ----
      const pickups = [];
      function pickup(id, label, x, z, build) {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        scene.add(g);
        build(g);
        const glint = K.glow(g, 0xfff2d0, 0.16, 0, 0.03, 0, 0);
        const hit = K.rbox(g, 0.34, 0.14, 0.34, K.basic(0xffffff), 0, 0.05, 0);
        hit.visible = false;
        const it = { name: id, label, pickup: id, meshes: [hit], group: g, glint, taken: false };
        pickups.push(it);
        return it;
      }
      const dull = K.phong(0x9aa0a4, { shininess: 60, specular: 0x888888 });
      pickup('fork', 'Bent Fork', 0.52, -0.55, (g) => {
        g.rotation.y = 0.9;
        K.rbox(g, 0.014, 0.004, 0.12, dull, 0, 0.003, 0.05);
        K.rbox(g, 0.03, 0.004, 0.03, dull, 0, 0.003, -0.025);
        [-0.011, -0.004, 0.004, 0.011].forEach((x, i) => {
          const t = K.rbox(g, 0.0035, 0.004, 0.045, dull, x, 0.004, -0.06);
          t.rotation.y = i === 1 ? 0.3 : i === 3 ? -0.2 : 0;
        });
      });
      pickup('scrap', 'Scrap Metal', -0.12, -1.1, (g) => {
        g.rotation.y = -0.25;
        const rust = K.lam(0x7a5a46, { map: T.metal() });
        K.rbox(g, 0.2, 0.004, 0.035, rust, 0, 0.003, 0);
        const bent = K.rbox(g, 0.07, 0.004, 0.032, rust, 0.125, 0.012, 0.004);
        bent.rotation.z = 0.25;
      });

      // ---- interaction targets ----
      const interactables = [
        { name: 'door', meshes: [door, knob], label: 'Door' },
        { name: 'window', meshes: boards, label: 'Boarded window' },
        { name: 'mirror', meshes: [mirror], label: 'Mirror' },
        { name: 'cabinet', meshes: [cabinet], label: 'Medicine cabinet' },
        { name: 'sink', meshes: [basin], label: 'Sink' },
        { name: 'toilet', meshes: [bowl, seat, lid], label: 'Toilet' },
        { name: 'tub', meshes: tubParts, label: 'Bathtub' },
        { name: 'tray', meshes: tray.children.slice(), label: 'Instrument tray' },
        { name: 'bucket', meshes: [bucket], label: 'Bucket' },
      ];

      const colliders = [
        [X0, Z0, -0.85, 0.5],
        [0.7, Z0, 1.2, -0.72],
        [1.14, -0.66, X1, -0.06],
        [-0.62, Z0, 0.24, -1.28],
        [-0.7, -0.7, -0.4, -0.4],
        [0.32, -1.29, 0.58, -1.01],
      ];

      const iv = G.IVStand.create();
      scene.add(iv.group);
      scene.add(iv.tube.mesh);
      interactables.push({ name: 'iv', meshes: [iv.bag, iv.fluid, iv.label], label: 'IV bag' });
      pickups.forEach((p) => interactables.push(p));

      const B = {
        scene, iv, colliders, interactables,
        bounds: { x0: X0, x1: X1, z0: Z0, z1: Z1 },
        props: { tray, trayItems, cooler, coolerLid, monitor, cart, lampStand, scalpel, doorPivot, surgery, tubCenter, doorBlack, underDoor, underGlow },
        doorMeshes: [door, knob],
        lights: { bulb, work, moon, hemi }, pickups,
        take(it) { it.taken = true; it.group.visible = false; },
        resetPickups() { pickups.forEach((p) => { p.taken = false; p.group.visible = true; }); },
        mode: 'surgery', bulbPower: 1, workPower: 1, heartBpm: 80, ecgX: 0, ecgPhase: 0,
        setMode(mode) {
          B.mode = mode;
          const s = mode === 'surgery';
          surgery.visible = s;
          // lights stay in the scene (stable shader count); only their power changes
          B.workPower = s ? 1 : 0;
          B.bulbPower = s ? 0 : 1;
          work.visible = s;
          trayItems.visible = s;
        },
        drawMonitor(dt) {
          const x = monCanvas.getContext('2d');
          if (!B._monInit) { x.fillStyle = '#020a05'; x.fillRect(0, 0, 256, 160); B._monInit = true; }
          const speed = 90;
          const steps = Math.max(1, Math.round(dt * speed));
          for (let k = 0; k < steps; k++) {
            const px = Math.floor(B.ecgX) % 256;
            x.fillStyle = '#020a05'; x.fillRect(px, 0, 6, 160);
            B.ecgPhase += (B.heartBpm / 60) / speed;
            const ph = B.ecgPhase % 1;
            let y = 0;
            if (B.heartBpm > 5) {
              if (ph < 0.06) y = Math.sin(ph / 0.06 * Math.PI) * 6;
              else if (ph > 0.12 && ph < 0.14) y = -10;
              else if (ph >= 0.14 && ph < 0.17) y = 48;
              else if (ph >= 0.17 && ph < 0.2) y = -16;
              else if (ph > 0.32 && ph < 0.42) y = Math.sin((ph - 0.32) / 0.1 * Math.PI) * 9;
            }
            x.fillStyle = '#4dff8a';
            x.fillRect(px, 90 - y, 2, 2);
            if (B._lastY != null) {
              const y0 = Math.min(90 - y, B._lastY), y1 = Math.max(90 - y, B._lastY);
              x.fillRect(px, y0, 2, y1 - y0 + 2);
            }
            B._lastY = 90 - y;
            B.ecgX += 1;
          }
          x.fillStyle = '#4dff8a'; x.font = 'bold 22px monospace';
          x.clearRect(190, 6, 64, 28); x.fillStyle = '#020a05'; x.fillRect(190, 6, 64, 28);
          x.fillStyle = '#4dff8a'; x.fillText(String(Math.round(B.heartBpm)), 196, 28);
          monTex.needsUpdate = true;
        },
        update(dt, t) {
          const f = B.mode === 'surgery' ? 1 : K.flicker(t, 7);
          const bp = B.bulbPower * f;
          bulb.intensity = (B.mode === 'surgery' ? 1.25 : 0.9) * bp;
          bulbMat.color.setRGB(0.15 + 0.85 * bp, 0.12 + 0.76 * bp, 0.1 + 0.56 * bp);
          bulbGlow.material.opacity = 0.8 * bp;
          bulbRig.rotation.z = Math.sin(t * 0.8) * 0.03;
          bulbRig.rotation.x = Math.sin(t * 0.63) * 0.02;
          work.intensity = 2.8 * B.workPower;
          hemi.intensity = B.mode === 'surgery' ? 0.32 + 0.25 * B.workPower : 0.14; // (this also lights the house)
          lampGlow.material.opacity = B.workPower;
          lens.material.color.setScalar(0.2 + 0.8 * B.workPower);
          if (surgery.visible) B.drawMonitor(dt);
          pickups.forEach((p, i) => { p.glint.material.opacity = Math.pow(Math.max(0, Math.sin(t * 1.7 + i * 2.1)), 12) * 0.9; });
          monGlow.material.opacity = 0.25;
          iv.tick(dt, t);
        },
      };
      B.setMode('surgery');
      return B;
    },
  };
})(window.Game);
