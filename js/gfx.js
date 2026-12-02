'use strict';
// Shared materials, generated textures and scenery pieces.
const Gfx = (() => {
  let grad = null;
  function gradientMap() {
    if (grad) return grad;
    const tones = [110, 170, 225, 255];
    const data = new Uint8Array(tones.length * 4);
    tones.forEach((t, i) => { data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = t; data[i * 4 + 3] = 255; });
    grad = new THREE.DataTexture(data, tones.length, 1, THREE.RGBAFormat);
    grad.minFilter = grad.magFilter = THREE.NearestFilter;
    grad.generateMipmaps = false;
    grad.needsUpdate = true;
    return grad;
  }

  const share = (g) => { g.userData.shared = true; return g; };
  const own = (m) => { m.userData.own = true; return m; };
  const matCache = new Map();
  // a soft sky picture for glossy things to reflect
  let glossEnv = null;
  function envMap() {
    if (glossEnv) return glossEnv;
    glossEnv = canvasTex(64, 32, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#6fa8ff'); gr.addColorStop(0.45, '#ffffff'); gr.addColorStop(0.55, '#e8f6ff'); gr.addColorStop(1, '#7fd0e0');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }, { repeat: false });
    glossEnv.mapping = THREE.EquirectangularReflectionMapping;
    return glossEnv;
  }
  // Smooth, glossy shading in the style of The Donor (Phong with real highlights).
  // o.shine / o.spec make a surface shinier; o.gloss adds a faint sky reflection.
  function toon(color, o) {
    o = o || {};
    const key = [color, o.map ? o.map.uuid : '', o.emissive || 0, o.opacity == null ? 1 : o.opacity, o.side || 0, o.shine || 0, o.spec || 0, o.gloss || 0].join('|');
    let m = matCache.get(key);
    if (m) return m;
    m = new THREE.MeshPhongMaterial({ color, shininess: o.shine || 22, specular: o.spec != null ? o.spec : 0x262626 });
    if (o.gloss) { m.envMap = envMap(); m.combine = THREE.MixOperation; m.reflectivity = o.gloss; }
    if (o.map) m.map = o.map;
    if (o.emissive) { m.emissive = new THREE.Color(o.emissive); m.emissiveIntensity = o.emissiveIntensity || 0.6; }
    if (o.opacity != null && o.opacity < 1) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = false; }
    if (o.side) m.side = o.side;
    matCache.set(key, m);
    return m;
  }
  function basic(color, o) {
    o = o || {};
    const key = 'b|' + color + '|' + (o.opacity == null ? 1 : o.opacity) + '|' + (o.map ? o.map.uuid : '');
    let m = matCache.get(key);
    if (m) return m;
    m = new THREE.MeshBasicMaterial({ color, map: o.map || null });
    if (o.opacity != null && o.opacity < 1) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = false; }
    if (o.side) m.side = o.side;
    matCache.set(key, m);
    return m;
  }

  function canvasTex(w, h, draw, opts) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    if (!opts || opts.repeat !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }

  const tex = {};
  function initTextures() {
    // grayscale patterns, tinted by the material colour
    tex.top = canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ececf2';
      g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2);
      g.strokeStyle = 'rgba(0,0,0,0.10)'; g.lineWidth = 3;
      g.strokeRect(1.5, 1.5, w - 3, h - 3);
      g.fillStyle = 'rgba(255,255,255,0.5)';
      for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(w * (0.25 + (i % 2) * 0.5), h * (0.25 + Math.floor(i / 2) * 0.5), 5, 0, Math.PI * 2); g.fill(); }
    });
    tex.side = canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#e4e4ea'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffffff';
      for (let i = 0; i < 4; i++) g.fillRect(i * 32, 0, 16, h);
    });
    tex.stripe = canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ff3b5c';
      for (let i = -2; i < 4; i++) {
        g.beginPath();
        g.moveTo(i * 64, 0); g.lineTo(i * 64 + 32, 0); g.lineTo(i * 64 + 32 + h, h); g.lineTo(i * 64 + h, h);
        g.closePath(); g.fill();
      }
    });
    tex.stripeY = canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#2a1d4a'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffc61a';
      for (let i = -2; i < 4; i++) {
        g.beginPath();
        g.moveTo(i * 64, 0); g.lineTo(i * 64 + 32, 0); g.lineTo(i * 64 + 32 + h, h); g.lineTo(i * 64 + h, h);
        g.closePath(); g.fill();
      }
    });
    tex.chevron = canvasTex(64, 64, (g, w, h) => {
      g.fillStyle = '#56606e'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ffd23f'; g.lineWidth = 9; g.lineCap = 'round';
      g.beginPath(); g.moveTo(12, 20); g.lineTo(32, 44); g.lineTo(52, 20); g.stroke();
    });
    tex.checker = canvasTex(64, 64, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1d1d28';
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) g.fillRect(x * 16, y * 16, 16, 16);
    });
    tex.blob = canvasTex(64, 64, (g, w, h) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(0,0,0,0.55)');
      gr.addColorStop(0.6, 'rgba(0,0,0,0.35)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }, { repeat: false });
    tex.sea = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(180,200,230,0.6)'; g.lineWidth = 6; g.lineCap = 'round';
      for (let i = 0; i < 40; i++) {
        const x = (i * 97) % w, y = (i * 53) % h;
        g.beginPath(); g.arc(x, y, 14, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
      }
    });
    tex.wood = canvasTex(64, 64, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 2;
      for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(0, i * 11 + 4); g.bezierCurveTo(20, i * 11, 40, i * 11 + 8, 64, i * 11 + 4); g.stroke(); }
    });
  }

  // Boxes with softly rounded edges and smooth normals (from The Donor), so they shade round, not
  // blocky. UVs are in world units so textures tile at a fixed size. Material groups stay per face.
  const boxGeoCache = new Map();
  function boxGeo(w, h, d, tile, round) {
    tile = tile || 4;
    let r = round != null ? round : Math.min(0.2, Math.min(w, h, d) * 0.3);
    r = Math.min(r, Math.min(w, h, d) * 0.49);
    const key = [w, h, d, tile, r.toFixed(3)].join(',');
    let geo = boxGeoCache.get(key);
    if (geo) return geo;
    const rounded = r >= 0.012;
    geo = share(rounded ? new THREE.BoxGeometry(1, 1, 1, 3, 3, 3) : new THREE.BoxGeometry(w, h, d));
    const P = geo.attributes.position, N = geo.attributes.normal, UV = geo.attributes.uv;
    if (rounded) {
      const hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r, n = new THREE.Vector3();
      const sg = (c) => (c > 0 ? 1 : -1);
      const e = (c) => sg(c) * Math.max(0, Math.abs(c * 3) - 0.5);
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
        n.set(e(x), e(y), e(z)).normalize();
        P.setXYZ(i, sg(x) * hx + n.x * r, sg(y) * hy + n.y * r, sg(z) * hz + n.z * r);
        N.setXYZ(i, n.x, n.y, n.z);
      }
    }
    // faces come in order +x, -x, +y, -y, +z, -z
    const per = P.count / 6;
    for (let i = 0; i < P.count; i++) {
      const f = Math.floor(i / per);
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      if (f < 2) UV.setXY(i, (f === 0 ? -z : z) / tile, y / tile);
      else if (f < 4) UV.setXY(i, x / tile, (f === 2 ? -z : z) / tile);
      else UV.setXY(i, (f === 4 ? x : -x) / tile, y / tile);
    }
    // keep the real size on record (the no-WebGL renderer reads it)
    geo.parameters = { width: w, height: h, depth: d, widthSegments: 1, heightSegments: 1, depthSegments: 1 };
    geo.computeBoundingSphere();
    boxGeoCache.set(key, geo);
    return geo;
  }

  function platformMats(color) {
    const side = toon(U.shade(color, -0.28), { map: tex.side });
    const top = toon(color, { map: tex.top });
    return [side, side, top, side, side, side];
  }

  const sphereGeo = share(new THREE.SphereGeometry(1, 20, 14));
  const cylGeo = share(new THREE.CylinderGeometry(1, 1, 1, 28));

  // ---------- scenery ----------
  function sky(scene, palette) {
    const geo = new THREE.SphereGeometry(500, 24, 16);
    const mat = own(new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color(palette.skyTop) },
        mid: { value: new THREE.Color(palette.skyMid) },
        bot: { value: new THREE.Color(palette.skyBot) },
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float y = vP.y; vec3 c = y > 0.0 ? mix(mid, top, smoothstep(0.0, 0.55, y)) : mix(mid, bot, smoothstep(0.0, 0.3, -y)); gl_FragColor = vec4(c, 1.0); }',
    }));
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = -10;
    m.frustumCulled = false;
    scene.add(m);
    return m;
  }

  function clouds(parent, rng, count, center, radius) {
    const n = count * 5;
    const im = new THREE.InstancedMesh(sphereGeo, toon(0xffffff), n);
    im.castShadow = false;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    let k = 0;
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2, r = radius * (0.55 + rng() * 0.6);
      const cx = center.x + Math.cos(a) * r, cz = center.z + Math.sin(a) * r, cy = rng.range(-20, 45);
      const sc = rng.range(5, 11);
      for (let j = 0; j < 5; j++) {
        p.set(cx + (j - 2) * sc * 0.75, cy + Math.sin(j * 1.3) * sc * 0.2, cz + rng.range(-1, 1) * sc * 0.4);
        const ss = sc * (j === 2 ? 1.1 : rng.range(0.55, 0.85));
        s.set(ss, ss * 0.7, ss);
        m.compose(p, q, s);
        im.setMatrixAt(k++, m);
      }
    }
    im.instanceMatrix.needsUpdate = true;
    parent.add(im);
    return im;
  }

  function sea(parent, palette, y) {
    const t = tex.sea.clone();
    t.needsUpdate = true;
    t.repeat.set(60, 60);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), own(new THREE.MeshBasicMaterial({ color: palette.sea, map: t })));
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    parent.add(m);
    m.userData.tex = t;
    return m;
  }

  function textTex(text, o) {
    o = o || {};
    const w = o.w || 512, h = o.h || 128;
    return canvasTex(w, h, (g) => {
      if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, w, h); }
      g.font = `700 ${o.size || 84}px Fredoka, "Trebuchet MS", sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = o.stroke || 14; g.strokeStyle = o.strokeColor || '#2a1d4a'; g.lineJoin = 'round';
      g.strokeText(text, w / 2, h / 2 + 4);
      g.fillStyle = o.color || '#ffffff';
      g.fillText(text, w / 2, h / 2 + 4);
    }, { repeat: false });
  }

  function arch(parent, o) {
    // o: {x, y, z, width, color, text, checker}
    const g = new THREE.Group();
    g.position.set(o.x || 0, o.y || 0, o.z || 0);
    const w = o.width || 14, hgt = o.height || 6;
    const pMat = toon(o.color || 0xff5fa2);
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(cylGeo, pMat);
      p.scale.set(0.55, hgt, 0.55);
      p.position.set(sx * w / 2, hgt / 2, 0);
      p.castShadow = true;
      g.add(p);
      const ball = new THREE.Mesh(sphereGeo, toon(0xffffff));
      ball.scale.setScalar(0.75);
      ball.position.set(sx * w / 2, hgt + 0.2, 0);
      g.add(ball);
    }
    const bannerMat = o.checker ? toon(0xffffff, { map: tex.checker }) : toon(o.bannerColor || 0xffd23f);
    const bannerGeo = boxGeo(w, 1.6, 0.5, 1.6);
    const banner = new THREE.Mesh(bannerGeo, bannerMat);
    banner.position.y = hgt - 0.3;
    banner.castShadow = true;
    g.add(banner);
    if (o.text) {
      const tt = textTex(o.text, { color: '#ffffff' });
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.6, w * 0.15), own(new THREE.MeshBasicMaterial({ map: tt, transparent: true })));
      pl.position.set(0, hgt + 1.3, 0.3);
      g.add(pl);
      const pl2 = pl.clone();
      pl2.rotation.y = Math.PI;
      pl2.position.z = -0.3;
      g.add(pl2);
    }
    parent.add(g);
    return g;
  }

  function flag(parent, x, y, z, color) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const pole = new THREE.Mesh(cylGeo, toon(0xffffff));
    pole.scale.set(0.12, 3.2, 0.12);
    pole.position.y = 1.6;
    g.add(pole);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.8), toon(color, { side: THREE.DoubleSide }));
    cloth.position.set(0.65, 2.75, 0);
    g.add(cloth);
    g.userData.cloth = cloth;
    parent.add(g);
    return g;
  }

  // ---------- confetti ----------
  class Confetti {
    constructor(scene, n) {
      this.n = n || 260;
      const geo = new THREE.PlaneGeometry(0.22, 0.12);
      const mat = own(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      this.mesh = new THREE.InstancedMesh(geo, mat, this.n);
      this.mesh.frustumCulled = false;
      this.p = []; this.i = 0;
      const colors = [0xff5fa2, 0xffd23f, 0x4cc3ff, 0x7ed957, 0x9b5cff, 0xff9a3c];
      const c = new THREE.Color();
      for (let k = 0; k < this.n; k++) {
        this.p.push({ pos: new THREE.Vector3(0, -999, 0), vel: new THREE.Vector3(), rot: new THREE.Euler(), spin: new THREE.Vector3(), life: 0 });
        c.setHex(colors[k % colors.length]);
        this.mesh.setColorAt(k, c);
      }
      this.mesh.instanceColor.needsUpdate = true;
      this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3(1, 1, 1);
      scene.add(this.mesh);
    }
    burst(pos, count, power) {
      for (let k = 0; k < count; k++) {
        const p = this.p[this.i];
        this.i = (this.i + 1) % this.n;
        p.pos.copy(pos);
        const a = Math.random() * Math.PI * 2, s = (power || 8) * (0.4 + Math.random() * 0.6);
        p.vel.set(Math.cos(a) * s * 0.5, s * (0.8 + Math.random() * 0.6), Math.sin(a) * s * 0.5);
        p.spin.set(Math.random() * 10, Math.random() * 10, Math.random() * 10);
        p.life = 2.5 + Math.random();
      }
    }
    update(dt) {
      for (let k = 0; k < this.n; k++) {
        const p = this.p[k];
        if (p.life <= 0) { this.s.set(0, 0, 0); this.m.compose(p.pos, this.q, this.s); this.mesh.setMatrixAt(k, this.m); continue; }
        p.life -= dt;
        p.vel.y -= 9 * dt;
        p.vel.multiplyScalar(1 - 1.8 * dt);
        p.pos.addScaledVector(p.vel, dt);
        p.rot.x += p.spin.x * dt; p.rot.y += p.spin.y * dt; p.rot.z += p.spin.z * dt;
        this.q.setFromEuler(p.rot);
        this.s.set(1, 1, 1);
        this.m.compose(p.pos, this.q, this.s);
        this.mesh.setMatrixAt(k, this.m);
      }
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  const PALETTES = [
    { name: 'candy', skyTop: 0x4f8dff, skyMid: 0xbfe6ff, skyBot: 0xffd9f2, sea: 0x5fd8e8, fog: 0xcfeaff,
      floor: [0xff8fc7, 0x8fd3ff, 0xffd86b, 0xa98bff, 0x8ee39a], accent: 0xff5fa2, hazard: 0xff3b5c },
    { name: 'citrus', skyTop: 0x3aa6ff, skyMid: 0xd7f3ff, skyBot: 0xfff1c9, sea: 0x4ec9d6, fog: 0xdaf2ff,
      floor: [0xffb347, 0x7ad66c, 0xff7a7a, 0x6fc8ff, 0xffe066], accent: 0xff8a00, hazard: 0xff3b5c },
    { name: 'grape', skyTop: 0x6a5cff, skyMid: 0xe0d6ff, skyBot: 0xffd6ec, sea: 0x8f7bff, fog: 0xe4dcff,
      floor: [0xc58bff, 0xff9ed2, 0x7fe0d8, 0xffd36b, 0x9fb7ff], accent: 0x9b5cff, hazard: 0xff4d7d },
    { name: 'sunset', skyTop: 0xff7eb3, skyMid: 0xffd1a6, skyBot: 0xffe7c4, sea: 0xff9e7a, fog: 0xffdcc0,
      floor: [0x7ad3ff, 0xffe066, 0xa0e06b, 0xff9fd0, 0xffb36b], accent: 0x3d7bff, hazard: 0xe8335a },
  ];

  return {
    share, own, gradientMap, envMap, toon, basic, canvasTex, tex, initTextures, boxGeo, platformMats, sphereGeo, cylGeo,
    sky, clouds, sea, textTex, arch, flag, Confetti, PALETTES,
  };
})();
