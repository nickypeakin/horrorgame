// Grid inventory: every item covers w x h squares, so bigger things take more room.
// Drag items to move them, press R (or right-click) to turn them sideways.
// The IV stand is not in here: it's chained to you and lives in your left hand.
(function (G) {
  const U = G.U;
  const COLS = 8, ROWS = 5;

  // ---- item art (drawn once on canvases) ----
  function art(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w * 96; c.height = h * 96;
    draw(c.getContext('2d'), c.width, c.height);
    return c.toDataURL();
  }
  function metal(x, x0, y0, x1, y1) {
    const g = x.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#5d6266'); g.addColorStop(0.35, '#d9dde0'); g.addColorStop(0.55, '#8d9297'); g.addColorStop(1, '#3e4246');
    return g;
  }
  const DEFS = {
    fork: {
      name: 'Bent Fork', w: 1, h: 2,
      desc: 'An old dinner fork with rusty, bent tines. The metal is thin but stiff.',
      art: () => art(1, 2, (x, W, H) => {
        x.translate(W / 2, H / 2); x.rotate(0.12); x.translate(-W / 2, -H / 2);
        x.fillStyle = metal(x, W * 0.35, 0, W * 0.65, 0);
        x.beginPath(); x.roundRect ? x.roundRect(W * 0.4, H * 0.42, W * 0.2, H * 0.5, 12) : x.rect(W * 0.4, H * 0.42, W * 0.2, H * 0.5); x.fill();
        x.beginPath(); x.moveTo(W * 0.3, H * 0.26); x.lineTo(W * 0.7, H * 0.26); x.lineTo(W * 0.6, H * 0.44); x.lineTo(W * 0.4, H * 0.44); x.closePath(); x.fill();
        [0.32, 0.44, 0.56, 0.68].forEach((p, i) => {
          x.fillStyle = metal(x, W * (p - 0.03), 0, W * (p + 0.03), 0);
          x.save(); x.translate(W * p, H * 0.27); x.rotate(i === 1 ? -0.35 : i === 3 ? 0.25 : 0.05);
          x.fillRect(-W * 0.025, -H * 0.2, W * 0.05, H * 0.2); x.restore();
        });
        x.fillStyle = 'rgba(120,60,25,0.55)';
        [[0.47, 0.7, 9], [0.52, 0.82, 6], [0.45, 0.33, 7]].forEach(([px, py, r]) => { x.beginPath(); x.arc(W * px, H * py, r, 0, 6.3); x.fill(); });
      }),
    },
    scrap: {
      name: 'Scrap Metal', w: 2, h: 1,
      desc: 'A thin strip of metal snapped off the old radiator. One edge is sharp.',
      art: () => art(2, 1, (x, W, H) => {
        x.translate(W / 2, H / 2); x.rotate(-0.08); x.translate(-W / 2, -H / 2);
        x.fillStyle = metal(x, 0, H * 0.35, 0, H * 0.65);
        x.beginPath(); x.moveTo(W * 0.08, H * 0.42);
        [[0.3, 0.38], [0.52, 0.41], [0.74, 0.36], [0.9, 0.4], [0.95, 0.47], [0.9, 0.55], [0.88, 0.62], [0.6, 0.6], [0.35, 0.64], [0.12, 0.6], [0.06, 0.52]].forEach(([px, py]) => x.lineTo(W * px, H * py));
        x.closePath(); x.fill();
        x.fillStyle = 'rgba(130,62,22,0.6)';
        for (let i = 0; i < 14; i++) { x.beginPath(); x.arc(W * (0.1 + Math.random() * 0.8), H * (0.42 + Math.random() * 0.18), 3 + Math.random() * 7, 0, 6.3); x.fill(); }
        x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 2;
        x.beginPath(); x.moveTo(W * 0.12, H * 0.43); x.lineTo(W * 0.88, H * 0.39); x.stroke();
      }),
    },
  };
  function glass(x, x0, x1) {
    const g = x.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, 'rgba(120,170,200,0.55)'); g.addColorStop(0.4, 'rgba(220,240,250,0.85)'); g.addColorStop(1, 'rgba(90,140,170,0.55)');
    return g;
  }
  Object.assign(DEFS, {
    water: {
      name: 'Mineral Water', w: 1, h: 2, use: 'Drink', desc: 'A sealed bottle of mineral water. Drinking it gets your breath back so you can hurry for longer.',
      art: () => art(1, 2, (x, W, H) => {
        x.fillStyle = glass(x, W * 0.3, W * 0.7);
        x.beginPath(); x.moveTo(W * 0.42, H * 0.1); x.lineTo(W * 0.58, H * 0.1); x.lineTo(W * 0.6, H * 0.2); x.quadraticCurveTo(W * 0.72, H * 0.26, W * 0.72, H * 0.34);
        x.lineTo(W * 0.72, H * 0.9); x.quadraticCurveTo(W * 0.72, H * 0.94, W * 0.66, H * 0.94); x.lineTo(W * 0.34, H * 0.94); x.quadraticCurveTo(W * 0.28, H * 0.94, W * 0.28, H * 0.9);
        x.lineTo(W * 0.28, H * 0.34); x.quadraticCurveTo(W * 0.28, H * 0.26, W * 0.4, H * 0.2); x.closePath(); x.fill();
        x.fillStyle = '#2a6ad0'; x.fillRect(W * 0.41, H * 0.06, W * 0.18, H * 0.05);
        x.fillStyle = '#e8f0f4'; x.fillRect(W * 0.28, H * 0.48, W * 0.44, H * 0.16);
        x.fillStyle = '#2a6ad0'; x.font = 'bold ' + Math.round(W * 0.12) + 'px Arial'; x.textAlign = 'center'; x.fillText('SPRING', W / 2, H * 0.58);
      }),
    },
    lockpick: {
      name: 'Lockpick', w: 1, h: 1, desc: 'A thin bent pick and a tension wrench. Good for one lock before it snaps.',
      art: () => art(1, 1, (x, W, H) => {
        x.strokeStyle = '#c8ced4'; x.lineWidth = 5; x.lineCap = 'round';
        x.beginPath(); x.moveTo(W * 0.2, H * 0.75); x.lineTo(W * 0.75, H * 0.22); x.lineTo(W * 0.8, H * 0.3); x.stroke();
        x.beginPath(); x.moveTo(W * 0.25, H * 0.85); x.lineTo(W * 0.7, H * 0.5); x.lineTo(W * 0.66, H * 0.42); x.stroke();
        x.fillStyle = '#4a3220'; x.fillRect(W * 0.12, H * 0.7, W * 0.16, H * 0.12);
      }),
    },
    fuse: {
      name: 'Fuse', w: 1, h: 1, desc: 'A heavy old ceramic fuse. The fuse box in the electrical room needs four of these.',
      art: () => art(1, 1, (x, W, H) => {
        x.fillStyle = '#d8d0b8'; x.fillRect(W * 0.28, H * 0.3, W * 0.44, H * 0.4);
        x.fillStyle = '#c8a050'; x.fillRect(W * 0.16, H * 0.33, W * 0.12, H * 0.34); x.fillRect(W * 0.72, H * 0.33, W * 0.12, H * 0.34);
        x.fillStyle = '#8a1010'; x.fillRect(W * 0.4, H * 0.45, W * 0.2, H * 0.1);
        x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(W * 0.28, H * 0.62, W * 0.44, H * 0.08);
      }),
    },
    key: {
      name: 'Back Rooms Key', w: 1, h: 1, desc: 'A brass key with a red tag. Someone wrote "BACK ROOMS - KEEP LOCKED" on it in shaky handwriting.',
      art: () => art(1, 1, (x, W, H) => {
        x.strokeStyle = '#c89a40'; x.lineWidth = 7;
        x.beginPath(); x.arc(W * 0.3, H * 0.5, W * 0.13, 0, 6.3); x.stroke();
        x.fillStyle = '#c89a40'; x.fillRect(W * 0.42, H * 0.47, W * 0.42, H * 0.07);
        x.fillRect(W * 0.7, H * 0.52, W * 0.06, H * 0.13); x.fillRect(W * 0.6, H * 0.52, W * 0.05, H * 0.1);
        x.fillStyle = '#b02020'; x.fillRect(W * 0.12, H * 0.66, W * 0.2, H * 0.14);
      }),
    },
    garageKey: {
      name: 'Garage Key', w: 1, h: 1, desc: 'A heavy steel key on a yellow plastic tag that says GARAGE. It smells of motor oil.',
      art: () => art(1, 1, (x, W, H) => {
        x.strokeStyle = '#a8acb0'; x.lineWidth = 8;
        x.beginPath(); x.arc(W * 0.32, H * 0.5, W * 0.14, 0, 6.3); x.stroke();
        x.fillStyle = '#a8acb0'; x.fillRect(W * 0.45, H * 0.46, W * 0.4, H * 0.08);
        x.fillRect(W * 0.66, H * 0.53, W * 0.07, H * 0.14); x.fillRect(W * 0.76, H * 0.53, W * 0.06, H * 0.1);
        x.fillStyle = '#d8b020'; x.beginPath(); x.moveTo(W * 0.08, H * 0.68); x.lineTo(W * 0.38, H * 0.68); x.lineTo(W * 0.32, H * 0.86); x.lineTo(W * 0.08, H * 0.86); x.fill();
        x.fillStyle = '#222'; x.font = 'bold ' + Math.round(H * 0.1) + 'px sans-serif'; x.fillText('GAR', W * 0.1, H * 0.81);
      }),
    },
    map: {
      name: 'House Map', w: 1, h: 1, use: 'Look at it',
      desc: 'A hand-drawn map of the house in pencil, folded into quarters. Someone marked the rooms. Press M to look at it any time.',
      art: () => art(1, 1, (x, W, H) => {
        x.fillStyle = '#d8ceb0'; x.fillRect(W * 0.14, H * 0.18, W * 0.72, H * 0.64);
        x.strokeStyle = '#6a5a40'; x.lineWidth = 2;
        x.strokeRect(W * 0.22, H * 0.26, W * 0.24, H * 0.22); x.strokeRect(W * 0.5, H * 0.26, W * 0.28, H * 0.4); x.strokeRect(W * 0.22, H * 0.52, W * 0.24, H * 0.22);
        x.strokeStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.moveTo(W * 0.5, H * 0.18); x.lineTo(W * 0.5, H * 0.82); x.moveTo(W * 0.14, H * 0.5); x.lineTo(W * 0.86, H * 0.5); x.stroke();
        x.fillStyle = '#9a1a14'; x.beginPath(); x.arc(W * 0.64, H * 0.58, 5, 0, 6.3); x.fill();
      }),
    },
    flashlight: {
      name: 'Flashlight', w: 2, h: 1,
      desc: 'A heavy old metal flashlight. Press L to switch it on or off. It lights up dark rooms, but he can see the light from further away.',
      art: () => art(2, 1, (x, W, H) => {
        x.fillStyle = metal(x, 0, H * 0.35, 0, H * 0.65);
        x.fillRect(W * 0.18, H * 0.38, W * 0.5, H * 0.24);
        x.beginPath(); x.moveTo(W * 0.68, H * 0.38); x.lineTo(W * 0.8, H * 0.28); x.lineTo(W * 0.8, H * 0.72); x.lineTo(W * 0.68, H * 0.62); x.closePath(); x.fill();
        x.fillStyle = '#fff2c8'; x.fillRect(W * 0.8, H * 0.29, W * 0.02, H * 0.42);
        x.fillStyle = '#1c1c1c'; for (let i = 0; i < 5; i++) x.fillRect(W * (0.22 + i * 0.06), H * 0.38, W * 0.015, H * 0.24);
        x.fillStyle = '#8a1a14'; x.fillRect(W * 0.52, H * 0.33, W * 0.05, H * 0.06);
      }),
    },
    battery: {
      name: 'Battery', w: 1, h: 1, use: 'Put in flashlight',
      desc: 'A fat D-cell battery. It should keep the flashlight going for a few more minutes.',
      art: () => art(1, 1, (x, W, H) => {
        x.fillStyle = '#c89a2a'; x.fillRect(W * 0.34, H * 0.22, W * 0.32, H * 0.2);
        x.fillStyle = '#1c1c1c'; x.fillRect(W * 0.34, H * 0.42, W * 0.32, H * 0.38);
        x.fillStyle = metal(x, W * 0.42, 0, W * 0.58, 0); x.fillRect(W * 0.44, H * 0.16, W * 0.12, H * 0.07);
        x.fillStyle = '#e8e0c8'; x.font = 'bold ' + Math.round(W * 0.16) + 'px Arial'; x.textAlign = 'center'; x.fillText('D', W / 2, H * 0.68);
      }),
    },
    teddy: {
      name: 'Teddy Bear', w: 2, h: 2, desc: 'A child’s teddy bear with one eye missing. Its fur is stiff with something dark. It takes up a lot of room.',
      art: () => art(2, 2, (x, W, H) => {
        const fur = '#8a5e3a';
        const c = (cx, cy, r, col) => { x.fillStyle = col || fur; x.beginPath(); x.arc(W * cx, H * cy, W * r, 0, 6.3); x.fill(); };
        c(0.33, 0.22, 0.08); c(0.67, 0.22, 0.08); c(0.5, 0.33, 0.17); c(0.5, 0.66, 0.22);
        c(0.27, 0.6, 0.08); c(0.73, 0.6, 0.08); c(0.36, 0.88, 0.09); c(0.64, 0.88, 0.09);
        c(0.5, 0.39, 0.07, '#c8a888'); c(0.43, 0.29, 0.022, '#111'); c(0.57, 0.29, 0.02, '#5a3a20');
        x.fillStyle = 'rgba(70,20,14,0.5)'; x.beginPath(); x.ellipse(W * 0.58, H * 0.7, W * 0.1, H * 0.06, 0.4, 0, 6.3); x.fill();
      }),
    },
    watch: {
      name: 'Pocket Watch', w: 1, h: 1, desc: 'A gold pocket watch, stopped at 3:12. The inside of the lid says "To Mother, love Herbert."',
      art: () => art(1, 1, (x, W, H) => {
        x.fillStyle = '#c8a040'; x.beginPath(); x.arc(W * 0.5, H * 0.55, W * 0.3, 0, 6.3); x.fill();
        x.fillStyle = '#efe6cc'; x.beginPath(); x.arc(W * 0.5, H * 0.55, W * 0.24, 0, 6.3); x.fill();
        x.strokeStyle = '#222'; x.lineWidth = 3; x.beginPath(); x.moveTo(W * 0.5, H * 0.55); x.lineTo(W * 0.62, H * 0.62); x.moveTo(W * 0.5, H * 0.55); x.lineTo(W * 0.5, H * 0.4); x.stroke();
        x.strokeStyle = '#c8a040'; x.lineWidth = 4; x.beginPath(); x.arc(W * 0.5, H * 0.18, W * 0.07, 0, 6.3); x.stroke();
      }),
    },
    cassette: {
      name: 'Cassette Tape', w: 2, h: 1, desc: 'A tape labelled "DONOR #016 — DO NOT ERASE". There’s nothing here to play it on.',
      art: () => art(2, 1, (x, W, H) => {
        x.fillStyle = '#1c1c1c'; x.fillRect(W * 0.1, H * 0.2, W * 0.8, H * 0.6);
        x.fillStyle = '#d8d0b8'; x.fillRect(W * 0.18, H * 0.27, W * 0.64, H * 0.2);
        x.fillStyle = '#8a1010'; x.font = 'bold ' + Math.round(H * 0.12) + 'px Arial'; x.textAlign = 'center'; x.fillText('DONOR #016', W / 2, H * 0.41);
        x.fillStyle = '#5a5a5a'; [0.35, 0.65].forEach((p) => { x.beginPath(); x.arc(W * p, H * 0.6, H * 0.09, 0, 6.3); x.fill(); });
      }),
    },
    bandage: {
      name: 'Bandage', w: 1, h: 1, use: 'Use', desc: 'A clean roll of bandage. You could re-wrap the stitches on your side.',
      art: () => art(1, 1, (x, W, H) => {
        x.fillStyle = '#e8e4d8'; x.fillRect(W * 0.25, H * 0.3, W * 0.5, H * 0.4);
        x.fillStyle = '#c8c4b8'; x.beginPath(); x.ellipse(W * 0.25, H * 0.5, W * 0.08, H * 0.2, 0, 0, 6.3); x.fill();
        x.fillStyle = '#aaa59a'; x.beginPath(); x.ellipse(W * 0.25, H * 0.5, W * 0.03, H * 0.08, 0, 0, 6.3); x.fill();
      }),
    },
  });
  DEFS.fork.combine = 'scrap'; DEFS.scrap.combine = 'fork';
  const RECIPES = [['fork', 'scrap', 'lockpick', 'You bend the fork’s tines and file the scrap into a tension wrench. A lockpick!']];
  const IV_ART = art(1, 1, (x, W, H) => {
    x.fillStyle = metal(x, W * 0.47, 0, W * 0.53, 0);
    x.fillRect(W * 0.48, H * 0.08, W * 0.04, H * 0.8);
    x.fillRect(W * 0.3, H * 0.08, W * 0.4, H * 0.03);
    x.fillRect(W * 0.25, H * 0.88, W * 0.5, H * 0.03);
    x.fillStyle = 'rgba(200,215,225,0.5)'; x.fillRect(W * 0.58, H * 0.12, W * 0.18, H * 0.26);
    x.fillStyle = '#8a0f12'; x.fillRect(W * 0.6, H * 0.18, W * 0.14, H * 0.18);
    x.strokeStyle = '#9a3a38'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(W * 0.67, H * 0.38); x.quadraticCurveTo(W * 0.85, H * 0.7, W * 0.6, H * 0.95); x.stroke();
  });

  // ---- data ----
  const Inv = {
    cols: COLS, rows: ROWS, items: [], DEFS,
    reset() { Inv.items = []; },
    size(it) { return it.rot ? [it.h, it.w] : [it.w, it.h]; },
    fits(x, y, w, h, ignore) {
      if (x < 0 || y < 0 || x + w > COLS || y + h > ROWS) return false;
      return !Inv.items.some((o) => {
        if (o === ignore) return false;
        const [ow, oh] = Inv.size(o);
        return x < o.x + ow && x + w > o.x && y < o.y + oh && y + h > o.y;
      });
    },
    // put an item in the first free space (tries it upright, then sideways)
    add(id) {
      const d = DEFS[id];
      for (const rot of [false, true]) {
        const w = rot ? d.h : d.w, h = rot ? d.w : d.h;
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
          if (Inv.fits(x, y, w, h)) {
            const it = { id, name: d.name, desc: d.desc, w: d.w, h: d.h, x, y, rot };
            Inv.items.push(it);
            return it;
          }
        }
      }
      return null;
    },
    has(id) { return Inv.items.some((i) => i.id === id); },
    count(id) { return Inv.items.filter((i) => i.id === id).length; },
    remove(it) { Inv.items = Inv.items.filter((i) => i !== it); },
    removeOne(id) { const it = Inv.items.find((i) => i.id === id); if (it) Inv.remove(it); return !!it; },
    combine(a, b) {
      const r = RECIPES.find((rc) => (rc[0] === a.id && rc[1] === b.id) || (rc[0] === b.id && rc[1] === a.id));
      if (!r) return null;
      Inv.remove(a); Inv.remove(b);
      Inv.add(r[2]);
      return r[3];
    },
  };

  // ---- screen ----
  const $ = (id) => document.getElementById(id);
  const UI = { selected: null, drag: null, open: false, t: 0 };
  let grid, cellPx = 72, ecg, ecgX = 0, ecgPhase = 0, ecgLast = 35;

  UI.init = function () {
    grid = $('inv-grid');
    for (let i = 0; i < COLS * ROWS; i++) {
      const c = document.createElement('div');
      c.className = 'inv-cell';
      grid.appendChild(c);
    }
    $('inv-iv-icon').src = IV_ART;
    ecg = $('inv-ecg').getContext('2d');
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    grid.addEventListener('contextmenu', (e) => { e.preventDefault(); UI.rotate(); });
    Object.keys(DEFS).forEach((k) => { DEFS[k].img = DEFS[k].art(); });
  };

  function measure() {
    const r = grid.getBoundingClientRect();
    cellPx = r.width / COLS;
    return r;
  }

  UI.render = function () {
    grid.querySelectorAll('.inv-item, .inv-drop').forEach((n) => n.remove());
    measure();
    Inv.items.forEach((it) => {
      const [w, h] = Inv.size(it);
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'inv-item' + (UI.selected === it ? ' sel' : '');
      el.style.left = (it.x / COLS * 100) + '%';
      el.style.top = (it.y / ROWS * 100) + '%';
      el.style.width = (w / COLS * 100) + '%';
      el.style.height = (h / ROWS * 100) + '%';
      el.setAttribute('aria-label', it.name);
      const img = document.createElement('img');
      img.src = DEFS[it.id].img; img.alt = '';
      img.draggable = false;
      if (it.rot) {
        img.className = 'rot';
        img.style.width = (h / w * 100) + '%';
        img.style.height = (w / h * 100) + '%';
      }
      el.appendChild(img);
      const tag = document.createElement('span');
      tag.className = 'inv-tag';
      tag.textContent = it.name;
      el.appendChild(tag);
      el.addEventListener('pointerdown', (e) => {
        if (UI.combining && UI.combining !== it) { e.preventDefault(); finishCombine(it); return; }
        startDrag(e, it, el);
      });
      el.addEventListener('focus', () => select(it));
      grid.appendChild(el);
      it.el = el;
    });
    const sel = UI.selected;
    const acts = $('inv-actions');
    acts.innerHTML = '';
    if (UI.combining) {
      acts.innerHTML = '<p class="inv-hint">Click another item to combine it with the ' + UI.combining.name + '.</p>';
      const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'ghost'; cancel.textContent = 'Cancel';
      cancel.addEventListener('click', () => { UI.combining = null; UI.render(); });
      acts.appendChild(cancel);
    } else if (sel) {
      const def = DEFS[sel.id];
      if (def.use) addBtn(acts, def.use, () => { if (UI.onUse && UI.onUse(sel)) { UI.selected = null; UI.render(); } });
      if (def.combine) addBtn(acts, 'Combine', () => { UI.combining = sel; UI.render(); });
    }
    $('inv-name').textContent = sel ? sel.name : (Inv.items.length ? 'Pick an item' : 'Empty pockets');
    $('inv-desc').textContent = sel ? sel.desc : (Inv.items.length ? 'Click an item to look at it. Drag it to move it.' : 'They took everything you had. Look around for anything useful.');
    $('inv-count').textContent = usedCells() + ' / ' + (COLS * ROWS) + ' spaces used';
    const nl = $('inv-notes');
    nl.innerHTML = '';
    (UI.notes || []).forEach((n) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = n.title;
      b.addEventListener('click', () => { G.Audio.uiClick(); if (UI.onRead) UI.onRead(n); });
      nl.appendChild(b);
    });
    if (!nl.children.length) nl.innerHTML = '<span class="none">None yet</span>';
  };
  function addBtn(parent, text, fn) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ghost strong'; b.textContent = text;
    b.addEventListener('click', () => { G.Audio.uiClick(); fn(); });
    parent.appendChild(b);
  }
  function finishCombine(other) {
    const a = UI.combining;
    UI.combining = null;
    const msg = Inv.combine(a, other);
    if (msg) { G.Audio.clank(0.12); G.FX.message(msg, 4); UI.selected = Inv.items[Inv.items.length - 1]; } else G.FX.message('Those don’t go together.', 2.5);
    UI.render();
  }
  function usedCells() { return Inv.items.reduce((n, i) => n + i.w * i.h, 0); }

  function select(it) {
    if (UI.selected === it) return;
    UI.selected = it;
    UI.render();
    if (it && it.el) it.el.focus({ preventScroll: true });
  }

  function startDrag(e, it, el) {
    if (e.button !== 0) return;
    e.preventDefault();
    const r = measure();
    const er = el.getBoundingClientRect();
    UI.selected = it;
    UI.drag = { it, el, rot: it.rot, gx: e.clientX - er.left, gy: e.clientY - er.top, moved: false, sx: e.clientX, sy: e.clientY, grid: r, cx: it.x, cy: it.y };
    el.classList.add('dragging');
    G.Audio.uiClick();
  }
  function dropTarget(d, px, py) {
    const [w, h] = d.rot ? [d.it.h, d.it.w] : [d.it.w, d.it.h];
    const cx = Math.round((px - d.gx - d.grid.left) / cellPx);
    const cy = Math.round((py - d.gy - d.grid.top) / cellPx);
    return { cx, cy, w, h, ok: Inv.fits(cx, cy, w, h, d.it) };
  }
  function onMove(e) {
    const d = UI.drag;
    if (!d) return;
    if (Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy) > 4) d.moved = true;
    if (!d.moved) return;
    d.lx = e.clientX; d.ly = e.clientY;
    paintDrag(d);
  }
  function paintDrag(d) {
    const [w, h] = d.rot ? [d.it.h, d.it.w] : [d.it.w, d.it.h];
    d.el.style.left = (d.lx - d.gx - d.grid.left) + 'px';
    d.el.style.top = (d.ly - d.gy - d.grid.top) + 'px';
    d.el.style.width = (w * cellPx) + 'px';
    d.el.style.height = (h * cellPx) + 'px';
    const img = d.el.querySelector('img');
    img.className = d.rot ? 'rot' : '';
    img.style.width = d.rot ? (h / w * 100) + '%' : '';
    img.style.height = d.rot ? (w / h * 100) + '%' : '';
    const t = dropTarget(d, d.lx, d.ly);
    let prev = grid.querySelector('.inv-drop');
    if (!prev) { prev = document.createElement('div'); grid.insertBefore(prev, grid.firstChild); }
    prev.className = 'inv-drop ' + (t.ok ? 'ok' : 'bad');
    prev.style.left = (U.clamp(t.cx, 0, COLS - t.w) / COLS * 100) + '%';
    prev.style.top = (U.clamp(t.cy, 0, ROWS - t.h) / ROWS * 100) + '%';
    prev.style.width = (t.w / COLS * 100) + '%';
    prev.style.height = (t.h / ROWS * 100) + '%';
  }
  function onUp(e) {
    const d = UI.drag;
    if (!d) return;
    UI.drag = null;
    if (d.moved) {
      const t = dropTarget(d, e.clientX, e.clientY);
      if (t.ok) { d.it.x = t.cx; d.it.y = t.cy; d.it.rot = d.rot; G.Audio.thud(0.15); } else G.Audio.tone({ freq: 160, type: 'square', vol: 0.04, decay: 0.05 });
    }
    UI.render();
  }

  // R / right-click: turn the item you're dragging (or the selected one) sideways
  UI.rotate = function () {
    const d = UI.drag;
    if (d) {
      d.rot = !d.rot;
      if (d.moved) paintDrag(d);
      G.Audio.uiClick();
      return;
    }
    const it = UI.selected;
    if (!it) return;
    const w = it.rot ? it.w : it.h, h = it.rot ? it.h : it.w;
    if (Inv.fits(it.x, it.y, w, h, it)) { it.rot = !it.rot; G.Audio.uiClick(); } else {
      G.Audio.tone({ freq: 160, type: 'square', vol: 0.04, decay: 0.05 });
      G.FX.message('No room to turn it here. Drag it somewhere with more space.', 2.5);
    }
    UI.render();
  };

  UI.show = function () {
    UI.open = true;
    if (UI.selected && !Inv.items.includes(UI.selected)) UI.selected = null;
    UI.render();
    ecg.fillStyle = '#060504'; ecg.fillRect(0, 0, 220, 70);
  };
  UI.hide = function () {
    UI.open = false;
    UI.drag = null;
    UI.combining = null;
  };

  // Condition monitor: you are not fine.
  UI.tick = function (dt) {
    if (!UI.open) return;
    const speed = 70;
    const steps = Math.max(1, Math.round(dt * speed));
    for (let k = 0; k < steps; k++) {
      const x = Math.floor(ecgX) % 220;
      ecg.fillStyle = '#060504'; ecg.fillRect(x, 0, 8, 70);
      ecgPhase += (96 / 60) / speed;
      const p = ecgPhase % 1;
      let y = 0;
      if (p > 0.1 && p < 0.12) y = -6; else if (p >= 0.12 && p < 0.15) y = 26; else if (p >= 0.15 && p < 0.18) y = -10;
      else if (p > 0.3 && p < 0.4) y = Math.sin((p - 0.3) / 0.1 * Math.PI) * 5;
      const yy = 38 - y;
      ecg.fillStyle = '#d98a3a';
      const a = Math.min(yy, ecgLast), b = Math.max(yy, ecgLast);
      ecg.fillRect(x, a, 2, b - a + 2);
      ecgLast = yy;
      ecgX += 1;
    }
  };

  G.Inventory = Inv;
  G.InvUI = UI;
})(window.Game);
