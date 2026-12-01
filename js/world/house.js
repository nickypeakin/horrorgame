// THE HOUSE. Two floors around the bathroom you wake up in.
//   Upstairs (y=0):    bathroom, hall, Granny's bedroom, nursery, sewing room, landing, guest bedroom,
//                      the balcony outside, and the Doctor's wing (morgue + electrical room), which you can
//                      only reach by going out across the balcony
//   Ground (y=-3.2):   foyer, living room, dining room, kitchen, back hall, laundry, control room (cameras),
//                      then behind a heavy locked door a long back corridor: library, office and the garage at the end
// Rooms are rectangles with a 0.2m wall gap between neighbours. Doors sit in those gaps.
(function (G) {
  const K = G.Kit, T = G.Tex, U = G.U, F = G.Furniture, C = G.Chars;
  const V3 = THREE.Vector3;
  const UP = 0, GR = -3.2;

  const ROOMS = [
    // ---------------- upstairs ----------------
    { id: 'bath', name: 'Bathroom', fy: UP, r: [-1.6, -1.4, 1.6, 1.4], h: 2.6, skip: true, step: 'tile', nav: [[0.6, 0.9]] },
    { id: 'hallU', name: 'Upstairs Hall', fy: UP, r: [-8.8, 1.6, 8.8, 3.6], h: 2.6, paper: 'mustard', wain: 'light', floor: 'wood', nav: [[-7.5, 2.6], [-4.6, 2.6], [-3.0, 2.6], [0.6, 2.6], [3.0, 2.6], [4.6, 2.6], [7.0, 2.6]] },
    { id: 'granny', name: "Granny's Bedroom", fy: UP, r: [-8.8, -4.0, -1.8, 1.4], h: 2.6, paper: 'rose', wain: 'light', floor: 'woodDark', nav: [[-3.0, 0.5], [-4.8, -0.6], [-7.2, -0.4]], win: [['n', -7.8]] },
    { id: 'nursery', name: 'Nursery', fy: UP, r: [1.8, -4.0, 8.8, 1.4], h: 2.6, paper: 'blue', wain: 'light', floor: 'wood', nav: [[3.0, 0.5], [5.0, -1.2], [7.0, 0.2]], win: [['n', 3.2]] },
    { id: 'sewing', name: 'Sewing Room', fy: UP, r: [-8.8, 3.8, -3.4, 8.6], h: 2.6, paper: 'rose', wain: 'light', floor: 'wood', nav: [[-4.6, 4.7], [-6.0, 6.2], [-5.0, 7.6]], win: [['w', 5.0]] },
    {
      id: 'landing', name: 'Landing', fy: UP, r: [-3.2, 3.8, 3.2, 13.0], h: 2.6, paper: 'cream', wain: 'light', floor: 'wood', holes: [[0.6, 5.0, 2.0, 10.6]], win: [['s', -1.4]],
      nav: [[-1.0, 4.5], [1.3, 4.5], [-1.6, 8.0], [-2.3, 10.4], [-0.5, 11.9], [1.4, 11.9], [2.65, 11.0], [2.65, 6.0], [2.65, 4.5]],
      links: [[0, 1], [0, 2], [2, 3], [3, 4], [2, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 1]],
    },
    { id: 'guest', name: 'Guest Bedroom', fy: UP, r: [-8.8, 8.8, -3.4, 13.0], h: 2.6, paper: 'teal', wain: 'light', floor: 'wood', nav: [[-4.3, 10.4], [-6.1, 12.2], [-7.6, 11.6]], win: [['w', 11.0]] },
    // the Doctor's wing: nailed shut from the landing, so the balcony is the only way in
    { id: 'morgue', name: 'Morgue', fy: UP, r: [3.4, 8.8, 8.8, 13.0], h: 2.6, base: true, tiles: true, nav: [[6.1, 12.3], [6.1, 10.9], [4.0, 9.7]], links: [[0, 1], [1, 2]] },
    { id: 'electrical', name: 'Electrical Room', fy: UP, r: [3.4, 3.8, 8.8, 8.6], h: 2.6, base: true, nav: [[4.0, 7.9], [4.6, 5.2], [7.2, 5.6]], links: [[0, 1], [1, 2]] },
    { id: 'balcony', name: 'Balcony', fy: UP, r: [-8.8, 13.2, 8.8, 14.8], h: 2.75, outdoor: true, walls: ['n'], step: 'wood', nav: [[-6.1, 14.0], [-2.0, 14.0], [2.0, 14.0], [6.1, 14.0]], win: [['n', -1.4]] },

    // ---------------- ground floor ----------------
    {
      id: 'foyer', name: 'Foyer', fy: GR, r: [-3.2, 3.8, 3.2, 13.0], h: 2.9, paper: 'cream', wain: 'light', floor: 'woodGrey', ceilHoles: [[0.6, 5.0, 2.0, 10.6]],
      nav: [[-0.8, 4.6], [-1.8, 6.9], [-1.6, 9.5], [-1.8, 11.7], [0.0, 11.6], [2.6, 11.6], [2.65, 7.0]],
      links: [[0, 1], [1, 2], [0, 2], [2, 3], [3, 4], [2, 4], [4, 5], [5, 6]],
    },
    { id: 'living', name: 'Living Room', fy: GR, r: [3.4, 3.8, 8.8, 13.0], h: 2.9, paper: 'cream', wain: 'light', floor: 'woodGrey', nav: [[4.4, 11.6], [4.75, 10.4], [4.75, 6.0], [6.8, 6.2]], win: [['s', 6.4], ['e', 11.2]] },
    { id: 'dining', name: 'Dining Room', fy: GR, r: [-8.8, 3.8, -3.4, 9.4], h: 2.9, paper: 'sage', wain: 'dark', floor: 'wood', win: [['w', 7.6]], nav: [[-4.3, 6.9], [-4.3, 8.6], [-6.1, 8.7], [-4.3, 4.6]] },
    { id: 'kitchen', name: 'Kitchen', fy: GR, r: [-8.8, 9.6, -3.4, 13.0], h: 2.9, paper: 'mustard', wain: 'tile', floor: 'checker', step: 'tile', win: [['w', 11.6]], nav: [[-6.1, 10.3], [-4.3, 11.7], [-7.6, 11.3]] },
    { id: 'backhall', name: 'Back Hall', fy: GR, r: [-3.2, -4.0, 3.2, 3.6], h: 2.9, paper: 'cream', wain: 'light', floor: 'wood', nav: [[-0.8, 3.0], [0, 0.6], [-2.4, 0.6], [2.4, 0.6], [0, -3.3]] },
    { id: 'laundry', name: 'Laundry', fy: GR, r: [-8.8, -4.0, -3.4, 3.6], h: 2.9, paper: 'mustard', wain: 'tile', floor: 'checker', step: 'tile', nav: [[-4.4, 0.6], [-6.0, -0.4], [-6.2, 2.6]], win: [['w', -1.0]] },
    // the security control room: camera monitors, and the key box with the garage key (id stays 'cams')
    { id: 'cams', name: 'Control Room', fy: GR, r: [3.4, -4.0, 8.8, 3.6], h: 2.9, paper: 'cream', wain: 'dark', floor: 'woodDark', nav: [[4.4, 0.6], [6.2, -0.8], [6.0, 1.9]], win: [['e', 0.0]] },
    // behind the heavy door: a long dark corridor with the library and the office off it, and the garage at the end
    { id: 'corridor', name: 'Back Corridor', fy: GR, r: [-1.4, -10.0, 1.4, -4.2], h: 2.9, paper: 'brown', wain: 'dark', floor: 'woodDark', nav: [[0, -4.9], [0, -7.1], [0, -9.4]] },
    {
      id: 'library', name: 'Library', fy: GR, r: [-8.8, -10.0, -1.6, -4.2], h: 2.9, paper: 'wine', wain: 'dark', floor: 'woodDark', win: [['w', -7.1]],
      nav: [[-2.4, -7.1], [-4.0, -8.2], [-7.0, -8.2], [-6.8, -5.6], [-4.4, -5.6]], links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]],
    },
    { id: 'office', name: 'Office', fy: GR, r: [1.6, -10.0, 8.8, -4.2], h: 2.9, paper: 'brown', wain: 'dark', floor: 'woodDark', win: [['e', -7.1]], nav: [[2.5, -7.1], [5.2, -7.6], [7.2, -6.4]] },
    {
      id: 'garage', name: 'Garage', fy: GR, r: [-4.6, -17.6, 4.6, -10.2], h: 3.0, base: true, win: [['e', -13.9]],
      nav: [[0, -11.0], [1.8, -12.0], [2.0, -15.2], [0, -16.9], [-3.7, -16.9], [-3.7, -13.4], [-3.7, -11.2]],
      links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [0, 3]],
    },
  ];
  const DOORS = [
    { id: 'bathDoor', a: 'bath', b: 'hallU', axis: 'z', c: 0.6, w: 0.8, existing: true, locked: 'pick' },
    { a: 'granny', b: 'hallU', axis: 'z', c: -3.0, w: 0.9, into: 'a' },
    { a: 'nursery', b: 'hallU', axis: 'z', c: 3.0, w: 0.9, into: 'a' },
    { a: 'hallU', b: 'sewing', axis: 'z', c: -4.6, w: 0.9, into: 'b' },
    { a: 'hallU', b: 'landing', axis: 'z', c: 0, w: 4.6, arch: true },
    { a: 'guest', b: 'landing', axis: 'x', c: 10.4, w: 0.9, into: 'a' },
    { id: 'guestBalcony', a: 'guest', b: 'balcony', axis: 'z', c: -6.1, w: 0.9, into: 'a', label: 'Balcony door' },
    { id: 'morgueBalcony', a: 'morgue', b: 'balcony', axis: 'z', c: 6.1, w: 0.9, into: 'a', label: 'Balcony door' },
    { id: 'electricalDoor', a: 'electrical', b: 'morgue', axis: 'z', c: 4.0, w: 0.9, into: 'a', locked: 'pick', metal: true },

    { a: 'foyer', b: 'living', axis: 'x', c: 11.6, w: 1.5, arch: true },
    { a: 'dining', b: 'foyer', axis: 'x', c: 6.9, w: 1.3, arch: true },
    { a: 'kitchen', b: 'foyer', axis: 'x', c: 11.7, w: 0.9, into: 'a' },
    { a: 'dining', b: 'kitchen', axis: 'z', c: -6.1, w: 1.0, into: 'b' },
    { a: 'backhall', b: 'foyer', axis: 'z', c: -0.8, w: 1.5, arch: true },
    { a: 'laundry', b: 'backhall', axis: 'x', c: 0.6, w: 0.9, into: 'a' },
    { id: 'camsDoor', a: 'backhall', b: 'cams', axis: 'x', c: 0.6, w: 0.9, into: 'b', locked: 'pick' },
    { id: 'backDoor', a: 'corridor', b: 'backhall', axis: 'z', c: 0, w: 1.0, into: 'a', locked: 'key:back', label: 'Heavy door', metal: true },
    { a: 'library', b: 'corridor', axis: 'x', c: -7.1, w: 1.0, into: 'a' },
    { a: 'corridor', b: 'office', axis: 'x', c: -7.1, w: 0.9, into: 'b' },
    { id: 'garageDoor', a: 'garage', b: 'corridor', axis: 'z', c: 0, w: 1.0, into: 'a', locked: 'key:garage', label: 'Garage door', metal: true },
  ];

  const NOTES = {
    diary: ['Granny’s Diary', 'Day 41.\n\nHerbert brings them in the van now. He wears that awful pig face so they never see him. The Doctor pays well for "fresh parts."\n\nI keep the house tidy for them. I made pie.\n\nThe new one in the bathroom cried all night. I turned my radio up.'],
    donors: ['Donor List', 'DONOR #014 — kidney — SOLD\nDONOR #015 — liver — SOLD\nDONOR #016 — corneas x2 — SOLD (pulled his line, bled out)\nDONOR #017 — ??? — keep alive.\n\n"The Doctor wants the rest of this one. Do NOT let #017 die."'],
    doctor: ['The Doctor’s Notes', 'The chest port keeps them alive between harvests. The valve is locked. Only I can open it, and I never leave what opens it lying around.\n\nRemind Herbert: the patient is NOT to be harmed. Bring him back to the bathroom if he wanders.'],
    pig: ['Scratched Note', 'he hears EVERYTHING\n\ndont run. dont slam things.\nwhen you hear him breathing\nHIDE\n\nthe wardrobes upstairs. he never checks.'],
    morgue: ['Autopsy Log', 'Subject #016.\nCause of death: pulled his own line at 3:12 AM.\nBled out in under a minute.\n\nI told him not to pull it.'],
    power: ['Power Panel', 'MAIN POWER — 4 FUSES REQUIRED.\n\nSpare fuses were hidden around the house after the last "guest" tried to use them.'],
    balcony: ['Note on the Dresser', 'The Doctor had the door to his morgue nailed shut from the landing side. Herbert says the smell was getting into the carpets.\n\nIf you need anything from in there, go out the guest room door and across the balcony.\n\nMind the boards out there. They rot in the rain.'],
    van: ['Note Taped to the Workbench', 'H —\n\nThe van stays in the garage. The keys stay with ME.\nHose out the back before you use it again.\nAnd keep the garage LOCKED.\n\n— D.'],
  };

  // ---------- material sets (shared so the merge pass can batch them) ----------
  const mcache = {};
  function mat(key, fn) { return mcache[key] || (mcache[key] = fn()); }
  // (bumpMap = the same picture: dark lines like grout, plank gaps and peeling edges read as dents)
  const lamB = (color, t, bump) => K.lam(color, { map: t, bumpMap: t, bumpScale: bump });
  const glossy = (t, bump, shine, spec) => K.phong(0xffffff, { map: t, bumpMap: t, bumpScale: bump, shininess: shine, specular: spec });
  function paperMat(style) { return mat('p' + style, () => lamB(0xffffff, T.wallpaper(style), 0.0025)); }
  function wainMat(kind) {
    if (kind === 'tile') return mat('wtile', () => glossy(T.tileWall(), 0.004, 45, 0x2a2a2a));
    return mat('w' + kind, () => lamB(0xffffff, T.wainscot(kind === 'dark' ? 'dark' : null), 0.005));
  }
  function floorMat(kind) {
    if (kind === 'checker') return mat('fchk', () => glossy(T.bathFloor(), 0.004, 40, 0x262626));
    if (kind === 'concrete') return mat('fcon', () => lamB(0x8a8880, T.concrete(), 0.006));
    // old varnished floorboards: a faint sheen where the lamps hit them
    return mat('f' + kind, () => glossy(T.woodFloor(kind === 'woodDark' ? 'dark' : kind === 'woodGrey' ? 'grey' : null), 0.005, 24, 0x1e1e1e));
  }
  const trimMat = () => G.Mat.painted('#d0c9b4');
  const darkTrim = () => G.Mat.wood('walnut');
  const ceilMat = () => mat('ceil', () => lamB(0xffffff, T.ceiling(), 0.002));
  const baseWall = () => mat('bwall', () => lamB(0xffffff, T.basementWall(), 0.005));
  const baseCeil = () => mat('bceil', () => lamB(0x707070, T.concrete(), 0.004));
  const sidingMat = () => mat('siding', () => lamB(0xb8bcb0, T.siding(), 0.004));
  const doorMat = () => mat('door', () => lamB(0xffffff, T.paintedDoor(), 0.003));
  const metalDoorMat = () => G.Mat.steel('dark');
  const boardMat = () => mat('board', () => K.lam(0x8a7458, { map: T.planks() }));

  G.House = {
    NOTES, DOORS,
    build(bath) {
      const scene = bath.scene;
      const L = G.Level(scene);
      const root = new THREE.Group(); root.name = 'house';
      scene.add(root);
      const FOG_IN = new THREE.Color(0x0b0907), FOG_OUT = new THREE.Color(0x141a24);
      scene.fog = new THREE.Fog(FOG_IN.getHex(), 3.5, 17);
      scene.background = scene.fog.color; // the night sky is the fog colour
      const hemi = new THREE.HemisphereLight(0x8a8070, 0x241a12, 0.3);
      scene.add(hemi);
      const byId = {};
      ROOMS.forEach((r) => {
        const room = { id: r.id, name: r.name, x0: r.r[0], z0: r.r[1], x1: r.r[2], z1: r.r[3], y: r.fy, h: r.h, step: r.step || (r.base ? 'concrete' : 'wood'), spec: r, openings: { n: [], s: [], w: [], e: [] }, nav: [], outdoor: !!r.outdoor };
        byId[r.id] = room;
        L.rooms.push(room);
      });

      // ---------- each room gets its own group so it can be hidden when you can't see it ----------
      const groups = {};
      ROOMS.forEach((r) => { const g = new THREE.Group(); g.name = 'room-' + r.id; root.add(g); groups[r.id] = g; });
      const ext = groups.balcony; // everything outside lives with the balcony (it's the only place you can see it from)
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
      // the front door and the big garage door are in outside walls
      byId.foyer.openings.s.push({ c: 0, w: 1.2, top: 2.3, front: true });
      byId.garage.openings.n.push({ c: -2.0, w: 2.8, top: 2.45, front: true });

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
        if (face === 'n') K.rbox(tgt, w, hh, depth, material, ac, yc, room.z0 + depth / 2);
        if (face === 's') K.rbox(tgt, w, hh, depth, material, ac, yc, room.z1 - depth / 2);
        if (face === 'w') K.rbox(tgt, depth, hh, w, material, room.x0 + depth / 2, yc, ac);
        if (face === 'e') K.rbox(tgt, depth, hh, w, material, room.x1 - depth / 2, yc, ac);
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

      const wallPieces = [];
      L.rooms.forEach((room) => {
        tgt = groups[room.id];
        const s = room.spec;
        const faces = { n: [room.x0, room.x1], s: [room.x0, room.x1], w: [room.z0, room.z1], e: [room.z0, room.z1] };
        const plain = s.base || s.outdoor;
        Object.keys(faces).forEach((face) => {
          if (s.walls && s.walls.indexOf(face) < 0) return; // the balcony only has the house wall behind it
          const [A0, A1] = faces[face];
          const ops = room.openings[face].map((d) => [d.c - d.w / 2, d.c + d.w / 2, d.top]).sort((p, q) => p[0] - q[0]);
          // solid pieces between openings
          const pieces = [];
          let cur = A0;
          ops.forEach(([o0, o1]) => { if (o0 > cur) pieces.push([cur, o0]); cur = Math.max(cur, o1); });
          if (cur < A1) pieces.push([cur, A1]);
          pieces.forEach(([a0, a1]) => wallCollider(face, room, a0, a1));
          if (s.skip) return;
          if (!s.outdoor) pieces.forEach(([a0, a1]) => wallPieces.push({ room, face, a0, a1 }));
          const wallM = s.outdoor ? sidingMat() : s.base ? (s.tiles ? wainMat('tile') : baseWall()) : paperMat(s.paper);
          const wainY = s.wain === 'tile' ? 1.25 : 0.95;
          const trim = s.wain === 'dark' ? darkTrim() : trimMat();
          const tile = s.outdoor ? 2.6 : 2.4;
          const build = (a0, a1, yb, yt, full) => {
            if (plain || !s.wain || !full) plane(face, room, a0, a1, room.y + yb, room.y + yt, wallM, plain ? tile : TW, plain ? tile : TW);
            else {
              plane(face, room, a0, a1, room.y, room.y + wainY, wainMat(s.wain), s.wain === 'tile' ? 2.0 : 0.9, s.wain === 'tile' ? 2.0 : 1.0);
              plane(face, room, a0, a1, room.y + wainY, room.y + yt, wallM);
              if (s.wain !== 'tile') strip(face, room, a0, a1, room.y + wainY - 0.02, room.y + wainY + 0.04, 0.035, trim);
            }
            if (full && !plain) strip(face, room, a0, a1, room.y, room.y + 0.13, 0.025, trim);
          };
          pieces.forEach(([a0, a1]) => build(a0, a1, 0, room.h, true));
          ops.forEach(([o0, o1, top]) => build(Math.max(o0, A0), Math.min(o1, A1), top, room.h, false));
          if (!plain) strip(face, room, A0, A1, room.y + room.h - 0.09, room.y + room.h, 0.06, trim);
        });
        if (s.skip || s.outdoor) return;
        // floor + ceiling
        const fm = s.base ? floorMat('concrete') : floorMat(s.floor);
        rectsMinusHoles(room.x0, room.z0, room.x1, room.z1, s.holes).forEach(([a, b, c, d]) => flat(a, b, c, d, room.y, fm, true, 2));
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
        const jm = d.metal ? F.mats().dark : jamb;
        // threshold floor + jamb linings across the wall gap
        if (alongX) {
          L.floor(d.c - w / 2, g0 - 0.02, d.c + w / 2, g1 + 0.02, y);
          if (!d.existing) {
            K.rbox(dg, w, 0.02, g1 - g0, floorMat('woodDark'), d.c, y + 0.005, gm);
            K.rbox(dg, 0.04, top, g1 - g0 + 0.04, jm, d.c - w / 2 - 0.02, y + top / 2, gm);
            K.rbox(dg, 0.04, top, g1 - g0 + 0.04, jm, d.c + w / 2 + 0.02, y + top / 2, gm);
            K.rbox(dg, w + 0.08, 0.04, g1 - g0 + 0.04, jm, d.c, y + top + 0.02, gm);
            [g0, g1].forEach((gz, k) => { // casings both sides
              const off = k ? 0.012 : -0.012;
              K.rbox(dg, 0.08, top + 0.08, 0.025, jm, d.c - w / 2 - 0.04, y + (top + 0.08) / 2, gz + off);
              K.rbox(dg, 0.08, top + 0.08, 0.025, jm, d.c + w / 2 + 0.04, y + (top + 0.08) / 2, gz + off);
              K.rbox(dg, w + 0.16, 0.08, 0.025, jm, d.c, y + top + 0.04, gz + off);
            });
          }
        } else {
          L.floor(g0 - 0.02, d.c - w / 2, g1 + 0.02, d.c + w / 2, y);
          K.rbox(dg, g1 - g0, 0.02, w, floorMat('woodDark'), gm, y + 0.005, d.c);
          K.rbox(dg, g1 - g0 + 0.04, top, 0.04, jm, gm, y + top / 2, d.c - w / 2 - 0.02);
          K.rbox(dg, g1 - g0 + 0.04, top, 0.04, jm, gm, y + top / 2, d.c + w / 2 + 0.02);
          K.rbox(dg, g1 - g0 + 0.04, 0.04, w + 0.08, jm, gm, y + top + 0.02, d.c);
          [g0, g1].forEach((gx, k) => {
            const off = k ? 0.012 : -0.012;
            K.rbox(dg, 0.025, top + 0.08, 0.08, jm, gx + off, y + (top + 0.08) / 2, d.c - w / 2 - 0.04);
            K.rbox(dg, 0.025, top + 0.08, 0.08, jm, gx + off, y + (top + 0.08) / 2, d.c + w / 2 + 0.04);
            K.rbox(dg, 0.025, 0.08, w + 0.16, jm, gx + off, y + top + 0.04, d.c);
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
          const panel = K.rbox(base, pw, ph, 0.045, d.metal ? metalDoorMat() : doorMat(), pw / 2, ph / 2, 0, 0, 0.012);
          [-1, 1].forEach((s2) => { K.sphere(base, 0.028, F.mats().brass, pw - 0.08, 0.95, s2 * 0.045, 8, 6); });
          if (d.locked) K.rbox(base, 0.05, 0.08, 0.06, F.mats().brass, pw - 0.08, 0.82, 0);
          if (d.metal) [0.5, 1.6].forEach((hy) => K.rbox(base, pw - 0.1, 0.05, 0.06, F.mats().dark, pw / 2, hy, 0));
          const col = alongX ? L.collider(d.c - w / 2, g0 - 0.02, d.c + w / 2, g1 + 0.02, y - 0.35, y + top, true) : L.collider(g0 - 0.02, d.c - w / 2, g1 + 0.02, d.c + w / 2, y - 0.35, y + top, true);
          it = L.door({ pivot: piv, meshes: [panel], angle: (alongX ? -sgn : sgn) * 1.7, collider: col, locked: d.locked || null, label: d.label || 'Door', anchor: panel });
        }
        d.it = it; it.spec = d;
        if (d.id) doorObjs[d.id] = it;
      });

      // which rooms join which (for lights and culling)
      DOORS.forEach((d) => L.adj.push({ a: byId[d.a], b: byId[d.b], it: d.it || null }));
      L.adj.push({ a: byId.landing, b: byId.foyer, it: null }); // open stairwell

      // ---------- path map ----------
      L.rooms.forEach((room) => {
        room.spec.nav.forEach(([x, z], i) => room.nav.push(L.node(room.id + i, x, room.y, z)));
        if (room.spec.links) room.spec.links.forEach(([i, j]) => L.link(room.nav[i], room.nav[j]));
        else for (let i = 0; i < room.nav.length; i++) for (let j = i + 1; j < room.nav.length; j++) L.link(room.nav[i], room.nav[j]);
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

      // ---------- stairs (landing down to the foyer) ----------
      const m = F.mats();
      const stepMat = G.Mat.wood('walnut');
      const stairU = new THREE.Group(); root.add(stairU);
      L.stair(0.6, 2.0, 5.0, 10.6, UP, GR);
      for (let i = 0; i < 16; i++) {
        const z0 = 5.0 + i * 0.35, top = UP - (i + 1) * 0.2;
        K.box(stairU, 1.4, top - GR - 0.04, 0.35, stepMat, 1.3, (top - 0.04 + GR) / 2, z0 + 0.175);
        K.rbox(stairU, 1.42, 0.05, 0.4, stepMat, 1.3, top - 0.025, z0 + 0.15, 0, 0.02); // rounded tread nosing
      }
      L.collider(0.5, 5.0, 0.6, 10.6, GR + 0.15, UP - 0.25, true); L.collider(2.0, 5.0, 2.1, 10.6, GR + 0.15, UP - 0.25, true);
      L.collider(0.6, 5.0, 2.0, 10.0, GR - 0.2, GR + 0.2, true); // under the stairs
      // railing around the stairwell on the landing (only blocks people standing upstairs)
      L.collider(0.5, 5.6, 0.62, 10.7, UP - 0.2, UP + 2.6); L.collider(1.98, 5.6, 2.1, 10.7, UP - 0.2, UP + 2.6); L.collider(0.5, 10.58, 2.1, 10.7, UP - 0.2, UP + 2.6);
      [[0.6, 5.0, 0.6, 10.6], [2.0, 5.0, 2.0, 10.6], [0.6, 10.6, 2.0, 10.6]].forEach(([x0, z0, x1, z1]) => {
        const len = Math.hypot(x1 - x0, z1 - z0), along = x0 === x1;
        K.rbox(stairU, along ? 0.07 : len, 0.07, along ? len : 0.07, m.walnut, (x0 + x1) / 2, UP + 0.95, (z0 + z1) / 2);
        for (let t = 0.1; t < len; t += 0.16) K.cyl(stairU, 0.016, 0.016, 0.9, m.walnut, along ? x0 : x0 + t, UP + 0.47, along ? z0 + t : z0, 6);
      });
      // banister down the open side of the stairs
      for (let i = 0; i < 16; i += 1) K.cyl(stairU, 0.016, 0.016, 0.9, m.walnut, 0.62, UP - (i + 1) * 0.2 + 0.45, 5.15 + i * 0.35, 6);
      const ban = K.rbox(stairU, 0.07, 0.07, Math.hypot(5.6, 3.2), m.walnut, 0.62, (UP + GR) / 2 + 0.88, 7.8);
      ban.rotation.x = Math.atan2(3.2, 5.6);
      K.rbox(stairU, 0.14, 1.1, 0.14, m.walnut, 0.62, GR + 0.55, 10.7);
      K.sphere(stairU, 0.09, m.walnut, 0.62, GR + 1.15, 10.7, 10, 8);
      // hole edges (floor thickness) so you can't see through the floor
      K.box(stairU, 1.4, 0.3, 0.02, darkTrim(), 1.3, UP - 0.15, 10.6); K.box(stairU, 0.02, 0.3, 5.6, darkTrim(), 0.6, UP - 0.15, 7.8); K.box(stairU, 0.02, 0.3, 5.6, darkTrim(), 2.0, UP - 0.15, 7.8);
      const sTop = L.node('stairUtop', 1.3, UP, 4.5), sBot = L.node('stairUbot', 1.3, GR, 11.2);
      L.link(sTop, sBot); L.link(sTop, nearestNav(byId.landing, 1.3, 4.4)); L.link(sBot, nearestNav(byId.foyer, 1.3, 11.4));

      // front door (chained shut)
      const fpiv = new THREE.Group(); fpiv.position.set(-0.6, GR, 12.99); groups.foyer.add(fpiv);
      const fpanel = K.rbox(fpiv, 1.2, 2.28, 0.07, mat('fdoor', () => lamB(0x5a4230, T.wood(), 0.004)), 0.6, 1.14, 0, 0, 0.015);
      for (let i = 0; i < 6; i++) { const lk = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 5, 10), m.dark); lk.position.set(0.25 + i * 0.12, 1.05 + Math.sin(i) * 0.05, -0.06); lk.rotation.y = i % 2 ? Math.PI / 2 : 0; fpiv.add(lk); }
      K.rbox(fpiv, 0.12, 0.14, 0.05, m.brass, 0.62, 0.92, -0.08);
      L.collider(-0.6, 12.9, 0.6, 13.15, GR - 0.35, GR + 2.3, true);
      L.examine([fpanel], 'Front door', 'The front door. Chains are wrapped through the handle and locked with a heavy padlock. I need something to cut through them.');

      // ---------- light fixtures ----------
      function fixture(kind, x, y, z, o) {
        o = o || {};
        const g = F.grp(root, x, y, z, o.ry || 0);
        let glow, shadeMat = null, color = o.color || 0xffd29a, intensity = o.intensity || 1.15, dist = o.dist || 6.5;
        if (kind === 'bulb' || kind === 'red') {
          K.cyl(g, 0.004, 0.004, 0.4, m.black, 0, 0.2, 0, 4);
          shadeMat = K.basic(kind === 'red' ? 0xff4030 : 0xffe2a8);
          K.sphere(g, 0.035, shadeMat, 0, -0.02, 0, 10, 8);
          glow = K.glow(g, kind === 'red' ? 0xff3020 : 0xffc880, 0.7, 0, -0.02, 0, 0.8);
          if (kind === 'red') { color = 0xff3020; intensity = 1.0; }
        } else if (kind === 'shade') {
          K.cyl(g, 0.004, 0.004, 0.5, m.black, 0, 0.25, 0, 4);
          shadeMat = K.lam(0xd8c49a, { map: T.fabric('linen'), side: THREE.DoubleSide, emissive: 0x3a2a10 });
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
          K.rbox(g, 1.2, 0.05, 0.12, m.dark, 0, 0.03, 0);
          K.rbox(g, 1.1, 0.03, 0.05, shadeMat, 0, -0.01, 0);
          glow = K.glow(g, 0xcfe0ff, 1.2, 0, -0.05, 0, 0.45);
          glow.scale.set(1.8, 0.4, 1);
          color = o.color || 0xd8e4ff; intensity = o.intensity || 1.2; dist = o.dist || 7;
        } else if (kind === 'lamp') { // table / floor lamp
          shadeMat = K.lam(0xd8c49a, { map: T.fabric('linen'), side: THREE.DoubleSide, emissive: 0x4a3418 });
          K.cyl(g, 0.012, 0.012, o.pole || 0.3, m.brass, 0, -(o.pole || 0.3) / 2, 0, 6);
          K.cyl(g, 0.08, 0.06, 0.03, m.brass, 0, -(o.pole || 0.3), 0, 10);
          K.cyl(g, 0.09, 0.16, 0.2, shadeMat, 0, 0.06, 0, 14, 1).material = shadeMat;
          glow = K.glow(g, 0xffc070, 0.7, 0, 0.0, 0, 0.7);
          intensity = o.intensity || 0.9; dist = o.dist || 5;
        } else if (kind === 'lantern') { // outside wall lantern (faces +z)
          shadeMat = K.basic(0xffd890);
          K.rbox(g, 0.03, 0.03, 0.16, m.black, 0, 0.17, -0.08);
          K.rbox(g, 0.16, 0.025, 0.16, m.black, 0, -0.12, 0);
          const cap = K.cyl(g, 0.0, 0.13, 0.1, m.black, 0, 0.16, 0, 4); cap.rotation.y = Math.PI / 4;
          [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => K.rbox(g, 0.015, 0.24, 0.015, m.black, sx * 0.07, 0, sz * 0.07));
          K.rbox(g, 0.08, 0.16, 0.08, shadeMat, 0, -0.01, 0);
          glow = K.glow(g, 0xffb860, 1.0, 0, 0, 0, 0.75);
          color = 0xffa850; intensity = o.intensity || 0.85; dist = o.dist || 6.5;
        }
        return L.fixture(x, y - 0.1, z, { color, intensity, dist, flicker: o.flicker || 0, glow, mat: kind === 'shade' || kind === 'lamp' ? null : shadeMat });
      }
      L.makePool(4);
      L.lightScale = 0.7; L.reach = 0.85; // a dark house: lamps light small pools and the rest falls into shadow

      // ---------- windows (boarded, on outside walls) ----------
      const winMat = mat('win', () => K.basic(0x8a96a8, { map: T.window(false) }));
      function windowAt(wg, face, x0, z0, x1, z1, a, y, out) {
        // out: +1 builds toward the inside of the room, -1 toward the outside
        const put = (w, h, d, mtl, off, yy, rz) => {
          let o;
          const s = out;
          if (face === 'n') o = K.rbox(wg, w, h, d, mtl, a, yy, z0 + s * off);
          if (face === 's') o = K.rbox(wg, w, h, d, mtl, a, yy, z1 - s * off);
          if (face === 'w') o = K.rbox(wg, d, h, w, mtl, x0 + s * off, yy, a);
          if (face === 'e') o = K.rbox(wg, d, h, w, mtl, x1 - s * off, yy, a);
          if (rz) { if (face === 'n' || face === 's') o.rotation.z = rz; else o.rotation.x = rz; }
          return o;
        };
        put(1.0, 1.3, 0.02, winMat, 0.012, y);
        put(1.16, 0.08, 0.05, trimMat(), 0.03, y - 0.69); put(1.16, 0.08, 0.05, trimMat(), 0.025, y + 0.69);
        put(0.07, 1.44, 0.04, trimMat(), 0.025, y).position[face === 'n' || face === 's' ? 'x' : 'z'] = a - 0.56;
        put(0.07, 1.44, 0.04, trimMat(), 0.025, y).position[face === 'n' || face === 's' ? 'x' : 'z'] = a + 0.56;
        for (let i = 0; i < 4; i++) put(1.25, 0.13, 0.03, boardMat(), 0.055, y - 0.45 + i * 0.3, (i % 2 ? -1 : 1) * 0.06);
      }
      L.rooms.forEach((room) => (room.spec.win || []).forEach(([face, a]) => {
        windowAt(groups[room.id], face, room.x0, room.z0, room.x1, room.z1, a, room.y + 1.5, 1);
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
          if (o.sprawl) { P.shL.rotation.z = -1.2; P.elL.rotation.x = 0.6; P.legR.rotation.z = 0.25; P.head.rotation.y = -0.9; }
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
        K.rbox(g, 0.66, 0.02, 1.95, sh, 0, 0.01, 0);
        [-0.07, 0.07].forEach((fx) => { const f = K.sphere(g, 0.04, K.lam(0xa49c90), fx, 0.08, 0.86, 8, 6); f.scale.set(0.8, 1.6, 0.8); });
        const tag = K.rbox(g, 0.05, 0.002, 0.08, K.lam(0xe0d8b8), 0.08, 0.05, 0.93); tag.rotation.set(0.6, 0.3, 0);
        return g;
      }

      // ---------- pickups, notes and pictures ----------
      const P = (id, parent, x, y, z, o) => L.pickup(id, parent, x, y, z, o);
      const note = (key, parent, x, y, z, rot, o) => L.note(parent, x, y, z, rot, NOTES[key][0], NOTES[key][1], o);
      // A picture on a wall. It moves itself along the wall if it would cover a door or a window.
      function pic(id, face, a, y, seed, w, h) {
        const r = byId[id]; w = w || 0.34; h = h || 0.42;
        const blocks = r.openings[face].map((d) => [d.c - d.w / 2 - 0.15, d.c + d.w / 2 + 0.15])
          .concat((r.spec.win || []).filter((q) => q[0] === face).map((q) => [q[1] - 0.72, q[1] + 0.72]));
        const half = w / 2 + 0.06;
        const [A0, A1] = face === 'n' || face === 's' ? [r.x0, r.x1] : [r.z0, r.z1];
        const bad = (c) => c - half < A0 + 0.1 || c + half > A1 - 0.1 || blocks.some(([b0, b1]) => c + half > b0 && c - half < b1);
        if (bad(a)) {
          let best = null;
          for (let k = 1; k < 200 && best === null; k++) [a + k * 0.05, a - k * 0.05].forEach((c) => { if (best === null && !bad(c)) best = c; });
          if (best === null) return null;
          a = best;
        }
        let x, z, ry;
        if (face === 'n') { x = a; z = r.z0 + 0.02; ry = 0; }
        if (face === 's') { x = a; z = r.z1 - 0.02; ry = Math.PI; }
        if (face === 'w') { x = r.x0 + 0.02; z = a; ry = Math.PI / 2; }
        if (face === 'e') { x = r.x1 - 0.02; z = a; ry = -Math.PI / 2; }
        return F.frame(groups[id], x, r.y + y, z, ry, seed, w, h);
      }
      // Hide under a bed (beds face north/south; you lie under it looking out of the east side).
      function underBed(id, bx, bz, w, l, eyeZ, out) {
        const hit = K.box(groups[id], w + 0.1, 0.36, l - 0.2, K.basic(0xffffff), bx, UP + 0.2, bz); hit.visible = false;
        L.add({ kind: 'hide', label: 'Hide under the bed', leave: 'Crawl out', under: true, dark: 0.2, pitch: -0.02, meshes: [hit], anchor: hit, eye: new V3(bx + w * 0.15, UP + 0.17, eyeZ), out, yaw: -Math.PI / 2 });
      }
      // a door that's been nailed shut (just for looks)
      function boardedDoor(tg, x, y, z, ry) {
        const g = F.grp(tg, x, y, z, ry);
        const panel = K.rbox(g, 0.86, 2.06, 0.04, doorMat(), 0, 1.03, 0.025, 0, 0.012);
        K.rbox(g, 0.08, 2.14, 0.03, trimMat(), -0.47, 1.07, 0.015); K.rbox(g, 0.08, 2.14, 0.03, trimMat(), 0.47, 1.07, 0.015);
        K.rbox(g, 1.02, 0.08, 0.03, trimMat(), 0, 2.12, 0.015);
        K.sphere(g, 0.028, m.brass, 0.34, 0.95, 0.06, 8, 6);
        for (let i = 0; i < 4; i++) {
          const b = K.rbox(g, 1.12, 0.14, 0.03, boardMat(), 0, 0.42 + i * 0.5, 0.065);
          b.rotation.z = (i % 2 ? -1 : 1) * 0.12;
          [-0.45, 0.45].forEach((nx) => K.sphere(g, 0.008, m.dark, nx, 0.42 + i * 0.5 + nx * (i % 2 ? 0.12 : -0.12), 0.082, 4, 3));
        }
        return { g, panel };
      }

      const drag = K.lam(0x3a0c08, { transparent: true, opacity: 0.5, depthWrite: false }); // dried blood smears

      // ======================= UPSTAIRS =======================
      // hall
      fixture('bulb', -5.6, UP + 2.25, 2.6, { flicker: 0.5 }); fixture('shade', 0.6, UP + 2.3, 2.6); fixture('bulb', 5.6, UP + 2.25, 2.6);
      F.rug(root, 0, UP, 2.6, 15, 1.0, 'red');
      const hallTable = F.table(L, root, 7.9, UP, 1.95, 0, { w: 0.9, d: 0.4, h: 0.8 });
      fixture('lamp', 8.1, UP + 1.12, 1.95, { pole: 0.3 });
      pic('hallU', 'n', 7.85, 1.75, 1); pic('hallU', 'n', -7.2, 1.6, 2); pic('hallU', 'n', -5.3, 1.6, 3); pic('hallU', 'n', -1.6, 1.6, 4); pic('hallU', 'n', 1.9, 1.6, 13);
      pic('hallU', 's', -7.0, 1.6, 14); pic('hallU', 's', -3.2, 1.65, 15, 0.3, 0.38); pic('hallU', 's', 3.2, 1.65, 16, 0.3, 0.38); pic('hallU', 's', 7.0, 1.6, 17);
      pic('hallU', 'w', 2.6, 1.6, 5);
      F.trashBag(root, -8.3, UP, 3.2); F.trashBag(root, -7.9, UP, 3.25, 0.8);
      F.debris(root, -8.6, 1.8, 8.6, 3.4, UP, 30, 11);
      P('water', hallTable, 0.25, 0.83, 0.05);
      P('map', hallTable, -0.2, 0.83, 0.0, { rot: 0.3 }); // the house map, right outside the bathroom

      // Granny's bedroom
      fixture('shade', -5.3, UP + 2.3, -1.3, { flicker: 0.3 });
      F.bed(L, root, -5.5, UP, -2.95, 0, { w: 1.5, l: 2.0 });
      underBed('granny', -5.5, -2.95, 1.5, 2.0, -2.5, new V3(-4.25, UP, -2.5));
      const granny = corpse('lie', root, -5.5, UP + 0.56, -2.95, Math.PI, { skin: 0xb0a8a0, shirt: 0xc8b8c8, sleeve: 'long', hair: 0xc8c4bc, pants: 0xc8b8c8, seed: 1 });
      granny.position.z = -2.75;
      K.rbox(root, 1.42, 0.06, 1.0, m.blanket, -5.5, UP + 0.68, -2.2); // blanket over her legs
      const ns1 = F.nightstand(L, root, -6.65, UP, -3.6, 0, { label: 'Nightstand drawer' });
      const ns2 = F.nightstand(L, root, -4.35, UP, -3.6, 0, { label: 'Nightstand drawer' });
      P('key', ns1.drawer.g, 0, ns1.drawer.floorY, 0.02, { container: ns1.drawer.it });
      fixture('lamp', -4.35, UP + 0.95, -3.6, { pole: 0.25, intensity: 0.7 });
      note('diary', ns2.g, 0.0, 0.64, 0.05, 0.3);
      P('flashlight', ns2.drawer.g, 0, ns2.drawer.floorY, 0.02, { container: ns2.drawer.it, rot: 0.25 });
      const grDresser = F.dresser(L, root, -8.54, UP, -0.8, Math.PI / 2, { w: 1.2, mirror: true });
      P('water', grDresser.drawers[1].g, 0, grDresser.drawers[1].floorY, 0, { container: grDresser.drawers[1].it });
      P('watch', grDresser.drawers[3].g, 0, grDresser.drawers[3].floorY, 0, { container: grDresser.drawers[3].it });
      const wardrobe = F.wardrobe(L, root, -2.12, UP, -2.4, -Math.PI / 2);
      const rock = F.rockingChair(L, root, -7.6, UP, 0.5, 2.4);
      F.rug(root, -5.3, UP, -0.6, 2.6, 1.8, 'cream');
      pic('granny', 'n', -5.5, 1.75, 3, 0.5, 0.62);
      pic('granny', 'w', -2.6, 1.7, 6);
      pic('granny', 's', -6.0, 1.6, 24);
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
      for (let i = 0; i < 8; i++) K.rbox(root, 0.07, 0.07, 0.07, m.toy[i % 4], 4.2 + (i % 4) * 0.25, UP + 0.035 + Math.floor(i / 4) * 0.07, -0.6 + (i % 3) * 0.1).rotation.y = i;
      pic('nursery', 'n', 5.3, 1.7, 9, 0.4, 0.5);
      pic('nursery', 's', 6.6, 1.6, 25);

      // sewing room (upstairs)
      fixture('shade', -6.1, UP + 2.3, 6.2, { flicker: 0.35 });
      F.sewingTable(L, root, -6.1, UP, 4.25, 0);
      F.chair(L, root, -6.1, UP, 4.85, Math.PI, { seat: m.red, solid: false });
      F.mannequin(L, root, -8.1, UP, 4.4, 0.6); F.mannequin(L, root, -3.9, UP, 8.1, -2.4);
      corpse('sit', root, -8.1, UP, 7.9, -Math.PI / 4, { skin: 0xa8a098, shirt: 0x7a5a6a, sleeve: 'long', seed: 4, hair: 0x6a5040 });
      F.chair(L, root, -8.1, UP, 7.9, -Math.PI / 4, { solid: true, seat: m.olive });
      const swDress = F.dresser(L, root, -8.54, UP, 6.4, Math.PI / 2, { w: 1.0, rows: 3 });
      P('lockpick', swDress.drawers[1].g, 0, swDress.drawers[1].floorY, 0, { container: swDress.drawers[1].it });
      for (let i = 0; i < 5; i++) K.rbox(root, 0.4, 0.06, 0.3, [m.red, m.blanket, m.olive, m.beige, m.floral][i], -6.4 + (i % 3) * 0.5, UP + 0.03 + Math.floor(i / 3) * 0.06, 7.4 + (i % 2) * 0.3).rotation.y = i;
      F.rug(root, -6.1, UP, 6.4, 2.2, 1.6, 'red');
      pic('sewing', 's', -5.4, 1.65, 35);

      // electrical room (fuse box) - in the Doctor's wing, behind a locked door off the morgue
      fixture('bulb', 6.1, UP + 2.25, 6.0, { flicker: 0.5 }); fixture('red', 4.4, UP + 2.3, 4.6, { flicker: 0.3 });
      const fuseBox = F.fuseBox(L, root, 8.7, UP, 5.4, -Math.PI / 2);
      F.generator(L, root, 6.0, UP, 4.2, 0);
      F.boiler(L, root, 8.15, UP, 4.35, 0);
      const bench = F.table(L, root, 3.72, UP, 5.2, Math.PI / 2, { w: 1.6, d: 0.6, h: 0.88, mat: m.pine, solid: false });
      const bd1 = F.drawer(L, bench, 0.4, 0.76, 0.02, 0.5, 0.14, 0.5, m.pine, { label: 'Workbench drawer' });
      F.drawer(L, bench, -0.4, 0.76, 0.02, 0.5, 0.14, 0.5, m.pine, { label: 'Workbench drawer' });
      L.solid(bench, 0.02);
      P('water', bd1.g, 0, bd1.floorY, 0, { container: bd1.it });
      note('power', bench, -0.3, 0.91, 0.0, 0.3);
      F.shelf(L, root, 8.6, UP, 7.7, -Math.PI / 2, { w: 1.2, seed: 9, mat: m.dark });
      // the back of the morgue's body fridge sticks out into this room
      K.rbox(groups.electrical, 2.42, 1.9, 2.08, G.Mat.steel(), 6.1, UP + 0.95, 7.76, 0, 0.04);
      K.rbox(groups.electrical, 0.9, 0.5, 0.06, m.dark, 6.1, UP + 1.25, 6.7);
      for (let i = 0; i < 4; i++) K.cyl(root, 0.05, 0.05, 2.6, m.rust, 3.6 + i * 0.15, UP + 1.3, 3.95, 8);
      K.cyl(root, 0.06, 0.06, 4.4, m.rust, 6.1, UP + 2.45, 3.95, 8).rotation.z = Math.PI / 2;

      // landing
      fixture('chandelier', -0.6, UP + 2.2, 7.6, { flicker: 0.3 });
      const clock = F.clock(L, root, -2.95, UP, 7.0, Math.PI / 2);
      F.trashBag(root, 2.8, UP, 12.6); F.trashBag(root, 2.6, UP, 12.2, 0.75);
      F.armchair(L, root, -2.5, UP, 5.0, 2.0, { mat: m.olive });
      F.debris(root, -3.0, 4.0, 3.0, 12.8, UP, 18, 13);
      const nailed = boardedDoor(groups.landing, 3.2, UP, 12.3, -Math.PI / 2);
      L.examine([nailed.panel], 'Nailed door', 'Somebody nailed this door shut with long nails and planks. There must be a room behind it... maybe there’s another way in.');
      pic('landing', 'w', 9.0, 1.6, 18); pic('landing', 'e', 7.5, 1.6, 28);

      // guest bedroom (second wardrobe to hide in, and the door out to the balcony)
      fixture('shade', -6.1, UP + 2.3, 10.9, { flicker: 0.45 });
      F.bed(L, root, -6.5, UP, 9.8, 0, { w: 1.4, l: 1.9, blanket: m.olive });
      underBed('guest', -6.5, 9.8, 1.4, 1.9, 10.3, new V3(-5.25, UP, 10.3));
      sheeted(root, -6.5, UP + 0.57, 9.95, 0);
      const gns = F.nightstand(L, root, -7.6, UP, 9.1, 0, { label: 'Nightstand drawer' });
      P('lockpick', gns.drawer.g, 0, gns.drawer.floorY, 0, { container: gns.drawer.it });
      fixture('lamp', -7.6, UP + 0.95, 9.1, { pole: 0.25, intensity: 0.6 });
      const wardrobe2 = F.wardrobe(L, root, -4.3, UP, 9.12, 0);
      const gDress = F.dresser(L, root, -8.54, UP, 12.0, Math.PI / 2, { w: 1.0, rows: 3 });
      P('bandage', gDress.drawers[0].g, 0, gDress.drawers[0].floorY, 0, { container: gDress.drawers[0].it });
      P('water', gDress.drawers[2].g, 0, gDress.drawers[2].floorY, 0, { container: gDress.drawers[2].it });
      note('balcony', gDress.g, 0.1, 0.95, 0.05, 0.2);
      F.rug(root, -6.1, UP, 11.4, 2.4, 1.6, 'red');
      F.chair(L, root, -4.0, UP, 12.4, -2.4);
      pic('guest', 'n', -6.5, 1.7, 29, 0.45, 0.36); pic('guest', 'e', 12.0, 1.6, 30); pic('guest', 's', -4.3, 1.6, 31); pic('guest', 's', -8.0, 1.6, 32);
      F.debris(root, -8.4, 10.8, -3.8, 12.8, UP, 12, 18);

      // morgue - the Doctor's room behind the nailed door (you can only get in across the balcony)
      fixture('fluoro', 6.1, UP + 2.55, 10.2, { color: 0xd0e8ff, flicker: 0.6 }); fixture('fluoro', 6.1, UP + 2.55, 12.2, { color: 0xd0e8ff, intensity: 1.0 });
      const bd = F.bodyDrawers(L, groups.morgue, 6.1, UP, 8.82, 0, { cols: 3, rows: 2 });
      bd.drawers.forEach((d, i) => { if (i !== 1 && i !== 3) sheeted(d.slab, 0, 0.02, 0, 0); });
      sheeted(bd.drawers[3].slab, 0, 0.02, -0.25, 0); // pushed back so the fuse at his feet shows when you pull it out
      P('fuse', bd.drawers[3].slab, 0.24, 0.03, 0.75, { container: bd.drawers[3].it });
      for (let i = 0; i < 6; i++) K.plane(groups.morgue, 0.68, 0.6, K.basic(0x050505), 6.1 + ((i % 3) - 1) * 0.75, UP + 0.6 + Math.floor(i / 3) * 0.7, 8.83);
      F.steelTable(L, root, 7.8, UP, 11.4, 0); sheeted(root, 7.8, UP + 0.9, 11.4, 0);
      F.steelTable(L, root, 4.4, UP, 11.6, 0);
      corpse('lie', root, 4.4, UP + 0.9, 11.6, 0, { shirt: 0xd8d4cc, sleeve: 'none', port: true, seed: 5, pants: 0x4a4a4a });
      const cart = F.table(L, root, 8.3, UP, 9.5, Math.PI / 2, { w: 0.6, d: 0.4, h: 0.85, mat: m.steel });
      for (let i = 0; i < 4; i++) K.rbox(cart, 0.15, 0.005, 0.015, m.chrome, -0.15 + i * 0.1, 0.88, 0).rotation.y = i * 0.3;
      note('morgue', cart, 0.0, 0.88, 0.05, 0.4);
      K.cyl(root, 0.12, 0.12, 0.005, m.dark, 6.1, UP + 0.004, 11.4, 14);
      for (let i = 0; i < 4; i++) { const s = K.plane(root, 0.5, 0.5, drag, 6.1 + Math.sin(i * 2) * 0.5, UP + 0.004, 11.4 + Math.cos(i * 2) * 0.6); s.rotation.x = -Math.PI / 2; }
      boardedDoor(groups.morgue, 3.4, UP, 12.3, Math.PI / 2);

      // the balcony
      fixture('lantern', -6.95, UP + 1.95, 13.33, { flicker: 0.4 });
      fixture('lantern', 6.95, UP + 1.95, 13.33, { flicker: 0.25 });
      fixture('bulb', 0, UP + 2.35, 14.1, { flicker: 0.7, intensity: 0.8, color: 0xffc890 });
      const brock = F.rockingChair(L, root, -2.6, UP, 13.85, 0.5);
      const btab = F.table(L, root, -1.7, UP, 13.65, 0, { w: 0.5, d: 0.5, h: 0.55, mat: m.pine });
      P('water', btab, 0.05, 0.58, 0.05);
      F.plant(root, 2.9, UP, 13.55); F.plant(root, -8.3, UP, 13.6); F.plant(root, 8.3, UP, 13.6);
      F.debris(root, -8.5, 13.4, 8.5, 14.6, UP, 26, 19);

      // ======================= GROUND FLOOR =======================
      // foyer
      fixture('chandelier', -0.9, GR + 2.45, 8.2);
      fixture('bulb', -1.0, GR + 2.5, 12.0, { flicker: 0.6 });
      F.rug(root, -1.0, GR, 9.0, 1.6, 4.5, 'red');
      const ftab = F.table(L, root, -2.95, GR, 9.5, Math.PI / 2, { w: 0.9, d: 0.35, h: 0.85 });
      P('lockpick', ftab, 0.2, 0.88, 0.0, { rot: 1.2 });
      K.cyl(root, 0.025, 0.025, 1.8, m.walnut, 2.8, GR + 0.9, 12.6, 6); // coat rack
      [0, 2, 4].forEach((a) => { const hk = K.rbox(root, 0.25, 0.02, 0.02, m.walnut, 2.8 + Math.cos(a) * 0.1, GR + 1.75, 12.6 + Math.sin(a) * 0.1); hk.rotation.y = a; });
      const coat = K.sphere(root, 0.2, mat('coat', () => K.lam(0x2a2a30, { map: T.fabric('tweed') })), 2.8, GR + 1.3, 12.52, 12, 10); coat.scale.set(0.8, 2.3, 0.45);
      pic('foyer', 'w', 9.5, 1.75, 7, 0.4, 0.55); pic('foyer', 'e', 7.0, 1.7, 21);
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
      F.tv(L, root, 7.8, GR, 4.25, -0.6);
      const lclock = F.clock(L, root, 5.0, GR, 4.05, 0);
      [[8.2, 4.4], [7.7, 4.3], [3.8, 12.5], [4.2, 12.7]].forEach(([x, z], i) => F.trashBag(root, x, GR, z, i % 2 ? 0.8 : 1));
      pic('living', 'w', 8.4, 1.62, 8, 0.6, 0.45);   // over the sofa
      pic('living', 'e', 8.4, 1.88, 10, 0.5, 0.4);   // over the mantel
      pic('living', 'n', 6.4, 1.7, 22);
      F.debris(root, 3.6, 4.0, 8.6, 12.8, GR, 30, 15);
      const blood = K.lam(0x5a1410, { transparent: true, opacity: 0.6, depthWrite: false });
      [[8.77, 1.9, 7.2], [8.77, 1.5, 9.7]].forEach(([x, y, z]) => { const s = K.plane(root, 0.25, 0.3, blood, x, GR + y, z); s.rotation.y = -Math.PI / 2; });

      // dining room: dinner is served
      fixture('chandelier', -6.1, GR + 2.45, 6.6, { flicker: 0.25 });
      F.table(L, root, -6.1, GR, 6.6, Math.PI / 2, { w: 2.6, d: 1.05, h: 0.78, cloth: m.sheet });
      corpse('lie', root, -6.1, GR + 0.82, 6.6, 0, { shirt: 0xb8b0a0, port: true, seed: 3, eyesOpen: true });
      [-1.0, 0, 1.0].forEach((dz, i) => [-1, 1].forEach((s) => {
        F.chair(L, root, -6.1 + s * 0.85, GR, 6.6 + dz, s > 0 ? -Math.PI / 2 : Math.PI / 2, { solid: true, tipped: i === 2 && s > 0 });
        K.cyl(root, 0.11, 0.11, 0.01, m.porcelain, -6.1 + s * 0.38, GR + 0.83, 6.6 + dz, 14);
      }));
      [-1.25, 1.25].forEach((dz) => { K.cyl(root, 0.03, 0.04, 0.12, m.brass, -6.1, GR + 0.86, 6.6 + dz, 8); K.cyl(root, 0.015, 0.015, 0.14, m.white, -6.1, GR + 0.99, 6.6 + dz, 6); });
      const china = F.chinaCabinet(L, root, -8.55, GR, 5.2, Math.PI / 2);
      P('water', china.drawers[1].g, 0, china.drawers[1].floorY, 0, { container: china.drawers[1].it });
      pic('dining', 'n', -6.1, 1.75, 23, 0.5, 0.4); pic('dining', 's', -4.4, 1.7, 11);
      F.rug(root, -6.1, GR, 6.6, 3.2, 2.4, 'red', Math.PI / 2);

      // kitchen
      fixture('fluoro', -6.1, GR + 2.8, 11.3, { flicker: 0.7, color: 0xf0f0d8 });
      const ctr = F.counter(L, root, -6.6, GR, 12.68, Math.PI, { w: 3.6, sinkAt: 2, stoveAt: 4, upper: true });
      P('lockpick', ctr.parts[2].g, 0, ctr.parts[2].floorY, 0, { container: ctr.parts[2].it });
      P('battery', ctr.parts[4].g, 0, ctr.parts[4].floorY, 0, { container: ctr.parts[4].it });
      const fridge = F.fridge(L, root, -8.42, GR, 10.2, Math.PI / 2);
      P('water', fridge.g, -0.1, 0.86, 0.05, { container: fridge.door.it });
      P('water', fridge.g, 0.15, 1.26, 0.05, { container: fridge.door.it });
      F.table(L, root, -4.4, GR, 10.3, 0, { w: 1.1, d: 0.8, h: 0.76, mat: m.pine });
      F.chair(L, root, -4.4, GR, 10.95, Math.PI, { mat: m.pine, seat: m.olive });
      F.chair(L, root, -5.25, GR, 10.1, -Math.PI / 2, { mat: m.pine, seat: m.olive, tipped: true });
      F.trashBag(root, -3.8, GR, 12.6); F.trashBag(root, -4.3, GR, 12.62, 0.85);
      F.debris(root, -8.6, 9.8, -3.6, 12.8, GR, 20, 16);
      K.rbox(root, 0.4, 0.05, 0.02, m.dark, -7.6, GR + 1.3, 12.97); // knife rack
      for (let i = 0; i < 4; i++) K.rbox(root, 0.025, 0.22, 0.004, m.chrome, -7.75 + i * 0.1, GR + 1.17, 12.955);

      // back hall
      fixture('bulb', 1.6, GR + 2.5, -1.0, { flicker: 0.5 }); fixture('bulb', -2.2, GR + 2.5, 3.0);
      pic('backhall', 'e', -1.5, 1.7, 12);
      pic('backhall', 'w', 1.8, 1.7, 33);
      const bhDress = F.dresser(L, root, -2.94, GR, -2.0, Math.PI / 2, { w: 1.0, rows: 2 });
      P('bandage', bhDress.drawers[0].g, 0, bhDress.drawers[0].floorY, 0, { container: bhDress.drawers[0].it });
      F.wheelchair(L, root, 2.35, GR, -3.1, -0.7);
      F.table(L, root, 2.95, GR, 2.4, Math.PI / 2, { w: 1.2, d: 0.4, h: 0.45, mat: m.walnut });
      K.plane(groups.backhall, 0.36, 0.12, K.lam(0xffffff, { map: T.label(['KEEP OUT'], '#c8b890', '#5a1010', 192, 64) }), 0, GR + 2.4, -3.98);
      for (let i = 0; i < 5; i++) { const s = K.plane(root, 0.3, 0.9, drag, 0.1 + Math.sin(i) * 0.12, GR + 0.004, -3.4 + i * 0.95); s.rotation.x = -Math.PI / 2; s.material = drag; }
      F.debris(root, -3.0, -3.8, 3.0, 3.4, GR, 14, 17);
      F.trashBag(root, 2.7, GR, 1.2);

      // laundry
      fixture('bulb', -6.1, GR + 2.5, -0.2, { flicker: 0.4 });
      F.washer(L, root, -8.45, GR, -2.8, Math.PI / 2); F.washer(L, root, -8.45, GR, -2.1, Math.PI / 2);
      F.shelf(L, root, -6.1, GR, -3.78, 0, { w: 1.6, seed: 8 });
      P('lockpick', root, -6.0, GR + 0.62, -3.75, { rot: 0.3 });
      P('water', root, -6.6, GR + 1.12, -3.75);
      P('battery', root, -5.4, GR + 0.62, -3.74, { rot: 0.5 });
      const basket = K.cyl(root, 0.25, 0.2, 0.4, K.lam(0xa88a5a, { map: T.planks() }), -4.2, GR + 0.2, -3.3, 12);
      basket.scale.z = 0.8;
      for (let i = 0; i < 3; i++) { const sh = K.rbox(root, 0.7, 1.1, 0.01, m.sheet, -7.4 + i * 1.0, GR + 1.7, 1.0); sh.rotation.y = 0.05 * i; }
      K.cyl(root, 0.006, 0.006, 3.6, m.white, -6.4, GR + 2.25, 1.0, 4).rotation.z = Math.PI / 2;
      pic('laundry', 'n', -4.4, 1.7, 34);

      // control room (ground floor, locked): the security monitors, and the garage key in the key box
      fixture('fluoro', 6.1, GR + 2.85, -1.6, { intensity: 1.1, flicker: 0.3, color: 0xe8f0e0 });
      fixture('bulb', 6.1, GR + 2.5, 2.0, { intensity: 0.9, flicker: 0.5 });
      const desk = F.securityDesk(L, root, 6.1, GR, -3.55, 0);
      F.chair(L, root, 6.1, GR, -2.7, Math.PI, { seat: m.black });
      note('donors', root, 5.2, GR + 0.79, -3.32, 0.2);
      F.shelf(L, root, 3.6, GR, -2.4, Math.PI / 2, { w: 1.4, seed: 4 });
      P('lockpick', root, 3.65, GR + 1.13, -2.8, { rot: 0.5 });
      for (let i = 0; i < 9; i++) K.rbox(root, 0.065, 0.02, 0.1, m.black, 3.6, GR + 0.63 + (i % 3) * 0.02, -2.2 + Math.floor(i / 3) * 0.12); // video tapes
      const keyBox = F.keyBox(L, groups.cams, 8.79, GR + 1.45, 2.0, -Math.PI / 2, { label: 'Key box' });
      K.rbox(keyBox.inside, 0.34, 0.015, 0.07, m.walnut, 0, -0.06, 0); // little shelf
      P('garageKey', keyBox.inside, 0.02, -0.052, 0, { rot: 0.2, hw: 0.3, hh: 0.26, container: keyBox.it });
      [-0.12, 0.12].forEach((kx, i) => { const fk = K.rbox(keyBox.inside, 0.008, 0.07, 0.006, K.phong(0xb08a3a, { shininess: 80 }), kx, 0.07, 0); fk.rotation.z = i ? 0.1 : -0.1; });
      F.sofa(L, root, 5.6, GR, 3.1, Math.PI, { w: 1.9, mat: m.olive }); // where he sits and watches the screens
      F.rug(root, 6.1, GR, 0.2, 2.4, 1.8, 'cream');
      F.trashBag(root, 8.3, GR, 3.1); F.trashBag(root, 8.0, GR, 3.3, 0.8);
      F.debris(root, 3.6, -3.0, 8.6, 3.4, GR, 18, 20);
      pic('cams', 's', 7.8, 1.7, 26); pic('cams', 'w', -0.9, 1.65, 34);

      // ---------------- behind the heavy door: the back corridor ----------------
      fixture('bulb', 0, GR + 2.5, -5.6, { flicker: 0.6 }); fixture('bulb', 0, GR + 2.5, -8.8, { flicker: 0.35, intensity: 0.9 });
      F.steelTable(L, root, -0.95, GR, -8.95, 0); sheeted(root, -0.95, GR + 0.9, -8.95, 0); // a gurney nobody came back for
      for (let i = 0; i < 6; i++) { const s = K.plane(root, 0.3, 0.9, drag, 0.25 + Math.sin(i * 1.3) * 0.12, GR + 0.004, -4.8 - i * 0.95); s.rotation.x = -Math.PI / 2; }
      K.cyl(root, 0.06, 0.06, 5.8, m.rust, 1.15, GR + 2.65, -7.1, 8).rotation.x = Math.PI / 2;
      K.cyl(root, 0.04, 0.04, 5.8, m.dark, 0.95, GR + 2.75, -7.1, 8).rotation.x = Math.PI / 2;
      pic('corridor', 'e', -5.2, 1.7, 36); pic('corridor', 'e', -9.0, 1.7, 37); pic('corridor', 'w', -5.2, 1.7, 38);
      K.plane(groups.corridor, 0.36, 0.12, K.lam(0xffffff, { map: T.label(['GARAGE'], '#c8b890', '#3a2a1a', 192, 64) }), 0, GR + 2.4, -9.98);

      // library
      fixture('chandelier', -5.2, GR + 2.45, -7.1, { flicker: 0.35, intensity: 1.1 });
      [-8.2, -7.1, -6.0, -4.9, -3.8, -2.7].forEach((x, i) => {
        F.bookshelf(L, root, x, GR, -9.83, 0, { w: 1.05, h: 2.4, seed: 20 + i });
        F.bookshelf(L, root, x, GR, -4.37, Math.PI, { w: 1.05, h: 2.4, seed: 30 + i });
      });
      [-8.9, -5.3].forEach((z, i) => {
        F.bookshelf(L, root, -8.63, GR, z, Math.PI / 2, { w: 1.05, h: 2.4, seed: 40 + i });
        F.bookshelf(L, root, -1.77, GR, z, -Math.PI / 2, { w: 1.05, h: 2.4, seed: 44 + i });
      });
      const ltab = F.table(L, root, -5.2, GR, -7.1, 0, { w: 1.8, d: 0.9, h: 0.78, mat: m.walnut });
      P('fuse', ltab, 0.5, 0.81, 0.12, { rot: 0.6 });
      fixture('lamp', -5.75, GR + 1.06, -7.25, { pole: 0.25, color: 0xc8ffb0, intensity: 0.75 });
      [[0.1, -0.15, 0.4], [-0.2, 0.25, -0.3]].forEach(([bx, bz, r]) => { const b = K.rbox(ltab, 0.3, 0.03, 0.22, m.paper, bx, 0.8, bz); b.rotation.y = r; });
      F.chair(L, root, -5.2, GR, -7.88, 0);
      F.chair(L, root, -5.0, GR, -6.2, Math.PI + 0.4, { tipped: true });
      F.armchair(L, root, -7.9, GR, -7.6, 1.3, { mat: m.red });
      const lglobe = K.sphere(root, 0.18, K.lam(0x6a8a6a, { map: T.cloth('#8aa080', 61) }), -7.6, GR + 1.0, -5.3, 12, 10);
      K.cyl(root, 0.02, 0.12, 0.8, m.walnut, -7.6, GR + 0.4, -5.3, 8); lglobe.rotation.z = -0.4;
      F.ladder(root, -2.6, GR, -8.6, Math.PI / 2, 2.2);
      corpse('lie', root, -3.2, GR, -5.5, 0, { shirt: 0x6a5a4a, sleeve: 'long', seed: 7, hair: 0x2a2018, sprawl: true });
      for (let i = 0; i < 9; i++) { const b = K.rbox(root, 0.16 + (i % 3) * 0.03, 0.04, 0.22, m.books[i % 6], -3.0 + Math.sin(i * 2.3) * 0.8, GR + 0.02 + (i % 2) * 0.04, -6.8 + Math.cos(i * 1.7) * 0.5); b.rotation.y = i * 0.9; }
      F.rug(root, -5.2, GR, -7.1, 3.4, 2.4, 'red');

      // the Doctor's office
      fixture('bulb', 5.2, GR + 2.5, -7.1, { intensity: 0.85, flicker: 0.2 });
      const sdesk = F.table(L, root, 5.2, GR, -9.35, 0, { w: 1.6, d: 0.75, h: 0.78, mat: m.walnut, solid: false });
      K.rbox(sdesk, 0.5, 0.6, 0.65, m.walnut, -0.48, 0.42, 0); K.rbox(sdesk, 0.5, 0.6, 0.65, m.walnut, 0.48, 0.42, 0);
      const sd1 = F.drawer(L, sdesk, -0.48, 0.62, 0.02, 0.44, 0.16, 0.6, m.oak, { label: 'Desk drawer' });
      const sd2 = F.drawer(L, sdesk, 0.48, 0.62, 0.02, 0.44, 0.16, 0.6, m.oak, { label: 'Desk drawer', locked: 'pick' });
      const sd3 = F.drawer(L, sdesk, 0.48, 0.38, 0.02, 0.44, 0.2, 0.6, m.oak, { label: 'Desk drawer' });
      L.solid(sdesk, 0.02);
      P('battery', sd3.g, 0, sd3.floorY, 0, { container: sd3.it });
      note('doctor', sd2.g, 0, sd2.floorY, 0, 0.1, { container: sd2.it });
      P('water', sd1.g, 0, sd1.floorY, 0, { container: sd1.it });
      fixture('lamp', 5.75, GR + 1.05, -9.55, { pole: 0.25, color: 0xd8ffb0, intensity: 0.8 });
      K.rbox(root, 0.36, 0.14, 0.3, m.black, 4.85, GR + 0.88, -9.45); // typewriter
      F.chair(L, root, 3.9, GR, -8.5, 2.6);
      [-9.0, -5.2].forEach((z, i) => {
        F.bookshelf(L, root, 1.77, GR, z, Math.PI / 2, { w: 1.05, seed: 5 + i });
        F.bookshelf(L, root, 8.63, GR, z, -Math.PI / 2, { w: 1.05, seed: 7 + i });
      });
      const files = F.dresser(L, root, 4.5, GR, -4.46, Math.PI, { w: 0.9, rows: 3 });
      P('bandage', files.drawers[1].g, 0, files.drawers[1].floorY, 0, { container: files.drawers[1].it });
      F.armchair(L, root, 7.6, GR, -5.3, -2.4, { mat: m.red });
      const globe = K.sphere(root, 0.18, K.lam(0x6a8a6a, { map: T.cloth('#8aa080', 61) }), 7.6, GR + 1.0, -9.4, 12, 10);
      K.cyl(root, 0.02, 0.12, 0.8, m.walnut, 7.6, GR + 0.4, -9.4, 8);
      globe.rotation.z = 0.4;
      pic('office', 'n', 3.0, 1.7, 39); pic('office', 'n', 7.3, 1.7, 40); pic('office', 's', 6.8, 1.7, 41);
      F.rug(root, 5.2, GR, -7.0, 3.0, 2.0, 'cream');

      // garage (at the far end of the back corridor; the key is in the control room)
      fixture('bulb', 1.2, GR + 2.7, -12.6, { flicker: 0.5, intensity: 0.95 });
      fixture('fluoro', -2.0, GR + 2.92, -15.6, { flicker: 0.85, intensity: 0.9, color: 0xe8f0ff });
      for (let z = -17.0; z < -10.4; z += 1.2) K.rbox(groups.garage, 9.2, 0.16, 0.08, m.walnut, 0, GR + 2.9, z);
      const van = G.Van.create();
      [van.spot, van.spot.target].concat(van.beams.map((b) => b.parent), van.glows, van.tails).forEach((o) => { if (o && o.parent) o.parent.remove(o); });
      van.group.position.set(-2.0, GR, -13.4);
      groups.garage.add(van.group);
      L.collider(-3.05, -16.15, -0.95, -10.64, GR - 0.35, GR + 2.1, true);
      const vanText = 'Their van. The same white van from the street. The doors are locked and the keys are gone. There’s a dark smear on the back bumper.';
      [-15.0, -11.9].forEach((vz) => { const hb = K.box(groups.garage, 2.15, 1.9, 2.8, K.basic(0xffffff), -2.0, GR + 1.0, vz); hb.visible = false; L.examine([hb], 'Van', vanText); });
      const wb = F.workbench(L, root, 4.27, GR, -12.0, -Math.PI / 2, { w: 2.0 });
      P('water', wb.drawer.g, 0, wb.drawer.floorY, 0, { container: wb.drawer.it });
      note('van', wb.g, 0.2, 0.93, 0.08, -0.2);
      const fz = F.freezer(L, root, 4.22, GR, -15.2, -Math.PI / 2);
      const wrap = K.sphere(fz.inside, 0.3, K.phong(0xb8c0c4, { shininess: 100, specular: 0xffffff }), 0, 0.17, 0, 14, 8); wrap.scale.set(2.0, 0.55, 0.78);
      K.rbox(fz.inside, 0.5, 0.03, 0.1, K.lam(0x4a3a2a), 0.2, 0.33, 0); // tape
      P('fuse', fz.inside, 0.25, 0.34, 0.05, { container: fz.it, rot: 0.4 });
      F.shelf(L, root, -4.4, GR, -12.0, Math.PI / 2, { w: 1.4, seed: 12, mat: m.dark });
      P('lockpick', root, -4.35, GR + 1.12, -12.2, { rot: 0.4 });
      P('battery', root, -4.35, GR + 0.62, -11.6, { rot: 1.2 });
      [2.3, 3.8].forEach((x) => F.cage(L, root, x, GR, -16.95, 0));
      corpse('curl', root, 2.05, GR, -16.95, 0, { shirt: 0x6a6a5a, seed: 6, port: true });
      K.rbox(root, 0.7, 0.08, 1.0, m.mattress, 3.8, GR + 0.09, -16.95);
      note('pig', root, 0.9, GR, -15.5, 1.1);
      F.drum(L, root, 1.0, GR, -17.2); F.drum(L, root, 0.95, GR, -16.55, G.Mat.painted('#7a2a20'));
      F.tires(L, root, -4.25, GR, -15.4, 4);
      F.hook(root, 1.0, GR + 2.98, -13.2, 1.1); F.hook(root, 1.0, GR + 2.98, -14.0, 0.85);
      const oil = K.lam(0x0a0806, { transparent: true, opacity: 0.55, depthWrite: false });
      [[-1.8, -13.0, 0.9], [-2.4, -15.0, 0.6], [0.5, -11.5, 0.4]].forEach(([x, z, r]) => { const s = K.plane(root, r * 1.4, r, oil, x, GR + 0.004, z); s.rotation.x = -Math.PI / 2; s.rotation.z = x; });
      const rdIn = F.rollerDoor(groups.garage, -2.0, GR, -17.6, 0, 2.8, 2.45, 0.05);
      L.collider(-3.4, -17.75, -0.6, -17.45, GR - 0.35, GR + 2.45, true);
      L.examine(rdIn.panels, 'Garage door', 'The big garage door. It’s padlocked on the outside and won’t lift more than an inch. Cold night air leaks under it.');

      // ---------- security cameras around the house (the first six are on the desk monitors) ----------
      const camSpots = [
        ['Upstairs Hall', 8.5, UP + 2.35, 3.4, -4, UP + 0.8, 2.4],
        ['Foyer', 2.9, GR + 2.65, 12.7, -0.8, GR + 0.6, 6.2],
        ['Kitchen', -3.7, GR + 2.65, 9.9, -7.6, GR + 0.6, 12.0],
        ['Garage', 4.3, GR + 2.75, -10.5, -2.0, GR + 0.5, -16.0],
        ['Balcony', 8.5, UP + 2.3, 14.6, -6.0, UP + 0.5, 13.8],
        ['Back Corridor', 1.2, GR + 2.6, -4.5, -0.3, GR + 0.4, -9.6],
        ["Granny's Room", -2.1, UP + 2.35, 1.2, -6.5, UP + 0.6, -2.4],
        ['Nursery', 8.5, UP + 2.35, 1.2, 4.0, UP + 0.4, -2.2],
        ['Library', -2.0, GR + 2.65, -4.5, -6.5, GR + 0.5, -9.0],
        ['Living Room', 3.7, GR + 2.65, 4.1, 7.6, GR + 0.6, 10.5],
        ['Morgue', 8.5, UP + 2.35, 12.7, 4.6, UP + 0.5, 9.4],
      ];
      camSpots.forEach(([name, x, y, z, tx, ty, tz]) => {
        const cam = new THREE.PerspectiveCamera(62, 4 / 3, 0.05, 40);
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

      // ======================= OUTSIDE (seen from the balcony) =======================
      buildOutside();
      function buildOutside() {
        const sid = sidingMat();
        const found = mat('found', () => lamB(0x7a766c, T.concrete(), 0.006));
        // Outline of a floor: the outside edges of all its rooms grown by 0.15 m (so wall gaps close up)
        function outline(rooms, pad) {
          const cs = 0.05;
          let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
          rooms.forEach((r) => { x0 = Math.min(x0, r.x0 - pad); z0 = Math.min(z0, r.z0 - pad); x1 = Math.max(x1, r.x1 + pad); z1 = Math.max(z1, r.z1 + pad); });
          x0 -= 0.2; z0 -= 0.2; x1 += 0.2; z1 += 0.2;
          const nx = Math.round((x1 - x0) / cs), nz = Math.round((z1 - z0) / cs);
          const cell = new Uint8Array(nx * nz);
          rooms.forEach((r) => {
            const i0 = Math.round((r.x0 - pad - x0) / cs), i1 = Math.round((r.x1 + pad - x0) / cs);
            const j0 = Math.round((r.z0 - pad - z0) / cs), j1 = Math.round((r.z1 + pad - z0) / cs);
            for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) cell[j * nx + i] = 1;
          });
          const at = (i, j) => (i >= 0 && j >= 0 && i < nx && j < nz ? cell[j * nx + i] : 0);
          const segs = [];
          for (let j = 0; j <= nz; j++) {
            let cur = null, start = 0;
            for (let i = 0; i <= nx; i++) {
              const a = at(i, j - 1), b = at(i, j);
              const f = i < nx ? (a && !b ? '+z' : !a && b ? '-z' : null) : null;
              if (f !== cur) { if (cur) segs.push({ f: cur, at: z0 + j * cs, a0: x0 + start * cs, a1: x0 + i * cs }); cur = f; start = i; }
            }
          }
          for (let i = 0; i <= nx; i++) {
            let cur = null, start = 0;
            for (let j = 0; j <= nz; j++) {
              const a = at(i - 1, j), b = at(i, j);
              const f = j < nz ? (a && !b ? '+x' : !a && b ? '-x' : null) : null;
              if (f !== cur) { if (cur) segs.push({ f: cur, at: x0 + i * cs, a0: z0 + start * cs, a1: z0 + j * cs }); cur = f; start = j; }
            }
          }
          return segs;
        }
        function sidePlane(sg, y0, y1, mtl, off, tile) {
          const w = sg.a1 - sg.a0, h = y1 - y0;
          if (w < 0.01 || h < 0.01) return;
          const geo = new THREE.PlaneGeometry(w, h);
          const uv = geo.attributes.uv, pos = geo.attributes.position;
          const flip = sg.f === '-z' || sg.f === '+x';
          for (let i = 0; i < pos.count; i++) {
            const lx = pos.getX(i) + w / 2, ly = pos.getY(i) + h / 2;
            uv.setXY(i, (flip ? -sg.a1 + lx : sg.a0 + lx) / tile, (y0 + ly) / tile);
          }
          const mm = new THREE.Mesh(geo, mtl);
          const ac = (sg.a0 + sg.a1) / 2, yc = (y0 + y1) / 2, o = off || 0;
          if (sg.f === '+z') mm.position.set(ac, yc, sg.at + o);
          if (sg.f === '-z') { mm.position.set(ac, yc, sg.at - o); mm.rotation.y = Math.PI; }
          if (sg.f === '+x') { mm.position.set(sg.at + o, yc, ac); mm.rotation.y = Math.PI / 2; }
          if (sg.f === '-x') { mm.position.set(sg.at - o, yc, ac); mm.rotation.y = -Math.PI / 2; }
          ext.add(mm);
        }
        // a wall with holes cut where outside doors are
        function sideWall(sg, y0, y1, mtl, off, tile, cuts) {
          const cs = (cuts || []).filter((c) => c.f === sg.f && Math.abs(c.at - sg.at) < 0.02 && c.a1 > sg.a0 && c.a0 < sg.a1).sort((p, q) => p.a0 - q.a0);
          let cur = sg.a0;
          cs.forEach((c) => {
            if (c.a0 > cur) sidePlane(Object.assign({}, sg, { a0: cur, a1: c.a0 }), y0, y1, mtl, off, tile);
            if (c.top < y1) sidePlane(Object.assign({}, sg, { a0: Math.max(c.a0, sg.a0), a1: Math.min(c.a1, sg.a1) }), c.top, y1, mtl, off, tile);
            cur = Math.max(cur, c.a1);
          });
          if (cur < sg.a1) sidePlane(Object.assign({}, sg, { a0: cur, a1: sg.a1 }), y0, y1, mtl, off, tile);
        }
        const upRooms = L.rooms.filter((r) => r.y === UP && !r.outdoor);
        outline(upRooms, 0.15).forEach((sg) => {
          if (sg.f === '+z' && Math.abs(sg.at - 13.15) < 0.02) return; // the balcony wall covers this one
          sideWall(sg, UP - 0.3, UP + 2.9, sid, 0, 2.6);
        });
        const grRooms = L.rooms.filter((r) => r.y === GR);
        const grCuts = [{ f: '-z', at: -17.75, a0: -3.4, a1: -0.6, top: GR + 2.45 }];
        outline(grRooms, 0.15).forEach((sg) => {
          sideWall(sg, GR - 0.32, UP - 0.3, sid, 0, 2.6, grCuts);
          sideWall(sg, GR - 0.32, GR + 0.3, found, 0.012, 2, grCuts);
        });
        // corners where the balcony wall meets the side walls
        [-8.875, 8.875].forEach((x) => K.box(ext, 0.15, 3.2, 0.2, sid, x, UP + 1.3, 13.1));
        // windows seen from outside
        L.rooms.forEach((room) => (room.spec.win || []).forEach(([face, a]) => {
          if (room.outdoor || room.id === 'landing') return;
          const o = 0.15;
          windowAt(ext, face, room.x0 - o, room.z0 - o, room.x1 + o, room.z1 + o, a, room.y + 1.5, -1);
        }));
        // outside of the garage door and the front door
        F.rollerDoor(ext, -2.0, GR, -17.72, Math.PI, 2.8, 2.45, 0.05);
        K.rbox(ext, 1.2, 2.28, 0.05, mat('fdoor', () => lamB(0x5a4230, T.wood(), 0.004)), 0, GR + 1.14, 13.17);

        // ---------- roofs ----------
        const shMat = (w, l) => mat('sh' + w.toFixed(1) + 'x' + l.toFixed(1), () => { const t = T.variant(T.shingles(), w / 1.4, l / 1.4); return lamB(0x9a9a98, t, 0.006); });
        const plankMat = (w, l) => mat('pk' + w.toFixed(1) + 'x' + l.toFixed(1), () => { const t = T.variant(T.planks(), w / 1.6, l / 1.6); return lamB(0x8a7458, t, 0.005); });
        function slabZ(x0, x1, zA, yA, zB, yB, mt, th) { // a sloped slab rising along z
          const len = Math.hypot(zB - zA, yB - yA), w = x1 - x0;
          const b = K.box(ext, w, th || 0.14, len, mt || shMat(w, len), (x0 + x1) / 2, (yA + yB) / 2, (zA + zB) / 2);
          b.rotation.x = -Math.atan2(yB - yA, zB - zA);
          return b;
        }
        // main gable roof over the upstairs
        slabZ(-9.3, 9.3, -4.65, 2.76, 4.5, 5.52);
        slabZ(-9.3, 9.3, 4.5, 5.52, 13.25, 2.86);
        K.rbox(ext, 18.7, 0.12, 0.2, m.dark, 0, 5.56, 4.5);
        [-1, 1].forEach((sgn) => {
          const sh = new THREE.Shape();
          const pts = [[-4.15, 2.88], [13.15, 2.88], [4.5, 5.46]].map(([z, y]) => [sgn > 0 ? -z : z, y]);
          sh.moveTo(pts[0][0], pts[0][1]); sh.lineTo(pts[1][0], pts[1][1]); sh.lineTo(pts[2][0], pts[2][1]); sh.closePath();
          const geo = new THREE.ShapeGeometry(sh);
          const uv = geo.attributes.uv, pos = geo.attributes.position;
          for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 2.6, pos.getY(i) / 2.6);
          const gm = new THREE.Mesh(geo, sid); gm.position.x = sgn * 8.95; gm.rotation.y = sgn * Math.PI / 2; ext.add(gm);
          K.rbox(ext, 0.1, 0.1, 0.1, m.walnut, sgn * 8.98, 4.6, 4.5); // little attic vent
        });
        // balcony roof (shingles on top, boards underneath) on posts
        slabZ(-9.2, 9.2, 13.12, 2.84, 15.2, 2.46);
        slabZ(-9.2, 9.2, 13.12, 2.74, 15.2, 2.36, plankMat(18.4, 2.1), 0.03);
        K.rbox(ext, 18.5, 0.18, 0.05, m.walnut, 0, 2.38, 15.22);
        [-8.8, -5.2, -1.5, 1.5, 5.2, 8.8].forEach((x) => {
          K.rbox(ext, 0.13, 2.5, 0.13, m.paint, x, UP + 1.25, 14.85);
          K.rbox(ext, 0.16, 0.12, 0.16, m.paint, x, UP + 0.06, 14.85);
          K.rbox(ext, 0.15, 3.1, 0.15, m.paint, x, GR + 1.55, 14.85); // porch posts below
          L.collider(x - 0.08, 14.77, x + 0.08, 14.93, UP - 0.3, UP + 2.5, true);
        });
        // balcony deck, railing and the porch underneath
        K.box(ext, 17.9, 0.25, 1.95, plankMat(17.9, 1.95), 0, UP - 0.125, 14.07);
        K.rbox(ext, 17.95, 0.06, 0.1, m.paint, 0, UP - 0.06, 15.03);
        K.rbox(ext, 17.7, 0.07, 0.1, m.paint, 0, UP + 1.0, 14.85);
        K.rbox(ext, 17.7, 0.05, 0.06, m.paint, 0, UP + 0.12, 14.85);
        for (let x = -8.6; x < 8.65; x += 0.16) if ([-5.2, -1.5, 1.5, 5.2].every((p) => Math.abs(x - p) > 0.09)) K.box(ext, 0.035, 0.86, 0.035, m.paint, x, UP + 0.56, 14.85);
        [-1, 1].forEach((sx) => {
          K.rbox(ext, 0.08, 0.07, 1.65, m.paint, sx * 8.8, UP + 1.0, 14.02);
          for (let z = 13.35; z < 14.8; z += 0.16) K.box(ext, 0.035, 0.86, 0.035, m.paint, sx * 8.8, UP + 0.56, z);
          L.collider(sx > 0 ? 8.72 : -8.95, 13.15, sx > 0 ? 8.95 : -8.72, 14.95, UP - 0.3, UP + 2.2);
        });
        L.collider(-8.95, 14.78, 8.95, 14.95, UP - 0.3, UP + 2.2);
        K.box(ext, 17.9, 0.3, 1.85, plankMat(17.9, 1.85), 0, GR - 0.15, 14.08); // porch floor
        [[15.25, GR - 0.1], [15.6, GR - 0.22]].forEach(([z, y]) => K.rbox(ext, 2.2, 0.12, 0.35, plankMat(2.2, 0.35), 0, y, z));
        // garage roof (slopes down to the west) and the flat roof over the back rooms
        K.box(ext, 9.7, 0.2, 7.85, shMat(9.7, 7.85), 0, -0.1, -13.9); // garage roof
        K.box(ext, 18.3, 0.2, 6.3, shMat(18.3, 6.3), 0, -0.2, -7.3);
        K.box(ext, 3.5, 0.2, 2.9, shMat(3.5, 2.9), 0, -0.2, -2.8);
        K.rbox(ext, 0.5, 1.4, 0.5, m.brick, -4.0, 5.2, 7.5); // chimney
        K.rbox(ext, 0.6, 0.1, 0.6, m.dark, -4.0, 5.95, 7.5);

        // ---------- the yard ----------
        const yard = K.plane(ext, 120, 120, mat('yard', () => K.lam(0x8a8a78, { map: T.variant(T.grass(), 40, 40) })), -4, GR - 0.3, 6);
        yard.rotation.x = -Math.PI / 2;
        const drive = K.plane(ext, 3.6, 34, mat('drive', () => K.lam(0x6a6458, { map: T.variant(T.dirt(), 1.5, 10) })), -2.0, GR - 0.29, -34.75);
        drive.rotation.x = -Math.PI / 2;
        const path = K.plane(ext, 1.6, 30, mat('fpath', () => K.lam(0x6a6458, { map: T.variant(T.dirt(), 1, 10) })), 0, GR - 0.29, 30.9);
        path.rotation.x = -Math.PI / 2;
        // pine trees all around (instanced, so they're cheap)
        const R = U.rng(77), N = 130;
        const trunkGeo = new THREE.CylinderGeometry(0.12, 0.26, 6, 6); trunkGeo.translate(0, 3, 0);
        const coneGeos = [[2.1, 3.2, 2.9], [1.7, 2.9, 4.5], [1.15, 2.5, 6.0]].map(([r, h, y]) => { const c = new THREE.ConeGeometry(r, h, 8); c.translate(0, y, 0); return c; });
        const trunks = new THREE.InstancedMesh(trunkGeo, K.lam(0x3a2e24, { map: T.bark() }), N);
        const leafMat = K.lam(0xffffff);
        const cones = coneGeos.map((geo) => new THREE.InstancedMesh(geo, leafMat, N));
        const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new V3(), pp = new V3(), col = new THREE.Color(), upv = new V3(0, 1, 0);
        let n = 0, guard = 0;
        while (n < N && guard++ < 5000) {
          const a = R() * Math.PI * 2, rad = 14 + R() * 30;
          const x = Math.cos(a) * rad, z = -1 + Math.sin(a) * rad * 1.15;
          if (x > -12 && x < 12 && z > -20 && z < 18) continue; // the house
          if (x > -5 && x < 1 && z < -17) continue; // driveway
          if (Math.abs(x) < 2.2 && z > 12) continue; // front path
          const s2 = 0.8 + R() * 0.7;
          pp.set(x, GR - 0.3, z); q.setFromAxisAngle(upv, R() * 6.28); sc.set(s2, s2 * (0.9 + R() * 0.4), s2);
          m4.compose(pp, q, sc);
          trunks.setMatrixAt(n, m4);
          col.setRGB(0.1 + R() * 0.05, 0.15 + R() * 0.06, 0.11 + R() * 0.04);
          cones.forEach((c) => { c.setMatrixAt(n, m4); c.setColorAt(n, col); });
          n++;
        }
        trunks.count = n; cones.forEach((c) => { c.count = n; c.instanceColor.needsUpdate = true; });
        ext.add(trunks); cones.forEach((c) => ext.add(c));
        // a dead tree with a rope swing in the front yard
        const bark = K.lam(0x2e261e, { map: T.bark() });
        const dt = F.grp(ext, 5.5, GR - 0.3, 22, 0.4);
        K.cyl(dt, 0.18, 0.32, 5.5, bark, 0, 2.75, 0, 8);
        [[0.9, 3.6, 0.5, 2.2], [-0.8, 4.2, -0.6, 1.8], [0.2, 5.0, 0.9, 1.5]].forEach(([bx, by, rz, l]) => { const br = K.cyl(dt, 0.05, 0.11, l, bark, bx, by, 0, 6); br.rotation.z = rz * -1.4; });
        const rope = K.lam(0x8a7650);
        [-0.25, 0.25].forEach((rx) => K.cyl(dt, 0.012, 0.012, 2.9, rope, 1.35 + rx, 2.05, 0, 4));
        const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.11, 8, 16), K.mats.rubber); tire.position.set(1.35, 0.7, 0); dt.add(tire);
        // the moon behind the clouds
        K.glow(ext, 0xb8c8e8, 22, -40, 34, 80, 0.55);
        K.glow(ext, 0xe8eef8, 6, -40, 34, 80, 0.9);
      }

      // ---------- sort everything else into the room it stands in ----------
      const special = new Set(Object.values(groups).concat(DOORS.map((d) => d.group), [stairU]));
      const bb = new THREE.Box3(), cc = new V3(), unsorted = [];
      root.children.slice().forEach((o) => {
        if (special.has(o)) return;
        bb.setFromObject(o);
        if (bb.isEmpty()) return;
        bb.getCenter(cc);
        const r = L.rooms.find((rm) => cc.x >= rm.x0 - 0.05 && cc.x <= rm.x1 + 0.05 && cc.z >= rm.z0 - 0.05 && cc.z <= rm.z1 + 0.05 && cc.y >= rm.y - 0.3 && cc.y <= rm.y + rm.h + 0.3);
        if (r) groups[r.id].add(o); else unsorted.push(o);
      });

      // ---------- soft shadows under furniture + darker corners (fake ambient occlusion) ----------
      buildShadows();
      G.Atmos.grime(L, groups, wallPieces); // stains, mould, cracks, handprints, dirt, boot prints
      G.Atmos.moonlight(L, groups); // light through the gaps in the window boards
      function buildShadows() {
        const quads = {};
        const add = (id, kind, pts) => {
          const q = ((quads[id] = quads[id] || { s: { p: [], i: [] }, a: { p: [], i: [] } }))[kind];
          const b = q.p.length / 3;
          pts.forEach((pt) => q.p.push(pt[0], pt[1], pt[2]));
          q.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
        };
        // under each piece of furniture that stands on a floor
        const inRoom = (x, z, y) => L.rooms.find((r) => !r.spec.skip && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1 && Math.abs(y - r.y) < 0.3);
        const shadow = (x0, z0, x1, z1, y, grow) => {
          const r = inRoom((x0 + x1) / 2, (z0 + z1) / 2, y);
          if (!r) return;
          x0 = Math.max(r.x0, x0 - grow); z0 = Math.max(r.z0, z0 - grow); x1 = Math.min(r.x1, x1 + grow); z1 = Math.min(r.z1, z1 + grow);
          if (x1 - x0 < 0.05 || z1 - z0 < 0.05) return;
          const yy = r.y + 0.009;
          add(r.id, 's', [[x0, yy, z0], [x1, yy, z0], [x1, yy, z1], [x0, yy, z1]]);
        };
        L.solids.forEach((b) => {
          const h = b.max.y - b.min.y;
          if (h < 0.12 || h > 3.2) return;
          shadow(b.min.x, b.min.z, b.max.x, b.max.z, b.min.y, 0.06 + Math.min(0.2, h * 0.08));
        });
        shadow(-3.05, -16.15, -0.95, -10.64, GR, 0.25); // the van
        // where walls meet the floor and the ceiling
        const W = 0.32, Hh = 0.3;
        wallPieces.forEach(({ room, face, a0, a1 }) => {
          const y0 = room.y + 0.005, y1 = room.y + room.h - 0.005, id = room.id;
          // point on the wall at distance a along it and offset d into the room, height y
          const P = (a, d, y) => {
            if (face === 'n') return [a, y, room.z0 + d];
            if (face === 's') return [a, y, room.z1 - d];
            if (face === 'w') return [room.x0 + d, y, a];
            return [room.x1 - d, y, a];
          };
          add(id, 'a', [P(a0, 0.004, y0), P(a1, 0.004, y0), P(a1, W, y0), P(a0, W, y0)]); // floor next to the wall
          add(id, 'a', [P(a0, 0.004, y0), P(a1, 0.004, y0), P(a1, 0.004, y0 + Hh), P(a0, 0.004, y0 + Hh)]); // bottom of the wall
          add(id, 'a', [P(a0, 0.004, y1), P(a1, 0.004, y1), P(a1, 0.004, y1 - Hh * 0.8), P(a0, 0.004, y1 - Hh * 0.8)]); // top of the wall
          add(id, 'a', [P(a0, 0.004, y1), P(a1, 0.004, y1), P(a1, W * 0.8, y1), P(a0, W * 0.8, y1)]); // ceiling next to the wall
        });
        const base = { color: 0x000000, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
        const sMat = new THREE.MeshBasicMaterial(Object.assign({ map: T.softShadow(), opacity: 0.62 }, base));
        const aMat = new THREE.MeshBasicMaterial(Object.assign({ map: T.aoFade(), opacity: 0.42 }, base));
        Object.keys(quads).forEach((id) => {
          [['s', sMat], ['a', aMat]].forEach(([k, mtl]) => {
            const q = quads[id][k];
            if (!q.p.length) return;
            const geo = new THREE.BufferGeometry();
            const uv = new Float32Array((q.p.length / 3) * 2);
            for (let i = 0; i < uv.length; i += 8) uv.set([0, 0, 1, 0, 1, 1, 0, 1], i);
            geo.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3));
            geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
            geo.setIndex(q.i);
            geo.computeBoundingSphere();
            const mesh = new THREE.Mesh(geo, mtl);
            mesh.renderOrder = 1;
            groups[id].add(mesh);
          });
        });
      }

      // ---------- static geometry -> a few big meshes per room ----------
      L.interactables.forEach((it) => it.meshes.forEach((mm) => { mm.userData.keep = true; }));
      L.unsorted = unsorted.map((o) => { bb.setFromObject(o); let t = 0; o.traverse((q) => { if (q.isMesh) t += (q.geometry.index ? q.geometry.index.count : q.geometry.attributes.position.count) / 3; }); return { name: o.name || o.type, c: bb.getCenter(new V3()).toArray().map((a) => +a.toFixed(2)), tris: t }; });
      // (each group is merged on its own, then locked so the last pass over the root can't glue
      //  rooms together - that would make every room draw all the time)
      const parts = Object.values(groups).concat(DOORS.map((d) => d.group), [stairU]);
      parts.forEach((g) => { K.mergeStatic(g); g.userData.dynamic = true; });
      K.mergeStatic(root);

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
        return vis2;
      }

      const house = {
        L, root, byId, groups, cull, doors: doorObjs, desk, fuseBox, hemi, wardrobe, wardrobe2, fridge, keyBox, outside: 0,
        clockPos: new V3(-2.95, UP + 1, 7.0), lclockPos: new V3(5.0, GR + 1, 4.05),
      };

      // ---------- per frame ----------
      L.tickers.push((dt, t, p) => {
        clock.pend.rotation.z = Math.sin(t * 2.6) * 0.18;
        lclock.pend.rotation.z = Math.sin(t * 2.6 + 1) * 0.18;
        rock.rock.rotation.x = Math.sin(t * 0.7) * 0.04;
        brock.rock.rotation.x = Math.sin(t * 0.9) * 0.07 + Math.sin(t * 2.3) * 0.015; // rocking in the wind
        T.tickStatic();
        fridge.light.material.opacity = fridge.door.it.open ? 0.6 : 0;
        // night air outside: thinner bluish fog so you can see the trees
        if (p) {
          const r = L.roomAt(p.x, p.y, p.z);
          house.outside = U.damp(house.outside, r && r.outdoor ? 1 : 0, 2.2, dt);
          const k = house.outside;
          scene.fog.color.copy(FOG_IN).lerp(FOG_OUT, k);
          scene.fog.near = U.lerp(3.5, 6, k); scene.fog.far = U.lerp(17, 38, k);
        }
      });
      return house;
    },
  };
})(window.Game);
