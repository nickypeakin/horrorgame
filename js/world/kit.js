// Building blocks for 3D scenes: materials, boxes, glows, light beams.
(function (G) {
  const K = {};
  const geoCache = {};

  K.lam = (color, opts) => new THREE.MeshLambertMaterial(Object.assign({ color }, opts || {}));
  K.phong = (color, opts) => new THREE.MeshPhongMaterial(Object.assign({ color, shininess: 60, specular: 0x555555 }, opts || {}));
  K.basic = (color, opts) => new THREE.MeshBasicMaterial(Object.assign({ color }, opts || {}));

  K.mats = {
    black: K.lam(0x0d0d0e),
    chrome: K.phong(0xb8bcc0, { shininess: 90, specular: 0xffffff }),
    darkMetal: K.phong(0x3b3d40, { shininess: 40 }),
    glass: K.phong(0x0b0f13, { shininess: 120, specular: 0x8899aa }),
    rubber: K.lam(0x121212),
  };
  // how much each shiny material reflects (see Atmos.applyEnv)
  K.mats.chrome.userData.env = 0.35; K.mats.darkMetal.userData.env = 0.15; K.mats.glass.userData.env = 0.3;

  // Box-mapped UVs in metres: every face shows the texture at its real size (tile = metres per
  // repeat), with u running along the face's longer side so wood grain follows boards and legs.
  // Works on BoxGeometry (any segment count): its vertices come face by face (+x,-x,+y,-y,+z,-z).
  function boxUV(geo, w, h, d, tile) {
    const P = geo.attributes.position, UV = geo.attributes.uv;
    const per = P.count / 6, ext = [w, h, d], p = [0, 0, 0];
    const off = (w * 13.7 + h * 7.3 + d * 3.1) % 1; // different sized boxes start at different spots
    for (let i = 0; i < P.count; i++) {
      const ax = Math.floor(Math.floor(i / per) / 2), a = (ax + 1) % 3, b = (ax + 2) % 3;
      p[0] = P.getX(i); p[1] = P.getY(i); p[2] = P.getZ(i);
      const ua = ext[a] >= ext[b] ? a : b, va = ua === a ? b : a;
      UV.setXY(i, p[ua] / tile + off, p[va] / tile + off * 0.7);
    }
    UV.needsUpdate = true;
    return geo;
  }
  const tileOf = (mat) => (mat && !Array.isArray(mat) && mat.userData && mat.userData.tile) || 0;
  K.boxGeo = function (w, h, d, tile) {
    const k = w + '|' + h + '|' + d + '|' + (tile || 0);
    if (geoCache[k]) return geoCache[k];
    const g = new THREE.BoxGeometry(w, h, d);
    if (tile) boxUV(g, w, h, d, tile);
    return (geoCache[k] = g);
  };

  // Box centered at x,y,z
  K.box = function (parent, w, h, d, mat, x, y, z, ry) {
    const m = new THREE.Mesh(K.boxGeo(w, h, d, tileOf(mat)), mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (ry) m.rotation.y = ry;
    if (parent) parent.add(m);
    return m;
  };
  // Box with softly rounded edges and corners (smooth normals, so it shades round, not blocky).
  // r = edge radius in metres (auto: a few cm, never more than 30% of the thinnest side).
  K.rboxGeo = function (w, h, d, r, tile) {
    if (r == null) r = Math.min(0.03, Math.min(w, h, d) * 0.3);
    r = Math.min(r, Math.min(w, h, d) * 0.49);
    if (r < 0.002) return K.boxGeo(w, h, d, tile);
    const k = 'r' + w + '|' + h + '|' + d + '|' + r + '|' + (tile || 0);
    if (geoCache[k]) return geoCache[k];
    const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3);
    const P = g.attributes.position, N = g.attributes.normal;
    const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r, n = new THREE.Vector3();
    const s = (c) => (c > 0 ? 1 : -1);
    const e = (c) => s(c) * Math.max(0, Math.abs(c * 3) - 0.5);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      n.set(e(x), e(y), e(z)).normalize();
      P.setXYZ(i, s(x) * hx + n.x * r, s(y) * hy + n.y * r, s(z) * hz + n.z * r);
      N.setXYZ(i, n.x, n.y, n.z);
    }
    if (tile) boxUV(g, w, h, d, tile);
    g.computeBoundingSphere();
    return (geoCache[k] = g);
  };
  K.rbox = function (parent, w, h, d, mat, x, y, z, ry, r) {
    const m = new THREE.Mesh(K.rboxGeo(w, h, d, r, tileOf(mat)), mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (ry) m.rotation.y = ry;
    if (parent) parent.add(m);
    return m;
  };
  // Box from min/max corners (handy for room layouts)
  K.boxMM = function (parent, x0, y0, z0, x1, y1, z1, mat) {
    return K.box(parent, x1 - x0, y1 - y0, z1 - z0, mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  };
  K.cyl = function (parent, rt, rb, h, mat, x, y, z, seg) {
    const geo = new THREE.CylinderGeometry(rt, rb, h, seg || 12);
    const tile = tileOf(mat);
    if (tile) { // texture runs along the length at its real size (grain up a table leg)
      const P = geo.attributes.position, UV = geo.attributes.uv, r = (rt + rb) / 2;
      for (let i = 0; i < P.count; i++) UV.setXY(i, P.getY(i) / tile, (Math.atan2(P.getZ(i), P.getX(i)) * r) / tile);
    }
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (parent) parent.add(m);
    return m;
  };
  K.sphere = function (parent, r, mat, x, y, z, ws, hs) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws || 12, hs || 10), mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (parent) parent.add(m);
    return m;
  };
  // A flat plane facing +Z by default
  K.plane = function (parent, w, h, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (parent) parent.add(m);
    return m;
  };

  // Additive glow sprite for light sources
  K.glow = function (parent, color, size, x, y, z, opacity) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: G.Tex.glow(), color, transparent: true, opacity: opacity == null ? 1 : opacity,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    s.scale.set(size, size, size);
    s.position.set(x || 0, y || 0, z || 0);
    if (parent) parent.add(s);
    return s;
  };

  // Fake volumetric light cone. Apex at the group origin, pointing down -Y.
  K.beam = function (parent, color, radius, length, opacity) {
    const geo = new THREE.CylinderGeometry(0.02, radius, length, 20, 1, true);
    geo.translate(0, -length / 2, 0);
    const mat = new THREE.MeshBasicMaterial({
      map: G.Tex.beam(), color, transparent: true, opacity: opacity == null ? 0.25 : opacity,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    // cylinder uv.y is 1 at the apex, which maps to the bright top of the beam texture
    const m = new THREE.Mesh(geo, mat);
    if (parent) parent.add(m);
    return m;
  };

  // Merge every static, opaque mesh in a scene into one mesh per material.
  // Cuts hundreds of draw calls down to a few dozen (important on Chromebooks).
  // Anything under an object with userData.dynamic = true is left alone.
  K.mergeStatic = function (scene) {
    scene.updateMatrixWorld(true);
    const inv = scene.matrixWorld.clone().invert(), rel = new THREE.Matrix4();
    const groups = new Map();
    scene.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.userData.keep || !o.visible) return;
      for (let p = o; p && p !== scene; p = p.parent) if (p.userData.dynamic) return;
      const m = o.material, g = o.geometry;
      if (Array.isArray(m) || m.transparent || m.blending !== THREE.NormalBlending) return;
      if (!g.index || !g.attributes.uv || !g.attributes.normal) return;
      if (!groups.has(m)) groups.set(m, []);
      groups.get(m).push(o);
    });
    const v = new THREE.Vector3(), nm = new THREE.Matrix3();
    let removed = 0;
    groups.forEach((meshes, mat) => {
      if (meshes.length < 2) return;
      let nv = 0, ni = 0;
      meshes.forEach((m) => { nv += m.geometry.attributes.position.count; ni += m.geometry.index.count; });
      const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
      const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
      let vo = 0, io = 0;
      meshes.forEach((m) => {
        const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv, I = g.index;
        rel.multiplyMatrices(inv, m.matrixWorld);
        nm.getNormalMatrix(rel);
        for (let i = 0; i < P.count; i++) {
          v.fromBufferAttribute(P, i).applyMatrix4(rel);
          pos[(vo + i) * 3] = v.x; pos[(vo + i) * 3 + 1] = v.y; pos[(vo + i) * 3 + 2] = v.z;
          v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
          nor[(vo + i) * 3] = v.x; nor[(vo + i) * 3 + 1] = v.y; nor[(vo + i) * 3 + 2] = v.z;
          uv[(vo + i) * 2] = UV.getX(i); uv[(vo + i) * 2 + 1] = UV.getY(i);
        }
        for (let k = 0; k < I.count; k++) idx[io + k] = I.getX(k) + vo;
        vo += P.count; io += I.count;
        m.parent.remove(m);
        removed++;
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      geo.computeBoundingSphere();
      scene.add(new THREE.Mesh(geo, mat));
    });
    return removed;
  };

  // Fake hard shadow: copies of a character's meshes flattened onto a wall plane,
  // as seen from a point light. Cheap and works on every quality setting.
  // plane: { normal: Vector3, d } where normal·p + d = 0.
  K.planarShadow = function (scene, root, plane, opacity) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x000000, transparent: true, opacity: opacity == null ? 0.72 : opacity, depthWrite: false, fog: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
      stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
    });
    const pairs = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      const m = new THREE.Mesh(o.geometry, mat);
      m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 2;
      scene.add(m);
      pairs.push([o, m]);
    });
    const S = new THREE.Matrix4(), n = plane.normal, d = plane.d;
    const shown = (o) => { for (let p = o; p; p = p.parent) { if (!p.visible) return false; if (p === root) return true; } return true; };
    const sh = {
      on: false, mat,
      update(L) {
        const dot = n.x * L.x + n.y * L.y + n.z * L.z + d;
        S.set(
          dot - L.x * n.x, -L.x * n.y, -L.x * n.z, -L.x * d,
          -L.y * n.x, dot - L.y * n.y, -L.y * n.z, -L.y * d,
          -L.z * n.x, -L.z * n.y, dot - L.z * n.z, -L.z * d,
          -n.x, -n.y, -n.z, dot - d);
        root.updateMatrixWorld(true);
        pairs.forEach(([o, m]) => {
          m.visible = sh.on && shown(o);
          if (!m.visible) return;
          m.matrix.multiplyMatrices(S, o.matrixWorld);
          m.matrixWorldNeedsUpdate = true;
        });
      },
      hide() { sh.on = false; pairs.forEach(([, m]) => { m.visible = false; }); },
    };
    sh.hide();
    return sh;
  };

  // Simple flicker generator: returns 0..1 brightness
  // Gentle flicker: the light breathes a little and now and then sags and recovers.
  // (No fast strobing. amount 0..1 = how badly the bulb misbehaves.)
  K.flicker = function (t, seed, amount) {
    if (typeof amount !== 'number') amount = amount ? 0.3 : 0.5;
    if (G.Settings.get('reduceFlashing')) return 0.9 + 0.03 * Math.sin(t * 1.5 + seed);
    const U = G.U;
    let v = 0.92 + 0.08 * (U.noise(t * 1.2 + seed * 17) * 0.5 + 0.5);
    const sag = U.noise(t * 0.25 + seed * 5); // rare, slow
    if (sag > 0.6) v *= 1 - Math.min(1, (sag - 0.6) * 4) * amount * 0.5 * (0.75 + 0.25 * U.noise(t * 6 + seed));
    return v;
  };

  G.Kit = K;
})(window.Game);
