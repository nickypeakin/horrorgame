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
  function limb(parent, len, r, mat) {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.001, len - 2 * r), 3, 8), mat);
    m.position.y = -len / 2;
    parent.add(m);
    return m;
  }
  function partialSphere(r, phiStart, phiLen, thStart, thLen, mat) {
    return new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10, phiStart, phiLen, thStart, thLen), mat);
  }

  function buildHead(type, o, mats) {
    const h = new THREE.Group();
    const skull = (m) => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), m);
      s.scale.set(0.9, 1.12, 1.0);
      s.position.y = 0.1;
      h.add(s);
      return s;
    };
    const eyes = (white) => {
      [-1, 1].forEach((sx) => {
        if (white) K.sphere(h, 0.013, K.lam(0xd8d2c0), sx * 0.034, 0.105, -0.088, 8, 6);
        K.sphere(h, white ? 0.007 : 0.011, K.basic(0x050403), sx * 0.034, 0.105, white ? -0.099 : -0.092, 6, 5);
      });
    };
    if (type === 'normal') {
      skull(mats.skin);
      const hair = partialSphere(0.112, 0, Math.PI * 2, 0, Math.PI * 0.5, K.lam(o.hair));
      hair.scale.set(0.92, 1.05, 1.03); hair.position.set(0, 0.12, 0.008); h.add(hair);
      eyes(true);
      K.box(h, 0.026, 0.045, 0.03, mats.skin, 0, 0.082, -0.104);
      K.box(h, 0.045, 0.008, 0.01, K.lam(0x5a2f2a), 0, 0.045, -0.096);
      [-1, 1].forEach((sx) => {
        K.box(h, 0.04, 0.009, 0.01, K.lam(o.hair), sx * 0.035, 0.127, -0.096);
        K.box(h, 0.02, 0.05, 0.035, mats.skin, sx * 0.095, 0.1, 0.005);
      });
    } else if (type === 'balaclava') {
      skull(K.lam(0x101113, { map: T.cloth('#202124', 3) }));
      K.box(h, 0.11, 0.028, 0.02, mats.skin, 0, 0.105, -0.093);
      eyes(true);
      K.box(h, 0.04, 0.012, 0.01, K.basic(0x050505), 0, 0.05, -0.1);
    } else if (type === 'mask') {
      skull(K.lam(0x0e0e10));
      const hood = partialSphere(0.135, -Math.PI / 2 + 0.85, Math.PI * 2 - 1.7, 0, Math.PI * 0.78, K.lam(o.shirt, { side: THREE.DoubleSide }));
      hood.scale.set(1, 1.1, 1.06); hood.position.set(0, 0.1, 0.012); h.add(hood);
      const mask = partialSphere(0.109, Math.PI * 1.5 - 0.95, 1.9, Math.PI * 0.2, Math.PI * 0.62, K.phong(0xcfcabd, { shininess: 30, specular: 0x333333 }));
      mask.scale.set(0.92, 1.14, 1.04); mask.position.y = 0.1; h.add(mask);
      [-1, 1].forEach((sx) => {
        const e = K.box(h, 0.03, 0.014, 0.02, K.basic(0x000000), sx * 0.036, 0.108, -0.106);
        e.rotation.z = sx * 0.25;
      });
    } else if (type === 'doctor') {
      skull(mats.skin);
      const cap = partialSphere(0.114, 0, Math.PI * 2, 0, Math.PI * 0.45, K.lam(0x5f6e66, { map: T.cloth('#6a7a70', 9) }));
      cap.scale.set(0.93, 1.05, 1.04); cap.position.set(0, 0.115, 0.004); h.add(cap);
      eyes(false);
      const mask = K.box(h, 0.15, 0.085, 0.04, K.lam(0x87a7b6), 0, 0.055, -0.088);
      mask.scale.z = 0.9;
      const rim = K.mats.darkMetal;
      [-1, 1].forEach((sx) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0032, 6, 14), rim);
        ring.position.set(sx * 0.036, 0.106, -0.107); h.add(ring);
        const lens = K.plane(h, 0.036, 0.036, K.phong(0x1a2428, { transparent: true, opacity: 0.5, shininess: 120, specular: 0xffffff }), sx * 0.036, 0.106, -0.108);
        lens.rotation.y = Math.PI;
      });
      K.box(h, 0.02, 0.004, 0.004, rim, 0, 0.11, -0.109);
      // head lamp
      K.box(h, 0.2, 0.018, 0.21, K.lam(0x1b1b1b), 0, 0.145, 0);
      const lamp = K.cyl(h, 0.018, 0.022, 0.03, K.lam(0x222222), 0, 0.15, -0.11, 10);
      lamp.rotation.x = Math.PI / 2;
      h.userData.lampLens = K.cyl(h, 0.015, 0.015, 0.004, K.basic(0xfff3d6), 0, 0.15, -0.127, 10);
      h.userData.lampLens.rotation.x = Math.PI / 2;
      h.userData.lampGlow = K.glow(h, 0xfff1d0, 0.18, 0, 0.15, -0.135, 0.9);
      const fill = new THREE.PointLight(0xffd9b0, 0.55, 1.4, 1.5);
      fill.position.set(0, 0.12, -0.45);
      h.add(fill);
    } else if (type === 'bag') {
      const geo = new THREE.SphereGeometry(0.128, 12, 10);
      const p = geo.attributes.position, R = U.rng(5);
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1 + (R() - 0.5) * 0.12), p.getY(i) * (1 + (R() - 0.5) * 0.1), p.getZ(i) * (1 + (R() - 0.5) * 0.12));
      geo.computeVertexNormals();
      const mat = K.lam(0x8a6a44, { map: T.burlap() });
      const sack = new THREE.Mesh(geo, mat);
      sack.scale.set(1, 1.18, 1.05); sack.position.y = 0.1; h.add(sack);
      const neck = K.cyl(h, 0.075, 0.11, 0.09, mat, 0, -0.03, 0, 10);
      neck.material = mat;
      const rope = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.012, 6, 14), K.lam(0x9a8458));
      rope.rotation.x = Math.PI / 2; rope.position.y = -0.005; h.add(rope);
    }
    return h;
  }

  C.create = function (opts) {
    const o = Object.assign({
      skin: 0xc49a7c, shirt: 0x4b505a, shirtMap: null, sleeve: 'long', pants: 0x283246, shoes: 0x1a1a1a,
      hair: 0x2a1c12, glove: null, heads: ['normal'], scale: 1, apron: false, name: 'npc',
    }, opts);

    const mats = {
      skin: K.lam(o.skin),
      torso: K.lam(o.shirt, { map: o.shirtMap }),
      upperArm: K.lam(o.sleeve === 'none' ? o.skin : o.shirt, { map: o.sleeve === 'none' ? null : o.shirtMap }),
      lowerArm: K.lam(o.sleeve === 'long' ? o.shirt : o.skin, { map: o.sleeve === 'long' ? o.shirtMap : null }),
      hand: K.lam(o.glove != null ? o.glove : o.skin),
      pants: K.lam(o.pants, { map: T.cloth('#8a8a8a', 2) }),
      shoes: K.lam(o.shoes),
    };
    // tint the shared grey cloth texture by material colour
    const root = new THREE.Group();
    root.name = o.name;
    const P = {};
    P.hips = grp(root, 0, 0.92, 0);
    K.box(P.hips, 0.33, 0.17, 0.21, mats.pants, 0, 0, 0);
    P.torso = grp(P.hips, 0, 0.04, 0);
    P.abdomen = K.box(P.torso, 0.31, 0.26, 0.19, mats.torso, 0, 0.12, 0);
    P.chest = K.box(P.torso, 0.37, 0.27, 0.22, mats.torso, 0, 0.375, 0);
    [-1, 1].forEach((sx) => K.sphere(P.torso, 0.065, mats.upperArm, sx * 0.2, 0.46, 0, 10, 8));
    P.neck = grp(P.torso, 0, 0.52, 0);
    K.cyl(P.neck, 0.045, 0.052, 0.1, mats.skin, 0, 0.03, 0, 8);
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
      limb(sh, 0.3, 0.054, mats.upperArm);
      const el = P['el' + s] = grp(sh, 0, -0.29, 0);
      limb(el, 0.27, 0.045, mats.lowerArm);
      const hd = P['hd' + s] = grp(el, 0, -0.26, 0);
      K.box(hd, 0.075, 0.1, 0.042, mats.hand, 0, -0.05, 0);
      K.box(hd, 0.022, 0.045, 0.025, mats.hand, -sx * 0.035, -0.035, -0.02);
      const leg = P['leg' + s] = grp(P.hips, sx * 0.095, -0.02, 0);
      limb(leg, 0.46, 0.07, mats.pants);
      const kn = P['kn' + s] = grp(leg, 0, -0.44, 0);
      limb(kn, 0.44, 0.056, mats.pants);
      const ft = P['ft' + s] = grp(kn, 0, -0.42, 0);
      K.box(ft, 0.1, 0.08, 0.25, mats.shoes, 0, -0.005, -0.06);
    });

    if (o.apron) {
      const am = K.lam(0xb9b29c, { map: T.apron() });
      K.box(P.torso, 0.39, 0.5, 0.015, am, 0, 0.27, -0.118);
      const skirt = K.box(P.hips, 0.4, 0.62, 0.015, am, 0, -0.28, -0.12);
      skirt.rotation.x = -0.05;
      // neck strap
      K.box(P.torso, 0.03, 0.12, 0.2, am, -0.1, 0.55, 0); K.box(P.torso, 0.03, 0.12, 0.2, am, 0.1, 0.55, 0);
    }

    root.scale.setScalar(o.scale);
    const c = { root, parts: P, mats, heads, opts: o, headType: o.heads[0] };
    root.userData.char = c;
    C.rest(c);
    return c;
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
      pants: 0x34425c, shoes: 0x2a2626, hair: 0x2b1b10, heads: ['normal', 'bag'],
    });
    const P = cast.player.parts;
    // chest port (hidden until the surgery)
    const port = new THREE.Group();
    port.position.set(-0.075, 0.4, -0.112);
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
    const gauze = K.box(P.torso, 0.12, 0.13, 0.012, K.lam(0xd6cfbd, { map: T.apron() }), 0.07, 0.11, -0.098);
    gauze.visible = false; P.gauze = gauze;

    cast.k1 = C.create({ name: 'k1', skin: 0xb48366, shirt: 0x17181b, shirtMap: T.cloth('#3a3b40', 6), pants: 0x24251f, shoes: 0x111111, glove: 0x0e0e0e, heads: ['balaclava'] });
    cast.k2 = C.create({ name: 'k2', skin: 0xa77b5e, shirt: 0x2c2a26, shirtMap: T.cloth('#55524b', 7), pants: 0x1c1f26, shoes: 0x161310, glove: 0x161616, heads: ['mask'] });
    cast.doctor = C.create({ name: 'doctor', skin: 0xc7ae98, shirt: 0x3d3832, shirtMap: T.cloth('#5a554d', 8), pants: 0x2a2722, shoes: 0x1a1410, glove: 0xd6dccf, heads: ['doctor'], apron: true, scale: 1.07 });
    return cast;
  };

  G.Chars = C;
})(window.Game);
