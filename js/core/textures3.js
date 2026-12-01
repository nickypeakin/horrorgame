// Realistic material textures, painted pixel by pixel from layered noise at startup:
// wood grain, painted wood, brushed steel, rust, fabrics, knit, mattress ticking, enamel,
// book spines and skin. Plus G.Mat, which turns them into materials that know their real-world
// size (userData.tile, in metres) so boxes show them at the right scale, with bump maps for relief.
(function (G) {
  const U = G.U, T = G.Tex;
  const cache = {};
  function memo(k, fn) { return cache[k] || (cache[k] = fn()); }
  function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function tex(c) {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }
  const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
  const mix = (a, b, t) => a + (b - a) * t;

  // ---------- tileable value noise ----------
  function makeNoise(seed) {
    const R = U.rng(seed);
    const perm = new Uint8Array(512), vals = new Float32Array(256);
    for (let i = 0; i < 256; i++) { perm[i] = i; vals[i] = R(); }
    for (let i = 255; i > 0; i--) { const j = Math.floor(R() * (i + 1)); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
    for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
    const h = (a, b) => vals[perm[(perm[a & 255] + b) & 255]];
    // value noise that repeats every px along x and py along y
    function n2(x, y, px, py) {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      const x0 = ((xi % px) + px) % px, x1 = (x0 + 1) % px, y0 = ((yi % py) + py) % py, y1 = (y0 + 1) % py;
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const a = h(x0, y0), b = h(x1, y0), c = h(x0, y1), d = h(x1, y1);
      return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
    }
    // fractal noise; u,v in [0,1) and fx,fy = integer base frequencies (so it tiles)
    function fbm(u, v, fx, fy, oct) {
      let s = 0, amp = 0.5, tot = 0, f = 1;
      for (let o = 0; o < (oct || 4); o++) { s += n2(u * fx * f, v * fy * f, fx * f, fy * f) * amp; tot += amp; amp *= 0.5; f *= 2; }
      return s / tot;
    }
    return { n2, fbm, R };
  }
  // paint every pixel with fn(u, v, out[3]); returns { c (canvas), x (2d context) }
  function paint(W, H, fn) {
    const c = cnv(W, H), x = c.getContext('2d'), img = x.createImageData(W, H), d = img.data, o = [0, 0, 0];
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        fn(i / W, j / H, o, i, j);
        const k = (j * W + i) * 4;
        d[k] = clamp255(o[0]); d[k + 1] = clamp255(o[1]); d[k + 2] = clamp255(o[2]); d[k + 3] = 255;
      }
    }
    x.putImageData(img, 0, 0);
    return { c, x };
  }
  function rgba(r, g, b, a) { return 'rgba(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ',' + a + ')'; }
  function hex3(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  // wrap-around soft blotch (so stains don't cut off at the tile edge)
  function blotW(x, W, H, R, n, col, r0, r1, a) {
    for (let i = 0; i < n; i++) {
      const px = R() * W, py = R() * H, r = r0 + R() * (r1 - r0), al = a * (0.4 + R() * 0.6);
      [[0, 0], [-W, 0], [W, 0], [0, -H], [0, H]].forEach(([ox, oy]) => {
        const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r);
        g.addColorStop(0, rgba(col[0], col[1], col[2], al)); g.addColorStop(1, rgba(col[0], col[1], col[2], 0));
        x.fillStyle = g; x.fillRect(px + ox - r, py + oy - r, r * 2, r * 2);
      });
    }
  }

  // ---------- wood ----------
  // grain runs along u (the long side of whatever it's put on)
  const WOODS = {
    walnut: { a: [104, 70, 46], b: [50, 31, 19], seed: 11 },
    oak: { a: [158, 118, 76], b: [100, 70, 42], seed: 12 },
    pine: { a: [190, 152, 104], b: [140, 100, 60], seed: 13 },
    dark: { a: [66, 46, 32], b: [30, 20, 13], seed: 14 },
    mahogany: { a: [120, 58, 40], b: [62, 26, 18], seed: 15 },
  };
  T.grain = (kind) => memo('grain' + kind, () => {
    const P = WOODS[kind] || WOODS.oak, N = makeNoise(P.seed), R = N.R;
    const knots = [];
    for (let k = 0; k < 2; k++) knots.push([R(), R(), 0.015 + R() * 0.02]);
    const { c, x } = paint(256, 256, (u, v, o) => {
      const warp = N.fbm(u, v, 2, 3, 3) * 1.6;
      let band = v * 9 + warp;
      // knots pull the rings around them
      for (const [ku, kv, kr] of knots) {
        let du = u - ku, dv = (v - kv) * 3;
        du -= Math.round(du); dv -= Math.round(dv / 3) * 3;
        const d = Math.sqrt(du * du * 6 + dv * dv);
        band += Math.exp(-d / (kr * 6)) * 1.8;
      }
      const ring = 0.5 + 0.5 * Math.sin(band * Math.PI * 2);
      const late = Math.pow(ring, 3); // the dark late-wood lines
      const fine = N.fbm(u, v, 3, 64, 3); // fine streaks along the grain
      const pores = N.n2(u * 128, v * 256, 128, 256) > 0.82 ? 0.18 : 0;
      const t = Math.min(1, late * 0.55 + (fine - 0.3) * 0.7 + pores);
      const shade = 0.9 + N.fbm(u, v, 2, 2, 2) * 0.2;
      o[0] = mix(P.a[0], P.b[0], t) * shade; o[1] = mix(P.a[1], P.b[1], t) * shade; o[2] = mix(P.a[2], P.b[2], t) * shade;
    });
    // old varnish: worn patches and fine scratches
    blotW(x, 256, 256, R, 6, [P.a[0] + 30, P.a[1] + 24, P.a[2] + 18], 10, 40, 0.12);
    for (let i = 0; i < 25; i++) { x.strokeStyle = 'rgba(230,210,180,0.1)'; x.beginPath(); const a = R() * 256, b = R() * 256; x.moveTo(a, b); x.lineTo(a + 10 + R() * 50, b + (R() - 0.5) * 6); x.stroke(); }
    return tex(c);
  });

  // old paint over wood: brush strokes, chips, grime. Neutral (near white): the material colour tints it.
  T.painted = () => memo('painted', () => {
    const base = [236, 236, 236], N = makeNoise(21), R = N.R;
    const { c, x } = paint(256, 256, (u, v, o) => {
      const brush = N.fbm(u, v, 2, 48, 3) - 0.5;
      const grime = N.fbm(u, v, 3, 3, 4);
      const chip = N.fbm(u + 0.37, v + 0.11, 6, 6, 4);
      const s = 1 + brush * 0.1 - Math.max(0, grime - 0.55) * 0.5;
      if (chip > 0.71) { // chipped: wood underneath, darker at the edge of the chip
        const edge = chip < 0.735 ? 0.45 : 0.62;
        o[0] = 200 * edge; o[1] = 160 * edge; o[2] = 120 * edge;
      } else { o[0] = base[0] * s; o[1] = base[1] * s; o[2] = base[2] * s; }
    });
    blotW(x, 256, 256, R, 8, [60, 48, 30], 8, 40, 0.18);
    return tex(c);
  });

  // ---------- metal ----------
  T.steel = (tone) => memo('steel' + (tone || ''), () => {
    const N = makeNoise(31 + (tone === 'dark' ? 5 : 0)), R = N.R;
    const b = tone === 'dark' ? 70 : 168;
    const { c, x } = paint(256, 256, (u, v, o) => {
      const brushed = N.fbm(u, v, 2, 160, 2) - 0.5;
      const stain = N.fbm(u, v, 3, 3, 4);
      let s = b + brushed * 38 - Math.max(0, stain - 0.5) * 120;
      o[0] = s * 0.97; o[1] = s; o[2] = s * 1.04;
      if (stain > 0.68) { const k = (stain - 0.68) * 3; o[0] += 30 * k; o[1] += 8 * k; o[2] -= 20 * k; } // brown water marks
    });
    for (let i = 0; i < 40; i++) { // scratches
      x.strokeStyle = R() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.2)'; x.lineWidth = 0.7;
      x.beginPath(); const a = R() * 256, b2 = R() * 256; x.moveTo(a, b2); x.lineTo(a + (R() - 0.5) * 70, b2 + (R() - 0.5) * 70); x.stroke();
    }
    return tex(c);
  });
  T.rust = () => memo('rust2', () => {
    const N = makeNoise(41);
    const { c } = paint(256, 256, (u, v, o) => {
      const m = N.fbm(u, v, 4, 4, 5);
      const pit = N.n2(u * 96, v * 96, 96, 96);
      if (m > 0.46) { const k = Math.min(1, (m - 0.46) * 4); o[0] = mix(120, 96, k) + pit * 30; o[1] = mix(62, 40, k) + pit * 14; o[2] = mix(34, 22, k); } else { const g = 80 + N.fbm(u, v, 2, 40, 2) * 40; o[0] = g; o[1] = g * 0.98; o[2] = g * 0.95; }
      if (pit > 0.86) { o[0] *= 0.5; o[1] *= 0.5; o[2] *= 0.5; }
    });
    return tex(c);
  });
  // appliance enamel: off-white with chips, rust rings and grime toward the bottom of the tile
  T.enamel2 = () => memo('enamel2', () => {
    const base = [240, 240, 240], N = makeNoise(51), R = N.R;
    const { c, x } = paint(256, 256, (u, v, o) => {
      const n = N.fbm(u, v, 3, 3, 4), s = 0.94 + n * 0.1;
      o[0] = base[0] * s; o[1] = base[1] * s; o[2] = base[2] * s;
    });
    for (let i = 0; i < 5; i++) { // small chips with a rusty ring
      const px = R() * 256, py = R() * 256, r = 0.8 + R() * 1.6;
      x.fillStyle = 'rgba(140,90,50,0.35)'; x.beginPath(); x.arc(px, py, r + 1.5, 0, 6.3); x.fill();
      x.fillStyle = 'rgba(60,50,40,0.7)'; x.beginPath(); x.arc(px, py, r, 0, 6.3); x.fill();
    }
    blotW(x, 256, 256, R, 6, [90, 76, 50], 10, 50, 0.2);
    return tex(c);
  });

  // ---------- fabrics ----------
  T.fabric = (kind) => memo('fabric' + kind, () => {
    const N = makeNoise(61 + kind.length), R = N.R;
    const P = {
      tweed: [176, 162, 132], velvet: [128, 36, 34], corduroy: [88, 90, 58], linen: [222, 216, 200], leather: [92, 50, 34], plum: [96, 64, 84], black: [30, 30, 32],
    }[kind] || [160, 150, 130];
    const { c, x } = paint(128, 128, (u, v, o, i, j) => {
      let s = 1;
      if (kind === 'tweed') { s = (((i + j) >> 1) % 2 ? 0.86 : 1.04) * (0.85 + N.n2(u * 128, v * 128, 128, 128) * 0.3); }
      else if (kind === 'velvet') { s = 0.75 + N.fbm(u, v, 3, 3, 4) * 0.55; } // crushed velvet sheen
      else if (kind === 'corduroy') { s = 0.7 + 0.35 * Math.pow(Math.sin(u * Math.PI * 32), 2) + (N.n2(u * 64, v * 128, 64, 128) - 0.5) * 0.15; }
      else if (kind === 'linen') { s = (i % 2 ? 0.97 : 1.02) * (j % 2 ? 0.98 : 1.02) * (0.94 + N.fbm(u, v, 4, 4, 3) * 0.1); }
      else if (kind === 'leather') { const cr = N.fbm(u, v, 8, 8, 3); s = 0.8 + cr * 0.35 - (Math.abs(cr - 0.5) < 0.02 ? 0.3 : 0); }
      else { s = (((i >> 1) + (j >> 1)) % 2 ? 0.9 : 1.05) * (0.9 + N.n2(u * 64, v * 64, 64, 64) * 0.2); }
      const wear = N.fbm(u, v, 2, 2, 3);
      s *= 1 - Math.max(0, wear - 0.6) * 0.6;
      o[0] = P[0] * s; o[1] = P[1] * s; o[2] = P[2] * s;
    });
    blotW(x, 128, 128, R, 3, [60, 44, 28], 6, 24, 0.25);
    return tex(c);
  });
  // knitted blanket: rows of little Vs
  T.knit = (hex) => memo('knit' + hex, () => {
    const base = hex3(hex), N = makeNoise(71);
    const { c } = paint(128, 128, (u, v, o, i, j) => {
      const cx = (i % 8) - 3.5, cy = (j % 8);
      const vee = Math.abs(Math.abs(cx) - (cy * 0.45)) < 1.2 ? 1.1 : 0.78;
      const s = vee * (0.9 + N.n2(u * 32, v * 32, 32, 32) * 0.2) * (Math.floor(j / 32) % 2 ? 0.92 : 1);
      o[0] = base[0] * s; o[1] = base[1] * s; o[2] = base[2] * s;
    });
    return tex(c);
  });
  // striped mattress ticking with old stains
  T.ticking = () => memo('ticking', () => {
    const N = makeNoise(81), R = N.R;
    const { c, x } = paint(256, 256, (u, v, o, i, j) => {
      const st = (j % 32) < 3 || ((j + 8) % 32) < 1 ? 1 : 0;
      const n = 0.92 + N.fbm(u, v, 4, 4, 3) * 0.12;
      o[0] = (st ? 96 : 214) * n; o[1] = (st ? 110 : 206) * n; o[2] = (st ? 132 : 186) * n;
    });
    blotW(x, 256, 256, R, 7, [150, 120, 50], 12, 50, 0.35);
    blotW(x, 256, 256, R, 3, [110, 40, 30], 8, 30, 0.3);
    return tex(c);
  });
  // book spines: bands of colour with gold lines (each book shows a different part of it)
  T.spines = () => memo('spines', () => {
    const N = makeNoise(91), R = N.R;
    const cols = [[96, 30, 28], [36, 52, 86], [40, 70, 44], [112, 92, 52], [62, 40, 70], [128, 110, 86], [30, 30, 30], [140, 60, 30]];
    const bands = []; let y = 0;
    while (y < 256) { const h = 8 + Math.floor(R() * 14); bands.push([y, Math.min(256, y + h), cols[Math.floor(R() * cols.length)], R()]); y += h; }
    const { c } = paint(256, 256, (u, v, o, i, j) => {
      const b = bands.find((q) => j >= q[0] && j < q[1]);
      const col = b[2], edge = j === b[0] || j === b[1] - 1 ? 0.55 : 1;
      let s = edge * (0.85 + N.fbm(u, v, 4, 16, 3) * 0.3);
      const gold = (i > 14 && i < 18) || (i > 22 && i < 24) || (i > 200 && i < 204) || (b[3] < 0.4 && i > 100 && i < 130 && (j - b[0]) > 2 && (b[1] - j) > 2);
      if (gold) { o[0] = 180 * s; o[1] = 146 * s; o[2] = 70 * s; return; }
      o[0] = col[0] * s; o[1] = col[1] * s; o[2] = col[2] * s;
    });
    return tex(c);
  });
  // skin: subtle blotches and pores (multiplied by the skin colour)
  T.skin = () => memo('skin', () => {
    const N = makeNoise(101);
    const { c } = paint(128, 128, (u, v, o) => {
      const b = N.fbm(u, v, 4, 4, 4), p = N.n2(u * 64, v * 64, 64, 64);
      const s = 240 + (b - 0.5) * 40 - (p > 0.8 ? 12 : 0);
      o[0] = s + (b > 0.6 ? 10 : 0); o[1] = s - (b > 0.6 ? 6 : 0); o[2] = s - (b > 0.6 ? 6 : 0);
    });
    return tex(c);
  });

  // ---------- neutral detail textures (near white: the material colour tints them) ----------
  T.hairN = () => memo('hairN', () => {
    const N = makeNoise(111);
    return tex(paint(128, 128, (u, v, o) => { const s = 170 + N.fbm(u, v, 2, 48, 3) * 85 + (N.n2(u * 4, v * 128, 4, 128) - 0.5) * 50; o[0] = o[1] = o[2] = s; }).c);
  });
  T.leatherN = () => memo('leatherN', () => {
    const N = makeNoise(112);
    return tex(paint(128, 128, (u, v, o) => { const c = N.fbm(u, v, 8, 8, 3); let s = 205 + c * 50; if (Math.abs(c - 0.5) < 0.018) s -= 70; o[0] = o[1] = o[2] = s; }).c);
  });
  T.tarnishN = () => memo('tarnishN', () => {
    const N = makeNoise(113);
    return tex(paint(128, 128, (u, v, o) => { const t = N.fbm(u, v, 3, 3, 4); const s = t > 0.55 ? 255 - (t - 0.55) * 380 : 255; o[0] = s; o[1] = s * (t > 0.62 ? 1.04 : 1); o[2] = s * (t > 0.62 ? 0.95 : 1); }).c);
  });
  T.crazingN = () => memo('crazingN', () => { // old porcelain: fine cracks in the glaze and grime
    const N = makeNoise(114), R = N.R;
    const { c, x } = paint(128, 128, (u, v, o) => { const g = N.fbm(u, v, 3, 3, 3); const s = 255 - Math.max(0, g - 0.55) * 160; o[0] = s; o[1] = s * 0.99; o[2] = s * 0.95; });
    x.strokeStyle = 'rgba(70,60,40,0.35)'; x.lineWidth = 0.6;
    for (let i = 0; i < 26; i++) { let px = R() * 128, py = R() * 128; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (R() - 0.5) * 30; py += (R() - 0.5) * 30; x.lineTo(px, py); } x.stroke(); }
    return tex(c);
  });
  T.wrinkle = () => memo('wrinkle', () => { // crumpled plastic (used as a bump map)
    const N = makeNoise(115);
    return tex(paint(128, 128, (u, v, o) => { const a = Math.abs(N.fbm(u, v, 4, 4, 4) - 0.5) * 2; const s = 255 * Math.pow(1 - a, 3); o[0] = o[1] = o[2] = s; }).c);
  });
  T.cardboard = () => memo('cardboard', () => {
    const N = makeNoise(116), R = N.R;
    const { c, x } = paint(128, 128, (u, v, o, i) => { const s = 0.88 + N.fbm(u, v, 3, 3, 3) * 0.2 + ((i % 6) < 1 ? -0.06 : 0); o[0] = 170 * s; o[1] = 130 * s; o[2] = 86 * s; });
    x.fillStyle = 'rgba(200,180,140,0.55)'; x.fillRect(0, 54, 128, 18); // packing tape
    x.fillStyle = 'rgba(30,26,20,0.6)'; x.font = '14px monospace'; x.fillText(['FRAGILE', 'TAPES', 'X-MAS'][Math.floor(R() * 3)], 10, 100);
    return tex(c);
  });

  // ---------- fake shadows ----------
  // soft dark patch (alpha only) for under furniture
  T.softShadow = () => memo('softShadow', () => {
    const c = cnv(64, 64), x = c.getContext('2d'), img = x.createImageData(64, 64), d = img.data;
    for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) {
      const u = (i + 0.5) / 64, v = (j + 0.5) / 64, e = Math.min(u, 1 - u, v, 1 - v);
      const a = Math.min(1, e / 0.32); const k = (j * 64 + i) * 4;
      d[k] = d[k + 1] = d[k + 2] = 0; d[k + 3] = Math.round(255 * a * a * (3 - 2 * a));
    }
    x.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); return t;
  });
  // dark at v=0 fading to clear at v=1 (corners where walls meet floors and ceilings)
  T.aoFade = () => memo('aoFade', () => {
    const c = cnv(4, 64), x = c.getContext('2d'), img = x.createImageData(4, 64), d = img.data;
    for (let j = 0; j < 64; j++) for (let i = 0; i < 4; i++) {
      const v = 1 - (j + 0.5) / 64, a = Math.pow(1 - v, 2.2); const k = (j * 4 + i) * 4;
      d[k] = d[k + 1] = d[k + 2] = 0; d[k + 3] = Math.round(255 * a);
    }
    x.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping; return t;
  });

  // ---------- materials that know their size ----------
  const MC = {};
  function made(key, fn, tile) { if (!MC[key]) { MC[key] = fn(); MC[key].userData.tile = tile; } return MC[key]; }
  const lam = (map, bump, o) => G.Kit.lam((o && o.color) || 0xffffff, Object.assign({ map, bumpMap: map, bumpScale: bump }, o || {}));
  const M = {
    wood: (kind) => made('wood' + kind, () => lam(T.grain(kind), 0.004), 0.7),
    painted: (hex) => made('paint' + hex, () => lam(T.painted(), 0.003, { color: new THREE.Color(hex) }), 0.8),
    steel: (tone) => made('steel' + (tone || ''), () => { const m = G.Kit.phong(0xffffff, { map: T.steel(tone), bumpMap: T.steel(tone), bumpScale: 0.0015, shininess: 50, specular: 0x4a4a4a }); m.userData.env = 0.18; return m; }, 0.9),
    rust: () => made('rust', () => lam(T.rust(), 0.006), 0.9),
    enamel: (hex) => made('enamel' + hex, () => { const m = G.Kit.phong(new THREE.Color(hex).getHex(), { map: T.enamel2(), shininess: 35, specular: 0x333333 }); m.userData.env = 0.1; return m; }, 0.9),
    fabric: (kind) => made('fabric' + kind, () => lam(T.fabric(kind), kind === 'velvet' ? 0.002 : 0.004), kind === 'leather' ? 0.5 : 0.35),
    knit: (hex) => made('knit' + hex, () => lam(T.knit(hex), 0.005), 0.25),
    ticking: () => made('ticking', () => lam(T.ticking(), 0.002), 0.9),
    spines: () => made('spines', () => lam(T.spines(), 0.002), 0.4),
  };
  G.Mat = M;
  T.makeNoise = makeNoise;
})(window.Game);
