// Low-poly people with a simple joint skeleton (groups) so cutscenes can pose them.
// Every character faces -Z. Joint names:
//   root > hips > torso > neck > head
//                 torso > shL/shR (shoulder) > elL/elR (elbow) > hdL/hdR (hand)
//          hips > legL/legR > knL/knR > ftL/ftR
(function (G) {
  const K = G.Kit, U = G.U, T = G.Tex;
  const C = {};
  const V3 = THREE.Vector3;

  function grp(parent, x, y, z) {
    const g = new THREE.Group();
    g.position.set(x || 0, y || 0, z || 0);
    parent.add(g);
    return g;
  }
  function partialSphere(r, phiStart, phiLen, thStart, thLen, mat) {
    return new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12, phiStart, phiLen, thStart, thLen), mat);
  }
  // A small rounded blob (scaled sphere): used for noses, ears, hands, shoes...
  function blob(parent, r, sx, sy, sz, mat, x, y, z, segs) {
    const m = K.sphere(parent, r, mat, x, y, z, segs || 12, segs ? Math.max(6, segs - 2) : 10);
    m.scale.set(sx, sy, sz);
    return m;
  }

  // Smooth round shape spun from a side profile [[radius, y], ...] (bottom to top),
  // then squashed front-to-back so bodies are oval instead of round. Normals stay correct.
  const latheCache = {};
  function latheGeo(key, profile, segs, sx, sz) {
    if (latheCache[key]) return latheCache[key];
    const geo = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segs);
    const p = geo.attributes.position, n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      p.setX(i, p.getX(i) * sx); p.setZ(i, p.getZ(i) * sz);
      const nx = n.getX(i) / sx, ny = n.getY(i), nz = n.getZ(i) / sz;
      const l = Math.hypot(nx, ny, nz) || 1;
      n.setXYZ(i, nx / l, ny / l, nz / l);
    }
    geo.computeBoundingSphere();
    latheCache[key] = geo;
    return geo;
  }
  // Tapered limb hanging down from its joint, with rounded ends and a muscle bulge.
  function limb(parent, key, len, rTop, rBot, bulge, at, mat) {
    const pts = [[0, -len - rBot * 0.55], [rBot * 0.72, -len - rBot * 0.38], [rBot, -len]];
    for (let k = 1; k <= 6; k++) {
      const f = k / 7;
      pts.push([U.lerp(rBot, rTop, f) + bulge * Math.exp(-((f - at) * (f - at)) / 0.03), -len + len * f]);
    }
    pts.push([rTop, 0], [rTop * 0.72, rTop * 0.38], [0, rTop * 0.55]);
    const m = new THREE.Mesh(latheGeo('limb' + key, pts, 12, 1, 0.92), mat);
    parent.add(m);
    return m;
  }
  const TORSO = [[0, -0.03], [0.128, -0.012], [0.138, 0.05], [0.131, 0.13], [0.136, 0.2], [0.157, 0.29], [0.175, 0.37],
    [0.18, 0.43], [0.172, 0.475], [0.142, 0.52], [0.08, 0.55], [0, 0.56]];
  const PELVIS = [[0, -0.12], [0.09, -0.115], [0.146, -0.075], [0.162, -0.02], [0.158, 0.03], [0.138, 0.065], [0, 0.075]];

  function hand(hd, sx, mat) {
    blob(hd, 0.042, 0.92, 1.12, 0.52, mat, 0, -0.047, 0, 10);
    const f = blob(hd, 0.036, 0.95, 1.08, 0.5, mat, 0, -0.096, -0.008, 10);
    f.rotation.x = 0.35;
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0115, 0.032, 3, 6), mat);
    thumb.position.set(-sx * 0.016, -0.05, -0.026);
    thumb.rotation.set(0.75, 0, -sx * 0.35);
    hd.add(thumb);
  }

  function buildHead(type, o, mats) {
    const h = new THREE.Group();
    const skull = (m, jaw) => {
      const s = blob(h, 0.105, 0.9, 1.1, 1.0, m, 0, 0.105, 0, 18);
      if (jaw) blob(h, 0.085, 0.8, 0.62, 0.92, m, 0, 0.045, -0.016, 14);
      return s;
    };
    const face = (m) => {
      blob(h, 0.022, 0.55, 0.85, 0.75, m, 0, 0.083, -0.104, 8); // nose
      [-1, 1].forEach((sx) => blob(h, 0.026, 0.42, 0.95, 0.7, m, sx * 0.094, 0.1, 0.006, 8)); // ears
    };
    const eyes = (white) => {
      h.userData.eyes = []; h.userData.lids = [];
      [-1, 1].forEach((sx) => {
        if (white) h.userData.eyes.push(blob(h, 0.014, 1, 0.8, 0.6, K.lam(0xd8d2c0), sx * 0.034, 0.106, -0.089, 8));
        h.userData.eyes.push(K.sphere(h, white ? 0.0068 : 0.011, K.basic(0x050403), sx * 0.034, 0.106, white ? -0.0975 : -0.092, 6, 5));
        const lid = blob(h, 0.016, 1, 0.75, 0.62, mats.skin, sx * 0.034, 0.106, -0.088, 8);
        lid.visible = false; h.userData.lids.push(lid);
      });
    };
    if (type === 'normal') {
      skull(mats.skin, true);
      const hairMat = K.lam(o.hair, { map: T.hairN() });
      const hair = partialSphere(0.113, 0, Math.PI * 2, 0, Math.PI * 0.52, hairMat);
      hair.scale.set(0.93, 1.04, 1.04); hair.position.set(0, 0.118, 0.006); h.add(hair);
      const fringe = blob(h, 0.07, 1.15, 0.35, 0.6, hairMat, 0.01, 0.17, -0.07, 10);
      fringe.rotation.z = -0.15;
      eyes(true);
      face(mats.skin);
      blob(h, 0.022, 1, 0.18, 0.4, K.lam(0x5a2f2a), 0, 0.045, -0.098, 8); // mouth
      [-1, 1].forEach((sx) => { const b = blob(h, 0.022, 1, 0.22, 0.4, hairMat, sx * 0.035, 0.128, -0.097, 6); b.rotation.z = sx * 0.12; });
    } else if (type === 'balaclava') {
      const knit = K.lam(0x101113, { map: T.cloth('#202124', 3) });
      skull(knit, true);
      blob(h, 0.06, 1, 0.24, 0.36, mats.skin, 0, 0.106, -0.082, 12); // eye slit
      eyes(true);
      blob(h, 0.016, 1.4, 0.6, 0.4, K.basic(0x050505), 0, 0.048, -0.098, 8); // mouth hole
      blob(h, 0.022, 0.55, 0.85, 0.75, knit, 0, 0.083, -0.104, 8);
    } else if (type === 'mask') {
      skull(K.lam(0x0e0e10), true);
      const hood = partialSphere(0.137, -Math.PI / 2 + 0.85, Math.PI * 2 - 1.7, 0, Math.PI * 0.8, K.lam(o.shirt, { side: THREE.DoubleSide }));
      hood.scale.set(1, 1.1, 1.06); hood.position.set(0, 0.1, 0.012); h.add(hood);
      const mask = partialSphere(0.11, Math.PI * 1.5 - 0.95, 1.9, Math.PI * 0.16, Math.PI * 0.7, K.phong(0xcfcabd, { shininess: 30, specular: 0x333333 }));
      mask.scale.set(0.92, 1.16, 1.05); mask.position.y = 0.1; h.add(mask);
      [-1, 1].forEach((sx) => { const e = blob(h, 0.017, 1, 0.5, 0.35, K.basic(0x000000), sx * 0.036, 0.11, -0.108, 8); e.rotation.z = sx * 0.3; });
    } else if (type === 'doctor') {
      skull(mats.skin, true);
      face(mats.skin);
      const cap = partialSphere(0.116, 0, Math.PI * 2, 0, Math.PI * 0.46, K.lam(0x5f6e66, { map: T.cloth('#6a7a70', 9) }));
      cap.scale.set(0.93, 1.05, 1.04); cap.position.set(0, 0.112, 0.004); h.add(cap);
      eyes(false);
      // surgical mask wraps the lower face
      const maskMat = K.lam(0x87a7b6, { side: THREE.DoubleSide });
      const mask = partialSphere(0.112, Math.PI * 1.5 - 1.05, 2.1, Math.PI * 0.53, Math.PI * 0.3, maskMat);
      mask.scale.set(0.92, 1.1, 1.06); mask.position.set(0, 0.1, -0.004); h.add(mask);
      [-1, 1].forEach((sx) => { const s = blob(h, 0.06, 0.05, 0.05, 1, maskMat, sx * 0.093, 0.092, 0.03, 6); s.rotation.x = 0.2; });
      const rim = K.mats.darkMetal;
      [-1, 1].forEach((sx) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0032, 6, 16), rim);
        ring.position.set(sx * 0.036, 0.106, -0.107); h.add(ring);
        const lens = K.plane(h, 0.036, 0.036, K.phong(0x1a2428, { transparent: true, opacity: 0.5, shininess: 120, specular: 0xffffff }), sx * 0.036, 0.106, -0.108);
        lens.rotation.y = Math.PI;
      });
      K.box(h, 0.02, 0.004, 0.004, rim, 0, 0.11, -0.109);
      // head lamp on a strap
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.009, 6, 24), K.lam(0x1b1b1b));
      band.rotation.x = Math.PI / 2 - 0.12; band.scale.set(0.95, 1.06, 1); band.position.y = 0.15; h.add(band);
      const lamp = K.cyl(h, 0.018, 0.022, 0.03, K.lam(0x222222), 0, 0.152, -0.115, 12);
      lamp.rotation.x = Math.PI / 2;
      h.userData.lampLens = K.cyl(h, 0.015, 0.015, 0.004, K.basic(0xfff3d6), 0, 0.152, -0.132, 12);
      h.userData.lampLens.rotation.x = Math.PI / 2;
      h.userData.lampGlow = K.glow(h, 0xfff1d0, 0.18, 0, 0.152, -0.14, 0.9);
      const fill = new THREE.PointLight(0xffd9b0, 0.55, 1.4, 1.5);
      fill.position.set(0, 0.12, -0.45);
      h.add(fill);
    } else if (type === 'pig') {
      // rubber pig mask: pink, dirty, with a snout, floppy ears and tiny black eyes
      const pink = K.lam(0xd4958a, { map: T.cloth('#e8c0b8', 33) });
      const dark = K.lam(0xa86a62);
      skull(pink, true);
      const cheeks = blob(h, 0.1, 1.05, 0.7, 0.9, pink, 0, 0.065, -0.03, 14);
      cheeks.scale.set(1.05, 0.72, 0.95);
      const snout = K.cyl(h, 0.042, 0.048, 0.06, pink, 0, 0.07, -0.118, 16); snout.rotation.x = Math.PI / 2;
      const nose = K.cyl(h, 0.04, 0.04, 0.006, dark, 0, 0.07, -0.149, 16); nose.rotation.x = Math.PI / 2;
      [-1, 1].forEach((sx) => {
        blob(h, 0.009, 0.8, 1.3, 0.5, K.basic(0x1a0a08), sx * 0.014, 0.07, -0.151, 6);
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.085, 8), pink);
        ear.position.set(sx * 0.075, 0.2, -0.0); ear.rotation.set(-0.5, 0, -sx * 0.7); ear.scale.z = 0.4; h.add(ear);
        const inner = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.06, 8), dark);
        inner.position.set(sx * 0.074, 0.198, -0.012); inner.rotation.set(-0.5, 0, -sx * 0.7); inner.scale.z = 0.3; h.add(inner);
        blob(h, 0.011, 1, 0.8, 0.6, K.basic(0x050302), sx * 0.04, 0.12, -0.096, 8);
        K.sphere(h, 0.0025, K.basic(0xffffff), sx * 0.04 + 0.004, 0.124, -0.104, 4, 3);
      });
      const mouth = blob(h, 0.03, 1.4, 0.18, 0.5, K.basic(0x2a0806), 0, 0.03, -0.103, 8);
      mouth.rotation.x = 0.2;
      blob(h, 0.03, 1, 0.6, 0.3, K.lam(0x5a1410), 0.03, 0.03, -0.1, 6); // old stain
    } else if (type === 'bag') {
      const geo = new THREE.SphereGeometry(0.128, 16, 12);
      const p = geo.attributes.position, R = U.rng(5);
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1 + (R() - 0.5) * 0.1), p.getY(i) * (1 + (R() - 0.5) * 0.08), p.getZ(i) * (1 + (R() - 0.5) * 0.1));
      geo.computeVertexNormals();
      const mat = K.lam(0x8a6a44, { map: T.burlap() });
      const sack = new THREE.Mesh(geo, mat);
      sack.scale.set(1, 1.18, 1.05); sack.position.y = 0.1; h.add(sack);
      K.cyl(h, 0.075, 0.11, 0.09, mat, 0, -0.03, 0, 14);
      const rope = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.012, 6, 16), K.lam(0x9a8458));
      rope.rotation.x = Math.PI / 2; rope.position.y = -0.005; h.add(rope);
    }
    return h;
  }

  C.create = function (opts) {
    const o = Object.assign({
      skin: 0xc49a7c, shirt: 0x4b505a, shirtMap: null, sleeve: 'long', pants: 0x283246, shoes: 0x1a1a1a,
      hair: 0x2a1c12, glove: null, heads: ['normal'], scale: 1, apron: false, hood: false, name: 'npc',
    }, opts);

    const mats = {
      skin: K.lam(o.skin, { map: T.skin() }),
      torso: K.lam(o.shirt, { map: o.shirtMap }),
      upperArm: K.lam(o.sleeve === 'none' ? o.skin : o.shirt, { map: o.sleeve === 'none' ? T.skin() : o.shirtMap }),
      lowerArm: K.lam(o.sleeve === 'long' ? o.shirt : o.skin, { map: o.sleeve === 'long' ? o.shirtMap : T.skin() }),
      hand: K.lam(o.glove != null ? o.glove : o.skin, { map: o.glove != null ? null : T.skin() }),
      pants: K.lam(o.pants, { map: T.cloth('#8a8a8a', 2) }),
      shoes: K.lam(o.shoes, { map: T.leatherN() }),
    };
    const root = new THREE.Group();
    root.name = o.name;
    const P = {};
    P.hips = grp(root, 0, 0.92, 0);
    P.pelvis = new THREE.Mesh(latheGeo('pelvis', PELVIS, 16, 1, 0.7), mats.pants);
    P.hips.add(P.pelvis);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.014, 6, 24), K.lam(0x161412));
    belt.rotation.x = Math.PI / 2; belt.scale.set(1, 0.72, 1); belt.position.y = 0.045; P.hips.add(belt);
    P.torso = grp(P.hips, 0, 0.04, 0);
    P.body = new THREE.Mesh(latheGeo('torso', TORSO, 20, 1, 0.62), mats.torso);
    P.torso.add(P.body);
    [-1, 1].forEach((sx) => blob(P.torso, 0.063, 1, 0.95, 0.9, mats.upperArm, sx * 0.192, 0.462, 0, 12));
    P.neck = grp(P.torso, 0, 0.52, 0);
    K.cyl(P.neck, 0.044, 0.054, 0.12, mats.skin, 0, 0.02, 0, 12);
    // hood bunched behind the neck (hoodie outfits)
    P.hood = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.04, 8, 18), mats.torso);
    P.hood.position.set(0, 0.52, 0.07); P.hood.rotation.x = 1.15; P.hood.scale.set(1.25, 1, 0.9);
    P.torso.add(P.hood);
    P.hood.visible = !!o.hood;
    P.head = grp(P.neck, 0, 0.08, 0);
    P.head.rotation.order = 'YXZ';
    P.neck.rotation.order = 'YXZ';
    const heads = {};
    o.heads.forEach((type) => {
      heads[type] = buildHead(type, o, mats);
      P.head.add(heads[type]);
      heads[type].visible = false;
    });
    heads[o.heads[0]].visible = true;

    [['L', -1], ['R', 1]].forEach(([s, sx]) => {
      const sh = P['sh' + s] = grp(P.torso, sx * 0.215, 0.47, 0);
      limb(sh, 'ua', 0.3, 0.056, 0.044, 0.007, 0.6, mats.upperArm);
      const el = P['el' + s] = grp(sh, 0, -0.29, 0);
      limb(el, 'fa', 0.265, 0.047, 0.031, 0.007, 0.75, mats.lowerArm);
      const hd = P['hd' + s] = grp(el, 0, -0.26, 0);
      hand(hd, sx, mats.hand);
      const leg = P['leg' + s] = grp(P.hips, sx * 0.095, -0.02, 0);
      limb(leg, 'th', 0.45, 0.083, 0.055, 0.008, 0.72, mats.pants);
      const kn = P['kn' + s] = grp(leg, 0, -0.44, 0);
      limb(kn, 'sh', 0.43, 0.056, 0.037, 0.011, 0.68, mats.pants);
      const ft = P['ft' + s] = grp(kn, 0, -0.42, 0);
      blob(ft, 0.06, 0.86, 0.62, 2.05, mats.shoes, 0, -0.004, -0.058, 12);
      blob(ft, 0.05, 1.02, 0.3, 2.3, K.lam(0x0c0c0c), 0, -0.03, -0.058, 10); // sole
    });

    if (o.apron) {
      const am = K.lam(0xb9b29c, { map: T.apron(), side: THREE.DoubleSide });
      const bib = new THREE.Mesh(new THREE.CylinderGeometry(0.188, 0.172, 0.46, 16, 1, true, Math.PI - 1.05, 2.1), am);
      bib.scale.z = 0.66; bib.position.y = 0.27; P.torso.add(bib);
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.235, 0.62, 16, 1, true, Math.PI - 1.15, 2.3), am);
      skirt.scale.z = 0.78; skirt.position.y = -0.28; P.hips.add(skirt);
      [-1, 1].forEach((sx) => { const st = blob(P.torso, 0.1, 0.12, 0.6, 0.15, am, sx * 0.09, 0.53, -0.02, 6); st.rotation.x = 0.4; });
    }

    root.scale.setScalar(o.scale);
    const c = { root, parts: P, mats, heads, opts: o, headType: o.heads[0] };
    root.userData.char = c;
    C.rest(c);
    return c;
  };

  // open / close the eyes (closed when unconscious)
  C.setEyes = function (c, open) {
    Object.keys(c.heads).forEach((k) => {
      const u = c.heads[k].userData;
      if (u.eyes) u.eyes.forEach((m) => { m.visible = open; });
      if (u.lids) u.lids.forEach((m) => { m.visible = !open; });
    });
  };

  C.setHead = function (c, type) {
    Object.keys(c.heads).forEach((k) => { c.heads[k].visible = k === type; });
    c.headType = type;
  };

  C.setOutfit = function (c, o) {
    const m = c.mats;
    const apply = (mat, col, map) => { mat.color.setHex(col); if (mat.map !== map) { mat.map = map; mat.needsUpdate = true; } };
    apply(m.torso, o.shirt, o.shirtMap || null);
    apply(m.upperArm, o.sleeve === 'none' ? c.opts.skin : o.shirt, o.sleeve === 'none' ? null : o.shirtMap || null);
    apply(m.lowerArm, o.sleeve === 'long' ? o.shirt : c.opts.skin, o.sleeve === 'long' ? o.shirtMap || null : null);
    c.parts.hood.visible = !!o.hood;
  };

  const joints = ['torso', 'neck', 'head', 'shL', 'shR', 'elL', 'elR', 'hdL', 'hdR', 'legL', 'legR', 'knL', 'knR', 'ftL', 'ftR'];
  C.rest = function (c) {
    const P = c.parts;
    joints.forEach((j) => P[j].rotation.set(0, 0, 0));
    P.hips.position.set(0, 0.92, 0);
    P.hips.rotation.set(0, 0, 0);
    P.elL.rotation.x = 0.12; P.elR.rotation.x = 0.12;
    P.shL.rotation.z = -0.06; P.shR.rotation.z = 0.06;
  };

  // Walk / run cycle. phase advances ~2*PI per two steps.
  C.walk = function (c, phase, amt, run) {
    const P = c.parts;
    amt = amt == null ? 1 : amt; run = run || 0;
    const s = Math.sin(phase), co = Math.cos(phase);
    const stride = (0.42 + run * 0.25) * amt;
    P.legL.rotation.x = s * stride;
    P.legR.rotation.x = -s * stride;
    P.knL.rotation.x = -Math.max(0, co) * (0.7 + run * 0.6) * amt - 0.05;
    P.knR.rotation.x = -Math.max(0, -co) * (0.7 + run * 0.6) * amt - 0.05;
    P.ftL.rotation.x = Math.max(0, -s) * 0.2 * amt;
    P.ftR.rotation.x = Math.max(0, s) * 0.2 * amt;
    P.shL.rotation.x = -s * (0.35 + run * 0.4) * amt;
    P.shR.rotation.x = s * (0.35 + run * 0.4) * amt;
    P.elL.rotation.x = 0.2 + run * 1.1 * amt;
    P.elR.rotation.x = 0.2 + run * 1.1 * amt;
    P.hips.position.y = 0.92 - (0.015 + run * 0.04) * amt + Math.abs(co) * (0.025 + run * 0.02) * amt;
    P.torso.rotation.x = -(0.03 + run * 0.22) * amt;
    P.torso.rotation.y = s * 0.07 * amt;
  };

  // Sitting on something at seat height (hips drop to the seat)
  C.sit = function (c) {
    const P = c.parts;
    P.legL.rotation.x = P.legR.rotation.x = Math.PI / 2;
    P.knL.rotation.x = P.knR.rotation.x = -Math.PI / 2;
    P.legL.rotation.z = -0.08; P.legR.rotation.z = 0.08;
  };

  const _v = new V3(), _v2 = new V3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
  const _e = new THREE.Euler(0, 0, 0, 'YXZ');

  // Turn head toward a world point (amount 0..1)
  C.lookAt = function (c, target, amount) {
    const P = c.parts;
    c.root.updateMatrixWorld(true);
    _v.copy(target); P.neck.worldToLocal(_v);
    _v.y -= 0.18;
    const yaw = U.clamp(Math.atan2(-_v.x, -_v.z), -1.3, 1.3);
    const pitch = U.clamp(Math.atan2(_v.y, Math.hypot(_v.x, _v.z)), -0.9, 0.8);
    const a = amount == null ? 1 : amount;
    P.head.rotation.y = yaw * 0.7 * a; P.neck.rotation.y = yaw * 0.3 * a;
    P.head.rotation.x = pitch * a;
  };

  // First-person camera placed at the character's eyes, looking (yaw,pitch) relative to the neck.
  C.eyeOffset = new V3(0, 0.185, -0.085);
  C.pov = function (c, cam, yaw, pitch, roll, offset) {
    const P = c.parts;
    c.root.updateMatrixWorld(true);
    P.neck.getWorldQuaternion(_q);
    _e.set(pitch || 0, yaw || 0, roll || 0, 'YXZ');
    _q2.setFromEuler(_e);
    _q.multiply(_q2);
    _v.copy(offset || C.eyeOffset).applyQuaternion(_q2);
    P.neck.localToWorld(_v);
    cam.position.copy(_v);
    cam.quaternion.copy(_q);
  };
  // yaw/pitch (neck space) that make the POV camera look at a world point
  C.aim = function (c, target, out, offset) {
    c.root.updateMatrixWorld(true);
    _v.copy(target); c.parts.neck.worldToLocal(_v);
    if (offset) _v.sub(offset); else _v.y -= 0.185;
    out = out || {};
    out.yaw = Math.atan2(-_v.x, -_v.z);
    out.pitch = Math.atan2(_v.y, Math.hypot(_v.x, _v.z));
    return out;
  };

  // Two-bone IK: put a hand on a world-space target. pole is a torso-space hint for the elbow.
  const _S = new V3(), _T = new V3(), _D = new V3(), _Pv = new V3(), _E = new V3(), _Uv = new V3(), _L = new V3();
  const _down = new V3(0, -1, 0), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qi = new THREE.Quaternion();
  C.ik = function (c, side, target, pole, blend) {
    const P = c.parts, sh = P['sh' + side], el = P['el' + side];
    P.torso.updateMatrixWorld(true);
    _S.copy(sh.position);
    _T.copy(target); P.torso.worldToLocal(_T);
    const a = 0.29, b = 0.31;
    _D.subVectors(_T, _S);
    const len = U.clamp(_D.length(), 0.1, a + b - 0.003);
    _D.normalize();
    const cosA = U.clamp((a * a + len * len - b * b) / (2 * a * len), -1, 1);
    const sinA = Math.sqrt(1 - cosA * cosA);
    _Pv.copy(pole).addScaledVector(_D, -pole.dot(_D)).normalize();
    _E.copy(_S).addScaledVector(_D, a * cosA).addScaledVector(_Pv, a * sinA);
    _Uv.subVectors(_E, _S).normalize();
    _qa.setFromUnitVectors(_down, _Uv);
    _L.copy(_S).addScaledVector(_D, len).sub(_E).normalize();
    _qi.copy(_qa).invert();
    _L.applyQuaternion(_qi);
    _qb.setFromUnitVectors(_down, _L);
    if (blend == null || blend >= 1) { sh.quaternion.copy(_qa); el.quaternion.copy(_qb); } else if (blend > 0) {
      sh.quaternion.slerp(_qa, blend); el.quaternion.slerp(_qb, blend);
    }
  };

  // Place a character at x,y,z facing toward (fx, fz)
  C.place = function (c, x, y, z, yaw) {
    c.root.position.set(x, y, z);
    if (yaw != null) c.root.rotation.y = yaw;
  };
  C.faceTo = function (c, x, z) {
    c.root.rotation.y = U.yawTo(x - c.root.position.x, z - c.root.position.z);
  };

  // ---------- The cast ----------
  C.buildCast = function () {
    const cast = {};
    // The player. Hoodie for the street; undershirt + chest port after the surgery.
    cast.player = C.create({
      name: 'player', skin: 0xc29478, shirt: 0x50596a, shirtMap: T.cloth('#9aa0aa', 4), sleeve: 'long',
      pants: 0x34425c, shoes: 0x2a2626, hair: 0x2b1b10, heads: ['normal', 'bag'], hood: true,
    });
    const P = cast.player.parts;
    // chest port (hidden until the surgery)
    const port = new THREE.Group();
    port.position.set(-0.075, 0.4, -0.1);
    P.torso.add(port);
    const ch = K.mats.chrome;
    const flange = K.cyl(port, 0.048, 0.05, 0.012, ch, 0, 0, -0.002, 16); flange.rotation.x = Math.PI / 2;
    const pipe = K.cyl(port, 0.017, 0.019, 0.07, ch, 0, 0, -0.035, 10); pipe.rotation.x = Math.PI / 2;
    const collar = K.cyl(port, 0.03, 0.03, 0.022, K.phong(0x6a5a3a, { shininess: 50 }), 0, 0, -0.05, 6); collar.rotation.x = Math.PI / 2;
    const keyhole = K.box(port, 0.006, 0.014, 0.004, K.basic(0x000000), 0.0, 0.031, -0.05);
    keyhole.rotation.z = 0.0;
    K.box(port, 0.004, 0.004, 0.02, K.basic(0x000000), 0, 0.022, -0.05);
    const tape = K.lam(0xd9d3c0);
    [[0.055, 0.03, 0.4], [-0.05, -0.035, -0.5], [0.0, 0.06, 0.1]].forEach(([x, y, r]) => {
      const t = K.box(port, 0.07, 0.025, 0.004, tape, x, y, 0.0); t.rotation.z = r;
    });
    const tip = new THREE.Object3D(); tip.position.set(0, 0, -0.072); port.add(tip);
    const out = new THREE.Object3D(); out.position.set(0, -0.02, -0.25); port.add(out);
    port.visible = false;
    port.userData.collar = collar;
    P.port = port; P.portTip = tip; P.portOut = out;
    // stitched wound with gauze on the right side of the belly
    const gauze = blob(P.torso, 0.065, 1, 1.1, 0.12, K.lam(0xd6cfbd, { map: T.apron() }), 0.068, 0.11, -0.072, 10);
    gauze.rotation.y = -0.37;
    gauze.visible = false; P.gauze = gauze;

    cast.k1 = C.create({ name: 'k1', skin: 0xb48366, shirt: 0x17181b, shirtMap: T.cloth('#3a3b40', 6), pants: 0x24251f, shoes: 0x111111, glove: 0x0e0e0e, heads: ['balaclava'], hood: true });
    cast.k2 = C.create({ name: 'k2', skin: 0xa77b5e, shirt: 0x2c2a26, shirtMap: T.cloth('#55524b', 7), pants: 0x1c1f26, shoes: 0x161310, glove: 0x161616, heads: ['pig'] });
    // the same man, hunting you inside the house (bigger, butcher's apron, cleaver)
    cast.pig = C.create({ name: 'pigman', skin: 0xa77b5e, shirt: 0x2c2a26, shirtMap: T.cloth('#55524b', 7), pants: 0x1c1f26, shoes: 0x161310, glove: 0x161616, heads: ['pig'], apron: true, scale: 1.12 });
    const PG = cast.pig.parts;
    const cleaver = new THREE.Group(); cleaver.position.set(0, -0.09, -0.02); cleaver.rotation.x = -1.4; PG.hdR.add(cleaver);
    K.cyl(cleaver, 0.012, 0.012, 0.11, K.lam(0x2a1a10), 0, 0.02, 0, 6);
    K.box(cleaver, 0.006, 0.16, 0.09, K.phong(0x8a9094, { shininess: 80 }), 0, -0.1, -0.03);
    PG.cleaver = cleaver;
    cast.doctor = C.create({ name: 'doctor', skin: 0xc7ae98, shirt: 0x3d3832, shirtMap: T.cloth('#5a554d', 8), pants: 0x2a2722, shoes: 0x1a1410, glove: 0xd6dccf, heads: ['doctor'], apron: true, scale: 1.07 });
    // the Doctor's tools, held in his right hand during the surgery
    const D = cast.doctor.parts;
    const steel = K.phong(0xd0d4d8, { shininess: 110, specular: 0xffffff });
    const scalpel = new THREE.Group();
    scalpel.position.set(0, -0.09, -0.02); scalpel.rotation.x = -1.2; D.hdR.add(scalpel);
    K.cyl(scalpel, 0.005, 0.005, 0.1, steel, 0, 0, 0, 6);
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.035, 3), steel);
    blade.position.y = -0.065; blade.rotation.x = Math.PI; blade.scale.z = 0.25; scalpel.add(blade);
    scalpel.userData.glint = K.glow(scalpel, 0xffffff, 0.12, 0, -0.07, 0, 0);
    scalpel.visible = false;
    const syringe = new THREE.Group();
    syringe.position.set(0, -0.09, -0.02); syringe.rotation.x = -1.2; D.hdR.add(syringe);
    K.cyl(syringe, 0.011, 0.011, 0.09, K.phong(0xe2e8ec, { transparent: true, opacity: 0.7, shininess: 100 }), 0, 0, 0, 10);
    K.cyl(syringe, 0.009, 0.009, 0.06, K.lam(0x7fb0d0), 0, -0.01, 0, 8);
    K.cyl(syringe, 0.0015, 0.0015, 0.05, steel, 0, -0.07, 0, 4);
    K.cyl(syringe, 0.016, 0.016, 0.006, K.lam(0xdddddd), 0, 0.05, 0, 10);
    syringe.visible = false;
    D.scalpel = scalpel; D.syringe = syringe;
    return cast;
  };

  G.Chars = C;
})(window.Game);
