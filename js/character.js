'use strict';
// The beans: curved jelly-bean bodies with a lighter belly, little arms and legs, and big eyes.
const Wobbler = (() => {
  const G = () => Gfx;
  let BODY_GEO = null, EYE_GEO = null, ARC_GEO = null, MOUTH_GEO = null, LID_GEO = null, ARM_GEO = null, LEG_GEO = null;
  const BEND = 0.12; // how much the bean curves: top and bottom lean back, the belly pushes forward
  const bendAt = (y) => -BEND * Math.pow((y - 0.75) / 0.67, 2);
  // the body's side profile [radius, height]: a jelly bean with rounded ends, a touch wider low down
  const PROFILE = [[0, 0.16], [0.13, 0.162], [0.25, 0.18], [0.35, 0.23], [0.42, 0.3], [0.455, 0.37], [0.47, 0.44], [0.475, 0.52],
    [0.476, 0.6], [0.475, 0.68], [0.47, 0.77], [0.465, 0.86], [0.44, 1.0], [0.4, 1.13], [0.34, 1.24], [0.26, 1.33], [0.16, 1.39], [0.07, 1.415], [0, 1.42]]
    .map((p) => [p[0] * 0.9, p[1]]);
  function geos() {
    if (BODY_GEO) return;
    const pts = PROFILE.map((p) => new THREE.Vector2(p[0], p[1]));
    BODY_GEO = Gfx.share(new THREE.LatheGeometry(pts, 36));
    const P = BODY_GEO.attributes.position;
    // paint a soft lighter belly on the front with vertex colours (1 = belly, 0.8 = the rest)
    const col = [];
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      const e = 1 - (x / 0.27) * (x / 0.27) - ((y - 0.56) / 0.3) * ((y - 0.56) / 0.3);
      const m = z > 0.15 ? U.smooth(U.clamp(e / 0.35, 0, 1)) : 0;
      const v = 0.8 + 0.2 * m;
      col.push(v, v, v);
      P.setZ(i, z + bendAt(y));
    }
    BODY_GEO.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    BODY_GEO.computeVertexNormals();
    ARM_GEO = Gfx.share(new THREE.CapsuleGeometry(0.075, 0.2, 4, 10));
    LEG_GEO = Gfx.share(new THREE.CapsuleGeometry(0.075, 0.07, 4, 8));
    EYE_GEO = Gfx.share(new THREE.SphereGeometry(1, 16, 12));
    ARC_GEO = Gfx.share(new THREE.TorusGeometry(0.085, 0.028, 6, 14, Math.PI));
    MOUTH_GEO = Gfx.share(new THREE.TorusGeometry(0.07, 0.02, 6, 14, Math.PI));
  }

  function part(geo, mat, sx, sy, sz, x, y, z, parent, shadow) {
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(sx, sy, sz);
    m.position.set(x, y, z);
    if (shadow) m.castShadow = true;
    parent.add(m);
    return m;
  }

  const hatCache = new Map();
  function getHat(id) {
    let h = hatCache.get(id);
    if (!h) {
      h = buildHat(id);
      h.traverse((o) => { if (o.geometry) Gfx.share(o.geometry); });
      hatCache.set(id, h);
    }
    return h.clone();
  }

  function buildHat(id) {
    const T = G().toon;
    const sph = G().sphereGeo, cyl = G().cylGeo;
    const h = new THREE.Group();
    h.name = 'hat';
    switch (id) {
      case 'beanie': {
        const capMat = T(0xff5f6d);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.4, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
        cap.position.y = -0.1; cap.scale.set(1, 0.85, 1);
        h.add(cap);
        part(new THREE.TorusGeometry(0.39, 0.07, 8, 22), T(0xffffff), 1, 1, 1, 0, -0.1, 0, h).rotation.x = Math.PI / 2;
        part(sph, T(0xffffff), 0.12, 0.12, 0.12, 0, 0.26, 0, h);
        break;
      }
      case 'cone': {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.55, 16), T(0xffffff, { map: G().tex.stripe }));
        cone.position.y = 0.2; cone.rotation.z = -0.15;
        h.add(cone);
        part(sph, T(0xffd23f), 0.09, 0.09, 0.09, 0.08, 0.5, 0, h);
        break;
      }
      case 'bow': {
        const m = T(0xff4f9a);
        const l = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 10), m);
        l.rotation.z = Math.PI / 2; l.position.set(-0.17, 0, 0); l.scale.z = 0.5;
        const r = l.clone(); r.rotation.z = -Math.PI / 2; r.position.x = 0.17;
        h.add(l, r);
        part(sph, m, 0.08, 0.08, 0.08, 0, 0, 0, h);
        h.position.set(0.18, 0.0, 0.05);
        h.rotation.z = -0.3;
        break;
      }
      case 'cap': {
        const m = T(0x3b7bff);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.37, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), m);
        cap.position.y = -0.08; cap.scale.set(1, 0.75, 1);
        h.add(cap);
        const brim = part(cyl, m, 0.3, 0.04, 0.22, 0, -0.08, 0.36, h);
        brim.scale.x = 0.3;
        part(sph, T(0xffffff), 0.06, 0.06, 0.06, 0, 0.2, 0, h);
        break;
      }
      case 'propeller': {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), T(0xffd23f));
        cap.position.y = -0.08; cap.scale.set(1, 0.7, 1);
        h.add(cap);
        part(cyl, T(0x444455), 0.03, 0.22, 0.03, 0, 0.25, 0, h);
        const spin = new THREE.Group();
        spin.position.y = 0.36;
        part(G().boxGeo(0.6, 0.02, 0.12, 1), T(0xff4d5e), 1, 1, 1, 0.3, 0, 0, spin);
        part(G().boxGeo(0.6, 0.02, 0.12, 1), T(0x4cc3ff), 1, 1, 1, -0.3, 0, 0, spin);
        spin.name = 'spin';
        h.add(spin);
        break;
      }
      case 'horns': {
        const m = T(0xfff3d6);
        for (const s of [-1, 1]) {
          const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 10), m);
          horn.position.set(s * 0.3, 0.02, 0);
          horn.rotation.z = -s * 0.7;
          h.add(horn);
        }
        const band = part(new THREE.TorusGeometry(0.36, 0.05, 8, 22), T(0x8a5a44), 1, 1, 1, 0, -0.12, 0, h);
        band.rotation.x = Math.PI / 2;
        break;
      }
      case 'halo': {
        const halo = part(new THREE.TorusGeometry(0.26, 0.045, 8, 26), G().basic(0xfff07a), 1, 1, 1, 0, 0.35, 0, h);
        halo.rotation.x = Math.PI / 2;
        halo.name = 'bob';
        break;
      }
      case 'star': {
        const s = new THREE.Shape();
        for (let i = 0; i < 10; i++) {
          const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.08 : 0.19;
          if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        s.closePath();
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false });
        g.translate(0, 0, -0.03);
        const star = new THREE.Mesh(g, T(0xa9e8ff, { emissive: 0x3a7bd5, emissiveIntensity: 0.4 }));
        star.position.set(0, 0.12, 0.12);
        h.add(star);
        const band = part(new THREE.TorusGeometry(0.33, 0.035, 8, 22), T(0xdde6ff), 1, 1, 1, 0, -0.08, 0, h);
        band.rotation.x = Math.PI / 2;
        break;
      }
      case 'laurel': {
        const m = T(0xe6b422, { emissive: 0x6b4a00, emissiveIntensity: 0.3 });
        for (let i = 0; i < 14; i++) {
          const a = i / 14 * Math.PI * 2;
          if (Math.abs(U.wrapAngle(a - Math.PI / 2)) < 0.4) continue;
          const leaf = part(EYE_GEO, m, 0.05, 0.03, 0.11, Math.cos(a) * 0.36, -0.06, Math.sin(a) * 0.36, h);
          leaf.rotation.y = -a;
        }
        break;
      }
      case 'crown': {
        const gold = T(0xffc933, { emissive: 0x7a5200, emissiveIntensity: 0.25 });
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.27, 0.2, 14, 1, true), gold);
        ring.material.side = THREE.DoubleSide;
        h.add(ring);
        for (let i = 0; i < 5; i++) {
          const a = i / 5 * Math.PI * 2;
          const sp = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 8), gold);
          sp.position.set(Math.cos(a) * 0.28, 0.18, Math.sin(a) * 0.28);
          h.add(sp);
          part(sph, T(i % 2 ? 0xff3b5c : 0x4cc3ff), 0.045, 0.045, 0.045, Math.cos(a + 0.6) * 0.3, 0.0, Math.sin(a + 0.6) * 0.3, h);
        }
        h.position.y = 0.02;
        break;
      }
      case 'tophat': {
        const m = T(0x24242e);
        part(cyl, m, 0.42, 0.04, 0.42, 0, -0.05, 0, h);
        part(cyl, m, 0.26, 0.42, 0.26, 0, 0.17, 0, h);
        part(cyl, T(0xff3b5c), 0.265, 0.08, 0.265, 0, 0.02, 0, h);
        h.rotation.z = 0.12;
        break;
      }
      default:
        break;
    }
    return h;
  }

  function buildEyes(face, style) {
    const mk = (geo, color, sx, sy, sz, x, y, z) => {
      const m = new THREE.Mesh(geo);
      m.userData.color = color;
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      face.add(m);
      return m;
    };
    if (style === 'happy') {
      for (const s of [-1, 1]) mk(ARC_GEO, 0x1b1b26, 1, 1, 1, s * 0.15, 1.02, 0.44).rotation.x = -0.2;
      return;
    }
    for (const s of [-1, 1]) {
      mk(EYE_GEO, 0xffffff, 0.14, 0.17, 0.08, s * 0.15, 1.03, 0.41).rotation.y = s * 0.3;
      mk(EYE_GEO, 0x1b1b26, 0.072, 0.092, 0.04, s * 0.14, 1.02, 0.475).rotation.y = s * 0.3;
      mk(EYE_GEO, 0xffffff, 0.024, 0.024, 0.015, s * 0.14 - 0.024, 1.06, 0.505);
      if (style === 'fierce') mk(Gfx.boxGeo(0.19, 0.05, 0.05, 1), 0x1b1b26, 1, 1, 1, s * 0.15, 1.2, 0.36).rotation.z = s * 0.38;
    }
  }

  // Merge the small face parts into one geometry with vertex colours (far fewer draw calls)
  const faceCache = new Map();
  function mergedFace(style) {
    let g = faceCache.get(style);
    if (g) return g;
    const tmp = new THREE.Group();
    buildEyes(tmp, style);
    const mouth = new THREE.Mesh(MOUTH_GEO);
    mouth.userData.color = 0x5a1f2e;
    mouth.position.set(0, 0.85, 0.425);
    mouth.rotation.set(-0.15, 0, Math.PI);
    tmp.add(mouth);
    for (const sx of [-1, 1]) {
      const ch = new THREE.Mesh(EYE_GEO);
      ch.userData.color = 0xff94b9;
      ch.scale.set(0.07, 0.045, 0.03);
      ch.position.set(sx * 0.25, 0.9, 0.33);
      ch.rotation.y = sx * 0.65;
      tmp.add(ch);
    }
    tmp.updateMatrixWorld(true);
    const pos = [], nor = [], col = [];
    const c = new THREE.Color();
    const nm = new THREE.Matrix3();
    tmp.children.forEach((m) => {
      const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      geo.applyMatrix4(m.matrixWorld);
      c.setHex(m.userData.color);
      const P = geo.attributes.position, N = geo.attributes.normal;
      for (let i = 0; i < P.count; i++) {
        pos.push(P.getX(i), P.getY(i), P.getZ(i));
        nor.push(N.getX(i), N.getY(i), N.getZ(i));
        col.push(c.r, c.g, c.b);
      }
      geo.dispose();
    });
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    Gfx.share(g);
    faceCache.set(style, g);
    return g;
  }
  let faceMat = null;
  const bellyMats = new Map();
  function bellyMat(color) {
    let m = bellyMats.get(color);
    if (!m) {
      // glossy jelly: strong highlight plus a faint sky reflection
      m = new THREE.MeshPhongMaterial({ color: U.shade(color, 0.22), vertexColors: true, shininess: 70, specular: 0x4a4a4a });
      m.envMap = Gfx.envMap(); m.combine = THREE.MixOperation; m.reflectivity = 0.12;
      bellyMats.set(color, m);
    }
    return m;
  }

  function build(cos) {
    geos();
    const T = G().toon;
    const color = cos.color != null ? cos.color : 0xff6fb5;
    const root = new THREE.Group();
    const pose = new THREE.Group();
    root.add(pose);
    const inner = new THREE.Group();
    inner.position.y = -0.5;
    pose.add(inner);
    const squash = new THREE.Group();
    inner.add(squash);
    // the body material is a bit lighter than the chosen colour: the painted belly shows it light,
    // everywhere else the vertex colour darkens it back to about the chosen colour
    // arms, legs and lids match the body's (non-belly) shade
    const bodyMat = T(new THREE.Color(U.shade(color, 0.22)).multiplyScalar(0.8).getHex(), { shine: 70, spec: 0x4a4a4a, gloss: 0.12 });
    const body = new THREE.Mesh(BODY_GEO, bellyMat(color));
    body.castShadow = true;
    squash.add(body);
    if (!faceMat) faceMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: 0x666666 });
    const face = new THREE.Mesh(mergedFace(cos.eyes || 'round'), faceMat);
    squash.add(face);
    if (cos.eyes === 'sleepy') {
      if (!LID_GEO) LID_GEO = Gfx.share(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2));
      for (const s of [-1, 1]) {
        const lid = new THREE.Mesh(LID_GEO, bodyMat);
        lid.scale.set(0.165, 0.18, 0.1);
        lid.scale.set(0.155, 0.18, 0.1);
        lid.position.set(s * 0.15, 1.03, 0.41);
        lid.rotation.set(-0.35, s * 0.3, 0);
        squash.add(lid);
      }
    }
    // little legs and feet
    const footMat = T(U.shade(color, -0.35), { shine: 60, spec: 0x3a3a3a });
    const legs = [-1, 1].map((s) => part(LEG_GEO, bodyMat, 1, 1, 1, s * 0.17, 0.16, 0, inner, true));
    const feet = [-1, 1].map((s) => part(EYE_GEO, footMat, 0.12, 0.075, 0.18, s * 0.17, 0.065, 0.05, inner, true));
    // arms that swing from the shoulders
    const arms = [-1, 1].map((s) => {
      const piv = new THREE.Group();
      piv.position.set(s * 0.39, 0.8, 0.02);
      squash.add(piv);
      const arm = part(ARM_GEO, bodyMat, 1, 1, 1, 0, -0.16, 0, piv, true);
      part(EYE_GEO, bodyMat, 0.1, 0.1, 0.1, 0, -0.33, 0.01, piv, true); // little round hand
      arm.userData.side = s;
      piv.userData.side = s;
      return piv;
    });
    const hat = getHat(cos.hat || 'none');
    hat.position.y += 1.33;
    hat.position.z -= 0.06;
    squash.add(hat);
    const model = {
      root, pose, inner, squash, body, face, feet, legs, arms, hat,
      spin: hat.getObjectByName('spin') || null, bob: hat.getObjectByName('bob') || null,
      phase: Math.random() * 6, sq: 1, sqv: 0, lean: 0, wob: 0,
    };
    // for the no-WebGL renderer, which draws beans its own way
    root.userData.bean = true;
    root.userData.look = { color, hat: cos.hat || 'none', eyes: cos.eyes || 'round' };
    root.userData.model = model;
    return model;
  }

  // Drive the visual parts from a physics body.
  function animate(m, b, dt, t) {
    const hs = Math.hypot(b.vel.x, b.vel.z);
    const grounded = b.grounded;
    m.root.position.copy(b.pos);
    m.root.rotation.y = b.facing;
    // squash spring
    if (b.ev.land > 4) m.sqv -= Math.min(b.ev.land, 30) * 0.18;
    if (b.ev.jump || b.ev.bounce) m.sqv += 3.2;
    const target = grounded ? 1 : 1 + U.clamp(b.vel.y * 0.012, -0.08, 0.12);
    m.sqv += (target - m.sq) * 220 * dt - m.sqv * 13 * dt;
    m.sq = U.clamp(m.sq + m.sqv * dt, 0.6, 1.4);
    const breathe = grounded && hs < 0.5 ? Math.sin(t * 3 + m.phase) * 0.015 : 0;
    const sy = m.sq + breathe, sxz = 1 / Math.sqrt(sy);
    m.squash.scale.set(sxz, sy, sxz);
    // walk cycle
    const walk = grounded ? U.clamp(hs / 7, 0, 1) : 0;
    m.phase += dt * (2 + hs * 1.9);
    const sw = Math.sin(m.phase);
    for (let i = 0; i < 2; i++) {
      const dir = i ? -1 : 1;
      const fz = 0.05 + dir * sw * 0.17 * walk;
      const fy = 0.065 + Math.max(0, dir * Math.cos(m.phase)) * 0.09 * walk;
      m.feet[i].position.z = fz;
      m.feet[i].position.y = fy;
      m.legs[i].position.z = fz * 0.6;
      m.legs[i].position.y = 0.15 + (fy - 0.065) * 0.8;
    }
    // arms: swing when walking, flail up in the air
    const air = grounded ? 0 : 1;
    m.armUp = U.damp(m.armUp || 0, air, 12, dt);
    for (const a of m.arms) {
      const s = a.userData.side;
      a.rotation.x = -s * sw * 0.7 * walk + (air ? Math.sin(t * 18 + s) * 0.35 : 0);
      a.rotation.z = s * (0.35 + m.armUp * 1.6);
    }
    m.squash.position.y = walk * Math.abs(Math.cos(m.phase)) * 0.06;
    // lean + dive + stun tumble
    m.lean = U.damp(m.lean, U.clamp(hs / Phys.RUN, 0, 1.3) * 0.16, 10, dt);
    m.inner.rotation.x = m.lean;
    let px = 0, pz = 0;
    if (b.diving) px = 1.35;
    if (b.stun > 0) { m.wob += dt * 14; px = Math.sin(m.wob) * 0.5; pz = Math.cos(m.wob * 0.8) * 0.5; }
    m.pose.rotation.x = U.damp(m.pose.rotation.x, px, 14, dt);
    m.pose.rotation.z = U.damp(m.pose.rotation.z, pz, 14, dt);
    if (m.spin) m.spin.rotation.y += dt * (6 + hs * 3);
    if (m.bob) m.bob.position.y = 0.35 + Math.sin(t * 3) * 0.04;
  }

  return { build, animate, crownMesh: () => getHat('crown'), hatMesh: (id) => getHat(id), PROFILE, bendAt };
})();
