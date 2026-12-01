// Textures for the inside of the house: old floral wallpapers, painted wood panelling,
// worn floorboards, rugs, creepy portraits, painted doors and labels.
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
  function rgba(r, g, b, a) { return 'rgba(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ',' + a + ')'; }
  function blot(x, w, h, R, n, col, r0, r1, a) {
    for (let i = 0; i < n; i++) {
      const px = R() * w, py = R() * h, r = r0 + R() * (r1 - r0);
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, rgba(col[0], col[1], col[2], a * (0.4 + R() * 0.6)));
      g.addColorStop(1, rgba(col[0], col[1], col[2], 0));
      x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2);
    }
  }
  function speck(x, w, h, R, n, light, a) {
    for (let i = 0; i < n; i++) { const v = light ? 255 : 0; x.fillStyle = rgba(v, v, v, R() * a); x.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); }
  }
  function drips(x, w, h, R, n, col, a) {
    for (let i = 0; i < n; i++) {
      const px = R() * w, len = h * (0.15 + R() * 0.6), wd = 3 + R() * 10;
      const g = x.createLinearGradient(0, 0, 0, len);
      g.addColorStop(0, rgba(col[0], col[1], col[2], a)); g.addColorStop(1, rgba(col[0], col[1], col[2], 0));
      x.fillStyle = g; x.fillRect(px, 0, wd, len);
    }
  }

  // ---- wallpapers ----
  const PAPER = {
    cream: { bg: [205, 196, 168], ink: [120, 104, 78], leaf: [118, 122, 86], seed: 1 }, // like the photo: faded floral
    rose: { bg: [198, 176, 160], ink: [140, 62, 60], leaf: [104, 112, 80], seed: 2 },
    sage: { bg: [150, 160, 132], ink: [92, 104, 80], leaf: [70, 84, 60], seed: 3, damask: true },
    blue: { bg: [160, 176, 186], ink: [92, 112, 136], leaf: [120, 136, 120], seed: 4, stripe: true },
    brown: { bg: [96, 72, 54], ink: [140, 110, 70], leaf: [70, 60, 40], seed: 5, damask: true },
    mustard: { bg: [190, 164, 104], ink: [120, 80, 50], leaf: [110, 104, 60], seed: 6, stripe: true },
    wine: { bg: [112, 52, 46], ink: [168, 128, 84], leaf: [84, 52, 40], seed: 7, damask: true },
    teal: { bg: [124, 150, 146], ink: [72, 98, 92], leaf: [92, 112, 92], seed: 8 },
  };
  function flower(x, px, py, s, P, R) {
    x.fillStyle = rgba(P.leaf[0], P.leaf[1], P.leaf[2], 0.55);
    for (let k = 0; k < 3; k++) {
      x.save(); x.translate(px, py); x.rotate(R() * 6.28);
      x.beginPath(); x.ellipse(s * 1.4, 0, s * 0.9, s * 0.35, 0, 0, 6.28); x.fill(); x.restore();
    }
    x.fillStyle = rgba(P.ink[0], P.ink[1], P.ink[2], 0.7);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * 6.28;
      x.beginPath(); x.ellipse(px + Math.cos(a) * s * 0.55, py + Math.sin(a) * s * 0.55, s * 0.55, s * 0.4, a, 0, 6.28); x.fill();
    }
    x.fillStyle = rgba(P.ink[0] * 0.7, P.ink[1] * 0.6, P.ink[2] * 0.6, 0.85);
    x.beginPath(); x.arc(px, py, s * 0.3, 0, 6.28); x.fill();
  }
  function damask(x, px, py, s, P) {
    x.fillStyle = rgba(P.ink[0], P.ink[1], P.ink[2], 0.45);
    x.beginPath();
    x.moveTo(px, py - s * 2);
    x.bezierCurveTo(px + s * 1.4, py - s, px + s * 0.6, py + s * 0.6, px, py + s * 2);
    x.bezierCurveTo(px - s * 0.6, py + s * 0.6, px - s * 1.4, py - s, px, py - s * 2);
    x.fill();
    x.fillStyle = rgba(P.leaf[0], P.leaf[1], P.leaf[2], 0.5);
    [-1, 1].forEach((sx) => { x.beginPath(); x.ellipse(px + sx * s * 1.1, py + s * 0.3, s * 0.6, s * 0.25, sx * 0.8, 0, 6.28); x.fill(); });
  }
  T.wallpaper = (style) => memo('wp' + style, () => {
    const P = PAPER[style] || PAPER.cream;
    const W = 512, c = cnv(W, W), x = c.getContext('2d'), R = U.rng(300 + P.seed);
    x.fillStyle = rgba(P.bg[0], P.bg[1], P.bg[2], 1); x.fillRect(0, 0, W, W);
    if (P.stripe) for (let i = 0; i < W; i += 64) { x.fillStyle = 'rgba(255,255,255,0.08)'; x.fillRect(i, 0, 22, W); x.fillStyle = 'rgba(0,0,0,0.05)'; x.fillRect(i + 26, 0, 4, W); }
    const step = 128;
    for (let row = 0; row < 5; row++) for (let col = 0; col < 5; col++) {
      const px = col * step + (row % 2) * step / 2, py = row * step;
      if (P.damask) damask(x, px % W, py % W, 22, P); else { flower(x, px % W, py % W, 16, P, R); flower(x, (px + 64) % W, (py + 64) % W, 9, P, R); }
    }
    // age: yellowing, water stains, peeling, grime
    const g = x.createLinearGradient(0, 0, 0, W);
    g.addColorStop(0, 'rgba(120,96,40,0.18)'); g.addColorStop(1, 'rgba(60,46,24,0.28)');
    x.fillStyle = g; x.fillRect(0, 0, W, W);
    blot(x, W, W, R, 26, [90, 70, 40], 20, 90, 0.28);
    drips(x, W, W, R, 7, [100, 78, 40], 0.3);
    for (let i = 0; i < 4; i++) { // peeled patches show plaster
      const px = R() * W, py = R() * W, pw = 20 + R() * 50;
      x.fillStyle = 'rgba(176,168,146,0.9)';
      x.beginPath(); x.moveTo(px, py);
      for (let k = 0; k < 8; k++) x.lineTo(px + Math.cos(k / 8 * 6.28) * pw * (0.4 + R() * 0.6), py + Math.sin(k / 8 * 6.28) * pw * 0.7 * (0.4 + R() * 0.6));
      x.closePath(); x.fill();
      x.strokeStyle = 'rgba(60,50,30,0.5)'; x.stroke();
    }
    blot(x, W, W, R, 10, [30, 34, 22], 3, 10, 0.5);
    speck(x, W, W, R, 2500, false, 0.18);
    return tex(c);
  });

  // painted vertical board panelling (lower part of the walls)
  T.wainscot = (tone) => memo('wain' + (tone || ''), () => {
    const W = 256, c = cnv(W, W), x = c.getContext('2d'), R = U.rng(320);
    const base = tone === 'dark' ? [92, 70, 52] : [210, 204, 186];
    x.fillStyle = rgba(base[0], base[1], base[2], 1); x.fillRect(0, 0, W, W);
    for (let i = 0; i < W; i += 32) {
      const v = (R() - 0.5) * 14;
      x.fillStyle = rgba(base[0] + v, base[1] + v, base[2] + v, 1); x.fillRect(i + 2, 0, 28, W);
      x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(i, 0, 2, W);
      x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(i + 2, 0, 2, W);
    }
    const g = x.createLinearGradient(0, W, 0, W * 0.4);
    g.addColorStop(0, 'rgba(70,56,34,0.55)'); g.addColorStop(1, 'rgba(70,56,34,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, W);
    blot(x, W, W, R, 14, [80, 66, 44], 6, 30, 0.35);
    for (let i = 0; i < 12; i++) { x.fillStyle = 'rgba(120,96,70,0.6)'; x.fillRect(R() * W, R() * W, 2 + R() * 8, 1 + R() * 4); } // chips
    speck(x, W, W, R, 1200, false, 0.16);
    return tex(c);
  });

  T.woodFloor = (tone) => memo('wf' + (tone || ''), () => {
    const W = 512, c = cnv(W, W), x = c.getContext('2d'), R = U.rng(330);
    const base = tone === 'dark' ? [74, 54, 38] : tone === 'grey' ? [104, 94, 82] : [118, 90, 62];
    x.fillStyle = '#1a140e'; x.fillRect(0, 0, W, W);
    const ph = 48;
    for (let row = 0; row < W / ph; row++) {
      let px = -R() * 200;
      while (px < W) {
        const len = 140 + R() * 220, v = (R() - 0.5) * 26;
        x.fillStyle = rgba(base[0] + v, base[1] + v * 0.8, base[2] + v * 0.6, 1);
        x.fillRect(px + 1, row * ph + 1, len - 2, ph - 2);
        x.strokeStyle = rgba(base[0] * 0.6, base[1] * 0.55, base[2] * 0.5, 0.35); x.lineWidth = 1;
        for (let k = 0; k < 5; k++) {
          x.beginPath(); const yy = row * ph + 4 + R() * (ph - 8);
          x.moveTo(px, yy); x.bezierCurveTo(px + len * 0.3, yy + (R() - 0.5) * 6, px + len * 0.6, yy + (R() - 0.5) * 6, px + len, yy + (R() - 0.5) * 4); x.stroke();
        }
        px += len;
      }
    }
    blot(x, W, W, R, 30, [30, 22, 14], 15, 80, 0.35);
    blot(x, W, W, R, 10, [150, 140, 120], 10, 40, 0.12); // dust
    for (let i = 0; i < 40; i++) { x.strokeStyle = 'rgba(200,180,150,0.12)'; x.beginPath(); const a = R() * W, b = R() * W; x.moveTo(a, b); x.lineTo(a + (R() - 0.5) * 80, b + (R() - 0.5) * 10); x.stroke(); }
    speck(x, W, W, R, 3000, false, 0.25);
    return tex(c);
  });

  T.rug = (style) => memo('rug' + style, () => {
    const W = 512, H = 360, c = cnv(W, H), x = c.getContext('2d'), R = U.rng(340 + (style === 'red' ? 1 : 2));
    const P = style === 'red' ? { a: [120, 40, 36], b: [200, 170, 120], c: [50, 40, 60] } : { a: [180, 168, 140], b: [120, 96, 70], c: [90, 100, 90] };
    x.fillStyle = rgba(P.a[0], P.a[1], P.a[2], 1); x.fillRect(0, 0, W, H);
    x.strokeStyle = rgba(P.b[0], P.b[1], P.b[2], 0.9); x.lineWidth = 10; x.strokeRect(18, 18, W - 36, H - 36);
    x.lineWidth = 3; x.strokeRect(36, 36, W - 72, H - 72);
    x.fillStyle = rgba(P.c[0], P.c[1], P.c[2], 0.8);
    for (let i = 0; i < 22; i++) { const px = 40 + i * 20; x.beginPath(); x.arc(px, 27, 4, 0, 6.3); x.arc(px, H - 27, 4, 0, 6.3); x.fill(); }
    x.save(); x.translate(W / 2, H / 2);
    for (let k = 0; k < 4; k++) {
      x.fillStyle = rgba(k % 2 ? P.b[0] : P.c[0], k % 2 ? P.b[1] : P.c[1], k % 2 ? P.b[2] : P.c[2], 0.85);
      x.beginPath(); x.moveTo(0, -110 + k * 24); x.lineTo(150 - k * 30, 0); x.lineTo(0, 110 - k * 24); x.lineTo(-150 + k * 30, 0); x.closePath(); x.fill();
    }
    x.restore();
    // fringe, wear, stains
    for (let i = 0; i < W; i += 6) { x.fillStyle = 'rgba(220,210,190,0.7)'; x.fillRect(i, 0, 2, 8); x.fillRect(i, H - 8, 2, 8); }
    blot(x, W, H, R, 18, [60, 48, 30], 15, 60, 0.4);
    blot(x, W, H, R, 4, [80, 18, 14], 15, 45, 0.45);
    speck(x, W, H, R, 4000, true, 0.08);
    speck(x, W, H, R, 3000, false, 0.2);
    return tex(c);
  });

  T.paintedDoor = () => memo('pdoor', () => {
    const W = 256, H = 512, c = cnv(W, H), x = c.getContext('2d'), R = U.rng(350);
    x.fillStyle = '#d2cbb6'; x.fillRect(0, 0, W, H);
    const panel = (px, py, pw, ph) => {
      x.fillStyle = 'rgba(0,0,0,0.22)'; x.fillRect(px, py, pw, 5); x.fillRect(px, py, 5, ph);
      x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(px, py + ph - 4, pw, 4); x.fillRect(px + pw - 4, py, 4, ph);
    };
    panel(30, 30, 88, 190); panel(138, 30, 88, 190); panel(30, 260, 88, 220); panel(138, 260, 88, 220);
    blot(x, W, H, R, 14, [100, 86, 60], 10, 50, 0.3);
    const g = x.createLinearGradient(0, H, 0, H * 0.7);
    g.addColorStop(0, 'rgba(60,48,30,0.5)'); g.addColorStop(1, 'rgba(60,48,30,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    // a dirty handprint near the knob
    x.fillStyle = 'rgba(90,30,22,0.35)';
    x.beginPath(); x.ellipse(40, 250, 14, 18, 0.3, 0, 6.3); x.fill();
    for (let k = 0; k < 4; k++) { x.beginPath(); x.ellipse(28 + k * 8, 226, 3.5, 10, 0.1, 0, 6.3); x.fill(); }
    speck(x, W, H, R, 1500, false, 0.15);
    return tex(c);
  });

  T.portrait = (seed) => memo('portrait' + seed, () => {
    const W = 128, H = 160, c = cnv(W, H), x = c.getContext('2d'), R = U.rng(360 + seed);
    const bg = x.createRadialGradient(W / 2, H * 0.4, 10, W / 2, H / 2, W);
    bg.addColorStop(0, '#5a4a36'); bg.addColorStop(1, '#1c150e');
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    x.fillStyle = seed % 2 ? '#2a2420' : '#3a2a3a';
    x.beginPath(); x.ellipse(W / 2, H * 0.95, W * 0.42, H * 0.35, 0, 0, 6.3); x.fill();
    x.fillStyle = '#b89a80'; x.beginPath(); x.ellipse(W / 2, H * 0.45, 26, 33, 0, 0, 6.3); x.fill();
    x.fillStyle = seed % 3 === 0 ? '#c8c4bc' : '#3a2a1c';
    x.beginPath(); x.ellipse(W / 2, H * 0.32, 30, 18, 0, Math.PI, 6.3); x.fill();
    if (seed % 3 === 0) { x.beginPath(); x.arc(W / 2, H * 0.2, 12, 0, 6.3); x.fill(); } // granny bun
    x.fillStyle = '#4a3020'; x.fillRect(W / 2 - 8, H * 0.55, 16, 2);
    // eyes scratched out
    x.strokeStyle = 'rgba(15,8,6,0.9)'; x.lineWidth = 2;
    [-11, 11].forEach((dx) => { for (let k = 0; k < 9; k++) { x.beginPath(); x.moveTo(W / 2 + dx - 7 + R() * 4, H * 0.42 - 5 + R() * 3); x.lineTo(W / 2 + dx + 7 - R() * 4, H * 0.42 + 5 - R() * 3); x.stroke(); } });
    blot(x, W, H, R, 6, [20, 14, 8], 10, 40, 0.5);
    speck(x, W, H, R, 400, true, 0.08);
    return new THREE.CanvasTexture(c);
  });

  T.tileWall = () => memo('tilewall', () => {
    const W = 512, c = cnv(W, W), x = c.getContext('2d'), R = U.rng(370);
    x.fillStyle = '#3a3c36'; x.fillRect(0, 0, W, W);
    for (let ty = 0; ty < 16; ty++) for (let tx = 0; tx < 16; tx++) {
      const v = (R() - 0.5) * 18;
      x.fillStyle = rgba(196 + v, 202 + v, 192 + v, 1); x.fillRect(tx * 32 + 1.5, ty * 32 + 1.5, 29, 29);
      if (R() < 0.03) { x.fillStyle = '#585a52'; x.fillRect(tx * 32 + 1.5, ty * 32 + 1.5, 29, 29); }
    }
    drips(x, W, W, R, 12, [90, 70, 40], 0.35);
    blot(x, W, W, R, 20, [80, 70, 50], 10, 60, 0.3);
    blot(x, W, W, R, 5, [80, 20, 16], 6, 30, 0.35);
    speck(x, W, W, R, 2000, false, 0.2);
    return tex(c);
  });

  T.basementWall = () => memo('bwall', () => {
    const W = 512, c = cnv(W, W), x = c.getContext('2d'), R = U.rng(380);
    x.fillStyle = '#5c5a54'; x.fillRect(0, 0, W, W);
    for (let r = 0; r < 8; r++) for (let k = 0; k < 4; k++) { // cinder blocks
      const v = (R() - 0.5) * 16;
      x.fillStyle = rgba(96 + v, 94 + v, 88 + v, 1);
      x.fillRect(k * 128 + (r % 2) * 64 + 2, r * 64 + 2, 124, 60);
      x.fillRect(k * 128 + (r % 2) * 64 - 512 + 2, r * 64 + 2, 124, 60);
    }
    drips(x, W, W, R, 16, [40, 36, 26], 0.45);
    blot(x, W, W, R, 30, [30, 30, 24], 15, 80, 0.4);
    speck(x, W, W, R, 5000, false, 0.25);
    speck(x, W, W, R, 2000, true, 0.08);
    return tex(c);
  });

  T.label = (lines, bg, fg, w, h) => memo('lbl' + lines.join('|') + bg, () => {
    const W = w || 256, H = h || 128, c = cnv(W, H), x = c.getContext('2d');
    x.fillStyle = bg || '#e0d8c0'; x.fillRect(0, 0, W, H);
    x.fillStyle = fg || '#202020'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const fs = Math.floor(H / (lines.length + 1.2));
    x.font = 'bold ' + fs + 'px Arial, sans-serif';
    lines.forEach((l, i) => x.fillText(l, W / 2, (H / (lines.length + 1)) * (i + 1)));
    const R = U.rng(390); blot(x, W, H, R, 6, [60, 50, 30], 6, 30, 0.35);
    return new THREE.CanvasTexture(c);
  });

  T.paper = () => memo('paper', () => {
    const W = 128, H = 160, c = cnv(W, H), x = c.getContext('2d'), R = U.rng(395);
    x.fillStyle = '#d8cfb4'; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(40,30,30,0.6)'; x.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(12, 18 + i * 11); for (let k = 12; k < 116; k += 8) x.lineTo(k, 18 + i * 11 + (R() - 0.5) * 3); x.stroke(); }
    blot(x, W, H, R, 4, [120, 90, 40], 8, 30, 0.3);
    return new THREE.CanvasTexture(c);
  });

  // animated TV / monitor static (one shared canvas)
  let staticCanvas = null, staticTex = null;
  T.staticTex = () => {
    if (staticTex) return staticTex;
    staticCanvas = cnv(96, 72);
    staticTex = new THREE.CanvasTexture(staticCanvas);
    T.tickStatic(0);
    return staticTex;
  };
  let staticT = 0;
  T.tickStatic = function () {
    if (!staticCanvas) return;
    if ((staticT = (staticT + 1) % 6) !== 0) return; // about 10 times a second
    const x = staticCanvas.getContext('2d'), img = x.createImageData(96, 72);
    for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 200; img.data[i] = v * 0.9; img.data[i + 1] = v; img.data[i + 2] = v * 1.05; img.data[i + 3] = 255; }
    x.putImageData(img, 0, 0);
    staticTex.needsUpdate = true;
  };
})(window.Game);
