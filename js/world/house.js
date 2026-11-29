// THE HOUSE. Three floors around the bathroom you wake up in.
//   Upstairs (y=0):     bathroom, hall, Granny's bedroom, nursery, camera room, landing, study
//   Ground (y=-3.2):    foyer, living room, dining room, kitchen, back hall, laundry, sewing room
//   Basement (y=-6.4):  corridor, morgue, control room (fuse box), boiler room, holding cells
// Rooms are rectangles with a 0.2m wall gap between neighbours. Doors sit in those gaps.
(function (G) {
  const K = G.Kit, T = G.Tex, U = G.U, F = G.Furniture, C = G.Chars;
  const V3 = THREE.Vector3;
  const UP = 0, GR = -3.2, BS = -6.4;

  const ROOMS = [
    { id: 'bath', name: 'Bathroom', fy: UP, r: [-1.6, -1.4, 1.6, 1.4], h: 2.6, skip: true, step: 'tile', nav: [[0.6, 0.9]] },
    { id: 'hallU', name: 'Upstairs Hall', fy: UP, r: [-8.8, 1.6, 8.8, 3.6], h: 2.6, paper: 'mustard', wain: 'light', floor: 'wood', nav: [[-7.5, 2.6], [-4.6, 2.6], [-3.0, 2.6], [0.6, 2.6], [3.0, 2.6], [4.6, 2.6], [7.5, 2.6]] },
    { id: 'granny', name: "Granny's Bedroom", fy: UP, r: [-8.8, -4.0, -1.8, 1.4], h: 2.6, paper: 'rose', wain: 'light', floor: 'woodDark', nav: [[-3.0, 0.5], [-4.8, -0.6], [-7.2, -0.4]], win: [['n', -7.8]] },
    { id: 'nursery', name: 'Nursery', fy: UP, r: [1.8, -4.0, 8.8, 1.4], h: 2.6, paper: 'blue', wain: 'light', floor: 'wood', nav: [[3.0, 0.5], [5.0, -1.2], [7.0, 0.2]], win: [['n', 3.2]] },
    { id: 'cams', name: 'Camera Room', fy: UP, r: [-8.8, 3.8, -3.4, 8.6], h: 2.6, paper: 'brown', wain: 'dark', floor: 'woodDark', nav: [[-4.6, 4.7], [-6.0, 6.2]] },
    { id: 'landing', name: 'Landing', fy: UP, r: [-3.2, 3.8, 3.2, 11.0], h: 2.6, paper: 'cream', wain: 'light', floor: 'wood', holes: [[0.6, 5.0, 2.0, 10.6]], nav: [[-1.2, 4.6], [1.3, 4.4], [-1.4, 8.0]], win: [['s', -0.6]] },
    { id: 'study', name: 'Study', fy: UP, r: [3.4, 3.8, 8.8, 8.6], h: 2.6, paper: 'brown', wain: 'dark', floor: 'woodDark', nav: [[4.6, 4.7], [5.0, 6.4]], win: [['e', 6.2]] },

    { id: 'foyer', name: 'Foyer', fy: GR, r: [-3.2, 3.8, 3.2, 13.0], h: 2.9, paper: 'cream', wain: 'light', floor: 'woodGrey', ceilHoles: [[0.6, 5.0, 2.0, 10.6]], nav: [[-1.6, 5.0], [-1.6, 6.9], [-0.8, 11.6], [1.3, 11.4], [2.6, 11.6]] },
    { id: 'living', name: 'Living Room', fy: GR, r: [3.4, 3.8, 8.8, 13.0], h: 2.9, paper: 'cream', wain: 'light', floor: 'woodGrey', nav: [[4.4, 11.6], [5.6, 10.0], [5.0, 6.0]], win: [['s', 6.4], ['e', 11.2]] },
    { id: 'dining', name: 'Dining Room', fy: GR, r: [-8.8, 3.8, -3.4, 9.4], h: 2.9, paper: 'sage', wain: 'dark', floor: 'wood', nav: [[-4.3, 6.9], [-4.3, 8.6], [-6.1, 8.7], [-4.3, 4.6]], win: [['w', 6.6]] },
    { id: 'kitchen', name: 'Kitchen', fy: GR, r: [-8.8, 9.6, -3.4, 13.0], h: 2.9, paper: 'mustard', wain: 'tile', floor: 'checker', step: 'tile', nav: [[-4.3, 11.7], [-6.1, 10.4]], win: [['w', 12.3]] },
    { id: 'backhall', name: 'Back Hall', fy: GR, r: [-3.2, -4.0, 3.2, 3.6], h: 2.9, paper: 'cream', wain: 'light', floor: 'wood', holes: [[-1.2, -2.6, 0.2, 2.4]], nav: [[1.6, 3.0], [1.6, 0.6], [-2.4, 0.6], [1.6, -3.2], [-0.5, 3.2]] },
    { id: 'laundry', name: 'Laundry', fy: GR, r: [-8.8, -4.0, -3.4, 3.6], h: 2.9, paper: 'mustard', wain: 'tile', floor: 'checker', step: 'tile', nav: [[-4.4, 0.6], [-6.0, -0.4]], win: [['w', -1.0]] },
    { id: 'sewing', name: 'Sewing Room', fy: GR, r: [3.4, -4.0, 8.8, 3.6], h: 2.9, paper: 'rose', wain: 'light', floor: 'wood', nav: [[4.4, 0.6], [6.2, -0.6]], win: [['e', 0.0]] },

    { id: 'corridor', name: 'Basement Corridor', fy: BS, r: [-2.0, -10.0, 2.0, 3.6], h: 2.9, base: true, ceilHoles: [[-1.2, -2.6, 0.2, 2.4]], nav: [[-0.5, -3.3], [1.1, -6.5], [-1.1, -6.5], [1.2, 0.8], [-1.6, 0.8], [0, -9.0]] },
    { id: 'morgue', name: 'Morgue', fy: BS, r: [-9.0, -10.0, -2.2, -3.0], h: 2.9, base: true, tiles: true, nav: [[-3.2, -6.5], [-5.2, -7.2], [-5.2, -4.0]] },
    { id: 'control', name: 'Control Room', fy: BS, r: [2.2, -10.0, 9.0, -3.0], h: 2.9, base: true, nav: [[3.2, -6.5], [5.6, -6.5]] },
    { id: 'boiler', name: 'Boiler Room', fy: BS, r: [-9.0, -2.8, -2.2, 3.6], h: 2.9, base: true, nav: [[-3.2, 0.8], [-5.5, 0.4]] },
    { id: 'cells', name: 'Holding Cells', fy: BS, r: [2.2, -2.8, 9.0, 3.6], h: 2.9, base: true, nav: [[3.2, 0.8], [5.0, 1.4]] },
  ];
  const DOORS = [
    { id: 'bathDoor', a: 'bath', b: 'hallU', axis: 'z', c: 0.6, w: 0.8, existing: true, locked: 'pick' },
    { a: 'granny', b: 'hallU', axis: 'z', c: -3.0, w: 0.9, into: 'a' },
    { a: 'nursery', b: 'hallU', axis: 'z', c: 3.0, w: 0.9, into: 'a' },
    { id: 'camsDoor', a: 'hallU', b: 'cams', axis: 'z', c: -4.6, w: 0.9, into: 'b', locked: 'pick' },
    { a: 'hallU', b: 'landing', axis: 'z', c: 0, w: 4.6, arch: true },
    { a: 'hallU', b: 'study', axis: 'z', c: 4.6, w: 0.9, into: 'b' },
    { a: 'foyer', b: 'living', axis: 'x', c: 11.6, w: 1.5, arch: true },
    { a: 'dining', b: 'foyer', axis: 'x', c: 6.9, w: 1.3, arch: true },
    { a: 'kitchen', b: 'foyer', axis: 'x', c: 11.7, w: 0.9, into: 'a' },
    { a: 'dining', b: 'kitchen', axis: 'z', c: -6.1, w: 1.0, into: 'b' },
    { a: 'backhall', b: 'foyer', axis: 'z', c: 1.6, w: 1.5, arch: true },
    { a: 'laundry', b: 'backhall', axis: 'x', c: 0.6, w: 0.9, into: 'a' },
    { a: 'backhall', b: 'sewing', axis: 'x', c: 0.6, w: 0.9, into: 'b' },
    { a: 'morgue', b: 'corridor', axis: 'x', c: -6.5, w: 1.1, into: 'a' },
    { id: 'controlDoor', a: 'corridor', b: 'control', axis: 'x', c: -6.5, w: 1.0, into: 'b', locked: 'pick' },
    { a: 'boiler', b: 'corridor', axis: 'x', c: 0.8, w: 0.9, into: 'a' },
    { a: 'corridor', b: 'cells', axis: 'x', c: 0.8, w: 0.9, into: 'b' },
  ];

  const NOTES = {
    diary: ['Granny’s Diary', 'Day 41.\n\nHerbert brings them in the van now. He wears that awful pig face so they never see him. The Doctor pays well for "fresh parts."\n\nI keep the house tidy for them. I made pie.\n\nThe new one in the bathroom cried all night. I turned my radio up.'],
    donors: ['Donor List', 'DONOR #014 — kidney — SOLD\nDONOR #015 — liver — SOLD\nDONOR #016 — corneas x2 — SOLD (pulled his line, bled out)\nDONOR #017 — ??? — keep alive.\n\n"The Doctor wants the rest of this one. Do NOT let #017 die."'],
    doctor: ['The Doctor’s Notes', 'The chest port keeps them alive between harvests. The valve is locked. Only I can open it, and I never leave what opens it lying around.\n\nRemind Herbert: the patient is NOT to be harmed. Bring him back to the bathroom if he wanders.'],
    pig: ['Scratched Note', 'he hears EVERYTHING\n\ndont run. dont slam things.\nwhen you hear him breathing\nHIDE\n\nwardrobe upstairs. he never checks.'],
    morgue: ['Autopsy Log', 'Subject #016.\nCause of death: pulled his own line at 3:12 AM.\nBled out in under a minute.\n\nI told him not to pull it.'],
    power: ['Power Panel', 'MAIN POWER — 4 FUSES REQUIRED.\n\nSpare fuses were hidden around the house after the last "guest" tried to use them.'],
  };

  // ---------- material sets (shared so the merge pass can batch them) ----------
  const mcache = {};
  function mat(key, fn) { return mcache[key] || (mcache[key] = fn()); }
  function paperMat(style) { return mat('p' + style, () => K.lam(0xffffff, { map: T.wallpaper(style) })); }
  function wainMat(kind) {
    if (kind === 'tile') return mat('wtile', () => K.lam(0xffffff, { map: T.tileWall() }));
    return mat('w' + kind, () => K.lam(0xffffff, { map: T.wainscot(kind === 'dark' ? 'dark' : null) }));
  }
  function floorMat(kind) {
    if (kind === 'checker') return mat('fchk', () => K.lam(0xffffff, { map: T.bathFloor() }));
    if (kind === 'concrete') return mat('fcon', () => K.lam(0x8a8880, { map: T.concrete() }));
    return mat('f' + kind, () => K.lam(0xffffff, { map: T.woodFloor(kind === 'woodDark' ? 'dark' : kind === 'woodGrey' ? 'grey' : null) }));
  }
  const trimMat = () => mat('trim', () => K.lam(0xd0c9b4, { map: T.cloth('#d8d2c0', 50) }));
  const darkTrim = () => mat('trimd', () => K.lam(0x4a3426, { map: T.cloth('#8a7a68', 51) }));
  const ceilMat = () => mat('ceil', () => K.lam(0xffffff, { map: T.ceiling() }));
  const baseWall = () => mat('bwall', () => K.lam(0xffffff, { map: T.basementWall() }));
  const baseCeil = () => mat('bceil', () => K.lam(0x707070, { map: T.concrete() }));

  G.House = {
    NOTES,
    build(bath) {
      const scene = bath.scene;
      const L = G.Level(scene);
      const root = new THREE.Group(); root.name = 'house';
      scene.add(root);
      scene.fog = new THREE.Fog(0x0b0907, 3.5, 17);
      const hemi = new THREE.HemisphereLight(0x8a8070, 0x241a12, 0.3);
      scene.add(hemi);
      const byId = {};
      ROOMS.forEach((r) => {
        const room = { id: r.id, name: r.name, x0: r.r[0], z0: r.r[1], x1: r.r[2], z1: r.r[3], y: r.fy, h: r.h, step: r.step || (r.base ? 'concrete' : 'wood'), spec: r, openings: { n: [], s: [], w: [], e: [] }, nav: [] };
        byId[r.id] = room;
        L.rooms.push(room);
      });

      // ---------- each room gets its own group so it can be hidden when you can't see it ----------
      const groups = {};
      ROOMS.forEach((r) => { const g = new THREE.Group(); g.name = 'room-' + r.id; root.add(g); groups[r.id] = g; });
      [bath.props.surgery, bath.props.tray].forEach((o) => { o.userData.dynamic = true; });
      bath.pickups.forEach((pk) => { pk.group.userData.dynamic = true; });
      scene.children.slice().forEach((o) => {
        if (o === root || o.isLight || o === bath.iv.group || o === bath.iv.tube.mesh || o === bath.props.doorPivot || o.type === 'Object3D') return;
        let hasLight = false;
        o.traverse((c) => { if (c.isLight) hasLight = true; });
        if (!hasLight) groups.bath.add(o);
      });
      let tgt = root;

      // ---------- doors: work out which wall each one sits in ----------
      const doorObjs = {};
      DOORS.forEach((d) => {
        const A = byId[d.a], B = byId[d.b];
        let lowSide, highSide, gap0, gap1;
        if (d.axis === 'z') { if (A.z1 <= B.z0) { lowSide = A; highSide = B; } else { lowSide = B; highSide = A; } gap0 = lowSide.z1; gap1 = highSide.z0; lowSide.openings.s.push(d); highSide.openings.n.push(d); } else { if (A.x1 <= B.x0) { lowSide = A; highSide = B; } else { lowSide = B; highSide = A; } gap0 = lowSide.x1; gap1 = highSide.x0; lowSide.openings.e.push(d); highSide.openings.w.push(d); }
        d.gap0 = gap0; d.gap1 = gap1; d.low = lowSide; d.high = highSide; d.y = A.y;
        d.top = d.arch ? Math.min(2.35, Math.min(A.h, B.h) - 0.25) : 2.1;
      });
      // front door (exterior, foyer south wall) and the windows don't need gaps
      byId.foyer.openings.s.push({ c: 0, w: 1.2, top: 2.3, front: true });

      // ---------- walls, floors, ceilings ----------
      const TW = 1.2; // wallpaper repeats every 1.2 m
      function plane(face, room, a0, a1, y0, y1, material, tw, th) {
        const w = a1 - a0, hh = y1 - y0;
        if (w <= 0.001 || hh <= 0.001) return;
        const geo = new THREE.PlaneGeometry(w, hh);
        const uv = geo.attributes.uv, pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const lx = pos.getX(i) + w / 2, ly = pos.getY(i) + hh / 2;
          const u = (face === 'n' || face === 'e') ? a0 + lx : -a1 + lx;
          uv.setXY(i, u / (tw || TW), (y0 - room.y + ly) / (th || TW));
        }
        const m = new THREE.Mesh(geo, material);
        const ac = (a0 + a1) / 2, yc = (y0 + y1) / 2;
        if (face === 'n') m.position.set(ac, yc, room.z0);
        if (face === 's') { m.position.set(ac, yc, room.z1); m.rotation.y = Math.PI; }
        if (face === 'w') { m.position.set(room.x0, yc, ac); m.rotation.y = Math.PI / 2; }
        if (face === 'e') { m.position.set(room.x1, yc, ac); m.rotation.y = -Math.PI / 2; }
        tgt.add(m);
      }
      // trim strip along a wall (baseboard, chair rail, crown)
      function strip(face, room, a0, a1, y0, y1, depth, material) {
        const w = a1 - a0; if (w <= 0.001) return;
        const ac = (a0 + a1) / 2, yc = (y0 + y1) / 2, hh = y1 - y0;
        if (face === 'n') K.box(tgt, w, hh, depth, material, ac, yc, room.z0 + depth / 2);
        if (face === 's') K.box(tgt, w, hh, depth, material, ac, yc, room.z1 - depth / 2);
        if (face === 'w') K.box(tgt, depth, hh, w, material, room.x0 + depth / 2, yc, ac);
        if (face === 'e') K.box(tgt, depth, hh, w, material, room.x1 - depth / 2, yc, ac);
      }
      function wallCollider(face, room, a0, a1) {
        const y0 = room.y - 0.35, y1 = room.y + room.h;
        if (face === 'n') L.collider(a0, room.z0 - 0.13, a1, room.z0 + 0.02, y0, y1, true);
        if (face === 's') L.collider(a0, room.z1 - 0.02, a1, room.z1 + 0.13, y0, y1, true);
        if (face === 'w') L.collider(room.x0 - 0.13, a0, room.x0 + 0.02, a1, y0, y1, true);
        if (face === 'e') L.collider(room.x1 - 0.02, a0, room.x1 + 0.13, a1, y0, y1, true);
      }
      function rectsMinusHoles(x0, z0, x1, z1, holes) {
        let rs = [[x0, z0, x1, z1]];
        (holes || []).forEach(([hx0, hz0, hx1, hz1]) => {
          const out = [];
          rs.forEach(([a, b, c, d]) => {
            if (hx1 <= a || hx0 >= c || hz1 <= b || hz0 >= d) { out.push([a, b, c, d]); return; }
            if (hz0 > b) out.push([a, b, c, hz0]);
            if (hz1 < d) out.push([a, hz1, c, d]);
            const zz0 = Math.max(b, hz0), zz1 = Math.min(d, hz1);
            if (hx0 > a) out.push([a, zz0, hx0, zz1]);
            if (hx1 < c) out.push([hx1, zz0, c, zz1]);
          });
          rs = out;
        });
        return rs;
      }
      function flat(x0, z0, x1, z1, y, material, up, rep) {
        const w = x1 - x0, d = z1 - z0;
        if (w <= 0.001 || d <= 0.001) return;
        const geo = new THREE.PlaneGeometry(w, d);
        const uv = geo.attributes.uv, pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) uv.setXY(i, (x0 + pos.getX(i) + w / 2) / rep, (-(z0 + d / 2) + pos.getY(i)) / rep);
        const m = new THREE.Mesh(geo, material);
        m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
        m.rotation.x = up ? -Math.PI / 2 : Math.PI / 2;
        tgt.add(m);
      }

      L.rooms.forEach((room) => {
        tgt = groups[room.id];
        const s = room.spec;
        const faces = { n: [room.x0, room.x1], s: [room.x0, room.x1], w: [room.z0, room.z1], e: [room.z0, room.z1] };
        Object.keys(faces).forEach((face) => {
          const [A0, A1] = faces[face];
          const ops = room.openings[face].map((d) => [d.c - d.w / 2, d.c + d.w / 2, d.top]).sort((p, q) => p[0] - q[0]);
          // solid pieces between openings
          const pieces = [];
          let cur = A0;
          ops.forEach(([o0, o1]) => { if (o0 > cur) pieces.push([cur, o0]); cur = Math.max(cur, o1); });
          if (cur < A1) pieces.push([cur, A1]);
          pieces.forEach(([a0, a1]) => wallCollider(face, room, a0, a1));
          if (s.skip) return;
          const wallM = s.base ? (s.tiles ? wainMat('tile') : baseWall()) : paperMat(s.paper);
          const wainY = s.wain === 'tile' ? 1.25 : 0.95;
          const trim = s.wain === 'dark' ? darkTrim() : trimMat();
          const build = (a0, a1, yb, yt, full) => {
            if (s.base || !s.wain || !full) plane(face, room, a0, a1, room.y + yb, room.y + yt, wallM, s.base ? 2.4 : TW, s.base ? 2.4 : TW);
            else {
              plane(face, room, a0, a1, room.y, room.y + wainY, wainMat(s.wain), s.wain === 'tile' ? 2.0 : 0.9, s.wain === 'tile' ? 2.0 : 1.0);
              plane(face, room, a0, a1, room.y + wainY, room.y + yt, wallM);
              if (s.wain !== 'tile') strip(face, room, a0, a1, room.y + wainY - 0.02, room.y + wainY + 0.04, 0.035, trim);
            }
            if (full && !s.base) strip(face, room, a0, a1, room.y, room.y + 0.13, 0.025, trim);
          };
          pieces.forEach(([a0, a1]) => build(a0, a1, 0, room.h, true));
          ops.forEach(([o0, o1, top]) => build(Math.max(o0, A0), Math.min(o1, A1), top, room.h, false));
          if (!s.base) strip(face, room, A0, A1, room.y + room.h - 0.09, room.y + room.h, 0.06, trim);
        });
        if (s.skip) return;
        // floor + ceiling
        const fm = s.base ? floorMat('concrete') : floorMat(s.floor);
        rectsMinusHoles(room.x0, room.z0, room.x1, room.z1, s.holes).forEach(([a, b, c, d]) => flat(a, b, c, d, room.y, fm, true, s.floor === 'checker' ? 2 : 2));
        rectsMinusHoles(room.x0, room.z0, room.x1, room.z1, s.ceilHoles).forEach(([a, b, c, d]) => flat(a, b, c, d, room.y + room.h, s.base ? baseCeil() : ceilMat(), false, 2.4));
      });
      tgt = root;
      // floors you can stand on
      L.rooms.forEach((room) => L.floor(room.x0, room.z0, room.x1, room.z1, room.y, room.spec.holes, room));

      // ---------- doorways ----------
      const jamb = trimMat();
      DOORS.forEach((d) => {
        const y = d.y, w = d.w, top = d.top;
        const dg = new THREE.Group(); root.add(dg); d.group = dg;
        const alongX = d.axis === 'z';
        const g0 = d.gap0, g1 = d.gap1, gm = (g0 + g1) / 2;
        // threshold floor + jamb linings across the wall gap
        if (alongX) {
          L.floor(d.c - w / 2, g0 - 0.02, d.c + w / 2, g1 + 0.02, y);
          if (!d.existing) {
            K.box(dg, w, 0.02, g1 - g0, floorMat('woodDark'), d.c, y + 0.005, gm);
            K.box(dg, 0.04, top, g1 - g0 + 0.04, jamb, d.c - w / 2 - 0.02, y + top / 2, gm);
            K.box(dg, 0.04, top, g1 - g0 + 0.04, jamb, d.c + w / 2 + 0.02, y + top / 2, gm);
            K.box(dg, w + 0.08, 0.04, g1 - g0 + 0.04, jamb, d.c, y + top + 0.02, gm);
            [g0, g1].forEach((gz, k) => { // casings both sides
              const off = k ? 0.012 : -0.012;
              K.box(dg, 0.08, top + 0.08, 0.025, jamb, d.c - w / 2 - 0.04, y + (top + 0.08) / 2, gz + off);
              K.box(dg, 0.08, top + 0.08, 0.025, jamb, d.c + w / 2 + 0.04, y + (top + 0.08) / 2, gz + off);
              K.box(dg, w + 0.16, 0.08, 0.025, jamb, d.c, y + top + 0.04, gz + off);
            });
          }
        } else {
          L.floor(g0 - 0.02, d.c - w / 2, g1 + 0.02, d.c + w / 2, y);
          K.box(dg, g1 - g0, 0.02, w, floorMat('woodDark'), gm, y + 0.005, d.c);
          K.box(dg, g1 - g0 + 0.04, top, 0.04, jamb, gm, y + top / 2, d.c - w / 2 - 0.02);
          K.box(dg, g1 - g0 + 0.04, top, 0.04, jamb, gm, y + top / 2, d.c + w / 2 + 0.02);
          K.box(dg, g1 - g0 + 0.04, 0.04, w + 0.08, jamb, gm, y + top + 0.02, d.c);
          [g0, g1].forEach((gx, k) => {
            const off = k ? 0.012 : -0.012;
            K.box(dg, 0.025, top + 0.08, 0.08, jamb, gx + off, y + (top + 0.08) / 2, d.c - w / 2 - 0.04);
            K.box(dg, 0.025, top + 0.08, 0.08, jamb, gx + off, y + (top + 0.08) / 2, d.c + w / 2 + 0.04);
            K.box(dg, 0.025, 0.08, w + 0.16, jamb, gx + off, y + top + 0.04, d.c);
          });
        }
        if (d.arch) return;
        let it;
        if (d.existing) {
          // the bathroom door was built with the bathroom
          const piv = bath.props.doorPivot;
          piv.userData.dynamic = true;
          const col = L.collider(0.2, 1.3, 1.0, 1.62, -0.35, 2.6, true);
          it = L.door({ pivot: piv, meshes: bath.doorMeshes, angle: 1.62, collider: col, locked: d.locked, label: 'Door' });
          it.isBathDoor = true;
        } else {
          const into = (d.into === 'a' ? byId[d.a] : byId[d.b]);
          const sgn = into === d.high ? 1 : -1;
          const piv = new THREE.Group(); piv.userData.dynamic = true;
          const base = new THREE.Group(); piv.add(base);
          const pw = w - 0.04, ph = top - 0.03;
          if (alongX) { piv.position.set(d.c - w / 2 + 0.02, y, gm); } else { piv.position.set(gm, y, d.c - w / 2 + 0.02); base.rotation.y = -Math.PI / 2; }
          dg.add(piv);
          const doorMat = mat('door', () => K.lam(0xffffff, { map: T.paintedDoor() }));
          const panel = K.box(base, pw, ph, 0.045, doorMat, pw / 2, ph / 2, 0);
          [-1, 1].forEach((s2) => { K.sphere(base, 0.028, F.mats().brass, pw - 0.08, 0.95, s2 * 0.045, 8, 6); });
          if (d.locked) K.box(base, 0.05, 0.08, 0.06, F.mats().brass, pw - 0.08, 0.82, 0);
          const col = alongX ? L.collider(d.c - w / 2, g0 - 0.02, d.c + w / 2, g1 + 0.02, y - 0.35, y + top, true) : L.collider(g0 - 0.02, d.c - w / 2, g1 + 0.02, d.c + w / 2, y - 0.35, y + top, true);
          it = L.door({ pivot: piv, meshes: [panel], angle: (alongX ? -sgn : sgn) * 1.7, collider: col, locked: d.locked || null, label: 'Door', anchor: panel });
        }
        d.it = it; it.spec = d;
        if (d.id) doorObjs[d.id] = it;
      });

      // which rooms join which (for lights)
      DOORS.forEach((d) => L.adj.push({ a: byId[d.a], b: byId[d.b], it: d.it || null }));

      // ---------- path map ----------
      L.rooms.forEach((room) => {
        room.spec.nav.forEach(([x, z], i) => room.nav.push(L.node(room.id + i, x, room.y, z)));
        for (let i = 0; i < room.nav.length; i++) for (let j = i + 1; j < room.nav.length; j++) L.link(room.nav[i], room.nav[j]);
      });
      const nearestNav = (room, x, z) => room.nav.reduce((b, n) => (!b || Math.hypot(n.p.x - x, n.p.z - z) < Math.hypot(b.p.x - x, b.p.z - z) ? n : b), null);
      DOORS.forEach((d, i) => {
        const gm = (d.gap0 + d.gap1) / 2;
        const x = d.axis === 'z' ? d.c : gm, z = d.axis === 'z' ? gm : d.c;
        const n = L.node('door' + i, x, d.y, z);
        L.link(n, nearestNav(byId[d.a], x, z), d.it);
        L.link(n, nearestNav(byId[d.b], x, z), d.it);
        d.node = n;
      });

      // ---------- stairs ----------
      const m = F.mats();
      const stepMat = floorMat('woodDark');
      const stairU = new THREE.Group(), stairB = new THREE.Group(); root.add(stairU); root.add(stairB);
      // upstairs landing -> foyer
      L.stair(0.6, 2.0, 5.0, 10.6, UP, GR);
      for (let i = 0; i < 16; i++) {
        const z0 = 5.0 + i * 0.35, top = UP - (i + 1) * 0.2;
        K.box(stairU, 1.4, top - GR, 0.35, stepMat, 1.3, (top + GR) / 2, z0 + 0.175);
        K.box(stairU, 1.42, 0.03, 0.06, trimMat(), 1.3, top - 0.015, z0 + 0.03);
      }
      L.collider(0.5, 5.0, 0.6, 10.6, GR + 0.15, UP - 0.25, true); L.collider(2.0, 5.0, 2.1, 10.6, GR + 0.15, UP - 0.25, true);
      L.collider(0.6, 5.0, 2.0, 10.0, GR - 0.2, GR + 0.2, true); // under the stairs
      // railing around the stairwell on the landing (only blocks people standing upstairs)
      L.collider(0.5, 5.6, 0.62, 10.7, UP - 0.2, UP + 2.6); L.collider(1.98, 5.6, 2.1, 10.7, UP - 0.2, UP + 2.6); L.collider(0.5, 10.58, 2.1, 10.7, UP - 0.2, UP + 2.6);
      [[0.6, 5.0, 0.6, 10.6], [2.0, 5.0, 2.0, 10.6], [0.6, 10.6, 2.0, 10.6]].forEach(([x0, z0, x1, z1]) => {
        const len = Math.hypot(x1 - x0, z1 - z0), along = x0 === x1;
        K.box(stairU, along ? 0.07 : len, 0.07, along ? len : 0.07, m.walnut, (x0 + x1) / 2, UP + 0.95, (z0 + z1) / 2);
        for (let t = 0.1; t < len; t += 0.16) K.box(stairU, 0.03, 0.9, 0.03, m.walnut, along ? x0 : x0 + t, UP + 0.47, along ? z0 + t : z0);
      });
      // banister down the open side of the stairs
      for (let i = 0; i < 16; i += 1) K.box(stairU, 0.03, 0.9, 0.03, m.walnut, 0.62, UP - (i + 1) * 0.2 + 0.45, 5.15 + i * 0.35);
      const ban = K.box(stairU, 0.07, 0.07, Math.hypot(5.6, 3.2), m.walnut, 0.62, (UP + GR) / 2 + 0.88, 7.8);
      ban.rotation.x = Math.atan2(3.2, 5.6);
      K.box(stairU, 0.14, 1.1, 0.14, m.walnut, 0.62, GR + 0.55, 10.7);
      // hole edges (floor thickness) so you can't see through the floor
      K.box(stairU, 1.4, 0.3, 0.02, darkTrim(), 1.3, UP - 0.15, 10.6); K.box(stairU, 0.02, 0.3, 5.6, darkTrim(), 0.6, UP - 0.15, 7.8); K.box(stairU, 0.02, 0.3, 5.6, darkTrim(), 2.0, UP - 0.15, 7.8);

      // back hall -> basement (enclosed stairwell with a locked door at the top)
      L.stair(-1.2, 0.2, 2.4, -2.6, GR, BS);
      for (let i = 0; i < 16; i++) {
        const z1 = 2.4 - i * 0.3125, top = GR - (i + 1) * 0.2;
        K.box(stairB, 1.4, top - BS, 0.3125, floorMat('concrete'), -0.5, (top + BS) / 2, z1 - 0.156);
      }
      const encl = mat('encl', () => K.lam(0xffffff, { map: T.variant(T.wallpaper('cream'), 4.5, 2.4) }));
      K.box(stairB, 0.1, GR + 2.9 - BS, 5.6, encl, -1.3, (BS + GR + 2.9) / 2, -0.1);
      K.box(stairB, 0.1, GR + 2.9 - BS, 5.6, encl, 0.3, (BS + GR + 2.9) / 2, -0.1);
      K.box(stairB, 1.7, 2.9, 0.1, encl, -0.5, GR + 1.45, -2.85);
      K.box(stairB, 1.7, 0.6, 0.1, encl, -0.5, GR + 2.6, 2.75);
      L.collider(-1.4, -2.9, -1.2, 2.8, BS - 0.3, GR + 2.9, true); L.collider(0.2, -2.9, 0.4, 2.8, BS - 0.3, GR + 2.9, true);
      L.collider(-1.4, -2.95, 0.4, -2.75, GR - 0.35, GR + 2.9, true);
      L.collider(-1.2, -2.0, 0.2, 2.4, BS - 0.2, BS + 0.2, true); // under the basement stairs
      L.floor(-1.2, 2.4, 0.2, 2.85, GR);
      // the basement door itself
      const bpiv = new THREE.Group(); bpiv.userData.dynamic = true; bpiv.position.set(-1.2, GR, 2.72); stairB.add(bpiv);
      const bpanel = K.box(bpiv, 1.38, 2.27, 0.05, mat('bdoor', () => K.lam(0x7a6450, { map: T.wood() })), 0.69, 1.14, 0);
      K.box(bpiv, 0.06, 0.1, 0.07, m.brass, 1.25, 1.0, 0); K.sphere(bpiv, 0.03, m.brass, 1.25, 1.1, 0.05, 8, 6);
      K.box(stairB, 0.06, 2.35, 0.12, jamb, -1.24, GR + 1.17, 2.72); K.box(stairB, 0.06, 2.35, 0.12, jamb, 0.24, GR + 1.17, 2.72);
      const bcol = L.collider(-1.2, 2.62, 0.2, 2.82, GR - 0.35, GR + 2.3, true);
      const basementDoor = L.door({ pivot: bpiv, meshes: [bpanel], angle: 1.7, collider: bcol, locked: 'key:basement', label: 'Basement door', anchor: bpanel });
      doorObjs.basementDoor = basementDoor;
      L.adj.push({ a: byId.backhall, b: byId.corridor, it: basementDoor });
      L.adj.push({ a: byId.landing, b: byId.foyer, it: null });
      const stTop = L.node('stairBtop', -0.5, GR, 2.1), stBot = L.node('stairBbot', -0.5, BS, -3.1);
      L.link(stTop, stBot);
      L.link(stTop, nearestNav(byId.backhall, -0.5, 3.2), basementDoor);
      L.link(stBot, nearestNav(byId.corridor, -0.5, -3.3));
      const sTop = L.node('stairUtop', 1.3, UP, 4.5), sBot = L.node('stairUbot', 1.3, GR, 11.2);
      L.link(sTop, sBot); L.link(sTop, nearestNav(byId.landing, 1.3, 4.4)); L.link(sBot, nearestNav(byId.foyer, 1.3, 11.4));

      // front door (chained shut)
      const fpiv = new THREE.Group(); fpiv.position.set(-0.6, GR, 12.99); groups.foyer.add(fpiv);
      const fpanel = K.box(fpiv, 1.2, 2.28, 0.07, mat('fdoor', () => K.lam(0x5a4230, { map: T.wood() })), 0.6, 1.14, 0);
      for (let i = 0; i < 6; i++) { const lk = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 5, 10), m.dark); lk.position.set(0.25 + i * 0.12, 1.05 + Math.sin(i) * 0.05, -0.06); lk.rotation.y = i % 2 ? Math.PI / 2 : 0; fpiv.add(lk); }
      K.box(fpiv, 0.12, 0.14, 0.05, m.brass, 0.62, 0.92, -0.08);
      L.collider(-0.6, 12.9, 0.6, 13.15, GR - 0.35, GR + 2.3, true);
      L.examine([fpanel], 'Front door', 'The front door. Chains are wrapped through the handle and locked with a heavy padlock. I need something to cut through them.');

      // ---------- light fixtures ----------
      function fixture(kind, x, y, z, o) {
        o = o || {};
        const g = F.grp(root, x, y, z, 0);
        let glow, shadeMat = null, color = o.color || 0xffd29a, intensity = o.intensity || 1.15, dist = o.dist || 6.5;
        if (kind === 'bulb' || kind === 'red') {
          K.cyl(g, 0.004, 0.004, 0.4, m.black, 0, 0.2, 0, 4);
          shadeMat = K.basic(kind === 'red' ? 0xff4030 : 0xffe2a8);
          K.sphere(g, 0.035, shadeMat, 0, -0.02, 0, 10, 8);
          glow = K.glow(g, kind === 'red' ? 0xff3020 : 0xffc880, 0.7, 0, -0.02, 0, 0.8);
          if (kind === 'red') { color = 0xff3020; intensity = 1.0; }
        } else if (kind === 'shade') {
          K.cyl(g, 0.004, 0.004, 0.5, m.black, 0, 0.25, 0, 4);
          shadeMat = K.lam(0xd8c49a, { side: THREE.DoubleSide, emissive: 0x3a2a10 });
          K.cyl(g, 0.08, 0.22, 0.2, shadeMat, 0, -0.08, 0, 14, 1).material = shadeMat;
          glow = K.glow(g, 0xffc880, 0.9, 0, -0.18, 0, 0.6);
        } else if (kind === 'chandelier') {
          K.cyl(g, 0.006, 0.006, 0.5, m.brass, 0, 0.25, 0, 4);
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.015, 6, 20), m.brass); ring.rotation.x = Math.PI / 2; g.add(ring);
          shadeMat = K.basic(0xffe0a0);
          for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; K.cyl(g, 0.015, 0.015, 0.1, m.white, Math.cos(a) * 0.32, 0.05, Math.sin(a) * 0.32, 6); K.sphere(g, 0.018, shadeMat, Math.cos(a) * 0.32, 0.12, Math.sin(a) * 0.32, 6, 4); }
          glow = K.glow(g, 0xffc880, 1.3, 0, 0.1, 0, 0.6);
          intensity = o.intensity || 1.3; dist = o.dist || 8;
        } else if (kind === 'fluoro') {
          shadeMat = K.basic(0xe8f4ff);
          K.box(g, 1.2, 0.05, 0.12, m.dark, 0, 0.03, 0);
          K.box(g, 1.1, 0.03, 0.05, shadeMat, 0, -0.01, 0);
          glow = K.glow(g, 0xcfe0ff, 1.2, 0, -0.05, 0, 0.45);
          glow.scale.set(1.8, 0.4, 1);
          color = o.color || 0xd8e4ff; intensity = o.intensity || 1.2; dist = o.dist || 7;
        } else if (kind === 'lamp') { // table / floor lamp
          shadeMat = K.lam(0xd8c49a, { side: THREE.DoubleSide, emissive: 0x4a3418 });
          K.cyl(g, 0.012, 0.012, o.pole || 0.3, m.brass, 0, -(o.pole || 0.3) / 2, 0, 6);
          K.cyl(g, 0.08, 0.06, 0.03, m.brass, 0, -(o.pole || 0.3), 0, 10);
          K.cyl(g, 0.09, 0.16, 0.2, shadeMat, 0, 0.06, 0, 14, 1).material = shadeMat;
          glow = K.glow(g, 0xffc070, 0.7, 0, 0.0, 0, 0.7);
          intensity = o.intensity || 0.9; dist = o.dist || 5;
        }
        return L.fixture(x, y - 0.1, z, { color, intensity, dist, flicker: o.flicker || 0, glow, mat: kind === 'shade' || kind === 'lamp' ? null : shadeMat });
      }
      L.makePool(4);

      // ---------- windows (boarded, on outside walls) ----------
      const winMat = mat('win', () => K.basic(0x8a96a8, { map: T.window(false) }));
      const boardMat = mat('board', () => K.lam(0x8a7458, { map: T.planks() }));
      L.rooms.forEach((room) => (room.spec.win || []).forEach(([face, a]) => {
        const y = room.y + 1.5, inset = 0.012;
        const wg = groups[room.id];
        const put = (w, h, mtl, off, yy, rz) => {
          let o;
          if (face === 'n') o = K.box(wg, w, h, 0.02, mtl, a, yy, room.z0 + off);
          if (face === 's') o = K.box(wg, w, h, 0.02, mtl, a, yy, room.z1 - off);
          if (face === 'w') o = K.box(wg, 0.02, h, w, mtl, room.x0 + off, yy, a);
          if (face === 'e') o = K.box(wg, 0.02, h, w, mtl, room.x1 - off, yy, a);
          if (rz) { if (face === 'n' || face === 's') o.rotation.z = rz; else o.rotation.x = rz; }
          return o;
        };
        put(1.0, 1.3, winMat, inset, y);
        put(1.16, 0.08, trimMat(), 0.03, y - 0.69); put(1.16, 0.08, trimMat(), 0.02, y + 0.69);
        for (let i = 0; i < 4; i++) put(1.25, 0.13, boardMat, 0.05, y - 0.45 + i * 0.3, (i % 2 ? -1 : 1) * 0.06);
      }));

      // ---------- characters lying around (the Doctor's earlier "donors") ----------
      function corpse(pose, parent, x, y, z, ry, o) {
        o = o || {};
        const c = C.create({
          name: 'corpse', skin: o.skin || 0xa49c90, shirt: o.shirt || 0x8a8478, shirtMap: G.Tex.cloth('#a8a090', 60 + (o.seed || 0)), sleeve: o.sleeve || 'short',
          pants: o.pants || 0x3a3a40, shoes: o.shoes || 0x2a2622, hair: o.hair || 0x3a2a1c, heads: ['normal'],
        });
        C.rest(c); C.setEyes(c, !!o.eyesOpen);
        const P = c.parts;
        const holder = F.grp(parent, x, y, z, ry);
        if (pose === 'lie') {
          c.root.rotation.x = Math.PI / 2;
          c.root.position.set(0, 0.11, -0.9);
          P.shL.rotation.z = -0.12; P.shR.rotation.z = 0.12;
          P.head.rotation.y = 0.5; P.head.rotation.x = -0.1;
          P.ftL.rotation.x = -0.4; P.ftR.rotation.x = -0.5;
        } else if (pose === 'sit') {
          C.sit(c);
          c.root.position.set(0, (o.seat || 0.45) - 0.92 + 0.08, 0.05);
          P.torso.rotation.x = -0.35; P.torso.rotation.z = 0.12;
          P.head.rotation.x = -0.7; P.head.rotation.z = 0.35;
          P.shL.rotation.set(-0.1, 0, -0.15); P.shR.rotation.set(-0.05, 0, 0.25);
          P.elL.rotation.x = 0.3; P.elR.rotation.x = 0.1;
          P.knL.rotation.x = -1.3; P.knR.rotation.x = -1.45;
        } else if (pose === 'curl') { // lying on its side, knees pulled up
          P.legL.rotation.x = 1.3; P.legR.rotation.x = 1.1; P.knL.rotation.x = -1.8; P.knR.rotation.x = -1.6;
          P.shL.rotation.x = 1.2; P.shR.rotation.x = 1.0; P.elL.rotation.x = 1.4; P.elR.rotation.x = 1.6;
          P.torso.rotation.x = -0.4; P.head.rotation.x = -0.5;
          c.root.rotation.set(0, 0, Math.PI / 2);
          c.root.position.set(0.75, 0.14, 0);
        }
        if (o.port) { // previous donors have the same chest port
          const pt = new THREE.Group(); pt.position.set(-0.075, 0.4, -0.1); P.torso.add(pt);
          const pipe = K.cyl(pt, 0.017, 0.019, 0.06, K.mats.chrome, 0, 0, -0.03, 8); pipe.rotation.x = Math.PI / 2;
          const fl = K.cyl(pt, 0.045, 0.045, 0.01, K.mats.chrome, 0, 0, 0, 12); fl.rotation.x = Math.PI / 2;
        }
        holder.add(c.root);
        K.mergeStatic(c.root);
        return holder;
      }
      // body under a sheet with a toe tag
      function sheeted(parent, x, y, z, ry) {
        const g = F.grp(parent, x, y, z, ry);
        const sh = m.sheet;
        const b = K.sphere(g, 0.3, sh, 0, 0.1, 0.1, 14, 8); b.scale.set(0.85, 0.42, 2.4);
        const hd = K.sphere(g, 0.12, sh, 0, 0.12, -0.75, 10, 8); hd.scale.set(1, 0.8, 1.1);
        K.box(g, 0.66, 0.02, 1.95, sh, 0, 0.01, 0);
        [-0.07, 0.07].forEach((fx) => { const f = K.sphere(g, 0.04, K.lam(0xa49c90), fx, 0.08, 0.86, 8, 6); f.scale.set(0.8, 1.6, 0.8); });
        const tag = K.box(g, 0.05, 0.002, 0.08, K.lam(0xe0d8b8), 0.08, 0.05, 0.93); tag.rotation.set(0.6, 0.3, 0);
        return g;
      }

      // ---------- pickups & notes helpers ----------
      const P = (id, parent, x, y, z, o) => L.pickup(id, parent, x, y, z, o);
      const note = (key, parent, x, y, z, rot) => L.note(parent, x, y, z, rot, NOTES[key][0], NOTES[key][1]);

      // ======================= UPSTAIRS =======================
      // hall
      fixture('bulb', -5.6, UP + 2.25, 2.6, { flicker: 0.5 }); fixture('shade', 0.6, UP + 2.3, 2.6); fixture('bulb', 5.6, UP + 2.25, 2.6);
      F.rug(root, 0, UP, 2.6, 15, 1.0, 'red');
      const hallTable = F.table(L, root, 7.9, UP, 1.95, 0, { w: 0.9, d: 0.4, h: 0.8 });
      fixture('lamp', 8.1, UP + 1.12, 1.95, { pole: 0.3 });
      [-7.2, -1.9, 1.9, 7.2].forEach((x, i) => F.frame(root, x, UP + 1.6, 1.62, 0, i + 1));
      F.frame(root, -8.78, UP + 1.6, 2.6, Math.PI / 2, 5);
      F.trashBag(root, -8.3, UP, 3.2); F.trashBag(root, -7.9, UP, 3.25, 0.8);
      F.debris(root, -8.6, 1.8, 8.6, 3.4, UP, 30, 11);
      P('water', hallTable, 0.25, 0.83, 0.05);

      // Granny's bedroom
      const gr = byId.granny;
      fixture('shade', -5.3, UP + 2.3, -1.3, { flicker: 0.3 });
      F.bed(L, root, -5.5, UP, -2.95, 0, { w: 1.5, l: 2.0 });
      const granny = corpse('lie', root, -5.5, UP + 0.56, -2.95, Math.PI, { skin: 0xb0a8a0, shirt: 0xc8b8c8, sleeve: 'long', hair: 0xc8c4bc, pants: 0xc8b8c8, seed: 1 });
      granny.position.z = -2.75;
      K.box(root, 1.42, 0.06, 1.0, m.blanket, -5.5, UP + 0.68, -2.2); // blanket over her legs
      const ns1 = F.nightstand(L, root, -6.65, UP, -3.6, 0, { label: 'Nightstand drawer' });
      const ns2 = F.nightstand(L, root, -4.35, UP, -3.6, 0, { label: 'Nightstand drawer' });
      P('key', ns1.drawer.g, 0, ns1.drawer.floorY, 0.02, { container: ns1.drawer.it });
      fixture('lamp', -4.35, UP + 0.95, -3.6, { pole: 0.25, intensity: 0.7 });
      note('diary', ns2.g, 0.0, 0.64, 0.05, 0.3);
      const grDresser = F.dresser(L, root, -8.54, UP, -0.8, Math.PI / 2, { w: 1.2, mirror: true });
      P('water', grDresser.drawers[1].g, 0, grDresser.drawers[1].floorY, 0, { container: grDresser.drawers[1].it });
      P('watch', grDresser.drawers[3].g, 0, grDresser.drawers[3].floorY, 0, { container: grDresser.drawers[3].it });
      const wardrobe = F.wardrobe(L, root, -2.12, UP, -2.4, -Math.PI / 2);
      const rock = F.rockingChair(L, root, -7.6, UP, 0.5, 2.4);
      F.rug(root, -5.3, UP, -0.6, 2.6, 1.8, 'cream');
      F.frame(root, -5.5, UP + 1.75, -3.98, 0, 3, 0.5, 0.62);
      F.frame(root, -8.78, UP + 1.7, -2.6, Math.PI / 2, 6);
      F.debris(root, -8.4, -3.6, -2.2, 1.0, UP, 14, 12);

      // nursery
      fixture('shade', 5.3, UP + 2.3, -1.3, { flicker: 0.6 });
      F.crib(L, root, 6.9, UP, -3.3, 0);
      F.rockingHorse(L, root, 4.0, UP, -2.6, 0.6);
      const toy = F.toyChest(L, root, 8.38, UP, -1.0, -Math.PI / 2);
      P('fuse', toy.inside, 0, 0.02, 0, { container: toy.it });
      const nDress = F.dresser(L, root, 2.06, UP, -2.4, Math.PI / 2, { w: 0.9, rows: 3 });
      P('cassette', nDress.drawers[2].g, 0, nDress.drawers[2].floorY, 0, { container: nDress.drawers[2].it });
      P('teddy', root, 5.4, UP, 0.3, { rot: 2.4, hw: 0.4, hh: 0.3 });
      F.doll(L, root, 6.6, UP + 0.47, -3.3, 0.3, 0); F.doll(L, root, 7.2, UP + 0.47, -3.2, -0.4, 1);
      F.doll(L, root, 3.3, UP, -3.7, 0.2, 2);
      F.rug(root, 5.3, UP, -1.2, 2.4, 1.8, 'cream');
      for (let i = 0; i < 8; i++) K.box(root, 0.07, 0.07, 0.07, m.toy[i % 4], 4.2 + (i % 4) * 0.25, UP + 0.035 + Math.floor(i / 4) * 0.07, -0.6 + (i % 3) * 0.1).rotation.y = i;
      F.frame(root, 5.3, UP + 1.7, -3.98, 0, 9, 0.4, 0.5);

      // camera room (locked)
      fixture('bulb', -6.1, UP + 2.2, 6.0, { intensity: 0.7, flicker: 0.4 });
      const desk = F.securityDesk(L, root, -6.1, UP, 8.15, Math.PI);
      F.chair(L, root, -6.1, UP, 7.3, Math.PI, { seat: m.black });
      const cShelf = F.shelf(L, root, -8.6, UP, 5.4, Math.PI / 2, { w: 1.4, seed: 4 });
      P('lockpick', root, -8.55, UP + 1.13, 5.0, { rot: 0.5 });
      note('donors', root, -5.2, UP + 0.79, 7.85, 0.2);
      for (let i = 0; i < 9; i++) K.box(root, 0.1, 0.02, 0.065, m.black, -8.6, UP + 0.63 + (i % 3) * 0.02, 5.6 + Math.floor(i / 3) * 0.12);
      F.trashBag(root, -3.9, UP, 8.1);

      // study
      fixture('bulb', 6.1, UP + 2.2, 6.0, { intensity: 0.8 });
      const sdesk = F.table(L, root, 6.1, UP, 7.75, 0, { w: 1.6, d: 0.75, h: 0.78, mat: m.walnut, solid: false });
      K.box(sdesk, 0.5, 0.6, 0.65, m.walnut, -0.48, 0.42, 0); K.box(sdesk, 0.5, 0.6, 0.65, m.walnut, 0.48, 0.42, 0);
      const sd1 = F.drawer(L, sdesk, -0.48, 0.62, 0.02, 0.44, 0.16, 0.6, m.oak, { label: 'Desk drawer' });
      const sd2 = F.drawer(L, sdesk, 0.48, 0.62, 0.02, 0.44, 0.16, 0.6, m.oak, { label: 'Desk drawer', locked: 'pick' });
      F.drawer(L, sdesk, 0.48, 0.38, 0.02, 0.44, 0.2, 0.6, m.oak, { label: 'Desk drawer' });
      sdesk.rotation.y = Math.PI; L.solid(sdesk, 0.02);
      P('fuse', sd2.g, 0, sd2.floorY, 0, { container: sd2.it });
      P('water', sd1.g, 0, sd1.floorY, 0, { container: sd1.it });
      fixture('lamp', 6.6, UP + 1.05, 7.9, { pole: 0.25, color: 0xd8ffb0, intensity: 0.8 });
      K.box(root, 0.36, 0.14, 0.3, m.black, 5.9, UP + 0.88, 7.85); // typewriter
      note('doctor', root, 5.5, UP + 0.81, 7.6, -0.2);
      F.bookshelf(L, root, 8.62, UP, 4.6, -Math.PI / 2, { w: 1.1, seed: 5 });
      F.bookshelf(L, root, 3.58, UP, 6.8, Math.PI / 2, { w: 1.1, seed: 6 });
      F.armchair(L, root, 4.4, UP, 5.0, 2.4, { mat: m.red });
      const globe = K.sphere(root, 0.18, K.lam(0x6a8a6a, { map: T.cloth('#8aa080', 61) }), 7.9, UP + 1.0, 7.9, 12, 10);
      K.cyl(root, 0.02, 0.12, 0.8, m.walnut, 7.9, UP + 0.4, 7.9, 8);
      globe.rotation.z = 0.4;

      // landing
      fixture('chandelier', -0.6, UP + 2.2, 7.6, { flicker: 0.3 });
      const clock = F.clock(L, root, -2.95, UP, 9.6, Math.PI / 2);
      F.trashBag(root, 2.8, UP, 10.6); F.trashBag(root, 2.6, UP, 10.2, 0.75);
      F.armchair(L, root, -2.5, UP, 5.2, 2.0, { mat: m.olive });
      F.debris(root, -3.0, 4.0, 3.0, 10.8, UP, 16, 13);

      // ======================= GROUND FLOOR =======================
      // foyer
      fixture('chandelier', -0.9, GR + 2.45, 8.2);
      fixture('bulb', -1.0, GR + 2.5, 12.0, { flicker: 0.6 });
      F.rug(root, -1.0, GR, 9.0, 1.6, 4.5, 'red');
      const ftab = F.table(L, root, -2.95, GR, 9.5, Math.PI / 2, { w: 0.9, d: 0.35, h: 0.85 });
      P('lockpick', ftab, 0.2, 0.88, 0.0, { rot: 1.2 });
      K.cyl(root, 0.025, 0.025, 1.8, m.walnut, 2.8, GR + 0.9, 12.6, 6); // coat rack
      [0, 2, 4].forEach((a) => { const hk = K.box(root, 0.25, 0.02, 0.02, m.walnut, 2.8 + Math.cos(a) * 0.1, GR + 1.75, 12.6 + Math.sin(a) * 0.1); hk.rotation.y = a; });
      K.box(root, 0.3, 0.9, 0.08, m.black, 2.8, GR + 1.3, 12.5); // coat
      F.frame(root, -3.18, GR + 1.7, 7.5, Math.PI / 2, 7, 0.4, 0.55);
      F.trashBag(root, -2.7, GR, 12.4); F.trashBag(root, -2.2, GR, 12.6, 0.8);
      F.debris(root, -3.0, 4.0, 3.0, 12.8, GR, 22, 14);

      // living room (like the photo: fireplace, armchair, rug, trash bags)
      fixture('shade', 6.1, GR + 2.6, 8.4, { flicker: 0.4 });
      fixture('lamp', 8.3, GR + 1.5, 12.4, { pole: 1.45, intensity: 0.8 });
      const fire = F.fireplace(L, root, 8.58, GR, 8.4, -Math.PI / 2);
      L.fixture(8.0, GR + 0.3, 8.4, { color: 0xff6a2a, intensity: 0.45, dist: 3.5, flicker: 0.8, glow: fire.glow });
      F.rug(root, 6.4, GR, 8.4, 2.8, 2.2, 'cream', Math.PI / 2);
      F.armchair(L, root, 6.0, GR, 9.6, -2.2);
      corpse('sit', root, 6.0, GR, 9.6, -2.2, { shirt: 0x5a6a7a, port: true, seed: 2, hair: 0x5a4a3a });
      F.sofa(L, root, 4.0, GR, 8.4, Math.PI / 2, { w: 1.9 });
      const coffee = F.table(L, root, 5.4, GR, 7.4, 0, { w: 0.8, d: 0.5, h: 0.42 });
      K.cyl(coffee, 0.04, 0.03, 0.1, m.porcelain, 0.2, 0.5, 0, 8);
      const side = F.nightstand(L, root, 4.0, GR, 6.6, Math.PI / 2, { label: 'Side table drawer' });
      P('water', side.drawer.g, 0, side.drawer.floorY, 0, { container: side.drawer.it });
      const tv = F.tv(L, root, 7.8, GR, 4.25, -0.6);
      const lclock = F.clock(L, root, 5.0, GR, 4.05, 0);
      [[8.2, 4.4], [7.7, 4.3], [3.8, 12.5], [4.2, 12.7]].forEach(([x, z], i) => F.trashBag(root, x, GR, z, i % 2 ? 0.8 : 1));
      F.frame(root, 6.4, GR + 1.9, 12.98, Math.PI, 10, 0.5, 0.4);
      F.frame(root, 3.42, GR + 1.7, 10.2, Math.PI / 2, 8);
      F.debris(root, 3.6, 4.0, 8.6, 12.8, GR, 30, 15);
      const blood = K.lam(0x5a1410, { transparent: true, opacity: 0.6, depthWrite: false });
      [[8.77, 1.9, 7.2], [8.77, 1.5, 9.7]].forEach(([x, y, z]) => { const s = K.plane(root, 0.25, 0.3, blood, x, GR + y, z); s.rotation.y = -Math.PI / 2; });

      // dining room: dinner is served
      fixture('chandelier', -6.1, GR + 2.45, 6.6, { flicker: 0.25 });
      F.table(L, root, -6.1, GR, 6.6, Math.PI / 2, { w: 2.6, d: 1.05, h: 0.78, cloth: m.sheet });
      corpse('lie', root, -6.1, GR + 0.82, 6.6, 0, { shirt: 0xb8b0a0, port: true, seed: 3, eyesOpen: true });
      [-1.0, 0, 1.0].forEach((dz, i) => [-1, 1].forEach((s) => {
        F.chair(L, root, -6.1 + s * 0.85, GR, 6.6 + dz, s > 0 ? -Math.PI / 2 : Math.PI / 2, { solid: true, tipped: i === 2 && s > 0 });
        const pl = K.cyl(root, 0.11, 0.11, 0.01, m.porcelain, -6.1 + s * 0.38, GR + 0.83, 6.6 + dz, 14); pl.scale.set(1, 1, 1);
      }));
      [-1.25, 1.25].forEach((dz) => { K.cyl(root, 0.03, 0.04, 0.12, m.brass, -6.1, GR + 0.86, 6.6 + dz, 8); K.cyl(root, 0.015, 0.015, 0.14, m.white, -6.1, GR + 0.99, 6.6 + dz, 6); });
      const china = F.chinaCabinet(L, root, -8.55, GR, 5.2, Math.PI / 2);
      P('fuse', china.drawers[1].g, 0, china.drawers[1].floorY, 0, { container: china.drawers[1].it });
      F.frame(root, -6.1, GR + 1.9, 9.38, Math.PI, 11, 0.6, 0.45);
      F.rug(root, -6.1, GR, 6.6, 3.2, 2.4, 'red', Math.PI / 2);

      // kitchen
      fixture('fluoro', -6.1, GR + 2.8, 11.3, { flicker: 0.7, color: 0xf0f0d8 });
      const ctr = F.counter(L, root, -6.6, GR, 12.68, Math.PI, { w: 3.6, sinkAt: 2, stoveAt: 4, upper: true });
      P('lockpick', ctr.parts[2].g, 0, ctr.parts[2].floorY, 0, { container: ctr.parts[2].it });
      const fridge = F.fridge(L, root, -8.42, GR, 11.0, Math.PI / 2);
      P('water', fridge.g, -0.1, 0.86, 0.05, { container: fridge.door.it });
      P('water', fridge.g, 0.15, 1.26, 0.05, { container: fridge.door.it });
      F.table(L, root, -5.4, GR, 10.6, 0, { w: 1.1, d: 0.8, h: 0.76, mat: m.pine });
      F.chair(L, root, -5.4, GR, 11.25, Math.PI, { mat: m.pine, seat: m.olive });
      F.chair(L, root, -4.6, GR, 10.5, -Math.PI / 2, { mat: m.pine, seat: m.olive, tipped: true });
      F.trashBag(root, -3.8, GR, 12.6); F.trashBag(root, -3.9, GR, 10.0, 0.9);
      F.debris(root, -8.6, 9.8, -3.6, 12.8, GR, 20, 16);
      const knives = K.box(root, 0.4, 0.05, 0.02, m.dark, -7.6, GR + 1.5, 12.97);
      knives.scale.y = 1;

      // back hall
      fixture('bulb', 1.6, GR + 2.5, -1.0, { flicker: 0.5 }); fixture('bulb', -2.2, GR + 2.5, 3.0);
      F.frame(root, 3.18, GR + 1.7, -1.5, -Math.PI / 2, 12);
      const bhDress = F.dresser(L, root, -2.94, GR, -2.0, Math.PI / 2, { w: 1.0, rows: 2 });
      P('bandage', bhDress.drawers[0].g, 0, bhDress.drawers[0].floorY, 0, { container: bhDress.drawers[0].it });
      F.debris(root, -3.0, -3.8, 3.0, 3.4, GR, 14, 17);
      F.trashBag(root, 2.7, GR, -3.5);

      // laundry
      fixture('bulb', -6.1, GR + 2.5, -0.2, { flicker: 0.4 });
      F.washer(L, root, -8.45, GR, -2.8, Math.PI / 2); F.washer(L, root, -8.45, GR, -2.1, Math.PI / 2);
      const lshelf = F.shelf(L, root, -6.1, GR, -3.78, 0, { w: 1.6, seed: 8 });
      P('lockpick', root, -6.0, GR + 0.62, -3.75, { rot: 0.3 });
      P('water', root, -6.6, GR + 1.12, -3.75);
      const basket = K.cyl(root, 0.25, 0.2, 0.4, K.lam(0xa88a5a, { map: T.planks() }), -4.2, GR + 0.2, -3.3, 12);
      basket.scale.z = 0.8;
      for (let i = 0; i < 3; i++) { const sh = K.box(root, 0.7, 1.1, 0.01, m.sheet, -7.4 + i * 1.0, GR + 1.7, 1.0); sh.rotation.y = 0.05 * i; }
      K.cyl(root, 0.006, 0.006, 3.6, m.white, -6.4, GR + 2.25, 1.0, 4).rotation.z = Math.PI / 2;

      // sewing room
      fixture('shade', 6.1, GR + 2.6, -0.2, { flicker: 0.35 });
      F.sewingTable(L, root, 6.1, GR, -3.55, 0);
      F.chair(L, root, 6.1, GR, -2.95, Math.PI, { seat: m.red, solid: false });
      F.mannequin(L, root, 4.2, GR, -3.3, 0.6); F.mannequin(L, root, 8.2, GR, 2.8, -2.2);
      corpse('sit', root, 8.2, GR, -3.3, -Math.PI / 4 + Math.PI, { skin: 0xa8a098, shirt: 0x7a5a6a, sleeve: 'long', seed: 4, hair: 0x6a5040 });
      F.chair(L, root, 8.2, GR, -3.3, -Math.PI / 4 + Math.PI, { solid: true, seat: m.olive });
      const swDress = F.dresser(L, root, 3.66, GR, 1.6, Math.PI / 2, { w: 1.0, rows: 3 });
      P('lockpick', swDress.drawers[1].g, 0, swDress.drawers[1].floorY, 0, { container: swDress.drawers[1].it });
      for (let i = 0; i < 5; i++) K.box(root, 0.4, 0.06, 0.3, [m.red, m.blanket, m.olive, m.beige, m.floral][i], 5.0 + (i % 3) * 0.5, GR + 0.03 + Math.floor(i / 3) * 0.06, 2.6 + (i % 2) * 0.3).rotation.y = i;
      F.rug(root, 6.1, GR, -0.4, 2.2, 1.8, 'red');

      // ======================= BASEMENT =======================
      // corridor
      [3.0, -1.0, -5.0, -8.6].forEach((z) => fixture('fluoro', 0, BS + 2.85, z, { flicker: z === -5.0 ? 0.9 : 0.3, intensity: 0.9 }));
      K.cyl(root, 0.06, 0.06, 13.4, m.rust, 1.7, BS + 2.6, -3.2, 8).rotation.x = Math.PI / 2;
      K.cyl(root, 0.04, 0.04, 13.4, m.dark, 1.5, BS + 2.7, -3.2, 8).rotation.x = Math.PI / 2;
      const drag = K.lam(0x3a0c08, { transparent: true, opacity: 0.55, depthWrite: false });
      for (let i = 0; i < 6; i++) { const s = K.plane(root, 0.3, 0.9, drag, -0.6 + Math.sin(i) * 0.1, BS + 0.004, -4.0 - i * 0.9); s.rotation.x = -Math.PI / 2; }

      // morgue
      fixture('fluoro', -5.6, BS + 2.85, -5.0, { color: 0xd0e8ff, flicker: 0.6 }); fixture('fluoro', -5.6, BS + 2.85, -8.0, { color: 0xd0e8ff, intensity: 1.0 });
      const bd = F.bodyDrawers(L, root, -8.98, BS, -6.5, Math.PI / 2, { cols: 3, rows: 2 });
      bd.drawers.forEach((d, i) => { if (i !== 1 && i !== 3) sheeted(d.slab, 0, 0.02, 0, 0); });
      sheeted(bd.drawers[3].slab, 0, 0.02, 0.35, 0);
      P('fuse', bd.drawers[3].slab, 0.24, 0.03, 0.75, { container: bd.drawers[3].it });
      for (let i = 0; i < 6; i++) { const r = K.plane(root, 0.68, 0.6, K.basic(0x050505), -8.97, BS + 0.6 + Math.floor(i / 3) * 0.7, -7.25 + (i % 3) * 0.75); r.rotation.y = Math.PI / 2; }
      [[-5.0, -8.3], [-5.0, -5.4]].forEach(([x, z], i) => {
        F.steelTable(L, root, x, BS, z, Math.PI / 2);
        if (i === 0) sheeted(root, x, BS + 0.9, z, Math.PI / 2);
        else corpse('lie', root, x, BS + 0.9, z, Math.PI / 2, { shirt: 0xd8d4cc, sleeve: 'none', port: true, seed: 5, pants: 0x4a4a4a });
      });
      const cart = F.table(L, root, -3.2, BS, -8.8, 0, { w: 0.6, d: 0.4, h: 0.85, mat: m.steel });
      for (let i = 0; i < 4; i++) K.box(cart, 0.15, 0.005, 0.015, m.chrome, -0.15 + i * 0.1, 0.88, 0).rotation.y = i * 0.3;
      note('morgue', root, -3.3, BS + 0.88, -8.7, 0.4);
      K.cyl(root, 0.12, 0.12, 0.005, m.dark, -5.0, BS + 0.004, -6.9, 14);
      for (let i = 0; i < 4; i++) { const s = K.plane(root, 0.5, 0.5, drag, -5.0 + Math.sin(i * 2) * 0.6, BS + 0.004, -6.9 + Math.cos(i * 2) * 0.7); s.rotation.x = -Math.PI / 2; }

      // control room
      fixture('bulb', 5.6, BS + 2.5, -6.5, { flicker: 0.5 });
      const fuseBox = F.fuseBox(L, root, 8.9, BS, -6.5, -Math.PI / 2);
      note('power', root, 8.6, BS + 0.92, -7.6, -0.3);
      F.generator(L, root, 6.0, BS, -9.3, 0);
      const bench = F.table(L, root, 8.5, BS, -7.9, -Math.PI / 2, { w: 1.6, d: 0.6, h: 0.88, mat: m.pine, solid: false });
      const bd1 = F.drawer(L, bench, 0.4, 0.76, 0.02, 0.5, 0.14, 0.5, m.pine, { label: 'Workbench drawer' });
      F.drawer(L, bench, -0.4, 0.76, 0.02, 0.5, 0.14, 0.5, m.pine, { label: 'Workbench drawer' });
      L.solid(bench, 0.02);
      P('water', bd1.g, 0, bd1.floorY, 0, { container: bd1.it });
      F.shelf(L, root, 4.0, BS, -9.78, 0, { w: 1.6, seed: 9, mat: m.dark });
      for (let i = 0; i < 4; i++) K.cyl(root, 0.05, 0.05, 2.9, m.rust, 2.5 + i * 0.15, BS + 1.45, -3.3, 8);

      // boiler room
      fixture('bulb', -5.6, BS + 2.5, 0.4, { flicker: 0.6, color: 0xffb870 });
      F.boiler(L, root, -7.8, BS, -1.6, 0);
      const bshelf = F.shelf(L, root, -5.6, BS, 3.38, Math.PI, { w: 1.6, seed: 10, mat: m.dark });
      P('water', root, -5.2, BS + 0.62, 3.35);
      P('lockpick', root, -6.0, BS + 1.12, 3.36, { rot: 1 });
      [[-3.4, -2.2], [-3.0, -1.5], [-8.3, 2.8]].forEach(([x, z], i) => { const cr = K.box(root, 0.6, 0.5, 0.6, K.lam(0x8a7050, { map: T.planks() }), x, BS + 0.25, z); cr.rotation.y = i; L.solid(cr, 0.02); });
      for (let i = 0; i < 3; i++) K.cyl(root, 0.08, 0.08, 6.0, m.rust, -5.6, BS + 2.6 - i * 0.18, 0.4, 8).rotation.z = Math.PI / 2;

      // holding cells
      fixture('red', 5.6, BS + 2.5, 0.4, { flicker: 0.5 });
      F.cage(L, root, 8.15, BS, -1.9, -Math.PI / 2); F.cage(L, root, 8.15, BS, 0.4, -Math.PI / 2); F.cage(L, root, 8.15, BS, 2.7, -Math.PI / 2);
      corpse('curl', root, 8.0, BS, -1.9, 0.3, { shirt: 0x6a6a5a, seed: 6, port: true });
      note('pig', root, 5.4, BS, 2.6, 1.1);
      K.box(root, 0.7, 0.08, 1.4, m.mattress, 7.3, BS + 0.04, 2.7);
      K.cyl(root, 0.15, 0.12, 0.3, m.rust, 6.6, BS + 0.15, 0.1, 10);

      // ---------- security cameras around the house ----------
      const camSpots = [
        ['Upstairs Hall', 8.5, UP + 2.35, 3.4, -4, UP + 0.8, 2.4],
        ["Granny's Room", -2.1, UP + 2.35, 1.2, -6.5, UP + 0.6, -2.4],
        ['Nursery', 8.5, UP + 2.35, 1.2, 4.0, UP + 0.4, -2.2],
        ['Foyer', 2.9, GR + 2.65, 12.7, -0.8, GR + 0.6, 6.2],
        ['Living Room', 3.7, GR + 2.65, 4.1, 7.6, GR + 0.6, 10.5],
        ['Kitchen', -3.7, GR + 2.65, 9.9, -7.6, GR + 0.6, 12.0],
        ['Basement Corridor', 1.7, BS + 2.6, 3.3, -0.4, BS + 0.5, -8.0],
        ['Morgue', -2.5, BS + 2.6, -3.3, -7.2, BS + 0.5, -8.0],
      ];
      camSpots.forEach(([name, x, y, z, tx, ty, tz]) => {
        const cam = new THREE.PerspectiveCamera(62, 4 / 3, 0.05, 30);
        cam.position.set(x, y, z); cam.lookAt(tx, ty, tz);
        F.cctvCam(L, root, x, y + 0.05, z, Math.atan2(tx - x, tz - z));
        L.cams.push({ name, cam, room: L.roomAt(x, y - 2, z) });
      });

      // ---------- bathroom joins the house ----------
      if (bath.props.doorBlack) bath.props.doorBlack.visible = false;
      bath.interactables = bath.interactables.filter((it) => it.name !== 'door');
      bath.interactables.forEach((it) => {
        const t = { kind: it.pickup ? 'pickup' : 'examine', pickup: it.pickup, label: it.label, meshes: it.meshes, anchor: it.group || it.meshes[0], name: it.name, group: it.group, glint: it.glint, bathItem: it };
        if (it.pickup) { t.taken = false; it.levelIt = t; }
        L.add(t);
      });
      bath.colliders.forEach((c) => L.collider(c[0], c[1], c[2], c[3], UP - 0.35, UP + 2.6));

      // ---------- sort everything else into the room it stands in ----------
      const special = new Set(Object.values(groups).concat(DOORS.map((d) => d.group), [stairU, stairB]));
      const bb = new THREE.Box3(), cc = new V3();
      root.children.slice().forEach((o) => {
        if (special.has(o)) return;
        bb.setFromObject(o);
        if (bb.isEmpty()) return;
        bb.getCenter(cc);
        const r = L.rooms.find((rm) => cc.x >= rm.x0 - 0.05 && cc.x <= rm.x1 + 0.05 && cc.z >= rm.z0 - 0.05 && cc.z <= rm.z1 + 0.05 && cc.y >= rm.y - 0.3 && cc.y <= rm.y + rm.h + 0.3);
        if (r) groups[r.id].add(o);
      });

      // ---------- static geometry -> a few big meshes per room ----------
      L.interactables.forEach((it) => it.meshes.forEach((mm) => { mm.userData.keep = true; }));
      Object.values(groups).forEach((g) => K.mergeStatic(g));
      DOORS.forEach((d) => K.mergeStatic(d.group));
      K.mergeStatic(stairU); K.mergeStatic(stairB); K.mergeStatic(root);

      // only draw rooms you could see: yours, plus rooms through open doors (two deep)
      const vis2 = new Set();
      function cull(p) {
        const v1 = L.visibleRooms(p);
        vis2.clear(); v1.forEach((r) => vis2.add(r));
        L.adj.forEach((a) => {
          if (a.it && !a.it.open) return;
          if (v1.has(a.a)) vis2.add(a.b);
          if (v1.has(a.b)) vis2.add(a.a);
        });
        L.rooms.forEach((r) => { groups[r.id].visible = vis2.has(r); });
        DOORS.forEach((d) => { d.group.visible = vis2.has(byId[d.a]) || vis2.has(byId[d.b]); });
        stairU.visible = vis2.has(byId.landing) || vis2.has(byId.foyer);
        stairB.visible = vis2.has(byId.backhall) || vis2.has(byId.corridor);
        return vis2;
      }

      // ---------- per frame ----------
      L.tickers.push((dt, t) => {
        clock.pend.rotation.z = Math.sin(t * 2.6) * 0.18;
        lclock.pend.rotation.z = Math.sin(t * 2.6 + 1) * 0.18;
        rock.rock.rotation.x = Math.sin(t * 0.7) * 0.04;
        T.tickStatic();
      });

      const house = { L, root, byId, groups, cull, doors: doorObjs, desk, fuseBox, hemi, wardrobe, fridge, clockPos: new V3(-2.95, UP + 1, 9.6), lclockPos: new V3(5.0, GR + 1, 4.05) };
      // fridge light comes on when you open it
      L.tickers.push(() => { fridge.light.material.opacity = fridge.door.it.open ? 0.6 : 0; });
      return house;
    },
  };
})(window.Game);
