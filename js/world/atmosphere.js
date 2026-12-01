// Atmosphere for the house, all generated at startup:
//  - grime: water stains, mould, cracks, handprints, scratches, soot, dirt and footprints on the
//    walls, floors and ceilings (one texture atlas, merged into a single mesh per room)
//  - moonlight: thin beams through the gaps between the window boards, with pale patches on the floor
//  - dust: specks floating in the air that light up near lamps and in the flashlight beam
//  - reflections: a small generated "room" for shiny metal and porcelain to reflect
(function (G) {
  const U = G.U;
  const V3 = THREE.Vector3;
  const A = {};
  const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const rgba = (r, g, b, a) => 'rgba(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ',' + a + ')';

  // ---------- grime atlas: 4 x 2 cells of 256px ----------
  // 0 water streaks, 1 mould, 2 cracks, 3 handprint, 4 scratches, 5 soot, 6 dirt patch, 7 footprints
  let atlas = null;
  function grimeAtlas() {
    if (atlas) return atlas;
    const c = cnv(1024, 512), x = c.getContext('2d'), R = U.rng(777);
    const cell = (i, fn) => { x.save(); x.translate((i % 4) * 256, Math.floor(i / 4) * 256); x.beginPath(); x.rect(0, 0, 256, 256); x.clip(); fn(); x.restore(); };
    const blob = (px, py, r, col, a) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, rgba(col[0], col[1], col[2], a)); g.addColorStop(1, rgba(col[0], col[1], col[2], 0)); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); };
    cell(0, () => { // water running down from the ceiling (top of the cell = top of the wall)
      for (let i = 0; i < 10; i++) blob(30 + R() * 196, 6 + R() * 18, 26 + R() * 30, [74, 54, 28], 0.55);
      for (let i = 0; i < 16; i++) {
        const px = 34 + R() * 188, w = 3 + R() * 14, len = 90 + R() * 160;
        const g = x.createLinearGradient(0, 0, 0, len);
        g.addColorStop(0, rgba(70, 50, 26, 0.72)); g.addColorStop(0.7, rgba(70, 50, 26, 0.3)); g.addColorStop(1, rgba(70, 50, 26, 0));
        x.fillStyle = g; x.fillRect(px, 0, w, len);
        x.fillStyle = rgba(50, 36, 20, 0.35); x.fillRect(px, 0, 1.2, len * 0.8);
      }
    });
    cell(1, () => { // mould creeping out of a corner
      blob(128, 150, 110, [28, 34, 20], 0.55);
      for (let i = 0; i < 900; i++) {
        const a = R() * 6.28, r = Math.pow(R(), 1.6) * 118;
        x.fillStyle = rgba(20 + R() * 25, 28 + R() * 25, 16 + R() * 14, 0.25 + R() * 0.55);
        x.beginPath(); x.arc(128 + Math.cos(a) * r, 150 + Math.sin(a) * r * 0.8, 0.6 + R() * 2.6, 0, 6.3); x.fill();
      }
    });
    cell(2, () => { // a crack in the plaster
      const crack = (sx, sy, a, len, w) => {
        x.strokeStyle = rgba(28, 22, 16, 0.85); x.lineWidth = w; x.beginPath(); x.moveTo(sx, sy);
        for (let i = 0; i < len; i++) {
          a += (R() - 0.5) * 0.9; sx += Math.cos(a) * 7; sy += Math.sin(a) * 7; x.lineTo(sx, sy);
          if (R() < 0.12 && w > 0.6) { x.stroke(); crack(sx, sy, a + (R() - 0.5) * 1.6, len * 0.4, w * 0.6); x.strokeStyle = rgba(28, 22, 16, 0.85); x.lineWidth = w; x.beginPath(); x.moveTo(sx, sy); }
        }
        x.stroke();
      };
      blob(128, 128, 90, [60, 50, 36], 0.12);
      crack(40, 40, 0.8, 30, 2.2);
    });
    cell(3, () => { // a dark handprint, dragged down the wall
      x.fillStyle = rgba(66, 16, 12, 0.78);
      const hx = 128, hy = 96;
      x.beginPath(); x.ellipse(hx, hy + 22, 30, 36, 0, 0, 6.3); x.fill();
      [[-30, -26, -0.35], [-12, -44, -0.1], [6, -48, 0.05], [24, -40, 0.2]].forEach(([fx, fy, r]) => { x.save(); x.translate(hx + fx, hy + fy); x.rotate(r); x.beginPath(); x.ellipse(0, 0, 8, 26, 0, 0, 6.3); x.fill(); x.restore(); });
      x.save(); x.translate(hx + 36, hy + 18); x.rotate(0.9); x.beginPath(); x.ellipse(0, 0, 8, 20, 0, 0, 6.3); x.fill(); x.restore();
      const g = x.createLinearGradient(0, hy + 40, 0, 250);
      g.addColorStop(0, rgba(66, 16, 12, 0.6)); g.addColorStop(1, rgba(66, 16, 12, 0));
      x.fillStyle = g;
      [-22, -8, 6, 20].forEach((fx) => x.fillRect(hx + fx - 4, hy + 40, 8, 160 + R() * 40));
    });
    cell(4, () => { // fingernail scratches through old paint
      for (let k = 0; k < 4; k++) {
        const sx = 70 + k * 30 + R() * 6, sy = 40 + R() * 10;
        x.strokeStyle = rgba(210, 198, 176, 0.75); x.lineWidth = 2.6;
        x.beginPath(); x.moveTo(sx, sy); x.bezierCurveTo(sx + 6, sy + 60, sx - 4, sy + 120, sx + 8, sy + 170 + R() * 30); x.stroke();
        x.strokeStyle = rgba(30, 22, 16, 0.55); x.lineWidth = 1;
        x.beginPath(); x.moveTo(sx + 2.4, sy); x.bezierCurveTo(sx + 8.4, sy + 60, sx - 1.6, sy + 120, sx + 10.4, sy + 170); x.stroke();
      }
    });
    cell(5, () => { blob(128, 128, 124, [22, 18, 14], 0.55); blob(128, 128, 60, [16, 12, 10], 0.35); }); // soot
    cell(6, () => { // dirt and grit on the floor
      blob(128, 128, 115, [62, 48, 30], 0.4);
      for (let i = 0; i < 700; i++) { const a = R() * 6.28, r = Math.pow(R(), 0.8) * 120; x.fillStyle = rgba(40 + R() * 40, 30 + R() * 30, 18 + R() * 16, R() * 0.6); x.fillRect(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 1 + R() * 2.5, 1 + R() * 2.5); }
    });
    cell(7, () => { // muddy boot prints (walking "up" the cell)
      for (let k = 0; k < 4; k++) {
        const px = 128 + (k % 2 ? 22 : -22), py = 222 - k * 58;
        x.fillStyle = rgba(46, 34, 22, 0.55);
        x.beginPath(); x.ellipse(px, py - 10, 13, 20, 0, 0, 6.3); x.fill();
        x.beginPath(); x.ellipse(px, py + 20, 10, 10, 0, 0, 6.3); x.fill();
        x.fillStyle = rgba(30, 22, 14, 0.35);
        for (let t = 0; t < 5; t++) x.fillRect(px - 10, py - 24 + t * 6, 20, 2);
      }
    });
    atlas = new THREE.CanvasTexture(c);
    atlas.anisotropy = 4;
    return atlas;
  }

  // Build all the grime for the house: one mesh per room.
  A.grime = function (L, groups, wallPieces) {
    const tex = grimeAtlas();
    const mat = new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 });
    const buf = {};
    // quad from 4 corners (bottom-left, bottom-right, top-right, top-left) with atlas cell + normal
    function quad(id, p, cellI, n) {
      const q = (buf[id] = buf[id] || { p: [], n: [], u: [], i: [] });
      const b = q.p.length / 3;
      p.forEach((v) => { q.p.push(v[0], v[1], v[2]); q.n.push(n[0], n[1], n[2]); });
      const u0 = (cellI % 4) / 4 + 0.002, u1 = (cellI % 4 + 1) / 4 - 0.002;
      const v1 = 1 - Math.floor(cellI / 4) / 2 - 0.002, v0 = 1 - (Math.floor(cellI / 4) + 1) / 2 + 0.002; // canvas rows are flipped
      q.u.push(u0, v0, u1, v0, u1, v1, u0, v1);
      q.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const NORM = { n: [0, 0, 1], s: [0, 0, -1], w: [1, 0, 0], e: [-1, 0, 0] };
    const creepy = new Set(['morgue', 'corridor', 'garage', 'backhall', 'electrical', 'cams', 'library', 'office']);
    const winsOn = (room, face) => (room.spec.win || []).filter((w) => w[0] === face).map((w) => w[1]);
    wallPieces.forEach(({ room, face, a0, a1 }, k) => {
      const R = U.rng(1000 + k * 7 + room.id.length * 131);
      const len = a1 - a0;
      if (len < 0.7) return;
      const P = (a, y) => {
        const d = 0.006;
        if (face === 'n') return [a, y, room.z0 + d];
        if (face === 's') return [a, y, room.z1 - d];
        if (face === 'w') return [room.x0 + d, y, a];
        return [room.x1 - d, y, a];
      };
      const wins = winsOn(room, face);
      const clear = (c, half) => c - half > a0 + 0.05 && c + half < a1 - 0.05 && wins.every((w) => Math.abs(w - c) > half + 0.7);
      const put = (cellI, c, w, y0, y1) => { if (clear(c, w / 2)) quad(room.id, [P(c - w / 2, y0), P(c + w / 2, y0), P(c + w / 2, y1), P(c - w / 2, y1)], cellI, NORM[face]); };
      const y = room.y, h = room.h;
      if (R() < 0.6) { const w = 0.6 + R() * 0.7; put(0, a0 + w / 2 + R() * (len - w), w, y + h - 1.1 - R() * 0.6, y + h - 0.02); } // water stain from the ceiling
      if (R() < 0.3) { const w = 0.5 + R() * 0.4; put(1, R() < 0.5 ? a0 + w / 2 + 0.02 : a1 - w / 2 - 0.02, w, y + 0.0, y + w * 0.9); } // mould in the corner
      if (R() < 0.3) { const w = 0.5 + R() * 0.5; put(2, a0 + w / 2 + R() * (len - w), w, y + 1.0 + R() * 0.6, y + 1.0 + w); } // crack
      if (creepy.has(room.id) && R() < 0.3) { const w = 0.3; put(3, a0 + w / 2 + R() * (len - w), w, y + 0.75 + R() * 0.3, y + 1.6 + R() * 0.15); } // handprint
      if (R() < 0.3) { const w = 0.28; put(4, R() < 0.5 ? a0 + 0.3 : a1 - 0.3, w, y + 0.7, y + 1.35); } // scratches (near doorways)
    });
    // ceiling soot over the lights, and the odd water stain
    L.fixtures.forEach((f, k) => {
      const r = f.room;
      if (!r || r.outdoor || r.spec.skip) return;
      const s = 0.5 + (k % 3) * 0.15, yy = r.y + r.h - 0.006, x0 = f.pos.x, z0 = f.pos.z;
      quad(r.id, [[x0 - s, yy, z0 - s], [x0 + s, yy, z0 - s], [x0 + s, yy, z0 + s], [x0 - s, yy, z0 + s]], 5, [0, -1, 0]);
    });
    L.rooms.forEach((r, k) => {
      if (r.outdoor || r.spec.skip) return;
      const R = U.rng(5000 + k * 13);
      const inside = (m) => [r.x0 + m + R() * (r.x1 - r.x0 - 2 * m), r.z0 + m + R() * (r.z1 - r.z0 - 2 * m)];
      if (R() < 0.6) { const [cx, cz] = inside(0.8), s = 0.5 + R() * 0.5, yy = r.y + r.h - 0.007; quad(r.id, [[cx - s, yy, cz - s], [cx + s, yy, cz - s], [cx + s, yy, cz + s], [cx - s, yy, cz + s]], 6, [0, -1, 0]); }
      const n = 2 + Math.floor(R() * 3);
      for (let i = 0; i < n; i++) { // dirt on the floor
        const [cx, cz] = inside(0.4), s = 0.3 + R() * 0.45, yy = r.y + 0.007;
        if (r.spec.holes && r.spec.holes.some((h) => cx > h[0] - s && cx < h[2] + s && cz > h[1] - s && cz < h[3] + s)) continue;
        quad(r.id, [[cx - s, yy, cz - s], [cx + s, yy, cz - s], [cx + s, yy, cz + s], [cx - s, yy, cz + s]], 6, [0, 1, 0]);
      }
      // muddy boot prints down the middle of halls and corridors (his)
      if (['hallU', 'foyer', 'backhall', 'corridor', 'landing', 'kitchen', 'garage'].includes(r.id)) {
        const alongX = r.x1 - r.x0 > r.z1 - r.z0, yy = r.y + 0.008;
        const cx = (r.x0 + r.x1) / 2 + (r.id === 'landing' || r.id === 'foyer' ? -1.5 : 0.2), cz = (r.z0 + r.z1) / 2;
        const L0 = alongX ? r.x1 - r.x0 : r.z1 - r.z0;
        for (let t = -L0 / 2 + 0.6; t < L0 / 2 - 0.6; t += 1.1) {
          if (R() < 0.35) continue;
          const w = 0.3, l = 0.9;
          if (alongX) quad(r.id, [[cx + t - l / 2, yy, cz + w / 2], [cx + t - l / 2, yy, cz - w / 2], [cx + t + l / 2, yy, cz - w / 2], [cx + t + l / 2, yy, cz + w / 2]], 7, [0, 1, 0]);
          else quad(r.id, [[cx - w / 2, yy, cz + t + l / 2], [cx + w / 2, yy, cz + t + l / 2], [cx + w / 2, yy, cz + t - l / 2], [cx - w / 2, yy, cz + t - l / 2]], 7, [0, 1, 0]);
        }
      }
    });
    Object.keys(buf).forEach((id) => {
      const q = buf[id], geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(q.n, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(q.u, 2));
      geo.setIndex(q.i);
      geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, mat); m.renderOrder = 1;
      groups[id].add(m);
    });
  };

  // ---------- moonlight through the gaps in the window boards ----------
  function beamTex() {
    const c = cnv(32, 128), x = c.getContext('2d'), img = x.createImageData(32, 128), d = img.data;
    for (let j = 0; j < 128; j++) for (let i = 0; i < 32; i++) {
      const v = j / 127, u = (i + 0.5) / 32, edge = Math.sin(u * Math.PI);
      const a = Math.pow(1 - v, 1.4) * edge * edge, k = (j * 32 + i) * 4;
      d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = Math.round(255 * a);
    }
    x.putImageData(img, 0, 0);
    return new THREE.CanvasTexture(c);
  }
  A.moonlight = function (L, groups) {
    const shaftMat = new THREE.MeshBasicMaterial({ color: 0x9ab0d8, map: beamTex(), transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const poolMat = new THREE.MeshBasicMaterial({ color: 0x8aa2cc, map: G.Tex.softShadow(), transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
    const shafts = {}, pools = {};
    const push = (store, id, pts, uvs) => {
      const q = (store[id] = store[id] || { p: [], u: [], i: [] }); const b = q.p.length / 3;
      pts.forEach((v) => q.p.push(v[0], v[1], v[2])); q.u.push(...uvs); q.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };
    L.rooms.forEach((r) => {
      if (r.outdoor || r.spec.skip) return;
      (r.spec.win || []).forEach(([face, a]) => {
        const inward = { n: [0, 0, 1], s: [0, 0, -1], w: [1, 0, 0], e: [-1, 0, 0] }[face];
        const along = face === 'n' || face === 's' ? [1, 0, 0] : [0, 0, 1];
        const base = face === 'n' ? [a, 0, r.z0] : face === 's' ? [a, 0, r.z1] : face === 'w' ? [r.x0, 0, a] : [r.x1, 0, a];
        const at = (s, d, y) => [base[0] + along[0] * s + inward[0] * d, y, base[2] + along[2] * s + inward[2] * d];
        const reach = 2.6, drop = 1.35;
        [-0.3, 0, 0.3].forEach((gy) => { // one shaft through each gap between the boards
          const y = r.y + 1.5 + gy, yF = y - drop;
          push(shafts, r.id, [at(-0.42, 0.04, y), at(0.42, 0.04, y), at(0.55, reach, yF), at(-0.55, reach, yF)], [0, 0, 1, 0, 1, 1, 0, 1]);
        });
        // where the light lands on the floor
        const fy = r.y + 0.01, d0 = 1.3, d1 = 3.0;
        push(pools, r.id, [at(-0.7, d0, fy), at(0.7, d0, fy), at(0.8, d1, fy), at(-0.8, d1, fy)], [0, 0, 1, 0, 1, 1, 0, 1]);
      });
    });
    [[shafts, shaftMat], [pools, poolMat]].forEach(([store, mat]) => Object.keys(store).forEach((id) => {
      const q = store[id], geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(q.u, 2));
      geo.setIndex(q.i); geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, mat); m.renderOrder = 2;
      groups[id].add(m);
    }));
  };

  // ---------- dust floating in the air (lit by nearby lamps and the flashlight) ----------
  A.dust = function (scene) {
    const N = 320, BOX = new V3(7, 3.2, 7);
    const pos = new Float32Array(N * 3), R = U.rng(99);
    for (let i = 0; i < N; i++) { pos[i * 3] = R() * BOX.x; pos[i * 3 + 1] = R() * BOX.y; pos[i * 3 + 2] = R() * BOX.z; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const lights = []; for (let i = 0; i < 6; i++) lights.push(new THREE.Vector4());
    const uni = {
      uTime: { value: 0 }, uCam: { value: new V3() }, uBox: { value: BOX }, uLights: { value: lights },
      uFlashPos: { value: new V3() }, uFlashDir: { value: new THREE.Vector4() }, uSize: { value: 1 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float uTime, uSize; uniform vec3 uCam, uBox, uFlashPos; uniform vec4 uLights[6]; uniform vec4 uFlashDir;
        varying float vB;
        void main() {
          vec3 p = position + vec3(sin(uTime * 0.13 + position.y * 3.1) * 0.25, -uTime * 0.025, cos(uTime * 0.11 + position.x * 2.3) * 0.25);
          vec3 hb = uBox * 0.5;
          p = mod(p - uCam + hb, uBox) - hb + uCam;
          float b = 0.0;
          for (int i = 0; i < 6; i++) { vec3 d = uLights[i].xyz - p; b += uLights[i].w / (1.0 + dot(d, d) * 2.2); }
          if (uFlashDir.w > 0.0) {
            vec3 d = p - uFlashPos; float dist = length(d);
            b += uFlashDir.w * smoothstep(0.88, 0.97, dot(d / max(dist, 0.001), uFlashDir.xyz)) * 2.0 / (1.0 + dist * 0.35);
          }
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vB = b * smoothstep(0.2, 0.7, -mv.z) * (1.0 - smoothstep(4.0, 6.0, -mv.z));
          gl_PointSize = uSize * 0.012 * 600.0 / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying float vB;
        void main() {
          float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
          gl_FragColor = vec4(vec3(1.0, 0.93, 0.8) * min(vB, 1.5) * a * 0.45, 1.0);
        }`,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false; pts.renderOrder = 3;
    scene.add(pts);
    const _d = new V3();
    return {
      points: pts,
      // extra: [{ position, intensity }] lights that aren't in the level's light pool (the bathroom lamps)
      update(t, camera, L, extra, flash, pixelRatio) {
        uni.uTime.value = t;
        uni.uCam.value.copy(camera.position);
        uni.uSize.value = pixelRatio || 1;
        let k = 0;
        L.pool.forEach((p) => { if (k < 6) { lights[k].set(p.light.position.x, p.light.position.y, p.light.position.z, p.light.intensity * 0.5); k++; } });
        (extra || []).forEach((l) => { if (k < 6 && l) { lights[k].set(l.position.x, l.position.y, l.position.z, l.intensity * 0.35 * (l.visible === false ? 0 : 1)); k++; } });
        for (; k < 6; k++) lights[k].set(0, -999, 0, 0);
        if (flash && flash.light.intensity > 0.01) {
          uni.uFlashPos.value.copy(flash.light.position);
          _d.copy(flash.light.target.position).sub(flash.light.position).normalize();
          uni.uFlashDir.value.set(_d.x, _d.y, _d.z, flash.light.intensity / 2.4);
        } else uni.uFlashDir.value.w = 0;
      },
    };
  };

  // ---------- reflections for shiny things ----------
  let cube = null;
  A.envCube = function () {
    if (cube) return cube;
    const face = (top, bottom, lamp, win) => {
      const c = cnv(64, 64), x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, top); g.addColorStop(1, bottom);
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      if (win) { x.fillStyle = 'rgba(120,140,170,0.35)'; x.fillRect(22, 18, 20, 22); x.fillStyle = 'rgba(20,16,12,0.8)'; for (let i = 0; i < 3; i++) x.fillRect(18, 22 + i * 7, 28, 3); }
      if (lamp) { const r = x.createRadialGradient(32, 32, 0, 32, 32, 26); r.addColorStop(0, 'rgba(255,226,170,0.95)'); r.addColorStop(1, 'rgba(255,226,170,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); }
      return c;
    };
    const wall = (win) => face('#4a3e30', '#1c1712', false, win);
    cube = new THREE.CubeTexture([wall(true), wall(false), face('#5a4c3a', '#3a3026', true), face('#18130e', '#100c08'), wall(false), wall(true)]);
    cube.needsUpdate = true;
    return cube;
  };
  // give every material marked userData.env (0..1) a reflection of that little room
  A.applyEnv = function (roots) {
    const env = A.envCube(), seen = new Set();
    roots.forEach((root) => root.traverse((o) => {
      const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      ms.forEach((m) => {
        if (seen.has(m) || !m.userData || !m.userData.env || !('envMap' in m)) return;
        seen.add(m);
        m.envMap = env; m.combine = THREE.MixOperation; m.reflectivity = m.userData.env; m.needsUpdate = true;
      });
    }));
    return seen.size;
  };

  G.Atmos = A;
})(window.Game);
