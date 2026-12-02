'use strict';
// 3D graphics without WebGL.
// When a browser can't use WebGL, this draws the same 3D scenes with the plain 2D canvas:
// every shape is turned into flat-shaded polygons, projected through the same 3D camera, and painted
// far-to-near. Beans, balls and clouds are drawn as shaded ellipses facing the camera.
// It's slower and simpler-looking than WebGL (no shadows or textures), but it is real 3D.
const Soft3D = (() => {
  const V = THREE.Vector3;
  const SUN = new V(-18, 40, 14).normalize();
  const NEAR = 0.25;
  const MAX_CELL = 3.2; // big faces are cut into cells about this size so they sort properly
  const primCache = new WeakMap();
  const colCache = new WeakMap();
  const _v = new V(), _w = new V(), _n = new V(), _e1 = new V(), _e2 = new V();
  const _m = new THREE.Matrix4(), _mv = new THREE.Matrix4();
  const _c = new THREE.Color(), _fog = new THREE.Color();

  // ---------- shapes, built once per geometry ----------
  function addFace(p, pts, m) {
    const base = p.verts.length / 3;
    for (const q of pts) p.verts.push(q[0], q[1], q[2]);
    p.faces.push({ i: pts.map((_, k) => base + k), m });
  }
  // a flat rectangle face split into cells
  function gridFace(p, o, u, v, m) {
    const lu = Math.hypot(u[0], u[1], u[2]), lv = Math.hypot(v[0], v[1], v[2]);
    const nu = Math.min(12, Math.max(1, Math.ceil(lu / MAX_CELL))), nv = Math.min(12, Math.max(1, Math.ceil(lv / MAX_CELL)));
    for (let a = 0; a < nu; a++) {
      for (let b = 0; b < nv; b++) {
        const pt = (s, t) => [o[0] + u[0] * s + v[0] * t, o[1] + u[1] * s + v[1] * t, o[2] + u[2] * s + v[2] * t];
        addFace(p, [pt(a / nu, b / nv), pt((a + 1) / nu, b / nv), pt((a + 1) / nu, (b + 1) / nv), pt(a / nu, (b + 1) / nv)], m);
      }
    }
  }
  function boxPrim(w, h, d) {
    const p = { type: 'poly', verts: [], faces: [], closed: true };
    const x = w / 2, y = h / 2, z = d / 2;
    // material order matches BoxGeometry: +x, -x, +y, -y, +z, -z
    gridFace(p, [x, -y, z], [0, 0, -d], [0, h, 0], 0);
    gridFace(p, [-x, -y, -z], [0, 0, d], [0, h, 0], 1);
    gridFace(p, [-x, y, z], [w, 0, 0], [0, 0, -d], 2);
    gridFace(p, [-x, -y, -z], [w, 0, 0], [0, 0, d], 3);
    gridFace(p, [-x, -y, z], [w, 0, 0], [0, h, 0], 4);
    gridFace(p, [x, -y, -z], [-w, 0, 0], [0, h, 0], 5);
    return p;
  }
  function cylPrim(rt, rb, h, segs, open) {
    const p = { type: 'poly', verts: [], faces: [], closed: !open };
    const n = Math.max(5, Math.min(segs || 16, Math.max(rt, rb) > 3 ? 28 : 16));
    const y = h / 2;
    const ring = (r, yy, k) => [r * Math.sin(k / n * Math.PI * 2), yy, r * Math.cos(k / n * Math.PI * 2)];
    const tall = Math.min(8, Math.max(1, Math.ceil(h / MAX_CELL)));
    for (let k = 0; k < n; k++) {
      for (let s = 0; s < tall; s++) {
        const y0 = -y + h * s / tall, y1 = -y + h * (s + 1) / tall;
        const r0 = rb + (rt - rb) * s / tall, r1 = rb + (rt - rb) * (s + 1) / tall;
        if (r1 < 1e-4) addFace(p, [ring(r0, y0, k), ring(r0, y0, k + 1), [0, y1, 0]], 0);
        else addFace(p, [ring(r0, y0, k), ring(r0, y0, k + 1), ring(r1, y1, k + 1), ring(r1, y1, k)], 0);
      }
    }
    if (!open) {
      // caps: big ones are cut into rings and slices
      for (const [r, yy, m, flip] of [[rt, y, 1, false], [rb, -y, 2, true]]) {
        if (r < 1e-4) continue;
        const rings = Math.min(6, Math.max(1, Math.ceil(r / MAX_CELL)));
        if (rings === 1) {
          const pts = [];
          for (let k = 0; k < n; k++) pts.push(ring(r, yy, flip ? n - k : k));
          addFace(p, pts, m);
          continue;
        }
        for (let a = 0; a < rings; a++) {
          const ra = r * a / rings, rb2 = r * (a + 1) / rings;
          for (let k = 0; k < n; k++) {
            const k0 = flip ? k + 1 : k, k1 = flip ? k : k + 1;
            if (a === 0) addFace(p, [[0, yy, 0], ring(rb2, yy, k0), ring(rb2, yy, k1)], m);
            else addFace(p, [ring(ra, yy, k0), ring(rb2, yy, k0), ring(rb2, yy, k1), ring(ra, yy, k1)], m);
          }
        }
      }
    }
    return p;
  }
  function planePrim(w, h) {
    const p = { type: 'poly', verts: [], faces: [], closed: false };
    gridFace(p, [-w / 2, -h / 2, 0], [w, 0, 0], [0, h, 0], 0);
    return p;
  }
  function prim(geo) {
    let p = primCache.get(geo);
    if (p) return p;
    const q = geo.parameters || {};
    switch (geo.type) {
      case 'BoxGeometry': p = boxPrim(q.width, q.height, q.depth); break;
      case 'CylinderGeometry': p = cylPrim(q.radiusTop, q.radiusBottom, q.height, q.radialSegments, q.openEnded); break;
      case 'ConeGeometry': p = cylPrim(0, q.radius, q.height, q.radialSegments, true); p.closed = true; break;
      case 'SphereGeometry': p = { type: 'sphere', r: q.radius }; break;
      case 'TorusGeometry': p = { type: 'torus', R: q.radius, r: q.tube }; break;
      case 'PlaneGeometry': p = q.width > 300 ? { type: 'skip' } : planePrim(q.width, q.height); break;
      case 'CapsuleGeometry': p = cylPrim(q.radius, q.radius, q.length + q.radius * 2, 8, false); break;
      default: p = { type: 'skip' };
    }
    if (p.verts) { p.verts = new Float32Array(p.verts); p.n = p.verts.length / 3; }
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    primCache.set(geo, p);
    return p;
  }

  // ---------- colours ----------
  function texColor(map) {
    if (!map || !Gfx.tex) return null;
    if (map === Gfx.tex.stripe) return 0xff8aa0;
    if (map === Gfx.tex.stripeY) return 0xffc61a;
    if (map === Gfx.tex.checker) return 0x8f8d9c;
    if (map.source && Gfx.tex.chevron && map.source === Gfx.tex.chevron.source) return 0x6b7280;
    return null;
  }
  // base colour of a material, or null if we don't draw it
  function matColor(mat) {
    let c = colCache.get(mat);
    if (c !== undefined) return c;
    c = null;
    if (mat && mat.type !== 'ShaderMaterial' && mat.color) {
      const t = texColor(mat.map);
      c = { c: new THREE.Color(t != null ? t : mat.color), a: mat.transparent ? (mat.opacity == null ? 1 : mat.opacity) : 1, basic: mat.type === 'MeshBasicMaterial' };
    }
    colCache.set(mat, c);
    return c;
  }
  const css = (c) => `rgb(${(c.r * 255) | 0},${(c.g * 255) | 0},${(c.b * 255) | 0})`;
  const hexCss = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0').slice(-6);
  const WHITE = new THREE.Color(1, 1, 1);
  const shadeHex = (hex, k) => css(new THREE.Color(hex).multiplyScalar(k));
  // the rings of the bean's body used to find its outline: [radius, height]
  const BEAN_RINGS = Wobbler.PROFILE.filter((p, i) => i % 2 === 0 || i === Wobbler.PROFILE.length - 1);
  // the outline around a set of screen points (monotone chain)
  function convexHull(pts) {
    const p = pts.slice().sort((a, b) => a.x - b.x || a.y - b.y);
    if (p.length < 3) return p;
    const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
    const lo = [], hi = [];
    for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (hi.length >= 2 && cross(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
    lo.pop(); hi.pop();
    return lo.concat(hi);
  }

  const HAT_COLORS = {
    beanie: '#ff5f6d', cone: '#ff8aa0', bow: '#ff4f9a', cap: '#3b7bff', propeller: '#ffd23f', horns: '#fff3d6',
    halo: '#fff07a', star: '#a9e8ff', laurel: '#e6b422', crown: '#ffc933', tophat: '#24242e',
  };

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.g = canvas.getContext('2d', { alpha: false });
      this.scale = 0.8;
      this.w = 1; this.h = 1;
      this.camPos = new V();
      this.m3 = new THREE.Matrix3();
    }
    get ok() { return !!this.g; }
    setQuality(q) { this.scale = q >= 2 ? 1 : q === 1 ? 0.8 : 0.6; }
    resize(w, h) {
      this.cw = w; this.ch = h;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      this.w = Math.max(1, Math.round(w * dpr * this.scale));
      this.h = Math.max(1, Math.round(h * dpr * this.scale));
      this.canvas.width = this.w;
      this.canvas.height = this.h;
    }

    // Painting order: farther first. Things lower than the camera are pushed back a little (the camera
    // looks down, so higher things cover lower ones), and upward-facing surfaces (floors) a little more
    // so anything standing on them is painted after them.
    sortKey(depth, y, up) {
      return depth + 0.3 * Math.max(0, this.camPos.y - y) + (up ? 0.8 : 0);
    }

    // world point (in _v) -> view space (in out)
    toView(x, y, z, out) {
      const e = this.ve;
      out.set(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
      return out;
    }
    sx(v) { return this.w / 2 + this.f * v.x / -v.z; }
    sy(v) { return this.h / 2 - this.f * v.y / -v.z; }

    shadeColor(base, n, depth, basic, out) {
      out.copy(base);
      if (!basic) {
        const l = n.dot(SUN);
        const k = l > 0.45 ? 1.0 : l > 0.05 ? 0.86 : n.y < -0.3 ? 0.62 : 0.74;
        out.multiplyScalar(k);
      }
      if (this.fog && depth > this.fog.near) {
        const t = Math.min(1, (depth - this.fog.near) / (this.fog.far - this.fog.near));
        out.lerp(this.fogCol, t);
      }
      return out;
    }

    // ---------- the frame ----------
    render(scene, camera) {
      const g = this.g;
      if (!g) return;
      camera.updateMatrixWorld();
      scene.updateMatrixWorld();
      this.ve = camera.matrixWorldInverse.elements;
      this.f = (this.h / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
      this.aspect = this.w / this.h;
      this.fog = scene.fog || null;
      this.camPos.setFromMatrixPosition(camera.matrixWorld);
      if (this.fog) this.fogCol = _fog.copy(this.fog.color);
      this.far = this.fog ? this.fog.far : 400;
      this.background(scene, camera);
      const items = [];
      this.items = items;
      const walk = (o) => {
        if (!o.visible) return;
        if (o.userData.bean) { this.bean(o); return; }
        if (o.isInstancedMesh) this.instanced(o);
        else if (o.isMesh) this.mesh(o, o.matrixWorld);
        else if (o.isSprite) this.sprite(o);
        for (const ch of o.children) walk(ch);
      };
      for (const ch of scene.children) walk(ch);
      items.sort((a, b) => b.d - a.d);
      g.lineJoin = 'round';
      for (const it of items) {
        if (it.draw) { it.draw(g); continue; }
        g.globalAlpha = it.a;
        g.beginPath();
        const p = it.p;
        g.moveTo(p[0], p[1]);
        for (let k = 2; k < p.length; k += 2) g.lineTo(p[k], p[k + 1]);
        g.closePath();
        g.fillStyle = it.c;
        g.fill();
        // a thin edge of the same colour hides the hairline gaps between neighbouring faces
        if (it.a === 1) { g.strokeStyle = it.e || it.c; g.lineWidth = it.e ? 1.2 : 1; g.stroke(); }
      }
      g.globalAlpha = 1;
    }

    background(scene, camera) {
      const g = this.g, w = this.w, h = this.h;
      const pal = scene.userData.pal || Gfx.PALETTES[0];
      // the horizon: where a far-away level point straight ahead lands on screen
      _v.set(0, 0, -1).applyQuaternion(camera.quaternion);
      _v.y = 0;
      if (_v.lengthSq() < 1e-6) _v.set(0, 0, -1);
      _v.normalize().multiplyScalar(1000).add(camera.position);
      _v.y = camera.position.y;
      this.toView(_v.x, _v.y, _v.z, _w);
      let hy = _w.z < -0.01 ? this.sy(_w) : (_w.y > 0 ? -1 : h + 1);
      hy = Math.max(-h, Math.min(2 * h, hy));
      const sky = g.createLinearGradient(0, Math.min(0, hy - h), 0, hy);
      sky.addColorStop(0, hexCss(pal.skyTop));
      sky.addColorStop(1, hexCss(pal.skyMid));
      g.fillStyle = sky;
      g.fillRect(0, 0, w, Math.max(0, hy));
      if (hy < h) {
        const sea = g.createLinearGradient(0, hy, 0, h);
        sea.addColorStop(0, hexCss(pal.fog));
        sea.addColorStop(0.08, hexCss(pal.sea));
        sea.addColorStop(1, css(new THREE.Color(pal.sea).multiplyScalar(0.85)));
        g.fillStyle = sea;
        g.fillRect(0, Math.max(0, hy), w, h - Math.max(0, hy));
      }
    }

    // is a sphere (world centre c, radius r) in front of the camera and on screen? returns view depth or -1
    visibleSphere(c, r) {
      this.toView(c.x, c.y, c.z, _w);
      const d = -_w.z;
      if (d + r < NEAR || d - r > this.far) return -1;
      const lim = (d + r) / this.f;
      if (Math.abs(_w.x) - r > lim * this.w * 0.6 || Math.abs(_w.y) - r > lim * this.h * 0.6) return -1;
      return d;
    }

    mesh(o, M, colorOverride) {
      const p = prim(o.geometry);
      if (p.type === 'skip') return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      // blob shadows: a soft dark ellipse on the ground
      if (o.material && o.material.map && Gfx.tex && o.material.map === Gfx.tex.blob) { this.blob(o, M); return; }
      if (p.type === 'poly' && !p.closed && mats[0] && mats[0].transparent && mats[0].map) return; // text signs
      const bs = o.geometry.boundingSphere;
      _v.copy(bs.center).applyMatrix4(M);
      const sc = Math.max(M.elements[0] ** 2 + M.elements[1] ** 2 + M.elements[2] ** 2, M.elements[4] ** 2 + M.elements[5] ** 2 + M.elements[6] ** 2, M.elements[8] ** 2 + M.elements[9] ** 2 + M.elements[10] ** 2);
      const rad = bs.radius * Math.sqrt(sc);
      const d0 = this.visibleSphere(_v, rad);
      if (d0 < 0) return;
      if (p.type === 'sphere') {
        const mc = colorOverride || matColor(mats[0]);
        if (!mc) return;
        this.ball(_v.clone(), rad, mc, d0);
        return;
      }
      if (p.type === 'torus') {
        const mc = colorOverride || matColor(mats[0]);
        if (mc) this.torus(o, M, p, mc);
        return;
      }
      // transform every vertex to world and view space
      const n = p.n, vs = p.verts;
      if (!this.wbuf || this.wbuf.length < n * 3) { this.wbuf = new Float32Array(n * 3 + 300); this.vbuf = new Float32Array(n * 3 + 300); }
      const W = this.wbuf, VB = this.vbuf, e = M.elements;
      for (let i = 0; i < n; i++) {
        const x = vs[i * 3], y = vs[i * 3 + 1], z = vs[i * 3 + 2];
        const wx = e[0] * x + e[4] * y + e[8] * z + e[12], wy = e[1] * x + e[5] * y + e[9] * z + e[13], wz = e[2] * x + e[6] * y + e[10] * z + e[14];
        W[i * 3] = wx; W[i * 3 + 1] = wy; W[i * 3 + 2] = wz;
        this.toView(wx, wy, wz, _w);
        VB[i * 3] = _w.x; VB[i * 3 + 1] = _w.y; VB[i * 3 + 2] = _w.z;
      }
      // a mirrored object (negative scale) turns its faces inside out
      const flip = this.m3.setFromMatrix4(M).determinant() < 0;
      for (const f of p.faces) {
        const ix = f.i;
        const a = ix[0] * 3, b = ix[1] * 3, c = ix[2] * 3;
        _e1.set(W[b] - W[a], W[b + 1] - W[a + 1], W[b + 2] - W[a + 2]);
        _e2.set(W[c] - W[a], W[c + 1] - W[a + 1], W[c + 2] - W[a + 2]);
        _n.crossVectors(_e1, _e2);
        if (flip) _n.negate();
        const nl = _n.length();
        if (nl < 1e-9) continue;
        _n.divideScalar(nl);
        // back faces: the face points away from the camera
        const vx = VB[a], vy = VB[a + 1], vz = VB[a + 2];
        _e1.set(VB[b] - vx, VB[b + 1] - vy, VB[b + 2] - vz);
        _e2.set(VB[c] - vx, VB[c + 1] - vy, VB[c + 2] - vz);
        const facing = (_e1.y * _e2.z - _e1.z * _e2.y) * vx + (_e1.z * _e2.x - _e1.x * _e2.z) * vy + (_e1.x * _e2.y - _e1.y * _e2.x) * vz;
        if (p.closed && (flip ? -facing : facing) >= 0) continue;
        if (!p.closed && (flip ? -facing : facing) >= 0) _n.negate(); // two-sided: light the side we see
        const mat = colorOverride ? null : (mats[f.m] || mats[0]);
        const mc = colorOverride || matColor(mat);
        if (!mc) continue;
        // clip against the near plane, project
        let pts = [];
        let depth = 0, cnt = 0, wy = 0;
        for (const k of ix) { pts.push([VB[k * 3], VB[k * 3 + 1], VB[k * 3 + 2]]); wy += W[k * 3 + 1]; }
        wy /= ix.length;
        pts = clipNear(pts);
        if (pts.length < 3) continue;
        const out = [];
        let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity;
        for (const q of pts) {
          const X = this.w / 2 + this.f * q[0] / -q[2], Y = this.h / 2 - this.f * q[1] / -q[2];
          out.push(X, Y);
          if (X < minx) minx = X; if (X > maxx) maxx = X; if (Y < miny) miny = Y; if (Y > maxy) maxy = Y;
          depth += -q[2]; cnt++;
        }
        if (maxx < 0 || minx > this.w || maxy < 0 || miny > this.h) continue;
        depth /= cnt;
        if (depth > this.far) continue;
        this.shadeColor(mc.c, _n, depth, mc.basic, _c);
        this.items.push({ d: this.sortKey(depth, wy, _n.y > 0.6), p: out, c: css(_c), a: mc.a });
      }
    }

    // floor tiles and clouds are instanced meshes
    instanced(im) {
      const geo = im.geometry;
      const p = prim(geo);
      const arr = im.instanceMatrix.array, colA = im.instanceColor ? im.instanceColor.array : null;
      const base = matColor(Array.isArray(im.material) ? im.material[0] : im.material);
      if (!base) return;
      const M = new THREE.Matrix4();
      const tc = { c: new THREE.Color(), a: base.a, basic: base.basic };
      for (let i = 0; i < im.count; i++) {
        const o = i * 16;
        if (Math.hypot(arr[o], arr[o + 1], arr[o + 2]) < 0.02) continue;
        M.fromArray(arr, o).premultiply(im.matrixWorld);
        if (p.type === 'sphere') {
          // clouds: a puffy ellipse
          _v.setFromMatrixPosition(M);
          const r = p.r * Math.hypot(M.elements[0], M.elements[1], M.elements[2]);
          const d = this.visibleSphere(_v, r);
          if (d < 0) continue;
          this.ball(_v.clone(), r, base, d, 0.7);
          continue;
        }
        if (p.type !== 'poly' || geo.type === 'PlaneGeometry') continue; // confetti: skip
        tc.c.copy(base.c);
        if (colA) tc.c.setRGB(colA[i * 3], colA[i * 3 + 1], colA[i * 3 + 2]).multiply(base.c);
        this.mesh({ geometry: geo, material: im.material }, M, tc);
      }
    }

    blob(o, M) {
      _v.setFromMatrixPosition(M);
      const d = this.visibleSphere(_v, 1);
      if (d < 0) return;
      const sx = Math.hypot(M.elements[0], M.elements[1], M.elements[2]) * 0.55;
      const pts = [];
      for (let k = 0; k < 12; k++) {
        const a = k / 12 * Math.PI * 2;
        this.toView(_v.x + Math.cos(a) * sx, _v.y, _v.z + Math.sin(a) * sx * 0.8, _w);
        if (_w.z > -NEAR) return;
        pts.push(this.sx(_w), this.sy(_w));
      }
      this.items.push({ d: this.sortKey(d, _v.y, true) - 0.5, p: pts, c: 'rgba(30,20,60,0.22)', a: 1, e: 'rgba(0,0,0,0)' });
    }

    ball(c, r, mc, d, squashY) {
      this.toView(c.x, c.y, c.z, _w);
      const X = this.sx(_w), Y = this.sy(_w), R = this.f * r / d;
      if (R < 0.4) return;
      this.shadeColor(mc.c, _n.set(0, 1, 0), d, true, _c);
      const lit = css(_c);
      const dark = css(_c.clone().multiplyScalar(0.72));
      const ry = R * (squashY || 1);
      this.items.push({
        d: this.sortKey(d, c.y, false), draw: (g) => {
          g.globalAlpha = mc.a;
          const gr = g.createRadialGradient(X - R * 0.35, Y - ry * 0.4, R * 0.1, X, Y, R);
          gr.addColorStop(0, lit); gr.addColorStop(0.7, lit); gr.addColorStop(1, dark);
          g.fillStyle = gr;
          g.beginPath(); g.ellipse(X, Y, R, ry, 0, 0, Math.PI * 2); g.fill();
          g.globalAlpha = 1;
        },
      });
    }

    torus(o, M, p, mc) {
      const pts = [];
      let d = 0;
      for (let k = 0; k <= 16; k++) {
        const a = k / 16 * Math.PI * 2;
        _v.set(Math.cos(a) * p.R, Math.sin(a) * p.R, 0).applyMatrix4(M);
        this.toView(_v.x, _v.y, _v.z, _w);
        if (_w.z > -NEAR) return;
        pts.push(this.sx(_w), this.sy(_w));
        d += -_w.z;
      }
      d /= 17;
      const ty = new V().setFromMatrixPosition(M).y;
      const lw = Math.max(1, this.f * p.r * 2 * Math.hypot(M.elements[0], M.elements[1], M.elements[2]) / d);
      this.shadeColor(mc.c, _n.set(0, 1, 0), d, mc.basic, _c);
      const col = css(_c);
      this.items.push({
        d: this.sortKey(d, ty, false), draw: (g) => {
          g.beginPath(); g.moveTo(pts[0], pts[1]);
          for (let k = 2; k < pts.length; k += 2) g.lineTo(pts[k], pts[k + 1]);
          g.strokeStyle = col; g.lineWidth = lw; g.stroke();
        },
      });
    }

    // name tags (sprites): the tag's picture, facing the camera
    sprite(s) {
      const map = s.material && s.material.map;
      if (!map || !map.image) return;
      _v.setFromMatrixPosition(s.matrixWorld);
      const d = this.visibleSphere(_v, 2);
      if (d < 0) return;
      this.toView(_v.x, _v.y, _v.z, _w);
      const X = this.sx(_w), Y = this.sy(_w);
      const e = s.matrixWorld.elements;
      let W = this.f * Math.hypot(e[0], e[1], e[2]) / d, H = this.f * Math.hypot(e[4], e[5], e[6]) / d;
      if (W < 6) return;
      const maxW = this.w * 0.13;
      if (W > maxW) { H *= maxW / W; W = maxW; }
      const img = map.image;
      this.items.push({ d: d - 2, draw: (g) => g.drawImage(img, X - W / 2, Y - H / 2, W, H) });
    }

    // ---------- beans ----------
    // A bean is drawn from its own 3D shape: rings of the body are projected and wrapped into a smooth
    // outline, which is filled and shaded (round sides, darker low down, a glossy highlight). The face,
    // belly and cheeks are painted on flat patches of the surface so they turn with the bean. No outlines.
    bean(root) {
      const m = root.userData.model, look = root.userData.look || {};
      if (!m) return;
      const S = m.squash.matrixWorld, Se = S.elements;
      _v.set(0, 0.78, 0).applyMatrix4(S);
      const d = this.visibleSphere(_v, 1.2 * Math.hypot(Se[4], Se[5], Se[6]));
      if (d < 1.6) return;
      const beanY = _v.y;
      const k = Math.hypot(Se[0], Se[1], Se[2]);
      const u = this.f / d * k; // pixels per bean unit
      if (u < 2.5) return;
      const P = (x, y, z) => {
        _v.set(x, y, z).applyMatrix4(S);
        this.toView(_v.x, _v.y, _v.z, _w);
        return { x: this.sx(_w), y: this.sy(_w), z: -_w.z };
      };
      const bend = Wobbler.bendAt;
      // the outline
      const detail = u >= 12; // far-away beans skip the finer shading
      const steps = u > 18 ? 14 : 8, pts = [];
      for (const [r, y] of BEAN_RINGS) {
        const z0 = bend(y);
        if (r < 0.01) { pts.push(P(0, y, z0)); continue; }
        for (let i = 0; i < steps; i++) {
          const a = (i / steps) * Math.PI * 2;
          pts.push(P(Math.cos(a) * r, y, Math.sin(a) * r + z0));
        }
      }
      const hull = convexHull(pts);
      if (hull.length < 3) return;
      // the bean's own screen frame: x across, y down its length
      const B = P(0, 0.16, bend(0.16)), T = P(0, 1.42, bend(1.42));
      const ang = Math.atan2(T.x - B.x, B.y - T.y), ca = Math.cos(ang), sa = Math.sin(ang);
      const cx = (T.x + B.x) / 2, cy = (T.y + B.y) / 2;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of hull) {
        const dx = p.x - cx, dy = p.y - cy, lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
        if (lx < x0) x0 = lx; if (lx > x1) x1 = lx; if (ly < y0) y0 = ly; if (ly > y1) y1 = ly;
      }
      const W = x1 - x0, H = y1 - y0;
      // a flat patch on the surface at (x, y, z) facing n: its centre and the screen size of one unit
      // across (a, along the bean's x) and up (b); f = how much it faces the camera (below 0 = away)
      const patch = (x, y, z, nx, ny, nz) => {
        const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
        let tx = nz, tz = -nx; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
        const bx = ny * tz, by = nz * tx - nx * tz, bz = -ny * tx;
        const C = P(x, y, z), A = P(x + tx * 0.1, y, z + tz * 0.1), Bp = P(x + bx * 0.1, y + by * 0.1, z + bz * 0.1);
        _n.set(nx, ny, nz).transformDirection(S);
        _v.set(x, y, z).applyMatrix4(S);
        _e1.copy(this.camPos).sub(_v).normalize();
        return { x: C.x, y: C.y, ax: (A.x - C.x) * 10, ay: (A.y - C.y) * 10, bx: (Bp.x - C.x) * 10, by: (Bp.y - C.y) * 10, f: _n.dot(_e1) };
      };
      const fe = (q, ox, oy) => [q.x + q.ax * ox + q.bx * oy, q.y + q.ay * ox + q.by * oy];
      const ellipseOn = (g, q, ox, oy, rx, ry, a0 = 0, a1 = Math.PI * 2, n = 18) => {
        for (let i = 0; i <= n; i++) {
          const t = a0 + (a1 - a0) * (i / n);
          const [px, py] = fe(q, ox + Math.cos(t) * rx, oy + Math.sin(t) * ry);
          if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
      };
      // colours (faded into the fog with distance)
      let fogT = 0;
      if (this.fog && d > this.fog.near) fogT = Math.min(1, (d - this.fog.near) / (this.fog.far - this.fog.near));
      const fogged = (c) => (fogT > 0 ? c.lerp(this.fogCol, fogT) : c);
      const base = new THREE.Color(look.color != null ? look.color : 0xff6fb5);
      const bodyCol = css(fogged(base.clone()));
      const armCol = css(fogged(base.clone().multiplyScalar(0.9)));
      const backCol = css(fogged(base.clone().multiplyScalar(0.7)));
      const footCol = css(fogged(base.clone().multiplyScalar(0.58)));
      const lb = fogged(base.clone().lerp(WHITE, 0.45));
      const bellyRGB = `${(lb.r * 255) | 0},${(lb.g * 255) | 0},${(lb.b * 255) | 0}`;
      const fc = (hex) => css(fogged(new THREE.Color(hex)));
      const eyeW = fc(0xffffff), eyeB = fc(0x1b1b26), mouthC = fc(0x5a1f2e), cheekC = fc(0xff94b9);
      const vis = 1 - fogT;
      // limbs and face
      const dc = P(0, 0.8, bend(0.8)).z;
      const arms = m.arms.map((a) => {
        const pa = new V().setFromMatrixPosition(a.matrixWorld), pb = new V().setFromMatrixPosition(a.children[0].matrixWorld);
        pb.sub(pa).multiplyScalar(2).add(pa);
        pa.lerp(pb, 0.2);
        this.toView(pa.x, pa.y, pa.z, _w); const A = { x: this.sx(_w), y: this.sy(_w), z: -_w.z };
        this.toView(pb.x, pb.y, pb.z, _w); const Bh = { x: this.sx(_w), y: this.sy(_w), z: -_w.z };
        return { A, B: Bh, behind: (A.z + Bh.z) / 2 > dc + 0.06 * k };
      });
      const feet = m.feet.map((f) => { _v.setFromMatrixPosition(f.matrixWorld); this.toView(_v.x, _v.y, _v.z, _w); return { x: this.sx(_w), y: this.sy(_w) }; });
      const eyes = [-1, 1].map((s) => ({ s, q: patch(s * 0.15, 1.03, 0.43, s * 0.32, 0.08, 0.94) }));
      const mouth = patch(0, 0.85, 0.42, 0, 0.12, 1);
      const cheeks = [-1, 1].map((s) => patch(s * 0.25, 0.9, 0.33, s * 0.6, 0.05, 0.8));
      const belly = patch(0, 0.56, 0.42, 0, 0, 1);
      const hatTop = P(0, 1.44, -0.1);
      const marker = root.children.find((c) => c.isMesh && c.geometry && c.geometry.type === 'ConeGeometry' && c.visible);
      let mk = null;
      if (marker) { _v.setFromMatrixPosition(marker.matrixWorld); this.toView(_v.x, _v.y, _v.z, _w); if (_w.z < -NEAR) mk = { x: this.sx(_w), y: this.sy(_w) }; }
      const TAU = Math.PI * 2;

      const drawArm = (g, a, colr, front) => {
        g.lineCap = 'round';
        if (front) { // a soft shadow where the arm lies over the body
          g.globalAlpha = 0.16 * vis; g.strokeStyle = '#1a1030'; g.lineWidth = u * 0.16;
          g.beginPath(); g.moveTo(a.A.x + u * 0.03, a.A.y + u * 0.04); g.lineTo(a.B.x + u * 0.03, a.B.y + u * 0.04); g.stroke();
          g.globalAlpha = 1;
        }
        g.strokeStyle = colr; g.lineWidth = u * 0.15;
        g.beginPath(); g.moveTo(a.A.x, a.A.y); g.lineTo(a.B.x, a.B.y); g.stroke();
        g.fillStyle = colr; g.beginPath(); g.arc(a.B.x, a.B.y, u * 0.1, 0, TAU); g.fill();
        g.globalAlpha = 0.35 * vis; g.fillStyle = '#ffffff';
        g.beginPath(); g.arc(a.B.x - u * 0.03, a.B.y - u * 0.035, u * 0.035, 0, TAU); g.fill();
        g.globalAlpha = 1;
      };
      const traceBody = (g) => {
        const n = hull.length;
        g.beginPath();
        g.moveTo((hull[n - 1].x + hull[0].x) / 2, (hull[n - 1].y + hull[0].y) / 2);
        for (let i = 0; i < n; i++) {
          const a = hull[i], b = hull[(i + 1) % n];
          g.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
        }
        g.closePath();
      };

      this.items.push({
        d: this.sortKey(d, beanY, false) - 0.2, draw: (g) => {
          for (const a of arms) if (a.behind) drawArm(g, a, backCol, false);
          for (const f of feet) {
            g.beginPath(); g.ellipse(f.x, f.y, u * 0.13, u * 0.085, ang, 0, TAU); g.fillStyle = footCol; g.fill();
            g.globalAlpha = 0.25 * vis; g.beginPath(); g.ellipse(f.x - u * 0.02, f.y - u * 0.03, u * 0.06, u * 0.03, ang, 0, TAU);
            g.fillStyle = '#ffffff'; g.fill(); g.globalAlpha = 1;
          }
          // body
          traceBody(g);
          g.fillStyle = bodyCol; g.fill();
          g.save();
          g.clip();
          g.save();
          g.translate(cx, cy); g.rotate(ang);
          // round sides: light from the upper left
          let gr = g.createLinearGradient(x0, 0, x1, 0);
          gr.addColorStop(0, `rgba(25,12,45,${0.34 * vis})`);
          gr.addColorStop(0.2, `rgba(25,12,45,${0.06 * vis})`);
          gr.addColorStop(0.4, `rgba(255,255,255,${0.12 * vis})`);
          gr.addColorStop(0.62, 'rgba(255,255,255,0)');
          gr.addColorStop(0.84, `rgba(25,12,45,${0.12 * vis})`);
          gr.addColorStop(1, `rgba(25,12,45,${0.38 * vis})`);
          g.fillStyle = gr; g.fillRect(x0, y0, W, H);
          // a touch lighter on top, darker low down
          if (detail) {
          gr = g.createLinearGradient(0, y0, 0, y1);
          gr.addColorStop(0, `rgba(255,255,255,${0.1 * vis})`);
          gr.addColorStop(0.45, 'rgba(255,255,255,0)');
          gr.addColorStop(0.68, 'rgba(25,12,45,0)');
          gr.addColorStop(1, `rgba(25,12,45,${0.3 * vis})`);
          g.fillStyle = gr; g.fillRect(x0, y0, W, H);
          }
          g.restore();
          // the lighter belly
          if (detail && belly.f > 0) {
            g.save();
            g.transform(belly.ax, belly.ay, belly.bx, belly.by, belly.x, belly.y);
            const bg = g.createRadialGradient(0, 0, 0, 0, 0, 0.3);
            const ba = Math.min(1, belly.f * 1.6);
            bg.addColorStop(0, `rgba(${bellyRGB},${0.85 * ba})`);
            bg.addColorStop(0.6, `rgba(${bellyRGB},${0.6 * ba})`);
            bg.addColorStop(1, `rgba(${bellyRGB},0)`);
            g.fillStyle = bg; g.beginPath(); g.arc(0, 0, 0.3, 0, TAU); g.fill();
            g.restore();
          }
          // glossy jelly shine
          g.save();
          g.translate(cx, cy); g.rotate(ang);
          if (detail) {
            const hx = x0 + W * 0.3, hy = y0 + H * 0.2;
            gr = g.createRadialGradient(hx, hy, 0, hx, hy, W * 0.34);
            gr.addColorStop(0, `rgba(255,255,255,${0.5 * vis})`);
            gr.addColorStop(0.45, `rgba(255,255,255,${0.18 * vis})`);
            gr.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = gr; g.fillRect(x0, y0, W, H);
          }
          g.globalAlpha = 0.55 * vis; g.fillStyle = '#ffffff';
          g.beginPath(); g.ellipse(x0 + W * 0.27, y0 + H * 0.15, W * 0.075, H * 0.04, -0.6, 0, TAU); g.fill();
          g.globalAlpha = 1;
          g.restore();
          // face
          for (const c of cheeks) {
            if (c.f <= 0.05) continue;
            g.globalAlpha = 0.55 * Math.min(1, c.f * 2); g.fillStyle = cheekC;
            g.beginPath(); ellipseOn(g, c, 0, 0, 0.07, 0.045); g.fill();
            g.globalAlpha = 1;
          }
          if (mouth.f > 0.05) {
            g.beginPath(); ellipseOn(g, mouth, 0, 0.02, 0.07, 0.07, Math.PI * 1.15, Math.PI * 1.85, 10);
            g.lineCap = 'round'; g.lineWidth = Math.max(1, u * 0.04); g.strokeStyle = mouthC; g.stroke();
          }
          g.restore();
          // googly eyes stand out from the body, so they aren't cut to its outline
          for (const { s, q } of eyes) {
            if (q.f <= 0.02) continue;
            if (look.eyes === 'happy') {
              g.beginPath(); ellipseOn(g, q, 0, -0.01, 0.085, 0.085, 0.1, Math.PI - 0.1, 10);
              g.lineCap = 'round'; g.lineWidth = Math.max(1.5, u * 0.055); g.strokeStyle = eyeB; g.stroke();
              continue;
            }
            g.globalAlpha = 0.14 * vis; g.fillStyle = '#1a1030';
            g.beginPath(); ellipseOn(g, q, 0, -0.02, 0.15, 0.18); g.fill();
            g.globalAlpha = 1;
            g.fillStyle = eyeW; g.beginPath(); ellipseOn(g, q, 0, 0, 0.14, 0.17); g.fill();
            g.fillStyle = eyeB; g.beginPath(); ellipseOn(g, q, -s * 0.01, -0.01, 0.075, 0.095); g.fill();
            g.fillStyle = eyeW; g.beginPath(); ellipseOn(g, q, -0.024 - s * 0.01, 0.03, 0.025, 0.025, 0, TAU, 8); g.fill();
            if (look.eyes === 'sleepy') {
              g.fillStyle = armCol; g.beginPath(); ellipseOn(g, q, 0, -0.01, 0.16, 0.19, 0, Math.PI, 10); g.fill();
            }
            if (look.eyes === 'fierce') {
              const [ax, ay] = fe(q, -s * 0.088, 0.135), [bx, by] = fe(q, s * 0.088, 0.205);
              g.lineCap = 'round'; g.lineWidth = Math.max(1.5, u * 0.05); g.strokeStyle = eyeB;
              g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
            }
          }
          // hat
          if (look.hat && look.hat !== 'none') this.hat(g, look.hat, hatTop, ang, u, vis);
          for (const a of arms) if (!a.behind) drawArm(g, a, armCol, true);
          if (mk) {
            g.beginPath(); g.moveTo(mk.x - u * 0.2, mk.y - u * 0.2); g.lineTo(mk.x + u * 0.2, mk.y - u * 0.2); g.lineTo(mk.x, mk.y + u * 0.15); g.closePath();
            g.fillStyle = '#ffe14d'; g.fill();
          }
        },
      });
      // the bean's name tag
      for (const c of root.children) if (c.isSprite && c.visible) this.sprite(c);
    }

    // hats, drawn flat on top of the bean's head (no outlines; a little shine)
    hat(g, id, at, ang, u, vis) {
      const hc = HAT_COLORS[id];
      if (!hc) return;
      const dark = shadeHex(hc, 0.75), TAU = Math.PI * 2;
      const shine = (x, y, rx, ry) => {
        g.globalAlpha = 0.4 * vis; g.fillStyle = '#ffffff';
        g.beginPath(); g.ellipse(x, y, rx, ry, -0.4, 0, TAU); g.fill(); g.globalAlpha = 1;
      };
      const dome = (rx, ry, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, Math.PI, TAU); g.closePath(); g.fill(); };
      g.save(); g.translate(at.x, at.y); g.rotate(ang); g.scale(u, u);
      switch (id) {
        case 'beanie':
          dome(0.33, 0.3, hc); shine(-0.12, -0.17, 0.07, 0.04);
          g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(0, -0.01, 0.35, 0.07, 0, 0, TAU); g.fill();
          g.beginPath(); g.arc(0, -0.32, 0.08, 0, TAU); g.fill();
          break;
        case 'cap':
          g.fillStyle = dark; g.beginPath(); g.ellipse(0.12, 0.0, 0.36, 0.06, 0, 0, TAU); g.fill();
          dome(0.3, 0.24, hc); shine(-0.1, -0.14, 0.07, 0.035);
          break;
        case 'propeller':
          dome(0.27, 0.2, hc); shine(-0.09, -0.12, 0.06, 0.03);
          g.fillStyle = '#3b7bff'; g.fillRect(-0.015, -0.32, 0.03, 0.13);
          g.fillStyle = '#ff4f6d'; g.beginPath(); g.ellipse(-0.14, -0.33, 0.15, 0.035, 0, 0, TAU); g.fill();
          g.fillStyle = '#3b7bff'; g.beginPath(); g.ellipse(0.14, -0.33, 0.15, 0.035, 0, 0, TAU); g.fill();
          break;
        case 'cone':
          g.fillStyle = hc; g.beginPath(); g.moveTo(-0.2, 0.02); g.lineTo(0.02, -0.5); g.lineTo(0.2, 0.02); g.closePath(); g.fill();
          g.fillStyle = dark; g.beginPath(); g.moveTo(0.02, -0.5); g.lineTo(0.2, 0.02); g.lineTo(0.06, 0.02); g.closePath(); g.fill();
          g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0.02, -0.5, 0.06, 0, TAU); g.fill();
          break;
        case 'bow':
          g.fillStyle = hc;
          g.beginPath(); g.moveTo(0, -0.08); g.lineTo(-0.24, -0.22); g.lineTo(-0.24, 0.04); g.closePath(); g.fill();
          g.beginPath(); g.moveTo(0, -0.08); g.lineTo(0.24, -0.22); g.lineTo(0.24, 0.04); g.closePath(); g.fill();
          g.fillStyle = dark; g.beginPath(); g.arc(0, -0.08, 0.06, 0, TAU); g.fill();
          break;
        case 'horns':
          for (const s of [-1, 1]) {
            g.fillStyle = hc; g.beginPath(); g.moveTo(s * 0.12, 0.02); g.quadraticCurveTo(s * 0.3, -0.05, s * 0.3, -0.34);
            g.quadraticCurveTo(s * 0.18, -0.12, s * 0.02, -0.06); g.closePath(); g.fill();
          }
          break;
        case 'halo':
          g.strokeStyle = hc; g.lineWidth = 0.06; g.globalAlpha = 0.9;
          g.beginPath(); g.ellipse(0, -0.3, 0.26, 0.08, 0, 0, TAU); g.stroke(); g.globalAlpha = 1;
          break;
        case 'star': {
          g.fillStyle = hc; g.beginPath();
          for (let i = 0; i < 10; i++) {
            const r = i % 2 ? 0.09 : 0.21, a = -Math.PI / 2 + (i * Math.PI) / 5;
            const px = Math.cos(a) * r, py = -0.2 + Math.sin(a) * r;
            if (i) g.lineTo(px, py); else g.moveTo(px, py);
          }
          g.closePath(); g.fill(); shine(-0.04, -0.27, 0.035, 0.02);
          break;
        }
        case 'laurel':
          for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
            const a = Math.PI * (0.15 + i * 0.16);
            g.fillStyle = i % 2 ? dark : hc;
            g.beginPath(); g.ellipse(s * Math.cos(a) * 0.28, -Math.sin(a) * 0.12 + 0.02, 0.07, 0.035, s * (a - Math.PI / 2), 0, TAU); g.fill();
          }
          break;
        case 'crown':
          g.fillStyle = hc; g.beginPath();
          g.moveTo(-0.25, 0.04); g.lineTo(-0.25, -0.18); g.lineTo(-0.12, -0.06); g.lineTo(0, -0.25); g.lineTo(0.12, -0.06); g.lineTo(0.25, -0.18); g.lineTo(0.25, 0.04);
          g.closePath(); g.fill();
          g.fillStyle = dark; g.fillRect(-0.25, -0.02, 0.5, 0.06);
          g.fillStyle = '#ff4f6d'; g.beginPath(); g.arc(0, 0.01, 0.035, 0, TAU); g.fill();
          shine(-0.15, -0.1, 0.03, 0.05);
          break;
        case 'tophat':
          g.fillStyle = hc; g.beginPath(); g.ellipse(0, 0, 0.34, 0.07, 0, 0, TAU); g.fill();
          g.fillRect(-0.21, -0.44, 0.42, 0.44);
          g.fillStyle = '#d23a4a'; g.fillRect(-0.21, -0.12, 0.42, 0.07);
          g.globalAlpha = 0.25 * vis; g.fillStyle = '#ffffff'; g.fillRect(-0.16, -0.42, 0.06, 0.28); g.globalAlpha = 1;
          break;
        default:
          dome(0.3, 0.24, hc); shine(-0.1, -0.14, 0.07, 0.035);
      }
      g.restore();
    }
  }

  // cut a polygon (view-space points) to the part in front of the camera
  function clipNear(pts) {
    let inside = true;
    for (const q of pts) if (q[2] > -NEAR) { inside = false; break; }
    if (inside) return pts;
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const ain = a[2] <= -NEAR, bin = b[2] <= -NEAR;
      if (ain) out.push(a);
      if (ain !== bin) {
        const t = (-NEAR - a[2]) / (b[2] - a[2]);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, -NEAR]);
      }
    }
    return out;
  }

  // Can this browser draw with WebGL?
  function webglWorks() {
    try {
      const c = document.createElement('canvas');
      return !!(c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl'));
    } catch (e) { return false; }
  }

  return { Renderer, webglWorks };
})();
