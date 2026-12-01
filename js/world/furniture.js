// Furniture for the house. Every builder puts a piece at (x, y, z) turned by ry,
// with its back toward local -z and its front facing local +z.
// Drawers and doors register themselves with the level (L) so they can be opened.
(function (G) {
  const K = G.Kit, T = G.Tex, U = G.U;
  const F = {};
  let M = null;
  function mats() {
    if (M) return M;
    const GM = G.Mat;
    const brick = K.lam(0xb08070, { map: T.brick(), bumpMap: T.brick(), bumpScale: 0.005 }); brick.userData.tile = 1.0;
    M = {
      // real wood grain, old paint, fabrics, metal (see textures3.js); each knows its real size
      walnut: GM.wood('walnut'), oak: GM.wood('oak'), pine: GM.wood('pine'), paint: GM.painted('#d6d0bc'),
      green: GM.painted('#5d6e52'), inner: GM.wood('dark'),
      beige: GM.fabric('tweed'), red: GM.fabric('velvet'),
      floral: K.lam(0xffffff, { map: T.variant(T.wallpaper('rose'), 0.8, 0.8) }), olive: GM.fabric('corduroy'),
      mattress: GM.ticking(), sheet: GM.fabric('linen'), blanket: GM.knit('#7a5068'),
      steel: GM.steel(), dark: GM.steel('dark'), chrome: K.mats.chrome,
      rust: GM.rust(), black: K.lam(0x141414), brass: K.phong(0xb08a3a, { map: T.tarnishN(), shininess: 90, specular: 0x886633 }),
      porcelain: K.phong(0xdcd8cc, { map: T.crazingN(), shininess: 50 }), brick, glass: K.mats.glass,
      bag: K.phong(0x161616, { shininess: 70, specular: 0x3a3a3a, bumpMap: T.wrinkle(), bumpScale: 0.012 }),
      box: K.lam(0xffffff, { map: T.cardboard() }), linen: GM.fabric('linen'),
      paper: K.lam(0xd8cfb4), ash: K.lam(0x2a2826), white: K.lam(0xe8e6e0),
      books: [0, 1, 2, 3, 4, 5].map(() => GM.spines()),
      cream: K.lam(0xd8ccb0), toy: ['#b04040', '#4060a0', '#d0a030', '#40904a'].map((c) => GM.painted(c)),
      leather: GM.fabric('leather'),
    };
    M.brass.userData.env = 0.22; M.porcelain.userData.env = 0.15;
    return M;
  }
  F.mats = mats;
  function grp(parent, x, y, z, ry) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry || 0; parent.add(g); return g; }
  F.grp = grp;

  // ---------- parts ----------
  // A drawer that slides toward local +z. Returns { g, it } (put pickups in g).
  F.drawer = function (L, parent, x, y, z, w, h, d, mat, o) {
    o = o || {};
    const m = mats();
    const g = grp(parent, x, y, z); g.userData.dynamic = true;
    const front = K.rbox(g, w, h, 0.022, mat, 0, 0, d / 2);
    K.rbox(g, w - 0.04, 0.012, d - 0.03, m.inner, 0, -h / 2 + 0.02, 0);
    K.rbox(g, 0.012, h * 0.65, d - 0.03, m.inner, -w / 2 + 0.03, -h * 0.12, 0);
    K.rbox(g, 0.012, h * 0.65, d - 0.03, m.inner, w / 2 - 0.03, -h * 0.12, 0);
    K.rbox(g, w - 0.04, h * 0.65, 0.012, m.inner, 0, -h * 0.12, -d / 2 + 0.02);
    K.sphere(g, 0.013, m.brass, 0, 0, d / 2 + 0.018, 8, 6);
    if (o.locked) K.rbox(g, 0.02, 0.026, 0.004, m.brass, 0, h * 0.25, d / 2 + 0.013);
    const hit = K.box(g, w, h + 0.1, 0.12, K.basic(0xffffff), 0, 0.03, d / 2 + 0.05);
    hit.visible = false;
    front.userData.keep = true; hit.userData.keep = true;
    K.mergeStatic(g); // the drawer's insides become one mesh (fewer draw calls)
    const it = L.drawer({ group: g, meshes: [front, hit], dir: { x: 0, z: 1 }, dist: d * 0.72, label: o.label || 'Drawer', locked: o.locked, lockText: o.lockText });
    return { g, it, floorY: -h / 2 + 0.028 };
  };
  // A door on a hinge at local x = -w/2 (or +w/2 if right). Opens outward.
  F.hingedDoor = function (L, parent, x, y, z, w, h, mat, o) {
    o = o || {};
    const m = mats();
    const right = !!o.right;
    const piv = grp(parent, x + (right ? w / 2 : -w / 2), y, z); piv.userData.dynamic = true;
    const panel = K.rbox(piv, w, h, 0.022, mat, right ? -w / 2 : w / 2, 0, 0);
    K.sphere(piv, 0.012, m.brass, right ? -w + 0.05 : w - 0.05, 0, 0.02, 8, 6);
    const it = L.hinge({ pivot: piv, meshes: [panel], angle: right ? 1.9 : -1.9, label: o.label || 'Cabinet', locked: o.locked, lockText: o.lockText, anchor: panel });
    return { piv, panel, it };
  };

  // ---------- bedroom ----------
  F.bed = function (L, parent, x, y, z, ry, o) {
    o = o || {};
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    const W = o.w || 1.5, Ln = o.l || 2.0;
    [[-W / 2, -Ln / 2, 1.1], [W / 2, -Ln / 2, 1.1], [-W / 2, Ln / 2, 0.7], [W / 2, Ln / 2, 0.7]].forEach(([px, pz, h]) => {
      K.cyl(g, 0.04, 0.045, h, m.walnut, px, h / 2, pz, 8);
      K.sphere(g, 0.05, m.walnut, px, h + 0.02, pz, 8, 6);
    });
    K.rbox(g, W, 0.5, 0.05, m.walnut, 0, 0.75, -Ln / 2);
    K.rbox(g, W, 0.25, 0.05, m.walnut, 0, 0.5, Ln / 2);
    K.rbox(g, W, 0.12, Ln, m.walnut, 0, 0.3, 0);
    const mat = K.rbox(g, W - 0.08, 0.2, Ln - 0.1, m.mattress, 0, 0.46, 0);
    mat.scale.y = 1;
    const pil = K.sphere(g, 0.2, m.sheet, 0, 0.6, -Ln / 2 + 0.25, 10, 6); pil.scale.set(2.4, 0.45, 1.1);
    if (!o.noBlanket) {
      const bl = K.rbox(g, W - 0.02, 0.05, Ln * 0.55, o.blanket || m.blanket, 0, 0.58, Ln * 0.2);
      bl.rotation.x = 0.02;
      K.rbox(g, W + 0.02, 0.35, 0.03, o.blanket || m.blanket, 0, 0.42, Ln / 2 - 0.03);
    }
    L.solid(g, 0.02);
    return g;
  };
  F.nightstand = function (L, parent, x, y, z, ry, o) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    K.rbox(g, 0.48, 0.6, 0.4, m.walnut, 0, 0.3, 0);
    K.rbox(g, 0.52, 0.03, 0.44, m.walnut, 0, 0.615, 0);
    const d = F.drawer(L, g, 0, 0.47, 0.02, 0.42, 0.14, 0.38, m.oak, o);
    L.solid(g, 0.02);
    return { g, drawer: d };
  };
  F.dresser = function (L, parent, x, y, z, ry, o) {
    o = o || {};
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    const W = o.w || 1.2, rows = o.rows || 3;
    K.rbox(g, W, 0.9, 0.48, m.walnut, 0, 0.45, 0);
    K.rbox(g, W + 0.06, 0.04, 0.52, m.walnut, 0, 0.92, 0);
    const drawers = [];
    for (let r = 0; r < rows; r++) {
      const cols = r === 0 && W > 1 ? 2 : 1;
      for (let c = 0; c < cols; c++) {
        const dw = (W - 0.08) / cols;
        drawers.push(F.drawer(L, g, -W / 2 + 0.04 + dw / 2 + c * dw, 0.78 - r * 0.25, 0.02, dw - 0.03, 0.2, 0.44, m.oak, (o.locks && o.locks[drawers.length]) || {}));
      }
    }
    if (o.mirror) {
      K.rbox(g, W * 0.7, 0.8, 0.04, m.walnut, 0, 1.4, -0.2);
      K.plane(g, W * 0.62, 0.7, K.phong(0xffffff, { map: T.mirror(), shininess: 120 }), 0, 1.4, -0.177);
    }
    L.solid(g, 0.02);
    return { g, drawers };
  };
  // A wardrobe you can hide in
  F.wardrobe = function (L, parent, x, y, z, ry, o) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    K.rbox(g, 1.1, 0.05, 0.6, m.walnut, 0, 2.05, 0);
    K.rbox(g, 1.1, 2.0, 0.04, m.walnut, 0, 1.03, -0.28);
    K.rbox(g, 0.04, 2.0, 0.6, m.walnut, -0.53, 1.03, 0); K.rbox(g, 0.04, 2.0, 0.6, m.walnut, 0.53, 1.03, 0);
    K.rbox(g, 1.1, 0.06, 0.6, m.walnut, 0, 0.06, 0);
    K.cyl(g, 0.012, 0.012, 1.0, m.chrome, 0, 1.75, -0.05, 6).rotation.z = Math.PI / 2;
    [-0.3, 0.05, 0.3].forEach((px, i) => K.rbox(g, 0.02, 0.8, 0.4, m.books[i], px, 1.3, -0.05)); // hanging coats
    const l = { panel: K.rbox(g, 0.52, 1.9, 0.022, m.walnut, -0.27, 1.05, 0.3) };
    const r = { panel: K.rbox(g, 0.52, 1.9, 0.022, m.walnut, 0.27, 1.05, 0.3) };
    [-0.05, 0.05].forEach((px) => K.sphere(g, 0.014, m.brass, px, 1.05, 0.32, 8, 6));
    L.solid(g, 0.02, true);
    // hiding spot: stand inside, peek out between the doors
    g.updateMatrixWorld(true);
    const eye = new THREE.Vector3(0, 1.55, 0.05).applyMatrix4(g.matrixWorld);
    const out = new THREE.Vector3(0, 0, 1.1).applyMatrix4(g.matrixWorld);
    const hide = L.add({ kind: 'hide', label: 'Hide in the wardrobe', meshes: [l.panel, r.panel], anchor: l.panel, eye, out, yaw: ry });
    return { g, hide };
  };

  // ---------- living / dining ----------
  F.armchair = function (L, parent, x, y, z, ry, o) {
    o = o || {};
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    const fab = o.mat || m.beige;
    const seat = K.sphere(g, 0.4, fab, 0, 0.38, 0.05, 14, 8); seat.scale.set(1.0, 0.32, 1.0);
    const back = K.sphere(g, 0.4, fab, 0, 0.78, -0.3, 14, 8); back.scale.set(1.0, 0.95, 0.32);
    [-1, 1].forEach((s) => { const a = K.sphere(g, 0.16, fab, s * 0.4, 0.55, 0.0, 10, 8); a.scale.set(0.8, 1.0, 2.6); });
    K.rbox(g, 0.86, 0.26, 0.76, fab, 0, 0.16, 0);
    [[-0.36, 0.3], [0.36, 0.3], [-0.36, -0.32], [0.36, -0.32]].forEach(([px, pz]) => K.cyl(g, 0.025, 0.02, 0.08, m.walnut, px, 0.04, pz, 6));
    if (o.solid !== false) L.solid(g, 0.0);
    return g;
  };
  F.sofa = function (L, parent, x, y, z, ry, o) {
    o = o || {};
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    const fab = o.mat || m.floral, W = o.w || 1.9;
    K.rbox(g, W, 0.3, 0.85, fab, 0, 0.2, 0);
    for (let i = 0; i < 3; i++) { const c = K.sphere(g, 0.32, fab, -W / 3 + (i * W) / 3, 0.42, 0.05, 12, 6); c.scale.set(0.95, 0.32, 1.15); }
    const b = K.rbox(g, W, 0.55, 0.22, fab, 0, 0.62, -0.32);
    b.scale.y = 1;
    [-1, 1].forEach((s) => { const a = K.sphere(g, 0.17, fab, s * (W / 2 - 0.05), 0.5, 0, 10, 8); a.scale.set(0.75, 1.0, 2.5); });
    L.solid(g, 0.0);
    return g;
  };
  F.table = function (L, parent, x, y, z, ry, o) {
    o = o || {};
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    const W = o.w || 1.2, D = o.d || 0.8, H = o.h || 0.76, mat = o.mat || m.walnut;
    K.rbox(g, W, 0.05, D, mat, 0, H, 0);
    K.rbox(g, W - 0.1, 0.1, D - 0.1, mat, 0, H - 0.07, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => K.cyl(g, 0.035, 0.028, H - 0.02, mat, sx * (W / 2 - 0.07), (H - 0.02) / 2, sz * (D / 2 - 0.07), 8));
    if (o.cloth) { const c = K.rbox(g, W + 0.12, 0.012, D + 0.12, o.cloth, 0, H + 0.03, 0); c.scale.y = 1; K.rbox(g, W + 0.12, 0.18, 0.01, o.cloth, 0, H - 0.06, D / 2 + 0.06); K.rbox(g, W + 0.12, 0.18, 0.01, o.cloth, 0, H - 0.06, -D / 2 - 0.06); }
    if (o.solid !== false) L.solid(g, 0.02);
    return g;
  };
  F.chair = function (L, parent, x, y, z, ry, o) {
    o = o || {};
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    const mat = o.mat || m.walnut;
    K.rbox(g, 0.44, 0.05, 0.42, mat, 0, 0.46, 0);
    K.rbox(g, 0.4, 0.03, 0.38, o.seat || m.red, 0, 0.495, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => K.rbox(g, 0.04, 0.46, 0.04, mat, sx * 0.19, 0.23, sz * 0.18));
    [-1, 1].forEach((sx) => K.rbox(g, 0.04, 0.55, 0.04, mat, sx * 0.19, 0.75, -0.19));
    K.rbox(g, 0.42, 0.18, 0.03, mat, 0, 0.92, -0.19);
    if (o.tipped) g.rotation.z = 1.45, g.position.y += 0.2;
    if (o.solid !== false) L.solid(g, 0.0);
    return g;
  };
  F.fireplace = function (L, parent, x, y, z, ry) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    K.rbox(g, 1.5, 1.2, 0.4, m.brick, 0, 0.6, 0);
    K.rbox(g, 0.7, 0.6, 0.06, m.black, 0, 0.36, 0.18);
    K.rbox(g, 0.66, 0.05, 0.25, m.ash, 0, 0.08, 0.05);
    [-0.82, 0.82].forEach((px) => { K.rbox(g, 0.2, 1.25, 0.5, m.paint, px, 0.62, 0.05); K.rbox(g, 0.24, 0.1, 0.54, m.paint, px, 0.05, 0.05); });
    K.rbox(g, 2.0, 0.08, 0.6, m.paint, 0, 1.28, 0.08);
    K.rbox(g, 1.84, 0.12, 0.52, m.paint, 0, 1.2, 0.06);
    const glow = K.glow(g, 0xff6020, 0.5, 0, 0.12, 0.12, 0.4);
    for (let i = 0; i < 3; i++) { const lg = K.cyl(g, 0.04, 0.04, 0.45, K.lam(0x2a1a10), -0.1 + i * 0.1, 0.13, 0.05 + i * 0.03, 6); lg.rotation.z = Math.PI / 2; lg.rotation.y = 0.3 * i; }
    L.solid(g, 0.02);
    return { g, glow };
  };
  F.clock = function (L, parent, x, y, z, ry) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    K.rbox(g, 0.5, 0.25, 0.32, m.walnut, 0, 0.12, 0);
    K.rbox(g, 0.4, 1.3, 0.26, m.walnut, 0, 0.9, 0);
    K.rbox(g, 0.48, 0.45, 0.3, m.walnut, 0, 1.78, 0);
    const face = K.cyl(g, 0.16, 0.16, 0.01, K.lam(0xe0d8c0), 0, 1.78, 0.155, 20); face.rotation.x = Math.PI / 2;
    const hands = grp(g, 0, 1.78, 0.163);
    K.rbox(hands, 0.01, 0.12, 0.004, m.black, 0, 0.05, 0).rotation.z = 0.6;
    K.rbox(hands, 0.01, 0.09, 0.004, m.black, 0, 0.035, 0).rotation.z = -1.9;
    K.plane(g, 0.24, 0.8, K.phong(0x1a1a14, { shininess: 100, specular: 0x444444 }), 0, 0.95, 0.132);
    const pend = grp(g, 0, 1.4, 0.12); pend.userData.dynamic = true;
    K.rbox(pend, 0.012, 0.5, 0.01, m.brass, 0, -0.25, 0);
    K.cyl(pend, 0.06, 0.06, 0.012, m.brass, 0, -0.52, 0, 14).rotation.x = Math.PI / 2;
    L.solid(g, 0.02);
    return { g, pend };
  };
  F.rockingChair = function (L, parent, x, y, z, ry) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    const rock = grp(g, 0, 0, 0); rock.userData.dynamic = true;
    [-0.22, 0.22].forEach((px) => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.02, 4, 16, 1.2), m.oak); r.rotation.set(0, Math.PI / 2, Math.PI + 0.97); r.position.set(px, 0.62, 0); rock.add(r); });
    K.rbox(rock, 0.48, 0.04, 0.44, m.oak, 0, 0.45, 0);
    [-1, 1].forEach((sx) => { K.rbox(rock, 0.04, 0.4, 0.04, m.oak, sx * 0.2, 0.25, 0.15); K.rbox(rock, 0.04, 0.95, 0.04, m.oak, sx * 0.2, 0.68, -0.2); });
    for (let i = 0; i < 5; i++) K.rbox(rock, 0.025, 0.6, 0.02, m.oak, -0.16 + i * 0.08, 0.82, -0.2);
    const cush = K.sphere(rock, 0.2, m.red, 0, 0.5, 0.02, 10, 6); cush.scale.set(1.1, 0.25, 1);
    L.solid(g, 0.02);
    return { g, rock };
  };
  F.tv = function (L, parent, x, y, z, ry) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    K.rbox(g, 0.8, 0.55, 0.45, m.walnut, 0, 0.27, 0);
    K.rbox(g, 0.62, 0.5, 0.5, K.lam(0x3a3630), 0, 0.82, 0);
    const scr = K.plane(g, 0.46, 0.36, K.basic(0xffffff, { map: T.staticTex() }), 0, 0.83, 0.252);
    K.glow(g, 0x9ab0c0, 0.9, 0, 0.83, 0.32, 0.25);
    [-0.12, 0.12].forEach((px) => { const a = K.cyl(g, 0.004, 0.004, 0.35, m.chrome, px, 1.2, -0.05, 4); a.rotation.z = px > 0 ? -0.5 : 0.5; });
    L.solid(g, 0.02);
    return { g, scr };
  };
  F.bookshelf = function (L, parent, x, y, z, ry, o) {
    o = o || {};
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    const W = o.w || 1.0, H = o.h || 2.0, R = U.rng(o.seed || 7);
    K.rbox(g, W, H, 0.03, m.walnut, 0, H / 2, -0.15);
    [-W / 2, W / 2].forEach((px) => K.rbox(g, 0.03, H, 0.32, m.walnut, px, H / 2, 0));
    const shelves = 5;
    for (let s = 0; s <= shelves; s++) {
      const sy = 0.05 + (s * (H - 0.1)) / shelves;
      K.rbox(g, W, 0.03, 0.32, m.walnut, 0, sy, 0);
      if (s === shelves) break;
      let bx = -W / 2 + 0.04;
      while (bx < W / 2 - 0.08) {
        if (R() < 0.12) { bx += 0.1; continue; }
        const bw = 0.03 + R() * 0.04, bh = 0.2 + R() * 0.12;
        const b = K.box(g, bw, bh, 0.22, m.books[Math.floor(R() * m.books.length)], bx + bw / 2, sy + bh / 2 + 0.015, 0.02); // books stay plain boxes (cheap)
        if (R() < 0.1) b.rotation.z = 0.3;
        bx += bw + 0.004;
      }
    }
    L.solid(g, 0.01, true);
    return g;
  };
  F.chinaCabinet = function (L, parent, x, y, z, ry, o) {
    o = o || {};
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    K.rbox(g, 1.1, 0.85, 0.45, m.walnut, 0, 0.42, 0);
    K.rbox(g, 1.0, 1.1, 0.35, m.walnut, 0, 1.42, -0.04);
    K.rbox(g, 1.15, 0.05, 0.5, m.walnut, 0, 0.87, 0);
    for (let s = 0; s < 3; s++) {
      K.rbox(g, 0.94, 0.02, 0.3, m.walnut, 0, 1.0 + s * 0.33, -0.04);
      for (let p = 0; p < 4; p++) { const pl = K.cyl(g, 0.08, 0.08, 0.01, m.porcelain, -0.33 + p * 0.22, 1.1 + s * 0.33, -0.12, 14); pl.rotation.x = 1.3; }
    }
    const dl = F.drawer(L, g, -0.27, 0.68, 0.02, 0.5, 0.16, 0.4, m.oak, (o.locks && o.locks[0]) || {});
    const dr = F.drawer(L, g, 0.27, 0.68, 0.02, 0.5, 0.16, 0.4, m.oak, (o.locks && o.locks[1]) || {});
    const glassMat = K.phong(0x99aab0, { transparent: true, opacity: 0.25, shininess: 120, specular: 0xffffff, depthWrite: false });
    const gl = F.hingedDoor(L, g, -0.24, 1.42, 0.14, 0.47, 1.05, glassMat, { label: 'Glass cabinet' });
    const gr = F.hingedDoor(L, g, 0.24, 1.42, 0.14, 0.47, 1.05, glassMat, { label: 'Glass cabinet', right: true });
    L.solid(g, 0.02);
    return { g, drawers: [dl, dr], doors: [gl, gr] };
  };

  // ---------- kitchen ----------
  // A run of base cabinets along local x: width W, with a mix of drawers and doors.
  F.counter = function (L, parent, x, y, z, ry, o) {
    o = o || {};
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    const W = o.w || 2.4, n = Math.round(W / 0.6);
    K.rbox(g, W, 0.86, 0.58, m.green, 0, 0.43, 0);
    K.rbox(g, W + 0.04, 0.04, 0.62, G.Mat.steel(), 0, 0.88, 0.01); // worn steel counter top
    const parts = [];
    for (let i = 0; i < n; i++) {
      const px = -W / 2 + 0.3 + i * 0.6;
      if (o.sinkAt === i) {
        K.rbox(g, 0.46, 0.02, 0.4, m.dark, px, 0.905, 0.02);
        K.rbox(g, 0.4, 0.15, 0.34, K.lam(0x3a3a38), px, 0.84, 0.02);
        const tap = K.cyl(g, 0.012, 0.012, 0.25, m.chrome, px, 1.02, -0.22, 6);
        tap.rotation.x = 0.4;
      }
      if (o.stoveAt === i) {
        K.rbox(g, 0.58, 0.9, 0.6, G.Mat.enamel('#d8d4c8'), px, 0.45, 0.01);
        [[-0.13, -0.12], [0.13, -0.12], [-0.13, 0.12], [0.13, 0.12]].forEach(([bx, bz]) => K.cyl(g, 0.07, 0.07, 0.015, m.black, px + bx, 0.91, bz, 12));
        K.rbox(g, 0.5, 0.36, 0.01, K.mats.glass, px, 0.42, 0.315);
        continue;
      }
      parts.push(F.drawer(L, g, px, 0.75, 0.02, 0.56, 0.14, 0.52, m.green, (o.locks && o.locks[parts.length]) || {}));
      if (i !== o.sinkAt) parts.push(F.hingedDoor(L, g, px, 0.36, 0.3, 0.56, 0.6, m.green, { label: 'Cupboard' }));
    }
    if (o.upper) {
      K.rbox(g, W, 0.7, 0.34, m.green, 0, 1.85, -0.12);
      for (let i = 0; i < n; i++) if (i !== o.stoveAt) parts.push(F.hingedDoor(L, g, -W / 2 + 0.3 + i * 0.6, 1.85, 0.06, 0.56, 0.66, m.green, { label: 'Cupboard', right: i % 2 === 1 }));
    }
    L.solid(g, 0.02);
    return { g, parts };
  };
  F.fridge = function (L, parent, x, y, z, ry, o) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    const body = G.Mat.enamel('#ddd8c6');
    K.rbox(g, 0.75, 1.75, 0.04, body, 0, 0.88, -0.33);
    [-0.355, 0.355].forEach((px) => K.rbox(g, 0.04, 1.75, 0.7, body, px, 0.88, 0));
    K.rbox(g, 0.75, 0.04, 0.7, body, 0, 1.73, 0); K.rbox(g, 0.75, 0.1, 0.7, body, 0, 0.05, 0);
    K.rbox(g, 0.66, 1.6, 0.6, K.lam(0x8a9088), 0, 0.88, -0.02).scale.z = 0.98;
    const shelves = [0.45, 0.85, 1.25].map((sy) => { K.rbox(g, 0.66, 0.015, 0.55, K.phong(0xc8d0d4, { transparent: true, opacity: 0.6, depthWrite: false }), 0, sy, 0.02); return sy; });
    const door = F.hingedDoor(L, g, 0, 0.88, 0.36, 0.75, 1.75, body, { label: 'Fridge', right: true });
    K.rbox(door.piv, 0.03, 0.4, 0.04, m.chrome, -0.68, 0.2, 0.04);
    L.solid(g, 0.02);
    const light = K.glow(g, 0xd8f0ff, 0.6, 0, 1.4, 0.1, 0);
    return { g, door, shelves, light };
  };

  // ---------- nursery ----------
  F.crib = function (L, parent, x, y, z, ry) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    K.rbox(g, 1.2, 0.08, 0.65, m.paint, 0, 0.35, 0);
    K.rbox(g, 1.1, 0.1, 0.58, m.sheet, 0, 0.43, 0);
    [[-0.6, -0.32], [0.6, -0.32], [-0.6, 0.32], [0.6, 0.32]].forEach(([px, pz]) => K.rbox(g, 0.05, 1.0, 0.05, m.paint, px, 0.5, pz));
    for (let i = 0; i < 12; i++) { K.rbox(g, 0.02, 0.55, 0.02, m.paint, -0.55 + i * 0.1, 0.68, -0.32); K.rbox(g, 0.02, 0.55, 0.02, m.paint, -0.55 + i * 0.1, 0.68, 0.32); }
    K.rbox(g, 1.2, 0.04, 0.04, m.paint, 0, 0.96, -0.32); K.rbox(g, 1.2, 0.04, 0.04, m.paint, 0, 0.96, 0.32);
    L.solid(g, 0.02);
    return g;
  };
  F.rockingHorse = function (L, parent, x, y, z, ry) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    const b = K.sphere(g, 0.18, m.pine, 0, 0.45, 0, 10, 8); b.scale.set(0.7, 0.7, 1.6);
    const n = K.cyl(g, 0.06, 0.08, 0.3, m.pine, 0, 0.62, -0.22, 8); n.rotation.x = -0.6;
    const h = K.sphere(g, 0.08, m.pine, 0, 0.78, -0.33, 8, 6); h.scale.set(0.8, 0.9, 1.5);
    [[-0.08, -0.15], [0.08, -0.15], [-0.08, 0.15], [0.08, 0.15]].forEach(([px, pz]) => { const l = K.cyl(g, 0.02, 0.02, 0.32, m.pine, px, 0.22, pz, 6); l.rotation.x = pz * 0.6; });
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.015, 4, 16, 0.9), m.red); r.rotation.set(0, Math.PI / 2, Math.PI + 1.12); r.position.y = 0.62; g.add(r);
    L.solid(g, 0.02);
    return g;
  };
  F.toyChest = function (L, parent, x, y, z, ry, o) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    K.rbox(g, 0.8, 0.42, 0.45, m.toy[1], 0, 0.21, 0, 0, 0.03);
    const piv = grp(g, 0, 0.42, -0.22); piv.userData.dynamic = true;
    const lid = K.rbox(piv, 0.82, 0.05, 0.47, m.toy[2], 0, 0.025, 0.235);
    const it = L.hinge({ pivot: piv, meshes: [lid], axis: 'x', angle: -1.6, label: 'Toy chest', locked: o && o.locked, anchor: lid });
    L.solid(g, 0.02);
    return { g, it, inside: grp(g, 0, 0.1, 0) };
  };
  // a small creepy doll built from the character rig
  F.doll = function (L, parent, x, y, z, ry, seed) {
    const C = G.Chars;
    const d = C.create({ name: 'doll', skin: 0xe8d8c8, shirt: [0x8a2a3a, 0x3a5a8a, 0xd8c8a0][seed % 3], sleeve: 'short', pants: 0xe8e0d0, shoes: 0x202020, hair: [0xd8b060, 0x3a2010, 0x101010][seed % 3], heads: ['normal'], scale: 0.28 });
    C.rest(d); C.sit(d);
    d.parts.head.rotation.set(0.2, 0, 0.35);
    d.root.position.set(x, y - 0.92 * 0.28 + 0.1, z); d.root.rotation.y = ry;
    parent.add(d.root);
    K.mergeStatic(d.root);
    return d;
  };

  // ---------- back rooms: morgue, control room, holding cells ----------
  F.steelTable = function (L, parent, x, y, z, ry, o) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    K.rbox(g, 0.8, 0.04, 2.0, m.steel, 0, 0.88, 0);
    K.rbox(g, 0.84, 0.06, 2.04, m.steel, 0, 0.85, 0);
    [[-0.32, -0.85], [0.32, -0.85], [-0.32, 0.85], [0.32, 0.85]].forEach(([px, pz]) => K.cyl(g, 0.03, 0.03, 0.84, m.steel, px, 0.42, pz, 8));
    K.rbox(g, 0.7, 0.03, 1.8, m.steel, 0, 0.25, 0);
    L.solid(g, 0.02);
    return g;
  };
  // wall of pull-out body drawers (cols x rows); each returns a drawer with a tray
  F.bodyDrawers = function (L, parent, x, y, z, ry, o) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    const cols = o.cols || 3, rows = o.rows || 2, W = cols * 0.75;
    K.rbox(g, W + 0.1, rows * 0.7 + 0.15, 2.0, m.steel, 0, (rows * 0.7) / 2 + 0.35, -1.06);
    const drawers = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const px = -W / 2 + 0.375 + c * 0.75, py = 0.6 + r * 0.7;
      const dg = grp(g, px, py, 0); dg.userData.dynamic = true;
      const front = K.rbox(dg, 0.68, 0.6, 0.04, m.steel, 0, 0, 0.02);
      K.rbox(dg, 0.12, 0.03, 0.04, m.chrome, 0, 0.12, 0.06);
      K.plane(dg, 0.14, 0.07, K.lam(0xffffff, { map: T.label(['NO. ' + (r * cols + c + 1)], '#e8e4d8', '#222', 128, 64) }), 0, -0.15, 0.041);
      K.rbox(dg, 0.6, 0.03, 1.9, m.steel, 0, -0.26, -0.95);
      const it = L.drawer({ group: dg, meshes: [front], dir: { x: 0, z: 1 }, dist: 1.6, label: 'Body drawer' });
      drawers.push({ g: dg, it, slab: grp(dg, 0, -0.24, -0.95) });
    }
    L.solid(g, 0.02, true);
    return { g, drawers };
  };
  F.fuseBox = function (L, parent, x, y, z, ry) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    K.rbox(g, 0.7, 0.9, 0.16, m.dark, 0, 1.45, 0);
    K.plane(g, 0.34, 0.12, K.lam(0xffffff, { map: T.label(['DANGER', 'HIGH VOLTAGE'], '#d8b020', '#111', 256, 96) }), 0, 1.95, 0.081);
    const slots = [];
    for (let i = 0; i < 4; i++) {
      const sx = -0.24 + i * 0.16;
      K.rbox(g, 0.1, 0.22, 0.02, m.black, sx, 1.42, 0.082);
      const fuse = grp(g, sx, 1.42, 0.1); fuse.visible = false;
      const c = K.cyl(fuse, 0.018, 0.018, 0.12, K.lam(0xd8d0b8), 0, 0, 0, 10); c.scale.set(1, 1, 1);
      K.cyl(fuse, 0.02, 0.02, 0.02, m.brass, 0, 0.06, 0, 10); K.cyl(fuse, 0.02, 0.02, 0.02, m.brass, 0, -0.06, 0, 10);
      const led = K.sphere(g, 0.012, K.basic(0x401010), sx, 1.62, 0.09, 6, 4);
      slots.push({ fuse, led });
    }
    const lever = grp(g, 0.27, 1.2, 0.1); lever.userData.dynamic = true;
    K.rbox(lever, 0.03, 0.18, 0.03, m.black, 0, 0.08, 0);
    const it = L.add({ kind: 'fusebox', label: 'Fuse box', meshes: [g.children[0]], anchor: g.children[0], slots, lever });
    L.solid(g, 0.02);
    return { g, it };
  };
  F.generator = function (L, parent, x, y, z, ry) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    K.rbox(g, 1.1, 0.7, 0.6, G.Mat.painted('#7a2a20'), 0, 0.45, 0);
    K.cyl(g, 0.22, 0.22, 0.6, m.rust, 0.3, 0.6, 0, 12).rotation.x = Math.PI / 2;
    K.rbox(g, 1.2, 0.1, 0.7, m.dark, 0, 0.05, 0);
    for (let i = 0; i < 6; i++) K.rbox(g, 0.02, 0.5, 0.55, m.dark, -0.4 + i * 0.08, 0.45, 0);
    L.solid(g, 0.02);
    return g;
  };
  F.boiler = function (L, parent, x, y, z, ry) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    K.cyl(g, 0.5, 0.5, 1.8, m.rust, 0, 0.9, 0, 16);
    K.sphere(g, 0.5, m.rust, 0, 1.8, 0, 16, 8).scale.y = 0.4;
    K.cyl(g, 0.08, 0.08, 1.2, m.dark, 0, 2.4, 0, 8);
    const gauge = K.cyl(g, 0.08, 0.08, 0.03, K.lam(0xe0d8c0), 0, 1.3, 0.5, 14); gauge.rotation.x = Math.PI / 2;
    L.solid(g, 0.02);
    return g;
  };
  F.shelf = function (L, parent, x, y, z, ry, o) {
    o = o || {};
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    const W = o.w || 1.4, R = U.rng(o.seed || 3);
    [-W / 2, W / 2].forEach((px) => { K.rbox(g, 0.04, 1.9, 0.04, m.dark, px, 0.95, -0.17); K.rbox(g, 0.04, 1.9, 0.04, m.dark, px, 0.95, 0.17); });
    const levels = [0.1, 0.6, 1.1, 1.6];
    levels.forEach((sy) => {
      K.rbox(g, W, 0.025, 0.38, o.mat || m.pine, 0, sy, 0);
      for (let i = 0; i < 5; i++) {
        if (R() < 0.35) continue;
        const px = -W / 2 + 0.15 + R() * (W - 0.3);
        if (R() < 0.5) K.cyl(g, 0.05, 0.05, 0.14, R() < 0.5 ? K.lam(0x7a6a40) : K.phong(0x9ab08a, { transparent: true, opacity: 0.6, depthWrite: false }), px, sy + 0.08, (R() - 0.5) * 0.2, 10);
        else K.rbox(g, 0.2, 0.16, 0.18, m.box, px, sy + 0.09, 0);
      }
    });
    L.solid(g, 0.02);
    return { g, levels };
  };
  F.cage = function (L, parent, x, y, z, ry, o) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    const W = 1.4, D = 1.2, H = 1.3;
    K.rbox(g, W, 0.04, D, m.rust, 0, 0.02, 0); K.rbox(g, W, 0.04, D, m.rust, 0, H, 0);
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      K.cyl(g, 0.012, 0.012, H, m.rust, -W / 2 + t * W, H / 2, -D / 2, 4);
      K.cyl(g, 0.012, 0.012, H, m.rust, -W / 2 + t * W, H / 2, D / 2, 4);
      if (i % 2 === 0) { K.cyl(g, 0.012, 0.012, H, m.rust, -W / 2, H / 2, -D / 2 + t * D, 4); K.cyl(g, 0.012, 0.012, H, m.rust, W / 2, H / 2, -D / 2 + t * D, 4); }
    }
    L.solid(g, 0.02, false);
    return g;
  };
  F.securityDesk = function (L, parent, x, y, z, ry) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    K.rbox(g, 2.2, 0.05, 0.75, m.walnut, 0, 0.76, 0);
    [-1.0, 1.0].forEach((px) => K.rbox(g, 0.05, 0.76, 0.7, m.walnut, px, 0.38, 0));
    K.rbox(g, 0.45, 0.04, 0.16, m.black, 0, 0.8, 0.15); // keyboard
    K.rbox(g, 2.3, 1.2, 0.3, K.lam(0x2a2a2a), 0, 1.45, -0.25);
    const screens = [];
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
      const sx = -0.7 + c * 0.7, sy = 1.2 + r * 0.52;
      K.rbox(g, 0.62, 0.46, 0.3, K.lam(0x3a3a36), sx, sy, -0.22);
      screens.push(K.plane(g, 0.54, 0.38, K.basic(0xffffff), sx, sy, -0.069));
    }
    K.rbox(g, 0.1, 0.12, 0.08, K.lam(0x2a2a2a), 0.8, 0.84, 0.1);
    K.cyl(g, 0.04, 0.035, 0.1, K.lam(0xd8d0c0), -0.75, 0.83, 0.15, 10); // coffee cup
    L.solid(g, 0.02, true);
    const it = L.add({ kind: 'cctv', label: 'Use the security cameras', meshes: screens.slice(), anchor: screens[1] });
    return { g, screens, it };
  };
  // CCTV camera on a wall bracket (just for looks; the real view is a 3D camera)
  F.cctvCam = function (L, parent, x, y, z, ry) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    K.rbox(g, 0.04, 0.04, 0.16, m.dark, 0, 0, -0.08);
    const body = K.rbox(g, 0.1, 0.09, 0.22, K.lam(0xd0d0c8), 0, -0.05, 0.06);
    body.rotation.x = 0.35;
    K.sphere(g, 0.008, K.basic(0xff2010), 0.03, -0.02, 0.0, 6, 4);
    return g;
  };

  // ---------- misc ----------
  F.trashBag = function (parent, x, y, z, s) {
    const m = mats();
    const b = K.sphere(parent, 0.26 * (s || 1), m.bag, x, y + 0.2 * (s || 1), z, 14, 10); // crumpled plastic
    b.scale.set(1, 0.85, 0.9);
    const t = K.cyl(parent, 0.03, 0.06, 0.1, m.bag, x, y + 0.42 * (s || 1), z, 8);
    t.rotation.z = 0.3;
    return b;
  };
  F.debris = function (parent, x0, z0, x1, z1, y, n, seed) {
    const m = mats(), R = U.rng(seed || 9);
    for (let i = 0; i < n; i++) {
      const k = R();
      const px = U.lerp(x0, x1, R()), pz = U.lerp(z0, z1, R());
      if (k < 0.35) K.box(parent, 0.04 + R() * 0.08, 0.01, 0.03 + R() * 0.06, R() < 0.5 ? m.paper : m.ash, px, y + 0.005, pz).rotation.y = R() * 3;
      else if (k < 0.55) { const b = K.cyl(parent, 0.03, 0.03, 0.2, K.phong(0x3a5a2a, { shininess: 90 }), px, y + 0.03, pz, 8); b.rotation.z = Math.PI / 2; b.rotation.y = R() * 3; }
      else K.box(parent, 0.05 + R() * 0.1, 0.02, 0.05 + R() * 0.1, m.pine, px, y + 0.01, pz).rotation.y = R() * 3;
    }
  };
  F.frame = function (parent, x, y, z, ry, seed, w, h) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    K.rbox(g, (w || 0.34) + 0.06, (h || 0.42) + 0.06, 0.03, m.brass, 0, 0, 0);
    K.plane(g, w || 0.34, h || 0.42, K.lam(0xffffff, { map: T.portrait(seed) }), 0, 0, 0.017);
    g.rotation.z = (seed % 3 - 1) * 0.05;
    return g;
  };
  const rugMats = {};
  F.rug = function (parent, x, y, z, w, d, style, ry) {
    const rt = T.rug(style || 'red');
    const r = K.plane(parent, w, d, rugMats[style || 'red'] || (rugMats[style || 'red'] = K.lam(0xffffff, { map: rt, bumpMap: rt, bumpScale: 0.006 })), x, y + 0.006, z);
    r.rotation.set(-Math.PI / 2, 0, ry || 0);
    return r;
  };
  F.mannequin = function (L, parent, x, y, z, ry) {
    const g = grp(parent, x, y, z, ry);
    const mat = mats().linen; // fabric-covered dress form
    const torso = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.13, 0.02], [0.12, 0.2], [0.15, 0.36], [0.16, 0.48], [0.1, 0.58], [0.04, 0.62], [0, 0.64]].map(([r, h]) => new THREE.Vector2(r, h)), 16), mat);
    torso.scale.z = 0.7; torso.position.y = 0.95; g.add(torso);
    K.cyl(g, 0.015, 0.015, 0.95, mats().walnut, 0, 0.48, 0, 6);
    K.cyl(g, 0.2, 0.22, 0.04, mats().walnut, 0, 0.02, 0, 12);
    L.solid(g, 0.02);
    return g;
  };
  F.sewingTable = function (L, parent, x, y, z, ry) {
    const m = mats();
    const g = F.table(L, parent, x, y, z, ry, { w: 1.0, d: 0.55, solid: false });
    K.rbox(g, 0.4, 0.18, 0.18, m.black, 0, 0.88, 0);
    K.rbox(g, 0.08, 0.28, 0.16, m.black, 0.16, 0.95, 0);
    K.rbox(g, 0.32, 0.06, 0.16, m.black, -0.02, 1.08, 0);
    K.cyl(g, 0.05, 0.05, 0.03, m.chrome, 0.24, 1.0, 0, 10).rotation.z = Math.PI / 2;
    L.solid(g, 0.02);
    return g;
  };
  F.washer = function (L, parent, x, y, z, ry) {
    const g = grp(parent, x, y, z, ry);
    K.rbox(g, 0.62, 0.86, 0.6, G.Mat.enamel('#d8d4c8'), 0, 0.43, 0);
    const p = K.cyl(g, 0.2, 0.2, 0.02, K.mats.glass, 0, 0.45, 0.305, 18); p.rotation.x = Math.PI / 2;
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.025, 6, 18), mats().chrome); r.position.set(0, 0.45, 0.31); g.add(r);
    L.solid(g, 0.02);
    return g;
  };

  // ---------- garage ----------
  // Chest freezer with a lid that lifts. Put things in `inside`.
  F.freezer = function (L, parent, x, y, z, ry) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    const W = 1.4, H = 0.85, D = 0.72, t = 0.06;
    const white = G.Mat.enamel('#d4d0c0');
    const liner = K.lam(0x8a979c);
    K.rbox(g, W, 0.08, D, white, 0, 0.04, 0);
    K.rbox(g, W, H, t, white, 0, H / 2, -D / 2 + t / 2); K.rbox(g, W, H, t, white, 0, H / 2, D / 2 - t / 2);
    K.rbox(g, t, H, D, white, -W / 2 + t / 2, H / 2, 0); K.rbox(g, t, H, D, white, W / 2 - t / 2, H / 2, 0);
    K.rbox(g, W - 2 * t, 0.02, D - 2 * t, liner, 0, 0.1, 0);
    K.rbox(g, 0.12, 0.08, 0.02, K.lam(0x3a7a3a), W / 2 - 0.15, 0.7, D / 2 + 0.005); // dead power light
    const piv = grp(g, 0, H, -D / 2); piv.userData.dynamic = true;
    const lid = K.rbox(piv, W + 0.02, 0.07, D + 0.02, white, 0, 0.035, D / 2, 0, 0.03);
    K.rbox(piv, 0.3, 0.04, 0.05, m.chrome, 0, 0.0, D + 0.03);
    const it = L.hinge({ pivot: piv, meshes: [lid], axis: 'x', angle: -1.45, label: 'Chest freezer', anchor: lid });
    L.solid(g, 0.02);
    return { g, it, inside: grp(g, 0, 0.11, 0) };
  };
  // Workbench with a drawer, a vice and a pegboard of tools on the wall behind it
  F.workbench = function (L, parent, x, y, z, ry, o) {
    o = o || {};
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    const W = o.w || 2.0, D = 0.65, H = 0.9;
    K.rbox(g, W, 0.06, D, m.pine, 0, H, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => K.rbox(g, 0.07, H, 0.07, m.pine, sx * (W / 2 - 0.06), H / 2, sz * (D / 2 - 0.06)));
    K.rbox(g, W - 0.1, 0.03, D - 0.1, m.pine, 0, 0.22, 0);
    const dr = F.drawer(L, g, -W / 2 + 0.4, H - 0.1, 0.02, 0.6, 0.12, D - 0.06, m.pine, { label: 'Workbench drawer' });
    // vice
    K.rbox(g, 0.16, 0.12, 0.2, m.dark, W / 2 - 0.25, H + 0.09, D / 2 - 0.12);
    K.rbox(g, 0.16, 0.1, 0.04, m.dark, W / 2 - 0.25, H + 0.1, D / 2 + 0.0);
    K.cyl(g, 0.01, 0.01, 0.25, m.chrome, W / 2 - 0.25, H + 0.1, D / 2 + 0.06, 6).rotation.x = Math.PI / 2;
    // pegboard + tools
    const peg = G.Mat.painted('#8a6e4c');
    K.rbox(g, W, 0.9, 0.02, peg, 0, H + 0.75, -D / 2 + 0.01);
    const tool = (w, h, mat, px, py, rz) => { const b = K.rbox(g, w, h, 0.02, mat, px, H + py, -D / 2 + 0.035); b.rotation.z = rz || 0; return b; };
    tool(0.04, 0.3, m.chrome, -0.7, 0.75, 0.1); tool(0.12, 0.04, m.dark, -0.7, 0.9);  // hammer
    tool(0.03, 0.26, m.chrome, -0.45, 0.72, -0.05); tool(0.035, 0.22, m.chrome, -0.33, 0.7, 0.05); // wrenches
    tool(0.35, 0.12, K.lam(0x9aa0a4), 0.05, 0.8, 0.02); tool(0.1, 0.1, m.walnut, -0.15, 0.8); // saw
    tool(0.03, 0.2, m.red, 0.4, 0.7); tool(0.03, 0.2, K.lam(0xd0a030), 0.48, 0.7); tool(0.03, 0.2, m.black, 0.56, 0.7); // screwdrivers
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 6, 16), K.lam(0xa04020)); coil.position.set(0.78, H + 0.85, -D / 2 + 0.05); g.add(coil);
    K.cyl(g, 0.05, 0.05, 0.12, K.lam(0x7a2a20), 0.6, H + 0.09, 0.05, 10); // paint can
    K.cyl(g, 0.04, 0.04, 0.16, K.lam(0x3a5a3a), 0.45, H + 0.11, 0.12, 10);
    if (o.solid !== false) L.solid(g, 0.02);
    return { g, drawer: dr };
  };
  F.drum = function (L, parent, x, y, z, mat, tipped) {
    const m = mats();
    const g = grp(parent, x, y, z, 0);
    const b = grp(g, 0, 0, 0);
    const mtl = mat || G.Mat.painted('#2a4a6a');
    K.cyl(b, 0.29, 0.29, 0.88, mtl, 0, 0.44, 0, 16);
    [0.2, 0.62].forEach((ry) => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.292, 0.012, 4, 20), mtl); r.rotation.x = Math.PI / 2; r.position.y = ry; b.add(r); });
    K.cyl(b, 0.27, 0.27, 0.01, m.dark, 0, 0.885, 0, 16);
    if (tipped) { b.rotation.z = Math.PI / 2; b.position.set(0.44, 0.29, 0); }
    L.solid(g, 0.02);
    return g;
  };
  F.tires = function (L, parent, x, y, z, n) {
    const g = grp(parent, x, y, z, 0);
    const tg = new THREE.TorusGeometry(0.26, 0.11, 8, 18);
    for (let i = 0; i < (n || 3); i++) { const t = new THREE.Mesh(tg, K.mats.rubber); t.rotation.x = Math.PI / 2; t.position.set(Math.sin(i) * 0.03, 0.11 + i * 0.21, Math.cos(i) * 0.03); g.add(t); }
    L.solid(g, 0.02);
    return g;
  };
  // big roll-up garage door panel (closed)
  F.rollerDoor = function (parent, x, y, z, ry, w, h, d) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    const metal = G.Mat.steel();
    const n = Math.round(h / 0.3), D = d || 0.05;
    const panels = [];
    for (let i = 0; i < n; i++) panels.push(K.rbox(g, w, h / n - 0.01, D, metal, 0, (i + 0.5) * (h / n), 0, 0, 0.02));
    K.rbox(g, 0.3, 0.05, 0.06, m.dark, 0, 0.35, D / 2 + 0.02);
    K.rbox(g, 0.1, 0.16, 0.08, m.brass, 0.6, 0.35, D / 2 + 0.03);
    return { g, panels };
  };
  // hook on a chain hanging from the ceiling
  F.hook = function (parent, x, y, z, len) {
    const m = mats();
    const g = grp(parent, x, y, z, 0);
    const lg = new THREE.TorusGeometry(0.025, 0.007, 4, 8);
    const n = Math.round((len || 1) / 0.045);
    for (let i = 0; i < n; i++) { const l = new THREE.Mesh(lg, m.rust); l.position.y = -i * 0.045; l.rotation.y = i % 2 ? Math.PI / 2 : 0; g.add(l); }
    const hk = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 14, Math.PI * 1.4), m.rust);
    hk.position.y = -n * 0.045 - 0.06; hk.rotation.z = Math.PI * 0.8; g.add(hk);
    return g;
  };

  // ---------- back rooms ----------
  F.wheelchair = function (L, parent, x, y, z, ry) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    const seat = m.leather;
    K.rbox(g, 0.46, 0.05, 0.44, seat, 0, 0.5, 0);
    K.rbox(g, 0.46, 0.45, 0.04, seat, 0, 0.8, -0.22); K.rbox(g, 0.46, 0.45, 0.04, seat, 0, 0.8, -0.22).rotation.x = -0.12;
    const wg = new THREE.TorusGeometry(0.29, 0.018, 6, 22);
    [-0.27, 0.27].forEach((sx) => {
      const w = new THREE.Mesh(wg, K.mats.rubber); w.rotation.y = Math.PI / 2; w.position.set(sx, 0.3, -0.05); g.add(w);
      const hr = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.008, 4, 20), m.chrome); hr.rotation.y = Math.PI / 2; hr.position.set(sx * 1.06, 0.3, -0.05); g.add(hr);
      K.cyl(g, 0.012, 0.012, 1.0, m.chrome, sx * 0.86, 0.6, -0.22, 6);
      const handle = K.cyl(g, 0.015, 0.015, 0.12, m.black, sx * 0.86, 1.08, -0.28, 6); handle.rotation.x = Math.PI / 2;
      K.cyl(g, 0.01, 0.01, 0.3, m.chrome, sx * 0.86, 0.62, 0.1, 6).rotation.x = 0.4;
      const c = K.cyl(g, 0.045, 0.045, 0.025, K.mats.rubber, sx * 0.75, 0.045, 0.28, 10); c.rotation.z = Math.PI / 2;
      K.rbox(g, 0.05, 0.25, 0.05, seat, sx * 0.86, 0.68, 0.02); // arm pad
    });
    K.rbox(g, 0.36, 0.02, 0.14, m.dark, 0, 0.12, 0.36);
    const strap = K.rbox(g, 0.5, 0.05, 0.03, K.lam(0x5a4030), 0, 0.72, 0.02); strap.rotation.x = 0.1;
    L.solid(g, 0.0);
    return g;
  };
  F.ladder = function (parent, x, y, z, ry, len, lean) {
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    const L2 = len || 2.2;
    const b = grp(g, 0, 0, 0);
    [-0.2, 0.2].forEach((sx) => K.rbox(b, 0.05, L2, 0.07, m.pine, sx, L2 / 2, 0));
    for (let r = 0.25; r < L2 - 0.1; r += 0.3) K.cyl(b, 0.016, 0.016, 0.4, m.pine, 0, r, 0, 6).rotation.z = Math.PI / 2;
    b.rotation.x = lean == null ? -Math.PI / 2 + 0.04 : lean;
    if (lean == null) b.position.y = 0.04;
    return g;
  };
  // small wall cabinet for keys
  F.keyBox = function (L, parent, x, y, z, ry, o) {
    o = o || {};
    const m = mats();
    const g = grp(parent, x, y, z, ry);
    const W = 0.38, H = 0.48, D = 0.1;
    K.rbox(g, W, H, 0.015, m.walnut, 0, 0, 0.008);
    K.rbox(g, 0.02, H, D, m.walnut, -W / 2 + 0.01, 0, D / 2); K.rbox(g, 0.02, H, D, m.walnut, W / 2 - 0.01, 0, D / 2);
    K.rbox(g, W, 0.02, D, m.walnut, 0, H / 2 - 0.01, D / 2); K.rbox(g, W, 0.02, D, m.walnut, 0, -H / 2 + 0.01, D / 2);
    K.plane(g, 0.2, 0.06, K.lam(0xffffff, { map: T.label(['KEYS'], '#e0d8c0', '#3a2a1a', 128, 40) }), 0, H / 2 + 0.06, 0.012);
    for (let i = 0; i < 4; i++) { const h = K.cyl(g, 0.004, 0.004, 0.04, m.brass, -0.12 + i * 0.08, 0.12, 0.035, 4); h.rotation.x = Math.PI / 2; }
    const door = F.hingedDoor(L, g, 0, 0, D + 0.012, W - 0.01, H - 0.01, m.walnut, { label: o.label || 'Key box' });
    L.solid(g, 0.01);
    return { g, it: door.it, inside: grp(g, 0, 0, 0.04) };
  };
  F.plant = function (parent, x, y, z) {
    const m = mats();
    const g = grp(parent, x, y, z, 0);
    K.cyl(g, 0.16, 0.11, 0.3, K.lam(0x8a4a30, { map: T.cloth('#a06048', 45) }), 0, 0.15, 0, 12);
    K.cyl(g, 0.15, 0.15, 0.02, K.lam(0x2a2018), 0, 0.29, 0, 12);
    for (let i = 0; i < 5; i++) { const st = K.cyl(g, 0.006, 0.01, 0.5 + (i % 3) * 0.12, K.lam(0x4a3a24), Math.sin(i * 2) * 0.05, 0.5, Math.cos(i * 2) * 0.05, 4); st.rotation.set(Math.sin(i * 3) * 0.4, 0, Math.cos(i * 3) * 0.4); }
    return g;
  };

  G.Furniture = F;
})(window.Game);
