// Every texture in the game is painted on a canvas at startup (no image files).
(function (G) {
  const U = G.U;
  const T = {};
  const cache = {};

  function cnv(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  function toTex(c, rx, ry) {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx || 1, ry || 1);
    t.anisotropy = 4;
    return t;
  }
  function memo(key, fn) {
    if (!cache[key]) cache[key] = fn();
    return cache[key];
  }
  // texture that shares the canvas of a cached one but has its own repeat
  function variant(base, rx, ry) {
    const t = base.clone();
    t.needsUpdate = true;
    t.repeat.set(rx, ry);
    return t;
  }
  T.variant = variant;

  function rgba(r, g, b, a) { return 'rgba(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ',' + a + ')'; }

  function blotches(x, w, h, R, n, col, rMin, rMax, aMax) {
    for (let i = 0; i < n; i++) {
      const px = R() * w, py = R() * h, r = rMin + R() * (rMax - rMin);
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, rgba(col[0], col[1], col[2], aMax * (0.4 + R() * 0.6)));
      g.addColorStop(1, rgba(col[0], col[1], col[2], 0));
      x.fillStyle = g;
      x.fillRect(px - r, py - r, r * 2, r * 2);
    }
  }
  function speckle(x, w, h, R, n, light, alpha) {
    for (let i = 0; i < n; i++) {
      const v = light ? 255 : 0;
      x.fillStyle = rgba(v, v, v, R() * alpha);
      x.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2);
    }
  }
  function streaks(x, w, h, R, n, col, alpha, fromTop) {
    for (let i = 0; i < n; i++) {
      const px = R() * w, len = h * (0.1 + R() * 0.5), wd = 2 + R() * 8;
      const y0 = fromTop ? 0 : R() * h * 0.5;
      const g = x.createLinearGradient(0, y0, 0, y0 + len);
      g.addColorStop(0, rgba(col[0], col[1], col[2], alpha));
      g.addColorStop(1, rgba(col[0], col[1], col[2], 0));
      x.fillStyle = g;
      x.fillRect(px, y0, wd, len);
    }
  }
  function crack(x, R, sx, sy, len, col) {
    x.strokeStyle = col || 'rgba(20,18,14,0.8)';
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(sx, sy);
    let a = R() * Math.PI * 2;
    for (let i = 0; i < len; i++) {
      a += (R() - 0.5) * 1.2;
      sx += Math.cos(a) * 6; sy += Math.sin(a) * 6;
      x.lineTo(sx, sy);
      if (R() < 0.15) crack(x, R, sx, sy, (len - i) * 0.4, col);
    }
    x.stroke();
  }

  // Bathroom wall: dirty tiles on the bottom half, peeling plaster above.
  T.bathWall = () => memo('bathWall', () => {
    const W = 512, H = 640, c = cnv(W, H), x = c.getContext('2d'), R = U.rng(11);
    const split = H * 0.5;
    // plaster
    x.fillStyle = '#8b8571'; x.fillRect(0, 0, W, split);
    blotches(x, W, split, R, 50, [60, 55, 40], 10, 70, 0.35);
    blotches(x, W, split, R, 18, [150, 145, 125], 15, 50, 0.4);
    // peeling patches
    for (let i = 0; i < 9; i++) {
      const px = R() * W, py = R() * split * 0.9, pw = 20 + R() * 70, ph = 15 + R() * 50;
      x.fillStyle = '#6a604c';
      x.beginPath();
      x.moveTo(px, py);
      for (let k = 0; k < 9; k++) x.lineTo(px + Math.cos(k / 9 * 6.28) * pw * (0.5 + R() * 0.5), py + Math.sin(k / 9 * 6.28) * ph * (0.5 + R() * 0.5));
      x.closePath(); x.fill();
      x.strokeStyle = 'rgba(200,195,170,0.5)'; x.stroke();
    }
    streaks(x, W, split, R, 14, [70, 50, 25], 0.45, true);
    blotches(x, W, split, R, 14, [20, 28, 16], 4, 18, 0.5); // mold
    // tiles
    const ts = 32;
    x.fillStyle = '#2f2e27'; x.fillRect(0, split, W, H - split);
    for (let ty = 0; ty < (H - split) / ts; ty++) {
      for (let tx = 0; tx < W / ts; tx++) {
        const px = tx * ts, py = split + ty * ts;
        let base = ty === 0 ? [70, 92, 80] : [196, 196, 180];
        const v = (R() - 0.5) * 22;
        let col = base.map((k) => k + v);
        if (R() < 0.04) col = [55, 52, 44]; // missing tile
        x.fillStyle = rgba(col[0], col[1], col[2], 1);
        x.fillRect(px + 1.5, py + 1.5, ts - 3, ts - 3);
        x.fillStyle = 'rgba(255,255,255,0.08)';
        x.fillRect(px + 2, py + 2, ts - 5, 3);
        if (R() < 0.06) crack(x, R, px + R() * ts, py + R() * ts, 4);
      }
    }
    // grime rising from the floor
    const gg = x.createLinearGradient(0, H, 0, split);
    gg.addColorStop(0, 'rgba(50,38,20,0.75)'); gg.addColorStop(0.5, 'rgba(60,45,25,0.25)'); gg.addColorStop(1, 'rgba(60,45,25,0)');
    x.fillStyle = gg; x.fillRect(0, split, W, H - split);
    blotches(x, W, H, R, 20, [70, 48, 20], 8, 40, 0.3);
    streaks(x, W, H - split, R, 8, [90, 55, 25], 0.3, false);
    speckle(x, W, H, R, 2500, false, 0.25);
    return toTex(c, 1, 1);
  });

  T.bathFloor = () => memo('bathFloor', () => {
    const W = 512, c = cnv(W, W), x = c.getContext('2d'), R = U.rng(21);
    const ts = 64;
    x.fillStyle = '#1b1a16'; x.fillRect(0, 0, W, W);
    for (let ty = 0; ty < W / ts; ty++) for (let tx = 0; tx < W / ts; tx++) {
      const dark = (tx + ty) % 2 === 0;
      const v = (R() - 0.5) * 20;
      const b = dark ? 38 + v : 168 + v;
      x.fillStyle = rgba(b, b - 2, b - 10, 1);
      x.fillRect(tx * ts + 2, ty * ts + 2, ts - 4, ts - 4);
      if (R() < 0.12) crack(x, R, tx * ts + R() * ts, ty * ts + R() * ts, 5, dark ? 'rgba(90,90,80,0.6)' : 'rgba(25,20,15,0.8)');
    }
    blotches(x, W, W, R, 40, [60, 44, 22], 15, 80, 0.4);
    blotches(x, W, W, R, 6, [60, 18, 12], 6, 30, 0.35); // old stains
    speckle(x, W, W, R, 4000, false, 0.3);
    return toTex(c, 1, 1);
  });

  T.ceiling = () => memo('ceiling', () => {
    const W = 512, c = cnv(W, W), x = c.getContext('2d'), R = U.rng(31);
    x.fillStyle = '#77735f'; x.fillRect(0, 0, W, W);
    blotches(x, W, W, R, 30, [50, 42, 25], 20, 110, 0.4);
    for (let i = 0; i < 4; i++) { // water rings
      const px = R() * W, py = R() * W, r = 30 + R() * 70;
      for (let k = 0; k < 3; k++) {
        x.strokeStyle = 'rgba(80,58,25,' + (0.35 - k * 0.08) + ')';
        x.lineWidth = 3;
        x.beginPath(); x.ellipse(px, py, r + k * 9, (r + k * 9) * 0.8, R(), 0, 6.3); x.stroke();
      }
    }
    blotches(x, W, W, R, 25, [20, 25, 15], 3, 14, 0.6);
    for (let i = 0; i < 6; i++) crack(x, R, R() * W, R() * W, 12);
    speckle(x, W, W, R, 2000, false, 0.25);
    return toTex(c, 1, 1);
  });

  T.enamel = () => memo('enamel', () => {
    const W = 256, c = cnv(W, W), x = c.getContext('2d'), R = U.rng(41);
    x.fillStyle = '#d6d2c2'; x.fillRect(0, 0, W, W);
    blotches(x, W, W, R, 25, [140, 115, 60], 10, 60, 0.3);
    streaks(x, W, W, R, 6, [120, 70, 30], 0.35, true);
    blotches(x, W, W, R, 5, [90, 30, 20], 6, 26, 0.25);
    speckle(x, W, W, R, 1500, false, 0.18);
    return toTex(c, 1, 1);
  });

  T.wood = () => memo('wood', () => {
    const W = 256, H = 512, c = cnv(W, H), x = c.getContext('2d'), R = U.rng(51);
    x.fillStyle = '#4a3322'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 160; i++) {
      const px = R() * W;
      x.strokeStyle = rgba(30 + R() * 40, 20 + R() * 25, 12 + R() * 12, 0.5);
      x.lineWidth = 1 + R() * 2;
      x.beginPath(); x.moveTo(px, 0);
      for (let y = 0; y <= H; y += 32) x.lineTo(px + Math.sin(y * 0.02 + i) * 3, y);
      x.stroke();
    }
    // panels
    x.strokeStyle = 'rgba(15,10,6,0.7)'; x.lineWidth = 6;
    x.strokeRect(30, 30, W - 60, H * 0.42); x.strokeRect(30, H * 0.5, W - 60, H * 0.45);
    blotches(x, W, H, R, 20, [20, 12, 6], 10, 60, 0.4);
    // scratch marks near the bottom (someone tried to get out)
    x.strokeStyle = 'rgba(170,140,105,0.55)'; x.lineWidth = 1.5;
    for (let s = 0; s < 3; s++) {
      const sx = 70 + s * 50 + R() * 20, sy = H * 0.66 + R() * 40;
      for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(sx + k * 7, sy); x.lineTo(sx + k * 7 + 6, sy + 70 + R() * 40); x.stroke(); }
    }
    speckle(x, W, H, R, 1500, false, 0.25);
    return toTex(c, 1, 1);
  });

  T.planks = () => memo('planks', () => {
    const W = 256, H = 64, c = cnv(W, H), x = c.getContext('2d'), R = U.rng(52);
    x.fillStyle = '#5a4630'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) {
      x.strokeStyle = rgba(40 + R() * 40, 30 + R() * 20, 15, 0.6);
      x.beginPath(); const py = R() * H; x.moveTo(0, py); x.lineTo(W, py + (R() - 0.5) * 8); x.stroke();
    }
    blotches(x, W, H, R, 10, [25, 18, 10], 5, 30, 0.5);
    x.fillStyle = '#222'; x.fillRect(12, H / 2 - 3, 5, 5); x.fillRect(W - 18, H / 2 - 3, 5, 5); // nails
    return toTex(c, 1, 1);
  });

  T.asphalt = () => memo('asphalt', () => {
    const W = 256, H = 512, c = cnv(W, H), x = c.getContext('2d'), R = U.rng(61);
    x.fillStyle = '#26272a'; x.fillRect(0, 0, W, H);
    speckle(x, W, H, R, 9000, true, 0.12);
    speckle(x, W, H, R, 6000, false, 0.3);
    blotches(x, W, H, R, 20, [10, 10, 12], 10, 50, 0.4);
    for (let i = 0; i < 5; i++) crack(x, R, R() * W, R() * H, 14, 'rgba(8,8,8,0.8)');
    // dashed yellow center line, white edge lines
    x.fillStyle = 'rgba(200,165,40,0.75)';
    x.fillRect(W / 2 - 3, 0, 6, 96); x.fillRect(W / 2 - 3, 256, 6, 96);
    x.fillStyle = 'rgba(200,200,190,0.55)';
    x.fillRect(12, 0, 4, H); x.fillRect(W - 16, 0, 4, H);
    return toTex(c, 1, 1);
  });

  T.concrete = () => memo('concrete', () => {
    const W = 256, c = cnv(W, W), x = c.getContext('2d'), R = U.rng(71);
    x.fillStyle = '#6e6c66'; x.fillRect(0, 0, W, W);
    speckle(x, W, W, R, 5000, false, 0.2);
    speckle(x, W, W, R, 3000, true, 0.08);
    blotches(x, W, W, R, 15, [40, 38, 34], 10, 60, 0.35);
    x.fillStyle = 'rgba(30,30,28,0.8)'; x.fillRect(0, 0, W, 3); x.fillRect(0, 0, 3, W);
    crack(x, R, R() * W, R() * W, 10);
    return toTex(c, 1, 1);
  });

  T.grass = () => memo('grass', () => {
    const W = 256, c = cnv(W, W), x = c.getContext('2d'), R = U.rng(81);
    x.fillStyle = '#1d2617'; x.fillRect(0, 0, W, W);
    for (let i = 0; i < 5000; i++) {
      x.fillStyle = rgba(20 + R() * 30, 35 + R() * 35, 15 + R() * 15, 0.7);
      x.fillRect(R() * W, R() * W, 1, 2 + R() * 4);
    }
    blotches(x, W, W, R, 20, [30, 25, 15], 10, 50, 0.4);
    return toTex(c, 1, 1);
  });

  T.forestFloor = () => memo('forestFloor', () => {
    const W = 256, c = cnv(W, W), x = c.getContext('2d'), R = U.rng(82);
    x.fillStyle = '#211b14'; x.fillRect(0, 0, W, W);
    blotches(x, W, W, R, 40, [35, 40, 22], 8, 40, 0.5);
    for (let i = 0; i < 1800; i++) {
      x.strokeStyle = rgba(60 + R() * 40, 40 + R() * 25, 20, 0.5);
      const px = R() * W, py = R() * W, a = R() * 6.28;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * 5, py + Math.sin(a) * 5); x.stroke();
    }
    speckle(x, W, W, R, 3000, false, 0.4);
    return toTex(c, 1, 1);
  });

  T.dirt = () => memo('dirt', () => {
    const W = 256, H = 512, c = cnv(W, H), x = c.getContext('2d'), R = U.rng(83);
    x.fillStyle = '#3a2e22'; x.fillRect(0, 0, W, H);
    blotches(x, W, H, R, 40, [25, 20, 14], 10, 50, 0.5);
    speckle(x, W, H, R, 6000, true, 0.1);
    speckle(x, W, H, R, 4000, false, 0.35);
    // tire ruts
    x.fillStyle = 'rgba(15,12,8,0.45)'; x.fillRect(W * 0.22, 0, 26, H); x.fillRect(W * 0.68, 0, 26, H);
    return toTex(c, 1, 1);
  });

  T.siding = () => memo('siding', () => {
    const W = 512, c = cnv(W, W), x = c.getContext('2d'), R = U.rng(91);
    x.fillStyle = '#5d6358'; x.fillRect(0, 0, W, W);
    const bh = 26;
    for (let y = 0; y < W; y += bh) {
      const g = x.createLinearGradient(0, y, 0, y + bh);
      g.addColorStop(0, 'rgba(0,0,0,0.45)'); g.addColorStop(0.15, 'rgba(255,255,255,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0.1)');
      x.fillStyle = g; x.fillRect(0, y, W, bh);
    }
    for (let i = 0; i < 30; i++) { // peeled paint shows bare wood
      x.fillStyle = rgba(70 + R() * 20, 52, 34, 0.85);
      const px = R() * W, py = Math.floor(R() * (W / bh)) * bh + 4;
      x.fillRect(px, py, 10 + R() * 60, bh - 8);
    }
    streaks(x, W, W, R, 18, [25, 22, 15], 0.5, true);
    blotches(x, W, W, R, 30, [20, 22, 14], 15, 70, 0.4);
    const g2 = x.createLinearGradient(0, W, 0, W * 0.6);
    g2.addColorStop(0, 'rgba(20,16,10,0.8)'); g2.addColorStop(1, 'rgba(20,16,10,0)');
    x.fillStyle = g2; x.fillRect(0, W * 0.6, W, W * 0.4);
    speckle(x, W, W, R, 3000, false, 0.3);
    return toTex(c, 1, 1);
  });

  T.shingles = () => memo('shingles', () => {
    const W = 256, c = cnv(W, W), x = c.getContext('2d'), R = U.rng(92);
    x.fillStyle = '#18191b'; x.fillRect(0, 0, W, W);
    const rh = 16, sw = 22;
    for (let r = 0; r < W / rh; r++) for (let s = -1; s < W / sw + 1; s++) {
      if (R() < 0.05) continue;
      const v = 28 + R() * 22;
      x.fillStyle = rgba(v, v, v + 3, 1);
      x.fillRect(s * sw + (r % 2) * (sw / 2) + 1, r * rh + 1, sw - 2, rh - 2);
    }
    blotches(x, W, W, R, 20, [30, 40, 20], 6, 30, 0.4);
    return toTex(c, 1, 1);
  });

  T.brick = () => memo('brick', () => {
    const W = 256, c = cnv(W, W), x = c.getContext('2d'), R = U.rng(93);
    x.fillStyle = '#3b332c'; x.fillRect(0, 0, W, W);
    const bh = 16, bw = 40;
    for (let r = 0; r < W / bh; r++) for (let s = -1; s < W / bw + 1; s++) {
      x.fillStyle = rgba(90 + R() * 40, 40 + R() * 15, 30 + R() * 10, 1);
      x.fillRect(s * bw + (r % 2) * 20 + 2, r * bh + 2, bw - 4, bh - 4);
    }
    blotches(x, W, W, R, 20, [10, 10, 8], 10, 40, 0.5);
    return toTex(c, 1, 1);
  });

  T.bark = () => memo('bark', () => {
    const W = 64, H = 256, c = cnv(W, H), x = c.getContext('2d'), R = U.rng(94);
    x.fillStyle = '#2a1f17'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {
      x.strokeStyle = rgba(15 + R() * 30, 10 + R() * 20, 8, 0.8);
      x.lineWidth = 1 + R() * 3;
      const px = R() * W; x.beginPath(); x.moveTo(px, 0); x.lineTo(px + (R() - 0.5) * 10, H); x.stroke();
    }
    return toTex(c, 1, 1);
  });

  T.vanBody = () => memo('vanBody', () => {
    const W = 512, H = 256, c = cnv(W, H), x = c.getContext('2d'), R = U.rng(95);
    x.fillStyle = '#c9c7bd'; x.fillRect(0, 0, W, H);
    const g = x.createLinearGradient(0, H, 0, H * 0.4);
    g.addColorStop(0, 'rgba(60,48,32,0.85)'); g.addColorStop(1, 'rgba(60,48,32,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    blotches(x, W, H, R, 26, [110, 60, 25], 3, 14, 0.7); // rust spots
    blotches(x, W, H, R, 20, [80, 75, 60], 15, 60, 0.3);
    streaks(x, W, H, R, 10, [100, 70, 40], 0.35, true);
    speckle(x, W, H, R, 2500, false, 0.18);
    return toTex(c, 1, 1);
  });

  T.metal = () => memo('metal', () => {
    const W = 128, c = cnv(W, W), x = c.getContext('2d'), R = U.rng(96);
    x.fillStyle = '#4a4c4e'; x.fillRect(0, 0, W, W);
    for (let i = 0; i < W; i += 8) { x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, i, W, 2); }
    blotches(x, W, W, R, 15, [90, 55, 30], 4, 20, 0.5);
    speckle(x, W, W, R, 1500, false, 0.3);
    return toTex(c, 1, 1);
  });

  T.burlap = () => memo('burlap', () => {
    const W = 128, c = cnv(W, W), x = c.getContext('2d'), R = U.rng(97);
    x.fillStyle = '#6b5233'; x.fillRect(0, 0, W, W);
    for (let i = 0; i < W; i += 4) {
      x.fillStyle = rgba(130 + R() * 40, 100 + R() * 30, 60, 0.55); x.fillRect(i, 0, 2, W);
      x.fillStyle = rgba(120 + R() * 40, 90 + R() * 30, 55, 0.55); x.fillRect(0, i, W, 2);
    }
    blotches(x, W, W, R, 10, [40, 30, 18], 6, 25, 0.5);
    return toTex(c, 2, 2);
  });

  T.cloth = (hex, seed) => memo('cloth' + hex + seed, () => {
    const W = 64, c = cnv(W, W), x = c.getContext('2d'), R = U.rng(seed || 5);
    x.fillStyle = hex; x.fillRect(0, 0, W, W);
    speckle(x, W, W, R, 600, false, 0.15);
    speckle(x, W, W, R, 300, true, 0.06);
    blotches(x, W, W, R, 4, [40, 30, 20], 5, 18, 0.3);
    return toTex(c, 1, 1);
  });

  // Dirty undershirt with an old stain on the side
  T.tank = () => memo('tank', () => {
    const W = 128, c = cnv(W, W), x = c.getContext('2d'), R = U.rng(98);
    x.fillStyle = '#bdb6a5'; x.fillRect(0, 0, W, W);
    blotches(x, W, W, R, 14, [110, 95, 70], 8, 30, 0.45);
    blotches(x, W, W, R, 3, [95, 25, 18], 6, 18, 0.55);
    speckle(x, W, W, R, 800, false, 0.15);
    return toTex(c, 1, 1);
  });

  T.apron = () => memo('apron', () => {
    const W = 128, H = 256, c = cnv(W, H), x = c.getContext('2d'), R = U.rng(99);
    x.fillStyle = '#b9b29c'; x.fillRect(0, 0, W, H);
    blotches(x, W, H, R, 16, [100, 85, 55], 10, 40, 0.5);
    blotches(x, W, H, R, 10, [85, 22, 15], 5, 22, 0.55);
    streaks(x, W, H, R, 5, [80, 25, 15], 0.4, false);
    return toTex(c, 1, 1);
  });

  // Ice-chest label
  T.organLabel = () => memo('organLabel', () => {
    const W = 512, H = 256, c = cnv(W, H), x = c.getContext('2d'), R = U.rng(100);
    x.fillStyle = '#e8e4d8'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#a3161b'; x.fillRect(0, 0, W, 70);
    x.fillStyle = '#fff'; x.font = 'bold 44px Arial, sans-serif'; x.textAlign = 'center';
    x.fillText('HUMAN ORGAN', W / 2, 52);
    x.fillStyle = '#a3161b'; x.font = 'bold 40px Arial, sans-serif';
    x.fillText('FOR TRANSPLANT', W / 2, 130);
    x.font = '24px Arial, sans-serif'; x.fillStyle = '#333';
    x.fillText('HANDLE WITH CARE  •  KEEP UPRIGHT', W / 2, 180);
    x.fillText('DONOR #  0 1 7', W / 2, 220);
    blotches(x, W, H, R, 10, [120, 100, 70], 10, 50, 0.4);
    blotches(x, W, H, R, 3, [100, 20, 15], 6, 20, 0.5);
    return toTex(c, 1, 1);
  });

  T.sign = (lines, seed) => memo('sign' + lines.join('|'), () => {
    const W = 256, H = 128, c = cnv(W, H), x = c.getContext('2d'), R = U.rng(seed || 7);
    x.fillStyle = '#5b4a33'; x.fillRect(0, 0, W, H);
    blotches(x, W, H, R, 10, [30, 22, 14], 10, 40, 0.5);
    x.fillStyle = 'rgba(205,195,170,0.85)'; x.font = 'bold 30px "Courier New", monospace'; x.textAlign = 'center';
    lines.forEach((l, i) => x.fillText(l, W / 2, 50 + i * 38));
    return toTex(c, 1, 1);
  });

  T.curtain = () => memo('curtain', () => {
    const W = 128, H = 256, c = cnv(W, H), x = c.getContext('2d'), R = U.rng(101);
    x.fillStyle = 'rgba(185,190,175,0.85)'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < W; i += 10) { x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(i, 0, 4, H); }
    const g = x.createLinearGradient(0, H, 0, H * 0.4);
    g.addColorStop(0, 'rgba(70,60,20,0.8)'); g.addColorStop(1, 'rgba(70,60,20,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    blotches(x, W, H, R, 12, [40, 45, 25], 4, 20, 0.6);
    blotches(x, W, H, R, 4, [90, 25, 18], 5, 18, 0.5);
    return toTex(c, 1, 1);
  });

  T.mirror = () => memo('mirror', () => {
    const W = 256, H = 320, c = cnv(W, H), x = c.getContext('2d'), R = U.rng(102);
    const g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#3a3f42'); g.addColorStop(0.5, '#1b1e20'); g.addColorStop(1, '#2c3033');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    blotches(x, W, H, R, 30, [70, 60, 40], 10, 50, 0.45); // silvering gone
    for (let i = 0; i < 14; i++) { // crack star from impact point
      x.strokeStyle = 'rgba(220,225,225,0.55)'; x.lineWidth = 1;
      x.beginPath(); x.moveTo(W * 0.62, H * 0.4);
      const a = (i / 14) * 6.28 + R() * 0.3; let px = W * 0.62, py = H * 0.4;
      for (let k = 0; k < 8; k++) { px += Math.cos(a + (R() - 0.5) * 0.4) * 18; py += Math.sin(a + (R() - 0.5) * 0.4) * 18; x.lineTo(px, py); }
      x.stroke();
    }
    x.font = 'bold 30px "Courier New", monospace'; x.fillStyle = 'rgba(120,20,15,0.55)';
    x.save(); x.translate(W * 0.18, H * 0.82); x.rotate(-0.08); x.fillText('DON’T PULL IT', 0, 0); x.restore();
    return toTex(c, 1, 1);
  });

  // ---- light/glow helpers ----
  T.glow = () => memo('glow', () => {
    const W = 128, c = cnv(W, W), x = c.getContext('2d');
    const g = x.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, W);
    const t = new THREE.CanvasTexture(c);
    return t;
  });
  T.beam = () => memo('beam', () => {
    const W = 4, H = 128, c = cnv(W, H), x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(255,255,255,0.0)'); g.addColorStop(0.08, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    return new THREE.CanvasTexture(c);
  });
  T.mist = () => memo('mist', () => {
    const W = 128, c = cnv(W, W), x = c.getContext('2d'), R = U.rng(103);
    for (let i = 0; i < 14; i++) {
      const px = 30 + R() * 68, py = 30 + R() * 68, r = 20 + R() * 30;
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, W, W);
    }
    return new THREE.CanvasTexture(c);
  });
  T.window = (lit) => memo('window' + lit, () => {
    const W = 128, H = 160, c = cnv(W, H), x = c.getContext('2d'), R = U.rng(lit ? 104 : 105);
    if (lit) {
      const g = x.createRadialGradient(W / 2, H * 0.6, 5, W / 2, H * 0.6, W);
      g.addColorStop(0, '#ffcf86'); g.addColorStop(0.6, '#c47a32'); g.addColorStop(1, '#3a1d0a');
      x.fillStyle = g;
    } else x.fillStyle = '#0c0f12';
    x.fillRect(0, 0, W, H);
    if (lit) { x.fillStyle = 'rgba(40,20,10,0.6)'; x.fillRect(W * 0.1, 0, W * 0.25, H); } // curtain
    x.fillStyle = 'rgba(20,16,12,1)'; x.fillRect(W / 2 - 3, 0, 6, H); x.fillRect(0, H / 2 - 3, W, 6);
    if (!lit) for (let i = 0; i < 3; i++) crack(x, R, R() * W, R() * H, 8, 'rgba(160,170,180,0.5)');
    return new THREE.CanvasTexture(c);
  });

  // Fullscreen burlap for the "bag over your head" effect: thick wobbly threads
  // with small see-through gaps between them.
  T.bagOverlay = function () {
    const W = 512, c = cnv(W, W), x = c.getContext('2d'), R = U.rng(106);
    const P = 16;
    x.lineCap = 'round';
    const thread = (vertical) => {
      for (let i = 0; i < W / P + 1; i++) {
        const base = i * P + (R() - 0.5) * 3;
        const w = 9 + R() * 5;
        const shade = 0.75 + R() * 0.35;
        x.strokeStyle = rgba(84 * shade, 62 * shade, 36 * shade, 0.97);
        x.lineWidth = w;
        x.beginPath();
        for (let k = 0; k <= W; k += 16) {
          const off = Math.sin(k * 0.05 + i) * 1.6 + (R() - 0.5) * 1.4;
          if (vertical) { if (k === 0) x.moveTo(base + off, -4); else x.lineTo(base + off, k); } else if (k === 0) x.moveTo(-4, base + off); else x.lineTo(k, base + off);
        }
        x.stroke();
        // highlight along the thread
        x.strokeStyle = rgba(160 * shade, 125 * shade, 80 * shade, 0.35);
        x.lineWidth = w * 0.35;
        x.stroke();
      }
    };
    thread(true);
    thread(false);
    // over/under weave: darken alternate crossings
    for (let i = 0; i < W / P; i++) for (let j = 0; j < W / P; j++) {
      if ((i + j) % 2) { x.fillStyle = 'rgba(30,20,10,0.25)'; x.fillRect(i * P + 2, j * P - 5, P - 4, 10); }
    }
    // loose fibres
    x.lineWidth = 1;
    for (let i = 0; i < 700; i++) {
      x.strokeStyle = rgba(150 + R() * 50, 120 + R() * 40, 70, 0.35);
      const px = R() * W, py = R() * W, a = R() * 6.28, l = 4 + R() * 14;
      x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a + 1) * l, py + Math.sin(a + 1) * l, px + Math.cos(a) * l * 1.6, py + Math.sin(a) * l * 1.6); x.stroke();
    }
    return c.toDataURL();
  };

  T.grainFrames = function (n) {
    const out = [];
    for (let f = 0; f < n; f++) {
      const W = 160, c = cnv(W, W), x = c.getContext('2d');
      const img = x.createImageData(W, W);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.random() * 255;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
      }
      x.putImageData(img, 0, 0);
      out.push(c.toDataURL());
    }
    return out;
  };

  G.Tex = T;
})(window.Game);
